'use strict';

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

/* ================= 檢驗項目與預設參考範圍 ================= */
// 參考範圍為常見貓用數值，各檢驗所不同，可在「設定」或每份報告裡修改
const GROUPS = ['血球', '白血球比例', '腎臟', '肝膽', '蛋白質', '血糖血脂', '胰臟／肌肉', '電解質／礦物質',
  '血氣分析', '心臟', '內分泌', '發炎', '凝血', '腸胃吸收', '傳染病快篩', '其他'];
// 新增報告時預設展開的分類（其他分類收合，有填才展開）
const CORE_GROUPS = ['血球', '腎臟', '肝膽', '蛋白質', '血糖血脂', '電解質／礦物質'];
// [縮寫, 名稱, 單位, 下限, 上限, 分類, 其他設定]
// 下限／上限留 null 的項目：各儀器差異大，以報告上的範圍為準
// qual = 陰性／陽性；snap = 可以填數值，也可以填 Normal／Abnormal
const DEFAULT_ITEMS = [
  ['RBC', '紅血球', 'M/µL', 6.54, 12.2, '血球'],
  ['HCT', '血容比', '%', 30.3, 52.3, '血球'],
  ['HGB', '血紅素', 'g/dL', 9.8, 16.2, '血球'],
  ['MCV', '平均紅血球體積', 'fL', 35.9, 53.1, '血球'],
  ['MCH', '平均紅血球血紅素', 'pg', 11.8, 17.3, '血球'],
  ['MCHC', '平均紅血球血紅素濃度', 'g/dL', 28.1, 35.8, '血球'],
  ['RDW', '紅血球分布寬度', '%', 15, 27, '血球'],
  ['RETIC', '網狀紅血球', 'K/µL', 3, 50, '血球'],
  ['RETIC-HGB', '網狀紅血球血紅素', 'pg', 13.2, 20.8, '血球', { key: 'RETHGB' }],
  ['WBC', '白血球', 'K/µL', 2.87, 17.02, '血球'],
  ['NEU', '嗜中性球', 'K/µL', 2.3, 10.29, '血球'],
  ['LYM', '淋巴球', 'K/µL', 0.92, 6.88, '血球'],
  ['MONO', '單核球', 'K/µL', 0.05, 0.67, '血球'],
  ['EOS', '嗜酸性球', 'K/µL', 0.17, 1.57, '血球'],
  ['BASO', '嗜鹼性球', 'K/µL', 0.01, 0.26, '血球'],
  ['PLT', '血小板', 'K/µL', 151, 600, '血球'],
  ['MPV', '平均血小板體積', 'fL', 11.4, 21.6, '血球'],
  ['PCT', '血小板容積比', '%', 0.17, 0.86, '血球'],
  ['PDW', '血小板分布寬度', '', null, null, '血球'],
  ['NEU%', '嗜中性球比例', '%', null, null, '白血球比例', { key: 'NEUP' }],
  ['LYM%', '淋巴球比例', '%', null, null, '白血球比例', { key: 'LYMP' }],
  ['MONO%', '單核球比例', '%', null, null, '白血球比例', { key: 'MONOP' }],
  ['EOS%', '嗜酸性球比例', '%', null, null, '白血球比例', { key: 'EOSP' }],
  ['BASO%', '嗜鹼性球比例', '%', null, null, '白血球比例', { key: 'BASOP' }],
  ['BUN', '尿素氮', 'mg/dL', 16, 36, '腎臟'],
  ['CREA', '肌酸酐', 'mg/dL', 0.8, 2.4, '腎臟'],
  ['SDMA', '對稱性二甲基精胺酸', 'µg/dL', 0, 14, '腎臟'],
  ['PHOS', '無機磷', 'mg/dL', 3.1, 7.5, '腎臟'],
  ['ALT', '丙胺酸轉胺酶', 'U/L', 12, 130, '肝膽'],
  ['AST', '天門冬胺酸轉胺酶', 'U/L', 0, 48, '肝膽'],
  ['ALKP', '鹼性磷酸酶', 'U/L', 14, 111, '肝膽'],
  ['GGT', 'γ-麩胺醯轉移酶', 'U/L', 0, 4, '肝膽'],
  ['TBIL', '總膽紅素', 'mg/dL', 0, 0.9, '肝膽'],
  ['DBIL', '直接膽紅素', 'mg/dL', null, null, '肝膽'],
  ['NH3', '血氨', 'µmol/L', 0, 95, '肝膽'],
  ['BA', '膽汁酸', 'µmol/L', null, null, '肝膽'],
  ['TP', '總蛋白', 'g/dL', 5.7, 8.9, '蛋白質'],
  ['ALB', '白蛋白', 'g/dL', 2.2, 4.0, '蛋白質'],
  ['GLOB', '球蛋白', 'g/dL', 2.8, 5.1, '蛋白質'],
  ['A/G', '白蛋白／球蛋白比值', '', 0.5, null, '蛋白質', { key: 'AG' }],
  ['GLU', '血糖', 'mg/dL', 74, 159, '血糖血脂'],
  ['FRU', '果糖胺', 'µmol/L', 191, 349, '血糖血脂'],
  ['CHOL', '膽固醇', 'mg/dL', 65, 225, '血糖血脂'],
  ['TRIG', '三酸甘油酯', 'mg/dL', 10, 114, '血糖血脂'],
  ['fPL', '貓胰臟特異性脂肪酶', 'µg/L', 0, 3.5, '胰臟／肌肉', { snap: true }],
  ['LIPA', '脂肪酶', 'U/L', 100, 1400, '胰臟／肌肉'],
  ['AMYL', '澱粉酶', 'U/L', 500, 1500, '胰臟／肌肉'],
  ['CK', '肌酸激酶', 'U/L', 0, 314, '胰臟／肌肉'],
  ['LDH', '乳酸去氫酶', 'U/L', null, null, '胰臟／肌肉'],
  ['Na', '鈉', 'mmol/L', 150, 165, '電解質／礦物質'],
  ['K', '鉀', 'mmol/L', 3.5, 5.8, '電解質／礦物質'],
  ['Cl', '氯', 'mmol/L', 112, 129, '電解質／礦物質'],
  ['Ca', '總鈣', 'mg/dL', 7.8, 11.3, '電解質／礦物質'],
  ['iCa', '離子鈣', 'mmol/L', 1.1, 1.4, '電解質／礦物質'],
  ['Mg', '鎂', 'mg/dL', null, null, '電解質／礦物質'],
  ['Na/K', '鈉鉀比', '', 27, null, '電解質／礦物質', { key: 'NAK' }],
  ['pH', '酸鹼值', '', 7.24, 7.4, '血氣分析'],
  ['pCO2', '二氧化碳分壓', 'mmHg', null, null, '血氣分析'],
  ['HCO3-', '碳酸氫根', 'mmol/L', 16, 24, '血氣分析', { key: 'HCO3' }],
  ['tCO2', '總二氧化碳', 'mmol/L', 16, 25, '血氣分析'],
  ['AnGap', '陰離子間隙', 'mmol/L', null, null, '血氣分析'],
  ['Lactate', '乳酸', 'mmol/L', 0, 2.5, '血氣分析', { key: 'LAC' }],
  ['NT-proBNP', '貓心臟生物標記', 'pmol/L', 0, 100, '心臟', { key: 'PROBNP', snap: true }],
  ['fTnI', '心肌旋轉蛋白 I', 'ng/mL', null, null, '心臟'],
  ['T4', '總甲狀腺素', 'µg/dL', 0.8, 4.7, '內分泌'],
  ['fT4', '游離甲狀腺素', '', null, null, '內分泌'],
  ['TSH', '促甲狀腺素', 'ng/mL', null, null, '內分泌'],
  ['Cortisol', '皮質醇', 'µg/dL', null, null, '內分泌', { key: 'CORT' }],
  ['SAA', '血清澱粉樣蛋白 A', 'µg/mL', 0, 5, '發炎'],
  ['AGP', 'α1-酸性糖蛋白', 'µg/mL', null, null, '發炎'],
  ['PT', '凝血酶原時間', '秒', null, null, '凝血'],
  ['aPTT', '部分凝血活酶時間', '秒', null, null, '凝血'],
  ['fTLI', '胰蛋白酶樣免疫反應物', 'µg/L', null, null, '腸胃吸收', { key: 'TLI' }],
  ['B12', '維生素 B12（鈷胺素）', '', null, null, '腸胃吸收'],
  ['Folate', '葉酸', 'µg/L', null, null, '腸胃吸收', { key: 'FOL' }],
  ['FIV', '貓愛滋病毒抗體', '', null, null, '傳染病快篩', { qual: true }],
  ['FeLV', '貓白血病病毒抗原', '', null, null, '傳染病快篩', { qual: true }],
].map(([abbr, name, unit, lo, hi, group, x = {}]) => ({ key: x.key || abbr.toUpperCase(), abbr, name, unit, lo, hi, group, ...(x.qual ? { qual: true } : {}), ...(x.snap ? { snap: true } : {}) }));
const WEIGHT_ITEM = { key: 'WEIGHT', abbr: '體重', name: '體重', unit: 'kg', lo: null, hi: null, group: '體重' };
const CHART_GROUPS = [...GROUPS, '體重'];

const EVENT_TYPES = [
  { k: 'diet', label: '飲食', icon: '🍽️' },
  { k: 'water', label: '飲水', icon: '🚰' },
  { k: 'stool', label: '排便', icon: '💩' },
  { k: 'urine', label: '排尿', icon: '🚽' },
  { k: 'weight', label: '體重', icon: '⚖️' },
  { k: 'symptom', label: '症狀', icon: '🤒' },
  { k: 'med', label: '用藥', icon: '💊' },
  { k: 'visit', label: '看診', icon: '🏥' },
  { k: 'vaccine', label: '疫苗／驅蟲', icon: '💉' },
  { k: 'treatment', label: '治療', icon: '💧' },
  { k: 'other', label: '其他', icon: '📝' },
];
const evType = k => EVENT_TYPES.find(t => t.k === k) || EVENT_TYPES[EVENT_TYPES.length - 1];

async function getItems() {
  const saved = await dbGet('kv', 'items');
  if (!saved) return DEFAULT_ITEMS.map(i => ({ ...i }));
  // 內建項目一律用最新的名稱、分類、順序，只保留使用者改過的參考範圍；自訂項目接在後面
  const defs = new Set(DEFAULT_ITEMS.map(d => d.key)), savedMap = new Map(saved.map(i => [i.key, i]));
  const out = DEFAULT_ITEMS.map(d => { const sv = savedMap.get(d.key); return sv ? { ...d, lo: sv.lo, hi: sv.hi } : { ...d }; });
  saved.filter(i => !defs.has(i.key)).forEach(i => out.push({ ...i, group: GROUPS.includes(i.group) ? i.group : '其他' }));
  return out;
}

