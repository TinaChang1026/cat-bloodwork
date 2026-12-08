'use strict';
/* 導覽（v86）：底部五個選單 貓咪｜紀錄｜管理｜日曆｜設定
   紀錄 #/rec?sec=reports|visits|daily|charts|weight&cat=   （醫療：報告｜就醫；日常；分析：血檢｜體重）
   日曆 #/cal?cat=
   上方一排「All＋各隻貓」（v244 每頁都有）；網址沒指定貓咪時：日曆、全部紀錄預設 All，其他預設第一隻貓。
   報告、圖表、體重、日曆的畫面沿用 tabs.js／reports.js／weight.js 的 tabXxx（catURL 會把舊的 tab 參數轉到新網址）。 */

const CUR_KEY = 'catlab-cur', CUR1_KEY = 'catlab-cur1';
function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch { /* 私密瀏覽等情況不記也沒關係 */ } }
function lsDel(k) { try { localStorage.removeItem(k); } catch {} }
const OCR_RUN = 'catlab-ocr-run';   // v195 報告辨識中（App 被系統關掉時，下次打開表單會知道）
// 目前選的貓咪（v244）：網址有指定就用指定的；沒有（從底部選單進來）就用這頁的預設：日曆、全部紀錄＝All，其他＝第一隻貓
function curCatOf(cats, want, allowAll, def) {
  const ok = id => cats.some(c => c.id === id);
  let id = want === 'all' && allowAll && cats.length > 1 ? 'all' : ok(want) ? want : '';
  // v527 使用者同意（全方位檢查第 2 項）：網址沒有指定貓咪時（例如點下方「紀錄」「日曆」），用剛剛看的那一隻，不跳回第一隻
  if (!id && !want) { const c0 = lsGet(CUR_KEY), c1 = lsGet(CUR1_KEY); id = c0 === 'all' && allowAll && cats.length > 1 ? 'all' : ok(c0) ? c0 : ok(c1) ? c1 : ''; }
  if (!id) id = def === 'all' && allowAll && cats.length > 1 ? 'all' : cats[0]?.id || '';
  if (id) { lsSet(CUR_KEY, id); if (id !== 'all') lsSet(CUR1_KEY, id); }
  return id;
}
function rememberCat(id) { if (id) { lsSet(CUR_KEY, id); lsSet(CUR1_KEY, id); } }

function catStripHTML(cats, cur, hrefOf, allowAll) {
  if (!cats.length) return '';
  if (cats.length === 1 && !allowAll) return '';
  return `<nav class="catstrip gstrip" aria-label="切換貓咪">${allowAll && cats.length > 1 ? `<a href="${hrefOf('all')}" class="${cur === 'all' ? 'on' : ''}"><span class="avatar allcats" style="width:40px;height:40px">All</span><span>全部</span></a>` : ''}
    ${cats.map(o => `<a href="${hrefOf(o.id)}" class="${o.id === cur ? 'on' : ''}">${avatarHTML(o, 40)}<span>${esc(o.name)}</span></a>`).join('')}</nav>`;
}

