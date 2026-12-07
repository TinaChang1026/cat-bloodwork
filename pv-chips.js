'use strict';
/* v493 預覽：選項按鈕在小螢幕換成兩行時的幾種做法（只在 demo.html?pv=chips 載入，正式 app 不載入）。
   A＝維持一行、左右滑動看其他選項；B＝固定格子（一行 4 個等寬，上下對齊）；C＝下拉選單（可複選的用系統的多選清單）。
   只改畫面：A／B 是樣式，C 的下拉選了會幫你按對應的選項，存檔照常（預覽資料庫）。 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const openAll = () => document.querySelectorAll('#app details').forEach(d => d.open = true);
  const to = sel => () => { const e = [...document.querySelectorAll(sel)].find(x => x.getClientRects().length); if (e) { const sh = e.closest('.sheet'); if (sh) sh.scrollTop = e.offsetTop - 160; else window.scrollTo(0, Math.max(0, e.getBoundingClientRect().top + scrollY - 260)); } };
  const SCREENS = [
    ['看診類型', '#/event/new?cat=c1&type=visit', [to('.chips')]],
    ['定期事項：多久一次（天數）', '#/supply/new?t=care', [openAll, to('.chips')]],
    ['文件類型', '#/doc/new?cat=c1', [to('.chips')]],
    ['報告：附加類型', '#/report/new?cat=c1&kind=blood', [openAll, () => document.querySelector('#xkinds, [data-x=kinds]')?.closest('details')?.setAttribute('open', ''), to('.chips')]],
    ['日常紀錄：便便型態、顏色', '#/', [() => openLogSheet({ catId: 'c1', type: 'toilet' }), to('.sheet-ov .chips')]],
    ['日常紀錄：嘔吐內容', '#/', [() => dbGet('events', 'a2').then(e => openLogSheet({ catId: e.catId, type: e.type, existing: e })), to('.sheet-ov .chips')]],
  ];
  const VERS = [['0', '目前（換行）'], ['A', 'A 一行左右滑'], ['B', 'B 固定格子'], ['C', 'C 下拉選單']];
  const NOTE = {
    0: '目前：放不下就換到第二行，第二行常只剩一兩個',
    A: 'A：維持一行，右邊淡出，左右滑動看其他選項（選項全部看不到）',
    B: 'B：一行固定 4 格、等寬、上下對齊（還是兩行，但排得整齊）',
    C: 'C：改成下拉選單；可以選好幾個的，用系統的多選清單',
  };
  let SC = 0, V = 'A';
  const st = document.createElement('style'); document.head.append(st);
  const BAR = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:99999;display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:6px;
    padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 6px 24px rgba(0,0,0,.25)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;padding:0 8px;min-width:0;width:100%}
    .pvbar select.v{background:#fff;color:#1b64be;font-weight:500}
    .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 60px);z-index:99998;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvsel{width:100%;height:44px;min-height:44px;box-sizing:border-box;margin:0}
    select.pvsel[multiple]{height:auto;min-height:44px}`;
  const CSS = {
    A: `.pvw.chips{flex-wrap:nowrap!important;overflow-x:auto!important;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding-right:24px;
         -webkit-mask-image:linear-gradient(90deg,#000 85%,transparent);mask-image:linear-gradient(90deg,#000 85%,transparent)}
        .pvw.chips::-webkit-scrollbar{display:none}.pvw.chips > *{flex:none!important}`,
    B: `.pvw.chips{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:8px!important}
        .pvw.chips > *{width:100%!important;min-width:0!important;margin:0!important;padding-left:4px!important;padding-right:4px!important;box-sizing:border-box;text-align:center;justify-content:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`,
    C: `.pvw.chips{display:none!important}`,
  };
  const btns = g => [...g.children].filter(x => x.matches('button, label, .chipbtn'));
  const isMulti = g => /可複選/.test(g.closest('.field, .lpick')?.textContent || '') || !!g.closest('#xkinds, .xkinds');
  // 找出會換行的選項群組（和 tools/wrap.py 同一個規則）
  const mark = () => document.querySelectorAll('.chips:not(.pvw)').forEach(g => {
    if (g.closest('.pvbar') || !g.getClientRects().length) return;
    const bs = btns(g); if (bs.length < 4) return;
    if (bs.some(b => b.textContent.trim().length > 12)) return;   // PCR 病原這種長名稱清單不算
    const tops = new Set(bs.map(x => Math.round(x.getBoundingClientRect().top / 8)));
    if (tops.size > 1) g.classList.add('pvw');
  });
  const toSelect = () => document.querySelectorAll('.pvw.chips').forEach(g => {
    if (g.nextElementSibling?.classList.contains('pvsel')) return;
    const bs = btns(g), multi = isMulti(g), s = document.createElement('select'); s.className = 'pvsel';
    if (multi) s.multiple = true;
    const on = b => b.classList.contains('on') || b.getAttribute('aria-pressed') === 'true' || !!b.querySelector('input:checked');
    s.innerHTML = (multi ? '' : '<option value="">請選擇</option>') + bs.map((b, i) => `<option value="${i}" ${on(b) ? 'selected' : ''}>${esc(b.textContent.trim())}</option>`).join('');
    if (multi) s.size = Math.min(bs.length, 4);
    s.onchange = () => { const want = new Set([...s.selectedOptions].map(o => o.value).filter(Boolean)); bs.forEach((b, i) => { if (want.has(String(i)) !== on(b)) b.click(); }); };
    g.after(s);
  });
  let mo;
  const note = t => { let n = document.querySelector('.pvnote'); if (!n) { n = document.createElement('div'); n.className = 'pvnote'; document.body.append(n); } n.textContent = t; };
  const go = async () => {
    mo && mo.disconnect();
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    st.textContent = BAR;
    location.hash = '#/settings/x'; await wait(80); location.hash = SCREENS[SC][1]; await wait(1200); scrollTo(0, 0);
    for (const f of SCREENS[SC][2]) { try { await f(); } catch (e) { console.warn(e); } await wait(500); }
    mark(); st.textContent = BAR + (CSS[V] || ''); if (V === 'C') toSelect();
    for (const f of SCREENS[SC][2].slice(-1)) f();
    mo = new MutationObserver(() => { st.textContent = BAR; mark(); st.textContent = BAR + (CSS[V] || ''); if (V === 'C') toSelect(); });
    mo.observe(document.body, { childList: true, subtree: true });
    note(NOTE[V]);
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="畫面">${SCREENS.map(([n], i) => `<option value="${i}">${i + 1}. ${n}</option>`).join('')}</select>
    <select class="v" aria-label="版本">${VERS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>`;
  document.body.append(bar);
  const [sSel, vSel] = bar.querySelectorAll('select');
  sSel.onchange = () => { SC = +sSel.value; go(); };
  vSel.onchange = () => { V = vSel.value; go(); };
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (q.get('s')) { SC = Math.max(0, Math.min(SCREENS.length - 1, +q.get('s') - 1)); sSel.value = SC; }
  if (VERS.some(x => x[0] === q.get('v'))) V = q.get('v');
  vSel.value = V;
  setTimeout(go, 1500);
})();
