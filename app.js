'use strict';

/* ================= 資料庫（IndexedDB，資料只存在這支手機） ================= */
const DB_NAME = 'catlab', DB_VER = 1;
let dbPromise;
function db() {
  if (!dbPromise) dbPromise = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('cats', { keyPath: 'id' });
      d.createObjectStore('reports', { keyPath: 'id' }).createIndex('catId', 'catId');
      d.createObjectStore('photos', { keyPath: 'id' }).createIndex('reportId', 'reportId');
      d.createObjectStore('kv');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbPromise;
}
async function tx(stores, mode, fn) {
  const d = await db();
  const t = d.transaction(stores, mode);
  const done = new Promise((res, rej) => {
    t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  });
  const out = fn(t);
  const val = out instanceof IDBRequest
    ? await new Promise((res, rej) => { out.onsuccess = () => res(out.result); out.onerror = () => rej(out.error); })
    : out;
  await done;
  return val;
}
const dbGet = (s, k) => tx(s, 'readonly', t => t.objectStore(s).get(k));
const dbAll = s => tx(s, 'readonly', t => t.objectStore(s).getAll());
const dbByIdx = (s, i, v) => tx(s, 'readonly', t => t.objectStore(s).index(i).getAll(v));
const dbPut = (s, v, k) => tx(s, 'readwrite', t => k === undefined ? t.objectStore(s).put(v) : t.objectStore(s).put(v, k));

async function deleteReport(id) {
  const photos = await dbByIdx('photos', 'reportId', id);
  await tx(['reports', 'photos'], 'readwrite', t => {
    t.objectStore('reports').delete(id);
    photos.forEach(p => t.objectStore('photos').delete(p.id));
  });
}
async function deleteCat(id) {
  const reports = await dbByIdx('reports', 'catId', id);
  for (const r of reports) await deleteReport(r.id);
  await tx('cats', 'readwrite', t => t.objectStore('cats').delete(id));
}

/* ================= 檢驗項目與預設參考範圍 ================= */
// 參考範圍為常見貓用數值，各檢驗所不同，可在「設定」或每份報告裡修改
const GROUPS = ['血球', '腎臟', '肝膽', '蛋白質', '電解質／礦物質', '其他'];
const DEFAULT_ITEMS = [
  ['RBC', '紅血球', 'M/µL', 6.54, 12.2, '血球'],
  ['HCT', '血容比', '%', 30.3, 52.3, '血球'],
  ['HGB', '血紅素', 'g/dL', 9.8, 16.2, '血球'],
  ['MCV', '平均紅血球體積', 'fL', 35.9, 53.1, '血球'],
  ['MCH', '平均紅血球血紅素', 'pg', 11.8, 17.3, '血球'],
  ['MCHC', '平均紅血球血紅素濃度', 'g/dL', 28.1, 35.8, '血球'],
  ['RETIC', '網狀紅血球', 'K/µL', 3, 50, '血球'],
  ['WBC', '白血球', 'K/µL', 2.87, 17.02, '血球'],
  ['NEU', '嗜中性球', 'K/µL', 1.48, 10.29, '血球'],
  ['LYM', '淋巴球', 'K/µL', 0.92, 6.88, '血球'],
  ['MONO', '單核球', 'K/µL', 0.05, 0.67, '血球'],
  ['EOS', '嗜酸性球', 'K/µL', 0.17, 1.57, '血球'],
  ['BASO', '嗜鹼性球', 'K/µL', 0.01, 0.26, '血球'],
  ['PLT', '血小板', 'K/µL', 151, 600, '血球'],
  ['BUN', '尿素氮', 'mg/dL', 16, 36, '腎臟'],
  ['CREA', '肌酸酐', 'mg/dL', 0.8, 2.4, '腎臟'],
  ['SDMA', '對稱性二甲基精胺酸', 'µg/dL', 0, 14, '腎臟'],
  ['PHOS', '磷', 'mg/dL', 3.1, 7.5, '腎臟'],
  ['ALT', '丙胺酸轉胺酶', 'U/L', 12, 130, '肝膽'],
  ['AST', '天門冬胺酸轉胺酶', 'U/L', 0, 48, '肝膽'],
  ['ALKP', '鹼性磷酸酶', 'U/L', 14, 111, '肝膽'],
  ['GGT', 'γ-麩胺醯轉移酶', 'U/L', 0, 4, '肝膽'],
  ['TBIL', '總膽紅素', 'mg/dL', 0, 0.9, '肝膽'],
  ['TP', '總蛋白', 'g/dL', 5.7, 8.9, '蛋白質'],
  ['ALB', '白蛋白', 'g/dL', 2.2, 4.0, '蛋白質'],
  ['GLOB', '球蛋白', 'g/dL', 2.8, 5.1, '蛋白質'],
  ['Na', '鈉', 'mmol/L', 150, 165, '電解質／礦物質'],
  ['K', '鉀', 'mmol/L', 3.5, 5.8, '電解質／礦物質'],
  ['Cl', '氯', 'mmol/L', 112, 129, '電解質／礦物質'],
  ['Ca', '鈣', 'mg/dL', 7.8, 11.3, '電解質／礦物質'],
  ['GLU', '血糖', 'mg/dL', 71, 159, '其他'],
  ['CHOL', '膽固醇', 'mg/dL', 65, 225, '其他'],
  ['T4', '總甲狀腺素', 'µg/dL', 0.8, 4.7, '其他'],
  ['fPL', '貓胰臟特異性脂肪酶', 'µg/L', 0, 3.5, '其他'],
  ['AMYL', '澱粉酶', 'U/L', 500, 1500, '其他'],
  ['LIPA', '脂肪酶', 'U/L', 100, 1400, '其他'],
].map(([abbr, name, unit, lo, hi, group]) => ({ key: abbr.toUpperCase(), abbr, name, unit, lo, hi, group }));