/* ================= 紀錄 ================= */
// v150 全部紀錄（日常＋就醫＋檢查報告依時間）｜日常紀錄（快速紀錄的類型）｜醫療紀錄（檢查報告、就醫）｜分析
// v321 全部｜日常｜異常｜醫療｜分析（頁面已叫「紀錄」，分頁不再重複「紀錄」）；醫療再分 檢查報告｜看診｜疫苗｜處置
const REC_MAIN = [['all', '全部', 'all'], ['daily', '日常', 'daily'], ['abn', '異常', 'abn'], ['med', '看診', 'visits'], ['docs', '文件', 'docs'], ['ana', '分析', 'charts']];   // v344 加文件
const MED_SECS = ['reports', 'visits', 'vaccines', 'procs'];
const secMain = s => MED_SECS.includes(s) ? 'med' : s === 'daily' ? 'daily' : s === 'abn' ? 'abn' : s === 'all' ? 'all' : s === 'docs' ? 'docs' : 'ana';
function recURL(params) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v != null && v !== '') q.set(k, v); });
  return `#/rec?${q}`;
}
const subTabs = (opts, sec, cur) => `<nav class="tabs subtabs">${opts.map(([s, l]) => `<a href="${recURL({ sec: s, cat: cur })}" class="${s === sec ? 'on' : ''}">${l}</a>`).join('')}</nav>`;
async function viewRecords(q) {
  const cats = sortCats(await dbAll('cats'));
  if (!cats.length) return render(`<div class="empty"><div class="big">${ic('cat')}</div>還沒有貓咪<br><a class="btn primary" style="margin-top:12px" href="#/cat/new">＋ 新增貓咪</a></div>`, { title: '紀錄' });
  const sec0 = ['all', 'daily', 'abn', ...MED_SECS, 'docs', 'charts', 'weight'].includes(q.get('sec')) ? q.get('sec') : 'all', sec = sec0 === 'vaccines' || sec0 === 'procs' ? 'visits' : sec0;
  const allowAll = true;   // v244 每一頁上方都是 All＋各隻貓
  // 網址沒指定貓咪（從底部選單進來）時：全部＝All，其他＝第一隻貓；在頁面裡換分頁會帶著目前的貓（v437）
  const cur = curCatOf(cats, q.get('cat'), allowAll, sec === 'all' ? 'all' : '');
  const main = secMain(sec);
  // v437 換貓時保留這頁的篩選（類型、日期、圖表項目與期間）
  // v464 換主分頁：手動選了某一隻貓就一直帶著那隻貓；選 All（或沒選）就回到各分頁的預設（全部＝All、其他＝第一隻貓）。離開紀錄後從底部選單進來＝預設
  const keepQ = {}; ['type', 'range', 'from', 'to', 'mode', 'item', 'items', 'ev', 'abn', 'mi', 'abk'].forEach(k => { if (q.get(k)) keepQ[k] = q.get(k); });
  const head = catStripHTML(cats, cur, id => recURL({ sec, ...keepQ, cat: id }), allowAll)
    + `<nav class="mtabs">${REC_MAIN.map(([k, l, s]) => `<a href="${recURL({ sec: s, cat: q.get('cat') && q.get('cat') !== 'all' && cur !== 'all' ? cur : '' })}" class="${main === k ? 'on' : ''}">${l}</a>`).join('')}</nav>`
    + (main === 'ana' ? subTabs([['charts', '血檢'], ['weight', '體重']], sec, q.get('cat') ? cur : '') : '');
  if (sec === 'daily' || sec === 'all' || sec === 'abn') return viewLog(q, { head, cat: cur === 'all' ? '' : cur, base: { sec, cat: cur }, mode: sec });
  // v546 使用者選 A：看診紀錄和檢查報告合併成一個列表（報告掛在看診底下）；舊網址 sec=reports 的列表也到這裡，報告詳情、歷次比較（view=）照舊
  if (sec === 'visits' || sec === 'vaccines' || sec === 'procs' || (sec === 'reports' && !q.get('view'))) return viewVisits(cats, cur, head, 'visits');
  if (sec === 'docs') return viewDocs(cats, cur, head);   // v323 疫苗、處置併入看診
  if (cur === 'all') return viewRecAll(cats, sec, q, head);
  const ctx = await loadCat(cur);
  if (!ctx) return goReplace('#/');
  const fn = { reports: tabReports, charts: tabCharts, weight: tabWeight }[sec];
  const body = await fn(ctx, q);
  const fab = `<a class="fab" href="#/report/new?cat=${cur}">＋ 新增檢查報告</a>`;
  const from = /^#\/(search|cal|cat\/|rec\?sec=(all|daily|visits|reports|abn|vaccines|procs|docs)|event\/)/.test(q.get('from') || '') ? q.get('from') : '';   // 從日曆、總覽等打開時可以返回
  // 報告詳情、歷次比較是次頁面：不顯示貓咪列與分頁，左上角返回
  if (body.sub) render(body.html + (body.fab ?? fab), { title: body.sub.title, back: from || body.sub.back, action: body.sub.action });
  else render((emOn() ? '' : await draftBannerHTML(cur)) + head + body.html + (body.fab ?? fab), { title: '紀錄', em: !from, ...(from ? { back: from } : {}) });
  body.after?.();
}

