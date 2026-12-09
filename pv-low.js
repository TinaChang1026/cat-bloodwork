'use strict';
/* v582 預覽：庫存類別「合計剩 N 包」和「共 N 包」數字不一樣（只在 demo.html?pv=low 載入，正式 App 不載入）
   原因：類別合計只算提醒方式是「依類別合計」的品項；「共 N 包」是這一類全部。示範：零食 4 項，其中 1 項（2 包）是「依單品」。 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const V = [
    ['目前', ''],
    ['A 沒算進合計的品項加小字（建議）', 'a'],
    ['B 類別合計改成整類全部都算', 'b']
  ];
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.9)}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px}
    .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 56px);z-index:100002;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.92);color:#fff;font-size:13px;line-height:1.5}
    .pvnote b{color:#ffd60a;font-weight:500}
    .pvnot{color:var(--text-3, #8a8a8e)}
    #page{padding-top:56px}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="版本">${V.map((v, i) => `<option value="${i}">${v[0]}</option>`).join('')}</select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  let vi = 0;
  const NOTES = [
    '<b>目前</b>：黃色警告「零食合計剩 3 包」只算提醒方式是「依類別合計」的 3 項；右邊「共 5 包」是零食全部。「虱目魚柳」的提醒方式是「依單品」，它的 2 包沒算進合計，所以數字對不起來。',
    '<b>A</b>：提醒怎麼算不變，只在沒算進類別合計的品項下面加一行灰色小字「不算進零食合計」，一眼看得出差在哪幾項。',
    '<b>B</b>：零食合計改成整類全部都算（5 包），和「共 5 包」一樣。門檻是 3 包，所以這裡不會再提醒。缺點：設成「依單品」「依品牌」的品項會被算兩次提醒，提醒方式的設定意義變小。'
  ];
  const apply = () => {
    const v = V[vi][1];
    note.innerHTML = NOTES[vi];
    const card = [...document.querySelectorAll('.sgrp')].find(c => /零食/.test(c.querySelector('.sgname')?.textContent || ''));
    if (!card) return;
    card.querySelectorAll('.pvnot').forEach(x => x.remove());
    const w = card.querySelector('.sgwarn');
    if (w) w.style.display = v === 'b' ? 'none' : '';
    setTimeout(() => window.scrollTo(0, card.getBoundingClientRect().top + scrollY - 150), 30);
    if (v === 'a') card.querySelectorAll('.srow[data-id="pvs4"] .supname').forEach(n => { const d = document.createElement('div'); d.className = 'muted small pvnot'; d.textContent = '不算進零食合計'; n.append(d); });
  };
  bar.querySelector('select').onchange = e => { vi = +e.target.value; apply(); };
  (async () => {
    for (let i = 0; i < 60 && typeof dbPut === 'undefined'; i++) await wait(100);
    await wait(800);
    const S = (id, brand, name, stock, lowBy) => dbPut('supplies', { id, brand, name, cat: 'snack', mode: 'stock', stock, unit: '包', lowBy, spec: 35, specUnit: 'g' });
    await S('pvs1', '喵皇奴', '丁香魚', 1, 'cat');
    await S('pvs4', '喵皇奴', '虱目魚柳', 2, 'item');
    await S('pvs2', '榮師傅', '益生菌凍乾 虱目魚', 1, 'cat');
    await S('pvs3', '榮師傅', '益生菌凍乾 雞肉', 1, 'cat');
    const cl = (await dbGet('kv', 'supCatLow')) || {}; await dbPut('kv', { ...cl, snack: 3 }, 'supCatLow');
    goReplace('#/supplies');
    new MutationObserver(() => { if (!document.querySelector('.sgrp .pvmark')) { const c = [...document.querySelectorAll('.sgrp')].find(c => /零食/.test(c.textContent)); if (c) { c.classList.add('pvmark'); const m = document.createElement('i'); m.className = 'pvmark'; m.hidden = true; c.append(m); apply(); setTimeout(() => c.scrollIntoView({ block: 'start' }), 50); } } }).observe(document.body, { childList: true, subtree: true });
  })();
})();
