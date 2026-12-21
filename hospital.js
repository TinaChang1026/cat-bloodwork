'use strict';
/* ================= 醫院匯出的 PDF：檢驗紀錄、門診病歷 =================
   醫院系統匯出的 PDF 有文字層，直接讀文字（不用 OCR），結果是準確的。
   - 檢驗紀錄：一個檔案裡有很多次檢驗（「檢驗時間：2026/12/02 20:22:03 (ProCyte_Dx)」或「檢驗日期：…(生展 V check)」開頭，
     每列「代碼  中文名  結果  單位  範圍  說明」）。同一天的幾次檢驗（血球＋生化）合成一份報告。
   - 門診病歷摘要：一份一次看診 → 看診紀錄（內容、用藥清單、附原始 PDF），有體重就另存一筆體重（含體溫）。
   匯入過的會記在 src（選填欄位，舊資料沒有），再匯入同一個檔案（醫院的檢驗 PDF 是累積的）只會加新的。 */

const HOSP_LAB_HEAD = /項目\s*[(（]\s*英\s*[)）]\s+項目\s*[(（]\s*中\s*[)）]\s+結果/;
const HOSP_SESSION = /檢驗(?:時間|日期)\s*[:：]\s*(\d{4})\/(\d{1,2})\/(\d{1,2})\s+(\d{1,2}:\d{2})(?::\d{2})?\s*[(（]([^)）]*)[)）]/;
const HOSP_VALUE = /^([<>≤≥])?\s*(-?\d+(?:\.\d+)?)$/;
const HOSP_QUAL = /^(疑似|陰性|陽性|弱陽性|negative|positive|normal|abnormal|neg|pos)$/i;
const HOSP_RANGE = /^(-?\d+(?:\.\d+)?)?\s*[~～]\s*(-?\d+(?:\.\d+)?)?$/;
// 其他寫法的範圍：「6.54-12.20」「6.54 – 12.20」「<0.5」「≤ 1.6」「> 5」
const HOSP_RANGE2 = /^(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)$|^([<≤]|<=)\s*(\d+(?:\.\d+)?)$|^([>≥]|>=)\s*(\d+(?:\.\d+)?)$/;
function hospRange(s) {
  s = String(s || '').trim();
  let m = s.match(HOSP_RANGE);
  if (m) return m[1] != null || m[2] != null ? [m[1] != null ? +m[1] : null, m[2] != null ? +m[2] : null] : null;
  m = s.match(HOSP_RANGE2);
  if (!m) return undefined;   // 不是範圍
  if (m[1] != null) return +m[1] <= +m[2] ? [+m[1], +m[2]] : undefined;
  if (m[4] != null) return [null, +m[4]];
  return [+m[6], null];
}
const pad2 = n => String(n).padStart(2, '0');
const hospDate = (y, m, d) => `${y}-${pad2(m)}-${pad2(d)}`;

// PDF 每一頁的文字（不畫縮圖）
async function pdfTextPages(file) {
  const pdfjs = await loadPdfjs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) pages.push(pdfItemsToLines((await (await doc.getPage(p)).getTextContent()).items));
  return { doc, pages };
}
// 把某一頁畫成 JPEG（附在報告／紀錄裡當原始報告）
// 同一頁被前後兩份報告共用時只畫一次
async function pdfPageJpeg(doc, n, width = 1400) {
  const key = n + '@' + width;
  doc._jpg ||= new Map();
  if (!doc._jpg.has(key)) doc._jpg.set(key, pdfPageJpegRaw(doc, n, width));
  return doc._jpg.get(key);
}
async function pdfPageJpegRaw(doc, n, width) {
  const page = await doc.getPage(n);
  const vp1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: Math.min(3, width / vp1.width) });
  const c = document.createElement('canvas');
  c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: g, viewport: vp }).promise;
  return canvasToBlob(c);
}

