'use strict';
/* ================= Dropbox 自動備份 =================
   使用 OAuth PKCE（不需要伺服器、不需要密鑰）。授權碼用「複製貼上」的方式，
   在 iPhone 主畫面 app 裡最穩定。資料只上傳到使用者自己的 Dropbox 應用程式資料夾。
   /data/backup-YYYY-MM-DD.json  每天一份（不含報告照片），保留 30 天
   /data/month-YYYY-MM.json      每個月第一次備份另存一份，保留 12 個月（超過 30 天才發現資料不見時用）
   /data/safe-YYYY-MM-DD-HHMM.json  資料比上次備份少很多時，覆蓋前先把當天的備份複製一份，保留 10 份
   /files/<照片id>.json（.bin）  報告照片與附件；內容改過（大小或編輯版本 rev 不同）會重傳 */
const DBX = {
  auth: 'https://www.dropbox.com/oauth2/authorize',
  token: 'https://api.dropboxapi.com/oauth2/token',
  api: 'https://api.dropboxapi.com/2',
  content: 'https://content.dropboxapi.com/2',
  keep: 30, keepMonth: 12, keepSafe: 10,
};
// 附件的版本：大小＋編輯版本。舊版只記 id，沒編輯過的視為已上傳
const dbxSig = p => `${p.id}@${p.blob?.size || 0}-${p.rev || 0}`;
const dbxDone = (set, p) => set.has(dbxSig(p)) || (!p.rev && set.has(p.id));
// 資料量（用來判斷是不是一下子少了很多）
async function dbxCounts() {
  const n = async s => (await dbAll(s)).length;
  return { cats: await n('cats'), reports: await n('reports'), events: await n('events'), photos: await n('photos'), supplies: await n('supplies') };
}
const DBX_LABEL = { cats: '貓咪', reports: '報告', events: '紀錄', photos: '附件', supplies: '用品' };
function dbxDrops(prev, now) {
  if (!prev) return [];
  return Object.keys(DBX_LABEL).filter(k => prev[k] > now[k] && (k === 'cats' || (prev[k] >= 3 && now[k] < prev[k] * 0.7)))
    .map(k => `${DBX_LABEL[k]} ${prev[k]} → ${now[k]}`);
}
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const randStr = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return b64url(a).slice(0, n); };

// 有逾時的 fetch：網路卡住或 app 被切到背景時不會一直轉圈，改成顯示錯誤
async function dbxFetch(url, opts, ms = 30000) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  try { return await fetch(url, { ...opts, signal: ac.signal }); }
  catch (e) { throw new Error(e.name === 'AbortError' ? '連線逾時，請確認網路後再試一次' : '連不到 Dropbox，請確認網路後再試一次'); }
  finally { clearTimeout(t); }
}
async function dbxState() { return (await dbGet('kv', 'dbx')) || {}; }
async function dbxSave(patch) {
  const s = { ...(await dbxState()), ...patch };
  await tx('kv', 'readwrite', t => t.objectStore('kv').put(s, 'dbx'), { quiet: true });
  return s;
}

