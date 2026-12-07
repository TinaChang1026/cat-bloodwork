'use strict';
/* v521 預覽：庫存卡片「開封中 N 包 · 剩下 N 天」要不要改藍色（只在 demo.html?pv=opc 載入，正式 app 不載入；只改畫面顏色） */
(() => {
  const VERS = [['0', '目前：灰色'], ['A', 'A 整行藍色'], ['B', 'B 只有「開封中 N 包」藍色']];
  const NOTE = {
    0: '目前：開封中那一行和規格、效期一樣是灰色',
    A: 'A：整行「開封中 1 包 · 剩下 28 天」都是藍色，一眼看出哪一批開了',
    B: 'B：只有「開封中 1 包」是藍色，「剩下 28 天」維持灰色；快到期時下面照樣有紅色提醒',
  };
  let V = 'B';
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 86px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    body.pvA .pvop, body.pvA .pvop *, body.pvB .pvop .mseg:first-child { color: var(--accent-ink) }`;
  document.head.append(st);
  const tag = () => document.querySelectorAll('.srow.stk .supname > div.muted').forEach(d => { if (/^\s*(•\s*)?開封中/.test(d.textContent) && !d.classList.contains('pvop')) d.classList.add('pvop'); });
  new MutationObserver(tag).observe(document.body, { childList: true, subtree: true });
  const seed = async () => {
    const T = today(), e1 = addDays(T, 27), e2 = addDays(T, 192), e3 = addDays(T, 325);
    await dbPut('supplies', { id: 'pvb1', name: '農場盛宴', brand: 'Acana 愛肯拿', cat: 'dry', mode: 'stock', stock: 3, unit: '包', lowAt: 1, lowBy: 'item', spec: 1.8, specUnit: 'kg',
      batches: [{ id: 'b1', qty: 1, expiry: e1 }, { id: 'b2', qty: 1, expiry: e2 }, { id: 'b3', qty: 1, expiry: e3 }],
      openedAt: addDays(T, -25), opens: [{ id: 'o1', d: addDays(T, -25), exp: e1 }, { id: 'o2', d: addDays(T, -2), exp: e2 }], openDays: 30 });
  };
  const set = v => { V = v; document.body.classList.remove('pvA', 'pvB'); if (v !== '0') document.body.classList.add('pv' + v); note.textContent = NOTE[v]; };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="版本">${VERS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (VERS.some(x => x[0] === q.get('v'))) V = q.get('v');
  bar.querySelector('select').value = V; set(V);
  bar.querySelector('select').onchange = e => set(e.target.value);
  setTimeout(async () => { await seed(); if (location.hash !== '#/supplies') location.hash = '#/supplies'; else route(); }, 1200);
})();
