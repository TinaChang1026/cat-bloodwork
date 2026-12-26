'use strict';
/* ================= 日常紀錄：飲食、飲水、便便、尿尿、症狀、用藥… ================= */

// 各類型要填的欄位
// v120 依類型的細項（單選 picks，存在紀錄的同名選填欄位；舊資料沒有就不顯示）
const LOG_CFG = {
  diet: { title: '食物', titlePh: '例如：主食罐、乾糧、肉泥', amount: 'g' },
  water: { amount: 'ml', quick: [30, 50, 100, 150] },
  stool: { tagLabel: '便便型態（可複選）', tags: ['正常', '軟便', '水便', '帶血', '黏液', '乾硬', '便秘', '有毛球'], abn: ['水便', '腹瀉', '便秘', '帶血', '黏液', '有毛球'],
    picks: [{ k: 'color', label: '顏色', opts: ['棕色', '深棕', '黑色', '黃色', '紅色', '綠色', '其他'], abn: ['黃色', '紅色', '綠色'] }] },
  urine: { tagLabel: '狀況（可複選）', tags: ['正常', '量多', '量少', '頻尿', '血尿', '無法排尿'], abn: ['頻尿', '努責', '盆外排尿', '血尿', '無法排尿'],
    count: { label: '尿塊數量', unit: '塊' },
    picks: [{ k: 'size', label: '尿塊大小', opts: ['正常（約拳頭）', '比平常大', '比平常小', '只有小碎塊', '沒有尿塊'], abn: ['沒有尿塊'] },
      { k: 'color', label: '尿液顏色', opts: ['淡黃', '深黃', '粉紅', '紅色', '無法判斷'], abn: ['粉紅', '紅色'] }] },
  // v321 異常紀錄（type 仍是 symptom）：項目依分類顯示（SYM_CATS），每一項都算異常；選了某些項目才出現它的專屬欄位（SYM_FIELDS）
  symptom: { tagLabel: '異常項目（可複選）', tags: null, abn: null, title: '自訂異常', titlePh: '上面沒有的狀況，例如：一直舔肚子',
    picks: [{ k: 'severity', label: '嚴重程度', opts: ['輕微', '中等', '嚴重'], abn: ['嚴重'] }] },
  med: { title: '藥名', titlePh: '例如：降磷劑、抗生素', dose: true,
    picks: [{ k: 'route', label: '給藥方式', opts: ['口服', '擦藥', '外用滴劑', '皮下輸液', '其他'] },
      { k: 'site', label: '輸液部位', opts: ['肩胛骨間', '腹部兩側', '其他'], only: 'fluid' },
      { k: 'reaction', label: '貓咪反應', opts: ['配合', '稍有抗拒', '掙扎'] }] },
};
// v321 異常的分類與項目（消化與排泄裡的軟便、水便、血便、便秘、血尿、排尿異常開便便／尿尿紀錄，SYM_TO）
let SYM_CATS = [
  ['飲食與飲水', ['食慾下降', '不進食', '飲水增加', '飲水減少']],
  ['消化與排泄', ['嘔吐', '吐毛球', '軟便', '水便', '血便', '便秘', '血尿', '排尿異常', '腹部腫脹']],
  ['眼睛、耳朵與口鼻', ['流眼淚', '眼睛紅腫', '眼部分泌物', '耳部分泌物', '打噴嚏', '流鼻水', '流口水', '甩頭抓耳', '口臭', '牙齦紅腫', '牙齦蒼白或變黃']],
  ['外傷與皮膚', ['受傷', '出血', '紅腫', '搔癢', '異常掉毛', '皮膚病灶']],
  ['精神與行為', ['精神不佳', '活動量下降', '躲藏', '異常叫聲', '行為改變']],
  ['神經與活動', ['癲癇發作', '抽搐', '顫抖', '步態異常', '失去平衡', '後肢無力', '昏倒']],
  ['呼吸狀況', ['咳嗽', '呼吸急促', '張口呼吸', '呼吸困難', '呼吸聲異常']],
  ['其他異常', ['體溫異常', '疼痛', '身體不適']],
];
const SYM_TO = { '軟便': ['stool', ['軟便']], '水便': ['stool', ['水便']], '血便': ['stool', ['帶血']], '便秘': ['stool', ['便秘']], '血尿': ['urine', ['血尿']], '排尿異常': ['urine', []], '體溫異常': ['temp', []] };   // v618 體溫異常改開「體溫」紀錄（原本兩邊都能記體溫）
// v338 異常項目可以自己編輯（kv logOpts['symptom.cats'] [[分類, [項目…]]…]；改名的項目記在 'symptom.alias' {新名稱: 原本名稱}，專屬欄位照舊）
const SYM_BASE = SYM_CATS.map(([n, l]) => [n, l.slice()]);
let SYM_ALIAS = {};
// v624 搜尋異常時聽得懂的口語（只用來找項目，不會存進紀錄）
const SYM_SAY = {
  '不進食': '不吃 沒吃 拒食 絕食 吃不下 都不吃', '食慾下降': '不吃 沒吃 吃很少 吃比較少 吃得少 胃口 沒食慾 食慾不好 食慾差 挑食', '飲水增加': '喝很多 一直喝 多喝 喝水 口渴', '飲水減少': '不喝 沒喝 喝很少 喝水',
  '嘔吐': '吐 噁心 反胃 想吐', '吐毛球': '吐毛 毛球', '軟便': '拉肚子 腹瀉 拉稀 大便 便便', '水便': '拉肚子 腹瀉 拉稀 大便 便便', '血便': '大便有血 大便 便便 流血', '便秘': '大不出來 沒大便 沒便便 大便 便便 嗯不出來',
  '血尿': '尿血 尿有血 尿紅 流血 尿尿', '排尿異常': '尿不出來 沒尿 頻尿 一直尿 亂尿 尿尿 漏尿', '腹部腫脹': '肚子大 肚子腫 肚子脹 腹脹 腹水 肚子',
  '流眼淚': '眼淚 淚痕 眼睛', '眼睛紅腫': '眼睛紅 眼睛腫 紅眼 結膜炎 眼睛', '眼部分泌物': '眼屎 眼睛', '耳部分泌物': '耳垢 耳屎 耳朵髒 耳朵', '打噴嚏': '噴嚏 哈啾 感冒', '流鼻水': '鼻涕 鼻水 鼻子 感冒', '流口水': '口水 嘴巴', '甩頭抓耳': '甩頭 抓耳朵 耳朵癢 耳朵', '口臭': '嘴巴臭 嘴臭 嘴巴', '牙齦紅腫': '牙齦 牙肉 牙齒 牙痛 口炎 嘴巴', '牙齦蒼白或變黃': '牙齦白 牙齦黃 黃疸 貧血 牙齦 牙肉 嘴巴',
  '受傷': '傷口 咬傷 抓傷 摔', '出血': '流血', '紅腫': '腫 腫起來 腫塊', '搔癢': '癢 一直抓 抓癢 一直舔', '異常掉毛': '掉毛 禿 脫毛', '皮膚病灶': '皮膚 黴菌 結痂 疹子 皮屑 粉刺',
  '精神不佳': '沒精神 沒力 懶懶 無力 一直睡 昏睡 嗜睡 虛弱', '活動量下降': '不動 不愛動 不玩 一直睡', '躲藏': '躲 躲起來', '異常叫聲': '一直叫 亂叫 哀嚎 叫聲', '行為改變': '怪怪的 攻擊 咬人 哈氣 兇 亂尿',
  '癲癇發作': '羊癲瘋 發作 口吐白沫 抽筋', '抽搐': '抽筋 發作 痙攣', '顫抖': '發抖 抖', '步態異常': '跛 跛腳 一拐一拐 走路怪 走路', '失去平衡': '站不穩 走不穩 歪頭 跌倒 走路', '後肢無力': '後腳 後腿 癱瘓 腳沒力 拖腳 走路 站不起來', '昏倒': '暈倒 昏迷 沒意識 倒下',
  '咳嗽': '咳 乾嘔', '呼吸急促': '喘 呼吸快 呼吸很快', '張口呼吸': '喘 嘴巴呼吸 開口呼吸 伸舌頭', '呼吸困難': '喘 喘不過氣 吸不到氣', '呼吸聲異常': '打呼 呼嚕聲 喘鳴 呼吸聲', '體溫異常': '發燒 發熱 燙 低溫 體溫', '疼痛': '痛 不給摸 不給碰', '身體不適': '不舒服 生病 怪怪的',
};
const symSaid = (x, n) => (SYM_SAY[SYM_ALIAS[x] || x] || '').split(' ').some(w => w && (w.includes(n) || (w.length > 1 && n.includes(w))));
function setSymCats(cats) {
  SYM_CATS = cats.map(([n, l]) => [n, l.slice()]);
  const it = [...new Set(SYM_CATS.flatMap(([, l]) => l))].filter(x => !SYM_TO[x]);
  LOG_CFG.symptom.tags = it.slice(); LOG_CFG.symptom.abn = it.slice();
}
setSymCats(SYM_BASE);
// 專屬欄位：p＝單選、t＝文字、n＝數字、c＝次數
const SYM_F = {
  count: { c: '次數', unit: '次' }, vomit: { p: '內容物', opts: ['未消化食物', '液體', '白色泡沫', '黃色液體', '毛球', '帶血', '其他', '無法判斷'] },
  status: { p: '目前狀況', opts: ['持續中', '已停止', '不確定'] }, appetite: { p: '食量', opts: ['比平常少', '吃不到一半', '完全不吃'] },
  dur: { d: '持續時間' }, recover: { p: '恢復狀況', opts: ['很快恢復', '恢復較慢', '尚未恢復'] },
  
  app2: { k: 'appetite', p: '食量', opts: ['比平常少', '吃不到一半'] },   // v618 完全不吃改選「不進食」（舊紀錄的照常顯示）
  eye: { k: 'side', p: '部位', opts: ['左眼', '右眼', '雙眼'] }, ear: { k: 'side', p: '部位', opts: ['左耳', '右耳', '雙耳'] },
  part: { t: '部位', ph: '例如：左前腳、下巴' }, bleed: { p: '出血狀況', opts: ['沒有出血', '少量', '持續出血'] }, bleed2: { k: 'bleed', p: '出血狀況', opts: ['少量', '持續出血', '已止血'] }, temp: { n: '體溫', unit: '°C' },
};
const SYM_FIELDS = {
  '嘔吐': ['count', 'vomit', 'status'], '吐毛球': ['count'], '食慾下降': ['app2', 'dur'], '不進食': ['dur'], '飲水增加': ['dur'], '飲水減少': ['dur'],
  '精神不佳': ['dur', 'status'], '活動量下降': ['dur'], '躲藏': ['dur'], '流眼淚': ['eye'], '眼睛紅腫': ['eye'], '眼部分泌物': ['eye'], '耳部分泌物': ['ear'],
  '咳嗽': ['count', 'status'], '打噴嚏': ['count'], '呼吸急促': ['status'], '張口呼吸': ['status'], '呼吸困難': ['status'],
  '癲癇發作': ['count', 'dur', 'recover'], '抽搐': ['count', 'dur', 'recover'], '昏倒': ['count', 'dur', 'recover'], '後肢無力': ['status'], '顫抖': ['dur'], '步態異常': ['dur'], '失去平衡': ['dur'],
  '受傷': ['part', 'bleed'], '出血': ['part', 'bleed2'], '紅腫': ['part'], '搔癢': ['part'], '異常掉毛': ['part'], '皮膚病灶': ['part'],
  '流鼻水': ['status'], '流口水': ['status'], '呼吸聲異常': ['status'], '異常叫聲': ['dur'], '行為改變': ['dur'], '甩頭抓耳': ['ear'],
  '體溫異常': ['temp'], '疼痛': ['part'],
};
// v348 持續時間改成點選（打字太多）：癲癇、抽搐、顫抖用分鐘，其他用天；選不到的可以在下面自己輸入
const DUR_SHORT = ['不到1分鐘', '1–2分鐘', '2–5分鐘', '5分鐘以上'], DUR_LONG = ['不到1天', '1–2天', '3–6天', '1週以上'];
const durOpts = tags => (tags || []).some(t => ['癲癇發作', '抽搐', '顫抖', '昏倒'].includes(SYM_ALIAS[t] || t)) ? DUR_SHORT : DUR_LONG;
const SYM_KEYS = ['count', 'vomit', 'status', 'appetite', 'dur', 'recover', 'side', 'part', 'bleed', 'temp'];
// 同一格有兩種選項（受傷＋出血）時只留一個，以比較明確的（出血）為準
const symFieldsOf = tags => { const l = [...new Set((tags || []).flatMap(t => SYM_FIELDS[t] || SYM_FIELDS[SYM_ALIAS[t]] || []))]; return l.includes('bleed2') ? l.filter(k => k !== 'bleed') : l; };
// v618 選了要注意的項目就提醒（使用者確認；張口呼吸、昏倒使用者指定不提醒）
const SYM_WARN = { '呼吸困難': '呼吸困難可能很快危及生命，請立即就醫！', '後肢無力': '後腳突然無力、拖行或冰冷，可能是血栓，請立即就醫！', '不進食': '貓超過 24 小時沒吃東西可能影響肝臟，建議盡快就醫。',
  '牙齦蒼白或變黃': '牙齦蒼白或變黃可能是貧血或黃疸，建議盡快就醫。', '腹部腫脹': '腹部突然變大或變硬，建議盡快就醫。' };
const SEIZE_WARN = '發作超過 5 分鐘屬於緊急狀況，請立即就醫！';
const isSeize = tags => (tags || []).some(t => ['癲癇發作', '抽搐'].includes(SYM_ALIAS[t] || t));
// v321 清潔：一次可以選好幾項（存在 tags）；v337 刷牙、剪指甲、梳毛、洗澡、鏟屎獨立成類型，拿掉點眼、全盆換砂、清洗飲水機（使用者指定）
LOG_CFG.treatment = { tagLabel: '清潔項目（可複選）', tags: ['擦臉', '清潔眼睛', '清潔鼻子', '清潔嘴巴', '清潔下巴', '清潔耳朵', '清潔腳掌', '其他'], abn: [],
  title: '說明', titlePh: '例如：用的清潔用品', opt: true };
// v337 刷牙、剪指甲、梳毛、洗澡、鏟屎：記下「做了」就好，說明、備註、照片選填
['teeth', 'nail', 'groom', 'bath', 'scoop'].forEach(k => { LOG_CFG[k] = { title: '說明', titlePh: '', opt: true }; });
// v321 保健品（和用藥分開）
LOG_CFG.supp = { title: '名稱', titlePh: '例如：益生菌、魚油', dose: true, opt: true,
  picks: [{ k: 'kind', label: '種類', opts: ['益生菌', '魚油', '維生素', '關節保健', '營養補充', '其他'] }] };
// v321 醫療處置（醫療紀錄）
LOG_CFG.proc = { title: '名稱', titlePh: '例如：洗牙、拔牙、住院 3 天', opt: true,
  picks: [{ k: 'kind', label: '處置類型', opts: ['手術', '住院', '輸液', '洗牙', '其他'] }] };
