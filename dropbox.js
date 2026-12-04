'use strict';
/* ================= Dropbox 自動備份 =================
   使用 OAuth PKCE（不需要伺服器、不需要密鑰）。授權碼用「複製貼上」的方式，
   在 iPhone 主畫面 app 裡最穩定。資料只上傳到使用者自己的 Dropbox 應用程式資料夾。
   /data/backup-YYYY-MM-DD.json  每天一份（不含報告照片），保留 30 天
   /files/<照片id>.json          報告照片與 PDF，每個只上傳一次 */
const DBX = {
  auth: 'https://www.dropbox.com/oauth2/authorize',
  token: 'https://api.dropboxapi.com/oauth2/token',
  api: 'https://api.dropboxapi.com/2',
  content: 'https://content.dropboxapi.com/2',
  keep: 30,
};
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
    dbxProgress('備份中：上傳資料…');
    await dbxUpload(name, JSON.stringify(await buildBackupData(false)));
    // 報告照片：只上傳還沒傳過的（每傳完一個就記下來，中斷後再按會接著傳）
    const uploaded = new Set(s.uploaded || []);
    const todo = (await dbAll('photos')).filter(p => !uploaded.has(p.id));
    for (const [i, p] of todo.entries()) {
      dbxProgress(`備份中：上傳照片與附件 ${i + 1} / ${todo.length}（第一次比較久，中斷了再按「立即備份」會接著傳）`);
      if (p.kind && p.kind !== 'image') {
        // 影片、PDF、文件：原檔直接上傳（不轉成文字，省記憶體也省空間），另存一個說明檔（含縮圖）
        await dbxUpload(`/files/${p.id}.bin`, p.blob);
        await dbxUpload(`/files/${p.id}.json`, JSON.stringify({ id: p.id, reportId: p.reportId, kind: p.kind, name: p.name || '', type: p.blob.type || 'application/octet-stream', raw: true,
          previews: p.previews ? await Promise.all(p.previews.map(blobToDataURL)) : undefined }));
      } else await dbxUpload(`/files/${p.id}.json`, JSON.stringify(await photoToJSON(p)));
      uploaded.add(p.id);
      await dbxSave({ uploaded: [...uploaded] });
    }
    // 只保留最近 30 份
    const files = (await dbxList('/data')).sort((a, b) => b.name.localeCompare(a.name));
    for (const f of files.slice(DBX.keep)) await dbxCall('/files/delete_v2', { path: f.path_lower }).catch(() => {});
    dbxProgress('備份中：整理舊的備份…');
    await dbxSave({ lastBackupAt: started, lastBackupFile: name, error: null });
    return true;
  } catch (e) {
    await dbxSave({ error: e.message });
    if (force) throw e;
    return false;
  } finally { _dbxBusy = false; dbxProgress(''); }
}
async function dbxBackupList() {
  return (await dbxList('/data')).filter(f => /^backup-\d{4}-\d{2}-\d{2}\.json$/.test(f.name)).sort((a, b) => b.name.localeCompare(a.name));
}
async function dbxRestore(path, onProgress = () => {}) {
  onProgress('下載資料…');
  const data = JSON.parse(await dbxDownload(path));
  const refs = data.photos || [], full = [];
  for (let i = 0; i < refs.length; i++) {
    onProgress(`下載報告照片 ${i + 1}/${refs.length}…`);
    try {
      const m = JSON.parse(await dbxDownload(`/files/${refs[i].id}.json`));
      if (m.raw) m.blob = new Blob([await dbxDownload(`/files/${m.id}.bin`, true)], { type: m.type || (m.kind === 'video' ? 'video/quicktime' : 'application/octet-stream') });
      full.push(m);
    } catch { /* 照片遺失就略過 */ }
  }
  data.photos = full;
  const ok = await importBackupData(data);
  if (ok) await dbxSave({ uploaded: full.map(p => p.id) });
  return ok;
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
async function dropboxCardHTML() {
  const s = await dbxState();
  if (s.refresh) {
    return `<div class="card" id="dbxcard"><h2>${ic('cloud', 'ic-s')} Dropbox 自動備份</h2>
      <div>${ic('check', 'ic-s')} 已連結${s.lastBackupAt ? ` · 上次備份 <b>${agoTxt(s.lastBackupAt)}</b>（${new Date(s.lastBackupAt).toLocaleString('zh-TW', { hour12: false })}）` : ' · 尚未備份'}</div>
      <div id="dbxprog" class="note"${_dbxProg ? '' : ' hidden'}>${esc(_dbxProg)}</div>
      ${s.error && !_dbxBusy ? `<div class="note" style="color:var(--critical)">${esc(s.error)}</div>` : ''}
      <div class="muted small" style="margin-top:6px">打開 app 或資料有變動時會自動上傳到 Dropbox 的「應用程式」資料夾，每天一份、保留最近 30 天。</div>
      <div class="btnrow"><button id="dbxnow" class="btn primary">立即備份</button><button id="dbxres" class="btn">從 Dropbox 還原</button></div>
      <div class="btnrow" style="margin-top:6px"><button id="dbxoff" class="btn sm">中斷連結</button></div>
    </div>`;
  }
  return `<div class="card" id="dbxcard"><h2>${ic('cloud', 'ic-s')} Dropbox 自動備份</h2>
    <div class="muted">連結後，打開 app 或資料有變動就會自動備份到你的 Dropbox，不用再手動匯出。</div>
    <label class="field" style="margin-top:12px"><span>App key</span><input id="dbxkey" value="${esc(s.appKey || '')}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="在 Dropbox 開發者網站取得"></label>
    <a id="dbxgo" class="btn primary block" href="#" target="_blank" rel="noopener" style="text-decoration:none;box-sizing:border-box">① 前往 Dropbox 授權</a>
    <label class="field" style="margin-top:12px"><span>② 授權後，把 Dropbox 顯示的授權碼貼在這裡</span><input id="dbxcode" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    <button id="dbxfin" class="btn block">③ 完成連結</button>
  </div>`;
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
Dropbox 裡有 ${remote.length} 份備份（最新：${fmtDate(remote[0].name.slice(7, 17))}），接著請按「從 Dropbox 還原」把資料載入這支手機。` : '已連結 Dropbox。之後新增資料就會自動備份。');
      } else {
        await viewSettings();
        toast('已連結 Dropbox，開始第一次備份');
        $('#dbxnow')?.click();   // 和「立即備份」一樣顯示進度
        return;
      }
      viewSettings();
    } catch (e) { alert('連結失敗：' + e.message + '\n\n授權碼只能用一次；如果失敗，請重新按「① 前往 Dropbox 授權」取得新的授權碼。'); }
  });
  on('dbxnow', async () => {
    if (_dbxBusy) return alert('正在備份中，進度顯示在按鈕上方，請稍候。');
    if (!navigator.onLine) return alert('目前沒有網路，連上網路後再試一次。');
    const b = $('#dbxnow'); b.disabled = true; b.textContent = '備份中…';
    try {
      if (await dbxAutoBackup(true)) toast('已備份到 Dropbox');
      else if (!(await dbAll('cats')).length) alert('手機上還沒有貓咪資料，先不備份（避免空資料蓋掉 Dropbox 上的備份）。');
    } catch (e) { alert('備份失敗：' + e.message + '\n\n已經上傳的照片不會重傳，再按一次「立即備份」會接著傳。'); }
    if (location.hash.startsWith('#/settings')) viewSettings();
  });
  on('dbxres', async () => {
    let list;
    try { list = await dbxBackupList(); } catch (e) { return alert('讀取失敗：' + e.message); }
    if (!list.length) return alert('Dropbox 裡還沒有備份');
    const ov = document.createElement('div');
    ov.className = 'sheet-ov';
    ov.innerHTML = `<div class="sheet"><div class="grab"></div><h2 style="margin:0 0 6px">從 Dropbox 還原</h2>
      <div class="muted small">選一個日期。還原會把備份裡的資料加回這支手機（相同的資料以備份為準，手機上其他資料保留）。</div>
      <div id="dbxlist" style="margin-top:10px">${list.map(f => `<button type="button" class="btn block" style="margin-bottom:8px;justify-content:space-between" data-p="${esc(f.path_lower)}">
        <span>${fmtDate(f.name.slice(7, 17))}</span><span class="muted small">${Math.max(1, Math.round(f.size / 1024))} KB</span></button>`).join('')}</div>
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
        const ok = await dbxRestore(b.dataset.p, m => { st.textContent = m; });
        if (ok) { close(); toast('還原完成'); location.hash = '#/'; } else st.hidden = true;
      } catch (err) { st.textContent = '還原失敗：' + err.message; }
    });
  });
  on('dbxoff', async () => {
    if (!confirm('中斷和 Dropbox 的連結？已經備份的檔案會留在 Dropbox。')) return;
    await dbxDisconnect(); toast('已中斷連結'); viewSettings();
  });
}

// 打開 app、從背景回到 app 時檢查要不要備份
window.addEventListener('load', () => setTimeout(() => dbxAutoBackup().catch(() => {}), 3000));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(() => dbxAutoBackup().catch(() => {}), 1500); });
window.addEventListener('online', () => dbxAutoBackup().catch(() => {}));