/* ---------- 看診／疫苗／醫療處置（v321 醫療紀錄的三個子分頁共用這個列表） ---------- */
const MED_EV = ['visit'];
const MED_LIST = { visits: { t: 'visit', name: '看診紀錄', empty: '按右下角「＋ 新增看診紀錄」記下醫院與診斷；檢查報告在看診紀錄裡新增' },
};
// v528 看診紀錄的醫院與原因（篩選用）：舊資料醫院可能寫在標題前面（「成功動物醫院 門診」）
const visitClinicOf = e => e.type !== 'visit' ? String(e.clinic || '').trim() : String(e.clinic || '').trim() || (String(e.title || '').trim().match(/^(\S*?(醫院|診所|醫療中心))(\s|$)/) || [])[1] || '';
const visitReasonOf = e => {
  if (e.type === 'vaccine') return '疫苗';
  if (e.type === 'proc') return evType('proc').label;
  let t = String(e.title || '').trim(); const c = visitClinicOf(e);
  if (c && t.startsWith(c)) t = t.slice(c.length).trim();
  return VISIT_REASONS.includes(t) ? t : '其他';
};
async function viewVisits(cats, cur, head, sec = 'visits') {
  const M = MED_LIST[sec], ty = M.t;
  const byId = Object.fromEntries(cats.map(c => [c.id, c]));
  const [events, media] = await Promise.all([dbAll('events'), dbAll('photos')]);
  const mediaOf = {}; media.forEach(p => { (mediaOf[p.reportId] ||= []).push(p); });
  // v528 使用者要求類似功能統一：看診紀錄也有篩選（和檢查報告、日常紀錄同一種膠囊下拉，只列有資料的選項、只有一種就不顯示）
  //   使用者選 E 醫院＋F 看診原因：原因包含疫苗、醫療處置（原本的「類型」併進原因，避免四個膠囊擠不下）
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  const oldT = { vaccine: '疫苗', proc: evType('proc').label }[q.get('type')] || '';   // 舊網址 type=
  const reason = q.get('reason') || oldT, clinic = q.get('clinic') || '', range = q.get('range') || 'all', custom = range === 'custom';
  const dFrom = custom ? q.get('from') || '' : dateSince(range), dTo = custom ? q.get('to') || '' : '';
  const url = ch => '#/rec?' + new URLSearchParams(Object.entries({ sec: q.get('sec') || sec, cat: q.get('cat') || '', reason, clinic, range, ...(custom ? { from: dFrom, to: dTo } : {}), ...ch }).filter(([k, v]) => v && !(k === 'range' && v === 'all'))).toString();
  const all = events.filter(e => (e.type === ty || (ty === 'visit' && ['vaccine', 'proc'].includes(e.type))) && byId[e.catId] && (cur === 'all' || e.catId === cur));
  // v546 檢查報告掛在看診底下：visitId 指到的看診；舊報告沒有 visitId 時照日期放到同一天的看診；都沒有的單獨列出
  const reps = (await dbAll('reports')).filter(r => r.kind !== 'doc' && r.date && byId[r.catId] && (cur === 'all' || r.catId === cur));
  const visitsAll = all.filter(e => e.type === 'visit').sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const repsOf = {}, solo = [];
  reps.forEach(r => {
    const v = r.visitId ? visitsAll.find(e => e.id === r.visitId) : visitsAll.find(e => e.catId === r.catId && e.date === r.date);
    if (v) (repsOf[v.id] ||= []).push(r); else solo.push(r);
  });
  Object.values(repsOf).forEach(a => a.sort((x, y) => (x.createdAt || '').localeCompare(y.createdAt || '')));
  const inDate = d => (!dFrom || d >= dFrom) && (!dTo || d <= dTo);
  const list = [...all.filter(e => (!reason || visitReasonOf(e) === reason) && (!clinic || visitClinicOf(e) === clinic) && inDate(e.date)),
    ...solo.filter(r => !reason && (!clinic || String(r.clinic || '').trim() === clinic) && inDate(r.date)).map(r => ({ rep: r, date: r.date, time: '' }))]
    .sort((a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || ''));
  const total = all.length + solo.length;
  const self = location.hash;
  const repMeta = (r, withDate) => { const n = Object.keys(r.values || {}).length + (r.extras || []).length, np = (mediaOf[r.id] || []).length;
    return [withDate ? `${fmtMD(r.date)}（${'日一二三四五六'[new Date(r.date + 'T00:00').getDay()]}）` : '', withDate ? '沒有看診紀錄' : '', n ? `${n} 項檢驗` : '', np ? `${np} 個附件` : ''].filter(Boolean).join(' · '); };
  const repRow = (r, nested) => lrowHTML({ cls: nested ? 'vsub' : 'vsolo', data: `data-sdel="r:${esc(r.id)}"`, href: `#/report/${encodeURIComponent(r.id)}?from=${encodeURIComponent(self)}`, icon: icOf(repKind(r).icon),
    title: esc(repTitle(r)), chip: !nested && cur === 'all' ? ctagOf(byId[r.catId]) : '', sub: esc(repMeta(r, !nested)), end: badgeHTML(r) });
  let h = head, year = '';
  const rsHave = new Set(all.map(visitReasonOf)), clHave = [...new Set([...all.map(visitClinicOf), ...solo.map(r => String(r.clinic || '').trim())].filter(Boolean))].sort((x, y) => x.localeCompare(y, 'zh-Hant'));
  const rsList = [...VISIT_REASONS, evType('proc').label, '其他'].filter((r, i, arr) => arr.indexOf(r) === i);   // v531 使用者選的 F：一直列出全部原因
  if (clinic && !clHave.includes(clinic)) clHave.push(clinic);
  const pRs = fpill('', `<select id="fvr" aria-label="看診原因"><option value="">全部原因</option>${rsList.map(r => `<option value="${esc(r)}" ${r === reason ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>`);
  const pCl = clHave.length > 1 || clinic ? fpill('', `<select id="fcl" aria-label="醫院"><option value="">全部醫院</option>${clHave.map(c => `<option value="${esc(c)}" ${c === clinic ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`) : '';
  if (reps.length) {   // 主動提醒：可能重複、類型可能不對（原本在檢查報告列表上方）
    const nd = dupGroups(reps, dupReportWhy).length, nk = reps.filter(r => kindMismatch(r)).length;
    if (nd || nk) h += `<a class="note warnnote rdupnote" href="#/dups">${ic('alert', 'ic-s')}<span>${[nd && `有 ${nd} 組報告可能重複`, nk && `${nk} 份報告的類型可能不對`].filter(Boolean).join('、')}，點這裡查看與整理</span><span class="chev">›</span></a>`;
  }
  if (total) h += `<div class="filters supfilt rfpills">${pRs + pCl}
      ${fpill('', `<select id="fr" aria-label="日期">${dateOptsHTML(range)}</select>`).replace('class="fpill', 'class="fpill fright')}</div>
    ${custom ? `<div class="drange"><input type="date" id="fd1" value="${dFrom}" max="${dTo || ''}" aria-label="開始日期"><span>～</span><input type="date" id="fd2" value="${dTo}" min="${dFrom || ''}" aria-label="結束日期"></div>` : ''}`;
  if (total && !list.length) h += `<div class="empty"><div class="big">${icOf(evType(ty).icon)}</div>沒有符合的紀錄<br><a class="btn sm tint" style="margin-top:12px" href="${url({ reason: '', clinic: '', range: 'all', from: '', to: '' })}">顯示全部</a></div>`;
  else if (!list.length) h += `<div class="empty"><div class="big">${icOf(evType(ty).icon)}</div>還沒有紀錄</div>`;
  const cmp = cur !== 'all' && reps.filter(hasData).length > 1 ? `<a class="lgcmp" href="${catURL(cur, { tab: 'reports', view: 'all' })}">${ic('table', 'ic-s')}歷次比較 ›</a>` : '';
  for (const e of list) {
    const y = e.date.slice(0, 4);
    if (y !== year) { h += `${year ? '</div>' : ''}<div class="logdate"><span>${y} 年</span>${year ? '' : cmp}</div><div class="card listgrp">`; year = y; }
    if (e.rep) { h += repRow(e.rep, false); continue; }
    const c = byId[e.catId], first = e.type === 'visit' ? visitSummary(e) : e.type === 'vaccine' ? [e.vaxItem && e.title ? e.title : '', e.nextDate ? `下次 ${fmtDate(e.nextDate)}` : ''].filter(Boolean).join(' · ') : [e.title ? e.kind : '', e.note].filter(Boolean).join(' · ');
    // v458 和其他紀錄列表同一種列：日期放在第二行開頭（12月2日（三）· 摘要），不再有左邊日期欄與 ›
    const nm = (e.type === 'visit' ? visitName(e) : isVaxType(e.type) && e.vaxItem ? vaxLabel(e) : e.title || e.kind) || evType(e.type).label;
    h += lrowHTML({ href: `#/event/${e.id}`, data: `data-sdel="e:${esc(e.id)}"`, icon: evIconHTML(e), title: esc(e.type !== 'visit' ? `${evType(e.type).label}：${nm}` : nm),
      chip: cur === 'all' ? ctagOf(c) : '', sub: esc([`${fmtMD(e.date)}（${'日一二三四五六'[new Date(e.date + 'T00:00').getDay()]}）`, first].filter(Boolean).join(' · ')),
      end: listThumb(mediaOf[e.id]) });
    (repsOf[e.id] || []).forEach(r => { h += repRow(r, true); });
  }
  if (list.length) h += '</div>';
  h += `<a class="fab" href="#" id="addvisit">＋ 新增${M.name}</a>`;
  render(h, { title: '紀錄', em: true });
  $$('.rfpills select').forEach(sel => { const l = sel.closest('.fpill'); l.querySelector('span').textContent = sel.selectedOptions[0]?.text || ''; l.classList.toggle('on', sel.id === 'fr' ? sel.value !== 'all' : !!sel.value); });
  if ($('#fvr')) $('#fvr').onchange = ev => navReplace(url({ reason: ev.target.value }));
  if ($('#fcl')) $('#fcl').onchange = ev => navReplace(url({ clinic: ev.target.value }));
  if ($('#fr')) $('#fr').onchange = ev => navReplace(url(ev.target.value === 'custom' ? { range: 'custom', from: dFrom || addDays(today(), -29), to: dTo || today() } : { range: ev.target.value, from: '', to: '' }));
  if ($('#fd1')) { $('#fd1').onchange = ev => navReplace(url({ from: ev.target.value })); $('#fd2').onchange = ev => navReplace(url({ to: ev.target.value })); }
  $('#addvisit').onclick = async ev => {
    ev.preventDefault();
    let id = cur;
    if (cur === 'all') {
      if (ty !== 'visit') return openLogSheet({ type: ty });   // 面板裡可以選貓咪
      id = cats.length === 1 ? cats[0].id : await askChoice('新增看診紀錄', '是哪一隻貓咪看診？', cats.map(c => ({ k: c.id, label: c.name })));
      if (!id) return;
    }
    if (ty !== 'visit') return openLogSheet({ catId: id, type: ty });
    location.hash = `#/event/new?cat=${id}&type=visit`;
  };
}

/* ================= 日曆 ================= */
async function viewCalendarPage(q) {
  const cats = sortCats(await dbAll('cats'));
  if (!cats.length) return render(`<div class="empty"><div class="big">${ic('calendar')}</div>還沒有貓咪</div>`, { title: '日曆' });
  const cur = curCatOf(cats, q.get('cat'), true, 'all');
  const keep = k => q.get(k) || '';
  const head = catStripHTML(cats, cur, id => catURL(id, { tab: 'calendar', month: keep('month'), day: keep('day') }), true);
  let ctx;
  if (cur === 'all') {   // v244 所有貓咪一起看
    const ids = new Set(cats.map(c => c.id));
    const [reports, events] = await Promise.all([dbAll('reports'), dbAll('events')]);
    ctx = { cat: { id: 'all', name: '全部' }, all: cats,
      reports: reports.filter(r => ids.has(r.catId) && r.date && r.kind !== 'doc').sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || '').localeCompare(b.createdAt || '')),
      events: events.filter(e => ids.has(e.catId) && e.date).sort((a, b) => a.date.localeCompare(b.date)) };
  } else ctx = await loadCat(cur);
  if (!ctx) return goReplace('#/');
  const body = await tabCalendar(ctx, q);
  const fab = `<a class="fab" href="#" data-logadd="diet" data-cat="${cur === 'all' ? '' : cur}" data-date="${q.get('day') || today()}">＋ 新增紀錄</a>`;
  // v460 右上角齒輪＝日曆的編輯模式（在日曆畫面插入設定，底部取消｜儲存）
  render(head + body.html + (body.edit ? '' : body.fab ?? fab), { title: '日曆', em: true });   // v463 右上角設定按鈕＝編輯模式（共用 emDecorate）
  body.after?.();
}

/* ---------- v244 紀錄的「All」：檢查報告、血檢、體重 ---------- */
// v434 名稱後面的貓咪標籤（和定期事項、文件一樣）
const ctagOf = c => c ? `<span class="ctag">${avatarHTML(c, 18)}${esc(c.name)}</span>` : '';
const catChipOf = c => c ? `<span class="catchip">${avatarHTML(c, 20)}${esc(c.name)}</span>` : '';
async function viewRecAll(cats, sec, q, head) {
  const byId = Object.fromEntries(cats.map(c => [c.id, c]));
  const pickCat = async title => cats.length === 1 ? cats[0].id : askChoice(title, '是哪一隻貓咪？', cats.map(c => ({ k: c.id, label: c.name })));
  let h = head, after = null;
  if (sec === 'reports') {
    const reps = (await dbAll('reports')).filter(r => byId[r.catId] && r.date && r.kind !== 'doc').sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || ''));
    if (!reps.length) h += `<div class="empty">還沒有紀錄</div>`;
    else {
      const from = encodeURIComponent(location.hash);
      let year = '';
      // v528 全部貓咪也有和單隻貓一樣的篩選（類型｜結果｜日期，只列有資料的選項）
      const kinds = REPORT_KINDS.filter(k => reps.some(r => kindsOf(r).includes(k.k)));
      h += `<div class="rfilter"><div class="filters supfilt rfpills">${fpill('全部類型', `<select id="rk" aria-label="類型"><option value="">全部類型</option>${kinds.map(k => `<option value="${k.k}">${k.label}</option>`).join('')}</select>`)}${reps.some(r => abnormalKeys(r).length) ? fpill('全部結果', `<select id="rabn" aria-label="結果"><option value="">全部結果</option><option value="1">只看異常</option></select>`) : ''}${fpill('全部日期', `<select id="rdr" aria-label="日期">${dateOptsHTML('all')}</select>`).replace('class="fpill', 'class="fpill fright')}</div>
        <div class="drange" id="rdrange" hidden><input type="date" id="rd1" aria-label="開始日期"><span>～</span><input type="date" id="rd2" aria-label="結束日期"></div></div><div class="rlist">`;
      reps.forEach(r => {
        const y = r.date.slice(0, 4);
        if (y !== year) { if (year) h += '</div>'; year = y; h += `<div class="yearhead logdate" data-year="${y}"><span>${y} 年</span></div><div class="card listgrp" data-year="${y}">`; }
        const n = Object.keys(r.values || {}).length + (r.extras || []).length;
        h += `<div class="rrow" data-kind="${kindsOf(r).join(' ')}" data-year="${y}" data-abn="${abnormalKeys(r).length ? 1 : 0}" data-date="${r.date}">${lrowHTML({ href: `#/report/${r.id}?from=${from}`, icon: icOf(repKind(r).icon), title: esc(repTitle(r)), chip: ctagOf(byId[r.catId]),
          sub: [fmtMD(r.date), n ? `${n} 項檢驗` : '', clinicOf(r)].filter(Boolean).map(esc).join(' · '), end: badgeHTML(r) })}</div>`;
      });
      h += `</div></div><div class="empty" id="rnone" hidden style="padding:20px">沒有符合的紀錄</div>`;
    }
    h += `<a class="fab" href="#" id="alladd">＋ 新增檢查報告</a>`;
    after = () => {
      $('#alladd').onclick = async ev => { ev.preventDefault(); const id = await pickCat('新增檢查報告'); if (id) location.hash = `#/report/new?cat=${id}`; };
      if (!$('#rk')) return;
      let kind = '', abn = false, dFrom = '', dTo = '';
      const apply = () => {
        const shown = new Set();
        $$('.rlist .rrow').forEach(c => {
          const ok = (!kind || c.dataset.kind.split(' ').includes(kind)) && (!abn || c.dataset.abn === '1') && (!dFrom || c.dataset.date >= dFrom) && (!dTo || c.dataset.date <= dTo);
          c.hidden = !ok; if (ok) shown.add(c.dataset.year);
        });
        $$('.rlist .yearhead, .rlist .listgrp[data-year]').forEach(x => x.hidden = !shown.has(x.dataset.year));
        $('#rnone').hidden = shown.size > 0;
      };
      const pillSet = sel => { const l = sel.closest('.fpill'); l.querySelector('span').textContent = sel.selectedOptions[0]?.text || ''; l.classList.toggle('on', !!sel.value && sel.value !== 'all'); };
      $('#rk').onchange = e => { kind = e.target.value; pillSet(e.target); apply(); };
      if ($('#rabn')) $('#rabn').onchange = e => { abn = e.target.value === '1'; pillSet(e.target); apply(); };
      $('#rdr').onchange = e => {
        const v = e.target.value, cus = v === 'custom'; pillSet(e.target);
        $('#rdrange').hidden = !cus;
        if (cus) { dFrom = $('#rd1').value; dTo = $('#rd2').value; } else { dFrom = dateSince(v); dTo = ''; }
        apply();
      };
      const rdSet = () => { dFrom = $('#rd1').value; dTo = $('#rd2').value; $('#rd1').max = dTo; $('#rd2').min = dFrom; apply(); };
      $('#rd1').onchange = rdSet; $('#rd2').onchange = rdSet;
    };
  } else {
    const ctxs = (await Promise.all(cats.map(c => loadCat(c.id)))).filter(Boolean);
    if (sec === 'weight') {
      const u = await weightUnit(), U = W_UNITS[u];
      const item = { ...WEIGHT_ITEM, unit: U.label };
      const data = ctxs.map(ctx => ({ ctx, pts: weightSeries(ctx).map(e => ({ date: e.date, raw: wFmt(e.value, u), num: +wFmt(e.value, u), range: null })) }));
      h += data.map(({ ctx, pts }, i) => { const last = pts[pts.length - 1];
        return `<div class="card allana"><div class="row-between"><b>${catChipOf(ctx.cat)}</b>${last ? `<span class="muted small">${fmtDate(last.date)} · <b class="wnow">${last.raw} ${U.label}</b></span>` : ''}</div>
          ${pts.length ? `<div class="chart-wrap" id="allc${i}"></div>` : '<div class="muted small" style="padding:8px 0">還沒有紀錄</div>'}
          <a class="small" href="${catURL(ctx.cat.id, { tab: 'weight' })}">看${esc(ctx.cat.name)}的體重紀錄 ›</a></div>`; }).join('');
      h += `<button type="button" class="fab" id="alladd">＋ 記錄體重</button>`;
      after = () => { data.forEach(({ pts }, i) => { if (pts.length) drawChart($('#allc' + i), item, pts); }); $('#alladd').onclick = () => openWeightSheet(); };   // 全部貓咪時預設上次記錄的那隻（lastLogCat）
    } else {
      // 血檢：同一個項目，每隻貓一張圖
      const cnt = {};
      ctxs.forEach(ctx => ctx.items.forEach(it => { const n = seriesOf(ctx, it.key).length; if (n) cnt[it.key] = (cnt[it.key] || 0) + n; }));
      const items = (ctxs[0]?.items || []).filter(it => cnt[it.key]);
      if (!items.length) h += `<div class="empty">還沒有紀錄</div>`;
      else {
        const LK = 'catlab-chartitem-all';
        let key = q.get('item') || lsGet(LK);
        if (!cnt[key]) key = items.reduce((a, b) => (cnt[b.key] > cnt[a.key] ? b : a)).key;
        lsSet(LK, key);
        const it = items.find(x => x.key === key);
        h += `<div class="filters"><select id="allitem" aria-label="項目">${items.map(x => `<option value="${x.key}" ${x.key === key ? 'selected' : ''}>${esc(x.abbr)} ${esc(x.name)}</option>`).join('')}</select></div>`;
        const data = ctxs.map(ctx => ({ ctx, pts: seriesOf(ctx, key) }));
        h += data.map(({ ctx, pts }, i) => { const last = pts[pts.length - 1];
          return `<div class="card allana"><div class="row-between"><b>${catChipOf(ctx.cat)}</b>${last ? `<span class="muted small">${fmtDate(last.date)} · <b>${esc(last.raw)}${it.unit ? ' ' + esc(it.unit) : ''}</b></span>` : ''}</div>
            ${pts.length ? `<div class="chart-wrap" id="allc${i}"></div>` : '<div class="muted small" style="padding:8px 0">沒有這個項目的數值</div>'}
            <a class="small" href="${catURL(ctx.cat.id, { tab: 'charts', item: key })}">看${esc(ctx.cat.name)}的詳細圖表 ›</a></div>`; }).join('');
        after = () => {
          data.forEach(({ pts }, i) => { if (pts.length) drawChart($('#allc' + i), it, pts); });
          $('#allitem').onchange = ev => goReplace(recURL({ sec: 'charts', cat: 'all', item: ev.target.value }));
        };
      }
      h += `<a class="fab" href="#" id="alladd">＋ 新增檢查報告</a>`;
      const prev = after;
      after = () => { prev?.(); $('#alladd').onclick = async ev => { ev.preventDefault(); const id = await pickCat('新增檢查報告'); if (id) location.hash = `#/report/new?cat=${id}`; }; };
    }
  }
  render(h, { title: '紀錄', em: true });
  after?.();
}
