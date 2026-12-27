'use strict';
/* v225 問題紀錄（設定 → 問題回報與診斷）：程式錯誤、辨識失敗、備份失敗記在這支手機（localStorage，最多 80 筆，不備份、不上傳） */
const APP_VER = 'v627';
const DIAG_KEY = 'catlab-diag';
const DIAG_KINDS = { js: '程式錯誤', ocr: '照片辨識', backup: 'Dropbox 備份', restore: '還原', other: '其他' };
function diagAll() { try { return JSON.parse(localStorage.getItem(DIAG_KEY) || '[]'); } catch { return []; } }
// v465 新增日常紀錄沒指定貓（All 頁面）時，預設上次記錄時選的貓（這支手機的 localStorage，不備份）
function lastLogCat(cats) { let id = ''; try { id = localStorage.getItem('catlab-logcat') || ''; } catch {} return (cats.find(c => c.id === id) || cats[0] || {}).id; }
// v626 存到的貓咪和正在看的那一隻不同（或一次存好幾隻）時，寫出存到誰，原本只寫「已儲存」
async function savedTxt(ids) {
  const v = (location.hash.match(/[?&]cat=([^&]+)/) || location.hash.match(/^#\/cat\/([^/?]+)/) || [])[1] || (/^#\/(rec|cal)/.test(location.hash) ? lsGet(CUR_KEY) : '');
  if (ids.length < 2 && (!v || v === 'all' || decodeURIComponent(v) === ids[0])) return '已儲存';
  const cats = await dbAll('cats'), n = ids.map(i => cats.find(c => c.id === i)?.name).filter(Boolean).join('、');
  return n ? '已儲存到 ' + n : '已儲存';
}
// v627 看診、檢查報告詳情的標題後面寫出是哪一隻貓（使用者選 pv=who B）；只有一隻貓時不用寫
const headTtl = async (t, c) => (await dbAll('cats')).length < 2 ? `<h2>${t}</h2>` : `<div class="vttl"><h2>${t}</h2><span class="ctag">${avatarHTML(c, 18)}${esc(c.name)}</span></div>`;
function rememberLogCat(id) { try { if (id) localStorage.setItem('catlab-logcat', id); } catch {} }
function logIssue(kind, msg, detail = '') {
  try {
    const l = diagAll(), m = String(msg || '').slice(0, 300), last = l[l.length - 1];
    if (last && last.kind === kind && last.msg === m && Date.now() - last.at < 60000) { last.n = (last.n || 1) + 1; last.at = Date.now(); }   // 同樣的錯誤一分鐘內只記一筆
    else l.push({ at: Date.now(), kind, msg: m, detail: String(detail || '').slice(0, 1500), page: location.hash.split('?')[0] || '#/', ver: APP_VER });
    localStorage.setItem(DIAG_KEY, JSON.stringify(l.slice(-80)));
  } catch {}
}
window.addEventListener('error', e => { if (e.message) logIssue('js', e.message, `${(e.filename || '').split('/').pop()}:${e.lineno || ''}:${e.colno || ''}\n${e.error?.stack || ''}`); });
// v593 存不進去（手機空間不夠等）一律跳中文提示，填的內容留在畫面上（原本按儲存沒有任何反應，或顯示英文原文）
const isQuotaErr = err => /QuotaExceeded|UnknownError/i.test(err?.name || '') || /quota|no space|disk is full/i.test(String(err?.message || ''));
const saveFailMsg = (err, what = '儲存') => isQuotaErr(err) ? `沒有${what}成功：手機的儲存空間不夠。這次填的內容還在，可以到 設定 → 資料管理 → 儲存空間 清理照片或影片後，再試一次。` : `沒有${what}成功：${err?.message || err || '發生錯誤'}`;
function saveFailAlert(err, what) { try { alert(saveFailMsg(err, what)); } catch {} }
window.addEventListener('unhandledrejection', e => { const r = e.reason; if (r?.name === 'CancelDelete') { e.preventDefault(); return; } logIssue('js', r?.message || String(r), r?.stack || ''); if (isQuotaErr(r)) saveFailAlert(r); });
/* 共用小工具、判定、單隻貓的資料、附件顯示、路由（原本都在 app.js；依 index.html 的順序載入，共用全域函式） */

/* ================= 小工具 ================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TRASH_NOTE = '會移到「設定 → 最近刪除」，30 天內可以還原。', TRASH_TOAST = '已刪除（30 天內可在「最近刪除」還原）';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
// 日期一律顯示「2026年12月4日」（v112，使用者指定）；只有年月時「2026年12月」；fmtMD 不含年份「12月4日」
const fmtDate = s => {
  if (!s) return '';
  const m = String(s).match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?(.*)$/);
  return m ? `${m[1]}年${+m[2]}月${m[3] ? +m[3] + '日' : ''}${esc(m[4])}` : esc(String(s));   // v588 不是日期的文字要 esc（備份檔可能被改過）
};
const fmtMD = s => { const m = String(s || '').match(/^\d{4}-(\d{1,2})-(\d{1,2})/); return m ? `${+m[1]}月${+m[2]}日` : fmtDate(s); };
const numOf = raw => { const n = parseFloat(String(raw ?? '').replace(/[<>≤≥,\s]/g, '')); return Number.isFinite(n) ? n : null; };
const numOrNull = v => (v === '' || v == null) ? null : (Number.isFinite(+v) ? +v : null);
const fmtNum = n => n == null ? '' : String(+(+n).toFixed(3));
const fmtMoney = n => n == null ? '' : (+n).toLocaleString('en-US', { maximumFractionDigits: 2 });   // v544 收費金額加千分位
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
  if (/NO[NT][- ]?REACTIVE|NOT DETECTED|UNDETECTED|NOT POSITIVE|NOT FOUND|NONE DETECTED|NO .*DETECTED|未檢出|未偵測|非陽性|陰性|NEGATIVE|^NEG\b|^[-－−]$|^ND$|^NORMAL|^WNL$|正常|無異常|未見/.test(t)) return 'neg';
  if (/陽性|POSITIVE|^POS\b|REACTIVE|DETECTED|ABNORMAL|異常|^\++$|^[1-4]\+$|^\+[1-4]$/.test(t)) return 'pos';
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
const FLAG_TXT = { H: '▲ 偏高', L: '▼ 偏低', P: '! 陽性／異常', Q: '？ 疑似／待確認', N: '正常', X: '無參考範圍', U: '未判定', '': '' };
const statusTxt = (raw, range) => FLAG_TXT[statusOf(raw, range)];
const statusCls = s => s === 'L' ? 'low' : s && 'HPQ'.includes(s) ? 'bad' : s === 'N' ? 'ok' : 'muted';   // 偏低藍色、偏高紅色
// 單位：報告的單位和項目預設單位屬於不同系統（mg/dL 與 mmol/L、g/dL 與 g/L）時，數值不能直接比較
const unitFam = u => { const U = String(u || '').toUpperCase().replace(/[μµ]/g, 'U').replace(/\s/g, ''); return /MOL\/L$/.test(U) ? 'molar' : /G\/DL$/.test(U) ? 'perdl' : /G\/L$/.test(U) ? 'perl' : null; };
const unitDiffers = (u, base) => { const a = unitFam(u), b = unitFam(base); return !!(a && b && a !== b); };
// 這份報告這個項目用了和平常不同的單位（舊資料沒有 units 欄位，視為相同）
const otherUnit = (r, item) => { const u = item && r.units?.[item.key]; return u && unitDiffers(u, item.unit) ? u : ''; };
const flagMark = f => f === 'H' ? ' ▲' : f === 'L' ? ' ▼' : f === 'P' ? ' !' : f === 'Q' ? ' ？' : '';
function rangeTxt(r) {
  if (!r) return '';
  const [lo, hi] = r;
  if (lo != null && hi != null) return `${fmtNum(lo)}–${fmtNum(hi)}`;
  if (hi != null) return `≤ ${fmtNum(hi)}`;
  if (lo != null) return `≥ ${fmtNum(lo)}`;
  return '';
}
// 性別顯示：「公（已結紮）」→「公・已結紮」（存的值不變）
const sexTxt = s => (s || '').replace(/（(.+)）/, ' · $1');
// v530 性別、結紮各有「不確定」「其他（自己填）」：c.sex 照舊存「公／母＋（已結紮）」（舊資料相同），
// 不確定／其他另存 c.sexK（unk|other）、c.sexTxt；結紮存 c.neut（yes|no|unk|other，空字串＝沒選）、c.neutTxt。
// 舊資料沒有 c.neut：有公／母時照舊（有「已結紮」＝已結紮，否則未結紮）
function sexOf(c) {
  const s = c?.sex || '';
  const g = /^公/.test(s) ? '公' : /^母/.test(s) ? '母' : (c?.sexK === 'unk' || c?.sexK === 'other') ? c.sexK : '';
  const n = c && c.neut !== undefined ? c.neut : /已結紮/.test(s) ? 'yes' : (g === '公' || g === '母') ? 'no' : '';
  const gl = g === 'unk' ? '不確定' : g === 'other' ? (c.sexTxt || '其他') : g;
  const nl = n === 'yes' ? '已結紮' : n === 'no' ? '未結紮' : n === 'unk' ? '不確定' : n === 'other' ? (c.neutTxt || '其他') : '';
  return { g, n, gl, nl };
}
// 列表上的一行（「公 · 已結紮」）；不確定要寫清楚是哪一項
const sexLine = c => { const x = sexOf(c); return [x.g === 'unk' ? '性別不確定' : x.gl, x.n === 'unk' ? '結紮不確定' : x.nl].filter(Boolean).join(' · '); };
// v540 生日可以只填年（'2023'）或年月（'2023-05'）（使用者：流浪貓只能預估），另有選填欄位 birthdayEst（預估）。舊資料都是完整日期
const bdPrec = bd => /^\d{4}-\d\d-\d\d$/.test(bd || '') ? 'd' : /^\d{4}-\d\d$/.test(bd || '') ? 'm' : /^\d{4}$/.test(bd || '') ? 'y' : '';
// 算年齡用的日期：只有年當成 7 月 1 日、只有年月當成 15 日（只用來算，顯示時只到年或月）
const bdFull = bd => { const p = bdPrec(bd); return p === 'd' ? bd : p === 'm' ? bd + '-15' : p === 'y' ? bd + '-07-01' : ''; };
const bdApprox = c => !!c && (bdPrec(c.birthday) === 'y' || bdPrec(c.birthday) === 'm' || !!c.birthdayEst);
function ageTxt(bd, est) {
  const p = bdPrec(bd); if (!p) return '';
  const [by, bm, bdd] = bdFull(bd).split('-').map(Number), n = new Date();
  let m = (n.getFullYear() - by) * 12 + n.getMonth() + 1 - bm;
  if (n.getDate() < bdd) m--;
  // v591 建議 9：只填年份或年月、還在今年（這個月）的，用中間日期算會變成負的 → 寫「未滿 1 歲」「未滿 1 個月」
  if (m < 0 && p === 'y' && by === n.getFullYear()) return '未滿 1 歲';
  if (m < 0 && p === 'm' && by === n.getFullYear() && bm === n.getMonth() + 1) return '未滿 1 個月';
  if (m < 0) return '';
  const y = Math.floor(m / 12), pre = p !== 'd' || est ? '約 ' : ''; m %= 12;
  if (p === 'y') return y ? `約 ${y} 歲` : '未滿 1 歲';   // 只有年：只講到歲
  if (!y && !m) return '未滿 1 個月';   // v593 原本「0 個月」
  return pre + (y ? `${y} 歲${m ? ` ${m} 個月` : ''}` : `${m} 個月`);
}
const catAge = c => c ? ageTxt(c.birthday, c.birthdayEst) : '';
// 生日的顯示：完整日期用 fmtDate；只有年月「2023 年 5 月」；只有年「2023 年」；不是完整日期或勾了預估時前面加「約」
function bdTxt(c) {
  const bd = c && c.birthday, p = bdPrec(bd); if (!p) return '';
  const t = p === 'd' ? fmtDate(bd) : p === 'm' ? `${+bd.slice(0, 4)} 年 ${+bd.slice(5, 7)} 月` : `${bd} 年`;
  return (bdApprox(c) ? '約 ' : '') + t;
}
// 外觀設定（v196，index.html applyTheme）：'light'｜'dark'｜''（自動）
const curTheme = () => { try { const t = localStorage.getItem('catlab-theme'); return t === 'light' || t === 'dark' ? t : ''; } catch { return ''; } };
function toast(msg) {
  if (msg === TRASH_TOAST && Date.now() - (window._purgedAt || 0) < 8000) msg = '已永久刪除';   // v593 空間不夠時改成直接永久刪除
  const t = $('#toast'); t.classList.remove('busy'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2200);
}
/* v481 共用進度顯示：所有「處理中」一律 旋轉圓圈＋文字＋長條。
   訊息裡有「i / n」（正在做第 i 個）或百分比就畫實際進度，沒有就是來回流動的長條（不知道要多久，不用時間假裝前進）。
   setProgress(元素, 訊息)：元素原本的外觀（note、setnote…）不變，裡面換成進度；訊息空白＝隱藏。
   progInner(訊息)：直接寫在畫面 HTML 裡的「讀取中…」；btnBusy(按鈕, 訊息)：按鈕上的進行中；progToast(訊息)：沒有固定位置時用，不會自動消失，progToast('') 收起。 */
function progPct(msg) {
  const m = /(\d+)\s*\/\s*(\d+)/.exec(msg || '');
  if (m && +m[2] > 0) return Math.max(0, Math.min(1, (m[1] - 1) / m[2]));   // 「i / n」＝正在做第 i 個，已完成 i − 1 個
  const q = /(\d+(?:\.\d+)?)\s*%/.exec(msg || '');
  return q ? Math.min(1, q[1] / 100) : null;
}
const progInner = (msg, pct = progPct(msg)) => `<div class="prow"><span class="spin" aria-hidden="true"></span><span class="pmsg">${esc(String(msg).replace(/\s*\d+(\.\d+)?\s*%$/, ''))}</span>${pct == null ? '' : `<span class="ppct">${Math.round(pct * 100)}%</span>`}</div>
  <div class="pbar${pct == null ? ' ind' : ''}"><i style="${pct == null ? '' : `width:${(pct * 100).toFixed(1)}%`}"></i></div>`;
function setProgress(el, msg, pct) {
  if (!el) return;
  if (!msg) { el.hidden = true; el.classList.remove('prog'); el.innerHTML = ''; return; }
  if (pct == null) pct = progPct(msg);
  el.hidden = false; el.classList.add('prog'); el.setAttribute('role', 'status');
  if (!el.querySelector(':scope > .prow')) { el.innerHTML = progInner(msg, pct); return; }
  el.querySelector('.pmsg').textContent = String(msg).replace(/\s*\d+(\.\d+)?\s*%$/, '');
  let pp = el.querySelector('.ppct');
  if (pct != null && !pp) { pp = document.createElement('span'); pp.className = 'ppct'; el.querySelector('.prow').append(pp); }
  if (pp) { if (pct == null) pp.remove(); else pp.textContent = Math.round(pct * 100) + '%'; }
  const bar = el.querySelector('.pbar'); bar.classList.toggle('ind', pct == null);
  bar.querySelector('i').style.width = pct == null ? '' : (pct * 100).toFixed(1) + '%';
}
function btnBusy(btn, msg) { if (btn) btn.innerHTML = `<span class="spin" aria-hidden="true"></span>${esc(msg)}`; }
function progToast(msg, pct) {
  const t = $('#toast'); clearTimeout(toast._t);
  if (!msg) { t.classList.remove('on', 'busy'); return; }
  t.classList.add('busy', 'on'); setProgress(t, msg, pct);
}
let objectURLs = [];
function blobURL(b) { const u = URL.createObjectURL(b); objectURLs.push(u); return u; }
function render(html, opts = {}) {
  let { title = '貓咪', back = null, action = null } = opts;
  window._formDirty = false;
  if (back) back = backTo(back);
  const old = objectURLs; objectURLs = [];
  setTimeout(() => old.forEach(u => URL.revokeObjectURL(u)), 5000);  // 等舊圖片不再載入再釋放
  $('#title').textContent = title;
  window._rendered = location.hash || '#/';   // v482 這個網址已經畫出畫面（navReplace 用來分辨轉址頁）
  document.body.classList.remove('emode');   // v463 編輯模式由 emDecorate 再加上
  const b = $('#back');
  b.onclick = null;   // v273 報告編輯模式會暫時接手返回鍵
  if (back) { b.hidden = false; delete b.dataset.lkh; b.href = back; } else b.hidden = true;
  // 標題列右上角的文字按鈕（v169，例如貓咪頁的「編輯」）：action = { href, label, icon }
  let ha = $('#hdact');
  if (!ha) { ha = document.createElement('a'); ha.id = 'hdact'; ha.className = 'hdact'; $('#title').after(ha); }
  ha.onclick = null; ha.classList.remove('hdtune', 'emon');
  if (action) { ha.hidden = false; delete ha.dataset.lkh; ha.href = action.href; ha.innerHTML = `${action.icon ? ic(action.icon, 'ic-s') : ''}${esc(action.label)}`; } else ha.hidden = true;
  $('#app').innerHTML = html;
  const h = location.hash;
  document.body.classList.toggle('formmode', /\/(new|edit)\b/.test(h));
  document.body.classList.toggle('setmode', /^#\/settings\//.test(h));
  document.body.classList.toggle('cmpmode', /^#\/rec\?/.test(h) && /[?&]view=all\b/.test(h));   // 歷次比較：橫向時表格全螢幕
  // v477 底部選單：貓咪｜紀錄｜庫存｜提醒｜日曆；提醒＝定期事項（#/supplies?tab=care 與定期事項的表單），設定移到貓咪頁右上角（不亮任何一個）
  const navOf = /^#\/supplies\?(.*&)?tab=care\b/.test(h) || /^#\/supply\/new\?(.*&)?t=care\b/.test(h) ? 'rem' : /^#\/suppl/.test(h) ? 'supplies'
    : /^#\/(rec|log|report|event|doc)/.test(h) ? 'log' : /^#\/cal/.test(h) ? 'cal' : /^#\/(settings|restore|dups|import)/.test(h) ? '' : 'cats';
  $$('.bottomnav a').forEach(a => a.classList.toggle('on', a.dataset.nav === navOf));
  if (typeof emDecorate === 'function') emDecorate(opts);   // v463 主選單右上角的設定按鈕＝編輯模式
  requestAnimationFrame(pinBottom);
}
// v347 頁面內容不夠高時，頁面最下面的刪除按鈕（.delbtn，面板裡的不算）貼在畫面底部（底部選單或儲存列上方），不停在中間
function pinBottom() {
  const l = $$('#app .delbtn').filter(x => !x.closest('.sheet') && x.offsetParent);
  const el = l[l.length - 1]; if (!el) return;
  el.style.marginTop = '';
  const pad = parseFloat(getComputedStyle(document.body).paddingBottom) || 0;
  const bot = el.getBoundingClientRect().bottom + scrollY;
  const target = innerHeight - pad - 4;
  if (bot >= target) return;
  const m0 = parseFloat(getComputedStyle(el).marginTop) || 0;
  el.style.marginTop = m0 + (target - bot) + 'px';
  const over = document.documentElement.scrollHeight - innerHeight;   // 按鈕下面還有其他空間時不要因此多出捲動
  if (over > 0) el.style.marginTop = Math.max(m0, m0 + (target - bot) - over) + 'px';
}
if (window.ResizeObserver) new ResizeObserver(() => pinBottom()).observe(document.getElementById('app') || document.body);
addEventListener('resize', () => pinBottom());
// 貓咪大頭照；沒有照片時用名字第一個字，顏色固定跟著這隻貓
const AVATAR_COLORS = ['#257de0', '#f47230', '#00b894', '#d28e05', '#e24d8b', '#008a17', '#6a4ce2', '#ec4647'];
function avatarHTML(c, size = 44, face = false) {
  if (c.photo) return `<img class="avatar" style="width:${size}px;height:${size}px" src="${blobURL(c.photo)}" alt="">`;
  if (face) return `<span class="avatar face" style="width:${size}px;height:${size}px;">${ic('cat')}</span>`;
  let hsh = 0; for (const ch of c.id) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
  return `<span class="avatar" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.45)}px;background:${AVATAR_COLORS[hsh % 8]}">${esc([...(c.name || '?')][0])}</span>`;
}
// 可以左右捲動的區塊（滑動翻頁時要避開）
// v548 iPhone（加入主畫面）收起鍵盤後，固定在下面的儲存列、看大圖畫面有時停在鍵盤原本的高度（畫面只用到上面 2/3）：
// 鍵盤收起時強制重新排版一次
(() => {
  const busy = () => { const a = document.activeElement; return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !/^(checkbox|radio|button|file|range)$/.test(a.type || ''); };
  // v549 看完 PDF／從分享畫面回來後底部選單也會卡在中間（使用者截圖）：捲動一下再捲回來，逼 Safari 重新放好固定元素
  const fix = () => { if (busy()) return; const x = window.scrollX, y = window.scrollY; window.scrollTo(x, y + 1); window.scrollTo(x, y); };
  window._relayout = () => { fix(); setTimeout(fix, 300); };
  document.addEventListener('focusout', () => setTimeout(fix, 150));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) window._relayout(); });
  window.addEventListener('pageshow', () => window._relayout());
  window.addEventListener('orientationchange', () => setTimeout(window._relayout, 300));
  if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (visualViewport.height >= window.innerHeight - 60) fix(); });
})();
// v550 左滑刪除（使用者選：紀錄頁、看診列表、表單裡的疾病史）
// 列表的列加 data-sdel="e:紀錄id" 或 "r:報告id"，畫出來時自動包成 .rswipe.lswp（後面藏一個紅色「刪除」）；
// 自己畫的（疾病史）直接寫 <div class="rswipe lswp"><div class="sdrow">…</div><button class="rsdel">…</button></div>，按刪除時在外框發出 sdel 事件
const sdelBtnHTML = () => `<button type="button" class="rsdel" tabindex="-1">${ic('trash')}刪除</button>`;
(() => {
  const W = 88;
  const wrapRows = root => (root.querySelectorAll ? root.querySelectorAll('.lrow[data-sdel]') : []).forEach(a => {
    if (a.parentElement?.classList.contains('lswp')) return;
    const w = document.createElement('div'); w.className = 'rswipe lswp'; a.before(w); w.append(a); w.insertAdjacentHTML('beforeend', sdelBtnHTML());
  });
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType !== 1) return; if (n.matches?.('.lrow[data-sdel]')) wrapRows(n.parentElement || n); else wrapRows(n); }))).observe(document.documentElement, { childList: true, subtree: true });
  let open = null, cur = null, x0 = 0, y0 = 0, dx = 0, dir = '', base = 0, moved = false;
  const rowOf = w => w.querySelector(':scope > .lrow, :scope > .sdrow');
  const set = (w, x, anim) => { const a = rowOf(w); if (!a) return; a.style.transition = anim ? 'transform .2s' : 'none'; a.style.transform = x ? `translateX(${x}px)` : ''; w.classList.toggle('open', x < 0); };
  const close = (anim = true) => { if (open) set(open, 0, anim); open = null; };
  window._sdelClose = close;
  document.addEventListener('touchstart', e => {
    const w = e.target.closest?.('.lswp');
    if (open && open !== w) close();
    if (!w || e.touches.length > 1 || e.target.closest('.rsdel')) { cur = null; return; }
    cur = w; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; dir = ''; moved = false; base = open === w ? -W : 0;
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!cur) return;
    const t = e.touches[0], mx = t.clientX - x0, my = t.clientY - y0;
    if (!dir) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; dir = Math.abs(mx) > Math.abs(my) * 1.2 ? 'h' : 'v'; }
    if (dir !== 'h') { cur = null; return; }
    moved = true; e.preventDefault();
    dx = Math.min(0, Math.max(-W - 30, base + mx)); set(cur, dx, false);
  }, { passive: false });
  document.addEventListener('touchend', () => {
    if (!cur) return;
    const w = cur; cur = null; if (!moved) return;
    if (dx < -W / 2) { set(w, -W, true); open = w; } else { set(w, 0, true); if (open === w) open = null; }
    setTimeout(() => { moved = false; }, 350);
  });
  document.addEventListener('click', async e => {
    const w = e.target.closest?.('.lswp');
    const b = e.target.closest?.('.rsdel');
    if (w && b) {
      e.preventDefault(); e.stopPropagation();
      const k = rowOf(w)?.dataset.sdel;
      if (k) await swipeDelete(k); else w.dispatchEvent(new CustomEvent('sdel', { bubbles: true }));
      close(); return;
    }
    // 剛滑過、或有一列開著時點列：只收回，不打開
    if (w && (moved || open)) { e.preventDefault(); e.stopPropagation(); moved = false; close(); }
  }, true);
})();
// 列表左滑按「刪除」：看診跳出勾選面板（看診紀錄、報告、體重、體溫、血壓），其他的問一次最後確認；刪完重畫這一頁、停在原本的位置
async function swipeDelete(k) {
  const [t, id] = [k.slice(0, 1), k.slice(2)];
  let done = false;
  if (t === 'r') {
    const r = await dbGet('reports', id); if (!r) return;
    if (await askConfirm(`刪除${r.kind === 'doc' ? '這份文件' : '這份報告'}？\n${TRASH_NOTE}`, { ok: '刪除', danger: true })) { await deleteReport(id); done = true; }
  } else {
    const e = await dbGet('events', id); if (!e) return;
    if (e.type === 'visit') done = (await openVisitDel(e)).any;
    else if (await askConfirm(`刪除這筆紀錄？\n${TRASH_NOTE}`, { ok: '刪除', danger: true })) { await deleteEvent(id); done = true; }
  }
  if (!done) return;
  toast(TRASH_TOAST);
  const y = scrollY; await route(); window.scrollTo(0, y);
}
// v566 篩選按鈕（.fpill）上的「全部○○」只寫「○○」（使用者：選單改成 2 個字，拿掉「全部」）；選單裡的選項文字不變
function fpillShort(root = document) {
  root.querySelectorAll('.fpill > span:first-child').forEach(sp => { const m = /^全部(\S{2,})$/.exec(sp.textContent.trim()); if (m) sp.textContent = m[1]; });
}
new MutationObserver(ms => { if (ms.some(m => m.target.nodeType === 3 ? m.target.parentElement?.closest('.fpill') : m.target.closest?.('.fpill') || [...m.addedNodes].some(n => n.nodeType === 1 && (n.matches?.('.fpill') || n.querySelector?.('.fpill'))))) fpillShort(); })
  .observe(document.documentElement, { subtree: true, childList: true, characterData: true });
