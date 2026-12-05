'use strict';
/* ================= 日常紀錄：飲食、飲水、便便、尿尿、症狀、用藥… ================= */

// 各類型要填的欄位
// v120 依類型的細項（單選 picks，存在紀錄的同名選填欄位；舊資料沒有就不顯示）
const LOG_CFG = {
  diet: { title: '食物', titlePh: '例如：主食罐、乾糧、肉泥', amount: 'g' },
  water: { amount: 'ml', quick: [30, 50, 100, 150] },
  stool: { tagLabel: '便便型態（可複選）', tags: ['正常', '軟便', '腹瀉', '便秘', '帶血', '黏液', '有毛球'], abn: ['腹瀉', '便秘', '帶血', '黏液'],
    picks: [{ k: 'color', label: '顏色', opts: ['棕色', '深棕', '黃色', '黑色', '紅色', '綠色', '其他'], abn: ['黑色', '紅色'] }] },
  urine: { tagLabel: '狀況（可複選）', tags: ['正常', '量多', '量少', '頻尿', '努責', '盆外排尿', '血尿', '無法排尿'], abn: ['量少', '頻尿', '努責', '盆外排尿', '血尿', '無法排尿'],
    count: { label: '尿塊數量', unit: '塊' },
    picks: [{ k: 'size', label: '尿塊大小', opts: ['正常（約拳頭）', '比平常大', '比平常小', '只有小碎塊', '沒有尿塊'], abn: ['只有小碎塊', '沒有尿塊'] },
      { k: 'color', label: '尿液顏色', opts: ['淡黃', '深黃', '粉紅', '紅色', '無法判斷'], abn: ['粉紅', '紅色'] }] },
  symptom: { tagLabel: '症狀（可複選）', tags: ['嘔吐', '吐毛球', '食慾差', '精神差', '腹瀉', '咳嗽', '打噴嚏', '呼吸急促', '張口呼吸', '流口水', '躲起來', '走路異常'],
    abn: ['嘔吐', '食慾差', '精神差', '腹瀉', '咳嗽', '打噴嚏', '呼吸急促', '張口呼吸', '流口水', '躲起來', '走路異常'],
    picks: [{ k: 'severity', label: '嚴重程度', opts: ['輕微', '中等', '嚴重'], abn: ['嚴重'] }] },
  med: { title: '藥名', titlePh: '例如：降磷劑、抗生素', dose: true,
    picks: [{ k: 'route', label: '給藥方式', opts: ['口服', '外用', '點眼／點耳', '皮下輸液', '其他'] },
      { k: 'site', label: '輸液部位', opts: ['肩胛骨間', '腹部兩側', '其他'], only: 'fluid' },
      { k: 'reaction', label: '貓咪反應', opts: ['配合', '稍有抗拒', '掙扎'] }] },
};
// v267 鏟屎、剪指甲、刷牙、洗澡：記下「做了」就好，不用填內容（備註、照片選填）
['scoop', 'nail', 'teeth', 'bath'].forEach(k => { LOG_CFG[k] = {}; });
// v269「自訂」：自己取名稱、選圖案或照片；「其他」是固定的一般項目（圖示不能換）
LOG_CFG.custom = { title: '名稱', titlePh: '例如：剪毛、量體溫、梳毛' };
const LOG_EXTRA = ['color', 'size', 'count', 'severity', 'route', 'site', 'reaction'];
const isFluid = e => e.type === 'med' && e.route === '皮下輸液';
const QUICK_TYPES = ['diet', 'water', 'stool', 'urine', 'weight', 'symptom', 'med'];
// 要選項目、下次日期或分格填寫的類型，用完整表單（快速面板點了會轉過去）
const FULL_TYPES = ['visit'];   // v314 疫苗、點藥改用快速面板（項目、方式、下次日期都在面板裡）
const nowTime = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

