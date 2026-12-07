'use strict';
/* v510 預覽：異常紀錄「持續時間」加「年、個月、週」要怎麼排（只在 demo.html?pv=dur2 載入，正式 app 不載入） */
(() => {
  const VERS = [
    ['0', '目前（天 小時 分鐘 秒）'],
    ['E1', 'E1 編輯裡勾選，每行最多 4 格'],
    ['E2', 'E2 長單位一行、短單位一行'],
    ['E3', 'E3 數字＋單位下拉'],
  ];
  const NOTE = {
    0: '目前：只有 天、小時、分鐘、秒 四格',
    E1: 'E1：「編輯」清單多了 年、個月、週（預設不勾，和現在一樣四格）；勾超過 4 個時自動換到第二行，每格同寬、上下對齊。這裡示範全部勾選',
    E2: 'E2：一樣在「編輯」勾選；年、個月、週 放上面一行，天、小時、分鐘、秒 放下面一行，兩行都撐滿、左右邊緣對齊。這裡示範全部勾選',
    E3: 'E3：一格數字＋一個單位下拉（年～秒都在下拉裡），要「2 週 3 天」就按「＋ 再加一個單位」，最多 3 組；不需要「編輯」',
  };
  const OLD = DUR_ALL.slice(), NEW = ['年', '個月', '週', '天', '小時', '分鐘', '秒'], LONG = ['年', '個月', '週'];
  let V = 'E1';
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:1fr;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 86px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvE1 .durbox{grid-template-columns:repeat(4,minmax(0,1fr))!important}
    .pvE2 .durbox{grid-template-columns:repeat(12,minmax(0,1fr))!important}
    .durbox[hidden]{display:none!important}
    .pvE3 [data-a="durunits"]{visibility:hidden}
    .pv3{display:grid;gap:8px;margin-top:8px}
    .pv3 .r{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
    .pv3 input,.pv3 select{height:44px;min-width:0;width:100%;font-size:16px;box-sizing:border-box}
    .pv3 input{text-align:center}
    .pv3 select{text-align:center;text-align-last:center}
    .pv3 .add{height:44px;width:100%}`;
  document.head.append(st);
  // E2：長單位、短單位各自平均撐滿一行（12 欄格線）
  const span2 = box => {
    const all = [...box.querySelectorAll('.du')], l = all.filter(d => LONG.includes(d.querySelector('input').dataset.du)), s = all.filter(d => !l.includes(d));
    [l, s].forEach(g => g.forEach(d => { d.style.gridColumn = `span ${12 / g.length}`; }));
    if (l.length && 12 % l.length) l.forEach(d => { d.style.gridColumn = 'span 4'; });
  };
  const build3 = box => {
    if (box.dataset.pv3) return; box.dataset.pv3 = '1';
    const x = box.parentElement.querySelector('.durx'), o = durParse(x.value);
    const pairs = Object.entries(o).length ? Object.entries(o) : [['', '天']];
    const w = document.createElement('div'); w.className = 'pv3';
    const opt = u => NEW.map(k => `<option ${k === u ? 'selected' : ''}>${k}</option>`).join('');
    const row = (n, u) => `<div class="r"><input inputmode="numeric" value="${n}" placeholder="數字" aria-label="數字"><select aria-label="單位">${opt(u)}</select></div>`;
    w.innerHTML = pairs.map(([u, n]) => row(n, u)).join('') + `<button type="button" class="btn tint add">＋ 再加一個單位</button>`;
    box.hidden = true; box.after(w);
    const sync = () => {
      x.value = [...w.querySelectorAll('.r')].map(r => { const n = r.querySelector('input').value.trim(); return n ? n + r.querySelector('select').value : ''; }).join('');
      if (x.value) box.closest('.lpick')?.querySelectorAll('.chips .chipbtn.on').forEach(b => b.classList.remove('on'));
    };
    w.addEventListener('input', e => { if (e.target.matches('input')) e.target.value = e.target.value.replace(/[^\d.]/g, ''); sync(); });
    w.addEventListener('change', sync);
    w.querySelector('.add').onclick = () => {
      const n = w.querySelectorAll('.r').length; if (n >= 3) { toast('最多 3 組'); return; }
      w.querySelector('.add').insertAdjacentHTML('beforebegin', row('', '天'));
      if (n + 1 >= 3) w.querySelector('.add').style.visibility = 'hidden';
    };
  };
  new MutationObserver(() => {
    if (V === 'E2') document.querySelectorAll('.durbox').forEach(span2);
    if (V === 'E3') document.querySelectorAll('.durbox').forEach(build3);
  }).observe(document.body, { childList: true, subtree: true });
  const open = async () => {
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    document.body.classList.remove('pvE1', 'pvE2', 'pvE3'); if (V !== '0') document.body.classList.add('pv' + V);
    DUR_ALL.splice(0, DUR_ALL.length, ...(V === '0' ? OLD : NEW));
    DUR_UNITS = V === 'E1' || V === 'E2' ? NEW.slice() : null;
    await dbPut('events', { id: 'pvdur1', catId: 'c1', type: 'symptom', date: today(), time: '03:00', tags: ['癲癇發作'], dur: V === '0' ? '' : '2週3天', recover: '很快恢復', severity: '輕微', note: '' });
    location.hash = '#/rec?sec=abn&cat=c1';
    setTimeout(async () => {
      const e = await dbGet('events', 'pvdur1'); openLogSheet({ catId: 'c1', type: 'symptom', existing: e });
      setTimeout(() => document.querySelector('.pv3, .durbox:not([hidden])')?.scrollIntoView({ block: 'center' }), 500);
    }, 700);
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
