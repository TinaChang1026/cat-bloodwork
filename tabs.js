'use strict';
/* 圖表分頁、日曆分頁（原本都在 app.js；依 index.html 的順序載入，共用全域函式） */

/* ---------- 圖表：單項 / 對照 / 多項並列 ---------- */
// v506 分析圖和異常紀錄對照（使用者選定 pv=ana P1）：圖下方左右滑動的異常類型選項，點一下加進圖（再點一下拿掉），
// 一開始沒有選；選了的類型各一個顏色：那天畫同色虛線穿過圖、時間軸下方同一排圓點，圖下面一排彩色圖例（像日曆底部）；
// 點圓點列出那天的異常紀錄（點了打開）。選的類型記在網址 abk（換項目、期間時保留）。
const ABN_COLS = ['#f47230', '#7b5ce6', '#00a884', '#e24d8b', '#c98a00', '#0aa5b8', '#8a8a8e'];
function abnCmp(ctx, q, from) {
  const evs = ctx.events.filter(e => !e.isRange && isAbnEvent(e)).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
  const all = [...new Set(evs.flatMap(abnCats))];
  const sel = new Set((q.get('abk') || '').split(',').filter(k => all.includes(k)));
  const colOf = k => ABN_COLS[Math.max(0, all.indexOf(k)) % ABN_COLS.length];
  const want = () => all.filter(k => sel.has(k));
  const inRange = e => !from || e.date >= from;
  const marks = () => evs.filter(inRange).flatMap(e => abnCats(e).filter(k => sel.has(k)).map(k => ({ date: e.date, k, color: colOf(k) })));
  const dot = k => `<i class="abdot" style="background:${colOf(k)}"></i>`;
  const html = all.length ? `<div class="ablg" id="ablg"></div><div id="abpop"></div>
    <div class="absel"><div class="abhd">對照異常紀錄</div><div class="chips" id="abchips">${all.map(k => `<button type="button" class="chipbtn" data-abk="${esc(k)}">${esc(k)}</button>`).join('')}</div></div>` : '';
  const wire = (el, draw) => {
    if (!all.length) return;
    const paint = () => {
      $('#ablg').innerHTML = want().map(k => `<span class="lg">${dot(k)}${esc(k)}</span>`).join('');
      $$('#abchips [data-abk]').forEach(b => b.classList.toggle('on', sel.has(b.dataset.abk)));
      // 點圓點：列出那天選了的類型的異常紀錄，點了打開
      el.querySelectorAll('.abm').forEach(g => { g.onclick = () => {
        const d = g.dataset.d, list = evs.filter(e => e.date === d && abnCats(e).some(k => sel.has(k)));
        el.querySelectorAll('.abm').forEach(x => x.classList.toggle('on', x.dataset.d === d));
        $('#abpop').innerHTML = `<div class="abpop"><b>${fmtDate(d)}</b>${list.map(e => `<a href="#/event/${e.id}?from=${encodeURIComponent(location.hash)}">${abnCats(e).filter(k => sel.has(k)).map(dot).join('')}<span>${esc(abnCats(e).join('、'))}${e.time ? ` · ${esc(e.time)}` : ''}</span>${ic('chevr', 'ic-s')}</a>`).join('')}</div>`;
      }; });
    };
    $$('#abchips [data-abk]').forEach(b => { b.onclick = () => {
      const k = b.dataset.abk;
      if (sel.has(k)) sel.delete(k); else sel.add(k);
      const hq = new URLSearchParams(location.hash.split('?')[1] || '');
      if (sel.size) hq.set('abk', want().join(',')); else hq.delete('abk');
      // 換網址記住選擇，不重畫整頁（選項列停在原位置）
      history.replaceState(history.state, '', location.pathname + location.search + location.hash.split('?')[0] + '?' + hq.toString());
      $('#abpop').innerHTML = '';
      draw(); paint(); hook();
    }; });
    // 轉向重畫（chart.js）後圓點仍可點
    const hook = () => { const r0 = el._redraw; if (r0) el._redraw = () => { r0(); paint(); }; };
    paint(); hook();
  };
  return { html, marks, wire, legend: () => want().map(k => [k, colOf(k)]) };
}
function tabCharts(ctx, q) {
  const id = ctx.cat.id, mode = q.get('mode') || 'single', range = q.get('range') || window._rngMem || 'all', from = rangeFrom(range), to = rangeTo(range);
  // v605 自訂區間有結束日期：之後的報告、紀錄先拿掉（下面的圖、表、異常對照都跟著變）
  if (to) ctx = { ...ctx, reports: ctx.reports.filter(r => !r.date || r.date <= to), events: ctx.events.filter(e => !e.date || e.date <= to) };
  // v506 圖上只畫期間（住院等色帶）；點狀的日曆事件改成「對照異常紀錄」（使用者選定 pv=ana P1）
  const all = itemsWithData(ctx);
  window._rngMem = range;   // v606 記住這次的區間（route() 離開分析時清掉）
  const keep = { range, item: q.get('item'), items: q.get('items'), abk: q.get('abk'), mi: q.get('mi') };
  const segH = seg([['single', '單項'], ['compare', '對照'], ['multi', '多項並列']], mode, v => catURL(id, { tab: 'charts', ...keep, mode: v }));
  // v605 時間區間（使用者選 pv=rng B）：可左右滑的膠囊，近 1 個月～近 3 年、全部、自訂；自訂多一列「開始 ～ 結束」
  const rangeH = rangeChipsHTML(range, r => catURL(id, { tab: 'charts', ...keep, mode, range: r, abn: q.get('abn') }));
  // v484 只有體重、沒有檢驗數值時不畫（原本會退回畫體重）；對照、多項並列仍可把體重和檢驗放在一起
  if (!all.some(i => i.key !== 'WEIGHT')) return { html: segH + `<div class="empty">還沒有紀錄</div>` };
  const evs = ctx.events.filter(e => e.isRange && e.type !== 'weight' && (!from || (e.endDate || today()) >= from));
  const A = abnCmp(ctx, q, from);
  const noRangeHint = '';

  if (mode === 'multi') {
    const onlyAbn = q.get('abn') === '1';
    // v509 使用者要求：和對照一樣把全部指標列出來，點了只並列選的項目（沒選＝全部）
    const mi = (q.get('mi') || '').split(',').filter(k => all.some(i => i.key === k));
    let list = itemsWithData(ctx, from);
    if (mi.length) list = list.filter(i => mi.includes(i.key));
    if (onlyAbn) list = list.filter(i => seriesOf(ctx, i.key, from).some(p => flagOf(p.raw, p.range || [i.lo, i.hi])));
    let h = '';
    for (const g of CHART_GROUPS) {
      const gi = list.filter(i => i.group === g);
      if (gi.length) h += `<div class="sec">${g}</div><div class="multi">${gi.map(i => miniCard(ctx, i, from)).join('')}</div>`;
    }
    return {
      html: segH + `<div class="flabel" style="margin-top:0">選擇要並列的指標（點名稱可切換）</div>
        <div class="chips-nav wrap"><button type="button" class="chipbtn ${mi.length ? '' : 'on'}" data-mi="">全部指標</button>${all.map(i => `<button type="button" class="chipbtn ${mi.includes(i.key) ? 'on' : ''}" data-mi="${esc(i.key)}">${esc(i.abbr)}</button>`).join('')}</div>`
        + rangeH + `<label class="check"><input type="checkbox" id="abn" ${onlyAbn ? 'checked' : ''}> 只看曾經異常的項目</label>`
        + (h || '<div class="empty">沒有符合的紀錄</div>'),
      after() {
        drawMinis(ctx, from);
        $('#abn').onchange = e => navReplace(catURL(id, { tab: 'charts', ...keep, mode, abn: e.target.checked ? '1' : '' }));
        $$('[data-mi]').forEach(b => b.onclick = () => {
          const k = b.dataset.mi, ks = !k ? [] : mi.includes(k) ? mi.filter(x => x !== k) : mi.concat(k);
          navReplace(catURL(id, { tab: 'charts', ...keep, mode, mi: ks.join(','), abn: q.get('abn') }));
        });
      },
    };
  }

  if (mode === 'compare') {
    let keys = (q.get('items') || '').split(',').filter(k => all.some(i => i.key === k));
    // v509 使用者要求：對照預設 RBC、HCT、HGB（沒有資料的跳過，都沒有再用原本的順序）
    if (!keys.length) keys = ['RBC', 'HCT', 'HGB'].filter(k => all.some(i => i.key === k));
    if (!keys.length) keys = ['CREA', 'SDMA', 'PHOS', 'BUN', 'WEIGHT', 'HCT'].filter(k => all.some(i => i.key === k)).slice(0, 3);
    if (!keys.length) keys = [all[0].key];
    const panels = keys.map(k => ({ item: itemByKey(ctx, k), pts: seriesOf(ctx, k, from) }));
    return {
      html: segH + `<div class="flabel" style="margin-top:0">選擇要對照的指標（最多 4 個，點名稱可切換）</div>
        <div class="chips-nav wrap">${all.map(i => `<button type="button" class="chipbtn ${keys.includes(i.key) ? 'on' : ''}" data-k="${esc(i.key)}">${esc(i.abbr)}</button>`).join('')}</div>`
        + rangeH + `<div class="card">
          <div class="chart-wrap" id="cmp"></div>${A.html}
          <div class="muted small" style="margin-top:6px">淺藍＝參考範圍，紅點＝偏高，深藍點＝偏低</div>
          ${saveChartBtn('cmpsave')}</div>${noRangeHint}`,
      after() {
        const draw = () => drawCompare($('#cmp'), panels, evs, { from, to, marks: A.marks() });
        draw(); A.wire($('#cmp'), draw);
        $('#cmpsave').onclick = ev => saveChartPNG($('#cmp'), { title: '對照 ' + panels.map(p => p.item.abbr).join('、'), sub: `${ctx.cat.name} · 製圖 ${fmtDate(today())}`, legend: A.legend(), file: panels.map(p => p.item.abbr).join('-') }, ev.currentTarget);
        $$('[data-k]').forEach(b => b.onclick = () => {
          let ks = keys.includes(b.dataset.k) ? keys.filter(k => k !== b.dataset.k) : keys.concat(b.dataset.k);
          if (ks.length > 4) { toast('最多同時對照 4 個指標'); return; }
          if (!ks.length) return;
          navReplace(catURL(id, { tab: 'charts', ...keep, mode, items: ks.join(',') }));
        });
      },
    };
  }

  // 預設項目（v195）：這支手機上次看的那項（每隻貓分開）＞最近一份報告裡異常、而且有 2 筆以上的項目＞資料筆數最多的項目
  const ITEM_KEY = 'catlab-chartitem-' + id;
  const pickDefault = () => {
    const last = all.find(i => i.key === lsGet(ITEM_KEY));
    if (last) return last;
    const n = k => seriesOf(ctx, k).length;
    const latest = [...ctx.reports].reverse().find(r => Object.keys(r.values || {}).length);
    const abn = latest ? abnormalKeys(latest).map(k => all.find(i => i.key === k)).filter(i => i && n(i.key) >= 2) : [];
    if (abn.length) return abn[0];
    const lab = all.filter(i => i.key !== 'WEIGHT');   // 這裡是血檢，體重有自己的分頁
    return lab.length ? lab.reduce((b, i) => n(i.key) > n(b.key) ? i : b, lab[0]) : all[0];
  };
  const sel = all.find(i => i.key === q.get('item')) || pickDefault();
  if (q.get('item') === sel.key) lsSet(ITEM_KEY, sel.key);
  const pts = seriesOf(ctx, sel.key, from);
  const nums = pts.map(p => p.num);
  const outN = pts.filter(p => flagOf(p.raw, p.range || [sel.lo, sel.hi])).length;
  const lastRange = pts.length ? (pts[pts.length - 1].range || [sel.lo, sel.hi]) : [sel.lo, sel.hi];
  const opts = CHART_GROUPS.map(g => {
    const gi = all.filter(i => i.group === g);
    return gi.length ? `<optgroup label="${g}">${gi.map(i => `<option value="${esc(i.key)}" ${i === sel ? 'selected' : ''}>${esc(i.abbr)} ${esc(i.name !== i.abbr ? i.name : '')}</option>`).join('')}</optgroup>` : '';
  }).join('');
  const descPts = [...pts].reverse();
  return {
    html: segH + `<select id="item" aria-label="選擇項目">${opts}</select>` + rangeH + `
      <div class="card">
        <div class="row-between" style="align-items:flex-start"><h3>${esc(sel.abbr)} ${sel.name !== sel.abbr ? esc(sel.name) : ''}${sel.unit ? `（${esc(sel.unit)}）` : ''}
          ${rangeTxt(lastRange) ? `<br><span class="small" style="font-weight:400;-webkit-text-stroke-width:0">參考範圍 ${rangeTxt(lastRange)}</span>` : ''}</h3>
</div>   <!-- v511 使用者要求：分析不放衛教說明，拿掉「ⓘ 說明」 -->
        <div class="chart-wrap" id="chart"></div>${A.html}
        <div class="muted small" style="margin-top:6px">淺藍＝參考範圍，紅點＝偏高，深藍點＝偏低</div>
        ${saveChartBtn('chartsave')}
      </div>
      ${pts.length ? `<div class="stats">
        <div><span class="muted">最新</span><b>${esc(pts[pts.length - 1].raw)}</b></div>
        <div><span class="muted">最高</span><b>${fmtNum(Math.max(...nums))}</b></div>
        <div><span class="muted">最低</span><b>${fmtNum(Math.min(...nums))}</b></div>
        <div><span class="muted">超出範圍</span><b>${outN} / ${pts.length}</b></div></div>` : ''}
      <div class="card"><table class="rtable">
        <tr><th>日期</th><th class="ra">數值</th><th class="ra">比上次</th><th class="ra">狀態</th></tr>
        ${descPts.map((p, k) => {
          const f = flagOf(p.raw, p.range || [sel.lo, sel.hi]), prev = descPts[k + 1];
          return `<tr><td class="nowrap">${fmtDate(p.date)}</td><td class="v ${f ? 'flag-' + f : ''}">${esc(p.raw)}</td>
            <td class="d">${prev ? deltaTxt(p.num - prev.num) : ''}</td><td class="r ${f ? 'flag-' + f : ''}">${statusTxt(p.raw, p.range || [sel.lo, sel.hi])}</td></tr>`;
        }).join('')}
      </table></div>`,
    after() {
      const draw = () => drawCompare($('#chart'), [{ item: sel, pts }], evs, { from, to, marks: A.marks() });
      draw(); A.wire($('#chart'), draw);
      $('#chartsave').onclick = ev => saveChartPNG($('#chart'), { title: `${sel.abbr}${sel.name !== sel.abbr ? ' ' + sel.name : ''}${sel.unit ? `（${sel.unit}）` : ''}`, sub: [ctx.cat.name, rangeTxt(lastRange) ? '參考範圍 ' + rangeTxt(lastRange) : '', '製圖 ' + fmtDate(today())].filter(Boolean).join(' · '), legend: A.legend(), file: sel.abbr }, ev.currentTarget);
      $('#item').onchange = e => navReplace(catURL(id, { tab: 'charts', ...keep, mode, item: e.target.value }));
    },
  };
}

