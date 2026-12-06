'use strict';
/* 預覽「開封備註」用（只在 demo.html?pv=open 載入，正式 app 不載入）。
   上方切換列：選畫面（庫存列表、使用面板、編輯用品 → 開封效期）＋「目前／改後」。
   改後＝①使用面板日期下面多一列「開封備註」 ②編輯用品的開封效期多一欄「開封備註」 ③庫存列表與使用面板上方顯示備註。 */
(() => {
  let AFTER = false, SC = 0;
  const NOTE = '放冰箱上層';
  const SCREENS = [
    ['庫存列表', '#/supplies'],
    ['使用面板（點「使用 1」）', '#/supplies', () => document.querySelector('.sup[data-id="k1"] [data-act="use"]')?.click()],
    ['編輯用品 → 開封效期', '#/supply/k1/edit', () => { const d = document.querySelector('#optopen'); if (d) { d.open = true; setTimeout(() => d.scrollIntoView({ block: 'start' }), 50); } }],
  ];
  const seed = async () => {
    for (let i = 0; i < 60; i++) { try { if (await dbGet('supplies', 'k1')) break; } catch {} await new Promise(r => setTimeout(r, 200)); }
    const s = await dbGet('supplies', 'k1'); s.openedAt = addDays(today(), -4); await dbPut('supplies', s);
  };
  const fix = () => {
    if (!AFTER) return;
    // ③ 庫存列表：「已開封 N 天」後面接備註
    document.querySelectorAll('.sup[data-id="k1"] .supname .muted').forEach(m => {
      if (m.dataset.pv) return; m.dataset.pv = '1';
      m.innerHTML = m.innerHTML.replace(/(已開封 \d+ 天)/, `$1 · ${NOTE}`);
    });
    // ① 使用面板
    const us = document.querySelector('.usesheet');
    if (us && !us.dataset.pv) {
      us.dataset.pv = '1';
      const meta = us.querySelector('.usnm .muted'); if (meta) meta.textContent += ` · ${NOTE}`;
      us.querySelector('.uslist').insertAdjacentHTML('beforeend', '<label class="usdate pvnote"><span>開封備註</span><input name="openNote" placeholder="例如：放冰箱" autocomplete="off"></label>');
      const ch = us.querySelector('[data-a=open] small'); if (ch) ch.textContent += '、備註';
    }
    // ② 編輯用品 → 開封效期
    const od = document.querySelector('#optopen .odset')?.closest('.frow');
    if (od && !document.querySelector('#pvonote')) {
      od.insertAdjacentHTML('afterend', `<label class="field" id="pvonote" style="margin:8px 0 0"><span>開封備註</span><input name="pvOpenNote" value="${NOTE}" placeholder="例如：放冰箱、夾密封夾"></label>`);
      const sum = document.querySelector('#sum-exp'); if (sum && !sum.dataset.pv) { sum.dataset.pv = '1'; }
    }
  };
  const st = document.createElement('style');
  st.textContent = `
  .usesheet .pvnote{border-top:1px solid var(--line)}
  .usesheet .pvnote input{width:150px;flex:none;height:44px;border:0;background:none;padding:0 10px 0 0;font:inherit;font-size:16px;color:var(--text);text-align:right;box-sizing:border-box}
  .usesheet .pvnote input::placeholder{color:var(--text-2);opacity:.7}
  .pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:99999;display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center;
    padding:6px;border-radius:14px;background:rgba(30,30,32,.86);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff;font-size:13px;box-shadow:0 6px 24px rgba(0,0,0,.25)}
  .pvbar select{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;padding:0 8px;min-width:0;width:100%}
  .pvbar .vs{display:grid;grid-template-columns:repeat(2,52px);gap:4px}
  .pvbar .vs button{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;font-weight:500}
  .pvbar .vs button.on{background:#fff;color:#1b64be}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="畫面">${SCREENS.map(([n], i) => `<option value="${i}">${n}</option>`).join('')}</select>
    <div class="vs"><button type="button" data-a="0">目前</button><button type="button" data-a="1">改後</button></div>`;
  document.body.append(bar);
  const mark = () => bar.querySelectorAll('.vs button').forEach(b => b.classList.toggle('on', +b.dataset.a === +AFTER));
  const go = async () => {
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    location.hash = '#/settings/x'; await new Promise(r => setTimeout(r, 80));
    location.hash = SCREENS[SC][1]; await new Promise(r => setTimeout(r, 900));
    SCREENS[SC][2]?.(); setTimeout(fix, 400);
  };
  bar.querySelector('select').onchange = e => { SC = +e.target.value; go(); };
  bar.querySelectorAll('.vs button').forEach(b => b.onclick = () => { AFTER = b.dataset.a === '1'; mark(); go(); });
  let qd = false;
  new MutationObserver(() => { if (qd) return; qd = true; requestAnimationFrame(() => { qd = false; fix(); }); }).observe(document.body, { childList: true, subtree: true });
  mark();
  seed().then(() => setTimeout(go, 600));
})();
