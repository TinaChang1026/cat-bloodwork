'use strict';
/* v520 預覽：庫存／提醒相關用詞 5 個問題（只在 demo.html?pv=words 載入，正式 app 不載入；只改畫面文字，不改資料） */
(() => {
  const SCREENS = [
    ['1 提醒頁', '#/supplies?tab=care', 'q1'],
    ['1 新增定期事項的表單', '#/supply/new?t=care', 'q1'],
    ['2 庫存頁', '#/supplies', 'q2'],
    ['2 編輯一個品項', '#/supply/k1/edit', 'q2'],
    ['2 庫存的類別設定', '#/supplies/cats', 'q2'],
    ['3 設定首頁', '#/settings', 'q3'],
    ['3 設定裡的那一頁', '#/settings/reminders', 'q3'],
    ['4 搜尋', '#/search', 'q4'],
    ['5 提醒頁', '#/supplies?tab=care', 'q5'],
  ];
  const VERS = {
    q1: [['0', '保留「定期事項」（建議）'], ['R', '改叫「提醒」']],
    q2: [['P', '統一叫「品項」（建議）'], ['U', '統一叫「用品」'], ['W', '統一叫「物品」'], ['0', '目前（三種混用）']],
    q3: [['0', '目前「提醒」'], ['N', '改成「通知」（建議）'], ['N2', '改成「通知與行事曆」']],
    q4: [['0', '目前「物品、事項」'], ['S', '改成「庫存、提醒」（建議）']],
    q5: [['0', '目前（只有定期事項）'], ['A', '每隻貓一組'], ['B', '依種類分組']],
  };
  const NOTE = {
    q1: { 0: '頁面叫「提醒」，裡面的東西叫「定期事項」（分組標題、新增表單），和貓咪的「新增提醒」（自訂提醒）分得開',
      R: '頁面和裡面的東西都叫「提醒」：分組標題「提醒」、按鈕「＋ 新增提醒」、表單「新增提醒」。缺點：貓咪頁的自訂提醒也叫「新增提醒」，會分不清是哪一種' },
    q2: { P: '單一東西都叫「品項」（新增品項、編輯品項、刪除這個品項、N 個品項）；整區、設定叫「庫存」（庫存類別）；日用品、醫療用品是類別名稱不改',
      U: '單一東西都叫「用品」（新增用品、編輯用品）；整區、設定叫「庫存」',
      W: '單一東西都叫「物品」（新增物品、編輯物品）；整區、設定叫「庫存」',
      0: '目前：按鈕「新增品項」，表單「新增用品／編輯用品」，說明寫「物品」，三種混用' },
    q3: { 0: '目前：設定裡的通知設定叫「提醒」，和底部選單的「提醒」同名，但內容完全不同',
      N: '設定裡那一列和那一頁改叫「通知」（跳出提醒、App 圖示數字、加入 iPhone 行事曆），和底部「提醒」分開',
      N2: '改叫「通知與行事曆」，比較長，但一看就知道 iPhone 行事曆也在這裡' },
    q4: { 0: '目前：搜尋分類「物品」「事項」，和底部選單的「庫存」「提醒」對不起來',
      S: '搜尋分類改成「庫存」「提醒」，和底部選單一樣；搜尋結果分段也寫「庫存」「提醒」。這裡已自動打了「濾」示範搜尋結果' },
    q5: { 0: '目前：「提醒」頁只有定期事項；每隻貓的回診、血檢、健康檢查、疫苗、點藥、自訂提醒在貓咪頁的「近期事項」',
      A: 'A：定期事項下面，每隻貓一組（摩卡｜共 N 項），列出這隻貓的回診、血檢、疫苗、點藥、自訂提醒，右邊是剩幾天；全部的提醒都在這一頁看得到',
      B: 'B：依種類分組（健康提醒：血檢、健康檢查、回診｜疫苗與點藥｜自訂提醒），每一列標出是哪隻貓' },
  };
  let SC = 0, V = { q1: '0', q2: 'P', q3: 'N', q4: 'S', q5: 'A' };
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 86px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvrem .todo{padding:10px 16px}.pvrem .todo .tdays{color:var(--text-2);font-size:14px}.pvrem .ctag{margin-left:6px}`;
  document.head.append(st);

  const q = () => SCREENS[SC][2];
  const AREA = [[/物品庫存設定/g, '庫存設定'], [/物品庫存/g, '庫存'], [/物品類別/g, '庫存類別'], [/物品標籤/g, '庫存標籤'], [/物品增減/g, '庫存增減'], [/物品異動/g, '庫存異動']];
  const rules = () => {
    const k = q(), v = V[k];
    if (k === 'q1' && v === 'R') return [[/新增定期事項/g, '新增提醒'], [/編輯定期事項/g, '編輯提醒'], [/刪除這個定期事項/g, '刪除這個提醒'], [/定期事項/g, '提醒'], [/新增事項/g, '新增提醒']];
    if (k === 'q2' && v !== '0') { const w = { P: '品項', U: '用品', W: '物品' }[v]; return [...AREA, [/(醫療用品|日用品)|用品|物品|品項/g, (m, keep) => keep || w]]; }
    if (k === 'q4' && v === 'S') return [[/^物品$/, '庫存'], [/^事項$/, '提醒'], [/^物品庫存(（\d+）)?$/, '庫存$1'], [/^定期事項(（\d+）)?$/, '提醒$1'], [/物品庫存設定/g, '庫存設定'], [/定期事項設定/g, '提醒頁設定']];
    return [];
  };
  let busy = false;
  const fix = () => {
    if (busy) return; busy = true;
    try {
      const k = q(), v = V[k], rs = rules();
      const roots = [document.getElementById('app'), document.getElementById('title'), ...document.querySelectorAll('.sheet-ov')].filter(Boolean);
      if (rs.length) roots.forEach(r => { const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { let t = n.nodeValue, o = t; const tt = t.trim(); rs.forEach(([re, to]) => { t = re.source.startsWith('^') ? (re.test(tt) ? t.replace(tt, tt.replace(re, to)) : t) : t.replace(re, to); }); if (t !== o) n.nodeValue = t; } });
      if (k === 'q3' && v !== '0') {
        const to = v === 'N' ? '通知' : '通知與行事曆';
        document.querySelectorAll('#app .setrow b, #app .settx b, #title').forEach(b => { if (b.textContent.trim() === '提醒' && (b.id !== 'title' || location.hash.startsWith('#/settings/reminders'))) b.textContent = to; });
        const nt = '各貓咪的提醒在貓咪頁的「提醒設定」；定期事項在下方選單的「提醒」。這一頁只設定怎麼通知你。';
        document.querySelectorAll('#app .setfoot').forEach(p => { if (p.textContent.includes('各貓咪的提醒') && p.textContent !== nt) p.textContent = nt; });
      }
      if (k === 'q5' && v !== '0' && location.hash.startsWith('#/supplies?tab=care') && !document.querySelector('.pvrem')) addRems(v);
    } finally { busy = false; }
  };
  const addRems = async v => {
    const app = document.getElementById('app'); if (!app.querySelector('.caregrp')) return;
    const mark = document.createElement('div'); mark.className = 'pvrem'; app.querySelector('.caregrp').after(mark);
    const items = [];
    for (const c of await dbAll('cats')) {
      const ctx = await loadCat(c.id), ev = ctx.events || [];
      visitDue(ev).forEach(x => items.push({ c, g: 'h', date: x.date, icon: 'hospital', title: x.label, sub: '回診' }));
      const due = nextDue(ctx); if (due) items.push({ c, g: 'h', date: due, icon: 'drop', title: '定期血檢', sub: `每 ${c.recheckMonths} 個月` });
      const ck = checkupDue(c, ev); if (ck) items.push({ c, g: 'h', date: ck, icon: 'stetho', title: '定期健康檢查', sub: checkupTxt(c.checkupMonths) });
      vaxDue(ev).forEach(x => items.push({ c, g: 'v', date: x.date, icon: evType(x.e.type).icon, title: x.label, sub: evType(x.e.type).label }));
      remsOf(c).forEach(r => items.push({ c, g: 'r', date: r.date, icon: 'bell', title: r.name, sub: `自訂提醒 · ${remEveryTxt(r)}` }));
    }
    items.sort((a, b) => a.date.localeCompare(b.date));
    const row = (x, tag) => `<div class="todo"><span class="evi">${icOf(x.icon)}</span><div class="tmain"><div class="vttl"><b>${esc(x.title)}</b>${tag ? `<span class="ctag">${esc(x.c.name)}</span>` : ''}</div><div class="muted">${esc(x.sub)}</div></div><span class="tdays">${vaxDueTxt(x.date)}</span></div>`;
    const grp = (t, l, tag) => l.length ? `<div class="card caregrp"><div class="cghd"><b>${esc(t)}</b><span>共 ${l.length} 項</span></div><div class="todos">${l.map(x => row(x, tag)).join('')}</div></div>` : '';
    if (v === 'A') { const cats = [...new Map(items.map(x => [x.c.id, x.c])).values()]; mark.innerHTML = cats.map(c => grp(c.name, items.filter(x => x.c.id === c.id), false)).join(''); }
    else mark.innerHTML = grp('健康提醒', items.filter(x => x.g === 'h'), true) + grp('疫苗與點藥', items.filter(x => x.g === 'v'), true) + grp('自訂提醒', items.filter(x => x.g === 'r'), true);
    if (!mark.innerHTML) mark.innerHTML = '<div class="card caregrp"><div class="cghd"><b>摩卡</b><span>共 0 項</span></div><div class="todos"><div class="todo"><div class="tmain muted">示範資料沒有其他提醒</div></div></div></div>';
    setTimeout(() => mark.scrollIntoView({ block: "start" }), 300);
  };
  new MutationObserver(() => fix()).observe(document.body, { childList: true, subtree: true });

  const apply = () => {
    const h = SCREENS[SC][1];
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    if (location.hash !== h) location.hash = h; else route();
    if (q() === 'q4') setTimeout(() => { const i = document.getElementById('srq'); if (i) { i.value = '濾'; i.dispatchEvent(new Event('input', { bubbles: true })); } }, 700);
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvs" aria-label="畫面">${SCREENS.map((s, i) => `<option value="${i}">${s[0]}</option>`).join('')}</select><select id="pvv" aria-label="版本"></select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const fill = () => { const k = q(); bar.querySelector('#pvv').innerHTML = VERS[k].map(([v, l]) => `<option value="${v}" ${v === V[k] ? 'selected' : ''}>${l}</option>`).join(''); note.textContent = NOTE[k][V[k]]; };
  const qs = new URLSearchParams(window.CATLAB_Q || location.search);
  if (qs.get('s') != null && SCREENS[+qs.get('s')]) SC = +qs.get('s');
  if (qs.get('v')) V[q()] = qs.get('v');
  bar.querySelector('#pvs').value = SC; fill();
  bar.querySelector('#pvs').onchange = e => { SC = +e.target.value; fill(); apply(); };
  bar.querySelector('#pvv').onchange = e => { V[q()] = e.target.value; note.textContent = NOTE[q()][V[q()]]; apply(); };
  setTimeout(apply, 1200);
})();