// ① 準備 Dropbox 授權頁網址（會在 Safari 打開，授權後畫面會顯示一組授權碼）
// iOS 只允許「使用者直接按下」時開新頁面；先 await 再 window.open 會被擋掉、看起來沒反應，
// 所以先把網址算好放進真正的連結 <a target=_blank>，按下時直接開。
// 同一個 App key 沿用已存的 verifier：授權回來後 app 若被重新載入，網址不會換掉，授權碼仍對得上。
async function dbxPrepare(appKey) {
  const s = await dbxState();
  const verifier = (s.appKey === appKey && s.verifier) || randStr(64);
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  if (s.appKey !== appKey || s.verifier !== verifier) await dbxSave({ appKey, verifier });
  return `${DBX.auth}?client_id=${encodeURIComponent(appKey)}&response_type=code&code_challenge=${challenge}&code_challenge_method=S256&token_access_type=offline`;
}
// ② 用授權碼換取長期有效的 refresh token
async function dbxFinish(code) {
  const s = await dbxState();
  if (!s.appKey || !s.verifier) throw new Error('請先按「前往 Dropbox 授權」');
  const r = await dbxFetch(DBX.token, { method: 'POST', body: new URLSearchParams({ code: code.trim(), grant_type: 'authorization_code', client_id: s.appKey, code_verifier: s.verifier }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.error || `連結失敗（${r.status}）`);
  await dbxSave({ refresh: j.refresh_token, access: j.access_token, expiresAt: Date.now() + (j.expires_in - 60) * 1000, verifier: null, connectedAt: new Date().toISOString(), error: null, uploaded: [] });
}
async function dbxToken() {
  const s = await dbxState();
  if (!s.refresh) throw new Error('尚未連結 Dropbox');
  if (s.access && Date.now() < s.expiresAt) return s.access;
  const r = await dbxFetch(DBX.token, { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: s.refresh, client_id: s.appKey }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 400 || r.status === 401) await dbxSave({ error: 'Dropbox 授權已失效，請重新連結' });
    throw new Error(j.error_description || 'Dropbox 授權失效');
  }
  await dbxSave({ access: j.access_token, expiresAt: Date.now() + (j.expires_in - 60) * 1000 });
  return j.access_token;
}
async function dbxCall(path, args) {
  const r = await dbxFetch(DBX.api + path, { method: 'POST', headers: { Authorization: 'Bearer ' + await dbxToken(), 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_summary || `Dropbox 錯誤（${r.status}）`);
  return j;
}
async function dbxUpload(path, text) {
  const body = new Blob([text]);
  // 逾時：1 分鐘＋以每秒 50 KB 估的上傳時間（影片可能很大）
  const r = await dbxFetch(DBX.content + '/files/upload', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + await dbxToken(), 'Content-Type': 'application/octet-stream', 'Dropbox-API-Arg': JSON.stringify({ path, mode: 'overwrite', mute: true }) },
    body,
  }, 60000 + body.size / 50);
  if (!r.ok) throw new Error('上傳失敗：' + (await r.text()).slice(0, 120));
  return r.json();
}
async function dbxDownload(path, asBlob = false) {
  const r = await dbxFetch(DBX.content + '/files/download', { method: 'POST', headers: { Authorization: 'Bearer ' + await dbxToken(), 'Dropbox-API-Arg': JSON.stringify({ path }) } }, 300000);
  if (!r.ok) throw new Error('下載失敗：' + path);
  return asBlob ? r.blob() : r.text();
}
async function dbxList(path) {
  try {
    let j = await dbxCall('/files/list_folder', { path }), es = j.entries;
    while (j.has_more) { j = await dbxCall('/files/list_folder/continue', { cursor: j.cursor }); es = es.concat(j.entries); }
    return es.filter(e => e['.tag'] === 'file');
  } catch (e) { if (/not_found/.test(e.message)) return []; throw e; }
}

/* ---------- 自動備份 ---------- */
let _dbxBusy = false, _dbxTimer = null, _dbxProg = '';
// 備份進度：顯示在設定頁 Dropbox 卡片（背景自動備份也看得到）
function dbxProgress(msg) {
  _dbxProg = msg;
  const el = document.getElementById('dbxprog');
  if (el) { el.textContent = msg; el.hidden = !msg; }
}
// 資料有變動時呼叫（由 tx() 觸發），15 秒後自動備份，連續修改只備份一次
function markDirty() {
  localStorage.setItem('catlab-changed', String(Date.now()));
  clearTimeout(_dbxTimer);
  _dbxTimer = setTimeout(() => dbxAutoBackup().catch(() => {}), 15000);
}
async function dbxAutoBackup(force = false) {
  const s = await dbxState();
  if (!s.refresh || _dbxBusy || !navigator.onLine) return false;
  const changed = +localStorage.getItem('catlab-changed') || 0;
  if (!force && s.lastBackupAt && changed <= s.lastBackupAt) return false;
  // 安全機制：手機上還沒有任何貓咪資料（例如新手機）時不上傳，避免空資料蓋掉 Dropbox 上的備份
  if (!(await dbAll('cats')).length) return false;
  _dbxBusy = true;
  const started = Date.now();
  try {
    const name = `/data/backup-${today()}.json`;
    // 安全機制：同一天的備份會被覆蓋；資料比上次備份少很多（例如不小心刪掉）時，先把今天原本的備份另存一份
    const counts = await dbxCounts(), drops = dbxDrops(s.lastCounts, counts);
    if (drops.length && s.lastBackupFile === name) {
      const d = new Date(), p2 = n => String(n).padStart(2, '0');
      const safe = `/data/safe-${today()}-${p2(d.getHours())}${p2(d.getMinutes())}.json`;
      await dbxCall('/files/copy_v2', { from_path: name, to_path: safe, autorename: true }).catch(() => {});
      await dbxSave({ notice: `資料比上次備份少了很多（${drops.join('、')}），已另外保留一份減少前的備份（${fmtDate(today())} ${p2(d.getHours())}:${p2(d.getMinutes())}）。如果是不小心刪掉的，可以按「從 Dropbox 還原」選它。` });
    }
    dbxProgress('備份中：上傳資料…');
    const json = JSON.stringify(await buildBackupData(false));
    await dbxUpload(name, json);
    // 每個月第一次備份另存一份長期保留
    const month = today().slice(0, 7);
    if (s.monthFile !== month) { await dbxUpload(`/data/month-${month}.json`, json); await dbxSave({ monthFile: month }); }
    await dbxUploadPending(s, (i, n) => dbxProgress(`備份中：上傳照片與附件 ${i} / ${n}（第一次比較久，中斷了再按「立即備份」會接著傳）`));
    // 每天的保留 30 份、每月的 12 份、少很多時另存的 10 份
    dbxProgress('備份中：整理舊的備份…');
    const files = (await dbxList('/data')).sort((a, b) => b.name.localeCompare(a.name));
    const old = [[/^backup-/, DBX.keep], [/^month-/, DBX.keepMonth], [/^safe-/, DBX.keepSafe]].flatMap(([re, n]) => files.filter(f => re.test(f.name)).slice(n));
    for (const f of old) await dbxCall('/files/delete_v2', { path: f.path_lower }).catch(() => {});
    await dbxSave({ lastBackupAt: started, lastBackupFile: name, lastCounts: counts, error: null });
    // 備份途中又改了資料：等一下再備份一次
    if ((+localStorage.getItem('catlab-changed') || 0) > started) { clearTimeout(_dbxTimer); _dbxTimer = setTimeout(() => dbxAutoBackup().catch(() => {}), 15000); }
    return true;
  } catch (e) {
    await dbxSave({ error: e.message });
    if (force) throw e;
    return false;
  } finally { _dbxBusy = false; dbxProgress(''); }
}
// 附件：只上傳還沒傳過或內容改過的（每傳完一個就記下來，中斷後再按會接著傳）
async function dbxUploadPending(s, onProg) {
  const uploaded = new Set(s.uploaded || []);
  const todo = (await dbAll('photos')).filter(p => !dbxDone(uploaded, p));
  for (const [i, p] of todo.entries()) {
    onProg(i + 1, todo.length);
    if (p.kind && p.kind !== 'image') {
      // 影片、PDF、文件：原檔直接上傳（不轉成文字，省記憶體也省空間），另存一個說明檔（含縮圖）
      await dbxUpload(`/files/${p.id}.bin`, p.blob);
      await dbxUpload(`/files/${p.id}.json`, JSON.stringify({ id: p.id, reportId: p.reportId, kind: p.kind, name: p.name || '', ...photoMeta(p), type: p.blob.type || 'application/octet-stream', raw: true,
        previews: p.previews ? await Promise.all(p.previews.map(blobToDataURL)) : undefined }));
    } else await dbxUpload(`/files/${p.id}.json`, JSON.stringify(await photoToJSON(p)));
    [...uploaded].forEach(x => { if (x === p.id || x.startsWith(p.id + '@')) uploaded.delete(x); });
    uploaded.add(dbxSig(p));
    await dbxSave({ uploaded: [...uploaded] });
  }
}
// 還原前另存：手機目前的資料（含還沒上傳的附件）存成 /data/safe-日期-時分-restore.json；失敗就丟出錯誤，不還原
async function dbxSafetyCopy(prog = () => {}) {
  if (_dbxBusy) throw new Error('正在備份中，請等備份完成再還原');
  _dbxBusy = true;
  try {
    prog('還原前先另存手機目前的資料…');
    await dbxUploadPending(await dbxState(), (i, n) => prog(`還原前先另存手機目前的資料：附件 ${i} / ${n}`));
    const d = new Date(), p2 = n => String(n).padStart(2, '0');
    await dbxUpload(`/data/safe-${today()}-${p2(d.getHours())}${p2(d.getMinutes())}-restore.json`, JSON.stringify(await buildBackupData(false)));
  } finally { _dbxBusy = false; }
}
// 還原清單：每天的備份在前（新到舊），接著另存的、每月的
function dbxLabel(name) {
  let m = name.match(/^backup-(\d{4}-\d{2}-\d{2})\.json$/);
  if (m) return { kind: 0, key: m[1], label: fmtDate(m[1]) };
  m = name.match(/^safe-(\d{4}-\d{2}-\d{2})-(\d{2})(\d{2})(-restore)?/);
  if (m) return { kind: 1, key: m[1] + m[2] + m[3], label: `${fmtDate(m[1])} ${m[2]}:${m[3]}`, tag: m[4] ? '還原前另存' : '資料減少前另存' };
  m = name.match(/^month-(\d{4})-(\d{2})\.json$/);
  if (m) return { kind: 2, key: m[1] + m[2], label: `${m[1]} 年 ${+m[2]} 月`, tag: '每月保留' };
  return null;
}
async function dbxBackupList() {
  return (await dbxList('/data')).map(f => ({ ...f, info: dbxLabel(f.name) })).filter(f => f.info)
    .sort((a, b) => a.info.kind - b.info.kind || b.info.key.localeCompare(a.info.key));
}
async function dbxRestore(path, label, onProgress = () => {}) {
  onProgress('下載資料…');
  const data = JSON.parse(await dbxDownload(path));
  return openRestore(data, { title: `還原 ${label} 的備份`, source: 'dropbox', fetchPhotos: dbxFetchPhotos });
}
async function dbxFetchPhotos(refs, prog) {
  const photos = []; let missing = 0;
  for (const [i, r] of refs.entries()) {
    prog(`下載附件 ${i + 1} / ${refs.length}…`);
    try {
      const m = JSON.parse(await dbxDownload(`/files/${r.id}.json`));
      if (m.raw) m.blob = new Blob([await dbxDownload(`/files/${m.id}.bin`, true)], { type: m.type || (m.kind === 'video' ? 'video/quicktime' : 'application/octet-stream') });
      else if (typeof m.data === 'string') m.blob = await dataURLToBlob(m.data);
      if (!(m.blob instanceof Blob)) throw new Error('bad');
      photos.push({ id: m.id, reportId: m.reportId, kind: m.kind || 'image', name: m.name || '', blob: m.blob,
        previews: m.previews ? await Promise.all(m.previews.map(dataURLToBlob)) : undefined,
        // 排列順序與編輯版本以備份當時的清單為準
        ...photoMeta(r) });
    } catch { missing++; }
  }
  return { photos, missing };
}
/* ---------- 清理已刪除的附件 ----------
   設定 → 資料管理 → 附件管理（openFilesSheet）。app 裡刪掉的照片，Dropbox 的 files 資料夾還留著。只有「這支手機沒有、而且 Dropbox 上每一份備份都用不到」的才算可以清理；
   還被舊備份用到的另外列出（刪掉後，還原那份舊備份會少這些附件），要使用者再確認才刪。 */
const fmtMB = b => !b ? '0 KB' : b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
async function dbxScanFiles(onProgress = () => {}) {
  if (!(await dbAll('cats')).length) throw new Error('手機上還沒有貓咪資料，先不清理（請先還原資料）');
  onProgress('讀取 Dropbox 附件清單…');
  const files = await dbxList('/files');
  const local = new Set((await dbAll('photos')).map(p => p.id));
  const backups = await dbxBackupList();
  const inBackup = new Set();
  for (const [i, f] of backups.entries()) {
    onProgress(`檢查備份 ${i + 1} / ${backups.length}…`);
    let d;   // 讀不到就整個停止，不猜
    try { d = JSON.parse(await dbxDownload(f.path_lower)); } catch { throw new Error(`備份「${f.info.label}」讀不到，為了安全先不清理，請稍後再試`); }
    (d.photos || []).forEach(r => r && r.id && inBackup.add(r.id));
  }
  const byId = new Map();
  files.forEach(f => {
    const m = f.name.match(/^(.+)\.(json|bin)$/); if (!m) return;
    const g = byId.get(m[1]) || { id: m[1], paths: [], size: 0 };
    g.paths.push(f.path_lower); g.size += f.size || 0; byId.set(m[1], g);
  });
  const all = [...byId.values()], sum = l => l.reduce((a, g) => a + g.size, 0);
  const free = all.filter(g => !local.has(g.id) && !inBackup.has(g.id));
  const old = all.filter(g => !local.has(g.id) && inBackup.has(g.id));
  return { total: all.length, totalSize: sum(all), used: all.length - free.length - old.length, free, freeSize: sum(free), old, oldSize: sum(old) };
}
async function dbxDeleteGroups(groups, onProgress = () => {}) {
  let n = 0;
  for (const [i, g] of groups.entries()) {
    onProgress(`清理中 ${i + 1} / ${groups.length}…`);
    for (const path of g.paths) await dbxCall('/files/delete_v2', { path }).catch(e => { if (!/not_found/.test(e.message)) throw e; });
    n++;
  }
  const s = await dbxState(), gone = new Set(groups.map(g => g.id));
  await dbxSave({ uploaded: (s.uploaded || []).filter(x => !gone.has(x.split('@')[0])) });
  return n;
}
async function openFilesSheet() {
  const photos = await dbAll('photos'), linked = !!(await dbxState()).refresh;
  const kinds = [['image', '照片'], ['video', '影片'], ['doc', 'PDF 與文件']].map(([k, l]) => {
    const g = photos.filter(p => (k === 'doc' ? p.kind === 'pdf' || p.kind === 'file' : (p.kind || 'image') === k));
    return { l, n: g.length, size: g.reduce((a, p) => a + (p.blob?.size || 0), 0) };
  }).filter(x => x.n);
  const localHTML = `<div class="setlist" style="margin:8px 0 0">${kinds.length ? kinds.map(x => `<div class="setkv"><span>${x.l}</span><b>${x.n} 個・${fmtMB(x.size)}</b></div>`).join('') : '<div class="setkv"><span class="muted">還沒有照片或檔案</span></div>'}</div>`;
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<div class="sheet"><div class="grab"></div><h2 style="margin:0 0 6px">附件管理</h2>
    <div class="muted small">這支手機上的報告照片與紀錄附件：</div>${localHTML}
    <h3 style="margin:16px 0 4px;font-size:15px">Dropbox 上已刪除的附件</h3>
    <div id="dcbody"><div class="note" id="dcst">${linked ? '檢查中…' : '連結 Dropbox 後，可以在這裡清理 app 裡已經刪掉、但還留在 Dropbox 的附件。'}</div></div>
    <button type="button" class="btn block" data-close style="margin-top:10px">關閉</button></div>`;
  document.body.appendChild(ov); document.body.classList.add('noscroll');
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { if (_dbxBusy && ov.dataset.busy) return; ov.classList.remove('on'); document.body.classList.remove('noscroll'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-close]')) close(); });
  const body = $('#dcbody', ov), st = m => { const el = $('#dcst', ov); if (el) el.textContent = m; };
  // 檢查與刪除期間暫停自動備份，避免互相干擾
  const run = async fn => { _dbxBusy = true; ov.dataset.busy = '1'; try { return await fn(); } finally { _dbxBusy = false; delete ov.dataset.busy; } };
  if (!linked) return;
  if (_dbxBusy) return st('正在備份中，等備份完成再打開這裡就能清理。');
  if (!navigator.onLine) return st('目前沒有網路，連上網路後再打開這裡就能清理。');
  let r;
  try { r = await run(() => dbxScanFiles(st)); }
  catch (e) { body.innerHTML = `<div class="note" style="color:var(--critical)">${esc('檢查失敗：' + e.message)}</div>`; return; }
  body.innerHTML = `<div class="muted small">Dropbox 裡的附件共 ${r.total} 個（${fmtMB(r.totalSize)}），其中 ${r.used} 個這支手機還在用，不會動到。</div>
    <div class="card" style="margin:10px 0 0;padding:12px">
      <b>可以清理：${r.free.length} 個（${fmtMB(r.freeSize)}）</b>
      <div class="muted small" style="margin:4px 0 8px">已在 app 裡刪掉，Dropbox 上的每一份備份都用不到。</div>
      <button type="button" class="btn primary block" id="dcfree"${r.free.length ? '' : ' disabled'}>${r.free.length ? `清理 ${r.free.length} 個` : '沒有需要清理的'}</button>
    </div>
    ${r.old.length ? `<div class="card" style="margin:10px 0 0;padding:12px">
      <b>還在舊備份裡：${r.old.length} 個（${fmtMB(r.oldSize)}）</b>
      <div class="muted small" style="margin:4px 0 8px">已在 app 裡刪掉，但較舊的備份還用得到。建議先留著：舊備份過期後（每天的 30 天、每月的 12 個月）就會變成「可以清理」。</div>
      <button type="button" class="btn danger block" id="dcold">連同這些一起清理</button>
    </div>` : ''}
    <div class="note" id="dcst" hidden></div>`;
  const del = async (groups, msg) => {
    if (!confirm(msg)) return;
    const s = $('#dcst', ov); s.hidden = false;
    body.querySelectorAll('button').forEach(b => { b.disabled = true; });
    try {
      const n = await run(() => dbxDeleteGroups(groups, st));
      close(); toast(`已清理 ${n} 個附件`);
    } catch (e) { s.textContent = '清理到一半失敗：' + e.message + '。已刪掉的不影響，可以再按一次清理剩下的。'; }
  };
  $('#dcfree', ov)?.addEventListener('click', () => del(r.free, `從 Dropbox 刪除 ${r.free.length} 個已刪除的附件（${fmtMB(r.freeSize)}）？\n這些附件 app 裡和所有備份都已經用不到，刪掉後無法復原。`));
  $('#dcold', ov)?.addEventListener('click', () => del([...r.free, ...r.old], `從 Dropbox 刪除 ${r.free.length + r.old.length} 個附件（${fmtMB(r.freeSize + r.oldSize)}）？\n其中 ${r.old.length} 個還在舊備份裡，刪掉後，還原那些舊備份時會少這些照片或檔案（其他資料不受影響）。刪掉後無法復原。`));
}
async function dbxDisconnect() {
  try { await dbxFetch(DBX.api + '/auth/token/revoke', { method: 'POST', headers: { Authorization: 'Bearer ' + await dbxToken() } }, 10000); } catch { /* 已失效也沒關係 */ }
  const s = await dbxState();
  await tx('kv', 'readwrite', t => t.objectStore('kv').put({ appKey: s.appKey }, 'dbx'), { quiet: true });
}

/* ---------- 設定頁的 Dropbox 區塊 ---------- */
function agoTxt(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return '剛剛'; if (m < 60) return `${m} 分鐘前`;
  const h = Math.round(m / 60); if (h < 24) return `${h} 小時前`;
  return `${Math.round(h / 24)} 天前`;
}
// 連結 Dropbox 的表單（雲端備份次頁面，尚未連結時）
function dbxConnectHTML(s) {
  return `<div class="muted small">連結後，打開 app 或資料有變動就會自動備份到你的 Dropbox，不用再手動匯出。</div>
    <label class="field" style="margin-top:12px"><span>App key</span><input id="dbxkey" value="${esc(s.appKey || '')}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="在 Dropbox 開發者網站取得"></label>
    <a id="dbxgo" class="btn primary block" href="#" target="_blank" rel="noopener" style="text-decoration:none;box-sizing:border-box">① 前往 Dropbox 授權</a>
    <label class="field" style="margin-top:12px"><span>② 授權後，把 Dropbox 顯示的授權碼貼在這裡</span><input id="dbxcode" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    <button id="dbxfin" class="btn block">③ 完成連結</button>`;
}
function bindDropboxCard() {
  const on = (id, fn) => { const el = $('#' + id); if (el) el.onclick = fn; };
  const go = $('#dbxgo'), keyIn = $('#dbxkey');
  if (go && keyIn) {
    let seq = 0;
    const prep = async () => {
      const k = keyIn.value.trim(), my = ++seq;
      go.dataset.ready = ''; go.href = '#';
      if (!k) return;
      const u = await dbxPrepare(k).catch(() => '');
      if (u && my === seq) { go.href = u; go.dataset.ready = '1'; }
    };
    keyIn.addEventListener('input', prep); prep();
    go.onclick = e => {
      if (go.dataset.ready) return;   // 網址已備好：讓連結自己開啟
      e.preventDefault();
      alert(keyIn.value.trim() ? '正在準備授權頁，請再按一次' : '請先貼上 App key');
    };
  }
  on('dbxfin', async () => {
    const code = $('#dbxcode').value.trim();
    if (!code) return alert('請貼上 Dropbox 顯示的授權碼');
    try {
      await dbxFinish(code);
      const hasLocal = (await dbAll('cats')).length > 0;
      const remote = await dbxBackupList().catch(() => []);
      if (!hasLocal) {
        alert(remote.length ? `已連結 Dropbox。
Dropbox 裡有 ${remote.length} 份備份（最新：${remote[0].info.label}），接著請按「從 Dropbox 還原」把資料載入這支手機。` : '已連結 Dropbox。之後新增資料就會自動備份。');
      } else {
        history.replaceState(null, '', '#/settings'); await route();
        toast('已連結 Dropbox，開始第一次備份');
        $('#dbxnow')?.click();   // 和「立即備份」一樣顯示進度
        return;
      }
      location.hash = '#/settings';
    } catch (e) { alert('連結失敗：' + e.message + '\n\n授權碼只能用一次；如果失敗，請重新按「① 前往 Dropbox 授權」取得新的授權碼。'); }
  });
  on('dbxnow', async () => {
    if (_dbxBusy) return alert('正在備份中，進度顯示在按鈕上方，請稍候。');
    if (!navigator.onLine) return alert('目前沒有網路，連上網路後再試一次。');
    const b = $('#dbxnow'); b.disabled = true; b.textContent = '備份中…';
    const pg = $('#dbxprog'); if (pg && !_dbxProg) { pg.hidden = false; pg.textContent = '備份中…'; }
    try {
      if (await dbxAutoBackup(true)) toast('已備份到 Dropbox');
      else if (!(await dbAll('cats')).length) alert('手機上還沒有貓咪資料，先不備份（避免空資料蓋掉 Dropbox 上的備份）。');
    } catch (e) { alert('備份失敗：' + e.message + '\n\n已經上傳的照片不會重傳，再按一次「立即備份」會接著傳。'); }
    if (location.hash.startsWith('#/settings')) route();
  });
  on('dbxres', async () => {
    let list;
    try { list = await dbxBackupList(); } catch (e) { return alert('讀取失敗：' + e.message); }
    if (!list.length) return alert('Dropbox 裡還沒有備份');
    const kindTitle = ['', '另存的備份', '每月保留'];
    const ov = document.createElement('div');
    ov.className = 'sheet-ov';
    ov.innerHTML = `<div class="sheet"><div class="grab"></div><h2 style="margin:0 0 6px">從 Dropbox 還原</h2>
      <div class="muted small">選一個日期。接下來會先和手機上的資料比對，再由你選要還原哪些。</div>
      <div id="dbxlist" style="margin-top:10px">${list.map((f, i) => `${f.info.kind && list[i - 1]?.info.kind !== f.info.kind ? `<div class="muted small" style="margin:10px 2px 6px">${kindTitle[f.info.kind]}</div>` : ''}<button type="button" class="btn block" style="margin-bottom:8px;justify-content:space-between" data-p="${esc(f.path_lower)}">
        <span>${esc(f.info.label)}${f.info.kind === 1 ? `<small class="muted"> ・${f.info.tag}</small>` : ''}</span><span class="muted small">${Math.max(1, Math.round(f.size / 1024))} KB</span></button>`).join('')}</div>
      <div id="dbxst" class="note" hidden></div>
      <button type="button" class="btn block" data-close>取消</button></div>`;
    document.body.appendChild(ov); document.body.classList.add('noscroll');
    requestAnimationFrame(() => ov.classList.add('on'));
    const close = () => { ov.classList.remove('on'); document.body.classList.remove('noscroll'); setTimeout(() => ov.remove(), 220); };
    ov.addEventListener('click', async e => {
      if (e.target === ov || e.target.closest('[data-close]')) return close();
      const b = e.target.closest('[data-p]'); if (!b) return;
      const st = $('#dbxst', ov);
      try {
        st.hidden = false;
        const f = list.find(x => x.path_lower === b.dataset.p);
        const label = f ? f.info.label + (f.info.tag ? `（${f.info.tag}）` : '') : '';
        st.textContent = '下載資料…';
        const data = JSON.parse(await dbxDownload(b.dataset.p));
        close();
        if (await openRestore(data, { title: `還原 ${label} 的備份`, source: 'dropbox', fetchPhotos: dbxFetchPhotos })) location.hash = '#/';
      } catch (err) { st.textContent = '還原失敗：' + err.message; }
    });
  });
  on('dbxoff', async () => {
    if (!confirm('解除和 Dropbox 的連結？之後不會再自動備份，已經備份的檔案會留在 Dropbox。')) return;
    await dbxDisconnect(); toast('已解除連結'); location.hash = '#/settings';
  });
}

// 打開 app、從背景回到 app 時檢查要不要備份
window.addEventListener('load', () => setTimeout(() => dbxAutoBackup().catch(() => {}), 3000));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(() => dbxAutoBackup().catch(() => {}), 1500); });
window.addEventListener('online', () => dbxAutoBackup().catch(() => {}));
