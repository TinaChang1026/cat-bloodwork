'use strict';
/* v492 預覽：「− N ＋ 單位」和日期格（清除）上下對齊的排版（只在 demo.html?pv=row 載入，正式 app 不載入）。
   上方選畫面、再選版本；版本只改畫面，不改資料。所有「名稱｜控制項」列：控制項欄一律 220px、左右邊緣對齊。
   A＝清除在日期格裡面；− 數字 ＋ 靠左，單位靠右切齊格子右邊。
   B＝最右邊一欄（64px）固定放 包／天／元／清除，上下同一欄；格子右邊切齊 − ＋ 的右邊（像 A 一樣的「名稱｜控制項｜最右小欄」）。
   C＝和 B 一樣，但最右欄窄一點（52px），清除改成 × 圖示。 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const k1 = f => () => dbGet('supplies', 'k1').then(s => f(s, () => {}));
  const openAll = () => document.querySelectorAll('#app details').forEach(d => d.open = true);
  const to = sel => () => { const e = [...document.querySelectorAll(sel)].find(x => x.getClientRects().length); if (e) window.scrollTo(0, Math.max(0, e.getBoundingClientRect().top + scrollY - 220)); };
  const setDate = v => () => { const i = document.querySelector('.sheet-ov input[type=date]'); if (i) { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); } };
  const SCREENS = [
    ['補貨面板（有效期限沒填）', '#/supplies', [k1(openRestock)]],
    ['補貨面板（有效期限有填）', '#/supplies', [k1(openRestock), setDate('2027-06-30')]],
    ['記錄開封面板', '#/supplies', [k1(openNextOpen)]],
    ['編輯用品：提醒門檻', '#/supply/k1/edit', [openAll, to('.fstep')]],
    ['編輯用品：開封日期、開封後效期', '#/supply/k1/edit', [openAll, to('input[name=openedAt]')]],
    ['編輯用品：購買資訊', '#/supply/k1/edit', [openAll, to('input[name=buyDate], input[name=boughtAt], input[name=store]')]],
    ['新增用品', '#/supply/new', [openAll, to('.daterow')]],
    ['新增定期事項', '#/supply/new?t=care', [openAll, to('input[name=lastDone]')]],
    ['編輯定期事項', '#/supply/c2x/edit', [openAll, to('input[name=lastDone]')]],
    ['定期事項完成面板（日期）', '#/supplies?tab=care', [() => dbGet('supplies', 'c2x').then(s => openCareDone(s, () => {}))]],
  ];
  const VERS = [['0', '目前'], ['A', 'A 清除在格子裡'], ['B', 'B 清除在外面（最右欄）'], ['C', 'C 清除改成 ×']];
  const NOTE = {
    0: '目前的樣子',
    A: 'A：清除在日期格裡面；− 數字 ＋ 靠左，單位靠右切齊格子右邊',
    B: 'B：最右邊一欄固定放 包／天／元／清除，上下同一欄；清除一律顯示（沒填時按了沒反應）；平均單價也是框＋元',
    C: 'C：和 B 一樣，最右欄窄一點，清除改成 ×',
  };
  let SC = 0, V = 'B';
  const st = document.createElement('style'); document.head.append(st);
  const BAR = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:99999;display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:6px;
    padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 6px 24px rgba(0,0,0,.25)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;padding:0 8px;min-width:0;width:100%}
    .pvbar select.v{background:#fff;color:#1b64be;font-weight:500}
    .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 60px);z-index:99998;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}`;
  // 共用：每一列「名稱｜控制項 220px」
  const BASE = `
    .frow.pvr{display:grid!important;grid-template-columns:minmax(0,1fr) 220px!important;column-gap:12px!important;align-items:center!important}
    .frow.pvr > .pvc{grid-column:2!important;width:220px;min-width:0;display:block}
    .pvc > *{margin:0!important}
    .pvc > input.wide, .pvc > select, .pvc > input:not([type=date]):only-child{width:100%!important;max-width:none!important;height:44px;box-sizing:border-box}
    .pvc .fstep{display:grid!important;column-gap:0!important;align-items:center;width:100%!important;max-width:none!important;height:44px}
    .pvc .fstep > button[data-d="-1"]{order:1!important;width:36px!important;height:36px!important}
    .pvc .fstep > input{order:2!important;width:100%!important;min-width:0!important;height:44px;text-align:center;padding:0!important}
    .pvc .fstep > button[data-d="1"]{order:3!important;width:36px!important;height:36px!important}
    .pvc .fstep > .u{order:4!important;width:auto!important;margin:0!important;padding:0!important;font-size:16px}
    .pvc .odset{display:grid!important;align-items:center;width:100%!important;column-gap:0!important;gap:0!important}
    .pvc .odset > .fstep > .u{display:none!important}
    .pvc .odset > select{width:100%!important;height:44px;margin:0!important;box-sizing:border-box}
    .pvc .dwrap{display:grid!important;align-items:center;width:100%!important;max-width:none!important;column-gap:0!important}
    .pvc .dwrap .sdw, .pvc .dwrap input[type=date]{width:100%!important;max-width:none!important;min-width:0!important;height:44px;box-sizing:border-box}
    .pvc > .sdw, .pvc > .sdw input[type=date]{width:100%!important;max-width:none!important;height:44px;box-sizing:border-box}
    .pvc .sdw .sdv{justify-content:center!important;padding:0 12px!important}
    .pvc > input.short{width:100%!important;max-width:none!important;height:44px!important;min-height:44px!important;box-sizing:border-box}
    .pvc > .u{text-align:center}`;
  const tail = w => `
    .pvc .fstep{grid-template-columns:36px minmax(0,1fr) 36px ${w}px!important}
    .pvc .fstep > .u{text-align:center!important;padding-left:8px!important}
    .pvc .odset{grid-template-columns:minmax(0,1fr) ${w}px!important}
    .pvc .odset > .fstep{grid-template-columns:36px minmax(0,1fr) 36px!important}
    .pvc .odset > select{margin-left:8px!important;width:calc(100% - 8px)!important;padding:0 4px!important;text-align:center}
    .pvc .dwrap{grid-template-columns:minmax(0,1fr) ${w}px!important}
    .pvc .dwrap .dclr{position:static!important;grid-column:2;width:auto!important;height:44px;padding:0 0 0 8px!important;text-align:center;display:block!important}
    .frow.pvr .pvc .dwrap .dclr[hidden]{display:block!important;visibility:visible!important}
    .pvc:has(> input.short), .pvc:has(> .pvbox){display:grid!important;grid-template-columns:minmax(0,1fr) ${w}px;align-items:center}
    .pvc > .u{padding-left:8px;text-align:center;line-height:44px;align-self:center}
    .pvc > .pvbox{display:flex;align-items:center;justify-content:center;height:44px;box-sizing:border-box;border:1px solid var(--line);border-radius:12px;font-size:16px;color:var(--text);font-variant-numeric:tabular-nums}
    .pvc > #unitp{display:none!important}
    .pvc .dwrap .sdw .sdv{padding:0 12px!important}

    .pvc > .sdw{width:calc(100% - ${w}px)!important}`;
  const CSS = {
    A: BASE + `
    .pvc .fstep{grid-template-columns:36px minmax(0,1fr) 36px 44px!important}
    .pvc .fstep > .u{text-align:right!important}
    .pvc .odset{grid-template-columns:minmax(0,1fr) 72px!important;column-gap:8px!important}
    .pvc .odset > .fstep{grid-template-columns:36px minmax(0,1fr) 36px!important}
    .pvc .dwrap{grid-template-columns:minmax(0,1fr)!important;position:relative}
    .pvc .dwrap .dclr{position:absolute!important;right:0;top:0;bottom:0;width:52px!important}
    .pvc .dwrap .sdw .sdv{padding:0 52px!important}
    .pvc:has(> input.short){display:grid!important;grid-template-columns:minmax(0,1fr) 44px}
    .pvc > input.short + .u{text-align:right}`,
    B: BASE + tail(64),
    C: BASE + tail(52) + `.pvc .dwrap .dclr{font-size:0!important}.pvc .dwrap .dclr::after{content:'×';font-size:24px;line-height:44px;color:var(--text-2)}`,
  };
  // B／C：平均單價改成「框＋元」，沒有資料就空白（框裡只放數字）
  const upBox = () => {
    if (V !== 'B' && V !== 'C') return;
    const u = document.getElementById('unitp'); if (!u || !u.parentElement.classList.contains('pvc')) return;
    let box = document.getElementById('pvup');
    if (!box) { box = document.createElement('span'); box.className = 'pvbox'; box.id = 'pvup'; const un = document.createElement('span'); un.className = 'u'; un.textContent = '元'; u.after(box, un); }
    const m = u.textContent.match(/[\d.,]+/); const v = m ? m[0] : ''; if (box.textContent !== v) box.textContent = v;
  };
  const wrapRows = () => {
    if (V === '0') return;
    upBox();
    document.querySelectorAll('.frow:not(.pvr)').forEach(r => {
      if (r.closest('.pvbar') || r.children.length < 2) return;
      const kids = [...r.children].slice(1), w = document.createElement('div'); w.className = 'pvc';
      kids.forEach(k => w.appendChild(k)); r.appendChild(w); r.classList.add('pvr');
    });
    upBox();
  };
  let mo;
  const note = t => { let n = document.querySelector('.pvnote'); if (!n) { n = document.createElement('div'); n.className = 'pvnote'; document.body.append(n); } n.textContent = t; };
  const go = async () => {
    mo && mo.disconnect();
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    st.textContent = BAR + (CSS[V] || '');
    location.hash = '#/settings/x'; await wait(80);
    location.hash = SCREENS[SC][1]; await wait(1200); scrollTo(0, 0);
    for (const f of SCREENS[SC][2]) { try { await f(); } catch (e) { console.warn(e); } await wait(500); }
    wrapRows(); mo = new MutationObserver(wrapRows); mo.observe(document.body, { childList: true, subtree: true });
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
  if (q.get('v')) { V = VERS.find(x => x[0] === q.get('v')) ? q.get('v') : V; }
  vSel.value = V;
  setTimeout(go, 1500);
})();
