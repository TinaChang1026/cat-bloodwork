'use strict';
/* v605 預覽：分析（血檢圖表）的時間區間（只在 demo.html?pv=rng 載入，正式 App 不載入）
   使用者：時間區間可以優化嗎，目前好限制（只有 全部／近 3 年／近 2 年／近 1 年）。上方選版本，下面的圖表可以實際切換區間。 */
(() => {
  const V = [
    ['目前：全部／近 3 年／近 2 年／近 1 年', 'now'],
    ['A：分段切換＋自訂（3 個月／半年／1 年／全部／自訂）', 'A'],
    ['B：可左右滑的膠囊（1 個月～3 年、全部、自訂）', 'B'],
    ['C：下拉選單＋自訂起訖日期', 'C'],
  ];
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.9)}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px}
    .pvrng{margin:0 0 12px}
    .pvrng .seg{margin:0}
    .pvrng .chips-nav.scroll{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0}
    .pvrng .chips-nav.scroll::-webkit-scrollbar{display:none}
    .pvrng .chips-nav.scroll .chipbtn{flex:none}
    .pvcus{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:8px;align-items:center;margin-top:10px}
    .pvcus input{height:44px;width:100%;min-width:0;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--text);font-size:15px;text-align:center;padding:0 6px}
    .pvcus span{color:var(--text-2);font-size:14px}
    .pvsel{height:44px;width:100%;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--text);font-size:16px;text-align:center;text-align-last:center}
    .pvhint{font-size:13px;color:var(--text-2);margin-top:6px;text-align:center}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="版本">${V.map((v, i) => `<option value="${i}">${v[0]}</option>`).join('')}</select>`;
  document.body.append(bar);
  let vi = +(sessionStorage.getItem('pvrng') || 1);
  bar.querySelector('select').value = vi;
  bar.querySelector('select').onchange = ev => { vi = +ev.target.value; try { sessionStorage.setItem('pvrng', vi); } catch {} setRange(vi === 0 ? 'all' : rngNow()); };

  // 區間：1m／3m／6m／1y／2y／3y／all／c:起~迄
  const M = { '1m': 1, '3m': 3, '6m': 6, '1y': 12, '2y': 24, '3y': 36 };
  const parse = r => { const m = /^c:(\d{4}-\d\d-\d\d)?~(\d{4}-\d\d-\d\d)?$/.exec(r || ''); return m ? { from: m[1] || null, to: m[2] || null } : null; };
  const rngNow = () => new URLSearchParams(location.hash.split('?')[1] || '').get('range') || 'all';
  window.rangeFrom = r => { const c = parse(r); if (c) return c.from; return M[r] ? addMonths(today(), -M[r]) : null; };
  const so = window.seriesOf;
  window.seriesOf = (ctx, key, from) => { const c = parse(rngNow()); let p = so(ctx, key, from); if (c?.to) p = p.filter(x => x.date <= c.to); return p; };
  const setRange = r => { const u = new URLSearchParams(location.hash.split('?')[1] || ''); u.set('range', r); goReplace(location.hash.split('?')[0] + '?' + u.toString()); };
  window._pvSetRange = setRange;

  const fmt = d => d ? d.replace(/-/g, '/') : '';
  const cusHTML = r => { const c = parse(r) || {}; return `<div class="pvcus"><input type="date" id="pvf" value="${c.from || ''}" aria-label="開始"><span>～</span><input type="date" id="pvt" value="${c.to || ''}" aria-label="結束"></div>`; };
  const ui = () => {
    const nav = [...document.querySelectorAll('.chips-nav')].find(n => n.querySelector('a[href*="range="]') && /tab=charts|sec=charts/.test(location.hash + n.innerHTML));
    if (!nav || nav.dataset.pv === String(vi) + rngNow()) return;
    const r = rngNow(), c = parse(r);
    const a = (k, l) => `<a href="#" class="${(k === r || (k === 'c' && c)) ? 'on' : ''}" data-r="${k}">${l}</a>`;
    const ch = (k, l) => `<a href="#" class="chipbtn ${(k === r || (k === 'c' && c)) ? 'on' : ''}" data-r="${k}">${l}</a>`;
    let h = '';
    if (vi === 0) { nav.dataset.pv = '0' + r; return; }
    if (vi === 1) h = `<nav class="seg segc">${[['3m', '3 個月'], ['6m', '半年'], ['1y', '1 年'], ['all', '全部'], ['c', '自訂']].map(x => a(...x)).join('')}</nav>${c ? cusHTML(r) : ''}`;
    if (vi === 2) h = `<div class="chips-nav scroll">${[['1m', '近 1 個月'], ['3m', '近 3 個月'], ['6m', '近半年'], ['1y', '近 1 年'], ['2y', '近 2 年'], ['3y', '近 3 年'], ['all', '全部'], ['c', '自訂']].map(x => ch(...x)).join('')}</div>${c ? cusHTML(r) : ''}`;
    if (vi === 3) h = `<select class="pvsel" id="pvsel" aria-label="期間">${[['1m', '近 1 個月'], ['3m', '近 3 個月'], ['6m', '近半年'], ['1y', '近 1 年'], ['2y', '近 2 年'], ['3y', '近 3 年'], ['all', '全部期間'], ['c', '自訂起訖日期…']].map(([k, l]) => `<option value="${k}" ${(k === r || (k === 'c' && c)) ? 'selected' : ''}>${l}</option>`).join('')}</select>${c ? cusHTML(r) : ''}`;
    const w = document.createElement('div'); w.className = 'pvrng'; w.innerHTML = h; w.dataset.pv = String(vi) + r;
    nav.replaceWith(w);
    w.querySelectorAll('[data-r]').forEach(x => x.onclick = ev => { ev.preventDefault(); const k = x.dataset.r; setRange(k === 'c' ? `c:${addMonths(today(), -6)}~${today()}` : k); });
    const sel = w.querySelector('#pvsel'); if (sel) sel.onchange = () => setRange(sel.value === 'c' ? `c:${addMonths(today(), -6)}~${today()}` : sel.value);
    const f = w.querySelector('#pvf'), t = w.querySelector('#pvt');
    if (f) [f, t].forEach(x => x.onchange = () => setRange(`c:${f.value}~${t.value}`));
  };
  new MutationObserver(() => ui()).observe(document.body, { childList: true, subtree: true });
  (async () => {
    for (let i = 0; i < 60 && typeof dbAll !== 'function'; i++) await new Promise(r => setTimeout(r, 100));
    await new Promise(r => setTimeout(r, 1200));
    const cats = await dbAll('cats'); if (!cats.length) return;
    if (!/tab=charts|sec=charts/.test(location.hash)) location.hash = catURL(cats[0].id, { tab: 'charts', range: '1y' });
  })();
})();
