'use strict';
/* 首頁、貓咪資料表單、貓咪頁、總覽、圖示、捷徑設定、草稿提示（原本都在 app.js；依 index.html 的順序載入，共用全域函式） */

/* ================= 首頁：貓咪列表 ================= */
async function viewHome() {
  const cats = await dbAll('cats');
  cats.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  const cards = [];
  for (const c of cats) {
    const ctx = await loadCat(c.id);
    const last = ctx.reports.filter(isBloodReport).pop() || ctx.reports[ctx.reports.length - 1], due = nextDue(ctx);
    const w = ctx.events.filter(e => e.type === 'weight' && e.value != null).pop();
    cards.push(`<a class="card catcard" href="${catURL(c.id)}">${avatarHTML(c, 56)}<div style="flex:1;min-width:0">
      <div class="row-between"><h2>${esc(c.name)}</h2>${last ? badgeHTML(last) : ''}</div>
      ${[c.sex, ageTxt(c.birthday), c.breed].some(Boolean) ? `<div class="muted">${[c.sex, ageTxt(c.birthday), c.breed].filter(Boolean).map(esc).join(' · ')}</div>` : ''}
      <div class="muted">${ctx.reports.length ? `${ctx.reports.length} 份報告，最近 ${fmtDate(last.date)}` : '尚無報告'}</div>
      ${w ? `<div class="muted">⚖️ ${esc(w.value)} kg（${fmtDate(w.date)}）</div>` : ''}
      ${due ? `<div class="muted">⏰ 下次血檢 ${fmtDate(due)}（${dueTxt(due)}）</div>` : ''}
    </div></a>`);
  }
  const dbx = await dbxState();
  const dbxCard = dbx.refresh && dbx.error ? `<a class="card alertcard" href="#/settings"><b>☁️ Dropbox 備份出了問題</b><div class="muted small">${esc(dbx.error)}　點這裡處理 ›</div></a>` : '';
  const al = await supplyAlerts();
  const alertCard = al.bad.length || al.warn.length ? `<a class="card alertcard" href="#/supplies">
      <div class="row-between"><b>📦 用品提醒</b><span>查看 ›</span></div>
      <div class="muted">${[al.bad.length ? `⛔ ${al.bad.length} 項過期或開封太久` : '', al.warn.length ? `⏳ ${al.warn.length} 項快到期或該補貨` : ''].filter(Boolean).join('　')}</div>
    </a>` : '';
  render(await draftBannerHTML() + dbxCard + alertCard + (cards.length ? cards.join('') : `<div class="empty"><div class="big">🐱</div>還沒有貓咪資料<br>按下方「新增貓咪」開始</div>`));
  $('#app').insertAdjacentHTML('beforeend', `<a class="fab" href="#/cat/new">＋ 新增貓咪</a>`);
}

/* ================= 貓咪資料表單 ================= */
async function viewCatForm(id) {
  const c = id ? await dbGet('cats', id) : { id: uid(), name: '', birthday: '', sex: '', breed: '', note: '', recheckMonths: '6' };
  if (!c) return (location.hash = '#/');
  let photo = c.photo || null;
  render(`<form id="f" class="card">
    <div class="avatarpick"><div id="av"></div>
      <div><label class="btn sm">📷 選大頭照<input type="file" accept="image/*" hidden id="avf"></label>
      <button type="button" class="btn sm" id="avx">移除照片</button></div></div>
    <label class="field"><span>名字 *</span><input name="name" required value="${esc(c.name)}"></label>
    <label class="field"><span>生日</span><input name="birthday" type="date" value="${esc(c.birthday)}"></label>
    <label class="field"><span>性別</span><select name="sex">
      ${['', '公（已結紮）', '公', '母（已結紮）', '母'].map(s => `<option ${s === c.sex ? 'selected' : ''} value="${s}">${s || '未填'}</option>`).join('')}
    </select></label>
    <label class="field"><span>品種</span><input name="breed" value="${esc(c.breed)}"></label>
    <label class="field"><span>血檢間隔（用來算下次血檢日）</span><select name="recheckMonths">
      ${[['', '不提醒'], ['1', '每 1 個月'], ['2', '每 2 個月'], ['3', '每 3 個月'], ['6', '每 6 個月'], ['12', '每年']]
        .map(([v, l]) => `<option value="${v}" ${String(c.recheckMonths || '') === v ? 'selected' : ''}>${l}</option>`).join('')}
    </select></label>
    <label class="field"><span>備註（病史、用藥等）</span><textarea name="note">${esc(c.note)}</textarea></label>
    <button class="btn primary block">儲存</button>
    ${id ? `<div class="btnrow"><button type="button" id="del" class="btn danger">刪除這隻貓和所有資料</button></div>` : ''}
  </form>`, { title: id ? '編輯貓咪' : '新增貓咪', back: id ? catURL(id) : '#/' });
  const drawAv = () => {
    $('#av').innerHTML = avatarHTML({ ...c, name: $('input[name=name]').value || c.name || '?', photo }, 96);
    $('#avx').hidden = !photo;
  };
  drawAv();
  $('input[name=name]').oninput = drawAv;
  $('#avf').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) { photo = await cropSquare(f); drawAv(); } };
  $('#avx').onclick = () => { photo = null; drawAv(); };
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    for (const k of ['name', 'birthday', 'sex', 'breed', 'note', 'recheckMonths']) c[k] = String(fd.get(k) || '').trim();
    c.photo = photo;
    await dbPut('cats', c);
    location.hash = catURL(c.id);
  };
  if (id) $('#del').onclick = async () => {
    if (!confirm(`確定刪除「${c.name}」和牠的所有報告、事件？無法復原。`)) return;
    await deleteCat(id); toast('已刪除'); location.hash = '#/';
  };
}

