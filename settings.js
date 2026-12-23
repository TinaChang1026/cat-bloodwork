'use strict';
/* 設定、手動備份與還原（原本都在 app.js；依 index.html 的順序載入，共用全域函式） */

/* ================= 設定：項目、備份 ================= */
/* ---------- 設定（v75 改成分組清單：主頁只放常用操作與狀態，細節放次頁面） ----------
   #/settings          通知與提醒、雲端備份、資料管理、其他
   #/settings/backup   Dropbox 連結、備份紀錄、保留方式、解除連結
   #/settings/ranges   預設參考範圍、自訂項目 */
const setChev = () => `<span class="setchev">${ic('chev')}</span>`;
const setRow = ({ id = '', href = '', icon, title, sub = '', right = '', chev = true, tag = '' }) => {
  const inner = `<span class="seti">${ic(icon)}</span><span class="settx"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${right}${chev ? setChev() : ''}`;
  if (tag === 'label') return `<label class="setrow"${id ? ` id="${id}"` : ''}>${inner}</label>`;
  if (href) return `<a class="setrow" href="${href}"${id ? ` id="${id}"` : ''}>${inner}</a>`;
  return `<button type="button" class="setrow"${id ? ` id="${id}"` : ''}>${inner}</button>`;
};
// 上次備份：今天 12:01／昨天 21:30／2026/12/01 08:10
function whenTxt(ts) {
  const d = new Date(ts), p2 = n => String(n).padStart(2, '0'), hm = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
  const ds = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  if (ds === today()) return '今天 ' + hm;
  if (ds === addDays(today(), -1)) return '昨天 ' + hm;
  return fmtDate(ds) + ' ' + hm;
}
// App 圖示標記：kv badgeOn（舊資料沒有：有通知權限就視為開啟）
const badgeSupported = () => 'setAppBadge' in navigator && !!window.Notification;
async function badgeOn() {
  if (!badgeSupported() || Notification.permission !== 'granted') return false;
  return (await dbGet('kv', 'badgeOn').catch(() => null)) !== false;
}

/* v330 偏好設定（只影響顯示，不改紀錄資料；存在 kv、會備份）：貓咪首頁、日曆、定期事項卡片、物品庫存 */
const PREF_DEF = {
  homeCfg: { order: ['stats', 'attn', 'today', 'todo', 'abn', 'recent'], hidden: ['abn'], todoN: 3, recentN: 3, today: ['diet', 'water', 'urine', 'stool'] },
  calCfg: { weekStart: 0, mark: 'dot', show: ['abn', 'med', 'plan', 'daily', 'item'], month: true, legend: true, lgStyle: 'grid4', lgGap: 14, lgCols: 4 },
  careView: { prog: true, last: false, next: true, days: true },
  supPrefs: { expDays: 30, sort: 'status' },
};
const HOME_SECS = { stats: '最新體重｜最近檢驗', attn: '需注意的項目', today: '今日紀錄', todo: '近期事項', abn: '最近異常', recent: '最近紀錄' };
let PREFS = JSON.parse(JSON.stringify(PREF_DEF));
async function loadPrefs() {
  if (PD) { if (location.hash.split('?')[0] === PD.path || (PD.em && emOn())) return; pdRevert(); }   // v451 草稿：同一頁重畫時保留，離開就放棄
  for (const k of Object.keys(PREF_DEF)) {
    const v = await dbGet('kv', k).catch(() => null);
    PREFS[k] = { ...JSON.parse(JSON.stringify(PREF_DEF[k])), ...(v && typeof v === 'object' && !Array.isArray(v) ? v : {}) };
  }
  const h = PREFS.homeCfg, keys = Object.keys(HOME_SECS);
  h.order = [...(Array.isArray(h.order) ? h.order : []).filter(k => keys.includes(k)), ...keys.filter(k => !(h.order || []).includes(k))];
  if (!Array.isArray(h.hidden)) h.hidden = [];
  if (!Array.isArray(h.today) || !h.today.length) h.today = PREF_DEF.homeCfg.today.slice();
  if (!Array.isArray(PREFS.calCfg.show)) PREFS.calCfg.show = PREF_DEF.calCfg.show.slice();
}
async function savePref(k, patch) { PREFS[k] = { ...PREFS[k], ...patch }; if (PD) { PD.touched.add(k); return pdDirty(); } await dbPut('kv', PREFS[k], k); }
async function resetPref(k) { if (PD) { PREFS[k] = JSON.parse(JSON.stringify(PREF_DEF[k])); PD.touched.add(k); PD.reset.add(k); return pdDirty(); } await dbDel('kv', k); PREFS[k] = JSON.parse(JSON.stringify(PREF_DEF[k])); }
/* v451 設定頁草稿：日曆偏好、貓咪首頁、紀錄偏好、物品庫存、定期事項、顯示與外觀、檢驗報告、提醒的通知方式。
   改的時候畫面先跟著變（PREFS 只改記憶體、localStorage 先套用但記下原值），按底部「儲存」才寫入資料庫；
   「取消」、左上角返回、邊緣滑動返回、頁面裡的連結在有修改時先問「放棄這次的修改？」，放棄＝全部回到原本的設定。 */
let PD = null;
function pdStart(back) {
  const path = location.hash.split('?')[0];
  if (PD && PD.path === path) return;   // 同一頁重新畫（恢復預設、改單位後重畫）時保留草稿
  if (PD) pdRevert();
  PD = { path, back, snap: JSON.parse(JSON.stringify(PREFS)), touched: new Set(), reset: new Set(), ls: {}, kv: {}, dirty: false };
}
function pdLS(key, val) {   // localStorage 先套用（外觀、文字大小要即時看到），取消時改回原值
  if (!PD) { try { val == null ? localStorage.removeItem(key) : localStorage.setItem(key, val); } catch {} return; }
  if (!(key in PD.ls)) { let o = null; try { o = localStorage.getItem(key); } catch {} PD.ls[key] = o; }
  try { val == null ? localStorage.removeItem(key) : localStorage.setItem(key, val); } catch {}
  pdDirty();
}
function pdKV(key, val) { if (!PD) return dbPut('kv', val, key); PD.kv[key] = val; pdDirty(); }
function pdDirty() {
  if (!PD) return;
  PD.dirty = true; window._formDirty = true;
  const h = $('#savehint'), b = $('#pdsave'); if (h) h.textContent = ''; if (b) b.disabled = false;
}
function pdRevert() {
  if (!PD) return;
  const p = PD; PD = null;
  for (const [k, v] of Object.entries(p.ls)) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} }
  PREFS = p.snap;
  window.applyTheme?.(); window.applyFs?.();
  window._formDirty = false;
}
async function pdCommit() {   // 草稿寫入資料庫（設定頁與 v463 編輯模式共用）
  if (!PD) return;
  const p = PD;
  for (const k of p.touched) {
    if (p.reset.has(k) && JSON.stringify(PREFS[k]) === JSON.stringify(PREF_DEF[k])) await dbDel('kv', k);
    else await dbPut('kv', PREFS[k], k);
  }
  // 小設定（圖示數字）不觸發自動備份；貓咪順序等會備份的照一般寫入
  for (const [k, v] of Object.entries(p.kv)) { if (k === 'badgeOn') await tx('kv', 'readwrite', t => t.objectStore('kv').put(v, k), { quiet: true }); else await dbPut('kv', v, k); }
  if ('badgeOn' in p.kv) { if (p.kv.badgeOn) await updateBadge(); else navigator.clearAppBadge?.().catch?.(() => {}); }
  PD = null; window._formDirty = false;
  return p;
}
async function pdSave() {
  // v591 建議 10：參考範圍的下限比上限大時先問要不要對調
  const its = PD && PD.kv && Array.isArray(PD.kv.items) ? PD.kv.items : null, sw = its ? its.filter(i => i && i.lo != null && i.hi != null && +i.lo > +i.hi) : [];
  if (sw.length && await askConfirm(`${sw.map(i => i.abbr || i.name).join('、')} 的下限比上限大，要對調嗎？`, { ok: '對調', cancel: '不用' })) PD.kv.items = its.map(i => sw.includes(i) ? { ...i, lo: i.hi, hi: i.lo } : i);
  const p = await pdCommit(); if (!p) return;
  toast('已儲存');
  location.hash = backTo(p.back);
}
async function pdLeave(to) {
  if (PD && PD.dirty && !await askConfirm('放棄這次的修改？', { ok: '放棄修改', cancel: '取消', danger: true })) return;
  const back = PD ? PD.back : '#/settings';
  pdRevert();
  location.hash = to || backTo(back);
}
const pdBar = () => `<div class="savebar"><span id="savehint">${PD && PD.dirty ? '' : ''}</span><div class="sbbtns"><button type="button" class="btn" id="pdcancel">取消</button><button type="button" class="btn primary" id="pdsave"${PD && PD.dirty ? '' : ' disabled'}>儲存</button></div></div>`;
function pdWire() {
  $('#back').onclick = ev => { ev.preventDefault(); ev.stopPropagation(); pdLeave(); };
  $('#pdcancel').onclick = () => pdLeave();
  $('#pdsave').onclick = pdSave;
  if (PD && PD.dirty) window._formDirty = true;
}
// 頁面裡的連結（例如「日常紀錄類型」「物品類別」）：有修改時先問
document.addEventListener('click', e => {
  if (!PD || !PD.dirty) return;
  const a = e.target.closest && e.target.closest('a[href^="#"], a[data-lkh]');
  if (!a || a.id === 'back' || a.id === 'hdact' || a.closest('.sheet-ov')) return;   // v463 右上角設定按鈕自己處理
  if (document.body.classList.contains('emode') && a.closest('#app') && !a.closest('.cedit')) return;   // v463 編輯模式的預覽連結另外處理
  const to = a.getAttribute('href') || a.dataset.lkh; if (!to || to === location.hash) return;
  e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
  pdLeave(to);
}, true);
/* v463 主選單右上角的設定按鈕（tune）＝編輯模式開關（使用者要求：貓咪、紀錄、管理、日曆都有，再點一次回到原本畫面）
   網址加 edit=1；設定區塊（.cedit 藍色虛線框）插在畫面裡，改了馬上看到實際樣子；底部固定「取消｜儲存」，按儲存才寫入。
   用設定頁同一套草稿（PD）：PD.em 時換月份、換分頁、換貓咪都保留草稿；離開、取消、再按一次設定按鈕在有修改時先問「放棄這次的修改？」。
   各頁：render(..., { em: true }) 才顯示按鈕；紀錄、管理的設定區塊由 EM_BLOCKS 插在分頁下方，貓咪首頁、總覽、日曆在自己的畫面裡插入。 */