function evSummary(e) {
  switch (e.type) {
    case 'weight': return [e.value != null ? `${fmtNum(e.value)} kg` : '', e.temp ? `體溫 ${e.temp} °C` : ''].filter(Boolean).join(' · ');
    case 'water': return e.value != null ? `${fmtNum(e.value)} ml` : '';
    case 'diet': return [e.title, e.value != null ? `${fmtNum(e.value)} g` : ''].filter(Boolean).join(' · ');
    case 'stool': return [(e.tags || []).join('、') || e.title, e.color].filter(Boolean).join(' · ');
    case 'urine': return [(e.tags || []).join('、') || e.title, e.count != null ? `${fmtNum(e.count)} 塊` : '', e.size, e.color].filter(Boolean).join(' · ');
    case 'symptom': return [(e.tags || []).join('、') || e.title, e.severity].filter(Boolean).join(' · ');
    case 'med': return isFluid(e) ? [e.title || '皮下輸液', e.value != null ? `${fmtNum(e.value)} ml` : '', e.site].filter(Boolean).join(' · ')
      : [e.title, e.route && e.route !== '口服' ? e.route : '', e.dose].filter(Boolean).join(' · ');
    case 'deworm': case 'vaccine': return e.vaxItem ? [vaxLabel(e), e.type === 'deworm' && DW_ROUTES.includes(e.route) ? e.route : '', e.nextDate ? `下次 ${fmtDate(e.nextDate)}` : ''].filter(Boolean).join(' · ') : e.title || '';
    default: return e.title || '';
  }
}
// v233 列表標題「看診紀錄（成功動物醫院 門診）」：自己填的名稱放進標題括號，第二行只留其他資訊
const OWN_SUM = ['weight', 'water', 'diet', 'stool', 'urine', 'symptom'];
function evHead(e) {
  if (e.type === 'med' && !isFluid(e) && e.title) return { head: e.title, rest: [e.route && e.route !== '口服' ? e.route : '', e.dose].filter(Boolean).join(' · ') };
  if ((e.type === 'deworm' || e.type === 'vaccine') && e.vaxItem) return { head: vaxLabel(e), rest: [e.type === 'deworm' && DW_ROUTES.includes(e.route) ? e.route : '', e.nextDate ? `下次 ${fmtDate(e.nextDate)}` : ''].filter(Boolean).join(' · ') };
  // v242 看診：標題只寫「看診紀錄」，第二行是醫院／事由，不顯示看診內容與附件縮圖
  if (e.type === 'visit') return { head: '', rest: e.title || '' };
  if (!OWN_SUM.includes(e.type) && e.type !== 'med' && e.title) return { head: e.title, rest: '' };
  return { head: '', rest: evSummary(e) };
}
const isAbnEvent = e => (e.tags || []).some(t => (LOG_CFG[e.type]?.abn || []).includes(t)) || (LOG_CFG[e.type]?.picks || []).some(p => p.abn && p.abn.includes(e[p.k]));
// 「其他」類型可以自己選圖案（v120，選填欄位 icon）
const evIcon = e => e.type === 'custom' && e.icon ? e.icon : evType(e.type).icon;
// v268「其他」也可以用自己的圖片（選填欄位 iconImg：120×120 JPEG 的 dataURL 字串，備份還原照常；沒有就用圖案）
const evIconHTML = e => e.type === 'custom' && /^data:image\//.test(e.iconImg || '') ? `<img class="evimg" src="${e.iconImg}" alt="">` : icOf(evIcon(e));
async function iconImgOf(file) {
  const bmp = await createImageBitmap(file), n = Math.min(bmp.width, bmp.height), cv = document.createElement('canvas');
  cv.width = cv.height = 120;
  cv.getContext('2d').drawImage(bmp, (bmp.width - n) / 2, (bmp.height - n) / 2, n, n, 0, 0, 120, 120);
  bmp.close?.();
  return cv.toDataURL('image/jpeg', 0.82);
}
// 用面板編輯的類型（期間事件與看診等用完整表單）
const usesSheet = e => !e.isRange && ['diet', 'water', 'stool', 'urine', 'symptom', 'med', 'scoop', 'nail', 'teeth', 'bath', 'custom', 'other', 'vaccine', 'deworm'].includes(e.type);

