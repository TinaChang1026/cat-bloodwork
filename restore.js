'use strict';
/* ================= 資料還原（v76 比對還原；v79 改成全頁三步驟） =================
   #/restore          ① 選擇備份：指定一份備份，或「搜尋所有備份」（找回刪掉的資料，相同的只列一次）
   #/restore/diff     ② 比對：可還原（備份有、手機沒有，預設不勾，可「選取所有可還原」）、內容不同（使用者選定：
                         每一筆都要自己選「保留目前／使用備份」，可點開逐欄比較與選擇歷史版本）、僅在本機、相同
   #/restore/confirm  ③ 確認：即將新增／覆蓋幾筆、附件數量與大小、已不在 Dropbox 的附件
   #/restore/done     結果：新增、覆蓋、附件、失敗與原因；可「重試失敗的附件」「復原本次還原」
   匯入資料（備份檔）也走 ② 之後的流程。確認之前不改手機上任何資料；還原只新增或覆蓋，不刪除。
   寫入在同一個交易裡（失敗就整個不寫）；Dropbox 已連結時先另存 /data/safe-日期-時分-restore.json；
   下載與寫入期間暫停自動備份。比對用 id（每筆資料建立時產生的唯一編號）＋實際欄位內容；附件用 id＋編輯版本 rev。 */

let RS = null;   // 目前這次還原的狀態（只在記憶體，重新整理就回到 ①）

const RS_CATS = [
  ['cats', '貓咪資料', 'cat'], ['reports', '檢驗報告', 'doc'], ['log', '紀錄', 'notebook'], ['weight', '體重紀錄', 'chart'],
  ['vax', '疫苗、點藥', 'syringe'], ['stock', '庫存', 'box'], ['care', '定期事項', 'cycle'], ['att', '照片與附件', 'photo'], ['settings', '設定', 'gear']];
const RS_FIELD = { color: '顏色', size: '尿塊大小', count: '尿塊數量', severity: '嚴重程度', route: '給藥方式', site: '輸液部位', reaction: '貓咪反應', icon: '圖案', iconImg: '自訂圖片', name: '名字', birthday: '生日', sex: '性別', sexK: '性別', sexTxt: '性別（其他）', neut: '結紮', neutTxt: '結紮（其他）', breed: '品種', note: '備註', recheckMonths: '血檢間隔', checkupMonths: '健康檢查間隔', reminders: '自訂提醒', chip: '晶片號碼', pedigree: '血統證明', pedOrg: '血統登記協會', pedNo: '血統證明號碼', pedName: '登記名', pedColor: '毛色', pedSire: '父親', pedDam: '母親', pedBreeder: '繁殖者', pedDate: '登記日期', pedPhoto: '血統證明照片',
  photo: '大頭照', photoSrc: '大頭照原圖', photoCrop: '大頭照位置', date: '日期', time: '時間', title: '內容', value: '數值', tags: '標籤', dose: '劑量',
  care: '定期事項', cost: '費用', place: '地點', nextVisit: '下次回診', doctor: '看診醫師', desc: '本次看診', hist: '疾病史', temp: '體溫', endDate: '結束日期', durFrom: '開始時間', durTo: '結束時間', isRange: '期間', nextDate: '下次日期', vaxItem: '項目', type: '類型', kind: '類型', extraKinds: '其他檢查項目', kindAck: '已確認的類型', clinic: '醫院', vomit: '內容物', status: '目前狀況', appetite: '食量', dur: '持續時間', recover: '恢復狀況', side: '部位', part: '部位', bleed: '出血狀況',
  ranges: '參考範圍', extras: '其他項目', units: '單位', brand: '品牌', stock: '數量', batches: '各批數量與效期', buys: '補貨紀錄', moves: '庫存異動紀錄', openedExp: '開封的那批效期', opens: '開封紀錄', lastExp: '上次補貨效期', lowAt: '補貨門檻', lowBy: '補貨提醒', spec: '規格', specUnit: '規格單位', icon: '圖示',
  unit: '單位', cycleDays: '週期（天）', shared: '共用', perDay: '每天次數', times: '每天時間', sched: '下次日期算法', anchor: '排程起始日', paused: '暫停提醒', endDate: '結束日期', lastDone: '上次完成', expiry: '效期', openedAt: '開封日', openDays: '開封後期限', mode: '提醒方式', cat: '類別',
  log: '完成紀錄', history: '完成紀錄', lastUsed: '上次使用', useCat: '扣庫存類別', useQty: '扣庫存數量', catIds: '適用貓咪', catId: '貓咪', price: '價格',
  items: '參考範圍與自訂項目', supCatLow: '庫存類別補貨門檻', weightUnit: '體重單位', ocrEngine: '照片辨識引擎', catOrder: '貓咪排列順序', repOrder: '報告項目順序', repTpl: '預設報告格式', tpl: '報告格式', supCats: '庫存類別', supTags: '庫存標籤', supTagLow: '庫存標籤補貨門檻', supBrandLow: '品項品牌補貨門檻', supLowDef: '新增品項的補貨提醒預設', carePresets: '定期事項常用項目', evTypes: '日常紀錄類型', icFav: '常用圖案', logOpts: '日常紀錄標籤', homeCfg: '貓咪首頁配置', calCfg: '日曆偏好', careView: '定期事項卡片顯示', supPrefs: '庫存偏好', tags: '標籤', tag: '標籤' };

