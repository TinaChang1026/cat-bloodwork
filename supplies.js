'use strict';
/* ================= 用品：貓砂、飼料、罐頭、濾心… ================= */

const SUPPLY_CATS = [
  { k: 'litter', label: '貓砂', icon: 'litter', unit: '包' },
  { k: 'dry', label: '乾糧', icon: 'bowl', unit: '包' },
  { k: 'can', label: '罐頭', icon: 'can', unit: '罐' },
  { k: 'wet', label: '餐包／濕食', icon: 'pouch', unit: '包' },
  { k: 'snack', label: '零食', icon: 'fish', unit: '包' },
  { k: 'supplement', label: '保健品', icon: 'bottle', unit: '瓶' },
  { k: 'medicine', label: '藥品', icon: 'pill', unit: '盒' },
  { k: 'goods', label: '日用品', icon: 'toy', unit: '個' },
  { k: 'other', label: '其他', icon: 'box', unit: '個' },
];
const supplyCat = k => SUPPLY_CATS.find(c => c.k === k) || SUPPLY_CATS[SUPPLY_CATS.length - 1];

// 提醒方式
const MODES = [
  { k: 'stock', label: '庫存提醒', icon: 'box', desc: '達補貨門檻時提醒補貨' },
  { k: 'cycle', label: '定期提醒', icon: 'cycle', desc: '每隔幾天提醒處理一次，例如全盆換砂、換濾心' },
  { k: 'record', label: '僅記錄', icon: 'note', desc: '只記錄，不提醒' },
];

// 常用品項：選了會帶入預設值
const PRESETS = [
  { id: 'litter', name: '貓砂', cat: 'litter', unit: '包', mode: 'stock', lowAt: 1, stock: 1 },
  { id: 'litter-change', icon: 'cycle', name: '全盆換砂', cat: 'litter', unit: '次', mode: 'cycle', cycleDays: 30, stock: null },
  { id: 'dry', name: '乾糧', cat: 'dry', unit: '包', mode: 'stock', lowAt: 1, stock: 1, openDays: 42 },
  { id: 'can', name: '主食罐', cat: 'can', unit: '罐', mode: 'stock', lowAt: 6, stock: 12, openDays: 2 },
  { id: 'wet', name: '餐包', cat: 'wet', unit: '包', mode: 'stock', lowAt: 6, stock: 12, openDays: 2 },
  { id: 'snack', name: '零食', cat: 'snack', unit: '包', mode: 'stock', lowAt: 1, stock: 1, openDays: 30 },
  { id: 'hairball', icon: 'leaf', name: '化毛膏', cat: 'supplement', unit: '條', mode: 'stock', lowAt: 1, stock: 1 },
  { id: 'supplement', name: '保健品', cat: 'supplement', unit: '瓶', mode: 'stock', lowAt: 1, stock: 1 },
  { id: 'medicine', name: '藥品', cat: 'medicine', unit: '盒', mode: 'stock', lowAt: 1, stock: 1 },
  { id: 'deworm', icon: 'shield', name: '體內外驅蟲', cat: 'medicine', unit: '劑', mode: 'cycle', cycleDays: 30, stock: 3, lowAt: 1 },
  { id: 'filter', icon: 'filter', name: '飲水機濾心', cat: 'goods', unit: '片', mode: 'cycle', cycleDays: 30, stock: 2, lowAt: 1 },
  { id: 'pad', icon: 'pad', name: '尿布墊', cat: 'goods', unit: '片', mode: 'stock', lowAt: 10, stock: 50 },
  { id: 'scratcher', icon: 'paw', name: '貓抓板', cat: 'goods', unit: '個', mode: 'cycle', cycleDays: 90, stock: null },
];

const addDays = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10);
const LV_ORDER = { bad: 0, warn: 1, muted: 3 };
const modeOf = s => s.mode || 'stock';
const nextCycle = s => (modeOf(s) === 'cycle' && s.cycleDays) ? addDays(s.lastDone || s.date || today(), +s.cycleDays) : null;

