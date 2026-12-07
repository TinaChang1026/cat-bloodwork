'use strict';
/* 預覽「年月日格子的提示字與日期要放哪裡」用（只在 demo.html?pv=date 載入，正式 app 不載入）。
   上方選畫面、再選版本；版本同時套用到灰色提示字（沒填）和日期（有填），只改畫面，不改資料。 */
(() => {
  const VERS = [
    ['0', '目前', ''],
    ['A', 'A 置中', 'center'],
    ['B', 'B 靠右', 'flex-end'],
    ['C', 'C 年 / 月 / 日・靠左', 'flex-start', 1],
    ['D', 'D 年 / 月 / 日・置中', 'center', 1],
    ['E', 'E 年 / 月 / 日・靠右', 'flex-end', 1],
  ];
  const k1 = f => `dbGet('supplies','k1').then(s=>${f}(s,()=>{}))`;
  const SCREENS = [
    ['編輯用品：開封、購買日期都沒填', '#/supply/k1/edit', "document.querySelectorAll('#app details').forEach(d=>d.open=true);document.querySelector('details:has(#expcalc)')?.scrollIntoView()"],
    ['編輯用品：開封日期有填、購買日期沒填', '#/supply/k1/edit', "document.querySelectorAll('#app details').forEach(d=>d.open=true);const i=document.querySelector('input[name=openedAt]');i.value='2026-12-01';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('details:has(#expcalc)')?.scrollIntoView()"],
    ['新增用品（全部沒填）', '#/supply/new', "document.querySelectorAll('#app details').forEach(d=>d.open=true);document.querySelector('.daterow')?.scrollIntoView({block:'center'})"],
    ['新增定期事項：上次執行的日期（有填）', '#/supply/new?t=care', "document.querySelector('input[name=lastDone]')?.scrollIntoView({block:'center'})"],
    ['補貨面板：有效期限（沒填）', '#/supplies', k1('openRestock')],
    ['補貨面板：有效期限（有填）', '#/supplies', k1('openRestock') + ".then(()=>new Promise(r=>setTimeout(r,500))).then(()=>{const i=document.querySelector('.sheet-ov input[type=date]');i.value='2027-06-30';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))})"],
    ['記錄開封面板', '#/supplies', k1('openNextOpen')],
    ['使用面板：日期', '#/supplies', k1('openUseSheet')],
    ['定期事項完成面板', '#/supplies?tab=care', "dbGet('supplies','c2x').then(s=>openCareDone(s,()=>{}))"],
  ];
  let SC = 0, V = VERS[0];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const st = document.createElement('style'); document.head.append(st);
  const BAR = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:99999;display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:6px;
    padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 6px 24px rgba(0,0,0,.25)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;padding:0 8px;min-width:0;width:100%}
    .pvbar select.v{background:#fff;color:#1b64be;font-weight:500}`;
  const SP = '年 / 月 / 日';
  const spaced = () => document.querySelectorAll('.sdv').forEach(t => {
    if (V[3] && t.textContent === '年/月/日') t.textContent = SP;
    if (!V[3] && t.textContent === SP) t.textContent = '年/月/日';
  });
  const apply = () => {
    st.textContent = BAR + (V[2] ? `.sdw .sdv{justify-content:${V[2]}!important;padding:0 12px!important;text-align:${V[2] === 'flex-end' ? 'right' : V[2] === 'center' ? 'center' : 'left'}!important}
      .usesheet .usdate .sdw .sdv{padding:0 10px!important}
      ${V[2] === 'flex-end' ? '.dwrap .sdw .sdv{padding-right:60px!important}' : V[2] === 'center' ? '.dwrap .sdw .sdv{padding:0 52px!important}' : ''}` : '');
    spaced();
  };
  new MutationObserver(() => { if (V[3] || document.querySelector('.sdv')?.textContent === SP) spaced(); }).observe(document.body, { childList: true, subtree: true, characterData: true });
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="畫面">${SCREENS.map(([n], i) => `<option value="${i}">${i + 1}. ${n}</option>`).join('')}</select>
    <select class="v" aria-label="版本">${VERS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>`;
  document.body.append(bar);
  const go = async () => {
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    location.hash = '#/settings/x'; await wait(80);
    location.hash = SCREENS[SC][1]; await wait(1100); scrollTo(0, 0);
    try { if (SCREENS[SC][2]) await eval(SCREENS[SC][2]); } catch (e) { console.warn(e); }
    await wait(500); apply();
    const tg = SCREENS[SC][3] && [...document.querySelectorAll(SCREENS[SC][3])].find(e => e.getClientRects().length && e.getBoundingClientRect().top > 0); if (tg) { await wait(300); window.scrollTo(0, Math.max(0, tg.getBoundingClientRect().top + window.scrollY - 300)); }
  };
  const [sSel, vSel] = bar.querySelectorAll('select');
  sSel.onchange = () => { SC = +sSel.value; go(); };
  vSel.onchange = () => { V = VERS.find(x => x[0] === vSel.value); apply(); };
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (q.get('s')) { SC = Math.max(0, Math.min(SCREENS.length - 1, +q.get('s') - 1)); sSel.value = SC; }
  if (q.get('v')) { V = VERS.find(x => x[0] === q.get('v')) || V; vSel.value = V[0]; }
  apply(); setTimeout(go, 1500);
})();
