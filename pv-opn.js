'use strict';
/* v516 預覽：編輯用品 → 開封效期，展開一筆開封時「完成」和頁面最下面「儲存」重複，給幾種排法
   （只在 demo.html?pv=opn 載入，正式 app 不載入；只改畫面，不改資料） */
(() => {
  const VERS = [
    ['0', '目前（展開後有 刪除｜完成）'],
    ['A', 'A 拿掉完成，刪除一整條'],
    ['B', 'B 拿掉按鈕列，刪除放在那一列右邊'],
    ['C', 'C 不用展開，每包直接可以改'],
    ['D', 'D 點那一列跳出面板'],
  ];
  const NOTE = {
    0: '目前：點一筆開封往下展開，下面有「刪除這筆開封｜完成」，和頁面最下面的「儲存」重複',
    A: 'A：拿掉「完成」；改完直接按最下面「儲存」，再點上面那一列就收起；「刪除這筆開封」灰底紅字一整條',
    B: 'B：拿掉整個按鈕列；展開時那一列右邊的 › 變成紅字「刪除」，再點那一列收起；改完按最下面「儲存」',
    C: 'C：不用點開，每一包直接是「開封日期／備註」兩列，上面小標題寫第幾包和剩下幾天，右邊紅字「刪除」；改完按最下面「儲存」',
    D: 'D：頁面上只列出每一包，點了跳出面板改開封日期、備註（刪除在按鈕列上面），面板按「確定」回到編輯頁，最後一樣按「儲存」',
  };
  let V = 'A', busy = false;
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:1fr;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 86px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvA #optopen .opok{display:none}
    .pvA #optopen .opbtns{grid-template-columns:1fr}
    .pvB #optopen .opbtns{display:none}
    .pvB #optopen .oprow.on .chevr{display:none}
    .pvB #optopen .oprow{grid-template-columns:minmax(0,1fr) auto 36px}
    .pvB #optopen .pvdel{color:var(--critical);font-size:15px;text-align:right}
    #optopen .pvc + .pvc{border-top:1px solid var(--line)}
    #optopen .pvch{display:grid;grid-template-columns:minmax(0,1fr) auto 72px;align-items:center;min-height:44px;padding-top:6px}
    #optopen .pvch b{font-weight:500;font-size:15px}
    #optopen .pvch span{color:var(--text-2);font-size:14px}
    #optopen .pvch button{border:0;background:none;color:var(--critical);font:inherit;font-size:15px;height:44px;padding:0;text-align:center}
    #optopen .pvc > .frow{border-top:0}
    #optopen .pvc{padding-bottom:8px}
    .pvsh .frow{display:grid;grid-template-columns:72px minmax(0,1fr);column-gap:12px;align-items:center;min-height:60px}
    .pvsh .frow + .frow{border-top:1px solid var(--line)}
    .pvsh .frow > span{white-space:nowrap}
    .pvsh .dwrap{display:grid;grid-template-columns:minmax(0,1fr) 60px;align-items:center;width:100%}
    .pvsh .dwrap .sdw,.pvsh .dwrap > input{width:100%;min-width:0}
    .pvsh .dclr{visibility:visible!important;display:block!important;position:static!important;border:0;background:none;color:var(--accent-ink);font:inherit;font-size:14px;height:44px;text-align:center}
    .pvsh .frow > input{width:100%;min-width:0;height:44px;box-sizing:border-box}`;
  document.head.append(st);

  const oplist = () => document.querySelector('#oplist');
  const rows = () => [...document.querySelectorAll('#oplist .oprow')].map(r => ({ i: r.dataset.i, d: r.dataset.d, note: r.querySelector('small')?.textContent || '', left: r.querySelector('.oprv')?.textContent || '' }));
  const dateRow = d => `<div class="frow daterow"><span>開封日期</span><div class="dwrap"><input type="date" value="${esc(d)}" max="${today()}" aria-label="開封日期"><button type="button" class="dclr" tabindex="-1">清除</button></div></div>`;
  const noteRow = n => `<div class="frow"><span>備註</span><input class="wide" value="${esc(n)}" autocomplete="off" aria-label="備註"></div>`;
  const decorate = () => {
    const box = oplist(); if (!box || busy) return; busy = true;
    try {
      const on = V === 'B' ? box.querySelector('.oprow.on') : null;
      box.querySelectorAll('.pvdel').forEach(x => { if (x.parentElement !== on) x.remove(); });
      if (on && !on.querySelector('.pvdel')) { const s = document.createElement('span'); s.className = 'pvdel'; s.textContent = '刪除'; on.append(s); }
      if (V === 'C' && !box.querySelector('.pvc')) {
        box.innerHTML = rows().map((o, n) => `<div class="pvc"><div class="pvch"><b>第 ${n + 1} 包</b><span>${esc(o.left)}</span><button type="button" class="pvcdel">刪除</button></div>${dateRow(o.d)}${noteRow(o.note)}</div>`).join('');
        if (typeof slashDates === 'function') slashDates(box);
      }
    } finally { busy = false; }
  };
  const mo = new MutationObserver(() => decorate());
  const hook = () => { const b = oplist(); if (b && !b.dataset.pvh) { b.dataset.pvh = 1; mo.observe(b, { childList: true, subtree: true }); decorate(); } };
  document.addEventListener('click', e => {
    if (V === 'B' && e.target.closest('.pvdel')) { e.preventDefault(); e.stopPropagation(); document.querySelector('#oplist .opdel')?.click(); return; }
    if (V === 'C' && e.target.closest('.pvcdel')) { e.preventDefault(); e.target.closest('.pvc').remove(); return; }
    const r = e.target.closest('#oplist .oprow');
    if (V === 'D' && r) {
      e.preventDefault(); e.stopPropagation();
      const o = rows().find(x => x.i === r.dataset.i) || {};
      remSheet(`<div class="grab"></div><h2 style="margin:0 0 10px">編輯開封</h2><div class="card pvsh" style="padding:0 16px">${dateRow(o.d)}${noteRow(o.note)}</div>
        ${delBtnHTML('刪除這筆開封', 'data-x="cancel"', 'margin-top:16px')}${cbarHTML('確定', { cx: 'data-x="cancel"', ox: 'type="button" data-x="cancel"' })}`, () => {});
      setTimeout(() => { const s = document.querySelector('.sheet-ov:last-child .sheet'); if (s && typeof slashDates === 'function') slashDates(s); }, 50);
    }
  }, true);

  const apply = () => {
    [...document.body.classList].filter(c => /^pv[0ABCD]$/.test(c)).forEach(c => document.body.classList.remove(c));
    document.body.classList.add('pv' + V);
    const go = () => {
      const d = document.querySelector('#optopen'); if (!d) return setTimeout(go, 200);
      d.open = true; hook();
      const box = oplist();
      setTimeout(() => {
        const b = oplist();
        if ((V === '0' || V === 'A' || V === 'B') && !b.querySelector('.oprow.on')) b.querySelector('.oprow')?.click();
        decorate(); d.scrollIntoView({ block: 'start' }); window.scrollBy(0, -60);
      }, 150);
    };
    if (location.hash !== '#/supply/k1/edit') { location.hash = '#/supply/k1/edit'; setTimeout(go, 900); } else { route(); setTimeout(go, 900); }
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