/* ================= 貓咪頁 ================= */
async function viewCat(id, q) {
  const ctx = await loadCat(id);
  if (!ctx) return (location.hash = '#/');
  const tab = q.get('tab') || 'overview';
  const c = ctx.cat;
  const tabs = [['overview', '總覽'], ['reports', '報告'], ['charts', '圖表'], ['weight', '體重'], ['calendar', '日曆']];
  const allCats = (await dbAll('cats')).sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  const strip = allCats.length > 1 ? `<nav class="catstrip" aria-label="切換貓咪">${allCats.map(o =>
    `<a href="${catURL(o.id, { tab })}" class="${o.id === id ? 'on' : ''}">${avatarHTML(o, 44)}<span>${esc(o.name)}</span></a>`).join('')}</nav>` : '';
  const head = strip + `<div class="cathead">${allCats.length > 1 ? '' : avatarHTML(c, 44)}
      <div style="flex:1"><div class="muted">${[c.sex, ageTxt(c.birthday), c.breed].filter(Boolean).map(esc).join(' · ') || '&nbsp;'}</div></div>
      <a href="#/cat/${id}/edit">編輯資料</a></div>
    <nav class="tabs">${tabs.map(([k, l]) => `<a href="${catURL(id, { tab: k })}" class="${tab === k ? 'on' : ''}">${l}</a>`).join('')}</nav>`;
  const fab = tab === 'calendar'
    ? `<a class="fab" href="#" data-logadd="diet" data-cat="${id}" data-date="${q.get('day') || today()}">＋ 新增紀錄</a>`
    : `<a class="fab" href="#/report/new?cat=${id}">＋ 新增報告</a>`;
  const fn = { overview: tabOverview, reports: tabReports, charts: tabCharts, weight: tabWeight, calendar: tabCalendar }[tab] || tabOverview;
  const body = await fn(ctx, q);
  render(await draftBannerHTML(c.id) + head + body.html + (body.fab ?? fab), { title: c.name, back: '#/' });
  body.after?.();
}