async function getItems() {
  const saved = await dbGet('kv', 'items');
  if (!saved) return DEFAULT_ITEMS.map(i => ({ ...i }));
  const keys = new Set(saved.map(i => i.key));
  return saved.concat(DEFAULT_ITEMS.filter(i => !keys.has(i.key)).map(i => ({ ...i })));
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
function flagOf(raw, range) {
  const n = numOf(raw); if (n == null || !range) return '';
  const [lo, hi] = range;
  if (hi != null && n > hi) return 'H';
  if (lo != null && n < lo) return 'L';
  return '';
}
const FLAG_TXT = { H: '▲ 偏高', L: '▼ 偏低', '': '正常' };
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
  objectURLs.forEach(u => URL.revokeObjectURL(u)); objectURLs = [];
  $('#title').textContent = title;
  const b = $('#back');
  if (back) { b.hidden = false; b.href = back; } else b.hidden = true;
  $('#app').innerHTML = html;
}
function abnormalCount(r) {
  return Object.keys(r.values || {}).filter(k => flagOf(r.values[k], r.ranges?.[k])).length;
}
function compressImage(file, max = 1600, q = 0.8) {
  return new Promise(res => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(b => res(b || file), 'image/jpeg', q);
    };
    img.onerror = () => { URL.revokeObjectURL(url); res(file); };
    img.src = url;
  });
}
function showPhoto(blob) {
  const v = document.createElement('div');
  v.className = 'viewer';
  const u = URL.createObjectURL(blob);
  v.innerHTML = `<img src="${u}" alt="報告照片">`;
  v.onclick = () => { URL.revokeObjectURL(u); v.remove(); };
  document.body.appendChild(v);
}

/* ================= 路由 ================= */
window.addEventListener('hashchange', route);
async function route() {
  const [path, qs] = (location.hash.slice(1) || '/').split('?');
  const p = path.split('/').filter(Boolean), q = new URLSearchParams(qs || '');
  try {
    if (!p.length) return await viewHome();
    if (p[0] === 'cat' && p[1] === 'new') return await viewCatForm(null);
    if (p[0] === 'cat' && p[2] === 'edit') return await viewCatForm(p[1]);
    if (p[0] === 'cat') return await viewCat(p[1], q.get('tab') || 'reports', q.get('item'));
    if (p[0] === 'report' && p[1] === 'new') return await viewReportForm(null, q.get('cat'));
    if (p[0] === 'report' && p[2] === 'edit') return await viewReportForm(p[1]);
    if (p[0] === 'report') return await viewReport(p[1]);
    if (p[0] === 'settings') return await viewSettings();
    location.hash = '#/';
  } catch (e) {
    console.error(e);
    render(`<p class="err">發生錯誤：${esc(e.message)}</p>`, { back: '#/' });
  }
}