// 比對用：key 排序的 JSON；空值（null、''、undefined）視為沒有這個欄位；照片比大小
const rsEmpty = v => v === undefined || v === null || v === '';
function durlSize(u) { const b = u.slice(u.indexOf(',') + 1); return Math.floor(b.length * 3 / 4) - (b.endsWith('==') ? 2 : b.endsWith('=') ? 1 : 0); }
function rsStable(o) {
  if (o instanceof Blob) return 'blob:' + o.size;
  if (typeof o === 'string' && o.startsWith('data:')) return 'blob:' + durlSize(o);
  if (Array.isArray(o)) return '[' + o.map(rsStable).join(',') + ']';
  if (o && typeof o === 'object') return '{' + Object.keys(o).filter(k => !rsEmpty(o[k])).sort().map(k => JSON.stringify(k) + ':' + rsStable(o[k])).join(',') + '}';
  return JSON.stringify(o ?? null);
}
const rsSize = n => !n ? '' : n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
// 欄位值顯示成文字
function rsVal(k, v) {
  if (rsEmpty(v)) return '無';   // v472 沒有值寫「無」（使用者決定，不用「—」）
  if (v instanceof Blob) return `照片 ${rsSize(v.size)}`;
  if (typeof v === 'string' && v.startsWith('data:')) return `照片 ${rsSize(durlSize(v))}`;
  if (k === 'sexK' || k === 'neut') return { yes: '已結紮', no: '未結紮', unk: '不確定', other: '其他' }[v] || String(v);   // v530
  if (k === 'catOrder' && Array.isArray(v)) return `${v.length} 隻`;
  if (k === 'reminders' && Array.isArray(v)) return v.map(r => `${r.name} ${fmtDate(r.date)}`).join('、');
  if (k === 'repOrder' && Array.isArray(v)) return `${v.filter(x => x[0] !== '#').length} 項`;
  if ((k === 'repTpl' || k === 'tpl') && Array.isArray(v)) return tplLabel(v) || '未指定';
  if (k === 'supCats' && Array.isArray(v)) return v.map(c => c.label).join('、');
  if (k === 'carePresets' && Array.isArray(v)) return v.map(c => c.name).join('、');
  if (k === 'icFav' && Array.isArray(v)) return `${v.length} 個`;
  if (k === 'logOpts' && v && typeof v === 'object') return `改過 ${Object.keys(v).length} 組`;
  if (k === 'evTypes' && v && typeof v === 'object') return (v.order || []).map(t => (v.hidden || []).includes(t) ? null : (v.label?.[t] || BASE_EVENT_TYPES.find(b => b.k === t)?.label || (Array.isArray(v.extra) && v.extra.find(x => x && x.k === t)?.label) || t)).filter(Boolean).join('、');
  if (k === 'supTags' && Array.isArray(v)) return v.join('、');
  if (k === 'weightUnit') return ({ kg: '公斤', g: '公克' })[v] || '公斤';
  if (Array.isArray(v)) return v.length && typeof v[0] === 'object' ? `${v.length} 筆` : v.join('、');
  if (typeof v === 'object') return `${Object.keys(v).length} 項`;
  if (typeof v === 'boolean') return v ? '是' : '否';
  const s = String(v); return s.length > 40 ? s.slice(0, 40) + '…' : s;
}
// 兩筆資料不同的欄位：[{ label, a(手機), b(備份) }]；報告的數值逐項列出
function rsFields(ph, bk) {
  const out = [];
  const keys = [...new Set([...Object.keys(ph || {}), ...Object.keys(bk || {})])].filter(k => k !== 'id');
  for (const k of keys) {
    const a = (ph || {})[k], b = (bk || {})[k];
    if (rsStable(a) === rsStable(b)) continue;
    if (k === 'values' && (a || b)) {
      const x = a || {}, y = b || {};
      for (const vk of [...new Set([...Object.keys(x), ...Object.keys(y)])]) {
        if (String(x[vk] ?? '') === String(y[vk] ?? '')) continue;
        out.push({ label: (DEFAULT_ITEMS.find(i => i.key === vk) || {}).abbr || vk.replace(/^C_/, ''), a: rsVal('', x[vk]), b: rsVal('', y[vk]) });
      }
      continue;
    }
    out.push({ label: RS_FIELD[k] || k, a: rsVal(k, a), b: rsVal(k, b) });
  }
  return out;
}
const rsBrief = f => !f.length ? '' : f.slice(0, 2).map(x => `${x.label} ${x.a} → ${x.b}`).join('、') + (f.length > 2 ? ` 等 ${f.length} 處` : '');

/* ---------- 讀取備份 ---------- */
async function rsLoadDropbox(f, prog) {
  prog('下載資料…');
  const raw = JSON.parse(await dbxDownload(f.path_lower));
  return [{ raw, label: f.info.label + (f.info.tag ? `（${f.info.tag}）` : ''), size: f.size }];
}
async function rsLoadAll(prog) {
  const list = await dbxBackupList();
  if (!list.length) throw new Error('Dropbox 裡還沒有備份');
  // 依備份時間排序（新到舊），同一份資料只留一個版本
  const out = [];
  for (const [i, f] of list.entries()) {
    prog(`讀取備份 ${i + 1} / ${list.length}…`);
    try { out.push({ raw: JSON.parse(await dbxDownload(f.path_lower)), label: f.info.label + (f.info.tag ? `（${f.info.tag}）` : ''), size: f.size }); } catch { /* 讀不到的略過 */ }
  }
  const t = x => x.raw.exportedAt || '';
  return out.sort((a, b) => t(a) < t(b) ? 1 : t(a) > t(b) ? -1 : 0);
}
// Dropbox 上現有的附件（判斷是否已清理、估計大小）
async function rsDbxFiles() {
  const m = new Map();
  for (const f of await dbxList('/files')) {
    const x = f.name.match(/^(.+)\.(json|bin)$/); if (!x) continue;
    m.set(x[1], (m.get(x[1]) || 0) + (f.size || 0));
  }
  return m;
}