/* ---------- 快速記錄面板 ---------- */
async function openLogSheet({ catId, type = 'diet', date, existing, preset, instant, tabX } = {}) {   // instant、tabX：從體重面板換過來時不播放滑入動畫、標籤列停在同一個位置（v316）
  if (type === 'weight') return openWeightSheet(catId, null, false, { date, instant, tabX });
  const cats = sortCats(await dbAll('cats'));
  if (!cats.length) return alert('請先新增貓咪');
  const e = existing ? { ...existing } : { id: uid(), catId: catId || cats[0].id, type, date: date || today(), time: nowTime(), title: '', tags: [], value: null, dose: '', note: '' };
  if (!existing && preset) { e.title = preset.title || ''; if (preset.icon) e.icon = preset.icon; }
  // 最近用過的食物、藥名，方便快速選
  const recent = (await dbAll('events')).filter(x => x.title && ['diet', 'med'].includes(x.type)).sort((a, b) => b.date.localeCompare(a.date));
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  const types = shownEvTypes(e.type).filter(t => (t.k !== 'weight' || !existing) && t.k !== 'visit');   // v318 看診在醫療紀錄，日常紀錄不放
  ov.innerHTML = `<form class="sheet" role="dialog" aria-label="新增紀錄">
    <div class="grab"></div>
    <div class="row-between"><h2 style="margin:0">${existing ? '編輯紀錄' : '新增紀錄'}</h2></div>
    ${cats.length > 1 ? `<div class="sheetcats">${cats.map(c => `<button type="button" data-cat="${c.id}" class="${c.id === e.catId ? 'on' : ''}">${avatarHTML(c, 42)}<span>${esc(c.name)}</span></button>`).join('')}</div>` : ''}
    <div class="ltabs scroll">${types.map(t => `<button type="button" data-t="${t.k}" class="${t.k === e.type ? 'on' : ''}">${icOf(t.icon, 'ic-s')}${t.label}</button>`).join('')}</div>
    <div class="grid2" style="margin-top:10px">
      <label class="field" style="margin:0"><span>日期</span><input type="date" name="date" required value="${e.date}"></label>
      <label class="field" style="margin:0"><span>時間</span><input type="time" name="time" value="${e.time || ''}"></label>
    </div>
    <div id="lfields"></div>
    <label class="field" style="margin-top:10px"><span>備註</span><input name="note" value="${esc(e.note || '')}" placeholder="選填"></label>
    <div class="field" id="lmedia" style="margin-top:10px"></div>
    <div class="muted small" id="lmore"></div>
    <div class="btnrow cbar"><button type="button" class="btn" data-a="cancel">取消</button><button class="btn primary">儲存</button></div>
    ${existing ? '<button type="button" class="btn danger block delbtn" data-a="del">刪除這筆紀錄</button>' : ''}
    <datalist id="dietlist"></datalist><datalist id="medlist"></datalist>
  </form>`;
  document.body.appendChild(ov);
  document.body.classList.add('noscroll');
  if (instant) { ov.classList.add('instant', 'on'); requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.remove('instant'))); }
  else requestAnimationFrame(() => ov.classList.add('on'));
  const tab0 = $('.ltabs .on', ov); if (tab0) $('.ltabs', ov).scrollLeft = tabX != null ? tabX : tab0.offsetLeft - 60;
  const f = $('form', ov), el = n => f.elements.namedItem(n);
  const close = () => { ov.classList.remove('on'); document.body.classList.remove('noscroll'); setTimeout(() => ov.remove(), 220); };
  const media = mediaField($('#lmedia', ov), existing ? await dbByIdx('photos', 'reportId', e.id) : [], e.id);

  const pickHTML = p => `<div class="field lpick"><span class="muted small">${p.label}</span><div class="chips">${p.opts.map(o =>
    `<button type="button" class="chipbtn ${e[p.k] === o ? 'on' : ''} ${(p.abn || []).includes(o) ? 'abn' : ''}" data-pk="${p.k}" data-pv="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>`;
  // v180：最近用過的食物、藥名只列「這隻貓」的，用藥再分一般藥與皮下輸液（原本列出所有貓、輸液和藥混在一起）
  const fillLists = () => {
    const fluid = isFluid(e), mine = recent.filter(x => x.catId === e.catId && x.id !== e.id);
    const opts = arr => [...new Set(arr.map(x => x.title.trim()))].slice(0, 15).map(t => `<option value="${esc(t)}">`).join('');
    $('#dietlist', ov).innerHTML = opts(mine.filter(x => x.type === 'diet'));
    $('#medlist', ov).innerHTML = opts(mine.filter(x => x.type === 'med' && isFluid(x) === fluid));
  };
  const drawFields = () => {
    const c = LOG_CFG[e.type] || { title: '內容', titlePh: '例如：想記下的其他事情' }, fluid = isFluid(e), picks = c.picks || [];
    let h = '';
    if (e.type === 'custom') h += `<div class="frow licon"><span>圖案</span><button type="button" class="icchoose" data-a="icon"><span class="supic">${evIconHTML(e)}</span>更換 ›</button></div><input type="file" accept="image/*" hidden id="licfile">`;
    if (isVaxType(e.type)) {   // v314 疫苗、點藥：項目、方式、名稱、下次日期
      const items = vaxItemsOf(e.type), it = vaxItem(e.vaxItem);
      h += `<div class="field lpick"><span class="muted small">項目</span><div class="chips">${items.map(v => `<button type="button" class="chipbtn ${e.vaxItem === v.k ? 'on' : ''}" data-pk="vaxItem" data-pv="${v.k}">${esc(v.label)}</button>`).join('')}</div>${it?.desc ? `<div class="muted small" style="margin-top:4px">${esc(it.desc)}</div>` : ''}</div>`;
      if (e.type === 'deworm') h += pickHTML({ k: 'route', label: '方式（選填）', opts: DW_ROUTES });
      h += `<label class="field" style="margin-top:10px"><span>名稱${e.vaxItem === 'other' ? '' : '（選填）'}</span><input name="title" value="${esc(e.title || '')}" placeholder="${e.type === 'deworm' ? '例如：產品名稱' : '例如：貓白血病疫苗'}"></label>`;
      if (e.vaxItem) h += `<label class="field" style="margin-top:10px"><span>下次日期（選填）</span><input type="date" name="nextDate" value="${esc(e.nextDate || '')}"></label><div class="muted small">依常見間隔自動帶入，請以獸醫建議為準；清除＝不提醒。</div>`;
      $('#lfields', ov).innerHTML = h; fillLists(); $('#lmore', ov).innerHTML = '';
      return;
    }
    if (e.type === 'med') h += pickHTML(picks[0]);
    if (c.tags) h += `<div class="field lpick"><span class="muted small">${c.tagLabel || '狀況（可複選）'}</span><div class="chips">${c.tags.map(t =>
      `<button type="button" class="chipbtn tag ${(e.tags || []).includes(t) ? 'on' : ''} ${(c.abn || []).includes(t) ? 'abn' : ''}" data-tag="${t}">${t}</button>`).join('')}</div></div>`;
    if (c.title) h += `<label class="field" style="margin-top:10px"><span>${fluid ? '輸液名稱（選填）' : c.title}</span><input name="title" value="${esc(e.title || '')}" placeholder="${fluid ? '例如：乳酸林格氏液' : c.titlePh || ''}" ${e.type === 'diet' ? 'list="dietlist"' : e.type === 'med' ? 'list="medlist"' : ''}></label>`;
    if (c.dose && !fluid) h += `<label class="field"><span>劑量／用法</span><input name="dose" value="${esc(e.dose || '')}" placeholder="例如：1/4 顆，一天兩次"></label>`;
    const amt = fluid ? 'ml' : c.amount, quick = fluid ? [50, 100, 150] : c.quick;
    if (amt) h += `<div class="field" style="margin-top:10px"><span class="muted small">${e.type === 'water' ? '喝水量' : fluid ? '輸液量' : '份量（選填）'}</span>
      <div class="wentry small"><input name="value" inputmode="decimal" value="${e.value ?? ''}" placeholder="0"><span>${amt}</span></div>
      ${quick ? `<div class="chips" style="justify-content:center">${quick.map(n => `<button type="button" class="chipbtn" data-q="${n}">+${n}</button>`).join('')}</div>` : ''}</div>`;
    if (c.count) h += `<div class="frow lcount"><span>${c.count.label}<small class="muted">（選填）</small></span><div class="stepper"><button type="button" data-cnt="-1" aria-label="減少">−</button><b id="lcnt">${e.count ?? '—'}</b><button type="button" data-cnt="1" aria-label="增加">＋</button><span class="u">${c.count.unit}</span></div></div>`;
    picks.slice(e.type === 'med' ? 1 : 0).filter(p => !p.only || fluid).forEach(p => { h += pickHTML(p); });
    $('#lfields', ov).innerHTML = h;
    fillLists();
    $('#lmore', ov).innerHTML = '';
  };
  const sync = () => { // 把畫面上的值存回 e
    e.date = el('date').value; e.time = el('time').value; e.note = el('note').value.trim();
    if (el('title')) e.title = el('title').value.trim();
    if (el('dose')) e.dose = el('dose').value.trim();
    if (el('value')) e.value = numOf(el('value').value);
    if (el('nextDate')) e.nextDate = el('nextDate').value;
  };
  let nextTouched = !!(existing && existing.nextDate);
  const autoNext = () => { const it = vaxItem(e.vaxItem); if (!nextTouched) e.nextDate = it?.months && e.date ? addMonths(e.date, it.months) : ''; };
  const onDate = ev => {
    if (ev.target.name === 'nextDate') nextTouched = true;
    if (ev.target.name === 'date' && isVaxType(e.type) && !nextTouched && el('nextDate')) { e.date = el('date').value; autoNext(); el('nextDate').value = e.nextDate; }
  };
  ov.addEventListener('input', onDate); ov.addEventListener('change', onDate);
  drawFields();
  ov.addEventListener('click', async ev => {
    const t = ev.target.closest('[data-t]'), cb = ev.target.closest('[data-cat]'), tag = ev.target.closest('[data-tag]'), qk = ev.target.closest('[data-q]');
    const a = ev.target.closest('[data-a]')?.dataset.a;
    if (ev.target === ov || a === 'cancel') return close();
    if (a === 'full') { close(); return; }
    if (a === 'del' && await askConfirm((media.list.length ? '刪除這筆紀錄和它的附件？' : '刪除這筆紀錄？') + '\n' + TRASH_NOTE, { ok: '刪除', danger: true })) { await deleteEvent(e.id); close(); toast(TRASH_TOAST); route(); return; }
    if (cb) { e.catId = cb.dataset.cat; $$('.sheetcats button', ov).forEach(b => b.classList.toggle('on', b === cb)); fillLists(); }
    if (t) {
      sync();
      if (t.dataset.t === 'weight') { const x = $('.ltabs', ov).scrollLeft; ov.remove(); return openWeightSheet(e.catId, null, false, { date: el('date').value, instant: true, tabX: x }); }
      // 看診、疫苗、驅蟲用完整表單
      if (FULL_TYPES.includes(t.dataset.t) && !existing) { close(); location.hash = `#/event/new?cat=${e.catId}&date=${el('date').value}&type=${t.dataset.t}`; return; }
      e.type = t.dataset.t; e.tags = [];
      if (isVaxType(e.type) && !vaxItemsOf(e.type).some(v => v.k === e.vaxItem)) { e.vaxItem = ''; nextTouched = false; autoNext(); }
      $$('.ltabs button', ov).forEach(b => b.classList.toggle('on', b === t)); drawFields();
    }
    if (tag) {
      const v = tag.dataset.tag; e.tags = e.tags || [];
      if (v === '正常') e.tags = e.tags.includes('正常') ? [] : ['正常'];
      else { e.tags = e.tags.filter(x => x !== '正常'); e.tags = e.tags.includes(v) ? e.tags.filter(x => x !== v) : e.tags.concat(v); }
      $$('[data-tag]', ov).forEach(b => b.classList.toggle('on', e.tags.includes(b.dataset.tag)));
      if (v === '無法排尿' && e.tags.includes(v)) alert('貓（尤其公貓）頻繁進出貓砂盆卻無法排尿，可能是尿道阻塞，會在短時間內危及生命，請立即就醫！');
    }
    if (qk) { el('value').value = fmtNum((numOf(el('value').value) || 0) + +qk.dataset.q); }
    const pk = ev.target.closest('[data-pk]'), cn = ev.target.closest('[data-cnt]');
    if (pk) {   // 單選；再點一次取消
      const k = pk.dataset.pk, v = pk.dataset.pv;
      e[k] = e[k] === v ? null : v;
      if (k === 'route') { sync(); drawFields(); return; }
      if (k === 'vaxItem') { sync(); autoNext(); drawFields(); return; }
      $$(`[data-pk="${k}"]`, ov).forEach(b => b.classList.toggle('on', b.dataset.pv === e[k]));
      if (k === 'size' && v === '沒有尿塊' && e[k]) alert('一整天都沒有尿塊，或頻繁進出貓砂盆卻無法排尿，可能是尿道阻塞，請盡快就醫！');
    }
    if (cn) { const n = Math.max(0, (e.count ?? 0) + +cn.dataset.cnt); e.count = n; $('#lcnt', ov).textContent = n; }
    if (a === 'icon') {
      const fi = $('#licfile', ov);
      fi.onchange = async () => { const fl = fi.files[0]; if (!fl) return; try { e.iconImg = await iconImgOf(fl); $('.licon .supic', ov).innerHTML = evIconHTML(e); } catch { toast('無法讀取圖片，請更換一張'); } fi.value = ''; };
      openIconPicker(e.iconImg ? '' : evIcon(e), n => { e.icon = n; delete e.iconImg; $('.licon .supic', ov).innerHTML = icOf(n); }, null, () => fi.click());
    }
  });
  f.onsubmit = async ev => {
    ev.preventDefault(); sync();
    if (media.busy) return toast('附件還在處理中');
    const c = LOG_CFG[e.type], hasMedia = media.list.length > 0;
    if (c?.tags && !e.tags.length && !e.note && !hasMedia && !(c.picks || []).some(p => e[p.k]) && e.count == null) return toast('請選擇狀況');
    if (e.type === 'water' && !(e.value > 0)) return toast('請輸入喝水量');
    if (isFluid(e)) { if (!(e.value > 0)) return toast('請輸入輸液量'); }
    else if (['diet', 'med', 'custom'].includes(e.type) && !e.title) return toast(`請填${c.title}`);
    if (isVaxType(e.type)) {
      if (!e.vaxItem && !e.title && !e.note && !hasMedia) return toast('請選擇項目');
      if (e.vaxItem === 'other' && !e.title) return toast('請填名稱');
      if (!e.vaxItem) e.nextDate = '';
      if (e.nextDate && e.nextDate <= e.date) return toast('下次日期要晚於這次的日期');
    } else { Reflect.deleteProperty(e, 'vaxItem'); Reflect.deleteProperty(e, 'nextDate'); }
    // 換過類型時，不屬於這個類型的細項不存
    const keep = new Set([...(c?.picks || []).filter(p => !p.only || isFluid(e)).map(p => p.k), ...(c?.count ? ['count'] : []), ...(e.type === 'deworm' && DW_ROUTES.includes(e.route) ? ['route'] : [])]);
    LOG_EXTRA.forEach(k => { if (!keep.has(k) || e[k] == null || e[k] === '') Reflect.deleteProperty(e, k); });
    if (e.type !== 'custom') { Reflect.deleteProperty(e, 'icon'); Reflect.deleteProperty(e, 'iconImg'); }
    if (!c && !isVaxType(e.type) && !e.title && !e.note && !hasMedia) return toast('請填內容');
    const dup = await checkDupEvent(e);
    if (!dup) return;
    await saveEventMedia(e, media);
    if (dup !== 'new') await replaceOldEvent(dup.id, e.id, !hasMedia);
    close(); toast(dup !== 'new' ? '已取代舊紀錄' : '已儲存');
    if (!existing && (e.type === 'med' || e.type === 'deworm') && !e.care) await askCareDone(e);
    route();
  };
}

