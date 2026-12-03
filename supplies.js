'use strict';
/* ================= 用品庫存：貓砂、飼料、罐頭… ================= */

const SUPPLY_CATS = [
  { k: 'litter', label: '貓砂', icon: '🧺', unit: '包', openDays: null },
  { k: 'dry', label: '乾糧', icon: '🥣', unit: '包', openDays: 42 },
  { k: 'can', label: '罐頭', icon: '🥫', unit: '罐', openDays: 2 },
  { k: 'wet', label: '餐包／濕食', icon: '🍲', unit: '包', openDays: 2 },
  { k: 'snack', label: '零食', icon: '🐟', unit: '包', openDays: 30 },
  { k: 'supplement', label: '保健品', icon: '🧴', unit: '瓶', openDays: null },
  { k: 'medicine', label: '藥品', icon: '💊', unit: '盒', openDays: null },
  { k: 'goods', label: '日用品', icon: '🧸', unit: '個', openDays: null },
  { k: 'other', label: '其他', icon: '📦', unit: '個', openDays: null },
];
const supplyCat = k => SUPPLY_CATS.find(c => c.k === k) || SUPPLY_CATS[SUPPLY_CATS.length - 1];
const addDays = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10);
const LV_ORDER = { bad: 0, warn: 1, muted: 3 };

// 回傳提醒清單：bad = 已過期，warn = 快到期／該補貨，muted = 已用完
function supplyStatus(s) {
  const t = today(), out = [], stock = numOf(s.stock);
  const usedUp = stock != null && stock <= 0;
  if (usedUp) out.push({ lv: 'muted', icon: '○', text: '已用完' });
  if (s.expiry && !usedUp) {
    const d = daysBetween(t, s.expiry);
    if (d < 0) out.push({ lv: 'bad', icon: '⛔', text: `已過期 ${-d} 天` });
    else if (d <= 30) out.push({ lv: 'warn', icon: '⏳', text: d === 0 ? '今天到期' : `${d} 天後到期` });
  }
  if (s.openedAt && s.openDays && !usedUp) {
    const d = daysBetween(t, addDays(s.openedAt, +s.openDays));
    if (d < 0) out.push({ lv: 'bad', icon: '⛔', text: `開封已超過建議的 ${s.openDays} 天` });
    else if (d <= Math.max(1, Math.round(s.openDays * 0.15))) out.push({ lv: 'warn', icon: '⏳', text: d === 0 ? '開封後今天要用完' : `開封後 ${d} 天內要用完` });
  }
  const low = numOrNull(s.lowAt);
  if (low != null && stock != null && stock > 0 && stock <= low) out.push({ lv: 'warn', icon: '⚠️', text: '庫存不足，該補貨了' });
  return out;
}
const worstLv = s => Math.min(9, ...supplyStatus(s).map(x => LV_ORDER[x.lv]));

async function supplyAlerts() {
  const all = await dbAll('supplies');
  const bad = all.filter(s => supplyStatus(s).some(x => x.lv === 'bad'));
  const warn = all.filter(s => !bad.includes(s) && supplyStatus(s).some(x => x.lv === 'warn'));
  return { bad, warn };
}