/* ---------- 比對 ---------- */
async function rsBuild(sources, opt) {
  const [pc, pr, pe, ps, pp] = await Promise.all(['cats', 'reports', 'events', 'supplies', 'photos'].map(s => dbAll(s)));
  const phone = { cats: new Map(pc.map(x => [x.id, x])), reports: new Map(pr.map(x => [x.id, x])), events: new Map(pe.map(x => [x.id, x])), supplies: new Map(ps.map(x => [x.id, x])) };
  const phPhotos = new Map(pp.map(p => [p.id, p]));
  const notes = [];
  // 每一筆資料的各個版本（新到舊，內容相同的合併）
  const vers = { cats: new Map(), reports: new Map(), events: new Map(), supplies: new Map() };
  const refsOf = new Map();   // 擁有者 id → 附件清單（取最新的備份）
  let settings = null, settingsFrom = '';
  for (const src of sources) {
    const v = validateBackup(src.raw, new Set(pc.map(c => c.id)));
    if (v.fatal) { if (sources.length === 1) throw new Error(v.fatal); continue; }
    if (sources.length === 1) notes.push(...v.notes.filter(n => !/不在這個備份檔裡/.test(n) || opt.source === 'file'));
    const d = v.data;
    for (const s of ['cats', 'reports', 'events', 'supplies']) for (const rec of d[s]) {
      if (s === 'events') normEv(rec);
      if (s === 'reports') normRep(rec);
      if (!vers[s].has(rec.id)) vers[s].set(rec.id, []);
      const arr = vers[s].get(rec.id), sig = rsStable(rec), hit = arr.find(x => x.sig === sig);
      if (hit) hit.from.push(src.label); else arr.push({ rec, sig, from: [src.label] });
    }
    const owners = new Set([...d.reports.map(r => r.id), ...d.events.map(e => e.id)]);
    const byOwner = new Map();
    (src.raw.photos || []).filter(p => p && typeof p.id === 'string' && owners.has(p.reportId))
      .forEach(p => { if (!byOwner.has(p.reportId)) byOwner.set(p.reportId, []); byOwner.get(p.reportId).push(p); });
    for (const [o, l] of byOwner) {   // 同一個附件只留最新的備份裡的版本
      const cur = refsOf.get(o) || [];
      l.forEach(p => { if (!cur.some(x => x.id === p.id)) cur.push(p); });
      refsOf.set(o, cur);
    }
    if (!settings) {
      const st = src.raw.settings || {};
      const s = { items: Array.isArray(src.raw.items) ? src.raw.items : null,
        supCatLow: src.raw.supCatLow && typeof src.raw.supCatLow === 'object' && !Array.isArray(src.raw.supCatLow) ? src.raw.supCatLow : null,
        weightUnit: ['kg', 'g'].includes(st.weightUnit) ? st.weightUnit : null, ocrEngine: ['p6s', 'p6t', 'tess'].includes(st.ocrEngine) ? st.ocrEngine : null,
        catOrder: Array.isArray(st.catOrder) && st.catOrder.every(x => typeof x === 'string') ? st.catOrder : null,
        repOrder: Array.isArray(st.repOrder) && st.repOrder.every(x => typeof x === 'string') ? st.repOrder : null,
        repTpl: Array.isArray(st.repTpl) && st.repTpl.every(x => typeof x === 'string') ? st.repTpl : null,
        supCats: validSupCats(st.supCats),
        supTags: Array.isArray(st.supTags) && st.supTags.every(x => typeof x === 'string') ? st.supTags : null,
        supTagLow: st.supTagLow && typeof st.supTagLow === 'object' && !Array.isArray(st.supTagLow) ? st.supTagLow : null,
        supBrandLow: st.supBrandLow && typeof st.supBrandLow === 'object' && !Array.isArray(st.supBrandLow) ? st.supBrandLow : null,
        supLowDef: st.supLowDef && typeof st.supLowDef === 'object' && !Array.isArray(st.supLowDef) ? st.supLowDef : null,
        carePresets: validPresets(st.carePresets), evTypes: st.evTypes && typeof st.evTypes === 'object' && !Array.isArray(st.evTypes) ? st.evTypes : null,
        icFav: Array.isArray(st.icFav) && st.icFav.every(x => typeof x === 'string') ? st.icFav : null,
        logOpts: st.logOpts && typeof st.logOpts === 'object' && !Array.isArray(st.logOpts) ? st.logOpts : null,
        ...Object.fromEntries(['homeCfg', 'calCfg', 'careView', 'supPrefs'].map(k => [k, st[k] && typeof st[k] === 'object' && !Array.isArray(st[k]) ? st[k] : null])) };
      if (Object.values(s).some(x => x != null)) { settings = s; settingsFrom = src.label; }
    }
  }
  const files = opt.source === 'dropbox' ? await rsDbxFiles().catch(() => null) : null;
  const refSize = r => files ? files.get(r.id) || 0 : typeof r.data === 'string' ? durlSize(r.data) : r.blob?.size || 0;
  const refGone = r => opt.source === 'dropbox' ? !!files && !files.has(r.id) : !(typeof r.data === 'string' || r.blob instanceof Blob);
  const allCats = new Map([...phone.cats]); vers.cats.forEach((v, id) => { if (!allCats.has(id)) allCats.set(id, v[0].rec); });
  const catName = id => (allCats.get(id) || {}).name || '';
  const catOf = (s, r) => s === 'cats' ? 'cats' : s === 'reports' ? 'reports' : s === 'supplies' ? (isCare(r) ? 'care' : 'stock')
    : r.type === 'weight' ? 'weight' : isVaxType(r.type) ? 'vax' : 'log';
  const label = (s, r) => {
    if (s === 'cats') return r.name;
    if (s === 'supplies') return supName(r) || r.name;
    if (s === 'reports') return `${catName(r.catId)} · ${fmtDate(r.date)} ${(REPORT_KINDS.find(k => k.k === (r.kind || 'blood')) || {}).label || '報告'}${r.clinic ? ' ' + r.clinic : ''}`;
    const t = (EVENT_TYPES.find(x => x.k === r.type) || {}).label || '紀錄';
    const vx = isVaxType(r.type) ? (VAX_ITEMS.find(x => x.k === r.vaxItem) || {}).label : '';
    return `${catName(r.catId)} · ${fmtDate(r.date)}${r.time ? ' ' + r.time : ''} ${vx || t}${r.type === 'weight' && r.value != null ? ' ' + (+r.value).toFixed(2) + ' kg' : r.title ? '：' + r.title : ''}`;
  };
  const items = [], only = {}, same = {};
  RS_CATS.forEach(([c]) => { only[c] = 0; same[c] = 0; });
  for (const s of ['cats', 'reports', 'events', 'supplies']) {
    phone[s].forEach((r, id) => { if (!vers[s].has(id)) only[catOf(s, r)]++; });
    for (const [id, vl] of vers[s]) {
      const ph = phone[s].get(id), rec = vl[0].rec, c = catOf(s, rec);
      const it = { key: s + ':' + id, store: s, id, c, label: label(s, ph || rec), versions: vl, ver: 0, phone: ph,
        catId: s === 'reports' || s === 'events' ? rec.catId : null, sort: s === 'cats' || s === 'supplies' ? '' : `${rec.date || ''} ${rec.time || ''}`,
        refs: refsOf.get(id) || [] };
      if (!ph) {
        it.st = 'missing';
        if (it.refs.length) it.sub = `${it.refs.length} 個附件`;
        items.push(it); continue;
      }
      // 手機上已有：比內容；相同的版本也算相同（搜尋所有備份時，舊版本可以在比較畫面選）
      const phSig = rsStable(ph), older = vl.findIndex(v => v.sig !== phSig);
      if (older < 0) same[c]++;
      else if (vl[0].sig === phSig) {   // 最新的備份和手機相同，但更早的備份有不同的版本（搜尋所有備份時）：預設保留目前，可點開選舊版本
        it.st = 'diff'; it.hist = true; it.ver = older; it.fields = rsFields(ph, vl[older].rec);
        it.sub = `有 ${vl.length - 1} 個舊版本 · ${rsBrief(it.fields)}`; items.push(it);
      } else { it.st = 'diff'; it.fields = rsFields(ph, rec); it.sub = rsBrief(it.fields); items.push(it); }
      // 附件：手機少了的（可還原）、手機上被編輯過的（內容不同）
      const add = it.refs.filter(r => !phPhotos.has(r.id)), chg = it.refs.filter(r => phPhotos.has(r.id) && (phPhotos.get(r.id).rev || 0) !== (r.rev || 0));
      // 手機上那份的附件沒有 order（舊資料照原本順序排在最後）時，新加的排在它們後面
      const unord = [...phPhotos.values()].some(p => p.reportId === id && !Number.isFinite(p.order));
      if (add.length) items.push({ key: 'att:' + id, store: 'att', id, c: 'att', st: 'missing', label: label(s, rec), sub: `少了 ${add.length} 個附件`, refs: unord ? add.map((r, k) => ({ ...r, order: 2e6 + k })) : add, ownerKey: it.key, sort: it.sort, catId: it.catId });
      chg.forEach(r => items.push({ key: 'attd:' + r.id, store: 'att', id: r.id, c: 'att', st: 'diff', label: label(s, rec), sub: '附件編輯過（裁切或旋轉）', refs: [r], ownerKey: it.key, sort: it.sort,
        fields: [{ label: '附件', a: `目前版本 ${rsSize(phPhotos.get(r.id).blob?.size)}`, b: '備份版本' + (refSize(r) ? ' ' + rsSize(refSize(r)) : '') }] }));
      if (!add.length && !chg.length && it.st !== 'diff') { /* 完全相同 */ }
    }
  }
  if (settings) {
    const pset = { items: await dbGet('kv', 'items'), supCatLow: await dbGet('kv', 'supCatLow'), weightUnit: await dbGet('kv', 'weightUnit'), ocrEngine: await dbGet('kv', 'ocrEngine'), catOrder: await dbGet('kv', 'catOrder'), repOrder: await dbGet('kv', 'repOrder'), repTpl: await dbGet('kv', 'repTpl'), supCats: await dbGet('kv', 'supCats'), supTags: await dbGet('kv', 'supTags'), supTagLow: await dbGet('kv', 'supTagLow'), supBrandLow: await dbGet('kv', 'supBrandLow'), supLowDef: await dbGet('kv', 'supLowDef'), carePresets: await dbGet('kv', 'carePresets'), evTypes: await dbGet('kv', 'evTypes'), icFav: await dbGet('kv', 'icFav'), logOpts: await dbGet('kv', 'logOpts'), homeCfg: await dbGet('kv', 'homeCfg'), calCfg: await dbGet('kv', 'calCfg'), careView: await dbGet('kv', 'careView'), supPrefs: await dbGet('kv', 'supPrefs') };
    const cmp = Object.fromEntries(Object.keys(pset).filter(k => settings[k] != null).map(k => [k, pset[k]]));
    const bk = Object.fromEntries(Object.keys(cmp).map(k => [k, settings[k]]));
    const f = rsFields(cmp, bk);
    if (f.length) items.push({ key: 'settings', store: 'settings', id: 'settings', c: 'settings', label: 'App 設定', sub: rsBrief(f), fields: f, phone: cmp,
      versions: [{ rec: settings, from: [settingsFrom] }], ver: 0, st: Object.values(cmp).every(x => x == null) ? 'missing' : 'diff', sort: '' });
    else same.settings++;
  }
  // 手機上沒有這一筆，但已經有內容相同的另一筆（例如同一份醫院 PDF 在手機上匯入過、又還原補登檔）：標出來，「全選」不勾
  const phRep = [...phone.reports.values()], phEv = [...phone.events.values()], merges = [];
  items.forEach(it => {
    if (it.st !== 'missing' || !it.versions) return;
    const rec = it.versions[0].rec;
    const why = it.store === 'reports' ? phRep.map(o => dupReportWhy(rec, o)).find(Boolean) : it.store === 'events' ? phEv.map(o => dupEventWhy(rec, o)).find(Boolean) : '';
    if (!why) return;
    it.dup = why;
    // v229 同一份報告：手機上那份（例如 PDF）和備份這份（例如照片）編號不同時，可以只把備份的附件加到手機那份，報告內容不變、不會多一份
    const tgt = it.store === 'reports' && it.refs.length ? phRep.find(o => dupReportWhy(rec, o)) : null;
    if (!tgt) return;
    const mine = [...phPhotos.values()].filter(p => p.reportId === tgt.id), sizes = new Set(mine.map(p => p.blob?.size).filter(Boolean));
    let ord = mine.reduce((a, p, i) => Math.max(a, Number.isFinite(p.order) ? p.order : i), -1);
    const add = it.refs.filter(r => !phPhotos.has(r.id) && !(refSize(r) && sizes.has(refSize(r))));   // 一樣大小的視為同一個檔案，不重複加
    if (!add.length) return;
    const nImg = add.filter(r => (r.kind || 'image') === 'image').length, kinds = [nImg && `${nImg} 張照片`, add.length - nImg && `${add.length - nImg} 個檔案`].filter(Boolean).join('、');
    it.mergeKey = 'attm:' + it.id;
    merges.push({ key: it.mergeKey, store: 'att', id: tgt.id, c: 'att', st: 'missing', merge: true, srcKey: it.key,
      label: label('reports', tgt), sub: `手機上已有這份報告。可以只加入備份裡的 ${kinds}，數值與其他內容不變`,
      refs: add.map((r, k) => ({ ...r, reportId: tgt.id, order: mine.some(p => !Number.isFinite(p.order)) ? 2e6 + k : ++ord })), sort: it.sort, catId: tgt.catId });
  });
  items.push(...merges);
  items.sort((a, b) => a.sort < b.sort ? 1 : a.sort > b.sort ? -1 : 0);
  items.forEach(it => { (it.refs || []).forEach(r => { r._size = refSize(r); r._gone = refGone(r); }); });
  return { items, only, same, notes, phoneCats: new Set(pc.map(c => c.id)), phPhotos, multi: sources.length > 1 };
}