/* ================= 首頁：貓咪列表 ================= */
async function viewHome() {
  const [cats, reports] = await Promise.all([dbAll('cats'), dbAll('reports')]);
  cats.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  const cards = cats.map(c => {
    const rs = reports.filter(r => r.catId === c.id).sort((a, b) => b.date.localeCompare(a.date));
    const last = rs[0];
    const ab = last ? abnormalCount(last) : 0;
    return `<a class="card" href="#/cat/${c.id}">
      <div class="row-between"><h2>${esc(c.name)}</h2>
      ${last ? (ab ? `<span class="badge bad">▲▼ ${ab} 項異常</span>` : `<span class="badge ok">✓ 最近一次正常</span>`) : ''}</div>
      <div class="muted">${[c.sex, ageTxt(c.birthday), c.breed].filter(Boolean).map(esc).join(' · ') || '&nbsp;'}</div>
      <div class="muted">${rs.length ? `${rs.length} 份報告，最近 ${fmtDate(last.date)}` : '尚無報告'}</div>
    </a>`;
  }).join('');
  render(cats.length ? cards : `<div class="empty"><div class="big">🐱</div>還沒有貓咪資料<br>按下方「新增貓咪」開始</div>`);
  $('#app').insertAdjacentHTML('beforeend', `<a class="fab" href="#/cat/new">＋ 新增貓咪</a>`);
}

/* ================= 貓咪資料表單 ================= */
async function viewCatForm(id) {
  const c = id ? await dbGet('cats', id) : { id: uid(), name: '', birthday: '', sex: '', breed: '', note: '' };
  if (!c) return (location.hash = '#/');
  render(`<form id="f" class="card">
    <label class="field"><span>名字 *</span><input name="name" required value="${esc(c.name)}"></label>
    <label class="field"><span>生日</span><input name="birthday" type="date" value="${esc(c.birthday)}"></label>
    <label class="field"><span>性別</span><select name="sex">
      ${['', '公（已結紮）', '公', '母（已結紮）', '母'].map(s => `<option ${s === c.sex ? 'selected' : ''} value="${s}">${s || '未填'}</option>`).join('')}
    </select></label>
    <label class="field"><span>品種</span><input name="breed" value="${esc(c.breed)}"></label>
    <label class="field"><span>備註（病史、用藥等）</span><textarea name="note">${esc(c.note)}</textarea></label>
    <button class="btn primary block">儲存</button>
    ${id ? `<div class="btnrow"><button type="button" id="del" class="btn danger">刪除這隻貓和所有報告</button></div>` : ''}
  </form>`, { title: id ? '編輯貓咪' : '新增貓咪', back: id ? `#/cat/${id}` : '#/' });
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    for (const k of ['name', 'birthday', 'sex', 'breed', 'note']) c[k] = String(fd.get(k) || '').trim();
    await dbPut('cats', c);
    location.hash = `#/cat/${c.id}`;
  };
  if (id) $('#del').onclick = async () => {
    if (!confirm(`確定刪除「${c.name}」和牠的所有報告？無法復原。`)) return;
    await deleteCat(id); toast('已刪除'); location.hash = '#/';
  };
}

