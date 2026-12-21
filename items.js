'use strict';
/* 檢驗項目與預設參考範圍（原本都在 app.js；依 index.html 的順序載入，共用全域函式） */

/* ================= 檢驗項目與預設參考範圍 ================= */
// 參考範圍為常見貓用數值，各檢驗所不同，可在「設定」或每份報告裡修改
const GROUPS = ['血球', '白血球比例', '腎臟', '肝膽', '蛋白質', '血糖血脂', '胰臟／肌肉', '電解質／礦物質',
  '血氣分析', '心臟', '內分泌', '發炎', '凝血', '腸胃吸收', '傳染病快篩', '尿液', '其他'];   // v614 尿液（使用者選 pv=urine A：尿比重、尿液 pH；UPC 照舊在腎臟）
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
  ['RDW-SD', '紅血球分布寬度（絕對值）', 'fL', null, null, '血球', { key: 'RDWSD' }],   // v611 其他儀器（Mindray、Boule）的項目也有自己的欄位
  ['%RETIC', '網狀紅血球百分比', '%', null, null, '血球', { key: 'RETICP' }],   // v611 使用者：%RETIC、BUN/CREA 明明是 CBC、生化的項目，不要放在其他項目
  ['RETIC', '網狀紅血球', 'K/µL', 3, 50, '血球'],
  ['RETIC-HGB', '網狀紅血球血紅素', 'pg', 13.2, 20.8, '血球', { key: 'RETHGB' }],
  ['WBC', '白血球', 'K/µL', 2.87, 17.02, '血球'],
  ['NEU', '嗜中性球', 'K/µL', 2.3, 10.29, '血球'],
  ['LYM', '淋巴球', 'K/µL', 0.92, 6.88, '血球'],
  ['MONO', '單核球', 'K/µL', 0.05, 0.67, '血球'],
  ['EOS', '嗜酸性球', 'K/µL', 0.17, 1.57, '血球'],
  ['BASO', '嗜鹼性球', 'K/µL', 0.01, 0.26, '血球'],
  ['GRA', '顆粒球', 'K/µL', null, null, '血球'],   // v611 三分類血球機（Boule、Horiba）
  ['MID', '中間細胞', 'K/µL', null, null, '血球'],
  ['PLT', '血小板', 'K/µL', 151, 600, '血球'],
  ['MPV', '平均血小板體積', 'fL', 11.4, 21.6, '血球'],
  ['PCT', '血小板容積比', '%', 0.17, 0.86, '血球'],
  ['PDW', '血小板分布寬度', '', null, null, '血球'],
  ['NEU%', '嗜中性球比例', '%', null, null, '白血球比例', { key: 'NEUP' }],
  ['LYM%', '淋巴球比例', '%', null, null, '白血球比例', { key: 'LYMP' }],
  ['MONO%', '單核球比例', '%', null, null, '白血球比例', { key: 'MONOP' }],
  ['EOS%', '嗜酸性球比例', '%', null, null, '白血球比例', { key: 'EOSP' }],
  ['BASO%', '嗜鹼性球比例', '%', null, null, '白血球比例', { key: 'BASOP' }],
  ['GRA%', '顆粒球比例', '%', null, null, '白血球比例', { key: 'GRAP' }],   // v611
  ['MID%', '中間細胞比例', '%', null, null, '白血球比例', { key: 'MIDP' }],
  ['BUN', '尿素氮', 'mg/dL', 16, 36, '腎臟'],
  ['CREA', '肌酸酐', 'mg/dL', 0.8, 2.4, '腎臟'],
  ['BUN/CREA', '尿素氮／肌酸酐比', '', null, null, '腎臟', { key: 'BUNCREA' }],
  ['SDMA', '對稱性二甲基精胺酸', 'µg/dL', 0, 14, '腎臟'],
  ['PHOS', '無機磷', 'mg/dL', 3.1, 7.5, '腎臟'],
  ['ALT', '丙胺酸轉胺酶', 'U/L', 12, 130, '肝膽'],
  ['AST', '天門冬胺酸轉胺酶', 'U/L', 0, 48, '肝膽'],
  ['ALKP', '鹼性磷酸酶', 'U/L', 14, 111, '肝膽'],
  ['GGT', 'γ-麩胺醯轉移酶', 'U/L', 0, 4, '肝膽'],
  ['TBIL', '總膽紅素', 'mg/dL', 0, 0.9, '肝膽'],
  ['DBIL', '直接膽紅素', 'mg/dL', null, null, '肝膽'],
  ['IBIL', '間接膽紅素', 'mg/dL', null, null, '肝膽'],   // v611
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
  ['Osm Calc', '估算滲透壓', 'mOsm/kg', null, null, '電解質／礦物質', { key: 'OSM' }],
  ['pH', '酸鹼值', '', 7.24, 7.4, '血氣分析'],
  ['pCO2', '二氧化碳分壓', 'mmHg', null, null, '血氣分析'],
  ['pO2', '氧分壓', 'mmHg', null, null, '血氣分析', { key: 'PO2' }],   // v611
  ['HCO3-', '碳酸氫根', 'mmol/L', 16, 24, '血氣分析', { key: 'HCO3' }],
  ['tCO2', '總二氧化碳', 'mmol/L', 16, 25, '血氣分析'],
  ['BE', '鹼基過剩', 'mmol/L', null, null, '血氣分析'],   // v611
  ['sO2', '血氧飽和度', '%', null, null, '血氣分析', { key: 'SO2' }],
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
  ['FIB', '纖維蛋白原', 'mg/dL', null, null, '凝血'],   // v611
  ['D-Dimer', 'D-二聚體', '', null, null, '凝血', { key: 'DDIMER' }],
  ['fTLI', '胰蛋白酶樣免疫反應物', 'µg/L', null, null, '腸胃吸收', { key: 'TLI' }],
  ['B12', '維生素 B12（鈷胺素）', '', null, null, '腸胃吸收'],
  ['Folate', '葉酸', 'µg/L', null, null, '腸胃吸收', { key: 'FOL' }],
  ['FIV', '貓愛滋病毒抗體', '', null, null, '傳染病快篩', { qual: true }],
  ['FeLV', '貓白血病病毒抗原', '', null, null, '傳染病快篩', { qual: true }],
  ['FPV', '貓瘟病毒', '', null, null, '傳染病快篩', { qual: true }],   // v342 快篩、PCR 常見，和 FIV、FeLV 放在一起
  ['Heartworm', '心絲蟲', '', null, null, '傳染病快篩', { key: 'HW', qual: true }],
  ['USG', '尿比重', '', null, null, '尿液'],   // v614 沒有預設參考範圍，以報告上的範圍為準
  ['尿 pH', '尿液酸鹼值', '', null, null, '尿液', { key: 'UPH' }],
  ['UPC', '尿蛋白／肌酸酐比', '', 0, 0.4, '尿液'],   // v615 使用者選 B：UPC 只會出現在尿液檢查，放進尿液分類
].map(([abbr, name, unit, lo, hi, group, x = {}]) => ({ key: x.key || abbr.toUpperCase(), abbr, name, unit, lo, hi, group, ...(x.qual ? { qual: true } : {}), ...(x.snap ? { snap: true } : {}) }));
// v614 尿液的數值項目（自動判斷報告類型時算尿液）
const URINE_KEYS = ['UPC', 'USG', 'UPH'];
// v614 尿液報告上的「pH」是尿液 pH，不是血氣分析的 pH：有尿比重（或報告是尿液）、又沒有其他血氣項目時，把 pH 放到尿液 pH
function urinePh(r, isUrine) {
  const v = r && r.values; if (!v || v.PH == null || v.PH === '' || (v.UPH != null && v.UPH !== '')) return r;
  if (!(isUrine || (v.USG != null && v.USG !== ''))) return r;
  if (['PCO2', 'PO2', 'HCO3', 'TCO2', 'BE', 'SO2', 'ANGAP', 'LAC'].some(k => v[k] != null && v[k] !== '')) return r;
  v.UPH = v.PH; delete v.PH;
  if (r.ranges && r.ranges.PH) { r.ranges.UPH = r.ranges.PH; delete r.ranges.PH; }
  return r;
}
const WEIGHT_ITEM = { key: 'WEIGHT', abbr: '體重', name: '體重', unit: 'kg', lo: null, hi: null, group: '體重' };
const CHART_GROUPS = [...GROUPS, '體重'];