/* ================= 小工具 ================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const fmtDate = s => s ? s.replace(/-/g, '/') : '';
const numOf = raw => { const n = parseFloat(String(raw ?? '').replace(/[<>≤≥,\s]/g, '')); return Number.isFinite(n) ? n : null; };
const numOrNull = v => (v === '' || v == null) ? null : (Number.isFinite(+v) ? +v : null);
const fmtNum = n => n == null ? '' : String(+(+n).toFixed(3));
// 月底不溢位：1/31 加一個月是 2/28（或 2/29），不是 3/3
function addMonths(s, n) {
  const [y, m, d] = s.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}
function addYears(s, n) { return addMonths(s, 12 * n); }
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
// 文字結果分類：先看弱陽性／疑似，再看否定詞（Not Detected、Non Reactive、非陽性），最後才看陽性
function qualOf(raw) {
  const t = String(raw ?? '').trim().toUpperCase().replace(/[\s_]+/g, ' ');
  if (!t) return '';
  if (/弱陽|WEAK|LOW POS|^\+\s*\/\s*-$|^±$/.test(t)) return 'weak';
  if (/EQUIVOCAL|疑似|可疑|SUSPECT|不確定|INCONCLUSIVE|INDETERMINATE|BORDERLINE|灰區|待確認|再驗/.test(t)) return 'equiv';
  if (/NON[- ]?REACTIVE|NOT DETECTED|UNDETECTED|NOT POSITIVE|NOT FOUND|NONE DETECTED|NO .*DETECTED|未檢出|未偵測|非陽性|陰性|NEGATIVE|^NEG\b|^[-－−]$|^ND$|^NORMAL|^WNL$|正常|無異常|未見/.test(t)) return 'neg';
  if (/陽性|POSITIVE|^POS\b|REACTIVE|DETECTED|ABNORMAL|異常|^\++$/.test(t)) return 'pos';
  return 'unknown';
}
const isQualText = v => ['pos', 'neg', 'weak', 'equiv'].includes(qualOf(v));
// 「<0.1」「>1000」：低於／高於檢測界限，不是精確數值
const cmpOf = raw => (String(raw ?? '').trim().match(/^([<>≤≥])/) || [])[1] || '';
// 狀態：H 偏高、L 偏低、P 陽性／異常、Q 疑似／待確認、N 正常、X 沒有參考範圍、U 無法判定、'' 沒填
function statusOf(raw, range) {
  if (raw == null || String(raw).trim() === '') return '';
  const n = numOf(raw);
  if (n == null) { const q = qualOf(raw); return q === 'pos' || q === 'weak' ? 'P' : q === 'equiv' ? 'Q' : q === 'neg' ? 'N' : 'U'; }
  const [lo, hi] = range || [];
  if (lo == null && hi == null) return 'X';
  const op = cmpOf(raw);
  if (op === '<' || op === '≤') {            // 實際值比 n 小
    if (lo != null && n <= lo) return 'L';
    if ((lo == null || lo <= 0) && (hi == null || n <= hi)) return 'N';
    return 'U';
  }
  if (op === '>' || op === '≥') {            // 實際值比 n 大
    if (hi != null && n >= hi) return 'H';
    if (hi == null && (lo == null || n >= lo)) return 'N';
    return 'U';
  }
  if (hi != null && n > hi) return 'H';
  if (lo != null && n < lo) return 'L';
  return 'N';
}
// 需要注意的狀態（異常、陽性、疑似）；沒有範圍或無法判定的不算異常，但也不會顯示成「正常」
function flagOf(raw, range) { const s = statusOf(raw, range); return s && 'HLPQ'.includes(s) ? s : ''; }
const FLAG_TXT = { H: '▲ 偏高', L: '▼ 偏低', P: '⚠ 陽性／異常', Q: '？ 疑似／待確認', N: '正常', X: '無參考範圍', U: '未判定', '': '' };
const statusTxt = (raw, range) => FLAG_TXT[statusOf(raw, range)];
const statusCls = s => s && 'HLPQ'.includes(s) ? 'bad' : s === 'N' ? 'ok' : 'muted';
const flagMark = f => f === 'H' ? ' ▲' : f === 'L' ? ' ▼' : f === 'P' ? ' ⚠' : f === 'Q' ? ' ？' : '';
function rangeTxt(r) {
  if (!r) return '';
  const [lo, hi] = r;
  if (lo != null && hi != null) return `${fmtNum(lo)}–${fmtNum(hi)}`;
  if (hi != null) return `≤ ${fmtNum(hi)}`;
  if (lo != null) return `≥ ${fmtNum(lo)}`;
  return '';
}
function ageTxt(bd) {
  if (!bd) return '';
  const b = new Date(bd), n = new Date();
  let m = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth();
  if (n.getDate() < b.getDate()) m--;
  if (m < 0) return '';
  const y = Math.floor(m / 12); m %= 12;
  return y ? `${y} 歲${m ? ` ${m} 個月` : ''}` : `${m} 個月`;
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2200);
}
let objectURLs = [];
function blobURL(b) { const u = URL.createObjectURL(b); objectURLs.push(u); return u; }
function render(html, { title = '貓咪血檢紀錄', back = null } = {}) {
  const old = objectURLs; objectURLs = [];
  setTimeout(() => old.forEach(u => URL.revokeObjectURL(u)), 5000);  // 等舊圖片不再載入再釋放
  $('#title').textContent = title;
  const b = $('#back');
  if (back) { b.hidden = false; b.href = back; } else b.hidden = true;
  $('#app').innerHTML = html;
  const h = location.hash;
  document.body.classList.toggle('formmode', /\/(new|edit)\b/.test(h));
  $$('.bottomnav a').forEach(a => a.classList.toggle('on',
    a.dataset.nav === 'supplies' ? /^#\/suppl/.test(h) : a.dataset.nav === 'log' ? /^#\/log/.test(h) : !/^#\/(suppl|settings|log)/.test(h)));
}
// 貓咪大頭照；沒有照片時用名字第一個字，顏色固定跟著這隻貓
const AVATAR_COLORS = ['#257de0', '#f47230', '#00b894', '#d28e05', '#e24d8b', '#008a17', '#6a4ce2', '#ec4647'];
function avatarHTML(c, size = 44) {
  if (c.photo) return `<img class="avatar" style="width:${size}px;height:${size}px" src="${blobURL(c.photo)}" alt="">`;
  let hsh = 0; for (const ch of c.id) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
  return `<span class="avatar" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.45)}px;background:${AVATAR_COLORS[hsh % 8]}">${esc([...(c.name || '?')][0])}</span>`;
}
function cropSquare(file, size = 512) {
  return loadImage(file).then(img => {
    const m = Math.min(img.naturalWidth, img.naturalHeight);
    const c = document.createElement('canvas'); c.width = c.height = size;
    c.getContext('2d').drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, size, size);
    return canvasToBlob(c, 0.85);
  });
}
// 報告類型：血液檢查以外的報告（PCR、尿檢、影像…）也能存
const REPORT_KINDS = [
  { k: 'blood', label: '血液檢查', icon: '🩸' },
  { k: 'pcr', label: 'PCR／傳染病', icon: '🧬' },
  { k: 'urine', label: '尿液／糞便', icon: '🧪' },
  { k: 'imaging', label: '影像（X光／超音波）', icon: '🩻' },
  { k: 'other', label: '其他', icon: '📄' },
];
const repKind = r => REPORT_KINDS.find(k => k.k === (r.kind || 'blood')) || REPORT_KINDS[0];
const repTitle = r => r.title || repKind(r).label;
const isBloodReport = r => (r.kind || 'blood') === 'blood';
const abnormalKeys = r => Object.keys(r.values || {}).filter(k => flagOf(r.values[k], r.ranges?.[k]))
  .concat((r.extras || []).filter(x => flagOf(x.result)).map(x => 'x:' + x.name));
const hasData = r => Object.keys(r.values || {}).length + (r.extras || []).length > 0;
// 報告摘要：異常幾項／全部正常／有幾項無法判定／僅存檔
function reportSummary(r) {
  const n = abnormalKeys(r).length;
  if (n) return { cls: 'bad', txt: `${n} 項異常` };
  if (!hasData(r)) return { cls: 'muted', txt: '僅存檔' };
  const sts = Object.keys(r.values || {}).map(k => statusOf(r.values[k], r.ranges?.[k])).concat((r.extras || []).map(x => statusOf(x.result))).filter(Boolean);
  const unk = sts.filter(s => s === 'X' || s === 'U').length;
  if (!unk) return { cls: 'ok', txt: !Object.keys(r.values || {}).length && (r.extras || []).every(x => qualOf(x.result) === 'neg') ? '均為陰性' : '全部正常' };
  return { cls: 'muted', txt: unk === sts.length ? `${unk} 項未判定` : `未見異常 · ${unk} 項未判定` };
}
const badgeHTML = r => { const s = reportSummary(r); return `<span class="badge ${s.cls}">${s.txt}</span>`; };
// 換頁；網址和現在一樣時 hashchange 不會觸發，要自己重畫（否則畫面會卡在舊內容）
function goReplace(url) {
  if (location.hash === url) route(); else location.replace(url);
}
function catURL(id, params = {}) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v != null && v !== '') q.set(k, v); });
  return `#/cat/${id}?${q}`;
}
function seg(options, cur, hrefOf) {
  return `<nav class="seg">${options.map(([k, l]) => `<a href="${hrefOf(k)}" class="${k === cur ? 'on' : ''}">${l}</a>`).join('')}</nav>`;
}
async function shareOrDownload(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: file.name }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const icsEsc = s => String(s || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
// items: [{ uid, title, date, desc, alarmDays }]
function downloadICSList(items, filename = 'reminders.ics') {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const ev = items.map(x => {
    const d = x.date.replace(/-/g, ''), end = addDays(x.date, 1).replace(/-/g, '');
    return ['BEGIN:VEVENT', `UID:${x.uid}@catlab`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${icsEsc(x.title)}`, `DESCRIPTION:${icsEsc(x.desc || '貓咪血檢紀錄提醒')}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(x.title)}`, `TRIGGER:-P${x.alarmDays ?? 1}D`, 'END:VALARM', 'END:VEVENT'].join('\r\n');
  });
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//catlab//TW', 'X-WR-CALNAME:貓咪提醒', ...ev, 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function downloadICS(title, date, desc) { downloadICSList([{ uid: uid(), title, date, desc, alarmDays: 3 }], 'reminder.ics'); }
async function allReminders() {
  const out = [], t = today();
  for (const c of await dbAll('cats')) {
    const ctx = await loadCat(c.id), due = nextDue(ctx);
    if (due && due >= t) out.push({ uid: `due-${c.id}-${due}`, title: `🩸 ${c.name} 血檢`, date: due, alarmDays: 3 });
  }
  for (const s of await dbAll('supplies')) {
    if (typeof isDone === 'function' && isDone(s)) continue;
    if (s.expiry && s.expiry >= t) out.push({ uid: `exp-${s.id}-${s.expiry}`, title: `⏳ ${s.name} 到期`, date: s.expiry, alarmDays: 7 });
    const nx = nextCycle(s);
    if (nx) out.push({ uid: `cyc-${s.id}-${nx}`, title: `🔁 ${s.name}`, date: nx < t ? t : nx, alarmDays: 1 });
    if (s.openedAt && s.openDays) { const d = addDays(s.openedAt, +s.openDays); if (d >= t) out.push({ uid: `open-${s.id}-${d}`, title: `⏳ ${s.name} 開封期限`, date: d, alarmDays: 1 }); }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
async function attentionCount() {
  const al = await supplyAlerts();
  let n = al.bad.length + al.warn.length;
  for (const c of await dbAll('cats')) { const d = nextDue(await loadCat(c.id)); if (d && daysBetween(today(), d) <= 7) n++; }
  return n;
}
async function updateBadge() {
  if (!('setAppBadge' in navigator) || !window.Notification || Notification.permission !== 'granted') return;
  const n = await attentionCount();
  if (n) navigator.setAppBadge(n); else navigator.clearAppBadge();
}

/* ---------- 單隻貓的資料 ---------- */
async function loadCat(id) {
  const [cat, reports, events, items] = await Promise.all([
    dbGet('cats', id), dbByIdx('reports', 'catId', id), dbByIdx('events', 'catId', id), getItems()]);
  if (!cat) return null;
  reports.sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || '').localeCompare(b.createdAt || ''));
  events.sort((a, b) => a.date.localeCompare(b.date));
  return { cat, reports, events, items };
}
const itemByKey = (ctx, k) => k === 'WEIGHT' ? WEIGHT_ITEM : ctx.items.find(i => i.key === k);
function seriesOf(ctx, key, from) {
  let pts = key === 'WEIGHT'
    ? ctx.events.filter(e => e.type === 'weight' && numOf(e.value) != null).map(e => ({ date: e.date, raw: String(e.value), num: numOf(e.value), range: null }))
    : ctx.reports.map(r => ({ date: r.date, raw: r.values?.[key], num: numOf(r.values?.[key]), range: r.ranges?.[key] })).filter(p => p.num != null);
  if (from) pts = pts.filter(p => p.date >= from);
  return pts;
}
function itemsWithData(ctx, from) {
  const list = ctx.items.filter(i => seriesOf(ctx, i.key, from).length);
  if (seriesOf(ctx, 'WEIGHT', from).length) list.push(WEIGHT_ITEM);
  return list;
}
// 與上一次（較早一份有這個項目的報告）相比
function deltaOf(ctx, key, r) {
  const idx = ctx.reports.indexOf(r), cur = numOf(r.values?.[key]);
  if (cur == null) return null;
  for (let i = idx - 1; i >= 0; i--) {
    const p = numOf(ctx.reports[i].values?.[key]);
    if (p != null) return cur - p;
  }
  return null;
}
function deltaTxt(d) {
  if (d == null) return '';
  if (Math.abs(d) < 1e-9) return '＝';
  return (d > 0 ? '↑' : '↓') + fmtNum(Math.abs(d));
}
function nextDue(ctx) {
  const last = ctx.reports.filter(isBloodReport).pop();
  return last && ctx.cat.recheckMonths ? addMonths(last.date, +ctx.cat.recheckMonths) : null;
}
function dueTxt(due) {
  const d = daysBetween(today(), due);
  return d > 0 ? `還有 ${d} 天` : d === 0 ? '就是今天' : `已超過 ${-d} 天`;
}
function rangeFrom(range) {
  const m = { '1y': 1, '2y': 2, '3y': 3 }[range];
  return m ? addYears(today(), -m) : null;
}
function eventRow(e) {
  const t = evType(e.type);
  const attrs = usesSheet(e) ? `href="#" data-logedit="${e.id}"` : `href="${e.type === 'weight' ? catURL(e.catId, { tab: 'weight', edit: e.id }) : `#/event/${e.id}/edit`}"`;
  const sm = evSummary(e), abn = isAbnEvent(e);
  return `<a class="evrow" ${attrs}><span class="evi" aria-hidden="true">${t.icon}</span>
    <div><b>${esc(['diet', 'med', 'visit', 'vaccine', 'treatment', 'other'].includes(e.type) && e.title ? e.title : t.label)}</b>${abn ? ' <span class="badge bad">⚠ 異常</span>' : ''}
    <div class="muted">${e.isRange ? `${fmtDate(e.date)} – ${e.endDate ? fmtDate(e.endDate) : '持續中'}` : fmtDate(e.date) + (e.time ? ' ' + e.time : '')} · ${t.label}${sm && !(['diet', 'med'].includes(e.type) && sm === e.title) ? ` · ${esc(sm)}` : ''}</div>
    ${e.note ? `<div class="muted clamp">${esc(e.note)}</div>` : ''}</div></a>`;
}

/* ---------- 附件顯示 ---------- */
function attThumb(p, removable) {
  p.kind ||= 'image';
  const img = p.kind === 'pdf' ? p.previews?.[0] : p.kind === 'image' ? p.blob : null;
  return `<div class="ph" data-id="${p.id}">
    ${img ? `<img src="${blobURL(img)}" alt="">` : `<div class="fileic">📄<small>${esc(p.name || '檔案')}</small></div>`}
    ${p.kind === 'pdf' ? '<span class="tag">PDF</span>' : ''}
    ${removable ? `<button type="button" class="rm" aria-label="移除">✕</button>` : ''}</div>`;
}
function openAttachment(p) {
  p.kind ||= 'image';
  const pages = p.kind === 'pdf' ? (p.previews || []) : p.kind === 'image' ? [p.blob] : [];
  const v = document.createElement('div');
  v.className = 'viewer';
  const urls = pages.map(b => URL.createObjectURL(b));
  v.innerHTML = `<div class="vbar"><button class="btn" data-a="close">✕ 關閉</button>
      ${p.kind !== 'image' ? `<button class="btn" data-a="share">分享／開啟原檔</button>` : ''}</div>
    <div class="vpages">${urls.map(u => `<img src="${u}" alt="">`).join('') || `<p style="color:#fff">${esc(p.name)}</p>`}</div>`;
  v.onclick = async e => {
    const a = e.target.dataset.a;
    if (a === 'share') { await shareOrDownload(new File([p.blob], p.name || 'report', { type: p.blob.type })); return; }
    if (a === 'close' || e.target === v || e.target.tagName === 'IMG') { urls.forEach(u => URL.revokeObjectURL(u)); v.remove(); }
  };
  document.body.appendChild(v);
}

