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
const dbPut = (s, v, k) => tx(s, 'readwrite', t => k === undefined ? t.objectStore(s).put(v) : t.objectStore(s).put(v, k));
const dbDel = (s, k) => tx(s, 'readwrite', t => t.objectStore(s).delete(k));

async function deleteReport(id) {
  const photos = await dbByIdx('photos', 'reportId', id);
  await tx(['reports', 'photos'], 'readwrite', t => {
    t.objectStore('reports').delete(id);
    photos.forEach(p => t.objectStore('photos').delete(p.id));
  });
}
async function deleteCat(id) {
  const [reports, events] = await Promise.all([dbByIdx('reports', 'catId', id), dbByIdx('events', 'catId', id)]);
  for (const r of reports) await deleteReport(r.id);
  await tx(['cats', 'events'], 'readwrite', t => {
    t.objectStore('cats').delete(id);
    events.forEach(e => t.objectStore('events').delete(e.id));
  });
}