// 提醒：bad = 已過期／已超過，warn = 快到了／該補貨，muted = 已用完
function supplyStatus(s) {
  const t = today(), out = [], stock = numOf(s.stock), mode = modeOf(s);
  const usedUp = stock != null && stock <= 0;
  if (usedUp && mode !== 'cycle') out.push({ lv: 'muted', icon: '', text: '已用完' });
  if (s.expiry && !usedUp) {
    const d = daysBetween(t, s.expiry);
    if (d < 0) out.push({ lv: 'bad', icon: 'alert', text: `已過期 ${-d} 天` });
    else if (d <= 30) out.push({ lv: 'warn', icon: 'clock', text: d === 0 ? '今天到期' : `${d} 天後到期` });
  }
  if (s.openedAt && s.openDays && !usedUp) {
    const d = daysBetween(t, addDays(s.openedAt, +s.openDays));
    if (d < 0) out.push({ lv: 'bad', icon: 'alert', text: `開封已超過 ${s.openDays} 天` });
    else if (d <= Math.max(1, Math.round(s.openDays * 0.15))) out.push({ lv: 'warn', icon: 'clock', text: d === 0 ? '開封後今天要用完' : `開封後 ${d} 天內要用完` });
  }
  const nx = nextCycle(s);
  if (nx) {
    const d = daysBetween(t, nx);
    if (d < 0) out.push({ lv: 'bad', icon: 'cycle', text: `已超過 ${-d} 天，該處理了` });
    else if (d <= 3) out.push({ lv: 'warn', icon: 'cycle', text: d === 0 ? '今天要處理' : `${d} 天後要處理` });
  }
  const low = numOrNull(s.lowAt);
  if (mode !== 'record' && low != null && stock != null && stock <= low && !(usedUp && mode !== 'cycle'))
    out.push({ lv: 'warn', icon: 'warn', text: stock <= 0 ? '備品用完了，該補貨' : '庫存不足，該補貨了' });
  return out;
}
const worstLv = s => Math.min(9, ...supplyStatus(s).map(x => LV_ORDER[x.lv]));
const isDone = s => modeOf(s) !== 'cycle' && numOf(s.stock) != null && numOf(s.stock) <= 0;

async function supplyAlerts() {
  const all = await dbAll('supplies');
  const bad = all.filter(s => supplyStatus(s).some(x => x.lv === 'bad'));
  const warn = all.filter(s => !bad.includes(s) && supplyStatus(s).some(x => x.lv === 'warn'));
  return { bad, warn };
}

/* ---------- 列表 ---------- */
function supplyCard(s, catsById) {
  const c = supplyCat(s.cat), st = supplyStatus(s), stock = numOf(s.stock), mode = modeOf(s), nx = nextCycle(s);
  const forCats = (s.catIds || []).map(id => catsById[id]?.name).filter(Boolean);
  const meta = [
    s.expiry ? `有效期限 ${fmtDate(s.expiry)}` : '',
    s.openedAt ? `${fmtDate(s.openedAt)} 開封（第 ${daysBetween(s.openedAt, today()) + 1} 天）` : '',
    forCats.length ? `給 ${forCats.map(esc).join('、')}` : '',
  ].filter(Boolean).join(' · ');
  return `<div class="card sup ${isDone(s) ? 'done' : ''}" data-id="${s.id}">
    <div class="suprow">
      <a class="supmain" href="#/supply/${s.id}/edit">
        ${s.photo ? `<img class="supimg" src="${blobURL(s.photo)}" alt="">` : `<span class="supic" aria-hidden="true">${icOf(s.icon || c.icon)}</span>`}
        <div class="supname"><b>${esc(s.name)}</b><div class="muted small">${[esc(s.brand), mode === 'cycle' ? `每 ${s.cycleDays} 天` : mode === 'record' ? '僅記錄' : '庫存提醒'].filter(Boolean).join(' · ')}</div></div>
      </a>
      ${stock != null ? `<div class="stepper" aria-label="庫存">
        <button type="button" data-act="dec" aria-label="減少一個">−</button>
        <span><b>${fmtNum(stock)}</b><small>${esc(s.unit || c.unit)}</small></span>
        <button type="button" data-act="inc" aria-label="增加一個">＋</button>
      </div>` : ''}
    </div>
    ${nx ? `<div class="cycbar"><div>下次處理 <b>${fmtDate(nx)}</b><div class="muted small">${dueTxt(nx)}${s.lastDone ? ` · 上次 ${fmtDate(s.lastDone)}` : ''}</div></div>
      <button type="button" class="btn sm primary nowrap" data-act="done">✓ 完成了</button></div>` : ''}
    ${meta ? `<div class="muted small" style="margin-top:8px">${meta}</div>` : ''}
    ${st.length || (stock > 0 && s.openDays) ? `<div class="row-between" style="margin-top:8px;align-items:flex-end">
      <div class="chips" style="margin:0">${st.map(x => `<span class="badge ${x.lv}">${icOf(x.icon, 'ic-s')} ${x.text}</span>`).join('')}</div>
      ${stock > 0 && s.openDays ? `<button type="button" class="btn sm" data-act="open">${s.openedAt ? '開新的一份' : '今天開封'}</button>` : ''}
    </div>` : ''}
  </div>`;
}