/* ================= 路由 ================= */
window.addEventListener('hashchange', route);
async function route() {
  // 換頁時關掉還開著的面板
  $$('.sheet-ov').forEach(x => x.remove());
  document.body.classList.remove('noscroll');
  const [path, qs] = (location.hash.slice(1) || '/').split('?');
  const p = path.split('/').filter(Boolean), q = new URLSearchParams(qs || '');
  try {
    if (!p.length) return await viewHome();
    if (p[0] === 'cat' && p[1] === 'new') return await viewCatForm(null);
    if (p[0] === 'cat' && p[2] === 'edit') return await viewCatForm(p[1]);
    if (p[0] === 'cat') return await viewCat(p[1], q);
    if (p[0] === 'report' && p[1] === 'new') return await viewReportForm(null, q.get('cat'), q);
    if (p[0] === 'report' && p[2] === 'edit') return await viewReportForm(p[1]);
    if (p[0] === 'report') return await gotoReport(p[1]);
    if (p[0] === 'event' && p[1] === 'new') return await viewEventForm(null, q.get('cat'), q.get('date'), q.get('type'), q.get('range'));
    if (p[0] === 'supplies') return await viewSupplies(q);
    if (p[0] === 'log') return await viewLog(q);
    if (p[0] === 'supply' && p[1] === 'new') return await viewSupplyForm(null, q);
    if (p[0] === 'supply' && p[2] === 'edit') return await viewSupplyForm(p[1], q);
    if (p[0] === 'event' && p[2] === 'edit') return await viewEventForm(p[1]);
    if (p[0] === 'settings') return await viewSettings();
    location.hash = '#/';
  } catch (e) {
    console.error(e);
    render(`<p class="err">發生錯誤：${esc(e.message)}</p>`, { back: '#/' });
  } finally {
    updateBadge().catch(() => {});
  }
}
async function gotoReport(id) {
  const r = await dbGet('reports', id);
  if (!r) return location.replace('#/');
  const ctx = await loadCat(r.catId);
  const i = ctx.reports.length - 1 - ctx.reports.findIndex(x => x.id === id);
  location.replace(catURL(r.catId, { tab: 'reports', view: 'paged', i }));
}

/* ================= 首頁：貓咪列表 ================= */
async function viewHome() {
  const cats = await dbAll('cats');
  cats.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  const cards = [];
  for (const c of cats) {
    const ctx = await loadCat(c.id);
    const last = ctx.reports.filter(isBloodReport).pop() || ctx.reports[ctx.reports.length - 1], due = nextDue(ctx);
    const w = ctx.events.filter(e => e.type === 'weight' && e.value != null).pop();
    cards.push(`<a class="card catcard" href="${catURL(c.id)}">${avatarHTML(c, 56)}<div style="flex:1;min-width:0">
      <div class="row-between"><h2>${esc(c.name)}</h2>${last ? badgeHTML(last) : ''}</div>
      ${[c.sex, ageTxt(c.birthday), c.breed].some(Boolean) ? `<div class="muted">${[c.sex, ageTxt(c.birthday), c.breed].filter(Boolean).map(esc).join(' · ')}</div>` : ''}
      <div class="muted">${ctx.reports.length ? `${ctx.reports.length} 份報告，最近 ${fmtDate(last.date)}` : '尚無報告'}</div>
      ${w ? `<div class="muted">⚖️ ${esc(w.value)} kg（${fmtDate(w.date)}）</div>` : ''}
      ${due ? `<div class="muted">⏰ 下次血檢 ${fmtDate(due)}（${dueTxt(due)}）</div>` : ''}
    </div></a>`);
  }
  const dbx = await dbxState();
  const dbxCard = dbx.refresh && dbx.error ? `<a class="card alertcard" href="#/settings"><b>☁️ Dropbox 備份出了問題</b><div class="muted small">${esc(dbx.error)}　點這裡處理 ›</div></a>` : '';
  const al = await supplyAlerts();
  const alertCard = al.bad.length || al.warn.length ? `<a class="card alertcard" href="#/supplies">
      <div class="row-between"><b>📦 用品提醒</b><span>查看 ›</span></div>
      <div class="muted">${[al.bad.length ? `⛔ ${al.bad.length} 項過期或開封太久` : '', al.warn.length ? `⏳ ${al.warn.length} 項快到期或該補貨` : ''].filter(Boolean).join('　')}</div>
    </a>` : '';
  render(await draftBannerHTML() + dbxCard + alertCard + (cards.length ? cards.join('') : `<div class="empty"><div class="big">🐱</div>還沒有貓咪資料<br>按下方「新增貓咪」開始</div>`));
  $('#app').insertAdjacentHTML('beforeend', `<a class="fab" href="#/cat/new">＋ 新增貓咪</a>`);
}

/* ================= 貓咪資料表單 ================= */
async function viewCatForm(id) {
  const c = id ? await dbGet('cats', id) : { id: uid(), name: '', birthday: '', sex: '', breed: '', note: '', recheckMonths: '6' };
  if (!c) return (location.hash = '#/');
  let photo = c.photo || null;
  render(`<form id="f" class="card">
    <div class="avatarpick"><div id="av"></div>
      <div><label class="btn sm">📷 選大頭照<input type="file" accept="image/*" hidden id="avf"></label>
      <button type="button" class="btn sm" id="avx">移除照片</button></div></div>
    <label class="field"><span>名字 *</span><input name="name" required value="${esc(c.name)}"></label>
    <label class="field"><span>生日</span><input name="birthday" type="date" value="${esc(c.birthday)}"></label>
    <label class="field"><span>性別</span><select name="sex">
      ${['', '公（已結紮）', '公', '母（已結紮）', '母'].map(s => `<option ${s === c.sex ? 'selected' : ''} value="${s}">${s || '未填'}</option>`).join('')}
    </select></label>
    <label class="field"><span>品種</span><input name="breed" value="${esc(c.breed)}"></label>
    <label class="field"><span>血檢間隔（用來算下次血檢日）</span><select name="recheckMonths">
      ${[['', '不提醒'], ['1', '每 1 個月'], ['2', '每 2 個月'], ['3', '每 3 個月'], ['6', '每 6 個月'], ['12', '每年']]
        .map(([v, l]) => `<option value="${v}" ${String(c.recheckMonths || '') === v ? 'selected' : ''}>${l}</option>`).join('')}
    </select></label>
    <label class="field"><span>備註（病史、用藥等）</span><textarea name="note">${esc(c.note)}</textarea></label>
    <button class="btn primary block">儲存</button>
    ${id ? `<div class="btnrow"><button type="button" id="del" class="btn danger">刪除這隻貓和所有資料</button></div>` : ''}
  </form>`, { title: id ? '編輯貓咪' : '新增貓咪', back: id ? catURL(id) : '#/' });
  const drawAv = () => {
    $('#av').innerHTML = avatarHTML({ ...c, name: $('input[name=name]').value || c.name || '?', photo }, 96);
    $('#avx').hidden = !photo;
  };
  drawAv();
  $('input[name=name]').oninput = drawAv;
  $('#avf').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) { photo = await cropSquare(f); drawAv(); } };
  $('#avx').onclick = () => { photo = null; drawAv(); };
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    for (const k of ['name', 'birthday', 'sex', 'breed', 'note', 'recheckMonths']) c[k] = String(fd.get(k) || '').trim();
    c.photo = photo;
    await dbPut('cats', c);
    location.hash = catURL(c.id);
  };
  if (id) $('#del').onclick = async () => {
    if (!confirm(`確定刪除「${c.name}」和牠的所有報告、事件？無法復原。`)) return;
    await deleteCat(id); toast('已刪除'); location.hash = '#/';
  };
}

/* ================= 貓咪頁 ================= */
async function viewCat(id, q) {
  const ctx = await loadCat(id);
  if (!ctx) return (location.hash = '#/');
  const tab = q.get('tab') || 'overview';
  const c = ctx.cat;
  const tabs = [['overview', '總覽'], ['reports', '報告'], ['charts', '圖表'], ['weight', '體重'], ['calendar', '日曆']];
  const allCats = (await dbAll('cats')).sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  const strip = allCats.length > 1 ? `<nav class="catstrip" aria-label="切換貓咪">${allCats.map(o =>
    `<a href="${catURL(o.id, { tab })}" class="${o.id === id ? 'on' : ''}">${avatarHTML(o, 44)}<span>${esc(o.name)}</span></a>`).join('')}</nav>` : '';
  const head = strip + `<div class="cathead">${allCats.length > 1 ? '' : avatarHTML(c, 44)}
      <div style="flex:1"><div class="muted">${[c.sex, ageTxt(c.birthday), c.breed].filter(Boolean).map(esc).join(' · ') || '&nbsp;'}</div></div>
      <a href="#/cat/${id}/edit">編輯資料</a></div>
    <nav class="tabs">${tabs.map(([k, l]) => `<a href="${catURL(id, { tab: k })}" class="${tab === k ? 'on' : ''}">${l}</a>`).join('')}</nav>`;
  const fab = tab === 'calendar'
    ? `<a class="fab" href="#" data-logadd="diet" data-cat="${id}" data-date="${q.get('day') || today()}">＋ 新增紀錄</a>`
    : `<a class="fab" href="#/report/new?cat=${id}">＋ 新增報告</a>`;
  const fn = { overview: tabOverview, reports: tabReports, charts: tabCharts, weight: tabWeight, calendar: tabCalendar }[tab] || tabOverview;
  const body = await fn(ctx, q);
  render(await draftBannerHTML(c.id) + head + body.html + (body.fab ?? fab), { title: c.name, back: '#/' });
  body.after?.();
}

/* ---------- 總覽 ---------- */
function miniCard(ctx, item, from) {
  const pts = seriesOf(ctx, item.key, from), last = pts[pts.length - 1];
  const f = last ? flagOf(last.raw, last.range || [item.lo, item.hi]) : '';
  return `<a class="mini" href="${catURL(ctx.cat.id, { tab: 'charts', item: item.key })}">
    <div class="row-between"><b>${esc(item.abbr)}</b><span class="${f ? 'flag-' + f : ''}">${last ? esc(last.raw) + flagMark(f) : ''}</span></div>
    <div class="muted small">${esc(item.unit)} · ${pts.length} 次</div>
    <div class="mchart" data-key="${esc(item.key)}"></div></a>`;
}
function drawMinis(ctx, from) {
  $$('.mchart').forEach(el => { const it = itemByKey(ctx, el.dataset.key); drawChart(el, it, seriesOf(ctx, it.key, from), { compact: true }); });
}
function tabOverview(ctx) {
  const { cat, reports, events } = ctx, last = reports.filter(isBloodReport).pop() || reports[reports.length - 1];
  let h = '';
  if (!last) {
    h += `<div class="empty"><div class="big">🩸</div>還沒有血檢報告<br>按「新增報告」輸入第一份</div>`;
  } else {
    const abn = ctx.items.filter(i => flagOf(last.values?.[i.key], last.ranges?.[i.key]));
    h += `<a class="card" href="#/report/${encodeURIComponent(last.id)}">
      <div class="row-between"><div><div class="muted">最近一次血檢</div><h2>${fmtDate(last.date)}</h2>
      <div class="muted">${esc(last.clinic)}</div></div>${badgeHTML(last)}</div>
      ${abn.length ? `<div class="chips">${abn.map(i => {
        const f = flagOf(last.values[i.key], last.ranges?.[i.key]), d = deltaTxt(deltaOf(ctx, i.key, last));
        return `<span class="chip flag-${f}" data-gloss="${esc(i.key)}">${esc(i.abbr)} ${esc(last.values[i.key])}${flagMark(f)}${d ? `<small>${d}</small>` : ''}</span>`;
      }).join('')}</div><div class="muted small" style="margin-top:6px">小字是和上一次相比的變化</div>` : ''}
    </a>`;
  }
  const ws = seriesOf(ctx, 'WEIGHT'), lw = ws[ws.length - 1], pw = ws[ws.length - 2];
  h += `<div class="card"><div class="row-between"><div><div class="muted">體重</div>
      ${lw ? `<h2>${esc(lw.raw)} kg <small class="muted" style="font-weight:400;font-size:14px">${pw ? deltaTxt(lw.num - pw.num) + ' kg' : ''}</small></h2>
      <div class="muted small">${fmtDate(lw.date)}${ws.length > 1 ? ` · <a href="${catURL(cat.id, { tab: 'weight' })}">看體重紀錄 ›</a>` : ''}</div>`
      : '<div class="muted">還沒有體重紀錄</div>'}</div>
    <a class="btn" href="${catURL(cat.id, { tab: 'weight', add: 1 })}">＋ 記錄體重</a></div></div>`;
  const due = nextDue(ctx);
  h += `<div class="card"><div class="muted">下次血檢</div>${due
    ? `<div class="row-between"><div><h2>${fmtDate(due)}</h2><div class="muted">${dueTxt(due)}（每 ${cat.recheckMonths} 個月）</div></div>
       <button class="btn" id="ics">加入行事曆</button></div>`
    : `<div class="muted">${reports.length ? '到「編輯資料」設定血檢間隔，就會自動算出下次日期' : '輸入報告後會顯示'}</div>`}</div>`;
  const keys = ['CREA', 'SDMA', 'BUN', 'PHOS', 'HCT', 'ALT', 'T4', 'GLU', 'WEIGHT'];
  let avail = keys.map(k => itemByKey(ctx, k)).filter(i => i && seriesOf(ctx, i.key).length >= 2);
  // 曾經異常的項目也放進來
  ctx.items.forEach(i => { if (!avail.includes(i) && seriesOf(ctx, i.key).length >= 2 && reports.some(r => flagOf(r.values?.[i.key], r.ranges?.[i.key]))) avail.push(i); });
  avail = avail.slice(0, 8);
  if (avail.length) h += `<div class="sec row-between"><span>重點項目趨勢</span><a href="${catURL(cat.id, { tab: 'charts', mode: 'multi' })}">全部項目 ›</a></div>
    <div class="multi">${avail.map(i => miniCard(ctx, i)).join('')}</div>`;
  const upcoming = events.filter(e => e.date > today()).slice(0, 3);
  const recent = events.filter(e => e.date <= today()).slice(-5).reverse();
  h += `<div class="card"><div class="row-between"><h3 style="margin:0">事件</h3><a href="${catURL(cat.id, { tab: 'calendar' })}">看日曆 ›</a></div>
    ${upcoming.length ? `<div class="muted small" style="margin-top:8px">即將到來</div>${upcoming.map(eventRow).join('')}` : ''}
    ${recent.length ? `<div class="muted small" style="margin-top:8px">最近</div>${recent.map(eventRow).join('')}`
      : (upcoming.length ? '' : `<div class="muted" style="margin-top:8px">還沒有事件。可以在日曆記錄看診、用藥、症狀、體重等。</div>`)}
  </div>`;
  return {
    html: h,
    after() {
      drawMinis(ctx);
      const b = $('#ics'); if (b) b.onclick = () => downloadICS(`${cat.name} 血檢`, due, '貓咪血檢紀錄提醒');
    },
  };
}