/* ---------- 日曆 ---------- */
// v325 日曆格子的分類（只用圓點，圖例只有這幾個）
const evCalG = e => isAbnEvent(e) ? 'abn' : evGroup(e.type) === 'med' ? 'med' : 'daily';
// v403 圖例用一樣長的短名稱 s（格子對齊），完整說明 label 留給設定頁
const CAL_GROUPS = [{ k: 'abn', label: '異常', s: '異常紀錄' }, { k: 'med', label: '看診（看診紀錄、檢查報告）', s: '看診紀錄' }, { k: 'plan', label: '預定（血檢、疫苗、點藥、定期事項）', s: '預定提醒' }, { k: 'daily', label: '日常紀錄', s: '日常紀錄' }, { k: 'item', label: '庫存增減', s: '庫存增減' }];
async function tabCalendar(ctx, q) {
  const id = ctx.cat.id, t = today();
  // v244 All：ctx.all＝所有貓咪，紀錄與預定都列出，每筆標出是哪隻貓
  const allCats = ctx.all || null, catById = Object.fromEntries((allCats || []).map(c => [c.id, c]));
  // v434 貓咪標籤接在名稱後面同一行（和文件、定期事項一樣），名稱太長以「…」截斷
  const tagIn = (html, tag) => html.replace(/<b>([\s\S]*?)<\/b>/, (m, x) => `<div class="vttl"><b>${x}</b>${tag}</div>`);
  const chipFor = cid => allCats ? `<span class="ctag">${avatarHTML(catById[cid], 18)}${esc(catById[cid]?.name || '')}</span>` : '';
  const withChip = (html, cid, ev) => ev?.shared ? tagIn(html, '<span class="ctag sh">共用</span>') : allCats ? tagIn(html, chipFor(cid)) : html;
  const sel = q.get('day') || t;
  const month = q.get('month') || sel.slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const cc = typeof PREFS !== 'undefined' ? PREFS.calCfg : { weekStart: 0, mark: 'dot', show: CAL_GROUPS.map(g => g.k), month: true, legend: true };
  const ws = cc.weekStart === 1 ? 1 : 0, showG = k => cc.show.includes(k);
  const startDow = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() - ws + 7) % 7;
  const nDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const prevM = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const nextM = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  // 建議血檢日：All 時每隻貓各算一次
  const dueBy = {};
  (allCats || [ctx.cat]).forEach(c => { const d = nextDue(allCats ? { cat: c, reports: ctx.reports.filter(r => r.catId === c.id) } : ctx); if (d) (dueBy[d] ||= []).push(c); });
  // v339 定期健康檢查、自訂提醒（過期的也列在今天）
  const ckBy = {}, remBy = {};
  const putD = (by, d, x) => { (by[d] ||= []).push(x); if (d < t) (by[t] ||= []).push(x); };
  (allCats || [ctx.cat]).forEach(c => { const d = checkupDue(c, ctx.events); if (d) putD(ckBy, d, c); remsOf(c).forEach(r => putD(remBy, r.date, { c, r })); });
  const byDay = {};
  const add = (d, k, v) => { (byDay[d] ||= { r: [], e: [] })[k].push(v); };
  ctx.reports.forEach(r => add(r.date, 'r', r));
  ctx.events.forEach(e => add(e.date, 'e', e));
  const vx = vaxDue(ctx.events), vxBy = {};
  // v213 已過期的預定也列在今天，不會藏在過去的日期
  const putDue = (by, d, x) => { (by[d] ||= []).push(x); if (d < t) (by[t] ||= []).push(x); };
  vx.forEach(x => putDue(vxBy, x.date, x));
  const vdBy = {};   // v621 看診填的「下次回診」原本只有貓咪頁有，日曆漏掉
  visitDue(ctx.events).forEach(x => putDue(vdBy, x.date, x));
  // 定期事項的下次日期（v209），和疫苗／驅蟲一樣標鈴鐺、可以按已完成
  const allSup = await dbAll('supplies');
  const cares = allSup.filter(s => isCare(s) && nextCycle(s) && (allCats || careFor(s, id))), careBy = {};
  cares.forEach(s => putDue(careBy, nextCycle(s), s));
  // v217 物品的增減（用掉、開封、補貨、定期事項用掉、改數量）：適用這隻貓或共用的物品
  const mvBy = {};
  allSup.filter(s => !isCare(s) && (allCats || careFor(s, id))).forEach(s => (s.moves || []).filter(m => m.kind !== 'add' && !(m.kind === 'adjust' && !m.qty)).forEach(m => (mvBy[m.date] ||= []).push({ s, m })));
  let cells = '';
  for (let i = 0; i < startDow; i++) cells += '<span></span>';
  for (let d = 1; d <= nDays; d++) {
    const ds = `${month}-${String(d).padStart(2, '0')}`, x = byDay[ds];
    // v325 格子裡改成分類圓點：異常、醫療（看診、報告）、預定（血檢、疫苗、點藥、定期事項）、日常、物品
    const g = new Set();
    x?.r.forEach(r => { g.add('med'); if (abnormalKeys(r).length) g.add('abn'); });
    x?.e.forEach(e => g.add(isAbnEvent(e) ? 'abn' : evGroup(e.type) === 'med' ? 'med' : 'daily'));
    if (dueBy[ds] || vdBy[ds] || vxBy[ds] || careBy[ds] || ckBy[ds] || remBy[ds]) g.add('plan');
    if (mvBy[ds]) g.add('item');
    const dots = CAL_GROUPS.filter(c => g.has(c.k) && showG(c.k));
    // v330 標記方式：圖示（最多 3 個，只列顯示中的分類）
    const icons = [];
    if (cc.mark === 'icon') {
      x?.r.forEach(r => { if (showG('med') || (showG('abn') && abnormalKeys(r).length)) icons.push(repKind(r).icon); });
      x?.e.forEach(e => { if (showG(evCalG(e))) icons.push(evIcon(e)); });
      if (showG('plan') && dueBy[ds]) icons.push('clock');
      if (showG('plan') && (vxBy[ds] || careBy[ds] || remBy[ds])) icons.push('bell');
      if (showG('plan') && vdBy[ds]) icons.push('hospital');
      if (showG('plan') && ckBy[ds]) icons.push('stetho');
      if (showG('item') && mvBy[ds]) icons.push('parcel');
    }
    const inr = ctx.events.some(e => e.isRange && e.date < ds && ds <= (e.endDate || t));
    cells += `<a class="day ${ds === sel ? 'sel' : ''} ${ds === t ? 'today' : ''} ${inr ? 'inr' : ''}" href="${catURL(id, { tab: 'calendar', month, day: ds })}">
      <span class="dn">${d}</span><span class="dic ${cc.mark === 'icon' ? 'icm' : ''}">${cc.mark === 'icon' ? [...new Set(icons)].slice(0, 3).map(n => icOf(n)).join('') : dots.map(c => `<i class="cd d-${c.k}"></i>`).join('')}</span></a>`;
  }
  const desc = [...ctx.reports].reverse();
  const calHere = catURL(id, { tab: 'calendar', month, day: sel });
  // v527 當天列表改成函式，本月事件也用同一套（點了直接到那份報告／紀錄、預定一樣有「已完成」）
  // mon＝本月事件：期間紀錄只在開始那天（或這個月 1 號）列一次；已過期的預定（另外也放在今天）在本月只列在今天，不重複
  const dayRows = (sel, mon = false) => {
    const dx = byDay[sel] || { r: [], e: [] };
    const pl = by => !showG('plan') || (mon && sel < t && month === t.slice(0, 7)) ? [] : by[sel] || [];
    return dx.r.filter(r => showG('med') || (showG('abn') && abnormalKeys(r).length)).map(r => `<a class="evrow" href="${allCats ? `#/report/${r.id}?from=${encodeURIComponent(calHere)}` : catURL(id, { tab: 'reports', view: 'paged', i: desc.indexOf(r), from: calHere })}"><span class="evi">${icOf(repKind(r).icon)}</span>
      <div><div class="vttl"><b>${esc(repTitle(r))}</b>${chipFor(r.catId)}</div><div class="muted">${[esc(clinicOf(r)), reportSummary(r).txt].filter(Boolean).join(' · ')}</div></div></a>`).join('')
    + ctx.events.filter(e => (mon ? e.date === sel || (e.isRange && e.date < sel && sel === `${month}-01` && sel <= (e.endDate || t)) : e.date === sel || (e.isRange && e.date <= sel && sel <= (e.endDate || t))) && showG(evCalG(e)))
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''))
      .map(e => withChip(e.isRange && e.date !== sel ? eventRow(e).replace('</b>', `</b> <span class="badge muted">第 ${daysBetween(e.date, sel) + 1} 天</span>`) : eventRow(e, { day: 1 }), e.catId, e)).join('')
    + (showG('plan') ? dueBy[sel] || [] : []).map(c => `<div class="evrow"><span class="evi">${ic('clock')}</span><div><div class="vttl"><b>建議血檢日</b>${chipFor(c.id)}</div><div class="muted">依每 ${c.recheckMonths} 個月計算</div></div></div>`).join('')
    + pl(vdBy).map(x => `<div class="evrow"><span class="evi">${ic('hospital')}</span><div style="flex:1"><div class="vttl"><b>預定：${esc(x.label)}</b>${chipFor(x.e.catId)}</div>
        <div class="muted">${[esc(visitName(x.e)), vaxDueTxt(x.date)].filter(Boolean).join(' · ')}</div></div><a class="btn ${daysBetween(t, sel) <= 3 ? 'primary' : 'tint'} sm" href="${visitDoneURL(x.e)}">已完成</a></div>`).join('')
    + pl(ckBy).map(c => `<div class="evrow"><span class="evi">${ic('stetho')}</span><div style="flex:1"><div class="vttl"><b>預定：定期健康檢查</b>${chipFor(c.id)}</div>
        <div class="muted">${checkupTxt(c.checkupMonths)} · ${vaxDueTxt(checkupDue(c, ctx.events))}</div></div><a class="btn ${daysBetween(t, sel) <= 3 ? 'primary' : 'tint'} sm" href="${checkupURL(c.id)}">已完成</a></div>`).join('')
    + pl(remBy).map(({ c, r }) => `<div class="evrow"><span class="evi">${ic('bell')}</span><div style="flex:1"><div class="vttl"><b>預定：${esc(r.name)}</b>${chipFor(c.id)}</div>
        <div class="muted">自訂提醒 · ${vaxDueTxt(r.date)}</div></div><button type="button" class="btn ${daysBetween(t, sel) <= 3 ? 'primary' : 'tint'} sm" data-remdone="${c.id}|${r.id}">已完成</button></div>`).join('')
    + pl(vxBy).map(x => `<div class="evrow"><span class="evi">${ic('bell')}</span><div style="flex:1"><div class="vttl"><b>預定：${esc(x.label)}</b>${chipFor(x.e.catId)}</div>
        <div class="muted">${vaxDueTxt(x.date)}</div></div><a class="btn ${x.date <= t ? 'primary' : 'tint'} sm" href="${vaxDoneURL(x.e.catId || id, x.e)}">已完成</a></div>`).join('')
    + pl(careBy).map(s => `<div class="evrow"><span class="evi">${icOf(s.icon || 'cycle')}</span><div style="flex:1"><div class="vttl"><b>預定：${esc(s.name)}</b>${!allCats ? '' : !(s.catIds || []).length || s.catIds.length >= allCats.length ? '<span class="ctag sh">共用</span>' : s.catIds.map(chipFor).join('')}</div>
        <div class="muted">定期事項 · ${vaxDueTxt(nextCycle(s))}</div></div><button type="button" class="btn ${daysBetween(t, sel) <= 3 ? 'primary' : 'tint'} sm" data-caredone="${s.id}">已完成</button></div>`).join('')
    + (showG('item') ? mvBy[sel] || [] : []).sort((a, b) => (a.m.time || '').localeCompare(b.m.time || '')).map(({ s, m }) => `<button type="button" class="evrow mvrow" data-mv="${s.id}|${m.id}"><span class="evi">${icOf(supplyCat(s.cat).icon)}</span>
        <div style="flex:1"><b>${esc(supName(s))}</b><div class="muted">${esc(moveTxt(m, s.unit || supplyCat(s.cat).unit))}${m.time && m.date === today() ? ' · ' + m.time : ''}</div></div>${ic('chevr', 'ic-s chevr')}</button>`).join('');
  };
  const dx = byDay[sel] || { r: [], e: [] };
  const dayList = dayRows(sel);
  const monthEvents = !cc.month ? [] : ctx.events.filter(e => showG(evCalG(e))).filter(e => e.date.startsWith(month) || (e.isRange && e.date <= `${month}-31` && (e.endDate || t) >= `${month}-01`));
  // v528 本月事件＝這個月日曆上所有圓點的內容，依日期分段，每一列和點那一天看到的完全一樣
  // （報告直接打開那份報告、紀錄打開紀錄、預定有「已完成」）；圖例放在日曆正下方
  const monthAll = monthEvents.map(e => ({ d: e.date, h: withChip(eventRowMini(e), e.catId, e) }));
  const pv4 = cc.month;
  let monthHTML = '', monthN = monthAll.length;
  if (pv4) {
    monthN = 0;
    for (let d = 1; d <= nDays; d++) {
      const ds = `${month}-${String(d).padStart(2, '0')}`, h = dayRows(ds, true);
      if (!h) continue;
      monthN += (h.match(/class="evrow/g) || []).length;
      monthHTML += `<div class="mdsep${ds === t ? ' today' : ''}">${fmtMD(ds)}（${ds === t ? '今天' : '日一二三四五六'[new Date(ds + 'T00:00').getDay()]}）</div>${h}`;
    }
  }
  const legend = !cc.legend || cc.mark === 'icon' ? '' : CAL_GROUPS.filter(c => showG(c.k) && (c.k !== 'item' || Object.keys(mvBy).some(d => d.startsWith(month))))
    .map(c => `<span class="lg"><i class="cd d-${c.k}"></i>${c.s}</span>`).join('')
    + (monthEvents.some(e => e.isRange) ? '<span class="lg">▁ 期間進行中</span>' : '');
  // v460 編輯模式（右上角齒輪）：在日曆畫面本身插入設定區塊，改了馬上看到實際樣子；底部取消｜儲存
  const edit = q.get('edit') === '1';
  const seg = (k, list, cur) => `<div class="seg segc themeseg">${list.map(([v, l]) => `<button type="button" data-ck="${k}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const sw = (id, on) => `<label class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span></span></label>`;
  const blk = (icon, title, rows, dis) => `<div class="cedit${dis ? ' dis' : ''}"><div class="cehd">${ic(icon, 'ic-s')}${title}</div>${rows}</div>`;
  const row = (lbl, ctl, cls = '') => `<div class="lgrow ${cls}"><span>${lbl}</span>${ctl}</div>`;
  const edGrid = !edit ? '' : blk('calendar', '日曆格子',
    row('每週開始', seg('weekStart', [[0, '週日'], [1, '週一']], ws))
    + row('格子標記', seg('mark', [['dot', '圓點'], ['icon', '圖示']], cc.mark === 'icon' ? 'icon' : 'dot'))
    + row('顯示', `<div class="cchips">${CAL_GROUPS.map(g => `<button type="button" class="cchip ${showG(g.k) ? 'on' : ''}" data-cg="${g.k}"><i class="cd d-${g.k}"></i>${g.s}</button>`).join('')}</div>`, 'top'));
  const edMonth = !edit ? '' : blk('list', '本月事件', row('顯示列表', sw('ceMonth', cc.month)));
  const edLegend = !edit ? '' : blk('shapes', '圖例',
    row('顯示圖例', sw('ceLegend', cc.legend), 'keep')
    + row('每排', seg('lgCols', [[3, '3 個'], [4, '4 個']], cc.lgCols === 3 ? 3 : 4))
    + row('排法', seg('lgStyle', [['center4', '置中'], ['grid4', '向左對齊']], cc.lgStyle === 'center4' ? 'center4' : 'grid4'))
    + row('左右寬度', `<div class="lgslide"><span>窄</span><input type="range" id="ceGap" min="0" max="16" step="1" value="${30 - (typeof lgGapOf === 'function' ? lgGapOf(cc) : 14)}" aria-label="圖例左右寬度"><span>寬</span></div>`),
    !cc.legend || cc.mark === 'icon');
  return {
    edit,
    html: `${edGrid}<div class="card cal">
        <div class="row-between calhead">
          <a class="btn" href="${catURL(id, { tab: 'calendar', month: prevM, day: sel })}" aria-label="上個月">‹</a>
          <button type="button" class="calpick" id="calpick" aria-label="選擇年份與月份">${y}年${m}月${ic('chev', 'ic-s')}</button>
          <a class="btn" href="${catURL(id, { tab: 'calendar', month: nextM, day: sel })}" aria-label="下個月">›</a>
        </div>
        <div class="grid7 dow">${[...['日', '一', '二', '三', '四', '五', '六'].slice(ws), ...['日', '一', '二', '三', '四', '五', '六'].slice(0, ws)].map(d => `<span>${d}</span>`).join('')}</div>
        <div class="grid7">${cells}</div>
        ${month !== t.slice(0, 7) ? `<div style="text-align:center;margin-top:8px"><a href="${catURL(id, { tab: 'calendar' })}">回到今天</a></div>` : ''}
      </div>
      ${`${edLegend}<div class="muted small callegend lg-${cc.lgStyle === 'center4' ? 'center4' : 'grid4'}" style="--lggap:${typeof lgGapOf === 'function' ? lgGapOf(cc) : 14}px;--lgcols:${cc.lgCols === 3 ? 3 : 4}">${legend}</div>`}
      <div class="logdate">${fmtDate(sel)}</div>
      ${dayList ? `<div class="card ovlist">${dayList}</div>` : '<div class="card ovline ovlist">這天沒有紀錄</div>'}
      ${edMonth}${cc.month ? `<div class="logdate">本月事件（${monthN}）</div>${monthN ? `<div class="card ovlist mlist">${monthHTML}</div>` : '<div class="card ovline ovlist">這個月沒有紀錄</div>'}` : ''}
      ${edit ? '<button type="button" class="ceReset" id="ceReset">恢復預設</button>' : ''}`,
    after() {
      lgCenter($('.callegend'));
      document.fonts?.ready?.then(() => lgCenter($('.callegend')));
      $('#calpick').onclick = () => openMonthPicker(ctx, y, m, mon => catURL(id, { tab: 'calendar', month: mon, day: sel }) + (edit ? '&edit=1' : ''));
      if (edit) wireCalEdit();
      $$('[data-caredone]').forEach(x => x.onclick = async () => { const s = await dbGet('supplies', x.dataset.caredone); if (s) openCareDone(s, () => route()); });
      // v217 日曆裡的體重直接開體重面板（改、刪都留在日曆），不跳到體重頁
      $$('#app a.evrow').forEach(a => {
        const h = a.getAttribute('href') || a.dataset.lkh || '', mm = h.match(/[?&]edit=([^&]+)/);
        if (mm && /(sec|tab)=weight/.test(h)) a.onclick = async e => { e.preventDefault(); const ev = await dbGet('events', decodeURIComponent(mm[1])); if (ev) openWeightSheet(ev.catId, ev, true); };
      });
      $$('[data-mv]').forEach(x => x.onclick = async () => {
        const [sid, mid] = x.dataset.mv.split('|'), s = await dbGet('supplies', sid), m = (s?.moves || []).find(z => z.id === mid);
        if (m) openMoveSheet(s, m, () => route());
      });
    },
  };
}

// 日曆直接選年份與月份（v88）：上方年份一排可左右滑，下方 12 個月；有紀錄的月份有小圓點
function openMonthPicker(ctx, y0, m0, urlOf) {
  const t = today(), ty = +t.slice(0, 4);
  const dates = [...ctx.reports.map(r => r.date), ...ctx.events.map(e => e.date), ctx.cat.birthday].filter(d => /^\d{4}-\d\d/.test(d || ''));
  const has = new Set(dates.map(d => d.slice(0, 7)));
  const lo = Math.min(y0, ty, ...dates.map(d => +d.slice(0, 4))), hi = Math.max(y0, ty + 1, ...dates.map(d => +d.slice(0, 4)));
  const years = []; for (let y = lo; y <= hi; y++) years.push(y);   // v218 小的年份在左、大的在右
  let yy = y0;
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  const months = () => Array.from({ length: 12 }, (_, i) => {
    const k = `${yy}-${String(i + 1).padStart(2, '0')}`;
    return `<button type="button" data-mon="${k}" class="${yy === y0 && i + 1 === m0 ? 'on' : ''} ${k === t.slice(0, 7) ? 'now' : ''}">${i + 1} 月${has.has(k) ? '<i></i>' : ''}</button>`;
  }).join('');
  const yrs = () => years.map(y => `<button type="button" data-yr="${y}" class="${y === yy ? 'on' : ''}">${y}</button>`).join('');
  ov.innerHTML = `<div class="sheet calsheet" role="dialog" aria-label="選擇年份與月份"><div class="grab"></div>
    <h2>選擇年份與月份</h2>
    <div class="yrs">${yrs()}</div>
    <div class="mgrid">${months()}</div>
    
    ${cbarHTML('回到本月', { ox: `type="button" data-mon="${t.slice(0, 7)}"` })}</div>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => { ov.classList.add('on'); $('.yrs .on', ov)?.scrollIntoView({ inline: 'center', block: 'nearest' }); });
  const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', e => {
    if (e.target === ov || e.target.closest('[data-a="cancel"]')) return close();
    const yb = e.target.closest('[data-yr]');
    if (yb) { yy = +yb.dataset.yr; $('.yrs', ov).innerHTML = yrs(); $('.mgrid', ov).innerHTML = months(); return; }
    const mb = e.target.closest('[data-mon]');
    if (mb) { close(); goReplace(urlOf(mb.dataset.mon)); }
  });
}

