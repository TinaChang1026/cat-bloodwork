'use strict';
/* 預覽「開封可以有好幾筆＋備註」用（只在 demo.html?pv=open 載入，正式 app 不載入）。
   上方切換列：選畫面＋版本（目前／A／B）。示範資料：Orijen 有 2 包開封中（4 天前開的「放冰箱上層」、今天開的）。
   A＝照「有效期限分批」的做法：編輯用品裡每一包開封一塊（開封日期、備註），用完時直接點是哪一包。
   B＝清單：編輯用品裡每一包開封一列，點進去才編輯；用完時先點「已用完」，再選是哪一包。
   只改畫面（DOM），不改資料。 */
(() => {
  let V = 'N', SC = 0;   // 0＝目前、N＝使用者選定（使用面板 A、開封效期 B、編輯一筆開封 B 往下展開）
  const T = today(), D1 = addDays(T, -15), DAYS = 30;
  const OPENS = [{ d: D1, note: '放冰箱上層' }, { d: addDays(T, -4), note: '' }];
  const left = o => daysBetween(T, addDays(o.d, DAYS));
  const md = d => sDate(d).slice(5);
  const SCREENS = [
    ['庫存列表：甲 每包一行', '#/supplies', null, 'l1'],
    ['庫存列表：乙 合併一行', '#/supplies', null, 'l2'],
    ['使用面板（A，點「使用 1」）', '#/supplies', () => document.querySelector('.sup[data-id="k1"] [data-act="use"]')?.click()],
    ['編輯用品 → 開封效期（B）', '#/supply/k1/edit', () => { const d = document.querySelector('#optopen'); if (d) { d.open = true; setTimeout(() => d.scrollIntoView({ block: 'start' }), 50); } }],
    ['編輯一筆開封（B，往下展開）', '#/supply/k1/edit', null, 'entry'],
  ];
  const seed = async () => {
    for (let i = 0; i < 60; i++) { try { if (await dbGet('supplies', 'k1')) break; } catch {} await new Promise(r => setTimeout(r, 200)); }
    const s = await dbGet('supplies', 'k1'); s.openedAt = D1; s.openDays = DAYS; await dbPut('supplies', s);
  };
  const dateBox = (v, name) => `<span class="sdw"><input type="date" name="${name}" value="${v}" data-sd="1"><span class="sdv">${sDate(v)}</span></span>`;
  const leftTxt = o => `剩 ${left(o)} 天（${sDate(addDays(o.d, DAYS))} 前用完）`;
  const choiceBtn = (icon, title, sub, val, attrs = '') => `<button type="button" ${attrs}><span class="usic">${ic(icon)}</span><span class="ust"><b>${title}</b><small>${sub}</small></span><span class="usv">${val}</span></button>`;
  const fix = () => {
    if (V === '0') return;
    // ① 庫存列表：開封中幾包、最早那包剩幾天
    document.querySelectorAll('.sup[data-id="k1"] .supname').forEach(n => {
      if (n.dataset.pv) return; n.dataset.pv = '1';
      const ms = n.querySelectorAll(':scope > .muted'); if (ms.length < 2) return;
      const lines = SCREENS[SC][3] === 'l2' ? [`開封中 2 包 · 剩下 ${left(OPENS[0])} 天`] : OPENS.map(o => `開封中 1 包 · 剩下 ${left(o)} 天`);
      ms[ms.length - 1].outerHTML = lines.map(t => `<div class="muted small">${t}</div>`).join('');
    });
    // ② 使用面板
    const us = document.querySelector('.usesheet');
    if (us && !us.dataset.pv) {
      us.dataset.pv = '1'; us.classList.add('pvus');
      const meta = us.querySelector('.usnm .muted'); if (meta) meta.textContent = '1.8 kg · 開封中 2 包';
      us.querySelector('.uslist').insertAdjacentHTML('beforeend', '<label class="usdate pvnote"><span>備註</span><input name="pvNote" autocomplete="off"></label>');
      const ch = us.querySelector('.usechoice');
      const unit = '包';
      if (V !== 'B') {
        ch.innerHTML = choiceBtn('box', '開封新品', '再開一包，開著的保留', '數量不變')
          + OPENS.map(o => choiceBtn('check', `用完：${o.d === T ? '今天' : md(o.d) + ' '}開的`, `${o.note ? o.note + ' · ' : ''}剩下 ${left(o)} 天`, `2 → <b>1</b> ${unit}`)).join('');
        us.querySelector('.ushint').textContent = '這次是';
      } else {
        ch.innerHTML = choiceBtn('box', '開封新品', '再開一包，開著的保留', '數量不變')
          + choiceBtn('check', '已用完', '開封中 2 包，下一步選哪一包', `2 → <b>1</b> ${unit}`, 'data-pvstep');
        const st = ch.querySelector('[data-pvstep]');
        const step2 = () => {
          us.querySelector('.ushint').textContent = '用完的是哪一包？';
          ch.innerHTML = OPENS.map(o => choiceBtn('check', `${o.d === T ? '今天' : md(o.d) + ' '}開的`, o.note || '沒有備註', leftTxt(o).replace(/（.*/, ''))).join('');
          const cb = us.querySelector('.cbar'); cb.innerHTML = '<button type="button" class="btn" data-pvback>上一步</button><button type="button" class="btn" data-a="cancel">取消</button>';
          cb.querySelector('[data-pvback]').onclick = () => { us.dataset.pv = ''; us.querySelector('.ushint').textContent = '這次是'; cb.innerHTML = '<button type="button" class="btn block" data-a="cancel">取消</button>'; fix(); };
        };
        st.addEventListener('click', e => { e.stopImmediatePropagation(); e.preventDefault(); step2(); }, true);
        if (SCREENS[SC][3] === 'step2') step2();
      }
      ch.querySelectorAll('button:not([data-pvstep])').forEach(b => b.addEventListener('click', e => { e.stopImmediatePropagation(); e.preventDefault(); toast('預覽：按這裡會記錄並關閉面板'); }, true));
    }
    // ③ 編輯用品 → 開封效期
    const od = document.querySelector('#optopen');
    if (od && !od.dataset.pv) {
      od.dataset.pv = '1';
      const sum = od.querySelector('#sum-exp'); if (sum) sum.textContent = `開封中 2 包 · 最早的剩 ${left(OPENS[0])} 天`;
      const rows = [...od.children].filter(e => e.tagName !== 'SUMMARY');
      const dayRow = rows.find(r => r.querySelector('.odset'));
      rows.forEach(r => { if (r !== dayRow) r.remove(); });
      let html = '';
      if (V === 'A') {   // 舊 A（已不用）
        html = OPENS.map((o, i) => `<div class="pvent">
          <div class="frow daterow"><span>開封日期</span><div class="dwrap">${dateBox(o.d, 'pvd' + i)}<button type="button" class="dclr pvdel" aria-label="刪除這筆開封">${ic('trash')}</button></div></div>
          <div class="frow pvnr"><span>備註</span><input name="pvn${i}" value="${esc(o.note)}" placeholder="選填" autocomplete="off"></div>
          <div class="bnote pvleft">${leftTxt(o)}</div></div>`).join('')
          + `<button type="button" class="linkbtn pvadd">＋ 再開一包</button>`;
      } else {
        html = `<div class="pvlist">${OPENS.map((o, i) => `<button type="button" class="frow pvrow" data-i="${i}"><span class="pvrt"><b>${o.d === T ? '今天' : sDate(o.d) + ' '}開封</b>${o.note ? `<small>${esc(o.note)}</small>` : ''}</span><span class="pvrv">剩下 ${left(o)} 天</span>${ic('chevr', 'chevr')}</button>`).join('')}</div>
          <button type="button" class="linkbtn pvadd">＋ 記錄開封</button>`;
      }
      od.insertAdjacentHTML('beforeend', html);
      od.appendChild(dayRow);   // 開封後效期放最下面（每一包共用）
      od.querySelectorAll('.pvdel, .pvadd').forEach(b => b.onclick = () => toast('預覽：' + (b.classList.contains('pvadd') ? '會多一筆開封' : '會刪除這筆開封')));
      od.querySelectorAll('.pvrow').forEach(b => b.onclick = () => toggleEntry(b, OPENS[+b.dataset.i], +b.dataset.i));
      if (V !== '0' && SCREENS[SC][3] === 'entry') { od.open = true; setTimeout(() => od.scrollIntoView({ block: 'start' }), 50); setTimeout(() => { const b = od.querySelector('.pvrow'); b && toggleEntry(b, OPENS[0], 0); od.scrollIntoView({ block: 'start' }); }, 600); }
    }
  };
  const toggleEntry = (b, o, i) => {
    const nx = b.nextElementSibling;
    if (nx && nx.classList.contains('pvexp')) { nx.remove(); b.classList.remove('on'); return; }
    document.querySelectorAll('#optopen .pvexp').forEach(x => { x.previousElementSibling?.classList.remove('on'); x.remove(); });
    b.classList.add('on');
    b.insertAdjacentHTML('afterend', `<div class="pvexp">
      <div class="frow daterow"><span>開封日期</span><div class="dwrap">${dateBox(o.d, 'pvx' + i)}</div></div>
      <div class="frow pvnr"><span>備註</span><input name="pvxn${i}" value="${esc(o.note)}" autocomplete="off" aria-label="備註"></div>
      <div class="pvxbtn"><button type="button" class="btn sm pvxdel">刪除這筆開封</button><button type="button" class="btn sm tint pvxok">完成</button></div></div>`);
    const ex = b.nextElementSibling;
    ex.querySelector('.pvxok').onclick = () => { ex.remove(); b.classList.remove('on'); };
    ex.querySelector('.pvxdel').onclick = () => toast('預覽：會刪除這筆開封（按「儲存」後生效）');
  };
  const openEntry = o => {
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    const ov = document.createElement('div'); ov.className = 'sheet-ov';
    ov.innerHTML = `<form class="sheet rstock usesheet" role="dialog" aria-label="開封" data-pv="1"><div class="grab"></div>
      <div class="ushd"><span class="supic" aria-hidden="true">${document.querySelector('.supic')?.innerHTML || ''}</span>
        <div class="usnm"><div class="sbrand">Orijen</div><b>室內成貓配方</b><div class="muted small">${leftTxt(o)}</div></div></div>
      <div class="uslist"><label class="usdate"><span>開封日期</span>${dateBox(o.d, 'pved')}</label>
        <label class="usdate pvnote"><span>備註</span><input name="pven" value="${esc(o.note)}" placeholder="選填" autocomplete="off"></label></div>
      <button type="button" class="btn danger block pvsdel">刪除這筆開封</button>
      <div class="btnrow cbar"><button type="button" class="btn" data-x>取消</button><button type="button" class="btn primary" data-x>儲存</button></div></form>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('on'));
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-x], .pvsdel')) { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); } });
  };
  const st = document.createElement('style');
  st.textContent = `
  .usesheet .pvnote{border-top:1px solid var(--line)}
  .pvus .uslist .usdate{display:grid;grid-template-columns:64px minmax(0,1fr);gap:8px;align-items:center;min-height:60px;padding:8px 16px;box-sizing:border-box}
  .pvus .uslist .usdate .sdw,.pvus .uslist .usdate > input{width:100%;height:44px;box-sizing:border-box;border:1px solid var(--line);border-radius:10px;background:var(--surface)}
  .pvus .uslist .usdate .sdw input[type=date]{width:100%;height:42px;border:0}
  .pvus .uslist .usdate .sdw .sdv{justify-content:center;padding:0;color:var(--text)}
  .pvus .uslist .usdate > input{padding:0 12px;text-align:left;font-size:16px;color:var(--text)}
  #optopen .pvrow.on{background:var(--surface-2)}
  #optopen .pvexp{padding:4px 0 12px;border-top:1px solid var(--line)}
  #optopen .pvexp .frow{display:grid;grid-template-columns:minmax(0,1fr) 220px;column-gap:8px;align-items:center}
  #optopen .pvexp .dwrap{display:block;width:100%}
  #optopen .pvexp .sdw,#optopen .pvexp .sdw input[type=date]{width:100%;max-width:none;height:44px;box-sizing:border-box}
  #optopen .pvexp .pvnr input{grid-column:2;width:100%}
  .supf #optopen .pvexp > .frow{grid-template-columns:minmax(0,1fr) 220px}
  .supf #optopen .pvexp > .frow > .dwrap,.supf #optopen .pvexp > .frow > input{grid-column:2;width:220px;max-width:none;margin:0}
  #optopen .pvxbtn{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
  #optopen .pvxdel{color:var(--critical)}
  .usesheet .pvnote input{width:150px;flex:none;height:44px;border:0;background:none;padding:0 10px 0 0;font:inherit;font-size:16px;color:var(--text);text-align:right;box-sizing:border-box}
  .usesheet .pvnote input::placeholder{color:var(--text-2);opacity:.7}
  .usesheet .pvsdel{margin-top:12px}
  #optopen .pvent{border-top:6px solid var(--bg);margin:0 -16px;padding:0 16px}
  #optopen .pvent:first-of-type{border-top:0}
  #optopen .pvnr input{grid-column:2 / 4;width:100%;height:44px;box-sizing:border-box}
  #optopen .pvdel{justify-self:end;width:28px;display:flex;align-items:center;justify-content:center;color:var(--text-2)}
  #optopen .pvleft{margin:-2px 0 8px;text-align:right;color:var(--text-2);font-size:13px}
  #optopen .pvadd{border-top:1px solid var(--line);width:100%;justify-content:flex-start;min-height:56px;padding:16px 0;margin:0;font-size:16px;box-sizing:border-box}
  #optopen .pvrow{width:100%;border:0;background:none;color:var(--text);font:inherit;text-align:left;display:grid;grid-template-columns:minmax(0,1fr) auto 20px;gap:10px;align-items:center;min-height:56px;padding:6px 0}
  #optopen .pvrow + .pvrow{border-top:1px solid var(--line)}
  #optopen .pvrt{display:flex;flex-direction:column;gap:2px;min-width:0}
  #optopen .pvrt b{font-weight:400;font-size:16px}
  #optopen .pvrt small{color:var(--text-2);font-size:13px}
  #optopen .pvrv{color:var(--text-2);font-size:15px}
  .pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:99999;display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center;
    padding:6px;border-radius:14px;background:rgba(30,30,32,.86);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff;font-size:13px;box-shadow:0 6px 24px rgba(0,0,0,.25)}
  .pvbar select{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;padding:0 8px;min-width:0;width:100%}
  .pvbar .vs{display:grid;grid-template-columns:repeat(2,52px);gap:4px}
  .pvbar .vs button{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;font-weight:500}
  .pvbar .vs button.on{background:#fff;color:#1b64be}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="畫面">${SCREENS.map(([n], i) => `<option value="${i}">${n}</option>`).join('')}</select>
    <div class="vs"><button type="button" data-v="0">目前</button><button type="button" data-v="N">新</button></div>`;
  document.body.append(bar);
  const mark = () => bar.querySelectorAll('.vs button').forEach(b => b.classList.toggle('on', b.dataset.v === V));
  const go = async () => {
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    location.hash = '#/settings/x'; await new Promise(r => setTimeout(r, 80));
    location.hash = SCREENS[SC][1]; await new Promise(r => setTimeout(r, 900));
    SCREENS[SC][2]?.(); setTimeout(fix, 400);
  };
  bar.querySelector('select').onchange = e => { SC = +e.target.value; go(); };
  bar.querySelectorAll('.vs button').forEach(b => b.onclick = () => { V = b.dataset.v; mark(); go(); });
  let qd = false;
  new MutationObserver(() => { if (qd) return; qd = true; requestAnimationFrame(() => { qd = false; fix(); }); }).observe(document.body, { childList: true, subtree: true });
  mark();
  seed().then(() => setTimeout(go, 600));
})();
