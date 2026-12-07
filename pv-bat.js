'use strict';
/* v520 預覽：每個效期各一張卡片（A 已上線）之後，類別的「共 N 項」算款數還是卡片張數（只在 demo.html?pv=bat 載入，正式 app 不載入；只改示範資料與畫面） */
(() => {
  const VERS = [
    ['N', '共 N 項＝算款數（目前）'],
    ['C', '共 N 項＝算卡片張數'],
    ['P', '共 N 包／罐＝算總數量'],
    ['NW', '款數＋補貨提醒改短「這款剩 N 包，該補貨」'],
    ['PW', '總數量＋補貨提醒改短「這款剩 N 包，該補貨」'],
  ];
  const NOTE = {
    N: '目前：Acana 有 3 張卡片（3 個效期）還是算 1 款。補貨提醒寫「庫存剩 3 包」，但放在只寫「1 包」的卡片上，容易看不懂',
    C: '算卡片：Acana 3 張卡片就算 3，和看到的卡片數一樣',
    P: '算總數量：標題寫這一類全部加起來「共 N 包」（罐頭寫「共 N 罐」）；同一類單位不一樣（例如有包又有袋）時改寫「共 N 項」',
    NW: '標題照舊算款數；補貨提醒改短成「這款剩 3 包，該補貨」：一行放得下，也和卡片上這一批的「1 包」分得清楚（只有一批時寫「剩 1 包，該補貨」）',
    PW: '標題寫總數量「共 N 包」＋補貨提醒改短「這款剩 3 包，該補貨」',
  };
  let V = 'PW';
  const fix = () => {
    const P = V === 'P' || V === 'PW', C = V === 'C', W = V === 'NW' || V === 'PW';
    document.querySelectorAll('.sgrp:not(.sgdone)').forEach(g => {
      const c = g.querySelector('.sgcnt'), cards = [...g.querySelectorAll('.sup')]; if (!c || !cards.length) return;
      let t = c.textContent;
      if (C) t = `共 ${cards.length} 項`;
      if (P) { const us = new Set(cards.map(x => x.querySelector('.sqty span')?.textContent)), n = cards.reduce((a, x) => a + (+x.querySelector('.sqty b')?.textContent || 0), 0); if (us.size === 1) t = `共 ${n} ${[...us][0]}`; }
      if (c.textContent !== t) c.textContent = t;
    });
    if (W) document.querySelectorAll('.sup .sbad .badge').forEach(bd => { const id = bd.closest('.sup').dataset.id, many = document.querySelectorAll(`.sup[data-id="${id}"]`).length > 1; for (const n of bd.childNodes) if (n.nodeType === 3 && n.nodeValue.includes('庫存剩')) n.nodeValue = n.nodeValue.replace('庫存剩', many ? '這款剩' : '剩').replace('，該補貨囉！', '，該補貨'); });
  };
  new MutationObserver(fix).observe(document.body, { childList: true, subtree: true });
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:1fr;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 86px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}`;
  document.head.append(st);
  // 示範資料：Acana 農場盛宴 1.8 kg 三個效期，前兩批各開了一包
  const seed = async () => {
    const T = today(), e1 = addDays(T, 27), e2 = addDays(T, 192), e3 = addDays(T, 325);
    await dbPut('supplies', { id: 'pvb1', name: '農場盛宴', brand: 'Acana 愛肯拿', cat: 'dry', mode: 'stock', stock: 3, unit: '包', lowAt: 3, lowBy: 'item', spec: 1.8, specUnit: 'kg',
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
  bar.querySelector('#pvv').onchange = e => { V = e.target.value; note.textContent = NOTE[V]; route(); };
  setTimeout(async () => { await seed(); apply(); }, 1200);
})();