/* ================= 貓咪頁：報告列表 / 趨勢 ================= */
async function viewCat(id, tab, itemKey) {
  const c = await dbGet('cats', id);
  if (!c) return (location.hash = '#/');
  const reports = (await dbByIdx('reports', 'catId', id)).sort((a, b) => b.date.localeCompare(a.date));
  const head = `<div class="card"><div class="row-between">
      <div><h2>${esc(c.name)}</h2><div class="muted">${[c.sex, ageTxt(c.birthday), c.breed].filter(Boolean).map(esc).join(' · ')}</div></div>
      <a class="btn" href="#/cat/${id}/edit">編輯</a></div>
      ${c.note ? `<div class="muted" style="margin-top:8px;white-space:pre-wrap">${esc(c.note)}</div>` : ''}
    </div>
    <nav class="tabs"><a href="#/cat/${id}" class="${tab === 'reports' ? 'on' : ''}">報告</a>
    <a href="#/cat/${id}?tab=trend" class="${tab === 'trend' ? 'on' : ''}">趨勢</a></nav>`;
  const fab = `<a class="fab" href="#/report/new?cat=${id}">＋ 新增報告</a>`;

  if (tab !== 'trend') {
    const list = reports.map(r => {
      const ab = abnormalCount(r), n = Object.keys(r.values || {}).length;
      return `<a class="card" href="#/report/${r.id}"><div class="row-between">
        <div><h2>${fmtDate(r.date)}</h2><div class="muted">${esc(r.clinic) || '&nbsp;'} · ${n} 項</div></div>
        ${ab ? `<span class="badge bad">▲▼ ${ab} 項異常</span>` : `<span class="badge ok">✓ 全部正常</span>`}
      </div></a>`;
    }).join('');
    render(head + (list || `<div class="empty"><div class="big">🩸</div>還沒有血檢報告</div>`) + fab, { title: c.name, back: '#/' });
    return;
  }

  // 趨勢
  const items = await getItems();
  const asc = [...reports].reverse();
  const used = items.filter(i => asc.some(r => numOf(r.values?.[i.key]) != null));
  if (!used.length) {
    render(head + `<div class="empty">至少要有一份報告才能看趨勢</div>` + fab, { title: c.name, back: '#/' });
    return;
  }
  const prefer = ['CREA', 'SDMA', 'BUN', 'PHOS', 'HCT', 'ALT', 'T4', 'GLU'];
  let sel = used.find(i => i.key === itemKey) ||
    prefer.map(k => used.find(i => i.key === k)).find(i => i && asc.filter(r => numOf(r.values?.[i.key]) != null).length >= 2) ||
    used[0];
  const cols = asc.filter(r => Object.keys(r.values || {}).length);
  let rowsHTML = '';
  for (const g of GROUPS) {
    const gi = used.filter(i => i.group === g);
    if (!gi.length) continue;
    rowsHTML += `<tr><th class="sticky muted" colspan="1" style="font-size:12px;cursor:default">${g}</th>${cols.map(() => '<td></td>').join('')}</tr>`;
    rowsHTML += gi.map(i => `<tr data-key="${esc(i.key)}" class="${i.key === sel.key ? 'sel' : ''}">
      <th class="sticky">${esc(i.abbr)}<small>${esc(i.unit)}</small></th>
      ${cols.map(r => {
        const raw = r.values?.[i.key]; const f = flagOf(raw, r.ranges?.[i.key]);
        return `<td class="${f ? 'flag-' + f : ''}">${raw != null && raw !== '' ? esc(raw) + (f === 'H' ? ' ▲' : f === 'L' ? ' ▼' : '') : '<span class="muted">–</span>'}</td>`;
      }).join('')}</tr>`).join('');
  }
  render(head + `
    <div class="card">
      <h3>${esc(sel.abbr)} ${esc(sel.name)}（${esc(sel.unit)}）<br><span style="font-weight:400;font-size:13px">參考範圍 ${rangeTxt(asc.filter(r => numOf(r.values?.[sel.key]) != null).pop()?.ranges?.[sel.key] || [sel.lo, sel.hi]) || '未設定'}</span></h3>
      <div class="chart-wrap" id="chart"></div>
      <div class="muted" style="margin-top:6px">淺色區塊為參考範圍；紅點表示超出範圍。點圖表可看數值。</div>
    </div>
    <div class="card" style="padding:8px 6px">
      <h3 style="padding:4px 10px 0">歷次數值（點項目切換圖表）</h3>
      <div class="matrix-wrap" id="mw"><table class="matrix">
        <thead><tr><th class="sticky">項目</th>${cols.map(r => `<th>${fmtDate(r.date)}</th>`).join('')}</tr></thead>
        <tbody>${rowsHTML}</tbody></table></div>
    </div>` + fab, { title: c.name, back: '#/' });

  const mw = $('#mw'); mw.scrollLeft = mw.scrollWidth;
  $$('.matrix tbody tr[data-key]').forEach(tr => tr.onclick = () => {
    history.replaceState(null, '', `#/cat/${id}?tab=trend&item=${encodeURIComponent(tr.dataset.key)}`);
    const keep = window.scrollY; route().then(() => window.scrollTo(0, keep));
  });
  const pts = asc.map(r => ({ date: r.date, raw: r.values?.[sel.key], num: numOf(r.values?.[sel.key]), range: r.ranges?.[sel.key] }))
    .filter(p => p.num != null);
  drawChart($('#chart'), sel, pts);
}

