'use strict';
/* ================= 用品：分成「庫存」（貓砂、飼料、罐頭…還有多少）與「定期事項」（v77 起的名稱，原本叫定期照護：全盆換砂、換濾心…多久做一次） ================= */

// 「管理」頁裡的日期一律顯示成 2026/12/04（使用者指定，v117；其他頁仍用 fmtDate 的年月日）
const sDate = d => { const m = String(d || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})(.*)$/);
  return m ? `${m[1]}/${m[2].padStart(2, '0')}/${m[3].padStart(2, '0')}${esc(m[4])}` : fmtDate(d); };   // v588 esc
// 日期欄位的顯示（2026/12/04）改由 core.js dateFace 全 app 共用（v568）

// v147 類別可自己編輯（名稱、圖案、預設單位、順序、新增、刪除），存在 kv supCats（完整清單、依順序）；沒改過就用內建的 BASE_CATS
const BASE_CATS = [
  { k: 'dry', label: '飼料', icon: 'bagfish', unit: '包' },
  { k: 'can', label: '罐頭', icon: 'tinfish', unit: '罐' },
  { k: 'wet', label: '餐包', icon: 'pdrop', unit: '包' },
  { k: 'snack', label: '零食', icon: 'shrimp', unit: '包' },
  { k: 'supplement', label: '保健品', icon: 'pill', unit: '盒' },
  { k: 'medicine', label: '醫療用品', icon: 'heartplus', unit: '盒' },
  { k: 'litter', label: '貓砂', icon: 'litcat', unit: '包' },
  { k: 'goods', label: '日用品', icon: 'cart2', unit: '個' },
  { k: 'other', label: '其他', icon: 'shapes', unit: '個' },
];
let SUPPLY_CATS = BASE_CATS.map(c => ({ ...c, open: !['can', 'wet', 'litter'].includes(c.k) }));
// v360 庫存單位：第一個是預設（＝類別的預設單位），其他的在編輯用品時可以點選；在「編輯類別」改過預設單位的排第一，自己新增的類別只有自己填的那個
const STOCK_UNITS = { dry: ['包'], can: ['罐'], wet: ['包'], snack: ['包', '條', '盒', '罐', '瓶'], supplement: ['盒', '罐', '瓶'],
  medicine: ['盒', '瓶', '支'], litter: ['包'], goods: ['個'], other: ['個'] };
const stockUnitsOf = k => { const c = supplyCat(k), l = STOCK_UNITS[k] || []; return [...new Set([c.unit, ...l].filter(Boolean))]; };
const validSupCats = v => Array.isArray(v) && v.length && v.every(c => c && typeof c.k === 'string' && c.k && typeof c.label === 'string' && c.label.trim())
  && new Set(v.map(c => c.k)).size === v.length ? v.map(c => withOpenDef({ k: c.k, label: c.label.trim(), icon: typeof c.icon === 'string' && c.icon ? c.icon : 'shapes', unit: typeof c.unit === 'string' && c.unit.trim() ? c.unit.trim() : '個',
    ...('open' in c ? { open: c.open !== false } : {}), ...('od' in c ? { od: numOf(c.od) > 0 ? +c.od : null } : {}), ...(c.ou === 'm' ? { ou: 'm' } : {}) })) : null;
// v371 開封效期：類別可設「記錄開封」（open）與預設開封後效期（od 數字、ou 'd' 天／'m' 個月），在「編輯類別」改；
// 沒設定過的用內建預設：飼料、保健品 30 天；罐頭、餐包預設不記開封（v223），打開後預設 2 天；貓砂不記開封
const OPEN_DEF = { dry: { od: 30 }, supplement: { od: 30 }, can: { open: false, od: 2 }, wet: { open: false, od: 2 }, litter: { open: false } };
function withOpenDef(c) { const d = OPEN_DEF[c.k] || {}; return { ...c, open: 'open' in c ? c.open : d.open !== false, od: 'od' in c ? c.od : (d.od ?? null), ou: c.ou || d.ou || 'd' }; }
const periodTxt = p => p ? (p.u === 'm' ? `${fmtNum(p.n)} 個月` : `${fmtNum(p.n)} 天`) : '';
// 物品的開封後效期：自己設的優先，沒設就用類別預設
const catOpenPeriod = k => { const c = supplyCat(k); return c.od > 0 ? { n: c.od, u: c.ou === 'm' ? 'm' : 'd' } : null; };
const openPeriod = s => numOf(s.openDays) > 0 ? { n: +s.openDays, u: s.openUnit === 'm' ? 'm' : 'd', own: true } : catOpenPeriod(s.cat);
const periodEnd = (from, p) => p.u === 'm' ? addMonths(from, p.n) : addDays(from, p.n);
const openDue = s => { const p = s.openedAt && openPeriod(s); return p ? periodEnd(s.openedAt, p) : ''; };
// v494 開封可以有好幾筆（使用者要求）：s.opens = [{ id, d 開封日, note 備註, exp 開封的那批效期 }]，依開封日排序；
// s.openedAt／openedExp 一律同步成最早那一筆（舊資料只有這兩個欄位，當成一筆；提醒、篩選照舊用 openedAt）
const opensOf = s => !s || !s.openedAt ? [] : Array.isArray(s.opens) && s.opens.some(o => o && o.d) ? s.opens.filter(o => o && o.d)
  : [{ id: 'o-' + s.openedAt, d: s.openedAt, ...(s.openedExp != null ? { exp: s.openedExp } : {}) }];
function setOpens(s, list) {
  list = list.filter(o => o && o.d).map(o => ({ id: o.id || uid(), d: o.d, ...(o.note ? { note: o.note } : {}), ...(o.exp != null ? { exp: o.exp } : {}) }))
    .sort((a, b) => a.d.localeCompare(b.d));
  if (list.length) { s.opens = list; s.openedAt = list[0].d; if (list[0].exp != null) s.openedExp = list[0].exp; else delete s.openedExp; }
  else { delete s.opens; s.openedAt = ''; delete s.openedExp; }
}
// v522 整理開封的包是哪一批：編輯品項改了某一批的效期（oldKeys→newKeys 同樣批數時照順序對應）、或某一批數量改少，
// 對不到或超過那一批數量的包，改記在最早到期、還有沒開的那一批（避免卡片上「開封中」放錯批、用完時扣錯批）
function fixOpenExps(s, oldKeys = []) {
  const keys = batchGroups(s).map(g => g[0]), cap = new Map(batchGroups(s)), list = opensOf(s);
  if (!list.length || !keys.length) return;
  const remap = oldKeys.length === keys.length ? new Map(oldKeys.map((k, i) => [k, keys[i]])) : new Map();
  const used = new Map(), out = [];
  for (const o of list) {
    let e = o.exp ?? keys[0];
    if (!cap.has(e) && remap.has(e)) e = remap.get(e);
    if (!cap.has(e) || (used.get(e) || 0) >= cap.get(e)) e = keys.find(k => (used.get(k) || 0) < cap.get(k)) ?? keys[0];
    used.set(e, (used.get(e) || 0) + 1); out.push({ ...o, exp: e });
  }
  setOpens(s, out);
}
// v588 庫存變少（定期事項完成扣掉、編輯改少、取消補貨）時，開封中的包不能比剩下的多：從最早開的拿掉
function trimOpens(s) {
  if (s.stock == null || s.stock === '') return;
  const list = opensOf(s), cap = Math.max(0, Math.ceil(numOf(s.stock) - 1e-9));
  if (list.length > cap) setOpens(s, list.slice(list.length - cap));
}
// 新開的這一包是哪一批：效期最早、還有沒開封的那一批
function nextOpenExp(s, list) {
  for (const b of batchesOf(s)) { const used = list.filter(o => (o.exp || '') === (b.expiry || '')).length; if (b.qty > used) return b.expiry || ''; }
  return batchesOf(s)[0]?.expiry || '';
}
// 剩下幾天（沒有開封後效期就寫已開封幾天）
function openLeftTxt(s, o) {
  const p = openPeriod(s); if (!p) return `已開封 ${daysBetween(o.d, today()) + 1} 天`;
  const n = daysBetween(today(), periodEnd(o.d, p));
  return n < 0 ? `已超過 ${-n} 天` : n === 0 ? '今天要用完' : `剩下 ${n} 天`;
}
// v605 庫存卡片「開封中」那一行（使用者選 B）：寫要用完的日期「12/19 前用完」，快到了另外標「剩下 N 天」（原本「剩下 6 天」＋「開封後 6 天內要用完」，
// 看起來像開封後只能放 6 天）
function openDueTxt(s, o) {
  const p = openPeriod(s); if (!p) return `已開封 ${daysBetween(o.d, today()) + 1} 天`;
  const end = periodEnd(o.d, p), n = daysBetween(today(), end);
  return n < 0 ? `${openMD(end)} 已到期` : n === 0 ? '今天要用完' : `${openMD(end)} 前用完`;
}
// 庫存列表：同樣到期日的合併一行，不同的分開（使用者 v494 指定）
function openGroups(s) {
  const p = openPeriod(s), m = new Map();
  for (const o of opensOf(s)) { const k = p ? periodEnd(o.d, p) : o.d, g = m.get(k) || { k, n: 0, o }; g.n++; m.set(k, g); }
  return [...m.values()].sort((a, b) => a.k.localeCompare(b.k));
}
// v621 跨年但在 10 個月內的也不寫年份（原本每到年底「2027/01/22 前用完」「下次 2027/01/…」後面會被切掉，看不到最重要的日期）
const noYr = d => { const n = daysBetween(today(), d); return d.slice(0, 4) === today().slice(0, 4) || (n > 0 && n <= 300); };
const openMD = d => d === today() ? '今天' : noYr(d) ? sDate(d).slice(5) : sDate(d);
async function loadSupCats() {
  SUPPLY_CATS = validSupCats(await dbGet('kv', 'supCats').catch(() => null)) || BASE_CATS.map(c => withOpenDef({ ...c }));
  const sp = SUPPLY_CATS.find(c => c.k === 'supplement'); if (sp && sp.unit === '瓶') sp.unit = '盒';   // v191 保健品預設單位瓶→盒（只影響之後新增的）
}
// 類別被刪掉的用品（資料裡的 cat 不變）顯示在最後一個類別
const supplyCat = k => SUPPLY_CATS.find(c => c.k === k) || SUPPLY_CATS[SUPPLY_CATS.length - 1];
const catKeyOf = s => supplyCat(s.cat).k;
// 有開封日期設定的類別（v223）：罐頭、餐包、貓砂通常一次用完或倒進盆裡，用掉 1 直接扣、不記開封
// v371：改成看類別的「記錄開封」設定（編輯類別可開關），預設見 OPEN_DEF
const canOpenCat = k => supplyCat(k).open !== false;
// 新增庫存品項時帶入的預設：數量、補貨門檻、開封後使用期限（天）
// 新增物品的數量一律預設 1（v159）；low 是單品提醒門檻的預設
const CAT_DEF = {};   // v523 使用者要求：要填的數字預設一律空白、0 或 1（原本貓砂 2、罐頭／餐包 6）
// v584 使用者要求：補貨門檻預設一律 3（原本 1），新增品項預設「依類別合計」；這一類存過品項後照舊帶入上次的設定（supLowDef）
const LOW_DEF = 3;   // v612 門檻空白時帶入的預設（同 v584）
const catDef = k => ({ stock: 1, low: LOW_DEF, openDays: null, ...(CAT_DEF[k] || {}) });

// 定期照護的常用項目（疫苗、驅蟲在各隻貓咪的「疫苗／驅蟲」管理，不放在這裡）
const BASE_CARE_PRESETS = [
  { id: 'litter-change', icon: 'cycle', name: '全盆換砂', cat: 'litter', cycleDays: 35, useCat: 'litter', useQty: 2 },
  { id: 'filter', icon: 'filter', name: '飲水機濾心', cat: 'goods', cycleDays: 30 },
  { id: 'eyedrop', icon: 'dropper', name: '點藥', cat: 'medicine', cycleDays: 30 },   // v118 取代「換貓抓板」；天數依獸醫指示自己改
];
// v277 常用項目可以自己改：名稱、圖案、預設天數、新增、刪除、順序，存在 kv carePresets（完整清單）；沒改過用內建的
let CARE_PRESETS = BASE_CARE_PRESETS.map(p => ({ ...p }));
const validPresets = v => Array.isArray(v) && v.every(x => x && typeof x.id === 'string' && typeof x.name === 'string' && typeof x.icon === 'string') ? v : null;
// 選擇圖案面板的「常用」一組可以自己挑（kv icFav，圖示名稱陣列）
let IC_FAV = null;
async function loadCustomLists() {
  const [cp, et, fav, lo] = await Promise.all(['carePresets', 'evTypes', 'icFav', 'logOpts'].map(k => dbGet('kv', k).catch(() => null)));
  // v530 使用者要求（只轉一次，記在 logOpts.fix530）：自己編輯過的清單也照新規則——尿尿「量少」不算異常、便便型態在「正常」後面加「乾硬」（算異常）
  if (lo && typeof lo === 'object' && !Array.isArray(lo) && !lo.fix530) {
    const u = lo['urine.tags'], st = lo['stool.tags'];
    if (u && Array.isArray(u.abn)) u.abn = u.abn.filter(x => x !== '量少');
    if (st && Array.isArray(st.opts) && !st.opts.includes('乾硬')) { const i = st.opts.indexOf('正常'); st.opts.splice(i < 0 ? 0 : i + 1, 0, '乾硬'); if (Array.isArray(st.abn)) st.abn.push('乾硬'); }
    lo.fix530 = 1; await dbPut('kv', lo, 'logOpts').catch(() => {});
  }
  // v558 使用者指定便便、尿尿哪些算異常（其他都不算）、便便顏色黑色排在黃色前面；自己編輯過的清單也照這個改（只轉一次，記在 logOpts.fix558）
  if (lo && typeof lo === 'object' && !Array.isArray(lo) && !lo.fix558) {
    const ABN = { 'stool.tags': ['水便', '腹瀉', '便秘', '帶血', '黏液', '有毛球'], 'stool.color': ['黃色', '紅色', '綠色'], 'urine.tags': ['頻尿', '努責', '盆外排尿', '血尿', '無法排尿'], 'urine.size': ['沒有尿塊'], 'urine.color': ['粉紅', '紅色'] };
    for (const [g, a] of Object.entries(ABN)) { const o = lo[g]; if (o && Array.isArray(o.opts)) o.abn = o.opts.filter(x => a.includes(x)); }
    const sc = lo['stool.color'];
    if (sc && Array.isArray(sc.opts)) { const i = sc.opts.indexOf('黃色'), j = sc.opts.indexOf('黑色'); if (i >= 0 && j > i) { sc.opts[i] = '黑色'; sc.opts[j] = '黃色'; } }
    lo.fix558 = 1; await dbPut('kv', lo, 'logOpts').catch(() => {});
  }
  // v618 自己編輯過異常項目的，把新增的 7 項加到對應的分類（找不到分類就放最後一類；只加一次，之後刪掉不會再出現）
  if (lo && typeof lo === 'object' && !Array.isArray(lo) && !lo.fix618) {
    const sc = lo['symptom.cats'];
    if (Array.isArray(sc) && sc.length && sc.every(c => Array.isArray(c) && Array.isArray(c[1]))) {
      const has = new Set(sc.flatMap(c => c[1]));
      for (const [n, l] of [['消化與排泄', ['腹部腫脹']], ['眼睛、耳朵與口鼻', ['甩頭抓耳', '口臭', '牙齦紅腫', '牙齦蒼白或變黃']], ['神經與活動', ['後肢無力', '昏倒']]]) (sc.find(c => c[0] === n) || sc[sc.length - 1])[1].push(...l.filter(x => !has.has(x)));
    }
    else if (Array.isArray(lo['symptom.tags']?.opts)) { const o = lo['symptom.tags'].opts; o.push(...['腹部腫脹', '甩頭抓耳', '口臭', '牙齦紅腫', '牙齦蒼白或變黃', '後肢無力', '昏倒'].filter(x => !o.includes(x))); }   // v319 的舊格式
    lo.fix618 = 1; await dbPut('kv', lo, 'logOpts').catch(() => {});
  }
  applyLogOpts(lo);
  CARE_PRESETS = (validPresets(cp) || BASE_CARE_PRESETS).map(p => ({ ...p }));
  applyEvTypes(et);
  IC_FAV = Array.isArray(fav) && fav.every(x => typeof x === 'string') ? fav.filter(n => IC[n]) : null;
}
// 定期事項可選的圖案（v118）：常用 10 個＋備選 20 個，存在事項的 icon
const CARE_ICONS = [
  ['常用', ['cycle', 'filter', 'dropper', 'litcat', 'scissors', 'nailclip', 'toothbrush', 'brush', 'comb', 'bath', 'scoop', 'broom']],
  ['醫療', ['pills', 'pill', 'capsule', 'syringe', 'hospital', 'stetho', 'medkit', 'heartplus', 'thermo', 'eye', 'ear', 'spray']],
  ['飲食', ['bowl', 'fork', 'glass', 'fish', 'can', 'pouch', 'bagfish', 'shrimp', 'bottle', 'leaf']],
  ['生活', ['paw', 'toy', 'ball', 'wand', 'carrier', 'home', 'cake', 'gift', 'camera', 'star',
    'scale', 'cart2', 'box', 'shield', 'calendar', 'bell', 'clock', 'heart', 'sparkle', 'sparkles', 'shapes']],
];
function openIconPicker(cur, pick, extra, onPhoto) {   // v266 onPhoto：列表最後多一格「照片」，點了開照片圖庫／拍照／選擇檔案
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  let editing = false, fav = [...(IC_FAV || CARE_ICONS[0][1])];
  const groups = () => [...(extra || []), ['常用', fav], ...CARE_ICONS.slice(1), ...(IC_FAV ? [['其他', CARE_ICONS[0][1].filter(n => !CARE_ICONS.slice(1).some(g => g[1].includes(n)))]] : [])].filter(g => g[1].length || g[0] === '常用');
  const allIcons = () => [...new Set([...CARE_ICONS.flatMap(g => g[1]), ...fav])];
  const draw = () => {
    // v532 編輯常用圖案改成在同一個面板裡切換（標題、右上角按鈕都留著，按鈕變實心＝編輯中）
    const hd = `<div class="sheethd"><h2>選擇圖案</h2><button type="button" class="sheettune${editing ? ' emon' : ''}" data-a="${editing ? 'ecancel' : 'edit'}" aria-label="${editing ? '結束編輯' : '編輯常用圖案'}">${ic('tune')}</button></div>`;
    ov.innerHTML = `<div class="sheet icpicker emlinks${editing ? ' optmode' : ''}" role="dialog" aria-label="選擇圖案"><div class="grab"></div>${hd}
    ${editing ? `${emBannerHTML('點圖案加入或移出常用')}
      <div class="flabel">常用（${fav.length}）</div><div class="icgrid" id="icfav">${fav.map(n => `<button type="button" class="on icb-rm" data-fav="${n}" data-id="${n}" aria-label="移出常用 ${n}">${ic(n)}</button>`).join('') || '<span class="muted small">還沒有常用圖案</span>'}</div>
      <div class="flabel">全部圖案</div><div class="icgrid">${allIcons().map(n => `<button type="button" class="${fav.includes(n) ? 'sel icb-on' : 'icb-add'}" data-fav="${n}" aria-label="${fav.includes(n) ? '移出' : '加入'}常用 ${n}">${ic(n)}</button>`).join('')}</div>
      ${IC_FAV || fav.join() !== CARE_ICONS[0][1].join() ? '<div class="embtn"><button type="button" class="btn sm" data-a="ereset">還原預設常用</button></div>' : ''}
      ${cbarHTML('完成', { cx: 'data-a="ecancel"', ox: 'type="button" data-a="esave"' })}`
    : `${groups().map(([t, list]) => `<div class="flabel">${t}</div><div class="icgrid">${list.map(n => `<button type="button" class="${n === cur ? 'on' : ''}" data-ic="${n}" aria-label="${n}">${ic(n)}</button>`).join('')}</div>`).join('')}
    <div class="flabel">自訂圖片</div><div class="icgrid"><button type="button" class="icupload" data-photo aria-label="照片或檔案">${ic('clip')}<small>照片或檔案</small></button></div>
    <div class="cbar"><button type="button" class="btn" data-a="cancel">取消</button></div>`}</div>`;
    if (editing && $('#icfav', ov) && fav.length > 1) enableReorder($('#icfav', ov), ids => { fav = ids; }, '[data-fav]');
  };
  draw();
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 250); };
  ov.addEventListener('click', async e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (editing) {
      if (e.target === ov || a === 'ecancel') { if (fav.join() !== (IC_FAV || CARE_ICONS[0][1]).join() && !await askConfirm('放棄這次的修改？', { ok: '放棄修改', cancel: '取消', danger: true })) return; editing = false; fav = [...(IC_FAV || CARE_ICONS[0][1])]; return draw(); }
      if (a === 'esave') { if (fav.join() === CARE_ICONS[0][1].join()) { await dbDel('kv', 'icFav'); IC_FAV = null; } else { await dbPut('kv', fav, 'icFav'); IC_FAV = [...fav]; } editing = false; toast('已更新常用圖案'); return draw(); }
      if (a === 'ereset') { fav = [...CARE_ICONS[0][1]]; const y = ov.querySelector('.sheet').scrollTop; draw(); ov.querySelector('.sheet').scrollTop = y; return; }   // v484 還原只改畫面，按「完成」才存
      const b = e.target.closest('[data-fav]'); if (!b) return;
      const n = b.dataset.fav; fav = fav.includes(n) ? fav.filter(x => x !== n) : [...fav, n]; const y = ov.querySelector('.sheet').scrollTop; draw(); ov.querySelector('.sheet').scrollTop = y; return;
    }
    if (e.target === ov || a === 'cancel') return close();
    if (a === 'edit') { editing = true; return draw(); }
    if (e.target.closest('[data-photo]')) {   // 在點擊當下開選檔（iOS 要使用者直接觸發）
      if (onPhoto) { onPhoto(); return close(); }
      // v388 沒有自己處理照片的：選的照片裁成正方形 120×120，存成圖案（dataURL，icOf 會顯示成圖片）
      const fi = document.createElement('input'); fi.type = 'file'; fi.accept = 'image/*'; fi.hidden = true; document.body.appendChild(fi);
      fi.onchange = async () => { const fl = fi.files[0]; fi.remove(); if (!fl) return; try { pick(await iconImgOf(fl)); } catch { toast('無法讀取圖片，請更換一張'); } };
      fi.click(); return close();
    }
    const b = e.target.closest('[data-ic]'); if (b) { pick(b.dataset.ic); close(); }
  });
}

/* ---------- v277 自己編輯的清單（定期事項常用項目、日常紀錄類型）：長按拖曳排序、點一列開面板 ---------- */
function listEditHTML(rows, note, addLabel, reset) {
  return `<p class="muted small" style="margin:4px 2px 10px">${note}</p>
    <div class="card scatlist" id="scl">${rows.map(r => `<div class="scrow${r.off ? ' off' : ''}" role="button" tabindex="0" data-id="${esc(r.id)}">
      <span class="supic" aria-hidden="true">${icOf(r.icon)}</span>
      <span class="scname"><b>${esc(r.label)}</b><small class="muted">${esc(r.sub || '')}</small></span>
      ${r.toggle != null ? `<label class="switch" data-sw="${esc(r.id)}"><input type="checkbox" ${r.toggle ? 'checked' : ''} aria-label="顯示"><span></span></label>` : `<span class="chev">${ic('chevr')}</span>`}</div>`).join('')}</div>
    ${addLabel ? gAddBtn(addLabel, 'id="scadd"') : ''}
    ${reset ? `<div class="embtn" style="margin-top:18px"><button type="button" class="btn sm" id="screset">${reset}</button></div>` : ''}`;
}
// 名稱＋圖案（＋天數）的編輯面板
function openNameIconSheet({ title, cur, days, del, show, onSave }) {
  const o = { ...cur };
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<form class="sheet scsheet" role="dialog" aria-label="${esc(title)}"><div class="grab"></div>
    <h2 style="margin:0 0 12px">${esc(title)}</h2>
    <div class="scg"><span class="scl">圖案</span><div class="scicrow"><button type="button" class="scic" id="scic" aria-label="更換圖案">${icOf(o.icon)}</button></div>
      <label class="scl" for="sc_lbl">名&#8203;稱</label><input id="sc_lbl" name="lbl_x" value="${esc(o.label)}" maxlength="12" required autocomplete="off" placeholder="例如：剪毛">
      ${days ? `<label class="scl" for="sc_days">預設天數</label><div class="scunit"><input id="sc_days" name="days" type="number" inputmode="numeric" min="1" value="${esc(o.days ?? '')}"><span>天</span></div>` : ''}</div>
    ${show != null ? `<div class="setrow scshow"><span class="settx"><b>在「新增日常紀錄」顯示</b><small>關閉＝隱藏，已記錄的紀錄照常顯示</small></span><label class="switch"><input type="checkbox" name="show_x" ${show ? 'checked' : ''} aria-label="顯示"><span></span></label></div>` : ''}
    ${o.note ? `<p class="muted small" style="margin:8px 0 0">${esc(o.note)}</p>` : ''}
    ${del ? delBtnHTML(esc(del), 'id="scdel"') : ''}
    ${cbarHTML()}
  </form>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const f = ov.querySelector('form'), el = k => f.elements.namedItem(k), close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-a=cancel]')) close(); });
  $('#scic', ov).onclick = () => openIconPicker(o.icon, i => { o.icon = i; $('#scic', ov).innerHTML = icOf(i); });
  f.onsubmit = async e => {
    e.preventDefault();
    const label = el('lbl_x').value.trim(); if (!label) return toast('請輸入名稱');
    const d = days ? numOrNull(el('days').value) : null; if (days && !(d > 0)) return toast('請填天數');
    if (await onSave({ ...o, label, days: d, show: show != null ? el('show_x').checked : undefined }) !== false) close();
  };
  if (del) $('#scdel', ov).onclick = async () => { if (await onSave(null) !== false) close(); };
}
// 定期事項的常用項目（#/supplies/presets?from=）
// v532 常用定期事項的編輯面板（設定頁和新增定期事項的編輯模式共用）
function openCarePresetSheet(p, after) {
  const save = async list => { await dbPut('kv', list, 'carePresets'); CARE_PRESETS = list.map(x => ({ ...x })); after(); };
  openNameIconSheet({ title: p ? '編輯常用項目' : '新增常用項目', cur: { label: p?.name || '', icon: p?.icon || 'cycle', days: p?.cycleDays ?? '' }, days: true,
    del: p ? '刪除這個常用項目' : '',
    onSave: async o => {
      const list = CARE_PRESETS.map(x => ({ ...x }));
      if (!o) { if (!await askConfirm(`刪除常用項目「${p.name}」？\n已經建立的定期事項不會刪除。\n${TRASH_NOTE}`, { ok: '刪除', danger: true })) return false;
        await trashSetting('preset', { ...p }, p.name, p.icon); await save(list.filter(x => x.id !== p.id)); toast(TRASH_TOAST); return; }
      if (list.some(x => x.name === o.label && x.id !== p?.id)) { toast('已經有同名的項目'); return false; }
      if (p) Object.assign(list.find(x => x.id === p.id), { name: o.label, icon: o.icon, cycleDays: o.days });
      else list.push({ id: 'p' + uid(), name: o.label, icon: o.icon, cycleDays: o.days, cat: 'other' });
      await save(list); toast(p ? '已儲存' : '已新增');
    } });
}
const presetChipsHTML = cur => CARE_PRESETS.map(p => `<button type="button" class="chipbtn emchip ${cur === p.id ? 'on' : ''}" data-p="${p.id}" data-emi="preset:${p.id}">${icOf(p.icon, 'ic-s')} ${esc(p.name)}</button>`).join('')
  + `<button type="button" class="chipbtn ${cur === 'blank' ? 'on' : ''}" data-p="blank">${icOf('shapes', 'ic-s')} 自訂</button>`
  + `<button type="button" class="chipbtn emchip emnew" data-emadd data-emi="preset:">${ic('plus', 'ic-s')} 新增</button>`;
