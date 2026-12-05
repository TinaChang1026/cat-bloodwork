'use strict';
/* 檢驗項目與預設參考範圍（原本都在 app.js；依 index.html 的順序載入，共用全域函式） */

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
  ['UPC', '尿蛋白／肌酸酐比', '', 0, 0.4, '腎臟'],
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
  { k: 'diet', label: '飲食', icon: 'fork' },
  { k: 'water', label: '飲水', icon: 'glass' },
  { k: 'stool', label: '便便', icon: 'stool' },
  { k: 'urine', label: '尿尿', icon: 'drops' },
  { k: 'weight', label: '體重', icon: 'chart' },
  { k: 'symptom', label: '症狀', icon: 'list' },
  { k: 'med', label: '用藥', icon: 'pill' },
  { k: 'visit', label: '看診', icon: 'hospital' },
  { k: 'vaccine', label: '疫苗', icon: 'syringe' },
  { k: 'deworm', label: '點藥', icon: 'dropper' },
  { k: 'treatment', label: '清潔', icon: 'wash' },
  { k: 'other', label: '其他', icon: 'shapes' },
];
const evType = k => EVENT_TYPES.find(t => t.k === k) || EVENT_TYPES[EVENT_TYPES.length - 1];

// v249 報告顯示順序（報告詳情、卡片、歷次比較）：預設照使用者的 IDEXX 報告（ProCyte＝CBC、Catalyst＝生化），
// '#名稱'＝段落標題，'x:代碼'＝沒有欄位、存在其他項目裡的（%RETIC、BUN/CREA、Osm Calc）；設定 → 報告項目順序可以改（kv repOrder）
const DEF_ORDER = ['#CBC', 'RBC', 'HCT', 'HGB', 'MCV', 'MCH', 'MCHC', 'RDW', 'x:%RETIC', 'RETIC', 'RETHGB', 'WBC', 'NEUP', 'LYMP', 'MONOP', 'EOSP', 'BASOP',
  'NEU', 'LYM', 'MONO', 'EOS', 'BASO', 'PLT', 'MPV', 'PCT', 'PDW',
  '#生化', 'GLU', 'CREA', 'BUN', 'x:BUN/CREA', 'PHOS', 'CA', 'TP', 'ALB', 'GLOB', 'AG', 'ALT', 'ALKP', 'GGT', 'TBIL', 'CHOL', 'NH3', 'NA', 'K', 'NAK', 'CL', 'x:OSM CALC'];
const ORDER_X = { '%RETIC': '網狀紅血球%', 'BUN/CREA': '尿素氮／肌酸酐比', 'OSM CALC': '估算滲透壓' };
let REP_ORDER = null;
// 存過的順序＋之後新增的項目（接在所屬分類後面）；沒存過就用預設＋其他分類
function mergeOrder(saved, items) {
  const keys = new Set(items.map(i => i.key));
  const out = (Array.isArray(saved) && saved.length ? saved : DEF_ORDER).filter((x, i, a) => typeof x === 'string' && a.indexOf(x) === i && (x[0] === '#' || x.startsWith('x:') || keys.has(x)));
  const have = new Set(out);
  for (const it of items) {
    if (have.has(it.key)) continue;
    const h = '#' + it.group; let at = out.indexOf(h);
    if (at < 0) { out.push(h); at = out.length - 1; }
    let j = at + 1; while (j < out.length && out[j][0] !== '#') j++;
    out.splice(j, 0, it.key); have.add(it.key);
  }
  return out;
}
// 依順序分段：[{ name, keys: [...] }]
function orderSecs() {
  const o = REP_ORDER || mergeOrder(null, ITEMS_NOW || DEFAULT_ITEMS), secs = [];
  for (const x of o) { if (x[0] === '#') secs.push({ name: x.slice(1), keys: [] }); else { if (!secs.length) secs.push({ name: '檢驗結果', keys: [] }); secs[secs.length - 1].keys.push(x); } }
  return secs.filter(s => s.keys.length);
}
async function getItems() {
  const out = await getItems0();
  REP_ORDER = mergeOrder(await dbGet('kv', 'repOrder').catch(() => null), out);
  return out;
}
async function getItems0() {
  const saved = await dbGet('kv', 'items');
  if (!saved) return (ITEMS_NOW = DEFAULT_ITEMS.map(i => ({ ...i })));
  // 內建項目一律用最新的名稱、分類、順序，只保留使用者改過的參考範圍；自訂項目接在後面
  const defs = new Set(DEFAULT_ITEMS.map(d => d.key)), savedMap = new Map(saved.map(i => [i.key, i]));
  const out = DEFAULT_ITEMS.map(d => { const sv = savedMap.get(d.key); return sv ? { ...d, lo: sv.lo === undefined ? d.lo : sv.lo, hi: sv.hi === undefined ? d.hi : sv.hi } : { ...d }; });
  saved.filter(i => !defs.has(i.key)).forEach(i => out.push({ ...i, group: GROUPS.includes(i.group) ? i.group : '其他' }));
  return (ITEMS_NOW = out);
}