/* ---------- 總覽 ---------- */
function miniCard(ctx, item, from) {
  const pts = seriesOf(ctx, item.key, from), last = pts[pts.length - 1];
  const f = last ? flagOf(last.raw, last.range || [item.lo, item.hi]) : '';
  return `<a class="mini" href="${catURL(ctx.cat.id, { tab: 'charts', item: item.key })}">
    <div class="row-between"><b>${esc(item.abbr)}</b><span class="${f ? 'flag-' + f : ''}">${last ? esc(last.raw) + flagMark(f) : ''}</span></div>
    <div class="muted small">${esc(item.unit)} · ${pts.length} 次</div>
    <div class="mchart" data-key="${esc(item.key)}"></div></a>`;
}
function drawMinis(ctx, from) {
  $$('.mchart').forEach(el => { const it = itemByKey(ctx, el.dataset.key); drawChart(el, it, seriesOf(ctx, it.key, from), { compact: true }); });
}
function tabOverview(ctx) {
  const { cat, reports, events } = ctx, last = reports.filter(isBloodReport).pop() || reports[reports.length - 1];
  let h = '';
  if (!last) {
    h += `<div class="empty"><div class="big">🩸</div>還沒有血檢報告<br>按「新增報告」輸入第一份</div>`;
  } else {
    const abn = ctx.items.filter(i => flagOf(last.values?.[i.key], last.ranges?.[i.key]));
    h += `<a class="card" href="#/report/${encodeURIComponent(last.id)}">
      <div class="row-between"><div><div class="muted">最近一次血檢</div><h2>${fmtDate(last.date)}</h2>
      <div class="muted">${esc(last.clinic)}</div></div>${badgeHTML(last)}</div>
      ${abn.length ? `<div class="chips">${abn.map(i => {
        const f = flagOf(last.values[i.key], last.ranges?.[i.key]), d = deltaTxt(deltaOf(ctx, i.key, last));
        return `<span class="chip flag-${f}" data-gloss="${esc(i.key)}">${esc(i.abbr)} ${esc(last.values[i.key])}${flagMark(f)}${d ? `<small>${d}</small>` : ''}</span>`;
      }).join('')}</div><div class="muted small" style="margin-top:6px">小字是和上一次相比的變化</div>` : ''}
    </a>`;
  }
  const ws = seriesOf(ctx, 'WEIGHT'), lw = ws[ws.length - 1], pw = ws[ws.length - 2];
  h += `<div class="card"><div class="row-between"><div><div class="muted">體重</div>
      ${lw ? `<h2>${esc(lw.raw)} kg <small class="muted" style="font-weight:400;font-size:14px">${pw ? deltaTxt(lw.num - pw.num) + ' kg' : ''}</small></h2>
      <div class="muted small">${fmtDate(lw.date)}${ws.length > 1 ? ` · <a href="${catURL(cat.id, { tab: 'weight' })}">看體重紀錄 ›</a>` : ''}</div>`
      : '<div class="muted">還沒有體重紀錄</div>'}</div>
    <a class="btn" href="${catURL(cat.id, { tab: 'weight', add: 1 })}">＋ 記錄體重</a></div></div>`;
  const due = nextDue(ctx);
  h += `<div class="card"><div class="muted">下次血檢</div>${due
    ? `<div class="row-between"><div><h2>${fmtDate(due)}</h2><div class="muted">${dueTxt(due)}（每 ${cat.recheckMonths} 個月）</div></div>
       <button class="btn" id="ics">加入行事曆</button></div>`
    : `<div class="muted">${reports.length ? '到「編輯資料」設定血檢間隔，就會自動算出下次日期' : '輸入報告後會顯示'}</div>`}</div>`;
  const keys = ['CREA', 'SDMA', 'BUN', 'PHOS', 'HCT', 'ALT', 'T4', 'GLU', 'WEIGHT'];
  let avail = keys.map(k => itemByKey(ctx, k)).filter(i => i && seriesOf(ctx, i.key).length >= 2);
  // 曾經異常的項目也放進來
  ctx.items.forEach(i => { if (!avail.includes(i) && seriesOf(ctx, i.key).length >= 2 && reports.some(r => flagOf(r.values?.[i.key], r.ranges?.[i.key]))) avail.push(i); });
  avail = avail.slice(0, 8);
  if (avail.length) h += `<div class="sec row-between"><span>重點項目趨勢</span><a href="${catURL(cat.id, { tab: 'charts', mode: 'multi' })}">全部項目 ›</a></div>
    <div class="multi">${avail.map(i => miniCard(ctx, i)).join('')}</div>`;
  const upcoming = events.filter(e => e.date > today()).slice(0, 3);
  const recent = events.filter(e => e.date <= today()).slice(-5).reverse();
  h += `<div class="card"><div class="row-between"><h3 style="margin:0">事件</h3><a href="${catURL(cat.id, { tab: 'calendar' })}">看日曆 ›</a></div>
    ${upcoming.length ? `<div class="muted small" style="margin-top:8px">即將到來</div>${upcoming.map(eventRow).join('')}` : ''}
    ${recent.length ? `<div class="muted small" style="margin-top:8px">最近</div>${recent.map(eventRow).join('')}`
      : (upcoming.length ? '' : `<div class="muted" style="margin-top:8px">還沒有事件。可以在日曆記錄看診、用藥、症狀、體重等。</div>`)}
  </div>`;
  return {
    html: h,
    after() {
      drawMinis(ctx);
      const b = $('#ics'); if (b) b.onclick = () => downloadICS(`${cat.name} 血檢`, due, '貓咪血檢紀錄提醒');
    },
  };
}