async function viewCarePresets(q) {
  const from = q.get('from') || '', back = /^#\/(suppl|settings)/.test(from) ? from : '#/supplies?tab=care';
  const custom = !!validPresets(await dbGet('kv', 'carePresets').catch(() => null));
  render(listEditHTML(CARE_PRESETS.map(p => ({ id: p.id, icon: p.icon, label: p.name, sub: p.cycleDays ? `每 ${p.cycleDays} 天一次` : '未設定天數' })),
    '新增定期事項時上方的「常用」。點一列修改名稱、圖案、預設天數。已經建立的事項不受影響。', '＋ 新增常用項目', custom ? '還原預設常用項目' : ''),
    { title: '編輯常用項目', back });
  const save = async list => { await dbPut('kv', list, 'carePresets'); CARE_PRESETS = list.map(p => ({ ...p })); goReplace(location.hash); };
  enableReorder($('#scl'), async ids => { await save(ids.map(k => CARE_PRESETS.find(p => p.id === k))); toast('已調整順序'); }, '.scrow');
  const open = p => openCarePresetSheet(p, () => goReplace(location.hash));
  $('#scl').addEventListener('click', e => { const r = e.target.closest('.scrow'); if (r) open(CARE_PRESETS.find(p => p.id === r.dataset.id)); });
  $('#scadd').onclick = () => open(null);
  if ($('#screset')) $('#screset').onclick = async () => {
    if (!await askConfirm('常用項目回到預設（全盆換砂、飲水機濾心、點藥），自己新增的會移除。已經建立的事項不受影響。', { ok: '還原預設' })) return;
    await dbDel('kv', 'carePresets'); CARE_PRESETS = BASE_CARE_PRESETS.map(p => ({ ...p })); toast('已還原'); goReplace(location.hash);
  };
}
// v334 最近刪除裡的設定項目還原：放回清單最後面
async function restoreSetting(d) {
  const it = d.item || {};
  if (d.what === 'evtype' || d.what === 'extra') {
    const c = (await dbGet('kv', 'evTypes').catch(() => null)) || { extra: DEF_EV_EXTRA.map(x => ({ ...x })) };   // v473 沒改過設定時保留預設的「換貓砂」
    c.order = Array.isArray(c.order) && c.order.length ? c.order : pickTypes().map(t => t.k);
    if (d.what === 'evtype') c.removed = (c.removed || []).filter(k => k !== it.k);
    else { c.extra = Array.isArray(c.extra) ? c.extra : []; if (!c.extra.some(x => x.k === it.k)) c.extra.push({ k: it.k, label: it.label, icon: it.icon }); }
    c.order = [...c.order.filter(k => k !== it.k), it.k];
    await dbPut('kv', c, 'evTypes'); applyEvTypes(c); return;
  }
  if (d.what === 'supcat') {
    if (!SUPPLY_CATS.some(x => x.k === it.k)) await saveSupCats([...SUPPLY_CATS.map(x => ({ ...x })), it]);
    return;
  }
  if (d.what === 'preset') {
    if (!CARE_PRESETS.some(x => x.id === it.id)) { const l = [...CARE_PRESETS.map(x => ({ ...x })), it]; await dbPut('kv', l, 'carePresets'); CARE_PRESETS = l; }
  }
}
// 日常紀錄類型（#/settings/evtypes?from=）：改名稱、圖案、順序、隱藏；類型本身與功能不變
// v532 日常紀錄類型的編輯狀態抽出來：設定頁（#/settings/evtypes）和「新增日常紀錄」面板的編輯模式共用
function evTypesCtl(cfg0, redraw) {
  const custom = !!(cfg0 && typeof cfg0 === 'object');
  // v290 和「新增日常紀錄」面板一樣的格子；v386 改成先在畫面上改，按「儲存」才寫入，「取消」放棄這次的修改
  let list = pickTypes().filter(t => t.k !== 'visit').map(t => ({ ...t }));   // v318 看診不在「新增日常紀錄」裡
  const baseOf = k => BASE_EVENT_TYPES.find(x => x.k === k);
  let removed = EVENT_TYPES.filter(t => t.removed && t.g === 'daily').map(t => ({ ...t }));
  let resetAll = false, trashQ = [];
  const st = { dirty: false };
  const cfgOf = () => {
    const bi = list.filter(t => !t.extra);
    return { order: list.map(t => t.k), hidden: list.filter(t => t.hidden).map(t => t.k), removed: removed.map(t => t.k),
      label: Object.fromEntries([...bi, ...removed].filter(t => t.label !== baseOf(t.k).label).map(t => [t.k, t.label])),
      icon: Object.fromEntries([...bi, ...removed].filter(t => t.icon !== baseOf(t.k).icon).map(t => [t.k, t.icon])),
      extra: list.filter(t => t.extra).map(t => ({ k: t.k, label: t.label, icon: t.icon })) };
  };
  const cfgKeepVisit = () => { const c = cfgOf(), o = resetAll ? {} : (cfg0 || {});   // 看診不在格子裡，原本對看診的設定照留
    if (o.label?.visit) c.label.visit = o.label.visit; if (o.icon?.visit) c.icon.visit = o.icon.visit;
    if ((o.hidden || []).includes('visit')) c.hidden.push('visit'); return c; };
  const changed = () => { st.dirty = true; window._formDirty = true; redraw(); };
  const defList = () => { const l = BASE_EVENT_TYPES.filter(t => ((t.g === 'daily' && !t.nopick) || t.g === 'pick') && !t.old && t.k !== 'visit').map(t => ({ ...t, hidden: false, removed: false }));
    l.splice(l.findIndex(t => t.k === DEF_EV_AFTER) + 1, 0, ...DEF_EV_EXTRA.map(x => ({ ...x, extra: true, hidden: false })));   // v473 預設的「換貓砂」
    return l; };
  const defOrder = () => defList().map(t => t.k);
  const shownN = () => list.filter(t => !t.hidden).length;
  st.canReset = () => (custom && !resetAll) || (st.dirty && !resetAll);
  st.gridHTML = () => `${list.map(t => `<button type="button" class="evt${t.hidden ? ' off' : ''}" data-id="${esc(t.k)}" data-emi="${esc(t.k)}"><span>${icOf(t.icon)}</span>${esc(t.label)}${t.hidden ? '<small>已隱藏</small>' : ''}</button>`).join('')}
      <button type="button" class="evadd" id="evadd"><span>${ic('plus')}</span>新增</button>`;
  st.reorder = ids => { list.sort((a, b) => ids.indexOf(a.k) - ids.indexOf(b.k)); changed(); };
  st.persist = async () => {
    const c = cfgKeepVisit(), isDef = resetAll && JSON.stringify(c) === JSON.stringify({ order: c.order, hidden: [], removed: [], label: {}, icon: {}, extra: DEF_EV_EXTRA }) && c.order.join() === defOrder().join();
    if (isDef) await dbDel('kv', 'evTypes'); else await dbPut('kv', c, 'evTypes');
    applyEvTypes(isDef ? null : c);
    for (const t of trashQ) await trashSetting(t.extra ? 'extra' : 'evtype', { k: t.k, label: t.label, icon: t.icon }, t.label, t.icon);
    st.dirty = false; window._formDirty = false;
    toast(trashQ.length ? `已儲存（刪除的項目可在「最近刪除」還原）` : '已儲存');
  };
  st.reset = async () => {
    if (!await askConfirm('類型的名稱、圖案、順序都回到預設，隱藏與刪除的類型會重新顯示，自己新增的格子會移除（已記錄的紀錄不會刪除）。按「儲存」後才會生效。', { ok: '還原預設' })) return;
    list = defList(); removed = []; trashQ = []; resetAll = true; changed();
  };
  st.add = () => openNameIconSheet({ title: '新增項目', cur: { label: '', icon: 'compose', note: '' },
    onSave: async o => { if (list.some(x => x.label === o.label)) { toast('已經有同名的項目'); return false; }
      list.push({ k: 'u' + uid(), label: o.label, icon: o.icon, extra: true, hidden: false }); changed(); } });
  st.edit = k => {
    const t = list.find(x => x.k === k); if (!t) return;
    openNameIconSheet({ title: t.extra ? '編輯項目' : '編輯類型', show: !t.hidden, del: t.extra ? '刪除這個項目' : '刪除這個類型',
      cur: { label: t.label, icon: t.icon, note: t.extra ? '記成「自訂」紀錄。刪除這一格不會刪除已記錄的紀錄。' : `原本是「${baseOf(t.k).label}」。只改顯示的名稱與圖案，記錄的方式不變。` },
      onSave: async o => {
        if (!o) {
          if (!t.hidden && shownN() <= 1) { toast('至少要留一個類型'); return false; }
          if (!await askConfirm(t.extra ? `刪除「${t.label}」這一格？\n已經記的紀錄不會刪除。\n${TRASH_NOTE}` : `刪除「${t.label}」這個類型？\n「新增日常紀錄」不再出現，已記錄的${t.label}紀錄照常保留。\n${TRASH_NOTE}`, { ok: '刪除', danger: true })) return false;
          list = list.filter(x => x !== t);
          if (!t.extra) removed.push({ ...t, hidden: false });
          trashQ.push(t); changed(); return; }
        if (list.some(x => x !== t && x.label === o.label)) { toast('已經有同名的類型'); return false; }
        if (!o.show && !t.hidden && shownN() <= 1) { toast('至少要留一個類型'); return false; }
        t.label = o.label; t.icon = o.icon; t.hidden = !o.show; changed(); } });
  };
  return st;
}
async function viewEvTypes(q) {
  const from = q.get('from') || '', back = /^#\/(rec|cal|cat\/|settings)/.test(from) ? from : '#/settings';
  const cfg0 = await dbGet('kv', 'evTypes').catch(() => null);
  const leave = async () => { if (ctl.dirty && !await askConfirm('放棄這次的修改？', { ok: '放棄修改', cancel: '取消', danger: true })) return; ctl.dirty = false; window._formDirty = false; location.hash = backTo(back); };
  const draw = () => {
    const y = scrollY;
    render(`    <div class="quickrow logpick evgrid" id="evg">${ctl.gridHTML()}</div>
    ${ctl.canReset() ? `<div class="embtn" style="margin-top:18px"><button type="button" class="btn sm" id="screset">還原預設類型</button></div>` : ''}
    <div class="savebar"><span id="savehint"></span><div class="sbbtns"><button type="button" class="btn" id="evcancel">取消</button><button type="button" class="btn primary" id="evsave"${ctl.dirty ? '' : ' disabled'}>儲存</button></div></div>`,
      { title: '日常紀錄類型', back });
    scrollTo(0, y);
    $('#back').onclick = ev => { ev.preventDefault(); ev.stopPropagation(); leave(); };
    $('#evcancel').onclick = leave;
    $('#evsave').onclick = async () => { await ctl.persist(); location.hash = backTo(back); };
    enableReorder($('#evg'), ctl.reorder, '.evt[data-id]');
    $('#evg').addEventListener('click', e => { if (e.target.closest('#evadd')) return ctl.add(); const r = e.target.closest('.evt'); if (r) ctl.edit(r.dataset.id); });
    if ($('#screset')) $('#screset').onclick = ctl.reset;
  };
  const ctl = evTypesCtl(cfg0, draw);
  window._formDirty = false;
  draw();
}

const expDaysPref = () => (typeof PREFS !== 'undefined' && +PREFS.supPrefs?.expDays) || 30;   // v330 效期提前幾天提醒
const addDays = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10);
const LV_ORDER = { bad: 0, warn: 1, muted: 3 };
const modeOf = s => s.mode || 'stock';
const isCare = s => modeOf(s) === 'cycle';
// 定期事項和紀錄連通（v209）：點藥這類記成用藥紀錄，其他記成「其他」紀錄；適用這隻貓（沒指定＝共用）
const careIsMed = s => s.icon === 'dropper' || /藥/.test(s.name || '');
// v219 點藥（驅蟲藥）：完成時記成「點藥」類型的紀錄，和日常紀錄、日曆同一個名稱與圖示
const careIsDrop = s => s.icon === 'dropper' || /點藥|驅蟲/.test(s.name || '');
const careFor = (s, catId) => !(s.catIds || []).length || s.catIds.includes(catId);
/* v324 定期事項的排程（都是選填欄位，舊資料沒有就照原本「上次完成＋天數」）：
   perDay＋times：每天多次（例如 08:00、20:00 點藥），cycleDays 視為 1；
   （v417 拿掉「照原定排程」：一律從實際完成日起算，舊資料的 sched／anchor 忽略）
   paused：暫停提醒；endDate：這天之後結束 */
const careTimes = s => (+s.perDay > 1 && Array.isArray(s.times)) ? s.times.filter(Boolean).slice().sort() : null;
const careDoneOn = (s, d) => (s.history || []).filter(x => x === d).length;
const careEnded = s => !!(s.endDate && s.endDate < today());
const careOff = s => !!(s.paused || careEnded(s));
function nextCycle(s) {
  if (!isCare(s) || careOff(s)) return null;
  const tm = careTimes(s), t = today();
  let n = null;
  if (tm) n = careDoneOn(s, t) < tm.length ? t : addDays(t, 1);
  else if (s.cycleDays) {
    const cyc = +s.cycleDays, base = s.lastDone || s.date || t;
    n = addDays(base, cyc);   // v417 一律從實際完成日起算（舊資料的 sched／anchor 不再使用）
  }
  if (n && s.endDate && n > s.endDate) return null;
  return n;
}
// 每天多次：今天做了幾次、到現在該做幾次
function careToday(s) {
  const tm = careTimes(s);
  if (!tm) return null;
  const done = careDoneOn(s, today()), now = nowTime();
  return { times: tm, done, due: tm.filter(x => x <= now).length, next: tm[done] || null };
}
// 補貨提醒：'cat' 同類別合計（貓砂預設）、'item' 這一款自己算、'tag' 同標籤合計（v151，標籤存在 s.tag）、'brand' 同類別同品牌合計（v152）、'none' 不提醒。舊資料沒有 lowBy
const lowByOf = s => s.lowBy || (modeOf(s) === 'record' ? 'none' : isCare(s) ? 'item' : s.cat === 'litter' ? 'cat' : 'item');
const supName = s => [s.brand, s.name].filter(Boolean).join(' ');

// 分批（v110）：batches [{ id, qty, expiry }]。有 batches 時 stock＝各批合計、expiry＝最早到期，
// 其他程式照舊讀 stock／expiry。舊資料沒有 batches：把 stock＋expiry 當成一批。扣庫存一律先扣最早到期的那批。
const byExp = (a, b) => (a.expiry || '9999').localeCompare(b.expiry || '9999');
function batchesOf(s) {
  if (Array.isArray(s.batches)) return s.batches.map(b => ({ ...b, qty: numOf(b.qty) })).filter(b => b.qty >= 0.005).sort(byExp);   // v588 小數誤差留下的 0 批不算
  const n = numOf(s.stock);
  return n > 0 ? [{ id: 'b0', qty: n, expiry: s.expiry || '' }] : [];
}
// 同一個有效期限的合併成一批
function setBatches(s, list) {
  const m = new Map();
  for (const b of list) {
    const q = Math.round(numOf(b.qty) * 100) / 100, k = b.expiry || '';   // v588 每批也取到小數 2 位（原本只有合計，會留下 0.0000…1 的批）
    if (!(q > 0)) continue;
    if (m.has(k)) m.get(k).qty = Math.round((m.get(k).qty + q) * 100) / 100; else m.set(k, { id: b.id && b.id !== 'b0' ? b.id : uid(), qty: q, expiry: k });
  }
  s.batches = [...m.values()].sort(byExp);
  s.stock = Math.round(s.batches.reduce((t, b) => t + b.qty, 0) * 100) / 100;
  s.expiry = s.batches.find(b => b.expiry)?.expiry || '';
  return s;
}
// 用掉 n 份，從最早到期的那批開始扣（exp 有給時先扣那個效期的批）；回傳扣了哪些 [{ expiry, qty: 負數 }]
const firstExp = (list, exp) => exp == null ? list : [...list.filter(b => (b.expiry || '') === exp), ...list.filter(b => (b.expiry || '') !== exp)];
function takeParts(s, n, exp) {
  const list = batchesOf(s), parts = [];
  let left = n;
  for (const b of firstExp(list, exp)) { const d = Math.min(b.qty, left); if (d > 0) { b.qty -= d; left -= d; parts.push({ expiry: b.expiry || '', qty: -d }); } if (left <= 0) break; }
  setBatches(s, list);
  return parts;
}
// 回傳實際扣了多少
function useStock(s, n) { return -takeParts(s, n).reduce((t, p) => t + p.qty, 0); }

/* v217 庫存異動紀錄：moves [{ id, date, time, kind, qty, parts: [{ expiry, qty }], note, open, openExp, prevOpen, prevExp }]（選填，最多 300 筆）
   kind：use 用掉、open 開封、restock 補貨、care 定期事項完成時用掉、adjust 編輯頁改數量、add 新增品項。
   日曆列出每一筆，可以刪掉記錯的（undoMove 把庫存改回去）。舊資料沒有 moves。 */
function addMove(s, m) {
  s.moves = [...(s.moves || []), { id: uid(), date: today(), time: nowTime(), ...m }].slice(-300);
}
// 編輯頁改了各批數量：依效期算出差多少
function batchDiff(oldS, newS) {
  const m = new Map();
  batchesOf(oldS).forEach(b => m.set(b.expiry || '', (m.get(b.expiry || '') || 0) - b.qty));
  batchesOf(newS).forEach(b => m.set(b.expiry || '', (m.get(b.expiry || '') || 0) + b.qty));
  return [...m].map(([expiry, qty]) => ({ expiry, qty: Math.round(qty * 100) / 100 })).filter(p => p.qty);
}
function undoMove(s, m) {
  if ((m.parts || []).length) {
    const list = batchesOf(s);
    for (const p of m.parts) {
      if (p.qty < 0) list.push({ qty: -p.qty, expiry: p.expiry });
      else { let left = p.qty; for (const b of firstExp(list, p.expiry)) { const d = Math.min(b.qty, left); b.qty -= d; left -= d; if (left <= 0) break; } }
    }
    setBatches(s, list);
  }
  if (m.kind === 'open') {
    const list = opensOf(s);
    if (m.oid) { if (list.some(o => o.id === m.oid)) setOpens(s, list.filter(o => o.id !== m.oid)); }
    else { const i = list.findIndex(o => o.d === m.date); if (i >= 0) { list.splice(i, 1); if (m.prevOpen && !list.some(o => o.d === m.prevOpen)) list.push({ d: m.prevOpen, exp: m.prevExp }); setOpens(s, list); } }   // v494 以前的紀錄
  }
  if (m.open) { const list = opensOf(s); if (m.oid ? !list.some(o => o.id === m.oid) : !list.length) setOpens(s, [...list, { id: m.oid, d: m.open, exp: m.openExp, note: m.openNote }]); }   // 用完的是開封的那份：改回開封中
  if (m.kind === 'restock' && s.buys) { const i = s.buys.map(b => b.at === m.date && numOf(b.qty) === m.qty).lastIndexOf(true); if (i >= 0) s.buys = s.buys.filter((_, j) => j !== i); }
  s.moves = (s.moves || []).filter(x => x.id !== m.id);
  trimOpens(s);
}
function moveTxt(m, unit) {
  const n = fmtNum(Math.abs(m.qty || 0)) + ' ' + (unit || '');
  return m.kind === 'use' ? `使用 ${n}${m.open ? '（開封的那一份）' : ''}`
    : m.kind === 'open' ? '開封'
    : m.kind === 'restock' ? `補貨 +${n}`
    : m.kind === 'care' ? `${m.note || '定期事項'}使用 ${n}`
    : m.kind === 'add' ? `新增品項 ${n}`
    : m.qty ? `數量調整 ${m.qty > 0 ? '+' : '−'}${n}` : '修改各批效期';
}
const expTag = exp => {
  if (!exp) return null;
  const d = daysBetween(today(), exp);
  return d < 0 ? { lv: 'bad', text: `已過期 ${-d} 天` } : d <= expDaysPref() ? { lv: 'warn', cls: 'bad', text: d === 0 ? '今天過期' : `${d} 天後過期` } : null;
};

// 類別合計門檻存在 kv supCatLow { 類別: 數字或 null（不提醒） }；沒設定過就用該類別品項裡最大的補貨門檻
async function getCatLow() { return (await dbGet('kv', 'supCatLow')) || {}; }
// 標籤（v151）：kv supTags（字串陣列，沒有就用預設）、門檻 kv supTagLow { 標籤: 數字或 null }。標籤沒有圖案
const DEF_TAGS = ['豆腐砂', '礦砂', '木薯砂', '台罐', '德罐', '紐西蘭罐', '幼貓飼料', '幼貓罐頭', '牙刷', '罐頭勺', '牙膏', '心臟保健品', '魚油'];
// v540 標籤跟著類別顯示（使用者：這些標籤要根據不同的類別顯示）：預設標籤有固定的類別；其他標籤看「哪些類別的物品用過」，
// 都沒人用過的新標籤每個類別都顯示。不另外存資料（舊資料、備份都不用改）
const DEF_TAG_CAT = { 豆腐砂: ['litter'], 礦砂: ['litter'], 木薯砂: ['litter'], 台罐: ['can'], 德罐: ['can'], 紐西蘭罐: ['can'], 幼貓飼料: ['dry'], 幼貓罐頭: ['can'],
  牙刷: ['goods'], 罐頭勺: ['goods'], 牙膏: ['goods'], 心臟保健品: ['supplement'], 魚油: ['supplement'] };