/* ================= 趨勢圖（SVG，單一數列 + 參考範圍帶） ================= */
function niceStep(x) {
  const e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * e;
}
function drawChart(el, item, pts) {
  const W = Math.max(300, el.clientWidth || 340), H = 230;
  const m = { l: 44, r: 52, t: 14, b: 30 };
  const last = pts[pts.length - 1];
  const [lo, hi] = last.range || [item.lo, item.hi];
  const vs = pts.map(p => p.num).concat([lo, hi].filter(v => v != null));
  let y0 = Math.min(...vs), y1 = Math.max(...vs);
  if (y0 === y1) { y0 -= Math.abs(y0) * 0.2 || 1; y1 += Math.abs(y1) * 0.2 || 1; }
  const pad = (y1 - y0) * 0.12; y0 -= pad; y1 += pad;
  if (y0 < 0 && Math.min(...pts.map(p => p.num)) >= 0) y0 = 0;
  const step = niceStep((y1 - y0) / 4);
  y0 = Math.floor(y0 / step) * step; y1 = Math.ceil(y1 / step) * step;
  const ts = pts.map(p => new Date(p.date).getTime());
  const t0 = Math.min(...ts), t1 = Math.max(...ts);
  const X = t => t1 === t0 ? (m.l + W - m.r) / 2 : m.l + (t - t0) / (t1 - t0) * (W - m.l - m.r);
  const Y = v => m.t + (y1 - v) / (y1 - y0) * (H - m.t - m.b);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(item.abbr)} 趨勢圖">`;
  // 參考範圍帶
  if (lo != null || hi != null) {
    const top = Y(hi != null ? Math.min(hi, y1) : y1), bot = Y(lo != null ? Math.max(lo, y0) : y0);
    s += `<rect class="band" x="${m.l}" y="${top}" width="${W - m.l - m.r}" height="${Math.max(0, bot - top)}"/>`;
  }
  for (let v = y0; v <= y1 + step / 2; v += step) {
    s += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/>`;
    s += `<text class="ax" x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${fmtNum(v)}</text>`;
  }
  // 日期標籤（頭、尾）
  const xl = pts.length === 1 ? [[pts[0], 'middle']] : [[pts[0], 'start'], [last, 'end']];
  xl.forEach(([p, a]) => { s += `<text class="ax" x="${X(new Date(p.date).getTime())}" y="${H - 8}" text-anchor="${a}">${fmtDate(p.date)}</text>`; });
  s += `<line class="xh" id="xh" y1="${m.t}" y2="${H - m.b}" x1="-10" x2="-10" visibility="hidden"/>`;
  if (pts.length > 1) s += `<path class="ln" d="${pts.map((p, i) => `${i ? 'L' : 'M'}${X(ts[i])},${Y(p.num)}`).join('')}"/>`;
  pts.forEach((p, i) => {
    const f = flagOf(p.raw, p.range || [item.lo, item.hi]);
    s += `<circle class="pt ${f ? 'out' : ''}" cx="${X(ts[i])}" cy="${Y(p.num)}" r="5"/>`;
  });
  s += `<text class="endlbl" x="${X(ts[ts.length - 1]) + 9}" y="${Y(last.num) + 4}">${esc(last.raw)}</text>`;
  s += `<rect id="hit" x="0" y="0" width="${W}" height="${H}" fill="transparent"/></svg><div class="tip" id="tip"></div>`;
  el.innerHTML = s;

  const svg = $('svg', el), tip = $('#tip', el), xh = $('#xh', el);
  const show = ev => {
    const r = svg.getBoundingClientRect(), k = W / r.width;
    const x = (ev.clientX - r.left) * k;
    let bi = 0; ts.forEach((t, i) => { if (Math.abs(X(t) - x) < Math.abs(X(ts[bi]) - x)) bi = i; });
    const p = pts[bi], f = flagOf(p.raw, p.range || [item.lo, item.hi]);
    const px = X(ts[bi]);
    xh.setAttribute('x1', px); xh.setAttribute('x2', px); xh.setAttribute('visibility', 'visible');
    tip.innerHTML = `${fmtDate(p.date)}<br><b>${esc(p.raw)} ${esc(item.unit)}</b> · ${FLAG_TXT[f]}`;
    const left = Math.min(Math.max(px / k, 70), r.width - 70);
    tip.style.left = left + 'px'; tip.style.top = (Y(p.num) / k) + 'px';
    tip.classList.add('on');
  };
  const hide = () => { tip.classList.remove('on'); xh.setAttribute('visibility', 'hidden'); };
  svg.addEventListener('pointermove', show);
  svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
}

/* ================= 報告檢視 ================= */
async function viewReport(id) {
  const r = await dbGet('reports', id);
  if (!r) return (location.hash = '#/');
  const [c, items, photos] = await Promise.all([dbGet('cats', r.catId), getItems(), dbByIdx('photos', 'reportId', id)]);
  let body = '';
  for (const g of GROUPS) {
    const gi = items.filter(i => i.group === g && r.values?.[i.key] != null && r.values[i.key] !== '');
    if (!gi.length) continue;
    body += `<div class="card"><h3>${g}</h3><table class="rtable">
      <colgroup><col style="width:46%"><col style="width:26%"><col style="width:28%"></colgroup>
      <tr><th>項目</th><th style="text-align:right">數值</th><th style="text-align:right">參考範圍</th></tr>
      ${gi.map(i => {
        const f = flagOf(r.values[i.key], r.ranges?.[i.key]);
        return `<tr class="${f ? 'abn-' + f : ''}"><td class="nm">${esc(i.abbr)}<small>${esc(i.name)}</small></td>
          <td class="v ${f ? 'flag-' + f : ''}">${esc(r.values[i.key])} ${f === 'H' ? '▲' : f === 'L' ? '▼' : ''}<br><small class="muted" style="font-weight:400">${esc(i.unit)}</small></td>
          <td class="r">${rangeTxt(r.ranges?.[i.key])}</td></tr>`;
      }).join('')}</table></div>`;
  }
  const ab = abnormalCount(r);
  render(`<div class="card"><div class="row-between">
      <div><h2>${fmtDate(r.date)}</h2><div class="muted">${esc(c?.name)}${r.clinic ? ' · ' + esc(r.clinic) : ''}</div></div>
      ${ab ? `<span class="badge bad">▲▼ ${ab} 項異常</span>` : `<span class="badge ok">✓ 全部正常</span>`}</div>
      ${r.note ? `<div style="margin-top:8px;white-space:pre-wrap">${esc(r.note)}</div>` : ''}
    </div>
    ${body || '<div class="empty">這份報告沒有填任何數值</div>'}
    ${photos.length ? `<div class="card"><h3>報告照片</h3><div class="photos">${photos.map(p => `<div class="ph" data-id="${p.id}"><img src="${blobURL(p.blob)}" alt="報告照片"></div>`).join('')}</div></div>` : ''}
    <div class="btnrow"><a class="btn primary" href="#/report/${id}/edit">編輯</a><button id="del" class="btn danger">刪除</button></div>
  `, { title: '血檢報告', back: `#/cat/${r.catId}` });
  $$('.photos .ph').forEach(el => el.onclick = () => showPhoto(photos.find(p => p.id === el.dataset.id).blob));
  $('#del').onclick = async () => {
    if (!confirm(`確定刪除 ${fmtDate(r.date)} 的報告？`)) return;
    await deleteReport(id); toast('已刪除'); location.hash = `#/cat/${r.catId}`;
  };
}