const HSCROLL = '.hsw, .matrix-wrap, .breedchips, .seg, .catstrip, .chips-nav, .sheetcats, .unitseg, .chart-wrap';
// 選項按鈕一行左右滑動（v502 使用者選定 A3）：放不下時右邊漸淡＋小「›」，滑過之後左邊出現「‹」，滑到最後右邊的消失。
// 每組 .chips 外面包一層 .hsw 放箭頭；箭頭的高度、位置跟著第一個選項量，和選項上下置中、貼齊選項區的右邊。
const HSW_CHEV = r => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${r ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'}"/></svg>`;
// v530 所有可以左右滑動的一列（品種、搜尋分類、症狀分類、定期事項預設、貓咪頭像列…）都用同一套箭頭（使用者：左右滑動卻沒有 ‹ ›）
// v531 使用者：所有灰色圓角、很多選項的列都改成一行左右滑動（單位、標籤、日曆顯示、單選選項）
const HSW_SEL = '.chips, .breedchips, .chips-nav.scroll, .srchips, .symtabs, .ltabs, .calsheet .yrs, .catstrip, .sheetcats, .specchips, .tagpick, .cchips, .pills';
function hswUpd(w) {
  const g = w.querySelector(':scope > .hsg');
  if (!g || !g.getClientRects().length) return;
  const max = g.scrollWidth - g.clientWidth;
  w.classList.toggle('ov', max > 2);
  w.classList.toggle('s', g.scrollLeft > 2);
  w.classList.toggle('e', g.scrollLeft >= max - 2);
  const b = g.querySelector(':scope > .chipbtn, :scope > button, :scope > a, :scope > label, .chipbtn, button'); if (!b) return;
  const cs = getComputedStyle(g);
  const pr = parseFloat(cs.paddingRight) || 0, pl = parseFloat(cs.paddingLeft) || 0;
  g.style.setProperty('--hswr', pr + 'px'); g.style.setProperty('--hswl', pl + 'px');
  w.querySelectorAll(':scope > .hswar').forEach(a => {
    a.style.top = (b.getBoundingClientRect().top - w.getBoundingClientRect().top) + 'px'; a.style.height = b.offsetHeight + 'px';
    if (a.classList.contains('r')) a.style.right = (w.clientWidth - g.offsetLeft - g.offsetWidth + pr) + 'px';
    else a.style.left = (g.offsetLeft + pl) + 'px';
  });
}
function hswApply() {
  document.querySelectorAll(HSW_SEL.split(',').map(x => x.trim() + ':not([data-hsw])').join(',')).forEach(g => {
    if (g.closest('.pvbar') || !g.querySelector('button, a, label')) return;
    g.dataset.hsw = '1'; g.classList.add('hsg');
    let w = g.parentElement;
    if (!w.classList.contains('hsw')) { const sl = g.scrollLeft; w = document.createElement('div'); w.className = 'hsw'; g.before(w); w.append(g); if (sl) g.scrollLeft = sl; }   // v562 搬進外框會把捲動位置歸零（日期年份會先跳到 1997 再捲回來），搬完放回去
    w.querySelectorAll(':scope > .hswar').forEach(a => a.remove());
    w.insertAdjacentHTML('beforeend', `<span class="hswar l" aria-hidden="true">${HSW_CHEV(0)}</span><span class="hswar r" aria-hidden="true">${HSW_CHEV(1)}</span>`);
    g.addEventListener('scroll', () => hswUpd(w), { passive: true });
  });
  document.querySelectorAll('.hsw').forEach(w => { if (!w.querySelector(':scope > .hsg')) w.remove(); else hswUpd(w); });
}
let hswT = 0;
const hswSoon = () => { if (!hswT) hswT = requestAnimationFrame(() => { hswT = 0; hswApply(); }); };
new MutationObserver(hswSoon).observe(document.documentElement, { childList: true, subtree: true });
addEventListener('resize', hswSoon);
document.addEventListener('toggle', hswSoon, true);   // details 打開時才量得到
// 報告類型：舊資料只有 blood／pcr／urine／imaging／other，新增的類型放在後面也不影響舊資料
// num: true 的類型主要是數值項目（和血液檢查一樣先顯示數值欄、照片用血檢的辨識方式）
const REPORT_KINDS = [
  { k: 'physio', label: '理學檢查', icon: 'pulse', desc: '身體檢查、觸診、聽診' },
  { k: 'blood', label: '血液檢查', icon: 'drop', desc: 'CBC、血液生化、電解質、內分泌、心臟指標（NT-proBNP、fTnI）、SDMA、fPL、T4', num: true },
  { k: 'pcr', label: '傳染病', icon: 'virus', desc: '病原 PCR、FIV、FeLV、快篩、細菌培養' },
  { k: 'urine', label: '尿液／糞便', icon: 'tube', desc: '尿液分析、UPC、糞便寄生蟲檢查' },
  { k: 'imaging', label: '影像檢查', icon: 'lungscan', desc: 'X 光、超音波、CT、MRI、內視鏡' },
  { k: 'path', label: '病理／細胞學', icon: 'zoom', desc: '細針採樣、切片、胸腹水分析' },
  { k: 'eye', label: '眼科', icon: 'eye', desc: '淚液、眼壓、螢光染色、眼底' },
  { k: 'dental', label: '牙科', icon: 'tooth', desc: '牙周檢查、牙科 X 光' },
  { k: 'ortho', label: '骨科／神經', icon: 'bone', desc: '關節、步態、神經學檢查' },
  { k: 'gene', label: '基因檢測', icon: 'dna', desc: 'PKD、HCM、遺傳疾病基因檢測' },
  { k: 'other', label: '其他', icon: 'shapes', desc: '其他未分類檢驗報告' },
  { k: 'doc', label: '文件', icon: 'doc', desc: '收據、晶片登記、疫苗證明、保險、合約等', doc: true },   // v344 紀錄 → 文件（docs.js），不算檢查報告
];
// v542 「心臟檢驗」併入血液檢查（舊資料 kind 'heart' 讀出時當成 blood，db.js normRep）；新增病理／細胞學、眼科、牙科、骨科／神經
// v538 影像檢查報告可選的圖示（舊資料的 kicon；v542 起改用影像種類 imgType，圖示依種類名稱自動決定）
const IMG_ICONS = [{ k: 'lungscan', label: '預設' }, { k: 'imchest', label: '胸腔 X 光' }, { k: 'imecho', label: '超音波' },
  { k: 'imheart', label: '心臟超音波' }, { k: 'imheartecg', label: '心臟＋心電圖' }, { k: 'imhead', label: '頭部切面' }, { k: 'imct', label: 'CT' }, { k: 'immri', label: 'MRI' }, { k: 'imcross', label: '切面' }];
// v542 影像種類（選填欄位 imgType，可以自己打字或從下拉選）：名稱決定圖示
const IMG_TYPES = ['胸腔 X 光', '腹腔 X 光', '骨骼／脊椎 X 光', '腹腔超音波', '心臟超音波', '心電圖', 'CT', 'MRI', '內視鏡'];
const IMG_TYPE_IC = [[/心/, 'imheart'], [/超音波|echo/i, 'imecho'], [/內視鏡|胃鏡|腸鏡|氣管鏡|耳鏡|鼻鏡|膀胱鏡|腹腔鏡/, 'imendo'], [/MRI|核磁|磁振/i, 'immri'], [/\bCT\b|斷層/i, 'imct'], [/胸/, 'imchest'], [/骨|脊|關節/, 'imbone'], [/X ?光|X-?ray/i, 'imxray']];
const IMG_KICON_TYPE = { imchest: '胸腔 X 光', imecho: '腹腔超音波', imheart: '心臟超音波', imheartecg: '心臟超音波＋心電圖', imct: 'CT', immri: 'MRI' };
const imgTypeIc = t => { const m = IMG_TYPE_IC.find(([re]) => re.test(String(t || ''))); return m ? m[1] : 'lungscan'; };
const LAB_KINDS = () => REPORT_KINDS.filter(k => !k.doc);
// v235 拿掉「特殊檢驗」：SDMA、fPL、T4、庫姆氏試驗都是血液檢查。舊資料的 kind 'special' 讀出來時當成 blood（db.js normRep），資料庫裡不改，下次儲存才寫成 blood
const repKind = r => { const k = REPORT_KINDS.find(k => k.k === (r.kind || 'blood')) || REPORT_KINDS.find(k => k.k === 'blood');
  // v538 報告類型「自訂」：存成 kind 'other'＋kindName（選填，舊資料沒有），畫面上的類型名稱用自訂的
  if (k.k === 'imaging' && String(r.imgType || r.title || '').trim()) return { ...k, icon: imgTypeIc(r.imgType || r.title) };   // v568 影像種類只決定圖示，名稱是「影像檢查（種類）」（使用者要求）
  if (k.k === 'imaging' && r.kicon && IMG_ICONS.some(x => x.k === r.kicon)) return { ...k, icon: r.kicon };   // v538 影像檢查自選圖示（選填欄位 kicon，舊資料）
  return k.k === 'other' && r.kindName && String(r.kindName).trim() ? { ...k, label: String(r.kindName).trim() } : k; };
// 報告名稱：自己填的標題優先；沒填時「類型（內容）」，內容由項目自動產生、不另外存（v224）
const CHEM_G = ['腎臟', '肝膽', '蛋白質', '血糖血脂', '胰臟／肌肉'];
const repGroupName = g => CHEM_G.includes(g) ? '生化' : g === '血球' || g === '白血球比例' ? 'CBC' :   // v248 血球計數統稱 CBC
  g === '電解質／礦物質' ? '電解質' : g;
const itemGroupOf = k => (ITEMS_NOW || DEFAULT_ITEMS).find(i => i.key === k)?.group || '';
// v568 有內建項目縮寫（FIV、FeLV、FPV…）的其他項目一律顯示縮寫，和內建項目一樣（使用者回報有的英文、有的中文）
const exShort = n => { const s = String(n || '').trim(), it = (ITEMS_NOW || DEFAULT_ITEMS).find(i => i.qual && i.abbr && new RegExp('(^|[^A-Za-z])' + i.abbr.replace(/[^A-Za-z0-9]/g, '') + '($|[^A-Za-z])', 'i').test(s)); if (it) return it.abbr; const z = s.replace(/\s*[A-Za-z][\s\S]*$/, '').trim(); return z || s; };
function repContent(r) {
  const gs = [];
  Object.keys(r.values || {}).forEach(k => { if (dupBlank(r.values[k])) return; const g = repGroupName(itemGroupOf(k)); if (g && g !== '其他' && !gs.includes(g)) gs.push(g); });
  const order = GROUPS.map(repGroupName); gs.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  // v264 電解質（Na、K、Cl…）在院內報告本來就掛在生化套組底下：有其他生化項目時併進「生化」，只單驗電解質時才寫「電解質」
  if (gs.includes('生化') && gs.includes('電解質')) gs.splice(gs.indexOf('電解質'), 1);
  const vk = Object.keys(r.values || {}).filter(k => k !== 'WEIGHT' && !dupBlank(r.values[k]));
  if (vk.length && vk.length <= 3 && !(r.extras || []).length) return vk.map(k => (ITEMS_NOW || DEFAULT_ITEMS).find(i => i.key === k)?.abbr || k).join('、');   // 項目很少：直接列項目
  if (gs.length && isNumKind(r.kind)) return gs.length > 3 ? `${gs.slice(0, 2).join('、')}等 ${gs.length} 類` : gs.join('、');
  // v342 陰性陽性類：內建項目（FIV、FeLV、FPV…）和其他項目一起列
  const ns = isNumKind(r.kind) ? [] : vk.map(k => (ITEMS_NOW || DEFAULT_ITEMS).find(i => i.key === k)?.abbr || k);
  (r.extras || []).forEach(x => { const n = exShort(x.name); if (n && !ns.includes(n)) ns.push(n); });
  if (ns.length) return ns.slice(0, 3).join('、') + (ns.length > 3 ? '…' : '');
  return gs.length > 3 ? `${gs.slice(0, 2).join('、')}等 ${gs.length} 類` : gs.join('、');
}
// v483 報告名稱只放內容（例如「CBC、生化」「胸腔X光」），畫面上一律顯示「類型（名稱）」（使用者要求）。
// 舊資料存成「血液檢查（CBC、生化）」或只有類型的，讀的時候把類型去掉（資料不改，下次儲存才存成新的樣子）
function repName(r) {
  let t = String(r.title || '').trim();
  const L = repKind(r).label;
  if (t === L) t = '';
  else if (t.startsWith(L + '（') && t.endsWith('）')) t = t.slice(L.length + 1, -1).trim();
  if (!t && r.kind === 'imaging') t = imgTypeTxt(r.imgType || IMG_KICON_TYPE[r.kicon]);   // v568 影像檢查沒填名稱：名稱＝影像種類
  return t || repContent(r);
}
const imgTypeTxt = t => String(t || '').trim().replace(/（含心電圖）$/, '＋心電圖');
const repTitle = r => (n => repKind(r).label + (n ? `（${n}）` : ''))(repName(r));
// 依內容判斷報告類型（v224）：回傳 { k, why, strong }；看不出來回傳 null。strong＝很明顯，用在選錯提醒
function guessKind(r) {
  const vals = Object.keys(r.values || {}).filter(k => k !== 'WEIGHT' && !dupBlank(r.values[k]));
  const items = ITEMS_NOW || DEFAULT_ITEMS, it = k => items.find(i => i.key === k);
  const num = vals.filter(k => it(k) ? !it(k).qual : !isQualText(r.values[k]));   // v606 心臟指標寫 Normal／Abnormal 也是血液檢查；v608 所有內建的數值項目（SNAP fPL 寫 Normal 也是）都算血液檢查，只有陰性／陽性項目（FIV、FeLV…）算傳染病
  const exAll = (r.extras || []).filter(x => String(x.name || '').trim()), ex = exAll.filter(x => !exIsBlood(x.name));   // v608 庫姆氏、proBNP、fPL 這些寫在其他項目裡也是血液檢查
  const qual = ex.filter(x => isQualText(x.result) || /陰性|陽性|negative|positive|detected|reactive/i.test(x.result || '')).length + (vals.length - num.length);
  const exTxt = ex.map(x => x.name).join(' ');
  const grp = new Set(num.map(k => it(k)?.group));
  if (/基因|遺傳|HCM|PKD|MYBPC|DNA|GENE/i.test(exTxt)) return { k: 'gene', why: '有基因檢測項目', strong: num.length === 0 };
  if (/尿(?!素)|糞|USG|比重|寄生蟲/.test(exTxt) && num.length < 3) return { k: 'urine', why: '有尿液或糞便項目', strong: false };   // v608 放在傳染病前面：尿蛋白、尿糖寫陰性也是尿液檢查
  if ((qual || ex.length) && num.length < 3) return { k: 'pcr', why: `${ex.length || qual} 項病原或陰性陽性結果，沒有血球數值`, strong: num.length === 0 && (qual >= 2 || ex.length >= 2) };
  if (num.length && num.every(k => URINE_KEYS.includes(it(k)?.key))) return { k: 'urine', why: '尿液數值（尿比重、尿液 pH、UPC）', strong: false };
  if (num.length || exAll.length > ex.length) return { k: 'blood', why: `${num.length + exAll.length - ex.length} 項血球、生化數值`, strong: num.length >= 8 };
  return null;
}
// v345 一份報告可以有附加類型（選填欄位 extraKinds）：主類型 kind 決定名稱、圖示與詳情怎麼排，附加類型只用來標示與篩選
const kindsOf = r => { const m = (r && r.kind) || 'blood'; return [m, ...((r && r.extraKinds) || []).filter((k, i, a) => k !== m && a.indexOf(k) === i && REPORT_KINDS.some(x => x.k === k && !x.doc))]; };
const kindsTxt = r => kindsOf(r).slice(1).map(k => '＋' + repKind({ kind: k }).label).join('');
// 內容裡有哪些類型，依在報告上先出現的順序（報告原本的項目順序 rows ＞ 數值項目 ＞ 其他項目）
// v608 其他項目裡屬於血液檢查的（寫陰性／正常也不算傳染病）：庫姆氏試驗、心臟指標、胰臟、SAA、SDMA、甲狀腺、血型、比值、網織球、滲透壓
const BLOOD_EX = /COOMBS|庫姆|PRO-?BNP|FBNP|心臟病指標|利鈉|\bTNI\b|旋轉蛋白|\bFPL\b|胰臟炎|胰臟特異|\bSAA\b|澱粉樣|SDMA|\bT4\b|甲狀腺|血型|BLOOD\s*TYP|BUN\/CRE|尿素氮\/|%?RETIC|網織|OSM/i;
const exIsBlood = n => BLOOD_EX.test(String(n || '')) && !KIND_KW.some(([, re]) => re.test(String(n || '')));
const KIND_KW = [['gene', /基因|遺傳|HCM|PKD|MYBPC|DNA|GENE/i], ['path', /細胞學|病理|切片|細針|FNA|組織學|李凡他|RIVALTA|積液分析|胸腹水分析/i]   /* v608 李凡他試驗是胸腹水檢查，不是病原 */, ['eye', /眼壓|淚液|STT|螢光染色|眼底|裂隙燈/i], ['dental', /牙周|牙齒|齒吸收|牙結石/], ['physio', /理學|身體檢查|聽診|觸診/i],
  ['imaging', /X光|X-?RAY|超音波|ECHO|電腦斷層|\bCT\b|MRI|影像|心電圖|ECG|EKG/i], ['urine', /尿(?!素)|糞|USG|比重|寄生蟲/]];   // v606「尿素氮」（BUN）是血液生化，不是尿液
function guessKinds(r) {
  const items = ITEMS_NOW || DEFAULT_ITEMS, it = k => items.find(i => i.key === k);
  const seq = [], cnt = {}, seen = new Set();
  const push = k => { if (!k) return; cnt[k] = (cnt[k] || 0) + 1; if (!seq.includes(k)) seq.push(k); };
  const valKind = k => {
    if (seen.has(k)) return null; seen.add(k);
    const v = r.values?.[k]; if (k === 'WEIGHT' || v == null || dupBlank(v)) return null;
    const i = it(k);
    if (i && !i.qual) return URINE_KEYS.includes(k) ? 'urine' : 'blood';   // v608 內建的數值項目（含 SNAP fPL 寫 Normal）一律照項目本身，不看寫的是不是文字
    if (['PROBNP', 'FTNI'].includes(k) || i?.group === '心臟') return 'blood';   // v606 心臟指標（含 Normal／Abnormal、快篩陰性）一律算血液檢查，不算傳染病（使用者：不要亂分類）
    if (URINE_KEYS.includes(k)) return 'urine';
    return i?.qual || isQualText(v) ? 'pcr' : 'blood';
  };
  const exKind = x => {
    const n = String(x?.name || '').trim(); if (!n) return null;
    const kw = KIND_KW.find(([, re]) => re.test(n)); if (kw) return kw[0];
    if (/^(潛血|隱血|尿|酮體|亞硝酸)/.test(n)) return 'urine';   // v621 尿液試紙（+、2+）不算傳染病
    if (exIsBlood(n)) return 'blood';   // v608
    const res = String(x.result || '');
    if (isQualText(res) || /陰性|陽性|negative|positive|detected|reactive/i.test(res)) return 'pcr';
    return numOf(res) != null ? 'blood' : null;
  };
  (r._exk || []).forEach(k => seen.add(k));   // 讀出時從其他項目搬進內建項目的（db.js normRep）照原本其他項目的位置算
  (r.rows || []).forEach(x => { if (x && x.k && !String(x.k).startsWith('x:')) push(valKind(x.k)); });
  Object.keys(r.values || {}).forEach(k => push(valKind(k)));
  (r._ex0 || r.extras || []).forEach(x => push(exKind(x)));
  return seq.filter(k => !(k === 'blood' && cnt.blood < 2 && seq.length > 1));   // 混進一兩個讀錯的數字不算血液檢查
}
// 自動判斷：內容有兩種以上時，報告上先出現的當主類型、其他當附加類型
function autoKinds(r) {
  const l = guessKinds(r);
  if (l.length >= 2) return { main: l[0], extra: l.slice(1), why: '報告同時有' + l.map(k => repKind({ kind: k }).label).join('、') };
  if (l.length === 1 && !['blood', 'pcr'].includes(l[0])) return { main: l[0], extra: [], why: '有' + repKind({ kind: l[0] }).label + '項目' };   // v608 尿液、糞便、病理、眼科、牙科、基因只有一種時直接用（原本尿蛋白寫陰性會被當成傳染病）
  const g = guessKind(r);
  return g ? { main: g.k, extra: [], why: g.why } : null;
}
// 選的類型和內容很明顯對不上（數值類 ↔ 陰性陽性類）：回傳建議的類型。附加類型已經有、或使用者說過要維持（kindAck）就不再提醒
function kindMismatch(r) {
  const g = guessKind(r), k = r.kind || 'blood';
  if (!g || !g.strong || kindsOf(r).includes(g.k) || r.kindAck === g.k) return null;
  if (g.k === 'pcr' && isNumKind(k)) return g;
  if (g.k === 'blood' && ['pcr', 'gene', 'imaging', 'physio', 'path', 'eye', 'dental', 'ortho'].includes(k)) return g;
  if (g.k === 'gene' && k !== 'gene' && k !== 'other') return g;
  return null;
}
// 存檔前問：改成建議的類型／兩個都要（加為附加類型）／維持原本的（之後不再提醒）。按取消回傳 false＝不要存
async function askKindFix(r) {
  const g = kindMismatch(r); if (!g) return true;
  const a = repKind({ kind: g.k }).label, b = repKind(r).label;
  const c = await askChoice('報告類型', `內容看起來像「${a}」（${g.why}）`, [{ k: 'main', label: `改成${a}`, cls: 'primary' }, { k: 'add', label: `${b}＋${a}`, sub: `主類型${b}，加上${a}` }, { k: 'keep', label: `維持${b}`, sub: '之後不再提醒' }]);
  if (!c) return false;
  if (c === 'main') { r.kind = g.k; r.extraKinds = (r.extraKinds || []).filter(k => k !== g.k); }
  else if (c === 'add') r.extraKinds = [...(r.extraKinds || []), g.k];
  else r.kindAck = g.k;
  if (r.extraKinds) { r.extraKinds = kindsOf(r).slice(1); if (!r.extraKinds.length) delete r.extraKinds; }
  return true;
}
const isBloodReport = r => (r.kind || 'blood') === 'blood';
const isNumKind = k => !!REPORT_KINDS.find(x => x.k === (k || 'blood'))?.num;
// 參考範圍：報告上有就用報告的；報告沒存範圍（或上下限都空白）時，用這個項目的預設範圍（設定頁可改）。
// 單位和平常不同（例如 mmol/L）時不套預設，避免用錯單位判斷。
let ITEMS_NOW = null;   // getItems() 讀到的最新項目（含使用者改過的範圍）
const hasRng = g => Array.isArray(g) && (g[0] != null || g[1] != null);
function defRngOf(r, k) {
  const it = (ITEMS_NOW || DEFAULT_ITEMS).find(i => i.key === k);
  if (!it || it.qual || (it.lo == null && it.hi == null)) return null;
  if (r.units?.[k] && unitDiffers(r.units[k], it.unit)) return null;
  return [it.lo ?? null, it.hi ?? null];
}
const rngOf = (r, k) => hasRng(r?.ranges?.[k]) ? r.ranges[k] : defRngOf(r || {}, k);
const rngIsDef = (r, k) => !hasRng(r?.ranges?.[k]) && !!defRngOf(r || {}, k);
const abnormalKeys = r => Object.keys(r.values || {}).filter(k => flagOf(r.values[k], rngOf(r, k)))
  .concat((r.extras || []).filter(x => flagOf(x.result)).map(x => 'x:' + x.name));
const hasData = r => Object.keys(r.values || {}).length + (r.extras || []).length > 0;
// 報告摘要：異常幾項／全部正常／有幾項無法判定／僅存檔
function reportSummary(r) {
  const n = abnormalKeys(r).length;
  if (n) return { cls: 'bad', txt: `${n} 項異常` };
  if (!hasData(r)) return { cls: 'muted', txt: '僅存檔' };
  const sts = Object.keys(r.values || {}).map(k => statusOf(r.values[k], rngOf(r, k))).concat((r.extras || []).map(x => statusOf(x.result))).filter(Boolean);
  const unk = sts.filter(s => s === 'X' || s === 'U').length;
  if (!unk) return { cls: 'ok', txt: Object.values(r.values || {}).filter(v => !dupBlank(v)).every(v => qualOf(v) === 'neg') && (r.extras || []).every(x => qualOf(x.result) === 'neg') ? '均為陰性' : '全部正常' };
  return { cls: 'muted', txt: '未見異常' };   // v276 報告上沒寫範圍的項目（比例、計算值）照報告顯示，不再列「幾項未判定」
}
const badgeHTML = r => { const s = reportSummary(r); return `<span class="badge ${s.cls}">${s.txt}</span>`; };
// v433 詳情頁與「同一天的…」列：判定接在日期後面的彩色文字（不用色塊）
const flagHTML = r => { const s = reportSummary(r); return s.txt ? `<span class="rflag ${s.cls}">${s.txt}</span>` : ''; };
// 換頁；網址和現在一樣時 hashchange 不會觸發，要自己重畫（否則畫面會卡在舊內容）
function goReplace(url) {
  if (location.hash === url) route(); else navReplace(url);
}
/* v322 記住目前在瀏覽紀錄的第幾層（history.state.d，分頁的最上層＝0）：取代網址一律用 navReplace（不算新的一層），
   切換底部分頁時先退回最上層再取代，邊緣滑動返回就不會跨到別的分頁 */
let _histD = 0;
function navReplace(u) {
  // v463 編輯模式中換月份、篩選、分頁等（同一種頁面）保留編輯模式
  // v483 只在真的是編輯模式（畫面有 emode）時才保留：報告的編輯也用 edit=1，原本按取消、儲存、返回都被加回 edit=1，停在原地
  if (!window._emExit && document.body.classList.contains('emode') && typeof emOn === 'function' && emOn() && emPage(u) && emPage(u) === emPage()) u = emAdd(u);
  if (location.hash !== u && !(u === "#/" && !location.hash)) window._repl = true;
  if (window._rendered !== (location.hash || '#/')) window._redirFrom = location.hash || '#/';   // v482 這頁還沒畫出來就轉走＝轉址頁
  location.replace(u); }
try { if (history.state && typeof history.state.d === 'number') _histD = history.state.d; else history.replaceState({ ...(history.state || {}), d: 0 }, ''); } catch {}
// 舊的貓咪分頁網址轉到新位置（v86）：報告／圖表／體重 → 紀錄，日曆 → 日曆，總覽 → 貓咪頁
function catURL(id, params = {}) {
  const { tab, ...rest } = params;
  const q = new URLSearchParams();
  const put = o => Object.entries(o).forEach(([k, v]) => { if (v != null && v !== '') q.set(k, v); });
  if (['reports', 'charts', 'weight'].includes(tab)) { put({ sec: tab, cat: id }); put(rest); return `#/rec?${q}`; }
  if (tab === 'calendar') { put({ cat: id }); put(rest); return `#/cal?${q}`; }
  put(rest);
  return `#/cat/${id}${String(q) ? '?' + q : ''}`;
}
function seg(options, cur, hrefOf) {
  return `<nav class="seg segc">${options.map(([k, l]) => `<a href="${hrefOf(k)}" class="${k === cur ? 'on' : ''}">${l}</a>`).join('')}</nav>`;
}
async function shareOrDownload(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: file.name }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }   // v621 按取消：回傳 false（備份不能當成已備份）
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return true;
}
const icsEsc = s => String(s || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
// items: [{ uid, title, date, desc, alarmDays }]
function downloadICSList(items, filename = 'reminders.ics') {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const ev = items.map(x => {
    const d = x.date.replace(/-/g, ''), end = addDays(x.date, 1).replace(/-/g, '');
    return ['BEGIN:VEVENT', `UID:${x.uid}@catlab`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${icsEsc(x.title)}`, `DESCRIPTION:${icsEsc(x.desc || brandName() + '提醒')}`,
      ...(x.alarms || [`-P${x.alarmDays ?? 1}D`]).flatMap(tr => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(x.title)}`, `TRIGGER:${tr}`, 'END:VALARM']),
      'END:VEVENT'].join('\r\n');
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
    if (due && due >= t) out.push({ uid: `due-${c.id}-${due}`, title: `${c.name} 血檢`, date: due, alarmDays: 3 });
    const ck = checkupDue(c, ctx.events);   // v339 定期健康檢查、自訂提醒
    if (ck && ck >= t) out.push({ uid: `ck-${c.id}-${ck}`, title: `${c.name} 健康檢查`, date: ck, alarmDays: 3 });
    remsOf(c).forEach(r => out.push({ uid: `rem-${r.id}-${r.date}`, title: `${c.name} ${r.name}`, date: r.date < t ? t : r.date, desc: r.note || '在 App 按「已完成」記錄實際日期。', alarms: ['-PT15H', 'PT9H'] }));
    // 疫苗／驅蟲：前一天和當天早上 9 點各提醒一次；已過期的放在今天
    vaxDue(ctx.events).forEach(x => out.push({ uid: `vax-${x.e.id}-${x.date}`, title: `${c.name} ${x.label}`, date: x.date < t ? t : x.date,
      desc: '在 App 按「已完成」記錄實際日期。間隔請以獸醫建議為準。', alarms: ['-PT15H', 'PT9H'] }));
  }
  for (const s of await dbAll('supplies')) {
    if (typeof isDone === 'function' && isDone(s)) continue;
    if (s.expiry && s.expiry >= t) out.push({ uid: `exp-${s.id}-${s.expiry}`, title: `${s.name} 到期`, date: s.expiry, alarmDays: 7 });
    const nx = nextCycle(s);
    if (nx) out.push({ uid: `cyc-${s.id}-${nx}`, title: `${s.name}`, date: nx < t ? t : nx, alarmDays: 1 });
    { const d = typeof openDue === 'function' ? openDue(s) : s.openedAt && s.openDays ? addDays(s.openedAt, +s.openDays) : ''; if (d && d >= t) out.push({ uid: `open-${s.id}-${d}`, title: `${s.name} 開封期限`, date: d, alarmDays: 1 }); }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
async function attentionCount() {
  const al = await supplyAlerts();
  let n = al.bad.length + al.warn.length;
  for (const c of await dbAll('cats')) {
    const ctx = await loadCat(c.id), d = nextDue(ctx);
    if (d && daysBetween(today(), d) <= 7) n++;
    const ck = checkupDue(c, ctx.events); if (ck && daysBetween(today(), ck) <= 7) n++;
    n += remsOf(c).filter(r => daysBetween(today(), r.date) <= 3).length;
    n += vaxDue(ctx.events).filter(x => daysBetween(today(), x.date) <= 3).length;   // 疫苗／驅蟲：3 天內到期或已過期
  }
  return n;
}
async function updateBadge() {
  if (!('setAppBadge' in navigator) || !window.Notification || Notification.permission !== 'granted') return;
  if ((await dbGet('kv', 'badgeOn').catch(() => null)) === false) return navigator.clearAppBadge();   // 設定頁關掉了
  const n = await attentionCount();
  if (n) navigator.setAppBadge(n); else navigator.clearAppBadge();
}

/* ---------- 疫苗／驅蟲：項目、下次日期、每日提醒 ---------- */
// months＝常見間隔，只用來先帶入「下次日期」，一律以獸醫建議為準（可以改）
const VAX_ITEMS = [
  { k: 'fvrcp', label: '三合一疫苗', months: 12, ty: 'vaccine' },
  { k: 'rabies', label: '狂犬病疫苗', months: 12, ty: 'vaccine' },
  // 點藥（v223）：依防治範圍分三種，名稱簡短（日曆、提醒用），選單另有說明
  { k: 'dewormOut', label: '體外驅蟲', desc: '跳蚤、壁蝨', months: 1, ty: 'deworm' },
  { k: 'dewormIn', label: '體內驅蟲', desc: '腸道寄生蟲', months: 3, ty: 'deworm' },
  { k: 'dewormAll', label: '體內外驅蟲', desc: '體內＋體外，部分產品含心絲蟲預防', months: 1, ty: 'deworm' },
  { k: 'other', label: '其他', months: 0 },
];
const DW_ROUTES = ['點在皮膚上', '口服', '注射'];   // 點藥的方式（選填，v223）
const isVaxType = t => t === 'vaccine' || t === 'deworm';
const vaxItemsOf = ty => VAX_ITEMS.filter(v => !v.ty || v.ty === ty);
const vaxItem = k => VAX_ITEMS.find(v => v.k === k) || null;
const vaxLabel = e => (e.vaxItem && e.vaxItem !== 'other' && vaxItem(e.vaxItem)?.label) || e.title || (e.type === 'deworm' ? '點藥' : '疫苗');
// 同一隻貓、同一個項目只看最新一筆；最新一筆有「下次日期」就是待辦。記錄新的一筆＝完成
function vaxDue(events) {
  const latest = {};
  for (const e of events) {
    if (!isVaxType(e.type) || !e.vaxItem) continue;
    const g = e.vaxItem === 'other' ? e.type + ':other:' + (e.title || '') : e.vaxItem, cur = latest[g];
    if (!cur || e.date > cur.date || (e.date === cur.date && (e.time || '') >= (cur.time || ''))) latest[g] = e;
  }
  return Object.values(latest).filter(e => e.nextDate).map(e => ({ e, label: vaxLabel(e), date: e.nextDate }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
function vaxDueTxt(d) { const n = daysBetween(today(), d); return n > 0 ? `剩餘 ${n} 天` : n === 0 ? '今天' : `超過 ${-n} 天`; }   // v486 全 app 一律「剩 N 天／今天／超過 N 天」；v493 改成「剩餘 N 天」（使用者要求）
// 「已完成」：開新增紀錄，帶入同一個項目，日期預設今天（可改成實際完成的日期）
const vaxDoneURL = (catId, e) => `#/event/new?cat=${catId}&type=${e.type === 'deworm' ? 'deworm' : 'vaccine'}&item=${e.vaxItem}&done=1${e.vaxItem === 'other' && e.title ? '&title=' + encodeURIComponent(e.title) : ''}`;
async function vaxStopRemind(e) {
  const cur = await dbGet('events', e.id);
  if (cur) { if (cur.type === 'visit') Reflect.deleteProperty(cur, 'nextVisit'); else cur.nextDate = ''; await dbPut('events', cur); }
}
// 所有貓咪今天到期或已過期的項目
async function vaxOverdue() {
  const out = [], t = today();
  for (const c of await dbAll('cats')) {
    const evs = await dbByIdx('events', 'catId', c.id);
    vaxDue(evs).filter(x => x.date <= t).forEach(x => out.push({ ...x, cat: c }));
    visitDue(evs).filter(x => x.date <= t).forEach(x => out.push({ ...x, cat: c, visit: true }));   // v621 下次回診到了也要提醒（原本漏掉）
    remsOf(c).filter(r => r.date <= t).forEach(r => out.push({ rem: r, label: r.name, date: r.date, cat: c }));   // v339 自訂提醒
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/* ---------- v339 定期健康檢查與自訂提醒（都存在貓咪資料：checkupMonths；reminders [{ id, name, date, every, unit, note, last }]） ---------- */
// 定期健康檢查：最近一筆事由有「健康檢查」的看診＋間隔；記一筆健康檢查的看診＝完成
const isCheckup = e => e.type === 'visit' && /健康檢查/.test(e.title || '');
function checkupDue(cat, events) {
  if (!cat || !(+cat.checkupMonths > 0)) return null;
  const last = events.filter(e => e.catId === cat.id && isCheckup(e)).sort((a, b) => a.date.localeCompare(b.date)).pop();
  return last ? addMonths(last.date, +cat.checkupMonths) : null;
}
const checkupURL = catId => `#/event/new?cat=${catId}&type=visit&reason=${encodeURIComponent('健康檢查')}`;
const CHECKUP_OPTS = [['', '不提醒'], ['6', '每 6 個月'], ['12', '每年'], ['24', '每 2 年']];
const checkupTxt = m => (CHECKUP_OPTS.find(o => o[0] === String(m || '')) || [, `每 ${m} 個月`])[1];
// 自訂提醒：名稱、日期、重複（不重複／每 N 天、週、個月、年）；已完成時有重複就從完成那天算下次，不重複就移除
const REM_UNITS = [['d', '天'], ['w', '週'], ['m', '個月'], ['y', '年']];
const remsOf = cat => (cat && Array.isArray(cat.reminders) ? cat.reminders : []).filter(r => r && r.id && r.name && r.date);
const remEveryTxt = r => +r.every > 0 ? `每 ${r.every} ${(REM_UNITS.find(u => u[0] === r.unit) || REM_UNITS[0])[1]}` : '不重複';
function remNext(r, from) { const n = +r.every; if (!(n > 0)) return ''; return r.unit === 'm' ? addMonths(from, n) : r.unit === 'y' ? addMonths(from, n * 12) : addDays(from, r.unit === 'w' ? n * 7 : n); }
async function saveRems(catId, fn) {
  const c = await dbGet('cats', catId); if (!c) return null;
  const l = fn(remsOf(c)); if (l.length) c.reminders = l; else Reflect.deleteProperty(c, 'reminders');
  await dbPut('cats', c); updateBadge(); return c;
}
function remSheet(html, onSubmit, onClick) {
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<form class="sheet" role="dialog">${html}</form>`;
  document.body.appendChild(ov); document.body.classList.add('noscroll');
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); document.body.classList.remove('noscroll'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', ev => { if (ev.target === ov || ev.target.closest('[data-x=cancel]')) return close(); onClick && onClick(ev, close, ov); });
  $('form', ov).onsubmit = ev => { ev.preventDefault(); onSubmit($('form', ov), close, ov); };
  return ov;
}
// 新增／編輯自訂提醒
function openRemSheet(catId, rem, after) {
  const r = rem || { id: 'r' + uid(), name: '', date: addDays(today(), 7), every: 0, unit: 'm', note: '' };
  const ev = +r.every > 0 ? String(r.every) : '0';
  const ov = remSheet(`<div class="grab"></div><h2 style="margin:0 0 10px">${rem ? '編輯提醒' : '新增提醒'}</h2>
    <label class="field"><span>名​稱</span><input name="rem_nm" data-hist="remName" required maxlength="30" value="${esc(r.name)}" placeholder="例如：心臟超音波追蹤、換項圈" autocomplete="off"></label>
    <label class="field"><span>日期</span><input type="date" name="date" required value="${esc(r.date)}"></label>
    <div class="field"><span>重複</span><div class="remrep"><select name="every" aria-label="重複">${['0', ...Array.from({ length: 12 }, (_, i) => String(i + 1))].map(v => `<option value="${v}" ${v === ev ? 'selected' : ''}>${v === '0' ? '不重複' : '每 ' + v}</option>`).join('')}</select>
      <select name="unit" ${ev === '0' ? 'disabled' : ''}>${REM_UNITS.map(([k, l]) => `<option value="${k}" ${k === (r.unit || 'm') ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
    <label class="field"><span>備註</span><textarea name="note" class="autogrow note1" rows="1">${esc(r.note || '')}</textarea></label>
    ${rem ? delBtnHTML('刪除這個提醒', 'data-x="del"') : ''}
    ${cbarHTML('儲存', { cx: 'data-x="cancel"' })}`,
  async (f, close) => {
    const g = k => f.elements.namedItem(k).value.trim();
    const n = { ...r, name: g('rem_nm'), date: g('date'), every: +g('every') || 0, unit: g('unit') || 'm', note: g('note') };
    if (!n.name || !n.date) return toast('請填名稱與日期');
    if (!n.every) Reflect.deleteProperty(n, 'unit');
    if (!n.note) Reflect.deleteProperty(n, 'note');
    await saveRems(catId, l => rem ? l.map(x => x.id === r.id ? n : x) : [...l, n]);
    close(); toast('已儲存'); after && after();
  },
  async (e, close) => {
    if (e.target.closest('[data-x=del]') && await askConfirm(`刪除提醒「${r.name}」？`, { ok: '刪除', danger: true })) {
      await saveRems(catId, l => l.filter(x => x.id !== r.id)); close(); toast('已刪除'); after && after();
    }
  });
  const ev0 = ov.querySelector('[name=every]');
  ev0.onchange = () => { ov.querySelector('[name=unit]').disabled = ev0.value === '0'; };
}
// 已完成：選實際完成的日期
function openRemDone(catId, r, after) {
  const ov = remSheet(`<div class="grab"></div><h2 style="margin:0 0 6px">已完成</h2><p class="muted" style="margin:0 0 10px">${esc(r.name)}</p>
    <label class="field"><span>完成日期</span><input type="date" name="date" required value="${today()}" max="${today()}"></label>
    <div class="muted small" id="remnx"></div>
    ${cbarHTML('已完成', { cx: 'data-x="cancel"' })}`,
  async (f, close) => {
    const d = f.elements.namedItem('date').value || today(), nx = remNext(r, d);
    await saveRems(catId, l => nx ? l.map(x => x.id === r.id ? { ...x, date: nx, last: d } : x) : l.filter(x => x.id !== r.id));
    close(); toast(nx ? `已完成，下次 ${fmtDate(nx)}` : '已完成'); after && after();
  });
  const di = ov.querySelector('[name=date]'), out = $('#remnx', ov);
  const upd = () => { const nx = remNext(r, di.value || today()); out.textContent = nx ? `下次：${fmtDate(nx)}（${remEveryTxt(r)}）` : '這個提醒不重複，完成後會移除'; };
  di.addEventListener('change', upd); di.addEventListener('input', upd); upd();
}
// 新增提醒：自訂、疫苗、點藥、回診、定期健康檢查
function openRemAdd(catId, after) {
  const opt = (k, icon, t, s) => `<button type="button" class="setrow" data-k="${k}"><span class="seti">${icOf(icon)}</span><span class="settx"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span>${ic('chevr', 'ic-s chevr')}</button>`;
  remSheet(`<div class="grab"></div><h2 style="margin:0 0 10px">新增提醒</h2>
    <div class="setlist">${opt('rem', 'bell', '自訂提醒', '')}${opt('vaccine', evType('vaccine').icon, '疫苗', '')}${opt('deworm', evType('deworm').icon, '點藥', '')}${opt('visit', 'hospital', '回診', '')}${opt('checkup', 'stetho', '定期健康檢查', '')}</div>
    ${cbarHTML(null, { cx: 'data-x="cancel"' })}`, () => {},
  (ev, close) => {
    const k = ev.target.closest('[data-k]')?.dataset.k; if (!k) return;
    close();
    if (k === 'rem') return setTimeout(() => openRemSheet(catId, null, after), 230);
    if (k === 'checkup') return setTimeout(() => openCheckupSheet(catId, after), 230);
    location.hash = `#/event/new?cat=${catId}&type=${k}`;
  });
}
async function openCheckupSheet(catId, after) {
  const c = await dbGet('cats', catId); if (!c) return;
  remSheet(`<div class="grab"></div><h2 style="margin:0 0 10px">定期健康檢查</h2>
    <label class="field"><span>間隔</span><select name="cm">${CHECKUP_OPTS.map(([v, l]) => `<option value="${v}" ${String(c.checkupMonths || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${cbarHTML('儲存', { cx: 'data-x="cancel"' })}`,
  async (f, close) => { const c2 = await dbGet('cats', catId); if (!c2) return; c2.checkupMonths = f.elements.namedItem('cm').value; await dbPut('cats', c2); updateBadge(); close(); toast('已儲存'); after && after(); });
}
// 自訂提醒的「已完成」「編輯」按鈕：總覽、日曆、提醒頁共用
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-remdone],[data-remedit]');
  if (!b) return;
  ev.preventDefault();
  const [cid, rid] = (b.dataset.remdone || b.dataset.remedit).split('|');
  const r = remsOf(await dbGet('cats', cid)).find(x => x.id === rid);
  if (!r) return;
  const after = () => goReplace(location.hash);
  if (b.dataset.remdone) openRemDone(cid, r, after); else openRemSheet(cid, r, after);
});
// 每天第一次打開 app 時跳出一次，直到記錄完成或選「不再提醒」
/* v217 正在進行、不能被更新或提醒打斷的工作（匯入醫院 PDF、刪除重複、清除資料…）；辨識（reportBusy）、Dropbox 備份還原（_dbxBusy）另有旗標 */
const appTasks = new Set();
async function withTask(label, fn) { appTasks.add(label); try { return await fn(); } finally { appTasks.delete(label); } }
function busyWhy() {
  if (window.reportBusy) return '正在辨識報告，完成後再更新。';
  if (typeof _dbxBusy !== 'undefined' && _dbxBusy) return '正在備份或還原資料，完成後再更新。';
  if (appTasks.size) return `正在${[...appTasks][0]}，完成後再更新。`;
  return '';
}
// 一般表單（事件、物品、貓咪資料…）有改過還沒儲存：更新前要先問（新增報告另有草稿，不算）
window._formDirty = false;
document.addEventListener('input', e => {
  if (!e.target.closest) return;
  if (e.target.closest('form#f:not(.rform)')) window._formDirty = true;
  // v593 面板（<form class="sheet">）打過字：記住是哪個面板，面板關掉就不算（原本選擇器 .sheet form 對不到，更新時不會先問）
  const sh = e.target.closest('form.sheet, .sheet form'); if (sh) window._sheetDirty = sh;
}, true);
const formDirtyNow = () => !!(window._formDirty || (window._sheetDirty && window._sheetDirty.isConnected));
let _vaxPopRun = false;
async function vaxDailyPopup(force = false) {
  if (!force && !popupOn()) return;
  if (_vaxPopRun || $('.sheet-ov') || document.body.classList.contains('formmode') || window.reportBusy || busyWhy() || /^#\/(restore|import|dups)/.test(location.hash)) return;
  _vaxPopRun = true;
  try { await vaxDailyPopup1(force); } finally { _vaxPopRun = false; }
}
async function vaxDailyPopup1(force) {
  const t = today();
  if (!force && (await dbGet('kv', 'vaxShown').catch(() => null)) === t) return;
  const list = await vaxOverdue();
  if (!list.length) return;
  await tx('kv', 'readwrite', s => s.objectStore('kv').put(t, 'vaxShown'), { quiet: true });
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  const rows = () => list.map((x, i) => `<div class="vaxrow" data-i="${i}">${avatarHTML(x.cat, 40)}
      <div class="vx-main"><b>${esc(x.cat.name)} · ${esc(x.label)}</b>${x.rem ? '<span class="muted small">自訂提醒</span>' : ''}<span class="${x.date < t ? 'flag-H' : ''}">預定 ${fmtDate(x.date)}，${vaxDueTxt(x.date)}</span>
        <button type="button" class="linkbtn small" data-a="stop">不再提醒</button></div>
      <button type="button" class="btn primary sm" data-a="done">已完成</button></div>`).join('');
  ov.innerHTML = `<div class="sheet" role="dialog" aria-label="到期提醒">
    <div class="grab"></div>
    <h2 style="margin:0 0 4px">${ic('bell', 'ic-s')} 到期提醒</h2>
    <div class="vaxlist">${rows()}</div>
    <div class="btnrow"><button type="button" class="btn" data-a="later">稍後提醒</button></div></div>`;
  document.body.appendChild(ov);
  document.body.classList.add('noscroll');
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); document.body.classList.remove('noscroll'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', async ev => {
    const a = ev.target.closest('[data-a]')?.dataset.a, x = list[+ev.target.closest('[data-i]')?.dataset.i];
    if (ev.target === ov || a === 'later') return close();
    if (a === 'done' && x) { close(); if (x.rem) return setTimeout(() => openRemDone(x.cat.id, x.rem, () => route()), 230); location.hash = x.visit ? visitDoneURL(x.e) : vaxDoneURL(x.cat.id, x.e); }
    if (a === 'stop' && x && await askConfirm(x.rem ? `刪除自訂提醒「${x.cat.name} · ${x.label}」？` : `「${x.cat.name} · ${x.label}」不再提醒？\n（之後記錄新的一筆並填下次日期，就會重新提醒）`, x.rem ? { ok: '刪除', danger: true } : { ok: '不再提醒' })) {
      if (x.rem) await saveRems(x.cat.id, l => l.filter(r => r.id !== x.rem.id)); else await vaxStopRemind(x.e);
      list.splice(list.indexOf(x), 1);
      if (!list.length) { close(); toast('已關閉提醒'); route(); } else $('.vaxlist', ov).innerHTML = rows();
    }
  });
}

/* ---------- 單隻貓的資料 ---------- */
async function loadCat(id) {
  const [cat, reports, events, items] = await Promise.all([
    dbGet('cats', id), dbByIdx('reports', 'catId', id), dbAll('events').then(l => l.filter(e => e.catId === id || e.shared)), getItems()]);
  if (!cat) return null;
  reports.sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.createdAt || '').localeCompare(b.createdAt || ''));
  events.sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));   // v588 同一天依時間
  // v344 文件（kind 'doc'）不算檢查報告：報告列表、圖表、歷次比較、日曆、總覽都不含
  return { cat, reports: reports.filter(r => r.kind !== 'doc'), docs: reports.filter(r => r.kind === 'doc'), events, items };
}
const itemByKey = (ctx, k) => k === 'WEIGHT' ? WEIGHT_ITEM : ctx.items.find(i => i.key === k);
// 舊資料把 UPC 記在「其他項目」（名稱 UPC、UP/C、尿蛋白／肌酸酐比…）時，趨勢圖也讀得到
const EX_KEY = { UPC: /^\s*(UPC|UPCR|U-?P\/C|UP\/UC|尿蛋白\s*[\/／]?\s*肌酸酐)/i };
function exVal(r, key) {
  const re = EX_KEY[key]; if (!re || !r.extras) return undefined;
  const x = r.extras.find(x => re.test(x.name || '') && numOf(x.result) != null);
  return x ? String(x.result).trim() : undefined;
}
function seriesOf(ctx, key, from) {
  let pts = key === 'WEIGHT'
    ? ctx.events.filter(e => e.type === 'weight' && numOf(e.value) != null).map(e => ({ date: e.date, raw: String(e.value), num: numOf(e.value), range: null }))
    : ctx.reports.filter(r => !otherUnit(r, ctx.items.find(i => i.key === key)))   // 單位不同的不放進同一條趨勢線
      .map(r => { const raw = r.values?.[key] ?? exVal(r, key); return { date: r.date, raw, num: numOf(raw), range: rngOf(r, key) }; }).filter(p => p.num != null);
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
  const idx = ctx.reports.indexOf(r), cur = numOf(r.values?.[key]), it = ctx.items.find(i => i.key === key);
  if (cur == null || otherUnit(r, it)) return null;
  for (let i = idx - 1; i >= 0; i--) {
    if (otherUnit(ctx.reports[i], it)) continue;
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
  return vaxDueTxt(due);
}
// v605 分析的時間區間（使用者選 pv=rng B）：1m／3m／6m／1y／2y／3y／all，自訂＝「c:起~迄」（起、迄都可以空）
const rangeCustom = r => { const m = /^c:(\d{4}-\d\d-\d\d)?~(\d{4}-\d\d-\d\d)?$/.exec(r || ''); return m ? { from: m[1] || null, to: m[2] || null } : null; };
function rangeFrom(range) {
  const c = rangeCustom(range); if (c) return c.from;
  const m = { '1m': 1, '3m': 3, '6m': 6, '1y': 12, '2y': 24, '3y': 36 }[range];
  return m ? addMonths(today(), -m) : null;
}
const rangeTo = range => rangeCustom(range)?.to || null;
// 列表裡的內容摘要：看診紀錄用整理過的一句話（v113，不顯示醫院原文裡的「看診醫師：」「2026/11/20：」），其他照原文
// 醫療紀錄顯示醫院名稱：設定 → 其他，存在這支手機（預設不顯示，v222）
const CLINIC_KEY = 'catlab-clinic', TIME_KEY = 'catlab-showtime', THUMB_KEY = 'catlab-thumbs';
const showThumbs = () => lsGet(THUMB_KEY) !== '0';   // v330 紀錄列表的附件縮圖，預設顯示
// v281 打開 app 時的畫面（catlab-start，空＝貓咪）、每天跳出疫苗點藥提醒（catlab-popup '0'＝關），都只存在這支手機
const START_KEY = 'catlab-start', POPUP_KEY = 'catlab-popup';
const popupOn = () => { try { return localStorage.getItem(POPUP_KEY) !== '0'; } catch { return true; } };   // v230 紀錄列表顯示時間（預設不顯示）
const showTime = () => lsGet(TIME_KEY) === '1';
function clinicOf(r) { return r && r.clinic && lsGet(CLINIC_KEY) === '1' ? r.clinic : ''; }
// v323 下次回診提醒：每一筆有填「下次回診」的看診各算一個（例如疫苗一年後、回診兩週後）；
// 之後再記一筆「事由」相同的看診（事由空白的：之後任何一筆看診）就算完成
function visitDue(events) {
  const vs = events.filter(e => e.type === 'visit');
  const key = e => String(e.title || '').trim(), cl = e => String(e.clinic || '').trim();
  // v621 醫院不一樣的不算完成（匯入另一家醫院同樣寫「門診」的紀錄時，原本的回診提醒會不見）；有一邊沒填醫院照舊
  return vs.filter(v => v.nextVisit && !vs.some(o => o.id !== v.id && o.catId === v.catId && o.date > v.date && (!cl(v) || !cl(o) || cl(v) === cl(o)) && (!key(v) || key(o) === key(v))))
    .map(v => ({ e: v, date: v.nextVisit, label: key(v) ? `下次${key(v)}` : '下次回診' })).sort((a, b) => a.date.localeCompare(b.date));
}
const visitDoneURL = e => `#/event/new?cat=${e.catId}&type=visit&reason=${encodeURIComponent(e.title || '')}&clinic=${encodeURIComponent(e.clinic || '')}`;
// v320 看診名稱＝看診醫院＋事由（例如「星光動物醫院 回診」）
const visitName = e => [e.clinic, e.title].map(s => String(s || '').trim()).filter(Boolean).join(' ');
const noteLine = e => {
  const t = e.type === 'visit' && typeof visitSummary === 'function' ? visitSummary(e) || e.note : e.note;
  return t ? `<div class="muted clamp">${esc(t)}</div>` : '';
};
function eventRow(e, o = {}) {   // v484 o.day：日曆當天列表只寫時間（日期在上方標題）
  const t = evType(e.type);
  const dt = o.day && !e.isRange ? (e.time || '') : fmtDate(e.date) + (e.time ? ' ' + e.time : '');
  const attrs = `href="#/event/${e.id}"`;
  const sm = evSummary(e), abn = isAbnEvent(e);
  if (isVaxType(e.type) && e.vaxItem) return eventRowVax(e, t, attrs, sm, dt);
  // v279 看診：標題「看診紀錄」，第二行日期與醫院／事由，不列看診內容（和紀錄列表一致）
  if (e.type === 'visit') return `<a class="evrow" ${attrs}><span class="evi" aria-hidden="true">${evIconHTML(e)}</span>
    <div><b>看診紀錄</b><div class="muted">${[dt, esc(visitName(e) || '')].filter(Boolean).join(' · ')}</div></div></a>`;
  return `<a class="evrow" ${attrs}><span class="evi" aria-hidden="true">${evIconHTML(e)}</span>
    <div><b>${(hd => e.type === 'custom' && hd ? esc(hd) : `${t.label}紀錄${hd ? '：' + esc(hd) : ''}`)(evHead(e).head)}</b>
    <div class="muted">${[e.isRange ? `${fmtDate(e.date)} – ${e.endDate ? fmtDate(e.endDate) : '持續中'}` : dt, esc((evHead(e).head ? evHead(e).rest : sm) || '')].filter(Boolean).join(' · ')}</div>
    ${noteLine(e)}</div>${abn && e.type !== 'symptom' ? '<span class="badge bad">異常</span>' : ''}</a>`;
}

// 看診紀錄和報告互相連結（v116）：同一隻貓、同一天就算相關，不另外存連結
const LINK_EV = ['visit'];   // v246 治療改成清潔，不再算就醫紀錄
// v433「同一天的檢查報告／看診紀錄」：統一成 圖示＋名稱＋日期 的列
const repLinkRow = (r, from) => { const f = flagHTML(r); return `<a class="evrow" href="#/report/${encodeURIComponent(r.id)}?from=${encodeURIComponent(from)}"><span class="evi" aria-hidden="true">${icOf(repKind(r).icon)}</span>
  <div><b>${esc(repTitle(r))}</b><div class="muted">${fmtDate(r.date)}${f ? ' · ' + f : ''}</div></div></a>`; };
const evLinkRow = (e, from) => `<a class="evrow" href="#/event/${e.id}?from=${encodeURIComponent(from)}"><span class="evi" aria-hidden="true">${evIconHTML(e)}</span>
  <div><b>${esc((e.type === 'visit' ? visitName(e) : e.title) || evType(e.type).label)}</b><div class="muted">${fmtDate(e.date)}${e.time ? ' ' + e.time : ''}</div>${noteLine(e)}</div></a>`;

// v279 精簡的一列（日曆「本月事件」）：標題和紀錄列表一樣，第二行只有日期與重點
function eventRowMini(e) {
  const t = evType(e.type), hd = evHead(e), abn = isAbnEvent(e);
  const attrs = `href="#/event/${e.id}"`;
  const head = e.type === 'custom' && hd.head ? esc(hd.head) : `${t.label}紀錄${hd.head ? `：${esc(hd.head)}` : ''}`;
  return `<a class="evrow evmini" ${attrs}><span class="evi" aria-hidden="true">${evIconHTML(e)}</span>
    <div><b>${head}</b><div class="muted">${fmtMD(e.date)}${e.isRange ? ` – ${e.endDate ? fmtMD(e.endDate) : '持續中'}` : ''}${hd.rest ? ` · ${esc(hd.rest)}` : ''}</div></div>${abn && e.type !== 'symptom' ? '<span class="badge bad">異常</span>' : ''}</a>`;
}
function eventRowVax(e, t, attrs, sm, dt) {
  return `<a class="evrow" ${attrs}><span class="evi" aria-hidden="true">${icOf(t.icon)}</span>
    <div><b>${esc(vaxLabel(e))}</b>
    <div class="muted">${[dt ?? fmtDate(e.date) + (e.time ? ' ' + e.time : ''), t.label].filter(Boolean).join(' · ')}${e.nextDate ? ` · 下次 ${fmtDate(e.nextDate)}` : ''}</div>
    ${noteLine(e)}</div></a>`;
}

/* ---------- 附件顯示 ---------- */
function attThumb(p, removable) {
  p.kind ||= 'image';
  const img = p.kind === 'pdf' || p.kind === 'video' ? p.previews?.[0] : p.kind === 'image' ? p.blob : null;
  return `<div class="ph" data-id="${p.id}" role="button" aria-label="${esc(p.name || (p.kind === 'video' ? '影片' : p.kind === 'pdf' ? 'PDF' : '照片'))}">
    ${img ? `<img src="${blobURL(img)}" alt="">` : `<div class="fileic">${ic(p.kind === 'video' ? 'video' : 'doc')}<small>${esc(p.name || (p.kind === 'video' ? '影片' : '檔案'))}</small></div>`}
    ${p.kind === 'pdf' ? '<span class="tag">PDF</span>' : ''}
    ${p.kind === 'video' ? `<span class="playbadge">${ic('play')}</span>` : ''}
    ${removable ? `<button type="button" class="rm" aria-label="移除">✕</button>` : ''}</div>`;
}
// list：同一組的附件（報告的每一張照片）；有兩個以上時，沒放大的狀態下左右滑可以切換上一張／下一張
// edit：可以編輯時傳 { save(p, 新 Blob), del(p), done() }，檢視器上方多「編輯」「刪除」
function openAttachment(p, list, edit) {
  list = list?.length > 1 && list.includes(p) ? list : [p];
  let i = list.indexOf(p), urls = [], changed = false;
  const v = document.createElement('div');
  v.className = 'viewer';
  v.innerHTML = `<div class="vbar"><button class="btn" data-a="close">✕ 關閉</button><span class="vcount"></span><span class="vshare"></span></div><div class="vpages"></div>`;
  const st = v.querySelector('.vpages');
  let zoom = null;
  const show = dir => {
    urls.forEach(u => URL.revokeObjectURL(u));
    const a = list[i]; a.kind ||= 'image';
    const vid = a.kind === 'video';
    const pages = a.kind === 'pdf' ? (a.previews || []) : a.kind === 'image' ? [a.blob] : [];
    urls = (vid ? [a.blob] : pages).map(b => URL.createObjectURL(b));
    v.classList.toggle('vidview', vid);
    v.querySelector('.vcount').textContent = list.length > 1 ? `${i + 1} / ${list.length}` : '';
    v.querySelector('.vshare').innerHTML = `<span class="vedit">${a.kind !== 'image' ? `<button class="btn" data-a="share">${vid ? '分享／儲存影片' : '分享／開啟原檔'}</button>` : ''}
      ${edit && a.kind === 'image' ? `<button class="btn" data-a="crop">${ic('crop', 'ic-s')} 編輯</button>` : ''}${edit ? `<button class="btn" data-a="del" aria-label="刪除">${ic('trash', 'ic-s')}</button>` : ''}</span>`;
    zoom?.reset();
    st.innerHTML = vid ? `<video src="${urls[0]}" controls playsinline autoplay></video>`
      : urls.map(u => `<img src="${u}" alt="">`).join('') || `<div class="fileview">${ic('doc')}<b>${esc(a.name || '檔案')}</b><span>這種檔案無法在 app 裡預覽，<br>請按上方「分享／開啟原檔」用其他 App 打開。</span></div>`;
    v.scrollTop = 0;
    if (dir) { st.classList.remove('slide-l', 'slide-r'); void st.offsetWidth; st.classList.add(dir > 0 ? 'slide-l' : 'slide-r'); }
  };
  const go = d => { if (list.length < 2 || i + d < 0 || i + d >= list.length) return false; i += d; show(d); return true; };
  v.onclick = async e => {
    const a = e.target.closest('[data-a]')?.dataset.a, cur = list[i];
    const closeV = () => { urls.forEach(u => URL.revokeObjectURL(u)); v.remove(); if (changed) edit?.done?.(); window._relayout?.(); };
    if (a === 'share') { await shareOrDownload(new File([cur.blob], cur.name || (cur.kind === 'video' ? 'video.mov' : 'report'), { type: cur.blob.type })); return; }
    if (a === 'crop' && edit) {
      const nb = await openImageEditor(cur.blob).catch(err => { alert('無法編輯這張照片：' + err.message); return null; });
      if (!nb) return;
      await edit.save(cur, nb); cur.blob = nb; changed = true; show(0); toast('已更新照片'); return;
    }
    if (a === 'del' && edit) {
      if (!await askConfirm('刪除這張附件？', { ok: '刪除', danger: true })) return;
      await edit.del(cur); changed = true; list.splice(i, 1);
      if (!list.length) return closeV();
      i = Math.min(i, list.length - 1); show(0); return;
    }
    if (a === 'close' || (e.target === v && !v.classList.contains('zoomed'))) closeV();
  };
  // 左右滑：單指、沒有放大、水平移動明顯大於垂直（垂直是捲動多頁 PDF）
  if (list.length > 1) {
    let sx = null, sy = 0, multi = false;
    v.addEventListener('touchstart', e => { multi = e.touches.length > 1; if (multi || v.classList.contains('zoomed') || e.target.closest('video, .vbar')) { sx = null; return; } sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    v.addEventListener('touchmove', e => { if (e.touches.length > 1) multi = true; }, { passive: true });
    v.addEventListener('touchend', e => {
      if (sx == null || multi || e.touches.length || v.classList.contains('zoomed')) return;
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
    });
  }
  // 沒放大時往下拉就關閉（和相簿一樣）
  let dn = null;
  v.addEventListener('touchstart', e => {
    dn = null;
    if (e.touches.length !== 1 || v.classList.contains('zoomed') || v.scrollTop > 0 || e.target.closest('video, .vbar')) return;
    dn = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), on: false, dy: 0 };
  }, { passive: true });
  v.addEventListener('touchmove', e => {
    if (!dn) return;
    if (e.touches.length > 1 || v.classList.contains('zoomed')) { dn = null; st.style.transform = ''; v.style.background = ''; return; }
    const dx = e.touches[0].clientX - dn.x, dy = e.touches[0].clientY - dn.y;
    if (!dn.on) { if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return; if (dy <= 0 || Math.abs(dx) > dy) { dn = null; return; } dn.on = true; st.style.transition = 'none'; }
    e.preventDefault(); dn.dy = dy;
    st.style.transform = `translateY(${dy}px) scale(${1 - Math.min(0.2, dy / 1500)})`;
    v.style.background = `rgba(0,0,0,${Math.max(0.3, 1 - dy / 500)})`;
  }, { passive: false });
  const dnEnd = () => {
    const d = dn; dn = null;
    if (!d || !d.on) return;
    st.style.transition = 'transform .2s ease-out';
    if (d.dy > 120 || (d.dy > 50 && d.dy / Math.max(1, Date.now() - d.t) > 0.5)) v.querySelector('[data-a=close]').click();
    else { st.style.transform = ''; v.style.background = ''; }
  };
  v.addEventListener('touchend', dnEnd); v.addEventListener('touchcancel', dnEnd);
  document.body.appendChild(v);
  show(0);
  zoom = enableZoom(v, st);   // 影片自己有播放控制：縮放只對圖片起作用（雙擊判斷限定在 img 上）
}
// 附件排序：有 order 的照 order，舊資料沒有就照原本順序
const byOrder = list => list.map((p, k) => [p, Number.isFinite(p.order) ? p.order : 1e6 + k]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
// 長按縮圖拖曳換位置：box 裡的 .ph[data-id]；放開後 onDone(新的 id 順序)。一般點一下照常開啟
function enableReorder(box, onDone, sel = '.ph[data-id]') {
  let timer = 0, drag = null, start = null, justDragged = 0;
  const cancel = () => { clearTimeout(timer); timer = 0; };
  box.addEventListener('contextmenu', e => { if (e.target.closest(sel)) e.preventDefault(); });
  box.addEventListener('touchstart', e => {
    const el = e.target.closest(sel);
    if (!el || e.touches.length > 1 || e.target.closest('.rm') || box.querySelectorAll(sel).length < 2) return;
    start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    cancel();
    timer = setTimeout(() => { timer = 0; drag = el; el.classList.add('dragging'); box.classList.add('reordering'); navigator.vibrate?.(10); }, 450);
  }, { passive: true });
  box.addEventListener('touchmove', e => {
    const t = e.touches[0];
    if (!drag) { if (timer && start && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 8) cancel(); return; }
    e.preventDefault();   // 拖曳中不要捲動頁面
    drag.style.pointerEvents = 'none';
    const over = document.elementFromPoint(t.clientX, t.clientY)?.closest(sel);
    drag.style.pointerEvents = '';
    if (!over || over === drag || over.parentNode !== drag.parentNode) return;
    const items = [...box.querySelectorAll(sel)];
    over.parentNode.insertBefore(drag, items.indexOf(over) > items.indexOf(drag) ? over.nextSibling : over);
  }, { passive: false });
  const end = () => {
    cancel();
    if (!drag) return;
    drag.classList.remove('dragging'); box.classList.remove('reordering'); drag = null; justDragged = window._dragAt = Date.now();
    onDone([...box.querySelectorAll(sel)].map(x => x.dataset.id));
  };
  box.addEventListener('touchend', end);
  box.addEventListener('touchcancel', end);
  // 拖曳完放開時瀏覽器會補一個 click，不要因此打開照片
  box.addEventListener('click', e => { if (Date.now() - justDragged < 500) { e.preventDefault(); e.stopPropagation(); } }, true);
}

/* ---------- 紀錄的照片／影片 ---------- */
// 和報告附件存在同一個 photos 表，reportId 放「紀錄的 id」，所以備份、Dropbox、刪除都沿用同一套
const VIDEO_MAX_MB = 50, FILE_MAX_MB = 30;
// v476 所有「拍照」按鈕共用：可以拍照或錄影（使用者要求每個拍照都能自由選），改這裡就全部一起改
const CAM_ACCEPT = 'image/*,video/*', CAM_LABEL = '拍照或錄影';
// v484 要辨識（OCR）的地方：拍照｜相簿｜檔案 三個按鈕，不能錄影（使用者要求）；一般附件才用「拍照或錄影」
// v568 video=true：新增報告的「拍照或錄影｜相簿｜檔案」也用這個（相簿可選影片）
function ocrPickHTML({ cls = '', attrs = '', multiple = true, files = 'application/pdf,.pdf', btn = 'btn dpk', icCls = '', video = false } = {}) {
  const inp = (acc, extra = '') => `<input type="file" accept="${acc}" hidden${cls ? ` class="${cls}"` : ''} ${attrs} ${extra}>`;
  return `<label class="${btn} cam">${ic('camera', icCls)}<span class="camt">${video ? CAM_LABEL : '拍照'}</span>${inp(video ? CAM_ACCEPT : 'image/*', 'capture="environment"')}</label>`
    + `<label class="${btn} alb">${ic('photo', icCls)}相簿${inp(video ? CAM_ACCEPT : 'image/*', multiple ? 'multiple' : '')}</label>`
    + `<label class="${btn}">${ic('folder', icCls)}檔案${inp(files, multiple ? 'multiple' : '')}</label>`;
}
// v568 表單裡可以一筆一筆新增的項目（疾病史起，使用者選 D1）：每筆上面一行「第 N 筆」＋右邊紅色「刪除」（和日期「清除」同一欄），筆和筆之間灰色粗帶。
// 外框（.rents 卡片）沒有任何一筆時藏起來；新增、刪除後呼叫 rentSync 重新編號
const rentHTML = (inner, cls = '') => `<div class="rent${cls ? ' ' + cls : ''}"><div class="rent-hd"><small></small><button type="button" class="rent-del">刪除</button></div>${inner}</div>`;
// v569 其他項目（新增報告、編輯報告共用）：名稱／結果／說明三列
const exEntHTML = (x, cls) => rentHTML(`<div class="rent-row"><span>名稱</span><input class="exn" data-hist="exName" value="${esc(x.name)}" autocomplete="off" aria-label="名稱"></div>
    <div class="rent-row"><span>結果</span><input class="exr" list="resopts" value="${esc(x.result)}" placeholder="陰性、陽性、數值" autocomplete="off" aria-label="結果"></div>
    <div class="rent-row"><span>說明</span><input class="exd" value="${esc(x.detail || '')}" placeholder="參考範圍" autocomplete="off" aria-label="說明"></div>`, cls);
// v575 可以收起來的卡片（看診的疾病史、收費）：一列「名稱｜摘要｜⌄」，點一下展開／收起；新增按鈕在卡片最下面一列
const foldHdHTML = name => `<button type="button" class="vfhd" aria-expanded="false"><span class="vfl">${esc(name)}</span><span class="vfs"></span>${ic('chev', 'vfchev')}</button>`;
// v581 新增按鈕一律 G（使用者選定 pv=add2）：淺藍底整條（高 44、圓角 10），「＋ 文字」置中。卡片最下面一列用 foldAddHTML，清單裡用 gAddInner 放進列裡、獨立的用 gAddBtn
const gAddInner = label => `<b class="gbar">${ic('plus', 'ic-s')}<span>${esc(String(label).replace(/^＋\s*/, ''))}</span></b>`;
const gAddBtn = (label, attrs = '') => `<button type="button" class="gbtn" ${attrs}>${gAddInner(label)}</button>`;
const foldAddHTML = (label, id) => `<button type="button" class="vfadd cdadd" id="${id}">${gAddInner(label)}</button>`;   // v579 ③D（使用者選 pv=fix 7、8）
function foldWire(card, { sum, open = false, onOpen } = {}) {
  const hd = card.querySelector('.vfhd'), s = hd.querySelector('.vfs');
  card._fsum = () => { s.textContent = sum(); };
  const set = o => { card.classList.toggle('open', o); hd.setAttribute('aria-expanded', o ? 'true' : 'false'); if (o && onOpen) onOpen(); card._fsum(); };
  hd.addEventListener('click', () => set(!card.classList.contains('open')));
  card.addEventListener('input', () => card._fsum()); card.addEventListener('change', () => card._fsum());
  new MutationObserver(() => card._fsum()).observe(card.querySelector('.vfbody'), { childList: true, subtree: true });
  set(open);
}
function rentSync(box) { const l = [...box.querySelectorAll(':scope > .rent')]; l.forEach((r, i) => { r.querySelector('.rent-hd small').textContent = `第 ${i + 1} 筆`; }); box.hidden = !l.length; }
// v568 日期區間（篩選用）全 app 共用：a、b 是兩格的 id
const dateRangeHTML = (a, b, { v1 = '', v2 = '', id = '', hidden = false, cls = 'drange', limit = false } = {}) => `<div class="${cls}"${id ? ` id="${id}"` : ''}${hidden ? ' hidden' : ''}><input type="date" id="${a}" value="${esc(v1)}"${limit ? ` max="${esc(v2)}"` : ''} aria-label="開始日期"><span>～</span><input type="date" id="${b}" value="${esc(v2)}"${limit ? ` min="${esc(v1)}"` : ''} aria-label="結束日期"></div>`;
const camInput = (extra = '', video = true) => `<input type="file" accept="${video ? CAM_ACCEPT : 'image/*'}" capture="environment" hidden ${extra}>`;
// v568 附件的「加入」小格子全 app 共用（改這裡就全部一起改）：video=false 只能拍照（文件、收據、紙本報告；使用者指定），true 可以拍照或錄影
const camTile = (video = true, extra = '') => `<label class="ph addm cam">${ic('camera')}<small class="camt">${video ? CAM_LABEL : '拍照'}</small>${camInput(extra, video)}</label>`;
const fileTile = (extra = '', accept = '') => `<label class="ph addm">${ic('clip')}<small>照片或檔案</small><input type="file"${accept ? ` accept="${accept}"` : ''} multiple hidden ${extra}></label>`;
// 已經畫好的拍照按鈕改成可不可以錄影（例如報告類型改成影像檢查）
function camVideo(root, video) { (root || document).querySelectorAll('.cam').forEach(l => { const t = l.querySelector('.camt'), i = l.querySelector('input[type=file]'); if (t) t.textContent = video ? CAM_LABEL : '拍照'; if (i) i.accept = video ? CAM_ACCEPT : 'image/*'; });
  (root || document).querySelectorAll('.alb input[type=file]').forEach(i => { i.accept = video ? CAM_ACCEPT : 'image/*'; }); }   // v606 相簿也跟著：辨識用的只選照片
// 報告：只有影像檢查可以錄影（超音波常錄一段），其他紙本報告只拍照（使用者指定）
const repVideo = k => k === 'imaging';   // v606 自動判斷要辨識（OCR），只能拍照（使用者：能做 OCR 的都只能拍照不能錄影）；選了影像檢查才可以錄影

/* ---------- v484 共用按鈕（使用者同意統一寫法：改這裡就全部一起改） ---------- */
// 面板底部按鈕列：左＝取消（灰）、右＝主要（藍）；ok 為 null 時只有一個全寬的取消／關閉。
// 文字參數是 HTML（呼叫的地方自己 esc）；cx＝取消按鈕的屬性，ox＝主要按鈕的屬性（沒寫 type="button" 就是送出表單）；okEl＝右邊整顆自訂（例如連結）
function cbarHTML(ok = '儲存', { cancel = '取消', cx = 'data-a="cancel"', ox = '', cls = 'primary', style = '', okEl = '' } = {}) {
  const t = /type="button"/.test(ox), rest = ox.replace('type="button"', '').trim();
  const right = okEl || (ok == null ? '' : `<button${t ? ' type="button"' : ''} class="btn ${cls}"${rest ? ' ' + rest : ''}>${ok}</button>`);
  return `<div class="btnrow cbar"${style ? ` style="${style}"` : ''}><button type="button" class="btn${right ? '' : ' block'}" ${cx}>${cancel}</button>${right}</div>`;
}
// 刪除按鈕（灰底紅字、全寬；頁面裡的放在最下面卡片外，面板裡的放在按鈕列上面）
const delBtnHTML = (label, attrs = '', style = '') => `<button type="button" class="btn danger block delbtn" ${attrs}${style ? ` style="${style}"` : ''}>${label}</button>`;
// 加減格「− N ＋ 單位」：edit＝可以打字（.fstep，input），否則只顯示數字（.stepper，b）
function stepHTML({ edit = true, name = '', val = '', unit = '', label = '', ph = '',   // v563 ph 不再使用：加減格沒填就是空白，不顯示「不提醒、未設定、不記」等文字（使用者：只能是空白／0／1）
   attrs = 'data-step="1"', fixed = false, noUnit = false, d = 'data-d', bId = '', wrap = false } = {}) {
  const btn = (n, t, l) => `<button type="button" ${d}="${n}" aria-label="${l}">${t}</button>`;
  const u = noUnit ? '' : `<span class="u"${fixed ? ' data-fixed' : ''}>${esc(unit || '')}</span>`;
  if (!edit) return `<div class="stepper">${btn(-1, '−', '減少')}${wrap ? '<span>' : ''}<b${bId ? ` id="${bId}"` : ''}>${val ?? ''}</b>${wrap ? '</span>' : ''}${btn(1, '＋', '增加')}${u}</div>`;
  return `<div class="fstep"${attrs ? ' ' + attrs : ''}>${btn(-1, '−', '減少')}<input${name ? ` name="${name}"` : ''} inputmode="decimal" value="${esc(String(val ?? ''))}" aria-label="${esc(label || name)}">${u}${btn(1, '＋', '增加')}</div>`;
}
const isVideoFile = f => /^video\//.test(f.type || '') || /\.(mov|mp4|m4v|webm|3gp)$/i.test(f.name || '');
// 影片封面：取 0.5 秒的畫面做縮圖；讀不到（格式不支援、逾時）就用影片圖示
function videoPoster(file) {
  return new Promise(res => {
    const v = document.createElement('video'), u = URL.createObjectURL(file);
    let done = false;
    const fin = b => { if (done) return; done = true; clearTimeout(tm); URL.revokeObjectURL(u); v.removeAttribute('src'); res(b); };
    const tm = setTimeout(() => fin(null), 8000);
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.onloadeddata = () => { try { v.currentTime = Math.min(0.5, (v.duration || 1) / 2); } catch { fin(null); } };
    v.onseeked = () => {
      try {
        const s = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight, 1));
        const c = document.createElement('canvas');
        c.width = Math.round(v.videoWidth * s); c.height = Math.round(v.videoHeight * s);
        if (!c.width || !c.height) return fin(null);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        c.toBlob(b => fin(b), 'image/jpeg', 0.8);
      } catch { fin(null); }
    };
    v.onerror = () => fin(null);
    v.src = u;
  });
}
// 選到的檔案 → 附件；照片會壓縮，影片與文件原檔保存（太大會拒絕）；PDF 另外產生每頁縮圖
async function fileToMedia(file, ownerId) {
  if (isVideoFile(file)) {
    if (file.size > VIDEO_MAX_MB * 1048576) {
      alert(`影片太大（${(file.size / 1048576).toFixed(0)} MB），上限 ${VIDEO_MAX_MB} MB。
請先在「照片」App 裡剪短（大約 30 秒以內），或用較低的錄影畫質。`);
      return null;
    }
    const poster = await videoPoster(file);
    return { id: uid(), reportId: ownerId, kind: 'video', name: file.name || 'video.mov',
      blob: new Blob([file], { type: file.type || 'video/quicktime' }), previews: poster ? [poster] : undefined };
  }
  if (/^image\//.test(file.type || '') || /\.(jpe?g|png|heic|heif|webp|gif)$/i.test(file.name || ''))
    return { id: uid(), reportId: ownerId, kind: 'image', name: file.name || 'photo.jpg', blob: await compressImage(file) };
  if (file.size > FILE_MAX_MB * 1048576) {
    alert(`「${file.name || '檔案'}」太大（${(file.size / 1048576).toFixed(0)} MB），上限 ${FILE_MAX_MB} MB。`);
    return null;
  }
  const blob = new Blob([file], { type: file.type || 'application/octet-stream' });
  if (isPdf(file)) {
    // 用報告匯入同一套 pdf.js 產生縮圖；沒網路或檔案有問題時照樣存原檔，只是沒有縮圖
    let previews;
    try { previews = (await processFile(file, false)).att.previews; } catch { previews = undefined; }
    return { id: uid(), reportId: ownerId, kind: 'pdf', name: file.name || 'document.pdf', blob, previews: previews?.length ? previews : undefined };
  }
  return { id: uid(), reportId: ownerId, kind: 'file', name: file.name || '檔案', blob };
}
// 附件欄位（照片、影片、PDF、其他文件）：box 會畫出縮圖與「加入」按鈕；回傳的 st 在儲存時用 st.added、st.removed
function mediaField(box, existing, ownerId, opt = {}) {
  const st = { list: byOrder([...existing]), added: [], removed: new Set(), busy: false, reordered: false };
  const draw = () => {
    box.innerHTML = `<span class="muted small">${opt.label || '照片／影片／文件'}</span>
      <div class="photos media">${st.list.map(p => attThumb(p, true)).join('')}
        ${st.busy ? '' : camTile(!opt.photo)}
        <label class="ph addm">${st.busy ? '<span class="spin" aria-hidden="true"></span>' : ic('clip')}<small>${st.busy ? '處理中…' : '照片或檔案'}</small>
          <input type="file" multiple hidden ${st.busy ? 'disabled' : ''}></label></div>
      ${st.busy ? `<div class="note prog" id="mprog">${progInner(st.msg || '處理中…')}</div>` : ''}`;
  };
  box.addEventListener('click', async ev => {
    const ph = ev.target.closest('.ph[data-id]');
    if (!ph) return;
    ev.preventDefault(); ev.stopPropagation();
    const p = st.list.find(x => x.id === ph.dataset.id);
    if (ev.target.closest('.rm')) {
      if (!await askConfirm(p.kind === 'video' ? '移除這段影片？' : p.kind === 'image' ? '移除這張照片？' : `移除「${p.name || '這個檔案'}」？`, { ok: '移除', danger: true })) return;
      st.list = st.list.filter(x => x !== p);
      if (st.added.includes(p)) st.added = st.added.filter(x => x !== p); else st.removed.add(p.id);
      draw();
    } else if (p) openAttachment(p, st.list);
  });
  box.addEventListener('change', async ev => {
    const inp = ev.target.closest('input[type=file]');
    if (!inp) return;
    const files = [...inp.files]; inp.value = '';
    if (!files.length) return;
    st.busy = true; st.msg = files.length > 1 ? `處理附件 1 / ${files.length}` : '處理附件…'; draw();   // v481 處理中要有進度
    let skipped = 0, i = 0;
    for (const f of files) {
      if (files.length > 1) { st.msg = `處理附件 ${++i} / ${files.length}`; const pe = $('#mprog', box); if (pe) setProgress(pe, st.msg); }
      try { const m = await fileToMedia(f, ownerId); if (m) { if (opt.role) m.role = opt.role; st.list.push(m); st.added.push(m); } else skipped++; }
      catch { skipped++; }
    }
    st.busy = false; draw();
    if (skipped && files.length > 1) toast(`有 ${skipped} 個檔案沒有加入`);
  });
  draw();
  // v439 長按縮圖拖曳換位置（和檢查報告一樣）；按儲存才寫入順序
  enableReorder(box, ids => { st.list = ids.map(i => st.list.find(p => p.id === i)).filter(Boolean); st.reordered = true; window._formDirty = true; });
  return st;
}
// 附件欄儲存時要寫入的附件：新加的，以及調整過順序時原本的附件（照片另做新 Blob，見 freshBlobs）
async function mediaPuts(st, ownerId) {
  if (!st) return [];
  const added = new Set(st.added || []), list = st.list || st.added || [];   // v613 呼叫端沒給 list 也不會壞
  if (st.reordered) return Promise.all(list.map(async (p, i) => added.has(p) ? { ...p, reportId: ownerId, order: i } : freshBlobs({ ...p, order: i })));
  const base = list.filter(p => !added.has(p));
  let ord = base.reduce((m, p) => Math.max(m, Number.isFinite(p.order) ? p.order : -1), base.length - 1) + 1;
  return (st.added || []).map(p => ({ ...p, reportId: ownerId, order: ord++ }));
}

// 整個 app 不能縮放（見 app.js），看照片時用這個自己的縮放：雙指縮放、點兩下放大／還原、放大後單指拖曳
// 可上下左右捲的區塊（歷次比較表）：iPhone 捲到邊緣還能再拉（橡皮筋回彈），固定的表頭、項目欄會跟著被拉開。
// 新版 Safari 認得 overscroll-behavior: none；舊版用這個：捲到邊緣還往外拉時擋掉。
function noBounce(el) {
  let x0 = 0, y0 = 0, dir = '';
  el.addEventListener('touchstart', e => { if (e.touches.length !== 1) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dir = ''; }, { passive: true });
  el.addEventListener('touchmove', e => {
    if (e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
    if (!dir) { if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return; dir = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; }
    const maxX = el.scrollWidth - el.clientWidth, maxY = el.scrollHeight - el.clientHeight;
    const out = dir === 'x' ? (dx > 0 && el.scrollLeft <= 0) || (dx < 0 && el.scrollLeft >= maxX - 1)
      : (dy > 0 && el.scrollTop <= 0) || (dy < 0 && el.scrollTop >= maxY - 1);
    if (out && e.cancelable) e.preventDefault();
  }, { passive: false });
}
function enableZoom(box, st) {
  let s = 1, tx = 0, ty = 0, g = null, lastTap = 0, moved = false;
  const base = () => { const r = st.getBoundingClientRect(); return { x: r.left - tx, y: r.top - ty }; };
  const clamp = () => {
    if (s <= 1.01) { s = 1; tx = 0; ty = 0; return; }
    const b = base(), W = box.clientWidth, H = box.clientHeight, w = st.offsetWidth * s, h = st.offsetHeight * s;
    tx = Math.min(-b.x + 0, Math.max(W - b.x - w, tx));
    ty = h <= H ? (H - h) / 2 - b.y : Math.min(-b.y + 60, Math.max(H - b.y - h - 20, ty));
  };
  const apply = () => {
    st.style.transform = s > 1 ? `translate(${tx}px, ${ty}px) scale(${s})` : '';
    box.classList.toggle('zoomed', s > 1);
  };
  const zoomAt = (ns, px, py) => {
    const b = base(), cx = (px - b.x - tx) / s, cy = (py - b.y - ty) / s;
    s = Math.min(5, Math.max(1, ns)); tx = px - b.x - cx * s; ty = py - b.y - cy * s; clamp(); apply();
  };
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const mid = t => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
  box.addEventListener('touchstart', e => {
    const t = e.touches; moved = false;
    if (t.length === 2) { g = { pinch: true, d: dist(t), s0: s, m: mid(t) }; e.preventDefault(); }
    else if (t.length === 1 && s > 1) g = { x: t[0].clientX, y: t[0].clientY, tx, ty };
    else g = null;
  }, { passive: false });
  box.addEventListener('touchmove', e => {
    if (!g) return;
    const t = e.touches; moved = true; e.preventDefault();
    if (g.pinch && t.length === 2) { const m = mid(t); zoomAt(g.s0 * dist(t) / g.d, m.x, m.y); }
    else if (!g.pinch && t.length === 1) { tx = g.tx + t[0].clientX - g.x; ty = g.ty + t[0].clientY - g.y; clamp(); apply(); }
  }, { passive: false });
  box.addEventListener('touchend', e => {
    if (e.touches.length) return;
    const wasPinch = g?.pinch; g = null;
    if (moved || wasPinch || !e.target.closest('img')) return;
    const now = Date.now(), p = e.changedTouches[0];
    if (now - lastTap < 300) { lastTap = 0; if (s > 1) { s = 1; clamp(); apply(); } else zoomAt(2.5, p.clientX, p.clientY); e.preventDefault(); }
    else lastTap = now;
  });
  return { reset: () => { s = 1; tx = 0; ty = 0; g = null; lastTap = 0; apply(); } };
}

/* ================= 路由 ================= */
// 換頁時的捲動位置（v174，v175 補強）：進到另一頁一律從最上面開始；回到上一頁時回到原本捲到的位置；
// 同一頁只是篩選、換報告、切顯示方式時維持原位。「另一頁」＝路徑不同，或分頁參數（sec／view／tab，紀錄與日曆再加 cat）不同
const _nav = [];   // [{ key, hash, y }]
const pageKey = h => {
  const [path, qs] = (h.slice(1) || '/').split('?'), q = new URLSearchParams(qs || '');
  const keys = ['sec', 'view', 'tab', ...(/^\/(rec|cal)\b/.test(path) ? ['cat'] : [])];
  return path + '?' + keys.map(k => k + '=' + (q.get(k) || '')).join('&');
};
// v193 返回／儲存後回到「來的那一頁」（含篩選、分頁）：上一頁不是表單、匯入或還原流程，也不是剛刪掉的那筆（skip）時用上一頁，否則用預設網址
// v573 貓咪頁的編輯模式（#/cat/:id?edit=1）不是表單：編輯模式切換貓咪後返回要回到原本那隻貓（原本被當成表單略過、直接回首頁）
const FORMISH = /\/(new|edit)\b|^(?!#\/cat\/[^/?]+\?)[^]*[?&]edit=1\b|^#\/supply\/|^#\/restore|^#\/import/;
const ALIAS_URL = /^#\/(report\/(?!new\b)[^/?]+(\?|$)|log(\?|$)|cat\/[^/?]+\?(.*&)?tab=(reports|charts|weight|calendar))/;
function backTo(def, skip) {
  const cur = location.hash || '#/';
  for (let i = _nav.length - 1; i >= 0; i--) {
    const h = _nav[i].hash;
    if (h === cur || ALIAS_URL.test(h)) continue;   // v216：只會轉址的舊網址（#/report/:id 等）跳過，否則返回會轉回同一頁、像按了沒反應
    if (skip && h.includes(skip)) continue;   // v549 刪掉的那筆的詳情頁跳過，繼續往前找（使用者：刪除後要回到原本的紀錄列表，不是跳到日曆）
    return FORMISH.test(h) ? def : h;
  }
  return def;
}
// v572 上一頁的網址（符合 re 才回傳）：表單接表單時（看診 → 新增報告、新增看診 → 匯入醫院 PDF）backTo 會改用預設網址，這裡用來找回來的那個表單
function prevNav(re) {
  const cur = location.hash || '#/';
  for (let i = _nav.length - 1; i >= 0; i--) {
    const h = _nav[i].hash;
    if (h === cur || ALIAS_URL.test(h)) continue;
    return re.test(h) ? h : null;
  }
  return null;
}
// v572 用「返回」的方式回到上一頁的表單（目標已在紀錄裡就回到那一筆，不會多一層）
function goBackTo(h) { window._goBack = h; location.hash = h; }
try { history.scrollRestoration = 'manual'; } catch {}   // 不讓瀏覽器自己還原位置（iOS 會和這裡的處理打架）
const toY = y => { const go = () => { const m = document.getElementById('logmore'); while (m && m._more && document.documentElement.scrollHeight < y + innerHeight && m._more());   // v591 紀錄分批畫：先畫到能捲回原本的位置
  window.scrollTo(0, y); if (document.scrollingElement) document.scrollingElement.scrollTop = y; }; go(); requestAnimationFrame(go); setTimeout(go, 60); };
window.addEventListener('hashchange', async e => {
  // v596 離開的頁面網址沒有 # 後面的部分＝首頁（主畫面 App 剛打開時），記成 '#/'，和其他地方一致（原本記成 '#'，返回鍵 href="#" 按了沒反應）
  const from = e.oldURL ? '#' + (e.oldURL.split('#')[1] || '/') : '', to = location.hash || '#/';
  const y = scrollY;
  if (window._tabTarget) { const h = window._tabTarget; window._tabTarget = null; _histD = history.state && typeof history.state.d === 'number' ? history.state.d : 0; window._tabNav = true; navReplace(h); return; }
  const st = history.state;
  if (st && typeof st.d === 'number') _histD = st.d;
  else { if (!window._repl) _histD++; try { history.replaceState({ ...(st || {}), d: _histD }, ''); } catch {} }
  window._repl = false;
  if (window._tabNav) { window._tabNav = false; _nav.length = 0; _nav.push({ key: pageKey(to), hash: to, y: 0 }); await route(); toY(0); return; }
  // v216：從只會轉址的舊網址（#/report/:id 等）轉過來的，取代那一筆，不算新的一頁（否則返回時會在兩頁之間打轉）
  // v482 也包含「還沒畫出畫面就轉走」的頁面（例如 #/settings/home → 貓咪頁編輯模式）：不留在紀錄裡，否則返回會又轉回來
  const redir = window._redirFrom === from; window._redirFrom = null;
  if (ALIAS_URL.test(from) || redir) {
    if (_nav.length && _nav[_nav.length - 1].hash === from) _nav[_nav.length - 1] = { key: pageKey(to), hash: to, y: 0 };
    else _nav.push({ key: pageKey(to), hash: to, y: 0 });
    await route(); toY(0); return;
  }
  // v482 按返回（左上角、左邊緣滑動、表單的取消）：離開的這頁一定從紀錄拿掉，目標頁已在紀錄裡就回到那一筆。
  // 原本只看「上一筆是不是目標頁」：App 重新打開（例如辨識時被系統關掉）直接停在子頁面時沒有上一筆，返回到上一層後，
  // 上一層的返回又指回剛離開的子頁面，兩頁來回打轉。
  const gb = window._goBack; window._goBack = null;
  if (gb && gb === to && from !== to) {
    if (_nav.length && _nav[_nav.length - 1].hash === from) _nav.pop();
    const k = _nav.map(n => n.hash).lastIndexOf(to);
    let y0 = 0;
    if (k >= 0) { y0 = _nav[k].y || 0; _nav.length = k + 1; } else _nav.push({ key: pageKey(to), hash: to, y: 0 });
    await route(); toY(y0); return;
  }
  if (_nav.length && _nav[_nav.length - 1].hash === from) _nav[_nav.length - 1].y = y; else _nav.push({ key: pageKey(from), hash: from, y });
  const same = pageKey(from) === pageKey(to);
  const prev = _nav.length >= 2 ? _nav[_nav.length - 2] : null;
  const back = !same && prev && prev.hash === to;
  if (back) _nav.pop(); else if (!same) _nav.push({ key: pageKey(to), hash: to, y: 0 }); else _nav[_nav.length - 1].hash = to;
  if (_nav.length > 30) _nav.splice(0, _nav.length - 30);
  await route();
  if (back) toY(prev.y); else if (!same) toY(0);
});
// 貓咪排列順序（v89）：首頁編輯資料時長按拖曳調整，存在 kv catOrder（貓咪 id 陣列）；沒排過的依名字排在後面
let CAT_ORDER = [];
const sortCats = cats => {
  const pos = id => { const i = CAT_ORDER.indexOf(id); return i < 0 ? 1e9 : i; };
  return cats.sort((a, b) => pos(a.id) - pos(b.id) || a.name.localeCompare(b.name, 'zh-Hant'));
};
async function route() {
  // 換頁時關掉還開著的面板
  $$('.sheet-ov').forEach(x => x.remove());
  document.body.classList.remove('noscroll');
  const [path, qs] = (location.hash.slice(1) || '/').split('?');
  const p = path.split('/').filter(Boolean), q = new URLSearchParams(qs || '');
  // v606 分析的時間區間：留在分析（血檢／體重）時記住上次選的，換到其他畫面就忘掉（使用者要求）
  const anaSec = p[0] === 'rec' ? q.get('sec') : p[0] === 'cat' ? q.get('tab') : '';
  if (!['charts', 'weight'].includes(anaSec)) window._rngMem = null;
  CAT_ORDER = await dbGet('kv', 'catOrder').catch(() => null) || [];
  await loadSupCats();
  await loadCustomLists();   // v277 定期事項常用項目、紀錄類型、常用圖案
  if (typeof loadPrefs === 'function') await loadPrefs();   // v330 首頁、日曆、定期事項、庫存的偏好
  try {
    if (!p.length) return await viewHome(q);
    if (p[0] === 'cat' && p[1] === 'new') return await viewCatForm(null);
    if (p[0] === 'cat' && p[2] === 'edit') return await viewCatForm(p[1], q);
    if (p[0] === 'cat' && p[2] === 'reminders') return await viewCatReminders(p[1]);
    if (p[0] === 'cat' && p[2] === 'info') return await viewCatInfo(p[1]);
    if (p[0] === 'cat') return await viewCat(p[1], q);
    if (p[0] === 'doc' && p[1] === 'new') return await viewDocForm(null, q);
    if (p[0] === 'doc' && p[1] && p[2] === 'edit') return await viewDocForm(p[1], q);   // v395 編輯
    if (p[0] === 'doc' && p[1]) return await viewDocView(p[1], q);   // v395 文件詳情
    if (p[0] === 'report' && p[1] === 'new') return await viewReportForm(null, q.get('cat'), q);
    if (p[0] === 'report' && p[2] === 'edit') return await viewReportForm(p[1]);
    if (p[0] === 'report') return await gotoReport(p[1], q);
    if (p[0] === 'event' && p[1] === 'new') return await viewEventForm(null, q.get('cat'), q.get('date'), q.get('type'), q.get('range'), q);
    if (p[0] === 'supplies' && p[1] === 'cats') return await viewSupCats(q);
    if (p[0] === 'supplies' && p[1] === 'presets') return await viewCarePresets(q);
    if (p[0] === 'supplies' && p[1] === 'names') return await viewSupNames(q);
    if (p[0] === 'supplies') return await viewSupplies(q);
    if (p[0] === 'log') { q.set('sec', 'daily'); return goReplace('#/rec?' + q); }
    if (p[0] === 'rec') return await viewRecords(q);
    if (p[0] === 'cal') return await viewCalendarPage(q);
    if (p[0] === 'supply' && p[1] === 'new') return await viewSupplyForm(null, q);
    if (p[0] === 'supply' && p[2] === 'edit') return await viewSupplyForm(p[1], q);
    if (p[0] === 'event' && p[2] === 'edit') return await viewEventForm(p[1], null, null, null, null, q);
    if (p[0] === 'event' && p[1]) return await viewEventDetail(p[1], q);
    if (p[0] === 'settings') return await viewSettings(p[1], q);
    if (p[0] === 'restore') return await viewRestore(p[1]);
    if (p[0] === 'import') return await viewHospImport(q);
    if (p[0] === 'dups') return await viewDups();
    if (p[0] === 'search') return await viewSearch(q);
    navReplace('#/');
  } catch (e) {
    console.error(e);
    render(`<p class="err">發生錯誤：${esc(e.message)}</p>`, { back: '#/' });
  } finally {
    updateBadge().catch(() => {});
  }
}
// q 的 from：從日曆、總覽等其他頁打開時，左上角返回回到原本那頁（v90）
async function gotoReport(id, q = new URLSearchParams()) {
  const r = await dbGet('reports', id);
  if (!r) return navReplace('#/');
  if (r.kind === 'doc') return navReplace(`#/doc/${encodeURIComponent(id)}${q.get('from') ? '?from=' + encodeURIComponent(q.get('from')) : ''}`);   // v344 文件
  const ctx = await loadCat(r.catId);
  const i = ctx.reports.length - 1 - ctx.reports.findIndex(x => x.id === id);
  navReplace(catURL(r.catId, { tab: 'reports', view: 'paged', i, from: q.get('from') || '' }));
}

// v346 輸入過的內容：欄位加 data-hist="種類"，第一次點進去時讀出這支手機存過的內容，列出來給使用者挑（打字時篩選，log.js wireHist）
async function histVals(k) {
  const pick = l => l.filter(x => x.v != null && String(x.v).trim()).sort((a, b) => String(b.d || '').localeCompare(String(a.d || ''))).map(x => String(x.v).trim());
  const R = () => dbAll('reports'), E = () => dbAll('events');
  if (k === 'clinic') { const [r, e] = await Promise.all([R(), E()]); return pick([...r.filter(x => x.kind !== 'doc').map(x => ({ v: x.clinic, d: x.date })), ...e.filter(x => x.type === 'visit').map(x => ({ v: x.clinic, d: x.date }))]); }
  if (k === 'doctor') return pick((await E()).filter(x => x.type === 'visit').map(x => ({ v: x.doctor, d: x.date })));
  if (k === 'reason') return [...pick((await E()).filter(x => x.type === 'visit').map(x => ({ v: x.title, d: x.date }))), ...(typeof VISIT_REASONS !== 'undefined' ? VISIT_REASONS : [])];   // v549 看診事由：用過的＋常用選項
  if (k === 'repTitle') return pick((await R()).filter(x => x.kind !== 'doc').map(x => ({ v: x.title, d: x.date })));
  if (k === 'imgType') return [...new Set([...pick((await R()).filter(x => x.kind === 'imaging').map(x => ({ v: x.title || imgTypeTxt(x.imgType), d: x.date }))), ...IMG_TYPES])];   // v568 影像檢查的名稱：用過的＋預設
  if (k === 'kindName') return pick((await R()).filter(x => x.kind === 'other' && x.kindName).map(x => ({ v: x.kindName, d: x.date })));
  if (k === 'docTitle') return pick((await R()).filter(x => x.kind === 'doc').map(x => ({ v: x.title, d: x.date })));
  if (k === 'exName') return [...pick((await R()).flatMap(x => (x.extras || []).map(e => ({ v: e.name, d: x.date })))), ...(typeof PATHOGENS !== 'undefined' ? PATHOGENS.map(p => p.name) : [])];
  if (k === 'remName') return pick((await dbAll('cats')).flatMap(c => (c.reminders || []).map(r => ({ v: r.name, d: r.date }))));
  if (k === 'bathPlace') return [...new Set(['家裡', ...pick((await E()).filter(x => x.type === 'bath').map(x => ({ v: x.place, d: x.date })))])];   // v384 洗澡地點
  if (k === 'store') return pick((await dbAll('supplies')).flatMap(s => [{ v: s.store, d: s.buyDate || s.updatedAt }, ...(s.buys || []).map(b => ({ v: b.store, d: b.date || b.at }))]));
  if (k === 'unit') return pick((await dbAll('supplies')).filter(s => !isCare(s)).map(s => ({ v: s.unit, d: s.updatedAt })));
  return [];
}
document.addEventListener('focusin', async e => {
  const inp = e.target && e.target.closest ? e.target.closest('input[data-hist]') : null;
  if (!inp || (inp._hist && inp._hk === inp.dataset.hist)) return;
  const first = !inp._hist; inp._hist = true; inp._hk = inp.dataset.hist;   // v568 同一格依報告類型換清單（影像檢查列出影像種類）
  inp._hl = await histVals(inp._hk).catch(() => []);
  if (first) inp._hw = wireHist(inp, () => inp._hl, { nowrap: true });
  if (document.activeElement === inp) { inp._hw.show(true); if (first) inp._hw.lift();   // v606 第一次點進去（清單是這時候才接上的）也要捲到上方
  }
});
// 文字欄位一律關掉瀏覽器的自動填寫（iPhone 會把「醫院」「名稱」這類欄位當成聯絡人，跳出「自動填寫聯絡人」）
const AC_SKIP = /^(date|time|checkbox|radio|file|range|hidden|color|button|submit)$/;
const acOff = root => { (root.querySelectorAll ? root.querySelectorAll('input:not([autocomplete])') : []).forEach(i => { if (!AC_SKIP.test(i.type)) i.setAttribute('autocomplete', 'off'); }); };
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches?.('input:not([autocomplete])') && !AC_SKIP.test(n.type)) n.setAttribute('autocomplete', 'off'); acOff(n); } }))).observe(document.documentElement, { childList: true, subtree: true });

// v349 備註、說明這類多行欄位（textarea.autogrow）跟著內容變高，可以換行
function growTA(t) { if (!t || !t.isConnected || !t.offsetParent) return; t.style.height = 'auto'; const h = t.scrollHeight; t.style.height = h ? h + 2 + 'px' : ''; }
document.addEventListener('input', e => { if (e.target.matches?.('textarea.autogrow')) growTA(e.target); });
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType !== 1) return;
  const l = n.matches?.('textarea.autogrow') ? [n] : [...n.querySelectorAll('textarea.autogrow')];
  if (l.length) requestAnimationFrame(() => l.forEach(growTA)); }))).observe(document.documentElement, { childList: true, subtree: true });

// 選擇面板（取代 confirm 的兩個選項不夠時用）：回傳按下的 key；按取消或點背景回傳 null
function askChoice(title, msg, choices, opts = {}) {
  return new Promise(res => {
    const ov = document.createElement('div');
    ov.className = 'sheet-ov';
    ov.innerHTML = `<div class="sheet choice ${opts.cls || ''}" role="dialog" aria-label="${esc(title)}"><div class="grab"></div>
      <h2>${esc(title)}</h2>${msg ? `<p class="muted">${esc(msg)}</p>` : ''}
      <div class="choices">${choices.map(c => `<button type="button" class="btn block ${c.cls || ''}" data-k="${c.k}">${esc(c.label)}${c.sub ? `<small>${esc(c.sub)}</small>` : ''}</button>`).join('')}
        <button type="button" class="btn block" data-k="">取消</button></div></div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('on'));
    const done = k => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); res(k || null); };
    ov.addEventListener('click', e => { if (e.target === ov) return done(null); const b = e.target.closest('[data-k]'); if (b) done(b.dataset.k); });
  });
}
// 確認面板（v87 取代 confirm）：左「取消」、右邊是動作名稱（刪除類紅底）。回傳 true／false
// v404 所有刪除都問兩次（使用者指定）：紅色動作是刪除、移除、清除、清理、捨棄時，按下後再跳「最後確認」；已經自己寫第二次確認的傳 twice: false
async function askConfirm(msg, opts = {}) {
  const ok = opts.ok || '確定', twice = opts.twice ?? (!!opts.danger && /刪除|移除|清除|清理|捨棄/.test(ok));
  if (!twice) return askConfirm1(msg, opts);
  // v415 刪除類只問一次「最後確認」（使用者：不需要前面那個說明，只要最後確認）
  const verb = (ok.match(/永久刪除|刪除|移除|清除|清理|捨棄/) || ['刪除'])[0];
  return askConfirm1(`確定要${verb}嗎？${/永久|清除/.test(ok) || /無法復原/.test(msg) ? '這個動作無法復原。' : ''}`, { title: '最後確認', ok: verb, cancel: '取消', danger: true });
}
function askConfirm1(msg, { title = '', ok = '確定', cancel = '取消', danger = false } = {}) {
  return new Promise(res => {
    const ov = document.createElement('div');
    ov.className = 'sheet-ov confirm-ov';
    ov.innerHTML = `<div class="sheet confirm" role="alertdialog" aria-label="${esc(title || msg)}">
      ${title ? `<h2>${esc(title)}</h2>` : ''}<p class="cmsg">${esc(msg)}</p>
      ${cbarHTML(esc(ok), { cancel: esc(cancel), cx: 'data-k="0"', ox: 'type="button" data-k="1"', cls: danger ? 'danger' : 'primary' })}</div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('on'));
    const done = v => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); res(v); };
    ov.addEventListener('click', e => { e.stopPropagation(); if (e.target === ov) return done(false); const b = e.target.closest('[data-k]'); if (b) done(b.dataset.k === '1'); });
  });
}
// 日常紀錄／體重：同一隻貓、同一天、內容完全一樣（時間差 30 分鐘內）＝ 重複。
// 回傳 'new'（沒有重複或仍要新增）、舊紀錄（要取代）、null（取消）
const evSig = e => JSON.stringify([e.type, e.type === 'weight' ? +(+e.value || 0).toFixed(2) : e.value ?? null, (e.tags || []).slice().sort(),
  String(e.title || '').trim(), String(e.clinic || '').trim(), String(e.note || '').trim(), String(e.dose || '').trim(), e.vaxItem || '', e.temp ?? null,
  ...['color', 'size', 'count', 'severity', 'route', 'site', 'reaction'].map(k => e[k] ?? null)]);
