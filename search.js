'use strict';
/* v332 全 app 搜尋（#/search?q=&f=&c=&d=）：只查這支手機的資料庫，不連網路、不上傳。
   一筆資料只出現一次（同時算日常與異常的紀錄歸在異常）。附件只比對檔名（不重新跑 OCR）。 */

const SRCH_KEY = 'catlab-srch';
// 同義詞：輸入其中一個就當成整組都可以
const SRCH_SYN = [
  ['血檢', '血液檢查', '血液', '抽血', 'cbc'], ['生化', '血液生化'], ['便便', '排便', '大便', '糞便'], ['尿尿', '排尿', '小便', '尿液'],
  ['點藥', '滴劑', '驅蟲'], ['看診', '門診', '就醫', '回診'], ['用藥', '吃藥', '藥'], ['貓砂', '砂'], ['鏟屎', '鏟砂'], ['梳毛', '梳子'], ['飼料', '乾糧'], ['罐頭', '罐罐', '主食罐'],
  ['嘔吐', '吐'], ['異常', '症狀'], ['疫苗', '預防針'], ['體重', '公斤', 'kg'], ['保健品', '營養品'], ['清潔', '洗'],
  ['acana', '愛肯拿'], ['orijen', '渴望'], ['ziwi', '巔峰'], ['royalcanin', '皇家'], ['hills', '希爾思'], ['purina', '普瑞納'],
];
const SRCH_GROUPS = [['all', '全部'], ['cat', '貓咪'], ['daily', '日常'], ['abn', '異常'], ['med', '醫療'], ['doc', '文件'], ['sup', '物品'], ['care', '事項']];
const SRCH_SECT = { cat: '貓咪', med: '醫療紀錄與檢查報告', doc: '文件', abn: '異常紀錄', daily: '日常紀錄', sup: '物品庫存', care: '定期事項', set: '設定' };
const SRCH_SET = [
  ['自動備份', '#/settings/backup', 'dropbox 備份 雲端'], ['還原資料', '#/restore', '備份 還原'], ['資料管理', '#/settings/data', '下載備份檔 匯出'], ['清除所有資料', '#/settings', '清除 刪除全部 重置'],
  ['提醒', '#/settings/reminders', '通知 行事曆 圖示數字'], ['顯示與外觀', '#/settings/display', '深色 淺色 文字大小'],
  ['貓咪首頁', '#/settings/home', '首頁 區塊'], ['紀錄偏好', '#/settings/rec', '標籤 時間 縮圖 醫院名稱'], ['日曆偏好', '#/settings/cal', '日曆 週一'],
  ['物品庫存設定', '#/settings/sup', '類別 排序 到期'], ['定期事項設定', '#/settings/care', '常用項目'], ['日常紀錄類型', '#/settings/evtypes', '類型 圖案'],
  ['預設參考範圍', '#/settings/ranges', '範圍 檢驗項目'], ['報告項目順序', '#/settings/order', '順序 cbc 生化'], ['檢驗報告與辨識', '#/settings/lab', 'ocr 辨識引擎'],
  ['最近刪除', '#/settings/trash', '回收桶 還原 刪除'], ['資料整理', '#/dups', '重複'], ['問題回報與診斷', '#/settings/diag', '錯誤 回報'],
];