// iPhone「捷徑」的名稱：app 用這個名字打開捷徑
const SHORTCUT_NAME = '貓咪報告辨識';

/* ---------- 線條圖示（SF Symbols 風格） ---------- */
const IC = {
  bolt: '<path d="M13 3 5 14h6l-1 7 8-11h-6l1-7z"/>',
  viewfinder: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M8 9h8M8 12h8M8 15h5"/>',
  more: '<circle cx="12" cy="12" r="9"/><path d="M8 12h.01M12 12h.01M16 12h.01" stroke-width="2.6"/>',
  camera: '<path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.5" r="3.5"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10" r="1.5"/><path d="m21 15-4.5-4.5L8 19"/>',
  folder: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2h7.5A2.5 2.5 0 0 1 21 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5z"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  paste: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4V3h6v1M9 10h6M9 14h6"/>',
  clip: '<path d="M20 11.5 12.5 19a5 5 0 0 1-7-7L13 4.5a3.5 3.5 0 0 1 5 5L10.5 17a2 2 0 0 1-3-3L14 7.5"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;

// 新增報告草稿（kv 'draft'）：只有一份，正式儲存後清除；不觸發自動備份
const clearDraft = () => tx('kv', 'readwrite', t => t.objectStore('kv').delete('draft'), { quiet: true }).catch(() => {});
const draftTime = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return (new Date().toDateString() === d.toDateString() ? '' : `${d.getMonth() + 1}/${d.getDate()} `) + `${p(d.getHours())}:${p(d.getMinutes())}`; };
async function draftBannerHTML(onlyCat) {
  const d = await dbGet('kv', 'draft').catch(() => null);
  if (!d || (onlyCat && d.catId !== onlyCat)) return '';
  const c = await dbGet('cats', d.catId);
  if (!c) return '';
  const n = (d.rows || []).filter(x => String(x.v || '').trim()).length + (d.extras || []).length;
  return `<a class="card draftcard" href="#/report/new?cat=${encodeURIComponent(d.catId)}&draft=1"><div><b>有一份尚未完成的報告</b><small>${esc(c.name)} · ${esc(REPORT_KINDS.find(k => k.k === d.kind)?.label || '')}${n ? ` · ${n} 項` : ''} · 最後編輯 ${draftTime(d.at)}</small></div><span class="btn sm primary">繼續</span></a>`;
}