// v269「自訂」：自己取名稱、選圖案或照片；「其他」是固定的一般項目（圖示不能換）
LOG_CFG.temp = {};   // v383 體溫（存在 temp，°C）
LOG_CFG.bp = {};   // v385 血壓（sys 收縮壓、dia 舒張壓，mmHg）
LOG_CFG.train = {}; LOG_CFG.shave = {};   // v385 訓練、剃腳毛：記下做了就好，備註與照片選填
LOG_CFG.custom = { title: '名稱', titlePh: '例如：剪毛、量體溫、梳毛' };
// v319 標籤可以自己編輯：kv logOpts { 'stool.tags': { opts, abn }, 'urine.size': {...}, 'deworm.route': {...} }，沒改過的組用內建的。
// 已記錄的紀錄不改；不在目前選項裡的舊值照常顯示，異常判斷沿用內建的（例如已拿掉的「努責」）
const LOG_BASE = JSON.parse(JSON.stringify(LOG_CFG));
const LOG_LOCK = { 'stool.tags': ['正常'], 'urine.tags': ['正常'], 'med.route': ['皮下輸液'] };
// v325 家裡共用環境的清潔項目：有好幾隻貓時記成「共用」一筆（shared: true，catId 仍放記錄時選的貓），每隻貓的紀錄、日曆都看得到，不會每隻各記一次
const ENV_TAGS = [];   // v337 鏟屎獨立成類型（預設共用）；清潔項目預設都不共用，可以自己標
let ENV_CUR = null;   // v330 清潔項目的「共用」可以自己標（logOpts['treatment.tags'].env）
const isEnvTag = t => (ENV_CUR || ENV_TAGS).includes(t);
const NO_ABN_G = ['symptom.tags', 'deworm.route', 'med.route', 'treatment.tags', 'supp.kind', 'proc.kind'];   // 這些組不需要「異常」   // 有特別作用的選項不能改名、刪除
let DW_ROUTES_CUR = null;   // 點藥的方式（null＝用 core.js 的 DW_ROUTES；log.js 比 core.js 早載入）
const dwRoutes = () => DW_ROUTES_CUR || DW_ROUTES;
function optGet(g, base) {
  const [t, k] = g.split('.'), c = (base ? LOG_BASE : LOG_CFG)[t];
  if (g === 'deworm.route') return { opts: (base ? DW_ROUTES : dwRoutes()).slice(), abn: [] };
  if (!c) return null;
  if (k === 'tags') return c.tags ? { opts: c.tags.slice(), abn: (c.abn || []).slice() } : null;
  const p = (c.picks || []).find(x => x.k === k);
  return p ? { opts: p.opts.slice(), abn: (p.abn || []).slice() } : null;
}
function optSet(g, opts, abn) {
  const [t, k] = g.split('.'), c = LOG_CFG[t];
  if (g === 'deworm.route') { DW_ROUTES_CUR = opts; return; }
  if (!c) return;
  if (k === 'tags') { if (c.tags) { c.tags = opts; c.abn = abn; } return; }
  const p = (c.picks || []).find(x => x.k === k);
  if (p) { p.opts = opts; p.abn = abn; }
}
// v507 異常的「持續時間」自己輸入：□ 天 □ 小時 □ 分鐘 □ 秒（使用者選定 pv=dur D2：單位在方框裡、四格同寬），
// 要顯示哪些單位按「持續時間」右邊的「編輯」選（存在 kv logOpts['symptom.durUnits']，null＝四個都顯示）；存成「2分鐘30秒」這樣的文字
// v512 使用者選 E1：可選的單位多了 年、個月、週；預設仍只顯示 天、小時、分鐘、秒（編輯裡可以自己勾）
const DUR_ALL = ['年', '個月', '週', '天', '小時', '分鐘', '秒'], DUR_DEF = ['天', '小時', '分鐘', '秒'];
let DUR_UNITS = null;
// v617 癲癇、抽搐、顫抖這類很短的，預設不顯示「天」（使用者要求）；自己在編輯模式改過單位的照自己的
const DUR_DEF_S = ['小時', '分鐘', '秒'];
const durDef = tags => durOpts(tags) === DUR_SHORT ? DUR_DEF_S : DUR_DEF;
const durUnits = tags => DUR_UNITS || durDef(tags);
const durParse = s => { const o = {}; DUR_ALL.forEach(u => { const m = String(s || '').match(new RegExp('(\\d+(?:\\.\\d+)?)\\s*' + u)); if (m) o[u] = m[1]; }); return o; };
const durCompose = box => DUR_ALL.map(u => { const n = (box.querySelector(`[data-du="${u}"]`)?.value || '').trim(); return n ? n + u : ''; }).join('');
// v617 持續時間也可以選起訖時間（選填欄位 durFrom、durTo：2026-12-22T23:56:10）；dur 照舊存算好的文字，舊資料沒有這兩個欄位
const rgDate = (d, t, s) => { const a = String(d || '').match(/^(\d{4})-(\d\d)-(\d\d)$/), b = String(t || '').match(/^(\d\d):(\d\d)/); return a && b ? new Date(+a[1], a[2] - 1, +a[3], +b[1], +b[2], +s || 0) : null; };
const rgParts = v => { const m = String(v || '').match(/^(\d{4}-\d\d-\d\d)T(\d\d:\d\d):(\d\d)$/); return m ? { d: m[1], t: m[2], s: String(+m[3]) } : null; };
const rgOf = dt => { const p = n => String(n).padStart(2, '0'); return { d: `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`, t: `${p(dt.getHours())}:${p(dt.getMinutes())}`, s: String(dt.getSeconds()) }; };
const rgStr = o => `${o.d}T${o.t}:${String(+o.s || 0).padStart(2, '0')}`;
const secTxt = n => [['天', 86400], ['小時', 3600], ['分鐘', 60], ['秒', 1]].map(([u, k]) => { const x = Math.floor(n / k); n -= x * k; return x ? x + u : ''; }).join('');
const durSecs = s => { const p = durParse(s), K = { '週': 604800, '天': 86400, '小時': 3600, '分鐘': 60, '秒': 1 }; return p['年'] || p['個月'] ? 0 : Math.round(Object.entries(p).reduce((a, [u, n]) => a + n * K[u], 0)); };
const rgTxt = v => { const a = rgParts(v); return a ? `${fmtMD(a.d)} ${a.t}:${a.s.padStart(2, '0')}` : ''; };   // 詳情頁：12月22日 23:56:10
function applyLogOpts(v) {
  for (const [t, b] of Object.entries(LOG_BASE)) {
    const c = LOG_CFG[t];
    if (b.tags) { c.tags = b.tags.slice(); c.abn = (b.abn || []).slice(); }
    (b.picks || []).forEach((p, i) => { c.picks[i].opts = p.opts.slice(); c.picks[i].abn = p.abn ? p.abn.slice() : undefined; });
  }
  DW_ROUTES_CUR = null; ENV_CUR = null; SYM_ALIAS = {}; setSymCats(SYM_BASE); DUR_UNITS = null;
  if (!v || typeof v !== 'object' || Array.isArray(v)) return;
  if (Array.isArray(v['symptom.durUnits'])) { const u = DUR_ALL.filter(x => v['symptom.durUnits'].includes(x)); if (u.length) DUR_UNITS = u; }
  // v333「鏟砂」改名「鏟屎」：自己改過的清潔項目設定也換掉
  const tt = v['treatment.tags'];
  // v337 清眼睛等改名；刷牙、剪指甲、梳毛、洗澡、鏟屎獨立成類型，點眼、全盆換砂、清洗飲水機拿掉
  const REN = { '鏟砂': '鏟屎', '清眼睛': '清潔眼睛', '清耳朵': '清潔耳朵', '清下巴': '清潔下巴' }, DROP = ['點眼', '全盆換砂', '清洗飲水機'];
  if (tt && typeof tt === 'object') ['opts', 'abn', 'env'].forEach(k => { if (Array.isArray(tt[k])) tt[k] = [...new Set(tt[k].map(x => REN[x] || x))].filter(x => !SPLIT_TAG[x] && !DROP.includes(x)); });
  if (Array.isArray(v['treatment.tags']?.env)) ENV_CUR = v['treatment.tags'].env.filter(x => typeof x === 'string');
  for (const [g, o] of Object.entries(v)) {
    if (!o || !Array.isArray(o.opts) || !optGet(g)) continue;
    const opts = o.opts.filter(x => typeof x === 'string' && x.trim());
    if (opts.length) optSet(g, opts, Array.isArray(o.abn) ? o.abn.filter(x => opts.includes(x)) : []);
  }
  // v338 異常項目的分類
  const sc = v['symptom.cats'];
  if (Array.isArray(sc) && sc.length) {
    const ok = sc.filter(x => Array.isArray(x) && typeof x[0] === 'string' && Array.isArray(x[1])).map(([n, l]) => [n, l.filter(t => typeof t === 'string' && t.trim())]);
    if (ok.length) setSymCats(ok);
    if (v['symptom.alias'] && typeof v['symptom.alias'] === 'object') SYM_ALIAS = { ...v['symptom.alias'] };
  } else if (v['symptom.tags'] && Array.isArray(v['symptom.tags'].opts)) {   // v319 舊的清單設定：照分類排，新增的放在「其他異常」
    const o = v['symptom.tags'].opts, cats = SYM_BASE.map(([n, l]) => [n, l.filter(t => SYM_TO[t] || o.includes(t))]);
    const extra = o.filter(t => !SYM_BASE.some(([, l]) => l.includes(t)));
    cats[cats.length - 1][1].push(...extra);
    setSymCats(cats);
  }
}
// 這個值算不算異常：目前選項標了異常；或已不在目前選項裡、內建標了異常
const abnOpt = (g, v) => { const c = optGet(g), b = optGet(g, true); return !!v && !!c && (c.abn.includes(v) || (!c.opts.includes(v) && !!b && b.abn.includes(v))); };
const LOG_EXTRA = ['color', 'size', 'count', 'severity', 'route', 'site', 'reaction', 'kind', 'vomit', 'status', 'appetite', 'dur', 'durFrom', 'durTo', 'recover', 'side', 'part', 'bleed'];
const isFluid = e => e.type === 'med' && e.route === '皮下輸液';
const QUICK_TYPES = ['diet', 'water', 'stool', 'urine', 'weight', 'symptom', 'med'];
// 要選項目、下次日期或分格填寫的類型，用完整表單（快速面板點了會轉過去）
const FULL_TYPES = ['visit'];   // v314 疫苗、點藥改用快速面板（項目、方式、下次日期都在面板裡）
const nowTime = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

// v551 鏟屎紀錄也可以記便便、尿尿（使用者要求）：存在 e.stool {tags, color}、e.urine {tags, count, size, color}；選項和便便／尿尿紀錄共用（設定改過的選項一起套用）
function scoopOpts(g, k) { const c = optGet(`${g}.${k}`); if (c) return c.opts; const L = LOG_CFG[g]; return k === 'tags' ? L.tags : (L.picks.find(p => p.k === k) || {}).opts || []; }
function scoopTxt(e, g) {
  const o = e[g]; if (!o) return '';
  const v = g === 'stool' ? [(o.tags || []).join('、'), o.color] : [(o.tags || []).join('、'), o.count ? `${fmtNum(o.count)} 塊` : '', o.size, o.color];
  const s = v.filter(Boolean).join(' · ');
  return s ? `${evType(g).label}：${s}` : '';
}
// 有異常的是哪一類（'stool'／'urine'）
function scoopAbn(e) {
  return ['stool', 'urine'].filter(g => { const o = e[g]; if (!o) return false;
    return (o.tags || []).some(t => abnOpt(g + '.tags', t)) || (LOG_CFG[g].picks || []).some(p => o[p.k] && abnOpt(`${g}.${p.k}`, o[p.k])); });
}
function scoopFieldsHTML(e) {
  const chips = (g, k, sel, multi) => `<div class="chips">${optsWith(scoopOpts(g, k), sel).map(v => {
    const on = multi ? (sel || []).includes(v) : sel === v;
    return `<button type="button" class="chipbtn ${on ? 'on' : ''} ${abnOpt(`${g}.${k}`, v) ? 'abn' : ''} emchip" data-emi="og:${g}.${k}" data-sx="${g}" ${multi ? `data-sxt="${esc(v)}"` : `data-sxk="${k}" data-pv="${esc(v)}"`}>${esc(v)}</button>`; }).join('')}${emAddChip(`og:${g}.${k}`)}</div>`;
  const pick = (g, k, label, multi) => `<div class="field lpick"><span class="muted small lphd">${label}</span>${chips(g, k, multi ? (e[g] || {}).tags : (e[g] || {})[k], multi)}</div>`;
  const u = e.urine || {};
  return `<div class="sxsec"><div class="sxhd">${icOf(evType('stool').icon, 'ic-s')}${esc(evType('stool').label)}</div>
      ${pick('stool', 'tags', '型態（可複選）', true)}${pick('stool', 'color', '顏色')}</div>
    <div class="sxsec"><div class="sxhd">${icOf(evType('urine').icon, 'ic-s')}${esc(evType('urine').label)}</div>
      ${pick('urine', 'tags', '狀況（可複選）', true)}${pick('urine', 'size', '尿塊大小')}${pick('urine', 'color', '尿液顏色')}
      <div class="frow lcount"><span>尿塊數量</span>${stepHTML({ edit: false, d: 'data-sx="urine" data-sxc', bId: 'sxcnt', val: u.count ?? 0, unit: '塊' })}</div></div>`;   // v555 尿塊數量放在尿尿的最後面（使用者：放中間很突兀）
}
function evSummary(e) {
  switch (e.type) {
    case 'bath': return [e.place, e.cost != null ? `${fmtNum(e.cost)} 元` : '', e.title].filter(Boolean).join(' · ');
    case 'bp': return e.sys != null ? `${fmtNum(e.sys)}${e.dia != null ? '/' + fmtNum(e.dia) : ''} mmHg` : '';
    case 'temp': return e.temp != null ? `${fmtNum(e.temp)} °C` : '';
    case 'weight': return [e.value != null ? `${fmtNum(e.value)} kg` : '', e.temp ? `體溫 ${e.temp} °C` : ''].filter(Boolean).join(' · ');
    case 'water': return e.value != null ? `${fmtNum(e.value)} ml` : '';
    case 'diet': return [e.title, e.value != null ? `${fmtNum(e.value)} g` : ''].filter(Boolean).join(' · ');
    case 'stool': return [(e.tags || []).join('、') || e.title, e.color].filter(Boolean).join(' · ');
    case 'urine': return [(e.tags || []).join('、') || e.title, e.count != null ? `${fmtNum(e.count)} 塊` : '', e.size, e.color].filter(Boolean).join(' · ');
    case 'symptom': return [[...(e.tags || []), e.title].filter(Boolean).join('、'), symDetail(e), e.severity].filter(Boolean).join(' · ');
    case 'treatment': return [...(e.tags || []), e.title].filter(Boolean).join('、');
    case 'supp': return [e.title || e.kind, e.title && e.kind ? e.kind : '', e.dose].filter(Boolean).join(' · ');
    case 'proc': return [e.title || e.kind, e.title && e.kind ? e.kind : ''].filter(Boolean).join(' · ');
    case 'med': return isFluid(e) ? [e.title || '皮下輸液', e.value != null ? `${fmtNum(e.value)} ml` : '', e.site].filter(Boolean).join(' · ')
      : [e.title, e.route && e.route !== '口服' ? e.route : '', e.dose].filter(Boolean).join(' · ');
    case 'deworm': case 'vaccine': return e.vaxItem ? [vaxLabel(e), e.type === 'deworm' && e.route ? e.route : '', e.nextDate ? `下次 ${fmtDate(e.nextDate)}` : ''].filter(Boolean).join(' · ') : e.title || '';
    case 'visit': return visitName(e);
    case 'scoop': return [scoopTxt(e, 'stool'), scoopTxt(e, 'urine'), e.title].filter(Boolean).join(' · ');
    default: return e.title || '';
  }
}
// v468 紀錄詳情頁的「內容」：只列有填的欄位，沒填的整列不顯示（不寫「—」）
const SYM_LBL = { count: '次數', vomit: '內容物', status: '目前狀況', appetite: '食量', dur: '持續時間', recover: '恢復狀況', side: '部位', part: '部位', bleed: '出血狀況', temp: '體溫' };
function evRows(e) {
  const r = [], add = (k, v) => { if (v != null && String(v).trim() !== '') r.push([k, String(v)]); };
  const num = (v, u) => v != null && v !== '' && numOf(v) != null ? `${fmtNum(numOf(v))} ${u}` : '';
  const tags = (e.tags || []).join('、');
  switch (e.type) {
    case 'diet': add('食物', e.title); add('份量', num(e.value, 'g')); break;
    case 'water': add('飲水量', num(e.value, 'ml')); break;
    case 'stool': add('型態', tags); add('顏色', e.color); break;
    case 'urine': add('狀況', tags); add('尿塊數量', num(e.count, '塊')); add('尿塊大小', e.size); add('尿液顏色', e.color); break;
    case 'symptom': add('異常項目', [...(e.tags || []), e.title].filter(Boolean).join('、'));
      for (const k of SYM_KEYS) { add(SYM_LBL[k], k === 'count' ? num(e.count, '次') : k === 'temp' ? num(e.temp, '°C') : e[k]); if (k === 'dur') { add('開始時間', rgTxt(e.durFrom)); add('結束時間', rgTxt(e.durTo)); } }
      add('嚴重程度', e.severity); break;
    case 'med': add('藥名', e.title); add('劑量', e.dose); add('給藥方式', e.route);
      if (isFluid(e)) { add('輸液量', num(e.value, 'ml')); add('輸液部位', e.site); }
      add('貓咪反應', e.reaction); break;
    case 'supp': add('名稱', e.title); add('種類', e.kind); add('劑量', e.dose); break;
    case 'proc': add('名稱', e.title); add('處置類型', e.kind); break;
    case 'treatment': add('清潔項目', tags); add('說明', e.title); break;
    case 'temp': add('體溫', num(e.temp, '°C')); break;
    case 'bp': add('血壓', e.sys != null ? `${fmtNum(e.sys)}${e.dia != null ? '/' + fmtNum(e.dia) : ''} mmHg` : ''); break;
    case 'weight': add('體重', num(e.value, 'kg')); add('體溫', num(e.temp, '°C')); break;
    case 'bath': add('地點', e.place); add('費用', num(e.cost, '元')); add('說明', e.title); break;
    case 'vaccine': case 'deworm': add('項目', e.vaxItem ? vaxLabel(e) : e.title); if (e.type === 'deworm') add('方式', e.route);
      add('下次日期', e.nextDate ? fmtDate(e.nextDate) : ''); break;
    case 'custom': add('項目', tags); break;
    case 'scoop': { const s = e.stool || {}, u = e.urine || {};   // v551 鏟屎也可以記便便、尿尿
      add('便便型態', (s.tags || []).join('、')); add('便便顏色', s.color);
      add('尿尿狀況', (u.tags || []).join('、')); add('尿塊數量', num(u.count, '塊')); add('尿塊大小', u.size); add('尿液顏色', u.color);
      add('項目', tags); add('說明', e.title); break; }
    default: add('項目', tags); add('說明', e.title);
  }
  return r;
}
// 異常的專屬欄位摘要（嘔吐 2 次・白色泡沫…）
function symDetail(e) {
  return [e.count ? `${fmtNum(e.count)} 次` : '', e.vomit, e.appetite, e.side, e.part, e.bleed, e.temp ? `${e.temp} °C` : '', e.dur ? `持續${e.dur}` : '', e.recover, e.status].filter(Boolean).join(' · ');
}
// v233 列表標題「看診紀錄（星光動物醫院 門診）」：自己填的名稱放進標題括號，第二行只留其他資訊
const OWN_SUM = ['bp', 'temp', 'weight', 'water', 'diet', 'stool', 'urine', 'symptom'];
function evHead(e) {
  if (e.type === 'med' && !isFluid(e) && e.title) return { head: e.title, rest: [e.route && e.route !== '口服' ? e.route : '', e.dose].filter(Boolean).join(' · ') };
  if ((e.type === 'deworm' || e.type === 'vaccine') && e.vaxItem) return { head: vaxLabel(e), rest: [e.type === 'deworm' && e.route ? e.route : '', e.nextDate ? `下次 ${fmtDate(e.nextDate)}` : ''].filter(Boolean).join(' · ') };
  // v242 看診：標題只寫「看診紀錄」，第二行是醫院／事由，不顯示看診內容與附件縮圖
  if (e.type === 'visit') return { head: '', rest: visitName(e) };
  if (e.type === 'treatment') return { head: [...(e.tags || []), e.tags?.length ? '' : e.title].filter(Boolean).join('、'), rest: e.tags?.length ? e.title || '' : '' };
  if (e.type === 'symptom') return { head: [...(e.tags || []), e.title].filter(Boolean).join('、'), rest: [symDetail(e), e.severity].filter(Boolean).join(' · ') };
  if (e.type === 'supp' || e.type === 'proc') return { head: e.title || e.kind || '', rest: [e.title ? e.kind : '', e.dose].filter(Boolean).join(' · ') };
  if (e.type === 'scoop') return { head: e.title || '', rest: [scoopTxt(e, 'stool'), scoopTxt(e, 'urine')].filter(Boolean).join(' · ') };
  if (!OWN_SUM.includes(e.type) && e.type !== 'med' && e.title) return { head: e.title, rest: '' };
  return { head: '', rest: evSummary(e) };
}
const isAbnEvent = e => { if (e.type === 'symptom') return true;   // v321 異常紀錄本身就是異常
  if (e.type === 'temp') return e.temp != null && (e.temp >= 39.5 || e.temp < 37.5);
  if (e.type === 'bp') return e.sys != null && e.sys >= 160;   // v385 收縮壓 160 以上算異常（常見參考，判讀以獸醫為準）   // v383 體溫：偏高或偏低算異常（貓正常約 38–39.2 °C）
  if (e.type === 'scoop') return scoopAbn(e).length > 0;
  const c = LOG_CFG[e.type]; if (!c) return false;
  return (c.tags ? (e.tags || []).some(t => abnOpt(e.type + '.tags', t)) : false) || (c.picks || []).some(p => e[p.k] && abnOpt(e.type + '.' + p.k, e[p.k])); };