const srNorm = s => String(s ?? '').toLowerCase().replace(/[\s\-_/·・.,，、()（）:：'"]+/g, '');
function srAlts(tok) {
  const n = srNorm(tok);
  const set = new Set([n]);
  // 不用打完整：「愛肯」也算「愛肯拿」那一組（兩個字以上才比對部分）
  SRCH_SYN.forEach(g => { if (g.some(w => srNorm(w) === n || (n.length >= 2 && srNorm(w).includes(n)))) g.forEach(w => set.add(srNorm(w))); });
  return [...set].filter(Boolean);
}
const srRecent = () => { try { return JSON.parse(localStorage.getItem(SRCH_KEY) || '[]').slice(0, 8); } catch (e) { return []; } };
function srRemember(q) {
  q = String(q || '').trim(); if (!q) return;
  try { localStorage.setItem(SRCH_KEY, JSON.stringify([q, ...srRecent().filter(x => x !== q)].slice(0, 8))); } catch (e) {}
}

// 把所有資料整理成可搜尋的清單：{ g, cat（catId；'*'＝共用）, date, icon, title, sub, href | logedit, f: [[欄名, 文字]] }
async function srIndex() {
  const [cats, events, reports, supplies, photos] = await Promise.all([dbAll('cats'), dbAll('events'), dbAll('reports'), dbAll('supplies'), dbAll('photos')]);
  sortCats(cats);
  const files = {};
  photos.forEach(p => { if (p.name) (files[p.reportId] = files[p.reportId] || []).push(p.name); });
  const out = [], items = ITEMS_NOW || DEFAULT_ITEMS, itemOf = k => items.find(i => i.key === k);
  // 各儀器報告上的中文名（例如 HCT＝血容比＝血球容積比），讓不同寫法都找得到
  const zhAlt = {};
  Object.values(typeof REP_TPLS === 'object' ? REP_TPLS : {}).forEach(t => (t.rows || []).forEach(([code, k, zh]) => { if (k && zh) (zhAlt[k] = zhAlt[k] || new Set()).add(zh); }));
  cats.forEach(c => out.push({ g: 'cat', cat: c.id, icon: avatarHTML(c, 40), title: c.name, sub: [c.breed, ageTxt(c.birthday)].filter(Boolean).join(' · '), href: `#/cat/${c.id}/info`,
    f: [['名字', c.name], ['品種', c.breed], ['晶片號碼', c.chip], ['備註', c.note], ['血統證明', [c.pedName, c.pedNo, c.pedOrg].filter(Boolean).join(' ')], ['自訂提醒', remsOf(c).map(r => r.name).join(' ')]] }));
  events.forEach(e => {
    const t = evType(e.type), med = ['visit', 'vaccine', 'proc'].includes(e.type);
    let head = '', rest = '';
    try { const h = evHead(e); head = h.head; rest = h.rest; } catch (x) { rest = e.title || ''; }
    let sum = ''; try { sum = evSummary(e); } catch (x) {}
    out.push({ g: med ? 'med' : isAbnEvent(e) ? 'abn' : 'daily', cat: e.shared ? '*' : e.catId, date: e.date, icon: evIconHTML(e),
      title: e.type === 'custom' && e.title ? e.title : t.label + '紀錄' + (head ? `：${head}` : ''), sub: rest,
      ...(usesSheet(e) ? { logedit: e.id } : e.type === 'weight' ? { href: catURL(e.catId, { tab: 'weight', edit: e.id }) } : { href: `#/event/${e.id}`, from: 1 }),
      f: [['類型', t.label], ['名稱', e.title], ['醫院', e.clinic], ['醫師', e.doctor], ['本次看診', e.desc], ['內容', e.note], ['項目', (e.tags || []).join('、')],
        ['疾病史', (e.hist || []).map(h => h.text).join('　')], ['劑量', e.dose], ['項目', e.vaxItem ? vaxLabel(e) : ''], ['方式', e.route], ['摘要', sum], ['附件', (files[e.id] || []).join('、')]] });
  });
  reports.forEach(r => {
    const vals = Object.keys(r.values || {}).map(k => { const it = itemOf(k); return `${it ? it.abbr : k} ${it && it.name !== it.abbr ? it.name : ''} ${[...(zhAlt[k] || [])].join(' ')} ${r.values[k]}`; });
    if (r.kind === 'doc') return out.push({ g: 'doc', cat: r.catId, date: r.date, icon: icOf(repKind(r).icon), title: r.title || '文件', sub: r.note || '', href: `#/doc/${r.id}`, from: 1,
      f: [['名稱', r.title], ['類型', '文件'], ['備註', r.note], ['附件', (files[r.id] || []).join('、')]] });
    out.push({ g: 'med', cat: r.catId, date: r.date, icon: icOf(repKind(r).icon), title: repTitle(r), sub: typeof reportSummary === 'function' ? (() => { try { return reportSummary(r).txt || ''; } catch (x) { return ''; } })() : '',
      href: `#/report/${r.id}`, from: 1,
      f: [['名稱', repTitle(r)], ['類型', kindsOf(r).map(k => repKind({ kind: k }).label).join(' ') + (kindsOf(r).includes('blood') ? ' 血檢' : '')], ['醫院', r.clinic], ['備註', r.note], ['項目', vals.join('　')],
        ['項目', (r.rows || []).map(x => [x.code, x.zh].join(' ')).join('　')], ['其他項目', (r.extras || []).map(x => [x.name, x.result, x.detail].filter(Boolean).join(' ')).join('　')],
        ['附件', (files[r.id] || []).join('、')]] });
  });
  supplies.forEach(s => {
    const care = isCare(s), ids = s.catIds || [];
    out.push({ g: care ? 'care' : 'sup', cat: ids.length === 1 ? ids[0] : ids.length ? ids : '*', icon: supIcon(s),
      title: care ? s.name : supName(s) || s.name, sub: care ? (s.perDay > 1 ? `每天 ${s.perDay} 次` : s.cycleDays ? `每 ${s.cycleDays} 天一次` : '') : [supplyCat(s.cat).label, s.spec ? `${s.spec} ${s.specUnit || ''}` : '', s.stock != null ? `庫存 ${s.stock}${s.unit || ''}` : ''].filter(Boolean).join(' · '),
      href: `#/supply/${s.id}/edit`,
      f: [['品牌', s.brand], ['名稱', s.name], ['類別', care ? '' : supplyCat(s.cat).label], ['規格', s.spec ? `${s.spec}${s.specUnit || ''}` : ''], ['購買通路', s.store],
        ['標籤', (s.tags || (s.tag ? [s.tag] : [])).join('、')], ['備註', s.note]] });
  });
  SRCH_SET.forEach(([title, href, kw]) => out.push({ g: 'set', cat: '', icon: ic('gear'), title, sub: '設定', href, f: [['名稱', title], ['相關', kw]] }));
  return { cats, out };
}

function srMatch(it, toks) {
  const all = srNorm(it.title + ' ' + it.sub + ' ' + it.f.map(x => x[1] || '').join(' '));
  return toks.every(alts => alts.some(a => all.includes(a)));
}
// 結果下方的一行：哪個欄位符合（標題本身就符合時不另外寫）
function srSnippet(it, toks) {
  const tn = srNorm(it.title + ' ' + it.sub);
  if (toks.every(alts => alts.some(a => tn.includes(a)))) return '';
  for (const [lab, txt] of it.f) {
    if (!txt) continue;
    const s = String(txt), low = s.toLowerCase();
    for (const alts of toks) for (const a of alts) {
      if (!srNorm(s).includes(a)) continue;
      const i = low.indexOf(a);
      if (i < 0) return `${esc(lab)}：${esc(s.length > 60 ? s.slice(0, 60) + '…' : s)}`;
      const st = Math.max(0, i - 18), en = Math.min(s.length, i + a.length + 30);
      return `${esc(lab)}：${st ? '…' : ''}${esc(s.slice(st, i))}<mark>${esc(s.slice(i, i + a.length))}</mark>${esc(s.slice(i + a.length, en))}${en < s.length ? '…' : ''}`;
    }
  }
  return '';
}

async function viewSearch(q) {
  let st = { q: q.get('q') || '', f: q.get('f') || 'all', c: q.get('c') || '', d: q.get('d') || '' };
  const { cats, out } = await srIndex();
  const catName = id => cats.find(c => c.id === id)?.name || '';
  render(`<div class="srbox">${ic('search', 'ic-s')}<input type="search" id="srq" placeholder="搜尋" autocomplete="off" enterkeyhint="search" value="${esc(st.q)}">
      <button type="button" class="srx" id="srx" aria-label="清除" ${st.q ? '' : 'hidden'}>${ic('xmark', 'ic-s')}</button></div>
    <div class="chips-nav srchips" id="srf">${SRCH_GROUPS.map(([k, l]) => `<button type="button" class="chipbtn" data-f="${k}">${l}</button>`).join('')}</div>
    <div class="srfilt">${cats.length > 1 ? fpill('', `<select id="src"><option value="">全部貓咪</option>${cats.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}<option value="*">共用</option></select>`, false) : ''}
      ${fpill('', `<select id="srd"><option value="">全部日期</option><option value="1m">近 1 個月</option><option value="3m">近 3 個月</option><option value="1y">近 1 年</option></select>`, false)}</div>
    <div id="srres"></div>`, { title: '搜尋', back: '#/' });
  const inp = $('#srq'), res = $('#srres');
  const syncPills = () => $$('.srfilt .fpill').forEach(p => { const s = $('select', p); p.querySelector('span').textContent = s.options[s.selectedIndex].text; p.classList.toggle('on', !!s.value); });
  if ($('#src')) $('#src').value = st.c;
  $('#srd').value = st.d;
  syncPills();
  const urlOf = () => '#/search?' + new URLSearchParams(Object.entries(st).filter(([, v]) => v && v !== 'all'));
  const save = () => {
    const h = urlOf();
    history.replaceState(history.state, '', h);
    if (_nav.length && /^#\/search/.test(_nav[_nav.length - 1].hash)) _nav[_nav.length - 1].hash = h;
  };
  const draw = () => {
    $$('#srf [data-f]').forEach(b => b.classList.toggle('on', b.dataset.f === st.f));
    $('#srx').hidden = !st.q;
    const toks = st.q.trim().split(/\s+/).filter(Boolean).map(srAlts).filter(a => a.length);
    if (!toks.length) {
      const rec = srRecent();
      const sug = ['血檢', '看診', '異常', ...new Set(out.filter(x => x.g === 'sup').map(x => x.f[0][1]).filter(Boolean))].slice(0, 6);
      res.innerHTML = (rec.length ? `<div class="row-between srhd"><span>最近搜尋</span><button type="button" class="linkbtn" id="srclr">清除</button></div>
        <div class="chips">${rec.map(x => `<button type="button" class="chipbtn" data-q="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : '')
        + `<div class="srhd">搜尋建議</div><div class="chips">${sug.map(x => `<button type="button" class="chipbtn" data-q="${esc(x)}">${esc(x)}</button>`).join('')}</div>
        <p class="muted small" style="margin:14px 4px">可以搜尋貓咪、日常與異常紀錄、看診、檢查報告（例如 HCT、血球容積比）、物品、定期事項與設定。只搜尋這支手機裡的資料，不會上傳。</p>`;
      return;
    }
    const from = d => d === '1m' ? addMonths(today(), -1) : d === '3m' ? addMonths(today(), -3) : d === '1y' ? addMonths(today(), -12) : '';
    const fd = from(st.d);
    const hit = out.filter(it => (st.f === 'all' || it.g === st.f)
      && (!st.c || (it.g !== 'set' && (st.c === '*' ? it.cat === '*' : it.cat === st.c || it.cat === '*' || (Array.isArray(it.cat) && it.cat.includes(st.c)))))
      && (!fd || !it.date || it.date >= fd)
      && srMatch(it, toks));
    if (!hit.length) { res.innerHTML = `<div class="empty">找不到「${esc(st.q)}」<br><span class="small">換個關鍵字，或把篩選改成全部</span></div>`; return; }
    const here = encodeURIComponent(urlOf());
    const row = it => {
      const cn = it.g === 'cat' || it.g === 'set' ? '' : it.cat === '*' ? '共用' : Array.isArray(it.cat) ? it.cat.map(catName).join('、') : cats.length > 1 ? catName(it.cat) : '';
      const sn = srSnippet(it, toks), meta = [it.date ? fmtDate(it.date) : '', cn].filter(Boolean).join(' · ');
      const attr = it.logedit ? `href="#" data-logedit="${esc(it.logedit)}"` : `href="${esc(it.href + (it.from ? (it.href.includes('?') ? '&' : '?') + 'from=' + here : ''))}"`;
      return `<a class="srrow" ${attr}><span class="sricon">${it.icon}</span><span class="srmain"><b>${esc(it.title)}</b>${it.sub ? `<span class="muted small">${esc(it.sub)}</span>` : ''}${sn ? `<span class="srsn small">${sn}</span>` : ''}${meta ? `<span class="muted small">${esc(meta)}</span>` : ''}</span><span class="cr-chev">›</span></a>`;
    };
    res.innerHTML = `<div class="muted small srcount">${hit.length} 筆結果</div>` + ['cat', 'med', 'doc', 'abn', 'daily', 'sup', 'care', 'set'].map(g => {
      const l = hit.filter(x => x.g === g).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      if (!l.length) return '';
      const more = l.length > 30;
      return `<div class="srhd">${SRCH_SECT[g]}（${l.length}）</div><div class="card srlist">${l.slice(0, 30).map(row).join('')}${more ? `<button type="button" class="linkbtn srmore" data-g="${g}">顯示全部 ${l.length} 筆</button>` : ''}</div>`;
    }).join('');
    $$('.srmore', res).forEach(b => b.onclick = () => {
      const l = hit.filter(x => x.g === b.dataset.g).sort((a, c) => String(c.date || '').localeCompare(String(a.date || '')));
      b.parentElement.innerHTML = l.map(row).join('');
    });
  };
  let tm = 0;
  inp.oninput = () => { st.q = inp.value; clearTimeout(tm); tm = setTimeout(() => { save(); draw(); }, 120); };
  inp.onkeydown = e => { if (e.key === 'Enter') { srRemember(st.q); inp.blur(); } };
  $('#srx').onclick = () => { inp.value = st.q = ''; save(); draw(); inp.focus(); };
  $('#srf').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; st.f = b.dataset.f; save(); draw(); };
  if ($('#src')) $('#src').onchange = e => { st.c = e.target.value; syncPills(); save(); draw(); };
  $('#srd').onchange = e => { st.d = e.target.value; syncPills(); save(); draw(); };
  res.addEventListener('click', e => {
    if (e.target.id === 'srclr') { try { localStorage.removeItem(SRCH_KEY); } catch (x) {} draw(); return; }
    const c = e.target.closest('[data-q]');
    if (c) { inp.value = st.q = c.dataset.q; save(); draw(); return; }
    if (e.target.closest('.srrow')) srRemember(st.q);
  });
  draw();
  if (!st.q) setTimeout(() => inp.focus(), 50);
}
