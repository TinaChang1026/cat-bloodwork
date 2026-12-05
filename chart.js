'use strict';
// 說明小框的水平位置：依小框實際寬度，不超出圖表左右兩邊（v204）
function tipX(tip, x, w) { const h = Math.min(tip.offsetWidth, w) / 2; return Math.min(Math.max(x, h), w - h); }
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
    s += `<line class="xh" id="xh" y1="${m.t}" y2="${H - m.b}" x1="-10" x2="-10" visibility="hidden"/>`;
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
    s += `<rect x="0" y="0" width="${W}" height="${H}" fill="transparent"/>`;
  }
  s += `</svg>`;
  if (!compact) s += `<div class="tip"></div>`;
  el.innerHTML = s;
  if (compact) return;

  const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), xh = el.querySelector('#xh');
  const targets = pts.map(p => ({ x: X(T(p.date)), p })).concat(events.map(e => ({ x: X(T(e.date)), e })));
  const show = ev => {
    const r = svg.getBoundingClientRect(), k = W / r.width, x = (ev.clientX - r.left) * k;
    let best = targets[0];
    for (const t of targets) if (Math.abs(t.x - x) < Math.abs(best.x - x)) best = t;
    xh.setAttribute('x1', best.x); xh.setAttribute('x2', best.x); xh.setAttribute('visibility', 'visible');
    const sameDay = d => events.filter(e => e.date === d).map(e => `${icOf(evType(e.type).icon, 'ic-s')} ${esc(e.title || evType(e.type).label)}`);
    let html, ty;
    if (best.p) {
      const p = best.p, f = flagP(p);
      html = `${fmtDate(p.date)}<br><b>${esc(p.raw)} ${esc(item.unit)}</b> · ${statusTxt(p.raw, p.range || [item.lo, item.hi])}${cmpOf(p.raw) ? '<br>檢測界限值，非精確數值' : ''}`;
      const evs = sameDay(p.date); if (evs.length) html += '<br>' + evs.join('<br>');
      ty = Y(p.num);
    } else {
      const e = best.e;
      html = `${fmtDate(e.date)}<br>${sameDay(e.date).join('<br>')}`;
      ty = H - m.b - 8;
    }
    tip.innerHTML = html;
    tip.style.left = tipX(tip, best.x / k, r.width) + 'px';
    tip.style.top = (ty / k) + 'px';
    tip.classList.add('on');
  };
  const hide = () => { tip.classList.remove('on'); xh.setAttribute('visibility', 'hidden'); };
  svg.addEventListener('pointermove', show);
  svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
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
  if (!allT.length) { el.innerHTML = '<div class="muted" style="padding:16px 0;text-align:center">這段期間沒有數值</div>'; return; }
  let t0 = Math.min(...allT), t1 = Math.max(...allT);
  if (opts.from) t0 = Math.max(t0, T(opts.from));
  if (t1 - t0 < 20 * 864e5) { t0 -= 10 * 864e5; t1 += 10 * 864e5; }
  const W = Math.max(300, Math.round(el.clientWidth) || 320);
  const m = { l: 44, r: 50 };
  const panelH = panels.length === 1 ? 200 : 128, gap = 22, titleH = 18;
  const laneH = 22, lanesTop = titleH + panels.length * (panelH + gap + titleH) - titleH + 8;
  const H = lanesTop + 22 + ranges.length * laneH + (points.length ? 18 : 0) + 6;
  const X = t => m.l + (Math.min(Math.max(t, t0), t1) - t0) / (t1 - t0) * (W - m.l - m.r);
  const plotTop = i => titleH + i * (panelH + gap + titleH);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="對照圖">`;
  // 期間色帶（跨過所有圖）
  const bandBottom = plotTop(panels.length - 1) + panelH;
  ranges.forEach((e, j) => {
    const x0 = X(T(e.date)), x1 = Math.max(X(T(endOf(e))), x0 + 3);
    s += `<rect x="${x0}" y="${titleH - 4}" width="${x1 - x0}" height="${bandBottom - titleH + 4}" fill="${RANGE_COLORS[j % 6]}" opacity=".10"/>`;
  });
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
  s += `<line class="xh" y1="${titleH - 4}" y2="${axisY}" x1="-10" x2="-10" visibility="hidden"/>`;
  s += `<rect x="0" y="0" width="${W}" height="${H}" fill="transparent"/></svg><div class="tip down"></div>`;
  el.innerHTML = s;

  // 十字線：對齊最近的日期，列出每個指標當天的數值與進行中的事件
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), xh = el.querySelector('.xh');
  const dates = [...new Set(panels.flatMap(p => p.pts.map(x => x.date)).concat(points.map(e => e.date)))].filter(d => T(d) >= t0 && T(d) <= t1).sort();
  if (!dates.length) return;
  const show = ev => {
    const r = svg.getBoundingClientRect(), k = W / r.width, x = (ev.clientX - r.left) * k;
    let best = dates[0];
    for (const d of dates) if (Math.abs(X(T(d)) - x) < Math.abs(X(T(best)) - x)) best = d;
    const px = X(T(best));
    xh.setAttribute('x1', px); xh.setAttribute('x2', px); xh.setAttribute('visibility', 'visible');
    const lines = panels.map(p => {
      const v = p.pts.find(x => x.date === best); if (!v) return '';
      const f = flagOf(v.raw, v.range || [p.item.lo, p.item.hi]);
      return `${esc(p.item.abbr)} <b>${esc(v.raw)}</b>${f === 'H' ? ' ▲' : f === 'L' ? ' ▼' : ''}`;
    }).filter(Boolean);
    const active = ranges.filter(e => e.date <= best && best <= endOf(e)).map(e => `${icOf(evType(e.type).icon, 'ic-s')} ${esc(e.title || evType(e.type).label)} 第 ${daysBetween(e.date, best) + 1} 天`);
    const pe = points.filter(e => e.date === best).map(e => `${icOf(evType(e.type).icon, 'ic-s')} ${esc(e.title || evType(e.type).label)}`);
    tip.innerHTML = `${fmtDate(best)}<br>${lines.concat(active, pe).join('<br>')}`;
    tip.style.left = tipX(tip, px / k, r.width) + 'px';
    tip.style.top = titleH / k + "px";
    tip.classList.add('on');
  };
  svg.addEventListener('pointermove', show);
  svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { tip.classList.remove('on'); xh.setAttribute('visibility', 'hidden'); } });
}