// 兩筆是不是重複（同一隻貓）：回傳原因，不是就回傳 ''。「檢查重複」（dups.js）與還原（restore.js）共用
const dupBlank = v => v === undefined || v === null || String(v).trim() === '';
function dupReportWhy(a, b) {
  if (!a || !b || a.id === b.id || a.catId !== b.catId) return '';
  if (a.src && a.src === b.src) return '同一份醫院資料';
  if (a.date !== b.date) return '';
  const ks = Object.keys(a.values || {}).filter(k => !dupBlank(a.values[k]) && !dupBlank(b.values?.[k]));
  const same = ks.filter(k => String(a.values[k]).trim() === String(b.values[k]).trim()).length;
  if (same >= 3 && same / ks.length >= 0.8) return `同一天、${same} 項數值相同`;
  const ex = exSameN(a, b);   // 只有陰性陽性結果的報告（PCR 等）也比對（v224）
  return ex ? `同一天、${ex} 項結果相同` : '';
}
function exSameN(a, b) {
  const key = x => exShort(x.name).replace(/\s/g, '') + '|' + String(x.result || '').replace(/\s/g, '');
  const A = (a.extras || []).filter(x => x.name).map(key), Bs = new Set((b.extras || []).filter(x => x.name).map(key));
  if (A.length < 2 || Bs.size < 2) return 0;
  const same = A.filter(k => Bs.has(k)).length;
  return same >= 2 && same / Math.min(A.length, Bs.size) >= 0.8 ? same : 0;
}
const evMins = t => /^\d\d:\d\d/.test(t || '') ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : null;
function dupEventWhy(a, b) {
  if (!a || !b || a.id === b.id || a.catId !== b.catId || a.type !== b.type) return '';
  if (a.src && a.src === b.src) return '同一份醫院資料';
  if (a.date !== b.date) return '';
  if (a.type === 'weight') return a.value != null && b.value != null && Math.abs(+a.value - +b.value) < 0.01 ? '同一天、同樣的體重' : '';
  const ma = evMins(a.time), mb = evMins(b.time);
  return evSig(a) === evSig(b) && (ma == null || mb == null || Math.abs(ma - mb) <= 30) ? '同一天、內容相同' : '';
}
async function checkDupEvent(e) {
  const mins = t => /^\d\d:\d\d/.test(t || '') ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : null;
  const old = (await dbByIdx('events', 'catId', e.catId)).find(o => o.id !== e.id && o.date === e.date && evSig(o) === evSig(e)
    && (mins(o.time) == null || mins(e.time) == null || Math.abs(mins(o.time) - mins(e.time)) <= 30));
  if (!old) return 'new';
  const k = await askChoice('已經有一樣的紀錄', `${fmtDate(old.date)}${old.time ? ' ' + old.time : ''} 已經有一筆內容一模一樣的${evType(old.type).label}紀錄。`, [
    { k: 'replace', label: '取代舊紀錄', sub: '刪除原紀錄，保留本次紀錄', cls: 'primary' },
    { k: 'new', label: '仍要新增一筆', sub: '兩筆都留著' }]);
  return k === 'replace' ? old : k;
}
// 照片編輯：拖曳四個角裁切、兩指或滑桿放大縮小、拖曳移動照片、旋轉 90°。回傳新的 JPEG Blob；取消回傳 null
async function openImageEditor(blob) {
  const orig = await createImageBitmap(blob);
  let src = orig;
  return new Promise(res => {
    const ov = document.createElement('div');
    ov.className = 'imged';
    ov.innerHTML = `<div class="ie-bar"><button type="button" class="btn" data-a="cancel">取消</button><b>編輯照片</b><button type="button" class="btn primary" data-a="ok">完成</button></div>
      <div class="ie-stage"><canvas></canvas><div class="ie-crop"><i data-h="nw"></i><i data-h="ne"></i><i data-h="sw"></i><i data-h="se"></i></div></div>
      <div class="ie-tools"><button type="button" class="btn" data-a="rot">${ic('rotate', 'ic-s')} 旋轉</button>
        <input type="range" min="1" max="5" step="0.01" value="1" aria-label="放大縮小"><button type="button" class="btn" data-a="reset">還原</button></div>
      <p class="ie-hint">拖曳四角裁切，兩指縮放</p>`;
    document.body.appendChild(ov);
    document.body.classList.add('noscroll');
    const stage = $('.ie-stage', ov), cv = $('canvas', ov), cropEl = $('.ie-crop', ov), range = $('input[type=range]', ov);
    const ctx = cv.getContext('2d'), dpr = Math.min(3, window.devicePixelRatio || 1);
    let W = 0, H = 0, fit = 1, z = 1, cx = 0, cy = 0, rect = null;
    const dispW = () => src.width * fit * z, dispH = () => src.height * fit * z;
    const bounds = () => ({ l: cx - dispW() / 2, t: cy - dispH() / 2, r: cx + dispW() / 2, b: cy + dispH() / 2 });
    const layout = () => {
      const bx = stage.getBoundingClientRect(); W = bx.width; H = bx.height;
      cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
      fit = Math.min((W - 32) / src.width, (H - 32) / src.height);
      z = 1; cx = W / 2; cy = H / 2;
      const b = bounds(); rect = { x: b.l, y: b.t, w: b.r - b.l, h: b.b - b.t };
      range.value = 1; draw();
    };
    // 照片一定要蓋滿裁切框：放大倍率有下限、移動有範圍
    const clamp = () => {
      z = Math.min(8, Math.max(z, rect.w / (src.width * fit), rect.h / (src.height * fit)));
      cx = Math.min(rect.x + dispW() / 2, Math.max(rect.x + rect.w - dispW() / 2, cx));
      cy = Math.min(rect.y + dispH() / 2, Math.max(rect.y + rect.h - dispH() / 2, cy));
    };
    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const b = bounds();
      ctx.drawImage(src, b.l, b.t, dispW(), dispH());
      ctx.fillStyle = 'rgba(0,0,0,.55)';   // 裁切框外變暗
      ctx.fillRect(0, 0, W, rect.y); ctx.fillRect(0, rect.y + rect.h, W, H - rect.y - rect.h);
      ctx.fillRect(0, rect.y, rect.x, rect.h); ctx.fillRect(rect.x + rect.w, rect.y, W - rect.x - rect.w, rect.h);
      Object.assign(cropEl.style, { left: rect.x + 'px', top: rect.y + 'px', width: rect.w + 'px', height: rect.h + 'px' });
    };
    const pts = new Map();
    let mode = null, last = null, pinch = null;
    const mid = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
    const local = e => { const bx = stage.getBoundingClientRect(); return { x: e.clientX - bx.left, y: e.clientY - bx.top }; };
    stage.addEventListener('pointerdown', e => {
      stage.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, local(e));
      if (pts.size === 2) { mode = 'pinch'; pinch = { ...mid(), z }; return; }
      const h = e.target.dataset.h;
      mode = h ? 'h:' + h : 'pan'; last = local(e);
    });
    stage.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      const p = local(e); pts.set(e.pointerId, p);
      if (mode === 'pinch' && pts.size === 2) {
        const m = mid(), k = (pinch.z * m.d / pinch.d) / z;
        cx = m.x + (cx - m.x) * k; cy = m.y + (cy - m.y) * k; z *= k;
        cx += m.x - pinch.x; cy += m.y - pinch.y; pinch.x = m.x; pinch.y = m.y;
      } else if (mode === 'pan') { cx += p.x - last.x; cy += p.y - last.y; last = p; }
      else if (mode?.startsWith('h:')) {
        const h = mode.slice(2), b = bounds(), MIN = 48;
        const L = Math.max(b.l, 0), T = Math.max(b.t, 0), R = Math.min(b.r, W), B = Math.min(b.b, H);
        let { x, y, w, h: hh } = rect, x2 = x + w, y2 = y + hh;
        if (h.includes('w')) x = Math.min(x2 - MIN, Math.max(L, p.x));
        if (h.includes('e')) x2 = Math.max(x + MIN, Math.min(R, p.x));
        if (h.includes('n')) y = Math.min(y2 - MIN, Math.max(T, p.y));
        if (h.includes('s')) y2 = Math.max(y + MIN, Math.min(B, p.y));
        rect = { x, y, w: x2 - x, h: y2 - y };
      }
      clamp(); range.value = z; draw();
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2 && mode === 'pinch') { mode = pts.size ? 'pan' : null; last = pts.size ? [...pts.values()][0] : null; } if (!pts.size) mode = null; };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    range.oninput = () => {
      const k = +range.value / z, m = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
      cx = m.x + (cx - m.x) * k; cy = m.y + (cy - m.y) * k; z *= k; clamp(); draw();
    };
    const finish = out => { ov.remove(); document.body.classList.remove('noscroll'); window.removeEventListener('resize', layout); res(out); };
    ov.addEventListener('click', async e => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'cancel') finish(null);
      if (a === 'reset') { src = orig; layout(); }
      if (a === 'rot') {   // 順時針轉 90°
        const c = document.createElement('canvas'); c.width = src.height; c.height = src.width;
        const g = c.getContext('2d'); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(src, 0, 0);
        src = await createImageBitmap(c); layout();
      }
      if (a === 'ok') {
        const s = fit * z, b = bounds();
        const sx = Math.max(0, (rect.x - b.l) / s), sy = Math.max(0, (rect.y - b.t) / s);
        const sw = Math.min(src.width - sx, rect.w / s), sh = Math.min(src.height - sy, rect.h / s);
        const k = Math.min(1, 3000 / Math.max(sw, sh));   // 太大就縮小，避免手機記憶體不夠
        const c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = Math.round(sh * k);
        c.getContext('2d').drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
        c.toBlob(bl => finish(bl), 'image/jpeg', 0.9);
      }
    });
    window.addEventListener('resize', layout);
    requestAnimationFrame(layout);
  });
}

