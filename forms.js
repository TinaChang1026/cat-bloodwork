'use strict';
/* 事件表單、報告表單（匯入、確認結果、草稿）（原本都在 app.js；依 index.html 的順序載入，共用全域函式） */

/* ================= 事件表單 ================= */
// 各類型的欄位名稱（看診的備註＝診斷紀錄）
const EV_FIELDS = {
  visit: ['事由', '例如：門診、回診、健康檢查', '其他內容', ''],
  treatment: ['清潔項目', '例如：清耳朵、擦眼睛', '清潔內容', '處理內容、貓咪反應等'],
  med: ['藥名', '例如：止吐藥', '用法與說明', '劑量、次數、療程天數（依獸醫處方）…'],
  symptom: ['症狀', '例如：嘔吐、食慾變差', '症狀描述', '什麼時候開始、次數、樣子…'],
};
// v323 看診事由的快選（疫苗、洗牙、結紮…都記成看診，不另外分類型）
const VISIT_REASONS = ['門診', '回診', '健康檢查', '疫苗', '洗牙', '結紮', '手術', '住院', '急診'];
const evFields = ty => EV_FIELDS[ty] || ['標題', '例如：換新的貓砂', '備註', ''];
async function viewEventForm(id, catId, date, type, isRange, q = new URLSearchParams()) {
  if (!id && !catId) { const c0 = (await dbAll('cats'))[0]; if (!c0) return (location.hash = '#/'); catId = c0.id; }   // v588 網址沒有 cat= 時原本顯示資料庫錯誤
  const e = id ? await dbGet('events', id) : { id: uid(), catId, date: date || today(), type: evType(type).k === type ? type : 'visit', title: '', note: '', value: null, isRange: isRange === '1', endDate: '' };
  // 從提醒按「已完成」進來：帶入同一個項目，日期預設今天
  const doneFlow = !id && q.get('done') === '1';
  if (!id && e.type === 'visit') { if (q.get('reason')) e.title = q.get('reason'); if (q.get('clinic')) e.clinic = q.get('clinic'); }   // v323 從「下次○○」按已完成：帶入同一個事由與醫院
  if (!id && vaxItem(q.get('item'))) { e.vaxItem = q.get('item'); if (q.get('title')) e.title = q.get('title'); }
  if (!e) return (location.hash = '#/');
  const c = await dbGet('cats', e.catId);
  if (!c) return (location.hash = '#/');
  const fromView = id && q.get('from') === 'view';
  // v599 新增看診時按「新增檢查報告」會先存好看診（報告才連得到）：這種看診網址帶 auto=1，之後按取消／返回就刪掉，當作沒存過（使用者：按取消還是儲存了？）
  const autoNew = !!id && q.get('auto') === '1';
  const date0 = e.date;   // v600 新增看診時日期是預設的今天，沒有自己改過就記 dateAuto，之後新增的報告讀到日期時帶回看診   // 從詳情頁按「編輯」進來：返回與儲存後回到詳情頁
  const back = fromView ? `#/event/${id}` : catURL(e.catId, { tab: 'calendar', day: e.date });
  // v213 編輯舊紀錄、或從特定入口（看診紀錄、日常紀錄的看診／疫苗／驅蟲）新增時，類型只顯示一行，要改再按「更改」
  const typeFixed = !!id || (evType(q.get('type')).k === q.get('type') && !['other', 'custom'].includes(q.get('type')));
  // v538 匯入醫院 PDF 放在新增看診紀錄（使用者要求，原本在新增檢查報告）
  // v543 看診紀錄最上面：匯入醫院 PDF（新增時）、檢查報告（這次看診的報告＋新增，新增會先存好看診再打開新增報告畫面）
  render(`${doneFlow ? `` : ''}<div class="olist vimp" id="vimpc" ${e.type === 'visit' ? '' : 'hidden'}><a class="orow" href="#/import?cat=${encodeURIComponent(e.catId)}">${ic('hospital')}<span><b>匯入醫院 PDF</b><small>直接匯入診所病歷紀錄</small></span>${ic('chev', 'ochev')}</a></div><div class="sethd" id="vrephd" ${e.type === 'visit' ? '' : 'hidden'}>檢查報告</div><div class="olist vimp" id="vimp" ${e.type === 'visit' ? '' : 'hidden'}><div id="vreps"></div><button type="button" class="orow vradd gadd" id="vradd">${gAddInner('新增檢查報告')}</button></div><form id="f"><div class="card" id="evmain">
    <div class="field" ${typeFixed ? 'hidden' : ''}><span class="muted small">類型</span><div class="typegrid">
      ${shownEvTypes(e.type).map(t => `<label class="typebtn"><input type="radio" name="type" value="${t.k}" ${t.k === e.type ? 'checked' : ''}><span>${icOf(t.icon)}<br>${esc(t.label)}</span></label>`).join('')}
    </div></div>
    <div class="grid2 evdt"><label class="field"><span id="dlabel">日期 *</span><input name="date" type="date" required value="${esc(e.date)}"></label>${timeFieldHTML(e.time || '')}</div>
    <div id="vaxbox">
      <label class="field"><span>項目</span><select name="vaxItem"><option value="">未指定（不提醒）</option>
        </select></label>
      <div class="field" id="routef"><span>方式</span>${pillsHTML('dwroute', DW_ROUTES.map(x => [x, x]), e.type === 'deworm' ? e.route || '' : '')}</div>
      <div class="field" id="nextf"><span class="muted small">下次日期</span>
        <input type="date" name="nextDate" value="${esc(e.nextDate || '')}">
        <label class="check" style="margin:6px 0 0"><input type="checkbox" name="noRemind" ${id && e.vaxItem && !e.nextDate ? 'checked' : ''}> 不需要提醒</label>
        <div class="muted small" id="nexthint"></div></div>
    </div>
    <div id="rangebox" ${e.isRange ? '' : 'hidden'}><input type="checkbox" name="isRange" hidden ${e.isRange ? 'checked' : ''}>
      <div id="rf" class="field"><span class="muted small">結束日期</span>
        <div class="row-between"><input type="date" name="endDate" value="${esc(e.endDate || '')}" style="flex:1">
        <label class="check" style="margin:0;flex:none"><input type="checkbox" name="ongoing" ${e.isRange && !e.endDate ? 'checked' : ''}> 還在持續</label></div></div></div>
    <label class="field" id="wf"><span>體重（kg）</span><input name="value" inputmode="decimal" value="${e.value ?? ''}"></label>
    <div id="vdocw" class="vcd" hidden><label class="field"><span>看診醫院</span><input name="vclinic" data-hist="clinic" autocomplete="off" placeholder="例如：○○動物醫院"></label>
      <label class="field"><span>看診醫師</span><input name="vdoc" data-hist="doctor" autocomplete="off" placeholder="例如：林醫師"></label></div>
    <label class="field"><span id="tlabel">標題</span><input name="title" data-hist="reason" value="${esc(e.title)}"></label>
    <div id="nhome" hidden></div>
    </div>
    <div id="vbox" hidden>
      <div class="sethd">本次看診</div><div class="card vsec vmain"><div id="vdochome"></div><div class="vcd" id="vrow2"></div>
        <div class="vvit"><label class="field"><span>體重</span><span class="uin"><input name="vw" inputmode="decimal" placeholder="4.5"><small>kg</small></span></label>
        <label class="field"><span>體溫</span><span class="uin"><input name="vt" inputmode="decimal" placeholder="38.5"><small>°C</small></span></label>
        <label class="field"><span>血壓</span><span class="bpin"><input name="vbps" inputmode="numeric" placeholder="150" aria-label="收縮壓"><i>/</i><input name="vbpd" inputmode="numeric" placeholder="90" aria-label="舒張壓"><small>mmHg</small></span></label></div>
        <label class="field"><span>說明</span><textarea name="vdesc" class="autogrow"></textarea></label></div>
      <div class="card vsec vfold" id="vhf">${foldHdHTML('疾病史')}<div class="vfbody"><div class="rents" id="vhist"></div>${foldAddHTML('＋ 新增疾病史', 'vhadd')}</div></div>
      <div class="card vsec vfold" id="vbf">${foldHdHTML('收費')}<div class="vfbody" id="vbill">
        <div class="rent-row u3 btot"><span>總共</span><input name="vcost" inputmode="numeric" autocomplete="off" value="${e.cost != null ? fmtMoney(e.cost) : ''}"><span class="bu">元</span></div>
        <div id="bitems" class="rents"></div>
        ${foldAddHTML('＋ 新增明細', 'badd')}<div class="field" id="rmedia"></div></div></div>
      <div class="card vsec vsep"><label class="field"><span>下次回診</span><input name="vnext" type="date" value="${esc(e.nextVisit || '')}"></label></div>
      <div class="sethd">其他內容</div><div class="card vsec" id="vother"></div>
    </div>
    <div hidden><label class="field" id="nf"><span id="nlabel">備註</span><textarea name="note" class="autogrow">${esc(e.note)}</textarea></label>
    <div class="field" id="emedia"></div></div>
    ${id ? delBtnHTML('刪除這筆紀錄', 'id="del"') : ''}
    <div class="savebar"><div class="sbbtns"><button type="button" class="btn" data-cancel>取消</button><button class="btn primary">儲存</button></div></div>
  </form>`, { title: `${id && !autoNew ? '編輯' : '新增'}${typeFixed ? evType(e.type).label + '紀錄' : '紀錄'}`, back });
  wireTimeField($('#f'));   // v568
  const f0 = $('#f');
  // v549 血壓兩格（中間固定斜線）：收縮壓打滿 3 位數或打「/」就跳到舒張壓；舒張壓刪光再按刪除回到收縮壓
  { const bs = f0.elements.namedItem('vbps'), bd = f0.elements.namedItem('vbpd');
    bs.addEventListener('input', () => { if (/[\/\s]/.test(bs.value)) { bs.value = bs.value.replace(/[\/\s]/g, ''); bd.focus(); } else if (/^\d{3}$/.test(bs.value) && document.activeElement === bs) bd.focus(); });
    bd.addEventListener('keydown', ev => { if (ev.key === 'Backspace' && !bd.value) { ev.preventDefault(); bs.focus(); } }); }
  const allMedia = id ? await dbByIdx('photos', 'reportId', e.id) : [];
  const media = mediaField($('#emedia'), allMedia.filter(p => p.role !== 'receipt'), e.id);
  // v544 收費：總共＋明細（項目｜金額），收據照片另外存（photos.role = 'receipt'）
  const rmedia = mediaField($('#rmedia'), allMedia.filter(p => p.role === 'receipt'), e.id, { label: '收據照片', role: 'receipt', photo: true }   /* v568 收據只拍照（使用者要求） */);
  const billNum = s => { const n = numOf(String(s || '').replace(/[,，元\s]/g, '')); return n == null || !Number.isFinite(n) ? null : n; };
  const bRows = () => $$('#bitems .bit');
  const bSum = () => bRows().reduce((a, r) => a + (billNum(r.querySelector('.ba').value) ?? 0), 0);
  const bHasAmt = () => bRows().some(r => billNum(r.querySelector('.ba').value) != null);
  const bTot = f0.elements.namedItem('vcost');
  const addBill = (name = '', amt = '') => {
    // v569 收費明細改 D1（使用者選定）：每筆「第 N 筆｜刪除」＋項目｜格子、金額｜格子｜元
    const box = $('#bitems');
    // v579 項目和金額同一列（使用者要求）：「項目｜金額｜元」，元和上面「總共」的元同一欄
    box.insertAdjacentHTML('beforeend', rentHTML(`<div class="rent-row bil"><input class="bn" maxlength="30" autocomplete="off" value="${esc(name)}" placeholder="項目" aria-label="項目"><input class="ba" inputmode="numeric" autocomplete="off" value="${esc(amt)}" placeholder="金額" aria-label="金額"><span class="bu">元</span></div>`, 'bit'));
    rentSync(box); return box.lastElementChild;
  };
  (e.billItems || []).forEach(b => addBill(b.name || '', b.amount != null ? fmtMoney(b.amount) : ''));
  rentSync($('#bitems'));   // v571 沒有明細時藏起來（原本新增看診會多一條灰帶）
  $('#bitems').addEventListener('input', ev => { if (ev.target.closest('.ba') && bHasAmt()) bTot.value = fmtMoney(bSum()); });   // 自動加總
  $('#bitems').addEventListener('click', async ev => {
    const x = ev.target.closest('.rent-del'); if (!x) return;
    const w = x.closest('.bit');
    if ((w.querySelector('.bn').value.trim() || w.querySelector('.ba').value.trim()) && !await askConfirm('刪除這筆明細？按「儲存」後才會生效。', { ok: '刪除', danger: true })) return;
    w.remove(); rentSync($('#bitems')); window._formDirty = true;
    if (bHasAmt()) bTot.value = fmtMoney(bSum());
    $('#vbf')._fsum();
  });
  $('#badd').onclick = () => { addBill().querySelector('.bn').focus(); window._formDirty = true; };
  const bfSum = () => { const t = billNum(bTot.value), n = bRows().length, r = $$('#rmedia .ph:not(.addm)').length;
    return t != null ? `${fmtMoney(t)} 元` : n ? `${n} 筆` : r ? `收據 ${r} 張` : '無'; };
  foldWire($('#vbf'), { sum: bfSum, open: e.cost != null || !!(e.billItems || []).length || allMedia.some(p => p.role === 'receipt') });
  // 改了總共、和明細合計不一樣：問要不要加一筆「其他」補差額（可以是負的）
  const billCheck = async () => {
    const t = billNum(bTot.value);
    if (t == null || !bHasAmt()) return true;
    const diff = Math.round((t - bSum()) * 100) / 100;
    if (!diff) return true;
    bAck = bTot.value;
    const ok = await askConfirm(`總共 ${fmtMoney(t)} 元，明細合計 ${fmtMoney(bSum())} 元，差 ${fmtMoney(diff)} 元。\n要在明細加一筆「其他」補上 ${fmtMoney(diff)} 元嗎？`, { ok: '加「其他」', cancel: '不用' });
    if (ok) addBill('其他', fmtMoney(diff));
    return ok;
  };
  // 改完總共直接按儲存時（change 先發生），提示框改由儲存流程問，避免蓋住儲存按鈕；問過的數字不再問
  let bcP = null, bcT = 0, bAck = bTot.value;
  bTot.addEventListener('change', () => { clearTimeout(bcT); bcT = setTimeout(() => { bcP = billCheck().finally(() => { bcP = null; }); }, 350); });
  // v385 看診的體重、體溫、血壓：存成各自的紀錄（visitId＝這筆看診），編輯時帶入
  const vkids = id ? (await dbByIdx('events', 'catId', e.catId)).filter(x => x.visitId === e.id) : [];
  { const k = t => vkids.find(x => x.type === t), w = k('weight'), t = k('temp') || (w && w.temp != null ? w : null), b = k('bp'), f0 = $('#f');
    if (w && w.value != null) f0.elements.namedItem('vw').value = fmtNum(w.value);
    if (t && t.temp != null) f0.elements.namedItem('vt').value = fmtNum(t.temp);
    if (b && b.sys != null) { f0.elements.namedItem('vbps').value = fmtNum(b.sys); f0.elements.namedItem('vbpd').value = b.dia != null ? fmtNum(b.dia) : ''; } }
  // 內容欄依文字自動變高，不用在小框框裡捲
  const fit = (n, min) => { n.style.height = 'auto'; n.style.height = Math.max(n.scrollHeight + 2, min) + 'px'; };
  const grow = () => { fit(f0.note, 120); $$('#vbox textarea').forEach(t => fit(t, 80)); };
  f0.addEventListener('input', ev => { if (ev.target.tagName === 'TEXTAREA') fit(ev.target, ev.target === f0.note ? 120 : 80); });
  // 看診（v208）：本次看診／看診醫師／疾病史分格；舊資料從 note 拆出來帶入，儲存時才寫成格子
  const vp = e.type === 'visit' ? visitParts(e) : { doctor: '', hist: [], desc: '', rest: e.note || '' };
  if (e.type === 'visit') f0.note.value = vp.rest;
  f0.vdesc.value = vp.desc; f0.vdoc.value = vp.doctor; f0.vclinic.value = e.type === 'visit' ? e.clinic || '' : '';
  // v568 疾病史（使用者選 A＋D1）：一張卡片、每筆之間灰色粗帶；每筆上面一行「第 N 筆｜刪除」，日期｜格子＋清除、內容｜格子
  const hrowHTML = (h = {}) => rentHTML(`<div class="rent-row"><span>日期</span><input type="date" class="vhd" value="${esc(h.date || '')}"></div>
    <div class="rent-row ta"><span>內容</span><textarea class="autogrow vht">${esc(h.text || '')}</textarea></div>`, 'vhedit');
  const vh = $('#vhist'), vhSync = () => rentSync(vh);
  vh.innerHTML = vp.hist.map(hrowHTML).join(''); vhSync();
  const vhAdd = () => { vh.insertAdjacentHTML('beforeend', hrowHTML()); vhSync(); };
  $('#vhadd').onclick = () => { vhAdd(); vh.lastElementChild.querySelector('textarea').focus(); };
  // v575 疾病史、收費可以收起來（使用者選 1A 各自一張卡片｜2A 只寫筆數／金額｜3A 沒有寫「無」、點開出現第一筆空白｜4A 新增在卡片最下面｜5B 新增時收起、有資料時打開）
  const vhSum = () => { const n = [...vh.querySelectorAll('.rent')].filter(r => r.querySelector('textarea').value.trim() || r.querySelector('.vhd').value).length; return n ? `${n} 筆` : '無'; };
  foldWire($('#vhf'), { sum: vhSum, open: !!vp.hist.length, onOpen: () => { if (!vh.querySelector('.rent')) vhAdd(); } });
  vh.addEventListener('click', async ev => {
    const b = ev.target.closest('.rent-del'); if (!b) return;
    const w = b.closest('.rent');
    if (w.querySelector('textarea').value.trim() && !await askConfirm('刪除這筆疾病史？按「儲存」後才會生效。', { ok: '刪除', danger: true })) return;
    w.remove(); vhSync(); window._formDirty = true; $('#vhf')._fsum();
  });
  const dateField = f0.date.closest('.field'), titleField = f0.elements.namedItem('title').closest('.field');
  const dateHome = document.createComment('date'); dateField.before(dateHome);
  const docHome = document.createComment('doc'); $('#vdocw').before(docHome);
  // v543 這次看診的檢查報告：連到這筆看診的（visitId），或同一天、還沒連到別的看診的
  const allReps = (await dbByIdx('reports', 'catId', e.catId)).filter(r => r.kind !== 'doc');
  const drawVReps = () => {
    const d = f0.date.value, l = allReps.filter(r => r.visitId === e.id || (!r.visitId && d && r.date === d)).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    $('#vreps').innerHTML = l.map(r => { const fl = flagHTML(r); return `<a class="orow" href="#/report/${encodeURIComponent(r.id)}">${icOf(repKind(r).icon)}<span><b>${esc(repTitle(r))}</b><small>${fmtDate(r.date)}${fl ? ' · ' + fl : ''}</small></span>${ic('chev', 'ochev')}</a>`; }).join('');
  };
  // 新增檢查報告：先照「儲存」檢查並存好這筆看診，再打開新增報告畫面（存好報告回到這筆看診）
  $('#vradd').onclick = () => { window._vrAdd = true; f0.requestSubmit(); };
  const syncW = () => {
    const ty = $('input[name=type]:checked').value, w = ty === 'weight', vx = isVaxType(ty), r = !w && !vx && f0.isRange.checked;
    vaxOpts(ty);
    $('#wf').hidden = !w; $('#rangebox').hidden = w || vx || !e.isRange; $('#rf').hidden = !r; $('#emedia').hidden = w;
    const vi = ty === 'visit';
    $('#vimp').hidden = !vi; $('#vrephd').hidden = !vi; $('#vimpc').hidden = !vi;
    $('#evmain').hidden = vi && typeFixed;   // v543 看診：類型固定時第一張卡片的東西都搬到「本次看診」，整張藏起來
    $('#vbox').hidden = !vi; $('#vdocw').hidden = !vi;
    if (vi) $('#vbox').dataset.used = '1';
    // v298 看診：本次看診、疾病史、其他內容各一張卡片；其他類型照舊整張表單一張卡片
    const nHome = vi ? $('#vother') : $('#nhome');
    if (vi) nHome.append($('#nf'), $('#emedia')); else nHome.before($('#nf'), $('#emedia'));
    // v549 看診（使用者選 F）：看診醫院｜看診醫師 → 看診事由｜看診日期 → 體重｜體溫｜血壓 → 說明
    if (vi && dateField.parentNode !== $('#vrow2')) { $('#vdochome').append($('#vdocw')); $('#vrow2').append(titleField, dateField); }
    if (!vi && dateField.parentNode === $('#vrow2')) { dateHome.after(dateField); docHome.after($('#vdocw')); $('#nf').before(titleField); }
    drawVReps();
    const [tl, tp, nl, np] = evFields(ty);
    $('#tlabel').innerHTML = esc(vi ? '看診事由' : tl); $('#nlabel').textContent = nl; $('#nlabel').style.display = vi ? 'none' : ''; f0.note.placeholder = np;
    $('#vaxbox').hidden = !vx; $('#routef').hidden = ty !== 'deworm';
    const it = vaxItem(f0.vaxItem.value);
    $('#nextf').hidden = !it;
    f0.nextDate.disabled = f0.noRemind.checked;
    $('#nexthint').textContent = it?.months ? `已依常見間隔（${it.months >= 12 ? it.months / 12 + ' 年' : it.months + ' 個月'}）帶入，請以獸醫建議為準，可以修改。` : it ? '請填獸醫建議的下次日期。' : '';
    f0.elements.namedItem('title').placeholder = vx ? (it && it.k !== 'other' ? '例如：品牌、施打醫院' : '例如：貓白血病疫苗') : vi ? '例如：門診' : tp;
    grow();
    f0.endDate.disabled = f0.ongoing.checked;
    $('#dlabel').textContent = r ? '開始日期 *' : vi ? '看診日期 *' : '日期 *';
  };
  // 疫苗、驅蟲各自的項目（v213 分成兩個類型）；換類型時重做選單，原本選的不屬於新類型就清掉
  let vaxTy = '';
  const vaxOpts = ty => {
    if (!isVaxType(ty) || ty === vaxTy) return;
    vaxTy = ty;
    const cur = f0.vaxItem.value || e.vaxItem || '', list = vaxItemsOf(ty);
    f0.vaxItem.innerHTML = '<option value="">未指定（不提醒）</option>' + list.map(v => `<option value="${v.k}">${v.label}${v.desc ? `（${v.desc}）` : ''}</option>`).join('');
    f0.vaxItem.value = list.some(v => v.k === cur) ? cur : '';
  };
  // 下次日期：沒手動改過時，依日期＋項目的常見間隔自動帶入
  let nextTouched = !!e.nextDate;
  const autoNext = () => {
    const it = vaxItem(f0.vaxItem.value);
    if (!nextTouched) f0.nextDate.value = it?.months && f0.date.value ? addMonths(f0.date.value, it.months) : '';
  };
  f0.nextDate.addEventListener('input', () => { nextTouched = !!f0.nextDate.value; });
  f0.addEventListener('change', ev => { if (['vaxItem', 'date'].includes(ev.target.name)) autoNext(); });
  f0.addEventListener('change', syncW);
  if (!e.nextDate) autoNext();
  syncW();
  wirePills($('#routef'));
  $('#f').onsubmit = async ev => {
    ev.preventDefault();
    const vrAdd = window._vrAdd; window._vrAdd = false;
    if (media.busy || rmedia.busy) return toast('附件還在處理中');
    clearTimeout(bcT);
    if (bcP) await bcP; else if (bTot.value !== bAck) await billCheck();
    const fd = new FormData(ev.target);
    e.date = fd.get('date'); e.type = fd.get('type'); if (!$('input[name=time]').closest('[hidden]')) e.time = String(fd.get('time') || '');   // v568（看診的日期和事由並排，沒有時間欄：保留原本的時間） 日期旁邊加時間（使用者要求日期不要自己一欄）
    if (e.type === 'visit' && vrAdd && e.date === date0 && (!id || e.dateAuto)) e.dateAuto = true; else delete e.dateAuto;
    e.title = String(fd.get('title') || '').trim(); e.note = String(fd.get('note') || '').trim();
    const vclinic = String(fd.get('vclinic') || '').trim(), vdoc = String(fd.get('vdoc') || '').trim(), vdesc = String(fd.get('vdesc') || '').trim();
    const vhist = $$('#vhist .vhedit').map(r => ({ date: r.querySelector('.vhd').value, text: r.querySelector('.vht').value.trim() })).filter(h => h.text || h.date);
    if (e.type === 'visit') {
      if (vhist.some(h => !h.text)) return alert('疾病史有一筆只有日期、沒有內容，請填寫內容或移除');
      e.doctor = vdoc; e.desc = vdesc; e.hist = vhist; e.clinic = vclinic;
      // v213 費用、下次回診（選填欄位，舊資料沒有）
      const nv = String(fd.get('vnext') || '');
      const bills = [];
      for (const r of bRows()) {
        const name = r.querySelector('.bn').value.trim(), raw = r.querySelector('.ba').value.trim(), amt = billNum(raw);
        if (!name && !raw) continue;
        if (raw && amt == null) return alert(`明細「${name || '未填項目'}」的金額請填數字`);
        if (amt == null) return alert(`明細「${name}」還沒填金額`);
        bills.push({ name: name || '未填項目', amount: amt });
      }
      let cost = billNum(fd.get('vcost'));
      if (cost == null && bills.length) cost = bills.reduce((a, b) => a + b.amount, 0);
      if (cost != null && cost < 0) return alert('總共不能是負的');
      if (cost != null) e.cost = cost; else delete e.cost;
      if (bills.length) e.billItems = bills; else delete e.billItems;
      if (nv && nv <= e.date) return alert('下次回診要晚於這次看診的日期');
      if (nv) e.nextVisit = nv; else delete e.nextVisit;
      var vit = { w: numOf(String(fd.get('vw') || '').replace(/kg/i, '')), t: numOf(String(fd.get('vt') || '').replace(/°?c/i, '')), bp: (() => { const s = String(fd.get('vbps') || '').replace(/\D/g, ''), d = String(fd.get('vbpd') || '').replace(/\D/g, ''); return s ? s + (d ? '/' + d : '') : ''; })() };
      if (vit.w != null && !(vit.w > 0 && vit.w < 30)) return alert('體重請填公斤（kg），例如 4.5');
      { const w0 = vkids.find(x => x.type === 'weight'); if (vit.w != null && !(w0 && +w0.value === vit.w) && !await weightOK(e.catId, e.date, vit.w, w0?.id)) return; }   // v626
      if (vit.t != null && !(vit.t >= 30 && vit.t <= 45)) return alert('體溫請填攝氏（°C），例如 38.5');
      if (vit.bp) { const m = vit.bp.match(/^(\d{2,3})(?:[/／](\d{2,3}))?$/); if (!m) return alert('血壓請填收縮壓，例如 150，或 150/90'); vit.sys = +m[1]; vit.dia = m[2] ? +m[2] : null; }
    } else {
      // 從看診改成其他類型：格子的內容併回備註，不會不見
      const extra = [vdoc && `看診醫師：${vdoc}`, vdesc && `${fmtDate(e.date)}：${vdesc}`, ...vhist.map(h => `${h.date ? fmtDate(h.date) + '：' : ''}${h.text}`)].filter(Boolean);
      if (e.type !== 'weight' && extra.length && $('#vbox').dataset.used) e.note = [...extra, e.note].filter(Boolean).join('\n');
      if (vclinic && $('#vbox').dataset.used && e.type !== 'weight') e.title = [vclinic, e.title].filter(Boolean).join(' ');
      delete e.doctor; delete e.desc; delete e.hist; delete e.cost; delete e.nextVisit; delete e.clinic; delete e.billItems;
    }
    e.value = e.type === 'weight' ? numOf(fd.get('value')) : null;
    e.isRange = !['weight', 'vaccine', 'deworm'].includes(e.type) && !!fd.get('isRange');
    if (isVaxType(e.type)) {
      e.vaxItem = String(fd.get('vaxItem') || '');
      if (e.type === 'deworm' && fd.get('dwroute')) e.route = String(fd.get('dwroute')); else if (e.type === 'deworm' || e.type === 'vaccine') delete e.route;
      e.nextDate = e.vaxItem && !fd.get('noRemind') ? String(fd.get('nextDate') || '') : '';
      if (e.vaxItem === 'other' && !e.title) return alert('請在「標題」填寫項目名稱');
      if (e.nextDate && e.nextDate <= e.date) return alert('下次日期要晚於這次的日期');
    } else { delete e.vaxItem; delete e.nextDate; }
    e.endDate = e.isRange && !fd.get('ongoing') ? String(fd.get('endDate') || '') : '';
    if (e.isRange && !fd.get('ongoing') && !e.endDate) return alert('請填結束日期，或勾選「還在持續」');
    if (e.endDate && e.endDate < e.date) return alert('結束日期不能早於開始日期');
    if (e.type === 'weight' && e.value == null) return alert('請輸入體重');
    const dup = await checkDupEvent(e);
    if (!dup) return;
    if (e.type !== 'visit') {   // v544 不是看診了：收據照片併回一般附件
      for (const p of rmedia.list) { const n = rmedia.added.includes(p) ? { ...p } : await freshBlobs({ ...p }); delete n.role; media.added.push(n); media.list.push(n); }
      rmedia.list = []; rmedia.added = [];
    }
    // v604 按「新增檢查報告」時先存的看診（還沒按過儲存）記 draftNew：之後不靠換頁紀錄也認得出來（App 被關掉、重新打開後換頁紀錄不見，
    // 原本取消報告會跳到看診詳情、空的看診留著）；按儲存（或選「儲存看診」）才拿掉
    if (vrAdd && (!id || autoNew)) e.draftNew = true; else delete e.draftNew;
    await saveEventMedia(e, e.type === 'weight' ? null : media, e.type === 'visit' ? rmedia : null);
    if (e.type === 'visit' && vit) {   // v385 體重、體溫、血壓寫成各自的紀錄；清空就刪掉那筆
      const dayEv = (await dbByIdx('events', 'catId', e.catId)).filter(x => x.date === e.date && !x.visitId);
      const put = async (type, has, set) => {
        // v568 同一天已經有一筆（例如匯入醫院 PDF 時建的體重）：直接連到這次看診，不再另外新增一筆
        const old = vkids.find(x => x.type === type) || (has ? dayEv.find(x => x.type === type) : null);
        if (has) { const o = old ? { ...old } : { id: uid(), type, tags: [], note: '', visitId: e.id }; o.catId = e.catId; o.date = e.date; o.visitId = e.id; o.time = o.time || e.time || ''; set(o); await dbPut('events', o); }
        else if (old) await deleteEvent(old.id);
      };
      await put('weight', vit.w != null, o => { o.value = vit.w; Reflect.deleteProperty(o, 'temp'); });   // v568 體溫一律存在體溫那筆
      await put('temp', vit.t != null, o => { o.temp = vit.t; });
      await put('bp', vit.sys != null, o => { o.sys = vit.sys; if (vit.dia != null) o.dia = vit.dia; else Reflect.deleteProperty(o, 'dia'); });
    }
    if (dup !== 'new') await replaceOldEvent(dup.id, e.id, !(e.type !== 'weight' && media.list.length));
    toast(dup !== 'new' ? '已取代舊紀錄' : '已儲存');
    if (!id && dup === 'new' && !e.care) await askCareDone(e);   // v219 記了點藥：定期事項的點藥快到期就問要不要一起標記已完成
    if (vrAdd) {
      window._formDirty = false;
      // v572 這一頁改成這筆看診的編輯頁（原本 navReplace 後馬上換頁，換頁紀錄裡沒有編輯頁：新建看診時報告的返回到不了看診）
      const ed = `#/event/${e.id}/edit${fromView ? '?from=view' : !id || autoNew ? '?auto=1' : ''}`, cur = location.hash;
      try { history.replaceState(history.state, '', ed); } catch {}
      if (_nav.length && _nav[_nav.length - 1].hash === cur) _nav[_nav.length - 1] = { key: pageKey(ed), hash: ed, y: 0 }; else _nav.push({ key: pageKey(ed), hash: ed, y: 0 });
      location.hash = `#/report/new?cat=${encodeURIComponent(e.catId)}&date=${encodeURIComponent(e.date)}&visit=${encodeURIComponent(e.id)}`; return; }
    if (fromView && dup === 'new') return goBackTo(backTo(`#/event/${e.id}`));   // v572 原本 history.back()：先新增過報告時，瀏覽器的上一筆是報告表單
    location.hash = dup === 'new' ? backTo(id ? `#/event/${e.id}` : catURL(e.catId, { tab: 'calendar', day: e.date })) : backTo(catURL(e.catId, { tab: 'calendar', day: e.date }), id);
  };
  guardSubmit($('#f'));   // v588 連按兩次儲存只存一次
  if (autoNew) $('#f')._ownLeave = true;
  if (autoNew) $('#back').onclick = async ev => {   // v599 取消／返回／左邊緣滑動都會走這裡
    ev.preventDefault?.(); ev.stopPropagation?.();
    const href = $('#back').getAttribute('href') || $('#back').dataset.lkh || '#/';
    const reps = (await dbByIdx('reports', 'catId', e.catId)).filter(r => r.visitId === e.id);
    // v600 報告不能自己存在（使用者：看診紀錄裡面包含報告）：已經存了報告時，只能整筆留著或整筆捨棄
    const k = reps.length ? await askChoice(`這次看診已經有 ${reps.length} 份檢查報告`, '檢查報告要放在看診紀錄裡，不能單獨留著。', [
      { k: 'keep', label: '儲存看診', sub: '看診和檢查報告都留著', cls: 'primary' },
      { k: 'drop', label: '全部捨棄', sub: '看診和檢查報告一起刪除（30 天內可在「最近刪除」還原）' }]) : formChanged($('#f')) || e.clinic || e.doctor || e.desc || (e.hist || []).length || e.note || e.title || e.cost != null || (e.billItems || []).length || e.nextVisit || vkids.length ? await askLeave() : 'drop';
    if (!k) return;
    if (k === 'save') return $('.sbbtns .primary', $('#f')).click();   // v624 還沒有報告、但填過內容
    if (k === 'keep' && formChanged($('#f'))) return $('.sbbtns .primary', $('#f')).click();   // v624 又改過的內容也要存
    if (k === 'drop') {
      const kids = (await dbByIdx('events', 'catId', e.catId)).filter(x => x.visitId === e.id && ['weight', 'temp', 'bp'].includes(x.type));
      for (const x of kids) await deleteEvent(x.id, { purge: !reps.length, noAsk: true });
      for (const r of reps) await deleteReport(r.id, { noAsk: true });
      await deleteEvent(e.id, { purge: !reps.length, noAsk: true });
    } else { const o = await dbGet('events', e.id); if (o) { delete o.dateAuto; delete o.draftNew; await dbPut('events', o); } }   // v604 留著＝儲存，拿掉記號
    window._formDirty = false; goBackTo(href);
  };
  if (id) $('#del').onclick = async () => {
    if (e.type === 'visit') {   // v550 看診：勾選要一起刪的（報告、體重、體溫、血壓）
      const r = await openVisitDel(e); if (!r.any) return;
      window._formDirty = false; toast(TRASH_TOAST);
      if (!r.visit) return goReplace(location.hash);
      location.hash = backTo(`#/rec?cat=${encodeURIComponent(e.catId)}`, id); return;
    }
    if (!await askConfirm((media.list.length ? `刪除這筆紀錄和它的 ${media.list.length} 個附件？` : '刪除這筆紀錄？') + '\n' + TRASH_NOTE, { ok: '刪除', danger: true })) return;
    await deleteEvent(id); toast(TRASH_TOAST); location.hash = backTo(`#/rec?cat=${encodeURIComponent(e.catId)}`, id);
  };
}

