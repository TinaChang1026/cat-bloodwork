'use strict';
/* v581 預覽：報告數值列「名稱｜數值格｜單位」的排法（只在 demo.html?pv=num 載入，正式 App 不載入）
   使用者：單位後面空一大格，直接全部向右對齊？或是格子向右延伸，單位寫在格子裡面？ */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const V = [
    ['目前', '名稱｜數值格 96｜單位欄 58。單位多半只有 1～4 個字，右邊空一大格。', ''],
    ['A 全部向右對齊', '數值格加寬到 132、單位欄縮成 44（最長的「mmol/L」剛好放得下），單位貼著這一列右邊，右邊不留空。單位還是在格子外面。',
      '.irow { grid-template-columns: minmax(0, 1fr) 132px 44px !important; column-gap: 8px !important; } .irow .unit { justify-self: start; white-space: nowrap; }'],
    ['B 格子延伸到最右邊、單位寫在格子裡', '數值格延伸到這一列最右邊（184），單位用灰色小字寫在格子裡面右側，數字靠右、停在單位前面。和收費「元」、加減格的單位不同（那些在格子外面）。',
      '.irow { grid-template-columns: minmax(0, 1fr) 184px !important; column-gap: 8px !important; } .irow > input.val, .irow > select.val { grid-column: 2 !important; grid-row: 1; width: 100%; padding-right: 58px !important; } .irow > .unit { grid-column: 2 !important; grid-row: 1; justify-self: end; margin-right: 12px; pointer-events: none; z-index: 1; white-space: nowrap; } .irow > select.val { padding-right: 12px !important; } .irow:has(select.val) > .unit { display: none; }'],
    ['C 格子延伸、單位在格子裡（數字置中）', '和 B 一樣，但數字在格子中間，單位在右側。', 
      '.irow { grid-template-columns: minmax(0, 1fr) 184px !important; column-gap: 8px !important; } .irow > input.val { grid-column: 2 !important; grid-row: 1; width: 100%; padding-right: 12px !important; padding-left: 12px !important; text-align: center !important; } .irow > select.val { grid-column: 2 !important; grid-row: 1; width: 100%; } .irow > .unit { grid-column: 2 !important; grid-row: 1; justify-self: end; margin-right: 12px; pointer-events: none; z-index: 1; white-space: nowrap; } .irow:has(select.val) > .unit { display: none; }']
  ];
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.9)}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px}
    .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 56px);z-index:100002;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.9);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvnote b{color:#ffd60a;font-weight:500}`;
  document.head.append(st);
  const css = document.createElement('style'); document.head.append(css);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="版本">${V.map((v, i) => `<option value="${i}">${v[0]}</option>`).join('')}</select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  let vi = 0;
  const apply = () => { css.textContent = V[vi][2]; note.innerHTML = `<b>${V[vi][0]}</b>：${V[vi][1]}`; };
  bar.querySelector('select').onchange = e => { vi = +e.target.value; apply(); };
  apply();
  setTimeout(async () => {
    location.hash = '#/report/new?cat=c1&kind=blood'; await wait(1300);
    document.querySelector('[data-other=manual]')?.click(); await wait(600);
    const d = [...document.querySelectorAll('#app details')].find(e => /血球/.test(e.querySelector('summary')?.textContent || ''));
    if (d) { d.open = true; const ins = d.querySelectorAll('input.val'); ['6.1', '20.5', '7.0'].forEach((v, i) => { if (ins[i]) { ins[i].value = v; } }); d.scrollIntoView({ block: 'start' }); window.scrollBy(0, -130); }
  }, 1300);
})();