const tagCatsOf = (t, all) => new Set([...(DEF_TAG_CAT[t] || []), ...all.filter(x => !isCare(x) && tagsOf(x).includes(t)).map(catKeyOf)]);
async function getTags() { const v = await dbGet('kv', 'supTags'); return Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()) : DEF_TAGS.slice(); }
async function getTagLow() { return (await dbGet('kv', 'supTagLow')) || {}; }
// v159：每個物品都可以有標籤（可多選，選填欄位 tags）；v151 的舊資料只有 tag（單一、只在依標籤提醒時）
const tagsOf = s => [...new Set((Array.isArray(s.tags) ? s.tags : s.tag ? [s.tag] : []).map(t => String(t).trim()).filter(Boolean))];
// 依標籤提醒時算進哪些標籤的合計
// v583 合計一律算這一組的全部品項（使用者：零食合計就是所有零食加起來）：有這個標籤的品項都算，不管各自的提醒方式；
// 要不要提醒（門檻）照舊：有品項選「依標籤合計」或存過這個標籤的門檻才提醒
const remTags = s => !isCare(s) ? tagsOf(s) : [];
const normName = v => String(v || '').trim().replace(/\s+/g, ' ').toLowerCase();
const sameProduct = (a, b) => normName(a.brand) === normName(b.brand) && normName(a.name) === normName(b.name);
function tagTotals(all, tagLow) {
  const out = {}, by = new Map();
  all.forEach(s => remTags(s).forEach(t => { if (!by.has(t)) by.set(t, []); by.get(t).push(s); }));
  for (const [t, items] of by) {
    const units = [...new Set(items.map(s => s.unit || supplyCat(s.cat).unit))];
    const total = items.reduce((n, s) => n + (numOf(s.stock) || 0), 0);
    const own = items.filter(s => lowByOf(s) === 'tag');
    if (!own.length) continue;   // 沒有品項選依標籤合計：這個標籤不提醒
    const fb = own.map(s => numOrNull(s.lowAt)).filter(v => v != null);
    const low = t in tagLow ? numOrNull(tagLow[t]) : fb.length ? Math.max(...fb) : null;
    const mixed = units.length > 1;
    out[t] = { total, unit: mixed ? '' : units[0], mixed, low, isLow: low != null && total <= low, n: items.length };
  }
  return out;
}
// 依品牌（v152）：同類別、同品牌（不分大小寫）加起來算，不同類別分開；門檻存在 kv supBrandLow { '類別|品牌小寫': 數字或 null }
async function getBrandLow() { return (await dbGet('kv', 'supBrandLow')) || {}; }
const brandKey = (cat, brand) => cat + '|' + String(brand || '').trim().replace(/\s+/g, ' ').toLowerCase();
const brandOf = s => !isCare(s) && String(s.brand || '').trim() ? brandKey(catKeyOf(s), s.brand) : '';   // v583 同類別同品牌的全部品項
function brandTotals(all, brandLow) {
  const out = {}, by = new Map();
  all.forEach(s => { const k = brandOf(s); if (k) { if (!by.has(k)) by.set(k, []); by.get(k).push(s); } });
  for (const [k, items] of by) {
    const c = supplyCat(items[0].cat), units = [...new Set(items.map(s => s.unit || c.unit))];
    const total = items.reduce((n, s) => n + (numOf(s.stock) || 0), 0);
    const own = items.filter(s => lowByOf(s) === 'brand');
    if (!own.length) continue;   // 沒有品項選依品牌合計：這個品牌不提醒
    const fb = own.map(s => numOrNull(s.lowAt)).filter(v => v != null);
    const low = k in brandLow ? numOrNull(brandLow[k]) : fb.length ? Math.max(...fb) : null;
    const mixed = units.length > 1;
    out[k] = { total, unit: mixed ? '' : units[0], mixed, low, isLow: low != null && total <= low, n: items.length, key: k, cat: c.k, name: String(items[0].brand).trim() + ' ' + c.label };
  }
  return out;
}
const lowMsg = (name, t) => `${name}合計剩 ${fmtNum(t.total)}${t.unit ? ' ' + t.unit : ''}，該補貨`;   // v565 單位不一樣時只算數量、不寫單位（使用者：只要計算數量）
// 警告一律用同一種小標籤（v159）：該補貨＝黃色＋警示圖示、快到期與過期＝紅色＋時鐘／警示（v162 快到期改紅色）
const lowBadge = (name, t) => `<span class="badge warn">${icOf('warn', 'ic-s')} ${esc(lowMsg(name, t))}</span>`;
function catTotals(all, catLow) {
  const out = {};
  for (const c of SUPPLY_CATS) {
    // v583 類別合計＝這一類全部品項加起來（原本只算提醒方式是「依類別合計」的，和「共 N 包」對不起來）；
    // 要不要提醒照舊：這一類有品項選「依類別合計」才提醒，門檻照舊
    const items = all.filter(s => catKeyOf(s) === c.k && !isCare(s));
    const own = items.filter(s => lowByOf(s) === 'cat');
    if (!own.length) continue;   // 沒有品項選依類別合計：這一類不提醒（和原本一樣）
    const units = [...new Set(items.map(s => s.unit || c.unit))];
    const total = items.reduce((t, s) => t + (numOf(s.stock) || 0), 0);
    const fb = own.map(s => numOrNull(s.lowAt)).filter(v => v != null);
    const low = c.k in catLow ? numOrNull(catLow[c.k]) : fb.length ? Math.max(...fb) : null;
    const mixed = units.length > 1;
    out[c.k] = { total, unit: mixed ? '' : units[0], mixed, low, isLow: low != null && total <= low, n: items.length };
  }
  return out;
}

// 提醒：bad = 已過期／已超過，warn = 快到了／該補貨，muted = 已用完
function supplyStatus(s) {
  const t = today(), out = [], stock = numOf(s.stock), care = isCare(s);
  const usedUp = stock != null && stock <= 0;
  if (usedUp && !care) out.push({ lv: 'muted', icon: '', text: '已用完' });
  if (s.expiry && !usedUp) {
    const d = daysBetween(t, s.expiry), bl = batchesOf(s);
    // 分好幾批時，只有最早那批快到期：註明是幾份
    const part = bl.length > 1 ? `（${fmtNum(bl.filter(b => b.expiry === s.expiry).reduce((n, b) => n + b.qty, 0))} ${esc(s.unit || supplyCat(s.cat).unit)}）` : '';
    if (d < 0) out.push({ lv: 'bad', icon: 'alert', text: `已過期 ${-d} 天${part}` });
    else if (d <= expDaysPref()) out.push({ lv: 'warn', cls: 'bad', icon: 'clock', text: (d === 0 ? '今天過期' : `${d} 天後過期`) + part });
  }
  const od = !usedUp && openDue(s);
  if (od) {
    const d = daysBetween(t, od), total = Math.max(1, daysBetween(s.openedAt, od));
    if (d < 0) out.push({ lv: 'bad', icon: 'alert', text: `開封已超過 ${periodTxt(openPeriod(s))}` });
    else if (d <= Math.max(1, Math.round(total * 0.15))) out.push({ lv: 'warn', cls: 'bad', icon: 'clock', text: d === 0 ? '今天要用完' : `剩下 ${d} 天` });
  }
  const nx = nextCycle(s), ct = careToday(s);
  if (ct && !careOff(s)) {
    if (ct.done < ct.due) out.push({ lv: ct.due - ct.done > 1 || ct.done === 0 && ct.due === ct.times.length ? 'bad' : 'warn', icon: 'cycle', text: `今天還有 ${ct.due - ct.done} 次沒完成` });
  } else if (nx) {
    const d = daysBetween(t, nx);
    if (d < 0) out.push({ lv: 'bad', icon: 'cycle', text: `超過 ${-d} 天，該處理了` });
    else if (d <= 3) out.push({ lv: 'warn', icon: 'cycle', text: d === 0 ? '今天要處理' : `${d} 天後要處理` });
  }
  const low = numOrNull(s.lowAt);
  if (lowByOf(s) === 'item' && low != null && stock != null && stock <= low && !(usedUp && !care))
    out.push({ lv: 'warn', icon: 'warn', text: stock <= 0 ? (care ? '備品已用完，該補貨' : '已用完，該補貨') : `${!care && batchGroups(s).length > 1 ? '這款剩' : '剩'} ${fmtNum(stock)} ${esc(s.unit || (care ? '' : supplyCat(s.cat).unit))}，該補貨` });
  return out;
}
const worstLv = s => Math.min(9, ...supplyStatus(s).map(x => LV_ORDER[x.lv]));
const isDone = s => !isCare(s) && numOf(s.stock) != null && numOf(s.stock) <= 0;
const needsAttn = s => supplyStatus(s).some(x => x.lv === 'bad' || x.lv === 'warn');

// 回傳 { bad, warn }（首頁、App 圖示數字只用到數量）；類別合計不足算一項 warn
async function supplyAlerts() {
  const [all, catLow, tagLow, brandLow] = await Promise.all([dbAll('supplies'), getCatLow(), getTagLow(), getBrandLow()]);
  const bad = all.filter(s => supplyStatus(s).some(x => x.lv === 'bad'));
  const warn = all.filter(s => !bad.includes(s) && supplyStatus(s).some(x => x.lv === 'warn'));
  Object.entries(catTotals(all, catLow)).forEach(([k, v]) => { if (v.isLow) warn.push({ id: 'catlow-' + k, name: supplyCat(k).label + '合計', catLow: true }); });
  Object.entries(tagTotals(all, tagLow)).forEach(([k, v]) => { if (v.isLow) warn.push({ id: 'taglow-' + k, name: k + '合計', catLow: true }); });
  Object.entries(brandTotals(all, brandLow)).forEach(([k, v]) => { if (v.isLow) warn.push({ id: 'brandlow-' + k, name: `${v.name.slice(0, -supplyCat(v.cat).label.length - 1)}（${supplyCat(v.cat).label}）合計`, catLow: true }); });
  return { bad, warn };
}

/* ---------- 列表 ---------- */
const badgesHTML = st => st.map(x => `<span class="badge ${x.cls || x.lv}">${x.icon ? icOf(x.icon, 'ic-s') + ' ' : ''}${x.text}</span>`).join('');
const supIcon = s => s.photo ? `<img class="supimg" src="${blobURL(s.photo)}" alt="">` : `<span class="supic" aria-hidden="true">${icOf(s.icon || supplyCat(s.cat).icon)}</span>`;

// 篩選膠囊（v238）：顯示目前選的文字，原生下拉疊在上面（透明），點了照常開系統選單
const fpill = (txt, sel, on) => `<label class="fpill${on ? ' on' : ''}"><span>${esc(txt)}</span>${ic('chev', 'ic-s')}${sel}</label>`;
// v534 庫存卡片的品牌／名稱兩行：品牌後面接貓咪標籤（不是共用才有）、名稱後面接標籤；文字太長用「…」，標籤不換行
function supNameLines(s, catsById) {
  const all = Object.values(catsById || {}), ids = (s.catIds || []).filter(id => catsById?.[id]);
  const ctags = ids.length && ids.length < all.length ? ids.map(id => `<span class="ctag">${avatarHTML(catsById[id], 18)}${esc(catsById[id].name)}</span>`).join('') : '';
  const stags = tagsOf(s).map(t => `<span class="stag">${esc(t)}</span>`).join('');
  const line = (cls, txt, tg) => `<${cls === 'sbrand' ? 'div' : 'b'} class="${cls} sline"><span class="st">${esc(txt)}</span>${tg ? `<span class="stg">${tg}</span>` : ''}</${cls === 'sbrand' ? 'div' : 'b'}>`;
  const brand = (s.brand || '').trim();
  return brand ? line('sbrand', brand, ctags) + line('snm', s.name || '', stags) : line('snm', supName(s), ctags + stags);
}
function stockRow(s, catsById, ttot = {}, btot = {}) {
  const c = supplyCat(s.cat), stock = numOf(s.stock), st = supplyStatus(s).filter(x => x.lv !== 'muted');
  // v171：依標籤提醒、這個標籤合計已到門檻時，卡片上也顯示（原本只在最上方「標籤合計」卡，看物品時看不到）
  if (!isDone(s) && lowByOf(s) === 'tag') remTags(s).forEach(t => { const v = ttot[t]; if (v && v.isLow) st.unshift({ lv: 'warn', icon: 'warn', text: esc(lowMsg(t, v)) }); });
  // v243：依品牌提醒的合計不足也顯示在物品卡片上（不再有另外一列品牌合計）
  const bv = btot[brandOf(s)];
  if (!isDone(s) && lowByOf(s) === 'brand' && bv && bv.isLow) st.unshift({ lv: 'warn', icon: 'warn', text: esc(lowMsg(String(s.brand).trim(), bv)) });
  const forCats = (s.catIds || []).map(id => catsById[id]?.name).filter(Boolean), unit = s.unit || c.unit;
  // v534 使用者要求：標籤放在商品名稱後面、不是共用的品項在品牌後面放貓咪標籤；每一行只能一行，名稱太長用「…」
  const meta = [specTxt(s)].filter(Boolean).map(x => `<span class="mseg">${x}</span>`).join(' · ');   // v489 每一段不從中間斷開
  const nameHTML = supNameLines(s, catsById);
  // v496 使用者選 F2：拿掉「補貨門檻」「共 N 批」「最早過期」；同一天到期的合併一行「2 包 · 效期 日期」，不同效期分開，
  // 那一批開封的包放在它下面一行「• 開封中 1 包 · 剩下 N 天」（同一批剩下天數一樣的合併）。舊資料沒記是哪一批開的，放在最早到期那一批下面。
  // v520 使用者選 A：同一款不同效期，每個效期各一張卡片（資料還是同一筆）。第三行「規格 · 效期」，下面「開封中 N 包 · 剩下 N 天」；
  // 右邊是這一批的數量，「使用 1」用掉這一批、「補貨」照填的效期放進對的那一批。黃色／紅色提醒放在第一張（最早到期那批）。
  const bgs = !isDone(s) && stock != null ? batchGroups(s) : [];
  if (bgs.length) {
    // 過期提醒原本寫「（1 包）」說明是哪一批；每批各一張卡片後不用寫
    st.forEach(x => { if (/過期/.test(x.text)) x.text = x.text.replace(/（[^（）]*）$/, ''); });
    const per = opensByExp(s, bgs.map(g => g[0])), seg = a => a.filter(Boolean).map(x => `<span class="mseg">${x}</span>`).join(' · ');
    // v522 「開封後 N 天內要用完」放在最早開的那一包所在的那一批（可以從任何一張卡片開封，不一定是第一張）；其他提醒放第一張
    const isOpenSt = x => /^開封|^剩下 \d+ 天$|^今天要用完$/.test(x.text), firstOpen = opensOf(s)[0], openKey = firstOpen ? (Object.entries(per).find(([, l]) => l.includes(firstOpen)) || [bgs[0][0]])[0] : bgs[0][0];
    const stOf = (e, i) => st.filter(x => isOpenSt(x) ? e === openKey : i === 0);
    return bgs.map(([e, q], i) => {
      const cnt = new Map(); (per[e] || []).forEach(o => { const t = openDueTxt(s, o); cnt.set(t, (cnt.get(t) || 0) + 1); });
      const opn = [...cnt.entries()].map(([t, n]) => `<div class="muted small opl ${openColorCls()}">${seg([`開封中 ${fmtNum(n)} ${esc(unit)}`, t])}</div>`).join('');
      const m2 = seg([meta, e ? `效期 ${sDate(e)}` : '']);
      return `<div class="sup srow stk scard" data-id="${s.id}" data-exp="${esc(e)}">
    <a class="supmain" href="#/supply/${s.id}/edit">${supIcon(s)}
      <div class="supname">${nameHTML}${m2 ? `<div class="muted small">${m2}</div>` : ''}${opn}
        ${stOf(e, i).length ? `<div class="sbad">${badgesHTML(stOf(e, i))}</div>` : ''}
      </div></a>
    <div class="sqty" aria-label="庫存"><b>${fmtNum(q)}</b><span>${esc(unit)}</span></div>
    <div class="sbtns"><button type="button" data-act="use">使用 1</button><button type="button" class="rs" data-act="restock">補貨</button></div>
  </div>`;
    }).join('');
  }
  const opened = stockBatchLines(s, unit);
  return `<div class="sup srow stk scard ${isDone(s) ? 'done' : ''}" data-id="${s.id}">
    <a class="supmain" href="#/supply/${s.id}/edit">${supIcon(s)}
      <div class="supname">${nameHTML}${meta ? `<div class="muted small">${meta}</div>` : ''}${opened}
        ${st.length ? `<div class="sbad">${badgesHTML(st)}</div>` : ''}
      </div></a>
    ${stock != null ? `<div class="sqty" aria-label="庫存"><b>${fmtNum(stock)}</b><span>${esc(unit)}</span></div>
    <div class="sbtns">${stock > 0 ? `<button type="button" data-act="use">使用 1</button>` : ''}<button type="button" class="rs" data-act="restock">補貨</button></div>` : ''}
  </div>`;
}

// v523 卡片「開封中」那一行的顏色（使用者選整行藍色當預設，庫存頁編輯模式可改）：blue 整行藍色／label 只有「開封中 N 包」藍色／gray 灰色
const openColorCls = () => 'oc-' + ((typeof PREFS !== 'undefined' && PREFS.supPrefs?.openColor) || 'blue');
// 同一個效期合併成一批，依效期排序（沒有效期的放最後）：[[效期, 數量], …]
function batchGroups(s) {
  const m = new Map();
  batchesOf(s).forEach(b => m.set(b.expiry || '', (m.get(b.expiry || '') || 0) + b.qty));
  return [...m.entries()].sort((a, b) => (a[0] || '9').localeCompare(b[0] || '9'));
}
// 開封中的包分到各批：沒記是哪一批（舊資料）或那批已經沒了，算在最早到期那一批
function opensByExp(s, keys = batchGroups(s).map(g => g[0])) {
  const per = {};
  opensOf(s).forEach(o => { const k = keys.includes(o.exp || '') ? o.exp || '' : keys[0] ?? ''; (per[k] = per[k] || []).push(o); });
  Object.values(per).forEach(l => l.sort((a, b) => a.d.localeCompare(b.d)));
  return per;
}
function stockBatchLines(s, unit) {
  const m = new Map();
  batchesOf(s).forEach(b => m.set(b.expiry || '', (m.get(b.expiry || '') || 0) + b.qty));
  const gs = [...m.entries()].sort((a, b) => (a[0] || '9').localeCompare(b[0] || '9')), keys = gs.map(x => x[0]), per = {};
  if (!isDone(s)) opensOf(s).forEach(o => { const k = keys.includes(o.exp) ? o.exp : keys[0] ?? ''; (per[k] = per[k] || []).push(o); });
  const seg = a => a.map(x => `<span class="mseg">${x}</span>`).join(' · ');
  const opensOfKey = (k, sub = true) => { const c = new Map(); (per[k] || []).sort((a, b) => a.d.localeCompare(b.d)).forEach(o => { const t = openDueTxt(s, o); c.set(t, (c.get(t) || 0) + 1); });
    return [...c.entries()].map(([t, n]) => `<div class="muted small opl ${openColorCls()}${sub ? ' bopen' : ''}">${sub ? '<i>•</i>' : ''}${seg([`開封中 ${fmtNum(n)} ${esc(unit)}`, t])}</div>`).join(''); };
  const showBatch = gs.length > 1 || (gs.length === 1 && gs[0][0]);   // 只有一批又沒有效期：不用寫數量（右邊就有）
  if (!gs.length) return opensOfKey('', false);
  return gs.map(([e, q]) => (showBatch ? `<div class="muted small bline">${seg([`${fmtNum(q)} ${esc(unit)}`, e ? `效期 ${sDate(e)}` : '沒有效期'])}</div>` : '') + opensOfKey(e, !!showBatch)).join('');
}
// v352 定期事項卡片標出是哪隻貓（使用者從預覽選 A：名稱後面頭像＋名字小標籤；共用寫灰色「共用」；只有一隻貓時不顯示）
let CARE_CATS = [];
function careTitle(s) {
  const nm = `<b>${esc(s.name)}</b>`;
  if (CARE_CATS.length < 2) return nm;
  const ids = (s.catIds || []).filter(id => CARE_CATS.some(c => c.id === id));
  const tags = !ids.length || ids.length >= CARE_CATS.length ? `<span class="ctag sh">共用</span>`
    : ids.map(id => { const c = CARE_CATS.find(x => x.id === id); return `<span class="ctag">${avatarHTML(c, 18)}${esc(c.name)}</span>`; }).join('');
  return `<div class="ctitle">${nm}${tags}</div>`;
}
// v408 定期事項排版（使用者從預覽選 1）：一張大卡片＋細分隔線，和物品庫存同一個風格。
// 每一項：第一列 圖示｜名稱＋貓咪、「每 N 天 · 下次 12/15」｜剩餘天數（左邊細線）；第二列 進度條（從文字下方開始）｜已完成
const careMD = d => !d ? '' : (typeof PREFS !== 'undefined' && PREFS.careView?.fullDate) || !noYr(d) ? d.replace(/-/g, '/') : d.slice(5).replace('-', '/');   // v493 右上角設定可改成一律完整日期（預設今年只寫月日）   // v484 不是今年才加年份
function careRow(s) {
  const cv = typeof PREFS !== 'undefined' ? PREFS.careView : { prog: true, last: false, next: true, days: true };
  const st = supplyStatus(s), off = careOff(s), ct = careTimes(s) && !off ? careToday(s) : null;
  let lv = '', sub, right = '', pct = null, last = '', btn;
  if (off || ct) {
    lv = off ? '' : st.some(x => x.lv === 'bad') ? 'bad' : st.some(x => x.lv === 'warn') ? 'warn' : '';
    sub = off ? (careEnded(s) ? `${sDate(s.endDate)} 結束` : '已暫停，不會提醒') : `每天 ${ct.times.length} 次 · ${ct.next ? '下一次 ' + ct.next : '今天都完成了'}`;
    right = off ? `<small>${careEnded(s) ? '已結束' : '已暫停'}</small>` : `<small>今天</small><b>${ct.done}<em>/${ct.times.length}</em></b>`;
    if (ct) pct = Math.min(1, ct.done / ct.times.length) * 100;
    btn = careEnded(s) ? '' : off ? `<button type="button" class="cdbtn" data-act="resume">恢復提醒</button>` : `<button type="button" class="cdbtn ${lv ? 'due' : ''}" data-act="done">已完成</button>`;
  } else {
    const nx = nextCycle(s), d = nx ? daysBetween(today(), nx) : null, cyc = +s.cycleDays || 0;
    lv = d == null ? '' : d < 0 ? 'bad' : d <= 3 ? 'warn' : '';
    sub = [`每 ${fmtNum(s.cycleDays)} 天`, nx && cv.next ? `下次 ${careMD(nx)}` : '', s.endDate ? `到 ${careMD(s.endDate)}` : ''].filter(Boolean).join(' · ');
    if (d != null) right = d < 0 ? `<small>超過</small><b>${-d}<em>天</em></b>` : `<small>剩餘</small><b>${d}<em>天</em></b>`;
    if (cyc) pct = Math.min(100, Math.max(0, daysBetween(s.lastDone || s.date || today(), today())) / cyc * 100);
    if (cv.last && s.lastDone) last = `上次 ${sDate(s.lastDone)}${s.lastUsed ? ` · 用了 ${esc(s.lastUsed.name)} ${fmtNum(s.lastUsed.qty)}${s.lastUsed.unit ? ' ' + esc(s.lastUsed.unit) : ''}` : ''}`;
    btn = `<button type="button" class="cdbtn ${lv ? 'due' : ''}" data-act="done">已完成</button>`;
  }
  const other = st.filter(x => x.icon !== 'cycle' && !off);
  const showDays = right && (cv.days || off || ct);
  return `<div class="sup care crow ${lv} ${off ? 'off' : ''}" data-id="${s.id}">
    <a class="crg ${showDays || btn ? '' : 'nodays'}" href="#/supply/${s.id}/edit">${supIcon(s)}
      <div class="crt">${careTitle(s)}<div class="crsub">${esc(sub)}</div>${last ? `<div class="crsub">${last}</div>` : ''}${other.length ? `<div class="sbad">${badgesHTML(other)}</div>` : ''}${pct != null && cv.prog ? `<div class="cprog2"><i style="width:${pct.toFixed(0)}%"></i></div>` : ''}</div>
      ${showDays || btn ? `<span class="crdays">${showDays ? right : ''}${btn || ''}</span>` : ''}</a>
  </div>`;
}
const careGroup = (title, list) => `<div class="card caregrp"><div class="cghd"><b>${title}</b><span>共 ${list.length} 項</span></div>${list.map(careRow).join('')}</div>`;