// 面板往下滑關閉（v118）：從面板頂端（面板內容沒有往下捲時）往下拉，超過 1/4 高度或快速一甩就關閉，等於按取消／點背景
(() => {
  let st = null;
  const SKIP = 'input[type=range], textarea, canvas, .crop-wrap, .crop-stage, .ie-stage, .scroll, .chips-nav, .sheetcats, .usecats';
  document.addEventListener('touchstart', e => {
    st = null;
    const sh = e.target.closest && e.target.closest('.sheet-ov.on > .sheet:not(.confirm)');
    if (!sh || e.touches.length > 1 || e.target.closest(SKIP) || sh.querySelector('.crop-stage, .ie-stage')) return;
    st = { sh, y: e.touches[0].clientY, x: e.touches[0].clientX, t: Date.now(), drag: false, dy: 0 };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!st) return;
    if (!st.drag && e.target.closest?.('.reordering')) { st = null; return; }   // v439 正在長按拖曳附件時不關面板
    const t = e.touches[0], dy = t.clientY - st.y, dx = t.clientX - st.x;
    if (!st.drag) {
      if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
      if (dy <= 0 || Math.abs(dx) > Math.abs(dy) || st.sh.scrollTop > 0) { st = null; return; }
      st.drag = true; st.sh.style.transition = 'none';
    }
    e.preventDefault();
    st.dy = Math.max(0, t.clientY - st.y); st.sh.style.transform = `translateY(${st.dy}px)`;
  }, { passive: false });
  const end = () => {
    const s = st; st = null;
    if (!s || !s.drag) return;
    s.sh.style.transition = '';
    const fast = s.dy > 40 && s.dy / Math.max(1, Date.now() - s.t) > 0.5;
    if (s.dy > Math.min(160, s.sh.offsetHeight * 0.25) || fast) {
      const ov = s.sh.parentNode;
      s.sh.style.transform = 'translateY(100%)';
      ov.dispatchEvent(new MouseEvent('click', { bubbles: true }));   // 各面板點背景＝取消
      // 面板沒有關（例如要先確認）就彈回來
      setTimeout(() => { if (document.body.contains(ov) && ov.classList.contains('on')) s.sh.style.transform = ''; }, 350);
    } else s.sh.style.transform = '';
  };
  document.addEventListener('touchend', end);
  document.addEventListener('touchcancel', end);
})();