const EM_PAGES = [[/^#\/?(\?|$)/, 'home'], [/^#\/cat\/[^/?]+(\?|$)/, 'ov'], [/^#\/rec(\?|$)/, 'rec'], [/^#\/supplies(\?|$)/, 'sup'], [/^#\/cal(\?|$)/, 'cal']];
const emPage = (h = location.hash || '#/') => (EM_PAGES.find(([re]) => re.test(h)) || [])[1] || '';
const emOn = () => /[?&]edit=1(&|$)/.test(location.hash);
const emAdd = u => /[?&]edit=1(&|$)/.test(u) ? u : u + (u.includes('?') ? '&' : '?') + 'edit=1';
const emExitURL = () => (location.hash || '#/').replace(/([?&])edit=1(&|$)/, (m, p1, p2) => p2 ? p1 : '').replace(/[?&]$/, '') || '#/';
async function emRerender() { const y = scrollY; await route(); scrollTo(0, y); }
function emEnter() { pdStart(location.hash); PD.em = true; navReplace(emAdd(location.hash || '#/')); }
async function emLeave() {
  if (PD && PD.dirty && !await askConfirm('放棄這次的修改？', { ok: '放棄修改', cancel: '取消', danger: true })) return;
  pdRevert(); window._emExit = true; navReplace(emExitURL()); window._emExit = false;
}
async function emSave() {
  await pdCommit();
  toast('已儲存'); window._emExit = true; navReplace(emExitURL()); window._emExit = false;
}
// 編輯中要先離開這頁（例如點貓咪進資料表單）：有修改時先問
async function emGo(url) {
  if (PD && PD.dirty && !await askConfirm('放棄這次的修改？', { ok: '放棄修改', cancel: '取消', danger: true })) return;
  pdRevert(); location.hash = url;
}
function emDecorate(opts) {
  const page = emPage(), ha = $('#hdact');
  if (!page || !opts.em || !ha) return;
  const on = emOn();
  ha.hidden = false; ha.href = '#'; delete ha.dataset.lkh; ha.innerHTML = ic('tune', 'ic-s'); ha.classList.add('hdtune'); ha.classList.toggle('emon', on);
  ha.setAttribute('aria-label', on ? '結束編輯' : '設定');
  ha.onclick = e => { e.preventDefault(); on ? emLeave() : emEnter(); };
  if (!on) return;
  if (!PD) pdStart(emExitURL());
  PD.em = true;
  document.body.classList.add('emode');
  const blk = EM_BLOCKS[page]?.();
  if (blk) {
    const at = page === 'rec' ? $$('#app > .mtabs, #app > .subtabs').pop() : page === 'sup' ? $('#app > .suptabs') : null;
    if (at) at.insertAdjacentHTML('afterend', blk.html); else $('#app').insertAdjacentHTML('afterbegin', blk.html);
    blk.wire?.();
  }
  $('#app').insertAdjacentHTML('beforeend', `<div class="savebar"><div class="sbbtns"><button type="button" class="btn" id="pdcancel">取消</button><button type="button" class="btn primary" id="pdsave" ${PD.dirty ? '' : 'disabled'}>儲存</button></div></div>`);
  $('#pdcancel').onclick = emLeave;
  $('#pdsave').onclick = emSave;
  if (PD.dirty) window._formDirty = true;
}
// 編輯中：畫面只是預覽。同一種頁面的連結（換月份、日期、分頁、貓咪）保留編輯模式；其他連結不動作（設定區塊裡的連結照常）
document.addEventListener('click', e => {
  if (!document.body.classList.contains('emode')) return;
  const a = e.target.closest && e.target.closest('#app a[href], #app a[data-lkh]');
  if (!a || a.closest('.cedit, .savebar')) return;
  e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
  const h = a.getAttribute('href') || a.dataset.lkh || '';
  if (h.startsWith('#') && h !== '#' && emPage(h) === emPage()) navReplace(emAdd(h));
}, true);
// 設定區塊的共用元件
const emSeg = (attr, list, cur) => `<div class="seg segc themeseg">${list.map(([v, l]) => `<button type="button" ${attr}="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const emSw = (id, on, label) => `<label class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} aria-label="${label}"><span></span></label>`;
const emBlk = (icon, title, rows, cls = '') => `<div class="cedit ${cls}"><div class="cehd">${ic(icon, 'ic-s')}${title}</div>${rows}</div>`;
const emRow = (lbl, ctl, cls = '') => `<div class="lgrow ${cls}"><span>${lbl}</span>${ctl}</div>`;
const emLink = (lbl, attrs) => `<a class="cerow" ${attrs}><span>${lbl}</span>${ic('chevr', 'ic-s chevr')}</a>`;
const emPick = (attr, fn) => $$(`[${attr}]`).forEach(b => b.onclick = () => fn(b.getAttribute(attr)));

const EM_BLOCKS = {
  // 紀錄：列表顯示（時間、縮圖、醫院名稱）＋這一頁相關的類型與選項
  rec() {
    const q = new URLSearchParams(location.hash.split('?')[1] || ''), sec = q.get('sec') || 'all';
    const here = encodeURIComponent(location.hash), ana = sec === 'charts' || sec === 'weight', med = sec === 'visits' || sec === 'reports';
    let h = '';
    if (!ana) h += emBlk('list', '列表顯示', emRow('紀錄時間', emSw('emTime', showTime(), '紀錄時間')) + emRow('附件縮圖', emSw('emThumb', showThumbs(), '附件縮圖'))
      + emRow('醫院名稱', emSw('emClinic', lsGet(CLINIC_KEY) === '1', '醫院名稱')));
    if (sec === 'all' || sec === 'daily') h += emBlk('compose', '日常紀錄', emLink('日常紀錄類型', `href="#/settings/evtypes?from=${here}"`) + emLink('標籤選項', 'href="#" data-emopt="daily"'));
    if (sec === 'abn') h += emBlk('list', '異常紀錄', emLink('異常項目', 'href="#" data-emsym="1"') + emLink('其他標籤選項', 'href="#" data-emopt="abn"'));
    if (med || ana || sec === 'all') h += emBlk('drop', '檢查報告', emLink('預設參考範圍', `href="#/settings/ranges?from=${here}"`) + emLink('報告項目順序', `href="#/settings/order?from=${here}"`));
    return { html: h, wire() {
      const sw = (id, key, v = '1', inv = false) => { const el = $('#' + id); if (el) el.onchange = async e => { pdLS(key, (inv ? !e.target.checked : e.target.checked) ? v : null); await emRerender(); }; };
      sw('emTime', TIME_KEY); sw('emThumb', THUMB_KEY, '0', true); sw('emClinic', CLINIC_KEY);
      $$('[data-emopt]').forEach(b => b.onclick = e => { e.preventDefault(); openOptGroups(b.dataset.emopt); });
      $$('[data-emsym]').forEach(b => b.onclick = e => { e.preventDefault(); openSymEditor(() => emRerender()); });
    } };
  },
  // 管理：物品庫存（快過期提前天數、排列順序、類別、名稱、規格單位）／定期事項（卡片顯示、常用項目）
  sup() {
    const q = new URLSearchParams(location.hash.split('?')[1] || ''), here = encodeURIComponent(location.hash);
    if (q.get('tab') === 'care') {
      const v = PREFS.careView;
      return { html: emBlk('cycle', '定期事項', emRow('進度條', emSw('cvProg', v.prog, '進度條')) + emRow('剩餘天數', emSw('cvDays', v.days, '剩餘天數'))
        + emRow('下次日期', emSw('cvNext', v.next, '下次日期')) + emRow('日期寫法', emSeg('data-emcvd', [['md', '12/09'], ['full', '2026/12/09']], v.fullDate ? 'full' : 'md')) + emRow('上次日期', emSw('cvLast', v.last, '上次日期')) + emLink('常用項目', `href="#/supplies/presets?from=${here}"`)),
        wire() { [['cvProg', 'prog'], ['cvDays', 'days'], ['cvNext', 'next'], ['cvLast', 'last']].forEach(([id, k]) => { $('#' + id).onchange = async e => { await savePref('careView', { [k]: e.target.checked }); await emRerender(); }; });
          $$('[data-emcvd]').forEach(b => b.onclick = async () => { await savePref('careView', { fullDate: b.dataset.emcvd === 'full' }); await emRerender(); }); } };   // v493 日期寫法：今年只寫月日（預設）／一律完整
    }
    const p = PREFS.supPrefs;
    return { html: emBlk('parcel', '庫存', emRow('快過期提醒', emSeg('data-emed', [[7, '7 天'], [14, '14 天'], [30, '30 天'], [60, '60 天']], p.expDays))
      + emRow('排列順序', emSeg('data-emso', [['status', '狀態'], ['name', '名稱'], ['expiry', '效期'], ['stock', '庫存']], p.sort))
      + emRow('開封中顏色', emSeg('data-emoc', [['blue', '整行藍'], ['label', '部分藍'], ['gray', '灰色']], p.openColor || 'blue'))
      + emLink('庫存類別', `href="#/supplies/cats?from=${here}"`) + emLink('品牌、商品與標籤', `href="#/supplies/names?from=${here}"`) + emLink('規格單位', 'href="#" id="emunits"')),
      wire() {
        emPick('data-emed', async v => { await savePref('supPrefs', { expDays: +v }); await emRerender(); });
        emPick('data-emso', async v => { await savePref('supPrefs', { sort: v }); await emRerender(); });
        emPick('data-emoc', async v => { await savePref('supPrefs', { openColor: v }); await emRerender(); });   // v523
        $('#emunits').onclick = e => { e.preventDefault(); openUnitCats(); };
      } };
  },
};
// 紀錄的標籤選項：列出這一頁的各組標籤，點了開原本的編輯面板（面板裡有自己的取消｜儲存）
function openOptGroups(which) {
  const list = logOptGroups().filter(([g]) => which === 'abn' ? /^symptom\./.test(g) && g !== 'symptom.tags' : !/^symptom\./.test(g));
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<div class="sheet" role="dialog" aria-label="標籤選項"><div class="grab"></div><h2 style="margin:0 0 12px">標籤選項</h2>
    <div class="setlist">${list.map(([g, l, icn]) => `<button type="button" class="setrow" data-og="${g}" data-ol="${esc(l)}"><span class="seti">${icOf(icn)}</span><span class="settx"><b>${esc(l)}</b><small>${esc(optGet(g).opts.slice(0, 5).join('、'))}${optGet(g).opts.length > 5 ? '…' : ''}</small></span>${ic('chevr', 'ic-s chevr')}</button>`).join('')}</div>
    ${cbarHTML(null, { cancel: '關閉' })}</div>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', e => {
    if (e.target === ov || e.target.closest('[data-a=cancel]')) return close();
    const b = e.target.closest('[data-og]'); if (!b) return;
    close(); openOptEditor(b.dataset.og, b.dataset.ol, () => emRerender());
  });
}
// 規格單位：每個類別一列，點了開原本的單位選擇面板
function openUnitCats() {
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<div class="sheet" role="dialog" aria-label="規格單位"><div class="grab"></div><h2 style="margin:0 0 12px">規格單位</h2>
    <div class="setlist">${SUPPLY_CATS.map(c => `<button type="button" class="setrow" data-uc="${c.k}"><span class="seti">${icOf(c.icon)}</span><span class="settx"><b>${esc(c.label)}</b><small>${esc(specUnitsOf(c.k).join(' '))}</small></span>${ic('chevr', 'ic-s chevr')}</button>`).join('')}</div>
    ${cbarHTML(null, { cancel: '關閉' })}</div>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', e => {
    if (e.target === ov || e.target.closest('[data-a=cancel]')) return close();
    const b = e.target.closest('[data-uc]'); if (!b) return;
    close(); openUnitPicker(b.dataset.uc, () => emRerender());
  });
}
const prefSwitch = (id, on, title, sub, icon) => `<div class="setrow"><span class="seti">${ic(icon)}</span><span class="settx"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>
  <label class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} aria-label="${title}"><span></span></label></div>`;
