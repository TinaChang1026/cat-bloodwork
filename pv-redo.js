'use strict';
/* v492 預覽：換砂完成面板、自訂提醒「重複」重新設計（只在 demo.html?pv=redo 載入，正式 app 不載入）。
   上方選畫面、再選 目前｜新；「新」是照使用者描述做的樣子，只改畫面，不改資料。 */
(() => {
  const SCREENS = [
    { k: 'care', t: '換砂完成面板', url: '#/supplies?tab=care' },
    { k: 'rem', t: '自訂提醒：重複', url: '#/cat/c1/reminders' },
    { k: 'rem1', t: '自訂提醒：重複（已選重複）', url: '#/cat/c1/reminders' },
  ];
  let S = SCREENS[0], V = 'new';
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const st = document.createElement('style'); document.head.append(st);
  st.textContent = `
  .pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:99999;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center;
    padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 6px 24px rgba(0,0,0,.25)}
  .pvbar select{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;padding:0 8px;min-width:0;width:100%}
  .pvbar .vs{display:grid;grid-template-columns:repeat(2,56px);gap:4px}
  .pvbar .vs button{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;font-weight:500}
  .pvbar .vs button.on{background:#fff;color:#1b64be}
  /* 新設計：每一列「名稱｜控制項」，名稱欄固定 88px，控制項一律延伸到右邊 */
  .pvx .xrow{display:grid;grid-template-columns:88px minmax(0,1fr);align-items:center;column-gap:12px;min-height:44px;margin-top:12px}
  .pvx .xrow > span{font-weight:500;-webkit-text-stroke-width:var(--fwb);line-height:1.3}
  .pvx .xrow > span small{display:block;font-weight:400;-webkit-text-stroke-width:0;font-size:12px;color:var(--text-2)}
  .pvx .xrow > select,.pvx .xrow > input{width:100%;height:44px;min-height:44px;box-sizing:border-box;margin:0}
  .pvx .xrow > .sdw{width:100%;height:44px}
  .pvx .xrow > .sdw input[type=date]{width:100%;height:44px;min-height:44px;box-sizing:border-box;margin:0}
  .pvx .xrow > .sdw input[type=date]::-webkit-calendar-picker-indicator{display:none}
  .pvx .xrow > .sdw .sdv{justify-content:center;padding:0}
  .pvx .xnext{margin:4px 0 0 100px;font-size:12px}
  .pvx .xsec{margin-top:16px;font-weight:500;-webkit-text-stroke-width:var(--fwb)}
  /* 用品：每一列「用品下拉｜− N ＋｜單位」 */
  .pvx .xuse{display:grid;grid-template-columns:minmax(0,1fr) 124px 28px;align-items:center;column-gap:8px;margin-top:8px}
  .pvx .xuse select{width:100%;height:44px;min-height:44px;box-sizing:border-box;margin:0}
  .pvx .xst{display:grid;grid-template-columns:36px 52px 36px;align-items:center;height:44px}
  .pvx .xst button{width:36px;height:36px;border-radius:50%;border:0;background:var(--surface-2);color:var(--text);font-size:20px;padding:0}
  .pvx .xst b{text-align:center;font-size:17px;font-weight:400;-webkit-text-stroke-width:0;font-variant-numeric:tabular-nums}
  .pvx .xu{text-align:center;font-size:16px}
  .pvx .xadd{width:100%;margin-top:8px}
  .pvx .xhint{margin-top:8px}
  /* 自訂提醒：重複一列，選「重複」才出現「每 − N ＋ 單位」 */
  .pvx .xev{display:grid;grid-template-columns:28px 124px minmax(0,1fr);align-items:center;column-gap:8px;margin-top:8px}
  .pvx .xev > em{font-style:normal;font-size:16px;text-align:left}
  .pvx .xev select{width:100%;height:44px;min-height:44px;box-sizing:border-box;margin:0}
  .pvx [hidden]{display:none!important}`;

  const sheet = (html, cls = '') => {
    const ov = document.createElement('div'); ov.className = 'sheet-ov';
    ov.innerHTML = `<form class="sheet pvx ${cls}" role="dialog" onsubmit="return false">${html}</form>`;
    document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-a=cancel]')) { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); } });
    return ov;
  };
  const stepper = n => `<div class="xst"><button type="button" data-d="-1" aria-label="減少">−</button><b>${n}</b><button type="button" data-d="1" aria-label="增加">＋</button></div>`;

  async function careNew() {
    // 示範資料（只在預覽的資料庫）：多放兩款貓砂，才看得到「一次選好幾種」
    for (const [id, brand, name] of [['pvl1', '超凝小姐', '礦砂'], ['pvl2', '許翠花', '植物香氛貓砂（風鈴山谷）']])
      if (!await dbGet('supplies', id)) await dbPut('supplies', { id, brand, name, cat: 'litter', mode: 'stock', stock: 4, unit: '包' });
    const s = await dbGet('supplies', 'c2x'), all = await dbAll('supplies'), cats = sortCats(await dbAll('cats'));
    const stockOf = k => all.filter(x => catKeyOf(x) === k && !isCare(x) && numOf(x.stock) > 0).sort((a, b) => supName(a).localeCompare(supName(b), 'zh-Hant'));
    const ucats = SUPPLY_CATS.filter(c => stockOf(c.k).length);
    let ck = ucats.some(c => c.k === 'litter') ? 'litter' : ucats[0]?.k || '';
    const nx = nextCycle({ ...s, lastDone: today(), history: [...(s.history || []), today()] });
    const ov = sheet(`<div class="grab"></div><h2 style="margin:0 0 4px">${esc(s.name)} · 完成</h2>
      <div class="xrow"><span>日期</span><input type="date" value="${today()}" max="${today()}"></div>
      ${nx ? `<div class="muted xnext">下次 ${sDate(nx)}</div>` : ''}
      <div class="xrow"><span>貓咪</span><select><option>全部</option>${cats.map(c => `<option>${esc(c.name)}</option>`).join('')}</select></div>
      <div class="xrow"><span>用品分類</span><select id="xcat"><option value="">不扣除庫存</option>${ucats.map(c => `<option value="${c.k}" ${c.k === ck ? 'selected' : ''}>${c.label}</option>`).join('')}</select></div>
      <div id="xuses"></div>
      <button type="button" class="btn tint xadd" id="xadd">＋ 再加一種用品</button>
      <div class="muted small xhint" id="xhint"></div>
      <label class="field" style="margin-top:12px"><span>備註<small class="opt">選填</small></span><textarea class="autogrow note1" rows="1"></textarea></label>
      ${cbarHTML()}`, 'cdone');
    let rows = [];
    const pool = () => stockOf(ck);
    const opt = (x, sel) => `<option value="${x.id}" ${sel ? 'selected' : ''}>${esc(supName(x))}（庫存 ${fmtNum(x.stock)} ${esc(x.unit || supplyCat(ck).unit || '')}）</option>`;
    const draw = () => {
      const p = pool(), box = ov.querySelector('#xuses');
      box.innerHTML = rows.map((r, i) => { const x = all.find(y => y.id === r.id); return `<div class="xuse" data-i="${i}"><select>${p.map(y => opt(y, y.id === r.id)).join('')}</select>${stepper(r.q)}<span class="xu">${esc(x?.unit || supplyCat(ck).unit || '')}</span></div>`; }).join('');
      ov.querySelector('#xadd').hidden = !ck || rows.length >= p.length;
      box.querySelectorAll('.xuse').forEach(el => {
        const r = rows[+el.dataset.i];
        el.querySelector('select').onchange = e => { r.id = e.target.value; draw(); };
        el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { r.q = Math.max(0, r.q + +b.dataset.d); if (!r.q && rows.length > 1) rows.splice(+el.dataset.i, 1); draw(); });
      });
      const h = ov.querySelector('#xhint'), tot = {};
      rows.forEach(r => { const x = all.find(y => y.id === r.id); const u = x?.unit || ''; if (r.q) tot[u] = (tot[u] || 0) + r.q; });
      h.textContent = !ck ? '本次不扣除庫存' : Object.keys(tot).length ? '共扣除 ' + Object.entries(tot).map(([u, n]) => `${fmtNum(n)} ${u}`).join('、') + '，優先扣除最早到期的批次' : '數量 0，不扣除庫存';
    };
    const reset = () => { const p = pool(); rows = ck && p.length ? [{ id: (p.find(x => /豆腐/.test(supName(x))) || p[0]).id, q: 1 }] : []; draw(); };
    ov.querySelector('#xcat').onchange = e => { ck = e.target.value; reset(); };
    ov.querySelector('#xadd').onclick = () => { const p = pool(), free = p.find(x => !rows.some(r => r.id === x.id)); if (free) { rows.push({ id: free.id, q: 1 }); draw(); } };
    reset();
    // 示範：先加第二種，讓畫面看得到「好幾種」
    ov.querySelector('#xadd').click();
  }

  async function remNew(on) {
    const c = await dbGet('cats', 'c1'); const r = remsOf(c)[0] || { name: '心臟超音波追蹤', date: addDays(today(), 14) };
    const ov = sheet(`<div class="grab"></div><h2 style="margin:0 0 10px">編輯提醒</h2>
      <label class="field"><span>名稱</span><input value="${esc(r.name)}"></label>
      <label class="field"><span>日期</span><input type="date" value="${esc(r.date)}"></label>
      <div class="field"><span>重複</span><select id="xrep"><option value="0">不重複</option><option value="1" ${on ? 'selected' : ''}>重複</option></select>
        <div class="xev" id="xev" ${on ? '' : 'hidden'}><em>每</em>${stepper(6)}<select>${REM_UNITS.map(([k, l]) => `<option ${k === 'm' ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <label class="field"><span>備註<small class="opt">選填</small></span><textarea class="autogrow note1" rows="1"></textarea></label>
      ${delBtnHTML('刪除這個提醒', 'data-x="del"')}
      ${cbarHTML('儲存', { cx: 'data-a="cancel"' })}`);
    ov.querySelector('#xrep').onchange = e => { ov.querySelector('#xev').hidden = e.target.value === '0'; };
    const b = ov.querySelector('#xev b');
    ov.querySelectorAll('#xev [data-d]').forEach(x => x.onclick = () => { b.textContent = Math.max(1, +b.textContent + +x.dataset.d); });
  }

  async function show() {
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    location.hash = '#/settings/x'; await wait(80); location.hash = S.url; await wait(1100); scrollTo(0, 0);
    if (S.k === 'care') {
      if (V === 'new') return careNew();
      const s = await dbGet('supplies', 'c2x'); openCareDone(s, () => {}); await wait(500);
      [...document.querySelectorAll('.usecats [data-uc]')].find(x => x.dataset.uc === 'litter')?.click();
    } else {
      if (V === 'new') return remNew(S.k === 'rem1');
      const c = await dbGet('cats', 'c1'); const r = remsOf(c)[0] || { id: 'rx', name: '心臟超音波追蹤', date: addDays(today(), 14), every: S.k === 'rem1' ? 6 : 0, unit: 'm' };
      openRemSheet('c1', S.k === 'rem1' ? { ...r, every: 6, unit: 'm' } : r, () => {});
    }
  }
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="畫面">${SCREENS.map(x => `<option value="${x.k}">${x.t}</option>`).join('')}</select>
    <div class="vs"><button type="button" data-v="old">目前</button><button type="button" data-v="new">新</button></div>`;
  document.body.append(bar);
  const mark = () => bar.querySelectorAll('.vs button').forEach(b => b.classList.toggle('on', b.dataset.v === V));
  bar.querySelector('select').onchange = e => { S = SCREENS.find(x => x.k === e.target.value); show(); };
  bar.querySelectorAll('.vs button').forEach(b => b.onclick = () => { V = b.dataset.v; mark(); show(); });
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (q.get('s')) { S = SCREENS.find(x => x.k === q.get('s')) || S; bar.querySelector('select').value = S.k; }
  if (q.get('v')) V = q.get('v') === 'old' ? 'old' : 'new';
  mark(); setTimeout(show, 1500);
})();