// v505 異常紀錄的類型（異常分頁篩選用）：異常紀錄＝選的異常項目（嘔吐、癲癇發作…），其他日常紀錄＝類型名稱（便便、尿尿、體溫…）
const abnCats = e => e.type === 'scoop' && scoopAbn(e).length ? scoopAbn(e).map(k => evType(k).label) : e.type === 'symptom' ? ((e.tags || []).length ? e.tags : [e.title ? '其他異常' : evType('symptom').label]) : [evType(e.type).label];
// 「其他」類型可以自己選圖案（v120，選填欄位 icon）
const evIcon = e => e.type === 'custom' && e.icon ? e.icon : evType(e.type).icon;
// v268「其他」也可以用自己的圖片（選填欄位 iconImg：120×120 JPEG 的 dataURL 字串，備份還原照常；沒有就用圖案）
const evIconHTML = e => e.type === 'custom' && /^data:image\//.test(e.iconImg || '') ? `<img class="evimg" src="${e.iconImg}" alt="">` : icOf(evIcon(e));
async function iconImgOf(file) {
  const bmp = await createImageBitmap(file), n = Math.min(bmp.width, bmp.height), cv = document.createElement('canvas');
  cv.width = cv.height = 120;
  cv.getContext('2d').drawImage(bmp, (bmp.width - n) / 2, (bmp.height - n) / 2, n, n, 0, 0, 120, 120);
  bmp.close?.();
  return cv.toDataURL('image/jpeg', 0.82);
}
// 用面板編輯的類型（期間事件與看診等用完整表單）
const usesSheet = e => !e.isRange && ['temp', 'bp', 'train', 'shave', 'diet', 'water', 'stool', 'urine', 'symptom', 'med', 'supp', 'treatment', 'proc', 'scoop', 'nail', 'teeth', 'bath', 'custom', 'other', 'vaccine', 'deworm'].includes(e.type);

