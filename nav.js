'use strict';
/* 導覽（v86）：底部五個選單 貓咪｜紀錄｜管理｜日曆｜設定
   紀錄 #/rec?sec=reports|visits|daily|charts|weight&cat=   （醫療：報告｜就醫；日常；分析：血檢｜體重）
   日曆 #/cal?cat=
   上方一排貓咪頭像切換，各頁同步（localStorage，讀不到就用第一隻）；「全部」只在就醫、日常、日曆。
   報告、圖表、體重、日曆的畫面沿用 tabs.js／reports.js／weight.js 的 tabXxx（catURL 會把舊的 tab 參數轉到新網址）。 */

const CUR_KEY = 'catlab-cur', CUR1_KEY = 'catlab-cur1';
function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch { /* 私密瀏覽等情況不記也沒關係 */ } }
// 目前選的貓咪：allowAll 時可以是 'all'；不允許時用最近一次選的單隻
function curCatOf(cats, want, allowAll) {
  const ok = id => cats.some(c => c.id === id);
  let id = want || lsGet(CUR_KEY);
  if (id === 'all' && !allowAll) id = lsGet(CUR1_KEY);
  if (id === 'all' ? !allowAll : !ok(id)) id = ok(lsGet(CUR1_KEY)) ? lsGet(CUR1_KEY) : cats[0]?.id || '';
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
const REC_MAIN = [['all', '全部紀錄', 'all'], ['daily', '日常紀錄', 'daily'], ['med', '醫療紀錄', 'reports'], ['ana', '分析', 'charts']];
const secMain = s => s === 'visits' || s === 'reports' ? 'med' : s === 'daily' ? 'daily' : s === 'all' ? 'all' : 'ana';
function recURL(params) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v != null && v !== '') q.set(k, v); });
  return `#/rec?${q}`;
}
const subTabs = (opts, sec, cur) => `<nav class="tabs subtabs">${opts.map(([s, l]) => `<a href="${recURL({ sec: s, cat: cur })}" class="${s === sec ? 'on' : ''}">${l}</a>`).join('')}</nav>`;
async function viewRecords(q) {
  const cats = sortCats(await dbAll('cats'));
  if (!cats.length) return render(`<div class="empty"><div class="big">${ic('cat')}</div>還沒有貓咪<br><a class="btn primary" style="margin-top:12px" href="#/cat/new">＋ 新增貓咪</a></div>`, { title: '紀錄' });
  const sec = ['all', 'reports', 'visits', 'daily', 'charts', 'weight'].includes(q.get('sec')) ? q.get('sec') : 'all';
  const allowAll = sec === 'visits' || sec === 'daily' || sec === 'all';
  const cur = curCatOf(cats, q.get('cat'), allowAll);
  const main = secMain(sec);
  const head = catStripHTML(cats, cur, id => recURL({ sec, cat: id }), allowAll)
    + `<nav class="mtabs">${REC_MAIN.map(([k, l, s]) => `<a href="${recURL({ sec: s, cat: cur })}" class="${main === k ? 'on' : ''}">${l}</a>`).join('')}</nav>`
    + (main === 'med' ? subTabs([['reports', '檢查報告'], ['visits', '就醫紀錄']], sec, cur)
      + `<a class="medimp" href="#/import?${cur === 'all' ? '' : 'cat=' + encodeURIComponent(cur) + '&'}from=${encodeURIComponent(recURL({ sec, cat: cur }))}">${ic('hospital', 'ic-s')}<span>匯入醫院 PDF</span><small>檢驗報告、門診病歷</small><span class="setchev">${ic('chev')}</span></a>`
      : main === 'ana' ? subTabs([['charts', '血檢'], ['weight', '體重']], sec, cur) : '');
  if (sec === 'daily' || sec === 'all') return viewLog(q, { head, cat: cur === 'all' ? '' : cur, base: { sec, cat: cur }, mode: sec });
  if (sec === 'visits') return viewVisits(cats, cur, head);
  const ctx = await loadCat(cur);
  if (!ctx) return goReplace('#/');
  const fn = { reports: tabReports, charts: tabCharts, weight: tabWeight }[sec];
  const body = await fn(ctx, q);
  const fab = `<a class="fab" href="#/report/new?cat=${cur}">＋ 新增檢查報告</a>`;
  const from = /^#\/(cal|cat\/|rec\?sec=(all|daily|visits|reports)|event\/)/.test(q.get('from') || '') ? q.get('from') : '';   // 從日曆、總覽等打開時可以返回
  // 報告詳情、歷次比較是次頁面：不顯示貓咪列與分頁，左上角返回
  if (body.sub) render(body.html + (body.fab ?? fab), { title: body.sub.title, back: from || body.sub.back });
  else render(await draftBannerHTML(cur) + head + body.html + (body.fab ?? fab), { title: '紀錄', ...(from ? { back: from } : {}) });
  body.after?.();
}

