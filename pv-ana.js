'use strict';
/* v502 預覽：分析 → 血檢，把「異常紀錄」和血檢數值放在一起比對；手機橫放時圖表高度不變、左右拉長
   （只在 demo.html?pv=ana 載入，正式 app 不載入）。 */
(() => {
  const VERS = [
    ['0', '目前（所有日曆事件◆）'],
    ['A', 'A 只標異常（紅點）'],
    ['B', 'B 異常＋直線穿過圖'],
    ['C', 'C 異常分類軌道'],
  ];
  const NOTE = {
    0: '目前：所有日曆事件都畫成灰色◆，看不出哪些是異常',
    A: 'A：只標異常紀錄，時間軸下方畫紅點；點紅點看那天記了什麼',
    B: 'B：異常那天畫一條淡紅直線穿過圖，對得到當時的數值；點下方紅點看內容',
    C: 'C：時間軸下方依異常類型分軌（嘔吐、便便、尿尿…），每一軌一排紅點；點紅點看內容',
  };
  let V = 'B', ROT = true;
  const orig = window.drawCompare;
  const T = d => Date.parse(d);
  const abnLabel = e => e.type === 'symptom' ? ((e.tags || [])[0] || e.title || '異常') : evType(e.type).label;
  const abnText = e => [evType(e.type).label, ...(e.tags || []), e.title].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join('、');
  window.drawCompare = (el, panels, events = [], opts = {}) => {
    const ranges = events.filter(e => e.isRange), abn = events.filter(e => !e.isRange && isAbnEvent(e));
    if (V === '0') return orig(el, panels, events, opts);
    orig(el, panels, [...ranges, ...abn], opts);
    const svg = el.querySelector('svg'); if (!svg) return;
    svg.querySelectorAll('.evm').forEach(x => x.remove());
    // 和 chart.js drawCompare 一樣的比例
    const todayS = today(), endOf = e => e.endDate || todayS, allT = [];
    panels.forEach(p => p.pts.forEach(x => allT.push(T(x.date))));
    ranges.forEach(e => { allT.push(T(e.date)); allT.push(T(endOf(e))); });
    abn.forEach(e => allT.push(T(e.date)));
    let t0 = Math.min(...allT), t1 = Math.max(...allT);
    if (opts.from) t0 = Math.max(t0, T(opts.from));
    if (t1 - t0 < 20 * 864e5) { t0 -= 10 * 864e5; t1 += 10 * 864e5; }
    const W = Math.max(300, Math.round(el.clientWidth) || 320), m = { l: 44, r: 50 };
    const panelH = panels.length === 1 ? 200 : 128, gap = 22, titleH = 18, laneH = 22;
    const lanesTop = titleH + panels.length * (panelH + gap + titleH) - titleH + 8, axisY = lanesTop + 4;
    const bandBottom = titleH + (panels.length - 1) * (panelH + gap + titleH) + panelH;
    const X = t => m.l + (Math.min(Math.max(t, t0), t1) - t0) / (t1 - t0) * (W - m.l - m.r);
    const vis = abn.filter(e => T(e.date) >= t0 && T(e.date) <= t1);
    let H = +svg.getAttribute('viewBox').split(' ')[3];
    let y = axisY + 24 + ranges.length * laneH + 4, add = '';
    const byDay = {}; vis.forEach(e => { (byDay[e.date] ||= []).push(e); });
    const dot = (d, yy) => `<g class="pvab" data-d="${d}"><circle cx="${X(T(d))}" cy="${yy}" r="12" fill="transparent"/><circle cx="${X(T(d))}" cy="${yy}" r="4.5" class="pvabd"/></g>`;
    if (V === 'B') Object.keys(byDay).forEach(d => { add = `<line x1="${X(T(d))}" x2="${X(T(d))}" y1="${titleH - 4}" y2="${bandBottom}" class="pvabl"/>` + add; });
    if (V === 'C') {
      const lanes = []; vis.forEach(e => { const k = abnLabel(e); if (!lanes.includes(k)) lanes.push(k); });
      const L = lanes.slice(0, 6); if (lanes.length > 6) L[5] = '其他';
      L.forEach((k, j) => {
        const yy = y + j * 20 + 6;
        add += `<line x1="${m.l}" x2="${W - m.r}" y1="${yy}" y2="${yy}" class="pvlane"/><text class="lanelbl pvlbl" x="${m.l - 6}" y="${yy + 4}" text-anchor="end">${esc(k.length > 3 ? k.slice(0, 3) : k)}</text>`;
        const days = [...new Set(vis.filter(e => (L.indexOf(abnLabel(e)) === -1 ? '其他' : abnLabel(e)) === k).map(e => e.date))];
        days.forEach(d => { add += dot(d, yy); });
      });
      H = Math.max(H, y + L.length * 20 + 8);
    } else if (vis.length) {
      Object.keys(byDay).forEach(d => { add += dot(d, y + 1); });
      H = Math.max(H, y + 12);
    }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.insertAdjacentHTML('beforeend', add);
    // B：直線放在折線下面
    if (V === 'B') svg.querySelectorAll('.pvabl').forEach(l => svg.insertBefore(l, svg.querySelector('.ln, .pt')));
    el.querySelector('.pvpop')?.remove();
    svg.querySelectorAll('.pvab').forEach(g => g.addEventListener('click', ev => {
      ev.stopPropagation();
      const d = g.dataset.d, list = byDay[d] || [];
      el.querySelector('.pvpop')?.remove();
      el.insertAdjacentHTML('beforeend', `<div class="pvpop"><b>${fmtDate(d)}</b>${list.map(e => `<div>${esc(abnText(e))}</div>`).join('')}</div>`);
      svg.querySelectorAll('.pvab').forEach(x => x.classList.toggle('on', x === g));
    }));
  };
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 76px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .chart-wrap .pvabd{fill:var(--critical)}
    .chart-wrap .pvab{cursor:pointer}
    .chart-wrap .pvab.on .pvabd{stroke:var(--critical);stroke-width:3;stroke-opacity:.3}
    .chart-wrap .pvabl{stroke:var(--critical);stroke-opacity:.35;stroke-width:1.5;stroke-dasharray:3 3}
    .chart-wrap .pvlane{stroke:var(--grid);stroke-width:1}
    .chart-wrap .pvlbl{font-size:11px;fill:var(--text-2)}
    .chart-wrap .pvpop{margin-top:6px;padding:8px 12px;border-radius:10px;background:var(--critical-bg);color:var(--text);font-size:14px;line-height:1.5}
    .chart-wrap .pvpop b{font-weight:500;color:var(--critical);margin-right:6px}`;
  document.head.append(st);
  // 橫放：畫面寬度變了就重畫（高度照舊，左右拉長）
  let lastW = innerWidth;
  addEventListener('resize', () => { if (!ROT || innerWidth === lastW) return; lastW = innerWidth; const y = scrollY; route(); setTimeout(() => scrollTo(0, y), 400); });
  // 示範資料：加幾筆異常紀錄，日期在血檢附近
  const seed = async () => {
    const reps = (await dbAll('reports')).filter(r => r.catId === 'c1' && r.date).sort((a, b) => a.date.localeCompare(b.date));
    const pick = [['symptom', ['嘔吐'], -3], ['stool', ['帶血'], -1], ['symptom', ['食慾下降'], -5], ['urine', ['頻尿'], -2], ['symptom', ['嘔吐'], 2], ['stool', ['水便'], -4]];
    for (let i = 0; i < reps.length && i < pick.length * 2; i += 1) {
      const [type, tags, off] = pick[i % pick.length], id = 'pvab' + i;
      await dbPut('events', { id, catId: 'c1', type, date: addDays(reps[reps.length - 1 - i].date, off), time: '09:00', title: '', tags });
    }
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvv" aria-label="版本">${VERS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
    <select id="pvr" aria-label="橫放"><option value="1">橫放：高度不變、拉長</option><option value="0">橫放：目前（整張放大）</option></select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (VERS.some(x => x[0] === q.get('v'))) V = q.get('v');
  bar.querySelector('#pvv').value = V;
  bar.querySelector('#pvv').onchange = e => { V = e.target.value; note.textContent = NOTE[V]; route(); };
  bar.querySelector('#pvr').onchange = e => { ROT = e.target.value === '1'; };
  note.textContent = NOTE[V];
  setTimeout(async () => { await seed(); location.hash = '#/rec?sec=charts&cat=c1'; }, 1500);
})();