/* ---------- 入口 ---------- */
async function rsStart(sources, opt) {
  const m = await rsBuild(sources, opt);
  const sel = new Map();
  // v239 只是把備份裡的新附件加進手機上已有的報告（不改任何內容）：自動勾選（使用者要求）
  const autoAtt = it => it.store === 'att' && it.st === 'missing' && (it.merge || m.phPhotos && it.ownerKey && !m.items.some(o => o.key === it.ownerKey && o.st === 'missing'));
  m.items.forEach(it => sel.set(it.key, it.st === 'missing' ? autoAtt(it) : it.hist ? 'phone' : null));
  RS = { ...m, sel, opt, title: opt.title, size: opt.size, filterCat: '', show: 'diff', open: new Set(RS_CATS.map(x => x[0]).filter(c => m.items.some(it => it.c === c && ((it.st === 'diff' && !it.hist) || it.merge || it.mergeKey)))) };
}
async function importBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { return alert('檔案格式不對'); }
  const when = data && data.exportedAt ? fmtDate(String(data.exportedAt).slice(0, 10)) : '';
  try { await rsStart([{ raw: data, label: when || '備份檔', size: file.size }], { source: 'file', title: when ? `${when} 的備份檔` : '備份檔', size: file.size }); }
  catch (e) { return alert(e.message); }
  location.hash = '#/restore/diff';
}

async function viewRestore(step) {
  if (step && step !== 'pick' && !RS) return goReplace('#/restore');
  if (step === 'diff') return rsViewDiff();
  if (step === 'confirm') return rsViewConfirm();
  if (step === 'done') return rsViewDone();
  return rsViewPick();
}