// 常見手勢（v121，一般 App 預設的小動作）
(() => {
  const standalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches || window.FORCE_EDGE_BACK;
  const overlayOpen = () => document.querySelector('.sheet-ov, .viewer, .imged');
  // ① 從螢幕左邊緣往右滑＝返回（只在加到主畫面的 App 裡；Safari 瀏覽器本身已經有這個手勢）
  let eb = null;
  document.addEventListener('touchstart', e => {
    eb = null;
    const back = $('#back');
    if (e.touches.length !== 1 || e.touches[0].clientX > 22 || !standalone() || overlayOpen() || !back || back.hidden) return;
    eb = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), on: false, dx: 0, app: $('#app') };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!eb) return;
    const dx = e.touches[0].clientX - eb.x, dy = e.touches[0].clientY - eb.y;
    if (!eb.on) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (dx <= 0 || Math.abs(dy) > dx) { eb = null; return; }
      eb.on = true; eb.app.style.transition = 'none';
    }
    e.preventDefault();
    eb.dx = Math.max(0, dx); eb.app.style.transform = `translateX(${eb.dx}px)`; eb.app.style.opacity = String(1 - Math.min(0.4, eb.dx / innerWidth));
  }, { passive: false });
  const ebEnd = () => {
    const s = eb; eb = null;
    if (!s || !s.on) return;
    const go = s.dx > innerWidth * 0.3 || (s.dx > 50 && s.dx / Math.max(1, Date.now() - s.t) > 0.5);
    s.app.style.transition = 'transform .2s ease-out, opacity .2s ease-out';
    if (go) {
      s.app.style.transform = `translateX(${innerWidth}px)`;
      setTimeout(() => { s.app.style.transition = 'none'; s.app.style.transform = ''; s.app.style.opacity = ''; const bk = $('#back');
        if (pageLeaveAsk()) return;   // v624
        // v451 返回鍵被頁面接手時（有未儲存修改的設定、日常紀錄類型、報告編輯）照返回鍵的處理，會先問要不要放棄
        if (bk.onclick) return bk.onclick({ preventDefault() {}, stopPropagation() {} });
        window._goBack = bk.getAttribute('href') || bk.dataset.lkh || '#/'; location.hash = window._goBack; }, 180);
    } else { s.app.style.transform = ''; s.app.style.opacity = ''; }
  };
  document.addEventListener('touchend', ebEnd);
  document.addEventListener('touchcancel', ebEnd);

  /* v326 主畫面 App 擋掉 iOS 內建的「左邊緣滑動返回」：內建手勢照瀏覽紀錄一頁一頁退，會退到別的分頁或舊版本留下的紀錄
     （更新版本重新載入後，之前的瀏覽紀錄還在）。改成只用上面 ① 自己的返回（照左上角返回鍵回到所屬的上一層，分頁最上層沒有返回）。
     擋法：手指從最左邊 16px 內按下時 preventDefault（iOS 只認這個）；因此點一下要自己補 click，上下滑要自己捲動 */
  let eg = null;
  const scrollerOf = el => {
    for (let n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      const st = getComputedStyle(n);
      if (/(auto|scroll)/.test(st.overflowY) && n.scrollHeight > n.clientHeight + 1) return n;
    }
    return null;
  };
  document.addEventListener('touchstart', e => {
    eg = null;
    if (e.touches.length !== 1 || e.touches[0].clientX > 16 || !standalone()) return;
    const t = e.touches[0];
    e.preventDefault();
    eg = { x: t.clientX, y: t.clientY, ly: t.clientY, t: Date.now(), moved: false, sc: scrollerOf(e.target) };
  }, { passive: false });
  document.addEventListener('touchmove', e => {
    if (!eg || eb?.on) return;
    const t = e.touches[0], dy = t.clientY - eg.y;
    if (Math.abs(t.clientX - eg.x) > 10 || Math.abs(dy) > 10) eg.moved = true;
    if (Math.abs(dy) > Math.abs(t.clientX - eg.x)) { const d = eg.ly - t.clientY; if (eg.sc) eg.sc.scrollTop += d; else window.scrollBy(0, d); }
    eg.ly = t.clientY;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    const g = eg; eg = null;
    if (!g || g.moved || Date.now() - g.t > 600) return;
    const el = document.elementFromPoint(g.x, g.y);
    if (!el) return;
    if (el.matches('input, textarea, select')) el.focus();
    el.click();
  });

  // ② 再點一次目前的底部分頁：已經在這一頁就捲回最上面
  document.addEventListener('click', e => {
    const a = e.target.closest('.bottomnav a.on');
    if (!a) return;
    const h = location.hash || '#/', href = a.getAttribute('href') || a.dataset.lkh;
    const root = href === '#/' ? (h === '#/' || h === '#') : h === href;   // v343 只有已經在預設畫面才是「捲回最上面」，其他情況一律回預設畫面
    // v593 日曆：點底部的日曆一律選今天（已經在日曆但選的不是今天，例如隔天才切回 App、或畫面還停在別天，就重畫）
    if (root && href === '#/cal' && !document.querySelector('.cal .day.sel.today')) { e.preventDefault(); goReplace(href); toY(0); return; }
    if (root) { e.preventDefault(); if (scrollY > 0) scrollTo({ top: 0, behavior: 'smooth' }); }
  });

  // ③ 點輸入框以外的地方收起鍵盤
  document.addEventListener('touchstart', e => {
    const ae = document.activeElement;
    if (!ae || !/^(INPUT|TEXTAREA)$/.test(ae.tagName) || /^(checkbox|radio|range|file|button|submit)$/.test(ae.type)) return;
    if (e.target.closest('input, textarea, select, label, button, a, [contenteditable], .stepper, .chips')) return;
    ae.blur();
  }, { passive: true });

  // ④ 實體鍵盤 Esc：關掉最上層的面板或看照片
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const ovs = document.querySelectorAll('.sheet-ov.on'), v = document.querySelector('.viewer');
    if (ovs.length) ovs[ovs.length - 1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    else if (v) v.querySelector('[data-a=close]')?.click();
  });
})();

