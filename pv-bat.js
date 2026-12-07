'use strict';
/* v520 預覽：每個效期各一張卡片（A 已上線）之後，類別的「共 N 項」算款數還是卡片張數（只在 demo.html?pv=bat 載入，正式 app 不載入；只改示範資料與畫面） */
(() => {
  const VERS = [
    ['N', '共 N 項＝算款數（目前）'],
    ['C', '共 N 項＝算卡片張數'],
  ];
  const NOTE = {
    N: '目前：Acana 農場盛宴雖然有 3 張卡片（3 個效期），還是算 1 款，所以飼料寫「共 2 項」',
    C: '改成算卡片：Acana 有 3 張卡片就算 3，飼料寫「共 4 項」，和看到的卡片數一樣',
  };
  let V = 'N';
  const fix = () => { if (V !== 'C') return; document.querySelectorAll('.sgrp').forEach(g => { const c = g.querySelector('.sgcnt'), n = g.querySelectorAll('.sup').length; if (c && n && c.textContent !== `共 ${n} 項`) c.textContent = `共 ${n} 項`; }); };
  new MutationObserver(fix).observe(document.body, { childList: true, subtree: true });
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:1fr;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 86px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}`;
  document.head.append(st);
  // 示範資料：Acana 農場盛宴 1.8 kg 三個效期，前兩批各開了一包
  const seed = async () => {
    const T = today(), e1 = addDays(T, 27), e2 = addDays(T, 192), e3 = addDays(T, 325);
    await dbPut('supplies', { id: 'pvb1', name: '農場盛宴', brand: 'Acana 愛肯拿', cat: 'dry', mode: 'stock', stock: 3, unit: '包', lowAt: 1, lowBy: 'item', spec: 1.8, specUnit: 'kg',
      batches: [{ id: 'b1', qty: 1, expiry: e1 }, { id: 'b2', qty: 1, expiry: e2 }, { id: 'b3', qty: 1, expiry: e3 }],
      openedAt: addDays(T, -25), opens: [{ id: 'o1', d: addDays(T, -25), exp: e1 }, { id: 'o2', d: addDays(T, -2), exp: e2 }], openDays: 30 });
  };
  const apply = () => { if (location.hash !== '#/supplies') location.hash = '#/supplies'; else route(); };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvv" aria-label="版本">${VERS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (VERS.some(x => x[0] === q.get('v'))) V = q.get('v');
  bar.querySelector('#pvv').value = V; note.textContent = NOTE[V];
  bar.querySelector('#pvv').onchange = e => { V = e.target.value; note.textContent = NOTE[V]; apply(); };
  setTimeout(async () => { await seed(); apply(); }, 1200);
})();