// 記用藥時，這隻貓有 3 天內到期（或過期）的點藥這類日常管理事項，問要不要一起標記已完成（v209）
async function askCareDone(e) {
  const list = (await dbAll('supplies')).filter(s => isCare(s) && (e.type === 'deworm' ? careIsDrop(s) : careIsMed(s)) && careFor(s, e.catId) && nextCycle(s)
    && daysBetween(today(), nextCycle(s)) <= 3 && (!s.lastDone || s.lastDone < e.date));
  for (const s of list) {
    if (!await askConfirm(`日常管理的「${s.name}」${vaxDueTxt(nextCycle(s)).replace('就是今天', '今天到期')}，要一起標記已完成嗎？\n下次會從 ${sDate(e.date)} 開始算。`, { ok: '標記已完成', cancel: '不用' })) continue;
    const cur = await dbGet('supplies', s.id);
    if (!cur) continue;
    if (!cur.lastDone || e.date >= cur.lastDone) cur.lastDone = e.date;
    cur.history = [...(cur.history || []), e.date].sort().slice(-50);
    cur.log = [...(cur.log || []), { date: e.date, note: '', used: [], evIds: [e.id] }].slice(-50);
    await dbPut('supplies', cur);
    e.care = s.id; await dbPut('events', e);
    toast(`「${s.name}」已完成，下次 ${sDate(nextCycle(cur))}`);
  }
}