const prefSeg = (attr, list, cur) => `<div class="seg segc themeseg">${list.map(([k, l]) => `<button type="button" ${attr}="${k}" class="${String(k) === String(cur) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const prefPick = (attr, fn) => $$(`[${attr}]`).forEach(b => b.onclick = async () => { await fn(b.getAttribute(attr)); $$(`[${attr}]`).forEach(o => o.classList.toggle('on', o === b)); });

// v409 今日紀錄的預覽（和貓咪總覽一樣的格子，只是示意）
const tdPreview = keys => { const l = keys.filter(todayTypeOf); return `<div class="todaygrid n${l.length}">${l.map(k => { const t = todayTypeOf(k); return `<div class="tday"><span class="evi">${icOf(t.icon)}</span><b>${esc(t.label)}</b><small>尚未記錄</small></div>`; }).join('')}</div>`; };
// v409 選今日紀錄的類型：面板上方即時預覽，下方四欄格子點選（最多 4 個，依點選順序），按儲存才生效
function openTodayPicker(list, cur, onSave) {
  let l = cur.slice();
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<div class="sheet tdsheet" role="dialog" aria-label="今日紀錄顯示的類型"><div class="grab"></div>
    <h2 style="margin:0 0 4px">今日紀錄顯示的類型</h2><p class="muted small" style="margin:0 0 12px">最多 4 個</p>
    <div class="tdprev tdlive"></div>
    <div class="quickrow evgrid tdgrid">${list.map(t => `<button type="button" data-td="${t.k}"><span>${icOf(t.icon)}<i class="tdn"></i></span>${esc(t.label)}</button>`).join('')}</div>
    ${cbarHTML('儲存', { ox: 'type="button" data-a="ok"' })}</div>`;
  document.body.appendChild(ov);
  const draw = () => { $('.tdlive', ov).innerHTML = l.length ? tdPreview(l) : '<div class="muted small tdempty">至少選一個</div>'; $$('[data-td]', ov).forEach(x => { const n = l.indexOf(x.dataset.td) + 1; x.classList.toggle('on', n > 0); x.querySelector('.tdn').textContent = n || ''; }); $('[data-a=ok]', ov).disabled = !l.length; };
  draw();
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', async e => {
    if (e.target === ov || e.target.closest('[data-a=cancel]')) return close();
    if (e.target.closest('[data-a=ok]')) { close(); return onSave(l); }
    const b = e.target.closest('[data-td]'); if (!b) return;
    const k = b.dataset.td;
    if (l.includes(k)) l = l.filter(x => x !== k); else { if (l.length >= 4) return toast('最多 4 個，先取消一個'); l.push(k); }
    draw();
  });
}
// 貓咪首頁：區塊顯示、順序、筆數、今日紀錄的類型（所有貓咪共用）
// 紀錄偏好：類型、各組選項、列表顯示
function logOptGroups() {
  const out = [];
  for (const [t, c] of Object.entries(LOG_CFG)) {
    const ty = EVENT_TYPES.find(x => x.k === t);
    if (!ty || ty.g === 'legacy' || ty.old) continue;
    if (c.tags && optGet(t + '.tags')) out.push([t + '.tags', `${ty.label} · ${(c.tagLabel || '狀況').replace(/（.*?）/g, '')}`, ty.icon]);
    (c.picks || []).forEach(p => { if (p.k !== 'vaxItem' && optGet(t + '.' + p.k)) out.push([t + '.' + p.k, `${ty.label} · ${p.label.replace(/（.*?）/g, '')}`, ty.icon]); });
  }
  if (optGet('deworm.route')) out.push(['deworm.route', `${evType('deworm').label} · 方式`, evType('deworm').icon]);
  return out.filter((x, i, a) => a.findIndex(y => y[0] === x[0]) === i);
}
// 日曆偏好
const lgGapOf = c => { const g = +(c && c.lgGap); return Number.isFinite(g) && c.lgGap != null ? Math.min(30, Math.max(14, g)) : 14; };
// 管理偏好：物品庫存、定期事項
// v593 隱私說明（使用者選定 pv=qa）：設定 → 其他 → 隱私說明
const PRIVACY = [
  ['資料存在哪裡', '貓咪資料、紀錄、報告、照片都只存在這支手機的 App 裡。這個 App 沒有自己的伺服器，不會把資料傳給任何人。'],
  ['Dropbox 自動備份', '連結以後，備份只會上傳到你自己的 Dropbox 帳號裡本 App 的資料夾。可以隨時到「設定 → 自動備份」解除連結。'],
  ['照片辨識', '報告照片在手機上辨識，照片不會上傳。第一次辨識時會從網路下載辨識模型（約 70 MB），之後沒有網路也能用。'],
  ['刪除資料', '「設定」最下面的「清除所有資料」會刪除這支手機上的全部資料。Dropbox 裡的備份不會一起刪除，要到 Dropbox 刪除。'],
  ['請用主畫面的 App', '從主畫面打開的 App 和 Safari 網頁的資料是分開的。Safari 網頁版很久沒打開時，資料可能被系統清除，請用主畫面的 App，並開啟自動備份。']
];
function viewPrivacy() {
  render(PRIVACY.map(([h, t]) => `<div class="sethd">${h}</div><div class="card privtx">${t}</div>`).join(''), { title: '隱私說明', back: '#/settings' });
}
async function viewSettings(sub, q = new URLSearchParams()) {
  // v463 貓咪首頁、紀錄偏好、物品庫存、定期事項、類型與常用項目搬到各主選單右上角設定按鈕的編輯模式；舊網址轉過去
  if (sub === 'home') { const cs = sortCats(await dbAll('cats')); return goReplace(cs.length ? `#/cat/${cs[0].id}?edit=1` : '#/'); }
  if (sub === 'rec' || sub === 'lists') return goReplace('#/rec?sec=daily&edit=1');
  if (sub === 'cal') return goReplace('#/cal?edit=1');   // v462 日曆偏好頁拿掉，設定在日曆右上角的編輯模式
  if (sub === 'sup') return goReplace('#/supplies?edit=1');
  if (sub === 'care') return goReplace('#/supplies?tab=care&edit=1');
  if (sub === 'backup') return viewBackupSettings();
  if (sub === 'ranges') return viewRangeSettings(q);
  if (sub === 'order') return viewOrderSettings(q);
  if (sub === 'evtypes') return viewEvTypes(q);
  if (sub === 'display') return viewDisplaySettings();
  if (sub === 'lab') return viewLabSettings();
  if (sub === 'data') return viewDataSettings();
  if (sub === 'ocrtest') return viewOcrTest();
  if (sub === 'diag') return viewDiag();
  if (sub === 'privacy') return viewPrivacy();
  if (sub === 'reminders') return viewReminders();
  if (sub === 'trash') return viewTrash();
  const s = await dbxState();
  // v456 提醒頁只剩通知方式，不再顯示需要注意的項數
  const linked = !!s.refresh;
  // 備份狀態：連結狀態和「資料是不是都備份了」分開看；只有成功備份、之後沒有變動才算「備份已完成」
  const changed = +localStorage.getItem('catlab-changed') || 0;
  const st = !linked ? { k: 'off', icon: 'cloud', t: '尚未設定自動備份', d: '' }
    : _dbxBusy ? { k: 'busy', icon: 'cycle', t: '備份中', d: _dbxProg || '正在上傳資料與附件' }
    : s.error ? { k: 'bad', icon: 'warn', t: '上次備份沒有完成', d: s.error }
    : !s.lastBackupAt ? { k: 'warn', icon: 'cloud', t: '還沒有備份', d: '按「立即備份」備份第一次' }
    : changed > s.lastBackupAt ? { k: 'warn', icon: 'cloud', t: '有尚未備份的變更', d: '上次成功備份：' + whenTxt(s.lastBackupAt) + (navigator.onLine ? '' : ' · 等待網路連線') }
    : { k: 'ok', icon: 'check', t: '備份已完成', d: '上次成功備份：' + whenTxt(s.lastBackupAt) + ' · Dropbox' };
  render(`
    <div class="bkstat ${st.k}">
      <div class="bkhead"><span class="bkic">${ic(st.icon)}</span><span class="bktx"><b>${st.t}</b>${st.d ? `<small>${esc(st.d)}</small>` : ''}</span></div>
      <div id="dbxprog" class="setnote${_dbxProg ? ' prog' : ''}"${_dbxProg && st.k !== 'busy' ? '' : ' hidden'}>${_dbxProg ? progInner(_dbxProg) : ''}</div>
      ${s.notice ? `<div class="setnote">${esc(s.notice)}</div>` : ''}
      <div class="bkbtns">${linked ? `<button type="button" id="dbxnow" class="btn primary">立即備份</button>` : `<a class="btn primary" href="#/settings/backup">設定自動備份</a>`}
        <a class="btn tint" href="#/restore">還原資料</a></div>
    </div>

    <div class="sethd">個人化</div>
    <div class="setlist">
      ${setRow({ href: '#/settings/display', icon: 'contrast', title: '顯示與外觀', sub: '外觀、文字大小、開啟時的畫面',
        right: `<span class="setval">${{ light: '淺色', dark: '深色' }[curTheme()] || '自動'}</span>` })}
    </div>

    <div class="sethd">通知與提醒</div>
    <div class="setlist">
      ${setRow({ href: '#/settings/reminders', icon: 'bell', title: '通知', sub: '跳出提醒、App 圖示數字、加入 iPhone 行事曆' })}
    </div>

    <div class="sethd">資料</div>
    <div class="setlist">
      ${setRow({ href: '#/settings/backup', icon: 'cloud', title: '自動備份', sub: linked ? '資料有變動、開啟 App 時自動備份' : '',
        right: linked ? '' : '<span class="setval">未連結</span>' })}
      ${setRow({ href: '#/settings/lab', icon: 'viewfinder', title: '照片辨識', sub: '' })}
      ${setRow({ href: '#/settings/data', icon: 'folder', title: '資料管理', sub: '備份檔、最近刪除、儲存空間、整理' })}
    </div>

    <div class="sethd">其他</div>
    <div class="setlist">
      ${setRow({ href: '#/settings/diag', icon: 'alert', title: '問題回報與診斷', sub: (n => n ? `最近 7 天有 ${n} 筆問題紀錄` : '版本、錯誤紀錄、辨識測試')(diagAll().filter(x => Date.now() - x.at < 7 * 864e5).length), right: `<span class="setval">${APP_VER}</span>` })}
      ${setRow({ href: '#/settings/privacy', icon: 'shield', title: '隱私說明', sub: '資料存在哪裡、Dropbox、照片辨識、怎麼刪除' })}   <!-- v593 使用者選定（pv=qa） -->
    </div>
    ${delBtnHTML('清除所有資料', 'id="wipe"')}   <!-- v389 放回設定頁最下方（使用者指定） -->

  `, { title: '設定', back: '#/' });

  bindDropboxCard();
  $('#wipe').onclick = wipeAllData;
  if (s.notice) setTimeout(() => dbxSave({ notice: null }), 1000);
}
async function viewLabSettings() {
  pdStart('#/settings');
  const eng = (PD && 'ocrEngine' in PD.kv ? PD.kv.ocrEngine : null) || (await dbGet('kv', 'ocrEngine').catch(() => null)) || 'p6s';
  render(`<div class="setlist" style="margin-top:14px">
      <div class="setrow"><span class="seti">${ic('viewfinder')}</span><span class="settx"><b>辨識引擎</b><small id="ocrCached">在手機上辨識，照片不會上傳</small></span></div>
      <div class="setbtn" style="padding-top:0"><select id="ocrEng" aria-label="辨識引擎" class="kindsel" style="width:100%">${Object.entries(OCR_ENGINES).map(([k, l]) => `<option value="${k}" ${k === eng ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    </div>${pdBar()}`, { title: '照片辨識', back: '#/settings' });
  pdWire();
  const showCached = async k => { const el = $('#ocrCached'); if (!el) return; el.textContent = k === 'tess' ? '在手機上辨識，照片不會上傳' : (await modelCached(k)) ? '模型已存在手機裡，可以離線辨識' : '第一次辨識時會下載模型'; };
  showCached(eng);
  $('#ocrEng').onchange = async e => { pdKV('ocrEngine', e.target.value); showCached(e.target.value); };
}
async function viewDataSettings() {
  const s = await dbxState(), linked = !!s.refresh;
  const lastExport = await dbGet('kv', 'lastExport').catch(() => null);
  const nTrash = await tx('trash', 'readonly', t => t.objectStore('trash').count()).catch(() => 0);
  render(`<div class="sethd">備份檔</div><div class="setlist">
      ${setRow({ id: 'exp', icon: 'download', title: '下載備份檔', sub: '存到「檔案」或 iCloud Drive · 上次：' + (lastExport ? whenTxt(lastExport) : '無') })}
      ${setRow({ href: '#/restore', icon: 'cycle', title: '還原資料', sub: '從 Dropbox 或備份檔還原' })}
    </div>
    <div class="sethd">整理</div>
    <div class="setlist">
      ${setRow({ href: '#/settings/trash', icon: 'trash', title: '最近刪除', sub: '刪除的資料保留 30 天，可以還原', right: nTrash ? `<span class="setval">${nTrash}</span>` : '' })}
      ${setRow({ id: 'files', icon: 'folder', title: '儲存空間', sub: '照片、影片與文件佔用的空間' + (linked ? ' · 清理 Dropbox' : '') })}
      ${setRow({ href: '#/dups', icon: 'search', title: '檢查重複', sub: '找出重複的報告、紀錄與體重' })}
    </div>`, { title: '資料管理', back: '#/settings' });
  $('#exp').onclick = exportBackup;
  $('#files').onclick = () => openFilesSheet();
}
// v281 顯示與外觀（#/settings/display）：外觀、文字大小、開啟 app 時的畫面（都只存在這支手機）；v355 體重單位改在記錄體重時選
const START_PAGES = [['', '貓咪'], ['#/rec', '紀錄'], ['#/supplies', '庫存'], ['#/supplies?tab=care', '提醒'], ['#/cal', '日曆']];
async function viewDisplaySettings() {
  pdStart('#/settings');
  const st = lsGet(START_KEY);
  const seg = (attr, list, cur) => `<div class="seg segc themeseg">${list.map(([k, l]) => `<button type="button" ${attr}="${k}" class="${k === cur ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  render(`
    <div class="setlist">
      <button type="button" class="setrow" id="brandrow"><span class="seti brandseti"><img src="${esc(brandIconSrc(brandGet() || {}, 'i192'))}" alt=""></span><span class="settx"><b>App 圖示與名稱</b><small>${esc(brandName())}</small></span><span class="chev">${ic('chevr')}</span></button>
      <div class="setrow"><span class="seti">${ic('contrast')}</span><span class="settx"><b>外觀</b></span></div>
      <div class="setbtn" style="padding-top:0">${seg('data-theme-set', [['light', '淺色'], ['dark', '深色'], ['', '自動']], curTheme())}</div>
      <div class="setrow"><span class="seti">${ic('note')}</span><span class="settx"><b>文字大小</b></span></div>
      <div class="setbtn" style="padding-top:0">${seg('data-fs', [['s', '較小'], ['', '標準'], ['l', '較大']], lsGet('catlab-fs') || '')}</div>
      <div class="setrow"><span class="seti">${ic('home')}</span><span class="settx"><b>開啟 App 時的畫面</b></span></div>
      <div class="setbtn" style="padding-top:0">${seg('data-start', START_PAGES, START_PAGES.some(x => x[0] === st) ? st : '')}</div>
    </div>
    ${pdBar()}`, { title: '顯示與外觀', back: '#/settings' });
  pdWire();
  $('#brandrow').onclick = e => { e.preventDefault(); openBrandSheet(); };
  const pick = (attr, fn) => document.querySelectorAll(`[${attr}]`).forEach(b => b.onclick = async () => { await fn(b.getAttribute(attr)); document.querySelectorAll(`[${attr}]`).forEach(o => o.classList.toggle('on', o === b)); });
  pick('data-theme-set', k => { pdLS('catlab-theme', k || null); window.applyTheme?.(); });
  pick('data-start', k => pdLS(START_KEY, k || null));
  pick('data-fs', k => { pdLS('catlab-fs', k || null); window.applyFs?.(); });
}
async function exportReminderICS() {
  {
    const list = await allReminders();
    if (!list.length) return alert('目前沒有未來的提醒日期。\n先在貓咪資料設定血檢間隔，或幫品項填有效期限／週期。');
    if (!await askConfirm(`將加入 ${list.length} 個提醒（下次血檢、健康檢查、疫苗、點藥、自訂提醒、品項到期與定期事項，前一天與當天提醒）：\n` + list.slice(0, 8).map(x => `${fmtDate(x.date)} ${x.title}`).join('\n') + (list.length > 8 ? '\n…' : '') + '\n\n接著在 iPhone 上選「全部加入」。加入後，iPhone 行事曆的小工具也看得到倒數；日期變動後可以再加入一次（舊的可在行事曆裡刪除）。', { ok: '加入行事曆' })) return;
    downloadICSList(list, 'cat-reminders.ics');
  }
}
async function settingsWireRest() {
  $('#badge').onchange = async e => {
    const el = e.target;
    if (!el.checked) return pdKV('badgeOn', false);
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { el.checked = false; return alert('沒有取得通知權限。可以到 iPhone「設定 → 通知」找到本 app 開啟後再試一次。'); }
    pdKV('badgeOn', true);
  };
}

// 雲端備份次頁面：連結、備份紀錄、保留方式、解除連結
// v573 從「還原資料」按「連結 Dropbox」進來：返回到還原資料（原本因為還原算流程頁被略過，回到設定）
const backupBack = () => prevNav(/^#\/restore(\?|$)/) || '#/settings';
async function viewBackupSettings() {
  const s = await dbxState();
  if (!s.refresh) {
    render(`<div class="sethd">連結 Dropbox</div>
      <div class="setlist setpad">${dbxConnectHTML(s)}</div>`,
      { title: '自動備份', back: backupBack() });
    return bindDropboxCard();
  }
  render(`<div class="setlist" style="margin-top:14px">
      <div class="setkv"><span>狀態</span><b class="good">${ic('check', 'ic-s')} 已連結</b></div>
      <div class="setkv"><span>上次備份</span><b>${s.lastBackupAt ? whenTxt(s.lastBackupAt) : '尚未備份'}</b></div>
      <div id="dbxprog" class="setnote${_dbxProg ? ' prog' : ''}"${_dbxProg ? '' : ' hidden'}>${_dbxProg ? progInner(_dbxProg) : ''}</div>
      ${s.error && !_dbxBusy ? `<div class="setnote bad">${esc(s.error)}</div>` : ''}
      ${s.notice ? `<div class="setnote">${esc(s.notice)}</div>` : ''}
      <div class="setbtn"><button id="dbxnow" class="btn primary block">${ic('cloud', 'ic-s')} 立即備份</button></div>
    </div>
    

    <div class="sethd">Dropbox 裡的備份</div>
    <div class="setlist" id="bklist"><div class="setpad prog">${progInner('讀取中…')}</div></div>
    <p class="muted small setfoot" style="margin-top:8px">保留每天 30 份、每月 12 份。</p>

    <div class="setlist" style="margin-top:18px">
      ${setRow({ href: '#/restore', icon: 'cycle', title: '還原資料', sub: '選一份備份，勾選要還原的資料' })}
    </div>

    <div class="setlist" style="margin-top:22px"><button type="button" class="setrow danger" id="dbxoff"><span class="settx"><b>解除連結</b></span></button></div>
    `,
    { title: '自動備份', back: backupBack() });
  bindDropboxCard();
  if (s.notice) setTimeout(() => dbxSave({ notice: null }), 1000);
  const el = $('#bklist');
  try {
    const list = await dbxBackupList();
    if (!el) return;
    if (!list.length) { el.innerHTML = '<div class="setkv"><span class="muted">還沒有備份</span></div>'; return; }
    const n = k => list.filter(f => f.info.kind === k).length;
    const newest = list.filter(f => f.info.kind === 0)[0] || list[0];
    const parts = [[0, '每天'], [2, '每月'], [1, '另存']].filter(([k]) => n(k)).map(([k, l]) => `${l} ${n(k)}`);
    el.innerHTML = `<div class="setkv"><span>最新</span><b>${esc(newest.info.label)}</b></div>
      <div class="setkv"><span>共 ${list.length} 份</span><b class="muted">${parts.join(' · ')} · ${fmtMB(list.reduce((a, f) => a + f.size, 0))}</b></div>
      <details class="bkmore"><summary>查看全部</summary>${list.map(f => `<div class="setkv"><span>${esc(f.info.label)}${f.info.tag ? `<small class="muted">  · ${f.info.tag}</small>` : ''}</span><b class="muted">${fmtMB(f.size)}</b></div>`).join('')}</details>`;
  } catch (e) { if (el) el.innerHTML = `<div class="setnote bad">讀取失敗：${esc(e.message)}</div>`; }
}

// v249 報告項目順序：長按拖曳調整（段落標題也能拖），存在 kv repOrder
const labBack = q => /^#\/rec/.test(q?.get?.('from') || '') ? q.get('from') : '#/rec?sec=reports&edit=1';   // v463 從紀錄的編輯模式進來
async function viewOrderSettings(q) {
  const items = await getItems(), order = REP_ORDER.slice();
  const lbl = x => { if (x.startsWith('x:')) { const c = x.slice(2); return [c, (ORDER_X[c] || '') + '（其他項目）']; }
    const it = items.find(i => i.key === x); return [/^(NEU|LYM|MONO|EOS|BASO)P$/.test(x) ? '%' + x.slice(0, -1) : it.abbr, it.name]; };
  render(`
    <div class="card"><div class="row-between"><div class="ordtpl"><b>預設報告格式</b><div class="muted small">${esc(tplLabel(TPL_NOW))}</div></div><button type="button" class="btn tint" id="tpldef">更改</button></div></div>
    <h3 class="sethd">IDEXX 格式的項目順序</h3>
    <div class="card ordlist" id="ordl">${order.map(x => x[0] === '#'
      ? `<div class="ordrow ordhd" data-id="${esc(x)}">${esc(x.slice(1))}</div>`
      : (([a, b]) => `<div class="ordrow" data-id="${esc(x)}"><b>${esc(a)}</b><small class="muted">${esc(b)}</small><span class="ordgrip"></span></div>`)(lbl(x))).join('')}</div>
    <div class="btnrow" style="margin-bottom:16px"><button id="ordreset" class="btn tint">還原預設順序</button></div>
  `, { title: '報告項目順序', back: labBack(q) });
  $('#tpldef').onclick = () => openTplPicker(TPL_NOW, async ids => { await dbPut('kv', ids, 'repTpl'); TPL_NOW = ids.length ? ids : TPL_DEF; toast('已更改預設格式'); viewOrderSettings(); });
  enableReorder($('#ordl'), async ids => { await dbPut('kv', ids, 'repOrder'); REP_ORDER = mergeOrder(ids, items); toast('已儲存順序'); }, '.ordrow');
  $('#ordreset').onclick = async () => {
    if (!await askConfirm('把報告項目順序還原成預設（CBC、生化…）？', { ok: '還原預設' })) return;
    await dbDel('kv', 'repOrder'); toast('已還原'); viewOrderSettings();
  };
}
// 預設參考範圍次頁面（v484：新增、刪除、還原都先進草稿，按「儲存」才寫入）
async function viewRangeSettings(q) {
  pdStart(labBack(q));
  const items = PD.kv.items || await getItems();
  const openG = new Set($$('details.group[open]').map(d => d.dataset.g));
  const rows = GROUPS.map(g => {
    const gi = items.filter(i => i.group === g);
    if (!gi.length) return '';
    return `<details data-g="${esc(g)}"${openG.has(g) ? ' open' : ''} class="group"><summary>${g}（${gi.length}）</summary><div class="items settings-items${items.some(x => x.custom) ? ' hasdel' : ''}">
      ${gi.map(i => `<div class="irow" data-key="${esc(i.key)}">
        <div class="nm"><b>${esc(i.abbr)}</b><small>${esc([i.name, i.unit].filter(Boolean).join(" · "))}</small></div>
        ${i.qual ? '<span class="muted small" style="grid-column:span 2;text-align:center">陰性／陽性</span>' : `<input class="lo" inputmode="decimal" value="${fmtNum(i.lo)}" aria-label="下限" placeholder="—">
        <input class="hi" inputmode="decimal" value="${fmtNum(i.hi)}" aria-label="上限" placeholder="—">`}
        ${i.custom ? `<button type="button" class="del" aria-label="刪除">✕</button>` : '<span></span>'}
      </div>`).join('')}</div></details>`;
  }).join('');
  render(`
    ${rows}
    <div class="btnrow" style="margin-bottom:16px"><button id="reset" class="btn tint">還原預設範圍</button></div>
    ${pdBar()}
    <div class="card"><h2>新增自訂項目</h2>
      <form id="addf">
        <label class="field"><span>縮寫 *</span><input name="abbr" required placeholder="UPC"></label>
        <label class="field"><span>中文名&#8203;稱</span><input name="zh_lbl" autocomplete="off" autocorrect="off" spellcheck="false"></label>
        <label class="field"><span>單位</span><input name="unit"></label>
        <div class="row-between"><label class="field" style="flex:1"><span>下限</span><input name="lo" inputmode="decimal"></label>
        <label class="field" style="flex:1"><span>上限</span><input name="hi" inputmode="decimal"></label></div>
        <label class="field"><span>分類</span><select name="group">${GROUPS.map(g => `<option ${g === '其他' ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
        <button class="gbtn">${gAddInner('新增項目')}</button>
      </form></div>
    <p class="muted small" style="text-align:center;margin-top:24px">預設範圍僅供參考，請以檢驗報告與獸醫判讀為準。</p>
  `, { title: '預設參考範圍', back: labBack(q) });
  pdWire();
  const collect = () => items.map(i => {
    const row = $(`.irow[data-key="${CSS.escape(i.key)}"]`);
    return row && $('.lo', row) ? { ...i, lo: numOrNull($('.lo', row).value.trim()), hi: numOrNull($('.hi', row).value.trim()) } : i;
  });
  const setDraft = (v, redraw) => { PD.kv.items = v; pdDirty(); if (redraw) viewRangeSettings(q); };
  $$('.settings-items input').forEach(x => x.addEventListener('input', () => setDraft(collect())));
  $('#reset').onclick = async () => {
    if (!await askConfirm('把內建項目的參考範圍還原成預設值？（自訂項目會保留）', { ok: '還原預設' })) return;
    setDraft(collect().map(i => i.custom ? i : { ...DEFAULT_ITEMS.find(d => d.key === i.key) }), true);
  };
  $$('.settings-items .del').forEach(b => b.onclick = async () => {
    const key = b.closest('.irow').dataset.key;
    if (!await askConfirm('刪除這個自訂項目？已存在報告裡的數值不會被刪，但不再顯示在表格和圖表。', { ok: '刪除', danger: true })) return;
    setDraft(collect().filter(i => i.key !== key), true);
  });
  $('#addf').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target), abbr = String(fd.get('abbr')).trim();
    const cur = collect();
    if (cur.some(i => i.abbr.toUpperCase() === abbr.toUpperCase())) return alert('已經有這個項目了');
    cur.push({ key: 'C_' + abbr.toUpperCase(), abbr, name: String(fd.get('zh_lbl') || '').trim() || abbr, unit: String(fd.get('unit') || '').trim(),
      lo: numOrNull(fd.get('lo')), hi: numOrNull(fd.get('hi')), group: fd.get('group'), custom: true });
    setDraft(cur, true); toast('已加入，按「儲存」後生效');
  };
}

const blobToDataURL = b => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = fr.onabort = () => rej(fr.error || new Error('附件讀不出來')); fr.readAsDataURL(b); });   // v588 讀不出來的附件不能讓備份一直卡住
// v588 一個附件壞掉只略過那一個（記到錯誤紀錄），其他照常備份
const photoToJSONSafe = (p, i) => photoToJSON(p).catch(e => { logIssue('backup', `附件讀不出來，已略過：${attLabel(p, typeof i === 'number' ? i : null)}`, e && e.message || ''); return null; });
const dataURLToBlob = async u => (await fetch(u)).blob();
// 備份資料：inlinePhotos = true 時把報告照片一起放進檔案（手動匯出用）；false 時只放照片清單（Dropbox 照片另外上傳）
// 附件的排列順序（v58）與編輯版本（v73）也要備份
const photoMeta = p => ({ ...(Number.isFinite(p.order) ? { order: p.order } : {}), ...(p.rev ? { rev: p.rev } : {}), ...(p.role ? { role: p.role } : {}) });
async function photoToJSON(p) {
  return { id: p.id, reportId: p.reportId, kind: p.kind || 'image', name: p.name || '', ...photoMeta(p),
    data: await blobToDataURL(p.blob), previews: p.previews ? await Promise.all(p.previews.map(blobToDataURL)) : undefined };
}
async function buildBackupData(inlinePhotos = true) {
  const [cats0, reports, events, photos, items, supplies0] = await Promise.all([dbAll('cats'), dbAll('reports'), dbAll('events'), dbAll('photos'), dbGet('kv', 'items'), dbAll('supplies')]);
  const supCatLow = await dbGet('kv', 'supCatLow');
  // 小設定：體重單位、照片辨識引擎
  const settings = { weightUnit: await dbGet('kv', 'weightUnit').catch(() => null), ocrEngine: await dbGet('kv', 'ocrEngine').catch(() => null),
    catOrder: await dbGet('kv', 'catOrder').catch(() => null), repOrder: await dbGet('kv', 'repOrder').catch(() => null), repTpl: await dbGet('kv', 'repTpl').catch(() => null), supCats: await dbGet('kv', 'supCats').catch(() => null),
    supTags: await dbGet('kv', 'supTags').catch(() => null), supTagLow: await dbGet('kv', 'supTagLow').catch(() => null),
    supBrandLow: await dbGet('kv', 'supBrandLow').catch(() => null), supLowDef: await dbGet('kv', 'supLowDef').catch(() => null),
    carePresets: await dbGet('kv', 'carePresets').catch(() => null), evTypes: await dbGet('kv', 'evTypes').catch(() => null), icFav: await dbGet('kv', 'icFav').catch(() => null), logOpts: await dbGet('kv', 'logOpts').catch(() => null),
    homeCfg: await dbGet('kv', 'homeCfg').catch(() => null), calCfg: await dbGet('kv', 'calCfg').catch(() => null), careView: await dbGet('kv', 'careView').catch(() => null), supPrefs: await dbGet('kv', 'supPrefs').catch(() => null) };
  const b2u = b => blobToDataURL(b).catch(() => null);   // v588 照片壞掉時這張不備份，其他照常
  const withPhoto = list => Promise.all(list.map(async o => ({ ...o, ...('photo' in o ? { photo: o.photo ? await b2u(o.photo) : null } : {}),
    ...(o.photoSrc instanceof Blob ? { photoSrc: await b2u(o.photoSrc) } : { photoSrc: undefined }),
    ...(o.pedPhoto instanceof Blob ? { pedPhoto: await b2u(o.pedPhoto) } : { pedPhoto: undefined }) })));
  const [cats, supplies] = await Promise.all([withPhoto(cats0), withPhoto(supplies0)]);
  return {
    app: 'catlab', version: 3, exportedAt: new Date().toISOString(), cats, reports, events, supplies, items: items || null, supCatLow: supCatLow || undefined, settings,
    photos: inlinePhotos ? (await Promise.all(photos.map(photoToJSONSafe))).filter(Boolean) : photos.map(p => ({ id: p.id, reportId: p.reportId, ...photoMeta(p) })),
  };
}
// 手動匯出：照片一張一張轉成文字接進檔案，每幾張就併進 Blob 釋放記憶體，
// 避免把所有照片組成一個超大字串（iPhone Safari 會因記憶體不足而閃退）
async function buildBackupBlob(onProgress = () => {}) {
  const { photos: _refs, ...rest } = await buildBackupData(false);
  const photos = await dbAll('photos');
  let blob = new Blob([JSON.stringify(rest).slice(0, -1) + ',"photos":[']);
  let parts = [], wrote = 0;
  for (let i = 0; i < photos.length; i++) {
    onProgress(i + 1, photos.length);
    const pj = await photoToJSONSafe(photos[i], i); if (!pj) continue;
    parts.push((wrote++ ? ',' : '') + JSON.stringify(pj));
    if (parts.length >= 3) { blob = new Blob([blob, ...parts]); parts = []; }
  }
  return new Blob([blob, ...parts, ']}'], { type: 'application/json' });
}
async function exportBackup() {
  progToast('準備備份檔…');
  let blob;
  try { blob = await buildBackupBlob((i, n) => progToast(`準備備份檔：報告檔案 ${i} / ${n}`)); } finally { progToast(''); }
  const stamp = new Date().toTimeString().slice(0, 5).replace(':', '');
  const done = await shareOrDownload(new File([blob], `${brandName()}備份-${today()}-${stamp}.json`, { type: 'application/json' }));
  if (!done) return toast('沒有備份');   // v621 原本按取消也記成已備份，首頁的備份提醒會消失
  await tx('kv', 'readwrite', t => t.objectStore('kv').put(Date.now(), 'lastExport'), { quiet: true }).catch(() => {});
  toast('已備份'); if (/^#\/settings/.test(location.hash)) route();   // 重畫，「上次」時間馬上更新
}
// 檢查備份檔：格式、版本、每筆資料的必要欄位、報告和附件是否對得上。回傳 { fatal, notes, data }
const BACKUP_VERSION = 3;
function validateBackup(data, existingCatIds = new Set()) {
  const notes = [];
  if (!data || typeof data !== 'object' || data.app !== 'catlab') return { fatal: '這不是本 app 的備份檔' };
  if (+data.version > BACKUP_VERSION) return { fatal: `這個備份檔來自較新版本的 app（格式 ${data.version}），請先更新 app 再匯入。` };
  for (const k of ['cats', 'reports', 'events', 'supplies', 'photos']) {
    if (data[k] != null && !Array.isArray(data[k])) return { fatal: `備份檔內容損壞（${k} 格式不對），沒有匯入任何資料。` };
  }
  const keep = (list, ok, label) => {
    const good = (list || []).filter(ok), bad = (list || []).length - good.length;
    if (bad) notes.push(`${bad} 筆${label}資料不完整，會略過`);
    return good;
  };
  const isDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  // v588 編號不能有 < > " ' & ` 或空白（被改過的備份檔可能藏程式碼）
  const okId = v => typeof v === 'string' && /^[^<>"'&`\s]{1,100}$/.test(v);
  const cats = keep(data.cats, c => c && okId(c.id) && typeof c.name === 'string', '貓咪');
  const catIds = new Set([...existingCatIds, ...cats.map(c => c.id)]);
  const reports = keep(data.reports, r => r && okId(r.id) && (isDate(r.date) || (r.kind === 'doc' && !r.date)) && catIds.has(r.catId)   /* v588 沒有日期的文件也要還原 */
    && (r.values == null || typeof r.values === 'object') && (r.extras == null || Array.isArray(r.extras)), '報告');
  const events = keep(data.events, e => e && okId(e.id) && isDate(e.date) && catIds.has(e.catId), '紀錄');
  const supplies = keep(data.supplies, x => x && okId(x.id) && typeof x.name === 'string', '品項');
  // 附件屬於報告或日常紀錄（紀錄的照片／影片 reportId＝紀錄 id）
  const ownerIds = new Set([...reports.map(r => r.id), ...events.map(e => e.id)]);
  const allPhotos = data.photos || [];
  const hasData = p => (typeof p.data === 'string' && p.data.startsWith('data:')) || (typeof Blob !== 'undefined' && p.blob instanceof Blob);
  const photos = allPhotos.filter(p => p && okId(p.id) && hasData(p) && ownerIds.has(p.reportId));
  const refsOnly = allPhotos.filter(p => p && !p.data && !p.blob).length;
  if (refsOnly) notes.push(`${refsOnly} 個附件不在這個備份檔裡（例如 Dropbox 備份的照片另外存放）`);
  const broken = allPhotos.length - photos.length - refsOnly;
  if (broken) notes.push(`${broken} 個附件損壞或找不到對應的報告／紀錄，會略過`);
  if (data.items != null && !Array.isArray(data.items)) { notes.push('自訂項目設定格式不對，會略過'); data.items = null; }
  return { notes, data: { ...data, cats, reports, events, supplies, photos } };
}
// 回傳 true = 已匯入

// 清除所有資料（設定最下方）：二次確認後清空這支手機上的資料庫與本 app 的 localStorage，Dropbox 雲端的備份不動。
// 辨識模型快取（catlab-libs-v1）不是使用者資料，保留，免得重新下載。
async function wipeAllData() {
  if (_dbxBusy) return alert('正在備份或還原，請等完成後再清除');
  const [cats, reps, evs, ph, sup, s] = await Promise.all(['cats', 'reports', 'events', 'photos', 'supplies'].map(dbAll).concat(dbxState()));
  const changed = +localStorage.getItem('catlab-changed') || 0;
  const bk = !s.refresh ? '還沒連結 Dropbox，清除後無法從雲端找回。建議先下載備份檔。'
    : s.lastBackupAt && changed <= s.lastBackupAt ? `Dropbox 已備份到最新（${whenTxt(s.lastBackupAt)}），清除後可以用「還原資料」找回。`
    : '有資料還沒備份到 Dropbox，建議先到「自動備份」按「立即備份」。';
  const n = [[cats, '隻貓咪'], [reps, '份報告'], [evs, '筆紀錄與體重'], [ph, '個照片與附件'], [sup, '個品項']].filter(x => x[0].length).map(x => x[0].length + ' ' + x[1]).join('、');
  if (!await askConfirm(`會刪除這支手機上的所有資料${n ? '：' + n : ''}，以及所有設定與 Dropbox 連結。\n\n${bk}\n\nDropbox 雲端裡的備份不會被刪除。`, { title: '清除所有資料？', ok: '繼續', danger: true, twice: false })) return;
  if (!await askConfirm('清除後無法復原。確定要永久刪除這支手機上的所有資料嗎？', { title: '最後確認', ok: '永久刪除', cancel: '取消', danger: true, twice: false })) return;
  clearTimeout(_dbxTimer);
  try {
    const stores = ['cats', 'reports', 'photos', 'events', 'supplies', 'kv', 'trash'];
    await tx(stores, 'readwrite', t => { stores.forEach(n => t.objectStore(n).clear()); }, { quiet: true });
    Object.keys(localStorage).filter(k => k.startsWith('catlab')).forEach(k => localStorage.removeItem(k));
  } catch (e) { return alert('清除失敗：' + e.message + '\n資料沒有被刪除，請稍後再試。'); }
  navigator.clearAppBadge?.().catch?.(() => {});
  alert('已清除所有資料');
  navReplace(location.pathname + '#/');
  location.reload();
}

/* ---------- v213 辨識測試：用 app 本身的辨識程式跑一張照片，看引擎、時間、錯誤與讀到的文字；不存任何資料、照片不上傳 ---------- */
async function viewOcrTest() {
  render(`    <div class="card">
      <label class="field" style="margin-top:0"><span>引擎</span><select id="otEng" class="kindsel" style="width:100%">
        <option value="auto">和新增報告一樣（設定的引擎，失敗時改用備援）</option>
        ${Object.entries(OCR_ENGINES).map(([k, l]) => `<option value="${k}">只用：${l}</option>`).join('')}</select></label>
      <label class="check"><input type="checkbox" id="otLow"> 省記憶體模式</label>
      <div class="btn3 pickrow otpick">${ocrPickHTML({ attrs: 'data-ot', multiple: false })}</div>
      <div class="otprog" id="otProg" hidden></div>
    </div>
    <div id="otOut"></div>`, { title: '辨識測試', back: '#/settings/diag' });
  const otIns = () => $$('#app input[data-ot]');
  const otRun = async ev => {
    const f = ev.target.files[0]; ev.target.value = '';
    if (!f) return;
    const eng = $('#otEng').value, low = $('#otLow').checked, t0 = Date.now(), steps = [];
    let last = '';
    const prog = (m, p) => { const now = Date.now(), k = String(m).replace(/[\d.]+/g, '#'); if (k !== last) steps.push(`${((now - t0) / 1000).toFixed(1)} 秒　${m}`); last = k; setProgress($('#otProg'), m, p); };
    $('#otOut').innerHTML = ''; otIns().forEach(x => { x.disabled = true; }); window.reportBusy = true; setProgress($('#otProg'), '準備中…');
    let res = null, err = '';
    try { res = await processFile(f, true, prog, 'blood', low && eng === 'auto' ? 'tess' : eng, low); }
    catch (e) { err = e.message || String(e); }
    finally { releaseOcr(); otIns().forEach(x => { x.disabled = false; }); window.reportBusy = false; setProgress($('#otProg'), ''); }
    const sec = ((Date.now() - t0) / 1000).toFixed(1);
    const pr = res?.text ? parseOcrText(res.text, await getItems()) : null;
    const nv = pr ? Object.keys(pr.values).length : 0, nx = res?.text ? parseExtras(res.text).length : 0;
    const info = [
      `結果：${err ? '失敗' : res?.text ? '有讀到文字' : '沒有讀到文字'}`,
      `用了：${{ p6s: 'PaddleOCR', p6t: 'PaddleOCR（快速）', tess: 'Tesseract' }[res?.engine] || res?.engine || '無'}`,
      `選的引擎：${eng}${low ? '（省記憶體）' : ''}`,
      `總時間：${sec} 秒`,
      `檔案：${f.type || '未知類型'}，${(f.size / 1024 / 1024).toFixed(1)} MB`,
      `讀到：數值項目 ${nv} 項、陰性陽性類 ${nx} 項、日期 ${pr?.date || '沒有'}`,
      `裝置：${navigator.userAgent}`,
      `記憶體：${navigator.deviceMemory ? navigator.deviceMemory + ' GB' : '瀏覽器不提供'}，多執行緒：${self.crossOriginIsolated ? '可以' : '不行'}`,
    ];
    const errs = [...new Set([...(res?.errs || []), ...(err ? [err] : [])])];
    const report = [...info, '', '錯誤：', ...(errs.length ? errs : ['沒有']), '', '步驟：', ...steps].join('\n');
    $('#otOut').innerHTML = `<div class="card"><h3>結果</h3>${info.map(x => `<div class="small" style="word-break:break-all">${esc(x)}</div>`).join('')}
        <h3 style="margin-top:12px">錯誤訊息</h3>${errs.length ? errs.map(x => `<div class="small flag-H" style="word-break:break-all">${esc(x)}</div>`).join('') : '<div class="muted small">沒有</div>'}
        <details style="margin-top:12px"><summary>步驟與時間（${steps.length}）</summary><div class="muted small" style="white-space:pre-wrap">${esc(steps.join('\n'))}</div></details>
        <details style="margin-top:8px"><summary>讀到的原始文字</summary><pre class="ottext">${esc(res?.text || '')}</pre></details>
        <button type="button" class="btn tint block" id="otCopy" style="margin-top:12px">複製結果（不含原始文字）</button></div>`;
    $('#otCopy').onclick = async () => { try { await navigator.clipboard.writeText(report); toast('已複製'); } catch { prompt('長按複製', report); } };
  };
  otIns().forEach(inp => { inp.onchange = otRun; });
}


/* ================= 問題回報與診斷（v225，#/settings/diag） =================
   集中看這支手機記下的問題（程式錯誤、照片辨識、Dropbox 備份），可以複製回報內容；辨識測試也在這裡。
   之後可以在這裡加上「直接回報」。 */
async function viewDiag() {
  const list = diagAll().reverse();
  const dbx = await dbxState().catch(() => ({}));
  const est = navigator.storage?.estimate ? await navigator.storage.estimate().catch(() => null) : null;
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted().catch(() => null) : null;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const info = [
    ['App 版本', APP_VER],
    ['裝置', (navigator.userAgent.match(/\(([^)]+)\)/) || [, navigator.userAgent])[1]],
    ['開啟方式', standalone ? '主畫面 App' : '瀏覽器分頁'],
    ['資料用量', est?.usage != null ? `約 ${(est.usage / 1048576).toFixed(1)} MB` : '瀏覽器不提供'],
    ['系統自動清除', persisted == null ? '瀏覽器不提供' : persisted ? '不會清除' : '可能被清除'],
    ['Dropbox', dbx.refresh ? (dbx.error ? `已連結 · 上次失敗：${dbx.error}` : `已連結 · 上次備份 ${dbx.lastBackupAt ? whenTxt(dbx.lastBackupAt) : '無'}`) : '未連結'],
    ['照片辨識引擎', OCR_ENGINES[(await dbGet('kv', 'ocrEngine').catch(() => null)) || 'p6s'] || ''],
  ];
  const when = t => { const d = new Date(t), p2 = n => String(n).padStart(2, '0'); return `${fmtDate(`${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  render(`    <div class="sethd">這支手機</div>
    <div class="setlist">${info.map(([k, v]) => `<div class="setkv"><span>${k}</span><b class="selectable">${esc(v)}</b></div>`).join('')}</div>
    <div class="sethd">問題紀錄（${list.length}）</div>
    ${list.length ? `<div class="setlist diaglist">${list.map((x, i) => `<details class="diagrow"><summary><span class="diagk ${x.kind}">${esc(DIAG_KINDS[x.kind] || x.kind)}</span><span class="diagm"><b>${esc(x.msg)}</b><small>${when(x.at)}${x.n > 1 ? ` · ${x.n} 次` : ''} · ${esc(x.page)} · ${esc(x.ver || '')}</small></span></summary>${x.detail ? `<pre class="diagd selectable">${esc(x.detail)}</pre>` : '<div class="muted small diagd">沒有更多資訊</div>'}</details>`).join('')}</div>`
      : `<div class="setlist"><div class="setkv"><span>${ic('check', 'ic-s')} 沒有問題紀錄</span></div></div>`}
    <div class="dgcopy"><button type="button" class="btn primary block" id="dgcopy">${ic('doc', 'ic-s')} 複製回報內容</button></div>
    <div class="sethd">工具</div>
    <div class="setlist">
      ${setRow({ href: '#/settings/ocrtest', icon: 'viewfinder', title: '辨識測試', sub: '用一張照片測試辨識，不會存成報告' })}
      ${list.length ? `<button type="button" class="setrow" id="dgclear"><span class="seti">${ic('trash')}</span><span class="settx"><b>清除問題紀錄</b><small>只清這裡的紀錄，不影響貓咪資料</small></span></button>` : ''}
    </div>`, { title: '問題回報與診斷', back: '#/settings' });
  $('#dgcopy').onclick = async () => {
    const txt = [`【${brandName()} 問題回報】`, ...info.map(([k, v]) => `${k}：${v}`), '', `問題紀錄（最近 ${Math.min(20, list.length)} 筆）：`,
      ...(list.length ? list.slice(0, 20).map(x => `- ${when(x.at)} [${DIAG_KINDS[x.kind] || x.kind}] ${x.msg}${x.n > 1 ? `（${x.n} 次）` : ''}　${x.page} ${x.ver || ''}${x.detail ? '\n    ' + x.detail.split('\n').slice(0, 4).join('\n    ') : ''}`) : ['沒有']),
      '', '問題描述：（請寫下當時在做什麼、看到什麼）'].join('\n');
    try { await navigator.clipboard.writeText(txt); toast('已複製，可以貼到訊息裡'); }
    catch { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('已複製'); }
  };
  const cl = $('#dgclear');
  if (cl) cl.onclick = async () => { if (!await askConfirm('清除所有問題紀錄？', { ok: '清除', danger: true })) return; try { localStorage.removeItem(DIAG_KEY); } catch {} viewDiag(); };
}

// v226 提醒（#/settings/reminders）；v456 起只放通知方式
async function viewReminders() {
  pdStart('#/settings');
  const bOn = PD && 'badgeOn' in PD.kv ? PD.kv.badgeOn : await badgeOn();
  // v456 設定只放這支手機的通知方式；每隻貓的提醒（血檢、健康檢查、疫苗、點藥、回診、自訂提醒）移到貓咪總覽「近期事項 → 全部」，定期事項在「管理」
  const h = `<div class="sethd">通知方式</div><div class="setlist">
      <div class="setrow"><span class="seti">${ic('alert')}</span><span class="settx"><b>開啟 App 時跳出提醒</b><small>每天第一次打開時列出到期項目</small></span>
        <label class="switch"><input type="checkbox" id="popOn" ${popupOn() ? 'checked' : ''} aria-label="開啟 App 時跳出提醒"><span></span></label></div>
      <div class="setrow"><span class="seti">${ic('bell')}</span><span class="settx"><b>App 圖示數字</b><small>${badgeSupported() ? '顯示 3 天內到期與已過期的提醒數量' : '需要 iOS 16.4 以上，並從主畫面圖示開啟'}</small></span>
        <label class="switch"><input type="checkbox" id="badge" ${bOn ? 'checked' : ''} ${badgeSupported() ? '' : 'disabled'} aria-label="App 圖示數字"><span></span></label></div>
      ${setRow({ id: 'remics', icon: 'calendar', title: '加入 iPhone 行事曆', sub: '下次日期與定期事項，前一天與當天提醒' })}
    </div>
    <p class="muted small setfoot">各貓咪的提醒在貓咪頁的「提醒設定」；定期事項在下方選單的「提醒」。</p>`;
  render(h + pdBar(), { title: '通知', back: '#/settings' });
  pdWire();
  $('#remics').onclick = exportReminderICS;
  $('#popOn').onchange = e => pdLS(POPUP_KEY, e.target.checked ? null : '0');
  settingsWireRest();
}

/* v456 每隻貓的提醒（#/cat/:id/reminders，貓咪總覽「近期事項」右邊「全部 ›」進入）：定期血檢、定期健康檢查、疫苗、點藥、回診、自訂提醒。
   間隔、下次日期、停止都先在畫面上改，按底部「儲存」才寫入；取消、返回在有修改時先問。自訂提醒的新增、編輯、已完成用面板（面板裡有自己的取消｜儲存）。 */
async function viewCatReminders(id) {
  const back = `#/cat/${id}`;
  const cat0 = await dbGet('cats', id); if (!cat0) { location.hash = '#/'; return; }
  const ch = { rm: null, cm: null, ev: {} };   // 尚未儲存的修改：血檢間隔、健康檢查間隔、紀錄的下次日期（'' ＝停止）
  let dirty = false;
  const mark = () => { dirty = true; window._formDirty = true; const h = $('#savehint'), b = $('#remsave'); if (h) h.textContent = ''; if (b) b.disabled = false; };
  const persist = async () => {
    const c = await dbGet('cats', id);
    if (c && (ch.rm != null || ch.cm != null)) { if (ch.rm != null) c.recheckMonths = ch.rm; if (ch.cm != null) c.checkupMonths = ch.cm; await dbPut('cats', c); }
    for (const [eid, f] of Object.entries(ch.ev)) { const e = await dbGet('events', eid); if (!e) continue; Object.assign(e, f); await dbPut('events', e); }
    ch.rm = ch.cm = null; ch.ev = {}; dirty = false; window._formDirty = false; updateBadge();
  };
  const leave = async () => { if (dirty && !await askConfirm('放棄這次的修改？', { ok: '放棄修改', cancel: '取消', danger: true })) return; dirty = false; window._formDirty = false; location.hash = backTo(back); };
  const first = async () => { if (!dirty) return true; if (!await askConfirm('先儲存目前的修改？', { ok: '儲存', cancel: '取消' })) return false; await persist(); return true; };
  const draw = async () => {
    const y = scrollY;
    const c = await dbGet('cats', id); if (!c) return;
    const [reports, events] = await Promise.all([dbByIdx('reports', 'catId', id), dbByIdx('events', 'catId', id)]);
    reports.sort((a, b) => a.date.localeCompare(b.date));
    const cv = { ...c, ...(ch.rm != null ? { recheckMonths: ch.rm } : {}), ...(ch.cm != null ? { checkupMonths: ch.cm } : {}) };
    const evs = events.map(e => ch.ev[e.id] ? { ...e, ...ch.ev[e.id] } : e);
    const t = today();
    const left = d => { const n = daysBetween(t, d); return `<span class="${n < 0 ? 'bad' : n <= 3 ? 'warn' : ''}">${vaxDueTxt(d)}</span>`; };
    // v581 提醒設定改成 C（使用者選定）：分成「定期檢查｜下次日期｜自訂提醒」三張卡，區塊標題在卡片外面；每列「名稱｜格子｜最右小欄」64 高、不放圖示
    const row = (icon, title, sub, ctl) => `<div class="arow remc"><span class="settx"><b>${esc(title)}</b>${sub ? `<small>${sub}</small>` : ''}</span>${ctl}</div>`;   // v486 不提醒時不重複寫（下拉已經寫了）
    const dateCtl = (eid, f, v) => `<input type="date" class="remdate" aria-label="日期" data-ev="${esc(eid)}" data-f="${f}" value="${esc(v)}"><button type="button" class="gclr remclr" data-stop="${esc(eid)}" data-f="${f}">清除</button>`;   // v580 使用者：為何是停止，應該是清除
    const due = nextDue({ cat: cv, reports }), rm = String(cv.recheckMonths || '');
    let rows = '', rows2 = '', rows3 = '';
    rows += row('drop', '定期血檢', due ? `下次 ${fmtDate(due)} · ${left(due)}` : rm ? '存第一份血液檢查後開始算' : '',
      `<select class="remsel" aria-label="提醒間隔" data-rm>${[['', '不提醒'], ['1', '每 1 個月'], ['2', '每 2 個月'], ['3', '每 3 個月'], ['6', '每 6 個月'], ['12', '每年']]
        .map(([v, l]) => `<option value="${v}" ${rm === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`);
    const ck = checkupDue(cv, evs), cm = String(cv.checkupMonths || '');
    rows += row('stetho', '定期健康檢查', ck ? `下次 ${fmtDate(ck)} · ${left(ck)}` : cm ? '記一筆事由「健康檢查」的看診後開始算' : '',
      `<select class="remsel" aria-label="提醒間隔" data-cm>${CHECKUP_OPTS.map(([v, l]) => `<option value="${v}" ${cm === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`);
    vaxDue(evs).forEach(x => { rows2 += row(evType(x.e.type).icon, x.label, `${evType(x.e.type).label} · ${left(x.date)}`, dateCtl(x.e.id, 'nextDate', x.date)); });
    visitDue(evs).forEach(x => { rows2 += row('hospital', x.label, `${esc(visitName(x.e) || '看診')} · ${left(x.date)}`, dateCtl(x.e.id, 'nextVisit', x.date)); });
    remsOf(c).sort((a, b) => a.date.localeCompare(b.date)).forEach(r => { rows3 += row('bell', r.name, `${remEveryTxt(r)} · 下次 ${fmtDate(r.date)} · ${left(r.date)}`,
      `<span class="remtwo"><button type="button" class="btn sm tint" data-rmedit="${esc(r.id)}">編輯</button><button type="button" class="btn sm primary" data-rmdone="${esc(r.id)}">已完成</button></span>`); });
    render(`
      <div class="sethd">定期檢查</div><div class="card remcard">${rows}</div>
      ${rows2 ? `<div class="sethd">下次日期</div><div class="card remcard">${rows2}</div>` : ''}
      <div class="sethd">自訂提醒</div><div class="card remcard">${rows3}${foldAddHTML('新增提醒', 'remadd')}</div>
      <div class="savebar"><span id="savehint">${dirty ? '' : ''}</span><div class="sbbtns"><button type="button" class="btn" id="remcancel">取消</button><button type="button" class="btn primary" id="remsave"${dirty ? '' : ' disabled'}>儲存</button></div></div>`,
      { title: '提醒設定', back });
    scrollTo(0, y);
    if (dirty) window._formDirty = true;
    $('#back').onclick = ev => { ev.preventDefault(); ev.stopPropagation(); leave(); };
    $('#remcancel').onclick = leave;
    $('#remsave').onclick = async () => { await persist(); toast('已儲存'); location.hash = backTo(back); };
    $('[data-rm]').onchange = e => { ch.rm = e.target.value; mark(); draw(); };
    $('[data-cm]').onchange = e => { ch.cm = e.target.value; mark(); draw(); };
    $$('.remdate').forEach(el => el.onchange = () => { if (!el.value) return; (ch.ev[el.dataset.ev] ||= {})[el.dataset.f] = el.value; mark(); draw(); });
    $$('[data-stop]').forEach(b => b.onclick = () => { (ch.ev[b.dataset.stop] ||= {})[b.dataset.f] = ''; mark(); toast('按「儲存」後就不再提醒'); draw(); });
    $('#remadd').onclick = async () => { if (await first()) openRemAdd(id, draw); };
    $$('[data-rmedit]').forEach(b => b.onclick = async () => { if (!await first()) return; const cc = await dbGet('cats', id); const r = remsOf(cc).find(x => x.id === b.dataset.rmedit); if (r) openRemSheet(id, r, draw); });
    $$('[data-rmdone]').forEach(b => b.onclick = async () => { if (!await first()) return; const cc = await dbGet('cats', id); const r = remsOf(cc).find(x => x.id === b.dataset.rmdone); if (r) openRemDone(id, r, draw); });
  };
  window._formDirty = false;
  await draw();
}

// v226 最近刪除（#/settings/trash）
async function viewTrash() {
  const [list, cats] = await Promise.all([tx('trash', 'readonly', t => t.objectStore('trash').getAll()), dbAll('cats')]);
  list.sort((a, b) => b.at.localeCompare(a.at));
  const catName = id => (cats.find(c => c.id === id) || list.find(te => te.kind === 'cat' && te.data.id === id)?.data || {}).name || '';
  const info = te => {
    const d = te.data, n = (te.photos || []).length;
    if (te.kind === 'report') return { icon: 'doc', t: `${fmtDate(d.date)} ${repTitle(d)}`, k: '檢查報告', n };
    if (te.kind === 'event') return { icon: evType(d.type).icon, t: `${fmtDate(d.date)} ${d.type === 'weight' && d.value != null ? `體重 ${fmtNum(d.value)} kg` : d.title || evType(d.type).label}`, k: evType(d.type).label, n };
    if (te.kind === 'setting') return { icon: d.icon || 'gear', t: d.label || '', k: { evtype: '日常紀錄類型', extra: '日常紀錄類型', supcat: '庫存類別', preset: '定期事項常用項目' }[d.what] || '設定', n: 0 };
    if (te.kind === 'cat') { const x = te.extra || {}; return { icon: 'cat', t: d.name || '貓咪', k: `貓咪 · ${(x.reports || []).length} 份報告、${(x.events || []).length} 筆紀錄`, n }; }
    return { icon: isCare(d) ? (d.icon || 'cycle') : 'parcel', t: supName(d) || d.name || '品項', k: isCare(d) ? '定期事項' : '庫存', n };
  };
  render(`<p class="muted small setfoot" style="margin-top:14px">保留 ${TRASH_DAYS} 天後自動永久刪除，不會備份。</p>
    ${list.length ? `<div class="setlist">${list.map(te => { const x = info(te), cn = te.kind !== 'cat' && te.kind !== 'supply' ? catName(te.catId) : '';
      return `<div class="remrow"><span class="seti">${icOf(x.icon)}</span><span class="settx"><b>${esc(x.t)}</b><small>${esc([cn, x.k, x.n && x.n + ' 個附件'].filter(Boolean).join(' · '))}</small><small>刪除於 ${esc(whenTxt(te.at))} · 剩 ${trashLeft(te)} 天</small></span>
        <span class="remctl"><button type="button" class="btn sm danger" data-purge="${esc(te.id)}">永久刪除</button><button type="button" class="btn sm tint" data-back="${esc(te.id)}">還原</button></span></div>`; }).join('')}</div>
      <div class="setlist" style="margin-top:22px"><button type="button" class="setrow danger" id="trashall"><span class="settx"><b>全部永久刪除（${list.length}）</b></span></button></div>`
    : `<div class="note ok">${ic('check', 'ic-s')} 沒有最近刪除的資料</div>`}`, { title: '最近刪除', back: '#/settings/data' });
  const again = () => goReplace('#/settings/trash');
  $$('[data-back]').forEach(b => b.onclick = async () => {
    try { await restoreTrash(b.dataset.back); toast('已還原'); updateBadge(); again(); }
    catch (e) { alert(e.message); }
  });
  $$('[data-purge]').forEach(b => b.onclick = async () => {
    if (!await askConfirm('永久刪除這筆？刪除後無法復原。', { ok: '永久刪除', danger: true })) return;
    await tx('trash', 'readwrite', t => t.objectStore('trash').delete(b.dataset.purge), { quiet: true }); toast('已永久刪除'); again();
  });
  if ($('#trashall')) $('#trashall').onclick = async () => {
    if (!await askConfirm(`永久刪除這 ${list.length} 筆？刪除後無法復原。`, { ok: '全部永久刪除', danger: true })) return;
    await tx('trash', 'readwrite', t => t.objectStore('trash').clear(), { quiet: true }); toast('已清空'); again();
  };
}