/* ================= 報告表單 ================= */
async function viewReportForm(id, catId) {
  const r = id ? await dbGet('reports', id) : { id: uid(), catId, date: today(), clinic: '', note: '', values: {}, ranges: {} };
  if (!r) return (location.hash = '#/');
  const [c, items, oldPhotos, prevClinic] = await Promise.all([
    dbGet('cats', r.catId), getItems(), id ? dbByIdx('photos', 'reportId', id) : [],
    id ? null : dbByIdx('reports', 'catId', r.catId).then(rs => rs.sort((a, b) => b.date.localeCompare(a.date))[0]?.clinic || ''),
  ]);
  if (!c) return (location.hash = '#/');
  if (!id && prevClinic) r.clinic = prevClinic;
  const removed = new Set(); const added = [];

  const groupsHTML = GROUPS.map(g => {
    const gi = items.filter(i => i.group === g);
    if (!gi.length) return '';
    const filled = gi.filter(i => r.values[i.key] != null && r.values[i.key] !== '').length;
    return `<details class="group" ${!id || filled ? 'open' : ''}><summary>${g}</summary><div class="items">
      ${gi.map(i => {
        const rg = r.ranges?.[i.key] || [i.lo, i.hi], v = r.values[i.key] ?? '';
        return `<div class="irow ${v !== '' ? 'filled' : ''}" data-key="${esc(i.key)}">
          <div class="nm"><b>${esc(i.abbr)}</b><small>${esc(i.name)}</small></div>
          <input class="val" type="text" inputmode="decimal" autocomplete="off" value="${esc(v)}" aria-label="${esc(i.abbr)} 數值">
          <span class="unit">${esc(i.unit)}</span>
          <div class="rng">參考範圍 <input class="lo" type="text" inputmode="decimal" value="${fmtNum(rg[0])}" aria-label="下限"> – <input class="hi" type="text" inputmode="decimal" value="${fmtNum(rg[1])}" aria-label="上限"></div>
        </div>`;
      }).join('')}
    </div></details>`;
  }).join('');

  render(`<form id="f">
    <div class="card">
      <label class="field"><span>檢驗日期 *</span><input name="date" type="date" required value="${esc(r.date)}"></label>
      <label class="field"><span>醫院／檢驗所</span><input name="clinic" value="${esc(r.clinic)}"></label>
      <label class="field"><span>備註（醫生說明、症狀、用藥）</span><textarea name="note">${esc(r.note)}</textarea></label>
    </div>
    <div class="card">
      <h3>報告照片</h3>
      <div class="photos" id="phs"></div>
      <label class="btn block" style="margin-top:10px">📷 拍照或選照片<input id="pick" type="file" accept="image/*" multiple hidden></label>
    </div>
    <label class="check"><input type="checkbox" id="showR"> 修改這份報告的參考範圍（各檢驗所不同）</label>
    <div class="muted" style="margin-bottom:10px">只要填報告上有的項目，其他留空即可。可以輸入「&lt;0.1」這類數值。</div>
    <div id="groups">${groupsHTML}</div>
    <div class="note">報告上的項目這裡沒有？到右上角「⚙︎ 設定」新增自訂項目。</div>
    <button class="btn primary block">儲存報告</button>
  </form>`, { title: `${c.name} · ${id ? '編輯報告' : '新增報告'}`, back: id ? `#/report/${id}` : `#/cat/${r.catId}` });

  const phs = $('#phs');
  const drawPhotos = () => {
    phs.innerHTML = oldPhotos.filter(p => !removed.has(p.id)).map(p => `<div class="ph"><img src="${blobURL(p.blob)}" alt=""><button type="button" class="rm" data-old="${p.id}">✕</button></div>`).join('')
      + added.map((b, i) => `<div class="ph"><img src="${blobURL(b)}" alt=""><button type="button" class="rm" data-new="${i}">✕</button></div>`).join('');
    $$('.rm', phs).forEach(b => b.onclick = () => {
      if (b.dataset.old) removed.add(b.dataset.old); else added.splice(+b.dataset.new, 1);
      drawPhotos();
    });
  };
  drawPhotos();
  $('#pick').onchange = async e => {
    for (const f of e.target.files) added.push(await compressImage(f));
    e.target.value = ''; drawPhotos();
  };
  $('#showR').onchange = e => $('#groups').classList.toggle('show-ranges', e.target.checked);
  $$('.irow .val').forEach(inp => inp.oninput = () => inp.closest('.irow').classList.toggle('filled', inp.value.trim() !== ''));

  $('#f').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    r.date = fd.get('date'); r.clinic = String(fd.get('clinic') || '').trim(); r.note = String(fd.get('note') || '').trim();
    r.values = {}; r.ranges = {};
    let bad = [];
    $$('.irow').forEach(row => {
      const v = $('.val', row).value.trim().replace(/,/g, '.').replace(/，/g, '.');
      if (!v) return;
      if (numOf(v) == null) bad.push(row.dataset.key);
      r.values[row.dataset.key] = v;
      r.ranges[row.dataset.key] = [numOrNull($('.lo', row).value.trim()), numOrNull($('.hi', row).value.trim())];
    });
    if (bad.length && !confirm(`這些項目不是數字：${bad.join('、')}\n仍要儲存嗎？（不會畫進趨勢圖）`)) return;
    r.updatedAt = new Date().toISOString();
    await tx(['reports', 'photos'], 'readwrite', t => {
      t.objectStore('reports').put(r);
      removed.forEach(pid => t.objectStore('photos').delete(pid));
      added.forEach(b => t.objectStore('photos').put({ id: uid(), reportId: r.id, blob: b }));
    });
    toast('已儲存');
    location.hash = `#/report/${r.id}`;
  };
}