// 任何地方的 [data-logedit] / [data-logadd] 都能打開面板
document.addEventListener('click', async ev => {
  const ed = ev.target.closest('[data-logedit]'), ad = ev.target.closest('[data-logadd]');
  if (!ed && !ad) return;
  ev.preventDefault();
  if (ed) { const e = await dbGet('events', ed.dataset.logedit); if (e) openLogSheet({ existing: e }); }
  else openLogSheet({ catId: ad.dataset.cat || undefined, type: ad.dataset.logadd || 'diet', date: ad.dataset.date || undefined });
});

/* ---------- 歷史紀錄（時間軸） ---------- */
// 紀錄卡片上的小縮圖（最多 4 張，其餘顯示 +N）
function mediaStrip(list) {
  if (!list?.length) return '';
  const show = list.slice(0, 4);
  return `<div class="lmedia">${show.map((p, i) => {
    const img = p.kind === 'video' || p.kind === 'pdf' ? p.previews?.[0] : p.kind === 'image' ? p.blob : null;
    const more = i === show.length - 1 && list.length > show.length ? `<span class="more">+${list.length - show.length}</span>` : '';
    return `<span class="lm">${img ? `<img src="${blobURL(img)}" alt="">` : ic(p.kind === 'video' ? 'video' : p.kind === 'image' ? 'photo' : 'doc')}${p.kind === 'video' ? `<i>${ic('play')}</i>` : ''}${more}</span>`;
  }).join('')}</div>`;
}
async function viewLog(q, wrap = {}) {
  const [cats, events, reports, allMedia] = await Promise.all([dbAll('cats'), dbAll('events'), dbAll('reports'), dbAll('photos')]);
  sortCats(cats);
  const catsById = Object.fromEntries(cats.map(c => [c.id, c]));
  const evIds = new Set(events.map(e => e.id)), mediaOf = {};
  allMedia.forEach(p => { if (evIds.has(p.reportId)) (mediaOf[p.reportId] ||= []).push(p); });
  const cat = 'cat' in wrap ? wrap.cat : q.get('cat') || '', type = q.get('type') || '', range = q.get('range') || 'all';
  // 日期：近 N 天、全部，或自訂區間（range=custom&from=&to=，沒填的那一邊不限）
  const custom = range === 'custom';
  const dFrom = custom ? q.get('from') || '' : range === 'all' ? '' : addDays(today(), -(+range) + 1);
  const dTo = custom ? q.get('to') || '' : '';
  const url = ch => '#/rec?' + new URLSearchParams(Object.entries({ ...(wrap.base || { sec: 'daily', cat }), type, range, ...(custom ? { from: dFrom, to: dTo } : {}), ...ch }).filter(([, v]) => v)).toString();
  // v150 日常紀錄只放快速紀錄的類型（含其他）；全部紀錄＝所有紀錄＋檢查報告
  const isAll = wrap.mode === 'all', DAILY = EVENT_TYPES.map(t => t.k);   // v213 所有類型都是日常紀錄，看診另外也列在看診紀錄
  let list = events.filter(e => catsById[e.catId] && (isAll || DAILY.includes(e.type))).map(e => ({ kind: 'e', date: e.date, time: e.time || '', e }));
  if (isAll) list = list.concat(reports.filter(r => catsById[r.catId] && r.date).map(r => ({ kind: 'r', date: r.date, time: '', r })));
  if (cat) list = list.filter(x => (x.e || x.r).catId === cat);
  if (type) list = list.filter(x => type === 'report' ? x.kind === 'r' : x.e?.type === type);
  const latest = list.reduce((m, x) => x.date > m ? x.date : m, '');   // 篩選日期前最近一筆（這段期間沒有時提示）
  if (dFrom) list = list.filter(x => x.date >= dFrom);
  if (dTo) list = list.filter(x => x.date <= dTo);
  list.sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));

  // 今天的小計
  const todayEv = events.filter(e => e.date === today() && (!cat || e.catId === cat));
  const water = todayEv.filter(e => e.type === 'water').reduce((s, e) => s + (e.value || 0), 0);
  const count = k => todayEv.filter(e => e.type === k).length;
  const sum = [water ? `飲水 ${fmtNum(water)} ml` : '', count('diet') ? `飲食 ${count('diet')} 次` : '', count('stool') ? `便便 ${count('stool')} 次` : '',
    count('urine') ? `尿尿 ${count('urine')} 次` : '', todayEv.some(isAbnEvent) ? '有異常紀錄' : ''].filter(Boolean);

  const dow = d => '日一二三四五六'[new Date(d + 'T00:00').getDay()];
  const qcat = cat || (cats.length === 1 ? cats[0].id : '');
  // v247 日常紀錄的類型格收進右下角「＋ 新增日常紀錄」的面板（和醫療紀錄一樣，頁面直接是篩選＋列表）
  let h = `${!isAll && sum.length ? `<div class="card todaysum"><b>今天${cat ? '・' + esc(catsById[cat]?.name || '') : ''}</b><div>${sum.join('　')}</div></div>` : ''}
    <div class="filt3">
      <label><span>類型</span><select id="ft"><option value="">全部</option>${(isAll ? [...EVENT_TYPES, { k: 'report', label: '檢查報告' }] : EVENT_TYPES.filter(t => DAILY.includes(t.k))).map(t => `<option value="${t.k}" ${t.k === type ? 'selected' : ''}>${t.label}</option>`).join('')}</select></label>
      <label><span>日期</span><select id="fr">${[['all', '全部'], ['7', '近 7 天'], ['30', '近 30 天'], ['90', '近 3 個月'], ['365', '近 1 年'], ['custom', '指定區間']].map(([v, l]) => `<option value="${v}" ${v === range ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </div>
    ${custom ? `<div class="drange"><input type="date" id="fd1" value="${dFrom}" max="${dTo || ''}" aria-label="開始日期"><span>到</span><input type="date" id="fd2" value="${dTo}" min="${dFrom || ''}" aria-label="結束日期"></div>` : ''}`;
  if (!list.length) h += `<div class="empty"><div class="big">${ic('list')}</div>${latest ? `這段期間沒有符合的紀錄<br><small>最近一筆是 ${fmtDate(latest)}</small><br><a class="btn sm tint" style="margin-top:12px" href="${url({ range: 'all', from: '', to: '' })}">顯示全部日期</a>` : events.length || reports.length ? '這段期間沒有符合的紀錄' : '還沒有紀錄<br>點上面的按鈕，快速記下今天的飲食、喝水、便便…'}</div>`;
  let lastDate = '';
  for (const x of list) {
    if (x.date !== lastDate) {
      lastDate = x.date;
      h += `<div class="logdate">${x.date.slice(0, 4) === today().slice(0, 4) ? fmtMD(x.date) : fmtDate(x.date)}（${dow(x.date)}）</div>`;
    }
    const c = catsById[(x.e || x.r).catId];
    const chip = !cat && cats.length > 1 ?   // v244 日常紀錄也可以選 All
      `<span class="catchip">${avatarHTML(c, 22)}${esc(c.name)}</span>` : '';
    if (x.kind === 'r') {
      const r = x.r, n = Object.keys(r.values || {}).length + (r.extras || []).length, ab = abnormalKeys(r).length;
      h += `<a class="logrow" href="#/report/${r.id}?from=${encodeURIComponent(location.hash)}"><span class="evi">${icOf(repKind(r).icon)}</span><div class="lmain">
        <div class="row-between"><b>${esc(repTitle(r))} ${chip}</b><span class="muted small"></span></div>
        <div class="muted">${n ? `${n} 項指標` : '僅儲存原始檔案'}${ab ? ` · <span class="flag-H">${ab} 項異常</span>` : ''}</div></div></a>`;
    } else {
      const e = x.e, t = evType(e.type), abn = isAbnEvent(e);
      const attrs = usesSheet(e) ? `href="#" data-logedit="${e.id}"` : e.type === 'weight' ? `href="${catURL(e.catId, { tab: 'weight', edit: e.id })}"` : `href="#/event/${e.id}"`;
      const hd = evHead(e), line2 = hd.rest || abn || e.isRange || !hd.head;
      h += `<a class="logrow ${abn ? 'abn' : ''}" ${attrs}><span class="evi">${evIconHTML(e)}</span><div class="lmain">
        <div class="row-between"><b class="lhd"><span class="lht">${e.type === 'custom' && hd.head ? esc(hd.head) : `${t.label}紀錄${hd.head ? `（${esc(hd.head)}）` : ''}`}</span>${chip ? ' ' + chip : ''}</b><span class="muted small">${showTime() ? e.time || '' : ''}</span></div>
        ${line2 ? `<div${e.type === 'weight' ? ' class="lnum"' : e.type === 'visit' ? ' class="lsub"' : ''}>${esc(hd.rest) || (hd.head ? '' : `<span class="muted">${mediaOf[e.id] ? `附件 ${mediaOf[e.id].length} 個` : '—'}</span>`)}${abn ? ' <span class="badge bad">異常</span>' : ''}${e.isRange ? `<span class="muted small"> · 到 ${e.endDate ? fmtDate(e.endDate) : '持續中'}</span>` : ''}</div>` : ''}
        ${e.type === 'visit' ? '' : noteLine(e).replace('class="muted clamp"', 'class="muted small clamp"') + mediaStrip(mediaOf[e.id])}</div></a>`;
    }
  }
  if (!isAll) h += `<button type="button" class="fab" id="logfab">＋ 新增日常紀錄</button>`;
  render((wrap.head || '') + h, { title: '紀錄' });
  if (!isAll) $('#logfab').onclick = () => openLogPicker(qcat, cats);
  $('#ft').onchange = ev => location.replace(url({ type: ev.target.value }));
  $('#fr').onchange = ev => location.replace(url(ev.target.value === 'custom' ? { range: 'custom', from: dFrom || addDays(today(), -29), to: dTo || today() } : { range: ev.target.value, from: '', to: '' }));
  if (custom) {
    $('#fd1').onchange = ev => location.replace(url({ from: ev.target.value }));
    $('#fd2').onchange = ev => location.replace(url({ to: ev.target.value }));
  }
}

// v247 「＋ 新增日常紀錄」：先選類型（所有類型的圖示都在這裡），再開快速面板或完整表單
function openLogPicker(qcat, cats) {
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<div class="sheet lpicker" role="dialog" aria-label="新增日常紀錄"><div class="grab"></div>
    <div class="row-between" style="margin:0 0 12px"><h2 style="margin:0">新增日常紀錄</h2><a class="linkbtn" href="#/settings/evtypes?from=${encodeURIComponent(location.hash)}">${ic('pencil', 'ic-s')} 編輯</a></div>
    <div class="quickrow logpick">${pickTypes().filter(t => !t.hidden && t.k !== 'visit').map(t => `<button type="button" data-t="${t.k}"><span>${icOf(t.icon)}</span>${t.label}</button>`).join('')}</div>
    <div class="btnrow cbar"><button type="button" class="btn block" data-a="cancel">取消</button></div></div>`;
  document.body.appendChild(ov);
  document.body.classList.add('noscroll');
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { document.body.classList.remove('noscroll'); ov.remove(); };
  ov.addEventListener('click', async ev => {
    if (ev.target === ov || ev.target.closest('[data-a=cancel]')) return close();
    const b = ev.target.closest('[data-t]');
    if (!b) return;
    const type = b.dataset.t;
    close();
    const ex = EV_EXTRA.find(x => x.k === type);
    if (ex) return openLogSheet({ catId: qcat || undefined, type: 'custom', preset: { title: ex.label, icon: ex.icon } });
    if (FULL_TYPES.includes(type)) {
      const id = qcat || (cats.length === 1 ? cats[0].id : await askChoice('新增' + evType(type).label, '是哪一隻貓咪？', cats.map(c => ({ k: c.id, label: c.name }))));
      if (id) location.hash = `#/event/new?cat=${id}&type=${type}`;
      return;
    }
    openLogSheet({ catId: qcat || undefined, type });
  });
}