/* ---------- 快速記錄面板 ---------- */
let LOG_OPTMODE = false;   // v530 選項編輯模式（右上角按鈕）：便便／尿尿切換、改完選項重畫面板時保留，關掉面板就結束
// v626 上方貓咪可以選好幾隻：點一下加選、再點一下取消，至少一隻
const catPickHTML = (cats, sel) => `<div class="sheetcats multi">${cats.map(c => `<button type="button" data-cat="${c.id}" class="${sel.includes(c.id) ? 'on' : ''}" aria-pressed="${sel.includes(c.id)}">${avatarHTML(c, 42)}<i class="cpck"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></i><span>${esc(c.name)}</span></button>`).join('')}</div>`;
function catPickTap(b, sel) {
  const id = b.dataset.cat, i = sel.indexOf(id);
  if (i < 0) sel.push(id); else if (sel.length > 1) sel.splice(i, 1); else return toast('至少選一隻貓咪');
  b.classList.toggle('on', i < 0); b.setAttribute('aria-pressed', i < 0);
}
// v626 24 小時內癲癇、抽搐兩次以上：儲存後提醒就醫（只提醒最近兩天的紀錄；已經跳過「超過 5 分鐘」的不重複）
async function seizeMany(e) {
  const at = x => new Date(`${x.date}T${x.time || '12:00'}`).getTime(), t = at(e);
  if (e.type !== 'symptom' || !isSeize(e.tags) || Date.now() - t > 48 * 36e5 || (e.dur && !DUR_SHORT.includes(e.dur) && durSecs(e.dur) >= 300)) return false;
  const n = (await dbByIdx('events', 'catId', e.catId)).filter(x => x.type === 'symptom' && isSeize(x.tags) && at(x) <= t && t - at(x) <= 24 * 36e5).reduce((s, x) => s + (+x.count || 1), 0);
  if (n < 2) return false;
  if (await askConfirm(`24 小時內發作 ${n} 次，建議盡快就醫。`, { ok: '知道了', cancel: '看這幾筆' })) return false;
  location.hash = `#/rec?sec=abn&cat=${encodeURIComponent(e.catId)}`;
  return true;
}
async function openLogSheet({ catId, catIds, type = 'diet', date, time, existing, preset, instant, tabX } = {}) {
  let toilet = false; if (type === 'toilet') { type = 'stool'; toilet = true; }   // v385 上廁所：上方切換便便／尿尿   // instant、tabX：從體重面板換過來時不播放滑入動畫、標籤列停在同一個位置（v316）
  if (type === 'weight') return openWeightSheet(catId, null, true, { date, instant, tabX });   // v528 和其他日常紀錄一樣，存完留在原頁（原本跳到分析 → 體重）
  const cats = sortCats(await dbAll('cats'));
  if (!cats.length) return alert('請先新增貓咪');
  const e = existing ? { ...existing } : { id: uid(), catId: catId || lastLogCat(cats), type, date: date || today(), time: time || nowTime(), title: '', tags: [], value: null, dose: '', note: '' };
  if (!existing && type === 'urine') e.count = 0;   // v319 尿塊數量預設 0
  if (!existing && preset) { e.title = preset.title || ''; if (preset.icon && /^data:image\//.test(preset.icon)) e.iconImg = preset.icon; else if (preset.icon) e.icon = preset.icon; if (preset.tags) e.tags = preset.tags.slice(); }
  const mc = !existing && catIds && catIds.length > 1 ? catIds.slice() : null;   // v626 一次記好幾隻：每隻各存一筆
  // 輸入過的內容（名稱、劑量），點輸入框時列出、打字時篩選（v319）
  const recent = (await dbAll('events')).sort((a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || ''));
  const ov = document.createElement('div');
  ov.className = 'sheet-ov fullpg';
  // v321 上方類型標籤只列同一組（日常／醫療）；異常只有一種，不顯示標籤；看診用完整表單
  const grp = evGroup(e.type) === 'legacy' ? 'daily' : evGroup(e.type);
  const types = grp === 'abn' ? [] : shownEvTypes(e.type).filter(t => (t.k !== 'weight' || !existing) && t.k !== 'visit' && (t.g === grp || t.k === e.type));
  ov.innerHTML = `<form class="sheet emlinks${LOG_OPTMODE ? ' optmode' : ''}" role="dialog" aria-label="新增紀錄">
    <div class="fphd"><button type="button" class="fpback" data-a="cancel" aria-label="返回">${ic('back')}</button><h1 class="fph">${existing ? '編輯' : '新增'}${grp === 'abn' ? '異常' : esc(e.type === 'custom' && (preset?.title || e.title) ? (preset?.title || e.title) : evType(toilet && !existing ? 'toilet' : e.type).label)}紀錄</h1><button type="button" class="fptune${LOG_OPTMODE ? ' emon' : ''}" data-a="optmode" aria-label="${LOG_OPTMODE ? '結束編輯選項' : '編輯選項'}">${ic('tune')}</button></div>
    <div class="card fpcard">
    ${mc ? catPickHTML(cats, mc) : cats.length > 1 ? `<div class="sheetcats">${cats.map(c => `<button type="button" data-cat="${c.id}" class="${c.id === e.catId ? 'on' : ''}">${avatarHTML(c, 42)}<span>${esc(c.name)}</span></button>`).join('')}</div>` : ''}
    ${toilet && !existing ? `<div class="seg segc toiseg">${['stool', 'urine'].map(k => `<button type="button" data-toi="${k}" class="${k === e.type ? 'on' : ''}">${icOf(evType(k).icon, 'ic-s')} ${esc(evType(k).label)}</button>`).join('')}</div>` : ''}
    <div class="ltabs scroll" hidden>${types.map(t => `<button type="button" data-t="${t.k}" class="${t.k === e.type ? 'on' : ''}">${icOf(t.icon, 'ic-s')}${esc(t.label)}</button>`).join('')}</div>
    <div class="grid2" style="margin-top:10px">
      <label class="field" style="margin:0"><span>日期</span><input type="date" name="date" required value="${e.date}"></label>
      ${timeFieldHTML(e.time || '')}
    </div>
    <div id="lfields"></div>
    <label class="field" style="margin-top:10px"><span>備註</span><textarea name="note" class="autogrow lnote" rows="4">${esc(e.note || '')}</textarea></label>
    <div class="field" id="lmedia" style="margin-top:10px"></div>
    <div class="muted small" id="lmore"></div>
    </div>
    ${existing ? delBtnHTML('刪除這筆紀錄', 'data-a="del"') : ''}
    ${cbarHTML()}
  </form>`;
  document.body.appendChild(ov);
  document.body.classList.add('noscroll');
  if (instant) { ov.classList.add('instant', 'on'); requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.remove('instant'))); }
  else requestAnimationFrame(() => ov.classList.add('on'));
  const tab0 = $('.ltabs .on', ov); if (tab0) $('.ltabs', ov).scrollLeft = tabX != null ? tabX : tab0.offsetLeft - 60;
  const f = $('form', ov), el = n => f.elements.namedItem(n);
  const close = () => { LOG_OPTMODE = false; ov.classList.remove('on'); document.body.classList.remove('noscroll'); setTimeout(() => ov.remove(), 220); };
  const media = mediaField($('#lmedia', ov), existing ? await dbByIdx('photos', 'reportId', e.id) : [], e.id);

  wireTimeField(f);
  // v532 後台式編輯模式：選項點了直接打開這一組的編輯（不用再點藍色「編輯」）
  f._emEdit = (key, node) => {
    if (key === 'du') { sync(); return openDurUnits(() => drawFields(), e.tags); }
    const g = key.slice(3), lb = (node.closest('.field')?.querySelector('.lphd')?.firstChild?.textContent || '').replace(/（.*?）/g, '');
    return openOptEditor(g, lb, ren => {
      sync();
      const k = g.split('.')[1];
      if (k === 'tags') e.tags = [...new Set((e.tags || []).map(x => ren[x] || x))]; else if (e[k] && ren[e[k]]) e[k] = ren[e[k]];
      drawFields();
    });
  };
  const pickHTML = (p, g) => `<div class="field lpick"><span class="muted small lphd">${p.label}${g ? optEditBtn(g) : ''}</span><div class="chips">${optsWith(p.opts, e[p.k]).map(o =>
    `<button type="button" class="chipbtn ${e[p.k] === o ? 'on' : ''} ${g && abnOpt(g, o) ? 'abn' : ''}${g ? ' emchip" data-emi="og:' + g : ''}" data-pk="${p.k}" data-pv="${esc(o)}">${esc(o)}</button>`).join('')}${g ? emAddChip('og:' + g) : ''}</div></div>`;
  // v180：最近用過的食物、藥名只列「這隻貓」的，用藥再分一般藥與皮下輸液（原本列出所有貓、輸液和藥混在一起）
  // v319 同一隻貓、同類型輸入過的內容（用藥再分一般藥與皮下輸液），用過越多次、越近的排越前面
  let symCat = null;
  const symChip = t => SYM_TO[t] ? `<button type="button" class="chipbtn symto" data-symto="${esc(t)}">${esc(t)}<span class="muted"> › ${evType(SYM_TO[t][0]).label}</span></button>`
    : `<button type="button" class="chipbtn tag emchip ${(e.tags || []).includes(t) ? 'on' : ''}" data-tag="${esc(t)}" data-emi="og:symptom.tags">${esc(t)}</button>`;
  // 搜尋或輸入：打字時列出符合的項目；清單裡沒有的按「新增」或 Enter 直接加進這筆紀錄
  const wireSymSearch = () => {
    const q = $('#symq', ov), hit = $('#symhit', ov), br = $('#symbrowse', ov);
    const all = () => [...new Set([...SYM_CATS.flatMap(([, l]) => l), ...LOG_CFG.symptom.tags])].filter(t => !(existing && SYM_TO[t]));
    const addTag = t => { sync(); const nw = !(e.tags || []).includes(t); if (nw) e.tags = [...(e.tags || []), t]; drawFields(); if (nw) symWarn(t); };
    q.oninput = () => {
      const t = q.value.trim(), n = t.toLowerCase();
      br.hidden = !!t;
      if (!t) { hit.innerHTML = ''; return; }
      const rk = x => { const l = x.toLowerCase(); return l.startsWith(n) ? 3 : l.includes(n) ? 2 : symSaid(x, n) ? 1 : 0; };   // v624 口語排在名稱符合的後面
      const m = all().filter(rk).sort((a, b) => rk(b) - rk(a)).slice(0, 12);
      hit.innerHTML = `<div class="chips symchips">${m.map(symChip).join('')}${all().includes(t) ? '' : `<button type="button" class="chipbtn addchip" data-symadd="${esc(t)}">＋ 新增「${esc(t)}」</button>`}</div>`;
    };
    q.onkeydown = ev => { if (ev.key !== 'Enter') return; ev.preventDefault(); const t = q.value.trim(); if (!t) return;
      if (SYM_TO[t] && !existing) return $(`[data-symto="${CSS.escape(t)}"]`, ov)?.click();
      if (!all().includes(t) && all().some(x => symSaid(x, t))) return q.blur();   // v624 口語有對到項目：收鍵盤讓使用者點，不要直接加成新的名稱
      addTag(t); };
    hit.onclick = ev => { const b = ev.target.closest('[data-symadd]'); if (b) { ev.stopPropagation(); addTag(b.dataset.symadd); } };
  };
  const symWarn = t => { const m = SYM_WARN[SYM_ALIAS[t] || t]; if (m && e.type === 'symptom') setTimeout(() => alert(m), 50); };
  let sharedOn = existing ? !!e.shared : true;
  // 共用的項目：清潔裡標了共用的項目；v337 鏟屎類型本身就是家裡共用的（有兩隻以上的貓時）
  const envOf = () => cats.length < 2 ? [] : e.type === 'treatment' ? (e.tags || []).filter(isEnvTag) : e.type === 'scoop' ? [evType('scoop').label] : [];
  const drawShared = () => {
    const box = $('#lshared', ov);
    if (!box) return;
    const env = envOf();
    const mine = e.type === 'treatment' ? (e.tags || []).filter(t => !isEnvTag(t)) : [];
    box.hidden = !env.length;
    if (!env.length) return;
    const cn = cats.find(c => c.id === e.catId)?.name || '';
    box.innerHTML = `<label class="check"><input type="checkbox" data-a="shared" ${sharedOn ? 'checked' : ''}> 記成共用（所有貓咪）</label>
      ${sharedOn && mine.length && !existing ? `<div class="muted small">${env.join('、')} 共用，${mine.join('、')} 記在${esc(cn)}</div>` : ''}`;   // v552 勾選框已經寫了，不再重複「記成共用／只記在」
  };
  const histOf = k => recent.filter(x => x.catId === e.catId && x.id !== e.id && x.type === e.type && (e.type !== 'med' || isFluid(x) === isFluid(e))).map(x => String(x[k] || '').trim()).filter(Boolean);
  const fillLists = () => { ['title', 'dose'].forEach(k => { const inp = el(k); if (inp) wireHist(inp, () => histOf(k)); }); };
  // v617 持續時間兩種填法；v620 使用者選 E：平常是快選＋格子，右邊「用起訖時間算」切換。起訖時間的時、分、秒用可以直接打的格子，預設帶入紀錄的日期、時間（開始就是這筆紀錄的日期、時間，兩邊一起變）
  const rgIn = p => { const [h = '', m = ''] = p.t.split(':'); return { d: p.d, h, m, s: p.s === '' ? '' : String(p.s).padStart(2, '0') }; };   // 存的格式 → 四格
  const rgVal = o => ({ d: o.d, t: o.h !== '' && o.m !== '' && +o.h < 24 && +o.m < 60 ? `${o.h.padStart(2, '0')}:${o.m.padStart(2, '0')}` : '', s: +o.s < 60 ? o.s : '59' });
  let durMode = rgParts(e.durFrom) && rgParts(e.durTo) ? 'range' : 'direct', durPrev = '', rg = durMode === 'range' ? { a: rgIn(rgParts(e.durFrom)), b: rgIn(rgParts(e.durTo)) } : null;
  const durHead = lb => `<div class="durhd"><span class="muted small">${lb}</span><button type="button" class="durlk" data-dm="${durMode === 'range' ? 'direct' : 'range'}">${durMode === 'range' ? '改成直接填' : '用起訖時間算'}</button></div>`;
  const durRangeHTML = lb => `<div class="field lpick">${durHead(lb)}${[['a', '開始'], ['b', '結束']].map(([k, n]) => `
    <div class="arow rgarow"><span>${n}</span><input type="date" required data-rg="${k}d" value="${esc(rg[k].d)}" aria-label="${n}日期"><button type="button" class="rgnow" data-rgn="${k}">現在</button></div>
    <div class="durbox rgbox">${[['h', '時'], ['m', '分'], ['s', '秒']].map(([x, u]) => `<label class="du"><input inputmode="numeric" maxlength="2" data-rg="${k}${x}" value="${esc(rg[k][x])}" aria-label="${n}${u}" autocomplete="off"><span>${u}</span></label>`).join('')}</div>`).join('')}
    <div class="rgres small" id="rgres">${rgMsg()}</div></div>`;
  const rgSecs = () => { const [a, b] = [rgVal(rg.a), rgVal(rg.b)].map(o => rgDate(o.d, o.t, o.s)); return a && b ? Math.round((b - a) / 1000) : null; };
  const rgMsg = () => { const n = rgSecs(); return n == null || n === 0 ? '<span class="muted">改成實際的時間，會自動算出持續多久</span>' : n > 0 ? `持續 ${secTxt(n)}` : '<span class="rgbad">結束要比開始晚</span>'; };
  const rgUpd = () => { const m = $('#rgres', ov); if (m) m.innerHTML = rgMsg(); };
  const rgSet = (k, o) => { Object.assign(rg[k], o); ['d', 'h', 'm', 's'].forEach(x => { const i = $(`[data-rg="${k}${x}"]`, ov); if (i && i.value !== rg[k][x]) i.value = rg[k][x]; });
    const t = rgVal(rg.a).t;
    if (k === 'a') { if (rg.a.d) el('date').value = rg.a.d; if (t) { el('time').value = t; const b = $('[data-tclr]', ov); if (b) b.textContent = '清除'; } }
    rgUpd(); };
  const durTo = m => {   // 換填法時把已經填的帶過去
    if (m === durMode) return; sync();
    if (m === 'range') {
      durPrev = e.dur || '';
      const n = durSecs(e.dur && !durOpts(e.tags).includes(e.dur) ? e.dur : ''), a = { d: e.date || today(), t: e.time || '', s: '0' }, st = rgDate(a.d, a.t, 0);
      rg = { a: rgIn(a), b: rgIn(n && st ? rgOf(new Date(+st + n * 1000)) : a) };
    } else { const n = rgSecs(); e.dur = n > 0 ? secTxt(n) : durPrev; rg = null; }
    durMode = m; drawFields();
  };
  const drawFields = () => {
    const c = LOG_CFG[e.type] || { title: '內容', titlePh: '例如：想記下的其他事情' }, fluid = isFluid(e), picks = c.picks || [];
    let h = '';
    if (e.type === 'custom') h += `<div class="frow licon"><span>圖案</span><button type="button" class="icchoose" data-a="icon"><span class="supic">${evIconHTML(e)}</span>更換 ›</button></div><input type="file" accept="image/*" hidden id="licfile">`;
    if (isVaxType(e.type)) {   // v314 疫苗、點藥：項目、方式、名稱、下次日期
      const items = vaxItemsOf(e.type), it = vaxItem(e.vaxItem);
      h += `<div class="field lpick"><span class="muted small">項目</span><div class="chips">${items.map(v => `<button type="button" class="chipbtn ${e.vaxItem === v.k ? 'on' : ''}" data-pk="vaxItem" data-pv="${v.k}">${esc(v.label)}</button>`).join('')}</div>${it?.desc ? `<div class="muted small" style="margin-top:4px">${esc(it.desc)}</div>` : ''}</div>`;
      if (e.type === 'deworm') h += pickHTML({ k: 'route', label: '方式', opts: dwRoutes() }, 'deworm.route');
      h += `<label class="field" style="margin-top:10px"><span>名稱${e.vaxItem === 'other' ? ' *' : ''}</span><input name="title" value="${esc(e.title || '')}" placeholder="${e.type === 'deworm' ? '例如：產品名稱' : '例如：貓白血病疫苗'}" autocomplete="off"></label>`;
      if (e.vaxItem) h += `<label class="field" style="margin-top:10px"><span>下次日期</span><input type="date" name="nextDate" value="${esc(e.nextDate || '')}"></label><div class="muted small">依常見間隔帶入，請依獸醫建議。</div>`;
      $('#lfields', ov).innerHTML = h; fillLists(); $('#lmore', ov).innerHTML = '';
      return;
    }
    if (e.type === 'symptom') {   // v338 異常：已選的項目＋搜尋或輸入＋一次只看一個分類
      const sel = e.tags || [], inCat = new Set(SYM_CATS.flatMap(([, l]) => l));
      const rec = [...new Set(recent.filter(x => x.type === 'symptom' && x.catId === e.catId && x.id !== e.id).flatMap(x => x.tags || []))].filter(t => inCat.has(t) && !SYM_TO[t]).slice(0, 10);
      const tabs = [...(rec.length ? [['#r', '最近']] : []), ...SYM_CATS.filter(([, l]) => l.length).map(([n]) => [n, n])];
      if (!tabs.some(([k]) => k === symCat)) symCat = tabs[0] ? tabs[0][0] : '';
      const items = symCat === '#r' ? rec : ((SYM_CATS.find(([n]) => n === symCat) || [, []])[1]).filter(t => !(existing && SYM_TO[t]));
      h += `<div class="field lpick symfield"><span class="muted small lphd">異常項目${optEditBtn('symptom.tags')}</span>
        ${sel.length ? `<div class="chips symsel">${sel.map(t => `<button type="button" class="chipbtn on" data-tag="${esc(t)}">${esc(t)}<span class="symx">×</span></button>`).join('')}</div>` : ''}
        <div class="srbox symq">${ic('search', 'ic-s')}<input type="search" id="symq" aria-label="搜尋狀況" placeholder="${sel.length ? '再加一項：搜尋或輸入' : '搜尋或輸入狀況，例如：嘔吐'}" autocomplete="off" enterkeyhint="done"></div>
        <div id="symhit"></div>
        <div id="symbrowse"><div class="symtabs scroll" id="symtabs">${tabs.map(([k, n]) => `<button type="button" class="${k === symCat ? 'on' : ''}" data-symcat="${esc(k)}">${esc(n)}</button>`).join('')}</div>
        <div class="chips symchips">${items.map(symChip).join('')}${items.length ? '' : '<span class="muted small" data-emoff>這個分類沒有項目</span>'}${emAddChip('og:symptom.tags')}</div></div></div>`;
      for (const fk of symFieldsOf(e.tags)) {
        const d = SYM_F[fk], k = d.k || fk;
        if (d.p) h += pickHTML({ k, label: d.p, opts: d.opts });
        else if (d.c) { if (e.count == null && !(existing && symFieldsOf(existing.tags).includes('count'))) e.count = 1;   // v619 編輯舊紀錄時才加選的項目也預設 1
            // v472 新增時次數預設 1（使用者決定）；舊紀錄沒填的維持空白
          h += `<div class="frow lcount"><span>${d.c}</span>${stepHTML({ edit: false, d: 'data-cnt', bId: 'lcnt', val: e.count ?? '', unit: d.unit })}</div>`; }
        else if (d.d) { const os = durOpts(e.tags), cus = e.dur && !os.includes(e.dur) ? e.dur : '', pv = durParse(cus), us = DUR_ALL.filter(u => durUnits(e.tags).includes(u) || pv[u]);   // 原本存的單位現在沒勾也照樣顯示，才不會改一格就弄丟
          // 舊資料自己打的文字（例如「半天」）分不成數字時，方框空白、下面寫原本的內容；沒改就照原本存
          const old = cus && !Object.keys(pv).length ? cus : '';
          if (durMode === 'range') { h += durRangeHTML(d.d); continue; }
          h += `<div class="field lpick">${durHead(d.d)}<div class="chips">${os.map(o => `<button type="button" class="chipbtn emchip ${e.dur === o ? 'on' : ''}" data-pk="dur" data-pv="${esc(o)}" data-emi="du">${esc(o)}</button>`).join('')}${emAddChip('du')}</div>
            <input type="hidden" name="durx" class="durx" value="${esc(cus)}"><div class="durbox" style="grid-template-columns:repeat(${Math.min(4, us.length)},minmax(0,1fr))">${us.map(u => `<label class="du"><input inputmode="numeric" data-du="${u}" value="${esc(pv[u] || '')}" aria-label="${u}" autocomplete="off"><span>${u}</span></label>`).join('')}</div>
            ${old ? `<div class="muted small durold">原本填的：${esc(old)}</div>` : ''}</div>`; }
        else if (d.t) h += `<label class="field" style="margin-top:10px"><span>${d.t}</span><input name="${k}" value="${esc(e[k] || '')}" placeholder="${d.ph}" autocomplete="off"></label>`;
        else if (d.n) h += `<label class="field" style="margin-top:10px"><span>${d.n}（${d.unit}）</span><input name="${k}" inputmode="decimal" value="${e[k] ?? ''}" placeholder="例如：39.6"></label>`;
      }
      picks.forEach(p => { h += pickHTML(p, 'symptom.' + p.k); });
      if (e.title) h += `<label class="field" style="margin-top:10px"><span>${c.title}</span><input name="title" value="${esc(e.title || '')}" placeholder="${c.titlePh}" autocomplete="off"></label>`;   // 舊紀錄才有
      const tx = $('#symtabs', ov)?.scrollLeft || 0;
      $('#lfields', ov).innerHTML = h; fillLists(); $('#lmore', ov).innerHTML = '';
      if ($('#symtabs', ov)) { $('#symtabs', ov).scrollLeft = tx; wireSymSearch(); }
      return;
    }
    if (e.type === 'med') h += pickHTML(picks[0], 'med.route');
    if (e.type === 'bath') h += `<div class="grid2 bathrow" style="margin-top:10px">
      <label class="field" style="margin:0"><span>地點</span><input name="place" data-hist="bathPlace" value="${esc(e.place || '')}" placeholder="例如：家裡" maxlength="30"></label>
      <label class="field" style="margin:0"><span>價格</span><input name="cost" inputmode="decimal" value="${e.cost ?? ''}" placeholder="元"></label></div>`;   // v384 洗澡：地點、價格
    if (e.type === 'bp') h += `<div class="grid2 bprow" style="margin-top:10px">
      <div class="field" style="margin:0"><span class="muted small">收縮壓</span><div class="wentry small"><input name="sys" inputmode="numeric" value="${e.sys ?? ''}" placeholder="0"><span>mmHg</span></div></div>
      <div class="field" style="margin:0"><span class="muted small">舒張壓</span><div class="wentry small"><input name="dia" inputmode="numeric" value="${e.dia ?? ''}" placeholder="0"><span>mmHg</span></div></div></div>
      <div class="muted small" style="text-align:center">常見參考：收縮壓 140 以下正常、160 以上偏高，判讀以獸醫為準</div>`;
    if (e.type === 'temp') h += `<div class="field" style="margin-top:10px"><span class="muted small">體溫</span>
      <div class="wentry"><input name="temp" inputmode="decimal" value="${e.temp ?? ''}" placeholder="38.5"><span>°C</span></div>
      <div class="muted small" style="text-align:center">貓正常體溫約 38–39.2 °C，判讀以獸醫為準</div></div>`;
    if (c.tags) h += `<div class="field lpick"><span class="muted small lphd">${c.tagLabel || '狀況（可複選）'}${optEditBtn(e.type + '.tags')}</span><div class="chips">${optsWith(c.tags, e.tags).map(t =>
      `<button type="button" class="chipbtn tag emchip ${(e.tags || []).includes(t) ? 'on' : ''} ${abnOpt(e.type + '.tags', t) ? 'abn' : ''}" data-tag="${esc(t)}" data-emi="og:${e.type}.tags">${esc(t)}</button>`).join('')}${emAddChip('og:' + e.type + '.tags')}</div></div>`;
    if (c.title && !(c.title === '說明' && !e.title)) h += `<label class="field" style="margin-top:10px"><span>${fluid ? '輸液名稱' : c.title}</span><input name="title" value="${esc(e.title || '')}" placeholder="${fluid ? '例如：乳酸林格氏液' : c.titlePh || ''}" autocomplete="off"></label>`;
    if (c.dose && !fluid) h += `<label class="field"><span>劑量／用法</span><input name="dose" value="${esc(e.dose || '')}" placeholder="例如：1/4 顆，一天兩次" autocomplete="off"></label>`;
    const amt = fluid ? 'ml' : c.amount, quick = fluid ? [50, 100, 150] : c.quick;
    if (amt) h += `<div class="field" style="margin-top:10px"><span class="muted small">${e.type === 'water' ? '喝水量' : fluid ? '輸液量' : '份量'}</span>
      <div class="wentry small"><input name="value" inputmode="decimal" value="${e.value ?? ''}" placeholder="0"><span>${amt}</span></div>
      ${quick ? `<div class="chips" style="justify-content:center">${quick.map(n => `<button type="button" class="chipbtn" data-q="${n}">+${n}</button>`).join('')}</div>` : ''}</div>`;
    picks.slice(e.type === 'med' ? 1 : 0).filter(p => !p.only || fluid).forEach(p => { h += pickHTML(p, e.type + '.' + p.k); });
    if (c.count) h += `<div class="frow lcount"><span>${c.count.label}</span>${stepHTML({ edit: false, d: 'data-cnt', bId: 'lcnt', val: e.count ?? '', unit: c.count.unit })}</div>`;   // v555 尿尿面板的尿塊數量也放最後
    if (e.type === 'scoop') h += scoopFieldsHTML(e);
    if (e.type === 'treatment' || e.type === 'scoop') h += `<div class="lshared" id="lshared" hidden></div>`;
    $('#lfields', ov).innerHTML = h;
    fillLists(); drawShared();
    $('#lmore', ov).innerHTML = '';
  };
  const sync = () => { // 把畫面上的值存回 e
    e.date = el('date').value; e.time = el('time').value; e.note = el('note').value.trim();
    if (el('title')) e.title = el('title').value.trim();
    if (el('dose')) e.dose = el('dose').value.trim();
    if (el('value')) e.value = numOf(el('value').value);
    if (el('nextDate')) e.nextDate = el('nextDate').value;
    ['part'].forEach(k => { if (el(k)) e[k] = el(k).value.trim(); });
    if (rg && e.type === 'symptom') { const n = rgSecs(); e.dur = n > 0 ? secTxt(n) : durPrev; }   // 還沒選完就保留原本填的
    if (el('durx')) { const v = el('durx').value.trim(); if (v) e.dur = v; else if (!$(`[data-pk="dur"].on`, ov)) e.dur = ''; }
    if (el('temp') && (e.type === 'symptom' || e.type === 'temp')) e.temp = numOf(el('temp').value);
    if (el('place')) e.place = el('place').value.trim();
    if (el('sys')) { e.sys = numOf(el('sys').value); e.dia = numOf(el('dia').value); }
    if (el('cost')) e.cost = numOf(el('cost').value.replace(/[,，元\s]/g, ''));
  };
  // v621 上廁所：便便、尿尿各自保留填過的內容（原本切換就清空，先填的那邊不會存到也沒提示）；儲存時兩邊都有填就存兩筆
  const TOI_K = ['tags', 'color', 'size', 'count'];
  let toiOther = { type: 'urine', tags: [] };   // 目前沒顯示的那一邊
  const toiHas = o => !!((o.tags || []).length || o.color || o.size || o.count > 0);
  f._extra = () => toiHas(toiOther) ? toiOther.type : '';   // v624 沒顯示的那一邊也算填過
  const toiSwap = () => {
    const cur = { type: e.type }; TOI_K.forEach(k => { cur[k] = e[k]; Reflect.deleteProperty(e, k); });
    e.type = toiOther.type; TOI_K.forEach(k => { if (toiOther[k] != null) e[k] = toiOther[k]; }); e.tags = e.tags || []; toiOther = cur;
  };
  let nextTouched = !!(existing && existing.nextDate);
  const autoNext = () => { const it = vaxItem(e.vaxItem); if (!nextTouched) e.nextDate = it?.months && e.date ? addMonths(e.date, it.months) : ''; };
  const onDate = ev => {
    if (ev.target.name === 'nextDate') nextTouched = true;
    if (ev.target.name === 'date' && isVaxType(e.type) && !nextTouched && el('nextDate')) { e.date = el('date').value; autoNext(); el('nextDate').value = e.nextDate; }
  };
  ov.addEventListener('input', onDate); ov.addEventListener('change', onDate);
  // v617 起訖時間：開始和上面的日期、時間是同一個，改一邊另一邊跟著變
  const onRg = ev => {
    if (!rg) return;
    const t = ev.target;
    if (t.name === 'date' || t.name === 'time') {   // 改上面的日期、時間：結束還沒改過（和開始一樣）就一起變；同一天的換日期也一起換
      const eq = ['d', 'h', 'm', 's'].every(x => rg.a[x] === rg.b[x]), sd = rg.a.d === rg.b.d, [h = '', m = ''] = el('time').value.split(':'), d = el('date').value || rg.a.d;
      rgSet('a', { d, h, m }); if (eq) rgSet('b', { d, h, m }); else if (sd) rgSet('b', { d }); return;
    }
    const k = t.dataset?.rg; if (!k) return;
    let v = t.value;
    if (k[1] === 'd') { if (!v) return; const sd = rg.a.d === rg.b.d; rgSet(k[0], { d: v }); if (k === 'ad' && sd) rgSet('b', { d: v }); return; }
    v = v.replace(/\D/g, '').slice(0, 2); if (v && +v > (k[1] === 'h' ? 23 : 59)) v = k[1] === 'h' ? '23' : '59';
    if (ev.type === 'change') v = k[1] === 's' ? (v || '0').padStart(2, '0') : v && v.padStart(2, '0');
    if (v !== t.value) t.value = v;
    rgSet(k[0], { [k[1]]: v });
  };
  ov.addEventListener('input', onRg); ov.addEventListener('change', onRg);
  ov.addEventListener('focusin', ev => { const t = ev.target; if (t.matches?.('.rgbox input')) setTimeout(() => t.select(), 0); });   // 點進去就全選，直接打新的數字
  // v507 持續時間方框：只留數字，組成「2分鐘30秒」放進 durx；有填就取消上面的快選
  ov.addEventListener('input', ev => {
    const i = ev.target.closest('.durbox:not(.rgbox) input'); if (!i) return;
    i.value = i.value.replace(/[^\d.]/g, '');
    const v = durCompose(i.closest('.durbox'));
    if (el('durx')) el('durx').value = v || ($('.durold', ov) ? el('durx').value : '');
    if (v) { $$('[data-pk="dur"]', ov).forEach(x => x.classList.toggle('on', false)); e.dur = null; $('.durold', ov)?.remove(); }
  });
  drawFields();
  ov.addEventListener('click', async ev => {
    const t = ev.target.closest('[data-t]'), cb = ev.target.closest('[data-cat]'), tag = ev.target.closest('[data-tag]'), qk = ev.target.closest('[data-q]');
    const a = ev.target.closest('[data-a]')?.dataset.a;
    if (ev.target === ov || a === 'cancel') {   // v624
      if (formChanged(f)) { const k = await askLeave(); if (!k) return; if (k === 'save') return $('.cbar .primary', f).click(); }
      return close();
    }
    if (a === 'full') { close(); return; }
    const sc = ev.target.closest('[data-symcat]'), sto = ev.target.closest('[data-symto]');
    if (sc) { sync(); symCat = sc.dataset.symcat; drawFields(); return; }
    if (sto) {   // 軟便、血尿這類：改用便便／尿尿紀錄（選了水便、血尿也會出現在異常分頁）
      sync(); const to = SYM_TO[sto.dataset.symto], nx = evType(to[0]).label, tm = e.time;
      // v621 已經選了別的異常（例如又吐又拉）：先問要不要儲存，原本直接換掉、填過的全部不見
      const had = [...(e.tags || []), e.title].filter(Boolean).join('、') || e.note || (media.list.length ? '附件' : '');
      if (had) {
        const k = await askChoice(`先儲存「${had.slice(0, 12)}${had.length > 12 ? '…' : ''}」？`, '', [{ k: 'save', label: `儲存，再記${nx}`, cls: 'primary' }, { k: 'drop', label: `不儲存，直接記${nx}` }]);
        if (!k) return;
        if (k === 'save') {
          await f.onsubmit(new Event('submit', { cancelable: true }));
          if (ov.classList.contains('on')) return;   // 沒存成功（例如還缺內容）：留在原本的畫面
          return openLogSheet({ catId: e.catId, catIds: mc || undefined, type: to[0], date: e.date, preset: { tags: to[1] }, time: tm, instant: true });
        }
      }
      ov.remove(); document.body.classList.remove('noscroll');
      toast(`改用${evType(to[0]).label}紀錄`);
      return openLogSheet({ catId: e.catId, catIds: mc || undefined, type: to[0], date: e.date, preset: { tags: to[1] }, time: tm, instant: true });
    }
    if (a === 'optmode') {   // v530 使用者要求：每組選項的藍色「編輯」收起來，改由右上角按鈕切換編輯模式（和主選單右上角同一個圖示）
      LOG_OPTMODE = !LOG_OPTMODE; const fm = ev.target.closest('form'), b = ev.target.closest('[data-a]');
      fm.classList.toggle('optmode', LOG_OPTMODE); b.classList.toggle('emon', LOG_OPTMODE); b.setAttribute('aria-label', LOG_OPTMODE ? '結束編輯選項' : '編輯選項');
      return;
    }
    const dm = ev.target.closest('[data-dm]'), rn = ev.target.closest('[data-rgn]');
    if (dm) { durTo(dm.dataset.dm); return; }
    if (rn && rg) { const k = rn.dataset.rgn; rgSet(k, rgIn(rgOf(new Date()))); return; }
    if (a === 'durunits') { sync(); return openDurUnits(() => drawFields(), e.tags); }
    if (a === 'optedit') {   // v319 編輯這一組標籤
      const g = ev.target.closest('[data-g]').dataset.g, lb = ev.target.closest('.lphd').firstChild.textContent.replace(/（.*?）/g, '');
      return openOptEditor(g, lb, ren => {
        sync();
        const k = g.split('.')[1];
        if (k === 'tags') e.tags = [...new Set((e.tags || []).map(x => ren[x] || x))]; else if (e[k] && ren[e[k]]) e[k] = ren[e[k]];
        drawFields();
      });
    }
    if (a === 'del' && await askConfirm((media.list.length ? '刪除這筆紀錄和它的附件？' : '刪除這筆紀錄？') + '\n' + TRASH_NOTE, { ok: '刪除', danger: true })) { await deleteEvent(e.id); close(); toast(TRASH_TOAST); route(); return; }
    const toi = ev.target.closest('[data-toi]');
    if (toi && toi.dataset.toi !== e.type) { sync(); toiSwap(); if (e.type === 'urine' && e.count == null) e.count = 0; $$('[data-toi]', ov).forEach(b => b.classList.toggle('on', b === toi)); drawFields(); return; }
    if (cb && mc) { catPickTap(cb, mc); e.catId = mc[0]; fillLists(); }
    else if (cb) { e.catId = cb.dataset.cat; $$('.sheetcats button', ov).forEach(b => b.classList.toggle('on', b === cb)); fillLists(); }
    if (t) {
      sync();
      if (t.dataset.t === 'weight') { const x = $('.ltabs', ov).scrollLeft; ov.remove(); return openWeightSheet(e.catId, null, true, { date: el('date').value, instant: true, tabX: x }); }
      // 看診、疫苗、驅蟲用完整表單
      if (FULL_TYPES.includes(t.dataset.t) && !existing) { close(); location.hash = `#/event/new?cat=${e.catId}&date=${el('date').value}&type=${t.dataset.t}`; return; }
      e.type = t.dataset.t; e.tags = [];
      if (e.type === 'urine' && e.count == null) e.count = 0;
      if (isVaxType(e.type) && !vaxItemsOf(e.type).some(v => v.k === e.vaxItem)) { e.vaxItem = ''; nextTouched = false; autoNext(); }
      $$('.ltabs button', ov).forEach(b => b.classList.toggle('on', b === t)); drawFields();
    }
    if (tag) {
      const v = tag.dataset.tag; e.tags = e.tags || [];
      if (v === '正常') e.tags = e.tags.includes('正常') ? [] : ['正常'];
      else { e.tags = e.tags.filter(x => x !== '正常'); e.tags = e.tags.includes(v) ? e.tags.filter(x => x !== v) : e.tags.concat(v); }
      $$('[data-tag]', ov).forEach(b => b.classList.toggle('on', e.tags.includes(b.dataset.tag)));
      if (e.type === 'symptom') { sync(); drawFields(); if (e.tags.includes(v)) symWarn(v); }
      if (e.type === 'treatment') drawShared();
      if (v === '無法排尿' && e.tags.includes(v)) alert('貓（尤其公貓）頻繁進出貓砂盆卻無法排尿，可能是尿道阻塞，會在短時間內危及生命，請立即就醫！');
    }
    if (qk) { el('value').value = fmtNum((numOf(el('value').value) || 0) + +qk.dataset.q); }
    const pk = ev.target.closest('[data-pk]'), cn = ev.target.closest('[data-cnt]');
    if (pk) {   // 單選；再點一次取消
      const k = pk.dataset.pk, v = pk.dataset.pv;
      e[k] = e[k] === v ? null : v;
      if (k === 'dur') { $$('.durbox input', ov).forEach(i => { i.value = ''; }); if (el('durx')) el('durx').value = ''; $('.durold', ov)?.remove(); }
      if (k === 'route') { sync(); drawFields(); return; }
      if (k === 'vaxItem') { sync(); autoNext(); drawFields(); return; }
      $$(`[data-pk="${k}"]`, ov).forEach(b => b.classList.toggle('on', b.dataset.pv === e[k]));
      if (k === 'dur' && e.dur === '5分鐘以上' && isSeize(e.tags)) setTimeout(() => alert(SEIZE_WARN), 50);
      if (k === 'dur' && el('durx')) el('durx').value = '';   // 點了選項就清掉自己輸入的
      if (k === 'size' && v === '沒有尿塊' && e[k]) alert('一整天都沒有尿塊，或頻繁進出貓砂盆卻無法排尿，可能是尿道阻塞，請盡快就醫！');
    }
    if (cn) { const n = Math.max(0, (e.count ?? 0) + +cn.dataset.cnt); e.count = n; $('#lcnt', ov).textContent = n; }
    // v551 鏟屎裡的便便、尿尿：標籤（data-sxt）、單選（data-sxk）、尿塊數量（data-sxc）
    const sxt = ev.target.closest('[data-sxt]'), sxk = ev.target.closest('[data-sxk]'), sxc = ev.target.closest('[data-sxc]');
    if (sxt || sxk || sxc) {
      const b = sxt || sxk || sxc, g = b.dataset.sx, o = e[g] = { ...(e[g] || {}) };
      if (sxt) { const v = sxt.dataset.sxt; let t = o.tags || [];
        t = v === '正常' ? (t.includes('正常') ? [] : ['正常']) : (t.includes(v) ? t.filter(x => x !== v) : t.filter(x => x !== '正常').concat(v)); o.tags = t;
        $$(`[data-sx="${g}"][data-sxt]`, ov).forEach(x => x.classList.toggle('on', t.includes(x.dataset.sxt)));
        if (v === '無法排尿' && t.includes(v)) alert('貓（尤其公貓）頻繁進出貓砂盆卻無法排尿，可能是尿道阻塞，會在短時間內危及生命，請立即就醫！'); }
      if (sxk) { const k = sxk.dataset.sxk, v = sxk.dataset.pv; o[k] = o[k] === v ? null : v;
        $$(`[data-sx="${g}"][data-sxk="${k}"]`, ov).forEach(x => x.classList.toggle('on', x.dataset.pv === o[k]));
        if (k === 'size' && v === '沒有尿塊' && o[k]) alert('一整天都沒有尿塊，或頻繁進出貓砂盆卻無法排尿，可能是尿道阻塞，請盡快就醫！'); }
      if (sxc) { o.count = Math.max(0, (o.count ?? 0) + +sxc.dataset.sxc); $('#sxcnt', ov).textContent = o.count; }
    }
    if (a === 'shared') { sharedOn = ev.target.checked; drawShared(); }
    if (a === 'icon') {
      const fi = $('#licfile', ov);
      fi.onchange = async () => { const fl = fi.files[0]; if (!fl) return; try { e.iconImg = await iconImgOf(fl); $('.licon .supic', ov).innerHTML = evIconHTML(e); } catch { toast('無法讀取圖片，請更換一張'); } fi.value = ''; };
      openIconPicker(e.iconImg ? '' : evIcon(e), n => { e.icon = n; delete e.iconImg; $('.licon .supic', ov).innerHTML = icOf(n); }, null, () => fi.click());
    }
  });
  f.onsubmit = async ev => {
    ev.preventDefault(); sync();
    if (media.busy) return toast('附件還在處理中');
    if (toilet && !existing && !toiHas(e) && toiHas(toiOther)) toiSwap();   // v621 只填了另一邊
    const c = LOG_CFG[e.type], hasMedia = media.list.length > 0;
    if (e.type === 'symptom') { if (!e.tags.length && !e.title) return toast('請選擇或輸入異常項目'); }
    else if (e.type === 'treatment') { if (!e.tags.length && !e.title && !e.note && !hasMedia) return toast('請選擇清潔項目'); }
    else if (c?.tags && !e.tags.length && !e.note && !hasMedia && !(c.picks || []).some(p => e[p.k]) && !e.count) return toast('請選擇狀況');
    if ((e.type === 'supp' || e.type === 'proc') && !e.title && !e.kind) return toast(e.type === 'supp' ? '請填名稱或選種類' : '請填名稱或選處置類型');
    if (e.type === 'water' && !(e.value > 0)) return toast('請輸入喝水量');
    if (e.type === 'temp') {
      if (e.temp == null) return toast('請輸入體溫');
      if ((e.temp < 35 || e.temp > 42) && !await askConfirm(`體溫 ${fmtNum(e.temp)} °C 可能有誤，請確認是否正確`, { ok: '確認無誤' })) return;
      if (e.temp >= 39.5) alert('體溫偏高（貓正常約 38–39.2 °C），若同時精神或食慾差，建議就醫。');
      else if (e.temp < 37.5) alert('體溫偏低（貓正常約 38–39.2 °C），若同時精神差、身體冰冷，建議盡快就醫。');
    } else if (e.type !== 'symptom') Reflect.deleteProperty(e, 'temp');
    if (e.type === 'bp') {
      if (e.sys == null) return toast('請輸入收縮壓');
      if ((e.sys < 60 || e.sys > 300 || (e.dia != null && (e.dia < 30 || e.dia >= e.sys))) && !await askConfirm(`血壓 ${fmtNum(e.sys)}${e.dia != null ? '/' + fmtNum(e.dia) : ''} mmHg 可能有誤，請確認是否正確`, { ok: '確認無誤' })) return;
      if (e.sys >= 160) alert('收縮壓偏高（常見參考 160 mmHg 以上），請依獸醫建議追蹤或回診。');
      if (e.dia == null) Reflect.deleteProperty(e, 'dia');
    } else { Reflect.deleteProperty(e, 'sys'); Reflect.deleteProperty(e, 'dia'); }
    if (e.type !== 'bath') { Reflect.deleteProperty(e, 'place'); Reflect.deleteProperty(e, 'cost'); }
    else { if (!e.place) Reflect.deleteProperty(e, 'place'); if (e.cost == null) Reflect.deleteProperty(e, 'cost'); }
    if (isFluid(e)) { if (!(e.value > 0)) return toast('請輸入輸液量'); }
    else if (['diet', 'med', 'custom'].includes(e.type) && !e.title) return toast(`請填${c.title}`);
    if (isVaxType(e.type)) {
      if (!e.vaxItem && !e.title && !e.note && !hasMedia) return toast('請選擇項目');
      if (e.vaxItem === 'other' && !e.title) return toast('請填名稱');
      if (!e.vaxItem) e.nextDate = '';
      if (e.nextDate && e.nextDate <= e.date) return toast('下次日期要晚於這次的日期');
    } else { Reflect.deleteProperty(e, 'vaxItem'); Reflect.deleteProperty(e, 'nextDate'); }
    // 換過類型時，不屬於這個類型的細項不存
    const symK = e.type === 'symptom' ? symFieldsOf(e.tags).map(k => SYM_F[k].k || k) : [];
    // v617 起訖時間：兩邊都有填才存；只填一邊就當沒選，結束比開始早不能存
    Reflect.deleteProperty(e, 'durFrom'); Reflect.deleteProperty(e, 'durTo');
    if (rg && symK.includes('dur')) { const n = rgSecs();
      if (n != null && n < 0) return toast('結束要比開始晚');   // 一樣（還沒改）或沒填完就當沒選
      if (n) { e.durFrom = rgStr(rgVal(rg.a)); e.durTo = rgStr(rgVal(rg.b)); symK.push('durFrom', 'durTo'); } }
    if (e.type === 'symptom' && !symK.includes('temp')) Reflect.deleteProperty(e, 'temp');
    const keep = new Set([...symK, ...(c?.picks || []).filter(p => !p.only || isFluid(e)).map(p => p.k), ...(c?.count ? ['count'] : []), ...(e.type === 'deworm' && (dwRoutes().includes(e.route) || DW_ROUTES.includes(e.route)) ? ['route'] : [])]);
    LOG_EXTRA.forEach(k => { if (!keep.has(k) || e[k] == null || e[k] === '') Reflect.deleteProperty(e, k); });
    if (e.type === 'symptom' && isSeize(e.tags) && e.dur && !DUR_SHORT.includes(e.dur) && durSecs(e.dur) >= 300 && e.dur !== existing?.dur) alert(SEIZE_WARN);   // 自己填的或選起訖時間算出來的
    if (e.type !== 'custom') { Reflect.deleteProperty(e, 'icon'); Reflect.deleteProperty(e, 'iconImg'); }
    if (!c && !isVaxType(e.type) && !e.title && !e.note && !hasMedia) return toast('請填內容');
    // v325 共用環境的清潔項目：新增時有共用也有個別的項目，就拆成兩筆（共用一筆、這隻貓一筆）
    let extraEv = null;
    const envT = sharedOn ? envOf() : [];
    if (envT.length) {
      const mine = e.type === 'treatment' ? e.tags.filter(t => !isEnvTag(t)) : [];
      if (mine.length && !existing) { extraEv = { ...e, id: uid(), tags: envT, title: '', note: '', shared: true }; e.tags = mine; Reflect.deleteProperty(e, 'shared'); }
      else e.shared = true;
    } else Reflect.deleteProperty(e, 'shared');
    let toiEv = null;
    if (toilet && !existing && toiHas(toiOther)) {
      toiEv = { ...e, id: uid(), note: '' }; TOI_K.forEach(k => { if (toiOther[k] != null) toiEv[k] = toiOther[k]; else Reflect.deleteProperty(toiEv, k); });
      toiEv.type = toiOther.type; toiEv.tags = toiEv.tags || [];
    }
    const dup = await checkDupEvent(e);
    if (!dup) return;
    if (toiEv) { const d2 = await checkDupEvent(toiEv); if (!d2) return; await dbPut('events', toiEv); if (d2 !== 'new') await replaceOldEvent(d2.id, toiEv.id, true); }
    // v626 其他隻：各複製一筆（照片也各存一份）；共用的紀錄只存一筆
    const more = [];
    if (mc && !e.shared) for (const id of mc.filter(x => x !== e.catId)) for (const o of [e, toiEv].filter(Boolean)) {
      const n = { ...o, id: uid(), catId: id, _from: o === e }, d = await checkDupEvent(n); if (!d) return;
      more.push([n, d]);
    }
    await saveEventMedia(e, media);
    const okTxt = await savedTxt(mc && !e.shared ? mc : [e.catId]);
    for (const [n, d] of more) {
      const md = n._from ? await Promise.all((await dbByIdx('photos', 'reportId', e.id)).map(p => freshBlobs({ ...p, id: uid(), reportId: n.id }))) : [];
      Reflect.deleteProperty(n, '_from');
      await tx(['events', 'photos'], 'readwrite', t => { t.objectStore('events').put(n); md.forEach(p => t.objectStore('photos').put(p)); });
      if (d !== 'new') await replaceOldEvent(d.id, n.id, !md.length);
    }
    if (!existing) rememberLogCat(e.catId);
    if (extraEv) await dbPut('events', extraEv);
    if (dup !== 'new') await replaceOldEvent(dup.id, e.id, !hasMedia);
    close(); toast(dup !== 'new' ? '已取代舊紀錄' : extraEv ? '已儲存（共用的清潔項目另記一筆）' : okTxt);
    if (extraEv && !extraEv.care) await askCareDone(extraEv);
    if (!existing && !e.care) for (const x of [e, ...more.map(m => m[0]).filter(m => m.type === e.type)]) await askCareDone(x);
    route();
    if (!existing) for (const x of [e, ...more.map(m => m[0])]) if (await seizeMany(x)) break;
  };
  guardSubmit(f);   // v588 連按兩次儲存只存一次
}

