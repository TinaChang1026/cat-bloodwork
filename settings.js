'use strict';
/* 設定、手動備份與還原（原本都在 app.js；依 index.html 的順序載入，共用全域函式） */

/* ================= 設定：項目、備份 ================= */
async function viewSettings() {
  const items = await getItems();
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : null;
  const dbxHTML = await dropboxCardHTML();
  const lastExport = await dbGet('kv', 'lastExport').catch(() => null);
  const eng = (await dbGet('kv', 'ocrEngine').catch(() => null)) || 'p6s';
  const est = navigator.storage?.estimate ? await navigator.storage.estimate().catch(() => null) : null;
  const mb = n => n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' MB';
  const rows = GROUPS.map(g => {
    const gi = items.filter(i => i.group === g);
    return `<details class="group"><summary>${g}（${gi.length}）</summary><div class="items settings-items">
      ${gi.map(i => `<div class="irow" data-key="${esc(i.key)}">
        <div class="nm"><b>${esc(i.abbr)}</b><small>${esc(i.name)} · ${esc(i.unit)}</small></div>
        ${i.qual ? '<span class="muted small" style="grid-column:span 2;text-align:center">陰性／陽性</span>' : `<input class="lo" inputmode="decimal" value="${fmtNum(i.lo)}" aria-label="下限" placeholder="—">
        <input class="hi" inputmode="decimal" value="${fmtNum(i.hi)}" aria-label="上限" placeholder="—">`}
        ${i.custom ? `<button type="button" class="del" aria-label="刪除">✕</button>` : '<span></span>'}
      </div>`).join('')}</div></details>`;
  }).join('');
  render(`
    <div class="card"><h2>桌面提醒</h2>
      <div class="muted">網頁 app 無法做 iOS 桌面小工具，改用這兩個方法在不打開 app 時也看得到提醒：</div>
      <div class="btnrow" style="flex-direction:column">
        <button id="icsall" class="btn primary">${ic('calendar')} 把所有倒數加入 iPhone 行事曆</button>
        <button id="badge" class="btn">${ic('bell')} 在 App 圖示顯示提醒數字</button></div>
      <div class="note">• 行事曆：會加入下次血檢、用品到期、週期處理日，並提前提醒。加入後，iPhone 內建的「行事曆」桌面小工具和鎖定畫面小工具就能看到倒數。日期變動後可以再加入一次（舊的可在行事曆裡刪除）。<br>
        • 圖示數字：顯示「需要注意的用品＋7 天內要血檢」的數量，需要 iOS 16.4 以上並從主畫面圖示開啟本 app。</div>
    </div>
    ${dbxHTML}
    <div class="card"><h2>手動備份</h2>
      <div class="muted">資料預設儲存在這支手機的這個 app 裡；開啟 Dropbox 備份後，備份也會存到你的 Dropbox。沒有備份的話，換手機、刪除 app 或清除 Safari 資料都會不見，請定期匯出備份（存到「檔案」或 iCloud Drive）。照片辨識（OCR）在手機上進行，照片不會上傳。</div>
      <div class="btnrow"><button id="exp" class="btn primary">匯出備份</button>
      <label class="btn">匯入備份<input id="imp" type="file" accept=".json,application/json" hidden></label></div>
      <div class="muted small" style="margin-top:8px">上次手動匯出：${lastExport ? new Date(lastExport).toLocaleString('zh-TW', { hour12: false }) : '還沒有'}${est?.usage != null ? `<br>這個 app 目前使用 ${mb(est.usage)}${est.quota ? `（可用約 ${mb(est.quota)}）` : ''}` : ''}${persisted ? '<br>已設定為不會被系統自動清除' : ''}</div>
      ${persisted === false ? `<div class="note">提示：從主畫面圖示開啟本 app，資料比較不會被系統清除。</div>` : ''}
    </div>
    <div class="card"><h2>照片辨識引擎</h2>
      <select id="ocrEng" class="kindsel" style="width:100%;margin-top:4px">${Object.entries(OCR_ENGINES).map(([k, l]) => `<option value="${k}" ${k === eng ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <div class="muted small" style="margin-top:8px">在手機上辨識，照片不會上傳。辨識元件第一次使用時下載，之後離線也能用。如果手機記憶體不足而辨識失敗，會自動改用下一個引擎。</div>
      <div class="muted small" id="ocrCached" style="margin-top:6px"></div></div>
    <div class="card"><h2>預設參考範圍</h2>
      <div class="muted">新報告會帶入這裡的範圍（下限／上限）。已存的報告不受影響。留空的項目各儀器差異大，會以報告上的範圍為準（自動辨識時會一併讀入）。</div></div>
    ${rows}
    <div class="btnrow" style="margin-bottom:16px"><button id="saveR" class="btn primary">儲存範圍修改</button><button id="reset" class="btn">還原預設範圍</button></div>
    <div class="card"><h2>新增自訂項目</h2>
      <form id="addf">
        <label class="field"><span>縮寫 *（例：UPC）</span><input name="abbr" required></label>
        <label class="field"><span>中文名稱</span><input name="name"></label>
        <label class="field"><span>單位</span><input name="unit"></label>
        <div class="row-between"><label class="field" style="flex:1"><span>下限</span><input name="lo" inputmode="decimal"></label>
        <label class="field" style="flex:1"><span>上限</span><input name="hi" inputmode="decimal"></label></div>
        <label class="field"><span>分類</span><select name="group">${GROUPS.map(g => `<option ${g === '其他' ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
        <button class="btn block">新增項目</button>
      </form></div>
    <p class="muted small" style="text-align:center;margin-top:24px">預設範圍僅供參考，請以檢驗報告與獸醫判讀為準。</p>
  `, { title: '設定', back: '#/' });

  const collect = () => items.map(i => {
    const row = $(`.irow[data-key="${CSS.escape(i.key)}"]`);
    return row && $('.lo', row) ? { ...i, lo: numOrNull($('.lo', row).value.trim()), hi: numOrNull($('.hi', row).value.trim()) } : i;
  });
  const showCached = async k => { const el = $('#ocrCached'); if (!el) return; el.textContent = k === 'tess' ? '' : (await modelCached(k)) ? '這個引擎的模型已存在手機裡，更新 app 不用重新下載。' : '這個引擎的模型還沒下載，第一次辨識時會下載。'; };
  showCached(eng);
  $('#ocrEng').onchange = async e => { await tx('kv', 'readwrite', t => t.objectStore('kv').put(e.target.value, 'ocrEngine'), { quiet: true }); toast('已切換辨識引擎'); showCached(e.target.value); };
  $('#saveR').onclick = async () => { await dbPut('kv', collect(), 'items'); toast('已儲存'); };
  $('#reset').onclick = async () => {
    if (!confirm('把內建項目的參考範圍還原成預設值？（自訂項目會保留）')) return;
    const cur = await getItems();
    await dbPut('kv', cur.map(i => i.custom ? i : { ...DEFAULT_ITEMS.find(d => d.key === i.key) }), 'items');
    toast('已還原'); viewSettings();
  };
  $$('.settings-items .del').forEach(b => b.onclick = async () => {
    const key = b.closest('.irow').dataset.key;
    if (!confirm('刪除這個自訂項目？已存在報告裡的數值不會被刪，但不再顯示在表格和圖表。')) return;
    await dbPut('kv', collect().filter(i => i.key !== key), 'items'); viewSettings();
  });
  $('#addf').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target), abbr = String(fd.get('abbr')).trim();
    const cur = collect();
    if (cur.some(i => i.abbr.toUpperCase() === abbr.toUpperCase())) return alert('已經有這個項目了');
    cur.push({ key: 'C_' + abbr.toUpperCase(), abbr, name: String(fd.get('name') || '').trim() || abbr, unit: String(fd.get('unit') || '').trim(),
      lo: numOrNull(fd.get('lo')), hi: numOrNull(fd.get('hi')), group: fd.get('group'), custom: true });
    await dbPut('kv', cur, 'items'); toast('已新增'); viewSettings();
  };
  $('#exp').onclick = exportBackup;
  bindDropboxCard();
  dbxState().then(s => { if (s.notice) setTimeout(() => dbxSave({ notice: null }), 1000); });
  $('#icsall').onclick = async () => {
    const list = await allReminders();
    if (!list.length) return alert('目前沒有未來的提醒日期。\n先在貓咪資料設定血檢間隔，或幫用品填有效期限／週期。');
    if (!confirm(`將加入 ${list.length} 個提醒：\n` + list.slice(0, 8).map(x => `${fmtDate(x.date)} ${x.title}`).join('\n') + (list.length > 8 ? '\n…' : '') + '\n\n接著在 iPhone 上選「全部加入」。')) return;
    downloadICSList(list, 'cat-reminders.ics');
  };
  $('#badge').onclick = async () => {
    if (!('setAppBadge' in navigator) || !window.Notification) return alert('這個功能需要 iOS 16.4 以上，並且從主畫面的 app 圖示開啟（不是 Safari 分頁）。');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return alert('沒有取得通知權限。可以到 iPhone「設定 → 通知 → 貓咪血檢」開啟後再試一次。');
    await updateBadge(); toast(`已開啟，目前 ${await attentionCount()} 項需要注意`);
  };
  $('#imp').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importBackup(f); };
}

