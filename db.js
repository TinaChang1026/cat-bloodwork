'use strict';
/* 資料庫（IndexedDB）存取（原本都在 app.js；依 index.html 的順序載入，共用全域函式） */

/* ================= 資料庫（IndexedDB，資料預設存在這支手機；開 Dropbox 備份後也會存一份到使用者的 Dropbox） ================= */
const DB_NAME = window.CATLAB_DB || 'catlab', DB_VER = 4;   // 預覽頁（demo.html）用另一個資料庫，不會碰到真的資料   // v226 版本 4：新增 trash（最近刪除）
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
      if (!has('trash')) d.createObjectStore('trash', { keyPath: 'id' });
    };
    r.onsuccess = () => { const d = r.result; d.onversionchange = () => { d.close(); dbPromise = null; }; res(d); };   // 新版要升級資料庫時，舊頁面讓出連線
    r.onblocked = () => { try { toast('請關閉其他開啟本 app 的 Safari 分頁，資料庫才能更新'); } catch {} };
    r.onerror = () => rej(r.error);
  });
  return dbPromise;
}
async function tx(stores, mode, fn, opts = {}) {
  const d = await db();
  const t = d.transaction(stores, mode);
  const done = new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  let out;
  try { out = fn(t); } catch (e) { done.catch(() => {}); try { t.abort(); } catch (_) {} throw e; }   // v588 寫到一半出錯整個不寫
  const val = out instanceof IDBRequest
    ? await new Promise((res, rej) => { out.onsuccess = () => res(out.result); out.onerror = () => rej(out.error); })
    : out;
  await done;
  if (mode === 'readwrite' && !opts.quiet && typeof markDirty === 'function') markDirty();   // 觸發自動備份
  return val;
}
// v213 疫苗、驅蟲分成兩個類型：舊資料的驅蟲是 type 'vaccine'＋vaxItem dewormIn/Out/All，讀出來時當成 'deworm'（資料不改，下次儲存才寫成新類型）
const normEv = e => { if (e && e.type === 'vaccine' && /^deworm/.test(e.vaxItem || '')) e.type = 'deworm'; if (e && e.type === 'other' && (e.icon || e.iconImg)) e.type = 'custom'; evTextFix(e); return e; };
// v296 尿尿選項改名：尿液顏色「看不出來」→「無法判斷」、狀況「尿不出來」→「無法排尿」。
// 打開 app 時把資料庫裡的舊值改掉一次（migrateEvText）；還原舊備份時讀出來也會換成新的名稱
const EV_TEXT_FIX = { color: { '看不出來': '無法判斷' }, tags: { '尿不出來': '無法排尿', '鏟砂': '鏟屎', '清眼睛': '清潔眼睛', '清耳朵': '清潔耳朵', '清下巴': '清潔下巴' } };   // v333 清潔「鏟砂」改名「鏟屎」；v337 清眼睛／清耳朵／清下巴改名
function evTextFix(e) {
  if (!e || typeof e !== 'object') return false;
  let ch = false;
  if (EV_TEXT_FIX.color[e.color]) { e.color = EV_TEXT_FIX.color[e.color]; ch = true; }
  if (Array.isArray(e.tags) && e.tags.some(t => EV_TEXT_FIX.tags[t])) { e.tags = [...new Set(e.tags.map(t => EV_TEXT_FIX.tags[t] || t))]; ch = true; }
  // v319 便便「腹瀉」改名「水便」（症狀的腹瀉不變；使用者自己把腹瀉加回便便選項時不改）
  if (e.type === 'stool' && Array.isArray(e.tags) && e.tags.includes('腹瀉') && !(typeof LOG_CFG !== 'undefined' && LOG_CFG.stool.tags.includes('腹瀉'))) { e.tags = [...new Set(e.tags.map(t => t === '腹瀉' ? '水便' : t))]; ch = true; }
  // v337 刷牙、剪指甲、梳毛、洗澡、鏟屎又獨立成類型：清潔紀錄只有這一項的，直接改成那個類型（好幾項的由 migrateEvText 拆開）
  if (e.type === 'treatment' && Array.isArray(e.tags) && e.tags.length === 1 && SPLIT_TAG[e.tags[0]]) { e.type = SPLIT_TAG[e.tags[0]]; Reflect.deleteProperty(e, 'tags'); ch = true; }
  const SYM_REN = { '食慾差': '食慾下降', '精神差': '精神不佳', '躲起來': '躲藏', '走路異常': '步態異常' };
  if (e.type === 'symptom' && Array.isArray(e.tags) && e.tags.some(t => SYM_REN[t])) { e.tags = [...new Set(e.tags.map(t => SYM_REN[t] || t))]; ch = true; }
  // v320 看診的「看診醫院／事由」分成兩格：舊紀錄的標題「星光動物醫院 門診」拆成看診醫院＋事由
  if (e.type === 'visit' && e.clinic == null && e.title) {
    const m = String(e.title).trim().match(VISIT_CLINIC_RE);
    if (m) { e.clinic = m[1].trim(); e.title = m[2].trim(); ch = true; }
  }
  return ch;
}
const VISIT_CLINIC_RE = /^(.*?(?:醫院|診所|醫療中心|醫學中心|hospital|clinic))\s*(.*)$/i;
async function migrateEvText() {
  const fix = [];
  await tx('events', 'readonly', t => { const rq = t.objectStore('events').openCursor(); rq.onsuccess = () => { const c = rq.result; if (!c) return; const v = c.value; if (evTextFix(v)) fix.push(v); c.continue(); }; });
  // v337 清潔紀錄裡有刷牙、剪指甲、梳毛、洗澡、鏟屎（和其他項目一起記的）：拆成各自類型的紀錄；原本那筆留其他清潔項目、說明、備註與附件
  const add = [], all = [];
  await tx('events', 'readonly', t => { const rq = t.objectStore('events').openCursor(); rq.onsuccess = () => { const c = rq.result; if (!c) return; all.push(c.value); c.continue(); }; });
  for (const v of all) {
    if (v.type !== 'treatment' || !Array.isArray(v.tags)) continue;
    const sp = v.tags.filter(t => SPLIT_TAG[t]);
    if (!sp.length) continue;
    const rest = v.tags.filter(t => !SPLIT_TAG[t]);
    const base = { catId: v.catId, date: v.date, time: v.time || '', ...(v.shared ? { shared: true } : {}) };
    let mk = sp;
    if (rest.length) v.tags = rest;
    else { v.type = SPLIT_TAG[sp[0]]; Reflect.deleteProperty(v, 'tags'); mk = sp.slice(1); }
    mk.forEach(t => add.push({ id: uid(), ...base, type: SPLIT_TAG[t] }));
    if (!fix.includes(v)) fix.push(v);
  }
  if (fix.length || add.length) await tx('events', 'readwrite', t => [...fix, ...add].forEach(v => t.objectStore('events').put(v)));
  return fix.length + add.length;
}
// v235 特殊檢驗併入血液檢查；v342 其他項目裡的 FIV、FeLV、貓瘟、心絲蟲、proBNP 快篩（陰性／陽性、沒有 Ct 等說明）讀出時放進內建項目（資料庫不改，下次儲存才寫入）
const normRep = r => {
  if (!r) return r;
  if (r.kind === 'special' || r.kind === 'heart') r.kind = 'blood';   // v542 心臟檢驗併入血液檢查
  if (Array.isArray(r.extraKinds)) r.extraKinds = r.extraKinds.map(k => k === 'heart' ? 'blood' : k);
  if (Array.isArray(r.extras) && r.extras.length && typeof PATHOGENS !== 'undefined') {
    const ex0 = r.extras, moved = [];
    r.extras = r.extras.filter(x => {
      if (!x || x.detail || !/^(陰性|陽性|弱陽性|正常|異常|negative|positive|normal|abnormal)$/i.test(String(x.result || '').trim())) return true;
      const U = String(x.name || '').toUpperCase(), p = PATHOGENS.find(z => z.item && z.kw.some(k => U.includes(k)));
      if (!p) return true;
      r.values = r.values || {};
      if (r.values[p.item] != null && r.values[p.item] !== '') return true;
      r.values[p.item] = String(x.result).trim(); moved.push(p.item); return false;
    });
    // v345 記下原本的其他項目順序（不會存進資料庫），判斷「報告上先出現的類型」時用
    // v611 %RETIC、BUN/CREA、Osm Calc（以及其他儀器的 RDW-SD、顆粒球、中間細胞、間接膽紅素、氧分壓、鹼基過剩、血氧飽和度、纖維蛋白原、D-二聚體）有自己的欄位了：舊報告存在其他項目裡的數值讀出時放進欄位
    r.extras = r.extras.filter(x => {
      const n = String(x?.name || '').toUpperCase().replace(/\s/g, ''), hit = EX2KEY.find(([re]) => re.test(n)), k = hit ? hit[1] : '';
      const v = k && String(x.result || '').trim().replace(/\s*%$/, '');
      if (!k || x.detail || !/^[<>≤≥]?-?\d+(\.\d+)?$/.test(v)) return true;
      r.values = r.values || {};
      if (r.values[k] != null && r.values[k] !== '') return true;
      r.values[k] = v; moved.push(k); return false;
    });
    urinePh(r, r.kind === 'urine');   // v614
    if (moved.length) try { Object.defineProperty(r, '_ex0', { value: ex0, enumerable: false }); Object.defineProperty(r, '_exk', { value: moved, enumerable: false }); } catch {}
  }
  return r;
};
// v611 舊報告「其他項目」名稱 → 內建欄位（名稱已轉大寫、去空白；順序重要：百分比先比）
const EX2KEY = [
  [/^%RETIC|^RETIC%|網織球百分比|網狀紅血球百分比/, 'RETICP'], [/^(BUN\/CREA?|B\/C)|尿素氮\/肌酸酐/, 'BUNCREA'], [/^OSM|估算滲透壓/, 'OSM'],
  [/^(RDW-?SD|RDWA)(?![A-Z])|紅血球分布寬度標準差/, 'RDWSD'], [/^(GRA%|%GRA)|顆粒球百分比|顆粒球比例/, 'GRAP'], [/^(MID%|%MID)|中間細胞百分比|中間細胞比例/, 'MIDP'],
  [/^GRA#?(?![A-Z%])|^顆粒球/, 'GRA'], [/^MID#?(?![A-Z%])|^中間細胞/, 'MID'], [/^IBIL|間接膽紅素/, 'IBIL'], [/^PO2|^氧分壓/, 'PO2'],
  [/^U-?SG(?![A-Z])|尿比重/, 'USG'], [/^(U-?PH|URINEPH)(?![A-Z])|尿液?(PH|酸鹼)/, 'UPH'],   // v614 尿液（名稱已轉大寫、去掉空白）
  [/^BE(ECF|\(ECF\))?(?![A-Z])|鹼基過剩/, 'BE'], [/^C?SO2|血氧飽和度/, 'SO2'], [/^FIB|纖維蛋白原/, 'FIB'], [/^D-?DIMER|D-二聚體/, 'DDIMER'],
];
// v619 品種的簡稱、別名統一成清單上的全名（使用者：統一 英短／英國短毛貓）；整個名稱一樣才換，自己填的其他寫法不動
const BREED_ALIAS = { '米克斯': ['混種', '混種貓', 'mix', '米克斯貓'], '英國短毛貓': ['英短', '英短貓', '英國短毛', 'british shorthair'], '美國短毛貓': ['美短', '美短貓', '美國短毛', 'american shorthair'],
  '蘇格蘭摺耳貓': ['摺耳', '摺耳貓', '折耳', '折耳貓', '蘇格蘭摺耳', '蘇格蘭折耳', '蘇格蘭折耳貓', 'scottish fold'], '布偶貓': ['布偶', 'ragdoll'], '波斯貓': ['波斯', 'persian'],
  '異國短毛貓': ['異短', '異國短毛', '加菲貓', 'exotic shorthair'], '緬因貓': ['緬因', 'maine coon'], '俄羅斯藍貓': ['俄藍', '俄羅斯藍', 'russian blue'], '曼赤肯': ['曼赤肯貓', '曼基康', '短腿貓', 'munchkin'],
  '孟加拉貓': ['孟加拉', '豹貓', 'bengal'], '暹羅貓': ['暹羅', 'siamese'], '挪威森林貓': ['挪威森林', '森林貓', 'norwegian forest cat'], '阿比西尼亞貓': ['阿比西尼亞', 'abyssinian'],
  '德文捲毛貓': ['德文', '德文貓', '德文捲毛', '德文卷毛貓', 'devon rex'], '斯芬克斯（無毛貓）': ['斯芬克斯', '斯芬克斯貓', '無毛貓', 'sphynx'] };
const breedName = b => { const t = String(b || '').trim(), k = t.toLowerCase().replace(/\s+/g, ' '); return (Object.entries(BREED_ALIAS).find(([, l]) => l.includes(k)) || [t])[0]; };
const normCat = c => { if (c && c.breed) c.breed = breedName(c.breed); return c; };
const normEvs = (s, v) => { const f = s === 'events' ? normEv : s === 'reports' ? normRep : s === 'cats' ? normCat : null; return !f ? v : Array.isArray(v) ? v.map(f) : f(v); };
const dbGet = (s, k) => tx(s, 'readonly', t => t.objectStore(s).get(k)).then(v => normEvs(s, v));
const dbAll = s => tx(s, 'readonly', t => t.objectStore(s).getAll()).then(v => normEvs(s, v));
const dbByIdx = (s, i, v) => tx(s, 'readonly', t => t.objectStore(s).index(i).getAll(v)).then(x => normEvs(s, x));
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

/* v226 最近刪除（回收桶）：刪除報告、紀錄、貓咪、用品時，整筆連同附件先移到 trash，保留 30 天（TRASH_DAYS），
   可以在 設定 → 最近刪除 拿回來或永久刪除。trash 不進備份，只在這支手機。purge: true＝直接永久刪除 */
const TRASH_DAYS = 30;
async function trashEntry(kind, data, photos, extra) {
  return freshBlobs({ id: 't' + uid(), kind, at: new Date().toISOString(), catId: data.catId || (kind === 'cat' ? data.id : ''), data, photos: photos || [], extra: extra || null });
}
const deleteReport = (id, opt = {}) => trashOrPurge(deleteReport1, id, opt);
// v593 手機空間滿：刪除要先寫進「最近刪除」也會失敗（沒辦法刪東西騰出空間）→ 問要不要直接永久刪除（還會再問一次「最後確認」）
async function trashOrPurge(fn, id, opt) {
  if (opt.purge) return fn(id, opt);
  try { return await fn(id, opt); }
  catch (e) {
    if (opt.noAsk || !(typeof isQuotaErr === 'function' && isQuotaErr(e))) throw e;
    if (!await askConfirm('手機的儲存空間不夠，沒辦法先放進「最近刪除」。\n要直接永久刪除嗎？刪除後不能還原。', { ok: '永久刪除', cancel: '取消', danger: true, twice: false })) { const c = new Error('已取消刪除'); c.name = 'CancelDelete'; throw c; }
    window._purgedAt = Date.now();
    return fn(id, { ...opt, purge: true });
  }
}
async function deleteReport1(id, opt = {}) {
  const photos = await dbByIdx('photos', 'reportId', id), r = await dbGet('reports', id);
  const te = !opt.purge && r ? await trashEntry('report', r, photos) : null;
  await tx(['reports', 'photos', 'trash'], 'readwrite', t => {
    t.objectStore('reports').delete(id);
    photos.forEach(p => t.objectStore('photos').delete(p.id));
    if (te) t.objectStore('trash').put(te);
  });
}
// 刪除紀錄（連同它的照片／影片，存在 photos、reportId＝紀錄 id）
// v568 同一隻貓、同一天、數值一樣的體重／體溫／血壓只留一筆（使用者回報看診頁出現兩筆一樣的體重）：
// 留連到看診的那筆（沒有就留最早的），另一筆缺的欄位（體溫、時間、備註）補進來，多的放進最近刪除（30 天內可還原）。回傳合併了幾筆
const VITAL_KEY = { weight: o => o.value, temp: o => o.temp, bp: o => `${o.sys}/${o.dia ?? ''}` };
async function mergeDupVitals() {
  const all = await dbAll('events'), groups = new Map();
  for (const o of all) {
    const f = VITAL_KEY[o.type]; if (!f || o.isRange) continue;
    const v = f(o); if (v == null || v === '' || /undefined/.test(String(v))) continue;
    const k = [o.catId, o.type, o.date, typeof v === 'number' ? v.toFixed(3) : String(v)].join('|');
    (groups.get(k) || groups.set(k, []).get(k)).push(o);
  }
  let n = 0;
  for (const l of groups.values()) {
    if (l.length < 2) continue;
    l.sort((a, b) => (b.visitId ? 1 : 0) - (a.visitId ? 1 : 0) || String(a.createdAt || a.id).localeCompare(String(b.createdAt || b.id)));
    const keep = { ...l[0] }; let changed = false;
    for (const o of l.slice(1)) {
      if (o.time && keep.time && o.time !== keep.time) continue;   // 不同時間量的：兩筆都留
      if (o.visitId && keep.visitId && o.visitId !== keep.visitId) continue;   // 屬於不同看診：都留
      for (const f of ['time', 'temp', 'note', 'visitId']) if ((keep[f] == null || keep[f] === '') && o[f] != null && o[f] !== '') { keep[f] = o[f]; changed = true; }
      await deleteEvent(o.id, { noAsk: true }); n++;
    }
    if (changed) await dbPut('events', keep);
  }
  return n;
}
const deleteEvent = (id, opt = {}) => trashOrPurge(deleteEvent1, id, opt);
async function deleteEvent1(id, opt = {}) {
  const media = await dbByIdx('photos', 'reportId', id), ev = await dbGet('events', id);
  const te = !opt.purge && ev ? await trashEntry('event', ev, media) : null;
  await tx(['events', 'photos', 'trash'], 'readwrite', t => {
    t.objectStore('events').delete(id);
    media.forEach(p => t.objectStore('photos').delete(p.id));
    if (te) t.objectStore('trash').put(te);
  });
  if (ev?.care) {
    const ent = await careUndo(ev).catch(() => null);
    if (te && ent && ent.date) { te.extra = { ...(te.extra || {}), careLog: ent }; await tx('trash', 'readwrite', t => t.objectStore('trash').put(te)); }   // v591 從最近刪除拿回來時，把那次完成加回去
  }
}
const deleteSupply = (id, opt = {}) => trashOrPurge(deleteSupply1, id, opt);
async function deleteSupply1(id, opt = {}) {
  const s = await dbGet('supplies', id);
  const te = !opt.purge && s ? await trashEntry('supply', s) : null;
  await tx(['supplies', 'trash'], 'readwrite', t => { t.objectStore('supplies').delete(id); if (te) t.objectStore('trash').put(te); });
}
// 刪除貓咪：貓咪、所有報告、紀錄與附件放進同一筆最近刪除，拿回來時整隻一起回來
async function catDeps(id) {
  const [reports, events] = await Promise.all([dbByIdx('reports', 'catId', id), dbByIdx('events', 'catId', id)]);
  const photos = (await Promise.all([...reports, ...events].map(x => dbByIdx('photos', 'reportId', x.id)))).flat();
  return { reports, events, photos };
}
const deleteCat = (id, opt = {}) => trashOrPurge(deleteCat1, id, opt);
async function deleteCat1(id, opt = {}) {
  const c = await dbGet('cats', id), { reports, events, photos } = await catDeps(id);
  const te = !opt.purge && c ? await trashEntry('cat', c, photos, { reports, events }) : null;
  // v588 共用的紀錄（其他貓咪也看得到）不跟著刪：改記在還在的第一隻貓
  const other = (await dbAll('cats')).find(x => x.id !== id), keep = other ? events.filter(e => e.shared) : [], keepIds = new Set(keep.map(e => e.id));
  await tx(['cats', 'reports', 'events', 'photos', 'trash'], 'readwrite', t => {
    t.objectStore('cats').delete(id);
    reports.forEach(r => t.objectStore('reports').delete(r.id));
    events.forEach(e => keepIds.has(e.id) ? t.objectStore('events').put({ ...e, catId: other.id }) : t.objectStore('events').delete(e.id));
    photos.forEach(p => { if (!keepIds.has(p.reportId)) t.objectStore('photos').delete(p.id); });
    if (te) t.objectStore('trash').put(te);
  });
}
// v334 設定裡的項目（日常紀錄類型、自己新增的格子、物品類別、定期事項常用項目）刪除時也放進最近刪除，在那裡還原
async function trashSetting(what, item, label, icon) {
  const te = { id: 't' + uid(), kind: 'setting', at: new Date().toISOString(), catId: '', data: { what, item, label, icon }, photos: [], extra: null };
  await tx('trash', 'readwrite', t => t.objectStore('trash').put(te));
}
const trashLeft = te => Math.max(0, TRASH_DAYS - Math.floor((Date.now() - new Date(te.at).getTime()) / 864e5));
// 拿回來：照原本的 id 寫回（同 id 已存在就覆蓋＝回到刪除前的內容）
async function restoreTrash(tid) {
  const te = await tx('trash', 'readonly', t => t.objectStore('trash').get(tid));
  if (!te) return false;
  if (te.kind === 'setting') { await restoreSetting(te.data); await tx('trash', 'readwrite', t => t.objectStore('trash').delete(tid)); return true; }
  if (te.kind !== 'cat' && te.kind !== 'supply' && te.data.catId && !(await dbGet('cats', te.data.catId))) throw new Error('這隻貓咪已經刪除了，請先還原貓咪');
  const fr = await freshBlobs(te);
  await tx(['cats', 'reports', 'events', 'photos', 'supplies', 'trash'], 'readwrite', t => {
    const st = { report: 'reports', event: 'events', cat: 'cats', supply: 'supplies' }[fr.kind];
    t.objectStore(st).put(fr.data);
    (fr.extra?.reports || []).forEach(r => t.objectStore('reports').put(r));
    (fr.extra?.events || []).forEach(e => t.objectStore('events').put(e));
    (fr.photos || []).forEach(p => t.objectStore('photos').put(p));
    t.objectStore('trash').delete(tid);
  });
  if (fr.kind === 'event' && fr.data && fr.data.care) await careRedo(fr.data, fr.extra?.careLog).catch(() => {});
  return true;
}
// 超過 30 天的自動永久刪除（打開 app 時）
async function purgeTrash() {
  const all = await tx('trash', 'readonly', t => t.objectStore('trash').getAll());
  const old = all.filter(te => trashLeft(te) <= 0);
  if (old.length) await tx('trash', 'readwrite', t => old.forEach(te => t.objectStore('trash').delete(te.id)), { quiet: true });
}
// v213 刪掉定期事項「已完成」產生的紀錄：那次完成的其他貓咪紀錄也都刪了，就把那次完成拿掉，上次完成日期退回前一次（扣掉的庫存不自動加回）
async function careUndo(ev) {
  const s = await dbGet('supplies', ev.care);
  if (!s || !Array.isArray(s.log)) return;
  const i = s.log.findIndex(x => (x.evIds || []).includes(ev.id));
  if (i < 0) return;
  const ent = s.log[i], left = ent.evIds.filter(x => x !== ev.id);
  if (left.length) { s.log[i] = { ...ent, evIds: left }; return dbPut('supplies', s); }
  s.log.splice(i, 1);
  const h = (s.history || []).slice(), j = h.lastIndexOf(ent.date);
  if (j >= 0) h.splice(j, 1);
  s.history = h;
  const prev = [...h, ...s.log.map(x => x.date)].filter(Boolean).sort().pop();
  const back = prev && s.lastDone === ent.date && prev !== ent.date;
  if (back) s.lastDone = prev;
  await dbPut('supplies', s);
  if (back && typeof toast === 'function') setTimeout(() => toast(`定期事項「${s.name}」的上次完成日期已改回 ${prev}`), 400);
  return ent;
}
// v591 建議 12：定期事項完成的紀錄從最近刪除拿回來時，完成紀錄與上次完成日期也加回去（careUndo 的反向）
async function careRedo(ev, ent) {
  const s = ev && ev.care ? await dbGet('supplies', ev.care) : null;
  if (!s) return;
  s.log = Array.isArray(s.log) ? s.log.slice() : [];
  const i = s.log.findIndex(x => x.date === ev.date && Array.isArray(x.evIds) && x.evIds.length);
  if (i >= 0) { if (!s.log[i].evIds.includes(ev.id)) s.log[i] = { ...s.log[i], evIds: [...s.log[i].evIds, ev.id] }; }
  else {
    s.log.push({ ...(ent && ent.date === ev.date ? ent : { date: ev.date }), evIds: [ev.id] });
    s.log.sort((a, b) => String(a.date).localeCompare(String(b.date)));
    s.history = [...(s.history || []), ev.date];
  }
  if (ev.date && (!s.lastDone || ev.date > s.lastDone)) s.lastDone = ev.date;
  await dbPut('supplies', s);
}
// 儲存紀錄與照片／影片的增減（同一個交易，避免只存一半）
async function saveEventMedia(e, st, st2) {
  const puts = [...await mediaPuts(st, e.id), ...await mediaPuts(st2, e.id)];   // v439 含調整過的順序；v544 st2＝看診的收據照片
  await tx(['events', 'photos'], 'readwrite', t => {
    t.objectStore('events').put(e);
    [st, st2].forEach(s => s && s.removed.forEach(pid => t.objectStore('photos').delete(pid)));
    puts.forEach(p => t.objectStore('photos').put(p));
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

// v236 把一份新資料併進已有的報告：數值不改，只補空白的項目、範圍、單位與其他項目；附件排在原本的後面，
// 大小和原本某個附件一樣的視為同一個檔案不重複加。匯入醫院 PDF 與新增報告的「把附件加進舊的報告」共用
async function mergeIntoReport(oldId, src, atts = []) {
  const r = await dbGet('reports', oldId);
  if (!r) throw new Error('找不到原本的報告');
  const old = await dbByIdx('photos', 'reportId', oldId);
  const sizes = new Set(old.map(p => p.blob?.size).filter(Boolean));
  let ord = old.some(p => !Number.isFinite(p.order)) ? 2e6 : old.reduce((m, p) => Math.max(m, p.order ?? -1), old.length - 1) + 1;   // 舊附件沒有 order 時排在它們後面
  const puts = [];
  for (const p of atts) {
    const sz = p.blob?.size;
    if (!sz || sizes.has(sz)) continue;
    sizes.add(sz);
    puts.push(await freshBlobs({ ...p, id: uid(), reportId: oldId, order: ord++ }));
  }
  let nVal = 0;
  r.values = { ...(r.values || {}) }; r.ranges = { ...(r.ranges || {}) };
  const blank = v => v === undefined || v === null || String(v).trim() === '';
  const hasRng = x => (x || []).some(v => v != null && v !== '');
  for (const [k, v] of Object.entries(src.values || {})) {
    if (blank(v)) continue;
    if (blank(r.values[k])) {
      r.values[k] = v; nVal++;
      if (hasRng(src.ranges?.[k])) r.ranges[k] = src.ranges[k];
      if (src.units?.[k]) r.units = { ...(r.units || {}), [k]: src.units[k] };
    } else if (hasRng(src.ranges?.[k]) && !hasRng(r.ranges[k])) r.ranges[k] = src.ranges[k];
  }
  const names = new Set((r.extras || []).map(x => String(x.name || '').trim()));
  const addEx = (src.extras || []).filter(x => x.name && !names.has(String(x.name).trim()));
  if (addEx.length) { r.extras = [...(r.extras || []), ...addEx]; nVal += addEx.length; }
  if (!r.rows?.length && src.rows?.length) { r.rows = src.rows; nVal++; }   // v248 補上報告原本的項目順序
  if (!r.src && src.src) r.src = src.src;
  if (!r.clinic && src.clinic) r.clinic = src.clinic;
  r.updatedAt = new Date().toISOString();
  await tx(['reports', 'photos'], 'readwrite', t => { t.objectStore('reports').put(r); puts.forEach(p => t.objectStore('photos').put(p)); });
  return { nAtt: puts.length, nVal };
}

// v600 檢查報告一定放在看診紀錄裡（使用者：看診紀錄裡面包含報告，報告不能自己獨立存在；還沒填看診日期時，報告讀到日期就帶回看診）
// 報告沒有連到看診：連到同一隻貓、同一天的看診（有好幾筆時取時間最早的），沒有就新增一筆看診（醫院照報告的）。
// 連到的看診日期還是預設的（dateAuto，新增看診時沒有自己改過日期）而報告日期不同：看診（和它的體重、體溫、血壓）改成報告日期。
// v602 沒有看診的舊報告（使用者：要）：每次打開 App 檢查一次，同一天有看診就放進去，沒有就新增一筆看診（從備份還原回來的舊報告也會在下次打開時放好）
async function soloRepsToVisits() {
  const vids = new Set((await dbAll('events')).filter(e => e.type === 'visit').map(e => e.id));
  const reps = (await dbAll('reports')).filter(r => r.date && r.kind !== 'doc' && !(r.visitId && vids.has(r.visitId)));
  if (!reps.length) return 0;
  await ensureVisits(reps);
  return reps.length;
}
// v604 使用者：取消新增報告以後還是有新增看診紀錄（App 中途被關掉過，換頁紀錄不見）。打開 App 時把「按新增檢查報告時先存、之後沒按儲存、
// 也沒有報告」的看診放進最近刪除（30 天內可還原）。v600–v603 先存的看診沒有 draftNew 記號：日期是預設的（dateAuto）而且什麼都沒填的也算。
// 還有沒存完的報告草稿時不動（草稿存完會放進這筆看診）
async function dropDraftVisits() {
  if (await dbGet('kv', 'draft').catch(() => null)) return 0;
  const evs = await dbAll('events'), reps = await dbAll('reports');
  const empty = v => !v.title && !v.note && !v.clinic && !v.doctor && !v.desc && !(v.hist || []).length && v.cost == null && !(v.billItems || []).length && !v.nextVisit && !(v.tags || []).length;
  let n = 0;
  for (const v of evs.filter(x => x.type === 'visit' && (x.draftNew || (x.dateAuto && empty(x))))) {
    if (reps.some(r => r.visitId === v.id) || location.hash.includes(v.id)) continue;   // 打開時正停在這筆看診或它的報告頁：不動
    if (!v.draftNew && (evs.some(x => x.visitId === v.id) || (await dbByIdx('photos', 'reportId', v.id)).length)) continue;
    for (const k of evs.filter(x => x.visitId === v.id && ['weight', 'temp', 'bp'].includes(x.type))) await deleteEvent(k.id, { noAsk: true });
    await deleteEvent(v.id, { noAsk: true }); n++;
  }
  return n;
}
// v621 改了報告日期：報告跟著換到那一天的看診（原本列表還掛在舊日期的看診下面）。這筆看診是自動新增、什麼都沒填的就直接改它的日期；
// 其他的先問（外送檢驗的報告日期本來就可能比看診晚）
const visitBare = v => ['title', 'note', 'clinic', 'doctor', 'desc', 'nextVisit'].every(k => !v[k]) && !(v.hist || []).length && v.cost == null && !(v.billItems || []).length && !(v.tags || []).length;
async function moveRepVisit(r, oldDate) {
  const v = r.visitId && await dbGet('events', r.visitId);
  if (!v || r.date === oldDate || v.date !== oldDate) return;
  const kin = (await dbByIdx('events', 'catId', r.catId)).filter(x => x.id !== v.id), pics = await dbByIdx('photos', 'reportId', v.id);
  const alone = !(await dbByIdx('reports', 'catId', r.catId)).some(o => o.id !== r.id && o.visitId === v.id) && !kin.some(x => x.visitId === v.id) && !pics.length;
  const there = kin.some(x => x.type === 'visit' && x.date === r.date);
  if (alone && !there && visitBare({ ...v, clinic: v.clinic === r.clinic ? '' : v.clinic })) { v.date = r.date; await dbPut('events', v); return; }
  const k = await askChoice(`報告日期改成 ${fmtDate(r.date)}`, `目前放在 ${fmtDate(v.date)} 的看診裡`, [{ k: 'move', label: `移到 ${fmtMD(r.date)} 的看診`, sub: there ? '' : '這天還沒有看診，會新增一筆', cls: 'primary' }, { k: 'keep', label: '留在原本的看診' }]);
  if (k !== 'move') return;
  delete r.visitId; await ensureVisits([r]);
}
async function ensureVisits(reps) {
  const evs = await dbAll('events');
  let made = 0;
  for (const r of reps) {
    if (!r || !r.date || r.kind === 'doc') continue;
    let v = r.visitId && evs.find(x => x.id === r.visitId);
    if (!v) {
      v = evs.filter(x => x.type === 'visit' && x.catId === r.catId && x.date === r.date).sort((a, b) => (a.time || '').localeCompare(b.time || ''))[0];
      if (!v) { v = { id: uid(), catId: r.catId, type: 'visit', date: r.date, time: '', title: '', note: '', clinic: String(r.clinic || '').trim(), tags: [], value: null, isRange: false, endDate: '' }; evs.push(v); await dbPut('events', v); made++; }
      r.visitId = v.id; await dbPut('reports', r);
    } else if (v.dateAuto && v.date !== r.date) {
      const old = v.date; v.date = r.date; delete v.dateAuto; await dbPut('events', v);
      for (const k of evs.filter(x => x.visitId === v.id && x.date === old && ['weight', 'temp', 'bp'].includes(x.type))) { k.date = r.date; await dbPut('events', k); }
    }
  }
  return made;
}