// v319 選項後面接上這筆紀錄裡、已不在選項中的舊值（才不會編輯時消失）
const optsWith = (opts, cur) => [...opts, ...[].concat(cur || []).filter(v => v && !opts.includes(v))];
const optEditBtn = () => '';   // v532 不再有藍色「編輯」：編輯模式時選項本身有虛線框，點了直接編輯這一組
const emAddChip = k => `<button type="button" class="chipbtn emchip emnew" data-emadd data-emi="${k}">＋ 新增</button>`;
// 時間：預設現在，可以清除；清除後按「現在」再帶入
// v537 時間的「清除／現在」和日期的清除一樣放在格子後面（最右欄）
const timeFieldHTML = v => `<div class="field" style="margin:0"><span>時間</span><div class="dcw"><input type="time" name="time" value="${esc(v)}" aria-label="時間"><button type="button" class="gclr" data-tclr tabindex="-1">${v ? '清除' : '現在'}</button></div></div>`;
function wireTimeField(f) {
  const inp = f.elements ? f.elements.namedItem('time') : f.querySelector('input[name=time]'), b = f.querySelector('[data-tclr]');
  if (!inp || !b) return;
  const upd = () => { b.textContent = inp.value ? '清除' : '現在'; };
  b.addEventListener('click', ev => { ev.stopPropagation(); inp.value = inp.value ? '' : nowTime(); upd(); inp.dispatchEvent(new Event('change', { bubbles: true })); });
  inp.addEventListener('input', upd); inp.addEventListener('change', upd);
}
// 輸入框下方的歷史清單：點進去列出全部，打字時篩選（包含就列，開頭符合的排前面）
function wireHist(inp, getList, opt = {}) {
  const box = document.createElement('div'); box.className = 'sugg'; box.hidden = true;
  if (opt.nowrap) inp.after(box);   // v346 已經在輸入中的欄位不能搬動（會失去焦點、鍵盤收起），清單直接接在欄位後面
  else { const wrap = document.createElement('div'); wrap.className = 'sgwrap'; inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp); wrap.appendChild(box); }
  const list = () => { const m = new Map(); getList().forEach((v, i) => { const k = v.toLowerCase(), o = m.get(k); if (o) o.n++; else m.set(k, { v, n: 1, i }); }); return [...m.values()]; };
  const show = all => {
    const t = inp.value.trim().toLowerCase();
    let m = list().filter(x => x.v.toLowerCase() !== t);
    if (!all && t) m = m.filter(x => x.v.toLowerCase().includes(t)).sort((a, b) => (a.v.toLowerCase().startsWith(t) ? 0 : 1) - (b.v.toLowerCase().startsWith(t) ? 0 : 1) || b.n - a.n || a.i - b.i);
    else m.sort((a, b) => b.n - a.n || a.i - b.i);
    if (!m.length) { box.hidden = !(all && !t && !list().length); box.innerHTML = '<div class="sgempty">還沒有輸入過的內容</div>'; box._m = []; return; }
    box.hidden = false; box._m = m; box.scrollTop = 0;
    box.innerHTML = m.map((x, i) => `<button type="button" data-i="${i}">${esc(x.v)}</button>`).join('');
  };
  let hideT = 0;
  inp.addEventListener('input', () => { clearTimeout(hideT); show(false); });
  // v606 點進去：整頁的格子捲到畫面上方（標題列下面），清單接在下面、不會被鍵盤擋住；面板裡照舊捲到看得到清單（使用者要求）
  // v614 移到上方、清單高度：共用 core.js kbFocus（使用者選 pv=kb A）
  const lift = () => { if (typeof kbFit === 'function') { kbFit(inp); if (document.activeElement === inp) kbFocus(inp); } };
  inp.addEventListener('focus', () => { clearTimeout(hideT); show(true); lift(); });
  inp.addEventListener('blur', () => { hideT = setTimeout(() => { box.hidden = true; }, 150); });
  box.addEventListener('mousedown', ev => ev.preventDefault());
  box.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); const b = ev.target.closest('button[data-i]'); if (!b) return; inp.value = box._m[+b.dataset.i].v; box.hidden = true; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); box.hidden = true; });
  return { show, lift };
}
// 編輯一組標籤：改名、異常、刪除、新增、長按拖曳排序（v319）
// v507 持續時間要顯示的單位：勾選（至少一個），按儲存才生效
function openDurUnits(done, tags) {
  const def = durDef(tags); let sel = durUnits(tags).slice();
  const ov = document.createElement('div'); ov.className = 'sheet-ov';
  const rows = () => DUR_ALL.map(u => `<button type="button" class="ckrow${sel.includes(u) ? ' on' : ''}" data-du="${u}"><i class="ckbox">${ic('check')}</i><span>${u}</span></button>`).join('');
  ov.innerHTML = `<div class="sheet" role="dialog" aria-label="持續時間的單位"><div class="grab"></div><h2 style="margin:0 0 12px">持續時間的單位</h2>
    <div class="card ckcard" id="durl">${rows()}</div>${cbarHTML('儲存', { ox: 'type="button" data-a="ok"' })}</div>`;
  document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 200); };
  ov.addEventListener('click', async ev => {
    const r = ev.target.closest('[data-du]');
    if (r) {
      const u = r.dataset.du;
      if (sel.includes(u)) { if (sel.length > 1) sel = sel.filter(x => x !== u); else toast('至少要留一個單位'); } else sel = DUR_ALL.filter(x => sel.includes(x) || x === u);
      $('#durl', ov).innerHTML = rows(); return;
    }
    if (ev.target.closest('[data-a="ok"]')) {
      const all = { ...((await dbGet('kv', 'logOpts').catch(() => null)) || {}) };
      if (sel.length === def.length && def.every(u => sel.includes(u))) Reflect.deleteProperty(all, 'symptom.durUnits'); else all['symptom.durUnits'] = sel;
      await dbPut('kv', all, 'logOpts');
      applyLogOpts(all); close(); done?.(); return;
    }
    if (ev.target === ov || ev.target.closest('[data-a="cancel"]')) close();
  });
}
function openOptEditor(g, label, done) {
  if (g === 'symptom.tags') return openSymEditor(done);
  const cur = optGet(g), lock = LOG_LOCK[g] || [], abnOk = !NO_ABN_G.includes(g), envOk = g === 'treatment.tags', flagOk = abnOk || envOk;
  // 清潔項目：同一個按鈕改成「共用」（家裡共用環境，有好幾隻貓時記成共用一筆）
  let rows = cur.opts.map(v => ({ id: uid(), v, orig: v, abn: envOk ? isEnvTag(v) : cur.abn.includes(v) }));
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<form class="sheet optsheet" role="dialog" aria-label="編輯選項"><div class="grab"></div>
    <h2 style="margin:0 0 6px">編輯「${esc(label)}」</h2>
    <div class="card optlist" id="ol"></div>
    <button type="button" class="btn tint" data-x="add" style="width:100%;margin-top:10px">＋ 新增選項</button>
    <div class="embtn"><button type="button" class="btn sm" data-x="reset">還原預設</button></div>
    ${cbarHTML('儲存', { cx: 'data-x="cancel"' })}
  </form>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const box = $('#ol', ov);
  const readDom = () => { const by = Object.fromEntries(rows.map(r => [r.id, r])); rows = $$('.optrow', box).map(d => { const r = by[d.dataset.id]; r.v = $('input', d).value; return r; }); };
  const draw = () => {
    box.innerHTML = rows.map(r => { const lk = lock.includes(r.orig) && r.v === r.orig;
      return `<div class="optrow" data-id="${r.id}"><span class="grip" aria-hidden="true">${ic('grip')}</span><input value="${esc(r.v)}" maxlength="16" placeholder="選項名稱" autocomplete="off" ${lk ? 'readonly' : ''}>
        ${flagOk && !lk ? `<button type="button" class="optabn ${envOk ? 'env' : ''} ${r.abn ? 'on' : ''}" data-x="abn">${envOk ? '共用' : '異常'}</button>` : ''}
        ${lk ? '<span class="muted small optfix">固定</span>' : `<button type="button" class="optdel" data-x="del" aria-label="刪除">${ic('trash')}</button>`}</div>`; }).join('');
    $$('input, button', box).forEach(x => x.addEventListener('touchstart', ev => ev.stopPropagation(), { passive: true }));
  };
  draw();
  enableReorder(box, () => readDom(), '.optrow');
  const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', ev => {
    if (ev.target === ov) return close();
    const x = ev.target.closest('[data-x]')?.dataset.x;
    if (!x) return;
    if (x === 'cancel') return close();
    readDom();
    const id = ev.target.closest('.optrow')?.dataset.id, r = rows.find(y => y.id === id);
    if (x === 'abn' && r) { r.abn = !r.abn; ev.target.closest('[data-x]').classList.toggle('on', r.abn); return; }
    if (x === 'del' && r) { rows = rows.filter(y => y !== r); draw(); return; }
    if (x === 'add') { rows.push({ id: uid(), v: '', orig: '', abn: false }); draw(); const ins = $$('.optrow input', box); ins[ins.length - 1].focus(); return; }
    if (x === 'reset') { const b = optGet(g, true); rows = b.opts.map(v => ({ id: uid(), v, orig: v, abn: envOk ? ENV_TAGS.includes(v) : b.abn.includes(v) })); draw(); }
  });
  $('form', ov).onsubmit = async ev => {
    ev.preventDefault(); readDom();
    const list = rows.map(r => ({ ...r, v: r.v.trim() })).filter(r => r.v);
    if (!list.length) return toast('至少要有一個選項');
    if (new Set(list.map(r => r.v)).size < list.length) return toast('有重複的選項名稱');
    const opts = list.map(r => r.v), abn = abnOk ? list.filter(r => r.abn).map(r => r.v) : [], env = envOk ? list.filter(r => r.abn).map(r => r.v) : null;
    const b = optGet(g, true), same = JSON.stringify(opts) === JSON.stringify(b.opts) && JSON.stringify([...abn].sort()) === JSON.stringify(b.abn.filter(v => b.opts.includes(v)).sort())
      && (!envOk || JSON.stringify([...env].sort()) === JSON.stringify(ENV_TAGS.filter(v => opts.includes(v)).sort()));
    const all = { ...((await dbGet('kv', 'logOpts').catch(() => null)) || {}) };
    if (same) delete all[g]; else all[g] = { opts, abn, ...(env ? { env } : {}) };
    await dbPut('kv', all, 'logOpts');
    applyLogOpts(all);
    const ren = {}; list.forEach(r => { if (r.orig && r.orig !== r.v) ren[r.orig] = r.v; });
    close(); toast('已儲存'); done && done(ren);
  };
}