// ① 選擇備份：Dropbox 與備份檔同一頁；Dropbox 先列最新一份，其他收合
async function rsViewPick() {
  render(`<div class="rsstep">1 / 3　選擇備份</div>
    <div class="sethd">Dropbox</div><div id="rspk"><div class="setlist"><div class="setpad prog">${progInner('讀取備份清單…')}</div></div></div>
    <div class="sethd">備份檔</div>
    <div class="setlist"><label class="setrow"><span class="seti">${ic('download')}</span>
      <span class="settx"><b>從備份檔還原</b><small>選「下載備份檔」存下來的檔案</small></span>${setChev()}<input id="rsfile" type="file" accept=".json,application/json" hidden></label></div>
    <div id="rsload" class="note rsload" hidden></div>`, { title: '還原資料', back: '#/settings' });
  $('#rsfile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importBackup(f); };
  const box = $('#rspk'), msg = h => { box.innerHTML = `<div class="setlist setpad muted small">${h}</div>`; };
  const s = await dbxState();
  if (!s.refresh) return msg('還沒連結 Dropbox。<a href="#/settings/backup">連結 Dropbox</a> 後，就能從雲端的備份還原。');
  let list;
  try { list = await dbxBackupList(); } catch (e) { return msg('讀取失敗：' + esc(e.message)); }
  if (!list.length) return msg('Dropbox 裡還沒有備份');
  const newest = list.filter(f => f.info.kind === 0)[0] || list[0];
  const row = (f, note) => `<button type="button" class="setrow" data-p="${esc(f.path_lower)}">
      <span class="settx"><b>${esc(f.info.label)}</b>${note || f.info.tag ? `<small>${esc(note || f.info.tag)}</small>` : ''}</span><span class="setval">${rsSize(f.size)}</span>${setChev()}</button>`;
  const rest = list.filter(f => f !== newest);
  const groups = [[0, '每天的備份'], [2, '每月保留'], [1, '另存的備份']].map(([k, l]) => [l, rest.filter(f => f.info.kind === k)]).filter(g => g[1].length);
  box.innerHTML = `<div class="setlist">${row(newest, '最新的備份（建議）')}</div>
    ${rest.length ? `<details class="bkmore rsolder"><summary>較舊的備份（${rest.length} 份）</summary>
      <div class="setlist" style="margin-top:4px"><button type="button" class="setrow" id="rsall"><span class="seti">${ic('search')}</span>
        <span class="settx"><b>搜尋所有備份</b><small>還原較早刪除的資料：掃描 ${list.length} 份備份</small></span>${setChev()}</button></div>
      ${groups.map(([l, fs]) => `<div class="sethd">${l}</div><div class="setlist">${fs.map(f => row(f)).join('')}</div>`).join('')}</details>` : ''}`;
  const busy = on => { if (on) setProgress($('#rsload'), '讀取中…'); else setProgress($('#rsload'), ''); $$('#app button').forEach(b => { b.disabled = on; }); };
  const prog = m => setProgress($('#rsload'), m);
  const go = async (fn, opt) => {
    busy(true);
    try { await rsStart(await fn(prog), opt); location.hash = '#/restore/diff'; }
    catch (e) { busy(false); alert('讀取失敗：' + e.message); }
  };
  const all = $('#rsall');
  if (all) all.onclick = () => go(rsLoadAll, { source: 'dropbox', title: '所有備份', size: list.reduce((a, f) => a + f.size, 0), all: list.length });
  $$('#app [data-p]').forEach(b => b.onclick = () => {
    const f = list.find(x => x.path_lower === b.dataset.p);
    go(p => rsLoadDropbox(f, p), { source: 'dropbox', title: f.info.label + (f.info.tag ? `（${f.info.tag}）` : ''), size: f.size });
  });
}

// ② 比對與選擇
const rsChosen = it => it.st === 'missing' ? RS.sel.get(it.key) === true : RS.sel.get(it.key) === 'backup';
function rsViewDiff() {
  const m = RS, cnt = st => m.items.filter(it => it.st === st && !it.hist).length, nHist = m.items.filter(it => it.hist).length;
  const nSame = Object.values(m.same).reduce((a, b) => a + b, 0), nOnly = Object.values(m.only).reduce((a, b) => a + b, 0);
  const cats = [...new Map(m.items.filter(it => it.catId).map(it => [it.catId, it.label.split(' · ')[0]]))];
  render(`<div class="rsstep">2 / 3　選擇還原項目</div>
    <div class="setlist rsver"><div class="setkv"><span>${m.opt.source === 'file' ? '備份檔' : m.multi ? '比對範圍' : '備份版本'}</span><b>${esc(m.title)}</b></div>
      <div class="setkv"><span class="muted small">${m.opt.source === 'file' ? '從檔案匯入' : 'Dropbox'}${m.size ? ' · ' + rsSize(m.size) : ''}${m.opt.all ? ` · ${m.opt.all} 份備份` : ''}</span>
      ${m.opt.source === 'file' ? '' : '<a href="#/restore" class="small">更換</a>'}</div></div>
    <div class="rsum"><span><b>${cnt('missing')}</b>可還原</span><span><b>${cnt('diff')}</b>內容不同</span><span><b>${nOnly}</b>僅在本機</span><span><b>${nSame}</b>完全相同</span></div>
    ${nHist ? `<div class="muted small rsnote">另有 ${nHist} 筆有較舊版本。</div>` : ''}
    ${m.notes.map(n => `<div class="note">${esc(n)}</div>`).join('')}
    ${!m.items.length ? '<div class="note ok">備份裡的資料手機上都有，而且內容相同，不需要還原。</div>' : `
    <div class="rsfilter">${cats.length > 1 ? `<select id="rscat" class="kindsel"><option value="">全部貓咪</option>${cats.map(([id, n]) => `<option value="${esc(id)}" ${m.filterCat === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}
      <nav class="seg segc"><button type="button" data-show="diff" class="${m.show === 'diff' ? 'on' : ''}">全部差異</button><button type="button" data-show="missing" class="${m.show === 'missing' ? 'on' : ''}">可還原</button><button type="button" data-show="changed" class="${m.show === 'changed' ? 'on' : ''}">內容不同</button></nav></div>
    <div class="rshd"><b>選擇還原項目</b>${m.items.length ? '<span id="rsinfo" class="muted small"></span>' : ''}</div>
    <div id="rscats"></div>
    <p class="muted small rsfoot">內容不同的每一筆都要選「保留目前」或「使用備份」。</p>`}
    ${m.items.length ? `<div class="rsbar">${cnt('missing') ? '<button type="button" class="btn tint" id="rsallm">全選</button>' : '<span></span>'}<button type="button" class="btn primary" id="rsnext">下一步</button></div>`
      : `<div class="rsbar"><a class="btn primary" href="#/restore">選其他備份</a></div>`}`,
    { title: '還原資料', back: '#/restore' });
  document.body.classList.add('formmode');
  rsDrawCats();
  $('#rscat')?.addEventListener('change', e => { m.filterCat = e.target.value; rsDrawCats(); });
  $$('[data-show]').forEach(b => b.onclick = () => { m.show = b.dataset.show; $$('[data-show]').forEach(x => x.classList.toggle('on', x === b)); rsDrawCats(); });
  $('#rsallm')?.addEventListener('click', () => {
    const vis = rsVisible().filter(it => it.st === 'missing' && !it.dup);
    const all = vis.every(it => m.sel.get(it.key));
    vis.forEach(it => rsSetMiss(it, !all)); rsDrawCats();
  });
  $('#rsnext')?.addEventListener('click', () => { location.hash = '#/restore/confirm'; });
  const box = $('#rscats');
  box?.addEventListener('click', e => {
    const h = e.target.closest('[data-open]');
    if (h && !e.target.closest('input')) { const c = h.dataset.open; m.open.has(c) ? m.open.delete(c) : m.open.add(c); rsDrawCats(); return; }
    const pk = e.target.closest('[data-pick]');
    if (pk) { const [k, v] = pk.dataset.pick.split('|'); m.sel.set(k, v); rsDrawCats(); return; }
    const pa = e.target.closest('[data-pickall]');
    if (pa) { const [c, v] = pa.dataset.pickall.split('|'); rsVisible().filter(it => it.c === c && it.st === 'diff' && !it.hist).forEach(it => m.sel.set(it.key, v)); rsDrawCats(); return; }
    const cmp = e.target.closest('[data-cmp]');
    if (cmp) return rsCompare(m.items.find(it => it.key === cmp.dataset.cmp));
  });
  box?.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.gc) { const l = rsVisible().filter(it => it.c === t.dataset.gc && it.st === 'missing' && (!t.checked || !it.dup)); l.forEach(it => rsSetMiss(it, t.checked)); }
    else if (t.dataset.k) rsSetMiss(m.items.find(it => it.key === t.dataset.k), t.checked);
    rsDrawCats();
  });
}
function rsVisible() {
  const m = RS;
  return m.items.filter(it => (!m.filterCat || it.catId === m.filterCat || (it.store === 'cats' && it.id === m.filterCat))
    && (m.show === 'diff' || (m.show === 'missing' ? it.st === 'missing' : it.st === 'diff')));
}
// 報告、紀錄的貓咪手機上沒有時，連同貓咪一起還原；取消貓咪也取消牠的報告與紀錄；附件要跟著它的報告／紀錄
function rsSetMiss(it, on) {
  const m = RS;
  m.sel.set(it.key, on);
  if (on && it.merge) m.sel.set(it.srcKey, false);   // v229 只加附件 與 整份另存 二選一
  if (on && it.mergeKey) m.sel.set(it.mergeKey, false);
  if (on && it.catId && !m.phoneCats.has(it.catId)) { const c = m.items.find(x => x.key === 'cats:' + it.catId); if (c) m.sel.set(c.key, true); }
  if (!on && it.store === 'cats') m.items.filter(x => x.catId === it.id && x.st === 'missing').forEach(x => m.sel.set(x.key, false));
}
function rsDrawCats() {
  const m = RS, box = $('#rscats'); if (!box) return;
  const vis = rsVisible();
  box.innerHTML = RS_CATS.map(([c, l, icon]) => {
    const list = vis.filter(it => it.c === c); if (!list.length) return '';
    const miss = list.filter(it => it.st === 'missing'), diff = list.filter(it => it.st === 'diff' && !it.hist), hist = list.filter(it => it.hist);
    const nOn = miss.filter(it => m.sel.get(it.key)).length, open = m.open.has(c), missOk = miss.filter(it => !it.dup);
    const left = diff.filter(it => !m.sel.get(it.key)).length;
    return `<div class="rscat"><div class="rscath" data-open="${c}">
        ${miss.length ? `<input type="checkbox" data-gc="${c}" ${nOn && missOk.every(it => m.sel.get(it.key)) ? 'checked' : ''} aria-label="全選${l}">` : ''}
        <span class="seti">${c === "weight" ? icOf(evType("weight").icon) : ic(icon)}</span><span class="settx"><b>${l}</b><small>${[miss.length ? `可還原 ${miss.length}` : '', diff.length ? `內容不同 ${diff.length}${left ? `（${left} 筆待選）` : ''}` : '', hist.length ? `舊版本 ${hist.length}` : ''].filter(Boolean).join(' · ')}</small></span>
        <span class="setchev${open ? ' up' : ''}">${ic('chev')}</span></div>
      ${open ? `<div class="rsitems">${diff.length > 1 ? `<div class="rsrow rsall"><span class="muted small">內容不同 ${diff.length} 筆</span><button type="button" class="btn tint sm" data-pickall="${c}|phone">全部保留目前</button><button type="button" class="btn tint sm" data-pickall="${c}|backup">全部使用備份</button></div>` : ''}${list.map(it => it.st === 'missing'
        ? `<label class="rsrow"><input type="checkbox" data-k="${esc(it.key)}" ${m.sel.get(it.key) ? 'checked' : ''}><span class="rstx"><b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}${it.dup ? `<small class="rswarn">手機上已有相同內容（${esc(it.dup)}），全選時不會勾${it.mergeKey ? '；只想補照片的話，勾「照片與附件」裡的這份' : ''}</small>` : ''}${(it.refs || []).some(r => r._gone) ? '<small class="rswarn">部分附件已不在備份裡</small>' : ''}</span></label>`
        : !it.hist ? `<div class="rsrow rsdiff"><button type="button" class="rsdtx" data-cmp="${esc(it.key)}"><span class="rstx"><b>${esc(it.label)}</b><small>${esc(it.sub || '')}</small><small class="rslink">查看差異 ›</small></span></button>
            <div class="rsseg"><button type="button" data-pick="${esc(it.key)}|phone" class="${m.sel.get(it.key) === 'phone' ? 'on' : ''}">保留目前</button><button type="button" data-pick="${esc(it.key)}|backup" class="${m.sel.get(it.key) === 'backup' ? 'on' : ''}">使用備份</button></div></div>`
        : `<button type="button" class="rsrow" data-cmp="${esc(it.key)}"><span class="rstx"><b>${esc(it.label)}</b><small>${esc(it.sub || '')}</small></span>
            <span class="rschoice ${m.sel.get(it.key) || 'none'}">${m.sel.get(it.key) === 'backup' ? (it.hist ? '使用舊版本' : '使用備份') : m.sel.get(it.key) === 'phone' ? '保留目前' : '請選擇'}</span>${setChev()}</button>`).join('')}</div>` : ''}
    </div>`;
  }).join('') || '<div class="muted small" style="margin:8px 4px">這個篩選條件沒有資料。</div>';
  // 部分勾選
  RS_CATS.forEach(([c]) => {
    const cb = $(`input[data-gc="${c}"]`, box); if (!cb) return;
    const miss = vis.filter(it => it.c === c && it.st === 'missing'), n = miss.filter(it => m.sel.get(it.key)).length;
    cb.indeterminate = n > 0 && !cb.checked;
  });
  const left = m.items.filter(it => it.st === 'diff' && !m.sel.get(it.key)).length, n = m.items.filter(rsChosen).length;
  const info = $('#rsinfo'), nx = $('#rsnext');
  if (info) info.textContent = left ? `還有 ${left} 筆內容不同還沒選` : `已選取 ${n} 筆`;
  if (nx) nx.disabled = !!left || !n;
  const am = $('#rsallm');
  if (am) { const vm = vis.filter(it => it.st === 'missing' && !it.dup); am.textContent = vm.length && vm.every(it => m.sel.get(it.key)) ? '取消全選' : '全選'; }
}
// 逐筆比較：只列不同的欄位；搜尋所有備份時可以選歷史版本
function rsCompare(it) {
  const m = RS, ov = document.createElement('div');
  ov.className = 'sheet-ov';
  let choice = m.sel.get(it.key), ver = it.ver || 0;
  const draw = () => {
    const vs = it.versions || [];
    const f = it.store === 'att' ? it.fields : rsFields(it.phone, vs[ver] ? vs[ver].rec : {});
    ov.innerHTML = `<div class="sheet"><div class="grab"></div>
      <div class="muted small">${it.hist ? '有舊版本' : '內容不同'}</div><h2 style="margin:2px 0 4px">${esc(it.label)}</h2>
      ${vs.length > 1 ? `<label class="field" style="margin-top:8px"><span>備份版本（${vs.length} 個不同版本，新到舊）</span><select id="rsver" class="kindsel">${vs.map((v, i) => `<option value="${i}" ${i === ver ? 'selected' : ''}>${esc(v.from[0])}${v.from.length > 1 ? ` 等 ${v.from.length} 份` : ''}${it.phone && v.sig === rsStable(it.phone) ? '（與目前相同）' : ''}</option>`).join('')}</select></label>` : ''}
      <table class="rscmp"><thead><tr><th></th><th>目前版本</th><th>備份版本</th></tr></thead>
        <tbody>${f.map(x => `<tr><th>${esc(x.label)}</th><td>${esc(x.a)}</td><td>${esc(x.b)}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">這個版本和目前相同</td></tr>'}</tbody></table>
      <div class="rsseg"><button type="button" data-c="phone" class="${choice === 'phone' ? 'on' : ''}">保留目前</button><button type="button" data-c="backup" class="${choice === 'backup' ? 'on' : ''}">使用備份</button></div>
      <div class="muted small" style="margin:8px 2px">${choice === 'backup' ? '將以備份版本覆蓋目前的資料。' : choice === 'phone' ? '將保留目前的資料。' : '請選擇要留下哪一個。'}</div>
      <button type="button" class="btn primary block" data-ok ${choice ? '' : 'disabled'}>確認選擇</button>
      <button type="button" class="btn block" data-close style="margin-top:8px">取消</button></div>`;
    $('#rsver', ov)?.addEventListener('change', e => { ver = +e.target.value; draw(); });
  };
  draw();
  document.body.appendChild(ov); document.body.classList.add('noscroll');
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); document.body.classList.remove('noscroll'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', e => {
    if (e.target === ov || e.target.closest('[data-close]')) return close();
    const b = e.target.closest('[data-c]');
    if (b) { choice = b.dataset.c; draw(); return; }
    if (e.target.closest('[data-ok]')) { m.sel.set(it.key, choice); it.ver = ver; close(); rsDrawCats(); }
  });
}

// ③ 確認
function rsPlan() {
  const m = RS, chosen = m.items.filter(rsChosen);
  const recs = chosen.filter(it => it.store !== 'att' && it.store !== 'settings');
  const refs = [];
  for (const it of chosen) {
    if (it.store === 'att') refs.push(...it.refs);
    else if (it.store === 'reports' || it.store === 'events') {   // 報告／紀錄本身：補上手機沒有的附件
      const att = m.items.find(x => x.key === 'att:' + it.id);
      (att && !rsChosen(att) ? att.refs : it.st === 'missing' ? it.refs : []).forEach(r => { if (!m.phPhotos.has(r.id) && !refs.includes(r)) refs.push(r); });
    }
  }
  return { chosen, add: chosen.filter(it => it.st === 'missing' && it.store !== 'att').length, over: chosen.filter(it => it.st === 'diff').length,
    attAdd: chosen.filter(it => it.store === 'att' && it.st === 'missing').length, recs,
    refs: refs.filter(r => !r._gone), gone: refs.filter(r => r._gone), size: refs.filter(r => !r._gone).reduce((a, r) => a + (r._size || 0), 0) };
}
async function rsViewConfirm() {
  const m = RS, p = rsPlan();
  if (!p.chosen.length) return goReplace('#/restore/diff');
  const linked = !!(await dbxState()).refresh && m.phoneCats.size > 0;
  const byCat = RS_CATS.map(([c, l]) => [l, p.chosen.filter(it => it.c === c)]).filter(x => x[1].length);
  render(`<div class="rsstep">3 / 3　確認還原</div>
    <div class="rsum three"><span><b>${p.add}</b>新增</span><span><b>${p.over}</b>覆蓋</span><span><b>${p.refs.length}</b>附件${p.size ? `<i>${rsSize(p.size)}</i>` : ''}</span></div>
    <div class="setlist rscnt">${byCat.map(([l, list]) => `<div class="setkv"><span>${l}</span><b>${[list.filter(it => it.st === 'missing').length ? `新增 ${list.filter(it => it.st === 'missing').length}` : '', list.filter(it => it.st === 'diff').length ? `覆蓋 ${list.filter(it => it.st === 'diff').length}` : ''].filter(Boolean).join(' · ')}</b></div>`).join('')}</div>
    ${p.gone.length ? `<div class="note warnnote">${p.gone.length} 個附件已不在備份裡（可能在「儲存空間」清理過），無法還原；其他資料照常還原。</div>` : ''}
    ${p.over ? `<div class="note">${p.over} 筆會用備份的內容覆蓋目前的資料。</div>` : ''}
    <div class="muted small rsfoot">${linked ? '還原前會先另存手機目前的資料到 Dropbox。' : m.phoneCats.size ? '尚未連結 Dropbox，建議先下載備份檔。' : ''}只會新增或覆蓋，不會刪除任何資料。</div>
    <div id="rsload" class="note rsload" hidden></div>
    <div class="rsbar"><span></span><button type="button" class="btn primary" id="rsgo">確認還原 ${p.chosen.length} 筆</button></div>`,
    { title: '還原資料', back: '#/restore/diff' });
  document.body.classList.add('formmode');
  $('#rsgo').onclick = async () => {
    const ld = $('#rsload'); setProgress(ld, '準備中…');
    $$('#app .rsbar .btn').forEach(b => { b.classList.add('disabled'); b.disabled = true; });
    try { RS.result = await rsApply(p, linked, msg => setProgress($('#rsload'), msg)); location.hash = '#/restore/done'; }
    catch (e) { ld.hidden = true; $$('#app .rsbar .btn').forEach(b => { b.classList.remove('disabled'); b.disabled = false; }); alert(saveFailMsg(e, '還原').replace('這次填的內容還在', '手機上的資料沒有變動') + (isQuotaErr(e) ? '' : '\n\n手機上的資料沒有變動。')); }
  };
}

/* ---------- 寫入 ---------- */
async function rsFetch(refs, prog) {
  const photos = [], failed = [];
  for (const [i, r] of refs.entries()) {
    prog(`${RS.opt.source === 'dropbox' ? '下載' : '整理'}附件 ${i + 1} / ${refs.length}…`);
    try {
      let m;
      if (RS.opt.source === 'dropbox') {
        m = JSON.parse(await dbxDownload(`/files/${r.id}.json`));
        if (m.raw) m.blob = new Blob([await dbxDownload(`/files/${m.id}.bin`, true)], { type: m.type || (m.kind === 'video' ? 'video/quicktime' : 'application/octet-stream') });
        else if (typeof m.data === 'string') m.blob = await dataURLToBlob(m.data);
      } else m = { ...r, blob: r.blob instanceof Blob ? r.blob : typeof r.data === 'string' ? await dataURLToBlob(r.data) : null };
      if (!(m.blob instanceof Blob)) throw new Error('附件內容損壞');
      photos.push({ id: r.id, reportId: r.reportId, kind: m.kind || 'image', name: m.name || '', blob: m.blob,
        ...(m.previews ? { previews: await Promise.all(m.previews.map(x => x instanceof Blob ? x : dataURLToBlob(x))) } : {}), ...photoMeta(r) });
    } catch (e) { failed.push({ ref: r, reason: /409|not_found/.test(e.message) ? '已不在 Dropbox' : navigator.onLine ? e.message : '網路中斷' }); }
  }
  return { photos, failed };
}
// v299 還原期間螢幕保持不鎖定（鎖定後 iPhone 會暫停 app，下載會停在一半）
async function rsApply(p, linked, prog) {
  await keepAwake(true);
  try { return await rsApply0(p, linked, prog); } finally { keepAwake(false); }
}
async function rsApply0(p, linked, prog) {
  const m = RS;
  if (linked) await dbxSafetyCopy(prog);   // 失敗會丟出錯誤，不還原
  const wasBusy = _dbxBusy; _dbxBusy = true;   // 下載與寫入期間暫停自動備份
  try {
    const got = await rsFetch(p.refs, prog);
    prog('寫入資料…');
    const isDataURL = v => typeof v === 'string' && v.startsWith('data:');
    const unPhoto = async o => {
      const x = { ...o, photo: isDataURL(o.photo) ? await dataURLToBlob(o.photo) : o.photo instanceof Blob ? o.photo : null };
      if (!('photo' in o)) delete x.photo;   // 原本就沒有這個欄位：不要多出 photo: null（v153，還原後和原本一模一樣）
      if (isDataURL(o.photoSrc)) x.photoSrc = await dataURLToBlob(o.photoSrc); else if (!(o.photoSrc instanceof Blob)) { delete x.photoSrc; delete x.photoCrop; }
      if (isDataURL(o.pedPhoto)) x.pedPhoto = await dataURLToBlob(o.pedPhoto); else if (!(o.pedPhoto instanceof Blob)) delete x.pedPhoto;
      return x;
    };
    const puts = [], undo = { del: [], put: [] };
    for (const it of p.recs) {
      const rec = it.versions[it.ver || 0].rec;
      puts.push([it.store, it.store === 'cats' || it.store === 'supplies' ? await unPhoto(rec) : rec]);
      if (it.phone) undo.put.push([it.store, await freshBlobs(it.phone)]); else undo.del.push([it.store, it.id]);
    }
    for (const ph of got.photos) {
      const old = m.phPhotos.get(ph.id);
      if (old) undo.put.push(['photos', await freshBlobs(old)]); else undo.del.push(['photos', ph.id]);
    }
    let setRec = null, setOld = null;
    const st = p.chosen.find(it => it.store === 'settings');
    if (st) { setRec = st.versions[0].rec; setOld = st.phone; }
    // 全部在同一個交易裡寫入：任何一筆失敗就整個不寫
    await tx(['cats', 'reports', 'photos', 'events', 'supplies', 'kv'], 'readwrite', t => {
      puts.forEach(([s, v]) => t.objectStore(s).put(v));
      got.photos.forEach(ph => t.objectStore('photos').put(ph));
      if (setRec) for (const k of ['items', 'supCatLow', 'weightUnit', 'ocrEngine', 'catOrder', 'repOrder', 'repTpl', 'supCats', 'supTags', 'supTagLow', 'supBrandLow', 'supLowDef', 'carePresets', 'evTypes', 'icFav', 'logOpts', 'homeCfg', 'calCfg', 'careView', 'supPrefs']) if (setRec[k] != null) t.objectStore('kv').put(setRec[k], k);
    });
    if (setRec && typeof _wUnit !== 'undefined') _wUnit = null;
    // 驗證：寫進去的資料都讀得到
    let bad = 0;
    for (const [s, v] of puts) if (!(await dbGet(s, v.id))) bad++;
    for (const ph of got.photos) if (!(await dbGet('photos', ph.id))) bad++;
    if (m.opt.source === 'dropbox' && got.photos.length) {   // 從 Dropbox 下載的附件本來就在 Dropbox 上
      const s = await dbxState(), up = new Set(s.uploaded || []);
      got.photos.forEach(ph => { [...up].forEach(x => { if (x === ph.id || x.startsWith(ph.id + '@')) up.delete(x); }); up.add(dbxSig(ph)); });
      await dbxSave({ uploaded: [...up] });
    }
    return { add: p.add + p.attAdd, over: p.over, photos: got.photos.length, failed: [...p.gone.map(ref => ({ ref, reason: '已不在備份裡' })), ...got.failed],
      skipped: m.items.length - p.chosen.length, bad, undo, setOld, setRec, undone: false };
  } finally { _dbxBusy = wasBusy; }
}

// 結果
function rsViewDone() {
  const r = RS.result;
  if (!r) return goReplace('#/restore/diff');
  const label = ref => { const it = RS.items.find(x => (x.refs || []).includes(ref)); return it ? it.label : ref.id; };
  render(`<div class="rsdone"><span class="seti big">${ic(r.undone ? 'rotate' : 'check')}</span><h2>${r.undone ? '已復原本次還原' : r.failed.length || r.bad ? '還原完成，部分失敗' : '還原完成'}</h2></div>
    ${r.undone ? '<div class="note">剛才還原的資料已經移除或改回還原前的內容。</div>' : `
    <div class="setlist"><div class="setkv"><span>新增</span><b>${r.add} 筆</b></div><div class="setkv"><span>覆蓋</span><b>${r.over} 筆</b></div>
      <div class="setkv"><span>附件</span><b>${r.photos} 個</b></div><div class="setkv"><span>未選取（保持原狀）</span><b>${r.skipped} 筆</b></div>
      ${r.failed.length ? `<div class="setkv"><span>失敗</span><b class="bad">${r.failed.length} 個附件</b></div>` : ''}
      ${r.bad ? `<div class="setkv"><span>驗證</span><b class="bad">${r.bad} 筆資料無法讀取</b></div>` : '<div class="setkv"><span>驗證</span><b class="good">資料都已寫入</b></div>'}</div>
    ${r.failed.length ? `<div class="sethd">失敗的附件</div><div class="setlist">${r.failed.map(f => `<div class="setkv"><span>${esc(label(f.ref))}</span><b class="muted small">${esc(f.reason)}</b></div>`).join('')}</div>` : ''}`}
    <div class="btnrow" style="margin-top:18px;flex-direction:column">
      ${!r.undone && r.failed.some(f => f.reason !== '已不在備份裡' && f.reason !== '已不在 Dropbox') ? '<button type="button" class="btn primary block" id="rsretry">重試失敗的附件</button>' : ''}
      <div class="savebar"><a class="btn primary" href="#/">完成</a></div>
      ${!r.undone ? '<button type="button" class="btn block tint" id="rsundo">復原本次還原</button>' : ''}</div>`,
    { title: '還原結果', back: '#/settings' });
  $('#rsretry')?.addEventListener('click', async () => {
    const refs = r.failed.filter(f => f.reason !== '已不在備份裡' && f.reason !== '已不在 Dropbox').map(f => f.ref);
    const b = $('#rsretry'); b.disabled = true;
    await keepAwake(true);
    const got = await rsFetch(refs, msg => { b.textContent = msg; }).finally(() => keepAwake(false));
    if (got.photos.length) {
      for (const ph of got.photos) if (!RS.phPhotos.has(ph.id)) r.undo.del.push(['photos', ph.id]);
      await tx('photos', 'readwrite', t => got.photos.forEach(ph => t.objectStore('photos').put(ph)));
    }
    r.photos += got.photos.length;
    r.failed = r.failed.filter(f => !refs.includes(f.ref)).concat(got.failed);
    rsViewDone();
  });
  $('#rsundo')?.addEventListener('click', async () => {
    if (!await askConfirm('復原本次還原？剛才新增的資料會移除，被覆蓋的資料會改回還原前的內容。', { ok: '復原' })) return;
    try {
      const puts = await Promise.all(r.undo.put.map(async ([s, v]) => [s, await freshBlobs(v)]));
      await tx(['cats', 'reports', 'photos', 'events', 'supplies', 'kv'], 'readwrite', t => {
        r.undo.del.forEach(([s, id]) => t.objectStore(s).delete(id));
        puts.forEach(([s, v]) => t.objectStore(s).put(v));
        if (r.setRec && r.setOld) for (const k of Object.keys(r.setOld)) { if (r.setOld[k] == null) t.objectStore('kv').delete(k); else t.objectStore('kv').put(r.setOld[k], k); }
      });
      if (r.setRec && typeof _wUnit !== 'undefined') _wUnit = null;
      r.undone = true; rsViewDone();
    } catch (e) { alert('復原失敗：' + e.message); }
  });
}