// 捷徑設定：第一次使用的建立步驟
function openShortcutHelp() {
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<div class="sheet" role="dialog" aria-label="捷徑設定">
    <div class="grab"></div>
    <h2 style="margin:0 0 4px">捷徑設定</h2>
    <p class="muted small" style="margin:0 0 10px">只要設定一次，約 3 分鐘。</p>
    <ol class="steps">
      <li>打開「捷徑」app，點右上角「＋」。</li>
      <li>把捷徑名稱改成「${SHORTCUT_NAME}」（要一字不差）。</li>
      <li>加入「選取照片」，展開後打開「選取多個」。</li>
      <li>加入「重複每一個項目」。</li>
      <li>在重複裡面加入「從影像擷取文字」，影像選「重複項目」。</li>
      <li>在「結束重複」下面加入「合併文字」，輸入選「重複結果」，以「新行」合併。</li>
      <li>最後加入「拷貝到剪貼板」，點「完成」。</li>
    </ol>
    <p class="muted small">使用方式：按「選擇照片」→ 選報告照片（可多張）→ 跑完點左上角「◀ 返回」→ 按「匯入結果」，再點跳出的「貼上」。iPhone 不允許捷徑直接把資料送回主畫面上的網頁 app，所以需要這一步。</p>
    <button type="button" class="btn block" data-a="cancel" style="margin-top:6px">完成</button>
  </div>`;
  document.body.appendChild(ov);
  document.body.classList.add('noscroll');
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); document.body.classList.remove('noscroll'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-a=cancel]')) { e.preventDefault(); close(); } });
}

/* ---------- 報告：列表 / 單份內容 / 歷次比較 ---------- */
function reportTablesHTML(ctx, r) {
  let body = '';
  for (const g of GROUPS) {
    const gi = ctx.items.filter(i => i.group === g && r.values?.[i.key] != null && r.values[i.key] !== '');
    if (!gi.length) continue;
    body += `<div class="card"><h3>${g}</h3><table class="rtable">
      <colgroup><col style="width:36%"><col style="width:23%"><col style="width:17%"><col style="width:24%"></colgroup>
      <tr><th>項目</th><th class="ra">數值</th><th class="ra">比上次</th><th class="ra">參考範圍</th></tr>
      ${gi.map(i => {
        const f = flagOf(r.values[i.key], r.ranges?.[i.key]);
        return `<tr class="${f ? 'abn-' + f : ''}"><td class="nm" data-gloss="${esc(i.key)}"><span class="gltap">${esc(i.abbr)}</span><small>${esc(i.name)}</small></td>
          <td class="v ${f ? 'flag-' + f : ''}">${esc(r.values[i.key])}${flagMark(f)}<small>${esc(i.unit)}</small></td>
          <td class="d">${deltaTxt(deltaOf(ctx, i.key, r))}</td>
          <td class="r">${rangeTxt(r.ranges?.[i.key])}</td></tr>`;
      }).join('')}</table></div>`;
  }
  // 不在項目清單裡的數值（例如已刪除的自訂項目）
  const known = new Set(ctx.items.map(i => i.key));
  const extra = Object.keys(r.values || {}).filter(k => !known.has(k));
  if (extra.length) body += `<div class="card"><h3>其他</h3>${extra.map(k => `<div>${esc(k.replace(/^C_/, ''))}：${esc(r.values[k])}</div>`).join('')}</div>`;
  if ((r.extras || []).length) body += `<div class="card"><h3>其他項目</h3><table class="rtable">
      <colgroup><col style="width:46%"><col style="width:22%"><col style="width:32%"></colgroup>
      <tr><th>項目</th><th class="ra">結果</th><th class="ra">說明</th></tr>
      ${r.extras.map(x => { const f = flagOf(x.result);
        return `<tr class="${f ? 'abn-' + f : ''}"><td class="nm">${esc(x.name)}</td><td class="v ${f ? 'flag-' + f : ''}">${esc(x.result)}${flagMark(f)}</td><td class="r">${esc(x.detail || '')}</td></tr>`; }).join('')}
    </table></div>`;
  return body || '<div class="empty" style="padding:20px">這份報告只留存檔案，沒有輸入數值</div>';
}
function itemCardHTML(ctx, r, i) {
  const raw = r.values[i.key], f = flagOf(raw, r.ranges?.[i.key]), st = statusOf(raw, r.ranges?.[i.key]), g = GLOSSARY[i.key];
  const d = deltaTxt(deltaOf(ctx, i.key, r)), rg = rangeTxt(r.ranges?.[i.key]);
  const why = f && g ? (f === 'L' ? g.lo : g.hi) : null;
  return `<div class="icard ${f ? 'abn' : ''}" data-gloss="${esc(i.key)}">
    <div class="row-between" style="align-items:flex-start">
      <div><div class="ic-abbr">${esc(i.abbr)}</div><div class="muted small">${esc(i.name)}</div></div>
      <div class="ra"><div class="ic-val ${f ? 'flag-' + f : ''}">${esc(raw)}<small> ${esc(i.unit)}</small></div>${rg ? `<div class="muted small">參考 ${rg}</div>` : ''}</div>
    </div>
    <div class="row-between ic-meta"><span class="muted small">${d ? '比上次 ' + d : ''}${cmpOf(raw) ? `${d ? ' · ' : ''}檢測界限值` : ''}</span><span class="badge ${statusCls(st)}">${FLAG_TXT[st]}</span></div>
    ${g ? `<div class="ic-what">${esc(g.what)}</div>` : ''}
    ${why?.length ? `<div class="ic-why">ⓘ ${f === 'P' ? '陽性代表' : f === 'L' ? '偏低常見原因' : '偏高常見原因'}：${esc(why.slice(0, 3).join('；'))}</div>` : ''}
    ${f ? `<div class="ic-care"><b>日常照護建議</b><div>${esc(careOf(i.key, f))}</div></div>` : ''}
  </div>`;
}
function reportCardsHTML(ctx, r, onlyAbn) {
  let body = '', total = 0, abnTotal = 0;
  for (const g of GROUPS) {
    const gi = ctx.items.filter(i => i.group === g && r.values?.[i.key] != null && r.values[i.key] !== '');
    if (!gi.length) continue;
    const ab = gi.filter(i => flagOf(r.values[i.key], r.ranges?.[i.key]));
    total += gi.length; abnTotal += ab.length;
    const show = onlyAbn ? ab : gi;
    if (!show.length) continue;
    body += `<div class="grphead"><span>${g}</span>${ab.length ? `<span class="badge bad">${ab.length} 項異常</span>` : ''}</div>${show.map(i => itemCardHTML(ctx, r, i)).join('')}`;
  }
  const ex = r.extras || [], exAb = ex.filter(x => flagOf(x.result));
  total += ex.length; abnTotal += exAb.length;
  const exShow = onlyAbn ? exAb : ex;
  if (exShow.length) body += `<div class="grphead"><span>其他項目</span>${exAb.length ? `<span class="badge bad">${exAb.length} 項異常</span>` : ''}</div>`
    + exShow.map(x => { const f = flagOf(x.result); return `<div class="icard ${f ? 'abn' : ''}"><div class="row-between" style="align-items:flex-start">
      <div class="ic-abbr" style="font-size:16px">${esc(x.name)}</div><div class="ic-val ${f ? 'flag-' + f : ''}">${esc(x.result)}</div></div>
      <div class="row-between ic-meta"><span class="muted small">${esc(x.detail || '')}</span><span class="badge ${statusCls(statusOf(x.result))}">${FLAG_TXT[statusOf(x.result)]}</span></div>
      ${f ? `<div class="ic-care"><b>日常照護建議</b><div>請帶著這份報告和獸醫討論治療方式，以及需不需要和其他貓隔離。</div></div>` : ''}</div>`; }).join('');
  if (!total) return { html: '<div class="empty" style="padding:20px">這份報告只留存檔案，沒有輸入數值</div>', total, abnTotal };
  if (!body) body = '<div class="empty" style="padding:20px">🎉 這份報告沒有需要注意的項目</div>';
  return { html: body, total, abnTotal };
}

async function tabReports(ctx, q) {
  const id = ctx.cat.id, view = q.get('view') || 'list';
  const segH = seg([['list', '報告列表'], ['paged', '單份內容'], ['all', '歷次比較']], view, v => catURL(id, { tab: 'reports', view: v }));
  const desc = [...ctx.reports].reverse();
  if (!desc.length) return { html: segH + `<div class="empty"><div class="big">🩸</div>還沒有血檢報告</div>` };

  if (view === 'list') {
    return {
      html: segH + desc.map((r, i) => `<a class="card" href="${catURL(id, { tab: 'reports', view: 'paged', i })}"><div class="row-between">
        <div><h2>${fmtDate(r.date)}</h2><div class="muted">${repKind(r).icon} ${esc(repTitle(r))}${r.clinic ? ' · ' + esc(r.clinic) : ''}</div></div>
        ${badgeHTML(r)}</div></a>`).join(''),
    };
  }

  if (view === 'all') {
    const onlyAbn = q.get('abn') === '1', grp = q.get('grp') || '';
    const cols = ctx.reports.filter(hasData);
    const extraNames = [...new Set(cols.flatMap(r => (r.extras || []).map(x => x.name)))]
      .filter(n => !onlyAbn || cols.some(r => (r.extras || []).some(x => x.name === n && flagOf(x.result))));
    const exOf = (r, n) => (r.extras || []).find(x => x.name === n);
    let used = ctx.items.filter(i => cols.some(r => r.values?.[i.key] != null && r.values[i.key] !== ''));
    if (onlyAbn) used = used.filter(i => cols.some(r => flagOf(r.values?.[i.key], r.ranges?.[i.key])));
    if (grp) used = used.filter(i => i.group === grp);
    let rows = '';
    for (const g of GROUPS) {
      const gi = used.filter(i => i.group === g);
      if (!gi.length) continue;
      rows += `<tr class="gh"><th class="sticky">${g}</th>${cols.map(() => '<td></td>').join('')}</tr>`;
      rows += gi.map(i => `<tr data-key="${esc(i.key)}"><th class="sticky" data-gloss="${esc(i.key)}"><span class="gltap">${esc(i.abbr)}</span><small>${esc(i.unit)}</small></th>
        ${cols.map(r => {
          const raw = r.values?.[i.key], f = flagOf(raw, r.ranges?.[i.key]);
          return `<td class="${f ? 'flag-' + f : ''}">${raw != null && raw !== '' ? esc(raw) + flagMark(f) : '<span class="muted">–</span>'}</td>`;
        }).join('')}</tr>`).join('');
    }
    if (extraNames.length && (!grp || grp === '其他項目')) {
      rows += `<tr class="gh"><th class="sticky">其他項目</th>${cols.map(() => '<td></td>').join('')}</tr>`;
      rows += extraNames.map(n => `<tr><th class="sticky exname">${esc(n)}</th>${cols.map(r => { const x = exOf(r, n), f = x ? flagOf(x.result) : '';
        return `<td class="${f ? 'flag-' + f : ''}">${x ? esc(x.result) + flagMark(f) : '<span class="muted">–</span>'}</td>`; }).join('')}</tr>`).join('');
    }
    return {
      html: segH + `<div class="filters">
          <label class="check"><input type="checkbox" id="abn" ${onlyAbn ? 'checked' : ''}> 只看曾經異常的項目</label>
          <select id="grp"><option value="">全部分類</option>${GROUPS.concat('其他項目').map(g => `<option ${g === grp ? 'selected' : ''}>${g}</option>`).join('')}</select>
        </div>
        <div class="card" style="padding:8px 6px">
          <div class="matrix-wrap" id="mw"><table class="matrix">
            <thead><tr><th class="sticky">項目</th>${cols.map(r => `<th><a href="#/report/${encodeURIComponent(r.id)}">${fmtDate(r.date)}</a></th>`).join('')}</tr></thead>
            <tbody>${rows || `<tr><td class="muted" style="text-align:left">沒有符合的項目</td></tr>`}</tbody></table></div>
          <div class="muted small" style="padding:6px 10px">點項目名稱看白話說明，點日期看那一份報告。左右滑動看更多日期。</div>
        </div>
        <button class="btn block" id="csv">匯出 CSV（可用 Excel／Numbers 開）</button>`,
      after() {
        const mw = $('#mw'); mw.scrollLeft = mw.scrollWidth;
        const upd = () => location.replace(catURL(id, { tab: 'reports', view: 'all', abn: $('#abn').checked ? '1' : '', grp: $('#grp').value }));
        $('#abn').onchange = upd; $('#grp').onchange = upd;
        $('#csv').onclick = () => {
          const cell = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
          const lines = [['項目', '名稱', '單位', ...cols.map(r => r.date)].map(cell).join(',')];
          used.forEach(i => lines.push([i.abbr, i.name, i.unit, ...cols.map(r => r.values?.[i.key] ?? '')].map(cell).join(',')));
          extraNames.forEach(n => lines.push([n, '', '', ...cols.map(r => { const x = exOf(r, n); return x ? x.result + (x.detail ? ` (${x.detail})` : '') : ''; })].map(cell).join(',')));
          shareOrDownload(new File(['﻿' + lines.join('\r\n')], `${ctx.cat.name}-血檢-${today()}.csv`, { type: 'text/csv' }));
        };
      },
    };
  }

  // 逐份
  const i = Math.min(Math.max(+q.get('i') || 0, 0), desc.length - 1), r = desc[i];
  const nav = `<div class="pager">
    ${i < desc.length - 1 ? `<a class="btn" href="${catURL(id, { tab: 'reports', view: 'paged', i: i + 1 })}">‹ 較舊</a>` : '<span class="btn ghost">‹ 較舊</span>'}
    <span class="muted">${i + 1} / ${desc.length}</span>
    ${i > 0 ? `<a class="btn" href="${catURL(id, { tab: 'reports', view: 'paged', i: i - 1 })}">較新 ›</a>` : '<span class="btn ghost">較新 ›</span>'}
  </div>`;
  const photos = await dbByIdx('photos', 'reportId', r.id);
  const style = q.get('style') || 'card', onlyAbn = q.get('only') === '1';
  const cards = reportCardsHTML(ctx, r, onlyAbn);
  const pu = ch => catURL(id, { tab: 'reports', view: 'paged', i, style, only: onlyAbn ? '1' : '', ...ch });
  const firstImg = photos.find(p => (p.kind || 'image') === 'image' || p.previews?.length);
  return {
    html: segH + nav + `<div id="page">
      <div class="card"><div class="row-between">
        <div><h2>${fmtDate(r.date)}</h2><div class="muted">${repKind(r).icon} ${esc(repTitle(r))}${r.clinic ? ' · ' + esc(r.clinic) : ''}</div></div>${badgeHTML(r)}</div>
        ${r.note ? `<div style="margin-top:8px;white-space:pre-wrap">${esc(r.note)}</div>` : ''}
      </div>
      ${photos.length ? `<div class="card"><h3>原始報告</h3>
        ${firstImg ? `<div class="bigphoto" data-id="${firstImg.id}"><img src="${blobURL(firstImg.kind === 'pdf' ? firstImg.previews[0] : firstImg.blob)}" alt="報告照片"><span class="zoom">🔍 點擊放大</span></div>` : ''}
        ${photos.length > (firstImg ? 1 : 0) ? `<div class="photos" style="margin-top:8px">${photos.filter(p => p !== firstImg).map(p => attThumb(p)).join('')}</div>` : ''}</div>` : ''}
      ${cards.total ? `<div class="row-between" style="margin:4px 0 10px;gap:8px">
        <div class="unitseg"><a class="${style === 'card' ? 'on' : ''}" href="${pu({ style: 'card' })}">卡片</a><a class="${style === 'table' ? 'on' : ''}" href="${pu({ style: 'table', only: '' })}">表格</a></div>
        ${style === 'card' ? `<div class="unitseg"><a class="${!onlyAbn ? 'on' : ''}" href="${pu({ only: '' })}">全部</a><a class="${onlyAbn ? 'on' : ''}" href="${pu({ only: '1' })}">⚠ 需注意 ${cards.abnTotal}</a></div>` : ''}
      </div>` : ''}
      ${style === 'table' ? reportTablesHTML(ctx, r) : cards.html}
      ${cards.total ? `<div class="sumbar"><div><b>${cards.total}</b><span>檢測項目</span></div><div><b class="${cards.abnTotal ? 'flag-H' : ''}">${cards.abnTotal}</b><span>需注意</span></div><div><b>${fmtDate(r.date).slice(2)}</b><span>報告日期</span></div></div>
        <p class="muted small">說明為一般衛教資訊，幫助你在看診前先了解，不能取代獸醫診斷；請以報告上的參考範圍與醫師判讀為準。點任一張卡片可以看完整說明。</p>` : ''}
      <div class="btnrow"><a class="btn primary" href="#/report/${r.id}/edit">編輯</a><button id="del" class="btn danger">刪除</button></div>
      </div>`,
    after() {
      $$('.photos .ph, .bigphoto').forEach(el => el.onclick = () => openAttachment(photos.find(p => p.id === el.dataset.id)));
      $('#del').onclick = async () => {
        if (!confirm(`確定刪除 ${fmtDate(r.date)} 的報告？`)) return;
        await deleteReport(r.id); toast('已刪除'); goReplace(catURL(id, { tab: 'reports', view: 'list' }));
      };
      // 左右滑動翻頁
      let sx = null, sy = null;
      const pg = $('#page');
      pg.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
      pg.addEventListener('touchend', e => {
        if (sx == null) return;
        const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
        if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
        const ni = dx < 0 ? i + 1 : i - 1;   // 往左滑 = 較舊
        if (ni >= 0 && ni < desc.length) location.replace(catURL(id, { tab: 'reports', view: 'paged', i: ni }));
      });
    },
  };
}

/* ---------- 圖表：單項 / 對照 / 多項並列 ---------- */
function tabCharts(ctx, q) {
  const id = ctx.cat.id, mode = q.get('mode') || 'single', range = q.get('range') || 'all', from = rangeFrom(range);
  const showEv = q.get('ev') !== '0';
  const all = itemsWithData(ctx);
  const keep = { range, item: q.get('item'), items: q.get('items'), ev: q.get('ev') };
  const segH = seg([['single', '單項'], ['compare', '對照'], ['multi', '多項並列']], mode, v => catURL(id, { tab: 'charts', ...keep, mode: v }));
  const rangeH = `<div class="chips-nav">${[['all', '全部'], ['3y', '近3年'], ['2y', '近2年'], ['1y', '近1年']]
    .map(([k, l]) => `<a class="chipbtn ${k === range ? 'on' : ''}" href="${catURL(id, { tab: 'charts', ...keep, mode, range: k, abn: q.get('abn') })}">${l}</a>`).join('')}</div>`;
  if (!all.length) return { html: segH + `<div class="empty">至少要有一份報告（或一筆體重）才能畫圖</div>` };
  const evs = showEv ? ctx.events.filter(e => e.type !== 'weight' && (!from || (e.isRange ? (e.endDate || today()) >= from : e.date >= from))) : [];
  const evToggle = `<label class="check" style="margin:8px 0 0"><input type="checkbox" id="ev" ${showEv ? 'checked' : ''}> 在圖上標出日曆事件</label>`;
  const noRangeHint = !ctx.events.some(e => e.isRange)
    ? `<div class="note">💡 在日曆新增「一段期間」的事件，例如開始吃處方飼料、皮下點滴療程，就會以色帶顯示在圖上，方便比較治療前後的變化。
        <a class="btn sm" style="margin-top:8px" href="#/event/new?cat=${id}&type=treatment&range=1">＋ 新增期間事件</a></div>` : '';
  const bindEv = () => { $('#ev').onchange = e => location.replace(catURL(id, { tab: 'charts', ...keep, mode, ev: e.target.checked ? '' : '0' })); };

  if (mode === 'multi') {
    const onlyAbn = q.get('abn') === '1';
    let list = itemsWithData(ctx, from);
    if (onlyAbn) list = list.filter(i => seriesOf(ctx, i.key, from).some(p => flagOf(p.raw, p.range || [i.lo, i.hi])));
    let h = '';
    for (const g of CHART_GROUPS) {
      const gi = list.filter(i => i.group === g);
      if (gi.length) h += `<div class="sec">${g}</div><div class="multi">${gi.map(i => miniCard(ctx, i, from)).join('')}</div>`;
    }
    return {
      html: segH + rangeH + `<label class="check"><input type="checkbox" id="abn" ${onlyAbn ? 'checked' : ''}> 只看曾經異常的項目</label>`
        + (h || '<div class="empty">這段期間沒有數值</div>'),
      after() {
        drawMinis(ctx, from);
        $('#abn').onchange = e => location.replace(catURL(id, { tab: 'charts', mode, range, abn: e.target.checked ? '1' : '' }));
      },
    };
  }

  if (mode === 'compare') {
    let keys = (q.get('items') || '').split(',').filter(k => all.some(i => i.key === k));
    if (!keys.length) keys = ['CREA', 'SDMA', 'PHOS', 'BUN', 'WEIGHT', 'HCT'].filter(k => all.some(i => i.key === k)).slice(0, 3);
    if (!keys.length) keys = [all[0].key];
    const panels = keys.map(k => ({ item: itemByKey(ctx, k), pts: seriesOf(ctx, k, from) }));
    return {
      html: segH + `<div class="flabel" style="margin-top:0">選擇要對照的指標（最多 4 個，點名稱可切換）</div>
        <div class="chips-nav wrap">${all.map(i => `<button type="button" class="chipbtn ${keys.includes(i.key) ? 'on' : ''}" data-k="${esc(i.key)}">${esc(i.abbr)}</button>`).join('')}</div>`
        + rangeH + `<div class="card">
          <div class="chart-wrap" id="cmp"></div>
          <div class="muted small" style="margin-top:6px">所有圖共用同一條時間軸。淺藍是參考範圍、紅點超出範圍；彩色色帶是期間事件（例如處方飼料、點滴），◆是單日事件。點圖表看同一天的所有數值。</div>
          ${evToggle}</div>${noRangeHint}`,
      after() {
        drawCompare($('#cmp'), panels, evs, { from });
        $$('[data-k]').forEach(b => b.onclick = () => {
          let ks = keys.includes(b.dataset.k) ? keys.filter(k => k !== b.dataset.k) : keys.concat(b.dataset.k);
          if (ks.length > 4) { toast('最多同時對照 4 個指標'); return; }
          if (!ks.length) return;
          location.replace(catURL(id, { tab: 'charts', ...keep, mode, items: ks.join(',') }));
        });
        bindEv();
      },
    };
  }

  const prefer = ['CREA', 'SDMA', 'BUN', 'PHOS', 'HCT', 'ALT', 'T4', 'GLU'];
  const sel = all.find(i => i.key === q.get('item'))
    || prefer.map(k => all.find(i => i.key === k)).find(i => i && seriesOf(ctx, i.key).length >= 2) || all[0];
  const pts = seriesOf(ctx, sel.key, from);
  const nums = pts.map(p => p.num);
  const outN = pts.filter(p => flagOf(p.raw, p.range || [sel.lo, sel.hi])).length;
  const lastRange = pts.length ? (pts[pts.length - 1].range || [sel.lo, sel.hi]) : [sel.lo, sel.hi];
  const opts = CHART_GROUPS.map(g => {
    const gi = all.filter(i => i.group === g);
    return gi.length ? `<optgroup label="${g}">${gi.map(i => `<option value="${esc(i.key)}" ${i === sel ? 'selected' : ''}>${esc(i.abbr)} ${esc(i.name !== i.abbr ? i.name : '')}</option>`).join('')}</optgroup>` : '';
  }).join('');
  const descPts = [...pts].reverse();
  return {
    html: segH + `<select id="item" aria-label="選擇項目">${opts}</select>` + rangeH + `
      <div class="card">
        <div class="row-between" style="align-items:flex-start"><h3>${esc(sel.abbr)} ${sel.name !== sel.abbr ? esc(sel.name) : ''}（${esc(sel.unit)}）
          ${rangeTxt(lastRange) ? `<br><span class="small" style="font-weight:400">參考範圍 ${rangeTxt(lastRange)}</span>` : ''}</h3>
          <button type="button" class="btn sm nowrap" data-gloss="${esc(sel.key)}">ⓘ 這是什麼</button></div>
        <div class="chart-wrap" id="chart"></div>
        <div class="muted small" style="margin-top:6px">淺色區塊是參考範圍，紅點表示超出範圍；彩色色帶是期間事件，◆是單日事件。點圖表看數值。</div>
        ${evToggle}
      </div>
      ${pts.length ? `<div class="stats">
        <div><span class="muted">最新</span><b>${esc(pts[pts.length - 1].raw)}</b></div>
        <div><span class="muted">最高</span><b>${fmtNum(Math.max(...nums))}</b></div>
        <div><span class="muted">最低</span><b>${fmtNum(Math.min(...nums))}</b></div>
        <div><span class="muted">超出範圍</span><b>${outN} / ${pts.length}</b></div></div>` : ''}
      <div class="card"><table class="rtable">
        <tr><th>日期</th><th class="ra">數值</th><th class="ra">比上次</th><th class="ra">狀態</th></tr>
        ${descPts.map((p, k) => {
          const f = flagOf(p.raw, p.range || [sel.lo, sel.hi]), prev = descPts[k + 1];
          return `<tr><td>${fmtDate(p.date)}</td><td class="v ${f ? 'flag-' + f : ''}">${esc(p.raw)}</td>
            <td class="d">${prev ? deltaTxt(p.num - prev.num) : ''}</td><td class="r ${f ? 'flag-' + f : ''}">${statusTxt(p.raw, p.range || [sel.lo, sel.hi])}</td></tr>`;
        }).join('')}
      </table></div>`,
    after() {
      drawCompare($('#chart'), [{ item: sel, pts }], evs, { from });
      $('#item').onchange = e => location.replace(catURL(id, { tab: 'charts', ...keep, mode, item: e.target.value }));
      bindEv();
    },
  };
}

/* ---------- 日曆 ---------- */
function tabCalendar(ctx, q) {
  const id = ctx.cat.id, t = today();
  const sel = q.get('day') || t;
  const month = q.get('month') || sel.slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const startDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const nDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const prevM = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const nextM = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  const due = nextDue(ctx);
  const byDay = {};
  const add = (d, k, v) => { (byDay[d] ||= { r: [], e: [] })[k].push(v); };
  ctx.reports.forEach(r => add(r.date, 'r', r));
  ctx.events.forEach(e => add(e.date, 'e', e));
  let cells = '';
  for (let i = 0; i < startDow; i++) cells += '<span></span>';
  for (let d = 1; d <= nDays; d++) {
    const ds = `${month}-${String(d).padStart(2, '0')}`, x = byDay[ds];
    const icons = [];
    x?.r.forEach(r => icons.push(repKind(r).icon));
    x?.e.forEach(e => icons.push(evType(e.type).icon));
    if (ds === due) icons.push('⏰');
    const inr = ctx.events.some(e => e.isRange && e.date < ds && ds <= (e.endDate || t));
    cells += `<a class="day ${ds === sel ? 'sel' : ''} ${ds === t ? 'today' : ''} ${inr ? 'inr' : ''}" href="${catURL(id, { tab: 'calendar', month, day: ds })}">
      <span class="dn">${d}</span><span class="dic">${[...new Set(icons)].slice(0, 3).join('')}</span></a>`;
  }
  const dx = byDay[sel] || { r: [], e: [] };
  const desc = [...ctx.reports].reverse();
  const dayList = dx.r.map(r => `<a class="evrow" href="${catURL(id, { tab: 'reports', view: 'paged', i: desc.indexOf(r) })}"><span class="evi">${repKind(r).icon}</span>
      <div><b>${esc(repTitle(r))}</b><div class="muted">${[esc(r.clinic), reportSummary(r).txt].filter(Boolean).join(' · ')}</div></div></a>`).join('')
    + ctx.events.filter(e => e.date === sel || (e.isRange && e.date <= sel && sel <= (e.endDate || t)))
      .map(e => e.isRange && e.date !== sel ? eventRow(e).replace('</b>', `</b> <span class="badge muted">第 ${daysBetween(e.date, sel) + 1} 天</span>`) : eventRow(e)).join('')
    + (sel === due ? `<div class="evrow"><span class="evi">⏰</span><div><b>建議血檢日</b><div class="muted">依每 ${ctx.cat.recheckMonths} 個月計算</div></div></div>` : '');
  const monthEvents = ctx.events.filter(e => e.date.startsWith(month) || (e.isRange && e.date <= `${month}-31` && (e.endDate || t) >= `${month}-01`));
  const legend = EVENT_TYPES.map(t => `${t.icon} ${t.label}`).join('　') + '　🩸 血檢　🧬 PCR　🧪 尿／糞　🩻 影像　⏰ 建議血檢日　▁ 期間進行中';
  return {
    html: `<div class="card cal">
        <div class="row-between calhead">
          <a class="btn" href="${catURL(id, { tab: 'calendar', month: prevM, day: sel })}" aria-label="上個月">‹</a>
          <b>${y} 年 ${m} 月</b>
          <a class="btn" href="${catURL(id, { tab: 'calendar', month: nextM, day: sel })}" aria-label="下個月">›</a>
        </div>
        <div class="grid7 dow">${['日', '一', '二', '三', '四', '五', '六'].map(d => `<span>${d}</span>`).join('')}</div>
        <div class="grid7">${cells}</div>
        ${month !== t.slice(0, 7) ? `<div style="text-align:center;margin-top:8px"><a href="${catURL(id, { tab: 'calendar' })}">回到今天</a></div>` : ''}
      </div>
      <div class="card"><h3 style="margin:0">${fmtDate(sel)}</h3>
        ${dayList || '<div class="muted" style="margin-top:8px">這天沒有紀錄</div>'}</div>
      ${monthEvents.length ? `<div class="card"><h3>本月事件（${monthEvents.length}）</h3>${monthEvents.map(eventRow).join('')}</div>` : ''}
      <div class="muted small" style="line-height:1.9">${legend}</div>`,
  };
}

/* ================= 事件表單 ================= */
async function viewEventForm(id, catId, date, type, isRange) {
  const e = id ? await dbGet('events', id) : { id: uid(), catId, date: date || today(), type: evType(type).k === type ? type : 'visit', title: '', note: '', value: null, isRange: isRange === '1', endDate: '' };
  if (!e) return (location.hash = '#/');
  const c = await dbGet('cats', e.catId);
  if (!c) return (location.hash = '#/');
  const back = catURL(e.catId, { tab: 'calendar', day: e.date });
  render(`<form id="f" class="card">
    <label class="field"><span id="dlabel">日期 *</span><input name="date" type="date" required value="${esc(e.date)}"></label>
    <div class="field"><span class="muted small">類型</span><div class="typegrid">
      ${EVENT_TYPES.map(t => `<label class="typebtn"><input type="radio" name="type" value="${t.k}" ${t.k === e.type ? 'checked' : ''}><span>${t.icon}<br>${t.label}</span></label>`).join('')}
    </div></div>
    <div id="rangebox"><label class="check"><input type="checkbox" name="isRange" ${e.isRange ? 'checked' : ''}> 這是一段期間（例如：吃處方飼料、打皮下點滴、用藥療程）</label>
      <div id="rf" class="field"><span class="muted small">結束日期</span>
        <div class="row-between"><input type="date" name="endDate" value="${esc(e.endDate || '')}" style="flex:1">
        <label class="check" style="margin:0;flex:none"><input type="checkbox" name="ongoing" ${e.isRange && !e.endDate ? 'checked' : ''}> 還在持續</label></div></div></div>
    <label class="field" id="wf"><span>體重（kg）</span><input name="value" inputmode="decimal" value="${e.value ?? ''}"></label>
    <label class="field"><span>標題</span><input name="title" value="${esc(e.title)}" placeholder="例如：開始吃腎臟處方飼料、嘔吐、回診"></label>
    <label class="field"><span>備註</span><textarea name="note">${esc(e.note)}</textarea></label>
    <button class="btn primary block">儲存</button>
    ${id ? `<div class="btnrow"><button type="button" id="del" class="btn danger">刪除事件</button></div>` : ''}
  </form>`, { title: `${c.name} · ${id ? '編輯事件' : '新增事件'}`, back });
  const f0 = $('#f');
  const syncW = () => {
    const w = $('input[name=type]:checked').value === 'weight', r = !w && f0.isRange.checked;
    $('#wf').hidden = !w; $('#rangebox').hidden = w; $('#rf').hidden = !r;
    f0.endDate.disabled = f0.ongoing.checked;
    $('#dlabel').textContent = r ? '開始日期 *' : '日期 *';
  };
  f0.addEventListener('change', syncW); syncW();
  $('#f').onsubmit = async ev => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    e.date = fd.get('date'); e.type = fd.get('type');
    e.title = String(fd.get('title') || '').trim(); e.note = String(fd.get('note') || '').trim();
    e.value = e.type === 'weight' ? numOf(fd.get('value')) : null;
    e.isRange = e.type !== 'weight' && !!fd.get('isRange');
    e.endDate = e.isRange && !fd.get('ongoing') ? String(fd.get('endDate') || '') : '';
    if (e.isRange && !fd.get('ongoing') && !e.endDate) return alert('請填結束日期，或勾選「還在持續」');
    if (e.endDate && e.endDate < e.date) return alert('結束日期不能早於開始日期');
    if (e.type === 'weight' && e.value == null) return alert('請輸入體重');
    await dbPut('events', e); toast('已儲存');
    location.hash = catURL(e.catId, { tab: 'calendar', day: e.date });
  };
  if (id) $('#del').onclick = async () => {
    if (!confirm('刪除這個事件？')) return;
    await dbDel('events', id); toast('已刪除'); location.hash = back;
  };
}

/* ================= 報告表單 ================= */
async function viewReportForm(id, catId, q = new URLSearchParams()) {
  const r = id ? await dbGet('reports', id) : { id: uid(), catId, kind: REPORT_KINDS.some(k => k.k === q.get('kind')) ? q.get('kind') : 'blood', title: '', date: today(), clinic: '', note: '', values: {}, ranges: {}, extras: [], createdAt: new Date().toISOString() };
  if (!r) return (location.hash = '#/');
  const ctx = await loadCat(r.catId);
  if (!ctx) return (location.hash = '#/');
  const items = ctx.items, archive = q.get('archive') === '1';
  const oldPhotos = id ? await dbByIdx('photos', 'reportId', id) : [];
  if (!id) r.clinic = ctx.reports[ctx.reports.length - 1]?.clinic || '';
  const removed = new Set(), added = [];
  let extras = (r.extras || []).map(x => ({ ...x }));
  const blood = () => $('select[name=kind]').value === 'blood';

  const groupsHTML = GROUPS.map(g => {
    const gi = items.filter(i => i.group === g);
    if (!gi.length) return '';
    const filled = gi.filter(i => r.values[i.key] != null && r.values[i.key] !== '').length;
    return `<details class="group" data-g="${g}" ${(!id && isBloodReport(r) && CORE_GROUPS.includes(g)) || filled ? 'open' : ''}><summary>${g}${filled ? `<span class="muted small">已填 ${filled}</span>` : ''}</summary><div class="items">
      ${gi.map(i => {
        const rg = r.ranges?.[i.key] || [i.lo, i.hi], v = r.values[i.key] ?? '';
        return `<div class="irow ${v !== '' ? 'filled' : ''}" data-key="${esc(i.key)}">
          <div class="nm"><b>${esc(i.abbr)}</b><small>${esc(i.name)}</small></div>
          ${i.qual ? `<select class="val" aria-label="${esc(i.abbr)} 結果">${['', '陰性', '陽性'].map(o => `<option value="${o}" ${o === v ? 'selected' : ''}>${o || '—'}</option>`).join('')}${v && !['陰性', '陽性'].includes(v) ? `<option selected>${esc(v)}</option>` : ''}</select>`
            : `<input class="val" type="text" ${i.snap ? 'list="snapopts"' : 'inputmode="decimal"'} autocomplete="off" value="${esc(v)}" aria-label="${esc(i.abbr)} 數值" ${i.snap ? 'placeholder="數值或 Normal"' : ''}>`}
          <span class="unit">${esc(i.unit)}</span>
          <div class="rng">參考範圍 <input class="lo" type="text" inputmode="decimal" value="${fmtNum(rg[0])}" aria-label="下限"> – <input class="hi" type="text" inputmode="decimal" value="${fmtNum(rg[1])}" aria-label="上限"></div>
        </div>`;
      }).join('')}
    </div></details>`;
  }).join('');

  const extrasCard = `<div class="card" id="excard">
      <h3>其他項目 <span class="muted small" style="font-weight:400">— 清單裡沒有的，例如 PCR、快篩、尿檢</span></h3>
      <div id="exlist"></div>
      <div class="btnrow" style="margin-top:8px"><button type="button" class="btn sm" id="exadd">＋ 新增一項</button></div>
      <details class="expick"><summary class="muted small">常見 PCR／快篩項目（點一下加入）</summary>
        <div class="chips">${PATHOGENS.filter(p => !p.item).map(p => `<button type="button" class="chipbtn" data-pn="${esc(p.name)}">${esc(p.name)}</button>`).join('')}</div></details>
    </div>
    <datalist id="pathlist">${PATHOGENS.map(p => `<option value="${esc(p.name)}">`).join('')}</datalist>
    <datalist id="resopts"><option value="陰性"><option value="陽性"><option value="弱陽性"><option value="正常"><option value="異常"></datalist>`;

  const picks = auto => `<div class="btn3">
      <label class="btn">${ic('camera')}拍照<input type="file" accept="image/*" capture="environment" hidden class="pick" data-auto="${auto}"></label>
      <label class="btn">${ic('photo')}相簿<input type="file" accept="image/*" multiple hidden class="pick" data-auto="${auto}"></label>
      <label class="btn">${ic('folder')}檔案<input type="file" accept="image/*,application/pdf,.pdf,.txt,.csv,text/plain,text/csv" multiple hidden class="pick" data-auto="${auto}"></label>
    </div>`;
  const mode0 = archive ? 'file' : 'sc';
  render(`<form id="f" class="rform">
    <label class="kindrow"><span>報告類型</span><select name="kind">${REPORT_KINDS.map(k => `<option value="${k.k}" ${k.k === (r.kind || 'blood') ? 'selected' : ''}>${k.label}</option>`).join('')}</select></label>
    <section id="step1" ${id ? 'hidden' : ''}>
      <div id="draftbar"></div>
      <button type="button" class="linkbtn" id="tores" ${id ? '' : 'hidden'}>${ic('back')}回到確認結果</button>
      <nav class="seg segc">${[['sc', '捷徑'], ['ocr', 'OCR'], ['file', '僅存檔']].map(([k, l]) => `<button type="button" data-mode="${k}" class="${k === mode0 ? 'on' : ''}">${l}</button>`).join('')}</nav>
      <div class="ipane" data-pane="sc" ${mode0 === 'sc' ? '' : 'hidden'}>
        <div class="ptitle">iPhone 捷徑辨識<small>使用 iPhone 內建文字辨識，支援多張照片</small></div>
        <div class="two"><a class="btn" id="runsc" href="shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}">${ic('photo')}① 選擇照片</a><button type="button" class="btn primary" id="pastenow">${ic('download')}② 匯入結果</button></div>
        <div class="hint">捷徑跑完後返回這裡，按「匯入結果」。</div>
        <button type="button" class="linkbtn" id="scset">${ic('gear')}捷徑設定</button>
      </div>
      <div class="ipane" data-pane="ocr" ${mode0 === 'ocr' ? '' : 'hidden'}>
        <div class="ptitle">OCR 自動辨識<small>在手機上辨識照片或 PDF，照片不會上傳・第一次使用需網路下載辨識元件</small></div>
        ${picks(1)}
        <div class="hint">多頁報告可一次選多張，結果會合併。</div>
      </div>
      <div class="ipane" data-pane="file" ${mode0 === 'file' ? '' : 'hidden'}>
        <div class="ptitle">僅存檔<small>不辨識內容，只把照片或 PDF 附在報告裡</small></div>
        ${picks(0)}
      </div>
      <details class="moreopt">
        <summary>${ic('more')}其他方式：貼上文字、手動輸入${ic('chev', 'chev')}</summary>
        <button type="button" class="orow" data-other="paste">${ic('paste')}貼上報告文字</button>
        <div class="opane" data-pane="paste" hidden>
          <div class="hint">在「照片」打開報告 → 點「原況文字」→ 全選、拷貝，再貼到下面。可以一頁一頁貼，結果會合併。</div>
          <textarea id="pastetxt" placeholder="在這裡貼上報告文字" autocomplete="off"></textarea>
          <div class="two"><button type="button" class="btn" id="pasteclip">從剪貼簿貼上</button><button type="button" class="btn primary" id="pastego">辨識文字</button></div>
        </div>
        <button type="button" class="orow" data-other="manual">${ic('pencil')}手動輸入檢驗數值</button>
      </details>
      <div id="prog" class="note" hidden></div>
    </section>
    <section id="step2" ${id ? '' : 'hidden'}>
      <div class="stephead"><h2>${id ? '報告內容' : '確認結果'}</h2><button type="button" class="linkbtn" id="toimp">${ic('plus')}繼續匯入</button></div>
      <div id="summary" hidden>
        <div class="sumhead">${ic('check')}<span id="sTitle">辨識完成</span></div>
        <div class="sumstats"><div><b id="sN">0</b><small>辨識項目</small></div><div><b id="sW">0</b><small>待核對</small></div><div><b id="sA">0</b><small>附件</small></div></div>
      </div>
      <div id="review"></div>
      <div id="status" class="note" hidden></div>
      <div class="card">
        <label class="field" id="datef" style="margin-top:0"><span>檢驗日期 *</span><input name="date" type="date" required value="${esc(r.date)}"><small class="dwarn" hidden>沒有讀到報告日期，請確認</small></label>
        <label class="field"><span>醫院／檢驗所</span><input name="clinic" value="${esc(r.clinic)}"></label>
        <label class="field" id="titlef"><span>報告名稱（選填）</span><input name="title" value="${esc(r.title || '')}" placeholder="例如：MVB 血液寄生蟲 PCR"></label>
        <label class="field"><span>備註（醫生說明、症狀、用藥）</span><textarea name="note">${esc(r.note)}</textarea></label>
      </div>
      <div class="card"><h3>原始報告</h3><div class="photos" id="phs"></div><div class="muted small" id="phnone">沒有附件</div></div>
      <div id="exTop"></div>
      <div id="numsec">
        <label class="check"><input type="checkbox" id="onlyFilled"> 只顯示已填的項目</label>
        <label class="check"><input type="checkbox" id="showR"> 顯示／修改這份報告的參考範圍</label>
        <div class="muted small" style="margin-bottom:10px">藍色是自動填入、黃色是待核對。只填報告上有的項目，其他留空。可輸入「&lt;0.1」；快篩可填 Normal／Abnormal。</div>
        <button type="button" class="btn block" id="shownum">顯示血檢數值項目</button>
        <div id="groups">${groupsHTML}</div>
        <datalist id="snapopts"><option value="Normal"><option value="Abnormal"></datalist>
      </div>
      <div id="exBottom">${extrasCard}</div>
      <button class="btn primary block" id="savebtn">確認並儲存</button>
    </section>
  </form>`, { title: `${ctx.cat.name} · ${id ? '編輯報告' : '新增報告'}`, back: id ? `#/report/${id}` : catURL(r.catId) });

  // 血液檢查：數值項目在前、其他項目在後；其他類型：其他項目在前
  const placeExtras = () => {
    const card = $('#excard');
    (blood() ? $('#exBottom') : $('#exTop')).appendChild(card);
    $('#numsec').classList.toggle('dim', !blood() && !$('#groups .irow.filled') && !shownum);
  };
  const exRow = (x, i) => `<div class="exrow ${x.auto ? 'auto' : ''}" data-i="${i}">
      <input class="exn" list="pathlist" value="${esc(x.name)}" placeholder="項目名稱" aria-label="項目名稱">
      <input class="exr" list="resopts" value="${esc(x.result)}" placeholder="結果" aria-label="結果">
      <button type="button" class="del" aria-label="刪除">✕</button>
      <input class="exd" value="${esc(x.detail || '')}" placeholder="說明（選填），例如 Ct >35、病原量" aria-label="說明">
    </div>`;
  const drawExtras = () => {
    $('#exlist').innerHTML = extras.length ? extras.map(exRow).join('') : '<div class="muted small">還沒有項目</div>';
    $$('.exrow').forEach(row => {
      const x = extras[+row.dataset.i];
      row.querySelector('.exn').oninput = e => { x.name = e.target.value; x.auto = false; row.classList.remove('auto'); };
      row.querySelector('.exr').oninput = e => { x.result = e.target.value; x.auto = false; row.classList.remove('auto'); paintRes(row, x); };
      row.querySelector('.exd').oninput = e => { x.detail = e.target.value; };
      row.querySelector('.del').onclick = () => { extras.splice(+row.dataset.i, 1); drawExtras(); saveDraft(); };
      paintRes(row, x);
    });
  };
  const paintRes = (row, x) => row.querySelector('.exr').classList.toggle('pos', !!flagOf(x.result));
  const addExtra = (x, focus) => {
    const i = extras.findIndex(e => e.name === x.name && x.name);
    if (i >= 0) Object.assign(extras[i], x); else extras.push(x);
    drawExtras();
    if (focus) $$('.exrow').pop()?.querySelector(x.name ? '.exr' : '.exn').focus();
  };
  $('#exadd').onclick = () => addExtra({ name: '', result: '', detail: '' }, true);
  $$('[data-pn]').forEach(b => b.onclick = () => addExtra({ name: b.dataset.pn, result: '', detail: '' }, true));   // 結果留空，不預設陰性
  let shownum = false;
  $('#shownum').onclick = () => { shownum = true; placeExtras(); };
  drawExtras(); placeExtras();
  $('select[name=kind]').onchange = placeExtras;

  // 兩個步驟：匯入 → 確認結果。只是切換顯示，已填的資料都留著
  const goStep = n => {
    $('#step1').hidden = n !== 1; $('#step2').hidden = n !== 2;
    if (n === 1) $('#tores').hidden = false;
    window.scrollTo(0, 0);
  };
  $('#toimp').onclick = () => goStep(1);
  $('#tores').onclick = () => goStep(2);
  // 匯入方式：捷徑｜OCR｜僅存檔
  $$('[data-mode]').forEach(b => b.onclick = () => {
    $$('[data-mode]').forEach(o => o.classList.toggle('on', o === b));
    $$('.ipane').forEach(p => p.hidden = p.dataset.pane !== b.dataset.mode);
  });
  $('#scset').onclick = openShortcutHelp;
  $$('[data-other]').forEach(b => b.onclick = () => {
    if (b.dataset.other === 'manual') { shownum = true; placeExtras(); return goStep(2); }
    const p = $('.opane[data-pane=paste]'); p.hidden = !p.hidden;
    if (!p.hidden) $('#pastetxt').focus();
  });

  const phs = $('#phs'), status = $('#status'), prog = $('#prog');
  const setStatus = (html, cls = '') => { status.hidden = !html; status.className = 'note ' + cls; status.innerHTML = html; };
  const setProg = (html, cls = '') => { prog.hidden = !html; prog.className = 'note ' + cls; prog.innerHTML = html; };
  const attList = () => oldPhotos.filter(p => !removed.has(p.id)).concat(added);
  const drawPhotos = () => {
    const list = attList();
    phs.innerHTML = list.map(p => attThumb(p, true)).join('');
    $('#phnone').hidden = list.length > 0;
    $('#sA').textContent = list.length;
    $$('.ph', phs).forEach(el => {
      const p = list.find(x => x.id === el.dataset.id);
      el.querySelector('img, .fileic')?.addEventListener('click', () => openAttachment(p));
      el.querySelector('.rm').onclick = () => {
        if (oldPhotos.includes(p)) removed.add(p.id); else added.splice(added.indexOf(p), 1);
        drawPhotos(); saveDraft();
      };
    });
  };
  drawPhotos();

  /* ---------- 辨識結果：摘要＋待核對 ---------- */
  const rowOf = k => $(`.irow[data-key="${CSS.escape(k)}"]`);
  const itemOf = k => items.find(i => i.key === k);
  const review = new Map();          // key → { type: 'conflict' | 'sug' | 'suspect' | 'check', ... }
  const foundKeys = new Set();
  let pages = 0, srcName = '', dateNeedsCheck = false;
  const RANK = { conflict: 4, sug: 3, suspect: 2, check: 1 };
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
    $('#sTitle').textContent = pages ? `辨識完成 · ${srcName}${pages > 1 ? `（${pages} 次匯入）` : ''}` : '';
    const list = [...review.entries()].filter(([k]) => rowOf(k));
    const anySug = list.some(([, x]) => x.type === 'sug' || x.type === 'conflict');
    $('#review').innerHTML = !list.length ? '' : `<div class="rvhead"><span>待核對 ${list.length} 項</span>${anySug ? '<button type="button" class="linkbtn" data-rvall>全部套用建議</button>' : ''}</div>
      <div class="rvlist">${list.map(([k, x]) => {
        const it = itemOf(k), row = rowOf(k), cur = $('.val', row).value, lo = $('.lo', row).value, hi = $('.hi', row).value;
        let msg = '', act = '';
        if (x.type === 'conflict') { msg = `另一次匯入讀到 ${esc(x.nv)}，目前保留 ${esc(x.old)}${x.touched ? '（你修改過）' : ''}`; act = `<button type="button" class="btn sm" data-rv="use">改用 ${esc(x.nv)}</button>`; }
        else if (x.type === 'sug') {
          msg = '可能少了小數點：' + [x.value ? `數值 ${esc(cur)} → ${esc(x.value)}` : '', x.range ? `範圍 ${esc(lo)}–${esc(hi)} → ${fmtNum(x.range[0])}–${fmtNum(x.range[1])}` : ''].filter(Boolean).join('，');
          act = `<button type="button" class="btn sm" data-rv="use">套用建議</button>`;
        }
        else if (x.type === 'suspect') msg = '數值或參考範圍和常見值差很多，可能對錯列或單位不同';
        else msg = '照片辨識結果，請對照原始報告';
        return `<div class="rvrow" data-k="${esc(k)}">
          <div class="rvt"><b>${esc(it.abbr)}</b><small>${esc(it.name)}${it.unit ? ' · ' + esc(it.unit) : ''}</small><span class="rvv">${esc(cur)}</span></div>
          <div class="rvmsg">${msg}</div>
          <div class="rvact">${act}<button type="button" class="btn sm" data-rv="ok">沒問題</button><button type="button" class="btn sm" data-rv="edit">修改</button></div>
        </div>`;
      }).join('')}</div>`;
    $$('#review [data-rv]').forEach(b => b.onclick = () => {
      const k = b.closest('.rvrow').dataset.k, x = review.get(k), row = rowOf(k);
      if (b.dataset.rv === 'use') applyFix(k, x);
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
    if (n) { const of = $('#onlyFilled'); of.checked = true; of.onchange({ target: of }); }
    drawReview(); goStep(2); saveDraft();
  };

  let busy = false;
  const setBusy = b => { busy = b; window.reportBusy = b; $('#savebtn').disabled = b; $$('.pick').forEach(p => p.disabled = b); };
  $$('.pick').forEach(inp => inp.onchange = async e => {
    const files = [...e.target.files]; e.target.value = '';
    if (!files.length || busy) return;
    const auto = inp.dataset.auto === '1', mode = blood() ? 'blood' : 'zh';
    let found = [], exFound = [], dateFound = null, failed = [];
    setBusy(true);
    try {
      for (const [fi, f] of files.entries()) {
        try {
          const tag = files.length > 1 ? `第 ${fi + 1}/${files.length} 張` : esc(f.name || '照片');
          const res = await processFile(f, auto, msg => setProg(`${tag}：${esc(msg)}`), mode);
          added.push({ id: uid(), ...res.att });
          drawPhotos();
          if (res.text) {
            const pr = parseReport(res.text, items, { ocr: res.ocr });
            // 外送／PCR 報告：一列「項目 … 陰性／陽性」
            parseExtras(res.text).forEach(x => {
              if (x.item && !pr.values[x.item]) { pr.values[x.item] = x.result; return; }   // FIV、FeLV 放進內建項目
              if (x.item) return;
              exFound.push(x.name); addExtra(x);
            });
            found = found.concat(applyParsed(pr));
            reviewParsed(pr, pr.warnings);
            dateFound ||= pr.date;
          }
        } catch (err) {
          console.error(err); failed.push(`${f.name || '照片'}（${err.message}）`);
        }
      }
    } finally { setBusy(false); }
    setProg('');
    if (!auto) { setStatus(failed.length ? `<div class="w">失敗：${failed.map(esc).join('、')}</div>` : ''); drawReview(); goStep(2); saveDraft(); return; }
    found = [...new Set(found)];
    exFound.forEach(n => foundKeys.add('x:' + n));
    const total = found.length + exFound.length;
    if (dateFound) foundDate = true;
    setDate(dateFound, total > 0);
    let msg = total ? '' : '找不到可辨識的內容，檔案已附上。可以手動輸入，或直接儲存只留存檔案。';
    if (failed.length) msg += `<div class="w">失敗：${failed.map(esc).join('、')}。可以再選一次重新辨識。</div>`;
    setStatus(msg);
    finishImport('OCR', found.length);
  });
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
      if (x.item) { if (!res.values[x.item]) res.values[x.item] = x.result; return; }
      exFound.push(x.name); addExtra(x);
    });
    lastPasted = text;
    const found = applyParsed(res), date = findDate(text);
    reviewParsed(res);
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
    $$('#groups details').forEach(d => { d.hidden = e.target.checked && !d.querySelector('.irow.filled'); if (e.target.checked) d.open = true; });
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
    kind: $('select[name=kind]').value, date: $('input[name=date]').value, clinic: $('input[name=clinic]').value,
    title: $('input[name=title]').value, note: $('textarea[name=note]').value,
    rows: $$('.irow').filter(row => $('.val', row).value.trim() || row.dataset.rtouched).map(row => ({
      k: row.dataset.key, v: $('.val', row).value, lo: $('.lo', row).value, hi: $('.hi', row).value,
      auto: row.classList.contains('auto'), touched: row.dataset.touched || '', rtouched: row.dataset.rtouched || '' })),
    extras: extras.map(x => ({ ...x })), added: added.map(p => ({ ...p })),
    review: [...review.entries()], foundKeys: [...foundKeys], pages, srcName, dateNeedsCheck, foundDate, shownum,
  });
  const flushDraft = async () => {
    clearTimeout(draftTimer);
    if (id || !dirty || !$('#f.rform')) return;
    try { await tx('kv', 'readwrite', t => t.objectStore('kv').put(collectDraft(), 'draft'), { quiet: true }); } catch (e) { console.error(e); }
  };
  const saveDraft = () => { if (id) return; dirty = true; clearTimeout(draftTimer); draftTimer = setTimeout(flushDraft, 700); };
  window.flushDraft = flushDraft;
  $('#f').addEventListener('input', e => { if (e.target.id !== 'pastetxt') saveDraft(); });
  $('#f').addEventListener('change', e => { if (!e.target.classList.contains('pick') && e.target.id !== 'pastetxt') saveDraft(); });
  const restoreDraft = d => {
    $('select[name=kind]').value = d.kind || 'blood';
    $('input[name=date]').value = d.date || r.date; $('input[name=clinic]').value = d.clinic || '';
    $('input[name=title]').value = d.title || ''; $('textarea[name=note]').value = d.note || '';
    (d.rows || []).forEach(x => {
      const row = rowOf(x.k); if (!row) return;
      $('.val', row).value = x.v; $('.lo', row).value = x.lo; $('.hi', row).value = x.hi;
      row.classList.toggle('filled', !!x.v.trim()); row.classList.toggle('auto', !!x.auto);
      if (x.touched) row.dataset.touched = x.touched; if (x.rtouched) row.dataset.rtouched = x.rtouched;
      if (x.v.trim()) row.closest('details').open = true;
    });
    extras = d.extras || []; drawExtras();
    added.push(...(d.added || [])); drawPhotos();
    (d.review || []).forEach(([k, x]) => { if (rowOf(k)) { review.set(k, x); rowOf(k).classList.add('warn'); } });
    (d.foundKeys || []).forEach(k => foundKeys.add(k));
    pages = d.pages || 0; srcName = d.srcName || ''; foundDate = !!d.foundDate; shownum = !!d.shownum;
    dateNeedsCheck = !!d.dateNeedsCheck; $('#datef').classList.toggle('warn', dateNeedsCheck); $('.dwarn').hidden = !dateNeedsCheck;
    r.id = d.id || r.id; dirty = true;
    placeExtras(); drawReview();
    if (pages) { const of = $('#onlyFilled'); of.checked = true; of.onchange({ target: of }); }
    goStep(2);
  };
  if (!id) {
    const d = await dbGet('kv', 'draft');
    if (d && d.catId === r.catId) {
      if (q.get('draft') === '1') restoreDraft(d);
      else {
        const n = (d.rows || []).filter(x => x.v.trim()).length + (d.extras || []).length, a = (d.added || []).length;
        $('#draftbar').innerHTML = `<div class="draftbar"><div><b>有一份尚未完成的報告</b><small>${esc(REPORT_KINDS.find(k => k.k === d.kind)?.label || '')}${n ? ` · ${n} 項` : ''}${a ? ` · ${a} 個附件` : ''} · 最後編輯 ${draftTime(d.at)}</small></div>
          <div class="two"><button type="button" class="btn" id="dDrop">捨棄草稿</button><button type="button" class="btn primary" id="dGo">繼續編輯</button></div></div>`;
        $('#dGo').onclick = () => { $('#draftbar').innerHTML = ''; restoreDraft(d); };
        $('#dDrop').onclick = async () => { if (!confirm('捨棄這份尚未完成的報告？')) return; await clearDraft(); $('#draftbar').innerHTML = ''; };
      }
    }
  }

  let saving = false;
  $('#f').onsubmit = async e => {
    e.preventDefault();
    if (busy) return alert('還在辨識中，請等辨識完成再儲存。');
    if (saving) return;
    const fd = new FormData(e.target);
    r.kind = fd.get('kind'); r.title = String(fd.get('title') || '').trim();
    r.date = fd.get('date'); r.clinic = String(fd.get('clinic') || '').trim(); r.note = String(fd.get('note') || '').trim();
    r.values = {}; r.ranges = {};
    const bad = [];
    $$('.irow').forEach(row => {
      const v = $('.val', row).value.trim().replace(/[,，]/g, '.');
      if (!v) return;
      if (!/^[<>≤≥]?\s*-?\d+(\.\d+)?$/.test(v) && !isQualText(v)) bad.push(row.dataset.key);
      r.values[row.dataset.key] = v;
      r.ranges[row.dataset.key] = [numOrNull($('.lo', row).value.trim()), numOrNull($('.hi', row).value.trim())];
    });
    r.extras = extras.map(x => ({ name: x.name.trim(), result: String(x.result || '').trim(), detail: String(x.detail || '').trim() })).filter(x => x.name);
    const hasFile = added.length || oldPhotos.length > removed.size;
    if (!hasData(r) && !hasFile && !confirm('沒有填任何內容，也沒有附檔，仍要儲存嗎？')) return;
    if (dateNeedsCheck && !confirm(`沒有從報告讀到檢驗日期，目前是 ${fmtDate(r.date)}。\n日期正確嗎？（不正確請按「取消」修改）`)) { $('input[name=date]').focus(); return; }
    if (review.size && !confirm(`還有 ${review.size} 項待核對，確定要儲存嗎？`)) { window.scrollTo(0, 0); return; }
    if (bad.length && !confirm(`這些項目不是單純的數字或陰性／陽性：${bad.map(k => itemOf(k)?.abbr || k).join('、')}\n仍要儲存嗎？（不會畫進趨勢圖）`)) return;
    // 重複報告：同一隻貓、同一天，數值大多相同 → 很可能存過了；同一天同類型 → 提醒可能是同一份的另一頁
    const sameDay = (await dbByIdx('reports', 'catId', r.catId)).filter(o => o.id !== r.id && o.date === r.date);
    if (sameDay.length) {
      const score = o => { const ks = Object.keys(r.values).filter(k => o.values?.[k] != null && o.values[k] !== '');
        const same = ks.filter(k => String(o.values[k]).trim() === String(r.values[k]).trim()).length;
        return { shared: ks.length, same }; };
      const dup = sameDay.map(o => ({ o, ...score(o) })).find(x => x.same >= 3 && x.same / x.shared >= 0.8);
      const sameKind = sameDay.find(o => (o.kind || 'blood') === (r.kind || 'blood'));
      if (dup && !confirm(`這份報告好像已經存過了\n${fmtDate(r.date)} 已經有一份${repTitle(dup.o)}，有 ${dup.same} 項數值完全相同。\n\n確定還要再存一份嗎？`)) return;
      if (!dup && sameKind && !confirm(`${fmtDate(r.date)} 已經有一份${repTitle(sameKind)}。\n如果這是同一份報告的另一頁，建議取消，改到原本那份按「編輯」補上。\n\n確定要另外存一份嗎？`)) return;
    }
    saving = true; $('#savebtn').disabled = true;
    try {
      r.updatedAt = new Date().toISOString();
      await tx(['reports', 'photos'], 'readwrite', t => {
        t.objectStore('reports').put(r);
        removed.forEach(pid => t.objectStore('photos').delete(pid));
        added.forEach(p => t.objectStore('photos').put({ ...p, reportId: r.id }));
      });
      clearTimeout(draftTimer); dirty = false;
      if (!id) await clearDraft();
    } catch (err) {
      saving = false; $('#savebtn').disabled = false;
      return alert('儲存失敗：' + err.message);
    }
    toast('已儲存');
    location.hash = `#/report/${r.id}`;
  };
}

