'use strict';
/* v619 預覽：異常紀錄「持續時間」的不同設計（只在 demo.html?pv=dur 載入，正式 App 不載入）
   使用者：重新設計持續時間，給我很多不同選擇。這裡的操作只用來看設計，不會存檔 */
(() => {
  const q = new URLSearchParams(window.CATLAB_Q || location.search), V = q.get('v') || 'A', I = q.get('i') || '癲癇發作';
  const VS = {
    now: ['目前', '填法切換、快選、三個格子全部攤開，佔的高度最多。'],
    A: ['A 一列選單', '平常只有一列，和「次數」對齊。點選單選大概多久；選「自己填」或「選起訖時間」才展開。'],
    B: ['B 加減格', '和「次數」同一種加減格，不用打字。秒每次加減 10，也可以點數字直接打。'],
    C: ['C 滾輪', '像 iPhone 的計時器，上下滑選時間。'],
    D: ['D 碼錶', '發作當下按「開始計時」，結束按「停止」，自動填入時間；事後記錄可以點數字修改。'],
    E: ['E 快選＋一列格子', '拿掉填法切換。點快選，或在下面一列填確切時間；知道幾點開始、結束的點「用起訖時間算」。'],
    F: ['F 開始與結束', '只填開始和結束，自動算持續多久。結束可以按 ＋30秒、＋1分、＋5分。'],
    G: ['G 直接打字', '只有一格，照平常寫法打「1分12秒」「90秒」「半小時」，下面顯示看懂的結果。'],
  };
  const LONG = I !== '癲癇發作', OPTS = LONG ? ['不到1天', '1–2天', '3–6天', '1週以上'] : ['不到1分鐘', '1–2分鐘', '2–5分鐘', '5分鐘以上'];
  const US = LONG ? [['d', '天', 1, 86400], ['h', '小時', 1, 3600]] : [['h', '小時', 1, 3600], ['m', '分鐘', 1, 60], ['s', '秒', 10, 1]];
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 84px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.92);color:#fff}
    .pvbar>div{display:grid;grid-template-columns:1.3fr 1fr;gap:6px}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px}
    .pvbar p{margin:6px 4px 2px;font-size:13px;line-height:1.5}.pvbar b{color:#ffd60a;font-weight:500}
    .pd{padding:0 0 10px}.pd .pr{display:grid;grid-template-columns:minmax(0,1fr) var(--cw,148px) 72px;align-items:center;min-height:64px;border-top:1px solid var(--line)}
    .pd .pr.w{grid-template-columns:minmax(0,1fr) calc(var(--cw,148px) + 72px)}.pd .pr>span:first-child,.pd .lb{font-size:13px;color:var(--text-2)}
    .pd .pr select{height:44px;width:100%;text-align:center;text-align-last:center}
    .pd .lb{display:flex;justify-content:space-between;align-items:center;min-height:32px}.pd .lb b{font-weight:500;color:var(--accent-ink);font-size:14px}
    .pd .st{grid-column:2/4;display:grid;grid-template-columns:36px minmax(0,1fr) 36px 72px;align-items:center}
    .pd .st button{width:36px;height:36px;border-radius:50%;border:0;background:var(--surface-2);color:var(--text);font-size:20px;line-height:1;padding:0}
    .pd .st input{width:100%;height:44px;border:0;background:none;text-align:center;font-size:18px;font-weight:500;padding:0}.pd .st i{font-style:normal;text-align:center;padding-left:8px;font-size:15px}
    .pd .bx{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px;margin-top:8px}.pd .bx label{position:relative;display:block}
    .pd .bx input{width:100%;height:44px;text-align:right;padding:0 44px 0 6px}.pd .bx i{position:absolute;right:10px;top:50%;transform:translateY(-50%);font-style:normal;font-size:14px;color:var(--text-2)}
    .pd .rg{display:grid;grid-template-columns:36px minmax(0,1.25fr) minmax(0,1.1fr) minmax(0,.75fr);gap:8px;align-items:center;min-height:64px;border-top:1px solid var(--line)}
    .pd .rg>span{font-size:13px;color:var(--text-2)}.pd .rg input{width:100%;min-width:0;height:44px;padding:0 4px;font-size:15px;text-align:center}
    .pd .q{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.pd .q button{height:36px;border:0;border-radius:18px;background:var(--surface-2);color:var(--text);font-size:14px;padding:0}
    .pd .sum{display:flex;justify-content:space-between;align-items:center;min-height:44px;font-size:14px;color:var(--text-2)}.pd .sum b{color:var(--text);font-weight:500;font-size:16px}
    .pd .lk{height:44px;border:0;background:none;color:var(--accent-ink);font-size:14px;padding:0}
    .pd .whl{position:relative;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);height:132px;border-radius:12px;background:var(--surface-2);overflow:hidden}
    .pd .whl:before{content:'';position:absolute;left:8px;right:8px;top:44px;height:44px;border-radius:10px;background:var(--surface);box-shadow:0 0 0 1px var(--line)}
    .pd .wc{position:relative;display:grid;grid-template-columns:1fr 1fr;align-items:center;height:132px}.pd .wc i{font-style:normal;font-size:14px;color:var(--text-2);padding-left:6px}
    .pd .wl{height:132px;overflow-y:auto;scroll-snap-type:y mandatory;scrollbar-width:none;padding:44px 0;box-sizing:border-box;-webkit-mask-image:linear-gradient(transparent,#000 40%,#000 60%,transparent);mask-image:linear-gradient(transparent,#000 40%,#000 60%,transparent)}
    .pd .wl::-webkit-scrollbar{display:none}.pd .wl div{height:44px;line-height:44px;text-align:right;font-size:20px;scroll-snap-align:center;padding-right:2px}
    .pd .sw{display:grid;grid-template-columns:minmax(0,1fr) 132px;gap:12px;align-items:center;min-height:64px;padding:0 0 4px}
    .pd .sw .t{display:flex;align-items:center;gap:2px;font-size:30px;font-weight:500}.pd .sw .t input{width:52px;height:48px;border:0;background:var(--surface-2);border-radius:10px;text-align:center;font-size:26px;font-weight:500;padding:0}
    .pd .sw button{height:44px;border:0;border-radius:12px;background:var(--accent-soft,#e6effb);color:var(--accent-ink);font-size:16px;font-weight:500}.pd .sw button.on{background:var(--critical,#c5362b);color:#fff}
    .pd .chips{margin:0}.pd .seg{margin:0 0 8px}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<div><select aria-label="版本">${Object.entries(VS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select><select aria-label="項目"><option>癲癇發作</option><option>精神不佳</option></select></div><p><b>${VS[V][0]}</b>：${VS[V][1]}${V === 'D' && LONG ? '（以天計的項目不適合碼錶，改用一列選單）' : ''}</p>`;
  document.body.append(bar);
  const [sv, si] = bar.querySelectorAll('select'); sv.value = V; si.value = I;
  sv.onchange = si.onchange = () => { const u = new URLSearchParams(window.CATLAB_Q || location.search); u.set('v', sv.value); u.set('i', si.value); location.href = location.pathname + '?' + u + '#/rec?sec=abn&cat=c1'; };
  if (V === 'now') return open();

  const now = new Date(), p2 = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, hm = d => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
  const a0 = new Date(now - 72000 * (LONG ? 1800 : 1));
  const S = { chip: '', v: {}, mode: q.get('m') || '', a: a0, b: now, run: 0, t0: 0, txt: '' };
  if (q.get('s')) { if (V === 'A') S.mode = q.get('s'); S.v = LONG ? { d: 2 } : { m: 1, s: 12 }; S.txt = LONG ? '2天' : '1分12秒'; if (V === 'E') S.mode = q.get('s') === 'range' ? 'range' : ''; }
  const secs = () => US.reduce((x, [k, , , n]) => x + (S.v[k] || 0) * n, 0);
  const txt = n => { if (!(n > 0)) return ''; const o = []; for (const [u, k] of [['天', 86400], ['小時', 3600], ['分鐘', 60], ['秒', 1]]) { const x = Math.floor(n / k); if (x) o.push(x + u); n -= x * k; } return o.join(''); };
  const chips = () => `<div class="chips">${OPTS.map(o => `<button type="button" class="chipbtn emchip ${S.chip === o ? 'on' : ''}" data-c="${o}">${o}</button>`).join('')}</div>`;
  const boxes = () => `<div class="bx">${US.map(([k, n]) => `<label><input inputmode="numeric" data-v="${k}" value="${S.v[k] ?? ''}" aria-label="${n}"><i>${n}</i></label>`).join('')}</div>`;
  const rgrow = (k, n, d) => `<div class="rg"><span>${n}</span><input type="text" readonly value="${ymd(d).replace(/-/g, '/')}" style="font-size:13px"><input type="time" data-t="${k}" value="${hm(d)}"><input inputmode="numeric" data-s="${k}" value="${d.getSeconds()}" aria-label="秒" placeholder="秒"></div>`;
  const range = (add) => rgrow('a', '開始', S.a) + rgrow('b', '結束', S.b) + (add ? `<div class="q">${(LONG ? [['＋1小時', 3600], ['＋1天', 86400], ['＋3天', 259200]] : [['＋30秒', 30], ['＋1分', 60], ['＋5分', 300]]).map(([l, n]) => `<button type="button" data-add="${n}">${l}</button>`).join('')}<button type="button" data-now>現在</button></div>` : '')
    + `<div class="sum"><span>持續</span><b>${S.b > S.a ? txt(Math.round((S.b - S.a) / 1000)) : '結束要比開始晚'}</b></div>`;
  const parse = s => { let n = 0; const K = { 天: 86400, 日: 86400, 小時: 3600, 時: 3600, 分鐘: 60, 分: 60, 秒: 1 }; s = s.replace(/半(個)?小時/g, '30分').replace(/半天/g, '12小時'); s.replace(/(\d+(?:\.\d+)?)\s*個?\s*(天|日|小時|時|分鐘|分|秒)(半)?/g, (_, x, u, h) => { n += (+x + (h ? .5 : 0)) * K[u]; }); if (/^\d+:\d{1,2}$/.test(s.trim())) { const [m, c] = s.trim().split(':'); n = m * 60 + +c; } return Math.round(n); };
  const A = () => `<div class="pr w"><span>持續時間</span><select data-sel><option value="">選填</option>${OPTS.map(o => `<option ${S.chip === o ? 'selected' : ''}>${o}</option>`).join('')}<option value="self" ${S.mode === 'self' ? 'selected' : ''}>自己填</option><option value="range" ${S.mode === 'range' ? 'selected' : ''}>選起訖時間</option></select></div>${S.mode === 'self' ? boxes() : S.mode === 'range' ? range() : ''}`;
  const D = {
    A,
    B: () => US.map(([k, n, by], i) => `<div class="pr"><span>${i ? '' : '持續時間'}</span><div class="st"><button type="button" data-k="${k}" data-by="-${by}">−</button><input inputmode="numeric" data-v="${k}" value="${S.v[k] || 0}"><button type="button" data-k="${k}" data-by="${by}">＋</button><i>${n}</i></div></div>`).join(''),
    C: () => `<div class="lb"><span>持續時間</span><b data-out>${txt(secs())}</b></div><div class="whl">${US.map(([k, n]) => `<div class="wc"><div class="wl" data-w="${k}">${Array.from({ length: k === 'h' ? 24 : k === 'd' ? 31 : 60 }, (_, i) => `<div>${i}</div>`).join('')}</div><i>${n}</i></div>`).join('')}</div>`,
    D: () => LONG ? A() : `<div class="lb"><span>持續時間</span></div><div class="sw"><div class="t"><input inputmode="numeric" data-v="m" value="${p2((S.v.h || 0) * 60 + (S.v.m || 0))}" aria-label="分鐘">:<input inputmode="numeric" data-v="s" value="${p2(S.v.s || 0)}" aria-label="秒"></div><button type="button" data-run class="${S.run ? 'on' : ''}">${S.run ? '停止' : secs() ? '重新計時' : '開始計時'}</button></div>`,
    E: () => `<div class="lb"><span>持續時間</span><button type="button" class="lk" data-m="${S.mode === 'range' ? '' : 'range'}">${S.mode === 'range' ? '改成直接填' : '用起訖時間算'}</button></div>${S.mode === 'range' ? range() : chips() + boxes()}`,
    F: () => range(true),
    G: () => `<div class="lb"><span>持續時間</span></div><input data-free value="${S.txt}" placeholder="例如：${LONG ? '2天、半天' : '1分12秒、90秒'}" style="width:100%;height:44px"><div class="sum"><span>${S.txt ? (parse(S.txt) ? '持續 ' + txt(parse(S.txt)) : '看不懂，請寫成像「1分12秒」') : ''}</span></div>`,
  };
  let host = null, tm = 0;
  const draw = () => { if (!host) return; host.innerHTML = D[V](); host.querySelectorAll('.wl').forEach(w => { w.scrollTop = (S.v[w.dataset.w] || 0) * 44; w.onscroll = () => { S.v[w.dataset.w] = Math.round(w.scrollTop / 44); host.querySelector('[data-out]').textContent = txt(secs()); }; }); };
  const wire = h => {
    h.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); e.stopPropagation(); const d = b.dataset;
      if ('c' in d) { S.chip = S.chip === d.c ? '' : d.c; S.v = {}; }
      if ('k' in d) S.v[d.k] = Math.max(0, (S.v[d.k] || 0) + +d.by);
      if ('m' in d) S.mode = d.m;
      if ('add' in d) S.b = new Date(+S.b + d.add * 1000);
      if ('now' in d) S.b = new Date();
      if ('run' in d) { if (S.run) { S.run = 0; clearInterval(tm); } else { S.run = 1; S.t0 = Date.now(); S.v = {}; tm = setInterval(() => { const n = Math.floor((Date.now() - S.t0) / 1000); S.v = { m: Math.floor(n / 60), s: n % 60 }; if (host.isConnected) { host.querySelector('[data-v=m]').value = p2(S.v.m); host.querySelector('[data-v=s]').value = p2(S.v.s); } }, 250); } }
      draw(); });
    h.addEventListener('change', e => { const t = e.target, d = t.dataset; e.stopPropagation();
      if ('sel' in d) { S.mode = ['self', 'range'].includes(t.value) ? t.value : ''; S.chip = S.mode ? '' : t.value; }
      else if ('v' in d) { S.v[d.v] = +t.value || 0; S.chip = ''; }
      else if ('t' in d) { const [x, y] = t.value.split(':'); S[d.t] = new Date(+S[d.t]); S[d.t].setHours(+x || 0, +y || 0); }
      else if ('s' in d) { S[d.s] = new Date(+S[d.s]); S[d.s].setSeconds(Math.min(59, +t.value || 0)); }
      else return; draw(); });
    h.addEventListener('input', e => { e.stopPropagation(); if ('free' in e.target.dataset) { S.txt = e.target.value; const n = parse(S.txt); host.querySelector('.sum span').textContent = S.txt ? (n ? '持續 ' + txt(n) : '看不懂，請寫成像「1分12秒」') : ''; } });
  };
  const swap = () => { const f = document.querySelector('.sheet-ov .durseg:not(.pd *)')?.closest('.lpick'); if (!f || f.style.display === 'none') return; f.style.display = 'none'; host = document.createElement('div'); host.className = 'pd'; f.after(host); wire(host); draw(); };
  new MutationObserver(swap).observe(document.body, { childList: true, subtree: true });
  open();
  async function open() {
    for (let i = 0; i < 60 && !(await dbAll('cats').catch(() => [])).length; i++) await new Promise(r => setTimeout(r, 150));
    await new Promise(r => setTimeout(r, 700));
    if (!location.hash.includes('sec=abn')) location.hash = '#/rec?sec=abn&cat=c1';
    await new Promise(r => setTimeout(r, 500));
    await openLogSheet({ catId: 'c1', type: 'symptom', preset: { tags: [I] } });
    setTimeout(() => { const o = [...document.querySelectorAll('.sheet-ov.on')].pop(), sh = o?.querySelector('.sheet'); if (!sh) return; const cd = o.querySelector('.fpcard'); if (cd) cd.style.marginBottom = '240px'; const x = o.querySelector('#lfields .lcount') || o.querySelector('.pd') || o.querySelector('.durseg'); if (x) sh.scrollTop += x.getBoundingClientRect().top - 90; }, 500);
  }
})();