// v452 日曆圖例「置中」：最後一排沒排滿時（每排 3 個剩 2 個、每排 4 個剩 1 個），把那一排移到中間；第一排位置不變
function lgCenter(el) {
  if (!el) return;
  const items = [...el.querySelectorAll('.lg')];
  items.forEach(x => { x.style.transform = ''; });
  if (!el.classList.contains('lg-center4') || items.length < 2) return;
  const top = items[items.length - 1].offsetTop, row = items.filter(x => x.offsetTop === top);
  if (row.length === items.length) return;
  const cs = getComputedStyle(el), r = el.getBoundingClientRect();
  const mid = r.left + parseFloat(cs.paddingLeft) + (r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) / 2;
  const a = row[0].getBoundingClientRect().left, b = row[row.length - 1].getBoundingClientRect().right;
  const dx = mid - (a + b) / 2;
  row.forEach(x => { x.style.transform = `translateX(${dx}px)`; });
}
addEventListener('resize', () => $$('.callegend').forEach(lgCenter));

// v460 日曆的編輯模式（v463 改用共用的編輯模式 emDecorate：右上角設定按鈕、取消｜儲存、草稿）：這裡只接設定區塊的控制
function wireCalEdit() {
  const set = async patch => { await savePref('calCfg', patch); await emRerender(); };
  $$('[data-ck]').forEach(b => b.onclick = () => set({ [b.dataset.ck]: /^\d+$/.test(b.dataset.v) ? +b.dataset.v : b.dataset.v }));
  $$('[data-cg]').forEach(b => b.onclick = () => {
    const k = b.dataset.cg, on = PREFS.calCfg.show.includes(k), l = PREFS.calCfg.show.filter(x => x !== k);
    if (on && !l.length) return toast('至少要顯示一個分類');
    set({ show: on ? l : [...l, k] });
  });
  $('#ceMonth').onchange = e => set({ month: e.target.checked });
  $('#ceLegend').onchange = e => set({ legend: e.target.checked });
  const gap = $('#ceGap'), lg = $('.callegend');
  gap.oninput = () => { if (lg) { lg.style.setProperty('--lggap', (30 - gap.value) + 'px'); lgCenter(lg); } };
  gap.onchange = () => savePref('calCfg', { lgGap: 30 - gap.value });
  $('#ceReset').onclick = async () => { await resetPref('calCfg'); await emRerender(); };
}

