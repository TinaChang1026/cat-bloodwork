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
  if (PD) { if (location.hash.split('?')[0] === PD.path) return; pdRevert(); }   // v451 草稿：同一頁重畫時保留，離開就放棄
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
  const h = $('#savehint'), b = $('#pdsave'); if (h) h.textContent = '有尚未儲存的修改'; if (b) b.disabled = false;
}
function pdRevert() {
  if (!PD) return;
  const p = PD; PD = null;
  for (const [k, v] of Object.entries(p.ls)) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} }
  PREFS = p.snap;
  window.applyTheme?.(); window.applyFs?.();
  window._formDirty = false;
}
async function pdSave() {
  if (!PD) return;
  const p = PD;
  for (const k of p.touched) {
    if (p.reset.has(k) && JSON.stringify(PREFS[k]) === JSON.stringify(PREF_DEF[k])) await dbDel('kv', k);
    else await dbPut('kv', PREFS[k], k);
  }
  for (const [k, v] of Object.entries(p.kv)) await tx('kv', 'readwrite', t => t.objectStore('kv').put(v, k), { quiet: true });
  if ('badgeOn' in p.kv) { if (p.kv.badgeOn) await updateBadge(); else navigator.clearAppBadge?.().catch?.(() => {}); }
  PD = null; window._formDirty = false;
  toast('已儲存');
  location.hash = backTo(p.back);
}
async function pdLeave(to) {
  if (PD && PD.dirty && !await askConfirm('放棄這次的修改？', { ok: '放棄', cancel: '繼續編輯', danger: true })) return;
  const back = PD ? PD.back : '#/settings';
  pdRevert();
  location.hash = to || backTo(back);
}
const pdBar = () => `<div class="savebar"><span id="savehint">${PD && PD.dirty ? '有尚未儲存的修改' : ''}</span><div class="sbbtns"><button type="button" class="btn" id="pdcancel">取消</button><button type="button" class="btn primary" id="pdsave"${PD && PD.dirty ? '' : ' disabled'}>儲存</button></div></div>`;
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
  if (!a || a.id === 'back' || a.closest('.sheet-ov')) return;
  const to = a.getAttribute('href') || a.dataset.lkh; if (!to || to === location.hash) return;
  e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
  pdLeave(to);
}, true);
const prefSwitch = (id, on, title, sub, icon) => `<div class="setrow"><span class="seti">${ic(icon)}</span><span class="settx"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>
  <label class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} aria-label="${title}"><span></span></label></div>`;
const prefSeg = (attr, list, cur) => `<div class="seg segc themeseg">${list.map(([k, l]) => `<button type="button" ${attr}="${k}" class="${String(k) === String(cur) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const prefPick = (attr, fn) => $$(`[${attr}]`).forEach(b => b.onclick = async () => { await fn(b.getAttribute(attr)); $$(`[${attr}]`).forEach(o => o.classList.toggle('on', o === b)); });