async function viewSupplies(q) {
  const [all, cats, catLow, tagLow, brandLow] = await Promise.all([dbAll('supplies'), dbAll('cats'), getCatLow(), getTagLow(), getBrandLow()]);
  const catsById = Object.fromEntries(cats.map(c => [c.id, c]));
  CARE_CATS = sortCats(cats);
  const tab = q.get('tab') === 'care' ? 'care' : 'stock', forCat = q.get('cat') || '', forKind = q.get('k') || '', forBrand = q.get('b') || '', forTag = q.get('tg') || '', forSt = ['low', 'exp', 'open', 'done'].includes(q.get('f')) ? q.get('f') : (q.get('done') === '1' ? 'done' : ''), showDone = forSt === 'done';   // v557 已用完改成狀態選單的一項（使用者：只在選擇時出現），舊網址 done=1 當成已用完
  const url = ch => '#/supplies?' + new URLSearchParams(Object.entries({ tab, cat: forCat, k: forKind, b: forBrand, tg: forTag, f: forSt, ...ch }).filter(([, v]) => v && v !== 'stock')).toString();
  const mine = s => !forCat || (s.catIds || []).includes(forCat);   // v470 選了某隻貓時只列那隻貓的事項，不列共用的（使用者選 1）
  const stockAll = all.filter(s => !isCare(s)), careAll = all.filter(isCare);
  const totals = catTotals(all, catLow);
  const ttot = tagTotals(all, tagLow), btot = brandTotals(all, brandLow);
  const nStock = stockAll.filter(needsAttn).length + [totals, ttot, btot].reduce((n, o) => n + Object.values(o).filter(v => v.isLow).length, 0);
  const nCare = careAll.filter(needsAttn).length;
  const year = today().slice(0, 4);
  const totalSpent = all.filter(s => (s.date || '').startsWith(year)).reduce((t, s) => t + (numOf(s.price) || 0), 0)
    + all.flatMap(s => s.buys || []).filter(b => (b.date || b.at || '').startsWith(year)).reduce((t, b) => t + (numOf(b.price) || 0), 0);

  // v477 庫存、提醒各是底部選單的一頁，不再有上方的「物品庫存｜定期事項」分頁切換
  let h = '';
  // 物品庫存依類別篩選（v161，網址 k）；定期事項依貓咪篩選
  const kinds = SUPPLY_CATS.map(c => [c, stockAll.filter(s => catKeyOf(s) === c.k && (showDone || !isDone(s))).length]).filter(([, n]) => n);
  // 品牌（v162，網址 b＝品牌小寫，'-'＝沒填品牌）：選了類別時只列這一類有的品牌
  const brandKeyOf = s => normName(s.brand) || '-';
  const okBrand = s => !forBrand || brandKeyOf(s) === forBrand;
  const okTag = s => !forTag || tagsOf(s).includes(forTag);   // v566 標籤篩選（網址 tg，使用者選 C）
  // v369 狀態篩選（網址 f）：需補貨＝已用完、單品／類別／標籤／品牌合計到門檻；快過期＝有效期限或開封效期快到或已過
  const isLowS = s => isDone(s) || supplyStatus(s).some(x => x.icon === 'warn') || lowByOf(s) === 'cat' && totals[catKeyOf(s)]?.isLow
    || lowByOf(s) === 'tag' && remTags(s).some(t => ttot[t]?.isLow) || lowByOf(s) === 'brand' && btot[brandOf(s)]?.isLow;
  const isExpS = s => supplyStatus(s).some(x => x.icon === 'clock' || x.icon === 'alert');
  const okSt = s => !forSt || (forSt === 'done' ? isDone(s) : forSt === 'low' ? isLowS(s) : forSt === 'open' ? !!s.openedAt && !isDone(s) : isExpS(s));
  const bmap = new Map();
  stockAll.filter(s => (!forKind || catKeyOf(s) === forKind) && (showDone || !isDone(s))).forEach(s => {
    const k = brandKeyOf(s), b = bmap.get(k) || { n: 0, name: k === '-' ? '未填品牌' : String(s.brand).trim() }; b.n++; if (k !== '-' && b.name === b.name.toLowerCase() && String(s.brand).trim() !== b.name) b.name = String(s.brand).trim(); bmap.set(k, b);
  });
  if (forBrand && !bmap.has(forBrand)) bmap.set(forBrand, { n: 0, name: forBrand === '-' ? '未填品牌' : (stockAll.find(s => brandKeyOf(s) === forBrand)?.brand || forBrand) });
  const tmap = new Map();
  stockAll.filter(s => (!forKind || catKeyOf(s) === forKind) && (showDone || !isDone(s))).forEach(s => tagsOf(s).forEach(t => tmap.set(t, (tmap.get(t) || 0) + 1)));
  if (forTag && !tmap.has(forTag)) tmap.set(forTag, 0);
  const tagList = [...tmap.entries()].sort((a, b) => a[0].localeCompare(b[0], 'zh-Hant'));
  const brands = [...bmap.entries()].sort((a, b) => (a[0] === '-') - (b[0] === '-') || a[1].name.localeCompare(b[1].name, 'zh-Hant'));
  // v528 使用者要求：狀態選單只列有資料的狀態（目前選的一定保留）；「全部」改「全部狀態」，和全部類別、全部品牌一致
  const stOpts = [['low', '需補貨', isLowS], ['exp', '快過期', isExpS], ['open', '已開封', s => !!s.openedAt && !isDone(s)], ['done', '已用完', isDone]].filter(([k, , f]) => k === forSt || stockAll.some(s => (k === 'done' || !isDone(s)) && f(s)));
  if (tab === 'stock' && stockAll.length) h += `<div class="filters supfilt sup4" style="--fn:${2 + (tagList.length ? 1 : 0) + (stOpts.length ? 1 : 0)}">${fpill(kinds.find(([c]) => c.k === forKind)?.[0].label || '全部類別', `<select id="forKind" aria-label="類別"><option value="">全部類別</option>${kinds.map(([c, n]) => `<option value="${c.k}" ${c.k === forKind ? 'selected' : ''}>${esc(c.label)}（${n}）</option>`).join('')}</select>`, !!forKind)}
    ${fpill(bmap.get(forBrand)?.name || '全部品牌', `<select id="forBrand" aria-label="品牌"><option value="">全部品牌</option>${brands.map(([k, b]) => `<option value="${esc(k)}" ${k === forBrand ? 'selected' : ''}>${esc(b.name)}（${b.n}）</option>`).join('')}</select>`, !!forBrand)}
    ${tagList.length ? fpill(forTag || '全部標籤', `<select id="forTag" aria-label="標籤"><option value="">全部標籤</option>${tagList.map(([t, n]) => `<option value="${esc(t)}" ${t === forTag ? 'selected' : ''}>${esc(t)}（${n}）</option>`).join('')}</select>`, !!forTag) : ''}
    ${stOpts.length ? fpill(stOpts.find(x => x[0] === forSt)?.[1] || '全部狀態', `<select id="forSt" aria-label="狀態"><option value="">全部狀態</option>${stOpts.map(([k, l]) => `<option value="${k}" ${k === forSt ? 'selected' : ''}>${l}</option>`).join('')}</select>`, !!forSt).replace('class="fpill', 'class="fpill fright') : ''}</div>`;
  if (tab === 'care' && cats.length > 1 && careAll.length) h += `<div class="filters supfilt">${fpill(cats.find(c => c.id === forCat)?.name || '全部貓咪', `<select id="forCat"><option value="">全部貓咪</option>${cats.map(c => `<option value="${c.id}" ${c.id === forCat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>`, !!forCat)}</div>`;

  if (tab === 'stock') {
    // v173：不再顯示最上方的「標籤合計」卡（使用者要求只顯示各類別）；標籤合計不足時，物品卡片上有警告（v171）
    let groups = SUPPLY_CATS.filter(c => !forKind || c.k === forKind).map(c => {
      const items = stockAll.filter(s => catKeyOf(s) === c.k && okBrand(s) && okTag(s) && okSt(s) && !isDone(s));   // v372 已用完的另外放最下面「已用完」一組
      const t = totals[c.k];
      // 這一類依品牌提醒的合計（v152）
      const bl = Object.values(btot).filter(b => b.cat === c.k && (!forBrand || b.key === brandKey(c.k, forBrand))).sort((a, b) => (b.isLow - a.isLow) || a.name.localeCompare(b.name, 'zh-Hant'));
      if (!items.length && (forBrand || forTag || forSt || !(t && t.isLow) && !bl.some(b => b.isLow))) return '';
      const so = typeof PREFS !== 'undefined' ? PREFS.supPrefs.sort : 'status', byName = (a, b) => supName(a).localeCompare(supName(b), 'zh-Hant');
      items.sort(so === 'name' ? byName : so === 'expiry' ? (a, b) => (a.expiry || '9999').localeCompare(b.expiry || '9999') || byName(a, b)
        : so === 'stock' ? (a, b) => (numOf(a.stock) ?? 1e9) - (numOf(b.stock) ?? 1e9) || byName(a, b) : (a, b) => worstLv(a) - worstLv(b) || byName(a, b));
      // v238 類別名稱放進卡片第一列（使用者選 D）；v187：類別標題一律只寫「共 N 項」（使用者指定，不再寫合計包數與門檻；不足時下方黃色警告照常）
      // v523 使用者選 PW：同一類單位都一樣時寫總數量「共 N 包」，單位不一樣（或有沒記數量的）才寫「共 N 項」
      const us = new Set(items.map(s => s.unit || c.unit)), allNum = items.every(s => numOf(s.stock) != null);
      const head = !items.length ? '' : us.size === 1 && allNum ? `共 ${fmtNum(items.reduce((n, s) => n + numOf(s.stock), 0))} ${[...us][0]}` : `共 ${items.length} 項`;  // v243：都用完時不寫「共 0 項」
      // v243：拿掉品牌合計列（看起來像另一個分類、數字和類別重複）；品牌合計不足時顯示在該品牌的物品卡片上，那個品牌沒有顯示中的物品（都用完了）才放在類別名稱後面
      const bHead = bl.filter(b => b.isLow && !items.some(s => !isDone(s) && lowByOf(s) === 'brand' && brandOf(s) === b.key)).map(b => `<span class="sgwarn">${lowBadge(b.name.slice(0, -c.label.length - 1), b)}</span>`).join('');
      // v252：類別名稱回到卡片外（「飼料（共 6 項）」），每個物品各自一張卡片（使用者給的目標圖）
      // v254：改回每一類一大張卡片（使用者要求），字型、字重沿用 v252
      return `<div class="card slist sgcard sgrp"><div class="sghd"><span class="sgl"><span class="sgname">${esc(c.label)}</span>${t && t.isLow ? `<span class="sgwarn">${lowBadge(c.label, t)}</span>` : ''}${bHead}</span>${head ? `<span class="sgcnt">${head}</span>` : ''}</div>
        ${items.map(s => stockRow(s, catsById, ttot, btot)).join('') || `<div class="muted small" style="padding:12px 0">目前沒有庫存</div>`}</div>`;
    }).join('');
    // v372 已用完的物品歸成另外一組（使用者要求），放在各類別後面；依類別順序、名稱排列
    const doneList = stockAll.filter(s => isDone(s) && (!forKind || catKeyOf(s) === forKind) && okBrand(s) && okTag(s) && forSt === 'done')
      .sort((a, b) => SUPPLY_CATS.findIndex(c => c.k === catKeyOf(a)) - SUPPLY_CATS.findIndex(c => c.k === catKeyOf(b)) || supName(a).localeCompare(supName(b), 'zh-Hant'));
    if (doneList.length) groups += `<div class="card slist sgcard sgrp sgdone"><div class="sghd"><span class="sgl"><span class="sgname">已用完</span></span><span class="sgcnt">共 ${doneList.length} 項</span></div>
        ${doneList.map(s => stockRow(s, catsById, ttot, btot)).join('')}</div>`;
    h += groups || `<div class="empty"><div class="big">${ic('box')}</div>${stockAll.length ? '沒有符合的紀錄' : '還沒有紀錄'}</div>`;
    if (totalSpent) h += `<p class="muted small" style="text-align:center">${year} 年已記錄的花費：$${fmtNum(totalSpent)}</p>`;
    // v463 編輯類別、編輯名稱搬到右上角設定按鈕的編輯模式
    h += `<a class="fab" href="#/supply/new${forKind && SUPPLY_CATS.some(c => c.k === forKind) ? `?c=${encodeURIComponent(forKind)}` : ''}">＋ 新增品項</a>`;   // v561 選了類別時新增就預設那一類（使用者要求）
  } else {
    const all2 = careAll.filter(mine).sort((a, b) => (nextCycle(a) || (a.paused ? '9998' : '9999')).localeCompare(nextCycle(b) || (b.paused ? '9998' : '9999')) || a.name.localeCompare(b.name, 'zh-Hant'));
    const list = all2.filter(x => !careEnded(x)), ended = all2.filter(careEnded);
    h += list.length ? careGroup('定期事項', list) + (ended.length ? `<details class="cended"><summary class="muted small">已結束（${ended.length}）</summary>${careGroup('已結束', ended)}</details>` : '') : ended.length ? `<details class="cended" open><summary class="muted small">已結束（${ended.length}）</summary>${careGroup('已結束', ended)}</details>` : forCat && careAll.length ? `<div class="empty"><div class="big">${ic('cycle')}</div>沒有符合的紀錄</div>` : `<div class="empty"><div class="big">${ic('cycle')}</div>還沒有紀錄</div>`;
    h += `<a class="fab" href="#/supply/new?t=care${forCat && cats.some(c => c.id === forCat) ? `&cat=${encodeURIComponent(forCat)}` : ''}">＋ 新增事項</a>`;   // 選了貓咪時新增事項預設那隻貓
  }
  render(h, { title: tab === 'care' ? '提醒' : '庫存', em: true });

  $$('.suptabs [data-tab]').forEach(b => b.onclick = () => navReplace(url({ tab: b.dataset.tab })));
  $('#forCat') && ($('#forCat').onchange = e => navReplace(url({ cat: e.target.value })));
  $('#forKind') && ($('#forKind').onchange = e => navReplace(url({ k: e.target.value })));
  $('#forBrand') && ($('#forBrand').onchange = e => navReplace(url({ b: e.target.value })));
  $('#forTag') && ($('#forTag').onchange = e => navReplace(url({ tg: e.target.value })));
  $('#forSt') && ($('#forSt').onchange = e => navReplace(url({ f: e.target.value })));
  // v534 使用者選 C：長按庫存卡片跳出「複製／編輯／刪除」
  $$('.srow.stk.scard').forEach(card => onLongPress(card, async () => {
    const s = await dbGet('supplies', card.dataset.id); if (!s) return;
    const k = await openCtxMenu(card, [{ k: 'copy', label: '複製', icon: 'copy' }, { k: 'edit', label: '編輯', icon: 'pencil' }, { k: 'del', label: '刪除', icon: 'trash', danger: true }]);
    if (k === 'copy') location.hash = `#/supply/new?copy=${s.id}`;
    else if (k === 'edit') location.hash = `#/supply/${s.id}/edit`;
    else if (k === 'del' && await askConfirm(`刪除「${supName(s)}」？\n${TRASH_NOTE}`, { ok: '刪除', danger: true })) { await deleteSupply(s.id); toast(TRASH_TOAST); viewSupplies(q); }
  }));
  $$('.sup [data-act]').forEach(b => b.onclick = async ev => {
    ev.preventDefault(); ev.stopPropagation();
    const card = b.closest('.sup'), id = card.dataset.id, s = await dbGet('supplies', id), act = b.dataset.act, bexp = card.dataset.exp;   // v520 有 data-exp＝這張卡片是哪一批
    if (act === 'done') return openCareDone(s, () => viewSupplies(q));
    if (act === 'resume') { delete s.paused; await dbPut('supplies', s); toast(`已恢復提醒，下次 ${sDate(nextCycle(s))}`); return viewSupplies(q); }
    if (act === 'restock') return openRestock(s, () => viewSupplies(q));
    if (act === 'use' && (canOpenCat(s.cat) || s.openedAt)) return openUseSheet(s, () => viewSupplies(q), { catLow, tagLow, brandLow }, bexp);
    if (act === 'use') {   // 不記開封的類別：直接扣 1
      if (!(numOf(s.stock) > 0)) return toast('已經沒有庫存了');
      const parts = takeParts(s, 1, bexp ?? null), unit = s.unit || supplyCat(s.cat).unit;
      addMove(s, { kind: 'use', qty: -1, parts });
      await dbPut('supplies', s);
      toast(s.stock > 0 ? `已使用 1 ${unit}，還剩 ${fmtNum(s.stock)}` : `${supName(s)} 已用完`);
      await lowToast(s, { catLow, tagLow, brandLow });
      const y = window.scrollY; await viewSupplies(q); window.scrollTo(0, y); return;
    }
    if (act === 'open') { const list = opensOf(s), o = { id: uid(), d: today(), exp: nextOpenExp(s, list) }; addMove(s, { kind: 'open', qty: 0, oid: o.id }); setOpens(s, [...list, o]); toast('已記錄開封日期'); }
    await dbPut('supplies', s);
    const y = window.scrollY; await viewSupplies(q); window.scrollTo(0, y);
  });
}

/* v217 日曆點一筆物品異動：看內容、刪除記錯的（庫存改回去） */
function openMoveSheet(s, m, after) {
  const unit = s.unit || supplyCat(s.cat).unit;
  const ops = opensOf(s);
  const undoTxt = m.kind === 'open' ? ((m.oid ? ops.some(o => o.id === m.oid) : ops.some(o => o.d === m.date)) ? '刪除後，這一包會改回沒開封。' : '這一包已經不是開封中，只刪除這筆紀錄。')
    : m.qty < 0 ? `刪除後，庫存會加回 ${fmtNum(-m.qty)} ${unit}${m.open && (m.oid ? !ops.some(o => o.id === m.oid) : !ops.length) ? '，並改回開封中' : ''}`
    : m.qty > 0 ? `刪除後，庫存會扣回 ${fmtNum(m.qty)} ${unit}` : '刪除後，各批效期會改回原本的';
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<div class="sheet rstock" role="dialog" aria-label="庫存異動"><div class="grab"></div>
    <h2 style="margin:0 0 4px">${esc(supName(s))}</h2>
    <p style="margin:0 0 4px"><b>${esc(moveTxt(m, unit))}</b></p>
    <p class="muted small" style="margin:0 0 8px">${sDate(m.date)}${m.time ? ' ' + esc(m.time) : ''} · 目前 ${fmtNum(numOf(s.stock) || 0)} ${esc(unit)}</p>
    <p class="muted small" style="margin:0 0 10px">${esc(undoTxt)}</p>
    ${delBtnHTML('刪除這筆紀錄', 'data-a="del"', 'margin-top:10px')}
    ${cbarHTML('', { cancel: '關閉', okEl: `<a class="btn tint" href="#/supply/${s.id}/edit">編輯品項</a>` })}
  </div>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', async e => {
    if (e.target === ov || e.target.closest('[data-a=cancel]')) return close();
    if (!e.target.closest('[data-a=del]')) return;
    if (!await askConfirm(`刪除「${moveTxt(m, unit)}」這筆紀錄？${undoTxt}`, { ok: '刪除', danger: true })) return;
    const cur = await dbGet('supplies', s.id), mm = (cur?.moves || []).find(z => z.id === m.id);
    if (!mm) return close();
    undoMove(cur, mm);
    await dbPut('supplies', cur);
    toast('已刪除'); close();
    if (after) { const y = window.scrollY; await after(); window.scrollTo(0, y); }
  });
}

/* v217「用掉 1」先問：開封了（記開封日期，數量不變）還是用完了（數量 −1）。
   有開封日期時，用完的是開封的那一份：從開封時那批扣、清除開封日期，還有剩再問要不要開下一個（v192）。 */
