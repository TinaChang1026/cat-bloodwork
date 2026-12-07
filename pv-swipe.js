'use strict';
/* v502 預覽：選項一行左右滑動（使用者選定），怎麼讓人看出「右邊還有」——不加文字、很小的改動，很多版本
   （只在 demo.html?pv=swipe 載入，正式 app 不載入）。右邊的提示滑到最後會自動消失；滑過之後左邊也會出現提示。 */
(() => {
  const VERS = [
    ['A', 'A 漸淡（上一版）'],
    ['A1', 'A1 最後一個切一半'],
    ['A2', 'A2 切一半＋漸淡'],
    ['A3', 'A3 右邊小箭頭'],
    ['A4', 'A4 右邊圓形箭頭鈕'],
    ['A5', 'A5 右邊陰影'],
    ['A6', 'A6 下方小圓點'],
    ['A7', 'A7 下方細捲軸'],
    ['A8', 'A8 進畫面輕輕滑一下'],
    ['A9', 'A9 切一半＋小箭頭'],
    ['A10', 'A10 漸淡＋輕輕滑一下'],
  ];
  const NOTE = {
    A: '右邊漸淡（上一版）',
    A1: '選項延伸到卡片邊緣，最後一個被切一半，看得出後面還有',
    A2: '最後一個切一半，再加一點漸淡',
    A3: '右邊漸淡上放一個小「›」；滑到最後消失，左邊出現「‹」',
    A4: '右邊一顆小圓形箭頭按鈕，點了往右捲；滑到最後消失',
    A5: '右邊一道淡淡的陰影（像捲動區的邊緣）',
    A6: '選項下面幾個小圓點，表示有幾頁、目前在哪一頁',
    A7: '選項下面一條很短的細捲軸，顯示目前的位置',
    A8: '打開畫面時選項自己往左滑一點再回來（只做一次），提示可以滑',
    A9: '最後一個切一半，加上小「›」',
    A10: '右邊漸淡＋打開畫面時輕輕滑一下',
  };
  const SCR = [
    ['#/event/new?cat=c1&type=visit', '新增看診：事由'],
    ['#/report/new?cat=c1&kind=blood', '新增報告：附加類型'],
    ['#/supply/new?t=care', '新增定期事項：多久一次'],
    ['#/doc/new?cat=c1', '新增文件：文件名稱'],
    ['toilet', '日常紀錄 上廁所'],
    ['vomit', '日常紀錄 嘔吐'],
  ];
  let V = 'A3', S = SCR[0][0];
  const chev = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${d ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'}"/></svg>`;
  const st = document.createElement('style');
  const fadeR = 'linear-gradient(90deg,#000 calc(100% - 32px),transparent)', fadeL = 'linear-gradient(90deg,transparent,#000 32px)', fadeB = 'linear-gradient(90deg,transparent,#000 32px,#000 calc(100% - 32px),transparent)';
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 76px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvsw{position:relative;min-width:0}
    .pvsw > .chips{flex-wrap:nowrap!important;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;scroll-behavior:smooth}
    .pvsw > .chips::-webkit-scrollbar{display:none}
    .pvsw > .chips > *{flex:none;white-space:nowrap}
    /* 漸淡：右邊還有＝右邊淡；滑過＝左邊也淡 */
    .pvsw.fade:not(.s):not(.e) > .chips{-webkit-mask-image:${fadeR};mask-image:${fadeR}}
    .pvsw.fade.s:not(.e) > .chips{-webkit-mask-image:${fadeB};mask-image:${fadeB}}
    .pvsw.fade.s.e > .chips{-webkit-mask-image:${fadeL};mask-image:${fadeL}}
    /* 切一半：延伸到卡片邊緣（不留右邊內距） */
    .pvsw.bleed{margin-right:-15px}
    .pvsw.bleed > .chips{padding-right:15px}
    /* 小箭頭（漸淡上） */
    .pvsw .pvar{position:absolute;top:0;bottom:0;width:34px;display:flex;align-items:center;color:var(--text-2);pointer-events:none;transition:opacity .2s}
    .pvsw .pvar svg{width:16px;height:16px}
    .pvsw .pvar.r{right:-2px;justify-content:flex-end;background:linear-gradient(270deg,var(--surface) 45%,transparent)}
    .pvsw .pvar.l{left:-2px;justify-content:flex-start;background:linear-gradient(90deg,var(--surface) 45%,transparent)}
    .pvsw.bleed .pvar.r{right:0;padding-right:10px;width:44px}
    .pvsw:not(.s) .pvar.l,.pvsw.e .pvar.r{opacity:0}
    /* 圓形箭頭鈕 */
    .pvsw .pvbtn{position:absolute;top:50%;transform:translateY(-50%);width:28px;height:28px;border-radius:50%;border:1px solid var(--line);background:var(--surface);box-shadow:0 1px 4px rgba(0,0,0,.12);display:flex;align-items:center;justify-content:center;color:var(--text-2);padding:0;transition:opacity .2s}
    .pvsw .pvbtn svg{width:16px;height:16px}
    .pvsw .pvbtn.r{right:-6px}.pvsw .pvbtn.l{left:-6px}
    .pvsw:not(.s) .pvbtn.l,.pvsw.e .pvbtn.r{opacity:0;pointer-events:none}
    /* 陰影 */
    .pvsw .pvsh{position:absolute;top:0;bottom:0;width:14px;pointer-events:none;transition:opacity .2s}
    .pvsw .pvsh.r{right:0;background:linear-gradient(270deg,rgba(0,0,0,.13),transparent);border-radius:0 8px 8px 0}
    .pvsw .pvsh.l{left:0;background:linear-gradient(90deg,rgba(0,0,0,.13),transparent);border-radius:8px 0 0 8px}
    .pvsw:not(.s) .pvsh.l,.pvsw.e .pvsh.r{opacity:0}
    @media (prefers-color-scheme: dark){.pvsw .pvsh.r{background:linear-gradient(270deg,rgba(0,0,0,.55),transparent)}.pvsw .pvsh.l{background:linear-gradient(90deg,rgba(0,0,0,.55),transparent)}}
    /* 小圓點／細捲軸 */
    .pvsw .pvdots{display:flex;justify-content:center;gap:5px;margin-top:8px}
    .pvsw .pvdots i{width:5px;height:5px;border-radius:50%;background:var(--line)}
    .pvsw .pvdots i.on{background:var(--text-2)}
    .pvsw .pvtrk{width:36px;height:3px;border-radius:2px;background:var(--line);margin:8px auto 0;position:relative;overflow:hidden}
    .pvsw .pvtrk b{position:absolute;top:0;bottom:0;border-radius:2px;background:var(--text-2)}`;
  document.head.append(st);
  const vis = e => e && e.getClientRects().length;
  const chipsOf = g => [...g.children].filter(x => x.matches('.chipbtn, button, label'));
  const nudged = new WeakSet();
  // 找出換行的選項組（在還沒改成一行時量）
  const mark = () => document.querySelectorAll('.chips').forEach(g => {
    if (g.dataset.pvchk || !vis(g) || g.closest('.pvbar')) return;
    g.dataset.pvchk = '1';
    const bs = chipsOf(g).filter(vis);
    if (bs.length > 1 && new Set(bs.map(x => Math.round(x.getBoundingClientRect().top / 8))).size > 1) g.classList.add('pvw');
  });
  const has = k => ({ fade: ['A', 'A2', 'A3', 'A10'], bleed: ['A1', 'A2', 'A9'], ar: ['A3', 'A9'], btn: ['A4'], sh: ['A5'], dots: ['A6'], trk: ['A7'], nudge: ['A8', 'A10'] })[k].includes(V);
  const upd = w => {
    const g = w.querySelector('.chips'); if (!g) return;
    const max = g.scrollWidth - g.clientWidth;
    w.classList.toggle('s', g.scrollLeft > 2); w.classList.toggle('e', g.scrollLeft >= max - 2);
    const d = w.querySelector('.pvdots'); if (d) {
      const n = Math.max(1, Math.ceil(g.scrollWidth / g.clientWidth)), a = max > 0 ? Math.round(g.scrollLeft / max * (n - 1)) : 0;
      if (d.children.length !== n) d.innerHTML = '<i></i>'.repeat(n);
      [...d.children].forEach((x, i) => x.classList.toggle('on', i === a));
    }
    const t = w.querySelector('.pvtrk b'); if (t) { const r = g.clientWidth / g.scrollWidth; t.style.width = r * 100 + '%'; t.style.left = (max > 0 ? g.scrollLeft / max : 0) * (1 - r) * 100 + '%'; }
  };
  let busy = false;
  const apply = () => {
    if (busy) return; busy = true;
    mark();
    document.querySelectorAll('.chips.pvw').forEach(g => {
      let w = g.parentElement.classList.contains('pvsw') ? g.parentElement : null;
      if (!w) { w = document.createElement('div'); g.before(w); w.append(g); g.addEventListener('scroll', () => upd(w), { passive: true }); }
      w.className = 'pvsw' + ['fade', 'bleed'].filter(has).map(x => ' ' + x).join('');
      w.querySelectorAll('.pvar, .pvbtn, .pvsh, .pvdots, .pvtrk').forEach(x => x.remove());
      if (has('ar')) w.insertAdjacentHTML('beforeend', `<span class="pvar l">${chev(0)}</span><span class="pvar r">${chev(1)}</span>`);
      if (has('btn')) { w.insertAdjacentHTML('beforeend', `<button type="button" class="pvbtn l" aria-label="往左">${chev(0)}</button><button type="button" class="pvbtn r" aria-label="往右">${chev(1)}</button>`);
        w.querySelectorAll('.pvbtn').forEach(b => { b.onclick = () => g.scrollBy({ left: (b.classList.contains('r') ? 1 : -1) * g.clientWidth * .6, behavior: 'smooth' }); }); }
      if (has('sh')) w.insertAdjacentHTML('beforeend', '<span class="pvsh l"></span><span class="pvsh r"></span>');
      if (has('dots')) w.insertAdjacentHTML('beforeend', '<div class="pvdots"></div>');
      if (has('trk')) w.insertAdjacentHTML('beforeend', '<div class="pvtrk"><b></b></div>');
      upd(w);
      if (has('nudge') && !nudged.has(g)) { nudged.add(g); setTimeout(() => { g.scrollTo({ left: 56, behavior: 'smooth' }); setTimeout(() => g.scrollTo({ left: 0, behavior: 'smooth' }), 550); }, 500); }
    });
    setTimeout(() => { busy = false; }, 0);
  };
  new MutationObserver(() => { if (!busy) setTimeout(apply, 30); }).observe(document.body, { childList: true, subtree: true });
  const go = () => {
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    if (S.startsWith('#')) { location.hash = '#/settings/x'; setTimeout(() => { location.hash = S; setTimeout(() => { document.querySelectorAll('#app details').forEach(d => { d.open = true; }); apply(); }, 900); }, 150); }
    else { location.hash = '#/'; setTimeout(async () => {
      if (S === 'toilet') openLogSheet({ catId: 'c1', type: 'toilet' });
      else { const e = await dbGet('events', 'a2'); if (e) openLogSheet({ catId: e.catId, type: e.type, existing: e }); }
      setTimeout(apply, 900); }, 700); }
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvv" aria-label="版本">${VERS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
    <select id="pvs" aria-label="畫面">${SCR.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const setV = v => { V = v; note.textContent = NOTE[V]; document.querySelectorAll('.pvsw > .chips').forEach(g => { g.scrollLeft = 0; nudged.delete(g); }); apply(); };
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (VERS.some(x => x[0] === q.get('v'))) V = q.get('v');
  if (SCR.some(x => x[0] === q.get('s'))) S = q.get('s');
  bar.querySelector('#pvv').value = V; bar.querySelector('#pvs').value = S;
  bar.querySelector('#pvv').onchange = e => setV(e.target.value);
  bar.querySelector('#pvs').onchange = e => { S = e.target.value; go(); };
  note.textContent = NOTE[V];
  setTimeout(go, 1500);
})();
