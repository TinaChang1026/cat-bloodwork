'use strict';
/* v520 預覽：同一款不同效期，要不要每個效期各一張卡片（只在 demo.html?pv=bat 載入，正式 app 不載入；只改示範資料與畫面） */
(() => {
  const VERS = [
    ['0', '目前（同一款一張卡，下面分批列效期）'],
    ['A', 'A 每個效期各一張卡片'],
  ];
  const NOTE = {
    0: '目前：同一款只有一張卡片，數量是全部加起來（3 包），下面一行一行列「1 包 · 效期」，開封的掛在那一批下面',
    A: 'A：每個效期各一張卡片，第三行寫「規格 · 效期」，下面「開封中 1 包 · 剩下 N 天」；右邊是這一批的數量，「使用 1」「補貨」都是對這一批。資料還是同一筆（不用搬資料），只是畫面分開',
  };
  let V = 'A';
  const orig = window.stockRow;
  const seg = a => a.filter(Boolean).map(x => `<span class="mseg">${x}</span>`).join(' · ');
  window.stockRow = function (s, ...rest) {
    const html = orig.call(this, s, ...rest);
    if (V !== 'A' || s.stock == null || !batchesOf(s).length) return html;
    const tmp = document.createElement('div'); tmp.innerHTML = html;
    const bad = tmp.querySelector('.sbad')?.outerHTML || '', unit = s.unit || supplyCat(s.cat).unit, bs = batchesOf(s);
    const keys = bs.map(b => b.expiry || ''), per = {};
    if (!isDone(s)) opensOf(s).forEach(o => { const k = keys.includes(o.exp) ? o.exp : keys[0]; (per[k] = per[k] || []).push(o); });
    return bs.map((b, i) => {
      const c = new Map(); (per[b.expiry || ''] || []).forEach(o => { const t = openLeftTxt(s, o); c.set(t, (c.get(t) || 0) + 1); });
      const opn = [...c.entries()].map(([t, n]) => `<div class="muted small">${seg([`開封中 ${fmtNum(n)} ${esc(unit)}`, t])}</div>`).join('');
      return `<div class="sup srow stk scard" data-id="${s.id}">
        <a class="supmain" href="#/supply/${s.id}/edit">${supIcon(s)}
          <div class="supname">${(s.brand || '').trim() ? `<div class="sbrand">${esc(s.brand.trim())}</div>` : ''}<b>${esc((s.brand || '').trim() ? (s.name || '') : supName(s))}</b>
            <div class="muted small">${seg([specTxt(s), b.expiry ? `效期 ${sDate(b.expiry)}` : ''])}</div>${opn}${i === 0 ? bad : ''}</div></a>
        <div class="sqty" aria-label="庫存"><b>${fmtNum(b.qty)}</b><span>${esc(unit)}</span></div>
        <div class="sbtns"><button type="button" data-act="use">使用 1</button><button type="button" class="rs" data-act="restock">補貨</button></div></div>`;
    }).join('');
  };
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