/* ---------- 就醫（看診、治療、疫苗／驅蟲） ---------- */
const MED_EV = ['visit', 'treatment', 'vaccine'];
async function viewVisits(cats, cur, head) {
  const byId = Object.fromEntries(cats.map(c => [c.id, c]));
  const [events, media] = await Promise.all([dbAll('events'), dbAll('photos')]);
  const nMedia = {}; media.forEach(p => { nMedia[p.reportId] = (nMedia[p.reportId] || 0) + 1; });
  const list = events.filter(e => MED_EV.includes(e.type) && byId[e.catId] && (cur === 'all' || e.catId === cur))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || ''));
  let h = head, year = '';
  if (!list.length) h += `<div class="empty"><div class="big">${ic('hospital')}</div>還沒有就醫紀錄<br><small>按右下角「＋ 新增就醫紀錄」記下看診的醫院與診斷，或按上方「匯入醫院 PDF」</small></div>`;
  else h += '<div class="vlist">';
  for (const e of list) {
    const y = e.date.slice(0, 4);
    if (y !== year) { if (year) h += '</div>'; year = y; h += `<div class="sec">${y}</div><div class="card vcard">`; }
    const c = byId[e.catId], first = visitSummary(e.note, e.date);
    h += `<a class="vrow" href="#/event/${e.id}"><div class="vdate"><b>${fmtMD(e.date)}</b><small>${'日一二三四五六'[new Date(e.date + 'T00:00').getDay()]}</small></div>
      <div class="vmain"><b>${e.type !== 'visit' ? `<span class="vtype">${evType(e.type).label}</span>` : ''}${esc(e.title || (e.type === 'vaccine' ? vaxLabel(e) : evType(e.type).label))}</b>${cur === 'all' ? ` <span class="catchip">${avatarHTML(c, 20)}${esc(c.name)}</span>` : ''}
        ${first ? `<div class="muted small clamp1">${esc(first)}</div>` : ''}
        ${nMedia[e.id] ? `<div class="muted small">${ic('clip', 'ic-s')} ${nMedia[e.id]} 個附件</div>` : ''}</div>
      <span class="setchev">${ic('chev')}</span></a>`;
  }
  if (list.length) h += '</div></div>';
  h += `<a class="fab" href="#" id="addvisit">＋ 新增就醫紀錄</a>`;
  render(h, { title: '紀錄' });
  $('#addvisit').onclick = async ev => {
    ev.preventDefault();
    let id = cur;
    if (cur === 'all') {
      id = cats.length === 1 ? cats[0].id : await askChoice('新增就醫紀錄', '是哪一隻貓咪看診？', cats.map(c => ({ k: c.id, label: c.name })));
      if (!id) return;
    }
    location.hash = `#/event/new?cat=${id}&type=visit`;
  };
}

/* ================= 日曆 ================= */
async function viewCalendarPage(q) {
  const cats = sortCats(await dbAll('cats'));
  if (!cats.length) return render(`<div class="empty"><div class="big">${ic('calendar')}</div>還沒有貓咪</div>`, { title: '日曆' });
  const cur = curCatOf(cats, q.get('cat'), false);
  const keep = k => q.get(k) || '';
  const head = catStripHTML(cats, cur, id => catURL(id, { tab: 'calendar', month: keep('month'), day: keep('day') }), false);
  const ctx = await loadCat(cur);
  if (!ctx) return goReplace('#/');
  const body = await tabCalendar(ctx, q);
  const fab = `<a class="fab" href="#" data-logadd="diet" data-cat="${cur}" data-date="${q.get('day') || today()}">＋ 新增紀錄</a>`;
  render(head + body.html + (body.fab ?? fab), { title: '日曆' });
  body.after?.();
}