/* ================= 設定：項目、備份 ================= */
async function viewSettings() {
  const items = await getItems();
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : null;
  const rows = GROUPS.map(g => {
    const gi = items.filter(i => i.group === g);
    return `<details class="group"><summary>${g}（${gi.length}）</summary><div class="items settings-items">
      ${gi.map(i => `<div class="irow" data-key="${esc(i.key)}">
        <div class="nm"><b>${esc(i.abbr)}</b><small>${esc(i.name)} · ${esc(i.unit)}</small></div>
        <input class="lo" inputmode="decimal" value="${fmtNum(i.lo)}" aria-label="下限">
        <input class="hi" inputmode="decimal" value="${fmtNum(i.hi)}" aria-label="上限">
        ${i.custom ? `<button type="button" class="del" aria-label="刪除">✕</button>` : '<span></span>'}
      </div>`).join('')}</div></details>`;
  }).join('');
  render(`
    <div class="card"><h2>備份</h2>
      <div class="muted">資料只存在這支手機的這個 app 裡。換手機、刪除 app 或清除 Safari 資料都會不見，請定期匯出備份（存到「檔案」或 iCloud Drive）。</div>
      <div class="btnrow"><button id="exp" class="btn primary">匯出備份</button>
      <label class="btn">匯入備份<input id="imp" type="file" accept=".json,application/json" hidden></label></div>
      ${persisted === false ? `<div class="note">提示：從主畫面圖示開啟本 app，資料比較不會被系統清除。</div>` : ''}
    </div>
    <div class="card"><h2>預設參考範圍</h2>
      <div class="muted">新報告會帶入這裡的範圍（下限／上限）。已存的報告不受影響。</div></div>
    ${rows}
    <div class="card"><h2>新增自訂項目</h2>
      <form id="addf">
        <label class="field"><span>縮寫 *（例：SAA）</span><input name="abbr" required></label>
        <label class="field"><span>中文名稱</span><input name="name"></label>
        <label class="field"><span>單位</span><input name="unit"></label>
        <div class="row-between"><label class="field" style="flex:1"><span>下限</span><input name="lo" inputmode="decimal"></label>
        <label class="field" style="flex:1"><span>上限</span><input name="hi" inputmode="decimal"></label></div>
        <label class="field"><span>分類</span><select name="group">${GROUPS.map(g => `<option ${g === '其他' ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
        <button class="btn block">新增項目</button>
      </form></div>
    <div class="btnrow"><button id="saveR" class="btn primary">儲存範圍修改</button><button id="reset" class="btn">還原預設範圍</button></div>
    <p class="muted" style="text-align:center;margin-top:24px">預設範圍僅供參考，請以檢驗報告與獸醫判讀為準。</p>
  `, { title: '設定', back: '#/' });

  const collect = () => items.map(i => {
    const row = $(`.irow[data-key="${CSS.escape(i.key)}"]`);
    return row ? { ...i, lo: numOrNull($('.lo', row).value.trim()), hi: numOrNull($('.hi', row).value.trim()) } : i;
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
    if (!confirm('刪除這個自訂項目？已存在報告裡的數值不會被刪，但不再顯示。')) return;
    await dbPut('kv', collect().filter(i => i.key !== key), 'items'); viewSettings();
  });
  $('#addf').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target), abbr = String(fd.get('abbr')).trim();
    const cur = collect();
    if (cur.some(i => i.abbr.toUpperCase() === abbr.toUpperCase())) return alert('已經有這個項目了');
    cur.push({ key: 'C_' + abbr.toUpperCase(), abbr, name: String(fd.get('name') || '').trim(), unit: String(fd.get('unit') || '').trim(),
      lo: numOrNull(fd.get('lo')), hi: numOrNull(fd.get('hi')), group: fd.get('group'), custom: true });
    await dbPut('kv', cur, 'items'); toast('已新增'); viewSettings();
  };
  $('#exp').onclick = exportBackup;
  $('#imp').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importBackup(f); };
}

const blobToDataURL = b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
async function exportBackup() {
  const [cats, reports, photos, items] = await Promise.all([dbAll('cats'), dbAll('reports'), dbAll('photos'), dbGet('kv', 'items')]);
  const data = {
    app: 'catlab', version: 1, exportedAt: new Date().toISOString(), cats, reports, items: items || null,
    photos: await Promise.all(photos.map(async p => ({ id: p.id, reportId: p.reportId, data: await blobToDataURL(p.blob) }))),
  };
  const name = `貓咪血檢備份-${today()}.json`;
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function importBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { return alert('檔案格式不對'); }
  if (data.app !== 'catlab') return alert('這不是本 app 的備份檔');
  if (!confirm(`匯入 ${data.cats.length} 隻貓、${data.reports.length} 份報告？\n相同的資料會被備份檔覆蓋，其他資料保留。`)) return;
  const photos = await Promise.all((data.photos || []).map(async p => ({ id: p.id, reportId: p.reportId, blob: await (await fetch(p.data)).blob() })));
  await tx(['cats', 'reports', 'photos', 'kv'], 'readwrite', t => {
    data.cats.forEach(c => t.objectStore('cats').put(c));
    data.reports.forEach(r => t.objectStore('reports').put(r));
    photos.forEach(p => t.objectStore('photos').put(p));
    if (data.items) t.objectStore('kv').put(data.items, 'items');
  });
  toast('匯入完成'); location.hash = '#/';
}

/* ================= 啟動 ================= */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
navigator.storage?.persist?.().catch(() => {});
route();