function openUseSheet(s, after, lows = {}, bexp) {
  // v520 從某一批的卡片按「使用 1」（bexp＝那批效期）：只列這一批開封中的包，開封／用完都算這一批
  const one = bexp != null && batchGroups(s).some(g => g[0] === bexp);
  if (!one) bexp = undefined;
  const unit = s.unit || supplyCat(s.cat).unit, ops = one ? opensByExp(s)[bexp] || [] : opensOf(s), opened = ops.length > 0;
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  const n0 = one ? batchGroups(s).find(g => g[0] === bexp)[1] : numOf(s.stock) || 0, n1 = Math.max(0, n0 - 1), brand = (s.brand || '').trim(), full = opened && ops.length >= n0;
  const meta = [specTxt(s), one && bexp ? `效期 ${sDate(bexp)}` : '', opened ? `開封中 ${ops.length} ${unit}` : ''].filter(Boolean).join(' · ');
  const usev = `<span class="usv">${fmtNum(n0)} → <b>${fmtNum(n1)}</b> ${esc(unit)}</span>`;
  // v494 開封可以有好幾筆（使用者選 A）：每一包開封各一個「用完：11/22 開的」，下面寫備註和剩下幾天；備註記在新開的那一包
  // v376 重新設計：上方物品資訊＋目前數量，日期一列，兩個選項像 iPhone 清單（圖示、說明、數量變化）
  ov.innerHTML = `<form class="sheet rstock usesheet shgray" role="dialog" aria-label="使用 1"><div class="grab"></div>
    <div class="ushd">${supIcon(s)}
      <div class="usnm">${brand ? `<div class="sbrand">${esc(brand)}</div>` : ''}<b>${esc(brand ? (s.name || '') : supName(s))}</b>${meta ? `<div class="muted small">${esc(meta)}</div>` : ''}</div>
      <div class="sqty"><b>${fmtNum(n0)}</b><span>${esc(unit)}</span></div>
    </div>
    <div class="uslist"><label class="usdate usd1"><span>日期</span><input type="date" name="d" value="${today()}" required><button type="button" class="xclr" tabindex="-1">清除</button></label>
      <label class="usdate"><span>備註</span><input name="note" autocomplete="off" aria-label="備註"></label></div>
    <div class="ushint">這次是</div>
    <div class="uslist usechoice">
      <button type="button" data-a="open" ${full ? 'data-full="1"' : ''}><span class="usic">${ic('opened')}</span><span class="ust"><b>${opened ? '開封新品' : '開封了'}</b><small>${full ? '沒有還沒開的了' : opened ? '再開一包，開著的保留' : '記錄開封日期'}</small></span><span class="usv">數量不變</span></button>
      ${opened ? ops.map(o => `<button type="button" data-a="use" data-oid="${esc(o.id)}"><span class="usic">${ic('check')}</span><span class="ust"><b>用完：${o.d === today() ? '今天' : openMD(o.d) + ' '}開的</b><small>${o.note ? esc(o.note) + ' · ' : ''}${openLeftTxt(s, o)}</small></span>${usev}</button>`).join('')
        : `<button type="button" data-a="use"><span class="usic">${ic('check')}</span><span class="ust"><b>已用完</b><small>用掉 1 ${esc(unit)}</small></span>${usev}</button>`}
    </div>
    ${cbarHTML(null)}
  </form>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const f = ov.querySelector('form'), el = n => f.elements.namedItem(n), close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  const sync = () => { $$('.dclr', f).forEach(b => { b.hidden = !el(b.dataset.clr).value; }); $$('.usechoice button', f).forEach(b => { b.disabled = !el('d').value || !!b.dataset.full; }); };
  $$('.dclr', f).forEach(b => b.onclick = () => { el(b.dataset.clr).value = ''; sync(); });
  f.addEventListener('input', sync); f.addEventListener('change', sync); sync();
  f.onsubmit = e => e.preventDefault();
  let busy = false;
  ov.addEventListener('click', async e => {
    if (e.target === ov || e.target.closest('[data-a=cancel]')) return close();
    const b = e.target.closest('[data-a=open], [data-a=use]');
    if (!b || busy) return;
    const d = el('d').value; if (!d) return;
    busy = true;
    const cur = await dbGet('supplies', s.id);
    if (!cur) return close();
    const list = opensOf(cur), note = el('note').value.trim(), o = b.dataset.oid ? list.find(x => x.id === b.dataset.oid) : null;
    let askNext = false;
    if (b.dataset.a === 'open') {
      const bq = one ? batchGroups(cur).find(g => g[0] === bexp)?.[1] || 0 : numOf(cur.stock) || 0, bo = one ? opensByExp(cur)[bexp] || [] : list;
      if (bo.length >= bq) { busy = false; return toast('沒有還沒開的了'); }
      const n = { id: uid(), d, note, exp: one ? bexp : nextOpenExp(cur, list) };
      addMove(cur, { kind: 'open', date: d, qty: 0, oid: n.id });
      setOpens(cur, [...list, n]);
      await dbPut('supplies', cur); toast(`已記錄開封日期 ${sDate(d)}`);
    } else {
      if (!(numOf(cur.stock) > 0)) { busy = false; return toast('已經沒有庫存了'); }
      const parts = takeParts(cur, 1, o ? (o.exp ?? null) : one ? bexp : null);
      addMove(cur, { kind: 'use', date: d, qty: -1, parts, ...(note ? { note } : {}), ...(o ? { open: o.d, openExp: o.exp, openNote: o.note, oid: o.id } : {}) });
      if (o) setOpens(cur, list.filter(x => x !== o));
      askNext = !!o && cur.stock > 0 && !opensOf(cur).length;   // 開著的都用完了才問要不要開下一包
      await dbPut('supplies', cur);
      if (!askNext) toast(cur.stock > 0 ? `已使用 1 ${unit}，還剩 ${fmtNum(cur.stock)}` : `${supName(cur)} 已用完`);
      await lowToast(cur, lows);
    }
    close();
    if (after) { const y = window.scrollY; await after(); window.scrollTo(0, y); }
    if (askNext) openNextOpen(cur, after);
  });
}
// 用掉之後合計不足的提示（類別、標籤、品牌）
async function lowToast(s, { catLow, tagLow, brandLow } = {}) {
  const all = await dbAll('supplies');
  {   // v583 任何提醒方式的品項用掉都會讓類別合計變少（v588 這個品項自己用完時也要提醒、類別用 catKeyOf）
    const t = catTotals(all, catLow || await getCatLow())[catKeyOf(s)];
    if (t && t.isLow) toast(`${supplyCat(s.cat).label}合計剩 ${fmtNum(t.total)}${t.unit ? ' ' + t.unit : ''}，該補貨`);
  }
  if (remTags(s).length) {
    const tt = tagTotals(all, tagLow || await getTagLow()), lows = remTags(s).filter(k => tt[k]?.isLow);
    if (lows.length) toast(lows.map(k => lowMsg(k, tt[k])).join('；'));
  }
  if (brandOf(s)) {
    const t = brandTotals(all, brandLow || await getBrandLow())[brandOf(s)];
    if (t && t.isLow) toast(lowMsg(t.name, t));
  }
}

/* v192 用掉開封的那一份後：問要不要開封下一個（記開封日期） */
function openNextOpen(s, after) {
  const unit = s.unit || supplyCat(s.cat).unit;
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<form class="sheet rstock" role="dialog" aria-label="開封下一個"><div class="grab"></div>
    <h2 style="margin:0 0 4px">開封下一個？</h2>
    <p class="muted small" style="margin:0 0 8px">開封的那一份已用完，還剩 ${fmtNum(s.stock)} ${esc(unit)}</p>
    ${dateRow('開封日期', 'openedAt', today(), '', true)}
    ${cbarHTML('記錄開封')}
  </form>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const f = ov.querySelector('form'), el = n => f.elements.namedItem(n), close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  const sync = () => { $$('.dclr', f).forEach(b => { b.hidden = true; }); f.querySelector('.cbar .primary').disabled = !el('openedAt').value; };   // v484 必填日期不給清除（保留位置）
  // v495 必填日期：清除照樣顯示，按了沒反應（不接清除）
  f.addEventListener('input', sync); f.addEventListener('change', sync); sync();
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-a=cancel]')) close(); });
  f.onsubmit = async e => {
    e.preventDefault();
    const d = el('openedAt').value; if (!d) return;
    if (f._busy) return; f._busy = true;   // v588 連按兩次只算一次
    const cur = await dbGet('supplies', s.id);
    if (!cur) return close();
    const list = opensOf(cur), n = { id: uid(), d, exp: nextOpenExp(cur, list) };
    addMove(cur, { kind: 'open', date: d, qty: 0, oid: n.id });
    setOpens(cur, [...list, n]);
    await dbPut('supplies', cur);
    toast('已記錄開封日期');
    close();
    if (after) { const y = window.scrollY; await after(); window.scrollTo(0, y); }
  };
}

/* ---------- 定期照護按「已完成」：記日期，順便從庫存扣掉這次用的（例如換砂用了哪一款貓砂） ---------- */
async function openCareDone(s, after) {
  const [all, catLow, cats0] = await Promise.all([dbAll('supplies'), getCatLow(), dbAll('cats')]);
  const cats = sortCats(cats0), recSel = new Set(cats.filter(c => careFor(s, c.id)).map(c => c.id));
  const recType = careIsDrop(s) ? 'deworm' : careIsMed(s) ? 'med' : 'custom';
  // 完成時才選這次用了哪一類、哪一款（v111）；預設上次選的類別（useCat，舊資料或常用項目預設的也算）
  const stockOf = k => all.filter(x => catKeyOf(x) === k && !isCare(x) && numOf(x.stock) > 0).sort((a, b) => supName(a).localeCompare(supName(b), 'zh-Hant'));
  const ucats = SUPPLY_CATS.filter(c => stockOf(c.k).length);
  const lastX = s.lastUsed && all.find(x => x.id === s.lastUsed.id);
  let ck = [s.useCat, lastX?.cat].find(k => k && ucats.some(c => c.k === k)) || '', qty = {};
  // 預先選：上次用的那一款（還有庫存）＞這類只有一款有庫存＞都不選
  const preset = () => {
    qty = {};
    if (!ck) return;
    const pool = stockOf(ck), last = s.lastUsed && pool.find(x => x.id === s.lastUsed.id), pre = last || (pool.length === 1 ? pool[0] : null);
    if (pre) qty[pre.id] = Math.min(numOf(last ? s.lastUsed.qty : s.useQty) || 1, numOf(pre.stock));
  };
  preset();
  const own = numOf(s.stock);
  // v494 重新設計（使用者從 pv=cdone 選 A2）：拿掉「下次」；貓咪、用品分類兩個下拉放同一行；這一類有庫存的品項全部列出來用勾選，
  // 每個品項一張白色卡片：勾了下面出現「效期框（好幾批才能換）｜− N ＋｜單位」；預設扣效期最短的那一批
  const bsel = {};   // 每個品項扣哪一批（效期），預設最早
  const recInit = !recSel.size ? 'none' : recSel.size === 1 && cats.length > 1 ? [...recSel][0] : '';
  const recOpts = cats.length > 1 ? [['', '全部貓咪'], ...cats.map(c => [c.id, c.name]), ['none', '不記到紀錄']] : cats.length ? [[cats[0].id, cats[0].name], ['none', '不記到紀錄']] : [];
  const pill = (id, opts, val, label) => `<div class="xrow arow"><span>${label}</span><select id="${id}" aria-label="${label}">${opts.map(([k, l]) => `<option value="${esc(k)}" ${k === val ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<form class="sheet cdone cd2 shgray" role="dialog" aria-label="${esc(s.name)}完成"><div class="grab"></div>
    <h2 style="margin:0 0 4px">${esc(s.name)} · 完成</h2>
    ${careTimes(s) ? `<p class="muted small" style="margin:0 0 12px">今天已完成 ${careDoneOn(s, today())} / ${careTimes(s).length} 次</p>` : ''}
    <div class="card shcard"><div class="xrow xdate"><span>日期</span><input type="date" name="date" value="${today()}" max="${today()}" required aria-label="日期"><button type="button" class="xclr" tabindex="-1">清除</button></div>
    ${recOpts.length ? pill('cdrec', recOpts, cats.length > 1 ? recInit : (recSel.size ? cats[0].id : 'none'), '記到') : ''}${ucats.length ? pill('cduc', [['', '不扣除庫存'], ...ucats.map(c => [c.k, c.label])], ck, '扣除庫存') : ''}
    <div class="xrow arow"><span>備註</span><input name="note" autocomplete="off" aria-label="備註"></div></div>
    <div id="usebox"></div><div class="muted small" id="usehint"></div>
    ${own != null && own > 0 ? `<label class="check" style="margin-top:12px"><input type="checkbox" name="own" checked> 使用一份備品（目前 ${fmtNum(own)} ${esc(s.unit || '')}）</label>` : ''}
    ${cbarHTML()}
  </form>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const f = ov.querySelector('form'), close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  const pillTxt = () => {};   // v579 改成一般下拉（名稱｜下拉），不用再改膠囊文字
  const rs = $('#cdrec', ov);
  if (rs) rs.onchange = () => { recSel.clear(); if (rs.value === '') cats.forEach(c => recSel.add(c.id)); else if (rs.value !== 'none') recSel.add(rs.value); pillTxt(rs); };
  const sync = () => {
    const hint = $('#usehint', ov);
    if (!hint || !ucats.length) return;
    if (!ck) { hint.textContent = ''; return; }
    const uc = supplyCat(ck), used = Object.values(qty).reduce((t, v) => t + v, 0);
    const t = catTotals(all.map(x => { if (!qty[x.id]) return x; const y = { ...x }; useStock(y, qty[x.id]); return y; }), catLow)[ck];
    hint.textContent = !used ? '沒有勾選，不扣除庫存'
      : t && !t.mixed ? `共扣除 ${fmtNum(used)} ${t.unit}，扣除後${uc.label}合計剩 ${fmtNum(t.total)} ${t.unit}${t.isLow ? '，會提醒補貨' : ''}` : `共扣除 ${fmtNum(used)}${(us => us.size === 1 ? ' ' + [...us][0] : '')(new Set(Object.keys(qty).filter(k => qty[k]).map(k => all.find(x => x.id === k)?.unit || uc.unit || '')))}`;
  };
  const showUse = () => {
    const box = $('#usebox', ov);
    if (!box) return;
    const uc = ck ? supplyCat(ck) : null;
    box.innerHTML = uc ? `<div class="xlist">${stockOf(ck).map(x => {
      const on = qty[x.id] > 0, bl = batchesOf(x), u = x.unit || uc.unit, exps = [...new Set(bl.map(b => b.expiry || ''))];
      const ex = bsel[x.id] ?? exps[0] ?? '', many = exps.length > 1;
      const left = e => fmtNum(bl.filter(b => (b.expiry || '') === e).reduce((t, b) => t + b.qty, 0));
      return `<div class="xit ${on ? '' : 'off'}" data-id="${x.id}"><label class="xr"><input type="checkbox" ${on ? 'checked' : ''}>
        <span class="xn"><b>${esc(supName(x))}</b>${on ? '' : `<small>庫存 ${fmtNum(x.stock)} ${esc(u)}${exps[0] ? ` · ${many ? '最早' : '效期'} ${sDate(exps[0])}` : ''}</small>`}</span></label>
        ${on ? `<div class="xr2"><span class="xbx ${many ? '' : 'one'}"><span><small>效期</small>${ex ? sDate(ex) : '未填'}</span>${many ? ic('chev', 'ic-s') + `<select aria-label="扣哪一批">${exps.map(e2 => `<option value="${esc(e2)}" ${e2 === ex ? 'selected' : ''}>${e2 ? sDate(e2) : '未填效期'}（剩 ${left(e2)} ${esc(u)}）</option>`).join('')}</select>` : ''}</span>
          ${stepHTML({ edit: false, val: fmtNum(qty[x.id]), unit: u, wrap: true })}</div>` : ''}</div>`; }).join('')}</div>` : '';
    $$('.xit', box).forEach(r => {
      const x = all.find(p => p.id === r.dataset.id);
      r.querySelector('input[type=checkbox]').onchange = e => { qty[x.id] = e.target.checked ? Math.min(numOf(x.stock), numOf(s.lastUsed?.id === x.id ? s.lastUsed.qty : 0) || 1) : 0; showUse(); };
      r.querySelectorAll('.stepper button').forEach(b => b.onclick = () => {
        const v = Math.min(numOf(x.stock), Math.max(0, (qty[x.id] || 0) + +b.dataset.d));
        qty[x.id] = v; if (!v) return showUse(); r.querySelector('.stepper b').textContent = fmtNum(v); sync();
      });
      const sel = r.querySelector('.xbx select'); if (sel) sel.onchange = () => { bsel[x.id] = sel.value; showUse(); };
    });
    sync();
  };
  const us = $('#cduc', ov);
  if (us) us.onchange = () => { ck = us.value; pillTxt(us); preset(); showUse(); };
  f.addEventListener('input', sync); showUse();
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-a=cancel]')) close(); });
  f.onsubmit = async e => {
    e.preventDefault();
    const d = f.elements.namedItem('date').value || today(), note = f.elements.namedItem('note').value.trim();
    if (f._busy) return; f._busy = true;   // v588 連按兩次只算一次
    const cur = await dbGet('supplies', s.id);
    if (!cur) return close();
    const used = (ck ? stockOf(ck) : []).filter(x => qty[x.id] > 0).map(x => ({ id: x.id, name: supName(x), qty: qty[x.id], unit: x.unit || supplyCat(x.cat).unit }));
    if (!cur.lastDone || d >= cur.lastDone) cur.lastDone = d;
    cur.history = [...(cur.history || []), d].sort().slice(-50);
    // 記到紀錄（v209）：每隻選到的貓一筆，連回這個事項（care）
    const evIds = [];
    // v325 共用的事項（沒指定貓咪）、每隻貓都選了：記成共用一筆，不重複記在每隻貓
    const oneShared = cats.length > 1 && !(s.catIds || []).length && recSel.size === cats.length && recType === 'custom';
    for (const cid of oneShared ? [cats[0].id] : recSel) {
      const ev = { id: uid(), catId: cid, type: recType, date: d, time: d === today() ? nowTime() : '', title: s.name, tags: [], value: null, dose: '', note, isRange: false, endDate: '', care: s.id };
      if (recType === 'custom') ev.icon = s.icon || 'cycle';
      if (oneShared) ev.shared = true;
      await dbPut('events', ev); evIds.push(ev.id);
    }
    cur.log = [...(cur.log || []), { date: d, note, used, ...(evIds.length ? { evIds } : {}) }].slice(-50);
    if (ucats.length) cur.useCat = ck;
    if (used.length) cur.lastUsed = used.slice().sort((a, b) => b.qty - a.qty)[0];
    const useOwn = f.elements.namedItem('own')?.checked;
    if (useOwn) cur.stock = Math.max(0, numOf(cur.stock) - 1);   // v588 用資料庫裡最新的數量
    await dbPut('supplies', cur);
    for (const u of used) {
      const x = await dbGet('supplies', u.id);
      if (x) { const parts = takeParts(x, u.qty, bsel[u.id] ?? null); addMove(x, { kind: 'care', date: d, qty: -u.qty, parts, note: s.name }); trimOpens(x); await dbPut('supplies', x); }
    }
    let msg = nextCycle(cur) ? `已完成，下次 ${sDate(nextCycle(cur))}` : '已完成';
    if (useOwn) msg += `，備品剩 ${fmtNum(cur.stock)} ${cur.unit || ''}`;
    if (ck && used.length) {
      const t = catTotals(await dbAll('supplies'), catLow)[ck];
      if (t && t.isLow) msg += `；${supplyCat(ck).label}合計剩 ${fmtNum(t.total)}${t.unit ? ' ' + t.unit : ''}，該補貨`;
      const after2 = await dbAll('supplies'), tt = tagTotals(after2, await getTagLow());
      [...new Set(used.flatMap(u => remTags(after2.find(x => x.id === u.id) || {})))].forEach(k => { if (tt[k]?.isLow) msg += '；' + lowMsg(k, tt[k]); });
      const bt = brandTotals(after2, await getBrandLow());
      [...new Set(used.map(u => brandOf(after2.find(x => x.id === u.id) || {})).filter(Boolean))].forEach(k => { if (bt[k]?.isLow) msg += '；' + lowMsg(bt[k].name, bt[k]); });
    }
    toast(msg); close();
    if (after) { const y = window.scrollY; await after(); window.scrollTo(0, y); }
  };
}

/* ---------- 補貨：記一批（數量＋有效期限），和現有某批同一天到期就合併；補貨紀錄存在 buys（快速面板不填購買資訊） ---------- */
async function openRestock(s, after) {
  const unit = s.unit || supplyCat(s.cat).unit, bl = batchesOf(s);
  const defExp = s.lastExp || (bl.length ? bl[bl.length - 1].expiry : s.expiry) || '';
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<form class="sheet rstock shgray" role="dialog" aria-label="補貨"><div class="grab"></div>
    <h2 style="margin:0 0 4px">補貨 · ${esc(supName(s))}</h2>
    <p class="muted small" style="margin:0 0 8px">目前 ${fmtNum(numOf(s.stock) || 0)} ${esc(unit)}${bl.length > 1 ? `，分 ${bl.length} 批` : ''}</p>
    <div class="card shcard"><div class="frow"><span>數量</span>${stepperHTML('qty', 1, unit, { label: '補貨數量' })}</div>
    ${dateRow('有效期限', 'expiry', defExp)}</div>
    ${cbarHTML('補貨')}
  </form>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const f = ov.querySelector('form'), el = n => f.elements.namedItem(n), close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  const sync = () => {
    const q = numOf(el('qty').value) || 0;
    $$('.dclr', f).forEach(b => { b.hidden = !el(b.dataset.clr).value; });
    f.querySelector('.cbar .primary').disabled = !q;
  };
  $$('.fstep button', f).forEach(b => b.onclick = () => { const i = b.parentElement.querySelector('input'); i.value = fmtNum(Math.max(0, (numOf(i.value) ?? 0) + +b.dataset.d)); sync(); });
  $$('.dclr', f).forEach(b => b.onclick = () => { el(b.dataset.clr).value = ''; sync(); });
  f.addEventListener('input', sync); f.addEventListener('change', sync); sync();
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-a=cancel]')) close(); });
  f.onsubmit = async e => {
    e.preventDefault();
    const q = numOf(el('qty').value);
    if (!(q > 0)) return;
    if (f._busy) return; f._busy = true;   // v588 連按兩次只算一次
    const cur = await dbGet('supplies', s.id);
    if (!cur) return close();
    const exp = el('expiry').value;
    setBatches(cur, [...batchesOf(cur), { qty: q, expiry: exp }]);
    cur.lastExp = exp;
    cur.buys = [...(cur.buys || []), { at: today(), qty: q, expiry: exp }].slice(-50);
    addMove(cur, { kind: 'restock', qty: q, parts: [{ expiry: exp || '', qty: q }] });
    await dbPut('supplies', cur);
    toast(`已補貨 ${fmtNum(q)} ${cur.unit || unit}，共 ${fmtNum(cur.stock)}`);
    close();
    if (after) { const y = window.scrollY; await after(); window.scrollTo(0, y); }
  };
}

/* ---------- 表單 ---------- */
function stepperHTML(name, val, unit, opts = {}) {   // v484 改用共用的 stepHTML（core.js）
  return stepHTML({ name, val, unit, label: opts.label, ph: opts.ph, attrs: `data-step="${opts.step || 1}"`, fixed: opts.fixed });
}

const LOWBY_OPTS = [['cat', '依類別合計'], ['brand', '依品牌合計'], ['item', '依單品'], ['tag', '依標籤合計'], ['none', '不提醒']];   // v552 補貨提醒方式改成下拉
async function viewSupplyForm(id, q) {
  const [cats, catLow, all, tags, tagLow, brandLow, lowDef] = await Promise.all([dbAll('cats'), getCatLow(), dbAll('supplies'), getTags(), getTagLow(), getBrandLow(), getLowDef()]);
  let s = id ? await dbGet('supplies', id) : null;
  if (id && !s) return (location.hash = '#/supplies');
  const isNew = !id;
  // v534 複製（長按卡片）：所有欄位一模一樣，只換新的 id；原本那筆的異動紀錄（日曆上的使用／補貨）不複製，儲存時記一筆「新增」
  let copyOf = null;
  if (isNew && q.get('copy')) {
    const src = await dbGet('supplies', q.get('copy'));
    if (src && !isCare(src)) {
      copyOf = src; s = await freshBlobs({ ...src }); s.id = uid(); delete s.moves;
      if (Array.isArray(s.opens)) s.opens = s.opens.map(o => ({ ...o, id: uid() }));
      if (Array.isArray(s.batches)) s.batches = s.batches.map(b => ({ ...b, id: uid() }));
    }
  }
  // 舊網址 ?p=litter-change／filter／scratcher 也能開照護表單
  const care = s ? isCare(s) : (q.get('t') === 'care' || CARE_PRESETS.some(p => p.id === q.get('p')));
  if (!s) {
    if (care) {
      const p = CARE_PRESETS.find(x => x.id === q.get('p')) || null;
      s = { id: uid(), mode: 'cycle', icon: p?.icon || null, name: p?.name || '', cat: p?.cat || 'other', unit: p?.unit || '', cycleDays: p?.cycleDays ?? null,
        lastDone: today(), stock: p?.stock ?? null, lowAt: p?.lowAt ?? null, useCat: p?.useCat || '', useQty: p?.useQty ?? null,
        preset: p?.id || (q.get('p') === 'blank' || q.get('t') !== 'care' ? 'blank' : ''), catIds: cats.length === 1 ? [cats[0].id] : cats.some(c => c.id === q.get('cat')) ? [q.get('cat')] : [], note: '', photo: null, date: today() };
    } else {
      // v368 沒指定類別時，3 分鐘內新增過用品就預設上次的類別，否則預設第一個（飼料）
      let lk = null; try { const v = JSON.parse(localStorage.getItem('catlab-lastsupcat') || 'null'); if (v && Date.now() - v.at < 3 * 60 * 1000) lk = v.k; } catch (e) {}
      const k = SUPPLY_CATS.some(c => c.k === q.get('c')) ? q.get('c') : SUPPLY_CATS.some(c => c.k === lk) ? lk : SUPPLY_CATS[0].k, d = catDef(k);
      s = { id: uid(), mode: 'stock', icon: null, name: '', brand: '', cat: k, unit: supplyCat(k).unit, stock: d.stock, lowAt: d.low, lowBy: 'cat',
        openDays: null, date: '', price: null, store: '', expiry: '', openedAt: '', catIds: cats.length === 1 ? [cats[0].id] : [], note: '', photo: null };
      applyLowDef(s, lowDef[k]);
    }
  }
  const ret = await (care ? careForm(s, isNew, cats, q) : stockForm(s, isNew, cats, catLow, all, tags, tagLow, brandLow, lowDef));
  if (copyOf) { const h = $('.topbar h1'); if (h) h.textContent = '複製品項'; }
  if ($('#f [data-emi]')) formTune($('#f'));   // v532 有可以編輯的項目（類別、單位、標籤、常用）才顯示右上角編輯模式
  return ret;
}
const applyLowDef = (s, d) => {
  if (!d || !['cat', 'item', 'tag', 'brand', 'none'].includes(d.lowBy)) return;
  s.lowBy = d.lowBy;
  if ('lowAt' in d) s.lowAt = numOrNull(d.lowAt);
};

// 共用：步進鈕、照片
function wireForm(f, sync0) {
  const sync = () => { if (!f.isConnected) return; sync0(); updSums(f); };   // v621 打字到一半離開頁面，晚一步觸發時表單已經不在
  // v565 使用對象一排選項「共用｜貓咪…」（使用者要求）：點共用＝所有貓咪共用；點貓咪可以多選，全部取消時回到共用
  f.addEventListener('click', e => {
    const b = e.target.closest('.whochips [data-who]'); if (!b) return;
    const id = b.dataset.who, box = $$('input[name=catIds]', f);
    if (!id) box.forEach(x => { x.checked = false; });
    else { const x = box.find(x => x.value === id); if (x) x.checked = !x.checked; }
    const some = box.some(x => x.checked);
    f.elements.namedItem('catScope').value = some ? 'some' : 'all';
    $$('.whochips [data-who]', f).forEach(c => c.classList.toggle('on', c.dataset.who ? !!box.find(x => x.value === c.dataset.who)?.checked : !some));
    sync();
  });
  f.addEventListener('input', sync); f.addEventListener('change', sync);
  $$('.fstep:not([data-b]) button', f).forEach(b => b.onclick = () => {
    const inp = b.parentElement.querySelector('input'), step = +b.parentElement.dataset.step;
    inp.value = fmtNum(Math.max(0, (numOf(inp.value) ?? 0) + step * +b.dataset.d)); sync();
  });
  $$('.dclr', f).forEach(b => b.onclick = () => { const t = b.dataset.clr && f.elements.namedItem(b.dataset.clr); if (!t) return; t.value = ''; sync(); });   // v524 必填日期的清除（沒有 data-clr，只保留位置）按了不再出錯
  updSums(f);
}
function wirePhoto(get, set, iconOf) {
  const show = () => {
    const p = get();
    $('#pv').innerHTML = (p ? `<img src="${blobURL(p)}" alt="">` : `<span class="supic">${icOf(iconOf())}</span>`) + '<input type="file" accept="image/*" hidden id="ph">';
    $('#phx').hidden = !p; $('#ph').onchange = pick;
  };
  const pick = async e => { const fl = e.target.files[0]; if (fl) { set(await compressImage(fl, 800)); show(); } };
  $('#ph').onchange = pick;
  $('#phx').onclick = () => { set(null); show(); };
  return show;
}
const photoPick = (photo, icon, inner) => `<div class="supphoto">
    <label class="phpick" id="pv" title="換照片">${photo ? `<img src="${blobURL(photo)}" alt="">` : `<span class="supic">${icOf(icon)}</span>`}<input type="file" accept="image/*" hidden id="ph"></label>
    <div class="phcol">${inner}<button type="button" class="linkbtn" id="phx" ${photo ? '' : 'hidden'}>移除照片</button></div></div>`;
// 使用對象：沒指定貓咪＝所有貓咪共用（catIds 空陣列）；只有一隻貓時不顯示，保留原本的設定
const catsNoteHTML = (s, cats) => {
  const ids = s.catIds || [], some = cats.length > 1 && ids.some(i => cats.some(c => c.id === i));
  return `${cats.length > 1 ? `<details class="card opt"><summary><span class="sumt">${ic('cat')} 使用對象</span><small id="sum-who"></small></summary>
      <div class="chips whochips">${`<button type="button" class="chipbtn${some ? '' : ' on'}" data-who="">共用</button>` + cats.map(c => `<button type="button" class="chipbtn${some && ids.includes(c.id) ? ' on' : ''}" data-who="${esc(c.id)}">${esc(c.name)}</button>`).join('')}</div>
      <input type="hidden" name="catScope" value="${some ? 'some' : 'all'}">${cats.map(c => `<input type="checkbox" name="catIds" value="${esc(c.id)}" hidden ${some && ids.includes(c.id) ? 'checked' : ''}>`).join('')}
    </details>` : ''}
    <details class="card opt"><summary><span class="sumt">${ic('note')} 備註</span><small id="sum-note"></small></summary>
      <textarea name="note" aria-label="備註" class="autogrow">${esc(s.note || '')}</textarea></details>`;
};
const catIdsOf = (fd, s) => fd.get('catScope') == null ? (s.catIds || []) : fd.get('catScope') === 'some' ? fd.getAll('catIds') : [];
// 日期欄：整列寬、可以清除（iPhone 的日期欄自己清不掉）
const dateRow = (label, name, val, sub = '', req = false) => `<div class="frow daterow"><span>${label}${sub ? `<br><small class="muted">${sub}</small>` : ''}</span>
  <div class="dwrap"><input type="date" name="${name}" value="${esc(val || '')}" ${req ? 'required' : ''}><button type="button" class="dclr" data-clr="${name}" ${val ? '' : 'hidden'}>清除</button></div></div>`;
// 預計到期日＝有效期限與「開封日＋開封後效期」較早的那個
function expCalc(exp, opened, p) {
  const c = [];
  if (exp) c.push([exp, '有效期限']);
  if (opened && p) c.push([periodEnd(opened, p), '開封後效期']);
  return c.sort((a, b) => a[0].localeCompare(b[0]))[0] || null;
}
// 收合區塊的摘要（沒填顯示「未設定／未填寫」）
function updSums(f) {
  const v = n => { const e = f.elements.namedItem(n); return e && e.value != null ? String(e.value).trim() : ''; };
  const put = (id, txt) => { const e = $('#' + id); if (e) e.textContent = txt; };
  $$('.dclr', f).forEach(b => { b.hidden = !v(b.dataset.clr); });
  if ($('#sum-exp')) {
    const ck = f.querySelector('input[name=cat]:checked')?.value, own = numOf(v('openDays')), cp = catOpenPeriod(ck);
    const p = own > 0 ? { n: own, u: v('openUnit') === 'm' ? 'm' : 'd' } : cp;
    const x = expCalc('', v('openedAt'), p), nOp = +(f.dataset.nop || 0), u = v('unit');
    put('sum-exp', p ? `開封後 ${periodTxt(p)}` : '未設定');   // v565 只寫設定；「開封中 N 包 · 最早…」與下方藍色「開封後要在…前用完」拿掉（使用者要求）
    $$('#oplist .oprow', f).forEach(b => { const o = { d: b.dataset.d }, e = b.querySelector('.oprv'); if (e) e.textContent = !p ? `已開封 ${daysBetween(o.d, today()) + 1} 天` : (n => n < 0 ? `已超過 ${-n} 天` : n === 0 ? '今天要用完' : `剩下 ${n} 天`)(daysBetween(today(), periodEnd(o.d, p))); });
  }
  if ($('#sum-buy')) {
    const price = numOf(v('price')), qty = numOf(v('qtyBought')), u = v('unit');
    put('sum-buy', [v('date') ? sDate(v('date')) : '', price != null ? `$${fmtNum(price)}` : '', v('store')].filter(Boolean).join(' · ') || '無');
    $('#unitp').textContent = price != null && qty > 0 ? fmtNum(Math.round(price / qty * 10) / 10) : '';   // v495 對齊 B：框＋元，算不出來留空白（使用者要求）
  }
  if ($('#sum-who')) {
    const some = f.elements.namedItem('catScope')?.value === 'some';
    const names = $$('.whochips [data-who].on', f).filter(b => b.dataset.who).map(b => b.textContent.trim());
    put('sum-who', some && names.length ? names.join('、') : '共用');
  }
  if ($('#sum-note')) { const n = v('note'); put('sum-note', n ? (n.length > 16 ? n.slice(0, 16) + '…' : n) : '無'); }
}
// 商品名稱的範例（依類別）
// v144 規格：一包／一罐多重，只有這幾類有；預設單位排第一，其他單位也能點，或自己輸入
// v183：每個類別都能填規格（原本零食、醫療用品、日用品、其他和自訂類別沒有）；第一個是預設單位，沒列的類別預設 g
// v359 各類別的預設單位（新增物品時帶入）；沒列的類別預設「個」
const SPEC_UNITS = { dry: ['kg'], can: ['g'], wet: ['g'], snack: ['g'], litter: ['kg'], supplement: ['顆'], medicine: ['ml'], goods: ['個'] };
const specDef = k => (SPEC_UNITS[k] || ['個'])[0];
// v358／v359 快選：英文單位在前、中文單位在後；每個類別顯示哪些單位可以自己選（PREFS.supPrefs.units { 類別: [單位…] }，沒選過用 SPEC_CHIPS）
// 排序：英文在前、中文在後；同一邊先照這一類預設清單的順序，其他的照 UNIT_ORDER，自己加的排最後
const UNIT_ORDER = ['kg', 'g', 'mg', 'lb', 'ml', 'cc', 'oz', 'L', '公斤', '克', '毫克', '毫升', '磅', '公升', '錠', '顆', '條', '包', '片', '罐', '瓶', '盒', '個', '支', '張', '捲'];
const FOOD_UNITS = ['kg', 'g', 'lb', 'oz', '公斤', '克', '磅'];
const SPEC_CHIPS = { dry: FOOD_UNITS, can: FOOD_UNITS, wet: FOOD_UNITS,
  snack: ['g', 'ml', 'oz', '克', '毫升', '顆', '條', '包', '片'],
  litter: ['kg', 'lb', 'L', '公斤', '磅', '公升'],
  supplement: ['g', 'mg', 'ml', 'cc', '克', '毫克', '毫升', '錠', '顆', '包'],
  medicine: ['g', 'mg', 'ml', 'cc', '克', '毫克', '毫升', '錠', '顆', '包', '個', '支', '片', '捲'],
  goods: ['ml', '毫升', '個', '支', '包', '片', '張', '捲'] };
const specDefUnits = k => (SPEC_CHIPS[k] || ['個']).slice();
const isEnUnit = u => /^[A-Za-z]/.test(u);
const sortUnitsFor = (k, l) => {
  const d = specDefUnits(k), key = u => [isEnUnit(u) ? 0 : 1, d.includes(u) ? d.indexOf(u) : 100 + (UNIT_ORDER.includes(u) ? UNIT_ORDER.indexOf(u) : 100)];
  return [...new Set(l)].sort((x, y) => { const a = key(x), b = key(y); return a[0] - b[0] || a[1] - b[1]; });
};
const specUnitsOf = k => {
  const mine = typeof PREFS !== 'undefined' && PREFS.supPrefs?.units?.[k];
  return Array.isArray(mine) && mine.length ? sortUnitsFor(k, mine.filter(u => typeof u === 'string' && u.trim())) : specDefUnits(k);
};
// 選擇這一類顯示哪些單位（編輯用品的規格「編輯」、設定 → 物品庫存 → 規格單位）
function openUnitPicker(k, onDone) {
  const cat = supplyCat(k);
  let sel = specUnitsOf(k).slice();
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  const draw = () => {
    const all = sortUnitsFor(k, [...UNIT_ORDER, ...sel]);
    $('#upk', ov).innerHTML = all.map(u => `<button type="button" data-u="${esc(u)}" class="${sel.includes(u) ? 'on' : ''}">${esc(u)}</button>`).join('');
  };
  ov.innerHTML = `<form class="sheet upsheet" role="dialog" aria-label="規格單位"><div class="grab"></div>
    <h2 style="margin:0 0 4px">${esc(cat.label)}的規格單位</h2>
    
    <div class="specchips upk" id="upk"></div>
    <div class="upadd"><input name="nu_x" maxlength="6" placeholder="其他單位，例如：袋" autocomplete="off"><button type="button" class="btn sm tint" id="upadd">加入</button></div>
    <div class="embtn"><button type="button" class="btn sm" id="updef">恢復預設單位</button></div>
    ${cbarHTML()}
  </form>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  draw();
  const f = ov.querySelector('form'), close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', e => {
    if (e.target === ov || e.target.closest('[data-a=cancel]')) return close();
    const b = e.target.closest('#upk button[data-u]');
    if (b) { const u = b.dataset.u; sel = sel.includes(u) ? sel.filter(x => x !== u) : [...sel, u]; draw(); }
  });
  const add = () => { const inp = f.elements.namedItem('nu_x'), u = inp.value.trim(); if (!u) return inp.focus(); if (!sel.includes(u)) sel.push(u); inp.value = ''; draw(); };
  $('#upadd', ov).onclick = add;
  f.elements.namedItem('nu_x').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  $('#updef', ov).onclick = () => { sel = specDefUnits(k); draw(); };
  f.onsubmit = async e => {
    e.preventDefault();
    if (!sel.length) return toast('至少選一個單位');
    const units = { ...(PREFS.supPrefs.units || {}) };
    const same = sortUnitsFor(k, sel).join('|') === specDefUnits(k).join('|');
    if (same) delete units[k]; else units[k] = sortUnitsFor(k, sel);
    await savePref('supPrefs', { units });
    close(); toast('已更新單位'); onDone && onDone();
  };
}
const specTxt = s => numOf(s.spec) != null ? `${fmtNum(numOf(s.spec))} ${esc(s.specUnit || specDef(s.cat))}` : '';   // v588 esc
// 範例不含容量（容量填在「規格」）
const NAME_PH = { litter: '混合豆腐砂', dry: '室內成貓配方', can: '雞肉主食罐', wet: '鮪魚主食餐包', snack: '雞肉凍乾',
  supplement: '益生菌粉', medicine: '眼藥水', goods: '飲水機濾芯' };