// v338 編輯異常項目：分類可改名、新增、刪除；分類裡的項目可改名、新增、刪除、長按拖曳排序
// 軟便、血尿這類（開便便／尿尿紀錄）不能改名，可以刪除
function openSymEditor(done) {
  let cats = SYM_CATS.map(([n, l]) => ({ id: uid(), n, items: l.map(v => ({ id: uid(), v, orig: v })) }));
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<form class="sheet optsheet symed" role="dialog" aria-label="編輯異常項目"><div class="grab"></div>
    <h2 style="margin:0 0 6px">編輯異常項目</h2>
    <div id="sel"></div>
    ${gAddBtn('新增分類', 'data-x="addcat"')}
    <div class="embtn"><button type="button" class="btn sm" data-x="reset">還原預設</button></div>
    ${cbarHTML('儲存', { cx: 'data-x="cancel"' })}
  </form>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const box = $('#sel', ov);
  const readDom = () => {
    cats = $$('.symedcat', box).map(d => { const c = cats.find(x => x.id === d.dataset.id); c.n = $('.symedname', d).value;
      const by = Object.fromEntries(c.items.map(r => [r.id, r]));
      c.items = $$('.optrow', d).map(r => { const it = by[r.dataset.id]; it.v = $('input', r).value; return it; }); return c; });
  };
  const draw = () => {
    box.innerHTML = cats.map(c => `<div class="symedcat" data-id="${c.id}">
      <div class="symedhd"><input class="symedname" aria-label="分類名稱" value="${esc(c.n)}" maxlength="12" placeholder="分類名稱" autocomplete="off"><button type="button" class="optdel" data-x="delcat" aria-label="刪除分類">${ic('trash')}</button></div>
      <div class="card optlist">${c.items.map(r => { const lk = !!SYM_TO[r.orig] && r.v === r.orig;
        return `<div class="optrow" data-id="${r.id}"><span class="grip" aria-hidden="true">${ic('grip')}</span><input value="${esc(r.v)}" maxlength="16" placeholder="項目名稱" autocomplete="off" ${lk ? 'readonly' : ''}>
          ${lk ? `<span class="muted small optfix">${evType(SYM_TO[r.orig][0]).label}</span>` : ''}<button type="button" class="optdel" data-x="del" aria-label="刪除">${ic('trash')}</button></div>`; }).join('')}</div>
      ${gAddBtn('新增項目', 'data-x="add"')}</div>`).join('');
    $$('input, button', box).forEach(x => x.addEventListener('touchstart', ev => ev.stopPropagation(), { passive: true }));
    $$('.optlist', box).forEach(l => enableReorder(l, () => readDom(), '.optrow'));
  };
  draw();
  const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', async ev => {
    if (ev.target === ov) return close();
    const x = ev.target.closest('[data-x]')?.dataset.x;
    if (!x) return;
    if (x === 'cancel') return close();
    readDom();
    const c = cats.find(y => y.id === ev.target.closest('.symedcat')?.dataset.id), rid = ev.target.closest('.optrow')?.dataset.id;
    if (x === 'del' && c) { c.items = c.items.filter(r => r.id !== rid); draw(); return; }
    if (x === 'add' && c) { c.items.push({ id: uid(), v: '', orig: '' }); draw(); const ins = $$(`.symedcat[data-id="${c.id}"] .optrow input`, box); ins[ins.length - 1].focus(); return; }
    if (x === 'delcat' && c) {
      if (c.items.length && !await askConfirm(`刪除分類「${c.n || '未命名'}」和裡面的 ${c.items.length} 個項目？\n已記錄的紀錄不會改變。`, { ok: '刪除', danger: true })) return;
      cats = cats.filter(y => y !== c); draw(); return;
    }
    if (x === 'addcat') { cats.push({ id: uid(), n: '', items: [] }); draw(); const ins = $$('.symedname', box); ins[ins.length - 1].focus(); return; }
    if (x === 'reset') { cats = SYM_BASE.map(([n, l]) => ({ id: uid(), n, items: l.map(v => ({ id: uid(), v, orig: v })) })); draw(); }
  });
  $('form', ov).onsubmit = async ev => {
    ev.preventDefault(); readDom();
    const list = cats.map(c => ({ n: c.n.trim(), items: c.items.map(r => ({ ...r, v: r.v.trim() })).filter(r => r.v) })).filter(c => c.n || c.items.length);
    if (list.some(c => !c.n)) return toast('分類名稱不能空白');
    if (new Set(list.map(c => c.n)).size < list.length) return toast('有重複的分類名稱');
    const names = list.flatMap(c => c.items.map(r => r.v));
    if (!names.length) return toast('至少要有一個項目');
    if (new Set(names).size < names.length) return toast('有重複的項目名稱');
    const out = list.map(c => [c.n, c.items.map(r => r.v)]);
    const alias = {};
    list.forEach(c => c.items.forEach(r => { const base = r.orig ? (SYM_ALIAS[r.orig] || r.orig) : ''; if (base && base !== r.v && SYM_FIELDS[base]) alias[r.v] = base; }));
    const all = { ...((await dbGet('kv', 'logOpts').catch(() => null)) || {}) };
    delete all['symptom.tags'];
    if (JSON.stringify(out) === JSON.stringify(SYM_BASE)) { delete all['symptom.cats']; delete all['symptom.alias']; }
    else { all['symptom.cats'] = out; if (Object.keys(alias).length) all['symptom.alias'] = alias; else delete all['symptom.alias']; }
    await dbPut('kv', all, 'logOpts');
    applyLogOpts(all);
    const ren = {}; list.forEach(c => c.items.forEach(r => { if (r.orig && r.orig !== r.v) ren[r.orig] = r.v; }));
    close(); toast('已儲存'); done && done(ren);
  };
}

