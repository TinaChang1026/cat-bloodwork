'use strict';
/* v572 預覽：樣式總表（只在 demo.html?pv=sg 載入，正式 App 不載入）
   用示範資料自動走過每一頁、打開每個面板，把實際畫出來的卡片、按鈕、文字按鈕、分頁切換、區塊標題、徽章
   依外觀（圓角、內距、外框、底色、高度、字級…）分組；每一組給編號、出現次數、出現在哪些畫面、實際樣子與量到的尺寸，
   並標出太小（高度 < 44）或文字對比不足的地方。頁面怎麼改，總表就跟著變，不用另外維護範例。
   頁面與面板清單和 tools/btnaudit.py、tools/scan475.py 一樣，新增畫面時三邊一起加。 */
(() => {
  const PAGES = ['#/', '#/rec', '#/rec?sec=daily', '#/rec?sec=reports', '#/rec?sec=visits', '#/rec?sec=charts', '#/rec?sec=weight', '#/rec?sec=docs',
    '#/supplies', '#/supplies?tab=care', '#/cal',
    '#/settings', ...'backup cal care data diag display evtypes lab lists ocrtest order ranges rec reminders sup trash'.split(' ').map(x => '#/settings/' + x),
    '#/cat/c1', '#/cat/c1/info', '#/cat/c1/edit', '#/cat/new', '#/cat/c1/reminders',
    '#/report/new?cat=c1&kind=blood', '#/report/r1', '#/report/r1/edit', '#/report/r2',
    '#/event/new?cat=c1&type=visit', '#/event/new?cat=c1&type=vaccine', '#/event/v1',
    '#/supply/new', '#/supply/k1/edit', '#/supply/new?t=care', '#/supply/c1x/edit', '#/supply/k1',
    '#/doc/new?cat=c1', '#/doc/d1', '#/search', '#/dups', '#/import?cat=c1'];
  const SHEETS = [
    ['定期事項完成', () => dbGet('supplies', 'c1x').then(s => openCareDone(s, () => {}))],
    ['編輯提醒', () => openRemSheet('c1', { id: 'r9', name: '回診', date: addDays(today(), 11), every: 0, unit: 'm' }, () => {})],
    ['類別 編輯', () => openSupCatSheet(supplyCat('dry'), () => 0)],
    ['體重 編輯', () => dbAll('events').then(es => openWeightSheet('c1', es.find(x => x.type === 'weight')))],
    ['補貨', () => dbGet('supplies', 'k1').then(s => openRestock(s, () => {}))],
    ['使用', () => dbGet('supplies', 'k1').then(s => openUseSheet(s, () => {}))],
    ['記錄開封', () => dbGet('supplies', 'k1').then(s => openNextOpen(s, () => {}))],
    ['日常紀錄 飲食', () => openLogSheet({ catId: 'c1', type: 'diet' })],
    ['日常紀錄 症狀', () => openLogSheet({ catId: 'c1', type: 'symptom' })],
    ['日常紀錄 上廁所', () => openLogSheet({ catId: 'c1', type: 'toilet' })],
    ['日常紀錄 編輯', () => dbGet('events', 'a2').then(e => openLogSheet({ catId: e.catId, type: e.type, existing: e }))],
    ['新增日常紀錄', () => dbAll('cats').then(cs => openLogPicker('c1', cs))],
    ['新增提醒', () => openRemAdd('c1', () => {})],
    ['健檢', () => openCheckupSheet('c1', () => {})],
    ['名稱圖案', () => openNameIconSheet({ title: '新增項目', cur: { label: '', icon: 'cycle' }, onSave: () => {} })],
    ['圖案選擇', () => openIconPicker('cycle', () => {})],
    ['單位', () => openUnitPicker('dry', () => {})],
    ['今日捷徑', () => openTodayPicker(pickTypes(), ['diet'], () => {})],
    ['選項群組', () => openOptGroups('diet')],
    ['症狀編輯', () => openSymEditor(() => {})],
  ];
  const CATS = [
    ['A', '卡片', '白底（或淺色底）圓角方塊'],
    ['B', '按鈕', '有底色或外框的按鈕、可點的格子'],
    ['C', '文字按鈕', '沒有底色、只有字（或圖示）的按鈕與連結'],
    ['D', '分頁與切換', '一排選項、其中一個是選取中的'],
    ['E', '區塊標題', '卡片上方或卡片裡第一行的小標題'],
    ['F', '徽章與標籤', '小小的圓角色塊（異常、陰性、貓咪名字…）'],
  ];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const R = v => Math.round(parseFloat(v) * 10) / 10 || 0;

  // ---------- 顏色與對比 ----------
  const rgba = c => { const m = String(c).match(/[\d.]+/g); if (!m || /color\(/.test(c)) return null; return { r: +m[0], g: +m[1], b: +m[2], a: m[3] === undefined ? 1 : +m[3] }; };
  const solid = c => { const x = rgba(c); return x && x.a > 0.5 ? x : null; };
  const lum = x => [x.r, x.g, x.b].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }).reduce((t, v, i) => t + v * [.2126, .7152, .0722][i], 0);
  const bgOf = el => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const b = solid(getComputedStyle(e).backgroundColor); if (b) return b; } return solid(getComputedStyle(document.documentElement).backgroundColor) || { r: 246, g: 245, b: 242, a: 1 }; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const hex = x => x ? '#' + [x.r, x.g, x.b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('') : '透明';
  const hasBg = cs => !!solid(cs.backgroundColor);
  const bdW = cs => Math.max(...['Top', 'Right', 'Bottom', 'Left'].map(s => parseFloat(cs['border' + s + 'Width']) || 0).filter((w, i) => w && (rgba(cs['border' + ['Top', 'Right', 'Bottom', 'Left'][i] + 'Color'])?.a || 0) > 0.05), 0);
  const padTxt = cs => { const p = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map(R); return p.every(v => v === p[0]) ? `${p[0]}` : p[0] === p[2] && p[1] === p[3] ? `${p[0]}／${p[1]}` : p.join('／'); };

  // ---------- 判斷是哪一種元件 ----------
  const ownText = el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').replace(/\s+/g, ' ').trim();
  const visible = (el, cs, r) => r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05;
  const CLICK = 'button, a[href], [role=button], summary, label.chip, label.chipradio, label[class*=btn], [data-logadd], [data-logedit]';
  const isTabs = el => {
    const kids = [...el.children].filter(k => k.matches('button, a, label'));
    if (kids.length < 2 || kids.length < el.children.length - 1) return false;
    const on = kids.filter(k => k.classList.contains('on') || k.getAttribute('aria-selected') === 'true' || k.getAttribute('aria-pressed') === 'true' || k.querySelector('input:checked'));
    return on.length === 1 && (el.tagName === 'NAV' || el.getAttribute('role') === 'tablist' || el.getAttribute('role') === 'group' || /seg|tab|unit|chips/.test(el.className));
  };
  function classify(el, cs, r, vw) {
    if (el.closest('.pvsg, .topbar, .bottomnav') || el.matches('.sheet, .sheet-ov, form.sheet > form') || /^(INPUT|SELECT|TEXTAREA|OPTION|svg|path|IMG|CANVAS|VIDEO)$/i.test(el.tagName)) return null;
    if (cs.position === 'fixed' && !el.matches('.fab, .savebar *')) return null;
    if (isTabs(el)) return 'D';
    const click = el.matches(CLICK);
    const rad = parseFloat(cs.borderTopLeftRadius) || 0, bg = hasBg(cs), bd = bdW(cs);
    const txt = (el.innerText || '').trim();
    if (click && el.parentElement && isTabs(el.parentElement)) return null;   // 分頁裡的每一顆不另外算
    if (click && (bg || bd) && r.height <= 64 && !(r.width > vw * .8 && r.height > 56)) return 'B';
    if (click && !bg && !bd && r.height <= 48 && txt.length <= 24 && !el.querySelector('.card, .lrow, img')) return 'C';
    if ((bg || bd) && rad >= 8 && r.width >= 150 && r.height >= 40 && parseFloat(cs.paddingLeft) + parseFloat(cs.paddingTop) >= 8 && !click || ((bg || bd) && rad >= 8 && r.width >= vw * .6 && r.height >= 56 && click)) {
      const pb = bgOf(el.parentElement || document.body), me = solid(cs.backgroundColor);
      if (bd || (me && hex(me) !== hex(pb))) return 'A';
    }
    if (!click && (bg || bd) && r.height <= 30 && rad >= 4 && txt.length && txt.length <= 14 && /inline/.test(cs.display)) return 'F';
    if (!click && !el.closest(CLICK) && /^(H1|H2|H3|H4|DIV|P|SPAN|B|STRONG)$/.test(el.tagName) && txt.length && txt.length <= 22 && !/\n/.test(txt) && cs.display !== 'inline') {
      const next = el.nextElementSibling, par = el.parentElement;
      if (par && par.matches('label, .frow, .field, .arow') || next && next.matches('input, select, textarea, label, .fstep, .stepper')) return null;
      if (!/^H\d/.test(el.tagName) && +cs.fontWeight < 500 && !/(hd|head|sec|title|ttl)\b/.test(el.className)) return null;
      const nextCard = next && (next.matches('.card, .setlist, .lcard, .lrow') || (() => { const c = getComputedStyle(next); return (hasBg(c) || bdW(c)) && parseFloat(c.borderTopLeftRadius) >= 8 && next.getBoundingClientRect().width > 150; })());
      const firstInCard = par && par.firstElementChild === el && par.children.length > 1 && (+cs.fontWeight >= 500 || /^H\d/.test(el.tagName)) && (() => { const c = getComputedStyle(par); return (hasBg(c) || bdW(c)) && parseFloat(c.borderTopLeftRadius) >= 8; })();
      if (/^H\d/.test(el.tagName) || nextCard || firstInCard) return 'E';
    }
    return null;
  }
  function signature(k, el, cs, r) {
    const bg = hex(solid(cs.backgroundColor)), bd = bdW(cs), rad = R(cs.borderTopLeftRadius);
    const font = `${R(cs.fontSize)}/${cs.fontWeight}`;
    if (k === 'A') return `圓角 ${rad}・內距 ${padTxt(cs)}・${bd ? '外框 ' + bd : '無外框'}${cs.boxShadow !== 'none' ? '・陰影' : ''}・底色 ${bg}`;
    if (k === 'B') return `高 ${Math.round(r.height)}・圓角 ${rad}・左右內距 ${R(cs.paddingLeft)}・字 ${font}・底色 ${bg}・字色 ${hex(rgba(cs.color))}${bd ? '・外框 ' + bd : ''}`;
    if (k === 'C') return `高 ${Math.round(r.height)}・字 ${font}・字色 ${hex(rgba(cs.color))}`;
    if (k === 'D') {
      const on = [...el.children].find(x => x.classList.contains('on') || x.getAttribute('aria-selected') === 'true' || x.getAttribute('aria-pressed') === 'true' || x.querySelector('input:checked')) || el.children[0];
      const oc = getComputedStyle(on), uline = parseFloat(oc.borderBottomWidth) > 0 || /inset|0px 2px|0px -2px/.test(oc.boxShadow);
      return `${uline ? '底線式' : '底色式'}・高 ${Math.round(r.height)}・圓角 ${rad}・外框底色 ${bg}・選取 ${hex(solid(oc.backgroundColor))}／字 ${hex(rgba(oc.color))} ${R(oc.fontSize)}/${oc.fontWeight}・選項高 ${Math.round(on.getBoundingClientRect().height)}`;
    }
    if (k === 'E') return `字 ${font}・字色 ${hex(rgba(cs.color))}${parseFloat(cs.borderLeftWidth) ? '・左邊色條' : ''}${cs.textTransform !== 'none' ? '・' + cs.textTransform : ''}`;
    if (k === 'F') return `高 ${Math.round(r.height)}・圓角 ${rad}・字 ${font}・底色 ${bg}・字色 ${hex(rgba(cs.color))}`;
  }
  function issues(k, el, r) {
    const out = [];
    if ('BC'.includes(k) && r.height < 44) out.push(`高度 ${Math.round(r.height)}，手指不好點（建議至少 44）`);
    if (k === 'D') { const h = Math.min(...[...el.children].map(x => x.getBoundingClientRect().height).filter(Boolean)); if (h < 44) out.push(`選項高度 ${Math.round(h)}，手指不好點（建議至少 44）`); }
    let worst = null;
    [el, ...el.querySelectorAll('*')].forEach(x => {
      const t = ownText(x); if (!t) return;
      const c = getComputedStyle(x); if (c.visibility === 'hidden' || +c.opacity < .3) return;
      const fg = rgba(c.color); if (!fg) return;
      const big = parseFloat(c.fontSize) >= 18.6 || (parseFloat(c.fontSize) >= 14 && +c.fontWeight >= 700);
      const v = ratio(fg, bgOf(x)), need = big ? 3 : 4.5;
      if (v < need && (!worst || v / need < worst.v / worst.need)) worst = { v, need, t: t.slice(0, 10), fs: R(c.fontSize) };
    });
    if (worst) out.push(`「${worst.t}」文字對比 ${worst.v.toFixed(1)}:1（${worst.fs}px 需要 ${worst.need}:1）`);
    const small = [el, ...el.querySelectorAll('*')].map(x => ownText(x) && parseFloat(getComputedStyle(x).fontSize)).filter(Boolean);
    if (small.length && Math.min(...small) < 11) out.push(`有 ${Math.min(...small)}px 的小字`);
    return out;
  }

  // ---------- 收集 ----------
  const groups = {};   // key = 類別|signature
  function collect(where) {
    const vw = document.documentElement.clientWidth;
    const roots = [...document.querySelectorAll(where.startsWith('面板：') ? '.sheet-ov' : '#app')];
    const seen = new Set();
    roots.forEach(root => root.querySelectorAll('*').forEach(el => {
      if (seen.has(el)) return; seen.add(el);
      const cs = getComputedStyle(el), r = el.getBoundingClientRect();
      if (!visible(el, cs, r)) return;
      const k = classify(el, cs, r, vw); if (!k) return;
      const sig = signature(k, el, cs, r), key = k + '|' + sig;
      let g = groups[key];
      // 範例用同一種裡內容最多（但不會太高）的那一個，比較看得出樣子
      const tl = (el.innerText || '').trim().length;
      if (!g || (k === 'A' && tl > g.tl && r.height < 360)) {
        const anc = []; for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) anc.unshift({ tag: p.tagName, cls: typeof p.className === 'string' ? p.className : '' });
        const cl = el.cloneNode(true);
        cl.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); cl.removeAttribute('id');
        cl.querySelectorAll('img').forEach(im => { const s = document.createElement('span'); s.className = 'sg-img'; const b = im.getBoundingClientRect(); s.style.width = Math.round(b.width) + 'px'; s.style.height = Math.round(b.height) + 'px'; s.style.borderRadius = getComputedStyle(im).borderRadius; im.replaceWith(s); });
        g = groups[key] = { k, sig, n: g ? g.n : 0, where: g ? g.where : new Set(), tl, html: cl.outerHTML, anc, w: Math.round(r.width), cls: (typeof el.className === 'string' ? el.className : '').trim(), tag: el.tagName.toLowerCase(), iss: issues(k, el, r), txt: (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 24) };
      }
      g.n++; g.where.add(where);
    }));
  }

  // ---------- 畫面 ----------
  const st = document.createElement('style');
  st.textContent = `.pvsg{position:fixed;inset:0;z-index:2147483000;overflow:auto;-webkit-overflow-scrolling:touch;background:var(--bg,#f6f5f2);color:var(--text,#191919);padding:calc(env(safe-area-inset-top) + 12px) 14px 60px}
    .pvsg .sg-top{padding:0 0 6px}
    html.pvsg-on .fab, html.pvsg-on .bottomnav, html.pvsg-on .topbar, html.pvsg-on #toast{visibility:hidden!important}
    .pvsg h1{font-size:20px;margin:0 0 4px}.pvsg .sg-muted{color:var(--text-2,#666);font-size:13px;line-height:1.5}
    .pvsg .sg-bar{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.pvsg .sg-bar button,.pvsg .sg-bar a{font:inherit;font-size:13px;padding:7px 11px;border-radius:999px;border:0;background:rgba(37,125,224,.12);color:var(--accent-ink,#1b64be);text-decoration:none}
    .pvsg .sg-bar button.on{background:var(--accent,#257de0);color:#fff}
    .pvsg .sg-prog{margin:30vh auto 0;max-width:320px;text-align:center}.pvsg .sg-prog i{display:block;height:6px;border-radius:3px;background:var(--accent,#257de0);transition:width .2s}.pvsg .sg-prog div{height:6px;border-radius:3px;background:rgba(128,128,128,.2);margin-top:10px;overflow:hidden}
    .pvsg h2{font-size:18px;margin:26px 0 2px}.pvsg .sg-it{margin:14px 0 20px;padding-top:12px;border-top:1px solid rgba(128,128,128,.2)}
    .pvsg .sg-lab{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.pvsg .sg-code{font-size:12px;font-weight:700;color:#fff;background:#555;border-radius:6px;padding:1px 7px}
    .pvsg .sg-n{font-size:13px;font-weight:600}.pvsg .sg-where{font-size:12px;color:var(--text-2,#666);margin:3px 0 8px;line-height:1.5}
    .pvsg .sg-demo{pointer-events:none;max-width:100%;overflow:hidden;position:relative;contain:layout paint;transform:translateZ(0);outline:1px dashed rgba(128,128,128,.4);outline-offset:3px}
    .pvsg .sg-demo .sg-anc{display:contents!important}
    .pvsg .sg-spec{font-size:11.5px;color:var(--text-2,#666);margin-top:8px;line-height:1.5;font-variant-numeric:tabular-nums}
    .pvsg .sg-iss{font-size:12px;color:#c62828;margin-top:4px;line-height:1.5}
    .pvsg .sg-img{display:inline-block;background:rgba(128,128,128,.3);vertical-align:middle}
    .pvsg .sg-sum{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:10px}.pvsg .sg-sum a{display:block;padding:8px;border-radius:12px;background:var(--surface,#fff);text-decoration:none;color:inherit;font-size:12px}.pvsg .sg-sum b{display:block;font-size:20px}`;
  document.head.append(st); document.documentElement.classList.add('pvsg-on');
  const box = document.createElement('div'); box.className = 'pvsg'; document.body.append(box);
  const prog = (i, n, msg) => { box.innerHTML = `<div class="sg-prog"><b>正在掃描全部畫面…</b><div class="sg-muted">${msg}（${i} / ${n}）</div><div><i style="width:${Math.round(i / n * 100)}%"></i></div></div>`; };
  const esc2 = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function show() {
    const list = Object.values(groups);
    const byCat = CATS.map(([k, name, desc]) => {
      const gs = list.filter(g => g.k === k).sort((a, b) => b.n - a.n || b.where.size - a.where.size);
      gs.forEach((g, i) => g.code = k + (i + 1));
      return { k, name, desc, gs };
    });
    const theme = localStorage.getItem('catlab-theme') || '';
    const sample = g => {
      // 用 display:contents 的外層重現原本的祖先（class 一樣），讓「.sheet .frow …」這類規則照樣套用，但外層本身不佔版面
      // 外層是 details 時要打開、放一個隱藏的 summary，否則瀏覽器會自己補「詳細資料」而且內容收起來
      const open = g.anc.map(a => a.tag === 'DETAILS' ? `<details open class="sg-anc ${esc2(a.cls)}"><summary style="display:none"></summary>`
        : `<${a.tag === 'MAIN' ? 'div' : a.tag.toLowerCase()} class="sg-anc ${esc2(a.cls)}">`).join('');
      const close = g.anc.slice().reverse().map(a => `</${a.tag === 'MAIN' ? 'div' : a.tag.toLowerCase()}>`).join('');
      const w = g.k === 'A' || g.k === 'D' ? `width:${Math.min(g.w, document.documentElement.clientWidth - 28)}px` : '';
      return `<div class="sg-demo" style="${w}">${open}${g.html}${close}</div>`;
    };
    box.innerHTML = `<div class="sg-top"><h1>樣式總表</h1>
        <div class="sg-muted">掃描了 ${PAGES.length} 頁、${SHEETS.length} 個面板（示範資料）。外觀一樣的歸成一種，依出現次數排序；灰字是量到的尺寸，紅字是要注意的地方。告訴我編號，例如「卡片統一成 A1」「按鈕只留 B1、B2」。</div>
        <div class="sg-bar"><button type="button" data-th="light" class="${theme === 'light' ? 'on' : ''}">淺色</button><button type="button" data-th="dark" class="${theme === 'dark' ? 'on' : ''}">深色</button><button type="button" data-th="" class="${theme ? '' : 'on'}">跟著手機</button><button type="button" id="sgre">重新掃描</button></div></div>
      <div class="sg-sum">${byCat.map(c => `<a href="#" data-jump="${c.k}"><b>${c.gs.length}</b>${c.k} ${c.name}</a>`).join('')}</div>
      ${byCat.map(c => `<h2 id="sgc-${c.k}">${c.k} ${c.name}（${c.gs.length} 種）</h2><div class="sg-muted">${c.desc}</div>
        ${c.gs.map(g => `<div class="sg-it"><div class="sg-lab"><span class="sg-code">${g.code}</span><span class="sg-n">出現 ${g.n} 次・${g.where.size} 個畫面</span></div>
          <div class="sg-where">${[...g.where].slice(0, 8).map(esc2).join('、')}${g.where.size > 8 ? ` 等 ${g.where.size} 個` : ''}</div>
          ${sample(g)}
          <div class="sg-spec">${esc2(g.sig)}<br>&lt;${g.tag}${g.cls ? ` class="${esc2(g.cls)}"` : ''}&gt;</div>
          ${g.iss.map(x => `<div class="sg-iss">${esc2(x)}</div>`).join('')}</div>`).join('')}`).join('')}`;
    box.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { localStorage.setItem('catlab-theme', b.dataset.th); applyTheme(); scan(); });
    box.querySelector('#sgre').onclick = () => scan();
    box.querySelectorAll('[data-jump]').forEach(a => a.onclick = e => { e.preventDefault(); box.querySelector('#sgc-' + a.dataset.jump).scrollIntoView(); });
    box.scrollTop = 0;
  }

  let busy = false;
  async function scan() {
    if (busy) return; busy = true;
    Object.keys(groups).forEach(k => delete groups[k]);
    const n = PAGES.length + SHEETS.length; let i = 0;
    for (const h of PAGES) {
      prog(++i, n, '頁面 ' + h);
      document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
      if (location.hash === h) await route(); else { location.hash = h; await sleep(750); }
      document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
      document.querySelectorAll('#app details').forEach(d => d.open = true);
      await sleep(120);
      const ttl = (document.querySelector('#title')?.textContent || '').trim() || h;
      const on = [...document.querySelectorAll('#app .on')].map(x => (x.textContent || '').replace(/\s+/g, ' ').trim()).find(t => t && t.length <= 8);
      collect(on && /sec=|tab=/.test(h) ? `${ttl}（${on}）` : ttl);
    }
    location.hash = '#/'; await sleep(700);
    for (const [name, open] of SHEETS) {
      prog(++i, n, '面板 ' + name);
      document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
      try { await open(); await sleep(650); collect('面板：' + name); } catch (e) { console.warn('樣式總表：打不開面板', name, e); }
      document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    }
    busy = false; show();
  }
  const wait = () => window._demoReady ? setTimeout(scan, 600) : setTimeout(wait, 300);
  wait();
})();
