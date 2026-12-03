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
    s += `<line class="xh" id="xh" y1="${m.t}" y2="${H - m.b}" x1="-10" x2="-10" visibility="hidden"/>`;
    events.forEach(e => {
      const x = X(T(e.date)), y = H - m.b;
      s += `<path class="evm" d="M${x},${y - 6} l5,6 l-5,6 l-5,-6 z"/>`;
    });
  }
  if (pts.length > 1) s += `<path class="ln" d="${pts.map((p, i) => `${i ? 'L' : 'M'}${X(T(p.date))},${Y(p.num)}`).join('')}"/>`;
  pts.forEach(p => {
    s += `<circle class="pt ${flagP(p) ? 'out' : ''}" cx="${X(T(p.date))}" cy="${Y(p.num)}" r="${compact ? 3.5 : 5}"/>`;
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
    const sameDay = d => events.filter(e => e.date === d).map(e => `${evType(e.type).icon} ${esc(e.title || evType(e.type).label)}`);
    let html, ty;
    if (best.p) {
      const p = best.p, f = flagP(p);
      html = `${fmtDate(p.date)}<br><b>${esc(p.raw)} ${esc(item.unit)}</b> · ${FLAG_TXT[f]}`;
      const evs = sameDay(p.date); if (evs.length) html += '<br>' + evs.join('<br>');
      ty = Y(p.num);
    } else {
      const e = best.e;
      html = `${fmtDate(e.date)}<br>${sameDay(e.date).join('<br>')}`;
      ty = H - m.b - 8;
    }
    tip.innerHTML = html;
    tip.style.left = Math.min(Math.max(best.x / k, 80), r.width - 80) + 'px';
    tip.style.top = (ty / k) + 'px';
    tip.classList.add('on');
  };
  const hide = () => { tip.classList.remove('on'); xh.setAttribute('visibility', 'hidden'); };
  svg.addEventListener('pointermove', show);
  svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
}
