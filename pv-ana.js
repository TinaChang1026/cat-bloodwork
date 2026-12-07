'use strict';
/* v503 預覽：分析 → 血檢，和「異常紀錄」（紀錄 → 異常 那些）放在一起比對，可以選要對照哪一類異常；
   手機橫放時圖表高度不變、左右拉長。（只在 demo.html?pv=ana 載入，正式 app 不載入） */
(() => {
  const VERS = [
    ['0', '目前（所有日曆事件◆）'],
    ['M', 'M 下拉可複選（上一版）'],
    ['P1', 'P1 滑動選項＋圖下彩色圖例'],
    ['P2', 'P2 選項帶顏色＋圖例'],
    ['P3', 'P3 選了變成圖下標籤'],
    ['P4', 'P4 圖例就是開關'],
    ['P5', 'P5 滑動選項＋四欄圖例'],
    ['P6', 'P6 選項在圖上方'],
  ];
  const NOTE = {
    0: '目前：所有日曆事件都畫成灰色◆，看不出哪些是異常、也不能選類別',
    L: 'L：圖下方選要對照的異常類別（可複選），每一類一軌紅點；點紅點看那天記了什麼',
    S: 'S：下拉選一類異常，那類異常的日子畫淡紅直線穿過圖，對得到當時的數值；點紅點看內容',
    M: 'M：下拉可複選（上一版）',
    P1: 'P1：圖下方左右滑動的選項，點一下就加進圖（再點一下拿掉）；圖下面出現彩色圓點圖例（像日曆底部）',
    P2: 'P2：同 P1，但每個選項前面先有它的顏色，選了的選項變成那個顏色的淡底',
    P3: 'P3：滑動選項只列還沒加的；點了就從選項列消失，變成圖下的彩色標籤，按 × 拿掉',
    P4: 'P4：不另外放選項，圖下面直接列出所有類別的彩色圖例；沒加的是灰色，點一下加入／拿掉',
    P5: 'P5：同 P1，圖例排成四欄（像日曆底部的格狀圖例）',
    P6: 'P6：滑動選項放在圖的上方，圖例在圖下方',
  };
  let V = 'P1', ROT = true, SEL = null, ONE = '';
  const orig = window.drawCompare;
  // 每一類一個顏色（避開折線的藍色、超出範圍的紅色）
  const COLS = ['#f47230', '#7b5ce6', '#00a884', '#e24d8b', '#c98a00', '#0aa5b8', '#8a8a8e'];
  const T = d => Date.parse(d);
  // 異常類別：症狀用標籤（嘔吐、食慾下降…），其他用類型名稱（便便、尿尿、體溫…）
  const catsOf = e => e.type === 'symptom' ? ((e.tags || []).length ? e.tags : [e.title || '其他症狀']) : [evType(e.type).label];
  const abnText = e => [e.type === 'symptom' ? '' : evType(e.type).label, ...(e.tags || []), e.title].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join('、');
  let ABN = [];
  const loadAbn = async () => {
    const cat = new URLSearchParams(location.hash.split('?')[1] || '').get('cat') || 'c1';
    ABN = (await dbAll('events')).filter(e => (e.catId === cat || e.shared) && !e.isRange && isAbnEvent(e));
  };
  let last = null;
  const draw = (el, panels, events = [], opts = {}) => {
    last = [el, panels, events, opts];
    if (V === '0') { el.parentElement.querySelector('.pvsel')?.remove(); return orig(el, panels, events, opts); }
    const ranges = events.filter(e => e.isRange);
    const all = []; ABN.forEach(e => catsOf(e).forEach(k => { if (!all.includes(k)) all.push(k); }));
    if (!SEL && all.length) SEL = V === 'M' ? new Set(all) : new Set();   // 滑動選項的版本：一開始沒有選，點了才加進圖
    SEL ||= new Set();
    if (!all.includes(ONE)) ONE = all[0] || '';
    const colOf = k => COLS[Math.max(0, all.indexOf(k)) % COLS.length];
    const MULTI = !['0', 'L', 'S'].includes(V);
    const want = V === 'L' || MULTI ? [...SEL].filter(k => all.includes(k)) : ONE ? [ONE] : [];
    const abn = ABN.filter(e => catsOf(e).some(k => want.includes(k)));
    orig(el, panels, [...ranges, ...abn], opts);
    const svg = el.querySelector('svg');
    if (svg) {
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
      const axisY = titleH + panels.length * (panelH + gap + titleH) - titleH + 12;
      const bandBottom = titleH + (panels.length - 1) * (panelH + gap + titleH) + panelH;
      const X = t => m.l + (Math.min(Math.max(t, t0), t1) - t0) / (t1 - t0) * (W - m.l - m.r);
      const vis = abn.filter(e => T(e.date) >= t0 && T(e.date) <= t1);
      let H = +svg.getAttribute('viewBox').split(' ')[3], y = axisY + 26 + ranges.length * laneH, add = '';
      const dot = (d, yy, k) => `<g class="pvab" data-d="${d}" data-k="${esc(k)}"><circle cx="${X(T(d))}" cy="${yy}" r="12" fill="transparent"/><circle cx="${X(T(d))}" cy="${yy}" r="4.5" class="pvabd"/></g>`;
      if (V === 'L') {
        // 每一類一軌：類別名稱寫在軌道左上方（不截字），紅點在線上
        want.forEach((k, j) => {
          const yy = y + j * 30 + 16;
          add += `<text class="pvlbl" x="${m.l}" y="${yy - 8}">${esc(k)}</text><line x1="${m.l}" x2="${W - m.r}" y1="${yy}" y2="${yy}" class="pvlane"/>`;
          [...new Set(vis.filter(e => catsOf(e).includes(k)).map(e => e.date))].forEach(d => { add += dot(d, yy, k); });
        });
        H = Math.max(H, y + want.length * 30 + 10);
      } else if (MULTI) {
        // 同一排：同一天有好幾類時左右錯開一點；虛線和點同色、同位置
        const days = {}; vis.forEach(e => catsOf(e).filter(k => want.includes(k)).forEach(k => { (days[e.date] ||= new Set()).add(k); }));
        let dots = '';
        // 虛線畫在真正的日期上（同一天好幾類時每條錯開 2px，顏色都看得到）；
        // 點：日子很近會疊在一起的，整群以原本位置為中心左右排開（不會整群往右偏）
        const pos = [];
        Object.entries(days).forEach(([d, ks]) => { const list = want.filter(k => ks.has(k)), x0 = X(T(d)); list.forEach((k, i) => pos.push({ d, k, x0, lx: x0 + (i - (list.length - 1) / 2) * 2 })); });
        pos.sort((a, b) => a.x0 - b.x0);
        const groups = []; pos.forEach(o => { const g = groups[groups.length - 1]; if (g && o.x0 - g[g.length - 1].x0 < 10) g.push(o); else groups.push([o]); });
        groups.forEach(g => { const mid = (g[0].x0 + g[g.length - 1].x0) / 2; g.forEach((o, i) => { o.x = mid + (i - (g.length - 1) / 2) * 10; }); });
        pos.forEach(({ d, k, x, lx }) => {
          const c = colOf(k);
          add = `<line x1="${lx}" x2="${lx}" y1="${titleH - 4}" y2="${bandBottom}" class="pvmln" style="stroke:${c}"/>` + add;
          dots += `<g class="pvab" data-d="${d}" data-k="${esc(k)}"><circle cx="${x}" cy="${y + 2}" r="12" fill="transparent"/><circle cx="${x}" cy="${y + 2}" r="4.5" style="fill:${c}" class="pvmd"/></g>`;
        });
        add += dots;
        if (dots) H = Math.max(H, y + 14);
      } else {
        const days = [...new Set(vis.map(e => e.date))];
        days.forEach(d => { add = `<line x1="${X(T(d))}" x2="${X(T(d))}" y1="${titleH - 4}" y2="${bandBottom}" class="pvabl"/>` + add; });
        days.forEach(d => { add += dot(d, y + 2, ONE); });
        if (days.length) H = Math.max(H, y + 14);
      }
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.insertAdjacentHTML('beforeend', add);
      svg.querySelectorAll('.pvabl, .pvmln').forEach(l => svg.insertBefore(l, svg.querySelector('.ln, .pt')));
      el.querySelector('.pvpop')?.remove();
      svg.querySelectorAll('.pvab').forEach(g => g.addEventListener('click', ev => {
        ev.stopPropagation();
        const d = g.dataset.d, list = abn.filter(e => e.date === d && (V === 'S' || MULTI || catsOf(e).includes(g.dataset.k)));
        el.querySelector('.pvpop')?.remove();
        el.insertAdjacentHTML('beforeend', `<div class="pvpop"><b>${fmtDate(d)}</b>${list.map(e => `<div>${MULTI ? catsOf(e).filter(k => want.includes(k)).map(k => `<i class="pvdot" style="background:${colOf(k)}"></i>`).join('') : ''}${esc(abnText(e))}${e.note ? '：' + esc(e.note.split('\n')[0]) : ''}</div>`).join('')}</div>`);
        svg.querySelectorAll('.pvab').forEach(x => x.classList.toggle('on', x === g));
      }));
    }
    // 選類別
    el.parentElement.querySelectorAll('.pvsel, .pvlg, .pvtop').forEach(x => x.remove());
    const box = document.createElement('div'); box.className = 'pvsel'; el.after(box);
    // 存成圖片：用 App 的按鈕，圖例帶目前選的類別與顏色
    const sv = el.closest('.card')?.querySelector('.chartsave');
    if (sv) sv.onclick = ev => saveChartPNG(el, { title: (el.closest('.card').querySelector('h3')?.firstChild?.textContent || '').trim(), sub: '摩卡 · 製圖 ' + fmtDate(today()), legend: want.map(k => [k, colOf(k)]), file: 'chart' }, ev.currentTarget);
    if (!all.length) { box.innerHTML = `<div class="pvselhd">對照異常紀錄</div><div class="muted small">這隻貓還沒有異常紀錄</div>`; return; }
    const dotI = k => `<i class="pvdot" style="background:${colOf(k)}"></i>`;
    const chipsH = (list, cls = '') => `<div class="chips ${cls}">${list.map(k => `<button type="button" class="chipbtn ${SEL.has(k) ? 'on' : ''}" data-ak="${esc(k)}" style="--c:${colOf(k)}">${cls === 'pvc2' ? dotI(k) : ''}${esc(k)}</button>`).join('')}</div>`;
    const legendH = (list, o = {}) => list.length ? `<div class="pvlg ${o.cls || ''}">${list.map(k => `<span class="lg${o.tog && !SEL.has(k) ? ' off' : ''}" ${o.tog || o.x ? `data-ak="${esc(k)}" role="button"` : ''}>${dotI(k)}${esc(k)}${o.x ? `<b class="pvx" aria-label="移除">×</b>` : ''}</span>`).join('')}</div>` : '';
    const hd = (t = '對照異常紀錄') => `<div class="pvselhd">${t}</div>`;
    let lg = '', top = '';
    if (V === 'M') box.innerHTML = `<div class="pvselrow"><span>對照異常紀錄</span><button type="button" class="pvmul">${want.length ? `<span>${want.map(k => dotI(k) + esc(k)).join('<em>、</em>')}</span>` : '<span class="ph">請選擇（可複選）</span>'}${ic('chev', 'ic-s')}</button></div>`;
    else if (V === 'P1') { lg = legendH(want); box.innerHTML = hd() + chipsH(all); }
    else if (V === 'P2') { lg = legendH(want); box.innerHTML = hd() + chipsH(all, 'pvc2'); }
    else if (V === 'P3') { lg = legendH(want, { x: 1, cls: 'pvtags' }); const rest = all.filter(k => !SEL.has(k)); box.innerHTML = hd('加入異常紀錄') + (rest.length ? chipsH(rest) : '<div class="muted small" style="margin-top:8px">全部都加進圖裡了</div>'); }
    else if (V === 'P4') { box.innerHTML = hd() + legendH(all, { tog: 1, cls: 'pvtog' }); }
    else if (V === 'P5') { lg = legendH(want, { cls: 'grid4' }); box.innerHTML = hd() + chipsH(all); }
    else if (V === 'P6') { lg = legendH(want); top = `<div class="pvtop">${chipsH(all)}</div>`; box.remove(); }
    if (lg) el.insertAdjacentHTML('afterend', lg);
    if (top) el.insertAdjacentHTML('beforebegin', top);
    el.parentElement.querySelectorAll('[data-ak]').forEach(b => b.onclick = ev => {
      if (V === 'P3' && !ev.target.closest('.pvx') && b.classList.contains('lg')) return;   // P3 標籤只有 × 能移除
      const k = b.dataset.ak, wrap = b.closest('.chips'), sl = wrap?.scrollLeft || 0;
      SEL.has(k) ? SEL.delete(k) : SEL.add(k);
      draw(...last);
      const g = el.parentElement.querySelector(V === 'P6' ? '.pvtop .chips' : '.pvsel .chips'); if (g && V !== 'P3') g.scrollLeft = sl;
    });
    const mb = box.querySelector('.pvmul'); if (mb) mb.onclick = () => openPick(all, colOf);
  };
  window.drawCompare = draw;
  // 存成圖片：把畫面上的圖（直放或橫放的寬度）畫成 PNG，iPhone 打開分享選單，按「儲存影像」就存進相簿
  const PROPS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'opacity', 'font-size', 'font-weight', 'font-family', 'text-anchor', 'dominant-baseline', 'paint-order', 'stroke-linecap', 'stroke-linejoin', 'display', 'visibility'];
  const savePNG = async (el, legend, btn) => {
    const svg = el.querySelector('svg'); if (!svg) return;
    const old = btn.innerHTML; btn.disabled = true; btnBusy(btn, '製作圖片');
    try {
      const cl = svg.cloneNode(true), src = [svg, ...svg.querySelectorAll('*')], dst = [cl, ...cl.querySelectorAll('*')];
      src.forEach((n, i) => { const cs = getComputedStyle(n); dst[i].setAttribute('style', PROPS.map(k => `${k}:${cs.getPropertyValue(k)}`).join(';')); });
      cl.querySelectorAll('.pvab circle[fill="transparent"]').forEach(c => c.remove());
      const [, , vw, vh] = svg.getAttribute('viewBox').split(' ').map(Number);
      cl.setAttribute('width', vw); cl.setAttribute('height', vh); cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(cl)], { type: 'image/svg+xml' }));
      const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
      const h3 = el.closest('.card')?.querySelector('h3'), hc = h3?.cloneNode(true), rng = (hc?.querySelector('span')?.textContent || '').trim();
      hc?.querySelectorAll('span, button, a, br').forEach(x => x.remove());
      const title = (hc?.textContent || '').replace(/\s+/g, ' ').trim();
      const cid = new URLSearchParams(location.hash.split('?')[1] || '').get('cat'), cat = cid ? await dbGet('cats', cid) : null;
      const sc = 3, pad = 20, headH = 58;
      // 圖例放不下一行就換行
      const mc = document.createElement('canvas').getContext('2d'); mc.font = `400 13px ${getComputedStyle(document.body).fontFamily}`;
      const rows = [[]]; let rw = 44;
      legend.forEach(it => { const w = 14 + mc.measureText(it[0]).width + 16; if (rw + w > vw && rows[rows.length - 1].length) { rows.push([]); rw = 44; } rows[rows.length - 1].push(it); rw += w; });
      const legH = legend.length ? rows.length * 22 + 8 : 0, footH = 26, W = vw + pad * 2, H = headH + vh + legH + footH;
      const cv = document.createElement('canvas'); cv.width = W * sc; cv.height = H * sc;
      const g = cv.getContext('2d'); g.scale(sc, sc);
      const css = getComputedStyle(document.body), col = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
      const font = css.fontFamily;
      g.fillStyle = col('--surface') || '#fff'; g.fillRect(0, 0, W, H);
      g.fillStyle = col('--text'); g.font = `500 17px ${font}`; g.textBaseline = 'alphabetic';
      g.fillText(title || '檢驗數值', pad, 30);
      g.fillStyle = col('--text-2'); g.font = `400 13px ${font}`;
      g.fillText([cat?.name, rng, '製圖 ' + fmtDate(today())].filter(Boolean).join(' · '), pad, 50);
      g.drawImage(img, pad, headH, vw, vh);
      rows.forEach((row, ri) => { let x = pad + 44; const ly = headH + vh + 16 + ri * 22; row.forEach(([k, c]) => { g.fillStyle = c; g.beginPath(); g.arc(x + 5, ly - 4, 5, 0, 7); g.fill(); g.fillStyle = col('--text'); g.font = `400 13px ${font}`; g.fillText(k, x + 14, ly); x += 14 + g.measureText(k).width + 16; }); });
      g.fillStyle = col('--text-2'); g.font = `400 11px ${font}`; g.fillText(brandName(), pad, H - 10);
      URL.revokeObjectURL(url);
      const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
      await shareOrDownload(new File([blob], `${(title.split(' ')[0] || 'chart').replace(/[\\/:*?"<>|]/g, '')}_${today()}.png`, { type: 'image/png' }));
    } catch (e) { toast('圖片製作失敗'); }
    finally { btn.disabled = false; btn.innerHTML = old; }
  };
  // 可複選的清單面板（每一列有該類的顏色）
  const openPick = (all, colOf) => {
    const ov = document.createElement('div'); ov.className = 'sheet-ov';
    const rows = () => all.map(k => `<div class="pvck${SEL.has(k) ? ' on' : ''}" data-k="${esc(k)}"><i><svg viewBox="0 0 24 24"><path d="M6.5 12.5l3.8 3.8 7.2-8"/></svg></i><b class="pvdot" style="background:${colOf(k)}"></b><span>${esc(k)}</span></div>`).join('');
    ov.innerHTML = `<div class="sheet"><div class="grab"></div><h2 style="margin:0 0 8px">對照異常紀錄</h2><div class="card" style="padding:0 12px" id="pvcl">${rows()}</div>${cbarHTML(null, { cancel: '完成' })}</div>`;
    document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
    ov.addEventListener('click', e => {
      const r = e.target.closest('.pvck');
      if (r) { const k = r.dataset.k; SEL.has(k) ? SEL.delete(k) : SEL.add(k); ov.querySelector('#pvcl').innerHTML = rows(); if (last) draw(...last); return; }
      if (e.target === ov || e.target.closest('[data-a="cancel"]')) { ov.classList.remove('on'); setTimeout(() => ov.remove(), 200); }
    });
  };
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 76px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    body.pvon label.check:has(#ev){display:none}
    .chart-wrap .pvabd{fill:var(--critical)}
    .chart-wrap .pvab{cursor:pointer}
    .chart-wrap .pvab.on .pvabd{stroke:var(--critical);stroke-width:3;stroke-opacity:.3}
    .chart-wrap .pvabl{stroke:var(--critical);stroke-opacity:.35;stroke-width:1.5;stroke-dasharray:3 3}
    .chart-wrap .pvlane{stroke:var(--grid);stroke-width:1}
    .chart-wrap .pvlbl{font-size:12px;fill:var(--text-2)}
    .chart-wrap .pvpop{margin-top:6px;padding:8px 12px;border-radius:10px;background:var(--critical-bg);color:var(--text);font-size:14px;line-height:1.5}
    .chart-wrap .pvpop b{font-weight:500;color:var(--critical);margin-right:6px}
    .pvsel{margin-top:12px;padding-top:12px;border-top:1px solid var(--line)}
    .pvselhd{font-size:14px;color:var(--text-2)}
    .pvselhd small{font-size:12px;margin-left:6px}
    .pvsel .chips{margin-top:8px}
    .pvselrow{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:12px}
    .pvselrow > span{font-size:15px}
    .pvselrow select{height:44px;width:100%}
    .pvlg{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 18px;margin:10px 0 2px;font-size:14px;color:var(--text)}
    .pvlg .lg{display:inline-flex;align-items:center;white-space:nowrap}
    .pvlg .pvdot{width:10px;height:10px;margin-right:7px}
    .pvlg.grid4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px 4px;justify-content:stretch;font-size:13px}
    .pvlg.grid4 .pvdot{margin-right:5px}
    .pvlg.grid4 .lg{min-width:0;overflow:hidden;text-overflow:ellipsis}
    .pvlg.pvtags{justify-content:flex-start;gap:8px}
    .pvlg.pvtags .lg{height:32px;padding:0 6px 0 12px;border-radius:999px;background:var(--surface-2)}
    .pvlg .pvx{font-weight:400;font-size:17px;color:var(--text-2);width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;margin-left:2px;cursor:pointer}
    .pvlg.pvtog{justify-content:flex-start;gap:8px;margin-top:8px}
    .pvlg.pvtog .lg{height:34px;padding:0 14px 0 12px;border-radius:999px;border:1px solid var(--line);cursor:pointer}
    .pvlg.pvtog .lg.off{color:var(--text-2)}
    .pvlg.pvtog .lg.off .pvdot{background:transparent!important;box-shadow:inset 0 0 0 1.5px var(--text-2)}
    .pvc2 .chipbtn .pvdot{margin-right:6px}
    .pvc2 .chipbtn.on{background:color-mix(in srgb,var(--c) 16%,var(--surface))!important;color:var(--text)!important;box-shadow:inset 0 0 0 1.5px var(--c)}
    .pvtop{margin:0 0 10px}
    .pvtop .chips{margin-top:0}
    .chart-wrap .pvmln{stroke-width:1.5;stroke-dasharray:4 3;stroke-opacity:.6}
    .chart-wrap .pvab.on .pvmd{stroke:currentColor;stroke-width:0}
    .chart-wrap .pvab.on .pvmd{r:6}
    .pvdot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;vertical-align:1px;flex:none}
    .pvmul{display:flex;align-items:center;gap:8px;height:44px;width:100%;min-width:0;padding:0 12px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--text);font-size:15px;text-align:left}
    .pvmul > span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .pvmul > span em{font-style:normal;margin-right:4px}
    .pvmul .ph{color:var(--text-2)}
    .pvmul .ic{width:16px;height:16px;color:var(--text-2);flex:none}
    .pvpop .pvdot{margin-right:6px}
    body.pvM .chart-wrap .pvpop{background:var(--surface-2)}
    body.pvM .chart-wrap .pvpop b{color:var(--text)}
    .pvck{display:flex;align-items:center;gap:12px;min-height:48px;padding:0 4px;border-bottom:1px solid var(--line);font-size:16px}
    .pvck:last-child{border-bottom:0}
    .pvck i{width:22px;height:22px;border-radius:6px;border:2px solid var(--line);box-sizing:border-box;display:flex;align-items:center;justify-content:center;flex:none}
    .pvck.on i{background:var(--accent);border-color:var(--accent)}
    .pvck i svg{width:14px;height:14px;fill:none;stroke:#fff;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;visibility:hidden}.pvck.on i svg{visibility:visible}
    .pvck .pvdot{width:12px;height:12px;margin:0 -4px 0 0}`;
  document.head.append(st);
  // 橫放：畫面寬度變了就重畫（高度照舊，左右拉長）
  let lastW = innerWidth;
  addEventListener('resize', () => { if (!ROT || innerWidth === lastW) return; lastW = innerWidth; setTimeout(() => { if (last && last[0].isConnected) draw(...last); }, 400); });
  // 示範資料：加幾筆異常紀錄，日期在血檢附近
  const seed = async () => {
    const reps = (await dbAll('reports')).filter(r => r.catId === 'c1' && r.date).sort((a, b) => a.date.localeCompare(b.date));
    const pick = [['symptom', ['嘔吐'], -3], ['stool', ['帶血'], -1], ['symptom', ['食慾下降'], -5], ['urine', ['頻尿'], -2], ['symptom', ['嘔吐'], 2], ['stool', ['水便'], -4]];
    for (let i = 0; i < reps.length && i < pick.length * 2; i += 1) {
      const [type, tags, off] = pick[i % pick.length], id = 'pvab' + i;
      await dbPut('events', { id, catId: 'c1', type, date: addDays(reps[reps.length - 1 - i].date, off), time: '09:00', title: '', tags });
    }
    const e0 = await dbGet('events', 'pvab0');   // 同一天兩類異常（看錯開的樣子）
    if (e0) await dbPut('events', { ...e0, id: 'pvabx', type: 'stool', tags: ['水便'] });
    await loadAbn();
  };
  addEventListener('hashchange', () => { loadAbn(); });
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvv" aria-label="版本">${VERS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
    <select id="pvr" aria-label="橫放"><option value="1">橫放：高度不變、拉長</option><option value="0">橫放：目前（整張放大）</option></select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (VERS.some(x => x[0] === q.get('v'))) V = q.get('v');
  const setV = () => { document.body.classList.toggle('pvon', V !== '0'); document.body.classList.toggle('pvM', V === 'M'); note.textContent = NOTE[V]; };
  bar.querySelector('#pvv').value = V;
  bar.querySelector('#pvv').onchange = e => { V = e.target.value; SEL = null; setV(); if (last) draw(...last); };
  bar.querySelector('#pvr').onchange = e => { ROT = e.target.value === '1'; };
  setV();
  setTimeout(async () => { await seed(); location.hash = '#/rec?sec=charts&cat=c1'; }, 1500);
})();