function supplyCard(s, catsById) {
  const c = supplyCat(s.cat), st = supplyStatus(s), stock = numOf(s.stock) ?? 0;
  const forCats = (s.catIds || []).map(id => catsById[id]?.name).filter(Boolean);
  const meta = [
    s.date ? `購買 ${fmtDate(s.date)}` : '',
    s.expiry ? `有效期限 ${fmtDate(s.expiry)}` : '',
    s.openedAt ? `${fmtDate(s.openedAt)} 開封（第 ${daysBetween(s.openedAt, today()) + 1} 天）` : '',
    forCats.length ? `給 ${forCats.map(esc).join('、')}` : '',
  ].filter(Boolean).join(' · ');
  return `<div class="card sup ${stock <= 0 ? 'done' : ''}" data-id="${s.id}">
    <div class="suprow">
      <a class="supmain" href="#/supply/${s.id}/edit">
        ${s.photo ? `<img class="supimg" src="${blobURL(s.photo)}" alt="">` : `<span class="supic" aria-hidden="true">${c.icon}</span>`}
        <div class="supname"><b>${esc(s.name)}</b><div class="muted small">${[esc(s.brand), c.label].filter(Boolean).join(' · ')}</div></div>
      </a>
      <div class="stepper" aria-label="庫存">
        <button type="button" data-act="dec" aria-label="減少一個">−</button>
        <span><b>${fmtNum(stock)}</b><small>${esc(s.unit || c.unit)}</small></span>
        <button type="button" data-act="inc" aria-label="增加一個">＋</button>
      </div>
    </div>
    ${meta ? `<div class="muted small" style="margin-top:8px">${meta}</div>` : ''}
    <div class="row-between" style="margin-top:8px;align-items:flex-end">
      <div class="chips" style="margin:0">${st.map(x => `<span class="badge ${x.lv}">${x.icon} ${x.text}</span>`).join('')}</div>
      ${stock > 0 ? `<button type="button" class="btn sm" data-act="open">${s.openedAt ? '開新的一份' : '今天開封'}</button>` : ''}
    </div>
  </div>`;
}

