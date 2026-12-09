'use strict';
/* v572 預覽：加減格統一（只在 demo.html?pv=step 載入，正式 App 不載入）
   版本：0 目前｜1 A 全部 − N ＋ 單位＝格子 148＋小欄 72、按鈕 36｜2 B 同 A、按鈕加大 44 */
(() => {
  const PAGES = {
    sup: { name: '用品編輯（數量、開封後效期、分批）', hash: '#/supply/k1/edit', open: () => { document.querySelectorAll('#app details').forEach(d => d.open = true); } },
    rs: { name: '補貨面板', hash: '#/supplies', open: () => dbGet('supplies', 'k1').then(s => openRestock(s, () => {})) },
    log: { name: '日常紀錄（次數）', hash: '#/rec?sec=daily', open: () => dbGet('events', 'a2').then(e => openLogSheet({ catId: e.catId, type: e.type, existing: e })) },
    care: { name: '定期事項完成（扣庫存）', hash: '#/supplies?tab=care', open: () => dbGet('supplies', 'c1x').then(s => openCareDone(s, () => {})).then(() => new Promise(r => setTimeout(r, 400))).then(() => { const q = document.querySelector('#cduc'); if (q && !q.value) { q.value = q.options[1]?.value || ''; q.dispatchEvent(new Event('change', { bubbles: true })); } }) },
  };
  const NOTE = [
    '目前：用品編輯、補貨、次數是「− N ＋ 單位」220 寬；定期事項完成 160 寬、單位 36；庫存分批的數量 148 寬但按鈕 44',
    'A：全部一樣「− N ＋ 單位」＝格子 148＋單位 72，按鈕 36 圓形（和用品編輯一樣）',
    'B：和 A 一樣寬，按鈕加大成 44 圓形（比較好按，數字欄變窄）',
  ];
  let P = 'sup', V = '1';
  const st = document.createElement('style');
  const S4 = ['.supf .card:not(.bcard) .frow > .fstep', '.rstock .frow > .fstep', '.sheet .frow.lcount > .fstep', '.sheet .frow.lcount > .stepper', '.cd2 .xr2 .stepper'];
  const S3 = ['.supf .card:not(.bcard) .odset > .fstep', '.bcard .bqr > .fstep'];
  const pre = (c, l) => l.map(s => `html.${c} ${s}`).join(', ');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;display:grid;grid-template-columns:1.6fr 1fr;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 56px);z-index:100002;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    /* A、B 共用：定期事項完成的加減格和其他一樣 220；分批的數量格 148 */
    ${pre('pvA', ['.cd2 .xr2 .stepper'])}, ${pre('pvB', ['.cd2 .xr2 .stepper'])} { grid-template-columns: 36px minmax(0, 1fr) 36px 72px; width: 220px; }
    ${pre('pvA', ['.cd2 .xr2 .stepper .u'])}, ${pre('pvB', ['.cd2 .xr2 .stepper .u'])} { width: auto; padding-left: 8px; }
    ${pre('pvA', ['.bcard .bqr > .fstep'])}, ${pre('pvB', ['.bcard .bqr > .fstep'])} { display: grid; grid-template-columns: 36px minmax(0, 1fr) 36px; width: 148px; gap: 0; }
    ${pre('pvA', ['.bcard .bqr > .fstep > input'])}, ${pre('pvB', ['.bcard .bqr > .fstep > input'])} { width: 100%; min-width: 0; }
    ${pre('pvA', ['.bcard .bqr > .fstep > button'])} { width: 36px; height: 36px; }
    /* B：按鈕 44 */
    ${pre('pvB', S4)} { grid-template-columns: 44px minmax(0, 1fr) 44px 72px !important; }
    ${pre('pvB', S3)} { grid-template-columns: 44px minmax(0, 1fr) 44px !important; }
    ${pre('pvB', [...S4, ...S3].map(s => s + ' > button'))} { width: 44px !important; height: 44px !important; }`;
  document.head.append(st);
  let seq = 0;
  const apply = async () => {
    const my = ++seq;
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    document.documentElement.classList.toggle('pvA', V === '1'); document.documentElement.classList.toggle('pvB', V === '2');
    const x = PAGES[P];
    if (location.hash !== x.hash) { location.hash = x.hash; await new Promise(r => setTimeout(r, 800)); } else { await route(); }
    if (my !== seq) return;
    if (x.open) await x.open();
    if (my !== seq) return;
    setTimeout(() => document.querySelector('.sheet .fstep, .sheet .stepper, #app .fstep')?.scrollIntoView({ block: 'center' }), 500);
    note.textContent = NOTE[+V];
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvp" aria-label="畫面">${Object.entries(PAGES).map(([k, x]) => `<option value="${k}">${x.name}</option>`).join('')}</select>
    <select id="pvv" aria-label="版本"><option value="0">目前</option><option value="1">A 按鈕 36</option><option value="2">B 按鈕 44</option></select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  bar.querySelector('#pvv').value = V;
  bar.querySelector('#pvp').onchange = e => { P = e.target.value; apply(); };
  bar.querySelector('#pvv').onchange = e => { V = e.target.value; apply(); };
  setTimeout(apply, 1200);
})();