async function viewSupplies(q) {
  const [all, cats] = await Promise.all([dbAll('supplies'), dbAll('cats')]);
  const catsById = Object.fromEntries(cats.map(c => [c.id, c]));
  const fc = q.get('c') || '', showDone = q.get('done') === '1', forCat = q.get('cat') || '';
  const url = ch => '#/supplies?' + new URLSearchParams(Object.entries({ c: fc, done: showDone ? '1' : '', cat: forCat, ...ch }).filter(([, v]) => v)).toString();
  let list = all.filter(s => (!fc || s.cat === fc) && (showDone || !isDone(s)) && (!forCat || (s.catIds || []).includes(forCat)));
  const key = s => nextCycle(s) || s.expiry || '9999';
  list.sort((a, b) => worstLv(a) - worstLv(b) || key(a).localeCompare(key(b)) || a.name.localeCompare(b.name, 'zh-Hant'));
  const usedCats = SUPPLY_CATS.filter(c => all.some(s => s.cat === c.k));
  const alerts = all.filter(s => supplyStatus(s).some(x => x.lv === 'bad' || x.lv === 'warn'));
  const year = today().slice(0, 4);
  const totalSpent = all.filter(s => (s.date || '').startsWith(year)).reduce((t, s) => t + (numOf(s.price) || 0), 0);

  let h = '';
  if (alerts.length) h += `<div class="card alertcard"><h3>需要注意（${alerts.length}）</h3>
    ${alerts.slice(0, 6).map(s => `<a class="evrow" href="#/supply/${s.id}/edit"><span class="evi">${icOf(s.icon || supplyCat(s.cat).icon)}</span>
      <div><b>${esc(s.name)}</b><div class="muted small">${supplyStatus(s).filter(x => x.lv !== 'muted').map(x => `${icOf(x.icon, 'ic-s')} ${x.text}`).join('　')}</div></div></a>`).join('')}
    ${alerts.length > 6 ? `<div class="muted small">還有 ${alerts.length - 6} 項，見下方清單</div>` : ''}</div>`;
  if (all.length) {
    h += `<div class="chips-nav scroll"><a class="chipbtn ${!fc ? 'on' : ''}" href="${url({ c: '' })}">全部</a>
      ${usedCats.map(c => `<a class="chipbtn ${fc === c.k ? 'on' : ''}" href="${url({ c: c.k })}">${icOf(c.icon, 'ic-s')} ${c.label}</a>`).join('')}</div>
      <div class="filters">
        <label class="check"><input type="checkbox" id="done" ${showDone ? 'checked' : ''}> 顯示已用完</label>
        ${cats.length > 1 ? `<select id="forCat"><option value="">所有貓咪</option>${cats.map(c => `<option value="${c.id}" ${c.id === forCat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>` : ''}
      </div>`;
  }
  h += list.length ? list.map(s => supplyCard(s, catsById)).join('')
    : `<div class="empty"><div class="big">${ic('box')}</div>${all.length ? '沒有符合的用品' : '還沒有用品紀錄<br>記下貓砂、飼料、罐頭的庫存與期限，<br>或設定換濾心、全盆換砂的週期提醒'}</div>`;
  if (totalSpent) h += `<p class="muted small" style="text-align:center">${year} 年已記錄的花費：$${fmtNum(totalSpent)}</p>`;
  h += `<a class="fab" href="#/supply/new${fc ? '?c=' + fc : ''}">＋ 新增用品</a>`;
  render(h, { title: '用品' });

  $('#done') && ($('#done').onchange = e => location.replace(url({ done: e.target.checked ? '1' : '' })));
  $('#forCat') && ($('#forCat').onchange = e => location.replace(url({ cat: e.target.value })));
  $$('.sup [data-act]').forEach(b => b.onclick = async () => {
    const id = b.closest('.sup').dataset.id, s = await dbGet('supplies', id), act = b.dataset.act;
    const stock = numOf(s.stock) ?? 0;
    if (act === 'dec') { s.stock = Math.max(0, stock - 1); if (s.stock === 0 && modeOf(s) !== 'cycle') toast(`${s.name} 用完了`); }
    if (act === 'inc') s.stock = stock + 1;
    if (act === 'open') { s.openedAt = today(); toast('已記錄開封日期'); }
    if (act === 'done') {
      s.lastDone = today();
      s.history = [...(s.history || []), today()].slice(-50);
      const used = numOf(s.stock) != null && stock > 0;
      if (used) s.stock = stock - 1;   // 換濾心、驅蟲會用掉一份備品
      toast(`已完成，下次 ${fmtDate(nextCycle(s))}${used ? `，備品剩 ${fmtNum(s.stock)} ${s.unit || ''}` : ''}`);
    }
    await dbPut('supplies', s);
    const y = window.scrollY; await viewSupplies(q); window.scrollTo(0, y);
  });
}

/* ---------- 新增：先選常用品項 ---------- */
function viewSupplyPresets(q) {
  const c = q.get('c');
  const list = c ? PRESETS.filter(p => p.cat === c).concat(PRESETS.filter(p => p.cat !== c)) : PRESETS;
  const card = p => `<a class="preset" data-name="${esc(p.name)}" href="#/supply/new?p=${p.id}">
    <span class="supic">${icOf(p.icon || supplyCat(p.cat).icon)}</span>
    <div><b>${esc(p.name)}</b><div class="muted small">${icOf(MODES.find(m => m.k === p.mode).icon, 'ic-s')} ${p.mode === 'cycle' ? `每 ${p.cycleDays} 天` : p.mode === 'record' ? '僅記錄' : '庫存提醒'}</div></div></a>`;
  render(`<div class="muted" style="margin:0 2px 10px">選一個常用品項，會自動帶入單位和提醒方式，之後都能改。</div>
    <input id="ps" type="search" placeholder="搜尋，例如：罐、濾心" autocomplete="off">
    <div class="presets" id="pl">${list.map(card).join('')}</div>
    <a class="card preset-blank" href="#/supply/new?p=blank"><b>＋ 自訂用品</b><div class="muted small">清單裡沒有的東西</div></a>`,
  { title: '新增用品', back: '#/supplies' });
  $('#ps').oninput = e => {
    const k = e.target.value.trim();
    $$('#pl .preset').forEach(a => { a.hidden = k && !a.dataset.name.includes(k); });
  };
}

/* ---------- 表單 ---------- */
function stepperHTML(name, val, unit, opts = {}) {
  return `<div class="fstep" data-step="${opts.step || 1}">
    <button type="button" data-d="-1" aria-label="減少">−</button>
    <input name="${name}" inputmode="decimal" value="${val ?? ''}" placeholder="${opts.ph || '—'}" aria-label="${opts.label || name}">
    <span class="u">${esc(unit || '')}</span>
    <button type="button" data-d="1" aria-label="增加">＋</button></div>`;
}

async function viewSupplyForm(id, q) {
  if (!id && !q.get('p')) return viewSupplyPresets(q);
  const cats = await dbAll('cats');
  let s = id ? await dbGet('supplies', id) : null;
  if (id && !s) return (location.hash = '#/supplies');
  const isNew = !id;
  if (!s) {
    const p = PRESETS.find(x => x.id === q.get('p')) || { name: '', cat: 'other', unit: '個', mode: 'stock', stock: 1 };
    s = { id: uid(), icon: p.icon || null, name: p.name, cat: p.cat, unit: p.unit, mode: p.mode, stock: p.stock ?? null, lowAt: p.lowAt ?? null,
      cycleDays: p.cycleDays ?? null, lastDone: today(), openDays: p.openDays ?? null,
      brand: '', date: today(), price: null, store: '', expiry: '', openedAt: '',
      catIds: cats.length === 1 ? [cats[0].id] : [], note: '', photo: null };
  }
  let photo = s.photo || null, mode = modeOf(s);
  const open = (cond) => cond ? 'open' : '';
  render(`<form id="f" class="sform">
    <div class="sechead"><span>必填</span><span class="pill" id="reqpill"></span></div>
    <div class="card">
      <div class="supphoto">
        <label class="phpick" id="pv" title="換照片">${photo ? `<img src="${blobURL(photo)}" alt="">` : `<span class="supic">${icOf(s.icon || supplyCat(s.cat).icon)}</span>`}<input type="file" accept="image/*" hidden id="ph"></label>
        <div style="flex:1"><input name="name" required value="${esc(s.name)}" placeholder="名稱，例如：豆腐砂" class="bigname">
          <button type="button" class="linkbtn" id="phx" ${photo ? '' : 'hidden'}>移除照片</button></div>
      </div>
      <div class="flabel">類別</div>
      <div class="chips-nav scroll" style="margin:0">${SUPPLY_CATS.map(c => `<label class="chipradio"><input type="radio" name="cat" value="${c.k}" ${c.k === s.cat ? 'checked' : ''}><span>${icOf(c.icon, 'ic-s')} ${c.label}</span></label>`).join('')}</div>
      <div class="flabel">提醒方式</div>
      <div class="modeseg">${MODES.map(m => `<label><input type="radio" name="mode" value="${m.k}" ${m.k === mode ? 'checked' : ''}><span>${icOf(m.icon, 'ic-s')} ${m.label}</span></label>`).join('')}</div>
      <div class="muted small" id="modedesc" style="margin-top:6px"></div>
    </div>

    <div class="card" data-show="cycle">
      <div class="frow"><span>多久一次</span>${stepperHTML('cycleDays', s.cycleDays ?? 30, '天', { label: '週期天數' })}</div>
      <div class="chips" style="margin:2px 0 10px">${[7, 14, 30, 60, 90].map(n => `<button type="button" class="chipbtn" data-days="${n}">${n} 天</button>`).join('')}</div>
      <div class="frow"><span>上次處理</span><input type="date" name="lastDone" value="${esc(s.lastDone || today())}"></div>
      <div class="preview" id="cycprev"></div>
    </div>

    <div class="card">
      <div class="frow"><span>目前庫存<br><small class="muted" id="stockhint"></small></span>${stepperHTML('stock', s.stock, s.unit, { label: '庫存', ph: '不記' })}</div>
      <div class="frow" data-show="stock cycle"><span>補貨門檻<br><small class="muted">達補貨門檻時提醒</small></span>${stepperHTML('lowAt', s.lowAt, s.unit, { label: '補貨門檻', ph: '不提醒' })}</div>
      <div class="frow"><span>單位</span><input name="unit" value="${esc(s.unit)}" class="short"></div>
    </div>

    <div class="sechead"><span>選填</span></div>
    <details class="card opt" ${open(s.expiry || s.openedAt || s.openDays)}><summary><span class="sumt">${ic('calendar')} 效期與開封</span><small>到期、開封太久會提醒</small></summary>
      <div class="frow"><span>有效期限</span><input type="date" name="expiry" value="${esc(s.expiry)}"></div>
      <div class="frow"><span>開封日期</span><input type="date" name="openedAt" value="${esc(s.openedAt)}"></div>
      <div class="frow"><span>開封後使用期限<br><small class="muted">依產品標示</small></span>${stepperHTML('openDays', s.openDays, '天', { label: '開封後天數', ph: '不提醒' })}</div>
    </details>
    <details class="card opt" ${open(s.brand || s.price || s.store)}><summary><span class="sumt">${ic('cart')} 購買資訊</span><small>品牌、價格、在哪買</small></summary>
      <label class="field"><span>品牌／規格</span><input name="brand" value="${esc(s.brand)}"></label>
      <div class="grid2">
        <label class="field"><span>購買日期</span><input name="date" type="date" value="${esc(s.date)}"></label>
        <label class="field"><span>價格</span><input name="price" inputmode="decimal" value="${s.price ?? ''}" placeholder="$"></label>
      </div>
      <label class="field" style="margin:0"><span>購買通路</span><input name="store" value="${esc(s.store)}" placeholder="例如：蝦皮、寵物店"></label>
    </details>
    <details class="card opt" ${open((s.catIds || []).length > 0 && cats.length > 1 || s.note)}><summary><span class="sumt">${ic('cat')} 適用貓咪與備註</span><small>${cats.length > 1 ? '多貓時可以分開篩選' : '任何想記的話'}</small></summary>
      ${cats.length ? `<div class="catpick">${cats.map(c => `<label class="check"><input type="checkbox" name="catIds" value="${c.id}" ${(s.catIds || []).includes(c.id) ? 'checked' : ''}> ${esc(c.name)}</label>`).join('')}</div>` : ''}
      <textarea name="note" placeholder="備註">${esc(s.note)}</textarea>
    </details>

    ${isNew ? '' : `<div class="btnrow">
      <button type="button" class="btn" id="again">${ic('cart')} 再買一次</button>
      ${s.expiry ? `<button type="button" class="btn" id="ics">${ic('calendar')} 到期日加入行事曆</button>` : ''}
      <button type="button" class="btn danger" id="del">刪除</button></div>
      ${(s.history || []).length ? `<div class="muted small" style="margin-top:10px">處理紀錄：${s.history.slice(-6).reverse().map(fmtDate).join('、')}</div>` : ''}`}
    <div class="savebar"><span id="savehint"></span><button class="btn primary">儲存</button></div>
  </form>`, { title: isNew ? '新增用品' : '編輯用品', back: isNew ? '#/supply/new' : '#/supplies' });

  const f = $('#f'), el = n => f.elements.namedItem(n);
  const sync = () => {
    mode = f.querySelector('input[name=mode]:checked').value;
    $('#modedesc').textContent = MODES.find(m => m.k === mode).desc;
    $$('[data-show]', f).forEach(x => { x.hidden = !x.dataset.show.split(' ').includes(mode); });
    $('#stockhint').textContent = mode === 'cycle' ? '例如備用的濾心' : '不記庫存可留空';
    const days = numOf(el('cycleDays').value), last = el('lastDone').value;
    $('#cycprev').textContent = days > 0 && last ? `上次 ${fmtDate(last)} → 下次處理 ${fmtDate(addDays(last, days))}（${dueTxt(addDays(last, days))}）` : '';
    $$('[data-days]', f).forEach(b => b.classList.toggle('on', +b.dataset.days === days));
    $$('.fstep .u', f).forEach((u, i) => { if (u.closest('.fstep').querySelector('input').name !== 'cycleDays' && u.closest('.fstep').querySelector('input').name !== 'openDays') u.textContent = el('unit').value; });
    const okName = !!el('name').value.trim();
    $('#reqpill').textContent = okName ? '' : '還差名稱'; $('#reqpill').hidden = okName;
    $('#reqpill').className = 'pill ' + (okName ? 'ok' : 'todo');
    $('#savehint').textContent = okName ? '' : '請先填名稱';
  };
  f.addEventListener('input', sync); f.addEventListener('change', sync);
  // − ／＋
  $$('.fstep button', f).forEach(b => b.onclick = () => {
    const inp = b.parentElement.querySelector('input'), step = +b.parentElement.dataset.step;
    const v = (numOf(inp.value) ?? 0) + step * +b.dataset.d;
    inp.value = fmtNum(Math.max(0, v)); sync();
  });
  $$('[data-days]', f).forEach(b => b.onclick = () => { el('cycleDays').value = b.dataset.days; sync(); });
  // 換類別時，單位若還是舊類別的預設就跟著換；沒照片時圖示跟著換
  let prevCat = supplyCat(s.cat);
  $$('input[name=cat]', f).forEach(r => r.onchange = () => {
    const c = supplyCat(r.value);
    if (!el('unit').value || el('unit').value === prevCat.unit) el('unit').value = c.unit;
    s.icon = null;
    if (!photo) $('#pv .supic').innerHTML = icOf(c.icon);
    prevCat = c; sync();
  });
  const showPhoto = () => {
    $('#pv').innerHTML = (photo ? `<img src="${blobURL(photo)}" alt="">` : `<span class="supic">${icOf(supplyCat(f.querySelector('input[name=cat]:checked').value).icon)}</span>`)
      + '<input type="file" accept="image/*" hidden id="ph">';
    $('#phx').hidden = !photo;
    $('#ph').onchange = pick;
  };
  const pick = async e => { const fl = e.target.files[0]; if (fl) { photo = await compressImage(fl, 800); showPhoto(); } };
  $('#ph').onchange = pick;
  $('#phx').onclick = () => { photo = null; showPhoto(); };
  sync();

  const collect = () => {
    const fd = new FormData(f), o = { ...s }, str = k => String(fd.get(k) || '').trim();
    for (const k of ['cat', 'mode', 'name', 'brand', 'unit', 'date', 'store', 'expiry', 'openedAt', 'lastDone', 'note']) o[k] = str(k);
    for (const k of ['stock', 'lowAt', 'price', 'openDays', 'cycleDays']) o[k] = numOrNull(str(k));
    if (o.mode !== 'cycle') o.cycleDays = s.cycleDays ?? null;
    o.catIds = fd.getAll('catIds');
    o.photo = photo;
    if (isNew) o.qtyBought = o.stock;
    return o;
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const o = collect();
    if (o.mode === 'cycle' && !(o.cycleDays > 0)) return toast('請設定多久一次');
    await dbPut('supplies', o); toast('已儲存');
    location.hash = '#/supplies';
  };
  if (!isNew) {
    $('#del').onclick = async () => {
      if (!confirm(`刪除「${s.name}」？`)) return;
      await dbDel('supplies', s.id); toast('已刪除'); location.hash = '#/supplies';
    };
    $('#again').onclick = async () => {
      const cur = collect();
      const n = { ...cur, id: uid(), date: today(), openedAt: '', expiry: '', history: [], stock: cur.qtyBought ?? cur.stock, qtyBought: cur.qtyBought ?? cur.stock };
      await dbPut('supplies', n); toast('已新增一筆購買紀錄，可以填新的有效期限');
      location.hash = `#/supply/${n.id}/edit`;
    };
    const ics = $('#ics');
    if (ics) ics.onclick = () => downloadICS(`${s.name} 到期`, s.expiry, `${supplyCat(s.cat).label}｜貓咪血檢紀錄提醒`);
  }
}