/* ---------- 看診內容整理（v92）：只改顯示，存的文字不變 ----------
   「看診醫師：」「體溫 · 脈搏 · 血壓」→ 看診資訊；「標題：」開新段落；「2026/09/24：…」是有日期的病史，
   和這次看診同一天的標「本次」，較早的收合 */
const VN_DATE = /^(\d{3,4})\s*[/.\-年]\s*(\d{1,2})\s*[/.\-月]\s*(\d{1,2})\s*日?\s*[:：]?\s*(.*)$/;
// 日期開頭的一行 → [yyyy-mm-dd, 後面的文字]；民國年（3 位數）加 1911（v208）
function vnDate(s) {
  const m = String(s).match(VN_DATE);
  if (!m) return null;
  const y = +m[1] < 1000 ? +m[1] + 1911 : +m[1], mo = +m[2], d = +m[3];
  if (y < 1990 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return [`${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`, m[4]];
}
const VN_DOC = /^(?:(?:看診|主治)?醫師|獸醫師)\s*[:：]\s*(.+)$|^Dr\.?\s+(.+)$/i;
const VN_VIT = s => /(體溫|脈[搏博]|血壓)/.test(s) && /·|°C|mmHg|\/min/.test(s) && s.length < 80;
const VN_SEC = /^(主訴|診斷|處置|用藥|醫囑|檢查|治療|建議|備註|處方|計畫|評估|症狀|疾病史|病史)/;
const VN_HEAD = /^([^\s:：，,。]{1,10})\s*[:：]\s*(.*)$/;
/* 看診內容拆成格子（v208）：看診醫師、疾病史（每筆日期＋內容，可多行）、本次看診（和看診同一天的那筆）、其他內容。
   用在：舊的看診紀錄（只有 note）顯示與編輯、醫院 PDF 匯入。日期後面的下一行如果不是日期也不是「標題：」，算同一筆的接續 */
function splitVisitNote(note, date) {
  let doctor = '';
  const hist = [], desc = [], rest = [];
  let last = null, head = null;   // last：正在接續的那筆；head：還沒輸出的段落標題
  const flushHead = () => { if (head != null) { rest.push(head); head = null; } };
  for (const raw of String(note || '').split('\n')) {
    const s = raw.trim();
    if (!s) { last = null; continue; }
    let m = !doctor && s.match(VN_DOC);
    if (m) { doctor = (m[1] || m[2]).replace(/^\s*[(（]離職[)）]\s*/, '').trim(); last = null; continue; }
    const dd = vnDate(s);
    if (dd) {
      head = null;
      if (dd[0] === date) { last = { d: dd[0], txt: [dd[1]].filter(Boolean), now: true }; desc.push(last); }
      else { last = { date: dd[0], txt: [dd[1]].filter(Boolean) }; hist.push(last); }
      continue;
    }
    if (VN_VIT(s)) { flushHead(); rest.push(s); last = null; continue; }
    m = s.match(VN_HEAD);
    // 接續中的「LA/AO: 1.9」「HCT: 25%」這種是內容；只有標題一行（「用藥：」）或常見段落名稱才換段
    if (m && last && m[2] && !VN_SEC.test(m[1])) m = null;
    if (m && !/^\d/.test(m[1])) {
      last = null; flushHead();
      if (m[2]) rest.push(s); else head = s;   // 只有標題的一行先留著：後面都是日期（疾病史）就不輸出
      continue;
    }
    if (last) { last.txt.push(s); continue; }
    flushHead(); rest.push(s);
  }
  return {
    doctor,
    hist: hist.map(h => ({ date: h.date, text: h.txt.join('\n') })),
    desc: desc.map(h => h.txt.join('\n')).filter(Boolean).join('\n'),
    rest: rest.join('\n'),
  };
}
// 看診紀錄的格子：有存過格子（v208 起）就用存的，舊資料從 note 拆出來（只拆來顯示，不改資料）
function visitParts(e) {
  if (e.doctor != null || e.hist != null || e.desc != null)
    return { doctor: e.doctor || '', hist: Array.isArray(e.hist) ? e.hist.filter(h => h && (h.text || h.date)) : [], desc: e.desc || '', rest: e.note || '', saved: true };
  const v = splitVisitNote(e.note, e.date);
  // 自己打的看診內容（沒有醫師、日期、分段）就是這次看診的說明
  if (!v.doctor && !v.hist.length && !v.desc && v.rest && !/^[^\s:：，,。]{1,10}\s*[:：]/m.test(v.rest)) { v.desc = v.rest; v.rest = ''; }
  return { ...v, saved: false };
}
function parseVisitNote(note, date) {
  const info = [], secs = [];
  let cur = null;
  const sec = t => { cur = { title: t, rows: [] }; secs.push(cur); return cur; };
  for (const raw of String(note || '').split('\n')) {
    const s = raw.trim();
    if (!s) continue;
    let m = s.match(/^看診醫師\s*[:：]\s*(.+)$/);
    if (m) { info.push(['醫師', m[1]]); continue; }
    if (/(體溫|脈[搏博]|血壓)/.test(s) && /·|°C|mmHg|\/min/.test(s) && s.length < 80) {
      s.split(/\s*·\s*/).forEach(x => { const k = x.match(/^(體溫|脈[搏博]|血壓)\s*[:：]?\s*(.+)$/); if (k) info.push([k[1].replace('脈博', '脈搏'), k[2]]); });
      continue;
    }
    const dd = vnDate(s);
    if (dd) { (cur || sec('紀錄')).rows.push({ d: dd[0], txt: dd[1], now: dd[0] === date }); continue; }
    m = s.match(/^([^\s:：，,。]{1,10})\s*[:：]\s*(.*)$/);
    if (m && !/^\d/.test(m[1])) { sec(m[1]); if (m[2]) cur.rows.push({ txt: m[2] }); continue; }
    (cur || sec('')).rows.push({ txt: s });
  }
  return { info, secs: secs.filter(x => x.rows.length || x.title) };
}
// 列表用的一句話：本次看診＞其他內容的第一句＞最新一筆疾病史（v208 改成傳整筆紀錄）
function visitSummary(e) {
  const v = visitParts(e);
  const first = t => String(t || '').split('\n').map(x => x.trim()).find(Boolean) || '';
  if (v.desc) return first(v.desc);
  const { secs } = parseVisitNote(v.rest, e.date);
  const rows = secs.flatMap(x => x.rows.map(r => ({ ...r, t: x.title })));
  const r = rows.find(r => /診斷/.test(r.t) && r.txt) || rows.find(r => r.txt && !r.d);
  if (r) return r.txt;
  const h = v.hist.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
  return h ? first(h.text) : '';
}
function visitNoteHTML(note, date) {
  const { info, secs } = parseVisitNote(note, date);
  const row = r => `<div class="vnrow${r.now ? ' now' : ''}">${r.d ? `<span class="vnd">${fmtDate(r.d)}${r.now ? ' <b>本次</b>' : ''}</span>` : ''}<div>${esc(r.txt)}</div></div>`;
  let h = info.length ? `<div class="vninfo">${info.map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div>` : '';
  for (const x of secs) {
    const dated = x.rows.filter(r => r.d), hasNow = dated.some(r => r.now);
    // 有本次的日期時，較早的病史收起來；沒有本次時，日期新的在上面
    const sorted = dated.slice().sort((a, b) => b.d.localeCompare(a.d));
    const older = hasNow ? sorted.filter(r => !r.now) : sorted.slice(3);
    const shown = x.rows.filter(r => !r.d).concat(hasNow ? sorted.filter(r => r.now) : sorted.slice(0, 3));
    h += `<section class="vnsec">${x.title ? `<h4>${esc(x.title)}</h4>` : ''}${shown.map(row).join('')}
      ${older.length ? `<details class="vnold"><summary>${hasNow ? '先前的紀錄' : '更早的紀錄'} ${older.length} 筆</summary>${older.map(row).join('')}</details>` : ''}</section>`;
  }
  return h;   // v556 拿掉「顯示原始文字」（使用者同意：內容已經整理顯示在上面）
}
// 看診詳情的格子（v208）：本次看診、看診醫師、疾病史、其他內容
function visitDetailHTML(e, kids = [], receipts = []) {
  const v = visitParts(e);
  const hist = v.hist.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const hrow = h => `<div class="vhrow"><div class="vnd">${h.date ? fmtDate(h.date) : '未填日期'}</div><div class="vtext">${esc(h.text)}</div></div>`;
  const none = '<div class="muted">無</div>';
  return `<div class="card"><h3>看診醫師</h3>${v.doctor ? `<div class="vtext">${esc(v.doctor)}</div>` : none}</div>
    <div class="card"><h3>本次看診</h3>
      ${v.desc ? `<div class="vtext">${esc(v.desc)}</div>` : '<div class="muted">無</div>'}
      ${e.nextVisit ? `<div class="vmeta"><div><small>下次回診</small><b>${fmtDate(e.nextVisit)}</b></div></div>` : ''}</div>
    ${hist.length ? `<details class="card vhist"><summary><h3>疾病史<span class="muted small"> ${hist.length} 筆</span></h3>${ic('chev', 'ic-s vhchev')}</summary>
      <div class="vhbody">${hist.map(hrow).join('')}</div></details>`
      : `<div class="card"><h3>疾病史</h3>${none}</div>`}
    ${(() => { const k = t => kids.find(x => x.type === t), w = k('weight'), t = k('temp') || (w && w.temp != null ? w : null), b = k('bp');   // v568 匯入時體溫記在體重那筆   // v385
      const it = [w && w.value != null ? ['體重', `${fmtNum(w.value)} kg`] : null, t && t.temp != null ? ['體溫', `${fmtNum(t.temp)} °C`] : null, b && b.sys != null ? ['血壓', `${fmtNum(b.sys)}${b.dia != null ? '/' + fmtNum(b.dia) : ''} mmHg`] : null].filter(Boolean);
      return it.length ? `<div class="card"><h3>體重、體溫、血壓</h3><div class="vmeta">${it.map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`).join('')}</div></div>` : ''; })()}
    ${e.cost != null || (e.billItems || []).length || receipts.length ? `<div class="card vbillv"><h3>收費</h3>
      ${e.cost != null ? `<div class="bvtot"><span>總共</span><b>${fmtMoney(e.cost)}</b><span>元</span></div>` : ''}
      ${(e.billItems || []).map(b => `<div class="bvit"><span>${esc(b.name)}</span><b>${fmtMoney(b.amount)}</b><span>元</span></div>`).join('')}
      ${receipts.length ? `<div class="muted small bvrl">收據照片</div><div class="photos repph rcph">${receipts.map(p => attThumb(p)).join('')}</div>` : ''}</div>` : ''}
    ${v.rest || !v.saved ? `<div class="card"><h3>其他內容</h3>${v.rest ? visitNoteHTML(v.rest, e.date) : none}</div>` : ''}`;
}

/* ================= 事件詳情（看診、治療等，像報告一樣先看內容，按編輯才改） ================= */
async function viewEventDetail(id, q = new URLSearchParams()) {
  const e = await dbGet('events', id);
  if (!e) return goReplace(backTo('#/rec'));   // v468 在詳情頁用面板刪除後回到上一頁
  if (e.draftNew) return goReplace(`#/event/${e.id}/edit?auto=1`);   // v604 還沒按過儲存的看診：回到編輯頁，返回時捨棄或留著
  const sheet = usesSheet(e) || e.type === 'weight';   // v468 日常、異常、體重：先看詳情，按「編輯」才打開面板
  const c = await dbGet('cats', e.catId);
  if (!c) return goReplace('#/');
  const t = evType(e.type), [, , nl] = evFields(e.type);
  const media0 = byOrder(await dbByIdx('photos', 'reportId', e.id));
  const receipts = e.type === 'visit' ? media0.filter(p => p.role === 'receipt') : [];
  const media = media0.filter(p => !receipts.includes(p));
  const sameDay = (await dbByIdx('events', 'catId', e.catId)).filter(x => x.id !== e.id && x.date === e.date && !(e.type === 'visit' && x.visitId === e.id && ['weight', 'temp', 'bp'].includes(x.type)))   // v568 看診的體重、體溫、血壓已經在上面，不再列一次
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const dayReps = (await dbByIdx('reports', 'catId', e.catId)).filter(r => r.kind !== 'doc' && (r.visitId === e.id || (!r.visitId && r.date === e.date)));
  const from = /^#\/(search|cal|cat\/|rec\?|report\/)/.test(q.get('from') || '') ? q.get('from') : '';
  // 從報告詳情點進來時，再點報告不再帶上一層的來源，避免來回點網址越來越長
  const self = `#/event/${e.id}${from && !/view=paged/.test(from) ? '?from=' + encodeURIComponent(from) : ''}`;
  const when = e.isRange ? `${fmtDate(e.date)} – ${e.endDate ? fmtDate(e.endDate) : '持續中'}` : fmtDate(e.date) + (e.time ? ' ' + e.time : '');
  const title = isVaxType(e.type) && e.vaxItem ? vaxLabel(e) : (e.type === 'visit' ? visitName(e) : e.title) || t.label;
  const sm = evSummary(e);
  render(`<div class="card evhead"><span class="evi" aria-hidden="true">${evIconHTML(e)}</span>
      <div>${e.type === 'visit' ? await headTtl(esc(title), c) : `<h2>${esc(title)}</h2>`}<div class="muted">${esc(when)}${isAbnEvent(e) ? ' <span class="badge bad">異常</span>' : ''}</div>
      ${isVaxType(e.type) && e.nextDate ? `<div class="muted">下次 ${fmtDate(e.nextDate)}</div>` : ''}
      ${sm && sm !== e.title && e.type !== 'visit' && !sheet ? `<div class="muted">${esc(sm)}</div>` : ''}</div></div>
    ${sheet && evRows(e).length ? `<div class="card"><h3>內容</h3><div class="evrows">${evRows(e).map(([k, v]) => `<div class="evk">${esc(k)}</div><div class="evv">${esc(v)}</div>`).join('')}</div></div>` : ''}
    ${e.type === 'visit' && dayReps.length ? `<div class="card linkcard ovlist"><h3>檢查報告</h3>${dayReps.map(r => repLinkRow(r, self)).join('')}</div>` : ''}
    ${e.type === 'visit' ? visitDetailHTML(e, (await dbByIdx('events', 'catId', e.catId)).filter(x => x.visitId === e.id), receipts) : `<div class="card"><h3>${sheet ? '備註' : esc(nl)}</h3>
      ${e.note ? `<div class="evnote">${esc(e.note)}</div>` : '<div class="muted">無</div>'}</div>`}
    ${media.length ? `<div class="card"><h3>附件</h3><div class="photos repph">${media.map(p => attThumb(p)).join('')}</div>
      </div>` : ''}
    ${dayReps.length && e.type !== 'visit' ? `<div class="card linkcard ovlist"><h3>同一天的檢查報告</h3>${dayReps.map(r => repLinkRow(r, self)).join('')}</div>` : ''}
    ${sameDay.length ? `<div class="card ovlist"><h3>其他紀錄</h3>${sameDay.map(eventRow).join('')}</div>` : ''}`,
    { title: `${t.label}紀錄`, back: from || catURL(e.catId, { tab: 'calendar', day: e.date }), action: { href: sheet ? '#' : `#/event/${e.id}/edit?from=view`, label: '編輯', icon: 'pencil' } });
  if (sheet) $('#hdact').onclick = ev => { ev.preventDefault(); if (e.type === 'weight') openWeightSheet(e.catId, e, true); else openLogSheet({ existing: e }); };
  $('#app').querySelectorAll('.repph:not(.rcph) .ph').forEach(el => el.onclick = () => openAttachment(media.find(p => p.id === el.dataset.id), media));
  $('#app').querySelectorAll('.rcph .ph').forEach(el => el.onclick = () => openAttachment(receipts.find(p => p.id === el.dataset.id), receipts));

}