/* ---------- 判斷是哪一種 ---------- */
function hospKind(pages) {
  const t = pages.join('\n');
  if (HOSP_SESSION.test(t) && HOSP_LAB_HEAD.test(t)) return 'lab';
  if (/門診病歷摘要/.test(t) && /病歷日期\s*[:：]\s*\d{4}\//.test(t)) return 'record';
  return '';
}
const hospPet = t => ((t.match(/寵物\s*[:：]\s*(\S+)/) || [])[1] || '').trim();
const hospChart = t => (t.match(/病歷號\s*[:：]\s*(\d+)/) || [])[1] || '';
const hospClinic = pages => (pages[0].split('\n').map(s => s.trim()).find(Boolean) || '').replace(/\s+/g, '');

/* ---------- 檢驗紀錄 ---------- */
// 代碼 → 項目 key（用和照片辨識同一份別名表）
function hospKeyMap(items) {
  const m = new Map();
  for (const it of items) [it.key, it.abbr, ...(ALIASES[it.key] || [])].forEach(a => a && m.set(String(a).toUpperCase().replace(/\s+/g, ' '), it.key));
  return m;
}
function hospKeyOf(code, map) {
  let c = code.toUpperCase().replace(/\s+/g, ' ').trim(), pct = false;
  if (c.startsWith('%')) { pct = true; c = c.slice(1).trim(); }
  if (/^BILE ACID/.test(c)) c = 'BILE ACIDS';
  const k = map.get(c);
  if (!k) return null;
  return pct ? PCT_KEY[k] || null : k;
}
// 一列：「RBC  紅血球  6.55  M/μL  6.54~12.20  說明…」；「%NEU  嗜中性球%  *  47.4  %  ~」；「BAND  *  疑似  ~」
// 名稱換行時（「Bile acids」「Preprandial」「2.7  μmol/L  0.0~6.9」）用前面幾行的英文當名稱
function hospRow(cols, pend) {
  cols = cols.map(c => c.replace(/(\d),(\d{3})(?!\d)/g, '$1$2'));   // v588 千分位（1,234）原本整列被略過
  let vi = -1;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i].replace(/^\*\s*/, '');
    if (HOSP_VALUE.test(c) || HOSP_QUAL.test(c)) { vi = i; break; }
    if (hospRange(cols[i]) !== undefined && !HOSP_VALUE.test(cols[i])) break;
  }
  if (vi < 0) return null;
  const names = cols.slice(0, vi).filter(c => c !== '*');
  let code, zh = '';
  if (names.length) { code = names[0]; zh = names.slice(1).join(' '); }
  else if (pend.length) code = pend.join(' ');
  else return null;
  if (!/^%?[A-Za-z]/.test(code)) return null;
  const raw = cols[vi].replace(/^\*\s*/, ''), vm = raw.match(HOSP_VALUE);
  const value = vm ? (vm[1] || '') + vm[2] : raw;
  // 數值後面：單位、（有時有 H／L／↑ 之類的標記）、範圍。範圍可能被拆成兩欄（「6.54~」「12.20」）
  let unit = '', range = null;
  for (let j = vi + 1; j < Math.min(cols.length, vi + 4); j++) {
    let c = cols[j];
    if (/[~～\-–]$/.test(c) && /^\d+(\.\d+)?$/.test(cols[j + 1] || '')) c += cols[j + 1];
    const rg = hospRange(c);
    if (rg !== undefined) { range = rg; break; }
    if (!unit && j === vi + 1 && !/^[HLN*↑↓]$/i.test(c)) unit = c;
  }
  return { code, zh, value, unit, range };
}
function parseHospLab(pages) {
  const sessions = [];
  let cur = null, pend = [];
  pages.forEach((t, page) => t.split('\n').forEach(line => {
    const s = line.trim();
    if (!s) return;
    const m = s.match(HOSP_SESSION);
    if (m) {
      cur = { date: hospDate(m[1], m[2], m[3]), time: m[4].padStart(5, '0'), inst: m[5].replace(/_/g, ' ').trim(), rows: [], pages: new Set([page]) };
      sessions.push(cur); pend = []; return;
    }
    if (!cur || HOSP_LAB_HEAD.test(s)) return;
    cur.pages.add(page);
    const row = hospRow(s.split(/\s{2,}/).map(x => x.trim()).filter(Boolean), pend);
    if (row) { cur.rows.push(row); pend = []; }
    else if (/^[A-Za-z][A-Za-z0-9 .\/-]*$/.test(s) && s.length <= 30) pend.push(s);
    else pend = [];
  }));
  return sessions.filter(s => s.rows.length);
}
// 同一天的幾次檢驗合成一份報告；同一個項目驗了兩次以較晚的為準
function hospLabReports(sessions, items) {
  const map = hospKeyMap(items), byDate = new Map();
  sessions.forEach(s => { if (!byDate.has(s.date)) byDate.set(s.date, []); byDate.get(s.date).push(s); });
  return [...byDate].map(([date, ss]) => {
    ss.sort((a, b) => a.time.localeCompare(b.time));
    const values = {}, ranges = {}, units = {}, ex = new Map(), pages = new Set();
    // v248 報告原本的項目順序、代碼、中文名、單位（報告詳情照這個順序顯示）；同一項驗兩次留較晚的
    const rows = [], pos = new Map();
    ss.forEach(s => {
      s.pages.forEach(p => pages.add(p));
      s.rows.forEach(r => {
        const k = hospKeyOf(r.code, map), it = k && items.find(i => i.key === k);
        const rk = it ? k : 'x:' + r.code.toUpperCase(), row = { k: rk, code: r.code, zh: r.zh || '', unit: r.unit || '', sec: s.inst };
        if (!it && r.range) row.range = r.range;
        if (pos.has(rk)) rows[pos.get(rk)] = row; else { pos.set(rk, rows.length); rows.push(row); }
        if (it) {
          values[k] = r.value;
          if (r.range) ranges[k] = r.range; else delete ranges[k];   // v588 報告沒寫範圍時不存預設範圍（單位不同會判錯），顯示時 rngOf 會自己用預設
          if (r.unit && unitDiffers(r.unit, it.unit)) units[k] = r.unit; else delete units[k];
        } else {
          const name = [r.code, r.zh].filter(Boolean).join(' ');
          ex.set(r.code.toUpperCase(), { name, result: [r.value, r.unit].filter(Boolean).join(' '),
            detail: r.range ? `參考範圍 ${fmtNum(r.range[0])}–${fmtNum(r.range[1])}` : '' });
        }
      });
    });
    const kind = ss.every(s => /sedi|urine|urin|UA\b/i.test(s.inst)) ? 'urine' : 'blood';
    return { type: 'lab', date, time: ss[0].time, kind, values, ranges, units, rows, extras: [...ex.values()],
      pages: [...pages].sort((a, b) => a - b), runs: ss.map(s => `${s.inst} ${s.time}`) };
  });
}