// iPhone「捷徑」的名稱：app 用這個名字打開捷徑
const SHORTCUT_NAME = '貓咪報告辨識';

/* ---------- 線條圖示（SF Symbols 風格） ---------- */
const IC = {
  bolt: '<path d="M13 3 5 14h6l-1 7 8-11h-6l1-7z"/>',
  viewfinder: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M8 9h8M8 12h8M8 15h5"/>',
  more: '<circle cx="12" cy="12" r="9"/><path d="M8 12h.01M12 12h.01M16 12h.01" stroke-width="2.6"/>',
  camera: '<path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.5" r="3.5"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10" r="1.5"/><path d="m21 15-4.5-4.5L8 19"/>',
  folder: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2h7.5A2.5 2.5 0 0 1 21 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5z"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  paste: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4V3h6v1M9 10h6M9 14h6"/>',
  clip: '<path d="M20 11.5 12.5 19a5 5 0 0 1-7-7L13 4.5a3.5 3.5 0 0 1 5 5L10.5 17a2 2 0 0 1-3-3L14 7.5"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;

// 新增報告草稿（kv 'draft'）：只有一份，正式儲存後清除；不觸發自動備份
const clearDraft = () => tx('kv', 'readwrite', t => t.objectStore('kv').delete('draft'), { quiet: true }).catch(() => {});
const draftTime = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return (new Date().toDateString() === d.toDateString() ? '' : `${d.getMonth() + 1}/${d.getDate()} `) + `${p(d.getHours())}:${p(d.getMinutes())}`; };
async function draftBannerHTML(onlyCat) {
  const d = await dbGet('kv', 'draft').catch(() => null);
  if (!d || (onlyCat && d.catId !== onlyCat)) return '';
  const c = await dbGet('cats', d.catId);
  if (!c) return '';
  const n = (d.rows || []).filter(x => String(x.v || '').trim()).length + (d.extras || []).length;
  return `<a class="card draftcard" href="#/report/new?cat=${encodeURIComponent(d.catId)}&draft=1"><div><b>有一份尚未完成的報告</b><small>${esc(c.name)} · ${esc(REPORT_KINDS.find(k => k.k === d.kind)?.label || '')}${n ? ` · ${n} 項` : ''} · 最後編輯 ${draftTime(d.at)}</small></div><span class="btn sm primary">繼續</span></a>`;
}

// 捷徑設定：第一次使用的建立步驟
function openShortcutHelp() {
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<div class="sheet" role="dialog" aria-label="捷徑設定">
    <div class="grab"></div>
    <h2 style="margin:0 0 4px">捷徑設定</h2>
    <p class="muted small" style="margin:0 0 10px">只要設定一次，約 3 分鐘。</p>
    <ol class="steps">
      <li>打開「捷徑」app，點右上角「＋」。</li>
      <li>把捷徑名稱改成「${SHORTCUT_NAME}」（要一字不差）。</li>
      <li>加入「選取照片」，展開後打開「選取多個」。</li>
      <li>加入「重複每一個項目」。</li>
      <li>在重複裡面加入「從影像擷取文字」，影像選「重複項目」。</li>
      <li>在「結束重複」下面加入「合併文字」，輸入選「重複結果」，以「新行」合併。</li>
      <li>最後加入「拷貝到剪貼板」，點「完成」。</li>
    </ol>
    <p class="muted small">使用方式：按「選擇照片」→ 選報告照片（可多張）→ 跑完點左上角「◀ 返回」→ 按「匯入結果」，再點跳出的「貼上」。iPhone 不允許捷徑直接把資料送回主畫面上的網頁 app，所以需要這一步。</p>
    <button type="button" class="btn block" data-a="cancel" style="margin-top:6px">完成</button>
  </div>`;
  document.body.appendChild(ov);
  document.body.classList.add('noscroll');
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); document.body.classList.remove('noscroll'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-a=cancel]')) { e.preventDefault(); close(); } });
}
