'use strict';
/* 趨勢圖：單一數列 + 參考範圍帶 + 事件標記。不用外部套件。 */

function niceStep(x) {
  if (!(x > 0)) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * e;
}

// pts: [{date, raw, num, range}] 依日期由舊到新
// opts: { compact, events: [{date, type, title}] }
function drawChart(el, item, pts, opts = {}) {
  const compact = !!opts.compact, events = opts.events || [];
  if (!pts.length) {
    el.innerHTML = `<div class="muted" style="padding:16px 0;text-align:center">這段期間沒有數值</div>`;
    return;
  }
  const W = Math.max(compact ? 130 : 300, Math.round(el.clientWidth) || 320);
  const H = compact ? 90 : 240;
  const m = compact ? { l: 5, r: 5, t: 7, b: 7 } : { l: 44, r: 52, t: 14, b: 30 };
  const last = pts[pts.length - 1];
  const [lo, hi] = last.range || [item.lo, item.hi];
  const nums = pts.map(p => p.num);
  const vs = nums.concat([lo, hi].filter(v => v != null));
  let y0 = Math.min(...vs), y1 = Math.max(...vs);
  if (y0 === y1) { const d = Math.abs(y0) * 0.2 || 1; y0 -= d; y1 += d; }
  const pad = (y1 - y0) * 0.12; y0 -= pad; y1 += pad;
  if (y0 < 0 && Math.min(...nums) >= 0) y0 = 0;
  const step = niceStep((y1 - y0) / (compact ? 2 : 4));
  y0 = Math.floor(y0 / step) * step; y1 = Math.ceil(y1 / step) * step;

  const T = d => Date.parse(d);
  const allT = pts.map(p => T(p.date)).concat(events.map(e => T(e.date)));
  const t0 = Math.min(...allT), t1 = Math.max(...allT);
  const X = t => t1 === t0 ? (m.l + W - m.r) / 2 : m.l + (t - t0) / (t1 - t0) * (W - m.l - m.r);
  const Y = v => m.t + (y1 - v) / (y1 - y0) * (H - m.t - m.b);
  const flagP = p => flagOf(p.raw, p.range || [item.lo, item.hi]);

  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(item.abbr)} 趨勢圖">`;
  if (lo != null || hi != null) {
    const top = Y(hi != null ? Math.min(hi, y1) : y1), bot = Y(lo != null ? Math.max(lo, y0) : y0);
    s += `<rect class="band" x="${m.l}" y="${top}" width="${W - m.l - m.r}" height="${Math.max(0, bot - top)}"/>`;
  }
  if (!compact) {
    for (let v = y0; v <= y1 + step / 2; v += step) {
      s += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/>`;
      s += `<text class="ax" x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${fmtNum(v)}</text>`;
    }
    const d0 = new Date(t0).toISOString().slice(0, 10), d1 = new Date(t1).toISOString().slice(0, 10);
    if (t0 === t1) s += `<text class="ax" x="${X(t0)}" y="${H - 8}" text-anchor="middle">${fmtDate(d0)}</text>`;
    else s += `<text class="ax" x="${m.l}" y="${H - 8}">${fmtDate(d0)}</text><text class="ax" x="${W - m.r}" y="${H - 8}" text-anchor="end">${fmtDate(d1)}</text>`;
    events.forEach(e => {
      const x = X(T(e.date)), y = H - m.b;
      s += `<path class="evm" d="M${x},${y - 6} l5,6 l-5,6 l-5,-6 z"/>`;
    });
  }
  if (pts.length > 1) s += `<path class="ln" d="${pts.map((p, i) => `${i ? 'L' : 'M'}${X(T(p.date))},${Y(p.num)}`).join('')}"/>`;
  pts.forEach(p => {
    s += `<circle class="pt ${flagP(p) ? 'out' : ''} ${flagP(p) === 'L' ? 'lo' : ''} ${cmpOf(p.raw) ? 'cens' : ''}" cx="${X(T(p.date))}" cy="${Y(p.num)}" r="${compact ? 3.5 : 5}"/>`;
  });
  if (!compact) {
    s += `<text class="endlbl" x="${X(T(last.date)) + 9}" y="${Y(last.num) + 4}">${esc(last.raw)}</text>`;
  }
  s += `</svg>`;
  el.innerHTML = s;

}

/* ---------- 對照圖：多個指標上下並排、共用時間軸，期間事件畫成色帶 ---------- */
const RANGE_COLORS = ['#f47230', '#00b894', '#e24d8b', '#6a4ce2', '#d28e05', '#008a17'];
// panels: [{ item, pts }]；events: [{ date, endDate, type, title }]（endDate === '' 代表持續中）
function drawCompare(el, panels, events = [], opts = {}) {
  const T = d => Date.parse(d), todayS = today();
  const ranges = events.filter(e => e.isRange), points = events.filter(e => !e.isRange);
  const endOf = e => e.endDate || todayS;
  const allT = [];
  panels.forEach(p => p.pts.forEach(x => allT.push(T(x.date))));
  ranges.forEach(e => { allT.push(T(e.date)); allT.push(T(endOf(e))); });
  points.forEach(e => allT.push(T(e.date)));
  const marks = opts.marks || [];   // v506 對照異常紀錄：[{ date, k, color }]，每一類一個顏色
  marks.forEach(x => allT.push(T(x.date)));
  if (!allT.length) { el.innerHTML = '<div class="muted" style="padding:16px 0;text-align:center">這段期間沒有數值</div>'; return; }
  let t0 = Math.min(...allT), t1 = Math.max(...allT);
  if (opts.from) t0 = Math.max(t0, T(opts.from));
  if (t1 - t0 < 20 * 864e5) { t0 -= 10 * 864e5; t1 += 10 * 864e5; }
  const W = Math.max(300, Math.round(el.clientWidth) || 320);
  const m = { l: 44, r: 50 };
  const panelH = panels.length === 1 ? 200 : 128, gap = 22, titleH = 18;
  const laneH = 22, lanesTop = titleH + panels.length * (panelH + gap + titleH) - titleH + 8;
  const H = lanesTop + 22 + ranges.length * laneH + (points.length ? 18 : 0) + (marks.length ? 18 : 0) + 6;
  const X = t => m.l + (Math.min(Math.max(t, t0), t1) - t0) / (t1 - t0) * (W - m.l - m.r);
  const plotTop = i => titleH + i * (panelH + gap + titleH);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="對照圖">`;
  // 期間色帶（跨過所有圖）
  const bandBottom = plotTop(panels.length - 1) + panelH;
  ranges.forEach((e, j) => {
    const x0 = X(T(e.date)), x1 = Math.max(X(T(endOf(e))), x0 + 3);
    s += `<rect x="${x0}" y="${titleH - 4}" width="${x1 - x0}" height="${bandBottom - titleH + 4}" fill="${RANGE_COLORS[j % 6]}" opacity=".10"/>`;
  });
  // v506 異常紀錄：那一天畫同色虛線穿過圖（同一天好幾類時每條錯開 2px），點在時間軸下方同一排
  const mk = [];
  if (marks.length) {
    const byDay = {}; marks.forEach(x => { if (T(x.date) >= t0 && T(x.date) <= t1) ((byDay[x.date] ||= {})[x.k] ||= x); });
    Object.entries(byDay).forEach(([d, o]) => { const l = Object.values(o), x0 = X(T(d)); l.forEach((x, i) => mk.push({ ...x, x0, lx: x0 + (i - (l.length - 1) / 2) * 2 })); });
    mk.sort((a, b) => a.x0 - b.x0);
    // 日子很近會疊在一起的點：整群以原本位置為中心左右排開（虛線仍在真正的日期）
    const groups = []; mk.forEach(o => { const g = groups[groups.length - 1]; if (g && o.x0 - g[g.length - 1].x0 < 10) g.push(o); else groups.push([o]); });
    groups.forEach(g => { const mid = (g[0].x0 + g[g.length - 1].x0) / 2; g.forEach((o, i) => { o.x = mid + (i - (g.length - 1) / 2) * 10; }); });
    mk.forEach(o => { s += `<line class="abl" x1="${o.lx}" x2="${o.lx}" y1="${titleH - 4}" y2="${bandBottom}" style="stroke:${o.color}"/>`; });
  }
  const yScales = [];
  panels.forEach((p, i) => {
    const top = plotTop(i), bot = top + panelH, item = p.item, pts = p.pts.filter(x => T(x.date) >= t0 && T(x.date) <= t1);
    const last = pts[pts.length - 1];
    const [lo, hi] = last?.range || [item.lo, item.hi];
    s += `<text class="ptitle" x="${m.l}" y="${top - 6}">${esc(item.abbr)}<tspan class="ax"> ${esc(item.unit)}</tspan></text>`;
    if (!pts.length) { s += `<text class="ax" x="${(m.l + W - m.r) / 2}" y="${top + panelH / 2}" text-anchor="middle">這段期間沒有數值</text>`; yScales.push(null); return; }
    const nums = pts.map(x => x.num), vs = nums.concat([lo, hi].filter(v => v != null));
    let y0 = Math.min(...vs), y1 = Math.max(...vs);
    if (y0 === y1) { const d = Math.abs(y0) * 0.2 || 1; y0 -= d; y1 += d; }
    const pad = (y1 - y0) * 0.12; y0 -= pad; y1 += pad;
    if (y0 < 0 && Math.min(...nums) >= 0) y0 = 0;
    const step = niceStep((y1 - y0) / 3);
    y0 = Math.floor(y0 / step) * step; y1 = Math.ceil(y1 / step) * step;
    const Y = v => top + (y1 - v) / (y1 - y0) * panelH;
    yScales.push(Y);
    if (lo != null || hi != null) {
      const a = Y(hi != null ? Math.min(hi, y1) : y1), b = Y(lo != null ? Math.max(lo, y0) : y0);
      s += `<rect class="band" x="${m.l}" y="${a}" width="${W - m.l - m.r}" height="${Math.max(0, b - a)}"/>`;
    }
    for (let v = y0; v <= y1 + step / 2; v += step) {
      s += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${fmtNum(v)}</text>`;
    }
    if (pts.length > 1) s += `<path class="ln" d="${pts.map((x, k) => `${k ? 'L' : 'M'}${X(T(x.date))},${Y(x.num)}`).join('')}"/>`;
    pts.forEach(x => { const f = flagOf(x.raw, x.range || [item.lo, item.hi]); s += `<circle class="pt ${f ? 'out' : ''} ${f === 'L' ? 'lo' : ''} ${cmpOf(x.raw) ? 'cens' : ''}" cx="${X(T(x.date))}" cy="${Y(x.num)}" r="4.5"/>`; });
    s += `<text class="endlbl" x="${X(T(last.date)) + 8}" y="${Y(last.num) + 4}">${esc(last.raw)}</text>`;
  });
  // 時間刻度（每 1/2/3/6/12 個月）
  const months = (t1 - t0) / (30.44 * 864e5);
  const stepM = [1, 2, 3, 6, 12, 24].find(k => months / k <= 5) || 24;
  const d0 = new Date(t0); let ty = d0.getUTCFullYear(), tm = d0.getUTCMonth() + 1;
  tm = Math.ceil(tm / stepM) * stepM; if (tm > 12) { ty += Math.floor((tm - 1) / 12); tm = ((tm - 1) % 12) + 1; }
  const axisY = lanesTop + 4;
  s += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${axisY}" y2="${axisY}"/>`;
  for (let k = 0; k < 40; k++) {
    const t = Date.UTC(ty, tm - 1 + k * stepM, 1);
    if (t > t1) break;
    const dd = new Date(t), x = X(t);
    s += `<line class="grid" x1="${x}" x2="${x}" y1="${titleH - 4}" y2="${axisY + 4}" stroke-dasharray="0"/>`;
    // 第一個刻度與一月寫年份，其他只寫月份（「2026年4月」並排會擠在一起）
    s += `<text class="ax" x="${x}" y="${axisY + 16}" text-anchor="middle">${!k || dd.getUTCMonth() === 0 ? dd.getUTCFullYear() + '年' : ''}${dd.getUTCMonth() + 1}月</text>`;
  }
  // 期間的長條與名稱
  ranges.forEach((e, j) => {
    const y = axisY + 24 + j * laneH, x0 = X(T(e.date)), x1 = Math.max(X(T(endOf(e))), x0 + 6);
    s += `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="8" rx="4" fill="${RANGE_COLORS[j % 6]}"/>`;
    const label = `${e.title || evType(e.type).label}${e.endDate ? '' : '（持續中）'}`;
    const rightRoom = W - m.r - x0 > 150;
    s += `<text class="lanelbl" x="${rightRoom ? x0 : x1}" y="${y + 19}" text-anchor="${rightRoom ? 'start' : 'end'}">${esc(label)}</text>`;
  });
  if (points.length) {
    const y = axisY + 24 + ranges.length * laneH + 4;
    points.forEach(e => { const x = X(T(e.date)); s += `<path class="evm" d="M${x},${y - 5} l5,5 l-5,5 l-5,-5 z"/>`; });
  }
  if (mk.length) {
    const y = axisY + 24 + ranges.length * laneH + (points.length ? 18 : 0) + 4;
    mk.forEach(o => { s += `<g class="abm" data-d="${o.date}"><circle cx="${o.x}" cy="${y + 1}" r="12" fill="transparent"/><circle class="abd" cx="${o.x}" cy="${y + 1}" r="4.5" style="fill:${o.color}"/></g>`; });
  }
  s += `</svg>`;
  el.innerHTML = s;

}

// v504 手機轉向（畫面寬度改變）時重畫：圖的高度固定，只有寬度跟著畫面（使用者要求：橫放時高度不變、左右拉長）
const CHART_LIVE = new Set();
['drawChart', 'drawCompare'].forEach(n => {
  const f = window[n];
  window[n] = function (el, ...a) {
    if (el) { el._redraw = () => f(el, ...a); el._w = el.clientWidth; CHART_LIVE.add(el); }
    return f(el, ...a);
  };
});
let chartRT = 0;
addEventListener('resize', () => {
  clearTimeout(chartRT);
  chartRT = setTimeout(() => CHART_LIVE.forEach(el => {
    if (!el.isConnected) { CHART_LIVE.delete(el); return; }
    if (Math.abs(el.clientWidth - el._w) > 2) { el._w = el.clientWidth; el._redraw(); }
  }), 150);
});

// v504 存成圖片：把畫面上的圖（直放或橫放的寬度）畫成 PNG，iPhone 打開分享選單，按「儲存影像」存進相簿。
// 深色模式存深色底（和畫面一樣）。opts：title 標題、sub 第二行、legend [[名稱, 顏色]]
const CHART_PROPS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'opacity', 'font-size', 'font-weight', 'font-family', 'text-anchor', 'dominant-baseline', 'paint-order', 'stroke-linecap', 'stroke-linejoin', 'display', 'visibility'];
async function saveChartPNG(el, opts, btn) {
  const svg = el?.querySelector('svg'); if (!svg) { toast('這段期間沒有圖可以存'); return; }
  const old = btn?.innerHTML; if (btn) { btn.disabled = true; btnBusy(btn, '製作圖片'); }
  let url = '';
  try {
    const cl = svg.cloneNode(true), src = [svg, ...svg.querySelectorAll('*')], dst = [cl, ...cl.querySelectorAll('*')];
    src.forEach((n, i) => { const cs = getComputedStyle(n); dst[i].setAttribute('style', CHART_PROPS.map(k => `${k}:${cs.getPropertyValue(k)}`).join(';')); });
    const [, , vw, vh] = svg.getAttribute('viewBox').split(' ').map(Number);
    cl.setAttribute('width', vw); cl.setAttribute('height', vh); cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(cl)], { type: 'image/svg+xml' }));
    const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const font = getComputedStyle(document.body).fontFamily, col = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
    const legend = opts.legend || [];
    const mc = document.createElement('canvas').getContext('2d'); mc.font = `400 13px ${font}`;
    const rows = [[]]; let rw = 44;
    legend.forEach(it => { const w = 14 + mc.measureText(it[0]).width + 16; if (rw + w > vw && rows[rows.length - 1].length) { rows.push([]); rw = 44; } rows[rows.length - 1].push(it); rw += w; });
    const sc = 3, pad = 20, headH = opts.sub ? 58 : 40, legH = legend.length ? rows.length * 22 + 8 : 0, footH = 26, W = vw + pad * 2, H = headH + vh + legH + footH;
    const cv = document.createElement('canvas'); cv.width = W * sc; cv.height = H * sc;
    const g = cv.getContext('2d'); g.scale(sc, sc);
    g.fillStyle = col('--surface') || '#fff'; g.fillRect(0, 0, W, H);
    g.fillStyle = col('--text'); g.font = `500 17px ${font}`; g.fillText(opts.title || '', pad, 30);
    if (opts.sub) { g.fillStyle = col('--text-2'); g.font = `400 13px ${font}`; g.fillText(opts.sub, pad, 50); }
    g.drawImage(img, pad, headH, vw, vh);
    rows.forEach((row, ri) => { let x = pad + 44; const ly = headH + vh + 16 + ri * 22; row.forEach(([k, c]) => {
      g.fillStyle = c; g.beginPath(); g.arc(x + 5, ly - 4, 5, 0, 7); g.fill();
      g.fillStyle = col('--text'); g.font = `400 13px ${font}`; g.fillText(k, x + 14, ly); x += 14 + g.measureText(k).width + 16; }); });
    g.fillStyle = col('--text-2'); g.font = `400 11px ${font}`; g.fillText(brandName(), pad, H - 10);
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    await shareOrDownload(new File([blob], `${(opts.file || 'chart').replace(/[\\/:*?"<>|\s]+/g, '')}_${today()}.png`, { type: 'image/png' }));
  } catch (e) { toast('圖片製作失敗'); logIssue('存成圖片', String(e?.message || e)); }
  finally { if (url) URL.revokeObjectURL(url); if (btn) { btn.disabled = false; btn.innerHTML = old; } }
}
const saveChartBtn = id => `<button type="button" class="btn tint chartsave" id="${id}">${ic('download', 'ic-s')}存成圖片</button>`;