// 記了紀錄時，這隻貓（或共用）有對得上的定期事項（v476 起不限快到期），問要不要一起已完成（v209；v324 所有類型都問）：
// 點藥↔點藥事項、用藥↔名稱有藥的事項，其他看名稱：紀錄的標題或清潔項目和事項名稱相同或互相包含（例如清潔「全盆換砂」↔ 事項「全盆換砂」）
function careMatch(s, e) {
  if (e.type === 'deworm') return careIsDrop(s);
  if (e.type === 'med') return careIsMed(s) && !careIsDrop(s);
  const nm = String(s.name || '').trim();
  if (!nm) return false;
  return [e.title, ...(e.tags || []), SPLIT_TYPES.includes(e.type) ? evType(e.type).label : ''].map(w => String(w || '').trim()).filter(w => w.length >= 2 && w !== '其他')
    .some(w => w === nm || nm.includes(w) || w.includes(nm));
}
async function askCareDone(e) {
  const list = (await dbAll('supplies')).filter(s => {
    if (!isCare(s) || careOff(s) || !careFor(s, e.catId) || !careMatch(s, e)) return false;
    const ct = careToday(s);
    if (ct) return e.date === today() && ct.done < ct.times.length;
    return !s.lastDone || s.lastDone < e.date;   // v476 不管還有幾天到期都問（原本只問 3 天內到期的）
  });
  if (!list.length) return;
  const pick = await careDoneSheet(e, list);
  for (const s of pick) {
    const cur = await dbGet('supplies', s.id);
    if (!cur) continue;
    if (!cur.lastDone || e.date >= cur.lastDone) cur.lastDone = e.date;
    cur.history = [...(cur.history || []), e.date].sort().slice(-50);
    cur.log = [...(cur.log || []), { date: e.date, note: '', used: [], evIds: [e.id] }].slice(-50);
    await dbPut('supplies', cur);
    e.care = s.id; await dbPut('events', e);
    if (pick.length === 1) toast(careToday(cur) ? `「${s.name}」已完成` : `「${s.name}」已完成，下次 ${careMD(nextCycle(cur))}`);
  }
  if (pick.length > 1) toast(`已完成 ${pick.length} 項`);
}
// v496 同步完成定期事項（使用者從預覽選 B1）：一個視窗、每項一張白色卡片（圖示｜名稱＋貓咪｜狀態標籤，下面「完成後下次」），
// 對得上好幾項（例如兩盆貓砂）時同一個視窗勾這次做了哪幾項（3 天內到期或超過的先勾好）；按鈕 略過｜確認。回傳勾選的事項
async function careDoneSheet(e, list) {
  const cats = sortCats(await dbAll('cats')), T = today(), multi = list.length > 1;
  const tagOf = s => { if (cats.length < 2) return '';
    const ids = (s.catIds || []).filter(id => cats.some(c => c.id === id));
    return !ids.length || ids.length >= cats.length ? '<span class="ctag sh">共用</span>'
      : ids.map(id => { const c = cats.find(x => x.id === id); return `<span class="ctag">${avatarHTML(c, 18)}${esc(c.name)}</span>`; }).join(''); };
  const info = s => {
    const ct = careToday(s);
    if (ct) return { lv: 'warn', txt: `今天完成 ${ct.done} / ${ct.times.length} 次`, after: `今天 ${Math.min(ct.done + 1, ct.times.length)} / ${ct.times.length} 次` };
    const n = nextCycle(s), d = n ? daysBetween(T, n) : null;
    const nx = nextCycle({ ...s, lastDone: !s.lastDone || e.date >= s.lastDone ? e.date : s.lastDone, history: [...(s.history || []), e.date].sort() });
    return { lv: d == null ? '' : d < 0 ? 'bad' : d <= 3 ? 'warn' : '', txt: d == null ? '' : d < 0 ? `超過 ${-d} 天` : d === 0 ? '今天到期' : `剩餘 ${d} 天`, after: nx ? careMD(nx) : '', d: d ?? 999 };
  };
  const inf = Object.fromEntries(list.map(s => [s.id, info(s)]));
  const on = new Set(multi ? list.filter(s => inf[s.id].lv).map(s => s.id) : list.map(s => s.id));
  if (multi && !on.size) on.add(list.slice().sort((a, b) => inf[a.id].d - inf[b.id].d)[0].id);   // 都還早：先勾最快到期的那一項
  const ck = '<span class="ccck" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6.5 12.5l3.8 3.8 7.2-8"/></svg></span>';
  const card = s => { const t = inf[s.id];
    return `<div class="ccit${multi && on.has(s.id) ? ' sel' : ''}"${multi ? ` data-id="${s.id}" role="checkbox" aria-checked="${on.has(s.id)}" tabindex="0"` : ''}>
      <div class="ccrow">${multi ? ck : ''}${supIcon(s)}<div class="ccnm"><div class="vttl"><b>${esc(s.name)}</b>${tagOf(s)}</div>${t.txt ? `<span class="badge ${t.lv === 'bad' ? 'bad' : t.lv === 'warn' ? 'warn' : 'ccok'}">${t.txt}</span>` : ''}</div></div>
      ${t.after ? `<div class="cckv"><span>完成後下次</span><b>${t.after}</b></div>` : ''}</div>`; };
  const sand = list.every(s => /砂|沙/.test(s.name));
  const q = multi ? (sand ? '這次換了哪幾盆？' : '這次完成了哪幾項？') : '';
  return new Promise(res => {
    const ov = document.createElement('div');
    ov.className = 'sheet-ov confirm-ov ccare';
    ov.innerHTML = `<div class="sheet confirm" role="alertdialog" aria-label="同步完成定期事項"><h2>同步完成定期事項</h2>${q ? `<p class="cmsg">${q}</p>` : ''}
      <div class="cclist">${list.map(card).join('')}</div>${cbarHTML('確認', { cancel: '略過', cx: 'data-k="0"', ox: 'type="button" data-k="1"' })}</div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('on'));
    const okb = ov.querySelector('[data-k="1"]'), upd = () => { okb.disabled = !on.size; };
    upd();
    const done = v => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); res(v ? list.filter(s => on.has(s.id)) : []); };
    const tog = it => { const id = it.dataset.id; on.has(id) ? on.delete(id) : on.add(id); it.classList.toggle('sel', on.has(id)); it.setAttribute('aria-checked', on.has(id)); upd(); };
    ov.addEventListener('click', ev => { ev.stopPropagation(); if (ev.target === ov) return done(false);
      const it = ev.target.closest('.ccit[data-id]'); if (it) return tog(it);
      const b = ev.target.closest('[data-k]'); if (b && !b.disabled) done(b.dataset.k === '1'); });
    ov.addEventListener('keydown', ev => { const it = ev.target.closest?.('.ccit[data-id]'); if (it && (ev.key === ' ' || ev.key === 'Enter')) { ev.preventDefault(); tog(it); } });
  });
}

// 任何地方的 [data-logedit] / [data-logadd] 都能打開面板
document.addEventListener('click', async ev => {
  const ed = ev.target.closest('[data-logedit]'), ad = ev.target.closest('[data-logadd]');
  if (!ed && !ad) return;
  ev.preventDefault();
  if (ed) { const e = await dbGet('events', ed.dataset.logedit); if (!e) return;
    if (e.type === 'weight') return openWeightSheet(e.catId, e, true);   // v426 體重在原頁打開面板，關掉／存完留在原頁（原本跳到分析 → 體重，返回停在分析）
    openLogSheet({ existing: e }); }
  else if (ad.dataset.logadd === 'any') openLogPicker(ad.dataset.cat || '', sortCats(await dbAll('cats')), { any: true, date: ad.dataset.date, multi: ad.dataset.multi === '1' });
  else { const ex = EV_EXTRA.find(x => x.k === ad.dataset.logadd);   // v406 自己新增的格子＝自訂紀錄帶入名稱與圖案
    if (ex) openLogSheet({ catId: ad.dataset.cat || undefined, type: 'custom', preset: { title: ex.label, icon: ex.icon } });
    else openLogSheet({ catId: ad.dataset.cat || undefined, type: ad.dataset.logadd || 'diet', date: ad.dataset.date || undefined }); }
});

/* ---------- 歷史紀錄（時間軸） ---------- */
// 紀錄卡片上的小縮圖（最多 4 張，其餘顯示 +N）
function mediaStrip(list) {
  if (!list?.length) return '';
  const show = list.slice(0, 4);
  return `<div class="lmedia">${show.map((p, i) => {
    const img = p.kind === 'video' || p.kind === 'pdf' ? p.previews?.[0] : p.kind === 'image' ? p.blob : null;
    const more = i === show.length - 1 && list.length > show.length ? `<span class="more">+${list.length - show.length}</span>` : '';
    return `<span class="lm">${img ? `<img src="${blobURL(img)}" alt="">` : ic(p.kind === 'video' ? 'video' : p.kind === 'image' ? 'photo' : 'doc')}${p.kind === 'video' ? `<i>${ic('play')}</i>` : ''}${more}</span>`;
  }).join('')}</div>`;
}
// v458 所有紀錄列表（全部、日常、異常、看診、檢查報告、文件、日曆以外）共用同一種列：圖示 40px｜標題一行＋貓咪標籤｜第二行 14px 灰色一行｜右邊徽章或附件縮圖
function lrowHTML({ href = '', attrs = '', icon, title, chip = '', sub = '', end = '', cls = '', data = '' }) {
  return `<a class="lrow ${cls}" ${attrs || `href="${href}"`} ${data}><span class="evi">${icon}</span><div class="lmain"><div class="lhd"><span class="lht">${title}</span>${chip}</div>${sub ? `<div class="lsub">${sub}</div>` : ''}</div>${end}</a>`;
}
// 附件縮圖：只顯示第一個（和圖示一樣 40px），右下角是附件數；設定 → 紀錄偏好關掉縮圖時不顯示
function listThumb(list) {
  if (!list?.length || !showThumbs()) return '';
  const p = byOrder(list)[0], img = p.kind === 'video' || p.kind === 'pdf' ? p.previews?.[0] : p.kind === 'image' ? p.blob : null;
  return `<span class="lthumb">${img ? `<img src="${blobURL(img)}" alt="">` : ic(p.kind === 'video' ? 'video' : p.kind === 'image' ? 'photo' : 'doc')}${list.length > 1 ? `<i>${list.length}</i>` : ''}</span>`;
}
async function viewLog(q, wrap = {}) {
  const [cats, events, reports, allMedia] = await Promise.all([dbAll('cats'), dbAll('events'), dbAll('reports'), dbAll('photos')]);
  sortCats(cats);
  const catsById = Object.fromEntries(cats.map(c => [c.id, c]));
  const mediaOf = {};
  allMedia.forEach(p => { (mediaOf[p.reportId] ||= []).push(p); });
  Object.keys(mediaOf).forEach(k => { mediaOf[k] = byOrder(mediaOf[k]); });   // v439 照調整過的順序
  // v494 異常分頁拿掉篩選；v505 使用者要求加回「全部類型｜全部日期」（和日常一樣的膠囊下拉），異常的類型＝異常項目（abnCats）
  const noFilt = false;
  const cat = 'cat' in wrap ? wrap.cat : q.get('cat') || '', type = noFilt ? '' : q.get('type') || '', range = noFilt ? 'all' : q.get('range') || 'all';
  // 日期：近 N 天、全部，或自訂區間（range=custom&from=&to=，沒填的那一邊不限）
  const custom = range === 'custom';
  const dFrom = custom ? q.get('from') || '' : dateSince(range);
  const dTo = custom ? q.get('to') || '' : '';
  const url = ch => '#/rec?' + new URLSearchParams(Object.entries({ ...(wrap.base || { sec: 'daily', cat }), type, range, ...(custom ? { from: dFrom, to: dTo } : {}), ...ch }).filter(([, v]) => v)).toString();
  // v150 日常紀錄只放快速紀錄的類型（含其他）；全部紀錄＝所有紀錄＋檢查報告
  // v321 日常＝日常組的類型；異常＝異常紀錄＋日常裡選了異常狀況的（例如水便，同一筆紀錄，不另外存）；異常檢驗結果另外篩選、不混在一起
  const isAll = wrap.mode === 'all', isAbn = wrap.mode === 'abn', DAILY = EVENT_TYPES.filter(t => t.g === 'daily' || t.g === 'legacy').map(t => t.k);
  let list = events.filter(e => catsById[e.catId] && (isAll || (isAbn ? isAbnEvent(e) : DAILY.includes(e.type)))).map(e => ({ kind: 'e', date: e.date, time: e.time || '', e }));
  if (isAll) list = list.concat(reports.filter(r => catsById[r.catId] && r.date).map(r => ({ kind: 'r', date: r.date, time: '', r })));
  if (cat) list = list.filter(x => (x.e || x.r).catId === cat || x.e?.shared);
  const abnOpts = isAbn ? [...new Set(list.flatMap(x => abnCats(x.e)))] : [];   // 篩選前這隻貓有的異常類型
  // v528 使用者要求：類型選單只列這隻貓有資料的類型（目前選的那個一定保留）
  const hasT = new Set(list.map(x => x.kind === 'r' ? (x.r.kind === 'doc' ? 'doc' : 'report') : x.e.type));
  if (type && isAbn) list = list.filter(x => abnCats(x.e).includes(type));
  else if (type) list = list.filter(x => type === 'report' ? x.kind === 'r' && x.r.kind !== 'doc' : type === 'doc' ? x.kind === 'r' && x.r.kind === 'doc' : x.e?.type === type);
  const latest = list.reduce((m, x) => x.date > m ? x.date : m, '');   // 篩選日期前最近一筆（這段期間沒有時提示）
  if (dFrom) list = list.filter(x => x.date >= dFrom);
  if (dTo) list = list.filter(x => x.date <= dTo);
  list.sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));

  const dow = d => '日一二三四五六'[new Date(d + 'T00:00').getDay()];
  const qcat = cat || (cats.length === 1 ? cats[0].id : '');
  // v247 日常紀錄的類型格收進右下角「＋ 新增日常紀錄」的面板（和醫療紀錄一樣，頁面直接是篩選＋列表）
  const typeOpts = isAbn ? `<option value="">全部類型</option>${[...abnOpts, ...(type && !abnOpts.includes(type) ? [type] : [])].map(k => `<option value="${esc(k)}" ${k === type ? 'selected' : ''}>${esc(k)}</option>`).join('')}`
    : `<option value="">全部類型</option>${(isAll ? [...EVENT_TYPES.filter(t => t.g !== 'legacy'), { k: 'report', label: '檢查報告' }, { k: 'doc', label: '文件' }] : EVENT_TYPES.filter(t => t.g === 'daily')).filter(t => hasT.has(t.k) || t.k === type).map(t => `<option value="${t.k}" ${t.k === type ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}`;
  // v458 拿掉日常紀錄上方的「今天 · 飲食 1 次…」小計卡（使用者不需要；今天的次數在貓咪總覽的今日紀錄）
  // v494 篩選改成和庫存頁一樣的膠囊下拉（使用者要求檢查報告改成這種，同類畫面一起改）
  let h = `<div class="filters supfilt rfpills">${fpill('', `<select id="ft" aria-label="類型">${typeOpts}</select>`)}
      ${fpill('', `<select id="fr" aria-label="日期">${dateOptsHTML(range)}</select>`).replace('class="fpill', 'class="fpill fright')}
    </div>
    ${custom ? dateRangeHTML('fd1', 'fd2', { v1: dFrom, v2: dTo, limit: true }) : ''}`;
  if (!list.length && type && !latest && (events.length || reports.length)) h += `<div class="empty"><div class="big">${ic('emptyrec')}</div>沒有符合的紀錄<br><a class="btn sm tint" style="margin-top:12px" href="${url({ type: '' })}">顯示全部類型</a></div>`;   // v528 選的類型沒有資料（例如舊網址）
  else if (!list.length) h += `<div class="empty"><div class="big">${ic('emptyrec')}</div>${latest ?`沒有符合的紀錄<br><a class="btn sm tint" style="margin-top:12px" href="${url({ range: 'all', from: '', to: '' })}">顯示全部日期</a>` : (range !== 'all' || custom) && (events.length || reports.length) ? '沒有符合的紀錄' : '還沒有紀錄'}</div>`;
  // v458 所有紀錄列表統一（lrowHTML）：日期標題在卡片外，同一天的紀錄放在同一張卡片、細線分隔
  // v591 紀錄很多時先畫最近 100 筆，捲到下面再接著畫（3000 筆一次畫完約 2 秒）
  const rowOf = x => {
    let h = '';
    const c = catsById[(x.e || x.r).catId];
    const chip = x.e?.shared && cats.length > 1 ? `<span class="ctag sh">共用</span>`
      : !cat && cats.length > 1 ?   // v244 日常紀錄也可以選 All
      `<span class="ctag">${avatarHTML(c, 18)}${esc(c.name)}</span>` : '';
    if (x.kind === 'r') {
      const r = x.r, n = Object.keys(r.values || {}).length + (r.extras || []).length, isDoc = r.kind === 'doc';
      h += lrowHTML({ href: `${isDoc ? '#/doc/' : '#/report/'}${r.id}?from=${encodeURIComponent(location.hash)}`, icon: icOf(repKind(r).icon), data: `data-sdel="r:${esc(r.id)}"`,
        title: esc(isDoc ? '文件：' + (r.title || '文件') : repTitle(r)), chip,
        sub: esc(isDoc ? (r.note || '').split('\n')[0] || (mediaOf[r.id] ? `附件 ${mediaOf[r.id].length} 個` : '') : n ? `${n} 項檢驗` : mediaOf[r.id] ? `附件 ${mediaOf[r.id].length} 個` : ''),
        end: isDoc ? listThumb(mediaOf[r.id]) : badgeHTML(r) });
    } else {
      const e = x.e, t = evType(e.type), abn = isAbnEvent(e);
      const attrs = `href="#/event/${e.id}"`;
      const hd = evHead(e), md = mediaOf[e.id];
      // 第二行只有一行：時間（設定打開時）· 內容（體重、狀況…），沒有內容時用備註第一行，再沒有就寫附件數；沒有任何東西時只有標題
      const sub = [showTime() ? e.time || '' : '', hd.rest || (e.type === 'visit' ? '' : (e.note || '').split('\n')[0]) || (md && !showThumbs() ? `附件 ${md.length} 個` : ''),
        e.isRange ? `到 ${e.endDate ? fmtDate(e.endDate) : '持續中'}` : ''].filter(Boolean).join(' · ');
      h += lrowHTML({ attrs, data: `data-sdel="e:${esc(e.id)}"`, icon: evIconHTML(e), title: e.type === 'custom' && hd.head ? esc(hd.head) : `${t.label}紀錄${hd.head ? `：${esc(hd.head)}` : ''}`, chip, sub: esc(sub),
        end: (abn && !isAbn && e.type !== 'symptom' ? '<span class="badge bad">異常</span>' : '') + (e.type === 'visit' ? '' : listThumb(md)) });
    }
    return h;
  };
  const dayHd = d => `<div class="logdate">${d.slice(0, 4) === today().slice(0, 4) ? fmtMD(d) : fmtDate(d)}（${dow(d)}）</div>`;
  const LOG_PAGE = 100;
  let shown = 0, lastDate = '';
  const nextBatch = () => {   // 回傳 { cont：接在上一張卡片裡的列, html：新的日期＋卡片 }
    let cont = '', html = '', open = false;
    for (const x of list.slice(shown, shown + LOG_PAGE)) {
      if (x.date === lastDate && !open) { cont += rowOf(x); continue; }
      if (x.date !== lastDate) { if (open) html += '</div>'; html += dayHd(x.date) + '<div class="card listgrp">'; open = true; lastDate = x.date; }
      html += rowOf(x);
    }
    if (open) html += '</div>';
    shown = Math.min(list.length, shown + LOG_PAGE);
    return { cont, html };
  };
  h += nextBatch().html;
  if (shown < list.length) h += '<div id="logmore" style="height:1px"></div>';
  if (!isAll) h += `<button type="button" class="fab" id="logfab">＋ 新增${isAbn ? '異常' : '日常'}紀錄</button>`;
  else if (wrap.head) h += `<a class="fab" href="#" data-logadd="any" data-multi="1" data-cat="${esc(qcat || '')}" data-date="${today()}">＋ 新增紀錄</a>`;   // v626「全部」也能新增，可以選好幾隻貓
  render((wrap.head || '') + h, { title: '紀錄', em: !!wrap.head });
  {
    const more = $('#logmore');
    let io = null;
    const addMore = () => {   // 再畫 100 筆；全部畫完回傳 false（返回這一頁時 core.js toY 會一直叫，直到能捲到原本的位置）
      if (!more.isConnected || shown >= list.length) return false;
      const { cont, html } = nextBatch();
      if (cont) { const grps = $$('#app .listgrp'); grps[grps.length - 1]?.insertAdjacentHTML('beforeend', cont); }
      more.insertAdjacentHTML('beforebegin', html);
      if (shown >= list.length) { io?.disconnect(); more.remove(); }
      return true;
    };
    if (more) {
      more._more = addMore;
      if ('IntersectionObserver' in window) { io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) addMore(); }, { rootMargin: '800px 0px' }); io.observe(more); }
      else while (addMore());   // 不支援時一次畫完
    }
  }
  if (!isAll) $('#logfab').onclick = () => isAbn ? openLogSheet({ catId: qcat || undefined, type: 'symptom' })
    : type && EVENT_TYPES.some(t => t.k === type && t.g === 'daily') && !FULL_TYPES.includes(type) && type !== 'custom' ? openLogSheet({ catId: qcat || undefined, type }) : openLogPicker(qcat, cats);   // 選了類型時直接開那個類型
  $$('.rfpills select').forEach(sel => { const l = sel.closest('.fpill'); l.querySelector('span').textContent = sel.selectedOptions[0]?.text || ''; l.classList.toggle('on', sel.id === 'fr' ? sel.value !== 'all' : !!sel.value); });
  {   // v505 異常分頁也有篩選
  $('#ft').onchange = ev => navReplace(url({ type: ev.target.value }));
  $('#fr').onchange = ev => navReplace(url(ev.target.value === 'custom' ? { range: 'custom', from: dFrom || addDays(today(), -29), to: dTo || today() } : { range: ev.target.value, from: '', to: '' }));
  if (custom) {
    $('#fd1').onchange = ev => navReplace(url({ from: ev.target.value }));
    $('#fd2').onchange = ev => navReplace(url({ to: ev.target.value }));
  }
  }
}

// v247 「＋ 新增日常紀錄」：先選類型（所有類型的圖示都在這裡），再開快速面板或完整表單
function openLogPicker(qcat, cats, { date, any, multi } = {}) {   // v621 any＝日曆的「新增紀錄」：也能選異常、看診，日期用日曆選的那天
  const ttl = any ? '新增紀錄' : '新增日常紀錄', more = any ? [evType('symptom'), evType('visit')] : [];
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  // v532 右上角按鈕＝在這個面板裡直接切換編輯模式（標題、按鈕都留著）：格子有虛線框＋鉛筆，點了改名稱、圖案、隱藏或刪除，長按拖曳排序，按「儲存」才寫入
  let ctl = null, sel = multi && cats.length > 1 ? [cats.some(c => c.id === qcat) ? qcat : lastLogCat(cats)] : null;   // v626 sel＝可以選好幾隻
  const draw = () => {
    const y = ov.querySelector('.sheet')?.scrollTop || 0, ed = !!ctl;
    ov.innerHTML = `<div class="sheet lpicker emlinks${ed ? ' optmode' : ''}" role="dialog" aria-label="${ttl}"><div class="grab"></div>
    <div class="sheethd"><h2>${ttl}</h2><button type="button" class="sheettune${ed ? ' emon' : ''}" data-a="tune" aria-label="${ed ? '結束編輯' : '編輯類型'}">${ic('tune')}</button></div>
    ${ed ? emBannerHTML('點格子修改') : ''}
    ${sel && !ed ? catPickHTML(cats, sel) : ''}
    <div class="quickrow logpick${ed ? ' evgrid' : ''}" id="lpg">${ed ? ctl.gridHTML() : [...more, ...pickTypes().filter(t => !t.hidden && t.k !== 'visit')].map(t => `<button type="button" data-t="${t.k}"><span>${icOf(t.icon)}</span>${esc(t.label)}</button>`).join('')}</div>
    ${ed && ctl.canReset() ? '<div class="embtn"><button type="button" class="btn sm" data-a="reset">還原預設類型</button></div>' : ''}
    ${ed ? cbarHTML('儲存', { ox: ctl.dirty ? '' : 'disabled' }) : cbarHTML(null)}</div>`;
    const sh = ov.querySelector('.sheet'); sh.scrollTop = y;
    if (ed) { sh._emEdit = k => ctl.edit(k); enableReorder($('#lpg', ov), ctl.reorder, '.evt[data-id]'); }
  };
  const close = () => { document.body.classList.remove('noscroll'); ov.remove(); };
  const leaveEdit = async () => { if (ctl.dirty && !await askConfirm('放棄這次的修改？', { ok: '放棄修改', cancel: '取消', danger: true })) return; ctl.dirty = false; window._formDirty = false; ctl = null; draw(); };
  draw();
  document.body.appendChild(ov);
  document.body.classList.add('noscroll');
  requestAnimationFrame(() => ov.classList.add('on'));
  ov.addEventListener('click', async ev => {
    const a = ev.target.closest('[data-a]')?.dataset.a;
    if (ctl) {
      if (a === 'tune' || a === 'cancel' || ev.target === ov) return leaveEdit();
      if (a === 'reset') return ctl.reset();
      if (ev.target.closest('#evadd')) return ctl.add();
      if (ev.target.closest('.cbar .btn.primary')) { await ctl.persist(); ctl = null; return draw(); }
      return;
    }
    if (a === 'tune') { ctl = evTypesCtl(await dbGet('kv', 'evTypes').catch(() => null), draw); return draw(); }
    if (ev.target === ov || a === 'cancel') return close();
    const pc = ev.target.closest('.sheetcats [data-cat]'); if (pc) return catPickTap(pc, sel);
    const b = ev.target.closest('[data-t]');
    if (!b) return;
    const type = b.dataset.t;
    if (sel) {
      if (sel.length > 1 && (type === 'weight' || FULL_TYPES.includes(type))) return toast(`${evType(type).label}一次只能記一隻貓咪`);
      qcat = sel[0];
    }
    const catIds = sel && sel.length > 1 ? sel : undefined;
    close();
    const ex = EV_EXTRA.find(x => x.k === type);
    if (ex) return openLogSheet({ catId: qcat || undefined, catIds, type: 'custom', date, preset: { title: ex.label, icon: ex.icon } });
    if (FULL_TYPES.includes(type)) {
      const id = qcat || (cats.length === 1 ? cats[0].id : await askChoice('新增' + evType(type).label, '是哪一隻貓咪？', cats.map(c => ({ k: c.id, label: c.name }))));
      if (id) location.hash = `#/event/new?cat=${id}&type=${type}${date ? '&date=' + date : ''}`;
      return;
    }
    openLogSheet({ catId: qcat || undefined, catIds, type, date });
  });
}