// v409 今日紀錄的預覽（和貓咪總覽一樣的格子，只是示意）
const tdPreview = keys => { const l = keys.filter(todayTypeOf); return `<div class="todaygrid n${l.length}">${l.map(k => { const t = todayTypeOf(k); return `<div class="tday"><span class="evi">${icOf(t.icon)}</span><b>${esc(t.label)}</b><small>尚未紀錄</small></div>`; }).join('')}</div>`; };
// v409 選今日紀錄的類型：面板上方即時預覽，下方四欄格子點選（最多 4 個，依點選順序），按儲存才生效
function openTodayPicker(list, cur, onSave) {
  let l = cur.slice();
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<div class="sheet tdsheet" role="dialog" aria-label="今日紀錄顯示的類型"><div class="grab"></div>
    <h2 style="margin:0 0 4px">今日紀錄顯示的類型</h2><p class="muted small" style="margin:0 0 12px">點選要顯示的類型，最多 4 個，依點選的先後排列</p>
    <div class="tdprev tdlive"></div>
    <div class="quickrow evgrid tdgrid">${list.map(t => `<button type="button" data-td="${t.k}"><span>${icOf(t.icon)}<i class="tdn"></i></span>${esc(t.label)}</button>`).join('')}</div>
    <div class="btnrow cbar"><button type="button" class="btn" data-a="cancel">取消</button><button type="button" class="btn primary" data-a="ok">儲存</button></div></div>`;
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
async function viewHomeSettings() {
  pdStart('#/settings');
  const h = PREFS.homeCfg;
  // v406 和「新增日常紀錄」完全同一份清單與順序（上廁所一格、自己新增的格子也在）
  const today = todayKeys(h.today);
  const daily = pickTypes().filter(t => !t.hidden && t.k !== 'visit');
  today.forEach(k => { if (!daily.some(t => t.k === k) && todayTypeOf(k)) daily.push(todayTypeOf(k)); });   // 已選但現在隱藏的照樣列在最後，才取消得掉
  render(`<p class="muted small" style="margin:4px 4px 10px">所有貓咪的首頁共用這個設定。長按 ${ic('grip')} 拖曳調整順序。基本資料固定在最上面。</p>
    <div class="setlist" id="hsecs">${h.order.map(k => `<div class="setrow hsec" data-id="${k}"><span class="grip" aria-hidden="true">${ic('grip')}</span><span class="settx"><b>${HOME_SECS[k]}</b></span>
      <label class="switch"><input type="checkbox" data-hs="${k}" ${h.hidden.includes(k) ? '' : 'checked'} aria-label="${HOME_SECS[k]}"><span></span></label></div>`).join('')}</div>
    <div class="sethd">今日紀錄顯示的類型</div>
    <div class="setlist tdbox" id="tdbox" role="button" tabindex="0"><div class="tdprev" id="tdprev">${tdPreview(today)}</div>
      <div class="setrow tdmore"><span class="settx"><b>更改顯示的類型</b><small>最多 4 個</small></span>${ic('chevr', 'ic-s chevr')}</div></div>
    <div class="sethd">顯示筆數</div>
    <div class="setlist">
      <div class="setrow"><span class="settx"><b>近期事項</b></span></div><div class="setbtn" style="padding-top:0">${prefSeg('data-tn', [[3, '3 筆'], [5, '5 筆'], [10, '10 筆']], h.todoN)}</div>
      <div class="setrow"><span class="settx"><b>最近紀錄</b></span></div><div class="setbtn" style="padding-top:0">${prefSeg('data-rn', [[3, '3 筆'], [5, '5 筆'], [10, '10 筆']], h.recentN)}</div>
    </div>
    <p style="text-align:center;margin-top:18px"><button type="button" class="linkbtn" id="hreset">恢復預設配置</button></p>${pdBar()}`, { title: '貓咪首頁', back: '#/settings' });
  pdWire();
  enableReorder($('#hsecs'), async ids => { await savePref('homeCfg', { order: ids }); }, '.hsec');
  $$('[data-hs]').forEach(x => x.onchange = async () => { const k = x.dataset.hs, hid = PREFS.homeCfg.hidden.filter(y => y !== k); if (!x.checked) hid.push(k); await savePref('homeCfg', { hidden: hid }); });
  $('#tdbox').onclick = () => openTodayPicker(daily, todayKeys(PREFS.homeCfg.today), async l => { await savePref('homeCfg', { today: l }); $('#tdprev').innerHTML = tdPreview(l); });
  prefPick('data-tn', v => savePref('homeCfg', { todoN: +v }));
  prefPick('data-rn', v => savePref('homeCfg', { recentN: +v }));
  $('#hreset').onclick = async () => { await resetPref('homeCfg'); toast('已恢復預設，按「儲存」後生效'); goReplace(location.hash); };
}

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
function viewRecSettings() {
  pdStart('#/settings');
  const F = '%23%2Fsettings%2Frec';
  render(`<div class="setlist" style="margin-top:14px">
      ${setRow({ href: '#/settings/evtypes?from=' + F, icon: 'compose', title: '日常紀錄類型', sub: '名稱、圖案、順序、隱藏、刪除、自己新增' })}
    </div>
    <div class="sethd">選項</div>
    <p class="muted small" style="margin:-2px 6px 8px">紀錄面板裡的標籤：新增、改名、排序、標示異常；清潔項目可以標示「共用」（家裡共用環境的項目，每隻貓的紀錄都看得到）。已記錄的紀錄不會改變。</p>
    <div class="setlist">${logOptGroups().map(([g, l, icn]) => `<button type="button" class="setrow" data-og="${g}" data-ol="${esc(l)}"><span class="seti">${icOf(icn)}</span><span class="settx"><b>${esc(l)}</b><small>${esc(optGet(g).opts.slice(0, 5).join('、'))}${optGet(g).opts.length > 5 ? '…' : ''}</small></span><span class="chev">${ic('chevr')}</span></button>`).join('')}</div>
    <div class="sethd">列表顯示</div>
    <div class="setlist">
      ${prefSwitch('timeOn', showTime(), '顯示紀錄時間', '在紀錄列表的每一筆右上角顯示幾點幾分', 'clock')}
      ${prefSwitch('thumbOn', showThumbs(), '顯示附件縮圖', '在紀錄列表顯示照片預覽', 'photo')}
      ${prefSwitch('clinicOn', lsGet(CLINIC_KEY) === '1', '顯示醫院名稱', '在檢查報告列表、報告詳情與日曆顯示醫院名稱', 'hospital')}
    </div>
    <p class="muted small setfoot">列表顯示只存在這支手機。</p>${pdBar()}`, { title: '紀錄偏好', back: '#/settings' });
  pdWire();
  $$('[data-og]').forEach(b => b.onclick = () => openOptEditor(b.dataset.og, b.dataset.ol, () => goReplace(location.hash)));
  const ls = (k, on, v = '1') => pdLS(k, on ? v : null);
  $('#timeOn').onchange = e => ls(TIME_KEY, e.target.checked);
  $('#thumbOn').onchange = e => ls(THUMB_KEY, !e.target.checked, '0');
  $('#clinicOn').onchange = e => ls(CLINIC_KEY, e.target.checked);
}

// 日曆偏好
const lgGapOf = c => { const g = +(c && c.lgGap); return Number.isFinite(g) && c.lgGap != null ? Math.min(30, Math.max(14, g)) : 14; };
function viewCalSettings() {
  pdStart('#/settings');
  const c = PREFS.calCfg;
  render(`<div class="setlist" style="margin-top:14px">
      <div class="setrow"><span class="seti">${ic('calendar')}</span><span class="settx"><b>每週起始日</b></span></div>
      <div class="setbtn" style="padding-top:0">${prefSeg('data-ws', [[0, '星期日'], [1, '星期一']], c.weekStart)}</div>
      <div class="setrow"><span class="seti">${ic('list')}</span><span class="settx"><b>格子裡的標記</b><small>色點依分類上色；圖示顯示紀錄類型（最多 3 個）</small></span></div>
      <div class="setbtn" style="padding-top:0">${prefSeg('data-mk', [['dot', '色點'], ['icon', '圖示']], c.mark)}</div>
    </div>
    <div class="sethd">顯示內容</div>
    <div class="setlist">${CAL_GROUPS.map(g => `<div class="setrow"><span class="seti"><i class="cd d-${g.k}" style="width:10px;height:10px"></i></span><span class="settx"><b>${g.label}</b></span>
      <label class="switch"><input type="checkbox" data-cs="${g.k}" ${c.show.includes(g.k) ? 'checked' : ''} aria-label="${g.label}"><span></span></label></div>`).join('')}</div>
    <div class="sethd">其他</div>
    <div class="setlist">
      ${prefSwitch('calMonth', c.month, '本月事件列表', '日曆下方列出這個月的所有紀錄', 'list')}
      ${prefSwitch('calLegend', c.legend, '圖例', '日曆最下方說明色點代表什麼（格子標記選「圖示」時不需要，不顯示）', 'note')}
    </div>
    <div class="sethd">圖例排版</div>
    <div class="setlist">
      <div class="setbtn">${prefSeg('data-lgc', [[3, '每排 3 個'], [4, '每排 4 個']], c.lgCols === 3 ? 3 : 4)}</div>
      <div class="setbtn" style="padding-top:0">${prefSeg('data-lgs', [['center4', '置中'], ['grid4', '向左對齊']], c.lgStyle === 'center4' ? 'center4' : 'grid4')}</div>
      <div class="setbtn" style="padding-top:0"><div id="lgpv" class="muted small callegend lg-${c.lgStyle === 'center4' ? 'center4' : 'grid4'}" style="margin:0 -14px;--lggap:${lgGapOf(c)}px;--lgcols:${c.lgCols === 3 ? 3 : 4}">${CAL_GROUPS.map(g => `<span class="lg"><i class="cd d-${g.k}"></i>${g.s}</span>`).join('')}</div></div>
      <div class="setbtn lgslide"><span>窄</span><input type="range" id="lggap" min="0" max="16" step="1" value="${30 - lgGapOf(c)}" aria-label="圖例左右寬度"><span>寬</span></div>
    </div>
    <p style="text-align:center;margin-top:18px"><button type="button" class="linkbtn" id="creset">恢復預設</button></p>${pdBar()}`, { title: '日曆偏好', back: '#/settings' });
  pdWire();
  prefPick('data-ws', v => savePref('calCfg', { weekStart: +v }));
  prefPick('data-mk', v => savePref('calCfg', { mark: v }));
  $$('[data-cs]').forEach(x => x.onchange = async () => { const k = x.dataset.cs, l = PREFS.calCfg.show.filter(y => y !== k); if (x.checked) l.push(k); await savePref('calCfg', { show: l }); });
  $('#calMonth').onchange = e => savePref('calCfg', { month: e.target.checked });
  $('#calLegend').onchange = e => savePref('calCfg', { legend: e.target.checked });
  { const r = $('#lggap'); if (r) { r.oninput = () => { const l = $('#lgpv'); if (l) { l.style.setProperty('--lggap', (30 - r.value) + 'px'); lgCenter(l); } }; r.onchange = () => savePref('calCfg', { lgGap: 30 - r.value }); } }
  prefPick('data-lgs', async v => { await savePref('calCfg', { lgStyle: v }); const l = $('#lgpv'); if (l) { l.className = 'muted small callegend lg-' + v; lgCenter(l); } });
  prefPick('data-lgc', async v => { await savePref('calCfg', { lgCols: +v }); const l = $('#lgpv'); if (l) { l.style.setProperty('--lgcols', v); lgCenter(l); } });
  lgCenter($('#lgpv'));
  $('#creset').onclick = async () => { await resetPref('calCfg'); toast('已恢復預設，按「儲存」後生效'); goReplace(location.hash); };
}

// 管理偏好：物品庫存、定期事項
function viewSupSettings() {
  pdStart('#/settings');
  const p = PREFS.supPrefs, F = '%23%2Fsettings%2Fsup';
  render(`<div class="setlist" style="margin-top:14px">
      ${setRow({ href: '#/supplies/cats?from=' + F, icon: 'parcel', title: '物品類別', sub: '名稱、圖案、預設單位、順序' })}
      ${setRow({ href: '#/supplies/names?from=' + F, icon: 'compose', title: '品牌、商品與標籤', sub: '改名、整理標籤' })}
    </div>
    <div class="sethd">規格單位</div>
    <div class="setlist">${SUPPLY_CATS.map(c => setRow({ id: 'su-' + c.k, icon: c.icon, title: c.label, sub: esc(specUnitsOf(c.k).join(' ')) })).join('')}</div>
    <div class="sethd">效期提醒</div>
    <div class="setlist"><div class="setrow"><span class="seti">${ic('clock')}</span><span class="settx"><b>提前幾天提醒</b><small>有效期限剩這麼多天時標示快到期</small></span></div>
      <div class="setbtn" style="padding-top:0">${prefSeg('data-ed', [[7, '7 天'], [14, '14 天'], [30, '30 天'], [60, '60 天']], p.expDays)}</div></div>
    <div class="sethd">排列順序</div>
    <div class="setlist"><div class="setbtn">${prefSeg('data-so', [['status', '需注意優先'], ['name', '名稱'], ['expiry', '效期'], ['stock', '庫存少的']], p.sort)}</div></div>
    <p class="muted small setfoot">補貨門檻、規格、效期等個別設定在每個物品的編輯頁修改。</p>${pdBar()}`, { title: '物品庫存', back: '#/settings' });
  pdWire();
  SUPPLY_CATS.forEach(c => { const r = document.getElementById('su-' + c.k); if (r) r.onclick = () => openUnitPicker(c.k, () => goReplace(location.hash)); });
  prefPick('data-ed', v => savePref('supPrefs', { expDays: +v }));
  prefPick('data-so', v => savePref('supPrefs', { sort: v }));
}
function viewCareSettings() {
  pdStart('#/settings');
  const v = PREFS.careView, F = '%23%2Fsettings%2Fcare';
  render(`<div class="setlist" style="margin-top:14px">
      ${setRow({ href: '#/supplies/presets?from=' + F, icon: 'cycle', title: '常用項目', sub: '新增定期事項時的常用項目與預設天數' })}
    </div>
    <div class="sethd">卡片顯示</div>
    <div class="setlist">
      ${prefSwitch('cvProg', v.prog, '週期進度條', '', 'chart')}
      ${prefSwitch('cvDays', v.days, '剩餘天數', '右上角的「剩餘 N 天」', 'clock')}
      ${prefSwitch('cvNext', v.next, '下次日期', '', 'calendar')}
      ${prefSwitch('cvLast', v.last, '上次日期', '', 'check')}
    </div>
    <p class="muted small setfoot">事項的名稱、圖案、週期、提醒方式在每個事項的編輯頁修改。</p>${pdBar()}`, { title: '定期事項', back: '#/settings' });
  pdWire();
  [['cvProg', 'prog'], ['cvDays', 'days'], ['cvNext', 'next'], ['cvLast', 'last']].forEach(([id, k]) => { $('#' + id).onchange = e => savePref('careView', { [k]: e.target.checked }); });
}

async function viewSettings(sub, q = new URLSearchParams()) {
  if (sub === 'home') return viewHomeSettings();
  if (sub === 'rec') return viewRecSettings();
  if (sub === 'cal') return viewCalSettings();
  if (sub === 'sup') return viewSupSettings();
  if (sub === 'care') return viewCareSettings();
  if (sub === 'backup') return viewBackupSettings();
  if (sub === 'ranges') return viewRangeSettings();
  if (sub === 'order') return viewOrderSettings();
  if (sub === 'evtypes') return viewEvTypes(q);
  if (sub === 'display') return viewDisplaySettings();
  if (sub === 'lists') return viewListSettings();
  if (sub === 'lab') return viewLabSettings();
  if (sub === 'data') return viewDataSettings();
  if (sub === 'ocrtest') return viewOcrTest();
  if (sub === 'diag') return viewDiag();
  if (sub === 'reminders') return viewReminders();
  if (sub === 'trash') return viewTrash();
  const s = await dbxState();
  const nAtt = await attentionCount().catch(() => 0);
  const nTrash = await tx('trash', 'readonly', t => t.objectStore('trash').count()).catch(() => 0);
  const linked = !!s.refresh;
  // 備份狀態：連結狀態和「資料是不是都備份了」分開看；只有成功備份、之後沒有變動才算「備份已完成」
  const changed = +localStorage.getItem('catlab-changed') || 0;
  const st = !linked ? { k: 'off', icon: 'cloud', t: '尚未設定自動備份', d: '連結 Dropbox 後，資料有變動會自動備份' }
    : _dbxBusy ? { k: 'busy', icon: 'cycle', t: '備份中', d: _dbxProg || '正在上傳資料與附件' }
    : s.error ? { k: 'bad', icon: 'warn', t: '上次備份沒有完成', d: s.error }
    : !s.lastBackupAt ? { k: 'warn', icon: 'cloud', t: '還沒有備份', d: '按「立即備份」備份第一次' }
    : changed > s.lastBackupAt ? { k: 'warn', icon: 'cloud', t: '有尚未備份的變更', d: '上次成功備份：' + whenTxt(s.lastBackupAt) + (navigator.onLine ? '' : ' · 等待網路連線') }
    : { k: 'ok', icon: 'check', t: '備份已完成', d: '上次成功備份：' + whenTxt(s.lastBackupAt) + ' · Dropbox' };
  render(`
    <div class="bkstat ${st.k}">
      <div class="bkhead"><span class="bkic">${ic(st.icon)}</span><span class="bktx"><b>${st.t}</b><small>${esc(st.d)}</small></span></div>
      <div id="dbxprog" class="setnote"${_dbxProg && st.k !== 'busy' ? '' : ' hidden'}>${esc(_dbxProg)}</div>
      ${s.notice ? `<div class="setnote">${esc(s.notice)}</div>` : ''}
      <div class="bkbtns">${linked ? `<button type="button" id="dbxnow" class="btn primary">立即備份</button>` : `<a class="btn primary" href="#/settings/backup">設定自動備份</a>`}
        <a class="btn tint" href="#/restore">還原資料</a></div>
    </div>

    <div class="sethd">個人化</div>
    <div class="setlist">
      ${setRow({ href: '#/settings/display', icon: 'contrast', title: '顯示與外觀', sub: '外觀、文字大小、開啟時的畫面、體重單位',
        right: `<span class="setval">${{ light: '淺色', dark: '深色' }[curTheme()] || '自動'}</span>` })}
      ${setRow({ href: '#/settings/home', icon: 'cat', title: '貓咪首頁', sub: '顯示哪些區塊、排列順序' })}
      ${setRow({ href: '#/settings/rec', icon: 'notebook', title: '紀錄偏好', sub: '紀錄類型、標籤選項、列表顯示' })}
      ${setRow({ href: '#/settings/cal', icon: 'calendar', title: '日曆偏好', sub: '每週起始日、標記方式、顯示內容' })}
    </div>

    <div class="sethd">管理</div>
    <div class="setlist">
      ${setRow({ href: '#/settings/sup', icon: 'parcel', title: '物品庫存', sub: '類別、效期提醒、排列順序' })}
      ${setRow({ href: '#/settings/care', icon: 'cycle', title: '定期事項', sub: '常用項目、卡片顯示' })}
    </div>

    <div class="sethd">通知與提醒</div>
    <div class="setlist">
      ${setRow({ href: '#/settings/reminders', icon: 'bell', title: '提醒', sub: '血檢、疫苗、點藥、回診、定期事項、行事曆、圖示數字',
        right: nAtt ? `<span class="setval">${nAtt} 項</span>` : '' })}
    </div>

    <div class="sethd">資料</div>
    <div class="setlist">
      ${setRow({ href: '#/settings/backup', icon: 'cloud', title: '自動備份', sub: linked ? '資料有變動、開啟 app 時自動備份' : '尚未設定',
        right: `<span class="setval">${linked ? 'Dropbox' : '未連結'}</span>` })}
      ${setRow({ href: '#/settings/lab', icon: 'list', title: '檢驗報告與辨識', sub: '參考範圍、項目順序、照片辨識引擎' })}
      ${setRow({ href: '#/settings/data', icon: 'folder', title: '資料管理', sub: '備份檔、最近刪除、儲存空間、整理', right: nTrash ? `<span class="setval">最近刪除 ${nTrash}</span>` : '' })}
    </div>

    <div class="sethd">其他</div>
    <div class="setlist">
      ${setRow({ href: '#/settings/diag', icon: 'alert', title: '問題回報與診斷', sub: (n => n ? `最近 7 天有 ${n} 筆問題紀錄` : '版本、錯誤紀錄、辨識測試')(diagAll().filter(x => Date.now() - x.at < 7 * 864e5).length), right: `<span class="setval">${APP_VER}</span>` })}
    </div>
    <div class="setlist wipebox"><button type="button" class="setrow danger" id="wipe"><span class="settx"><b>清除所有資料</b></span></button></div>   <!-- v389 放回設定頁最下方（使用者指定） -->

  `, { title: '設定' });

  bindDropboxCard();
  $('#wipe').onclick = wipeAllData;
  if (s.notice) setTimeout(() => dbxSave({ notice: null }), 1000);
}
// v282 設定第二層：類型與常用項目、檢驗報告、資料管理
function viewListSettings() {
  const F = '%23%2Fsettings%2Flists';
  render(`<div class="setlist" style="margin-top:14px">
      ${setRow({ href: '#/settings/evtypes?from=' + F, icon: 'compose', title: '日常紀錄類型', sub: '名稱、圖案、順序、隱藏不用的' })}
      ${setRow({ href: '#/supplies/cats?from=' + F, icon: 'parcel', title: '物品類別', sub: '物品庫存的類別名稱、圖案、預設單位、順序' })}
      ${setRow({ href: '#/supplies/presets?from=' + F, icon: 'cycle', title: '定期事項常用項目', sub: '新增定期事項時的常用項目與預設天數' })}
    </div>
    <p class="muted small setfoot">選擇圖案時的「常用」圖案，在選擇圖案面板裡按「編輯」調整。</p>`, { title: '類型與常用項目', back: '#/settings' });
}
async function viewLabSettings() {
  pdStart('#/settings');
  const eng = (PD && 'ocrEngine' in PD.kv ? PD.kv.ocrEngine : null) || (await dbGet('kv', 'ocrEngine').catch(() => null)) || 'p6s';
  render(`<div class="setlist" style="margin-top:14px">
      ${setRow({ href: '#/settings/ranges', icon: 'list', title: '預設參考範圍', sub: '報告沒寫範圍時用的下限、上限與自訂項目' })}
      ${setRow({ href: '#/settings/order', icon: 'list', title: '報告項目順序', sub: '報告詳情與歷次比較的分段與排列順序' })}
    </div>
    <div class="sethd">照片辨識</div>
    <div class="setlist">
      <div class="setrow"><span class="seti">${ic('viewfinder')}</span><span class="settx"><b>辨識引擎</b><small id="ocrCached">在手機上辨識，照片不會上傳</small></span></div>
      <div class="setbtn" style="padding-top:0"><select id="ocrEng" class="kindsel" style="width:100%">${Object.entries(OCR_ENGINES).map(([k, l]) => `<option value="${k}" ${k === eng ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    </div>${pdBar()}`, { title: '檢驗報告', back: '#/settings' });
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
      ${setRow({ id: 'exp', icon: 'download', title: '下載備份檔', sub: '存到「檔案」或 iCloud Drive · 上次：' + (lastExport ? whenTxt(lastExport) : '還沒有') })}
      ${setRow({ href: '#/restore', icon: 'cycle', title: '還原資料', sub: '從 Dropbox 或備份檔還原' })}
    </div>
    <div class="sethd">整理</div>
    <div class="setlist">
      ${setRow({ href: '#/settings/trash', icon: 'trash', title: '最近刪除', sub: '刪除的資料保留 30 天，可以還原', right: nTrash ? `<span class="setval">${nTrash}</span>` : '' })}
      ${setRow({ id: 'files', icon: 'folder', title: '儲存空間', sub: '照片、影片與文件佔用的空間' + (linked ? ' · 清理 Dropbox' : '') })}
      ${setRow({ href: '#/dups', icon: 'search', title: '資料整理', sub: '找出重複的報告、紀錄與體重' })}
    </div>`, { title: '資料管理', back: '#/settings' });
  $('#exp').onclick = exportBackup;
  $('#files').onclick = () => openFilesSheet();
}
// v281 顯示與外觀（#/settings/display）：外觀、文字大小、開啟 app 時的畫面（都只存在這支手機）；v355 體重單位改在記錄體重時選
const START_PAGES = [['', '貓咪'], ['#/rec', '紀錄'], ['#/supplies', '管理'], ['#/cal', '日曆']];
async function viewDisplaySettings() {
  pdStart('#/settings');
  const st = lsGet(START_KEY);
  const seg = (attr, list, cur) => `<div class="seg segc themeseg">${list.map(([k, l]) => `<button type="button" ${attr}="${k}" class="${k === cur ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  render(`
    <div class="setlist">
      <button type="button" class="setrow" id="brandrow"><span class="seti brandseti"><img src="${esc(brandIconSrc(brandGet() || {}, 'i192'))}" alt=""></span><span class="settx"><b>App 圖示與名稱</b><small>${esc(brandName())}</small></span><span class="chev">${ic('chevr')}</span></button>
      <div class="setrow"><span class="seti">${ic('contrast')}</span><span class="settx"><b>外觀</b><small>自動＝跟著 iPhone 的淺色／深色設定切換</small></span></div>
      <div class="setbtn" style="padding-top:0">${seg('data-theme-set', [['light', '淺色'], ['dark', '深色'], ['', '自動']], curTheme())}</div>
      <div class="setrow"><span class="seti">${ic('note')}</span><span class="settx"><b>文字大小</b><small>整個 app 一起放大或縮小，大標、內文、小字的比例不變</small></span></div>
      <div class="setbtn" style="padding-top:0">${seg('data-fs', [['s', '較小'], ['', '標準'], ['l', '較大']], lsGet('catlab-fs') || '')}</div>
      <div class="setrow"><span class="seti">${ic('home')}</span><span class="settx"><b>開啟 app 時的畫面</b><small>從主畫面圖示打開時先顯示哪一頁</small></span></div>
      <div class="setbtn" style="padding-top:0">${seg('data-start', START_PAGES, START_PAGES.some(x => x[0] === st) ? st : '')}</div>
    </div>
    <p class="muted small setfoot">外觀、文字大小、開啟時的畫面只存在這支手機。紀錄列表的顯示（時間、縮圖、醫院名稱）在「紀錄偏好」。</p>${pdBar()}`, { title: '顯示與外觀', back: '#/settings' });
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
    if (!list.length) return alert('目前沒有未來的提醒日期。\n先在貓咪資料設定血檢間隔，或幫用品填有效期限／週期。');
    if (!await askConfirm(`將加入 ${list.length} 個提醒（下次血檢、健康檢查、疫苗、點藥、自訂提醒、用品到期與定期事項，前一天與當天提醒）：\n` + list.slice(0, 8).map(x => `${fmtDate(x.date)} ${x.title}`).join('\n') + (list.length > 8 ? '\n…' : '') + '\n\n接著在 iPhone 上選「全部加入」。加入後，iPhone 行事曆的小工具也看得到倒數；日期變動後可以再加入一次（舊的可在行事曆裡刪除）。', { ok: '加入行事曆' })) return;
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
async function viewBackupSettings() {
  const s = await dbxState();
  if (!s.refresh) {
    render(`<div class="sethd">連結 Dropbox</div>
      <div class="setlist setpad">${dbxConnectHTML(s)}</div>
      <p class="muted small setfoot">資料只會上傳到 Dropbox 裡本 app 專用的資料夾。需要先在 Dropbox 開發者網站建立 App（App folder），把 App key 貼在上面。</p>`,
      { title: 'Dropbox 自動備份', back: '#/settings' });
    return bindDropboxCard();
  }
  render(`<div class="setlist" style="margin-top:14px">
      <div class="setkv"><span>狀態</span><b class="good">${ic('check', 'ic-s')} 已連結</b></div>
      <div class="setkv"><span>上次備份</span><b>${s.lastBackupAt ? whenTxt(s.lastBackupAt) : '尚未備份'}</b></div>
      <div id="dbxprog" class="setnote"${_dbxProg ? '' : ' hidden'}>${esc(_dbxProg)}</div>
      ${s.error && !_dbxBusy ? `<div class="setnote bad">${esc(s.error)}</div>` : ''}
      ${s.notice ? `<div class="setnote">${esc(s.notice)}</div>` : ''}
      <div class="setbtn"><button id="dbxnow" class="btn primary block">${ic('cloud', 'ic-s')} 立即備份</button></div>
    </div>
    <p class="muted small setfoot" style="margin-top:8px">資料有變動、開啟 app 時會自動備份，平常不需手動操作。</p>

    <div class="sethd">Dropbox 裡的備份</div>
    <div class="setlist" id="bklist"><div class="setkv"><span class="muted">讀取中…</span></div></div>
    <p class="muted small setfoot" style="margin-top:8px">自動保留：每天一份（30 天）、每月一份（12 個月）；資料突然變少或還原前，會先多存一份。照片只上傳一次。</p>

    <div class="setlist" style="margin-top:18px">
      ${setRow({ href: '#/restore', icon: 'cycle', title: '還原資料', sub: '選一份備份，勾選要還原的資料' })}
    </div>

    <div class="setlist" style="margin-top:22px"><button type="button" class="setrow danger" id="dbxoff"><span class="settx"><b>解除連結</b></span></button></div>
    <p class="muted small setfoot">解除連結後不再自動備份，已備份的檔案仍留在 Dropbox。</p>`,
    { title: 'Dropbox 自動備份', back: '#/settings' });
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
async function viewOrderSettings() {
  const items = await getItems(), order = REP_ORDER.slice();
  const lbl = x => { if (x.startsWith('x:')) { const c = x.slice(2); return [c, (ORDER_X[c] || '') + '（其他項目）']; }
    const it = items.find(i => i.key === x); return [/^(NEU|LYM|MONO|EOS|BASO)P$/.test(x) ? '%' + x.slice(0, -1) : it.abbr, it.name]; };
  render(`
    <div class="card"><div class="row-between"><div><b>預設報告格式</b><div class="muted small">${esc(tplLabel(TPL_NOW))}</div></div><button type="button" class="btn tint" id="tpldef">更改</button></div>
      <div class="muted small" style="margin-top:8px">新報告與沒有指定格式的報告，照這幾台儀器報告上的順序、代碼與名稱顯示；每份報告也可以在報告詳情另外選。醫院 PDF 匯入的報告一律照 PDF 原本的樣子。</div></div>
    <h3 class="sethd">IDEXX 格式的項目順序</h3>
    <p class="muted" style="margin:4px 2px 12px">預設格式是 IDEXX ProCyte＋Catalyst 時用這個順序（與 IDEXX 報告相同）。長按一列（約半秒）拖曳調整，可以拖到別的段落；段落標題也能拖。</p>
    <div class="card ordlist" id="ordl">${order.map(x => x[0] === '#'
      ? `<div class="ordrow ordhd" data-id="${esc(x)}">${esc(x.slice(1))}</div>`
      : (([a, b]) => `<div class="ordrow" data-id="${esc(x)}"><b>${esc(a)}</b><small class="muted">${esc(b)}</small><span class="ordgrip"></span></div>`)(lbl(x))).join('')}</div>
    <div class="btnrow" style="margin-bottom:16px"><button id="ordreset" class="btn tint">還原預設順序</button></div>
  `, { title: '報告項目順序', back: '#/settings/lab' });
  $('#tpldef').onclick = () => openTplPicker(TPL_NOW, async ids => { await dbPut('kv', ids, 'repTpl'); TPL_NOW = ids.length ? ids : TPL_DEF; toast('已更改預設格式'); viewOrderSettings(); });
  enableReorder($('#ordl'), async ids => { await dbPut('kv', ids, 'repOrder'); REP_ORDER = mergeOrder(ids, items); toast('已儲存順序'); }, '.ordrow');
  $('#ordreset').onclick = async () => {
    if (!await askConfirm('把報告項目順序還原成預設（CBC、生化…）？', { ok: '還原預設' })) return;
    await dbDel('kv', 'repOrder'); toast('已還原'); viewOrderSettings();
  };
}
// 預設參考範圍次頁面
async function viewRangeSettings() {
  const items = await getItems();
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
    <p class="muted" style="margin:4px 2px 12px">新報告會帶入這裡的範圍（下限／上限），已存的報告不受影響。留空的項目各儀器差異大，以報告上的範圍為準（自動辨識時會一併讀入）。</p>
    ${rows}
    <div class="btnrow" style="margin-bottom:16px"><button id="reset" class="btn tint">還原預設範圍</button></div>
    <div class="savebar"><div class="sbbtns"><button type="button" class="btn" data-cancel>取消</button><button id="saveR" class="btn primary">儲存</button></div></div>
    <div class="card"><h2>新增自訂項目</h2>
      <form id="addf">
        <label class="field"><span>縮寫 *（例：UPC）</span><input name="abbr" required></label>
        <label class="field"><span>中文名&#8203;稱</span><input name="zh_lbl" autocomplete="off" autocorrect="off" spellcheck="false"></label>
        <label class="field"><span>單位</span><input name="unit"></label>
        <div class="row-between"><label class="field" style="flex:1"><span>下限</span><input name="lo" inputmode="decimal"></label>
        <label class="field" style="flex:1"><span>上限</span><input name="hi" inputmode="decimal"></label></div>
        <label class="field"><span>分類</span><select name="group">${GROUPS.map(g => `<option ${g === '其他' ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
        <button class="btn block tint">新增項目</button>
      </form></div>
    <p class="muted small" style="text-align:center;margin-top:24px">預設範圍僅供參考，請以檢驗報告與獸醫判讀為準。</p>
  `, { title: '預設參考範圍', back: '#/settings/lab' });
  const collect = () => items.map(i => {
    const row = $(`.irow[data-key="${CSS.escape(i.key)}"]`);
    return row && $('.lo', row) ? { ...i, lo: numOrNull($('.lo', row).value.trim()), hi: numOrNull($('.hi', row).value.trim()) } : i;
  });
  $('#saveR').onclick = async () => { await dbPut('kv', collect(), 'items'); toast('已儲存'); };
  $('#reset').onclick = async () => {
    if (!await askConfirm('把內建項目的參考範圍還原成預設值？（自訂項目會保留）', { ok: '還原預設' })) return;
    const cur = await getItems();
    await dbPut('kv', cur.map(i => i.custom ? i : { ...DEFAULT_ITEMS.find(d => d.key === i.key) }), 'items');
    toast('已還原'); viewRangeSettings();
  };
  $$('.settings-items .del').forEach(b => b.onclick = async () => {
    const key = b.closest('.irow').dataset.key;
    if (!await askConfirm('刪除這個自訂項目？已存在報告裡的數值不會被刪，但不再顯示在表格和圖表。', { ok: '刪除', danger: true })) return;
    await dbPut('kv', collect().filter(i => i.key !== key), 'items'); viewRangeSettings();
  });
  $('#addf').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target), abbr = String(fd.get('abbr')).trim();
    const cur = collect();
    if (cur.some(i => i.abbr.toUpperCase() === abbr.toUpperCase())) return alert('已經有這個項目了');
    cur.push({ key: 'C_' + abbr.toUpperCase(), abbr, name: String(fd.get('zh_lbl') || '').trim() || abbr, unit: String(fd.get('unit') || '').trim(),
      lo: numOrNull(fd.get('lo')), hi: numOrNull(fd.get('hi')), group: fd.get('group'), custom: true });
    await dbPut('kv', cur, 'items'); toast('已新增'); viewRangeSettings();
  };
}

const blobToDataURL = b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
const dataURLToBlob = async u => (await fetch(u)).blob();
// 備份資料：inlinePhotos = true 時把報告照片一起放進檔案（手動匯出用）；false 時只放照片清單（Dropbox 照片另外上傳）
// 附件的排列順序（v58）與編輯版本（v73）也要備份
const photoMeta = p => ({ ...(Number.isFinite(p.order) ? { order: p.order } : {}), ...(p.rev ? { rev: p.rev } : {}) });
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
  const withPhoto = list => Promise.all(list.map(async o => ({ ...o, ...('photo' in o ? { photo: o.photo ? await blobToDataURL(o.photo) : null } : {}),
    ...(o.photoSrc instanceof Blob ? { photoSrc: await blobToDataURL(o.photoSrc) } : { photoSrc: undefined }),
    ...(o.pedPhoto instanceof Blob ? { pedPhoto: await blobToDataURL(o.pedPhoto) } : { pedPhoto: undefined }) })));
  const [cats, supplies] = await Promise.all([withPhoto(cats0), withPhoto(supplies0)]);
  return {
    app: 'catlab', version: 3, exportedAt: new Date().toISOString(), cats, reports, events, supplies, items: items || null, supCatLow: supCatLow || undefined, settings,
    photos: inlinePhotos ? await Promise.all(photos.map(photoToJSON)) : photos.map(p => ({ id: p.id, reportId: p.reportId, ...photoMeta(p) })),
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
  await shareOrDownload(new File([blob], `${brandName()}備份-${today()}-${stamp}.json`, { type: 'application/json' }));
  await tx('kv', 'readwrite', t => t.objectStore('kv').put(Date.now(), 'lastExport'), { quiet: true }).catch(() => {});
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
  const cats = keep(data.cats, c => c && typeof c.id === 'string' && typeof c.name === 'string', '貓咪');
  const catIds = new Set([...existingCatIds, ...cats.map(c => c.id)]);
  const reports = keep(data.reports, r => r && typeof r.id === 'string' && isDate(r.date) && catIds.has(r.catId)
    && (r.values == null || typeof r.values === 'object') && (r.extras == null || Array.isArray(r.extras)), '報告');
  const events = keep(data.events, e => e && typeof e.id === 'string' && isDate(e.date) && catIds.has(e.catId), '紀錄');
  const supplies = keep(data.supplies, x => x && typeof x.id === 'string' && typeof x.name === 'string', '用品');
  // 附件屬於報告或日常紀錄（紀錄的照片／影片 reportId＝紀錄 id）
  const ownerIds = new Set([...reports.map(r => r.id), ...events.map(e => e.id)]);
  const allPhotos = data.photos || [];
  const hasData = p => (typeof p.data === 'string' && p.data.startsWith('data:')) || (typeof Blob !== 'undefined' && p.blob instanceof Blob);
  const photos = allPhotos.filter(p => p && typeof p.id === 'string' && hasData(p) && ownerIds.has(p.reportId));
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
    : '有資料還沒備份到 Dropbox，建議先到「Dropbox 自動備份」按「立即備份」。';
  const n = [[cats, '隻貓咪'], [reps, '份報告'], [evs, '筆紀錄與體重'], [ph, '個照片與附件'], [sup, '項用品']].filter(x => x[0].length).map(x => x[0].length + ' ' + x[1]).join('、');
  if (!await askConfirm(`會刪除這支手機上的所有資料${n ? '：' + n : ''}，以及所有設定與 Dropbox 連結。\n\n${bk}\n\nDropbox 雲端裡的備份不會被刪除。`, { title: '清除所有資料？', ok: '繼續', danger: true, twice: false })) return;
  if (!await askConfirm('清除後無法復原。確定要永久刪除這支手機上的所有資料嗎？', { title: '最後確認', ok: '永久清除', cancel: '不要清除', danger: true, twice: false })) return;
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
  render(`<div class="note">在手機上辨識，照片不會上傳，也不會存成報告。辨識失敗時，把結果截圖或按「複製結果」傳給我，比較容易查出原因。</div>
    <div class="card">
      <label class="field" style="margin-top:0"><span>引擎</span><select id="otEng" class="kindsel" style="width:100%">
        <option value="auto">和新增報告一樣（設定的引擎，失敗時改用備援）</option>
        ${Object.entries(OCR_ENGINES).map(([k, l]) => `<option value="${k}">只用：${l}</option>`).join('')}</select></label>
      <label class="check"><input type="checkbox" id="otLow"> 省記憶體模式</label>
      <label class="btn primary block" style="margin-top:12px">${ic('clip', 'ic-s')} 選擇照片或 PDF<input type="file" id="otFile" accept="image/*,application/pdf" hidden></label>
      <div class="muted small" id="otProg" style="margin-top:10px"></div>
    </div>
    <div id="otOut"></div>`, { title: '辨識測試', back: '#/settings/diag' });
  $('#otFile').onchange = async ev => {
    const f = ev.target.files[0]; ev.target.value = '';
    if (!f) return;
    const eng = $('#otEng').value, low = $('#otLow').checked, t0 = Date.now(), steps = [];
    let last = '';
    const prog = m => { const now = Date.now(), k = String(m).replace(/[\d.]+/g, '#'); if (k !== last) steps.push(`${((now - t0) / 1000).toFixed(1)} 秒　${m}`); last = k; $('#otProg').textContent = m; };
    $('#otOut').innerHTML = ''; $('#otFile').disabled = true; window.reportBusy = true;
    let res = null, err = '';
    try { res = await processFile(f, true, prog, 'blood', low && eng === 'auto' ? 'tess' : eng, low); }
    catch (e) { err = e.message || String(e); }
    finally { $('#otFile').disabled = false; window.reportBusy = false; $('#otProg').textContent = ''; }
    const sec = ((Date.now() - t0) / 1000).toFixed(1);
    const pr = res?.text ? parseOcrText(res.text, await getItems()) : null;
    const nv = pr ? Object.keys(pr.values).length : 0, nx = res?.text ? parseExtras(res.text).length : 0;
    const info = [
      `結果：${err ? '失敗' : res?.text ? '有讀到文字' : '沒有讀到文字'}`,
      `用了：${{ p6s: 'PaddleOCR', p6t: 'PaddleOCR（快速）', tess: 'Tesseract' }[res?.engine] || res?.engine || '—'}`,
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
    ['Dropbox', dbx.refresh ? (dbx.error ? `已連結 · 上次失敗：${dbx.error}` : `已連結 · 上次備份 ${dbx.lastBackupAt ? whenTxt(dbx.lastBackupAt) : '還沒有'}`) : '未連結'],
    ['照片辨識引擎', OCR_ENGINES[(await dbGet('kv', 'ocrEngine').catch(() => null)) || 'p6s'] || ''],
  ];
  const when = t => { const d = new Date(t), p2 = n => String(n).padStart(2, '0'); return `${fmtDate(`${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  render(`<div class="note">這裡記下這支手機遇到的問題，只存在手機裡，不會自動上傳。遇到問題時按「複製回報內容」貼給我，比較容易查出原因。</div>
    <div class="sethd">這支手機</div>
    <div class="setlist">${info.map(([k, v]) => `<div class="setkv"><span>${k}</span><b class="selectable">${esc(v)}</b></div>`).join('')}</div>
    <div class="sethd">問題紀錄（${list.length}）</div>
    ${list.length ? `<div class="setlist diaglist">${list.map((x, i) => `<details class="diagrow"><summary><span class="diagk ${x.kind}">${esc(DIAG_KINDS[x.kind] || x.kind)}</span><span class="diagm"><b>${esc(x.msg)}</b><small>${when(x.at)}${x.n > 1 ? ` · ${x.n} 次` : ''} · ${esc(x.page)} · ${esc(x.ver || '')}</small></span></summary>${x.detail ? `<pre class="diagd selectable">${esc(x.detail)}</pre>` : '<div class="muted small diagd">沒有更多資訊</div>'}</details>`).join('')}</div>`
      : `<div class="setlist"><div class="setkv"><span>${ic('check', 'ic-s')} 沒有問題紀錄</span></div></div>`}
    <div class="setbtn"><button type="button" class="btn primary block" id="dgcopy">${ic('doc', 'ic-s')} 複製回報內容</button></div>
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

// v226 提醒管理（#/settings/reminders）：每隻貓的定期血檢、疫苗／點藥、下次回診，以及定期事項，集中在這裡改日期或停止提醒
async function viewReminders() {
  pdStart('#/settings');
  const [cats0, sups] = await Promise.all([dbAll('cats'), dbAll('supplies')]);
  const cats = sortCats(cats0), t = today();
  const left = d => { const n = daysBetween(t, d); return `<span class="${n < 0 ? 'bad' : n <= 3 ? 'warn' : ''}">${n > 0 ? `還有 ${n} 天` : n === 0 ? '就是今天' : `已過 ${-n} 天`}</span>`; };
  const row = (icon, title, sub, ctl) => `<div class="remrow"><span class="seti">${icOf(icon)}</span><span class="settx"><b>${esc(title)}</b><small>${sub}</small></span><span class="remctl">${ctl}</span></div>`;
  const dateCtl = (id, f, v) => `<input type="date" class="remdate" data-ev="${esc(id)}" data-f="${f}" value="${esc(v)}"><button type="button" class="btn sm" data-stop="${esc(id)}" data-f="${f}">停止</button>`;
  const bOn = PD && 'badgeOn' in PD.kv ? PD.kv.badgeOn : await badgeOn();
  let h = `<div class="sethd">通知方式</div><div class="setlist">
      <div class="setrow"><span class="seti">${ic('alert')}</span><span class="settx"><b>開啟 app 時跳出提醒</b><small>每天第一次打開時，列出到期的疫苗、點藥與自訂提醒</small></span>
        <label class="switch"><input type="checkbox" id="popOn" ${popupOn() ? 'checked' : ''} aria-label="開啟 app 時跳出提醒"><span></span></label></div>
      <div class="setrow"><span class="seti">${ic('bell')}</span><span class="settx"><b>App 圖示數字</b><small>${badgeSupported() ? '顯示 3 天內到期與已過期的提醒數量' : '需要 iOS 16.4 以上，並從主畫面圖示開啟'}</small></span>
        <label class="switch"><input type="checkbox" id="badge" ${bOn ? 'checked' : ''} ${badgeSupported() ? '' : 'disabled'} aria-label="App 圖示數字"><span></span></label></div>
      ${setRow({ id: 'remics', icon: 'calendar', title: '加入 iPhone 行事曆', sub: '把下面所有的下次日期加入行事曆，前一天與當天提醒' })}
    </div>
    <p class="muted small setfoot">日期請依獸醫建議。</p>`;
  for (const c of cats) {
    const [reports, events] = await Promise.all([dbByIdx('reports', 'catId', c.id), dbByIdx('events', 'catId', c.id)]);
    reports.sort((a, b) => a.date.localeCompare(b.date));
    const due = nextDue({ cat: c, reports }), rm = String(c.recheckMonths || '');
    let rows = row('drop', '定期血檢', due ? `下次 ${fmtDate(due)} · ${left(due)}` : rm ? '存第一份血液檢查後開始算' : '不提醒',
      `<select class="remsel" data-rm="${esc(c.id)}">${[['', '不提醒'], ['1', '每 1 個月'], ['2', '每 2 個月'], ['3', '每 3 個月'], ['6', '每 6 個月'], ['12', '每年']]
        .map(([v, l]) => `<option value="${v}" ${rm === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`);
    const ck = checkupDue(c, events), cm = String(c.checkupMonths || '');   // v339 定期健康檢查
    rows += row('stetho', '定期健康檢查', ck ? `下次 ${fmtDate(ck)} · ${left(ck)}` : cm ? '記一筆事由「健康檢查」的看診後開始算' : '不提醒',
      `<select class="remsel" data-cm="${esc(c.id)}">${CHECKUP_OPTS.map(([v, l]) => `<option value="${v}" ${cm === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`);
    vaxDue(events).forEach(x => { rows += row(evType(x.e.type).icon, x.label, `${evType(x.e.type).label} · 下次 ${fmtDate(x.date)} · ${left(x.date)}`, dateCtl(x.e.id, 'nextDate', x.date)); });
    visitDue(events).forEach(x => { rows += row('hospital', x.label, `${esc(visitName(x.e) || '看診')} · ${fmtDate(x.date)} · ${left(x.date)}`, dateCtl(x.e.id, 'nextVisit', x.date)); });
    remsOf(c).sort((a, b) => a.date.localeCompare(b.date)).forEach(r => { rows += row('bell', r.name, `${remEveryTxt(r)} · 下次 ${fmtDate(r.date)} · ${left(r.date)}`,
      `<button type="button" class="btn sm tint" data-remedit="${esc(c.id)}|${esc(r.id)}">編輯</button><button type="button" class="btn sm primary" data-remdone="${esc(c.id)}|${esc(r.id)}">已完成</button>`); });
    h += `<div class="sethd">${esc(c.name)}</div><div class="setlist">${rows}
      <button type="button" class="setrow" data-remadd="${esc(c.id)}"><span class="seti">${ic('plus')}</span><span class="settx"><b>新增提醒</b><small>自訂提醒、疫苗、點藥、回診、定期健康檢查</small></span></button></div>`;
  }
  const cares = sups.filter(s => isCare(s) && nextCycle(s)).sort((a, b) => nextCycle(a).localeCompare(nextCycle(b)));
  const cn = s => (s.catIds || []).length ? s.catIds.map(id => (cats.find(c => c.id === id) || {}).name).filter(Boolean).join('、') : '共用';
  h += `<div class="sethd">定期事項</div><div class="setlist">${cares.map(s => { const d = nextCycle(s);
      return row(s.icon || 'cycle', supName(s), `每 ${s.cycleDays} 天 · ${esc(cn(s))} · 下次 ${fmtDate(d)} · ${left(d)}`,
        `<a class="btn sm tint" href="#/supply/${esc(s.id)}/edit">編輯</a><button type="button" class="btn sm primary" data-cdone="${esc(s.id)}">已完成</button>`); }).join('')}
    <a class="setrow" href="#/supply/new?t=care"><span class="seti">${ic('plus')}</span><span class="settx"><b>新增定期事項</b><small>換砂、濾心、點藥…多久做一次</small></span></a></div>`;
  render(h + pdBar(), { title: '提醒', back: '#/settings' });
  pdWire();
  const again = () => goReplace('#/settings/reminders');
  $('#remics').onclick = exportReminderICS;
  $('#popOn').onchange = e => pdLS(POPUP_KEY, e.target.checked ? null : '0');
  settingsWireRest();
  $$('[data-rm]').forEach(el => el.onchange = async () => {
    const c = await dbGet('cats', el.dataset.rm); if (!c) return;
    c.recheckMonths = el.value; await dbPut('cats', c); updateBadge(); toast(el.value ? '已更新血檢間隔' : '已停止血檢提醒'); again();
  });
  $$('[data-cm]').forEach(el => el.onchange = async () => {
    const c = await dbGet('cats', el.dataset.cm); if (!c) return;
    c.checkupMonths = el.value; await dbPut('cats', c); updateBadge(); toast(el.value ? '已更新健康檢查間隔' : '已停止健康檢查提醒'); again();
  });
  $$('[data-remadd]').forEach(b => b.onclick = () => openRemAdd(b.dataset.remadd, again));
  $$('.remdate').forEach(el => el.onchange = async () => {
    if (!el.value) return;
    const e = await dbGet('events', el.dataset.ev); if (!e) return;
    e[el.dataset.f] = el.value; await dbPut('events', e); updateBadge(); toast('已改日期'); again();
  });
  $$('[data-stop]').forEach(b => b.onclick = async () => {
    if (!await askConfirm('停止這個提醒嗎？之後記新的一筆時可以再填下次日期。', { ok: '停止提醒' })) return;
    const e = await dbGet('events', b.dataset.stop); if (!e) return;
    e[b.dataset.f] = ''; await dbPut('events', e); updateBadge(); toast('已停止提醒'); again();
  });
  $$('[data-cdone]').forEach(b => b.onclick = async () => {
    const s = await dbGet('supplies', b.dataset.cdone); if (s) openCareDone(s, again);
  });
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
    if (te.kind === 'setting') return { icon: d.icon || 'gear', t: d.label || '', k: { evtype: '日常紀錄類型', extra: '日常紀錄類型', supcat: '物品類別', preset: '定期事項常用項目' }[d.what] || '設定', n: 0 };
    if (te.kind === 'cat') { const x = te.extra || {}; return { icon: 'cat', t: d.name || '貓咪', k: `貓咪 · ${(x.reports || []).length} 份報告、${(x.events || []).length} 筆紀錄`, n }; }
    return { icon: isCare(d) ? (d.icon || 'cycle') : 'parcel', t: supName(d) || d.name || '用品', k: isCare(d) ? '定期事項' : '物品', n };
  };
  render(`<p class="muted small setfoot" style="margin-top:14px">刪除的報告、紀錄、貓咪、用品，以及設定裡的類型、類別與常用項目會先放在這裡 ${TRASH_DAYS} 天，之後自動永久刪除。這裡的資料只在這支手機，不會備份。</p>
    ${list.length ? `<div class="setlist">${list.map(te => { const x = info(te), cn = te.kind !== 'cat' && te.kind !== 'supply' ? catName(te.catId) : '';
      return `<div class="remrow"><span class="seti">${icOf(x.icon)}</span><span class="settx"><b>${esc(x.t)}</b><small>${esc([cn, x.k, x.n && x.n + ' 個附件'].filter(Boolean).join(' · '))}</small><small>刪除於 ${esc(whenTxt(te.at))} · 剩 ${trashLeft(te)} 天</small></span>
        <span class="remctl"><button type="button" class="btn sm danger" data-purge="${esc(te.id)}">永久刪除</button><button type="button" class="btn sm tint" data-back="${esc(te.id)}">還原</button></span></div>`; }).join('')}</div>
      <div class="setlist" style="margin-top:22px"><button type="button" class="setrow danger" id="trashall"><span class="settx"><b>全部永久刪除（${list.length}）</b></span></button></div>`
    : `<div class="note ok">${ic('check', 'ic-s')} 沒有最近刪除的資料。</div>`}`, { title: '最近刪除', back: '#/settings/data' });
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
