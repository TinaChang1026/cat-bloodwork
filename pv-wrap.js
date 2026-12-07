'use strict';
/* v501 預覽：放不下一行、會換到第二行的選項按鈕（只在 demo.html?pv=wrap 載入，正式 app 不載入）。
   版本：0 目前（換行）／A 一行左右滑動／B 下拉選單（單選＝下拉；可複選＝點開勾選清單）。上方第二個選單切換畫面。 */
(() => {
  let V = 'A';
  const SCR = [
    ['#/report/new?cat=c1&kind=blood', '新增報告：附加類型（可複選）'],
    ['#/report/r1/edit', '編輯報告：附加類型（可複選）'],
    ['#/event/new?cat=c1&type=visit', '新增看診：事由（單選）'],
    ['#/supply/new?t=care', '新增定期事項：多久一次（常用天數）'],
    ['#/doc/new?cat=c1', '新增文件：文件名稱（單選）'],
    ['toilet', '日常紀錄 上廁所：便便型態（可複選）、顏色（單選）'],
    ['vomit', '日常紀錄 症狀 嘔吐：內容物（單選）'],
  ];
  let S = SCR[0][0];
  const NOTE = {
    0: '目前：選項多的時候換到第二行',
    A: 'A：選項排成一行，左右滑動看其他選項（右邊漸淡表示還有）；點法和現在一樣',
    B: 'B：單選改成下拉選單；可複選改成一格「點開勾選」，選好的顯示在格子裡',
  };
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 76px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    body.pvA .chips.pvw{flex-wrap:nowrap!important;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding-right:24px;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent)}
    body.pvA .chips.pvw::-webkit-scrollbar{display:none}
    body.pvA .chips.pvw > *{flex:none;white-space:nowrap}
    body.pvB .chips.pvw{display:none!important}
    .pvsel{width:100%;height:44px;box-sizing:border-box}
    .pvmul{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:44px;box-sizing:border-box;padding:0 12px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--text);font-size:16px;text-align:left}
    .pvmul span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pvmul span.ph{color:var(--text-2)}
    .pvmul svg{width:18px;height:18px;flex:none;color:var(--text-2)}
    .pvck{display:flex;align-items:center;gap:12px;min-height:48px;padding:0 4px;border-bottom:1px solid var(--line);font-size:16px}
    .pvck:last-child{border-bottom:0}
    .pvck i{width:22px;height:22px;border-radius:6px;border:2px solid var(--line);box-sizing:border-box;display:flex;align-items:center;justify-content:center;flex:none}
    .pvck.on i{background:var(--accent);border-color:var(--accent)}
    .pvck i svg{width:14px;height:14px;fill:none;stroke:#fff;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;visibility:hidden}.pvck.on i svg{visibility:visible}`;
  document.head.append(st);
  const vis = e => e && e.getClientRects().length;
  const isMulti = g => !!g.querySelector('[data-xk], [data-tag]');
  const chipsOf = g => [...g.children].filter(x => x.matches('.chipbtn, button, label'));
  // 找出會換行的選項組（版本切換前先在「目前」的樣子量）
  const mark = () => {
    document.querySelectorAll('.chips').forEach(g => {
      if (g.dataset.pvchk || !vis(g) || g.closest('.pvbar')) return;
      g.dataset.pvchk = '1';
      const bs = chipsOf(g).filter(vis);
      if (bs.length > 1 && new Set(bs.map(x => Math.round(x.getBoundingClientRect().top / 8))).size > 1) g.classList.add('pvw');
    });
  };
  const chev = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const proxy = g => {
    let p = g.nextElementSibling?.classList.contains('pvproxy') ? g.nextElementSibling : null;
    if (V !== 'B') { p?.remove(); return; }
    const bs = chipsOf(g), on = bs.filter(b => b.classList.contains('on')).map(b => b.textContent.trim());
    if (!p) { p = document.createElement('div'); p.className = 'pvproxy'; g.after(p); }
    if (isMulti(g)) {
      p.innerHTML = `<button type="button" class="pvmul"><span class="${on.length ? '' : 'ph'}">${on.length ? esc(on.join('、')) : '請選擇（可複選）'}</span>${chev}</button>`;
      p.firstChild.onclick = () => openPick(g);
    } else {
      p.innerHTML = `<select class="pvsel"><option value="">請選擇</option>${bs.map((b, i) => `<option value="${i}"${b.classList.contains('on') ? ' selected' : ''}>${esc(b.textContent.trim())}</option>`).join('')}</select>`;
      p.firstChild.onchange = e => { const b = bs[+e.target.value]; if (b && !b.classList.contains('on')) b.click(); setTimeout(apply, 50); };
    }
  };
  const openPick = g => {
    const ov = document.createElement('div'); ov.className = 'sheet-ov';
    const pv = g.previousElementSibling, t0 = pv ? (pv.querySelector('span')?.firstChild || pv.firstChild)?.textContent || pv.textContent : '';
    const lbl = String(t0 || '選擇').replace(/編輯|選填|（可複選）|\*/g, '').trim() || '選擇';
    const draw = () => chipsOf(g).map((b, i) => `<div class="pvck${b.classList.contains('on') ? ' on' : ''}" data-i="${i}"><i><svg viewBox="0 0 24 24"><path d="M6.5 12.5l3.8 3.8 7.2-8"/></svg></i>${esc(b.textContent.trim())}</div>`).join('');
    ov.innerHTML = `<div class="sheet"><div class="grab"></div><h2 style="margin:0 0 8px">${esc(lbl)}</h2><div class="card" style="padding:0 12px" id="pvcl">${draw()}</div>${cbarHTML(null, { cancel: '完成' })}</div>`;
    document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
    ov.addEventListener('click', e => {
      const r = e.target.closest('.pvck');
      if (r) {   // 選項組可能整個重畫：用按鈕的 data-* 找到目前畫面上的那一顆再點
        const b0 = chipsOf(g)[+r.dataset.i], a = b0 && [...b0.attributes].find(x => x.name.startsWith('data-'));
        const sel = a ? `[${a.name}="${CSS.escape(a.value)}"]` : '', live = sel ? document.querySelector(sel) : b0;
        live?.click(); setTimeout(() => { const n = sel && document.querySelector(sel); if (n) g = n.closest('.chips') || g; apply(); ov.querySelector('#pvcl').innerHTML = draw(); }, 80); return; }
      if (e.target === ov || e.target.closest('[data-a="cancel"]')) { ov.classList.remove('on'); setTimeout(() => ov.remove(), 200); apply(); }
    });
  };
  let busy = false;
  const apply = () => {
    if (busy) return; busy = true;
    document.body.classList.remove('pvA', 'pvB'); mark();
    if (V !== '0') document.body.classList.add('pv' + V);
    document.querySelectorAll('.chips.pvw').forEach(proxy);
    document.querySelectorAll('.pvproxy').forEach(p => { if (!p.previousElementSibling?.classList.contains('pvw')) p.remove(); });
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
  bar.innerHTML = `<select id="pvv" aria-label="版本"><option value="0">目前</option><option value="A">A 左右滑動</option><option value="B">B 下拉選單</option></select>
    <select id="pvs" aria-label="畫面">${SCR.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const setV = v => { V = v; note.textContent = NOTE[V]; apply(); };
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (['0', 'A', 'B'].includes(q.get('v'))) V = q.get('v');
  if (SCR.some(x => x[0] === q.get('s'))) S = q.get('s');
  bar.querySelector('#pvv').value = V; bar.querySelector('#pvs').value = S;
  bar.querySelector('#pvv').onchange = e => setV(e.target.value);
  bar.querySelector('#pvs').onchange = e => { S = e.target.value; go(); };
  note.textContent = NOTE[V];
  setTimeout(go, 1500);
})();
