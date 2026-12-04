'use strict';
/* ================= 日常紀錄：飲食、飲水、便便、尿尿、症狀、用藥… ================= */

// 各類型要填的欄位
const LOG_CFG = {
  diet: { title: '吃了什麼', titlePh: '例如：主食罐、乾糧、肉泥', amount: 'g' },
  water: { amount: 'ml', quick: [30, 50, 100, 150] },
  stool: { tags: ['正常', '軟便', '腹瀉', '便秘', '帶血', '黏液', '有毛球'], abn: ['腹瀉', '便秘', '帶血', '黏液'] },
  urine: { tags: ['正常', '量多', '量少', '頻尿', '血尿', '尿不出來'], abn: ['量少', '頻尿', '血尿', '尿不出來'] },
  symptom: { tags: ['嘔吐', '吐毛球', '食慾差', '精神差', '腹瀉', '咳嗽', '打噴嚏', '流口水', '躲起來', '走路異常'], abn: ['嘔吐', '食慾差', '精神差', '腹瀉', '咳嗽', '打噴嚏', '流口水', '躲起來', '走路異常'] },
  med: { title: '藥名', titlePh: '例如：降磷劑、抗生素', dose: true },
};
const QUICK_TYPES = ['diet', 'water', 'stool', 'urine', 'weight', 'symptom', 'med'];
const nowTime = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

function evSummary(e) {
  switch (e.type) {
    case 'weight': return [e.value != null ? `${fmtNum(e.value)} kg` : '', e.temp ? `體溫 ${e.temp} °C` : ''].filter(Boolean).join(' · ');
    case 'water': return e.value != null ? `${fmtNum(e.value)} ml` : '';
    case 'diet': return [e.title, e.value != null ? `${fmtNum(e.value)} g` : ''].filter(Boolean).join(' · ');
    case 'stool': case 'urine': case 'symptom': return (e.tags || []).join('、') || e.title || '';
    case 'med': return [e.title, e.dose].filter(Boolean).join(' · ');
    case 'vaccine': return e.vaxItem ? [vaxLabel(e), e.nextDate ? `下次 ${fmtDate(e.nextDate)}` : ''].filter(Boolean).join(' · ') : e.title || '';
    default: return e.title || '';
  }
}
const isAbnEvent = e => (e.tags || []).some(t => (LOG_CFG[e.type]?.abn || []).includes(t));
// 用面板編輯的類型（期間事件與看診等用完整表單）
const usesSheet = e => !e.isRange && ['diet', 'water', 'stool', 'urine', 'symptom', 'med', 'other'].includes(e.type);