/* ---------- v186 自己的日期選擇（取代 iPhone 原生的日期面板） ----------
   原生面板點年份月份、選好後按打勾會直接關掉，還沒選到日子。改成：點任何日期欄位開這個面板，
   點上方「2026年10月 ⌄」切到年份月份，選了月份回到那個月的月曆，點日子才填入並關閉。
   欄位本身仍是 input[type=date]（值、min／max、input／change 事件都照舊），所以各頁的程式不用改。 */
function openDatePicker(inp) {
  if (!inp || inp.disabled || document.querySelector('.sheet.dpick')) return;   // v414 只認日期面板（原本新增報告頁的按鈕也叫 dpick，日期欄打不開）
  const t = today(), cur = /^\d{4}-\d\d-\d\d$/.test(inp.value) ? inp.value : '';
  const min = inp.min || '', max = inp.max || '';
  let y = +(cur || (max && max < t ? max : t)).slice(0, 4), m = +(cur || (max && max < t ? max : t)).slice(5, 7), mode = 'day';
  const ty = +t.slice(0, 4);
  const yLo = min ? +min.slice(0, 4) : Math.min(ty - 30, y), yHi = max ? +max.slice(0, 4) : Math.max(ty + 5, y);
  const p2 = n => String(n).padStart(2, '0'), ok = d => (!min || d >= min) && (!max || d <= max);
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<div class="sheet calsheet dpick" role="dialog" aria-label="選擇日期"><div class="grab"></div><div class="dpbody"></div>
    ${cbarHTML('', { okEl: (!inp.required && cur ? '<button type="button" class="btn" data-a="clear">清除</button>' : '') + (ok(t) ? '<button type="button" class="btn tint" data-a="today">今天</button>' : '') })}</div>`;
  const body = $('.dpbody', ov);
  const draw = () => {
    if (mode === 'day') {
      const first = new Date(y, m - 1, 1).getDay(), days = new Date(y, m, 0).getDate();
      const prevOk = !min || `${y}-${p2(m)}` > min.slice(0, 7), nextOk = !max || `${y}-${p2(m)}` < max.slice(0, 7);
      let g = '';
      for (let i = 0; i < first; i++) g += '<span></span>';
      for (let d = 1; d <= days; d++) {
        const k = `${y}-${p2(m)}-${p2(d)}`;
        g += `<button type="button" data-d="${k}" class="${k === cur ? 'on' : ''} ${k === t ? 'now' : ''}" ${ok(k) ? '' : 'disabled'}>${d}</button>`;
      }
      body.innerHTML = `<div class="dphd"><button type="button" class="dpym" data-a="ym">${y}年${m}月 ${ic('chev', 'ic-s')}</button>
        <span class="dpnav"><button type="button" data-a="prev" aria-label="上個月" ${prevOk ? '' : 'disabled'}>‹</button><button type="button" data-a="next" aria-label="下個月" ${nextOk ? '' : 'disabled'}>›</button></span></div>
        <div class="dpwk">${'日一二三四五六'.split('').map(w => `<span>${w}</span>`).join('')}</div><div class="dpgrid">${g}</div>`;
    } else {
      const yrs = []; for (let i = yLo; i <= yHi; i++) yrs.push(i);   // v218 小的年份在左、大的在右
      const keep = $('.yrs', ov)?.scrollLeft;   // v562 點別的年份重畫時先記住捲動位置，不會先跳回最左邊（1997）再捲回來
      body.innerHTML = `<div class="dphd"><button type="button" class="dpym on" data-a="day">${y}年${m}月 ${ic('chev', 'ic-s flip')}</button></div>
        <div class="yrs">${yrs.map(i => `<button type="button" data-yr="${i}" class="${i === y ? 'on' : ''}">${i}</button>`).join('')}</div>
        <div class="mgrid">${Array.from({ length: 12 }, (_, i) => { const k = `${y}-${p2(i + 1)}`;
          const dis = (min && k < min.slice(0, 7)) || (max && k > max.slice(0, 7));
          return `<button type="button" data-mon="${i + 1}" class="${i + 1 === m ? 'on' : ''} ${k === t.slice(0, 7) ? 'now' : ''}" ${dis ? 'disabled' : ''}>${i + 1} 月</button>`; }).join('')}</div>`;
      // v552 年份直接算 scrollLeft 置中（iOS 上 scrollIntoView 在面板動畫中常沒作用，停在最左邊 1996）
      if (keep != null) $('.yrs', ov).scrollLeft = keep;
      const ctr = () => { const w = $('.yrs', ov), o = $('.yrs .on', ov); if (!w || !o) return;
        const wr = w.getBoundingClientRect(), orr = o.getBoundingClientRect();
        w.scrollLeft += (orr.left + orr.width / 2) - (wr.left + wr.width / 2); };
      ctr(); requestAnimationFrame(ctr); setTimeout(ctr, 260);
    }
  };
  const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  const set = v => { inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); close(); };
  ov.addEventListener('click', e => {
    if (e.target === ov) return close();
    const a = e.target.closest('[data-a]')?.dataset.a, b = e.target.closest('button');
    if (a === 'cancel') return close();
    if (a === 'clear') return set('');
    if (a === 'today') return set(t);
    if (a === 'ym') { mode = 'ym'; return draw(); }
    if (a === 'day') { mode = 'day'; return draw(); }
    if (a === 'prev' || a === 'next') { m += a === 'prev' ? -1 : 1; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } return draw(); }
    if (b?.dataset.yr) { y = +b.dataset.yr; return draw(); }
    // 選了月份：回到那個月的月曆，讓使用者再點日子
    if (b?.dataset.mon) { m = +b.dataset.mon; mode = 'day'; return draw(); }
    if (b?.dataset.d && !b.disabled) return set(b.dataset.d);
  });
  draw();
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
}
(() => {
  const isDate = el => el && el.tagName === 'INPUT' && el.type === 'date' && !el.disabled;
  let sx = 0, sy = 0, last = 0;
  const open = inp => { if (Date.now() - last < 500) return; last = Date.now(); inp.blur(); openDatePicker(inp); };
  document.addEventListener('touchstart', e => { const p = e.touches[0]; sx = p.clientX; sy = p.clientY; }, { capture: true, passive: true });
  // 觸控：放開時擋掉原生面板（沒有拖動才算點一下）
  document.addEventListener('touchend', e => {
    if (!isDate(e.target)) return;
    const p = e.changedTouches[0]; if (Math.abs(p.clientX - sx) > 10 || Math.abs(p.clientY - sy) > 10) return;
    e.preventDefault(); open(e.target);
  }, { capture: true, passive: false });
  document.addEventListener('mousedown', e => { if (isDate(e.target)) e.preventDefault(); }, true);
  document.addEventListener('click', e => { if (isDate(e.target)) { e.preventDefault(); open(e.target); } }, true);
  // 點欄位旁的文字（label）或用鍵盤移到欄位時也開自己的面板
  document.addEventListener('focusin', e => { if (isDate(e.target)) open(e.target); });
  document.addEventListener('keydown', e => { if (isDate(e.target) && !['Tab', 'Escape'].includes(e.key)) e.preventDefault(); }, true);
})();

// v482 左上角返回：記下要去的網址，換頁時當成「返回」處理（見 hashchange）
/* ---------- v624 填到一半離開：先問要不要儲存（使用者同意） ----------
   比「第一次碰到表單之前」和「現在」的內容：打字、選項、加減、照片都算；改了又改回來不算。搜尋格、上方換貓咪和分頁不算。 */
function formSnap(f) {
  const v = $$('input, select, textarea', f).filter(i => i.id !== 'symq' && i.type !== 'file' && !i.closest('[hidden] .tagadd')).map(i => i.type === 'checkbox' || i.type === 'radio' ? (i.checked ? '✓' + (i.name || i.className) : '') : i.value.trim());
  const c = $$('.on', f).filter(x => x.matches('button, a') && !x.closest('.sheetcats, .toiseg, .ltabs, [data-wu], .wunits, .chart')).map(x => x.textContent.trim());
  const n = $$('.step b, .stepper b, #lcnt, #sxcnt', f).map(x => x.textContent.trim());
  return [...v, ...c, ...n, $$('.photos img, .photos video, .photos .ph:not(.addm)', f).length, f._extra ? f._extra() : ''].map(String).filter(x => x && x !== '0').join('\n');
}
['pointerdown', 'touchstart', 'mousedown', 'keydown', 'focusin', 'click'].forEach(t => document.addEventListener(t, e => {
  const f = e.target.closest && e.target.closest('form'); if (f && f._snap == null) f._snap = formSnap(f);
}, { capture: true, passive: true }));
const formChanged = f => !!f && f._snap != null && formSnap(f) !== f._snap;
const askLeave = () => askChoice('內容還沒儲存', '', [{ k: 'save', label: '儲存', cls: 'primary' }, { k: 'drop', label: '不儲存，直接離開' }]);
// 整頁表單（看診、用品、貓咪資料…）的「取消」、左上角返回、左邊緣滑動；回傳 true＝這裡接手
function pageLeaveAsk() {
  const f = $('#f');
  if (!f || f._ownLeave || f._leaveOK || !formChanged(f)) return false;
  askLeave().then(k => {
    if (k === 'save') { const b = $('.sbbtns .primary', f); if (b && b.disabled) toast($('#savehint')?.textContent || '還有必填的內容沒填'); else b?.click(); }
    if (k === 'drop') { f._leaveOK = true; window._formDirty = false; $('#back')?.click(); }
  });
  return true;
}
document.addEventListener('click', ev => {
  if (ev.target.closest && ev.target.closest('#back, [data-cancel]') && pageLeaveAsk()) { ev.preventDefault(); ev.stopImmediatePropagation(); }
}, true);
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('#back');
  if (b && !b.hidden) window._goBack = b.getAttribute('href') || b.dataset.lkh || null;
}, true);
// 表單底部的「取消」（v210）＝左上角返回
document.addEventListener('click', ev => {
  if (!ev.target.closest('[data-cancel]')) return;
  ev.preventDefault();
  const b = $('#back');
  if (b && !b.hidden && (b.getAttribute('href') || b.dataset.lkh)) b.click(); else history.back();
});

/* ---------- v214 長按不跳出 Safari 的連結預覽（打開／加入閱讀列表／拷貝連結），比較像 App ----------
   iPhone 長按 <a href> 一定會出現網址預覽，CSS 擋不住。手指按下時先把 app 內部連結（# 開頭）的 href 拿掉，
   這樣長按時它不是連結；點一下時由這裡換頁，之後再把 href 放回去（其他程式照常讀得到）。外部連結、下載不處理。 */
(() => {
  let held = null, timer = 0;
  const restore = () => { clearTimeout(timer); if (held && held.dataset.lkh != null) { held.setAttribute('href', held.dataset.lkh); delete held.dataset.lkh; } held = null; };
  document.addEventListener('touchstart', ev => {
    restore();
    const a = ev.target.closest && ev.target.closest('a[href^="#"]');
    if (!a || a.hasAttribute('download') || a.target) return;
    held = a; a.dataset.lkh = a.getAttribute('href'); a.removeAttribute('href');
  }, { capture: true, passive: true });
  const later = () => { clearTimeout(timer); timer = setTimeout(restore, 700); };
  document.addEventListener('touchend', later, { capture: true, passive: true });
  document.addEventListener('touchcancel', later, { capture: true, passive: true });
  // 點一下：等這次點擊的所有處理都跑完（v216：原本在 document 上先跑，後面載入的處理〔例如草稿卡片的刪除〕還沒 preventDefault 就換頁了），
  // 沒有被擋下才換頁。href 也等點擊處理完才放回，避免瀏覽器自己再換一次頁。
  document.addEventListener('click', ev => {
    const a = ev.target.closest && ev.target.closest('a[data-lkh]');
    if (!a) return;
    const h = a.dataset.lkh;
    clearTimeout(timer);
    setTimeout(() => {
      if (held === a) restore(); else if (a.dataset.lkh != null) { a.setAttribute('href', a.dataset.lkh); delete a.dataset.lkh; }
      if (ev.defaultPrevented || !h || h === '#') return;
      if (location.hash === h) { if (typeof goReplace === 'function') goReplace(h); } else if (a.closest('.bottomnav')) tabGo(h); else location.hash = h;
    }, 0);
  });
  // 沒有觸控（滑鼠、外接鍵盤）時點底部選單：一樣用 tabGo
  document.addEventListener('click', ev => {
    const a = ev.target.closest && ev.target.closest('.bottomnav a[href]');
    if (!a || ev.defaultPrevented) return;
    ev.preventDefault(); tabGo(a.getAttribute('href'));
  });
})();
/* v322 底部選單切換分頁不留在瀏覽紀錄裡（取代目前這一筆）：iPhone 從邊緣滑動返回時，不會在貓咪、紀錄、管理、日曆、設定之間
   照「上次點的順序」亂跳；分頁裡點進去的次頁面（報告、編輯…）照常可以返回到所屬的分頁 */
// v343 不論在哪一頁（報告詳情、編輯、子分頁、篩選…），點底部選單一律直接到那個選單的預設畫面（原本先 history.go 退回最上層，
// iPhone 主畫面 app 偶爾退不回去，看起來像按了沒反應）
function tabGo(h) {
  if (!h) return;
  window._tabTarget = null;
  if ((location.hash || '#/') === h) { goReplace(h); toY(0); return; }
  _histD = 0; window._tabNav = true; navReplace(h);
}

try { localStorage.removeItem('catlab-fwp'); } catch {}   // v250 字重預覽已結束（選定範例風格），清掉試用時存的選項

/* v299 螢幕保持不鎖定（還原等長時間工作）：可以重疊呼叫，全部結束才放開；切回前景時重新要求 */
let _wakeN = 0, _wakeL = null;
async function keepAwake(on) {
  _wakeN = Math.max(0, _wakeN + (on ? 1 : -1));
  try {
    if (!_wakeN) { const w = _wakeL; _wakeL = null; await w?.release(); return; }
    if (!_wakeL && navigator.wakeLock && document.visibilityState === 'visible') {
      _wakeL = await navigator.wakeLock.request('screen');
      _wakeL.addEventListener('release', () => { _wakeL = null; });
    }
  } catch (e) { _wakeL = null; }
}
document.addEventListener('visibilitychange', () => { if (_wakeN && !_wakeL && document.visibilityState === 'visible') { _wakeN--; keepAwake(true); } });

/* v529 使用者要求拿掉全 App 的「選填」（必填已經有 *，沒有 * 就是選填）；v433 把括號選填轉成灰色小字的程式一併刪除 */

// v530 預覽 pv=em（demo.html?pv=em 才有 pvEm）：表單、面板裡的藍色「編輯」小字收進右上角編輯模式
const pvEmOn = () => true;   // v531 使用者確認：表單、面板的藍色「編輯」小字全部收進右上角編輯模式（原本只在預覽 pv=em 啟用）
// v531 空白畫面統一（使用者：拿掉圖案、文字和位置一樣）：沒有資料一律「還沒有紀錄」、篩選後沒有一律「沒有符合的紀錄」，底下不放說明小字（使用者要求）；紀錄頁各分頁的空白文字放在同一個高度（分頁列下面固定距離）
function emptyAlign() {
  const t = document.querySelector('.mtabs'); if (!t || !t.getClientRects().length) return;
  const e = [...document.querySelectorAll('.empty')].find(x => x.getClientRects().length && !x.closest('.card, .sheet-ov'));
  if (!e) return;
  // 用上方留白（padding）調：margin 會和上一個東西的下邊距重疊，算出來的位置會差幾 px
  e.style.paddingTop = '';
  const pt = parseFloat(getComputedStyle(e).paddingTop) || 0;
  const d = t.getBoundingClientRect().bottom + 180 - (e.getBoundingClientRect().top + pt);
  if (d > 0) e.style.paddingTop = (pt + d) + 'px';
}
let emptyT = 0;
new MutationObserver(() => { if (!emptyT) emptyT = requestAnimationFrame(() => { emptyT = 0; emptyAlign(); }); }).observe(document.documentElement, { childList: true, subtree: true });
addEventListener('resize', () => emptyAlign());
const pvNamesOn = () => typeof pvNames === 'function' && pvNames();   // v531 預覽：品牌點了開品牌面板（不再展開＋「修改品牌名稱」列）
const pvBreedOn = () => true;   // v531 使用者同意：品種輸入框的建議清單正式啟用
// v530 預覽 pvBreed：輸入框下面的建議清單（像搜尋框）：點了列出全部，打字只留包含那幾個字的，點一下填入；清單沒有的也可以自己打
function acWire(inp, list, all) {
  const box = inp.closest('.acwrap');
  const hl = (t, q) => { const i = q ? t.toLowerCase().indexOf(q.toLowerCase()) : -1; return i < 0 ? esc(t) : esc(t.slice(0, i)) + '<b>' + esc(t.slice(i, i + q.length)) + '</b>' + esc(t.slice(i + q.length)); };
  const show = () => {
    const q = inp.value.trim(), hits = all.filter(t => !q || t.toLowerCase().includes(q.toLowerCase()));
    if (!hits.length || (hits.length === 1 && hits[0] === q)) { list.hidden = true; return; }
    list.innerHTML = hits.map(t => `<button type="button" data-v="${esc(t)}" class="${t === q ? 'on' : ''}"><span>${hl(t, q)}</span>${t === q ? ic('check', 'ic-s') : ''}</button>`).join('');
    list.hidden = false; list.scrollTop = 0;
  };
  // 打開時把輸入框捲到畫面上方，清單才不會被鍵盤蓋住
  inp.addEventListener('focus', () => { show(); setTimeout(() => { const t = inp.getBoundingClientRect().top - 72; if (t > 0) window.scrollBy({ top: t, behavior: 'smooth' }); }, 250); });
  inp.addEventListener('input', show);
  inp.addEventListener('blur', () => setTimeout(() => { if (!box.contains(document.activeElement)) list.hidden = true; }, 150));
  list.addEventListener('pointerdown', e => e.preventDefault());   // 點清單時輸入框不先失去焦點
  list.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; inp.value = b.dataset.v; inp.dispatchEvent(new Event('input', { bubbles: true })); list.hidden = true; inp.blur(); });
}
// v534 長按（0.5 秒、手指沒移動）：觸發後擋掉放開時的點擊，也擋掉 iOS 長按連結的預覽選單
function onLongPress(el, fn, ms = 500) {
  let t = 0, x = 0, y = 0, fired = 0;
  const clear = () => { clearTimeout(t); t = 0; };
  el.addEventListener('pointerdown', e => { if (e.button > 0 || e.target.closest('button, input, select')) return; x = e.clientX; y = e.clientY; clear(); t = setTimeout(() => { t = 0; fired = Date.now(); navigator.vibrate?.(10); fn(e); }, ms); });
  el.addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - x, e.clientY - y) > 10) clear(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, clear));
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('click', e => { if (Date.now() - fired < 700) { e.preventDefault(); e.stopPropagation(); } }, true);
}
// v537 每個日期格後面都有「清除」（使用者：要講幾次）。iPhone 的日期格自己清不掉；用品畫面已經自己畫好清除（dwrap／bexp…），其他頁面在這裡統一補上。
// v538 必填的日期（required）不要清除（使用者：一定要填的日期旁邊不需要清除），日期格延伸到這一列最右邊：用品畫面自己畫的清除（.dclr／.xclr）也在這裡拿掉，
// 外層加 nclr（CSS 讓格子佔滿原本清除的那一欄）。篩選用的日期區間（drange）和提醒頁（旁邊的「清除」是一般按鈕）不加。
const DCLR_SKIP = '.dwrap, .bexp, .sdm, .usdate, .xrow, .uslist, .opc, .drange, .cmpdates, .dcw';
// v568 全 app 的日期格共用同一個顯示（使用者：一樣的排版寫在一起，改一個就是改全部）：iPhone 原生日期格會顯示「2027年10月26日」，
// 在上面蓋一層自己的文字：放得下就寫 2027/10/26（二）（使用者指定，多了星期幾比較好對行程），放不下（和時間並排、用品的 148 格）就寫 2027/10/26；
// 沒填寫「年 / 月 / 日」。點了照常開日期選擇。用品畫面（v117 起就這樣顯示）的日期格加 sdm（清除由用品畫面自己畫）
const _dateValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
const dateFaceTxt = (v, wk) => { const m = String(v || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); if (!m) return v || '';
  const s = `${m[1]}/${m[2].padStart(2, '0')}/${m[3].padStart(2, '0')}`; return wk ? `${s}（${'日一二三四五六'[new Date(+m[1], m[2] - 1, +m[3]).getDay()]}）` : s; };
// v617 頂列實際高度（含瀏海）放進 --tbh，紀錄頁的頭像＋分頁固定在它下面
(() => { const tb = document.querySelector('.topbar'); if (!tb) return;
  const set = () => { const h = tb.getBoundingClientRect().height; if (h) document.documentElement.style.setProperty('--tbh', h + 'px'); };
  set(); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(set).observe(tb); else addEventListener('resize', set); })();
const _dfRO = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(es => es.forEach(e => e.target._dfUpd?.())) : null;
// v571／v574 舊規則：日期自己一列才放星期幾。
// v591 改成用寬度判斷（使用者：格子長度超過畫面一半的日期都加上星期幾）：日期格比畫面寬度的一半寬就放星期幾，否則不放。
// 量過全 app 37 個日期格（390、320 寬）：原本自己一列的都超過一半，並排的（日期｜時間、用品 148 格）都不到一半，只有新增文件的日期（後面有清除）多了星期幾
const dfWide = inp => { const r = inp.getBoundingClientRect(); if (!r.width) return true;
  return r.width > (document.documentElement.clientWidth || innerWidth) / 2; };
// 畫面排好之後（換頁、面板打開、欄位顯示／隱藏）重新判斷一次：第一次畫的時候還沒排版，並排與否會算錯
let _dfT = 0; const dfAll = () => { clearTimeout(_dfT); _dfT = setTimeout(() => document.querySelectorAll('.sdw').forEach(w => w._dfUpd?.()), 80); };
new MutationObserver(ms => { if (ms.some(m => m.type === 'attributes' || [...m.addedNodes, ...m.removedNodes].some(n => n.nodeType === 1 && !n.matches?.('.sdv, .sugg')))) dfAll(); })
  .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
addEventListener('resize', dfAll);
function dateFace(inp) {
  if (inp.dataset.sd || inp.type !== 'date') return inp.closest('.sdw') || inp;
  inp.dataset.sd = '1';
  const w = document.createElement('span'); w.className = 'sdw';
  if (inp.closest('.supf, .cdone, .rstock, .usesheet') || /^#\/suppl/.test(location.hash)) w.classList.add('sdm');
  inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
  const t = document.createElement('span'); t.className = 'sdv'; t.setAttribute('aria-hidden', 'true'); w.appendChild(t);
  const upd = () => { const v = _dateValue.get.call(inp), cs = getComputedStyle(inp);
    t.style.paddingLeft = cs.paddingLeft; t.style.paddingRight = cs.paddingRight; t.style.fontSize = cs.fontSize;
    t.style.justifyContent = cs.textAlign === 'center' ? 'center' : 'flex-start';
    t.classList.toggle('ph', !v);
    if (!v) { t.textContent = '年 / 月 / 日'; return; }
    t.style.letterSpacing = '';
    const al = dfWide(inp); t.textContent = dateFaceTxt(v, al);
    const over = () => t.clientWidth && t.scrollWidth > t.clientWidth + 1;
    if (!over()) return;
    // v574 要放星期幾的一定要有（v591 起＝寬度超過畫面一半）：放不下就縮小左右留白、字距、字級，不拿掉星期
    if (cs.textAlign === 'center') { t.style.paddingLeft = t.style.paddingRight = '4px'; }
    if (over()) t.style.letterSpacing = '-0.02em';
    for (let fs = parseFloat(cs.fontSize) - 1; over() && fs >= 12; fs--) t.style.fontSize = fs + 'px'; };
  w._dfUpd = upd;
  // 程式改值（例如「清除」、帶入草稿）時也要更新顯示的文字
  Object.defineProperty(inp, 'value', { configurable: true, get() { return _dateValue.get.call(this); }, set(v) { _dateValue.set.call(this, v); upd(); } });
  inp.addEventListener('input', upd); inp.addEventListener('change', upd); upd();
  _dfRO?.observe(w);
  return w;
}
function addDateClears(root) {
  if (!root || !root.querySelectorAll) return;
  const list = root.matches?.('input[type=date]') ? [root] : root.querySelectorAll('input[type=date]');
  list.forEach(inp => {
    const node = dateFace(inp);
    if (inp.required) {
      { const g = inp.closest('.grid2'); if (g && g.querySelector('.dcw')) g.classList.add('gdt'); }   // v554 日期｜時間並排：時間格短一點、「清除／現在」在時間格後面（使用者從預覽改）
      const p = node.parentElement;
      if (p && !p.classList.contains('nclr') && p.querySelector(':scope > .dclr, :scope > .xclr')) { p.querySelectorAll(':scope > .dclr, :scope > .xclr').forEach(b => b.remove()); p.classList.add('nclr'); }
      return;
    }
    if (node.matches('.sdm') || node.parentElement?.closest(DCLR_SKIP) || inp.classList.contains('remdate') || inp.dataset.noclr != null || inp.type !== 'date') return;
    const w = document.createElement('div'); w.className = 'dcw';
    if (inp.style.flex) { w.style.flex = inp.style.flex; inp.style.flex = ''; }
    inp.closest('.grid2')?.classList.add('g1');   // 兩欄並排放不下「日期＋清除」：改成一列一個，清除都在最右欄
    node.replaceWith(w); w.appendChild(node);
    w.insertAdjacentHTML('beforeend', '<button type="button" class="gclr" data-clr tabindex="-1">清除</button>');
  });
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.dcw > .gclr'); if (!b || b.hasAttribute('data-tclr')) return;
  e.preventDefault(); e.stopPropagation();
  const inp = b.parentElement.querySelector('input[type=date]');
  if (!inp || inp.required || inp.disabled || inp.readOnly || !inp.value) return;
  inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
}, true);
new MutationObserver(ms => { for (const m of ms) m.addedNodes.forEach(n => { if (n.nodeType === 1) addDateClears(n); }); }).observe(document.documentElement, { childList: true, subtree: true });
// v536 長按就地選單（使用者選 F）：背景模糊、被按的卡片浮起來，選單出現在卡片下方（放不下就放上方）。items: [{k, label, icon, danger}]，回傳 k 或 null
function openCtxMenu(card, items) {
  return new Promise(res => {
    const r = card.getBoundingClientRect(), vh = window.innerHeight, gap = 10, mh = items.length * 44, top0 = (document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0) + 8;
    const ov = document.createElement('div'); ov.className = 'sheet-ov ctx-ov';
    const cl = card.cloneNode(true); cl.classList.add('ctx-card'); cl.removeAttribute('id');
    const m = document.createElement('div'); m.className = 'ctx-menu'; m.setAttribute('role', 'menu');
    m.innerHTML = items.map(it => `<button type="button" role="menuitem" data-k="${it.k}" class="${it.danger ? 'red' : ''}"><span>${esc(it.label)}</span>${it.icon ? ic(it.icon) : ''}</button>`).join('');
    // 卡片位置：下方放得下選單就原地；放不下時放卡片上方；兩邊都放不下就把卡片往上移
    let ct = Math.max(top0, r.top), mt = ct + r.height + gap;
    if (mt + mh > vh - 12) { if (ct - gap - mh >= top0) mt = ct - gap - mh; else { ct = Math.max(top0, vh - 12 - mh - gap - r.height); mt = ct + r.height + gap; } }
    const cs = getComputedStyle(card), pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0, ex = Math.max(0, 14 - Math.min(pl, pr));   // 清單裡的卡片左右沒有內距，浮起來時往外多 14px 當卡片邊
    Object.assign(cl.style, { top: r.top + 'px', left: (r.left - ex) + 'px', width: (r.width + ex * 2) + 'px', paddingLeft: (pl + ex) + 'px', paddingRight: (pr + ex) + 'px' });
    Object.assign(m.style, { top: mt + 'px', right: (window.innerWidth - r.right - ex) + 'px', transformOrigin: mt < ct ? 'bottom right' : 'top right' });
    ov.append(cl, m); document.body.appendChild(ov);
    requestAnimationFrame(() => { ov.classList.add('on'); cl.style.top = ct + 'px'; });
    const done = k => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 180); res(k || null); };
    ov.addEventListener('click', e => { const b = e.target.closest('.ctx-menu [data-k]'); done(b ? b.dataset.k : null); });
  });
}
// v532 後台式編輯模式：.optmode 裡有 data-emi 的項目點了直接編輯（宿主元素的 _emEdit(key, 元素)），不再用藍色小字
document.addEventListener('click', e => {
  const it = e.target.closest?.('[data-emi]'); if (!it) return;
  const host = it.closest('.optmode'); if (!host || typeof host._emEdit !== 'function' || Date.now() - (window._dragAt || 0) < 500) return;
  e.preventDefault(); e.stopPropagation(); host._emEdit(it.dataset.emi, it);
}, true);
const emBannerHTML = t => `<div class="embanner">${ic('pencil')}<span>${t}</span></div>`;
// 整頁表單：右上角顯示設定圖示（和主選單同一個），按了表單加 .optmode，.emlink 才出現
function formTune(form) {
  const ha = $('#hdact'); if (!ha || !form) return;
  form.classList.add('emlinks');
  ha.hidden = false; ha.href = '#'; delete ha.dataset.lkh; ha.innerHTML = ic('tune', 'ic-s'); ha.classList.add('hdtune'); ha.setAttribute('aria-label', '編輯選項');
  ha.onclick = e => { e.preventDefault(); const on = form.classList.toggle('optmode'); ha.classList.toggle('emon', on); };
}
// v528 日期篩選的選項全 App 統一（紀錄、檢查報告、文件、搜尋同一組；使用者要求類似功能統一）
const DATE_OPTS = [['all', '全部日期'], ['7', '近 7 天'], ['30', '近 30 天'], ['90', '近 3 個月'], ['365', '近 1 年'], ['1095', '近 3 年'], ['custom', '指定區間']];
// cur＝目前選的值；noCustom＝不要「指定區間」；allVal＝「全部日期」的 value（搜尋頁用空字串）
function dateOptsHTML(cur, { noCustom = false, allVal = 'all' } = {}) {
  return DATE_OPTS.filter(([v]) => !(noCustom && v === 'custom')).map(([v, l]) => { const val = v === 'all' ? allVal : v; return `<option value="${val}" ${String(cur ?? '') === val ? 'selected' : ''}>${l}</option>`; }).join('');
}
// 近 N 天的起始日（今天算第 1 天）；全部、指定區間回傳空字串
const dateSince = v => /^\d+$/.test(String(v || '')) ? addDays(today(), -(+v) + 1) : '';

/* v579 名稱欄跟著這張卡片最長的名稱走（使用者：左邊明明沒幾個字，右邊的格子不往左延伸一點，中間不需要空這麼大格）：
   每張卡片（或沒有卡片的面板）量「名稱｜格子｜最右小欄」列的名稱實際寬度，取最長的＋16 當名稱欄，
   剩下的給格子：設 CSS 變數 --cw（格子欄寬，原本固定 148），最右小欄照舊 72。同一張卡片裡上下仍然對齊。 */
const CW_ROWS = '.arow, .frow, .xrow, .usdate, .lgrow, .bln, .bunitrow, #btotal, .scg, #vbox .vsep .field, .daterow';
function fitCw() {
  const rg = document.createRange(), boxes = new Map();
  document.querySelectorAll(CW_ROWS).forEach(r => {
    if (!r.getClientRects().length || getComputedStyle(r).display !== 'grid') return;
    const l = r.firstElementChild; if (!l || l.matches('input, select, textarea, button, .fstep, .sdw, .dcw') || l.querySelector('input, select, textarea')) return;
    const box = r.closest('.card, .vfold, .sheet, .uslist') || r.parentElement;
    rg.selectNodeContents(l); const w = [...rg.getClientRects()].reduce((t, q) => t + q.width, 0);   // v591 名稱換行時也量整行的寬度
    const cs = getComputedStyle(r), W = r.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const b = boxes.get(box) || { w: 0, W }; b.w = Math.max(b.w, w); b.W = Math.min(b.W, W); boxes.set(box, b);
  });
  boxes.forEach(({ w, W }, box) => {
    // v580 使用者：原本（格子固定 148）太鬆散、v579（名稱＋16）太緊湊，取兩者平均
    const tight = W - 72 - Math.ceil(w) - 16;
    // v591 建議 1：窄螢幕（320 寬）名稱放不下一行時，格子讓出空間給名稱（最小 108），名稱不再被擠成一字一行
    const cw = Math.round(Math.max(108, Math.min(Math.max(148, Math.min(W - 72 - 40, (148 + tight) / 2)), tight)));
    const v = cw + 'px'; if (box.style.getPropertyValue('--cw') !== v) box.style.setProperty('--cw', v);
  });
}
let cwT = 0;
const cwSoon = () => { if (!cwT) cwT = requestAnimationFrame(() => { cwT = 0; fitCw(); }); };
new MutationObserver(ms => { if (ms.some(m => m.type === 'childList' || m.attributeName === 'open' || m.attributeName === 'class' || m.attributeName === 'hidden')) cwSoon(); })
  .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'class', 'hidden'] });
addEventListener('resize', cwSoon);

// v606 打字時（整頁的文字格、說明格有焦點＝鍵盤開著）先藏起下方的「取消｜儲存」和「刪除這份…」，鍵盤收起來後再出現（使用者要求）
const KB_INP = 'input:not([type]), input[type=text], input[type=search], input[type=number], input[type=tel], input[type=email], input[type=url], input[type=password], textarea';
document.addEventListener('focusin', e => { const t = e.target; if (t && t.matches && t.matches(KB_INP) && !t.closest('.sheet')) document.body.classList.add('kbon'); });
document.addEventListener('focusout', () => setTimeout(() => { const a = document.activeElement; if (!(a && a.matches && a.matches(KB_INP) && !a.closest('.sheet'))) document.body.classList.remove('kbon'); }, 120));
addEventListener('hashchange', () => document.body.classList.remove('kbon'));
// v591 建議 2：打字時格子不要躲在下方固定的按鈕列（整頁 .savebar、面板 .cbar）後面；iPhone 鍵盤跳出後畫面變矮，用 visualViewport 算
document.addEventListener('focusin', e => {
  if (e.target && kbIs(e.target) && !window._kbOff) return;   // v623 文字格由下面的 kbFocus 處理，不要兩邊都捲
  const t = e.target; if (!t || !t.matches || !t.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select')) return;
  setTimeout(() => {
    if (document.activeElement !== t || !t.getClientRects().length) return;
    const sh = t.closest('.sheet'), bar = sh ? sh.querySelector('.cbar') : document.querySelector('.savebar');
    const vv = window.visualViewport, vh = vv ? vv.height + vv.offsetTop : innerHeight;
    let lim = vh - 8;
    if (bar && bar.getClientRects().length && !bar.contains(t)) lim = Math.min(lim, bar.getBoundingClientRect().top - 8);
    const r = t.getBoundingClientRect();
    if (r.bottom > lim) { const sc = sh && sh.scrollHeight > sh.clientHeight ? sh : null; const d = r.bottom - lim + 12; if (sc) sc.scrollTop += d; else window.scrollBy(0, d); }
  }, 350);
}, true);

// v614 點輸入框（使用者選 pv=kb A）：格子（連同上方的欄位名稱）移到畫面上方（整頁：標題列下面；面板：面板標題下面），
// 輸入過的內容清單接在格子下面，高度剛好到鍵盤上緣（Safari 鍵盤上面還有網址列和自動填寫列，多留 56）。頁面下面不夠捲時先補空白。
// iPhone 跳出鍵盤時系統會自己再捲一次，所以點下去 1.5 秒內每次畫面捲動或變矮都重新對齊。tools/kb.py 會把每一頁、每個面板的每個格子都點一次檢查。
const KB_TXT = 'input:not([type]), input[type=text], input[type=search], textarea';
const kbIs = t => !!(t && t.matches && t.matches(KB_TXT) && !t.readOnly && !t.disabled && t.getClientRects().length && !t.closest('.pvbar, .kbskip'));
const kbVvTop = () => (window.visualViewport ? visualViewport.offsetTop : 0);
const kbSafe = () => (navigator.standalone ? 8 : 64);
// 鍵盤上緣（畫面座標）。測試程式設 window._kbH 模擬鍵盤高度（電腦瀏覽器不會有鍵盤）
const kbTop = () => window._kbH ? innerHeight - window._kbH : (window.visualViewport ? visualViewport.offsetTop + visualViewport.height : innerHeight);
const kbFixed = t => { for (let e = t.parentElement; e && e !== document.body; e = e.parentElement) { const p = getComputedStyle(e).position; if (p === 'fixed' || p === 'sticky') return true; } return false; };
const kbBox = t => t.closest('label.field, .frow, .arow, .rent-row, .irow, .optrow') || t;   // 欄位名稱也要看得到
let kbPad = null;
function kbPadOn(t) {
  const sh = t.closest('.sheet');
  if (!kbPad) { kbPad = document.createElement('div'); kbPad.className = 'kbpad'; kbPad.setAttribute('aria-hidden', 'true'); }
  kbPad.style.height = Math.round(innerHeight * (sh ? 0.6 : 1)) + 'px';
  if (sh) { const host = t.closest('.sheet form') || sh, bar = [...host.children].find(x => x.classList?.contains('cbar')); if (kbPad.parentNode !== host || kbPad.nextSibling !== (bar || null)) host.insertBefore(kbPad, bar || null); }
  else { const app = document.getElementById('app'); if (app && kbPad.parentNode !== app) app.append(kbPad); }
}
const kbPadOff = () => setTimeout(() => { if (!kbIs(document.activeElement)) { kbPad?.remove(); } }, 200);
// 看得到的下緣：鍵盤上緣再往上 kbSafe；面板固定在下面的按鈕列（.cbar）在鍵盤上面時也不能蓋到
function kbBottom(t) {
  let b = kbTop() - kbSafe();
  const sh = t.closest('.sheet'), bar = sh && sh.querySelector('.cbar');
  if (bar && bar.getClientRects().length) { const bt = bar.getBoundingClientRect().top; if (bt < kbTop()) b = Math.min(b, bt - 8); }
  return b;
}
// 面板上方固定的標題列（.fphd 這類 sticky）下緣；沒有固定的標題就用面板上緣
function kbSheetHead(sh) {
  const sr = sh.getBoundingClientRect();
  for (const e of sh.querySelectorAll(':scope > *, :scope > form > *')) { if (getComputedStyle(e).position === 'sticky') { const r = e.getBoundingClientRect(); if (Math.abs(r.top - sr.top) <= 2 && r.height < 120) return r.bottom; /* 黏在面板最上面的才算（捲走的分類標題不算） */ } }
  return sr.top;   // 標題不是固定的（會跟著捲走）就對齊面板上緣
}
function kbFit(t) {
  const box = t.nextElementSibling;
  if (!box || !box.classList.contains('sugg') || box.hidden) return;
  const top = box.getBoundingClientRect().top;
  box.style.maxHeight = Math.max(96, Math.floor(kbBottom(t) - top)) + 'px';
}
function kbAlign(t) {
  if (document.activeElement !== t || !t.getClientRects().length) return;
  const r = kbBox(t).getBoundingClientRect(), sh = t.closest('.sheet');
  if (sh) {
    const top = Math.max(kbSheetHead(sh), kbVvTop()) + 12;
    const d = r.top - top; if (Math.abs(d) > 4) sh.scrollTop += d;
  } else {
    const tb = document.querySelector('.topbar'), vt = kbVvTop();
    const tbB = tb && tb.getClientRects().length ? tb.getBoundingClientRect().bottom - vt : 0;
    const rs = document.querySelector('.recstk'), rsH = rs && !rs.contains(t) && getComputedStyle(rs).position === 'sticky' ? rs.offsetHeight : 0;   // v617 紀錄頁上方固定的頭像＋分頁也算進去
    const d = (r.top - vt) - (Math.max(0, tbB) + rsH + 12); if (Math.abs(d) > 4) window.scrollBy(0, d);
  }
  kbFit(t);
}
// v623 點一次最多捲兩次（使用者：點輸入框畫面瘋狂跳、像在閃爍）：原本 1.5 秒內系統每移動一次畫面就再拉回上方一次，
// 和 iPhone 跳鍵盤時自己的移動互相拉扯，一直跳。現在：①點下去當下（鍵盤還沒出來）先移到上方，系統就不用再移；
// ②等畫面 250ms 都沒有動了，格子真的看不到才再移一次。中間完全不碰捲動。tools/kbios.py 會模擬系統移動檢查
function kbSeen(t) {
  const r = t.getBoundingClientRect(), sh = t.closest('.sheet'), tb = document.querySelector('.topbar');
  const top = sh ? kbSheetHead(sh) : tb && tb.getClientRects().length ? tb.getBoundingClientRect().bottom : 0;
  return r.top >= Math.max(top, kbVvTop()) - 2 && r.top + Math.min(r.height, 60) <= kbTop() + 2;
}
function kbFocus(t) {
  if (window._kbOff || !kbIs(t) || (!t.closest('.sheet') && kbFixed(t))) return;   // 固定在畫面上的搜尋列這類不用移；_kbOff：tools/kb.py 驗證用（關掉後要抓得到錯）
  if (t._kbUntil && Date.now() < t._kbUntil) return;
  t._kbUntil = Date.now() + 1500;
  kbPadOn(t); kbAlign(t);
  const vv = window.visualViewport; let tm = 0;
  const off = () => { clearTimeout(tm); if (vv) { vv.removeEventListener('resize', wait); vv.removeEventListener('scroll', wait); } };
  const end = () => { off(); if (document.activeElement !== t) return; if (!kbSeen(t)) kbAlign(t); else kbFit(t); };
  function wait() { clearTimeout(tm); tm = setTimeout(end, 250); }
  if (vv) { vv.addEventListener('resize', wait); vv.addEventListener('scroll', wait); }
  tm = setTimeout(end, 700);   // 鍵盤沒有觸發任何事件（已經開著）時
  setTimeout(off, 2000);
}
document.addEventListener('focusin', e => kbFocus(e.target));
document.addEventListener('focusout', e => { if (e.target) e.target._kbUntil = 0; kbPadOff(); });
document.addEventListener('input', e => { if (kbIs(e.target)) kbFit(e.target); });
if (window.visualViewport) visualViewport.addEventListener('resize', () => { const a = document.activeElement; if (kbIs(a)) kbFit(a); });
// 換頁時 #app 的空白跟著新畫面一起換掉；先拿掉的話舊畫面會先跳一下（v614 flicker 抓到）。面板裡的照舊拿掉
addEventListener('hashchange', () => { if (kbPad && kbPad.parentNode && kbPad.parentNode.id !== 'app') kbPad.remove(); });

// v591 建議 17：錯誤紀錄（可能被「複製回報內容」貼出去）不寫附件檔名，只寫「第 N 個附件（PDF）」
const attLabel = (p, i) => `${i != null ? `第 ${i + 1} 個` : ''}附件（${({ image: '照片', pdf: 'PDF', video: '影片' })[p && p.kind] || '檔案'}）`;

// v588 表單送出防連點：同一個表單的 onsubmit 還在跑時，再按一次不會再存一次
// v621 存完換頁後，底部選單剛好在儲存按鈕下面：連點時第二下會按到「提醒」「庫存」而跳走，存完 0.7 秒內不接受
let _savedAt = 0;
document.addEventListener('click', e => { if (Date.now() - _savedAt < 700 && e.target.closest('.bottomnav')) { e.preventDefault(); e.stopPropagation(); } }, true);
function guardSubmit(f) {
  const h = f && f.onsubmit; if (!h) return;
  f.onsubmit = async e => { e.preventDefault(); if (f._busy) return; f._busy = true; try { const r = await h.call(f, e); _savedAt = Date.now(); return r; } catch (err) { if (err?.name === 'CancelDelete') return; logIssue('js', err?.message || String(err), err?.stack || ''); saveFailAlert(err); } finally { f._busy = false; } };   // v593 存失敗要讓使用者知道
}
