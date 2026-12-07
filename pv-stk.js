'use strict';
/* v511 預覽：庫存卡片「使用 1」「補貨」移上去對齊；v512 以 S1 為基礎再給幾種（只在 demo.html?pv=stk 載入，正式 app 不載入） */
(() => {
  const VERS = [
    ['0', '目前（按鈕在卡片最下面一行）'],
    ['S1', 'S1 按鈕直排在數量下面'],
    ['T1', 'T1 分隔線拉長到整欄'],
    ['T2', 'T2 右欄上下置中、不要分隔線'],
    ['T3', 'T3 圖示和文字靠上，和數量同一條線'],
    ['T4', 'T4 右欄淺灰底小方塊'],
    ['T5', 'T5 沒有分隔線、按鈕矮一點'],
  ];
  const NOTE = {
    0: '目前：使用 1、補貨 在卡片最下面另外一行',
    S1: 'S1：右邊一欄「數量／使用 1／補貨」上下排，緊接在數量下面',
    T1: 'T1：同 S1，數量左邊的分隔線往下拉到卡片底，整個右欄用一條線和左邊分開',
    T2: 'T2：同 S1，但拿掉分隔線，數量＋兩顆按鈕整組在卡片裡上下置中（和左邊圖示同一條中線）',
    T3: 'T3：同 S1，但左邊圖示和文字改成靠上，品牌名稱和數量的頂端對齊；文字少的卡片下面留白',
    T4: 'T4：右欄變成一個淺灰底圓角小方塊，裡面是數量和兩顆按鈕，不要分隔線',
    T5: 'T5：同 S1 但沒有分隔線，按鈕矮一點（28px），右欄比較輕',
  };
  let V = 'S1';
  const B = 'body.pvS';
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:1fr;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 86px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    ${B} .srow.scard{display:grid!important;grid-template-columns:minmax(0,1fr) 72px;grid-template-rows:auto 1fr;column-gap:12px;row-gap:0}
    ${B} .srow.scard > .supmain{grid-column:1;grid-row:1 / 3}
    ${B} .srow.scard > .sqty{grid-column:2;grid-row:1;align-self:start}
    ${B} .srow.scard > .sbtns{grid-column:2;grid-row:2;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:8px;margin:8px 0 0 0;padding-left:0}
    ${B} .srow.scard > .sbtns button{width:100%;padding:0;top:0!important;height:32px;border-radius:16px}
    ${B} .srow.scard > .supmain:last-child{grid-column:1 / -1}
    ${B}.pvST1 .srow.scard{grid-template-columns:minmax(0,1fr) 86px}
    ${B}.pvST1 .srow.scard > .sqty{width:86px!important}
    ${B}.pvST1 .srow.scard > .sbtns{border-left:1px solid var(--line);padding:8px 0 0 14px;margin:0;align-self:stretch}
    ${B}.pvST2 .srow.scard{grid-template-rows:1fr auto auto 1fr}
    ${B}.pvST2 .srow.scard > .supmain{grid-row:1 / 5}
    ${B}.pvST2 .srow.scard > .sqty{grid-row:2;border-left:0;padding-left:0;justify-content:center}
    ${B}.pvST2 .srow.scard > .sbtns{grid-row:3}
    ${B}.pvST3 .srow.scard > .supmain{align-items:flex-start}
    ${B}.pvST4 .srow.scard{grid-template-columns:minmax(0,1fr) 84px;grid-template-rows:auto auto 1fr}
    ${B}.pvST4 .srow.scard > .supmain{grid-row:1 / 4}
    ${B}.pvST4 .srow.scard > .sqty{width:84px!important;border-left:0;padding:8px 0 0;background:var(--surface-2,rgba(120,120,128,.12));border-radius:14px 14px 0 0;justify-content:center}
    ${B}.pvST4 .srow.scard > .sbtns{background:var(--surface-2,rgba(120,120,128,.12));border-radius:0 0 14px 14px;margin:0;padding:6px 8px 8px;align-self:start}
    ${B}.pvST4 .srow.scard > .sbtns button{height:30px}
    ${B}.pvST4 .srow.scard > .sbtns button[data-act="use"]{background:var(--surface)}
    ${B}.pvST5 .srow.scard > .sqty{border-left:0;padding-left:0}
    ${B}.pvST5 .srow.scard > .sbtns{gap:6px;margin-top:6px}
    ${B}.pvST5 .srow.scard > .sbtns button{height:28px;border-radius:14px}`;
  document.head.append(st);
  const apply = () => {
    [...document.body.classList].filter(c => c.startsWith('pvS')).forEach(c => document.body.classList.remove(c));
    if (V !== '0') document.body.classList.add('pvS', 'pvS' + V);
    if (!location.hash.startsWith('#/supplies')) location.hash = '#/supplies';
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvv" aria-label="版本">${VERS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (VERS.some(x => x[0] === q.get('v'))) V = q.get('v');
  bar.querySelector('#pvv').value = V; note.textContent = NOTE[V];
  bar.querySelector('#pvv').onchange = e => { V = e.target.value; note.textContent = NOTE[V]; apply(); };
  setTimeout(apply, 1200);
})();