// v321 類型分成三組 g：daily 日常（今天做了什麼、吃了什麼）／abn 異常（症狀與觀察）／med 醫療（看診、疫苗、處置）；
// v337 刷牙、剪指甲、梳毛、洗澡、鏟屎又獨立成自己的類型（使用者指定；v321 曾併入「清潔」，舊的清潔紀錄由 db.js 轉回來）
const EVENT_TYPES = [
  // v340 預設順序照使用者排好的：飲食、飲水、尿尿、便便／清潔、餵藥、刷牙、鏟屎／剪指甲、梳毛、洗澡、點藥／體重、其他、自訂
  { k: 'diet', label: '飲食', icon: 'fork', g: 'daily' },
  { k: 'water', label: '飲水', icon: 'glass', g: 'daily' },
  { k: 'toilet', label: '上廁所', icon: 'stool', g: 'pick' },   // v385 便便、尿尿合併成一格「上廁所」（只在新增時用，記下來仍是便便或尿尿）
  { k: 'urine', label: '尿尿', icon: 'drops', g: 'daily', nopick: true },
  { k: 'stool', label: '便便', icon: 'stool', g: 'daily', nopick: true },
  { k: 'treatment', label: '清潔', icon: 'sparkles', g: 'daily' },
  { k: 'med', label: '餵藥', icon: 'capsule', g: 'daily' },   // v334 預設名稱改「餵藥」（使用者指定）
  { k: 'teeth', label: '刷牙', icon: 'toothbrush', g: 'daily' },
  { k: 'scoop', label: '鏟屎', icon: 'scoop', g: 'daily' },
  { k: 'nail', label: '剪指甲', icon: 'nailclip', g: 'daily' },
  { k: 'groom', label: '梳毛', icon: 'brush', g: 'daily' },
  { k: 'shave', label: '剃腳毛', icon: 'clipper', g: 'daily' },   // v385
  { k: 'bath', label: '洗澡', icon: 'bath', g: 'daily' },
  { k: 'train', label: '訓練', icon: 'target', g: 'daily' },   // v385
  { k: 'weight', label: '體重', icon: 'chart', g: 'daily' },
  { k: 'temp', label: '體溫', icon: 'thermo', g: 'daily' },   // v383 體溫從體重面板獨立出來
  { k: 'bp', label: '血壓', icon: 'bp', g: 'daily' },   // v385
  { k: 'deworm', label: '點藥', icon: 'dropper', g: 'daily' },
  { k: 'supp', label: '保健品', icon: 'pills', g: 'daily', old: true },   // v334 預設不在「新增日常紀錄」裡，舊紀錄照常顯示
  { k: 'other', label: '其他', icon: 'shapes', g: 'daily' },
  { k: 'custom', label: '自訂', icon: 'compose', g: 'daily' },
  { k: 'symptom', label: '異常', icon: 'abn', g: 'abn' },
  { k: 'visit', label: '看診', icon: 'hospital', g: 'med' },
  // v323 疫苗、醫療處置併入看診（事由填疫苗、洗牙…）；舊的疫苗紀錄照常顯示、提醒，列在看診裡
  { k: 'vaccine', label: '疫苗', icon: 'syringe', g: 'med', old: true },
  { k: 'proc', label: '醫療處置', icon: 'stetho', g: 'med', old: true },
];
const evGroup = k => (EVENT_TYPES.find(t => t.k === k) || {}).g || 'daily';
const typesOf = g => EVENT_TYPES.filter(t => t.g === g);
// v277 類型可以自己改名稱、圖案、順序、隱藏（kv evTypes { order, hidden, label, icon }）；key 與功能不變，舊紀錄照常
const BASE_EVENT_TYPES = EVENT_TYPES.map(t => ({ ...t }));
// v473 預設多一格「換貓砂」（使用者指定的預設，排在點藥後面）：和自己新增的格子一樣，點了記一筆名稱「換貓砂」的自訂紀錄。
// 只在還沒改過類型設定（kv evTypes 沒有存）時套用；改過的人照自己的設定
const DEF_EV_EXTRA = [{ k: 'ulitter', label: '換貓砂', icon: 'cycle' }];
const DEF_EV_AFTER = 'deworm';
function applyEvTypes(cfg) {
  const isDefCfg = !(cfg && typeof cfg === 'object');
  const c = isDefCfg ? { extra: DEF_EV_EXTRA } : cfg;
  let ord = Array.isArray(c.order) ? c.order.slice() : [];
  if (isDefCfg) { ord = BASE_EVENT_TYPES.map(t => t.k); ord.splice(ord.indexOf(DEF_EV_AFTER) + 1, 0, ...DEF_EV_EXTRA.map(x => x.k)); }
  // v337 自己排過順序的：新加回的刷牙、剪指甲、梳毛、洗澡、鏟屎排在「清潔」後面（不是最後面）
  if (ord.includes('weight') && !ord.includes('temp')) ord.splice(ord.indexOf('weight') + 1, 0, 'temp');   // v383 自己排過順序的：體溫排在體重後面
  // v385 自己排過順序的：血壓排在體溫後面、剃腳毛與訓練排在洗澡後面、上廁所放在原本便便／尿尿的位置
  const ins = (after, ks) => { const i = ord.indexOf(after), miss = ks.filter(k => !ord.includes(k)); if (i >= 0 && miss.length) ord.splice(i + 1, 0, ...miss); };
  if (ord.length) { ins('temp', ['bp']); ins('bath', ['shave', 'train']);
    if (!ord.includes('toilet')) { const i = Math.min(...['urine', 'stool'].map(k => ord.indexOf(k)).filter(i => i >= 0)); if (isFinite(i)) ord.splice(i, 0, 'toilet'); } }
  if (ord.includes('treatment')) { const miss = SPLIT_TYPES.filter(k => !ord.includes(k)); if (miss.length) ord.splice(ord.indexOf('treatment') + 1, 0, ...miss); }
  const list = BASE_EVENT_TYPES.map(t => ({ ...t, label: (c.label && typeof c.label[t.k] === 'string' && c.label[t.k].replace(/[<>&"'`]/g, '').trim()) || t.label,   /* v588 自訂名稱拿掉 < > & 引號（會破壞畫面或藏程式碼） */
    icon: (c.icon && typeof c.icon[t.k] === 'string' && c.icon[t.k]) || t.icon, hidden: Array.isArray(c.hidden) && c.hidden.includes(t.k),
    removed: Array.isArray(c.removed) && c.removed.includes(t.k) }));   // v327 刪除的內建類型：不出現在新增裡，已記的紀錄照常顯示
  const pos = k => { const i = ord.indexOf(k); return i < 0 ? 1e4 + BASE_EVENT_TYPES.findIndex(t => t.k === k) : i; };
  list.sort((a, b) => pos(a.k) - pos(b.k));
  EVENT_TYPES.splice(0, EVENT_TYPES.length, ...list);
  // v290 自己新增的類型（extra [{ k: 'u…', label, icon }]）：在「新增日常紀錄」裡是一格捷徑，點了開「自訂」紀錄並帶入名稱與圖案；不是新的紀錄類型
  EV_EXTRA = (Array.isArray(c.extra) ? c.extra : []).filter(x => x && typeof x.k === 'string' && /^u/.test(x.k) && typeof x.label === 'string' && x.label.trim())
    .map(x => ({ k: x.k, label: x.label.replace(/[<>&"'`]/g, '').trim().slice(0, 12) || '自訂', icon: typeof x.icon === 'string' && x.icon ? x.icon : 'compose', extra: true, hidden: Array.isArray(c.hidden) && c.hidden.includes(x.k) }));
  EV_ORDER = ord;
}
let EV_EXTRA = [], EV_ORDER = [];
const SPLIT_TYPES = ['teeth', 'nail', 'groom', 'bath', 'scoop'];
// v337 原本是清潔項目、現在獨立的類型（清潔項目名稱 → 類型 key）
const SPLIT_TAG = { '刷牙': 'teeth', '剪指甲': 'nail', '梳毛': 'groom', '洗澡': 'bath', '鏟屎': 'scoop' };
// 「新增日常紀錄」面板的全部格子（內建類型＋自己新增的），依排列順序
const pickTypes = () => { const all = [...EVENT_TYPES.filter(t => ((t.g === 'daily' && !t.nopick) || t.g === 'pick') && !t.removed && !t.old), ...EV_EXTRA], p = k => { const i = EV_ORDER.indexOf(k); return i < 0 ? 2e4 + all.findIndex(t => t.k === k) : i; };
  return all.map((t, i) => [t, i]).sort((a, b) => (p(a[0].k) - p(b[0].k)) || (a[1] - b[1])).map(x => x[0]); };
// v406 貓咪首頁「今日紀錄」的類型：和「新增日常紀錄」同一份清單（含上廁所、自己新增的格子）；舊設定的便便、尿尿併成上廁所
const todayKeys = list => { const out = []; (list || []).forEach(k => { const x = k === 'stool' || k === 'urine' ? 'toilet' : k; if (!out.includes(x)) out.push(x); }); return out; };
const todayTypeOf = k => EV_EXTRA.find(x => x.k === k) || EVENT_TYPES.find(t => t.k === k);
const todayMatch = (k, e) => { const ex = EV_EXTRA.find(x => x.k === k); return ex ? e.type === 'custom' && String(e.title || '').trim() === ex.label : k === 'toilet' ? e.type === 'stool' || e.type === 'urine' : e.type === k; };
// 新增紀錄時能選的類型（隱藏的不列，但正在編輯的那筆的類型照列）
const shownEvTypes = cur => EVENT_TYPES.filter(t => (!t.hidden && !t.removed && t.g !== 'legacy' && t.g !== 'pick' && !t.old) || t.k === cur);
const evType = k => EVENT_TYPES.find(t => t.k === k) || EVENT_TYPES.find(t => t.k === 'other');

// v249 報告顯示順序（報告詳情、卡片、歷次比較）：預設照使用者的 IDEXX 報告（ProCyte＝CBC、Catalyst＝生化），
// '#名稱'＝段落標題，'x:代碼'＝沒有欄位、存在其他項目裡的（v611 起 %RETIC、BUN/CREA、Osm Calc 都有欄位，x: 只剩舊的存檔順序會出現）；設定 → 報告項目順序可以改（kv repOrder）
// 預設＝IDEXX 兩個範本（REP_TPLS 在檔案後面，用函式延後讀）
const defOrder = () => ['procyte', 'catalyst'].flatMap(id => ['#' + REP_TPLS[id].sec, ...REP_TPLS[id].rows.map(([c, k]) => k || 'x:' + c.toUpperCase())]);
const ORDER_X = { '%RETIC': '網織球百分比', 'BUN/CREA': '血中尿素氮/肌酸酐', 'OSM CALC': '估算滲透壓' };
let REP_ORDER = null;
// 存過的順序＋之後新增的項目（接在所屬分類後面）；沒存過就用預設＋其他分類
function mergeOrder(saved, items) {
  const keys = new Set(items.map(i => i.key));
  const X2K = { 'x:%RETIC': 'RETICP', 'x:BUN/CREA': 'BUNCREA', 'x:OSM CALC': 'OSM' };   // v611 舊的「其他項目」位置換成新的內建項目
  const out = (Array.isArray(saved) && saved.length ? saved.map(x => X2K[x] || x) : defOrder()).filter((x, i, a) => typeof x === 'string' && a.indexOf(x) === i && (x[0] === '#' || x.startsWith('x:') || keys.has(x)));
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
  const ro = await dbGet('kv', 'repOrder').catch(() => null); REP_CUSTOM = Array.isArray(ro) && ro.length > 0;
  REP_ORDER = mergeOrder(ro, out);
  const rt = await dbGet('kv', 'repTpl').catch(() => null); TPL_NOW = Array.isArray(rt) && rt.some(x => REP_TPLS[x]) ? rt.filter(x => REP_TPLS[x]) : TPL_DEF;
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

/* ---------- v251 報告格式範本：各儀器報告上的順序、代碼、中文名 ----------
   每一列 [報告上的代碼, 項目 key（'' ＝ 沒有欄位，存在其他項目，用代碼比對）, 中文名, 其他寫法]
   IDEXX 兩個範本照使用者的真實報告（ProCyte Dx、Catalyst One）；其他儀器照使用者提供的整理資料（Gemini 彙整，未逐一核對原廠手冊）。
   參考範圍一律用報告上的範圍；報告沒寫時才用設定裡的預設範圍（標「預設」）。 */
const REP_TPLS = {
  procyte: { fam: 'cbc', label: 'IDEXX ProCyte Dx／One', sec: 'CBC', rows: [
    ['RBC', 'RBC', '紅血球'], ['HCT', 'HCT', '血球容積比'], ['HGB', 'HGB', '血紅素'], ['MCV', 'MCV', '平均紅血球體積'], ['MCH', 'MCH', '平均紅血球血紅素量'],
    ['MCHC', 'MCHC', '平均紅血球血紅素濃度'], ['RDW', 'RDW', '紅血球分布寬度'], ['%RETIC', 'RETICP', '網織球百分比', ['RETIC%']], ['RETIC', 'RETIC', '網織球'],
    ['RETIC-HGB', 'RETHGB', '網織球血紅素'], ['WBC', 'WBC', '白血球'], ['%NEU', 'NEUP', '嗜中性球百分比'], ['%LYM', 'LYMP', '淋巴球百分比'],
    ['%MONO', 'MONOP', '單核球百分比'], ['%EOS', 'EOSP', '嗜酸性球百分比'], ['%BASO', 'BASOP', '嗜鹼性球百分比'], ['NEU', 'NEU', '嗜中性球'],
    ['LYM', 'LYM', '淋巴球'], ['MONO', 'MONO', '單核球'], ['EOS', 'EOS', '嗜酸性球'], ['BASO', 'BASO', '嗜鹼性球'], ['PLT', 'PLT', '血小板'],
    ['MPV', 'MPV', '平均血小板體積'], ['PDW', 'PDW', '血小板分布寬度'], ['PCT', 'PCT', '血小板容積比']] },
  hm5: { fam: 'cbc', label: 'Zoetis VetScan HM5', sec: 'CBC', rows: [
    ['WBC', 'WBC', '白血球總數'], ['LYM', 'LYM', '淋巴球'], ['MON', 'MONO', '單核球'], ['NEU', 'NEU', '嗜中性球'], ['EOS', 'EOS', '嗜酸性球'], ['BAS', 'BASO', '嗜鹼性球'],
    ['LYM%', 'LYMP', '淋巴球百分比'], ['MON%', 'MONOP', '單核球百分比'], ['NEU%', 'NEUP', '嗜中性球百分比'], ['EOS%', 'EOSP', '嗜酸性球百分比'], ['BAS%', 'BASOP', '嗜鹼性球百分比'],
    ['RBC', 'RBC', '紅血球'], ['HGB', 'HGB', '血紅素'], ['HCT', 'HCT', '血容比'], ['MCV', 'MCV', '平均紅血球體積'], ['MCH', 'MCH', '平均紅血球血紅素量'],
    ['MCHC', 'MCHC', '平均紅血球血紅素濃度'], ['RDWc', 'RDW', '紅血球分布寬度'], ['PLT', 'PLT', '血小板'], ['PCT', 'PCT', '血小板容積比'], ['MPV', 'MPV', '平均血小板體積'], ['PDWc', 'PDW', '血小板分布寬度']] },
  mindray: { fam: 'cbc', label: 'Mindray BC-5000 Vet', sec: 'CBC', rows: [
    ['WBC', 'WBC', '白血球總數'], ['Neu#', 'NEU', '嗜中性球'], ['Lym#', 'LYM', '淋巴球'], ['Mon#', 'MONO', '單核球'], ['Eos#', 'EOS', '嗜酸性球'], ['Bas#', 'BASO', '嗜鹼性球'],
    ['Neu%', 'NEUP', '嗜中性球百分比'], ['Lym%', 'LYMP', '淋巴球百分比'], ['Mon%', 'MONOP', '單核球百分比'], ['Eos%', 'EOSP', '嗜酸性球百分比'], ['Bas%', 'BASOP', '嗜鹼性球百分比'],
    ['RBC', 'RBC', '紅血球'], ['HGB', 'HGB', '血紅素'], ['HCT', 'HCT', '血容比'], ['MCV', 'MCV', '平均紅血球體積'], ['MCH', 'MCH', '平均紅血球血紅素量'],
    ['MCHC', 'MCHC', '平均紅血球血紅素濃度'], ['RDW-CV', 'RDW', '紅血球分布寬度變異係數'], ['RDW-SD', 'RDWSD', '紅血球分布寬度標準差'], ['PLT', 'PLT', '血小板'],
    ['MPV', 'MPV', '平均血小板體積'], ['PDW', 'PDW', '血小板分布寬度'], ['PCT', 'PCT', '血小板容積比']] },
  heska: { fam: 'cbc', label: 'Heska Element HT5', sec: 'CBC', rows: [
    ['WBC', 'WBC', '白血球總數'], ['NEU', 'NEU', '嗜中性球'], ['LYM', 'LYM', '淋巴球'], ['MONO', 'MONO', '單核球'], ['EOS', 'EOS', '嗜酸性球'], ['BASO', 'BASO', '嗜鹼性球'],
    ['NEU%', 'NEUP', '嗜中性球百分比'], ['LYM%', 'LYMP', '淋巴球百分比'], ['MONO%', 'MONOP', '單核球百分比'], ['EOS%', 'EOSP', '嗜酸性球百分比'], ['BASO%', 'BASOP', '嗜鹼性球百分比'],
    ['RBC', 'RBC', '紅血球'], ['HGB', 'HGB', '血紅素'], ['HCT', 'HCT', '血容比'], ['MCV', 'MCV', '平均紅血球體積'], ['MCH', 'MCH', '平均紅血球血紅素量'],
    ['MCHC', 'MCHC', '平均紅血球血紅素濃度'], ['RDW', 'RDW', '紅血球分布寬度'], ['PLT', 'PLT', '血小板'], ['MPV', 'MPV', '平均血小板體積']] },
  boule: { fam: 'cbc', label: 'Boule Medonic（三分類）', sec: 'CBC', rows: [
    ['RBC', 'RBC', '紅血球'], ['MCV', 'MCV', '平均紅血球體積'], ['HCT', 'HCT', '血容比'], ['PLT', 'PLT', '血小板'], ['MPV', 'MPV', '平均血小板體積'], ['WBC', 'WBC', '白血球'],
    ['HGB', 'HGB', '血紅素'], ['MCH', 'MCH', '平均紅血球血紅素量'], ['MCHC', 'MCHC', '平均紅血球血紅素濃度'], ['LYM%', 'LYMP', '淋巴球百分比'],
    ['MID%', 'MIDP', '中間細胞百分比'], ['GRA%', 'GRAP', '顆粒球百分比'], ['LYM#', 'LYM', '淋巴球'], ['MID#', 'MID', '中間細胞'], ['GRA#', 'GRA', '顆粒球'],
    ['RDW%', 'RDW', '紅血球分布寬度'], ['RDWa', 'RDWSD', '紅血球分布寬度（絕對值）'], ['PDW', 'PDW', '血小板分布寬度'], ['PCT', 'PCT', '血小板容積比']] },
  horiba: { fam: 'cbc', label: 'Horiba ABX Micros ESV 60（三分類）', sec: 'CBC', rows: [
    ['WBC', 'WBC', '白血球'], ['RBC', 'RBC', '紅血球'], ['HGB', 'HGB', '血紅素'], ['HCT', 'HCT', '血容比'], ['MCV', 'MCV', '平均紅血球體積'], ['MCH', 'MCH', '平均紅血球血紅素量'],
    ['MCHC', 'MCHC', '平均紅血球血紅素濃度'], ['PLT', 'PLT', '血小板'], ['MPV', 'MPV', '平均血小板體積'], ['PCT', 'PCT', '血小板容積比'], ['PDW', 'PDW', '血小板分布寬度'],
    ['RDW', 'RDW', '紅血球分布寬度'], ['LYM%', 'LYMP', '淋巴球百分比'], ['LYM#', 'LYM', '淋巴球'], ['MON%', 'MONOP', '單核球百分比'], ['MON#', 'MONO', '單核球'],
    ['GRA%', 'GRAP', '顆粒球百分比'], ['GRA#', 'GRA', '顆粒球']] },
  catalyst: { fam: 'chem', label: 'IDEXX Catalyst One／Dx', sec: '生化', rows: [
    ['GLU', 'GLU', '血糖'], ['CREA', 'CREA', '肌酸酐'], ['BUN', 'BUN', '血中尿素氮'], ['BUN/CREA', 'BUNCREA', '血中尿素氮/肌酸酐', ['B/C', 'BUN/CRE']], ['PHOS', 'PHOS', '磷離子'],
    ['CA', 'CA', '鈣離子'], ['TP', 'TP', '總蛋白'], ['ALB', 'ALB', '白蛋白'], ['GLOB', 'GLOB', '球蛋白'], ['ALB/GLOB', 'AG', '白蛋白/球蛋白'], ['AST', 'AST', '天門冬胺酸轉胺酶'],
    ['ALT', 'ALT', '丙胺酸轉胺酶'], ['ALKP', 'ALKP', '鹼性磷酸酶'], ['GGT', 'GGT', '加瑪麩氨酰轉換酶'], ['TBIL', 'TBIL', '總膽紅素'], ['CHOL', 'CHOL', '膽固醇'],
    ['AMYL', 'AMYL', '澱粉酶'], ['LIPA', 'LIPA', '脂肪酶'], ['NH3', 'NH3', '氨'], ['Na', 'NA', '鈉離子'], ['K', 'K', '鉀離子'], ['Na/K', 'NAK', '鈉離子/鉀離子'],
    ['CL', 'CL', '氯離子'], ['Osm Calc', 'OSM', '估算滲透壓', ['OSM']], ['SDMA', 'SDMA', '對稱二甲基精氨酸'], ['TT4', 'T4', '總甲狀腺素'], ['fPL', 'FPL', '貓胰臟特異性脂肪酶'],
    ['Bile Acids', 'BA', '膽汁酸']] },
  vs2: { fam: 'chem', label: 'Zoetis VetScan VS2（綜合轉子）', sec: '生化', rows: [
    ['ALB', 'ALB', '白蛋白'], ['ALP', 'ALKP', '鹼性磷酸酶'], ['ALT', 'ALT', '丙胺酸轉胺酶'], ['AMY', 'AMYL', '澱粉酶'], ['TBIL', 'TBIL', '總膽紅素'], ['BUN', 'BUN', '血中尿素氮'],
    ['CA', 'CA', '血鈣'], ['PHOS', 'PHOS', '血磷'], ['CRE', 'CREA', '肌酸酐'], ['GLU', 'GLU', '血糖'], ['NA+', 'NA', '鈉離子'], ['K+', 'K', '鉀離子'], ['TP', 'TP', '總蛋白'],
    ['GLOB', 'GLOB', '球蛋白（計算值）']] },
  skyla: { fam: 'chem', label: 'Skyla VB1（天亮）', sec: '生化', rows: [
    ['ALB', 'ALB', '白蛋白'], ['ALP', 'ALKP', '鹼性磷酸酶'], ['ALT', 'ALT', '丙胺酸轉胺酶'], ['AST', 'AST', '天門冬胺酸轉胺酶'], ['GGT', 'GGT', 'γ-麩胺醯轉移酶'],
    ['AMY', 'AMYL', '澱粉酶'], ['TBIL', 'TBIL', '總膽紅素'], ['DBIL', 'DBIL', '直接膽紅素'], ['IBIL', 'IBIL', '間接膽紅素'], ['BUN', 'BUN', '血中尿素氮'], ['CA', 'CA', '血鈣'],
    ['PHOS', 'PHOS', '血磷'], ['CRE', 'CREA', '肌酸酐'], ['GLU', 'GLU', '血糖'], ['NA+', 'NA', '鈉離子'], ['K+', 'K', '鉀離子'], ['CL-', 'CL', '氯離子'],
    ['CHOL', 'CHOL', '膽固醇'], ['TP', 'TP', '總蛋白'], ['GLOB', 'GLOB', '球蛋白'], ['A/G', 'AG', '白蛋白/球蛋白'], ['B/C', 'BUNCREA', '尿素氮/肌酸酐', ['BUN/CREA', 'BUN/CRE']]] },
  fuji: { fam: 'chem', label: 'Fujifilm DRI-CHEM／Heska Element DC', sec: '生化', rows: [
    ['TP', 'TP', '總蛋白'], ['ALB', 'ALB', '白蛋白'], ['GLOB', 'GLOB', '球蛋白'], ['A/G', 'AG', '白蛋白/球蛋白'], ['TBIL', 'TBIL', '總膽紅素'], ['GOT', 'AST', '天門冬胺酸轉胺酶'],
    ['GPT', 'ALT', '丙胺酸轉胺酶'], ['ALP', 'ALKP', '鹼性磷酸酶'], ['GGT', 'GGT', 'γ-麩胺醯轉移酶'], ['BUN', 'BUN', '血中尿素氮'], ['CRE', 'CREA', '肌酸酐'], ['GLU', 'GLU', '血糖'],
    ['TCHO', 'CHOL', '總膽固醇'], ['TG', 'TRIG', '三酸甘油酯'], ['Ca', 'CA', '血鈣'], ['IP', 'PHOS', '無機磷'], ['AMYL', 'AMYL', '澱粉酶'], ['v-LIP', 'LIPA', '脂肪酶'],
    ['Na', 'NA', '鈉離子'], ['K', 'K', '鉀離子'], ['Cl', 'CL', '氯離子']] },
  vcheck: { fam: 'extra', label: 'Bionote Vcheck', sec: 'Vcheck', rows: [
    ['NT-proBNP', 'PROBNP', '貓心臟生物標記'], ['TnI', 'FTNI', '貓心肌旋轉蛋白 I'], ['T4', 'T4', '總甲狀腺素'], ['SAA', 'SAA', '貓血清澱粉樣蛋白 A'], ['fPL', 'FPL', '貓胰臟特異性脂肪酶']] },
  snap: { fam: 'extra', label: 'IDEXX SNAP 快篩', sec: 'SNAP 快篩', rows: [
    ['SNAP fPL', 'FPL', '貓胰臟炎快篩'], ['FIV', 'FIV', '貓愛滋病毒抗體'], ['FeLV', 'FELV', '貓白血病病毒抗原'], ['SNAP proBNP', 'PROBNP', '貓心臟病快篩']] },
  istat8: { fam: 'extra', label: 'Abbott i-STAT CHEM8+', sec: 'i-STAT CHEM8+', rows: [
    ['Na', 'NA', '鈉'], ['K', 'K', '鉀'], ['Cl', 'CL', '氯'], ['TCO2', 'TCO2', '總二氧化碳'], ['AnGap', 'ANGAP', '陰離子間隙'], ['iCa', 'ICA', '離子鈣'],
    ['Glu', 'GLU', '血糖'], ['BUN', 'BUN', '尿素氮'], ['Crea', 'CREA', '肌酸酐'], ['Hct', 'HCT', '血容比'], ['Hb', 'HGB', '血紅素']] },
  istat4: { fam: 'extra', label: 'Abbott i-STAT CG4+（血氣）', sec: '血氣分析', rows: [
    ['pH', 'PH', '酸鹼值'], ['PCO2', 'PCO2', '二氧化碳分壓'], ['PO2', 'PO2', '氧分壓'], ['BEecf', 'BE', '鹼基過剩', ['BE', 'BE(ECF)']], ['HCO3', 'HCO3', '碳酸氫根'],
    ['TCO2', 'TCO2', '總二氧化碳'], ['sO2', 'SO2', '血氧飽和度', ['SO2']], ['Lac', 'LAC', '乳酸']] },
  epoc: { fam: 'extra', label: 'Siemens epoc（血氣電解質）', sec: '血氣電解質', rows: [
    ['pH', 'PH', '酸鹼值'], ['pCO2', 'PCO2', '二氧化碳分壓'], ['pO2', 'PO2', '氧分壓', ['PO2']], ['cHCO3-', 'HCO3', '碳酸氫根'], ['BE(ecf)', 'BE', '鹼基過剩', ['BEECF', 'BE']],
    ['cSO2', 'SO2', '血氧飽和度', ['SO2']], ['Na+', 'NA', '鈉'], ['K+', 'K', '鉀'], ['Ca++', 'ICA', '離子鈣'], ['Cl-', 'CL', '氯'], ['AnGapK', 'ANGAP', '陰離子間隙'],
    ['Hct', 'HCT', '血容比'], ['cHgb', 'HGB', '血紅素'], ['Glu', 'GLU', '血糖'], ['Lac', 'LAC', '乳酸'], ['Crea', 'CREA', '肌酸酐'], ['BUN', 'BUN', '尿素氮'],
    ['BUN/Crea', 'BUNCREA', '尿素氮/肌酸酐', ['BUN/CREA', 'B/C']]] },
  coag: { fam: 'extra', label: '凝血功能（Coag Dx 等）', sec: '凝血', rows: [
    ['PT', 'PT', '凝血酶原時間'], ['aPTT', 'APTT', '活化部分凝血活酶時間'], ['FIB', 'FIB', '纖維蛋白原', ['FIBRINOGEN']], ['D-Dimer', 'DDIMER', 'D-二聚體', ['DDIMER', 'D-DIMER']]] },
};
const TPL_DEF = ['procyte', 'catalyst'];
let TPL_NOW = TPL_DEF;   // 新報告與沒選格式的報告用的預設（kv repTpl，getItems 時讀）
// 依報告備註、名稱、醫院欄位裡的儀器名稱猜格式（醫院 PDF 匯入的備註會寫 ProCyte Dx、Catalyst One…）
const TPL_SNIFF = [[/procyte/i, 'procyte'], [/catalyst/i, 'catalyst'], [/HM5/i, 'hm5'], [/VS2|vetscan(?!\s*HM)/i, 'vs2'], [/mindray|BC-?5000|BC-?60R/i, 'mindray'],
  [/element\s*HT5|HT5/i, 'heska'], [/element\s*DC|DRI-?CHEM|NX[56]00|fuji/i, 'fuji'], [/skyla|VB1|天亮/i, 'skyla'], [/medonic|boule|M32/i, 'boule'],
  [/micros|ESV\s*60|horiba/i, 'horiba'], [/v\s*check|bionote|生展/i, 'vcheck'], [/SNAP/i, 'snap'], [/CHEM8/i, 'istat8'], [/CG4/i, 'istat4'], [/\bepoc\b/i, 'epoc'], [/coag/i, 'coag']];
function tplOf(r) {
  if (Array.isArray(r?.tpl) && r.tpl.length) return r.tpl.filter(x => REP_TPLS[x]);
  const txt = [r?.note, r?.title, r?.clinic].filter(Boolean).join(' '), got = [];
  if (txt) for (const [re, id] of TPL_SNIFF) if (re.test(txt) && !got.includes(id)) got.push(id);
  if (!got.some(x => REP_TPLS[x].fam === 'cbc')) { const d = TPL_NOW.find(x => REP_TPLS[x]?.fam === 'cbc'); if (d) got.unshift(d); }
  if (!got.some(x => REP_TPLS[x].fam === 'chem')) { const d = TPL_NOW.find(x => REP_TPLS[x]?.fam === 'chem'); if (d) got.splice(1, 0, d); }
  TPL_NOW.filter(x => REP_TPLS[x]?.fam === 'extra' && !got.includes(x)).forEach(x => got.push(x));
  return got;
}
// v602 辨識的文字裡有哪些儀器：照文字裡出現的先後（ProCyte 在上、Catalyst 在下 → CBC 先），沒有 CBC／生化 的補上平常用的那台；都沒有回傳 null
function tplFromText(txt) {
  const got = [...new Set(TPL_SNIFF.map(([re, id]) => [String(txt || '').search(re), id]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0]).map(x => x[1]))];
  if (!got.length) return null;
  if (!got.some(x => REP_TPLS[x].fam === 'cbc')) { const d = TPL_NOW.find(x => REP_TPLS[x]?.fam === 'cbc'); if (d) got.splice(got.findIndex(x => REP_TPLS[x].fam === 'chem') < 0 ? 0 : got.findIndex(x => REP_TPLS[x].fam === 'chem'), 0, d); }
  if (!got.some(x => REP_TPLS[x].fam === 'chem')) { const d = TPL_NOW.find(x => REP_TPLS[x]?.fam === 'chem'); if (d) got.splice(got.findIndex(x => REP_TPLS[x].fam === 'cbc') + 1, 0, d); }
  TPL_NOW.filter(x => REP_TPLS[x]?.fam === 'extra' && !got.includes(x)).forEach(x => got.push(x));
  return got;
}
const tplLabel = ids => ids.map(x => REP_TPLS[x]?.label).filter(Boolean).join('＋');
// 這份報告要怎麼排：[{ name, ents: [{ k, code, zh, alts, unit, range }] }]
//   醫院 PDF 匯入（有 rows）→ 照報告原本的順序與寫法；否則照格式範本（預設 IDEXX，使用者在設定拖曳改過順序就照那個）；剩下的項目接在後面
// v602 報告依套組分類（使用者：依報告順序以及依分類（CBC、生化等等））：生化各分類與電解質＝生化、血球＝CBC，其他分類照原本名稱
const panelOf = g => ['腎臟', '肝膽', '蛋白質', '血糖血脂', '胰臟／肌肉', '電解質／礦物質'].includes(g) ? '生化' : g === '血球' || g === '白血球比例' ? 'CBC' : g;
function repSecs(r) {
  const secs = [], used = new Set(), push = (name, e) => { if (used.has(e.k)) return; used.add(e.k); let s = secs.find(x => x.name === name); if (!s) secs.push(s = { name, ents: [] }); s.ents.push(e); };
  const keys = new Set((ITEMS_NOW || DEFAULT_ITEMS).map(i => i.key)), ids = tplOf(r), look = {};
  ids.forEach(id => REP_TPLS[id].rows.forEach(([code, k, zh, alts]) => { const kk = k || 'x:' + code.toUpperCase(); if (!look[kk]) look[kk] = { code, zh, alts }; }));
  const ent = (kk, base) => ({ k: kk, ...(look[kk] || {}), ...(base || {}) });
  if (r?.rows?.length) for (const w of r.rows) push(w.sec || '檢驗結果', { k: w.k, code: w.code, zh: w.zh, unit: w.unit, range: w.range });
  else if (ids.join() === TPL_DEF.join() && REP_CUSTOM) for (const s of orderSecs()) s.keys.forEach(k => push(s.name, ent(k)));
  else for (const id of ids) for (const [code, k, zh, alts] of REP_TPLS[id].rows) { if (k && !keys.has(k)) continue; push(REP_TPLS[id].sec, { k: k || 'x:' + code.toUpperCase(), code, zh, alts }); }
  for (const s of orderSecs()) s.keys.forEach(k => push(panelOf(s.name), ent(k)));   // 其他項目（SDMA、心臟、內分泌…）；v602 腎臟、肝膽、電解質這些併進「生化」，血球併進「CBC」
  return secs;
}
let REP_CUSTOM = false;   // 使用者在設定拖曳改過 IDEXX 的順序
