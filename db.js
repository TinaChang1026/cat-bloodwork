'use strict';
/* 資料庫（IndexedDB）存取（原本都在 app.js；依 index.html 的順序載入，共用全域函式） */

/* ================= 資料庫（IndexedDB，資料預設存在這支手機；開 Dropbox 備份後也會存一份到使用者的 Dropbox） ================= */
const DB_NAME = 'catlab', DB_VER = 3;
let dbPromise;
function db() {
  if (!dbPromise) dbPromise = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VER);
    r.onupgradeneeded = () => {
      const d = r.result, has = n => d.objectStoreNames.contains(n);
      if (!has('cats')) d.createObjectStore('cats', { keyPath: 'id' });
      if (!has('reports')) d.createObjectStore('reports', { keyPath: 'id' }).createIndex('catId', 'catId');
      if (!has('photos')) d.createObjectStore('photos', { keyPath: 'id' }).createIndex('reportId', 'reportId');
      if (!has('kv')) d.createObjectStore('kv');
      if (!has('events')) d.createObjectStore('events', { keyPath: 'id' }).createIndex('catId', 'catId');
      if (!has('supplies')) d.createObjectStore('supplies', { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbPromise;
}
async function tx(stores, mode, fn, opts = {}) {
  const d = await db();
  const t = d.transaction(stores, mode);
  const done = new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  const out = fn(t);
  const val = out instanceof IDBRequest
    ? await new Promise((res, rej) => { out.onsuccess = () => res(out.result); out.onerror = () => rej(out.error); })
    : out;
  await done;
  if (mode === 'readwrite' && !opts.quiet && typeof markDirty === 'function') markDirty();   // 觸發自動備份
  return val;
}
const dbGet = (s, k) => tx(s, 'readonly', t => t.objectStore(s).get(k));
const dbAll = s => tx(s, 'readonly', t => t.objectStore(s).getAll());
const dbByIdx = (s, i, v) => tx(s, 'readonly', t => t.objectStore(s).index(i).getAll(v));
// iOS Safari：從資料庫讀出來的照片（Blob）原封不動再存回去，舊紀錄被覆蓋時照片檔可能被系統刪掉，畫面變成「?」。
// 所以存檔前一律把 Blob 讀出來、另做一份新的（照片、影片、PDF、預覽圖都一樣）。讀不出來的（已經壞掉）照原樣保留
async function freshBlobs(v, depth = 0) {
  if (v instanceof Blob) { try { return new Blob([await v.arrayBuffer()], { type: v.type }); } catch (e) { return v; } }
  if (depth > 4 || !v || typeof v !== 'object') return v;
  if (Array.isArray(v)) return Promise.all(v.map(x => freshBlobs(x, depth + 1)));
  if (Object.getPrototypeOf(v) !== Object.prototype) return v;
  const o = {};
  for (const [k, x] of Object.entries(v)) o[k] = await freshBlobs(x, depth + 1);
  return o;
}
const dbPut = async (s, v, k) => { v = await freshBlobs(v); return tx(s, 'readwrite', t => k === undefined ? t.objectStore(s).put(v) : t.objectStore(s).put(v, k)); };
const dbDel = (s, k) => tx(s, 'readwrite', t => t.objectStore(s).delete(k));

async function deleteReport(id) {
  const photos = await dbByIdx('photos', 'reportId', id);
  await tx(['reports', 'photos'], 'readwrite', t => {
    t.objectStore('reports').delete(id);
    photos.forEach(p => t.objectStore('photos').delete(p.id));
  });
}
// 刪除紀錄（連同它的照片／影片，存在 photos、reportId＝紀錄 id）
async function deleteEvent(id) {
  const media = await dbByIdx('photos', 'reportId', id);
  await tx(['events', 'photos'], 'readwrite', t => {
    t.objectStore('events').delete(id);
    media.forEach(p => t.objectStore('photos').delete(p.id));
  });
}
// 儲存紀錄與照片／影片的增減（同一個交易，避免只存一半）
async function saveEventMedia(e, st) {
  await tx(['events', 'photos'], 'readwrite', t => {
    t.objectStore('events').put(e);
    if (!st) return;
    st.removed.forEach(pid => t.objectStore('photos').delete(pid));
    st.added.forEach(p => t.objectStore('photos').put({ ...p, reportId: e.id }));
  });
}
async function deleteCat(id) {
  const [reports, events] = await Promise.all([dbByIdx('reports', 'catId', id), dbByIdx('events', 'catId', id)]);
  for (const r of reports) await deleteReport(r.id);
  const media = (await Promise.all(events.map(e => dbByIdx('photos', 'reportId', e.id)))).flat();
  await tx(['cats', 'events', 'photos'], 'readwrite', t => {
    t.objectStore('cats').delete(id);
    events.forEach(e => t.objectStore('events').delete(e.id));
    media.forEach(p => t.objectStore('photos').delete(p.id));
  });
}

// 「取代舊紀錄」：刪掉舊的報告／紀錄。新的沒有任何附件時，把舊的附件搬到新的那筆（照片另存新份，見 freshBlobs）
async function moveMedia(oldId, newId) {
  const m = await dbByIdx('photos', 'reportId', oldId);
  const fr = await Promise.all(m.map(p => freshBlobs({ ...p, reportId: newId })));
  if (fr.length) await tx('photos', 'readwrite', t => fr.forEach(p => t.objectStore('photos').put(p)));
}
async function replaceOldEvent(oldId, newId, keepMedia) { if (keepMedia) await moveMedia(oldId, newId); await deleteEvent(oldId); }
async function replaceOldReport(oldId, newId, keepMedia) { if (keepMedia) await moveMedia(oldId, newId); await deleteReport(oldId); }