// v606 時間區間膠囊列＋自訂日期列（血檢、體重共用；體重 v606 起也用這一套，使用者：體重分頁也改）
function rangeChipsHTML(range, urlOf) {
  const cus = rangeCustom(range);
  return `<div class="chips-nav scroll rngchips">${[['1m', '近 1 個月'], ['3m', '近 3 個月'], ['6m', '近半年'], ['1y', '近 1 年'], ['2y', '近 2 年'], ['3y', '近 3 年'], ['all', '全部'], ['c', '自訂']]
    .map(([k, l]) => `<a class="chipbtn ${k === range || (k === 'c' && cus) ? 'on' : ''}" href="${urlOf(k === 'c' ? (cus ? range : `c:${addMonths(today(), -6)}~${today()}`) : k)}">${l}</a>`).join('')}</div>`
    + (cus ? `<div class="drange rngcus"><input type="date" id="rngf" value="${esc(cus.from || '')}" aria-label="開始日期"><span>～</span><input type="date" id="rngt" value="${esc(cus.to || '')}" aria-label="結束日期"></div>` : '');
}
// v605 自訂區間的日期格：改了就換網址（三種模式共用）
document.addEventListener('change', e => {
  if (!e.target.matches?.('#rngf, #rngt')) return;
  const f = $('#rngf')?.value || '', t = $('#rngt')?.value || '';
  const [h, qs] = location.hash.split('?'), u = new URLSearchParams(qs || '');
  u.set('range', f && t && f > t ? `c:${t}~${f}` : `c:${f}~${t}`);
  navReplace(`${h}?${u}`);
});
// v605 時間區間的膠囊列：選到後面的（近 3 年、全部、自訂）時，捲到看得到選取的那一個
new MutationObserver(() => {
  const n = document.querySelector('.rngchips:not([data-sc])'); if (!n) return;
  n.dataset.sc = '1'; const on = n.querySelector('.on');
  if (on) n.scrollLeft = Math.max(0, on.offsetLeft - n.offsetLeft - (n.clientWidth - on.offsetWidth) / 2);
}).observe(document.body, { childList: true, subtree: true });
