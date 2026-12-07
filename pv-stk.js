'use strict';
/* v511 預覽：庫存卡片「使用 1」「補貨」移上去對齊（只在 demo.html?pv=stk 載入，正式 app 不載入） */
(() => {
  const VERS = [
    ['0', '目前（按鈕在卡片最下面一行）'],
    ['S1', 'S1 按鈕直排在數量下面'],
    ['S2', 'S2 按鈕直排、對齊最後一行'],
    ['S3', 'S3 數量下面 − ＋ 兩顆小按鈕'],
    ['S4', 'S4 數量欄加寬、按鈕並排在數量下面'],
  ];
  const NOTE = {
    0: '目前：使用 1、補貨 在卡片最下面另外一行，卡片比較高',
    S1: 'S1：右邊數量欄變成「數量／使用 1／補貨」上下排，緊接在數量下面，按鈕和數量同寬、上下對齊；卡片少一行',
    S2: 'S2：和 S1 一樣上下排，但按鈕往下貼齊卡片底部，和左邊最後一行文字（效期／開封中）對齊',
    S3: 'S3：數量下面放「−」「＋」兩顆圓形小按鈕並排（− ＝使用 1、＋ ＝補貨），右欄最精簡',
    S4: 'S4：數量欄加寬，「使用 1」「補貨」並排在數量下面；左邊文字欄變窄，長的那行（開封中…剩下 N 天）會斷成兩行',
  };
  let V = 'S1';
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:1fr;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 86px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    body[class*="pvS"] .srow.scard{display:grid!important;grid-template-columns:minmax(0,1fr) 72px;grid-template-rows:auto 1fr;column-gap:12px;row-gap:0}
    body[class*="pvS"] .srow.scard > .supmain{grid-column:1;grid-row:1 / 3}
    body[class*="pvS"] .srow.scard > .sqty{grid-column:2;grid-row:1;align-self:start}
    body[class*="pvS"] .srow.scard > .sbtns{grid-column:2;grid-row:2;flex-direction:column;align-items:stretch;gap:8px;margin:8px 0 0 0;padding-left:0}
    body[class*="pvS"] .srow.scard > .sbtns button{width:100%;padding:0;top:0!important;height:32px;border-radius:16px}
    body[class*="pvS"] .srow.scard > .supmain:last-child{grid-column:1 / -1}
    body.pvS2 .srow.scard > .sbtns{justify-content:flex-end}
    body.pvS3 .srow.scard > .sbtns{flex-direction:row;justify-content:center;gap:8px}
    body.pvS3 .srow.scard > .sbtns button{width:32px;height:32px;flex:none;border-radius:16px;font-size:20px;line-height:1;display:flex;align-items:center;justify-content:center}
    body.pvS4 .srow.scard{grid-template-columns:minmax(0,1fr) 136px!important}
    body.pvS4 .srow.scard > .sqty{width:136px!important}
    body.pvS4 .srow.scard > .sbtns{flex-direction:row;justify-content:flex-end;padding-left:14px!important;box-sizing:border-box}
    body.pvS4 .srow.scard > .sbtns button{flex:1;width:auto}`;
  document.head.append(st);
  // S3：按鈕文字換成 − ＋（aria-label 保留原本的意思）
  const relabel = () => document.querySelectorAll('.srow.scard .sbtns button').forEach(b => {
    if (!b.dataset.pvt) b.dataset.pvt = b.textContent;
    const t = V === 'S3' ? (b.dataset.act === 'use' ? '−' : '＋') : b.dataset.pvt;
    if (b.textContent !== t) { b.textContent = t; b.setAttribute('aria-label', b.dataset.pvt); }
  });
  new MutationObserver(relabel).observe(document.body, { childList: true, subtree: true });
  const apply = () => {
    document.body.classList.remove('pvS1', 'pvS2', 'pvS3', 'pvS4');
    if (V !== '0') document.body.classList.add('pv' + V);
    relabel();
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