const blobToDataURL = b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
const dataURLToBlob = async u => (await fetch(u)).blob();
// 備份資料：inlinePhotos = true 時把報告照片一起放進檔案（手動匯出用）；false 時只放照片清單（Dropbox 照片另外上傳）
// 附件的排列順序（v58）與編輯版本（v73）也要備份
const photoMeta = p => ({ ...(Number.isFinite(p.order) ? { order: p.order } : {}), ...(p.rev ? { rev: p.rev } : {}) });
async function photoToJSON(p) {
  return { id: p.id, reportId: p.reportId, kind: p.kind || 'image', name: p.name || '', ...photoMeta(p),
    data: await blobToDataURL(p.blob), previews: p.previews ? await Promise.all(p.previews.map(blobToDataURL)) : undefined };
}
async function buildBackupData(inlinePhotos = true) {
  const [cats0, reports, events, photos, items, supplies0] = await Promise.all([dbAll('cats'), dbAll('reports'), dbAll('events'), dbAll('photos'), dbGet('kv', 'items'), dbAll('supplies')]);
  const supCatLow = await dbGet('kv', 'supCatLow');
  // 小設定：體重單位、照片辨識引擎
  const settings = { weightUnit: await dbGet('kv', 'weightUnit').catch(() => null), ocrEngine: await dbGet('kv', 'ocrEngine').catch(() => null) };
  const withPhoto = list => Promise.all(list.map(async o => ({ ...o, photo: o.photo ? await blobToDataURL(o.photo) : null,
    ...(o.photoSrc instanceof Blob ? { photoSrc: await blobToDataURL(o.photoSrc) } : { photoSrc: undefined }) })));
  const [cats, supplies] = await Promise.all([withPhoto(cats0), withPhoto(supplies0)]);
  return {
    app: 'catlab', version: 3, exportedAt: new Date().toISOString(), cats, reports, events, supplies, items: items || null, supCatLow: supCatLow || undefined, settings,
    photos: inlinePhotos ? await Promise.all(photos.map(photoToJSON)) : photos.map(p => ({ id: p.id, reportId: p.reportId, ...photoMeta(p) })),
  };
}
// 手動匯出：照片一張一張轉成文字接進檔案，每幾張就併進 Blob 釋放記憶體，
// 避免把所有照片組成一個超大字串（iPhone Safari 會因記憶體不足而閃退）
async function buildBackupBlob(onProgress = () => {}) {
  const { photos: _refs, ...rest } = await buildBackupData(false);
  const photos = await dbAll('photos');
  let blob = new Blob([JSON.stringify(rest).slice(0, -1) + ',"photos":[']);
  let parts = [];
  for (let i = 0; i < photos.length; i++) {
    onProgress(i + 1, photos.length);
    parts.push((i ? ',' : '') + JSON.stringify(await photoToJSON(photos[i])));
    if (parts.length >= 3) { blob = new Blob([blob, ...parts]); parts = []; }
  }
  return new Blob([blob, ...parts, ']}'], { type: 'application/json' });
}
async function exportBackup() {
  toast('準備備份檔…');
  const blob = await buildBackupBlob((i, n) => toast(`準備備份檔… 報告檔案 ${i}/${n}`));
  const stamp = new Date().toTimeString().slice(0, 5).replace(':', '');
  await shareOrDownload(new File([blob], `貓咪血檢備份-${today()}-${stamp}.json`, { type: 'application/json' }));
  await tx('kv', 'readwrite', t => t.objectStore('kv').put(Date.now(), 'lastExport'), { quiet: true }).catch(() => {});
}
async function importBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { return alert('檔案格式不對'); }
  if (await importBackupData(data)) { toast('匯入完成'); location.hash = '#/'; }
}
// 檢查備份檔：格式、版本、每筆資料的必要欄位、報告和附件是否對得上。回傳 { fatal, notes, data }
const BACKUP_VERSION = 3;
function validateBackup(data, existingCatIds = new Set()) {
  const notes = [];
  if (!data || typeof data !== 'object' || data.app !== 'catlab') return { fatal: '這不是本 app 的備份檔' };
  if (+data.version > BACKUP_VERSION) return { fatal: `這個備份檔來自較新版本的 app（格式 ${data.version}），請先更新 app 再匯入。` };
  for (const k of ['cats', 'reports', 'events', 'supplies', 'photos']) {
    if (data[k] != null && !Array.isArray(data[k])) return { fatal: `備份檔內容損壞（${k} 格式不對），沒有匯入任何資料。` };
  }
  const keep = (list, ok, label) => {
    const good = (list || []).filter(ok), bad = (list || []).length - good.length;
    if (bad) notes.push(`${bad} 筆${label}資料不完整，會略過`);
    return good;
  };
  const isDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  const cats = keep(data.cats, c => c && typeof c.id === 'string' && typeof c.name === 'string', '貓咪');
  const catIds = new Set([...existingCatIds, ...cats.map(c => c.id)]);
  const reports = keep(data.reports, r => r && typeof r.id === 'string' && isDate(r.date) && catIds.has(r.catId)
    && (r.values == null || typeof r.values === 'object') && (r.extras == null || Array.isArray(r.extras)), '報告');
  const events = keep(data.events, e => e && typeof e.id === 'string' && isDate(e.date) && catIds.has(e.catId), '紀錄');
  const supplies = keep(data.supplies, x => x && typeof x.id === 'string' && typeof x.name === 'string', '用品');
  // 附件屬於報告或日常紀錄（紀錄的照片／影片 reportId＝紀錄 id）
  const ownerIds = new Set([...reports.map(r => r.id), ...events.map(e => e.id)]);
  const allPhotos = data.photos || [];
  const hasData = p => (typeof p.data === 'string' && p.data.startsWith('data:')) || (typeof Blob !== 'undefined' && p.blob instanceof Blob);
  const photos = allPhotos.filter(p => p && typeof p.id === 'string' && hasData(p) && ownerIds.has(p.reportId));
  const refsOnly = allPhotos.filter(p => p && !p.data && !p.blob).length;
  if (refsOnly) notes.push(`${refsOnly} 個附件不在這個備份檔裡（例如 Dropbox 備份的照片另外存放）`);
  const broken = allPhotos.length - photos.length - refsOnly;
  if (broken) notes.push(`${broken} 個附件損壞或找不到對應的報告／紀錄，會略過`);
  if (data.items != null && !Array.isArray(data.items)) { notes.push('自訂項目設定格式不對，會略過'); data.items = null; }
  return { notes, data: { ...data, cats, reports, events, supplies, photos } };
}
// 回傳 true = 已匯入
async function importBackupData(raw) {
  const existing = new Set((await dbAll('cats')).map(c => c.id));
  const v = validateBackup(raw, existing);
  if (v.fatal) { alert(v.fatal); return false; }
  const data = v.data;
  const events = data.events;
  const isDataURL = v => typeof v === 'string' && v.startsWith('data:');
  const unPhoto = list => Promise.all((list || []).map(async o => {
    const x = { ...o, photo: isDataURL(o.photo) ? await dataURLToBlob(o.photo) : null };
    if (isDataURL(o.photoSrc)) x.photoSrc = await dataURLToBlob(o.photoSrc); else { delete x.photoSrc; delete x.photoCrop; }
    return x;
  }));
  const cats = await unPhoto(data.cats), supplies = await unPhoto(data.supplies);
  const when = data.exportedAt ? new Date(data.exportedAt).toLocaleString('zh-TW', { hour12: false }) : '';
  if (raw._missing) v.notes.unshift(`${raw._missing} 個附件從 Dropbox 下載失敗，這次不會還原（其他資料照常還原）`);
  if (!confirm(`備份時間：${when}\n內容：${cats.length} 隻貓、${data.reports.length} 份報告、${events.length} 筆紀錄、${supplies.length} 筆用品、${data.photos.length} 個附件（報告檔案、照片、影片）${v.notes.length ? '\n\n注意：\n・' + v.notes.join('\n・') : ''}\n\n相同的資料會以備份為準，手機上其他資料保留。要匯入嗎？`)) return false;
  // 一張一張轉回檔案，轉完就丟掉文字版，降低記憶體高峰
  const photos = [];
  for (const p of data.photos) {
    photos.push({ id: p.id, reportId: p.reportId, kind: p.kind || 'image', name: p.name || '', ...photoMeta(p),
      blob: p.blob instanceof Blob ? p.blob : await dataURLToBlob(p.data),
      previews: p.previews ? await Promise.all(p.previews.map(dataURLToBlob)) : undefined });
    p.data = p.previews = p.blob = null;
  }
  await tx(['cats', 'reports', 'photos', 'events', 'supplies', 'kv'], 'readwrite', t => {
    cats.forEach(c => t.objectStore('cats').put(c));
    supplies.forEach(x => t.objectStore('supplies').put(x));
    data.reports.forEach(r => t.objectStore('reports').put(r));
    events.forEach(e => t.objectStore('events').put(e));
    photos.forEach(p => t.objectStore('photos').put(p));
    if (data.items) t.objectStore('kv').put(data.items, 'items');
    if (data.supCatLow && typeof data.supCatLow === 'object' && !Array.isArray(data.supCatLow)) t.objectStore('kv').put(data.supCatLow, 'supCatLow');
    const st = data.settings || {};
    if (['kg', 'jin', 'g'].includes(st.weightUnit)) t.objectStore('kv').put(st.weightUnit, 'weightUnit');
    if (['p6s', 'p6t', 'tess'].includes(st.ocrEngine)) t.objectStore('kv').put(st.ocrEngine, 'ocrEngine');
  });
  if (typeof _wUnit !== 'undefined') _wUnit = null;
  return true;
}