// v179：「名稱」中間夾零寬字元，iPhone 才不會把它當成姓名欄位跳出「自動填寫聯絡人」（欄位 name 也不含 name）
const namePH = k => NAME_PH[k] ? `商品名\u200b稱，例如：${NAME_PH[k]}` : '商品名\u200b稱';
// 補貨提醒的預設：各類別記住上次存的設定（v156，kv supLowDef { 類別: { lowBy, lowAt, tag } }）
async function getLowDef() { return (await dbGet('kv', 'supLowDef')) || {}; }

/* 庫存品項：類別、商品資訊、庫存、補貨提醒（依類別／依單品／不提醒）、效期、購買資訊、使用對象、備註 */
// v532 品項表單的類別格：編輯模式時每格有虛線框＋鉛筆，點了直接改這個類別；最後多一格「新增類別」
const catGridHTML = k => SUPPLY_CATS.map(c => `<label data-emi="cat:${c.k}"><input type="radio" name="cat" value="${c.k}" ${c.k === k ? 'checked' : ''}><span>${icOf(c.icon)}${esc(c.label)}</span></label>`).join('')
  + `<label class="emnew" data-emadd data-emi="cat:"><span>${ic('plus')}新增類別</span></label>`;
function stockForm(s, isNew, cats, catLow, all, tags = DEF_TAGS.slice(), tagLow = {}, brandLow = {}, lowDef = {}) {
  let photo = s.photo || null;
  const lowBy = lowByOf(s);
  // 類別門檻：設定過就用設定的（null＝不提醒），沒設定過用該類別品項裡最大的門檻，再沒有就用預設
  const tots = catTotals(all, catLow), lowFor = k => k in catLow ? catLow[k] : (tots[k]?.low ?? catDef(k).low);
  s.cat = catKeyOf(s);
  // v523 沒選的提醒方式只顯示使用者自己存過的門檻，不借用別款或預設的數字（例如 6）
  const catShow = (k, by) => by === 'cat' ? lowFor(k) : k in catLow ? catLow[k] : null;
  const initCatLow = catShow(s.cat, lowBy);
  // 標籤門檻：設定過用設定的，沒設定過用這個標籤品項裡最大的門檻，再沒有就用這一款的門檻
  const ttots = tagTotals(all.filter(x => x.id !== s.id), tagLow), tagLowFor = t => t in tagLow ? tagLow[t] : (ttots[t]?.low ?? numOrNull(s.lowAt));
  const btots = brandTotals(all.filter(x => x.id !== s.id), brandLow), brandLowFor = k => k in brandLow ? brandLow[k] : (btots[k]?.low ?? numOrNull(s.lowAt));
  const curBK = () => { const b = el('sup_brand').value.trim(); return b ? brandKey(f.querySelector('input[name=cat]:checked').value, b) : ''; };
  let curTags = tagsOf(s), tagsTouched = false, odTouched = false, odTwin = false;
  const odInit = openPeriod(s);   // v373 欄位直接填入效期：自己設的，沒有就是類別預設
  curTags.forEach(t => { if (!tags.includes(t)) tags.push(t); });
  const tlVals = {}, tlTouched = new Set();   // 各標籤的門檻（同標籤共用）
  const stores = [...new Set(all.map(x => (x.store || '').trim()).filter(Boolean))];
  render(`<form id="f" class="sform supf">
    <div class="flabel">類別</div>
    <div class="catgrid" id="catgrid">${catGridHTML(s.cat)}</div>
    <div class="flabel">商品資訊</div>
    <div class="card">
      ${photoPick(photo, s.icon || supplyCat(s.cat).icon, `<div class="sgwrap"><input type="search" name="sup_brand" value="${esc(s.brand || '')}" placeholder="品牌" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="next"><div class="sugg" id="sg-brand" hidden></div></div>
        <div class="sgwrap" style="margin-top:6px"><input type="search" name="sup_item" required value="${esc(s.name)}" placeholder="${namePH(s.cat)}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"><div class="sugg" id="sg-name" hidden></div></div>`)}
      <div id="specrow" class="specrow">
        <div class="spechd">規格</div>
        <div class="specin"><div class="sgwrap"><input name="spec" inputmode="decimal" autocomplete="off" value="${numOf(s.spec) != null ? esc(String(s.spec)) : ''}" placeholder="例如 1.8" aria-label="規格"><div class="sugg" id="sg-spec" hidden></div></div>
          <input name="specUnit" value="${esc(s.specUnit || specDef(catKeyOf(s)))}" aria-label="規格單位" maxlength="8"></div>
        <div class="specchips" id="specchips"></div>
      </div>
      <div class="tagrow">
        <div class="spechd tghd"><span>標籤</span></div>
        <div class="tagpick" id="tagpick"></div>
        <div class="tagadd" id="tagadd" hidden><input id="tagnew" maxlength="12" placeholder="新標籤名稱" autocomplete="off"><button type="button" class="btn sm" id="tagcancel">取消</button><button type="button" class="btn sm primary" id="tagok">加入</button></div>
      </div>
    </div>
    <div class="flabel">庫存</div>
    <div class="card bcard">
      <div class="frow bunitrow"><span>庫存單位</span><span id="uhome"></span></div>
      <div id="blist"></div>
      <input type="hidden" name="expiry" value="${esc(s.expiry || '')}">
      ${foldAddHTML('再加一批', 'badd')}
      <div class="frow" id="btotal"><span>合計</span><b id="btot"></b><span class="uslot" id="btotu"></span></div>
      <input type="hidden" name="unit" value="${esc(s.unit || '')}">
      <div hidden id="upark"><span class="uwrap" id="uwrap"><span class="ucust" id="ucust" hidden><input id="ucin" maxlength="6" autocomplete="off" aria-label="自訂單位"></span><label class="fpill upill"><span id="uval"></span>${ic('chev', 'ic-s')}<select id="usel" aria-label="庫存單位"></select></label></span></div>
    </div>
    <div class="flabel">補貨提醒</div>
    <div class="card lowpick">
      <div class="frow"><span>提醒方式</span><label class="fpill selbox"><span id="lowtxt"></span>${ic('chev', 'ic-s')}<select name="lowBy" aria-label="提醒方式">${LOWBY_OPTS.map(([k, l]) => `<option value="${k}" ${lowBy === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <div class="frow lowset" data-for="cat"><span>提醒門檻</span>${stepperHTML('catLow', initCatLow, s.unit, { label: '類別提醒門檻' })}</div>
      <div class="frow lowset" data-for="brand"><span>提醒門檻</span>${stepperHTML('brandLow', s.brand && String(s.brand).trim() ? (lowBy === 'brand' ? brandLowFor(brandKey(s.cat, s.brand)) : brandLow[brandKey(s.cat, s.brand)] ?? null) : lowBy === 'brand' ? numOrNull(s.lowAt) : null, s.unit, { label: '品牌提醒門檻' })}</div>
      <div class="frow lowset" data-for="item"><span>提醒門檻</span>${stepperHTML('lowAt', lowBy === 'item' ? s.lowAt : null, s.unit, { label: '提醒門檻' })}</div>
      <div class="lowset" data-for="tag"><div id="tagthr"></div></div>
      <div class="muted small" id="lownote"></div>
    </div>

    <div class="flabel">其他設定</div>
    <details class="card opt" id="optopen" ${canOpenCat(s.cat) || s.openedAt || s.openDays ? '' : 'hidden'}><summary><span class="sumt">${ic('calendar')} 開封效期</span><small id="sum-exp"></small></summary>
      <input type="hidden" name="openedAt" value="${esc(s.openedAt || '')}">
      <div class="frow odrow"><span>開封後效期</span><span class="odset">${stepperHTML('openDays', odInit ? fmtNum(odInit.n) : '', '', { label: '開封後效期', fixed: 1 })}
        <select name="openUnit" class="odunit" aria-label="單位"><option value="d">天</option><option value="m" ${odInit && odInit.u === 'm' ? 'selected' : ''}>個月</option></select></span></div>
      <div id="oplist"></div>
      ${foldAddHTML('記錄開封', 'opadd')}
    </details>
    <details class="card opt"><summary><span class="sumt">${ic('cart')} 購買資訊</span><small id="sum-buy"></small></summary>
      ${dateRow('購買日期', 'date', s.date)}
      <div class="frow"><span>購買數量</span>${stepperHTML('qtyBought', s.qtyBought ?? 1, s.unit, { label: '購買數量' })}</div>
      <div class="frow"><span>購買總金額</span><input name="price" inputmode="decimal" value="${s.price ?? ''}" class="short" aria-label="購買總金額"><span class="u pru">元</span></div>
      <div class="frow"><span>平均單價</span><span class="ubox" id="unitp"></span><span class="u pru">元</span></div>
      <div class="frow"><span>購買通路</span><input name="store" class="wide" data-hist="store" value="${esc(s.store || '')}" aria-label="購買通路"></div>
      ${(s.buys || []).length ? `<div class="buys"><div class="muted small">補貨紀錄</div>${s.buys.slice(-10).reverse().map(b =>
        `<div class="buy"><span>${sDate(b.date || b.at || '')}</span><span>${fmtNum(b.qty)} ${esc(s.unit || '')}${b.expiry ? ` · 效期 ${sDate(b.expiry)}` : ''}</span><span>${[b.price != null ? '$' + fmtNum(b.price) : '', esc(b.store || '')].filter(Boolean).join(' · ')}</span></div>`).join('')}</div>` : ''}
    </details>
    ${catsNoteHTML(s, cats)}

    ${isNew ? '' : `${s.expiry ? `<div class="btnrow"><button type="button" class="btn tint" id="ics">${ic('calendar')} 最早到期日加入行事曆</button></div>` : ''}
      ${delBtnHTML('刪除這個品項', 'id="del"')}`}
    <div class="savebar"><span id="savehint"></span><div class="sbbtns"><button type="button" class="btn" data-cancel>取消</button><button class="btn primary" id="savebtn">儲存</button></div></div>
  </form>`, { title: isNew ? '新增品項' : '編輯品項', back: '#/supplies' });

  const f = $('#f'), el = n => f.elements.namedItem(n);
  let lowByTouched = false;
  let prevCat = supplyCat(s.cat), catLowTouched = false, brandLowTouched = false, prevBK = '';
  // 分批列：數量＋有效期限；沒填數量的列不算（全部沒填＝不記庫存）
  // v367 每一批兩列：「數量　− N ＋　單位」、「有效期限」；單位選單在第一批，其他批顯示單位文字（同寬，加減按鈕對齊）
  const bRow = b => `<div class="brow"><div class="bln bft bhd"><small class="bk">第 1 批</small><div class="bnote"></div><button type="button" class="bdel" aria-label="刪除這批">刪除</button></div><div class="bln"><span class="bk">數量</span><div class="bqr">${stepHTML({ name: 'bq', val: b.qty, label: '數量', attrs: 'data-b', noUnit: true })}<span class="uslot"></span></div></div>
    <div class="bln"><span class="bk">有效期限</span><div class="bexp"><input type="date" name="be" value="${esc(b.expiry || '')}" aria-label="有效期限"><button type="button" class="bclr" data-clr="be" tabindex="-1">清除</button></div></div></div>`;   // v579 每一批最上面一行「第 N 批｜效期提醒｜刪除」（使用者選 pv=fix 10，和疾病史同一種）   // v537 有效期限後面一定有「清除」（使用者：要講幾次）；刪除這批改成文字放在下一列最右欄
  const bl0 = numOf(s.stock) == null ? [{ qty: '', expiry: s.expiry || '' }] : batchesOf(s).length ? batchesOf(s) : [{ qty: 0, expiry: '' }];
  $('#blist').innerHTML = bl0.map(bRow).join('');
  const bRows = () => $$('#blist .brow', f).map(r => ({ r, qty: numOrNull(r.querySelector('[name=bq]').value.trim()), expiry: r.querySelector('[name=be]').value }));
  const syncBatches = () => {
    const rows = bRows(), has = rows.filter(x => x.qty > 0).sort(byExp), unit = el('unit').value.trim();
    el('expiry').value = has.find(x => x.expiry)?.expiry || (has.length ? '' : rows[0]?.expiry || '');
    rows.forEach((x, i) => {
      x.r.querySelector('.bhd .bk').textContent = `第 ${i + 1} 批`;
      const t = x.qty > 0 ? expTag(x.expiry) : null, n = x.r.querySelector('.bnote');
      n.className = 'bnote' + (t ? ' ' + (t.cls || t.lv) : ''); n.textContent = t ? t.text : '';
      x.r.querySelector('.bdel').hidden = rows.length < 2; x.r.querySelector('.bft').hidden = !t && rows.length < 2;
    });
    // v377 單位選單固定在最上面一列（使用者從預覽選 A），每一批數量後面都顯示單位文字
    if (!$('#uhome').contains($('#uwrap'))) $('#uhome').appendChild($('#uwrap'));
    rows.forEach(x => { x.r.querySelector('.uslot').textContent = unit; });
    $('#btotal').hidden = rows.length < 2;
    $('#btot').textContent = fmtNum(rows.reduce((n, x) => n + (x.qty > 0 ? x.qty : 0), 0)); $('#btotu').textContent = unit;   // v552 數字對齊上面的數量、單位放最右欄
  };
  $('#blist').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const row = b.closest('.brow');
    if (b.dataset.d) { const i = row.querySelector('[name=bq]'); i.value = fmtNum(Math.max(0, (numOf(i.value) ?? 0) + +b.dataset.d)); }
    if (b.classList.contains('bdel')) row.parentNode.removeChild(row);
    if (b.classList.contains('bclr')) row.querySelector('[name=be]').value = '';
    sync();
  });
  $('#badd').onclick = () => { $('#blist').insertAdjacentHTML('beforeend', bRow({ qty: 1, expiry: '' })); sync(); };
  const sync = () => {
    syncBatches();
    const c = supplyCat(f.querySelector('input[name=cat]:checked').value), unit = el('unit').value.trim(), by = f.elements.namedItem('lowBy').value;
    $$('.fstep .u:not([data-fixed])', f).forEach(u => { u.textContent = unit; });
    $$('.lowset', f).forEach(x => { x.hidden = x.dataset.for !== by; });
    // v612 加減格中間不能是空白（使用者：預設是 0 或 1，除非空白比較合理；門檻照 v584 預設 3）：新增、或換了提醒方式時，空白的門檻帶入 3；舊品項沒換方式就照舊
    if (isNew || by !== lowBy) $$(`.lowset[data-for="${by}"] .fstep input`, f).forEach(i => { if (!i.value.trim()) i.value = fmtNum(LOW_DEF); });
    $('#lowtxt').textContent = (LOWBY_OPTS.find(x => x[0] === by) || LOWBY_OPTS[2])[1];
    let note = '';
    const bk = curBK(), bname = el('sup_brand').value.trim();
    // 品牌或類別換了：門檻沒動過就帶入這個品牌設定過的門檻
    if (bk !== prevBK) { if (bk && !brandLowTouched && (bk in brandLow || btots[bk] && lowBy === 'brand')) el('brandLow').value = brandLowFor(bk) ?? ''; prevBK = bk; }
    // 同品牌同商品已經存過標籤：自動帶入（還沒自己點過標籤時）
    if (!tagsTouched && !curTags.length) {
      const twin = all.find(x => x.id !== s.id && !isCare(x) && el('sup_item').value.trim() && sameProduct(x, { brand: el('sup_brand').value, name: el('sup_item').value }) && tagsOf(x).length);
      if (twin) { curTags = tagsOf(twin); curTags.forEach(t => { if (!tags.includes(t)) tags.push(t); }); tagUI(); }
    }
    // v371 同品牌同商品存過開封後效期：自己還沒填時帶入（例如牙膏 6 個月）
    const odTw = isNew && !odTouched && el('sup_item').value.trim() ? all.find(x => x.id !== s.id && !isCare(x) && numOf(x.openDays) > 0 && sameProduct(x, { brand: el('sup_brand').value, name: el('sup_item').value })) : null;
    if (odTw && !odTwin) { el('openDays').value = fmtNum(+odTw.openDays); el('openUnit').value = odTw.openUnit === 'm' ? 'm' : 'd'; odTwin = true; }
    else if (!odTw && odTwin && !odTouched) { setOdCat(); odTwin = false; }
    drawThr();
    // v552 只留要使用者處理的提醒（沒選標籤、沒填品牌、單位不一致）；「剩 N 以下時提醒」「共用這個門檻」「另外還有 N 款」這類重複說明拿掉（使用者：廢話小字）
    const notes = [];
    if (by === 'tag' && !curTags.length) notes.push('請在上方「標籤」選一個或多個');
    else if (by === 'brand' && !bk) notes.push('請在上方填品牌');
    // v565 拿掉「單位不一致」警告：合計只算數量，不管單位（使用者要求）
    note = notes.join('\n');
    $('#lownote').textContent = note;
    const okName = !!el('sup_item').value.trim(), okTag = by !== 'tag' || curTags.length > 0, okBrand = by !== 'brand' || !!bk;
    $('#savebtn').disabled = !(okName && okTag && okBrand);
    $('#savehint').textContent = !okName ? '請輸入商品名稱' : !okTag ? '依標籤提醒要選標籤' : !okBrand ? '依品牌提醒要填品牌' : '';
  };
  // 標籤：點一下選、再點取消（可多選），「＋ 新增」加自己的；改名、刪除在「管理」頁
  function tagUI() {
    const k = f.querySelector('input[name=cat]:checked')?.value;
    const shown = tags.filter(t => curTags.includes(t) || (cs => !cs.size || cs.has(k))(tagCatsOf(t, all.filter(x => x.id !== s.id))));   // 已選的一定顯示
    $('#tagpick').innerHTML = shown.map(t => `<button type="button" class="tagbtn emchip ${curTags.includes(t) ? 'on' : ''}" data-t="${esc(t)}" data-emi="tag">${esc(t)}</button>`).join('')
      + `<button type="button" class="tagbtn add" data-add>＋ 新增</button>`;
  }
  // 依標籤提醒：每個選到的標籤一個門檻
  function drawThr() {
    const box = $('#tagthr'), unit = el('unit').value.trim();
    curTags.forEach(t => { if (!(t in tlVals)) tlVals[t] = (lowBy === 'tag' ? tagLowFor(t) : tagLow[t]) ?? (isNew || lowBy !== 'tag' ? fmtNum(LOW_DEF) : ''); });   // v612 新的標籤門檻預設 3
    const key = curTags.join('\u0001') + '|' + unit;
    if (box.dataset.k === key) return;
    box.dataset.k = key;
    box.innerHTML = curTags.length ? curTags.map(t => `<div class="frow"><span>${esc(t)}</span>
      ${stepHTML({ val: tlVals[t], unit, label: t + '提醒門檻', attrs: `data-b data-tl="${esc(t)}"` })}</div>`).join('')
      : '';
  }
  $('#tagthr').addEventListener('click', e => {
    const b = e.target.closest('button[data-d]'); if (!b) return;
    const st = b.closest('[data-tl]'), i = st.querySelector('input'), t = st.dataset.tl;
    i.value = fmtNum(Math.max(0, (numOf(i.value) ?? 0) + +b.dataset.d)); tlVals[t] = i.value; tlTouched.add(t); sync();
  });
  $('#tagthr').addEventListener('input', e => { const st = e.target.closest('[data-tl]'); if (st) { tlVals[st.dataset.tl] = e.target.value; tlTouched.add(st.dataset.tl); } });
  const saveTags = () => dbPut('kv', tags.slice(), 'supTags');
  $('#tagpick').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.add != null) { $('#tagadd').hidden = false; $('#tagnew').focus(); return; }
    const t = b.dataset.t;
    tagsTouched = true;
    const adding = !curTags.includes(t);
    curTags = adding ? [...curTags, t] : curTags.filter(x => x !== t);
    if (adding) tagDef(t);
    tagUI(); sync();
  });
  // v172：選了標籤、還沒自己改過補貨提醒時，帶入同類別、同標籤的其他物品上次的設定（依標籤＝共用門檻；依單品＝那款的門檻數量）
  function tagDef(t) {
    if (lowByTouched) return;
    const k = f.querySelector('input[name=cat]:checked').value;
    const same = all.filter(x => x.id !== s.id && !isCare(x) && catKeyOf(x) === k && tagsOf(x).includes(t));
    if (!same.length) return;
    const ref = same.filter(x => lowByOf(x) === 'tag').pop() || same.filter(x => lowByOf(x) === 'item' && numOrNull(x.lowAt) != null).pop();
    if (!ref) return;
    const by = lowByOf(ref);
    f.elements.namedItem('lowBy').value = by;
    if (by === 'tag') { if (!tlTouched.has(t)) tlVals[t] = tagLowFor(t) ?? fmtNum(LOW_DEF); }
    else el('lowAt').value = fmtNum(numOrNull(ref.lowAt));
  }
  const addTag = async () => {
    const t = $('#tagnew').value.trim().replace(/\s+/g, ' ');
    if (!t) return;
    if (!tags.includes(t)) { tags.push(t); await saveTags(); }
    tagsTouched = true;
    if (!curTags.includes(t)) curTags = [...curTags, t];
    $('#tagnew').value = ''; $('#tagadd').hidden = true; tagUI(); sync();
  };
  $('#tagok').onclick = addTag;
  $('#tagcancel').onclick = () => { $('#tagnew').value = ''; $('#tagadd').hidden = true; };
  $('#tagnew').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } });
  tagUI();
  wireForm(f, sync);
  el('brandLow').addEventListener('input', () => { brandLowTouched = true; });
  f.elements.namedItem('lowBy').addEventListener('change', () => { lowByTouched = true; });
  prevBK = curBK();
  el('catLow').addEventListener('input', () => { catLowTouched = true; });
  // v373 換類別：效期還沒自己改過就換成新類別的預設
  function setOdCat() { const cp = catOpenPeriod(f.querySelector('input[name=cat]:checked')?.value); el('openDays').value = cp ? fmtNum(cp.n) : ''; el('openUnit').value = cp && cp.u === 'm' ? 'm' : 'd'; }
  f.addEventListener('change', e => { if (e.target.name === 'cat' && !odTouched && !odTwin && !(numOf(s.openDays) > 0)) { setOdCat(); updSums(f); } });   // v532 用委派：編輯模式新增的類別也有效
  el('openDays').addEventListener('input', () => { odTouched = true; }); el('openUnit').addEventListener('change', () => { odTouched = true; });
  $$('#optopen .fstep button', f).forEach(b => b.addEventListener('click', () => { odTouched = true; }));
  $$('.fstep button', f).forEach(b => b.addEventListener('click', () => { const n = b.closest('.fstep').querySelector('input').name; if (n === 'catLow') catLowTouched = true; if (n === 'brandLow') brandLowTouched = true; }));
  f.addEventListener('change', e => { if (e.target.name === 'cat') tagUI(); });   // v540 換類別時標籤跟著換
  f.addEventListener('change', e => { const r = e.target; if (r.name !== 'cat') return;
    const c = supplyCat(r.value), d = catDef(c.k), pd = catDef(prevCat.k);
    $('#optopen').hidden = !canOpenCat(c.k) && !el('openedAt').value && !(numOf(s.openDays) > 0);
    if (!el('unit').value || el('unit').value === prevCat.unit || stockUnitsOf(prevCat.k).includes(el('unit').value)) el('unit').value = c.unit;   // 是上一類的選項就換成這一類的預設
    $('#ucust').hidden = true; setTimeout(unitChips);
    if (isNew) {
      if (numOrNull(el('lowAt').value) === pd.low) el('lowAt').value = d.low;
      const q0 = f.querySelector('input[name=bq]');
      if (q0 && numOrNull(q0.value) === pd.stock) q0.value = d.stock;
      // 補貨提醒：還沒自己改過就換成這一類上次存的設定（沒有的話一律依類別合計，v584）
      if (!lowByTouched) {
        const ld = lowDef[c.k], t = { lowAt: d.low }; applyLowDef(t, ld);
        const by = t.lowBy || 'cat';
        f.elements.namedItem('lowBy').value = by;
        el('lowAt').value = by === 'item' ? t.lowAt ?? '' : '';
      }
    }
    if (!catLowTouched) el('catLow').value = catShow(c.k, f.elements.namedItem('lowBy').value) ?? '';
    el('sup_item').placeholder = namePH(c.k);
    s.icon = null;
    if (!photo) $('#pv .supic').innerHTML = icOf(c.icon);
    // 規格：單位沒改過（空白或是上一類的預設）就換成這一類的預設
    const su = el('specUnit'), pu = specDef(prevCat.k);
    if (!su.value.trim() || su.value.trim() === pu) su.value = specDef(c.k);
    prevCat = c; specChips(); sync();
  });
  const specChips = () => {
    const k = f.querySelector('input[name=cat]:checked').value, cur = el('specUnit').value.trim();
    const list = cur && !specUnitsOf(k).includes(cur) ? sortUnitsFor(k, [...specUnitsOf(k), cur]) : specUnitsOf(k);   // 目前填的單位不在清單裡也顯示（v374 照英文在前、中文在後的順序插入，不再接在最後）
    $('#specchips').innerHTML = list.map(u => `<button type="button" data-u="${esc(u)}" data-emi="unit" class="emchip${u === cur ? ' on' : ''}">${esc(u)}</button>`).join('') + '<button type="button" class="emchip emnew" data-emadd data-emi="unit">＋ 單位</button>';
  };
  // v363 庫存單位：下拉選單（使用者從預覽選 D），最下面「其他…」自己輸入
  const unitChips = () => {
    const k = f.querySelector('input[name=cat]:checked').value, cur = el('unit').value.trim(), list = stockUnitsOf(k);
    if (cur && !list.includes(cur)) list.push(cur);
    const custom = !$('#ucust').hidden;
    $('#uval').textContent = cur || '未填'; $('#uval').hidden = custom; $('.upill').classList.toggle('uonly', custom);
    $('#usel').innerHTML = list.map(u => `<option value="${esc(u)}" ${u === cur && !custom ? 'selected' : ''}>${esc(u)}</option>`).join('') + `<option value="__other" ${custom ? 'selected' : ''}>其他…</option>`;
  };
  const setUnit = u => { el('unit').value = u; el('unit').dispatchEvent(new Event('input', { bubbles: true })); };
  $('#usel').addEventListener('change', e => {
    if (e.target.value === '__other') { $('#ucust').hidden = false; $('#ucin').value = ''; unitChips(); setTimeout(() => $('#ucin').focus(), 50); return; }
    $('#ucust').hidden = true; setUnit(e.target.value);
  });
  $('#ucin').addEventListener('input', e => { e.stopPropagation(); setUnit(e.target.value.trim()); });
  $('#ucin').addEventListener('blur', () => { $('#ucust').hidden = true; if (!$('#ucin').value.trim() && !el('unit').value) setUnit(stockUnitsOf(f.querySelector('input[name=cat]:checked').value)[0] || ''); unitChips(); });   // v365 打完（或點別處）就回到膠囊顯示新單位
  el('unit').addEventListener('input', unitChips);
  unitChips();
  $('#specchips').addEventListener('click', e => { const b = e.target.closest('button[data-u]'); if (!b) return; el('specUnit').value = b.dataset.u; specChips(); });
  el('specUnit').addEventListener('input', specChips);
  specChips();
  // v532 後台式編輯模式：類別格、規格單位、標籤點了直接編輯
  f._emEdit = (key, node) => {
    const curK = () => f.querySelector('input[name=cat]:checked')?.value;
    if (key.startsWith('cat:')) {
      const c = SUPPLY_CATS.find(x => x.k === key.slice(4)) || null;
      return openSupCatSheet(c, k => all.filter(x => catKeyOf(x) === k).length, (newK, toK) => {
        const was = curK(), keep = SUPPLY_CATS.some(x => x.k === was) ? was : (toK || SUPPLY_CATS[0].k);
        $('#catgrid').innerHTML = catGridHTML(keep);
        if (keep !== was) f.querySelector('input[name=cat]:checked')?.dispatchEvent(new Event('change', { bubbles: true }));
        specChips(); sync();
      });
    }
    if (key === 'unit') return openUnitPicker(curK(), specChips);
    if (key === 'tag') {
      const t = node.dataset.t;
      return nmTagSheet(t, tags.slice(), all, async v => {
        const saved = await dbGet('kv', 'supTags').catch(() => null);
        const nx = Array.isArray(saved) ? saved.slice() : tags.filter(x => x !== t).concat(v ? [v] : []);
        curTags = v ? [...new Set(curTags.map(x => x === t ? v : x))] : curTags.filter(x => x !== t);
        curTags.forEach(x => { if (!nx.includes(x)) nx.push(x); });
        tags.splice(0, tags.length, ...nx); tagUI(); sync();
      });
    }
  };
  wireSuggest(f, all.filter(x => !isCare(x) && x.id !== s.id), sync);
  wirePhoto(() => photo, p => { photo = p; }, () => supplyCat(f.querySelector('input[name=cat]:checked').value).icon);
  sync();

  // v516 開封清單（使用者從 pv=opn 選 C）：不用點開，每一包直接是「第 N 包 · 剩下 N 天｜刪除」小標題＋開封日期、備註兩列；
  // 原本展開後的「完成」和頁面最下面的「儲存」重複，拿掉。按儲存才生效。
  const eOpens = opensOf(s).map(o => ({ ...o }));
  const drawOpens = () => {
    const box = $('#oplist'); if (!box) return;
    box.innerHTML = eOpens.map((o, i) => `<div class="opc" data-i="${i}">
      <div class="frow daterow oprow ophd" data-d="${esc(o.d)}"><span>第 ${i + 1} 包</span><div class="dwrap"><span class="oprv"></span><button type="button" class="opdel" aria-label="刪除第 ${i + 1} 包">刪除</button></div></div>
      <div class="frow daterow"><span>開封日期</span><div class="dwrap"><input type="date" name="opd${i}" value="${esc(o.d)}" max="${today()}" required aria-label="開封日期"><button type="button" class="dclr" data-clr="opd${i}" tabindex="-1">清除</button></div></div>
      <div class="frow"><span>備註</span><input name="opn${i}" class="wide" value="${esc(o.note || '')}" autocomplete="off" aria-label="備註"></div></div>`).join('');
    el('openedAt').value = eOpens.map(o => o.d).filter(Boolean).sort()[0] || ''; f.dataset.nop = eOpens.length;
    if (typeof slashDates === 'function') slashDates(box);
    updSums(f);
  };
  $('#oplist').addEventListener('click', e => {
    const d = e.target.closest('.opdel'); if (!d) return;
    eOpens.splice(+d.closest('.opc').dataset.i, 1); drawOpens(); f.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const opEdit = e => {
    const c = e.target.closest('.opc'), o = c && eOpens[+c.dataset.i]; if (!o) return;
    if (/^opd\d/.test(e.target.name) && e.target.value) { o.d = e.target.value; c.querySelector('.ophd').dataset.d = o.d; el('openedAt').value = eOpens.map(x => x.d).filter(Boolean).sort()[0] || ''; updSums(f); }
    if (/^opn\d/.test(e.target.name)) o.note = e.target.value.trim();
  };
  $('#oplist').addEventListener('change', opEdit); $('#oplist').addEventListener('input', opEdit);
  $('#opadd').onclick = ev => { ev.preventDefault(); ev.stopPropagation(); eOpens.push({ id: uid(), d: today(), note: '', isNew: 1 }); drawOpens(); f.dispatchEvent(new Event('input', { bubbles: true })); };
  drawOpens();

  const collect = () => {
    const fd = new FormData(f), o = { ...s }, str = k => String(fd.get(k) || '').trim();
    for (const k of ['cat', 'unit', 'date', 'store', 'expiry', 'openedAt', 'note']) o[k] = str(k);
    o.name = str('sup_item'); o.brand = str('sup_brand');
    for (const k of ['lowAt', 'price', 'openDays', 'qtyBought']) o[k] = numOrNull(str(k));
    if (o.openDays > 0 && str('openUnit') === 'm') o.openUnit = 'm'; else Reflect.deleteProperty(o, 'openUnit');
    // v373 和類別預設一樣就不另外存（之後改類別預設會跟著變）
    { const cp = catOpenPeriod(o.cat); if (cp && o.openDays === cp.n && (o.openUnit === 'm' ? 'm' : 'd') === cp.u) { o.openDays = null; Reflect.deleteProperty(o, 'openUnit'); } }
    const rows = bRows().map(x => ({ qty: x.qty, expiry: x.expiry }));
    if (rows.some(x => x.qty != null)) setBatches(o, rows);
    else { o.stock = null; delete o.batches; o.expiry = rows[0]?.expiry || ''; }
    if (numOrNull(str('spec')) != null) { o.spec = numOrNull(str('spec')); o.specUnit = str('specUnit') || specDef(o.cat); }
    else { delete o.spec; delete o.specUnit; }
    o.mode = 'stock'; o.lowBy = str('lowBy') || 'item';
    if (o.lowBy === 'brand' && !o.brand) o.lowBy = 'item';
    delete o.tag;
    if (curTags.length) o.tags = curTags.slice(); else delete o.tags;
    if (o.lowBy === 'tag' && !curTags.length) o.lowBy = 'item';
    o.catIds = catIdsOf(fd, s);
    o.photo = photo;
    return o;
  };
  const saveCatLow = async o => {
    if (o.lowBy !== 'cat') return;
    const v = numOrNull(String(el('catLow').value).trim());
    const cur = await getCatLow();
    if (cur[o.cat] !== v) await dbPut('kv', { ...cur, [o.cat]: v }, 'supCatLow');
  };
  const saveTagLow = async o => {
    if (o.lowBy !== 'tag') return;
    const cur = await getTagLow(), nx = { ...cur };
    (o.tags || []).forEach(t => { const v = numOrNull(String(tlVals[t] ?? '').trim()); if (tlTouched.has(t) || !(t in cur)) nx[t] = v; });
    if (JSON.stringify(nx) !== JSON.stringify(cur)) await dbPut('kv', nx, 'supTagLow');
  };
  // 同品牌同商品的其他物品：標籤一起改成一樣
  const syncTwins = async o => {
    for (const x of await dbAll('supplies')) {
      if (x.id === o.id || isCare(x) || !sameProduct(x, o)) continue;
      if (JSON.stringify(tagsOf(x)) === JSON.stringify(o.tags || [])) continue;
      const y = { ...x }; delete y.tag;
      if ((o.tags || []).length) y.tags = o.tags.slice(); else { delete y.tags; if (y.lowBy === 'tag') y.lowBy = 'item'; }
      await dbPut('supplies', y);
    }
  };
  const saveBrandLow = async o => {
    if (o.lowBy !== 'brand' || !o.brand) return;
    const k = brandKey(o.cat, o.brand), v = numOrNull(String(el('brandLow').value).trim()), cur = await getBrandLow();
    if (cur[k] !== v) await dbPut('kv', { ...cur, [k]: v }, 'supBrandLow');
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const o = collect();
    if (!o.name) return toast('請先填款式／名稱');
    // v217 數量或開封日期有改：記一筆異動，日曆看得到
    const diff = batchDiff(isNew ? {} : s, o), dq = Math.round(diff.reduce((t, p) => t + p.qty, 0) * 100) / 100;
    if (diff.length && (isNew || dq !== 0)) addMove(o, { kind: isNew ? 'add' : 'adjust', qty: dq, parts: diff });   // 只改效期不記（v222）
    { const old = opensOf(s), list = [];
      for (const x of eOpens) { if (!x.d) continue; const n = { id: x.id, d: x.d, note: x.note, exp: x.exp }; if (x.isNew || !old.some(y => y.id === x.id)) { n.exp = nextOpenExp(o, list); addMove(o, { kind: 'open', date: x.d, qty: 0, oid: x.id }); } list.push(n); }
      setOpens(o, list); fixOpenExps(o, isNew ? [] : batchGroups(s).map(g => g[0])); trimOpens(o); }
    await dbPut('supplies', o); await saveCatLow(o); await saveTagLow(o); await saveBrandLow(o); await syncTwins(o);
    if (isNew) { try { localStorage.setItem('catlab-lastsupcat', JSON.stringify({ k: o.cat, at: Date.now() })); } catch (e) {} }
    const ld = await getLowDef(), nd = { lowBy: o.lowBy, lowAt: o.lowAt ?? null };
    if (JSON.stringify(ld[o.cat]) !== JSON.stringify(nd)) await dbPut('kv', { ...ld, [o.cat]: nd }, 'supLowDef');
    toast('已儲存');
    location.hash = backTo('#/supplies');
  };
  if (!isNew) {
    $('#del').onclick = async () => {
      if (!await askConfirm(`刪除「${supName(s)}」？\n${TRASH_NOTE}`, { ok: '刪除', danger: true })) return;
      await deleteSupply(s.id); toast(TRASH_TOAST); location.hash = backTo('#/supplies');
    };
    const ics = $('#ics');
    if (ics) ics.onclick = () => downloadICS(`${supName(s)} 到期`, s.expiry, `${supplyCat(s.cat).label}｜${brandName()}提醒`);
  }
}

/* 定期照護：名稱、多久一次、上次執行的日期（完成時才選扣哪些庫存） */
function careForm(s, isNew, cats, q) {
  let photo = s.photo || null, icon = s.icon || 'cycle', custom = isNew && s.preset === 'blank';   // v231 自訂：大圖示是迴紋針，點了選照片；其他：點了選系統圖案
  const tileIcon = () => custom ? 'clip' : icon;
  const hist = (s.log && s.log.length ? s.log : (s.history || []).map(d => ({ date: d }))).slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  render(`<form id="f" class="sform">
    ${isNew ? `<div class="flabel" style="margin:2px 4px 6px">常用</div>
      <div class="chips-nav scroll" id="cprow" style="margin:0 0 12px">${presetChipsHTML(s.preset)}</div>` : ''}
    <div class="card">
      ${photoPick(photo, tileIcon(), `<input name="care_nm" aria-label="名稱" required value="${esc(s.name)}" placeholder="名\u200b稱，例如：全盆換砂" class="bigname" autocomplete="off" autocorrect="off" spellcheck="false">`)}
      <nav class="seg segc cfreq" style="margin-top:10px"><button type="button" data-fq="days">每隔幾天</button><button type="button" data-fq="day">每天多次</button></nav>
      <div id="fqdays">
        <div class="frow" style="margin-top:8px"><span>多久一次</span>${stepperHTML('cycleDays', careTimes(s) ? '' : s.cycleDays ?? (isNew ? 1 : ''), '天', { label: '週期天數', fixed: 1 })}</div>
        <div class="chips" style="margin:2px 0 10px">${[7, 14, 30, 35, 60, 90].map(n => `<button type="button" class="chipbtn" data-days="${n}">${n} 天</button>`).join('')}</div>
      </div>
      <div id="fqday" hidden>
        <div class="frow" style="margin-top:8px"><span>每天幾次</span>${stepperHTML('perDay', careTimes(s)?.length || 2, '次', { label: '每天次數', fixed: 1 })}</div>
        <div class="ctimes" id="ctimes"></div>
      </div>
      <div class="frow daterow"><span>上次執行</span><div class="dwrap"><input type="date" name="lastDone" value="${esc(s.lastDone || today())}" max="${today()}"><button type="button" class="dclr" tabindex="-1" aria-hidden="true">清除</button></div></div>
      <div class="preview" id="cycprev"></div>
    </div>
    <div class="card" style="margin-top:12px">
      <label class="check"><input type="checkbox" name="paused" ${s.paused ? 'checked' : ''}> 暫停提醒</label>
      ${dateRow('結束日期', 'endDate', s.endDate || '')}
    </div>
    
    ${catsNoteHTML(s, cats)}
    ${isNew ? '' : `${hist.length ? `<div class="card" style="margin-top:12px"><div class="flabel" style="margin-top:0">完成紀錄</div>${hist.map(x => `<div class="hrow"><b>${sDate(x.date)}</b>
        <span class="muted small">${[(x.used || []).map(u => `${esc(u.name)} ${fmtNum(u.qty)}`).join('、'), esc(x.note || '')].filter(Boolean).join(' · ')}</span></div>`).join('')}</div>` : ''}
      ${delBtnHTML('刪除這個事項', 'id="del"')}`}
    <div class="savebar"><span id="savehint"></span><div class="sbbtns"><button type="button" class="btn" data-cancel>取消</button><button class="btn primary" id="savebtn">儲存</button></div></div>
  </form>`, { title: isNew ? '新增定期事項' : '編輯定期事項', back: '#/supplies?tab=care' });

  const f = $('#f'), el = n => f.elements.namedItem(n);
  let fq = careTimes(s) ? 'day' : 'days', times = careTimes(s) || ['08:00', '20:00'];
  const DEF_T = ['08:00', '20:00', '12:00', '16:00', '22:00', '06:00'];
  const drawTimes = () => {
    const n = Math.min(6, Math.max(2, numOf(el('perDay').value) || 2));
    while (times.length < n) times.push(DEF_T.find(x => !times.includes(x)) || '12:00');
    times = times.slice(0, n);
    $('#ctimes').innerHTML = times.map((t, i) => `<div class="frow"><span>第 ${i + 1} 次</span><input type="time" data-ti="${i}" value="${t}"></div>`).join('');
    $$('#ctimes [data-ti]').forEach(inp => inp.onchange = () => { times[+inp.dataset.ti] = inp.value; sync(); });
  };
  const draft = () => ({ ...s, mode: 'cycle', cycleDays: fq === 'day' ? 1 : numOf(el('cycleDays').value), lastDone: el('lastDone').value, perDay: fq === 'day' ? times.length : null, times: fq === 'day' ? times : null,
    paused: el('paused').checked, endDate: el('endDate').value });
  const sync = () => {
    const days = numOf(el('cycleDays').value), last = el('lastDone').value;
    $$('[data-fq]', f).forEach(b => b.classList.toggle('on', b.dataset.fq === fq));
    $('#fqdays').hidden = fq !== 'days'; $('#fqday').hidden = fq !== 'day';
    if (fq === 'day' && $$('#ctimes [data-ti]').length !== Math.min(6, Math.max(2, numOf(el('perDay').value) || 2))) drawTimes();
    const d = draft(), nx = nextCycle(d);
    $('#cycprev').textContent = d.paused || fq === 'day' ? '' : careEnded(d) ? '已過結束日期，不會提醒' : nx ? `下次：${sDate(nx)}（${dueTxt(nx)}）` : days > 0 && last ? '已到結束日期' : '';
    $$('[data-days]', f).forEach(b => b.classList.toggle('on', +b.dataset.days === days));
    // 備品欄位已拿掉（v112）；舊資料的 stock／lowAt／unit 保留不動
    $('#savehint').textContent = el('care_nm').value.trim() ? '' : '請輸入名稱'; $('#savebtn').disabled = !el('care_nm').value.trim();
  };
  wireForm(f, sync);
  $$('[data-days]', f).forEach(b => b.onclick = () => { el('cycleDays').value = b.dataset.days; sync(); });
  $$('[data-fq]', f).forEach(b => b.onclick = () => { fq = b.dataset.fq; if (fq === 'day') drawTimes(); else if (!el('cycleDays').value.trim()) el('cycleDays').value = 1;   // v612 加減格不留空白
    sync(); });
  if (fq === 'day') drawTimes();
  const showTile = wirePhoto(() => photo, p => { photo = p; }, tileIcon);
  // v274 拿掉「圖案 · 更換」那一列：點大圖示（右下角小鉛筆）一律開圖案選擇，最後一格「自己的照片」開照片圖庫／拍照／選擇檔案；選系統圖案時換掉照片
  $('#pv').classList.add('icedit'); $('#pv').title = '點擊圖示更換'; $('#pv').setAttribute('aria-label', '點擊圖示更換');
  const pickIcon = () => openIconPicker(photo ? '' : icon, n => {
    icon = n; custom = false; photo = null; showTile();
  }, null, () => $('#ph')?.click());
  $('#pv').addEventListener('click', e => { if (e.target.closest('input')) return; e.preventDefault(); pickIcon(); });
  const goCustom = () => { custom = true; $$('[data-p]', f).forEach(b => b.classList.toggle('on', b.dataset.p === 'blank')); if (!photo) showTile(); el('care_nm').focus(); };
  f.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return;
    if (b.dataset.p !== 'blank') return goReplace(`#/supply/new?t=care&p=${b.dataset.p}`);
    if (s.preset && s.preset !== 'blank') return goReplace('#/supply/new?t=care&p=blank');
    goCustom();
  });
  // v532 後台式編輯模式：常用項目點了直接改（名稱、圖案、預設天數），最後多一顆「＋ 新增」
  f._emEdit = key => openCarePresetSheet(CARE_PRESETS.find(p => p.id === key.slice(7)) || null, () => { const r = $('#cprow'); if (r) r.innerHTML = presetChipsHTML(s.preset); });
  sync();

  f.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(f), o = { ...s }, str = k => String(fd.get(k) || '').trim();
    for (const k of ['name', 'lastDone', 'note']) o[k] = str(k === 'name' ? 'care_nm' : k);
    for (const k of ['cycleDays']) o[k] = numOrNull(str(k));
    if (!o.name) return toast('請先填名稱');
    if (fq === 'day') {
      if (new Set(times).size < times.length) return toast('有重複的時間');
      o.cycleDays = 1; o.perDay = times.length; o.times = times.slice().sort();
    } else { delete o.perDay; delete o.times; }
    if (!(o.cycleDays > 0)) return toast('請填天數');   // v472 天數空白時提醒（使用者決定）
    delete o.sched; delete o.anchor;   // v417 拿掉「下次日期怎麼算」，一律從實際完成日起算
    if (fd.get('paused')) o.paused = true; else delete o.paused;
    if (str('endDate')) o.endDate = str('endDate'); else delete o.endDate;
    o.mode = 'cycle'; o.catIds = catIdsOf(fd, s); o.photo = photo; o.icon = icon;
    delete o.preset;
    await dbPut('supplies', o); toast('已儲存');
    location.hash = backTo('#/supplies?tab=care');
  };
  if (!isNew) $('#del').onclick = async () => {
    if (!await askConfirm(`刪除「${s.name}」？\n過去的完成紀錄（日常紀錄裡的）不會刪除。\n${TRASH_NOTE}`, { ok: '刪除', danger: true })) return;
    await deleteSupply(s.id); toast(TRASH_TOAST); location.hash = backTo('#/supplies?tab=care');
  };
}