/* ================= 設定：項目、備份 ================= */
async function viewSettings() {
  const items = await getItems();
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : null;
  const dbxHTML = await dropboxCardHTML();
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
        <button id="icsall" class="btn primary">📅 把所有倒數加入 iPhone 行事曆</button>
        <button id="badge" class="btn">🔴 在 App 圖示顯示提醒數字</button></div>
      <div class="note">• 行事曆：會加入下次血檢、用品到期、週期處理日，並提前提醒。加入後，iPhone 內建的「行事曆」桌面小工具和鎖定畫面小工具就能看到倒數。日期變動後可以再加入一次（舊的可在行事曆裡刪除）。<br>
        • 圖示數字：顯示「需要注意的用品＋7 天內要血檢」的數量，需要 iOS 16.4 以上並從主畫面圖示開啟本 app。</div>
    </div>
    ${dbxHTML}
    <div class="card"><h2>手動備份</h2>
      <div class="muted">資料預設儲存在這支手機的這個 app 裡；開啟 Dropbox 備份後，備份也會存到你的 Dropbox。沒有備份的話，換手機、刪除 app 或清除 Safari 資料都會不見，請定期匯出備份（存到「檔案」或 iCloud Drive）。照片辨識（OCR）在手機上進行，照片不會上傳。</div>
      <div class="btnrow"><button id="exp" class="btn primary">匯出備份</button>
      <label class="btn">匯入備份<input id="imp" type="file" accept=".json,application/json" hidden></label></div>
      ${persisted === false ? `<div class="note">提示：從主畫面圖示開啟本 app，資料比較不會被系統清除。</div>` : ''}
    </div>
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
async function photoToJSON(p) {
  return { id: p.id, reportId: p.reportId, kind: p.kind || 'image', name: p.name || '',
    data: await blobToDataURL(p.blob), previews: p.previews ? await Promise.all(p.previews.map(blobToDataURL)) : undefined };
}
async function buildBackupData(inlinePhotos = true) {
  const [cats0, reports, events, photos, items, supplies0] = await Promise.all([dbAll('cats'), dbAll('reports'), dbAll('events'), dbAll('photos'), dbGet('kv', 'items'), dbAll('supplies')]);
  const withPhoto = list => Promise.all(list.map(async o => ({ ...o, photo: o.photo ? await blobToDataURL(o.photo) : null })));
  const [cats, supplies] = await Promise.all([withPhoto(cats0), withPhoto(supplies0)]);
  return {
    app: 'catlab', version: 3, exportedAt: new Date().toISOString(), cats, reports, events, supplies, items: items || null,
    photos: inlinePhotos ? await Promise.all(photos.map(photoToJSON)) : photos.map(p => ({ id: p.id, reportId: p.reportId })),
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
}
async function importBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { return alert('檔案格式不對'); }
  if (await importBackupData(data)) { toast('匯入完成'); location.hash = '#/'; }
}
// 回傳 true = 已匯入
async function importBackupData(data) {
  if (data?.app !== 'catlab') { alert('這不是本 app 的備份檔'); return false; }
  data.reports ||= [];
  const events = data.events || [];
  const unPhoto = list => Promise.all((list || []).map(async o => ({ ...o, photo: typeof o.photo === 'string' && o.photo.startsWith('data:') ? await dataURLToBlob(o.photo) : null })));
  const cats = await unPhoto(data.cats), supplies = await unPhoto(data.supplies);
  const when = data.exportedAt ? new Date(data.exportedAt).toLocaleString('zh-TW', { hour12: false }) : '';
  if (!confirm(`備份時間：${when}\n內容：${cats.length} 隻貓、${data.reports.length} 份報告、${events.length} 筆紀錄、${supplies.length} 筆用品、${(data.photos || []).length} 個報告檔案\n\n相同的資料會以備份為準，手機上其他資料保留。要匯入嗎？`)) return false;
  // 一張一張轉回檔案，轉完就丟掉文字版，降低記憶體高峰
  const photos = [];
  for (const p of (data.photos || []).filter(p => p.data)) {
    photos.push({ id: p.id, reportId: p.reportId, kind: p.kind || 'image', name: p.name || '',
      blob: await dataURLToBlob(p.data),
      previews: p.previews ? await Promise.all(p.previews.map(dataURLToBlob)) : undefined });
    p.data = p.previews = null;
  }
  await tx(['cats', 'reports', 'photos', 'events', 'supplies', 'kv'], 'readwrite', t => {
    cats.forEach(c => t.objectStore('cats').put(c));
    supplies.forEach(x => t.objectStore('supplies').put(x));
    data.reports.forEach(r => t.objectStore('reports').put(r));
    events.forEach(e => t.objectStore('events').put(e));
    photos.forEach(p => t.objectStore('photos').put(p));
    if (data.items) t.objectStore('kv').put(data.items, 'items');
  });
  return true;
}

/* ================= 啟動 ================= */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  // 有新版本時：新版在背景下載好後跳出提示，按「更新」才切換並重新載入
  const showUpdate = w => {
    if (!w || $('#updbar')) return;
    const bar = document.createElement('div');
    bar.id = 'updbar'; bar.setAttribute('role', 'status');
    bar.innerHTML = `<span>有新版本可以使用</span><button type="button" class="btn primary">更新</button><button type="button" class="x" aria-label="稍後">✕</button>`;
    $('.btn', bar).onclick = async () => {
      if (window.reportBusy) return alert('正在辨識報告，完成後再更新。');
      $('.btn', bar).disabled = true;
      await window.flushDraft?.();   // 新增到一半的報告先存成草稿，更新後可以接著做
      wantReload = true; w.postMessage('skipWaiting');
    };
    $('.x', bar).onclick = () => bar.remove();
    document.body.appendChild(bar);
  };
  let wantReload = false, reloading = false;   // 只有按了「更新」才重新載入（第一次安裝不必）
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!wantReload || reloading) return;
    reloading = true; location.reload();
  });
  navigator.serviceWorker.register('sw.js').then(reg => {
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w);
      });
    });
    // 從主畫面開的 app 常常只是切回前景、不會重新載入，回到前景時也檢查一次
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }).catch(() => {});
}
navigator.storage?.persist?.().catch(() => {});
route();