/* ---------- 快速記錄面板 ---------- */
async function openLogSheet({ catId, type = 'diet', date, existing } = {}) {
  if (type === 'weight') return openWeightSheet(catId);
  const cats = (await dbAll('cats')).sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  if (!cats.length) return alert('請先新增貓咪');
  const e = existing ? { ...existing } : { id: uid(), catId: catId || cats[0].id, type, date: date || today(), time: nowTime(), title: '', tags: [], value: null, dose: '', note: '' };
  // 最近用過的食物、藥名，方便快速選
  const recent = (await dbAll('events')).filter(x => x.title && ['diet', 'med'].includes(x.type)).sort((a, b) => b.date.localeCompare(a.date));
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  const types = EVENT_TYPES.filter(t => t.k !== 'weight' || !existing);
  ov.innerHTML = `<form class="sheet" role="dialog" aria-label="新增紀錄">
    <div class="grab"></div>
    <div class="row-between"><h2 style="margin:0">${existing ? '編輯紀錄' : '新增紀錄'}</h2>
      ${existing ? '<button type="button" class="btn sm danger" data-a="del">刪除</button>' : ''}</div>
    ${cats.length > 1 ? `<div class="sheetcats">${cats.map(c => `<button type="button" data-cat="${c.id}" class="${c.id === e.catId ? 'on' : ''}">${avatarHTML(c, 42)}<span>${esc(c.name)}</span></button>`).join('')}</div>` : ''}
    <div class="ltypes">${types.map(t => `<button type="button" data-t="${t.k}" class="${t.k === e.type ? 'on' : ''}"><span>${icOf(t.icon)}</span>${t.label}</button>`).join('')}</div>
    <div class="grid2" style="margin-top:10px">
      <label class="field" style="margin:0"><span>日期</span><input type="date" name="date" required value="${e.date}"></label>
      <label class="field" style="margin:0"><span>時間</span><input type="time" name="time" value="${e.time || ''}"></label>
    </div>
    <div id="lfields"></div>
    <label class="field" style="margin-top:10px"><span>備註</span><input name="note" value="${esc(e.note || '')}" placeholder="選填"></label>
    <div class="field" id="lmedia" style="margin-top:10px"></div>
    <div class="muted small" id="lmore"></div>
    <div class="btnrow"><button type="button" class="btn" data-a="cancel">取消</button><button class="btn primary">儲存</button></div>
    <datalist id="dietlist">${[...new Set(recent.filter(x => x.type === 'diet').map(x => x.title))].slice(0, 15).map(t => `<option value="${esc(t)}">`).join('')}</datalist>
    <datalist id="medlist">${[...new Set(recent.filter(x => x.type === 'med').map(x => x.title))].slice(0, 15).map(t => `<option value="${esc(t)}">`).join('')}</datalist>
  </form>`;
  document.body.appendChild(ov);
  document.body.classList.add('noscroll');
  requestAnimationFrame(() => ov.classList.add('on'));
  const f = $('form', ov), el = n => f.elements.namedItem(n);
  const close = () => { ov.classList.remove('on'); document.body.classList.remove('noscroll'); setTimeout(() => ov.remove(), 220); };
  const media = mediaField($('#lmedia', ov), existing ? await dbByIdx('photos', 'reportId', e.id) : [], e.id);

  const drawFields = () => {
    const c = LOG_CFG[e.type] || { title: '內容', titlePh: '例如：回診、剪指甲' };
    let h = '';
    if (c.title) h += `<label class="field" style="margin-top:10px"><span>${c.title}</span><input name="title" value="${esc(e.title || '')}" placeholder="${c.titlePh || ''}" ${e.type === 'diet' ? 'list="dietlist"' : e.type === 'med' ? 'list="medlist"' : ''}></label>`;
    if (c.dose) h += `<label class="field"><span>劑量／用法</span><input name="dose" value="${esc(e.dose || '')}" placeholder="例如：1/4 顆，一天兩次"></label>`;
    if (c.amount) h += `<div class="field" style="margin-top:10px"><span class="muted small">${e.type === 'water' ? '喝水量' : '份量（選填）'}</span>
      <div class="wentry small"><input name="value" inputmode="decimal" value="${e.value ?? ''}" placeholder="0"><span>${c.amount}</span></div>
      ${c.quick ? `<div class="chips" style="justify-content:center">${c.quick.map(n => `<button type="button" class="chipbtn" data-q="${n}">+${n}</button>`).join('')}</div>` : ''}</div>`;
    if (c.tags) h += `<div class="field" style="margin-top:10px"><span class="muted small">狀況（可複選）</span><div class="chips">${c.tags.map(t =>
      `<button type="button" class="chipbtn tag ${(e.tags || []).includes(t) ? 'on' : ''} ${(c.abn || []).includes(t) ? 'abn' : ''}" data-tag="${t}">${t}</button>`).join('')}</div></div>`;
    $('#lfields', ov).innerHTML = h;
    $('#lmore', ov).innerHTML = ['visit', 'vaccine', 'treatment', 'med', 'diet'].includes(e.type)
      ? `需要記錄一段期間（例如處方飼料、療程）？<a href="#/event/${existing ? e.id + '/edit' : `new?cat=${e.catId}&date=${el('date').value}&type=${e.type}&range=1`}" data-a="full">用完整表單</a>` : '';
  };
  const sync = () => { // 把畫面上的值存回 e
    e.date = el('date').value; e.time = el('time').value; e.note = el('note').value.trim();
    if (el('title')) e.title = el('title').value.trim();
    if (el('dose')) e.dose = el('dose').value.trim();
    if (el('value')) e.value = numOf(el('value').value);
  };
  drawFields();
  ov.addEventListener('click', async ev => {
    const t = ev.target.closest('[data-t]'), cb = ev.target.closest('[data-cat]'), tag = ev.target.closest('[data-tag]'), qk = ev.target.closest('[data-q]');
    const a = ev.target.closest('[data-a]')?.dataset.a;
    if (ev.target === ov || a === 'cancel') return close();
    if (a === 'full') { close(); return; }
    if (a === 'del' && confirm(media.list.length ? '刪除這筆紀錄和它的附件？' : '刪除這筆紀錄？')) { await deleteEvent(e.id); close(); toast('已刪除'); route(); return; }
    if (cb) { e.catId = cb.dataset.cat; $$('.sheetcats button', ov).forEach(b => b.classList.toggle('on', b === cb)); }
    if (t) {
      sync();
      if (t.dataset.t === 'weight') { close(); return openWeightSheet(e.catId); }
      // 疫苗／驅蟲要選項目、下次日期，用完整表單
      if (t.dataset.t === 'vaccine' && !existing) { close(); location.hash = `#/event/new?cat=${e.catId}&date=${el('date').value}&type=vaccine`; return; }
      e.type = t.dataset.t; e.tags = [];
      $$('.ltypes button', ov).forEach(b => b.classList.toggle('on', b === t)); drawFields();
    }
    if (tag) {
      const v = tag.dataset.tag; e.tags = e.tags || [];
      if (v === '正常') e.tags = e.tags.includes('正常') ? [] : ['正常'];
      else { e.tags = e.tags.filter(x => x !== '正常'); e.tags = e.tags.includes(v) ? e.tags.filter(x => x !== v) : e.tags.concat(v); }
      $$('[data-tag]', ov).forEach(b => b.classList.toggle('on', e.tags.includes(b.dataset.tag)));
      if (v === '尿不出來' && e.tags.includes(v)) alert('貓（尤其公貓）一直蹲砂盆卻尿不出來，可能是尿道阻塞，會在短時間內危及生命，請立即就醫！');
    }
    if (qk) { el('value').value = fmtNum((numOf(el('value').value) || 0) + +qk.dataset.q); }
  });
  f.onsubmit = async ev => {
    ev.preventDefault(); sync();
    if (media.busy) return toast('附件還在處理中');
    const c = LOG_CFG[e.type], hasMedia = media.list.length > 0;
    if (c?.tags && !e.tags.length && !e.note && !hasMedia) return toast('請選擇狀況');
    if (e.type === 'water' && !(e.value > 0)) return toast('請輸入喝水量');
    if (['diet', 'med'].includes(e.type) && !e.title) return toast(`請填${c.title}`);
    if (!c && !e.title && !e.note && !hasMedia) return toast('請填內容');
    const dup = await checkDupEvent(e);
    if (!dup) return;
    await saveEventMedia(e, media);
    if (dup !== 'new') await replaceOldEvent(dup.id, e.id, !hasMedia);
    close(); toast(dup !== 'new' ? '已取代舊紀錄' : '已儲存');
    route();
  };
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
async function viewLog(q) {
  const [cats, events, reports, allMedia] = await Promise.all([dbAll('cats'), dbAll('events'), dbAll('reports'), dbAll('photos')]);
  cats.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  const catsById = Object.fromEntries(cats.map(c => [c.id, c]));
  const evIds = new Set(events.map(e => e.id)), mediaOf = {};
  allMedia.forEach(p => { if (evIds.has(p.reportId)) (mediaOf[p.reportId] ||= []).push(p); });
  const cat = q.get('cat') || '', type = q.get('type') || '', range = q.get('range') || 'all';
  // 日期：近 N 天、全部，或自訂區間（range=custom&from=&to=，沒填的那一邊不限）
  const custom = range === 'custom';
  const dFrom = custom ? q.get('from') || '' : range === 'all' ? '' : addDays(today(), -(+range) + 1);
  const dTo = custom ? q.get('to') || '' : '';
  const url = ch => '#/log?' + new URLSearchParams(Object.entries({ cat, type, range, ...(custom ? { from: dFrom, to: dTo } : {}), ...ch }).filter(([, v]) => v)).toString();
  let list = events.filter(e => catsById[e.catId]).map(e => ({ kind: 'e', date: e.date, time: e.time || '', e }))
    .concat(reports.filter(r => catsById[r.catId]).map(r => ({ kind: 'r', date: r.date, time: '', r })));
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
  let h = `<div class="quickrow">${QUICK_TYPES.map(k => { const t = evType(k);
    return `<button type="button" data-logadd="${k}" data-cat="${cat || (cats.length === 1 ? cats[0].id : '')}"><span>${icOf(t.icon)}</span>${t.label}</button>`; }).join('')}</div>
    ${sum.length ? `<div class="card todaysum"><b>今天${cat ? '・' + esc(catsById[cat]?.name || '') : ''}</b><div>${sum.join('　')}</div></div>` : ''}
    <div class="sec" style="margin-top:6px">歷史紀錄</div>
    <div class="filt3">
      <label><span>貓咪</span><select id="fc"><option value="">全部</option>${cats.map(c => `<option value="${c.id}" ${c.id === cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label><span>類型</span><select id="ft"><option value="">全部</option><option value="report" ${type === 'report' ? 'selected' : ''}>檢驗報告</option>${EVENT_TYPES.map(t => `<option value="${t.k}" ${t.k === type ? 'selected' : ''}>${t.label}</option>`).join('')}</select></label>
      <label><span>日期</span><select id="fr">${[['all', '全部'], ['7', '近 7 天'], ['30', '近 30 天'], ['90', '近 3 個月'], ['365', '近 1 年'], ['custom', '指定區間']].map(([v, l]) => `<option value="${v}" ${v === range ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </div>
    ${custom ? `<div class="drange"><input type="date" id="fd1" value="${dFrom}" max="${dTo || ''}" aria-label="開始日期"><span>到</span><input type="date" id="fd2" value="${dTo}" min="${dFrom || ''}" aria-label="結束日期"></div>` : ''}`;
  if (!list.length) h += `<div class="empty"><div class="big">${ic('list')}</div>${latest ? `這段期間沒有符合的紀錄<br><small>最近一筆是 ${fmtDate(latest)}</small><br><a class="btn sm" style="margin-top:12px" href="${url({ range: 'all', from: '', to: '' })}">顯示全部日期</a>` : events.length || reports.length ? '這段期間沒有符合的紀錄' : '還沒有紀錄<br>點上面的按鈕，快速記下今天的飲食、喝水、便便…'}</div>`;
  let lastDate = '';
  for (const x of list) {
    if (x.date !== lastDate) {
      lastDate = x.date;
      h += `<div class="logdate">${x.date.slice(0, 4) === today().slice(0, 4) ? fmtDate(x.date).slice(5) : fmtDate(x.date)}（${dow(x.date)}）</div>`;
    }
    const c = catsById[(x.e || x.r).catId];
    const chip = cats.length > 1 ? `<span class="catchip">${avatarHTML(c, 22)}${esc(c.name)}</span>` : '';
    if (x.kind === 'r') {
      const r = x.r, n = Object.keys(r.values || {}).length + (r.extras || []).length, ab = abnormalKeys(r).length;
      h += `<a class="logrow" href="#/report/${r.id}"><span class="evi">${icOf(repKind(r).icon)}</span><div class="lmain">
        <div class="row-between"><b>${esc(repTitle(r))} ${chip}</b><span class="muted small"></span></div>
        <div class="muted">${n ? `${n} 項指標` : '留存檔案'}${ab ? ` · <span class="flag-H">${ab} 項異常</span>` : ''}</div></div></a>`;
    } else {
      const e = x.e, t = evType(e.type), abn = isAbnEvent(e);
      const attrs = usesSheet(e) ? `href="#" data-logedit="${e.id}"` : e.type === 'weight' ? `href="${catURL(e.catId, { tab: 'weight', edit: e.id })}"` : `href="#/event/${e.id}/edit"`;
      h += `<a class="logrow ${abn ? 'abn' : ''}" ${attrs}><span class="evi">${icOf(t.icon)}</span><div class="lmain">
        <div class="row-between"><b>${t.label}紀錄 ${chip}</b><span class="muted small">${e.time || ''}</span></div>
        <div>${esc(evSummary(e)) || `<span class="muted">${mediaOf[e.id] ? `附件 ${mediaOf[e.id].length} 個` : '—'}</span>`}${abn ? ' <span class="badge bad">異常</span>' : ''}${e.isRange ? `<span class="muted small"> · 到 ${e.endDate ? fmtDate(e.endDate) : '持續中'}</span>` : ''}</div>
        ${e.note ? `<div class="muted small clamp">${esc(e.note)}</div>` : ''}${mediaStrip(mediaOf[e.id])}</div></a>`;
    }
  }
  render(h, { title: '紀錄' });
  $('#fc').onchange = ev => location.replace(url({ cat: ev.target.value }));
  $('#ft').onchange = ev => location.replace(url({ type: ev.target.value }));
  $('#fr').onchange = ev => location.replace(url(ev.target.value === 'custom' ? { range: 'custom', from: dFrom || addDays(today(), -29), to: dTo || today() } : { range: ev.target.value, from: '', to: '' }));
  if (custom) {
    $('#fd1').onchange = ev => location.replace(url({ from: ev.target.value }));
    $('#fd2').onchange = ev => location.replace(url({ to: ev.target.value }));
  }
}
