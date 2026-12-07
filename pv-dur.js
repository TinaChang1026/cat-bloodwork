'use strict';
/* v505 預覽：異常紀錄「持續時間」自己輸入改成 □ 天 □ 小時 □ 分鐘 □ 秒（預設空白），
   要顯示哪些單位在「持續時間」右邊的「編輯」自訂。（只在 demo.html?pv=dur 載入，正式 app 不載入） */
(() => {
  const VERS = [
    ['0', '目前（一個文字框）'],
    ['D1', 'D1 方框＋單位（一列）'],
    ['D2', 'D2 單位在方框裡'],
    ['D3', 'D3 兩欄（方框大一點）'],
  ];
  const NOTE = {
    0: '目前：一個文字框「或自己輸入，例如：半天」',
    D1: 'D1：□ 天 □ 小時 □ 分鐘 □ 秒 排成一列，方框預設空白；「持續時間」右邊「編輯」可選要顯示哪些單位',
    D2: 'D2：單位寫在方框裡面右邊，四格一樣寬；「編輯」可選單位',
    D3: 'D3：兩欄排列，方框比較大好按；「編輯」可選單位',
  };
  const UNITS = ['天', '小時', '分鐘', '秒'];
  let V = 'D1', US = UNITS.slice();
  try { const x = JSON.parse(localStorage.getItem('pv-dur-units')); if (Array.isArray(x) && x.length) US = UNITS.filter(u => x.includes(u)); } catch (e) { /* 沒有就用預設 */ }
  const parse = s => { const o = {}; UNITS.forEach(u => { const m = String(s || '').match(new RegExp('(\\d+(?:\\.\\d+)?)\\s*' + u)); if (m) o[u] = m[1]; }); return o; };
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:1fr;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 86px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvdur{display:grid;gap:8px;margin-top:8px}
    .pvdur .du{display:flex;align-items:center;gap:6px;min-width:0}
    .pvdur input{height:44px;min-width:0;width:100%;text-align:center;padding:0 4px;font-size:16px}
    .pvdur .du > span{font-size:15px;color:var(--text);white-space:nowrap;flex:none}
    .pvdur.d1 .du > span{min-width:2em}
    .pvdur.d2 .du{position:relative}
    .pvdur.d2 input{text-align:left;padding:0 34px 0 12px}
    .pvdur.d2 .du > span{position:absolute;right:10px;top:50%;transform:translateY(-50%);font-size:14px;color:var(--text-2);pointer-events:none}
    .pvdur.d3{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px 12px}
    .pvdur.d3 .du > span{min-width:2.2em}
    .pvck{display:flex;align-items:center;gap:12px;min-height:48px;padding:0 4px;border-bottom:1px solid var(--line);font-size:16px}
    .pvck:last-child{border-bottom:0}
    .pvck i{width:22px;height:22px;border-radius:6px;border:2px solid var(--line);box-sizing:border-box;display:flex;align-items:center;justify-content:center;flex:none}
    .pvck.on i{background:var(--accent);border-color:var(--accent)}
    .pvck i svg{width:14px;height:14px;fill:none;stroke:#fff;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;visibility:hidden}.pvck.on i svg{visibility:visible}`;
  document.head.append(st);
  const build = x => {
    const fld = x.closest('.lpick'); if (!fld || fld.querySelector('.pvdur')) return;
    // 「持續時間」右邊加「編輯」（和嚴重程度一樣的位置）
    const hd = fld.querySelector('.lphd');
    if (hd && !hd.querySelector('.pvdedit')) hd.insertAdjacentHTML('beforeend', `<button type="button" class="optedit pvdedit">編輯</button>`);
    hd?.querySelector('.pvdedit')?.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); openUnits(); });
    const val = parse(x.value), box = document.createElement('div');
    box.className = 'pvdur ' + V.toLowerCase();
    box.style.gridTemplateColumns = `repeat(${US.length},minmax(0,1fr))`;
    box.innerHTML = US.map(u => `<label class="du"><input inputmode="numeric" data-u="${u}" value="${val[u] || ''}" aria-label="${u}" autocomplete="off"><span>${u}</span></label>`).join('');
    x.hidden = true; x.after(box);
    const sync = () => {
      const v = US.map(u => { const n = box.querySelector(`[data-u="${u}"]`).value.trim(); return n ? n + u : ''; }).join('');
      x.value = v;
      if (v) fld.querySelectorAll('.chips .chipbtn.on').forEach(b => b.classList.remove('on'));   // 自己輸入時取消上面的選項
    };
    box.querySelectorAll('input').forEach(i => { i.oninput = () => { i.value = i.value.replace(/[^\d.]/g, ''); sync(); }; });
    fld.querySelectorAll('.chips .chipbtn').forEach(b => b.addEventListener('click', () => { box.querySelectorAll('input').forEach(i => { i.value = ''; }); x.value = ''; }));
  };
  const rebuild = () => document.querySelectorAll('.pvdur').forEach(b => { const x = b.previousElementSibling; b.remove(); if (x) build(x); });
  // 單位設定面板：勾選要顯示的單位（至少一個），按儲存才生效
  const openUnits = () => {
    let sel = US.slice();
    const ov = document.createElement('div'); ov.className = 'sheet-ov';
    const rows = () => UNITS.map(u => `<div class="pvck${sel.includes(u) ? ' on' : ''}" data-u="${u}"><i><svg viewBox="0 0 24 24"><path d="M6.5 12.5l3.8 3.8 7.2-8"/></svg></i>${u}</div>`).join('');
    ov.innerHTML = `<div class="sheet"><div class="grab"></div><h2 style="margin:0 0 4px">持續時間的單位</h2><p class="muted small" style="margin:0 0 12px">自己輸入時顯示的方框</p><div class="card" style="padding:0 12px" id="pvul">${rows()}</div>${cbarHTML('儲存', { ox: 'type="button" data-a="ok"' })}</div>`;
    document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
    const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 200); };
    ov.addEventListener('click', e => {
      const r = e.target.closest('.pvck');
      if (r) { const u = r.dataset.u; if (sel.includes(u)) { if (sel.length > 1) sel = sel.filter(x => x !== u); else toast('至少要留一個單位'); } else sel = UNITS.filter(x => sel.includes(x) || x === u); ov.querySelector('#pvul').innerHTML = rows(); return; }
      if (e.target.closest('[data-a="ok"]')) { US = sel; try { localStorage.setItem('pv-dur-units', JSON.stringify(US)); } catch (er) { /* 預覽用 */ } close(); rebuild(); return; }
      if (e.target === ov || e.target.closest('[data-a="cancel"]')) close();
    });
  };
  new MutationObserver(() => { if (V !== '0') document.querySelectorAll('input.durx:not([hidden])').forEach(build); }).observe(document.body, { childList: true, subtree: true });
  const open = async () => {
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    await dbPut('events', { id: 'pvdur1', catId: 'c1', type: 'symptom', date: today(), time: '03:00', tags: ['癲癇發作'], dur: '', recover: '很快恢復', severity: '輕微', note: '' });
    location.hash = '#/rec?sec=abn&cat=c1';
    setTimeout(async () => { const e = await dbGet('events', 'pvdur1'); openLogSheet({ catId: 'c1', type: 'symptom', existing: e }); }, 700);
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvv" aria-label="版本">${VERS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (VERS.some(x => x[0] === q.get('v'))) V = q.get('v');
  bar.querySelector('#pvv').value = V; note.textContent = NOTE[V];
  bar.querySelector('#pvv').onchange = e => { V = e.target.value; note.textContent = NOTE[V]; open(); };
  setTimeout(open, 1500);
})();