/* ---------- 門診病歷 ---------- */
function parseHospRecord(pages) {
  const text = pages.join('\n');
  const dm = text.match(/病歷日期\s*[:：]\s*(\d{4})\/(\d{1,2})\/(\d{1,2})(?:\s+(\d{1,2}:\d{2}))?/);
  if (!dm) return null;
  const g = re => (text.match(re) || [])[1];
  const pos = s => { const n = parseFloat(s); return n > 0 ? n : null; };
  const rec = {
    type: 'visit', date: hospDate(dm[1], dm[2], dm[3]), time: dm[4] ? dm[4].padStart(5, '0') : '',
    doctor: (g(/看診醫師\s*[:：]\s*(.+)/) || '').replace(/^\s*[(（]離職[)）]\s*/, '').trim(),
    weight: pos(g(/體重\s*[:：]\s*([\d.]+)\s*kg/i)), temp: pos(g(/體溫\s*[:：]\s*([\d.]+)/)),
    pulse: (g(/脈[博搏]\s*[:：]\s*(\d+\s*\/\s*min)/i) || '').replace(/\s/g, ''), bp: (g(/血壓\s*[:：]\s*(\d+(?:\s*\/\s*\d+)?\s*mmHg)/i) || '').trim(),
  };
  // 內容：看診醫師之後的段落（主訴、症狀、診斷、用藥清單…）；藥局送單紀錄與病歷摘要的基本資料不留
  const lines = text.split('\n').map(s => s.trim());
  const body = [];
  let on = false, stop = false;
  for (const s of lines) {
    if (/^看診醫師\s*[:：]/.test(s)) { on = true; continue; }
    if (!on || stop || !s) continue;
    if (/^藥局\s*[(（]/.test(s)) { stop = true; continue; }
    if (/^門診病歷摘要/.test(s)) { if (body.length) stop = true; continue; }
    if (/^(寵物|年齡|性別|病歷日期|體重|體溫|脈[博搏]|血壓)\s*[:：]/.test(s) || /^-{2,}.*-{2,}$/.test(s) || /^,\s*By\s/.test(s) || s === hospClinic(pages)) continue;
    body.push(s);
  }
  const vit = [rec.temp && `體溫 ${rec.temp} °C`, rec.pulse && `脈搏 ${rec.pulse}`, rec.bp && `血壓 ${rec.bp}`].filter(Boolean).join(' · ');
  rec.note = [rec.doctor && `看診醫師：${rec.doctor}`, vit, body.join('\n')].filter(Boolean).join('\n');
  // 列表上顯示的一句：疾病史是累積的，優先用這次看診日期的那一條
  const HIST = /^(\d{4})\/(\d{1,2})\/(\d{1,2})\s*[:：]\s*/;
  const own = body.find(s => { const h = s.match(HIST); return h && hospDate(h[1], h[2], h[3]) === rec.date; });
  rec.summary = (own ? own.replace(HIST, '') : body.find(s => !/[:：]$/.test(s) && !HIST.test(s))) || '';
  return rec;
}

/* ---------- 讀檔：回傳依寵物分組的結果 ---------- */
async function readHospFiles(files, items, onProgress = () => {}) {
  const groups = new Map(), bad = [];
  for (const [i, f] of files.entries()) {
    onProgress(`讀取檔案 ${i + 1} / ${files.length}…`);
    try {
      if (!isPdf(f)) { bad.push(f.name || '檔案'); continue; }
      const { doc, pages } = await pdfTextPages(f);
      const kind = hospKind(pages), t = pages.join('\n');
      if (!kind) { bad.push(f.name || 'PDF'); continue; }
      const pet = hospPet(t), chart = hospChart(t), gk = chart || pet || '?';
      if (!groups.has(gk)) groups.set(gk, { pet, chart, clinic: hospClinic(pages), entries: [] });
      const grp = groups.get(gk), src = d => `hosp:${chart || pet}:${d}`;
      if (kind === 'lab') hospLabReports(parseHospLab(pages), items).forEach(r => grp.entries.push({ ...r, src: src(r.date), file: f, doc }));
      else { const r = parseHospRecord(pages); if (r) grp.entries.push({ ...r, src: src(`${r.date} ${r.time}`), file: f, doc }); else bad.push(f.name || 'PDF'); }
    } catch (e) { console.error(e); bad.push(f.name || 'PDF'); }
  }
  for (const g of groups.values()) {
    // 同一份檢驗在兩個檔案裡（例如重複選到）：只留一份
    const seen = new Set();
    g.entries = g.entries.filter(e => !seen.has(e.type + e.src) && seen.add(e.type + e.src));
    g.entries.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  }
  return { groups: [...groups.values()], bad };
}
// 檔案裡的寵物名稱「摩卡(英短白棕花)」對應到 app 裡的貓
function hospMatchCat(pet, cats) {
  const base = pet.replace(/[(（].*$/, '').trim();
  return cats.find(c => c.name === base) || cats.find(c => base && (c.name.includes(base) || base.includes(c.name))) || null;
}
// 這一筆在這隻貓的資料裡是不是已經有了
// v236 PDF 裡有沒有手機那份還沒有的東西：醫院頁面（依附件名稱「第 N 頁」數）、空白的項目、沒有的其他項目
function hospNew(e, r, pages) {
  const have = (pages.get(r.id) || 0);
  const vals = Object.keys(e.values).filter(k => dupBlank(r.values?.[k])).length
    + e.extras.filter(x => !(r.extras || []).some(y => String(y.name || '').trim() === String(x.name || '').trim())).length;
  return { pg: Math.max(0, e.pages.length - have), vals, ord: !r.rows?.length && e.rows?.length ? 1 : 0 };
}
const hospNewTxt = n => [n.pg && `${n.pg} 頁醫院頁面`, n.vals && `${n.vals} 個項目`, n.ord && '報告原本的項目順序'].filter(Boolean).join('、');
function hospStatus(e, catId, reports, events, pages = new Map()) {
  if (e.type === 'lab') {
    const prev = reports.find(r => r.catId === catId && r.src === e.src);
    if (prev) {   // 之前匯入過，但 PDF 有新的內容（例如頁面被刪掉、同一天多驗了幾項）→ 可以補進去
      const n = hospNew(e, prev, pages);
      return n.pg || n.vals || n.ord ? { dup: false, merge: prev, txt: '之前匯入過，有新的內容', more: hospNewTxt(n) } : { dup: true, txt: '之前匯入過' };
    }
    const same = reports.filter(r => r.catId === catId && r.date === e.date);
    const hit = same.find(o => { const ks = Object.keys(e.values).filter(k => o.values?.[k] != null && o.values[k] !== '');
      const n = ks.filter(k => String(o.values[k]).trim() === String(e.values[k]).trim()).length; return n >= 3 && n / ks.length >= 0.8; });
    // 手機上已有同一天、數值相同的報告（例如自己拍照建的）：可以只把醫院 PDF 頁面補進那份（v234）
    if (hit) { const n = hospNew(e, hit, pages); return n.pg || n.vals || n.ord ? { dup: false, merge: hit, txt: '手機上已有這份報告', more: hospNewTxt(n) } : { dup: true, txt: '已經有這份報告' }; }
    if (same.length) return { dup: false, txt: '同一天已有另一份報告' };
    return { dup: false, txt: '' };
  }
  if (events.some(o => o.catId === catId && o.src === e.src)) return { dup: true, txt: '之前匯入過' };
  if (events.some(o => o.catId === catId && o.type === 'visit' && o.date === e.date)) return { dup: false, txt: '同一天已有看診紀錄' };
  return { dup: false, txt: '' };
}

/* ---------- 匯入頁 #/import?cat= ---------- */
let hospPendingFiles = null;   // 從新增報告轉過來時，已選好的檔案
async function viewHospImport(q) {
  const cats = sortCats(await dbAll('cats'));
  const catId0 = q.get('cat') || '';
  const fromQ = q && q.get ? q.get('from') || '' : '';
  // v572 從新增看診（v538 起匯入放在這裡）或新增報告進來：返回到來的那個表單
  const back = /^#\/rec\?/.test(fromQ) ? fromQ : prevNav(/^#\/(event|report)\/new\b/) || (catId0 ? `#/event/new?cat=${encodeURIComponent(catId0)}&type=visit` : '#/rec?sec=reports');
  render(`<div class="card">
      <label class="btn primary block hosp-pick">${ic('clip', 'ic-s')} 選擇 PDF 檔案<input type="file" accept="application/pdf,.pdf" multiple hidden></label>
    </div>
    <div id="hprog" class="note" hidden></div>
    <div id="hres"></div>`, { title: '匯入醫院 PDF', back });
  if (!cats.length) { $('#hres').innerHTML = `<div class="note">請先新增貓咪，再匯入。</div>`; $('.hosp-pick').remove(); return; }
  const items = await getItems();
  const prog = m => setProgress($('#hprog'), m);
  let state = null, pages = new Map();
  const run = async files => {
    if (!files.length) return;
    $('#hres').innerHTML = ''; prog('讀取 PDF…');
    try { state = await readHospFiles(files, items, prog); }
    catch (e) { prog(''); return alert('讀取失敗：' + e.message + '\n第一次使用需要網路下載 PDF 讀取元件。'); }
    prog('');
    const [reports, events, photos] = await Promise.all([dbAll('reports'), dbAll('events'), dbAll('photos')]);
    pages = new Map();   // 每份報告已有幾張醫院 PDF 頁面
    photos.forEach(ph => { if (/第 \d+ 頁$/.test(ph.name || '')) pages.set(ph.reportId, (pages.get(ph.reportId) || 0) + 1); });
    state.groups.forEach(g => { g.catId = (hospMatchCat(g.pet, cats) || cats.find(c => c.id === catId0) || cats[0]).id; });
    draw(reports, events);
  };
  const entryHTML = (e, i, st) => {
    const isLab = e.type === 'lab';
    let desc;
    if (isLab) {
      const n = Object.keys(e.values).length + e.extras.length;
      const abn = Object.entries(e.values).filter(([k, v]) => flagOf(v, e.ranges[k])).length;
      desc = `${esc(repKind({ kind: e.kind }).label)} · ${n} 項${abn ? ` · <span class="hosp-abn">${abn} 項超出範圍</span>` : ''}<br><small>${esc(e.runs.join('、'))}</small>`;
    } else {
      desc = ['看診', e.weight && `體重 ${fmtNum(e.weight)} kg`, e.temp && `體溫 ${e.temp} °C`].filter(Boolean).map(esc).join(' · ')
        + (e.summary ? `<br><small>${esc(e.summary.slice(0, 40))}</small>` : '');
    }
    if (st.merge) desc += `<br><small class="hosp-merge">可以補上：${esc(st.more)}。勾選＝加入手機上的${st.merge.title ? `「${esc(st.merge.title)}」` : ''}報告，原本的數值不變，不另外新增報告</small>`;
    return `<label class="hosp-row${st.dup ? ' dup' : ''}"><input type="checkbox" data-i="${i}" ${st.dup ? '' : 'checked'}>
      <span class="hosp-ic">${ic(isLab ? 'doc' : 'hospital')}</span>
      <span class="hosp-tx"><b>${fmtDate(e.date)}${e.time && !isLab ? ' ' + e.time : ''}</b>${st.txt ? ` <span class="hosp-st">${esc(st.txt)}</span>` : ''}<br>${desc}</span></label>`;
  };
  const draw = (reports, events) => {
    const opts = sel => cats.map(c => `<option value="${esc(c.id)}"${c.id === sel ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
    $('#hres').innerHTML = state.groups.map((g, gi) => {
      const labs = g.entries.filter(e => e.type === 'lab').length, vis = g.entries.length - labs;
      return `<div class="card hosp-grp" data-g="${gi}">
        <div class="hosp-head"><div><b>${esc(g.pet || '（沒有寵物名稱）')}</b><div class="muted small">${[g.clinic, g.chart && '病歷號 ' + g.chart].filter(Boolean).map(esc).join(' · ')}</div></div>
          <label class="hosp-cat">存到<select data-g="${gi}">${opts(g.catId)}</select></label></div>
        <div class="muted small">${[labs && `檢驗報告 ${labs} 份`, vis && `看診 ${vis} 次`].filter(Boolean).join('、')}
          <button type="button" class="linkbtn" data-all="${gi}">全選</button><button type="button" class="linkbtn" data-none="${gi}">全不選</button></div>
        ${g.entries.map((e, i) => entryHTML(e, i, (e._st = hospStatus(e, g.catId, reports, events, pages)))).join('')}
      </div>`;
    }).join('') + (state.bad.length ? `<div class="note">無法辨識這些檔案的格式（不是醫院提供的檢驗報告或病歷），沒有匯入：${state.bad.map(esc).join('、')}</div>` : '')
      + (state.groups.length ? `<div class="savebar"><button type="button" class="btn primary" id="hgo"></button></div>` : '');
    const count = () => { const n = $$('#hres input[type=checkbox]:checked').length; const b = $('#hgo'); if (b) { b.textContent = n ? `匯入 ${n} 筆` : '沒有勾選要匯入的'; b.disabled = !n; } };
    $$('#hres select[data-g]').forEach(s => s.onchange = () => { state.groups[+s.dataset.g].catId = s.value; draw(reports, events); });
    $$('#hres [data-all],#hres [data-none]').forEach(b => b.onclick = () => {
      $$(`.hosp-grp[data-g="${b.dataset.all ?? b.dataset.none}"] input[type=checkbox]`).forEach(c => c.checked = b.dataset.all != null); count();
    });
    $('#hres').onchange = e => { if (e.target.type === 'checkbox') count(); };
    count();
    const go = $('#hgo');
    if (go) go.onclick = () => withTask('匯入醫院 PDF', () => save(go));
  };
  const save = async btn => {
    btn.disabled = true;
    const todo = [];
    state.groups.forEach((g, gi) => $$(`.hosp-grp[data-g="${gi}"] input[type=checkbox]:checked`).forEach(c => todo.push({ g, e: g.entries[+c.dataset.i] })));
    let nRep = 0, nVis = 0, nW = 0, nMerge = 0;
    const newReps = [];   // v600 匯入完再幫沒有看診的報告連到同一天的看診（門診病歷可能排在後面）或新增一筆
    try {
      const allEv = await dbAll('events');
      for (const [i, { g, e }] of todo.entries()) {
        prog(`匯入中 ${i + 1} / ${todo.length}…（正在把 PDF 頁面存成圖片，請停留在這個畫面）`); btnBusy(btn, `匯入中 ${i + 1} / ${todo.length}…`);
        const now = new Date().toISOString();
        if (e.type === 'lab' && e._st?.merge) {
          // 補進手機上已有的那份（db.js mergeIntoReport）：數值不改，只補空白的；一樣的頁面不重複加
          const imgs = [];
          for (const p of e.pages) imgs.push({ kind: 'image', name: `${e.file.name || 'PDF'} 第 ${p + 1} 頁`, blob: await pdfPageJpeg(e.doc, p + 1) });
          const res = await mergeIntoReport(e._st.merge.id, { values: e.values, ranges: e.ranges, units: e.units, extras: e.extras, rows: e.rows, src: e.src, clinic: g.clinic }, imgs);
          if (!res.nAtt && !res.nVal) continue;
          nMerge++;
        } else if (e.type === 'lab') {
          const r = { id: uid(), catId: g.catId, kind: e.kind, title: '', date: e.date, clinic: g.clinic, note: `從醫院 PDF 匯入（${e.runs.join('、')}）`,
            values: e.values, ranges: e.ranges, extras: e.extras, rows: e.rows, src: e.src, createdAt: now, updatedAt: now };
          if (Object.keys(e.units).length) r.units = e.units;
          const imgs = [];
          for (const p of e.pages) imgs.push({ id: uid(), reportId: r.id, kind: 'image', name: `${e.file.name || 'PDF'} 第 ${p + 1} 頁`, blob: await pdfPageJpeg(e.doc, p + 1), order: imgs.length });
          await tx(['reports', 'photos'], 'readwrite', t => { t.objectStore('reports').put(r); imgs.forEach(p => t.objectStore('photos').put(p)); });
          nRep++;
          newReps.push(r);
        } else {
          const ev = { id: uid(), catId: g.catId, type: 'visit', date: e.date, time: e.time, clinic: g.clinic || '', title: '門診', note: e.note, tags: [], value: null, isRange: false, endDate: '', src: e.src };
          { const v = splitVisitNote(e.note, e.date); Object.assign(ev, { doctor: v.doctor, desc: v.desc, hist: v.hist, note: v.rest }); }   // v208 看診分格
          const att = { id: uid(), kind: 'pdf', name: e.file.name || '門診病歷.pdf', blob: new Blob([e.file], { type: 'application/pdf' }), previews: [await pdfPageJpeg(e.doc, 1, 1000)] };
          await saveEventMedia(ev, { list: [att], added: [att], removed: [] });   // v613 要有 list（v612 以前少了，匯入門診病歷會失敗）
          nVis++;
          // 體重（含體溫）：同一天已經有差不多的體重就不重複
          if (e.weight && !allEv.some(o => o.catId === g.catId && o.type === 'weight' && o.date === e.date && Math.abs(+o.value - e.weight) < 0.01)) {
            const w = { id: uid(), catId: g.catId, type: 'weight', date: e.date, time: e.time, value: e.weight, note: '看診時測量', tags: [], isRange: false, endDate: '', src: e.src };
            if (e.temp) w.temp = e.temp;
            await tx('events', 'readwrite', t => t.objectStore('events').put(w));
            allEv.push(w); nW++;
          }
        }
      }
    } catch (err) {
      prog(''); btn.disabled = false;
      return alert(`匯入到一半失敗：${err.message}\n已匯入的不會重複，可以再按一次匯入剩下的。`);
    }
    prog('');
    try { await ensureVisits(newReps); } catch (err) { logIssue('save', `匯入後連到看診失敗：${err.message}`); }
    toast(`已匯入 ${[nRep && `${nRep} 份報告`, nMerge && `${nMerge} 份補上新內容`, nVis && `${nVis} 次看診`, nW && `${nW} 筆體重`].filter(Boolean).join('、')}`);
    const ids = [...new Set(todo.map(x => x.g.catId))];
    // v616 匯入後一律到「紀錄 › 看診」列表（原本只匯入看診時跳到貓咪總覽，使用者看不到剛匯入的看診）。
    // 返回鍵跳過剛剛的表單（新增看診、新增報告）；原本就在看診列表的回到那一筆，不多一層
    const cur = location.hash || '#/';
    for (let i = _nav.length - 1; i >= 0; i--) { const h = _nav[i].hash; if (h === cur) continue; if (FORMISH.test(h)) { _nav.splice(i, 1); continue; } break; }
    const prev = prevNav(/^#\/rec\?/), want = ids.length === 1 ? ids[0] : '';
    const pq = prev && new URLSearchParams(prev.split('?')[1]);
    const same = pq && MED_SECS.includes(pq.get('sec') || '') && !pq.get('view') && (pq.get('cat') || '') === want;
    goBackTo(same ? prev : recURL({ sec: 'visits', cat: want }));
  };
  $('.hosp-pick input').onchange = e => run([...e.target.files]);
  if (hospPendingFiles) { const f = hospPendingFiles; hospPendingFiles = null; run(f); }
}
// 新增報告選了 PDF：先看看是不是醫院匯出的（是的話建議改用匯入醫院 PDF）
async function hospSniff(files) {
  let labs = 0, recs = 0;
  for (const f of files.filter(isPdf)) {
    try {
      const { pages } = await pdfTextPages(f), k = hospKind(pages);
      if (k === 'lab') labs += new Set(parseHospLab(pages).map(s => s.date)).size;
      if (k === 'record') recs++;
    } catch { /* 讀不到就照一般方式 */ }
  }
  return { labs, recs };
}