/* ================= 報告表單 ================= */
// v572 從看診新增報告：返回、儲存後回到來的看診編輯頁（網址含 from=view）；直接打開時回到看診詳情
const visitRet = vid => prevNav(new RegExp('^#/event/' + vid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '/edit\\b')) || `#/event/${vid}`;   // v604 看診還沒儲存過時，詳情頁會自動轉到編輯頁
async function viewReportForm(id, catId, q = new URLSearchParams()) {
  if (!id && !catId) { const c0 = (await dbAll('cats'))[0]; if (!c0) return (location.hash = '#/'); catId = c0.id; }   // v588 網址沒有 cat= 時原本顯示資料庫錯誤
  const r = id ? await dbGet('reports', id) : { id: uid(), catId, kind: REPORT_KINDS.some(k => k.k === q.get('kind')) ? q.get('kind') : 'blood', title: '', date: today(), clinic: '', note: '', values: {}, ranges: {}, extras: [], createdAt: new Date().toISOString() };
  if (!r) return (location.hash = '#/');
  // v593 自查：舊報告（或從備份還原的）沒有 values／ranges 時，打開編輯會壞掉
  r.values ||= {}; r.ranges ||= {}; if (!Array.isArray(r.extras)) r.extras = [];
  // v593 存的時候用：原本有哪些數值、哪些範圍（表單上沒有的項目照原樣保留；原本沒有範圍、畫面上帶的是預設範圍的不存進報告）
  const origDate = r.date;
  const origV = id ? { ...r.values } : {}, origR = id ? { ...r.ranges } : {}, origU = id ? { ...(r.units || {}) } : {};
  if (!id && q.get('visit')) { r.visitId = q.get('visit'); if (/^\d{4}-\d\d-\d\d$/.test(q.get('date') || '')) r.date = q.get('date'); const v0 = await dbGet('events', r.visitId); if (v0?.clinic) r.clinic = v0.clinic; }   // v543 從看診紀錄新增；v621 醫院一起帶入（原本空白，搜尋醫院找不到這份報告）
  const ctx = await loadCat(r.catId);
  if (!ctx) return (location.hash = '#/');
  const items = ctx.items, archive = q.get('archive') === '1';
  ocrEngine = (await dbGet('kv', 'ocrEngine').catch(() => null)) || 'p6s';
  const oldPhotos = id ? byOrder(await dbByIdx('photos', 'reportId', id)) : [];
  // v346 不再自動帶入上次的醫院（點欄位時列出輸入過的醫院給使用者挑）
  const removed = new Set(), added = [];
  let extras = (r.extras || []).map(x => ({ ...x }));
  // v224 新增報告預設「自動判斷」：辨識或填完後依內容決定類型，存檔時存成實際類型
  const selK = !id && q.get('kind') === '_custom' ? '_custom' : !id && !REPORT_KINDS.some(k => k.k === q.get('kind')) ? 'auto' : r.kind === 'other' && String(r.kindName || '').trim() ? '_custom' : (r.kind || 'blood');   // v545 有名稱的其他＝自訂
  // v538 下拉的「自訂」（_custom）存成 kind 'other'＋kindName
  const selKind = () => { const v = $('select[name=kind]').value; return v === '_custom' ? 'other' : v; };
  const formRep = () => ({ kind: selKind(),
    values: Object.fromEntries($$('.irow').map(row => [row.dataset.key, $('.val', row).value.trim()]).filter(x => x[1])),
    extras: extras.filter(x => String(x.name || '').trim()) });
  const effKind = () => { const v = selKind(); return v === 'auto' ? (guessKind(formRep())?.k || 'blood') : v; };
  const blood = () => isNumKind(effKind());   // 血液、心臟：以數值項目為主

  // v602 新增／編輯報告的項目依報告順序與套組分類（使用者：依報告順序以及依分類（CBC、生化等等））：和報告詳情頁同一套 repSecs（儀器範本的順序；辨識到別台儀器時換成那台的順序）
  const secsOf = rr => {
    const out = [], seen = new Set();
    for (const s of repSecs(rr)) { const ks = s.ents.map(e => e.k).filter(k => !k.startsWith('x:') && !seen.has(k) && items.some(i => i.key === k)); ks.forEach(k => seen.add(k)); if (ks.length) out.push({ name: s.name, keys: ks }); }
    const rest = items.filter(i => !seen.has(i.key)).map(i => i.key); if (rest.length) out.push({ name: '其他', keys: rest });
    return out;
  };
  const gSum = (name, n) => `${esc(name)}${n ? `<span class="muted small">已填 ${n}</span>` : ''}`;
  const groupsHTML = secsOf(r).map(sec => {
    const gi = sec.keys.map(k => items.find(i => i.key === k)), g = sec.name;
    const filled = gi.filter(i => r.values[i.key] != null && r.values[i.key] !== '').length;
    return `<details class="group" data-g="${esc(g)}" ${(!id && isBloodReport(r) && (g === 'CBC' || g === '生化')) || filled ? 'open' : ''}><summary>${gSum(g, filled)}</summary><div class="items">
      ${gi.map(i => {
        const rg = hasRng(r.ranges?.[i.key]) ? r.ranges[i.key] : otherUnit(r, i) ? [null, null] : [i.lo, i.hi], v = r.values[i.key] ?? '';
        const ou = otherUnit(r, i);
        return `<div class="irow ${v !== '' ? 'filled' : ''}" data-key="${esc(i.key)}" ${ou ? `data-unit="${esc(ou)}"` : ''}>
          <div class="nm"><b>${esc(i.abbr)}</b><small>${esc(i.name)}</small></div>
          ${i.qual ? `<select class="val" aria-label="${esc(i.abbr)} 結果">${['', '陰性', '陽性'].map(o => `<option value="${o}" ${o === v ? 'selected' : ''}>${o}</option>`).join('')}${v && !['陰性', '陽性'].includes(v) ? `<option selected>${esc(v)}</option>` : ''}</select>`
            : `<input class="val" type="text" ${i.snap ? 'list="snapopts"' : i.key === 'BE' ? 'inputmode="text"' : 'inputmode="decimal"'} autocomplete="off" value="${esc(v)}" aria-label="${esc(i.abbr)} 數值">`}
          <span class="unit">${esc(ou || i.unit)}</span>
          <div class="rng">參考範圍 <input class="lo" type="text" inputmode="decimal" value="${fmtNum(rg[0])}" aria-label="下限"> – <input class="hi" type="text" inputmode="decimal" value="${fmtNum(rg[1])}" aria-label="上限"></div>
        </div>`;
      }).join('')}
    </div></details>`;
  }).join('');

  // v569 其他項目改 D1（使用者選定）；v579 新增移到卡片最下面一列（③D），每筆「第 N 筆｜刪除」＋名稱／結果／說明三列
  const extrasCard = `<div id="excard">
      <div class="sethd">其他項目</div>
      <div class="card exc"><div class="rents" id="exlist"></div>${foldAddHTML('新增其他項目', 'exadd')}</div>
      <details class="card expick"><summary class="muted small">常見 PCR／快篩項目</summary>
        <div class="chips">${PATHOGENS.filter(p => !p.item).map(p => `<button type="button" class="chipbtn" data-pn="${esc(p.name)}">${esc(p.name)}</button>`).join('')}</div></details>
    </div>
    <datalist id="pathlist">${PATHOGENS.map(p => `<option value="${esc(p.name)}">`).join('')}</datalist>
    <datalist id="resopts"><option value="陰性"><option value="陽性"><option value="弱陽性"><option value="正常"><option value="異常"></datalist>`;

  const ACCEPT = 'image/*,video/*,application/pdf,.pdf,.txt,.csv,text/plain,text/csv';
  const orow = (icon, t, attrs = '') => `<button type="button" class="orow" ${attrs}>${ic(icon)}<span><b>${t}</b></span>${ic('chev', 'ochev')}</button>`;
  const autoTtl0 = id ? repName({ ...r, title: '' }) : '';
  // v568 新增和編輯同一張基本資料卡片（reports.js repHeadHTML）；新增時第一步先選類型和檔案來源，選完檔案再問要辨識還是只儲存（使用者要求）
  const pick3 = ocrPickHTML({ cls: 'pick', files: ACCEPT, video: repVideo(new URLSearchParams(location.hash.split('?')[1] || '').get('kind') || 'auto') });
  render(`<form id="f" class="rform">
    <section id="step1" ${id ? 'hidden' : ''}>
      <div id="draftbar"></div>
      <div class="card k1card" id="k1slot"></div>
      <div class="sethd">原始報告</div>
      <div class="ipane autopane"><div class="btn3 pickrow">${pick3}</div></div>
      <div id="prog" hidden></div>
      <div class="sethd" id="othd">其他新增方式</div>
      <div class="olist">
        ${orow('paste', '貼上報告文字', 'data-other="paste"')}
        <div class="opane" data-pane="paste" hidden>
          <textarea id="pastetxt" placeholder="在這裡貼上報告文字" autocomplete="off"></textarea>
          <div class="two"><button type="button" class="btn" id="pasteclip">從剪貼簿貼上</button><button type="button" class="btn primary" id="pastego">辨識文字</button></div>
        </div>
        ${orow('wand', 'iPhone 捷徑', 'data-other="sc"')}
        <div class="opane" data-pane="sc" hidden>
          <div class="two"><a class="btn" id="runsc" href="shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}">${ic('photo')}① 選擇照片</a><button type="button" class="btn primary" id="pastenow">${ic('download')}② 匯入結果</button></div>
          <button type="button" class="btn tint block" id="scset" style="margin-top:10px">${ic('gear')}捷徑設定</button>
        </div>
        ${orow('pencil', '手動輸入', 'data-other="manual"')}
      </div>
      ${id ? '<div class="savebar nextbar"><button type="button" class="btn primary" id="tonext">返回報告內容 ›</button></div>' : ''}
    </section>
    <section id="step2" ${id ? '' : 'hidden'}>
      <div class="sethd flact"><span>${id ? '報告內容' : '確認結果'}</span><button type="button" class="flbtn" id="toimp">＋ 繼續匯入</button></div>
      <div id="summary" hidden>
        <div class="sumhead">${ic('check')}<span id="sTitle">辨識完成</span></div>
        <div class="w" id="sEng" hidden>這次改用舊版辨識，準確度較低，所有讀到的數值都列在待核對，請逐項對照報告。</div>
        <div class="sumstats"><div><b id="sN">0</b><small>辨識項目</small></div><div><b id="sW">0</b><small>待核對</small></div><div><b id="sA">0</b><small>附件</small></div></div>
      </div>
      <div id="review"></div>
      <div id="status" class="note" hidden></div>
      ${repHeadHTML({ sel: selK, date: r.date, time: r.time || '', kindName: r.kindName || '', title: id ? repName(r) : (r.title || ''), ph: autoTtl0, clinic: r.clinic, note: r.note }, { auto: !id })}
      <div class="card"><h3>原始報告</h3><div class="photos media repph" id="phs"></div></div>
      <div id="exTop"></div>
      <div id="numsec">
        <label class="check"><input type="checkbox" id="onlyFilled"> 只顯示已填的項目</label>
        <label class="check"><input type="checkbox" id="showR"> 顯示／修改這份報告的參考範圍</label>
        <button type="button" class="btn block tint" id="shownum">顯示數值項目</button>
        <div id="groups">${groupsHTML}</div>
        <datalist id="snapopts"><option value="Normal"><option value="Abnormal"></datalist>
      </div>
      <div id="exBottom">${extrasCard}</div>
      ${id ? delBtnHTML('刪除這份報告', 'id="del"') : ''}
      <div class="savebar"><div class="sbbtns"><button type="button" class="btn" data-cancel>取消</button><button class="btn primary" id="savebtn">儲存</button></div></div>
    </section>
  </form>`, { title: id ? '補上數值' : '新增檢查報告', back: id ? `#/report/${id}` : r.visitId ? visitRet(r.visitId) : catURL(r.catId) });
  // 類型欄位：第一步放在最上面，第二步放回基本資料卡片（同一個欄位搬過去，選的值不會變）
  const kindF = $('#kindf'), kindHome = () => $('#knrow');
  const placeKind = n => { if (n === 1) $('#k1slot').append(kindF); else kindHome().before(kindF); };
  placeKind(id ? 2 : 1);
  wireTimeField($('#f'));

  // 血液檢查：數值項目在前、其他項目在後；其他類型：其他項目在前
  const placeExtras = () => {
    const card = $('#excard'), k = effKind(), has = !!$('#groups .irow.filled');
    (blood() ? $('#exBottom') : $('#exTop')).appendChild(card);
    $('#numsec').classList.toggle('dim', !blood() && !has && !shownum);
    // v568 影像檢查等沒有內建項目的類型：不顯示數值項目（已經有數值時照樣顯示）；常見 PCR 只在傳染病、自動判斷、其他顯示
    $('#numsec').hidden = !kindHasItems(k) && !has;
    $('.expick', card).hidden = !['pcr', 'other'].includes(k) && selKind() !== 'auto';
    const ocrOk = kindHasItems(k);
    $$('[data-other=paste], [data-other=sc]').forEach(b => { b.hidden = !ocrOk; if (!ocrOk) { b.classList.remove('on'); $(`.opane[data-pane=${b.dataset.other}]`).hidden = true; } });
  };
  const exRow = (x, i) => exEntHTML(x, `exent${x.auto ? ' auto' : ''}" data-i="${i}`);
  const drawExtras = () => {
    $('#exlist').innerHTML = extras.map(exRow).join(''); rentSync($('#exlist'));
    $$('#exlist .exent').forEach(row => {
      const x = extras[+row.dataset.i];
      row.querySelector('.exn').oninput = e => { x.name = e.target.value; x.auto = false; row.classList.remove('auto'); };
      row.querySelector('.exn').onchange = () => toBuiltin(x);
      row.querySelector('.exr').oninput = e => { x.result = e.target.value; x.auto = false; row.classList.remove('auto'); paintRes(row, x); };
      row.querySelector('.exd').oninput = e => { x.detail = e.target.value; };
      row.querySelector('.rent-del').onclick = async () => { const x = extras[+row.dataset.i]; if ((x.name || x.result || x.detail) && !await askConfirm('刪除這個其他項目？', { ok: '刪除', danger: true })) return; extras.splice(+row.dataset.i, 1); drawExtras(); saveDraft(); };
      paintRes(row, x);
    });
    try { updGuess(); } catch {}   // 第一次畫的時候 updGuess 還沒定義
  };
  // v602 其他項目選了 App 內建就有的項目（心臟病指標 proBNP、貓愛滋 FIV、或打了內建項目的縮寫）：移到內建那一列，才有參考範圍、比上次、趨勢圖（使用者：要）
  const builtinOf = name => {
    const n = String(name || '').trim(); if (!n) return null;
    const pg = PATHOGENS.find(p => p.item && p.name === n), U = n.toUpperCase();
    const it = pg ? itemOf(pg.item) : items.find(i => i.abbr.toUpperCase() === U || i.name === n || (ALIASES[i.key] || []).includes(U));
    return it && rowOf(it.key) ? it : null;
  };
  const toBuiltin = x => {
    const it = builtinOf(x.name); if (!it) return;
    const row = rowOf(it.key), inp = $('.val', row), old = inp.value.trim(), res = String(x.result || '').trim();
    if (old && res && old !== res) return toast(`${it.abbr} 已經有結果（${old}），這一筆留在其他項目`);
    extras.splice(extras.indexOf(x), 1); drawExtras();
    if (res) { inp.value = it.snap ? (res === '陰性' ? 'Normal' : res === '陽性' ? 'Abnormal' : res) : res; inp.dispatchEvent(new Event('input', { bubbles: true })); row.classList.add('filled'); }
    const lo = String(x.detail || '').match(/(-?[\d.]+)\s*[–~-]\s*(-?[\d.]+)/); if (lo) { $('.lo', row).value = lo[1]; $('.hi', row).value = lo[2]; }
    const d = row.closest('details'); d.hidden = false; d.open = true;
    if (!res) row.classList.add('pin');   // v605 還沒有結果：只顯示已填的時候這一列照樣看得到（原本會把「只顯示已填的」整個關掉，所有分類都跑出來）
    window._formDirty = true;
    toast(`已移到「${d.dataset.g}」的 ${it.abbr}`);
    row.scrollIntoView({ block: 'center' }); if (!res) inp.focus();
  };
  const paintRes = (row, x) => row.querySelector('.exr').classList.toggle('pos', !!flagOf(x.result));
  const addExtra = (x, focus) => {
    const i = extras.findIndex(e => e.name === x.name && x.name);
    if (i >= 0) Object.assign(extras[i], x); else extras.push(x);
    drawExtras();
    if (focus) $$('#exlist .exent').pop()?.querySelector(x.name ? '.exr' : '.exn').focus();
  };
  $('#exadd').onclick = () => addExtra({ name: '', result: '', detail: '' }, true);
  $$('[data-pn]').forEach(b => b.onclick = () => addExtra({ name: b.dataset.pn, result: '', detail: '' }, true));   // 結果留空，不預設陰性
  let shownum = false;
  $('#shownum').onclick = () => { shownum = true; placeExtras(); };
  drawExtras(); placeExtras();
  let kindTouched = false;   // 使用者自己選過類型：草稿恢復、預設值都不能蓋掉
  let lastNum = null;
  // v345 附加類型（一份報告同時有兩種檢查）：手動選類型時顯示，自動判斷時由系統決定
  const xk = new Set(kindsOf(r).slice(1));
  const drawXk = () => drawXkBox($('#exk'), selKind(), xk);
  $('#exk').onclick = ev => { const b = ev.target.closest('[data-xk]'); if (!b) return; const k = b.dataset.xk; xk.has(k) ? xk.delete(k) : xk.add(k); window._formDirty = true; drawXk(); updGuess(); };
  drawXk();
  const updGuess = () => {
    const v = selKind(), d = $('#kinddesc');
    if (v === 'auto') {
      const g = autoKinds(formRep());
      d.innerHTML = g ? `系統判定：<b>${esc([g.main, ...g.extra].map(k => repKind({ kind: k }).label).join('＋'))}</b>（${esc(g.why)}）<button type="button" class="linkbtn" id="kindchg">更改</button>` : '辨識或填寫後，依內容自動決定類型';
      const kc = $('#kindchg'); if (kc) kc.onclick = ev => { ev.preventDefault(); g.extra.forEach(k => xk.add(k)); $('select[name=kind]').value = g.main; $('select[name=kind]').onchange(); $('select[name=kind]').focus(); };
    } else {
      // 內容裡還有沒選到的類型：提示可以加為附加類型
      const miss = guessKinds(formRep()).filter(k => k !== v && !xk.has(k));
      d.innerHTML = (miss.length ? `<span class="xkhint">內容也有「${esc(miss.map(k => repKind({ kind: k }).label).join('、'))}」<button type="button" class="linkbtn" id="xkadd">加為其他檢查項目</button></span>` : '');
      const xa = $('#xkadd'); if (xa) xa.onclick = ev => { ev.preventDefault(); miss.forEach(k => xk.add(k)); window._formDirty = true; drawXk(); updGuess(); };
    }
    const n = blood(); if (n !== lastNum) { lastNum = n; placeExtras(); }
  };
  const onKind = () => { const cu = $('select[name=kind]').value === '_custom'; $('#knrow').hidden = !cu; repTitleHist($('#f'), selKind()); camVideo($('#app'), repVideo(selKind())); drawXk(); placeExtras(); lastNum = null; updGuess(); };
  camVideo($('#app'), repVideo(selKind()));   // v568 紙本報告只拍照、影像可以錄影
  $('#f').addEventListener('input', updGuess); $('#f').addEventListener('change', ev => { if (ev.target.name !== 'kind') updGuess(); });
  $('select[name=kind]').onchange = () => {
    kindTouched = true; onKind();
    if (!id) {   // 新增報告：類型放進網址（不觸發換頁），App 被系統關掉、重新載入後仍是這個類型
      const [path, qs] = location.hash.split('?'), u = new URLSearchParams(qs || '');
      u.set('kind', $('select[name=kind]').value); u.set('km', '1'); u.delete('draft');   // km：自己選的（辨識完不會被換掉）
      try { history.replaceState(history.state, '', path + '?' + u); } catch {}
    }
    saveDraft();
  };

  // 兩個步驟：匯入 → 確認結果。只是切換顯示，已填的資料都留著
  // v538 返回（左上角、左邊緣滑動）在不是起始步驟時先回到起始步驟（新增＝匯入、編輯＝確認結果），不離開這頁（使用者回報）
  const baseStep = id ? 2 : 1; let curStep = baseStep;
  const stepBack = ev => { if (ev) { ev.preventDefault(); ev.stopPropagation(); } goStep(baseStep); };
  const goStep = n => {
    const same = curStep === n && !$('#step' + n).hidden; $('#step1').hidden = n !== 1; $('#step2').hidden = n !== 2; placeKind(n);
    curStep = n; const bk = $('#back'); if (bk) bk.onclick = n !== baseStep ? stepBack : null;
    if (!same) window.scrollTo(0, 0);
  };
  const onStepBack = ev => {
    if (!$('#f.rform')) return document.removeEventListener('click', onStepBack, true);
    if (curStep === baseStep || !ev.target.closest('#back')) return;
    ev.stopImmediatePropagation(); window._goBack = null; stepBack(ev);
  };
  document.addEventListener('click', onStepBack, true);
  $('#toimp').onclick = () => goStep(1);
  if ($('#tonext')) $('#tonext').onclick = () => goStep(2);
  if (id) $('#del').onclick = async () => {
    if (!await delReportFlow(r)) return;
    toast('已刪除');
    { // 上一頁是這份報告的詳情：回到詳情的來源（例如日曆，v217），沒有來源就回報告列表
      const list = catURL(r.catId, { tab: 'reports', view: 'list' }), b = backTo(list, id);
      const fm = /view=paged/.test(b) ? new URLSearchParams(b.split('?')[1] || '').get('from') : null;
      goReplace(!/view=paged/.test(b) ? b : fm && /^#\/(cal|cat\/|rec\?sec=(daily|visits|all|abn|vaccines|procs)|event\/)/.test(fm) ? fm : list); }
  };
  $('#scset').onclick = openShortcutHelp;
  $$('[data-other]').forEach(b => b.onclick = () => {
    if (b.dataset.other === 'manual') { shownum = true; placeExtras(); return goStep(2); }
    const k = b.dataset.other, p = $(`.opane[data-pane=${k}]`); p.hidden = !p.hidden;
    b.classList.toggle('on', !p.hidden);
    $$('.opane').forEach(o => { if (o !== p) { o.hidden = true; $(`[data-other=${o.dataset.pane}]`).classList.remove('on'); } });
    if (!p.hidden && k === 'paste') $('#pastetxt').focus();
  });

  const phs = $('#phs'), status = $('#status'), prog = $('#prog');
  const setStatus = (html, cls = '') => { status.hidden = !html; status.className = 'note ' + cls; status.innerHTML = html; };
  const setProg = (html, cls = '') => { prog.hidden = !html; prog.className = 'note ' + cls; prog.innerHTML = html; };
  // 辨識進度（v195）：只顯示真的知道的：目前步驟、第幾張；有百分比（下載模型、Tesseract）才畫進度，沒有就顯示不確定的流動條，不用時間假裝前進
  const P = { on: false, timer: 0 };
  const progTick = () => {
    if (!P.on || !prog.firstChild) return;
    $('.pmsg', prog).textContent = P.msg;
    $('.pstep', prog).textContent = P.n > 1 ? `第 ${P.i + 1} / ${P.n} 個檔案` : '';
    const s = Math.round((Date.now() - P.t0) / 1000);
    $('.ptime', prog).textContent = s < 3 ? '' : s < 60 ? `${s} 秒` : `${Math.floor(s / 60)} 分 ${s % 60} 秒`;
    const bar = $('.pbar', prog);
    bar.classList.toggle('ind', P.pct == null);
    $('i', bar).style.width = P.pct == null ? '' : (P.pct * 100).toFixed(1) + '%';
  };
  const progStart = n => {
    Object.assign(P, { on: true, i: 0, n, pct: null, t0: Date.now(), msg: '準備中…' });
    prog.hidden = false; prog.className = 'ocrprog';
    prog.innerHTML = `<div class="prow"><span class="spin" aria-hidden="true"></span><b class="pmsg"></b><span class="ptime"></span></div>
      <div class="pbar ind"><i></i></div><div class="pstep"></div>
      <small>辨識時請停留在這個畫面。切換到其他 App 會暫停；如果 App 意外中斷，重新開啟時可選擇以省記憶體模式繼續辨識。</small>`;
    clearInterval(P.timer); P.timer = setInterval(progTick, 1000); progTick();
    prog.scrollIntoView({ block: 'nearest' });
  };
  const progFile = i => { Object.assign(P, { i, pct: null, msg: '準備中…' }); progTick(); };
  const progMsg = (msg, pct) => {
    const m = pct == null && /辨識文字中… (\d+)%/.exec(msg);   // Tesseract 有百分比
    P.pct = pct != null && isFinite(pct) ? Math.max(0, Math.min(1, pct)) : m ? m[1] / 100 : null;
    P.msg = msg.replace(/…\s*\d+%$/, '…'); progTick();
    // v598 記下正在做哪一步：App 辨識中被系統關掉，下次打開時看得到停在哪裡（數字變化不重寫，避免一直寫入）
    if (runRec) { const st = `第 ${P.i + 1}/${P.n} 個檔案：${P.msg}`, k = st.replace(/[\d.]+/g, '#');
      if (k !== runRec.k) { runRec.k = k; runRec.stage = st; lsSet(OCR_RUN, JSON.stringify(runRec)); } }
  };
  let runRec = null;
  const progEnd = () => { P.on = false; clearInterval(P.timer); prog.hidden = true; prog.innerHTML = ''; };
  // 辨識時螢幕不自動鎖定（鎖定＝ app 進背景，iOS 會暫停甚至關掉 app）
  let wakeLock = null;
  const keepAwake = async on => {
    try {
      if (!on) { const w = wakeLock; wakeLock = null; await w?.release(); return; }
      if (!wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    } catch (e) { wakeLock = null; }
  };
  let ord = null;   // 拖曳調整過的順序（id 陣列）；沒調整過就是「原本的＋新加的」
  const attList = () => {
    const l = oldPhotos.filter(p => !removed.has(p.id)).concat(added);
    return ord ? l.map((p, k) => [p, ord.includes(p.id) ? ord.indexOf(p.id) : 1e6 + k]).sort((a, b) => a[1] - b[1]).map(x => x[0]) : l;
  };
  const editedOld = new Set();   // 在檢視器裡編輯過的舊照片
  const drawPhotos = () => {
    const list = attList();
    phs.innerHTML = list.map(p => attThumb(p, true)).join('') + camTile(repVideo(selKind()), 'class="pick2"') + fileTile('class="pick2"', ACCEPT);   // v568 和編輯報告一樣，附件後面直接加
    $('#sA').textContent = list.length;
    $$('.ph[data-id]', phs).forEach(el => {
      const p = list.find(x => x.id === el.dataset.id);
      const drop = x => { if (oldPhotos.includes(x)) removed.add(x.id); else added.splice(added.indexOf(x), 1); };
      // 檢視器裡可以編輯（裁切、旋轉、放大縮小）或刪除；按「儲存」才寫進資料庫
      const edit = { save: (x, blob) => { x.blob = blob; x.rev = Date.now(); if (oldPhotos.includes(x)) editedOld.add(x.id); }, del: x => drop(x), done: () => { drawPhotos(); saveDraft(); } };
      el.addEventListener('click', e => { if (!e.target.closest('.rm')) openAttachment(p, list, edit); });
      el.querySelector('.rm').onclick = () => { drop(p); drawPhotos(); saveDraft(); };
    });
  };
  drawPhotos();
  enableReorder(phs, ids => {
    ord = ids;
    added.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));   // 草稿只存新加的，順序也跟著
    drawPhotos(); saveDraft();
  });

  /* ---------- 辨識結果：摘要＋待核對 ---------- */
  const rowOf = k => $(`.irow[data-key="${CSS.escape(k)}"]`);
  const itemOf = k => items.find(i => i.key === k);
  const review = new Map();          // key → { type: 'conflict' | 'sug' | 'suspect' | 'check', ... }
  const foundKeys = new Set();
  let pages = 0, srcName = '', dateNeedsCheck = false, partialOcr = false, failOcr = false;
  // v602 辨識到的儀器（ProCyte、Catalyst、Vcheck、HM5…）：項目換成那台的順序；報告文字只留在記憶體，存的只有儀器代號 r.tpl
  let tplTxt = '';
  const sniffTpl = text => { tplTxt += '\n' + (text || ''); const t = tplFromText(tplTxt); if (t) r.tpl = t; };
  const regroup = () => {
    const box = $('#groups'); if (!box) return;
    for (const sec of secsOf(r)) {
      let d = [...box.children].find(x => x.dataset.g === sec.name);
      if (!d) { d = document.createElement('details'); d.className = 'group'; d.dataset.g = sec.name; d.innerHTML = '<summary></summary><div class="items"></div>'; }
      const it = $('.items', d); sec.keys.forEach(k => { const row = rowOf(k); if (row) it.appendChild(row); });
      box.appendChild(d);
    }
    [...box.children].forEach(d => { if (!$('.irow', d)) return d.remove(); const n = $$('.irow.filled', d).length; $('summary', d).innerHTML = gSum(d.dataset.g, n); if (n) d.open = true; });
  };
  const RANK = { conflict: 5, unit: 4, sug: 3, suspect: 2, check: 1 };
  const addReview = (k, x) => {
    if (!rowOf(k)) return;
    const cur = review.get(k);
    if (cur && RANK[cur.type] > RANK[x.type]) return;
    review.set(k, x); rowOf(k).classList.add('warn');
  };
  const doneReview = k => { review.delete(k); rowOf(k)?.classList.remove('warn'); drawReview(); saveDraft(); };
  const drawReview = () => {
    $('#sN').textContent = foundKeys.size; $('#sW').textContent = review.size;
    $('#summary').hidden = !pages;
    $('#sEng').hidden = !/改用舊版/.test(srcName);
    // v213 改用舊版辨識、或內容像 PCR（讀不完整）：標成「部分辨識」黃色，不顯示成「完成」
    $('#summary').classList.toggle('partial', partialOcr || failOcr);
    $('#summary .sumhead .ic')?.replaceWith(document.createRange().createContextualFragment(ic(partialOcr || failOcr ? 'warn' : 'check')));
    // v593 自查：辨識全部失敗（例如沒有網路下載不到辨識元件）時原本寫「辨識完成 · OCR」，和下面的失敗訊息矛盾
    $('#sTitle').textContent = failOcr ? '沒有辨識成功，檔案已附上' : pages ? `${partialOcr ? '部分辨識，請逐項核對' : '辨識完成'} · ${srcName}${pages > 1 ? `（${pages} 次匯入）` : ''}` : '';
    const list = [...review.entries()].filter(([k]) => rowOf(k));
    const anySug = list.some(([, x]) => x.type === 'sug' || x.type === 'conflict');
    $('#review').innerHTML = !list.length ? '' : `<div class="rvhead"><span>待核對 ${list.length} 項</span>${anySug ? '<button type="button" class="linkbtn" data-rvall>全部套用建議</button>' : ''}</div>
      <div class="rvlist">${list.map(([k, x]) => {
        const it = itemOf(k), row = rowOf(k), cur = $('.val', row).value, lo = $('.lo', row).value, hi = $('.hi', row).value;
        let msg = '', act = '';
        if (x.type === 'conflict') { msg = `另一次匯入讀到 ${esc(x.nv)}，目前保留 ${esc(x.old)}${x.touched ? '（已修改）' : ''}`; act = `<button type="button" class="btn sm tint" data-rv="use">改用 ${esc(x.nv)}</button>`; }
        else if (x.type === 'sug') {
          msg = '可能少了小數點：' + [x.value ? `數值 ${esc(cur)} → ${esc(x.value)}` : '', x.range ? `範圍 ${esc(lo)}–${esc(hi)} → ${fmtNum(x.range[0])}–${fmtNum(x.range[1])}` : ''].filter(Boolean).join('，');
          act = `<button type="button" class="btn sm tint" data-rv="use">套用建議</button>`;
        }
        else if (x.type === 'unit') { msg = `報告單位是 ${esc(x.unit)}，平常是 ${esc(it.unit)}，數值不能直接比較。存檔時會記下這個單位，這次不放進趨勢圖。`; act = `<button type="button" class="btn sm tint" data-rv="sameunit">單位相同</button>`; }
        else if (x.type === 'suspect') msg = '數值或參考範圍和常見值差很多，可能對錯列或單位不同';
        else msg = x.low ? '這一格辨識信心較低，請對照原始報告' : '照片辨識結果，請對照原始報告';
        return `<div class="rvrow" data-k="${esc(k)}">
          <div class="rvt"><b>${esc(it.abbr)}</b><small>${esc(it.name)}${it.unit ? ' · ' + esc(it.unit) : ''}</small><span class="rvv">${esc(cur)}</span></div>
          <div class="rvmsg">${msg}</div>
          <div class="rvact">${act}<button type="button" class="btn sm tint" data-rv="ok">確認無誤</button><button type="button" class="btn sm tint" data-rv="edit">修改</button></div>
        </div>`;
      }).join('')}</div>`;
    $$('#review [data-rv]').forEach(b => b.onclick = () => {
      const k = b.closest('.rvrow').dataset.k, x = review.get(k), row = rowOf(k);
      if (b.dataset.rv === 'use') applyFix(k, x);
      if (b.dataset.rv === 'sameunit') { delete row.dataset.unit; $('.unit', row).textContent = itemOf(k).unit; }
      if (b.dataset.rv === 'edit') { $('#onlyFilled').checked = false; $('#onlyFilled').onchange({ target: $('#onlyFilled') }); row.closest('details').open = true; row.scrollIntoView({ block: 'center' }); $('.val', row).focus(); return; }
      doneReview(k);
    });
    $('[data-rvall]')?.addEventListener('click', () => { list.forEach(([k, x]) => { if (x.type === 'sug' || x.type === 'conflict') { applyFix(k, x); review.delete(k); rowOf(k).classList.remove('warn'); } }); drawReview(); saveDraft(); });
  };
  const applyFix = (k, x) => {
    const row = rowOf(k);
    if (x.type === 'conflict') { $('.val', row).value = x.nv; if (x.range) { $('.lo', row).value = fmtNum(x.range[0]); $('.hi', row).value = fmtNum(x.range[1]); } }
    if (x.type === 'sug') { if (x.value) $('.val', row).value = x.value; if (x.range) { $('.lo', row).value = fmtNum(x.range[0]); $('.hi', row).value = fmtNum(x.range[1]); } }
    row.classList.add('filled');
  };
  // 填入辨識結果：已經有不同數值（另一頁讀到的、或使用者改過的）不覆蓋，列入待核對
  const applyParsed = res => {
    const keys = [];
    Object.keys(res.values).forEach(k => {
      const row = rowOf(k);
      if (!row) return;
      const inp = $('.val', row), old = inp.value.trim(), nv = String(res.values[k]).trim();
      keys.push(k); foundKeys.add(k);
      row.closest('details').open = true;
      if (old && old !== nv) { addReview(k, { type: 'conflict', old, nv, range: res.ranges[k] || null, touched: row.dataset.touched === '1' }); return; }
      inp.value = nv;
      row.classList.add('filled');
      if (row.dataset.touched !== '1') row.classList.add('auto');
      if (res.ranges[k] && row.dataset.rtouched !== '1') { $('.lo', row).value = fmtNum(res.ranges[k][0]); $('.hi', row).value = fmtNum(res.ranges[k][1]); }
    });
    return keys;
  };
  // 小數點建議（不自動改，列入待核對）＋看起來不對的項目
  const reviewParsed = (res, extra = []) => {
    suggestDecimals(res, items).forEach(s => { if (rowOf(s.key) && $('.val', rowOf(s.key)).value.trim() === String(res.values[s.key] ?? '').trim()) addReview(s.key, { type: 'sug', value: s.value, range: s.range }); });
    suspectParsed(res, items).forEach(k => res.values[k] != null && addReview(k, { type: 'suspect' }));
    extra.forEach(k => res.values[k] != null && addReview(k, { type: 'check' }));
  };
  // 報告上的單位和平常不同（mg/dL ↔ mmol/L 等）：記下來並列入待核對
  const checkUnits = (text, res) => {
    Object.entries(detectUnits(text, res.values)).forEach(([k, unit]) => {
      const it = itemOf(k), row = rowOf(k);
      if (!it || !row || !unitDiffers(unit, it.unit) || $('.val', row).value.trim() !== String(res.values[k]).trim()) return;
      row.dataset.unit = unit; $('.unit', row).textContent = unit;
      addReview(k, { type: 'unit', unit });
    });
  };
  const setDate = (date, any) => {
    if (id) return;
    if (date) { $('input[name=date]').value = date; dateNeedsCheck = false; }
    else if (any && !foundDate) dateNeedsCheck = true;
    $('#datef').classList.toggle('warn', dateNeedsCheck); $('.dwarn').hidden = !dateNeedsCheck;
  };
  let foundDate = false;
  $('input[name=date]').addEventListener('change', () => { dateNeedsCheck = false; $('#datef').classList.remove('warn'); $('.dwarn').hidden = true; });
  // 辨識完：只顯示讀到的項目（每次都重新套用，新讀到的分類才不會被藏起來）
  const finishImport = (src, n) => {
    pages++; srcName = src;
    regroup();
    if (n) { const of = $('#onlyFilled'); of.checked = true; of.onchange({ target: of }); }
    // v429 沒有自己選過類型時，辨識完直接把類型選單切到判斷出的類型（附加類型一起帶入）
    if (!id && !kindTouched && !q.get('km')) {
      const g = autoKinds(formRep());
      if (g && LAB_KINDS().some(k => k.k === g.main)) { $('select[name=kind]').value = g.main; xk.clear(); g.extra.forEach(k => xk.add(k)); onKind(); }
    }
    drawReview(); goStep(2); saveDraft(); updGuess();
  };

  let busy = false;
  const setBusy = b => { busy = b; window.reportBusy = b; $('#savebtn').disabled = b; $$('.pick').forEach(p => p.disabled = b); };
  let pending = null;   // 還沒辨識完的照片 { files: [{ blob, name, type }], auto, tries }，存在草稿裡
  const saveNow = async () => { if (id) return; dirty = true; await flushDraft(); };
  const runImport = async (files, auto, tries = 0, low = false) => {
    if (!files.length || busy) return;
    setBusy(true);
    // v568 只儲存檔案：不換到第一步（不會先閃過匯入畫面），進度用浮動提示
    if (auto) { goStep(1); progStart(files.length); } else progToast(files.length > 1 ? `處理中 1 / ${files.length}…` : '處理中…');
    // 醫院系統匯出的 PDF（一個檔案有很多次檢驗、或門診病歷）：建議改用「匯入醫院 PDF」一次拆好
    if (auto && !id && !tries && files.some(isPdf)) {
      progMsg('檢查 PDF 格式…');
      const sn = await hospSniff(files).catch(() => ({ labs: 0, recs: 0 }));
      if (sn.labs > 1 || sn.recs) {
        progEnd(); setBusy(false);
        const k = await askChoice('這是醫院提供的 PDF', [sn.labs && `裡面有 ${sn.labs} 天的檢驗`, sn.recs && `${sn.recs} 份門診病歷`].filter(Boolean).join('、')
          + `。建議用「匯入醫院 PDF」：${[sn.labs && '每一天拆成一份報告', sn.recs && '病歷變成看診紀錄'].filter(Boolean).join('、')}，直接讀 PDF 裡的文字，不用辨識。`, [
          { k: 'hosp', label: '用匯入醫院 PDF', sub: '一次匯入全部', cls: 'primary' },
          { k: 'one', label: '照一般方式辨識', sub: '全部放進這一份報告' }]);
        if (!k) return;
        if (k === 'hosp') { hospPendingFiles = files; location.hash = `#/import?cat=${encodeURIComponent(r.catId)}`; return; }
        setBusy(true); progStart(files.length);
      }
    }
    const mode = blood() ? 'blood' : 'zh';
    let found = [], exFound = [], dateFound = null, failed = [], failedLog = [], srcEngine = '', errs = [], toPcr = false, vids = 0;
    const lowMem = low;
    keepAwake(true);
    if (!id) { progMsg('保存草稿…'); pending = { files: files.map(f => ({ blob: new Blob([f], { type: f.type || '' }), name: f.name || '', type: f.type || '' })), auto, tries }; await saveNow(); }
    if (auto) { runRec = { cat: r.catId, at: Date.now(), low }; lsSet(OCR_RUN, JSON.stringify(runRec)); }   // 辨識中：App 被系統關掉時，下次打開看得到

    try {
      for (const [fi, f] of files.entries()) {
        try {
          progFile(fi); if (!auto && files.length > 1) progToast(`處理中 ${fi + 1} / ${files.length}…`);
          const res = await processFile(f, auto, progMsg, mode, 'auto', low);
          added.push({ id: uid(), ...res.att });
          drawPhotos();
          if (res.video) vids++;
          errs.push(...(res.errs || []));
          if (res.text) {
            let pr = parseOcrText(res.text, items);
            sniffTpl(res.text);
            if (res.engine) srcEngine = res.engine;
            // 選的是血液檢查，讀出來卻像 PCR／外送報告（v210）：舊版辨識只讀英文，改用中文辨識再讀一次；
            // 數值項目多半是誤讀（「Page 1/1」→ PHOS 1），只留陰性／陽性；使用者沒自己選過類型就改成 PCR
            if (mode === 'blood' && looksPcr(res.text, pr)) {
              if (res.engine === 'tess') {
                progMsg('看起來是 PCR／外送報告，改用中文辨識…');
                const r2 = await processFile(f, true, progMsg, 'zh', 'tess', lowMem).catch(e => { errs.push(`中文辨識：${e.message}`); return null; });
                if (r2?.text) res.text = r2.text + '\n' + res.text;
              }
              pr = parseOcrText(res.text, items);
              Object.keys(pr.values).forEach(k => { if (!items.find(i => i.key === k)?.qual) delete pr.values[k]; });
              if (!kindTouched && !q.get('kind')) toPcr = true;
            }
            // 外送／PCR 報告：一列「項目 … 陰性／陽性」
            parseExtras(res.text).forEach(x => {
              if (x.item && !x.detail) { if (!pr.values[x.item]) pr.values[x.item] = x.result; return; }   // FIV、FeLV、FPV、心絲蟲放進內建項目（有 Ct 等說明的留在其他項目）
              exFound.push(x.name); addExtra(x);
            });
            (pr.extras || []).forEach(x => { exFound.push(x.name); addExtra(x); });   // v606 %RETIC、BUN/CREA
            found = found.concat(applyParsed(pr));
            reviewParsed(pr, pr.warnings);
            // 辨識信心較低的文字框裡的數值：列入待核對
            const low = (res.low || []).map(t => normalizeLine(t).replace(/\s/g, ''));
            Object.entries(pr.values).forEach(([k, v]) => {
              const re = new RegExp(`(^|[^\\d.])${String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\d.]*\\d)`);
              if (/\d/.test(v) && low.some(t => re.test(t))) addReview(k, { type: 'check', low: true });
            });
            checkUnits(res.text, pr);
            dateFound ||= pr.date;
            if (pr.date) { setDate(pr.date, true); foundDate = true; }   // 讀到日期馬上填，中途被中斷也不會遺失
          }
        } catch (err) {
          // v593 自查：辨識失敗（例如沒有網路下載不到辨識元件）時檔案原本沒有附上，訊息卻寫「檔案已附上」→ 改成照樣附上原始檔案
          if (!isVideoFile(f)) {
            let att = null;
            try { att = (await processFile(f, false, progMsg, mode, 'auto', low)).att; } catch {}
            if (!att) att = { kind: isPdf(f) ? 'pdf' : /^image\//.test(f.type || '') ? 'image' : 'file', name: f.name || '', blob: new Blob([f], { type: f.type || '' }), previews: [] };
            added.push({ id: uid(), ...att }); drawPhotos();
          }
          console.error(err); failed.push(`${f.name || '照片'}（${err.message}）`); failedLog.push(`${attLabel({ kind: /pdf/i.test(f.type || '') ? 'pdf' : /^video/.test(f.type || '') ? 'video' : 'image' }, fi)}（${err.message}）`);   // v591 錯誤紀錄不寫檔名
        }
        // v603 每個檔案做完都釋放模型（原本只有輕量辨識才放；使用者手機第 2 個檔案辨識到一半 App 被關掉，記憶體沒放掉），下一個檔案再從手機裡的快取載入
        if (auto && fi < files.length - 1) { await releaseOcr(); await new Promise(r => setTimeout(r, 300)); }
        if (pending) { pending.files.shift(); if (!pending.files.length) pending = null; await saveNow(); }
      }
    } finally { if (auto) releaseOcr(); else progToast(''); setBusy(false); progEnd(); keepAwake(false); runRec = null; lsDel(OCR_RUN); if (pending) { pending = null; saveNow(); } }
    if (vids && vids === files.length) toast('影片無法辨識，已存成附件');
    // v476 只選了影片：不能辨識，照「僅儲存原始報告」一樣直接到下一步，不顯示「辨識完成」
    if (!auto || (vids && vids === files.length)) { setStatus(failed.length ? `<div class="w">失敗：${failed.map(esc).join('、')}</div>` : auto ? '影片無法辨識，已存成附件。可手動輸入，或直接儲存原始檔案。' : ''); drawReview(); goStep(2); saveDraft(); return; }
    found = [...new Set(found)];
    exFound.forEach(n => foundKeys.add('x:' + n));
    const total = found.length + exFound.length;
    if (dateFound) foundDate = true;
    setDate(dateFound, total > 0);
    let msg = total ? '' : '找不到可辨識的內容，檔案已附上。可手動輸入，或直接儲存原始檔案。';
    if (vids) { msg += '<div>影片無法辨識，已存成附件。</div>'; toast('影片無法辨識，已存成附件'); }
    if (failed.length) msg += `<div class="w">失敗：${failed.map(esc).join('、')}。可以再選一次重新辨識。</div>`;
    if (toPcr && $('select[name=kind]').value !== 'auto') { $('select[name=kind]').value = 'pcr'; onKind(); msg += `<div>內容像${repKind({ kind: 'pcr' }).label}檢驗，類型已改成「${repKind({ kind: 'pcr' }).label}」，如有錯誤，可於上方修改。</div>`; }
    const fellBack = srcEngine === 'tess' && ocrEngine !== 'tess';
    if (failed.length || errs.length) logIssue('ocr', failed.length ? `辨識失敗：${failedLog.join('、')}` : '快速辨識引擎沒有成功，改用舊版', [...new Set(errs)].join('\n'));
    if (errs.length && fellBack) msg += `<details class="ocrerr"><summary>快速辨識引擎沒有成功，已改用舊版（點開看詳細）</summary><div class="muted small">${[...new Set(errs)].map(esc).join('<br>')}</div><div class="muted small">回報問題時請截圖這段。</div></details>`;
    if (fellBack || srcEngine === 'tess') { partialOcr = true; found.forEach(k => addReview(k, { type: 'check' })); }
    setStatus(msg);
    failOcr = !srcEngine && failed.length > 0 && !found.length && !exFound.length && !foundKeys.size;
    finishImport((srcEngine === 'tess' && ocrEngine !== 'tess' ? 'Tesseract（改用舊版）' : { p6s: 'PaddleOCR', p6t: 'PaddleOCR（快速）', tess: 'Tesseract' }[srcEngine] || 'OCR') + (low === 'lite' ? ' · 輕量辨識' : low ? ' · 省記憶體模式' : ''), found.length);
  };
  // v568 選完檔案再問：自動辨識或僅儲存（只有影片時不能辨識，直接儲存）
  const onPick = async e => {
    const files = [...e.target.files]; e.target.value = '';
    if (!files.length) return;
    const vidOnly = files.every(f => /^video\//.test(f.type || ''));
    let auto = false;
    if (!vidOnly) {
      const hasItems = kindHasItems(effKind());
      const k = await askChoice(`已選 ${files.length} 個檔案`, '', [
        { k: 'ocr', label: '自動辨識（OCR）', cls: hasItems ? 'primary' : '' },
        { k: 'save', label: '僅儲存原始檔案', cls: hasItems ? '' : 'primary' }]);
      if (!k) return;
      auto = k === 'ocr';
    }
    runImport(files, auto);
  };
  $$('.pick').forEach(inp => inp.onchange = onPick);
  phs.addEventListener('change', e => { if (e.target.classList.contains('pick2')) onPick(e); });
  // 貼上的文字（iPhone 原況文字）：先用「一格一行」規則，再用一般規則補沒抓到的項目
  $('#pasteclip').onclick = async () => {
    try { const t = await navigator.clipboard.readText(), ta = $('#pastetxt'); ta.value = ta.value.trim() ? ta.value + '\n' + t : t; }
    catch { alert('無法讀取剪貼簿，請在文字框長按選「貼上」。'); }
  };
  // 捷徑辨識完放在剪貼簿：一鍵貼上並辨識
  let pasteSrc = '貼上文字';
  $('#pastenow').onclick = async () => {
    let t = '';
    try { t = await navigator.clipboard.readText(); }
    catch { return alert('無法讀取剪貼簿。請到下方「其他方式 → 貼上報告文字」，長按文字框選「貼上」。'); }
    if (!t.trim()) return alert('剪貼簿是空的。請先按「① 選擇照片」用捷徑辨識，完成後再回來按「② 匯入結果」。');
    if (t === lastPasted) return alert('這批文字剛剛已經匯入過了。\n要匯入新的照片，請先按「① 選擇照片」重新跑一次捷徑。');
    $('#pastetxt').value = t;
    pasteSrc = 'iPhone 捷徑';
    $('#pastego').click();
  };
  // 從捷徑回到 app 時，提醒按②；離開時先存草稿
  const onVis = () => {
    if (!$('#pastenow')) return;
    if (document.visibilityState === 'visible' && busy) keepAwake(true);
    if (document.visibilityState === 'hidden') { flushDraft(); return; }
    const b = $('#pastenow'); b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse');
  };
  document.onvisibilitychange = onVis;   // 用屬性指定，重複進入表單也只會有一個
  let lastPasted = '';
  $('#pastego').onclick = () => {
    const text = $('#pastetxt').value, src = pasteSrc; pasteSrc = '貼上文字';
    if (!text.trim()) return alert('請先貼上報告文字');
    const res = parseReportText(text, items);
    const exFound = [];
    parseExtras(text).forEach(x => {
      if (x.item && !x.detail) { if (!res.values[x.item]) res.values[x.item] = x.result; return; }
      exFound.push(x.name); addExtra(x);
    });
    lastPasted = text;
    const found = applyParsed(res), date = findDate(text);
    sniffTpl(text);
    reviewParsed(res);
    checkUnits(text, res);
    exFound.forEach(n => foundKeys.add('x:' + n));
    const total = found.length + exFound.length;
    if (!total) return setProg('找不到可辨識的項目，請確認是報告上的文字。');
    setProg('');
    if (date) foundDate = true;
    setDate(date, true);
    setStatus('');
    $('#pastetxt').value = '';   // 貼上的文字含飼主個資，用完就清掉、不保存
    toast(`已填入 ${total} 項`);
    finishImport(src, found.length);
  };
  $('#showR').onchange = e => $('#groups').classList.toggle('show-ranges', e.target.checked);
  $('#onlyFilled').onchange = e => {
    $('#groups').classList.toggle('only-filled', e.target.checked);
    // v605 取消「只顯示已填的」時，沒填的分類收起來（原本全部展開：使用者：為什麼其他沒有數值的項目都跑出來了）
    $$('#groups details').forEach(d => { const has = !!d.querySelector('.irow.filled, .irow.pin'); d.hidden = e.target.checked && !has; d.open = e.target.checked || has; });
  };
  $$('.irow .val').forEach(inp => inp.oninput = inp.onchange = () => {
    const row = inp.closest('.irow');
    row.dataset.touched = '1';
    row.classList.toggle('filled', inp.value.trim() !== ''); row.classList.remove('auto');
    if (review.has(row.dataset.key)) doneReview(row.dataset.key);
  });
  $$('.irow .lo, .irow .hi').forEach(inp => inp.addEventListener('input', () => { inp.closest('.irow').dataset.rtouched = '1'; }));

  /* ---------- 草稿：新增報告時自動保存，切到捷徑或 app 被重新載入也能接著做 ---------- */
  let dirty = false, draftTimer = 0;
  const collectDraft = () => ({
    catId: r.catId, id: r.id, at: Date.now(),
    kind: $('select[name=kind]').value, kindName: $('input[name=kindName]').value, time: $('input[name=time]').value, date: $('input[name=date]').value, clinic: $('input[name=rep_lab]').value,
    title: $('input[name=title]').value, note: $('textarea[name=note]').value,
    rows: $$('.irow').filter(row => $('.val', row).value.trim() || row.dataset.rtouched).map(row => ({
      k: row.dataset.key, v: $('.val', row).value, lo: $('.lo', row).value, hi: $('.hi', row).value,
      auto: row.classList.contains('auto'), touched: row.dataset.touched || '', rtouched: row.dataset.rtouched || '', unit: row.dataset.unit || '' })),
    extras: extras.map(x => ({ ...x })), added: added.map(p => ({ ...p })),
    review: [...review.entries()], foundKeys: [...foundKeys], pages, srcName, dateNeedsCheck, foundDate, shownum, pending, tpl: r.tpl || null,
  });
  const flushDraft = async () => {
    clearTimeout(draftTimer);
    if (id || !dirty || !$('#f.rform')) return true;
    await freshP;   // 從草稿恢復的附件要先另存成新的，才能再寫回草稿
    try { await tx('kv', 'readwrite', t => t.objectStore('kv').put(collectDraft(), 'draft'), { quiet: true }); return true; } catch (e) { console.error(e); return false; }   // v217 回傳是否存成功（更新前要確認）
  };
  const saveDraft = () => { if (id) return; dirty = true; clearTimeout(draftTimer); draftTimer = setTimeout(flushDraft, 700); };
  window.flushDraft = flushDraft;
  // v215 使用者自己按「取消」或左上角返回＝不要這份報告：清掉草稿，不再出現「有一份尚未完成的報告」。
  // 已經有附件或填了數值時先確認，避免誤按丟掉辨識結果（App 被系統關掉時草稿照樣保留）
  let leaving = false;
  if (!id) $('#f')._ownLeave = true;
  const onLeave = async ev => {
    if (id || leaving || !$('#f.rform')) return;
    const t = ev.target.closest('[data-cancel], #back');
    if (!t) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const has = added.length || extras.length || $$('.irow').some(row => $('.val', row).value.trim());
    if (has) { const k = await askLeave(); if (!k) return; if (k === 'save') return $('#savebtn')?.click(); }   // v624 可以直接儲存
    leaving = true; dirty = false; clearTimeout(draftTimer); pending = null;
    document.removeEventListener('click', onLeave, true);
    await clearDraft(); lsDel(OCR_RUN);
    const b = $('#back'), h = b && !b.hidden && (b.getAttribute('href') || b.dataset.lkh);
    if (h) location.hash = h; else history.back();
  };
  document.addEventListener('click', onLeave, true);
  window.addEventListener('hashchange', () => { if (!$('#f.rform')) document.removeEventListener('click', onLeave, true); });
  $('#f').addEventListener('input', e => { if (e.target.id !== 'pastetxt') saveDraft(); });
  $('#f').addEventListener('change', e => { if (!e.target.classList.contains('pick') && e.target.id !== 'pastetxt') saveDraft(); });
  let freshP = Promise.resolve();
  const restoreDraft = async (d, crashed = false) => {
    const stage = crashed && crashed.stage ? String(crashed.stage) : '';
    if (crashed) logIssue('ocr', `辨識中 App 被關掉${stage ? `（停在 ${stage}）` : ''}`, `${crashed.low === 'lite' ? '輕量辨識' : crashed.low ? '省記憶體模式' : '一般辨識'}`);
    // 草稿裡的附件是從資料庫讀出來的：先另存一份新的（見 db.js freshBlobs），之後自動存草稿、正式儲存都不會弄壞照片
    freshP = (async () => {
      for (const p of d.added || []) { p.blob = await freshBlobs(p.blob); if (p.previews) p.previews = await freshBlobs(p.previews); }
      for (const x of d.pending?.files || []) x.blob = await freshBlobs(x.blob);
    })();
    await freshP;
    if (!kindTouched && !q.get('kind') && (d.kind === '_custom' || REPORT_KINDS.some(k => k.k === d.kind))) $('select[name=kind]').value = d.kind;
    if (d.kindName) $('input[name=kindName]').value = d.kindName;
    if (d.imgType && !d.title) d.title = d.imgType;
    $('input[name=time]').value = d.time || ''; $('input[name=time]').dispatchEvent(new Event('input'));
    onKind();
    $('input[name=date]').value = d.date || r.date; $('input[name=rep_lab]').value = d.clinic || '';
    $('input[name=title]').value = d.title || ''; $('textarea[name=note]').value = d.note || '';
    (d.rows || []).forEach(x => {
      const row = rowOf(x.k); if (!row) return;
      $('.val', row).value = x.v; $('.lo', row).value = x.lo; $('.hi', row).value = x.hi;
      row.classList.toggle('filled', !!x.v.trim()); row.classList.toggle('auto', !!x.auto);
      if (x.touched) row.dataset.touched = x.touched; if (x.rtouched) row.dataset.rtouched = x.rtouched;
      if (x.unit) { row.dataset.unit = x.unit; $('.unit', row).textContent = x.unit; }
      if (x.v.trim()) row.closest('details').open = true;
    });
    extras = d.extras || []; drawExtras();
    added.push(...(d.added || [])); drawPhotos();
    (d.review || []).forEach(([k, x]) => { if (rowOf(k)) { review.set(k, x); rowOf(k).classList.add('warn'); } });
    (d.foundKeys || []).forEach(k => foundKeys.add(k));
    pages = d.pages || 0; srcName = d.srcName || ''; foundDate = !!d.foundDate; shownum = !!d.shownum;
    if (Array.isArray(d.tpl) && d.tpl.length) { r.tpl = d.tpl; regroup(); }
    dateNeedsCheck = !!d.dateNeedsCheck; $('#datef').classList.toggle('warn', dateNeedsCheck); $('.dwarn').hidden = !dateNeedsCheck;
    r.id = d.id || r.id; dirty = true;
    placeExtras(); drawReview();
    if (pages) { const of = $('#onlyFilled'); of.checked = true; of.onchange({ target: of }); }
    goStep(2);
    const pf = d.pending?.files || [];
    if (pf.length) {
      pending = d.pending;
      const files = pf.map(x => new File([x.blob], x.name || '照片', { type: x.type || x.blob?.type || '' }));
      const why = crashed ? `上次辨識沒有完成${stage ? `（停在 ${esc(stage)}）` : ''}，app 意外中斷，可能與記憶體不足有關。` : '上次辨識沒有完成。';
      setStatus(`<div class="w">${why}還有 ${files.length} 個檔案沒有辨識，已讀到的結果都留著。</div>
        <div class="recbtns">
          ${crashed ? '' : '<button type="button" class="btn primary" id="resGo">繼續辨識</button>'}
          <button type="button" class="btn ${crashed ? 'primary' : 'tint'}" id="resLite">輕量辨識</button>
          <button type="button" class="btn tint" id="resLow">省記憶體模式</button>
          <button type="button" class="btn tint" id="resAtt">只附加檔案，不辨識</button>
        </div>
        <small class="muted">輕量辨識：用原本的辨識引擎，照片縮小一點。省記憶體模式：準確度較低，請逐項核對。</small>`);
      const go = (auto, low) => { setStatus(''); pending = null; runImport(files, auto, 1, low); };
      $('#resLow').onclick = () => go(d.pending.auto, true);
      $('#resLite').onclick = () => go(d.pending.auto, 'lite');   // v597
      $('#resGo')?.addEventListener('click', () => go(d.pending.auto, false));
      $('#resAtt').onclick = () => go(false, false);
    }
  };
  if (!id) {
    const d = await dbGet('kv', 'draft');
    let crashed = null;
    try { crashed = JSON.parse(lsGet(OCR_RUN) || 'null'); } catch {}
    if (crashed && (crashed.cat !== r.catId || Date.now() - crashed.at > 864e5)) crashed = crashed.cat === r.catId ? (lsDel(OCR_RUN), null) : null;
    if (crashed) lsDel(OCR_RUN);
    if (d && d.catId === r.catId) {
      if (q.get('draft') === '1' || crashed) restoreDraft(d, crashed || false);
      else {
        const n = (d.rows || []).filter(x => x.v.trim()).length + (d.extras || []).length, a = (d.added || []).length;
        $('#draftbar').innerHTML = `<div class="draftbar"><div><b>有一份尚未完成的報告</b><small>${esc(REPORT_KINDS.find(k => k.k === d.kind)?.label || '')}${n ? ` · ${n} 項` : ''}${a ? ` · ${a} 個附件` : ''}${d.pending?.files?.length ? ' · 辨識未完成' : ''} · 最後編輯 ${draftTime(d.at)}</small></div>
          <div class="two"><button type="button" class="btn" id="dDrop">捨棄草稿</button><button type="button" class="btn primary" id="dGo">繼續編輯</button></div></div>`;
        $('#dGo').onclick = () => { $('#draftbar').innerHTML = ''; restoreDraft(d); };
        $('#dDrop').onclick = async () => { if (!await askConfirm('捨棄這份尚未完成的報告？', { ok: '捨棄', danger: true })) return; await clearDraft(); $('#draftbar').innerHTML = ''; };
      }
    }
  }

  let saving = false;
  $('#f').onsubmit = async e => {
    e.preventDefault();
    if (busy) return alert('還在辨識中，請等辨識完成再儲存。');
    if (saving) return;
    const fd = new FormData(e.target);
    const autoT0 = id ? repName({ ...(await dbGet('reports', id) || r), title: '' }) : '';
    const kn = fd.get('kind') === '_custom' ? String(fd.get('kindName') || '').trim() : '';   // v545 只有「自訂」取名稱，「其他」直接顯示其他
    if (fd.get('kind') === '_custom' && !kn) { toast('請填寫類型名稱'); $('input[name=kindName]').focus(); return; }
    r.kind = fd.get('kind') === '_custom' ? 'other' : fd.get('kind'); if (kn) r.kindName = kn; else delete r.kindName; r.title = String(fd.get('title') || '').trim(); if (r.title && r.title === autoT0 && r.kind !== 'imaging') r.title = '';   // v430 帶入的自動名稱沒改就不另外存
    r.date = fd.get('date'); r.clinic = String(fd.get('rep_lab') || '').trim(); r.note = String(fd.get('note') || '').trim();
    r.values = {}; r.ranges = {};
    const bad = [], units = {}, shown = new Set($$('.irow').map(row => row.dataset.key));
    // v593 自查：項目清單裡沒有的數值（例如刪掉的自訂項目）原本一按儲存就被刪掉，改成照原樣保留
    Object.keys(origV).filter(k => !shown.has(k)).forEach(k => { r.values[k] = origV[k]; if (origR[k]) r.ranges[k] = origR[k]; if (origU[k]) units[k] = origU[k]; });
    $$('.irow').forEach(row => {
      const v = $('.val', row).value.trim().replace(/(\d)[,，](\d{3})(?!\d)/g, '$1$2').replace(/(\d)[,，](\d{3})(?!\d)/g, '$1$2').replace(/(\d)[,，](\d)/g, '$1.$2');   // v588 1,234 是千分位（原本變成 1.234）；2,6 才是小數點
      if (!v) return;
      if (!/^[<>≤≥]?\s*-?\d+(\.\d+)?$/.test(v) && !isQualText(v)) bad.push(row.dataset.key);
      r.values[row.dataset.key] = v;
      const rg = [numOrNull($('.lo', row).value.trim()), numOrNull($('.hi', row).value.trim())], it = items.find(i => i.key === row.dataset.key);
      // v593 自查：編輯舊報告時，原本沒有範圍、畫面上是預設範圍沒改 → 不存進報告（原本只要按儲存就把預設範圍寫進報告，「預設」標記不見、之後改預設也不會跟著變）
      const defR = it ? (otherUnit(r, it) ? [null, null] : [it.lo ?? null, it.hi ?? null]) : null;
      if (!(id && !(row.dataset.key in origR) && defR && rg[0] === defR[0] && rg[1] === defR[1])) r.ranges[row.dataset.key] = rg;
      if (row.dataset.unit) units[row.dataset.key] = row.dataset.unit;
    });
    {   // v591 建議 10：下限比上限大時先問要不要對調
      const sw = Object.keys(r.ranges).filter(k => { const [lo, hi] = r.ranges[k]; return lo != null && hi != null && lo > hi; });
      if (sw.length && await askConfirm(`${sw.map(k => (items.find(i => i.key === k) || {}).abbr || k).join('、')} 的下限比上限大，要對調嗎？`, { ok: '對調', cancel: '不用' })) sw.forEach(k => { r.ranges[k] = [r.ranges[k][1], r.ranges[k][0]]; const row = $(`.irow[data-key="${CSS.escape(k)}"]`); if (row) { $('.lo', row).value = fmtNum(r.ranges[k][0]); $('.hi', row).value = fmtNum(r.ranges[k][1]); } });
    }
    if (Object.keys(units).length) r.units = units; else delete r.units;   // 新欄位：只有單位和平常不同時才存
    r.extras = extras.map(x => ({ name: x.name.trim(), result: String(x.result || '').trim(), detail: String(x.detail || '').trim() })).filter(x => x.name);
    const hasFile = added.length || oldPhotos.length > removed.size;
    // v224 自動判斷：存成實際類型；看不出來時請使用者選。自己選的類型和內容明顯不同時先問
    if (r.kind === 'auto') {
      const g = autoKinds(r);
      if (g) { r.kind = g.main; r.extraKinds = g.extra; }
      else if (hasFile && !hasData(r)) { toast('無法判斷報告類型，請在上方手動選擇'); window.scrollTo(0, 0); $('select[name=kind]').focus(); return; }
      else r.kind = 'blood';
    } else {
      r.extraKinds = [...xk];
      if (!await askKindFix(r)) return;
      if (r.kind !== 'other') delete r.kindName; $('select[name=kind]').value = r.kind === 'other' && r.kindName ? '_custom' : r.kind; onKind(); xk.clear(); (r.extraKinds || []).forEach(k => xk.add(k)); drawXk();
    }
    if (r.extraKinds) { r.extraKinds = kindsOf(r).slice(1); if (!r.extraKinds.length) delete r.extraKinds; }
    repImgFix(r);   // v568 影像檢查的名稱＝影像種類
    r.time = String(fd.get('time') || ''); if (!r.time) delete r.time;
    if (!hasData(r) && !hasFile && !await askConfirm('沒有填任何內容，也沒有附檔，仍要儲存嗎？', { ok: '確認儲存' })) return;
    if (dateNeedsCheck && !await askConfirm(`沒有從報告讀到檢驗日期，目前是 ${fmtDate(r.date)}。\n日期正確嗎？`, { ok: '確認無誤', cancel: '取消' })) { $('input[name=date]').focus(); return; }
    if (review.size && !await askConfirm(`還有 ${review.size} 項待核對，確定要儲存嗎？`, { ok: '確認儲存' })) { window.scrollTo(0, 0); return; }
    if (bad.length && !await askConfirm(`這些項目不是單純的數字或陰性／陽性：${bad.map(k => itemOf(k)?.abbr || k).join('、')}\n仍要儲存嗎？（不會畫進趨勢圖）`, { ok: '確認儲存' })) return;
    // 重複報告：同一隻貓、同一天，數值大多相同 → 很可能存過了；同一天同類型 → 提醒可能是同一份的另一頁
    let replaceOld = null, mergeInto = null;
    const sameDay = (await dbByIdx('reports', 'catId', r.catId)).filter(o => o.id !== r.id && o.date === r.date);
    if (sameDay.length) {
      const score = o => { const ks = Object.keys(r.values).filter(k => o.values?.[k] != null && o.values[k] !== '');
        const same = ks.filter(k => String(o.values[k]).trim() === String(r.values[k]).trim()).length;
        return { shared: ks.length, same }; };
      const dup = sameDay.map(o => ({ o, ...score(o) })).find(x => x.same >= 3 && x.same / x.shared >= 0.8)
        || sameDay.map(o => ({ o, same: exSameN(r, o), ex: true })).find(x => x.same);
      const sameKind = sameDay.find(o => (o.kind || 'blood') === (r.kind || 'blood'));
      const old = dup ? dup.o : sameKind;
      if (old) {
        const k = await askChoice(dup ? '偵測到可能重複的報告' : '同一天已有一份報告',
          dup ? `${fmtDate(r.date)} 已經有一份${repTitle(old)}，有 ${dup.same} 項${dup.ex ? '結果' : '數值'}完全相同。`
            : `${fmtDate(r.date)} 已經有一份${repTitle(old)}。如果這是同一份報告的另一頁，建議取消，改到原報告按「編輯」補上。`, [
          { k: 'replace', label: '取代原報告', sub: hasFile ? '刪除原報告及附件，保留本次報告' : '刪除原報告，保留並移轉附件至本次報告', cls: dup ? 'primary' : '' },
          ...(!id && added.length ? [{ k: 'merge', label: '將附件加入原報告', sub: '原報告的數值不變，只補上缺少的項目；附件排在原本的後面，相同的檔案不重複加入' }] : []),
          { k: 'new', label: '另存一份', sub: '兩份都保留', cls: dup ? '' : 'primary' }]);
        if (!k) return;
        if (k === 'replace') replaceOld = old;
        if (k === 'merge') mergeInto = old;
      }
    }
    if (mergeInto) {   // v236 不另存新報告：附件與缺的項目併進舊的那份
      saving = true; $('#savebtn').disabled = true;
      try {
        const res = await mergeIntoReport(mergeInto.id, r, attList());
        clearTimeout(draftTimer); dirty = false; await clearDraft();
        toast(res.nAtt || res.nVal ? `已加入原報告：${[res.nAtt && `${res.nAtt} 個附件`, res.nVal && `${res.nVal} 個項目`].filter(Boolean).join('、')}` : '原報告已有這些附件和數值，沒有變動');
        location.hash = `#/report/${mergeInto.id}`;
      } catch (err) { saving = false; $('#savebtn').disabled = false; saveFailAlert(err); }
      return;
    }
    saving = true; $('#savebtn').disabled = true;
    const fromVisit = !!r.visitId;
    try {
      r.updatedAt = new Date().toISOString();
      // 附件順序存在 order（舊資料沒有這個欄位，照原本順序顯示）；調整過順序才重寫舊的附件。照片另存一份新的（見 db.js freshBlobs）
      const puts = await Promise.all(attList().map((p, k) => added.includes(p) || ord || editedOld.has(p.id) ? freshBlobs({ ...p, reportId: r.id, order: k }) : null));
      await tx(['reports', 'photos'], 'readwrite', t => {
        t.objectStore('reports').put(r);
        removed.forEach(pid => t.objectStore('photos').delete(pid));
        puts.forEach(p => p && t.objectStore('photos').put(p));
      });
      if (replaceOld) await replaceOldReport(replaceOld.id, r.id, !hasFile);
      if (!id) await ensureVisits([r]);   // v600 報告一定放在看診紀錄裡
      else if (r.kind !== 'doc') await moveRepVisit(r, origDate);
      clearTimeout(draftTimer); dirty = false;
      if (!id) await clearDraft();
    } catch (err) {
      saving = false; $('#savebtn').disabled = false;
      return saveFailAlert(err);
    }
    toast(replaceOld ? '已取代舊的報告' : id ? '已儲存' : '報告已儲存');
    if (id) location.hash = backTo(`#/report/${r.id}`);
    else if (fromVisit) goBackTo(visitRet(r.visitId));   // v543 回到看診紀錄；v572 回到原本那一頁看診編輯（保留 from=view，之後返回才會到看診詳情、再到列表）
    else {
      window._hlReport = r.id;
      const list = catURL(r.catId, { tab: 'reports', view: 'list' }), b = backTo(list);
      location.hash = /^#\/(rec\?|cat\/|cal)/.test(b) && !/view=paged/.test(b) ? b : list;
    }
  };
}

// v550 刪除看診：勾選要刪的東西（看診紀錄、這次看診的報告、體重、體溫、血壓），按刪除再最後確認一次
// 回傳 { any: 有沒有刪東西, visit: 看診紀錄本身有沒有刪 }
async function openVisitDel(e) {
  const [evs, reps] = await Promise.all([dbByIdx('events', 'catId', e.catId), dbByIdx('reports', 'catId', e.catId)]);
  const visits = evs.filter(x => x.type === 'visit');
  const repOf = r => r.visitId ? r.visitId === e.id : visits.filter(v => v.date === r.date).sort((a, b) => (a.time || '').localeCompare(b.time || ''))[0]?.id === e.id;
  const VT = { weight: '體重紀錄', temp: '體溫紀錄', bp: '血壓紀錄' };
  const kids = evs.filter(x => x.visitId === e.id && VT[x.type]).sort((a, b) => Object.keys(VT).indexOf(a.type) - Object.keys(VT).indexOf(b.type));
  const kidVal = x => x.type === 'weight' ? (x.value != null ? `${fmtNum(x.value)} kg` : '') : x.type === 'temp' ? (x.temp != null ? `${fmtNum(x.temp)} °C` : '') : x.sys != null ? `${fmtNum(x.sys)}${x.dia != null ? '/' + fmtNum(x.dia) : ''} mmHg` : '';
  const items = [{ k: 'v', label: '看診紀錄', sub: visitName(e) || '', on: true },
    ...reps.filter(r => r.kind !== 'doc' && repOf(r)).map(r => ({ k: 'r:' + r.id, label: '報告', sub: repTitle(r), on: true, rep: true })),   // v602 檢查報告不能單獨留著（使用者：是）：刪除看診時一起刪除
    ...kids.map(x => ({ k: 'e:' + x.id, label: VT[x.type], sub: kidVal(x), on: true }))];
  return new Promise(res => {
    const ov = document.createElement('div'); ov.className = 'sheet-ov';
    const draw = () => {
      ov.innerHTML = `<div class="sheet vdel" role="dialog" aria-label="刪除看診"><div class="grab"></div><h2 style="margin:0 0 4px">要刪除哪些？</h2>
        <p class="muted small" style="margin:0 0 12px">${TRASH_NOTE}</p>
        <div class="card ckcard">${items.map((it, i) => `<button type="button" class="ckrow${it.on ? ' on' : ''}${it.rep && items[0].on ? ' lock' : ''}" data-i="${i}"><i class="ckbox">${ic('check')}</i><span class="vdl"><b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span></button>`).join('')}</div>
        ${cbarHTML('刪除', { cls: 'danger', ox: `type="button" data-a="ok"${items.some(x => x.on) ? '' : ' disabled'}` })}</div>`;
    };
    draw(); document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
    const close = r => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 200); res(r); };
    ov.addEventListener('click', async ev => {
      if (ev.target === ov || ev.target.closest('[data-a="cancel"]')) return close({ any: false, visit: false });
      const row = ev.target.closest('[data-i]');
      if (row) {
        const it = items[+row.dataset.i];
        if (it.rep && items[0].on) return toast('檢查報告放在看診紀錄裡，刪除看診時會一起刪除');
        it.on = !it.on; if (it.k === 'v' && it.on) items.forEach(x => { if (x.rep) x.on = true; });
        draw(); return;
      }
      if (!ev.target.closest('[data-a="ok"]')) return;
      const sel = items.filter(x => x.on); if (!sel.length) return;
      if (!await askConfirm('', { ok: '刪除', danger: true })) return;
      for (const it of sel) {
        if (it.k === 'v') await deleteEvent(e.id);
        else if (it.k.startsWith('r:')) await deleteReport(it.k.slice(2));
        else await deleteEvent(it.k.slice(2));
      }
      close({ any: true, visit: sel.some(x => x.k === 'v') });
    });
  });
}

// v605 可填數值或 Normal／Abnormal 的項目（NT-proBNP 快篩等）：打「陰性／陽性」自動換成 Normal／Abnormal（使用者在 NT-proBNP 填了陰性）
document.addEventListener('change', e => {
  const t = e.target; if (!t.matches?.('.irow input.val[list="snapopts"]')) return;
  const v = t.value.trim(), n = /^(陰性?|negative|neg|正常|-)$/i.test(v) ? 'Normal' : /^(陽性?|positive|pos|異常|\+)$/i.test(v) ? 'Abnormal' : null;
  if (n && n !== v) { t.value = n; t.dispatchEvent(new Event('input', { bubbles: true })); }
});