/* ---------- v147 編輯物品類別（#/supplies/cats?from=）：名稱、圖案、預設單位、順序（長按拖曳）、新增、刪除 ---------- */
const SUPCAT_ICONS = ['bagfish', 'tinfish', 'pdrop', 'shrimp', 'pill', 'heartplus', 'litcat', 'cart2', 'shapes', 'fish', 'can', 'pouch', 'comb', 'box', 'toy'];
async function saveSupCats(list) {
  await dbPut('kv', list.map(c => ({ k: c.k, label: c.label, icon: c.icon, unit: c.unit, open: c.open !== false, od: c.od > 0 ? c.od : null, ou: c.ou === 'm' ? 'm' : 'd' })), 'supCats');
  SUPPLY_CATS = list;
}
async function viewSupCats(q) {
  const from = q.get('from') || '', back = /^#\/(suppl|settings)/.test(from) ? from : '#/supplies?tab=stock';
  const all = (await dbAll('supplies')).filter(s => !isCare(s));
  const cnt = k => all.filter(s => catKeyOf(s) === k).length;
  const custom = !!validSupCats(await dbGet('kv', 'supCats').catch(() => null));
  render(`    <div class="card scatlist" id="scl">${SUPPLY_CATS.map(c => `<div class="scrow" role="button" tabindex="0" data-id="${esc(c.k)}">
      <span class="supic" aria-hidden="true">${icOf(c.icon)}</span>
      <span class="scname"><b>${esc(c.label)}</b><small class="muted">預設單位 ${esc(c.unit)} · ${c.open === false ? '不記開封' : c.od > 0 ? `開封 ${periodTxt({ n: c.od, u: c.ou })}` : '記開封'}${cnt(c.k) ? ` · ${cnt(c.k)} 個品項` : ''}</small></span>
      <span class="chev">${ic('chevr')}</span></div>`).join('')}</div>
    ${gAddBtn('新增類別', 'id="scadd"')}
    ${custom ? `<div class="embtn" style="margin-top:18px"><button type="button" class="btn sm" id="screset">還原預設類別</button></div>` : ''}`,
    { title: '編輯類別', back });
  const box = $('#scl');
  enableReorder(box, async ids => {
    await saveSupCats(ids.map(k => SUPPLY_CATS.find(c => c.k === k)));
    toast('已調整順序');
  }, '.scrow');
  box.addEventListener('click', e => { const r = e.target.closest('.scrow'); if (r) openSupCatSheet(SUPPLY_CATS.find(c => c.k === r.dataset.id), cnt); });
  $('#scadd').onclick = () => openSupCatSheet(null, cnt);
  const rs = $('#screset');
  if (rs) rs.onclick = async () => {
    const gone = SUPPLY_CATS.filter(c => !BASE_CATS.some(b => b.k === c.k) && cnt(c.k));
    const msg = '類別的名稱、圖案、單位與順序都回到預設，自己新增的類別會移除。'
      + (gone.length ? `\n${gone.map(c => `「${c.label}」`).join('')}裡的品項會顯示在「${BASE_CATS[BASE_CATS.length - 1].label}」。` : '') + '\n品項資料不會刪除。';
    if (!await askConfirm(msg, { ok: '還原預設' })) return;
    await dbDel('kv', 'supCats'); await loadSupCats(); toast('已還原預設類別'); goReplace(location.hash);
  };
}
function openSupCatSheet(c, cnt, after) {   // v532 after：在表單裡改完不換頁，只重畫類別格
  const isNew = !c, cur = c ? { ...c } : { k: 'c' + uid(), label: '', icon: 'shapes', unit: '個', open: true, od: null, ou: 'd' };
  const n = isNew ? 0 : cnt(cur.k), last = SUPPLY_CATS.length < 2;
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<form class="sheet scsheet" role="dialog" aria-label="${isNew ? '新增類別' : '編輯類別'}"><div class="grab"></div>
    <h2 style="margin:0 0 12px">${isNew ? '新增類別' : '編輯類別'}</h2>
    <div class="scg"><span class="scl">圖案</span><div class="scicrow"><button type="button" class="scic" id="scic" aria-label="更換圖案">${icOf(cur.icon)}</button></div>
      <label class="scl" for="sc_lbl">名&#8203;稱</label><input id="sc_lbl" name="label" value="${esc(cur.label)}" maxlength="12" placeholder="例如：玩具" required autocomplete="off">
      <label class="scl" for="sc_unit">預設單位</label><input id="sc_unit" name="unit" value="${esc(cur.unit)}" maxlength="6" placeholder="個" autocomplete="off"></div>
    <div class="scopen"><label class="frow"><span>記錄開封</span><span class="switch"><input type="checkbox" name="open" ${cur.open !== false ? 'checked' : ''}><span></span></span></label>
      <div class="frow" id="scod" ${cur.open !== false ? '' : 'hidden'}><span>開封後效期</span><span class="odset"><input name="od" inputmode="decimal" value="${cur.od > 0 ? fmtNum(cur.od) : ''}" aria-label="開封後效期">
        <select name="ou" class="odunit" aria-label="單位"><option value="d">天</option><option value="m" ${cur.ou === 'm' ? 'selected' : ''}>個月</option></select></span></div></div>
    ${isNew ? '' : delBtnHTML('刪除這個類別', `id="scdel" ${last ? 'disabled' : ''}`)}
    ${cbarHTML(isNew ? '新增' : '儲存')}
  </form>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const f = ov.querySelector('form'), el = k => f.elements.namedItem(k), close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-a=cancel]')) close(); });
  el('open').onchange = () => { $('#scod', ov).hidden = !el('open').checked; };
  $('#scic', ov).onclick = () => openIconPicker(cur.icon, i => { cur.icon = i; $('#scic', ov).innerHTML = icOf(i); }, [['類別', SUPCAT_ICONS]]);
  f.onsubmit = async e => {
    e.preventDefault();
    const label = el('label').value.trim(), unit = el('unit').value.trim() || '個';
    if (!label) return toast('請輸入名稱');
    if (SUPPLY_CATS.some(x => x.k !== cur.k && x.label === label)) return toast('已經有同名的類別');
    const list = SUPPLY_CATS.map(x => ({ ...x }));
    const odv = numOf(el('od').value);
    const o = { ...cur, label, unit, open: el('open').checked, od: odv > 0 ? odv : null, ou: el('ou').value === 'm' ? 'm' : 'd' };
    if (isNew) list.push(o); else list[list.findIndex(x => x.k === cur.k)] = o;
    await saveSupCats(list); toast(isNew ? '已新增類別' : '已儲存'); close(); after ? after(cur.k) : goReplace(location.hash);
  };
  const del = $('#scdel', ov);
  if (del) del.onclick = async () => {
    const rest = SUPPLY_CATS.filter(x => x.k !== cur.k), to = rest[rest.length - 1];
    if (!await askConfirm(`刪除類別「${cur.label}」？${n ? `\n裡面的 ${n} 個品項不會刪除，會顯示在「${to.label}」，可以再編輯改到其他類別；還原類別後會回到原本的類別。` : ''}\n${TRASH_NOTE}`, { ok: '刪除', danger: true })) return;
    await trashSetting('supcat', { ...cur }, cur.label, cur.icon); await saveSupCats(rest); toast(TRASH_TOAST); close(); after ? after(null, to.k) : goReplace(location.hash);
  };
}