async function viewSupplies(q) {
  const [all, cats] = await Promise.all([dbAll('supplies'), dbAll('cats')]);
  const catsById = Object.fromEntries(cats.map(c => [c.id, c]));
  const fc = q.get('c') || '', showDone = q.get('done') === '1', forCat = q.get('cat') || '';
  const url = ch => '#/supplies?' + new URLSearchParams(Object.entries({ c: fc, done: showDone ? '1' : '', cat: forCat, ...ch }).filter(([, v]) => v)).toString();
  let list = all.filter(s => (!fc || s.cat === fc) && (showDone || !((numOf(s.stock) ?? 0) <= 0)) && (!forCat || (s.catIds || []).includes(forCat)));
  list.sort((a, b) => worstLv(a) - worstLv(b) || (a.expiry || '9999').localeCompare(b.expiry || '9999') || a.name.localeCompare(b.name, 'zh-Hant'));
  const usedCats = SUPPLY_CATS.filter(c => all.some(s => s.cat === c.k));
  const alerts = all.filter(s => supplyStatus(s).some(x => x.lv === 'bad' || x.lv === 'warn'));
  const totalSpent = all.filter(s => s.date && s.date.slice(0, 4) === today().slice(0, 4)).reduce((t, s) => t + (numOf(s.price) || 0), 0);

  let h = '';
  if (alerts.length) h += `<div class="card alertcard"><h3>需要注意（${alerts.length}）</h3>
    ${alerts.slice(0, 6).map(s => `<a class="evrow" href="#/supply/${s.id}/edit"><span class="evi">${supplyCat(s.cat).icon}</span>
      <div><b>${esc(s.name)}</b><div class="muted small">${supplyStatus(s).filter(x => x.lv !== 'muted').map(x => `${x.icon} ${x.text}`).join('　')}</div></div></a>`).join('')}
    ${alerts.length > 6 ? `<div class="muted small">還有 ${alerts.length - 6} 項，見下方清單</div>` : ''}</div>`;
  if (all.length) {
    h += `<div class="chips-nav scroll"><a class="chipbtn ${!fc ? 'on' : ''}" href="${url({ c: '' })}">全部</a>
      ${usedCats.map(c => `<a class="chipbtn ${fc === c.k ? 'on' : ''}" href="${url({ c: c.k })}">${c.icon} ${c.label}</a>`).join('')}</div>
      <div class="filters">
        <label class="check"><input type="checkbox" id="done" ${showDone ? 'checked' : ''}> 顯示已用完</label>
        ${cats.length > 1 ? `<select id="forCat"><option value="">所有貓咪</option>${cats.map(c => `<option value="${c.id}" ${c.id === forCat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>` : ''}
      </div>`;
  }
  h += list.length ? list.map(s => supplyCard(s, catsById)).join('')
    : `<div class="empty"><div class="big">📦</div>${all.length ? '沒有符合的用品' : '還沒有用品紀錄<br>記下貓砂、飼料、罐頭的購買日期、庫存和有效期限'}</div>`;
  if (totalSpent) h += `<p class="muted small" style="text-align:center">${today().slice(0, 4)} 年已記錄的花費：$${fmtNum(totalSpent)}</p>`;
  h += `<a class="fab" href="#/supply/new${fc ? '?c=' + fc : ''}">＋ 新增用品</a>`;
  render(h, { title: '用品庫存' });

  $('#done') && ($('#done').onchange = e => location.replace(url({ done: e.target.checked ? '1' : '' })));
  $('#forCat') && ($('#forCat').onchange = e => location.replace(url({ cat: e.target.value })));
  $$('.sup [data-act]').forEach(b => b.onclick = async () => {
    const id = b.closest('.sup').dataset.id, s = await dbGet('supplies', id), act = b.dataset.act;
    const stock = numOf(s.stock) ?? 0;
    if (act === 'dec') { s.stock = Math.max(0, stock - 1); if (s.stock === 0) toast(`${s.name} 用完了`); }
    if (act === 'inc') s.stock = stock + 1;
    if (act === 'open') { s.openedAt = today(); toast('已記錄開封日期'); }
    await dbPut('supplies', s);
    const y = window.scrollY; await viewSupplies(q); window.scrollTo(0, y);
  });
}

async function viewSupplyForm(id, q) {
  const cats = await dbAll('cats');
  let s = id ? await dbGet('supplies', id) : null;
  if (id && !s) return (location.hash = '#/supplies');
  if (!s) {
    const c = supplyCat(q.get('c') || 'dry');
    s = { id: uid(), cat: c.k, name: '', brand: '', stock: 1, unit: c.unit, lowAt: '', date: today(), price: '', store: '',
      expiry: '', openedAt: '', openDays: c.openDays ?? '', catIds: cats.length === 1 ? [cats[0].id] : [], note: '', photo: null };
  }
  let photo = s.photo || null;
  const isNew = !id;
  render(`<form id="f">
    <div class="card">
      <div class="field"><span class="muted small">類別</span><div class="typegrid">
        ${SUPPLY_CATS.map(c => `<label class="typebtn"><input type="radio" name="cat" value="${c.k}" ${c.k === s.cat ? 'checked' : ''}><span>${c.icon}<br>${c.label}</span></label>`).join('')}
      </div></div>
      <label class="field"><span>品名 *</span><input name="name" required value="${esc(s.name)}" placeholder="例如：豆腐砂、鮪魚主食罐"></label>
      <label class="field"><span>品牌／口味</span><input name="brand" value="${esc(s.brand)}"></label>
      <div class="supphoto">
        <div id="pv">${photo ? `<img src="${blobURL(photo)}" alt="">` : '<span class="supic">📷</span>'}</div>
        <div><label class="btn sm">選照片<input type="file" accept="image/*" hidden id="ph"></label>
        <button type="button" class="btn sm" id="phx" ${photo ? '' : 'hidden'}>移除</button></div>
      </div>
    </div>
    <div class="card">
      <div class="grid2">
        <label class="field"><span>目前庫存</span><input name="stock" inputmode="decimal" value="${esc(s.stock)}"></label>
        <label class="field"><span>單位</span><input name="unit" value="${esc(s.unit)}"></label>
      </div>
      <label class="field"><span>剩幾個以下提醒補貨（選填）</span><input name="lowAt" inputmode="decimal" value="${esc(s.lowAt)}" placeholder="例如：2"></label>
    </div>
    <div class="card">
      <div class="grid2">
        <label class="field"><span>購買日期</span><input name="date" type="date" value="${esc(s.date)}"></label>
        <label class="field"><span>價格（選填）</span><input name="price" inputmode="decimal" value="${esc(s.price)}"></label>
      </div>
      <label class="field"><span>購買地點</span><input name="store" value="${esc(s.store)}" placeholder="例如：蝦皮、寵物店"></label>
      <label class="field"><span>有效期限</span><input name="expiry" type="date" value="${esc(s.expiry)}"></label>
      <div class="grid2">
        <label class="field"><span>開封日期</span><input name="openedAt" type="date" value="${esc(s.openedAt)}"></label>
        <label class="field"><span>開封後幾天內用完</span><input name="openDays" inputmode="numeric" value="${esc(s.openDays)}" placeholder="不提醒"></label>
      </div>
      <div class="muted small">乾糧開封後建議 4–6 週內吃完；罐頭開封後冷藏 1–2 天。</div>
    </div>
    ${cats.length ? `<div class="card"><h3>給哪隻貓用</h3><div class="catpick">
      ${cats.map(c => `<label class="check"><input type="checkbox" name="catIds" value="${c.id}" ${(s.catIds || []).includes(c.id) ? 'checked' : ''}> ${esc(c.name)}</label>`).join('')}
    </div></div>` : ''}
    <div class="card"><label class="field" style="margin:0"><span>備註</span><textarea name="note">${esc(s.note)}</textarea></label></div>
    <button class="btn primary block">儲存</button>
    ${isNew ? '' : `<div class="btnrow">
      <button type="button" class="btn" id="again">🔁 再買一次</button>
      ${s.expiry ? `<button type="button" class="btn" id="ics">📅 到期日加入行事曆</button>` : ''}
      <button type="button" class="btn danger" id="del">刪除</button></div>`}
  </form>`, { title: isNew ? '新增用品' : '編輯用品', back: '#/supplies' });

  // 換類別時，若單位／開封天數還是預設值就跟著換
  let prev = supplyCat(s.cat);
  $$('input[name=cat]').forEach(r => r.onchange = () => {
    const c = supplyCat(r.value), f = $('#f');
    if (!f.unit.value || f.unit.value === prev.unit) f.unit.value = c.unit;
    if (String(f.openDays.value) === String(prev.openDays ?? '')) f.openDays.value = c.openDays ?? '';
    prev = c;
  });
  const showPhoto = () => {
    $('#pv').innerHTML = photo ? `<img src="${blobURL(photo)}" alt="">` : '<span class="supic">📷</span>';
    $('#phx').hidden = !photo;
  };
  $('#ph').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) { photo = await compressImage(f, 800); showPhoto(); } };
  $('#phx').onclick = () => { photo = null; showPhoto(); };

  const collect = () => {
    const fd = new FormData($('#f'));
    const o = { ...s };
    for (const k of ['cat', 'name', 'brand', 'unit', 'date', 'store', 'expiry', 'openedAt', 'note']) o[k] = String(fd.get(k) || '').trim();
    o.stock = numOf(fd.get('stock')) ?? 0;
    o.lowAt = numOrNull(String(fd.get('lowAt') || '').trim());
    o.price = numOrNull(String(fd.get('price') || '').trim());
    o.openDays = numOrNull(String(fd.get('openDays') || '').trim());
    o.catIds = fd.getAll('catIds');
    o.photo = photo;
    if (isNew) o.qtyBought = o.stock;
    return o;
  };
  $('#f').onsubmit = async e => {
    e.preventDefault();
    await dbPut('supplies', collect()); toast('已儲存');
    location.hash = '#/supplies';
  };
  if (!isNew) {
    $('#del').onclick = async () => {
      if (!confirm(`刪除「${s.name}」？`)) return;
      await dbDel('supplies', s.id); toast('已刪除'); location.hash = '#/supplies';
    };
    $('#again').onclick = async () => {
      const cur = collect();
      const n = { ...cur, id: uid(), date: today(), openedAt: '', expiry: '', stock: cur.qtyBought || 1, qtyBought: cur.qtyBought || 1 };
      await dbPut('supplies', n); toast('已新增一筆購買紀錄，請填有效期限');
      location.hash = `#/supply/${n.id}/edit`;
    };
    const ics = $('#ics');
    if (ics) ics.onclick = () => downloadICS(`${s.name} 到期`, s.expiry, `${supplyCat(s.cat).label}｜貓咪血檢紀錄提醒`);
  }
}