/* v148 品牌、商品名稱打字時列出存過的資料（不分大小寫，開頭符合的排前面）；只有這兩欄。
   欄位名稱不用 name／brand，避免 iPhone 跳出「自動填寫聯絡人」 */
// 品牌、商品名稱、規格：點欄位就列出同類別存過的內容（v163），打字時跟著篩選；資料來源只有物品庫存的其他品項
function wireSuggest(f, pool, after) {
  const el = n => f.elements.namedItem(n), norm = v => String(v || '').trim().replace(/\s+/g, ' ');
  const curCat = () => f.querySelector('input[name=cat]:checked')?.value;
  const inCat = () => pool.filter(x => catKeyOf(x) === curCat());
  // 同樣的內容只列一次（不分大小寫），用過越多次的排越前面
  const uniq = arr => { const m = new Map(); arr.forEach(x => { if (!x.v) return; const k = x.v.toLowerCase(), o = m.get(k); if (o) { o.n++; o.hit = Math.max(o.hit || 0, x.hit || 0); } else m.set(k, { ...x, n: 1 }); }); return [...m.values()]; };
  const order = (a, b) => (b.hit || 0) - (a.hit || 0) || b.n - a.n || a.v.localeCompare(b.v, 'zh-Hant');
  const match = (list, t) => {
    const lt = t.toLowerCase();
    if (!lt) return list.sort(order);
    return list.filter(x => x.v.toLowerCase().includes(lt) && x.v.toLowerCase() !== lt)
      .sort((a, b) => (a.v.toLowerCase().startsWith(lt) ? 0 : 1) - (b.v.toLowerCase().startsWith(lt) ? 0 : 1) || order(a, b));
  };
  const specOf = x => numOf(x.spec) != null ? `${fmtNum(numOf(x.spec))} ${x.specUnit || specDef(catKeyOf(x))}`.trim() : '';
  const lists = {
    brand: () => uniq(inCat().map(x => ({ v: norm(x.brand) }))),
    // 商品名稱：品牌相同的排前面；選了會順便帶入品牌（品牌還沒填時）
    // v179：品牌有填時只列同類別、同品牌（不分大小寫）記錄過的商品名稱；品牌還沒填時列出這一類全部，選了順便帶入品牌
    name: () => { const b = norm(el('sup_brand').value).toLowerCase();
      return uniq(inCat().filter(x => !b || norm(x.brand).toLowerCase() === b).map(x => ({ v: norm(x.name), brand: norm(x.brand) }))); },
    // 規格：數字＋單位一起選
    // v185：規格列出這一類用過的全部容量，同品牌同商品的排最前面、同品牌其次（v180 只列完全同款，新商品就一筆都沒有）
    spec: () => { const b = norm(el('sup_brand').value).toLowerCase(), n = norm(el('sup_item').value).toLowerCase();
      return uniq(inCat().map(x => { const sb = !!b && norm(x.brand).toLowerCase() === b, sn = !!n && norm(x.name).toLowerCase() === n;
        return { v: specOf(x), spec: numOf(x.spec), unit: x.specUnit || specDef(catKeyOf(x)), hit: sb && sn ? 2 : sb || (!b && sn) ? 1 : 0 }; })); },
  };
  for (const k of ['brand', 'name', 'spec']) {
    const inp = el({ spec: 'spec', brand: 'sup_brand', name: 'sup_item' }[k]), box = $('#sg-' + k, f);
    if (!inp || !box) continue;
    let hideT = 0;
    // v185：點進欄位時列出全部（已填內容的欄位也是，方便換成別的）；打字時才篩選；這一類還沒有記錄時顯示一行說明
    const EMPTY = { brand: '這一類還沒有記錄過品牌', name: '還沒有記錄過這個品牌的商品', spec: '這一類還沒有記錄過規格' };
    const show = all => {
      const t = norm(inp.value), cur = k === 'spec' ? norm(t + ' ' + el('specUnit').value) : t, m = all ? lists[k]().filter(x => x.v.toLowerCase() !== cur.toLowerCase()).sort(order) : match(lists[k](), t);
      if (!m.length) { box.hidden = !(all && !t); box.innerHTML = `<div class="sgempty">${EMPTY[k]}</div>`; box._m = []; return; }
      box.hidden = false;
      box.innerHTML = m.map((x, i) => `<button type="button" data-i="${i}">${esc(x.v)}${k === 'name' && x.brand && !norm(el('sup_brand').value) ? `<small>${esc(x.brand)}</small>` : ''}</button>`).join('');
      box._m = m; box.scrollTop = 0;
    };
    // v185：清單在欄位下方，iPhone 跳出鍵盤後常被鍵盤或底部儲存列擋住，看起來像沒有列出：等鍵盤出來後把清單捲進看得到的範圍
    const reveal = () => setTimeout(() => {
      if (box.hidden || document.activeElement !== inp) return;
      const vh = window.visualViewport ? visualViewport.height : innerHeight, bar = document.querySelector('.savebar');
      const bottom = vh - (bar && getComputedStyle(bar).position === 'fixed' && bar.getBoundingClientRect().top < vh ? vh - bar.getBoundingClientRect().top : 0) - 8;
      const r = box.getBoundingClientRect(), need = Math.min(r.bottom - bottom, inp.getBoundingClientRect().top - 70);
      if (need > 0) window.scrollBy({ top: need, behavior: 'smooth' });
    }, 350);
    inp.addEventListener('input', () => { clearTimeout(hideT); show(false); });
    inp.addEventListener('focus', () => { clearTimeout(hideT); show(true); reveal(); });
    inp.addEventListener('blur', () => { hideT = setTimeout(() => { box.hidden = true; }, 150); });
    // 按下時不讓輸入框失去焦點，鍵盤不會收起又跳出（清單可以上下捲）
    box.addEventListener('mousedown', e => e.preventDefault());
    box.addEventListener('click', e => {
      const b = e.target.closest('button[data-i]'); if (!b) return;
      const x = box._m[+b.dataset.i];
      if (k === 'spec') { inp.value = fmtNum(x.spec); el('specUnit').value = x.unit; el('specUnit').dispatchEvent(new Event('input', { bubbles: true })); }
      else inp.value = x.v;
      if (k === 'name' && x.brand && !norm(el('sup_brand').value)) el('sup_brand').value = x.brand;
      box.hidden = true; after && after();
    });
  }
}

/* ---------- 品牌、商品與標籤（v159，#/supplies/names）：改名稱、標籤後同名的物品全部一起套用 ---------- */
async function viewSupNames(q) {
  const from = q.get('from') || '', back = /^#\/(suppl|settings)/.test(from) ? from : '#/supplies?tab=stock';
  const all = (await dbAll('supplies')).filter(s => !isCare(s)), tags = await getTags();
  tagsOfAll(all).forEach(t => { if (!tags.includes(t)) tags.push(t); });
  // 品牌分組（不分大小寫、多餘空白），顯示最常用的寫法
  const groups = new Map();
  for (const s of all) {
    const bk = normName(s.brand);
    if (!groups.has(bk)) groups.set(bk, { key: bk, names: new Map(), spell: {} });
    const g = groups.get(bk), b = String(s.brand || '').trim();
    g.spell[b] = (g.spell[b] || 0) + 1;
    const nk = normName(s.name);
    if (!g.names.has(nk)) g.names.set(nk, { key: nk, items: [] });
    g.names.get(nk).items.push(s);
  }
  const spellOf = g => Object.entries(g.spell).sort((a, b) => b[1] - a[1])[0][0];
  const list = [...groups.values()].sort((a, b) => (a.key === '') - (b.key === '') || spellOf(a).localeCompare(spellOf(b), 'zh-Hant'));
  const open = new Set((q.get('open') || '').split('\u0001').filter(Boolean));
  const tagCnt = t => all.filter(s => tagsOf(s).includes(t)).length;
  render(`${pvNamesOn() ? '' : '<p class="muted small" style="margin:4px 2px 10px">同名的品項會一起改</p>'}
    <div class="sethd">${pvNamesOn() ? '品牌' : '品牌與商品'}</div>
    ${list.length ? `<div class="setlist" id="nmb">${list.map(g => {
      const b = spellOf(g), ns = [...g.names.values()].sort((x, y) => x.items[0].name.localeCompare(y.items[0].name, 'zh-Hant')), on = open.has(g.key) || list.length === 1;
      if (pvNamesOn()) return `<div class="nmgrp"><button type="button" class="setrow" data-bs="${esc(g.key)}"><span class="settx"><b>${b ? esc(b) : '<span class="muted">（沒填品牌）</span>'}</b><small>${ns.length} 種商品 · ${ns.reduce((n, x) => n + x.items.length, 0)} 筆</small></span>${setChev()}</button></div>`;
      return `<div class="nmgrp"><button type="button" class="setrow" data-g="${esc(g.key)}"><span class="settx"><b>${b ? esc(b) : '<span class="muted">（沒填品牌）</span>'}</b><small>${ns.length} 種商品 · ${ns.reduce((n, x) => n + x.items.length, 0)} 筆</small></span><span class="setchev${on ? ' dn' : ''}">${ic('chev')}</span></button>
        ${on ? `<div class="nmsub">${b ? `<button type="button" class="nmrow nmbrand" data-brand="${esc(g.key)}"><span>${ic('pencil', 'ic-s')} 修改品牌名稱</span></button>` : ''}
          ${ns.map(n => { const s0 = n.items[0], tg = [...new Set(n.items.flatMap(tagsOf))];
            return `<button type="button" class="nmrow" data-brand="${esc(g.key)}" data-name="${esc(n.key)}"><span class="settx"><b>${esc(s0.name)}</b>
              <small>${esc(supplyCat(s0.cat).label)}${n.items.length > 1 ? ` · ${n.items.length} 筆` : ''}</small>${tg.length ? `<span class="nmtags">${tg.map(t => `<span class="stag">${esc(t)}</span>`).join('')}</span>` : ''}</span>${setChev()}</button>`; }).join('')}</div>` : ''}</div>`;
    }).join('')}</div>` : '<div class="setlist setpad muted small">還沒有品項</div>'}
    <div class="sethd">標籤</div>
    <div class="setlist" id="nmt">${tags.map(t => `<button type="button" class="setrow" data-tag="${esc(t)}"><span class="settx"><b>${esc(t)}</b><small>${tagCnt(t) ? `${tagCnt(t)} 個品項` : '還沒有品項'}</small></span>${setChev()}</button>`).join('')}
      <button type="button" class="setrow gadd" id="nmadd">${gAddInner('新增標籤')}</button></div>`,
    { title: '編輯名稱', back });
  const reload = extra => { const u = new URLSearchParams(q); if (extra != null) u.set('open', extra); goReplace('#/supplies/names?' + u.toString()); };
  $('#nmb')?.addEventListener('click', e => {
    const bs = e.target.closest('[data-bs]');
    if (bs) {   // v531 預覽：品牌面板＝品牌名稱可以直接改，下面列出這個品牌的商品，點商品改商品名稱與標籤
      const grp = groups.get(bs.dataset.bs), b = spellOf(grp), items = [...grp.names.values()].flatMap(n => n.items);
      const ns = [...grp.names.values()].sort((x, y) => x.items[0].name.localeCompare(y.items[0].name, 'zh-Hant'));
      const extra = `<div class="sethd" style="margin:16px 0 6px">商品（${ns.length}）</div><div class="setlist nmpl">${ns.map(n => `<button type="button" class="setrow" data-pn="${esc(n.key)}"><span class="settx"><b>${esc(n.items[0].name)}</b><small>${esc(supplyCat(n.items[0].cat).label)}${n.items.length > 1 ? ` · ${n.items.length} 筆` : ''}</small></span>${setChev()}</button>`).join('')}</div>`;
      if (!b) {   // 沒填品牌：只列商品
        const sh = nmSheet('沒填品牌的商品', '', () => {}, extra);
        sh.ov.querySelector('.cbar .btn.primary')?.remove(); const cx = sh.ov.querySelector('.cbar [data-a=cancel]'); if (cx) { cx.textContent = '關閉'; cx.classList.add('block'); }
        sh.ov.querySelector('.nmpl').onclick = ev => { const r = ev.target.closest('[data-pn]'); if (!r) return; sh.close(); nmProductSheet(grp.names.get(r.dataset.pn).items, tags, () => reload()); };
        return;
      }
      return nmBrandSheet(b, items, () => reload(), { title: b, extra, onOpen: sh => {
        sh.ov.querySelector('.nmpl').onclick = ev => { const r = ev.target.closest('[data-pn]'); if (!r) return; sh.close(); nmProductSheet(grp.names.get(r.dataset.pn).items, tags, () => reload()); };
      } });
    }
    const g = e.target.closest('[data-g]');
    if (g) { const k = g.dataset.g; open.has(k) ? open.delete(k) : open.add(k); return reload([...open].join('\u0001')); }
    const r = e.target.closest('.nmrow'); if (!r) return;
    const grp = groups.get(r.dataset.brand);
    if (r.classList.contains('nmbrand')) return nmBrandSheet(spellOf(grp), [...grp.names.values()].flatMap(n => n.items), () => reload());
    nmProductSheet(grp.names.get(r.dataset.name).items, tags, () => reload());
  });
  $('#nmt').addEventListener('click', e => {
    if (e.target.closest('#nmadd')) return nmTagSheet(null, tags, all, () => reload());
    const r = e.target.closest('[data-tag]'); if (r) nmTagSheet(r.dataset.tag, tags, all, () => reload());
  });
}
const tagsOfAll = all => [...new Set(all.flatMap(tagsOf))];
function nmSheet(title, body, onOk, extra = '') {
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<form class="sheet nmsheet" role="dialog" aria-label="${esc(title)}"><div class="grab"></div><h2 style="margin:0 0 12px">${esc(title)}</h2>${body}
    ${extra}${cbarHTML()}</form>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const f = ov.querySelector('form'), close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-a=cancel]')) close(); });
  f.onsubmit = async e => { e.preventDefault(); if (await onOk(f) !== false) close(); };
  return { ov, f, close };
}
// 改品牌名稱：這個品牌的物品全部改，依品牌提醒的門檻跟著搬
function nmBrandSheet(brand, items, after, opt = {}) {
  const sh = nmSheet(opt.title || '修改品牌名稱', `<label class="field"><span>品牌名稱</span><input name="v" value="${esc(brand)}" maxlength="40" required autocomplete="off"></label>
    <p class="muted small" style="margin:6px 0 0">${items.length} 個品項會一起改。</p>`, async f => {
    const v = f.elements.namedItem('v').value.trim().replace(/\s+/g, ' ');
    if (!v) { toast('請輸入品牌名稱'); return false; }
    if (v === brand) return;
    const bl = await getBrandLow(), nb = { ...bl };
    for (const s of items) {
      const ok = brandKey(catKeyOf(s), s.brand), nk = brandKey(catKeyOf(s), v);
      if (ok in bl && !(nk in nb)) nb[nk] = bl[ok];
      await dbPut('supplies', { ...s, brand: v });
    }
    if (JSON.stringify(nb) !== JSON.stringify(bl)) await dbPut('kv', nb, 'supBrandLow');
    toast(`已改成「${v}」`); after();
  }, opt.extra || '');
  opt.onOpen?.(sh);
}
// 改商品名稱與標籤：同品牌同商品的物品全部一起改
function nmProductSheet(items, tags, after) {
  const s0 = items[0];
  let cur = [...new Set(items.flatMap(tagsOf))];
  const pick = () => tags.map(t => `<button type="button" class="tagbtn ${cur.includes(t) ? 'on' : ''}" data-t="${esc(t)}">${esc(t)}</button>`).join('');
  const { ov } = nmSheet('修改商品', `<label class="field"><span>商品名稱${s0.brand ? `<small class="muted">（${esc(s0.brand)}）</small>` : ''}</span><input name="v" value="${esc(s0.name)}" maxlength="60" required autocomplete="off"></label>
    <div class="flabel" style="margin-top:12px">標籤<small>（可多選）</small></div><div class="tagpick" id="nmpick">${pick()}</div>
    <p class="muted small" style="margin:8px 0 0">${items.length > 1 ? `${items.length} 個同名的品項會一起改。` : ''}</p>`, async f => {
    const v = f.elements.namedItem('v').value.trim().replace(/\s+/g, ' ');
    if (!v) { toast('請輸入商品名稱'); return false; }
    for (const s of items) {
      const y = { ...s, name: v }; delete y.tag;
      if (cur.length) y.tags = cur.slice(); else { delete y.tags; if (y.lowBy === 'tag') y.lowBy = 'item'; }
      await dbPut('supplies', y);
    }
    toast('已儲存'); after();
  });
  $('#nmpick', ov).addEventListener('click', e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    const t = b.dataset.t; cur = cur.includes(t) ? cur.filter(x => x !== t) : [...cur, t];
    $('#nmpick', ov).innerHTML = pick();
  });
}
// 標籤：新增、改名（物品與門檻一起改）、刪除（從物品拿掉）
function nmTagSheet(tag, tags, all, after) {
  const used = tag ? all.filter(s => tagsOf(s).includes(tag)) : [];
  const { ov, close } = nmSheet(tag ? '修改標籤' : '新增標籤', `<label class="field"><span>標籤名稱</span><input name="v" value="${esc(tag || '')}" maxlength="12" required autocomplete="off" placeholder="例如：豆腐砂"></label>
    ${tag ? `<p class="muted small" style="margin:6px 0 0">${used.length ? `${used.length} 個品項有這個標籤，改名會一起改。` : '還沒有品項用這個標籤。'}</p>` : ''}`, async f => {
    const v = f.elements.namedItem('v').value.trim().replace(/\s+/g, ' ');
    if (!v) { toast('請輸入標籤名稱'); return false; }
    if (v !== tag && tags.includes(v) && !tag) { toast('已經有這個標籤'); return false; }
    const list = tags.slice();
    if (!tag) { list.push(v); await dbPut('kv', list, 'supTags'); toast('已新增標籤'); return after(v); }
    if (v === tag) return;
    const i = list.indexOf(tag); if (i >= 0) list.splice(i, 1, ...(list.includes(v) ? [] : [v]));
    await dbPut('kv', list, 'supTags');
    const tl = await getTagLow();
    if (tag in tl) { const nx = { ...tl }; if (!(v in nx)) nx[v] = tl[tag]; delete nx[tag]; await dbPut('kv', nx, 'supTagLow'); }
    for (const s of used) { const y = { ...s }; delete y.tag; y.tags = [...new Set(tagsOf(s).map(t => t === tag ? v : t))]; await dbPut('supplies', y); }
    toast(`已改成「${v}」`); after(v);
  }, tag ? delBtnHTML('刪除這個標籤', 'id="nmdel"') : '');
  const del = $('#nmdel', ov);
  if (del) del.onclick = async () => {
    if (!await askConfirm(`刪除標籤「${tag}」？${used.length ? `\n${used.length} 個品項會移除這個標籤，品項本身不會刪除。` : ''}`, { ok: '刪除', danger: true })) return;
    await dbPut('kv', tags.filter(t => t !== tag), 'supTags');
    const tl = await getTagLow(); if (tag in tl) { const nx = { ...tl }; delete nx[tag]; await dbPut('kv', nx, 'supTagLow'); }
    for (const s of used) {
      const y = { ...s }; delete y.tag; const rest = tagsOf(s).filter(t => t !== tag);
      if (rest.length) y.tags = rest; else { delete y.tags; if (y.lowBy === 'tag') y.lowBy = 'item'; }
      await dbPut('supplies', y);
    }
    toast('已刪除標籤'); close(); after(null);
  };
}
