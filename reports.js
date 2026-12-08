'use strict';
/* 報告：列表／報告詳情／歷次比較（原本都在 app.js；依 index.html 的順序載入，共用全域函式） */

/* ---------- 報告：列表 / 報告詳情 / 歷次比較 ---------- */
// 其他項目找對應的代碼（「%RETIC 網狀紅血球%」→ %RETIC；「Osm Calc 估算滲透壓」→ OSM CALC）
const exCodeIs = (x, code) => { const n = String(x.name || '').trim().replace(/\s+/g, ' ').toUpperCase(), c = String(code).toUpperCase(); return n === c || n.startsWith(c + ' '); };
// v249 報告詳情表格：依「報告項目順序」（預設照 IDEXX 報告，設定可改）分段顯示；醫院 PDF 匯入的報告用報告上的代碼、中文名、單位
function reportTablesHTML(ctx, r, onlyAbn = false) {
  const used = new Set(), usedEx = new Set(), secs = [];
  // 報告沒寫範圍時用的是設定裡的預設範圍（IDEXX 的數值）；別台儀器的報告註明是 IDEXX 的，避免誤以為是那台儀器的範圍
  const defLbl = !r.rows?.length && tplOf(r).some(x => REP_TPLS[x].fam !== 'extra' && !['procyte', 'catalyst'].includes(x)) ? 'IDEXX 預設' : '預設';
  // v342 這一區沒有任何「比上次」與「參考範圍」（例如只有陰性／陽性的快篩）時，只顯示項目與結果兩欄
  const put = (name, row) => { let g = secs.find(x => x.name === name); if (!g) secs.push(g = { name, rows: [], dr: false }); g.rows.push(row); if (row.dr) g.dr = true; };
  const rowHTML = (code, zh, gloss, raw, f, unit, d, rg, def) => ({ dr: !!(d || rg), h: full => `<tr class="${f ? 'abn-' + f : ''}"><td class="nm"${gloss ? ` data-gloss="${esc(gloss)}"` : ''}><span class="${gloss ? 'gltap' : ''}">${esc(code)}</span>${zh ? `<small>${esc(zh)}</small>` : ''}</td>
    <td class="v ${f ? 'flag-' + f : ''}">${esc(raw)}${flagMark(f)}${unit ? `<small>${esc(unit)}</small>` : ''}</td>${full ? `<td class="d">${d}</td><td class="r">${rg}${def ? `<small class="defrng">${defLbl}</small>` : ''}</td>` : ''}</tr>` });
  const exRow = (name, x, e) => {
    const code = e.k.slice(2), unit = e.unit || '';
    let raw = String(x.result || '').trim();
    if (unit && raw.endsWith(unit)) raw = raw.slice(0, -unit.length).trim() || x.result;
    let u2 = unit; const um = !unit && raw.match(/^([<>≤≥]?\s*-?[\d.]+)\s+(\S.*)$/); if (um) { raw = um[1]; u2 = um[2]; }
    const m = String(x.detail || '').match(/(-?[\d.]+)\s*[–~-]\s*(-?[\d.]+)/), rg = e.range || (m ? [+m[1], +m[2]] : null);
    const f = rg ? flagOf(raw, rg) : flagOf(x.result); if (onlyAbn && !f) return;
    const nm = String(x.name || '').trim().replace(/\s+/g, ' '), hit = [code, ...(e.alts || [])].find(c => exCodeIs(x, c)) || code;
    const zh = e.zh || nm.slice(hit.length).trim() || ORDER_X[code] || '';
    put(name, rowHTML(e.code || nm.slice(0, hit.length) || code, zh, '', raw, f, u2, '', rg ? rangeTxt(rg) : esc(x.detail || ''), false));
  };
  // v251 依這份報告的格式（醫院 PDF 的原始順序，或儀器範本：IDEXX、VetScan、Mindray…）排，代碼照報告上的寫法
  // v528 使用者選「統一」：App 有的項目中文名一律用 App 的名稱（例如 HCT 一律「血容比」），App 沒有的項目才用報告上的中文
  for (const sec of repSecs(r)) for (const e of sec.ents) {
    const k = e.k;
    if (k.startsWith('x:')) { const cs = [k.slice(2), ...(e.alts || [])], x = (r.extras || []).find(z => !usedEx.has(z) && cs.some(c => exCodeIs(z, c))); if (x) { usedEx.add(x); exRow(sec.name, x, e); } continue; }
    const raw = r.values?.[k], it = ctx.items.find(i => i.key === k);
    if (raw == null || raw === '' || !it || used.has(k)) continue; used.add(k);
    const f = flagOf(raw, rngOf(r, k)); if (onlyAbn && !f) continue;
    if (snapTxt(it, raw)) { put(sec.name, rowHTML(e.code || it.abbr, it.name || e.zh, k, raw, f, '', '', '', false)); continue; }   // v342 快篩結果（陰性／Normal…）：不顯示單位與數值範圍
    put(sec.name, rowHTML(e.code || it.abbr, it.name || e.zh, k, raw, f, otherUnit(r, it) || e.unit || it.unit, deltaTxt(deltaOf(ctx, k, r)), rangeTxt(rngOf(r, k)), rngIsDef(r, k)));
  }
  // 不在項目清單裡的數值（例如已刪除的自訂項目）、沒有對應順序的其他項目
  for (const [k, raw] of Object.entries(r.values || {})) {
    if (used.has(k) || raw == null || raw === '' || ctx.items.some(i => i.key === k)) continue;
    const f = flagOf(raw); if (onlyAbn && !f) continue;
    put('其他', rowHTML(k.replace(/^C_/, ''), '', '', raw, f, '', '', '', false));
  }
  for (const x of (r.extras || [])) {
    if (usedEx.has(x)) continue;
    const f = flagOf(x.result); if (onlyAbn && !f) continue;
    put('其他項目', rowHTML(x.name, '', '', x.result, f, '', '', esc(x.detail || ''), false));
  }
  if (!secs.length) return onlyAbn && hasData(r) ? '<div class="empty" style="padding:20px">這份報告沒有需要注意的項目</div>' : '';   // v568 只存檔案：不寫說明（使用者要求刪掉廢話）
  return secs.map(g => `<div class="card"><h3>${esc(g.name)}</h3><table class="rtable">
      ${g.dr ? '<colgroup><col style="width:36%"><col style="width:23%"><col style="width:17%"><col style="width:24%"></colgroup>' : '<colgroup><col style="width:64%"><col style="width:36%"></colgroup>'}
      <tr><th>項目</th><th class="ra">結果</th>${g.dr ? '<th class="ra">比上次</th><th class="ra">參考範圍</th>' : ''}</tr>${g.rows.map(x => x.h(g.dr)).join('')}</table></div>`).join('');
}
// v342 可填數值或陰性／Normal 的項目（snap，例如 NT-proBNP），這次填的是文字結果
const snapTxt = (it, raw) => !!(it && it.snap && raw != null && raw !== '' && isNaN(parseFloat(String(raw).replace(/^[<>≤≥]\s*/, ''))));
function itemCardHTML(ctx, r, i) {
  const raw = r.values[i.key], sq = snapTxt(i, raw), f = flagOf(raw, sq ? null : rngOf(r, i.key)), st = statusOf(raw, sq ? null : rngOf(r, i.key)), g = GLOSSARY[i.key];
  const d = sq ? '' : deltaTxt(deltaOf(ctx, i.key, r)), rg = sq ? '' : rangeTxt(rngOf(r, i.key));
  const why = f && g ? (f === 'L' ? g.lo : g.hi) : null;
  return `<div class="icard ${f ? 'abn abn-' + f : ''}" data-gloss="${esc(i.key)}">
    <div class="row-between" style="align-items:flex-start">
      <div><div class="ic-abbr">${esc(i.abbr)}</div><div class="muted small">${esc(i.name)}</div></div>
      <div class="ra"><div class="ic-val ${f ? 'flag-' + f : ''}">${esc(raw)}${sq ? '' : `<small> ${esc(otherUnit(r, i) || i.unit)}</small>`}</div>${rg ? `<div class="muted small">參考 ${rg}${rngIsDef(r, i.key) ? '（預設）' : ''}</div>` : ''}</div>
    </div>
    <div class="row-between ic-meta"><span class="muted small">${d ? '比上次 ' + d : ''}${cmpOf(raw) ? `${d ? ' · ' : ''}檢測界限值` : ''}${otherUnit(r, i) ? '單位和平常不同，未列入趨勢比較' : ''}</span><span class="badge ${statusCls(st)}">${FLAG_TXT[st]}</span></div>
    ${g ? `<div class="ic-what">${esc(g.what)}</div>` : ''}
    ${why?.length ? `<div class="ic-why">ⓘ ${f === 'P' ? '陽性代表' : f === 'L' ? '偏低常見原因' : '偏高常見原因'}：${esc(why.slice(0, 3).map(x => x.replace(/^⚠️ ?/, '')).join('；'))}</div>` : ''}
    ${f ? `<div class="ic-care"><b>居家觀察重點</b><div>${esc(careOf(i.key, f)).replace(/⚠️ ?/g, ic('warn', 'ic-s warnic') + ' ')}</div></div>` : ''}
  </div>`;
}
function reportCardsHTML(ctx, r, onlyAbn) {
  let body = '', total = 0, abnTotal = 0;
  for (const sec of repSecs(r)) {
    const g = sec.name, gi = sec.ents.map(e => ctx.items.find(i => i.key === e.k)).filter(i => i && r.values?.[i.key] != null && r.values[i.key] !== '');
    if (!gi.length) continue;
    const ab = gi.filter(i => flagOf(r.values[i.key], rngOf(r, i.key)));
    total += gi.length; abnTotal += ab.length;
    const show = onlyAbn ? ab : gi;
    if (!show.length) continue;
    body += `<div class="grphead"><span>${g}</span>${ab.length ? `<span class="badge bad">${ab.length} 項異常</span>` : ''}</div>${show.map(i => itemCardHTML(ctx, r, i)).join('')}`;
  }
  const ex = r.extras || [], exAb = ex.filter(x => flagOf(x.result));
  total += ex.length; abnTotal += exAb.length;
  const exShow = onlyAbn ? exAb : ex;
  if (exShow.length) body += `<div class="grphead"><span>其他項目</span>${exAb.length ? `<span class="badge bad">${exAb.length} 項異常</span>` : ''}</div>`
    + exShow.map(x => { const f = flagOf(x.result); return `<div class="icard ${f ? 'abn' : ''}"><div class="row-between" style="align-items:flex-start">
      <div class="ic-abbr" style="font-size:16px">${esc(x.name)}</div><div class="ic-val ${f ? 'flag-' + f : ''}">${esc(x.result)}</div></div>
      <div class="row-between ic-meta"><span class="muted small">${esc(x.detail || '')}</span><span class="badge ${statusCls(statusOf(x.result))}">${FLAG_TXT[statusOf(x.result)]}</span></div>
      ${f ? `<div class="ic-care"><b>居家觀察重點</b><div>請帶著這份報告和獸醫討論治療方式，以及需不需要和其他貓隔離。</div></div>` : ''}</div>`; }).join('');
  if (!total) return { html: '', total, abnTotal };
  if (!body) body = '<div class="empty" style="padding:20px">這份報告沒有需要注意的項目</div>';
  return { html: body, total, abnTotal };
}

// v251 選報告格式：血球一台、生化一台、其他（Vcheck、SNAP、血氣、凝血）可複選；perReport 時多一個「之後的報告也用這個格式」
function openTplPicker(cur, onSave, perReport) {
  const ids = new Set(cur), opt = fam => Object.entries(REP_TPLS).filter(([, t]) => t.fam === fam);
  const radio = (fam, name) => `<label class="tplit"><input type="radio" name="${fam}" value="" ${opt(fam).some(([k]) => ids.has(k)) ? '' : 'checked'}><span>${name}</span></label>`
    + opt(fam).map(([k, t]) => `<label class="tplit"><input type="radio" name="${fam}" value="${k}" ${ids.has(k) ? 'checked' : ''}><span>${esc(t.label)}${t.note ? `<small>${esc(t.note)}</small>` : ''}</span></label>`).join('');
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<div class="sheet pksheet" role="dialog" aria-label="報告格式"><div class="grab"></div>
    <h2 style="margin:0 0 4px">報告格式</h2>
    <div class="pklist">
      <div class="pkgrp"><div class="pkhd"><span>血球（CBC）</span></div>${radio('cbc', '沒有血球')}</div>
      <div class="pkgrp"><div class="pkhd"><span>生化</span></div>${radio('chem', '沒有生化')}</div>
      <div class="pkgrp"><div class="pkhd"><span>其他（可複選）</span></div>${opt('extra').map(([k, t]) => `<label class="tplit"><input type="checkbox" name="extra" value="${k}" ${ids.has(k) ? 'checked' : ''}><span>${esc(t.label)}</span></label>`).join('')}</div>
    </div>
    ${perReport ? '<label class="tplit tpldef"><input type="checkbox" id="tpldef"><span>之後的報告也預設用這個格式</span></label>' : ''}
    ${cbarHTML('套用', { ox: 'type="button" data-a="ok"' })}</div>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', e => {
    if (e.target === ov) return close();
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.a === 'cancel') close();
    else if (b.dataset.a === 'ok') {
      const v = n => ov.querySelector(`input[name=${n}]:checked`)?.value;
      const out = [v('cbc'), v('chem'), ...[...ov.querySelectorAll('input[name=extra]:checked')].map(x => x.value)].filter(Boolean);
      const def = !!ov.querySelector('#tpldef')?.checked; close(); onSave(out, def);
    }
  });
}
// 歷次比較「指定項目」：列出這隻貓所有報告驗過的項目，依分類勾選
function openItemPicker(ctx, cols, picked, onApply) {
  const sel = new Set(picked);
  const items = ctx.items.filter(i => cols.some(r => r.values?.[i.key] != null && r.values[i.key] !== ''));
  const exNames = [...new Set(cols.flatMap(r => (r.extras || []).map(x => x.name)))];
  const groups = orderSecs().map(s => [s.name, s.keys.map(k => items.find(i => i.key === k)).filter(Boolean).map(i => [i.key, i.abbr, i.name])]).filter(x => x[1].length);
  if (exNames.length) groups.push(['其他項目', exNames.map(n => ['x:' + n, n, ''])]);
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<div class="sheet pksheet" role="dialog" aria-label="指定比較項目"><div class="grab"></div>
    <div class="row-between"><h2 style="margin:0">指定比較項目</h2><button type="button" class="linkbtn" data-a="clear">全部清除</button></div>
    
    <div class="pklist">${groups.map(([g, list]) => `<div class="pkgrp"><div class="pkhd"><span>${esc(g)}</span><button type="button" class="linkbtn" data-g="${esc(g)}">全選</button></div>
      <div class="pkitems">${list.map(([k, a, n]) => `<label class="pkit"><input type="checkbox" value="${esc(k)}" data-g="${esc(g)}" ${sel.has(k) ? 'checked' : ''}><span><b>${esc(a)}</b>${n ? `<small>${esc(n)}</small>` : ''}</span></label>`).join('')}</div></div>`).join('')}</div>
    ${cbarHTML('', { ox: 'type="button" data-a="ok"' })}</div>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  const boxes = () => [...ov.querySelectorAll('.pkit input')];
  const upd = () => { const n = boxes().filter(b => b.checked).length; const ok = ov.querySelector('[data-a=ok]'); ok.textContent = n ? `比較這 ${n} 項` : '請至少選一項'; ok.disabled = !n; };
  ov.addEventListener('change', upd);
  ov.addEventListener('click', e => {
    if (e.target === ov) return close();
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.g) { const bs = boxes().filter(x => x.dataset.g === b.dataset.g), all = bs.every(x => x.checked); bs.forEach(x => { x.checked = !all; }); upd(); }
    else if (b.dataset.a === 'clear') { boxes().forEach(x => { x.checked = false; }); upd(); }
    else if (b.dataset.a === 'cancel') close();
    else if (b.dataset.a === 'ok') { const keys = boxes().filter(x => x.checked).map(x => x.value); close(); onApply(keys); }
  });
  upd();
}

async function tabReports(ctx, q) {
  const id = ctx.cat.id, view = q.get('view') || 'list';
  // 列表是主頁；點報告進詳情、按「歷次比較」進比較表，兩者都是次頁面，左上角返回列表
  const listURL = catURL(id, { tab: 'reports' });
  const desc = [...ctx.reports].reverse();
  if (!desc.length) return { html: `<div class="empty">還沒有紀錄</div>` };

  if (view === 'list') {
    // 年份分組＋類型篩選、搜尋、只看異常（在畫面上直接篩，不重新載入）
    const nPhotos = await Promise.all(desc.map(r => tx('photos', 'readonly', t => t.objectStore('photos').index('reportId').count(r.id)).catch(() => 0)));
    const kinds = REPORT_KINDS.filter(k => desc.some(r => kindsOf(r).includes(k.k)));   // v345 附加類型也算
    const hay = r => [repTitle(r), ...kindsOf(r).map(k => repKind({ kind: k }).label), r.clinic, r.note, r.date, fmtDate(r.date), ...(r.extras || []).map(x => x.name),
      ...Object.keys(r.values || {}).map(k => ctx.items.find(i => i.key === k)?.abbr || k)].join(' ').toLowerCase();
    let year = '', cards = '';
    desc.forEach((r, i) => {
      const y = r.date.slice(0, 4);
      if (y !== year) { if (year) cards += '</div>'; year = y; cards += `<div class="yearhead logdate" data-year="${y}"><span>${y} 年</span></div><div class="card listgrp" data-year="${y}">`; }
      const nItems = Object.keys(r.values || {}).length + (r.extras || []).length;
      // 標題已經是類型名稱（血液檢查）時，下面不再重複類型
      const meta = [fmtMD(r.date), kindsTxt(r), nItems ? `${nItems} 項檢驗` : '', nPhotos[i] ? `${nPhotos[i]} 個附件` : ''].filter(Boolean).join(' · ');
      cards += `<div class="rswipe" data-id="${r.id}"><button type="button" class="rsdel" data-id="${r.id}" tabindex="-1">${ic('trash')}刪除</button>${lrowHTML({ cls: 'rcard', href: catURL(id, { tab: 'reports', view: 'paged', i }), data: `data-id="${r.id}" data-kind="${kindsOf(r).join(' ')}" data-year="${y}" data-abn="${abnormalKeys(r).length ? 1 : 0}" data-date="${r.date}" data-hay="${esc(hay(r))}"`,
        icon: icOf(repKind(r).icon), title: esc(repTitle(r)), sub: esc(meta) + (clinicOf(r) ? ' · ' + esc(clinicOf(r)) : ''), end: badgeHTML(r) })}</div>`;
    });
    if (year) cards += '</div>';
    return {
      html: `${(() => {   // 主動提醒：可能重複、類型可能不對（v234；原本只有到設定 → 資料整理才看得到）
          const nd = dupGroups(desc, dupReportWhy).length, nk = desc.filter(r => kindMismatch(r)).length;
          if (!nd && !nk) return '';
          return `<a class="note warnnote rdupnote" href="#/dups">${ic('alert', 'ic-s')}<span>${[nd && `有 ${nd} 組報告可能重複`, nk && `${nk} 份報告的類型可能不對`].filter(Boolean).join('、')}，點這裡查看與整理</span><span class="chev">›</span></a>`;
        })()}<div class="rfilter">
          <input type="hidden" id="rq" value="">
          <div class="filters supfilt rfpills">${fpill('全部類型', `<select id="rk" aria-label="類型"><option value="">全部類型</option>${kinds.map(k => `<option value="${k.k}">${k.label}</option>`).join('')}</select>`)}${fpill('全部結果', `<select id="rabn" aria-label="結果"><option value="">全部結果</option>${desc.some(r => abnormalKeys(r).length) ? '<option value="1">只看異常</option>' : ''}</select>`)}${fpill('全部日期', `<select id="rdr" aria-label="日期">${dateOptsHTML('all')}</select>`).replace('class="fpill', 'class="fpill fright')}</div>
          <div class="drange" id="rdrange" hidden><input type="date" id="rd1" aria-label="開始日期"><span>～</span><input type="date" id="rd2" aria-label="結束日期"></div>
        </div>
        <div class="rlist">${cards}</div>${desc.filter(hasData).length > 1 ? `<a class="cmplink" id="cmplink" href="${catURL(id, { tab: 'reports', view: 'all' })}">${ic('table', 'ic-s')}歷次比較 ›</a>` : ''}<div class="empty" id="rnone" hidden style="padding:20px">沒有符合的紀錄</div>`,
      after() {
        let kind = '', abn = false, dFrom = '', dTo = '';   // v513 使用者要求加「全部日期」（和日常紀錄一樣的選項），結果靠右
        const apply = () => {
          const qv = $('#rq').value.trim().toLowerCase();
          const shown = new Set();
          $$('.rcard').forEach(c => {
            const ok = (!kind || c.dataset.kind.split(' ').includes(kind)) && (!abn || c.dataset.abn === '1') && (!dFrom || c.dataset.date >= dFrom) && (!dTo || c.dataset.date <= dTo) && (!qv || c.dataset.hay.includes(qv));
            c.closest('.rswipe').hidden = !ok; if (ok) shown.add(c.dataset.year);
          });
          $$('.yearhead, .listgrp[data-year]').forEach(h => h.hidden = !shown.has(h.dataset.year));
          const cl = $('#cmplink'), fh = $$('.yearhead').find(h => !h.hidden);
          if (cl) { if (fh) fh.appendChild(cl); cl.hidden = !fh; }
          $('#rnone').hidden = shown.size > 0;
        };
        apply();
        // 剛存好的新報告：捲到那一張並閃一下（v195）
        const hl = window._hlReport && $(`.rcard[data-id="${CSS.escape(window._hlReport)}"]`); window._hlReport = null;
        if (hl) { hl.classList.add('hlnew'); setTimeout(() => hl.scrollIntoView({ block: 'center' }), 80); setTimeout(() => hl.classList.remove('hlnew'), 2600); }
        // v494 篩選改成和庫存頁一樣的膠囊下拉（使用者要求）：選了不是「全部」時外框變藍
        const pillSet = sel => { const l = sel.closest('.fpill'); l.querySelector('span').textContent = sel.selectedOptions[0]?.text || ''; l.classList.toggle('on', !!sel.value && sel.value !== 'all'); };
        $('#rk').onchange = e => { kind = e.target.value; pillSet(e.target); apply(); };
        $('#rabn').onchange = e => { abn = e.target.value === '1'; pillSet(e.target); apply(); };
        if ($('#rabn').options.length < 2) $('#rabn').closest('.fpill').remove();   // v528 沒有異常的報告：不列「結果」篩選
        $('#rdr').onchange = e => {
          const v = e.target.value, cus = v === 'custom'; pillSet(e.target);
          $('#rdrange').hidden = !cus;
          if (cus) { dFrom = $('#rd1').value; dTo = $('#rd2').value; } else { dFrom = dateSince(v); dTo = ''; }
          apply();
        };
        const rdSet = () => { dFrom = $('#rd1').value; dTo = $('#rd2').value; $('#rd1').max = dTo; $('#rd2').min = dFrom; apply(); };
        $('#rd1').onchange = rdSet; $('#rd2').onchange = rdSet;
        // 向左滑出現刪除（v220，參考 LINE 留言）
        wireSwipeDel($('.rlist'), async rid => {
          const r = desc.find(x => x.id === rid);
          if (r && await delReportFlow(r)) { toast('已刪除'); route(); }
        });
      },
    };
  }

  if (view === 'all') {
    // 顯示：全部項目／曾經異常／指定項目（指定的項目記在這支手機，每隻貓分開）
    const show = ['all', 'abn', 'pick'].includes(q.get('show')) ? q.get('show') : q.get('abn') === '1' ? 'abn' : 'all';
    const onlyAbn = show === 'abn', grp = show === 'pick' ? '' : (q.get('grp') || '');
    const PK = 'catlab-cmpkeys-' + id;
    let picked = []; try { picked = JSON.parse(lsGet(PK) || '[]'); } catch { picked = []; }
    const pickSet = new Set(picked);
    // 時間範圍：全部／近 1 個月／近半年／近 1 年／近 3 年（舊網址的 2y、custom 照常可用）
    const RNG_M = { '1m': 1, '6m': 6, '1y': 12, '2y': 24, '3y': 36 };
    const rng = q.get('rng') in RNG_M || q.get('rng') === 'custom' ? q.get('rng') : 'all';
    const rf = rng === 'custom' ? (q.get('rf') || '') : RNG_M[rng] ? addMonths(today(), -RNG_M[rng]) : '', rt = rng === 'custom' ? (q.get('rt') || '') : '';
    const allCols = ctx.reports.filter(hasData);
    const cols = allCols.filter(r => (!rf || r.date >= rf) && (!rt || r.date <= rt));
    const exOf = (r, n) => (r.extras || []).find(x => x.name === n);
    let extraNames = [...new Set(cols.flatMap(r => (r.extras || []).map(x => x.name)))]
      .filter(n => !onlyAbn || cols.some(r => (r.extras || []).some(x => x.name === n && flagOf(x.result))));
    let used = ctx.items.filter(i => cols.some(r => r.values?.[i.key] != null && r.values[i.key] !== ''));
    if (onlyAbn) used = used.filter(i => cols.some(r => flagOf(r.values?.[i.key], rngOf(r, i.key))));
    const SECS = orderSecs(), secOf = k => SECS.find(x => x.keys.includes(k))?.name;
    if (grp) used = used.filter(i => secOf(i.key) === grp);
    if (show === 'pick') { used = used.filter(i => pickSet.has(i.key)); extraNames = extraNames.filter(n => pickSet.has('x:' + n)); }
    let rows = '';
    for (const sec of SECS) {
      const g = sec.name, gi = sec.keys.map(k => used.find(i => i.key === k)).filter(Boolean);
      if (!gi.length) continue;
      rows += `<tr class="gh"><th class="sticky">${g}</th>${cols.map((r, k) => `<td class="${k === cols.length - 1 ? 'last' : ''}"></td>`).join('')}</tr>`;
      rows += gi.map(i => `<tr data-key="${esc(i.key)}"><th class="sticky" data-gloss="${esc(i.key)}"><span class="gltap">${esc(i.abbr)}</span><small>${esc(i.unit)}</small></th>
        ${cols.map(r => {
          const raw = r.values?.[i.key], f = flagOf(raw, rngOf(r, i.key));
          const ou = otherUnit(r, i);
          return `<td class="${f ? 'flag-' + f : ''}${r === cols[cols.length - 1] ? ' last' : ''}">${raw != null && raw !== '' ? esc(raw) + flagMark(f) + (ou ? `<small class="muted"> ${esc(ou)}</small>` : '') : '<span class="muted">–</span>'}</td>`;
        }).join('')}</tr>`).join('');
    }
    if (extraNames.length && (!grp || grp === '其他項目')) {
      rows += `<tr class="gh"><th class="sticky">其他項目</th>${cols.map((r, k) => `<td class="${k === cols.length - 1 ? 'last' : ''}"></td>`).join('')}</tr>`;
      rows += extraNames.map(n => `<tr><th class="sticky exname">${esc(n)}</th>${cols.map(r => { const x = exOf(r, n), f = x ? flagOf(x.result) : '';
        return `<td class="${f ? 'flag-' + f : ''}${r === cols[cols.length - 1] ? ' last' : ''}">${x ? esc(x.result) + flagMark(f) : '<span class="muted">–</span>'}</td>`; }).join('')}</tr>`).join('');
    }
    const allUsed = ctx.items.filter(i => cols.some(r => r.values?.[i.key] != null && r.values[i.key] !== ''));
    const grpsHave = SECS.map(x => x.name).filter(g => allUsed.some(i => secOf(i.key) === g)).concat(cols.some(r => (r.extras || []).length) ? ['其他項目'] : []);
    const cu = ch => catURL(id, { tab: 'reports', view: 'all', show: show === 'all' ? '' : show, grp, rng: rng === 'all' ? '' : rng, rf: rng === 'custom' ? rf : '', rt: rng === 'custom' ? rt : '', ...ch });
    const span = cols.length ? `${cols.length} / ${allCols.length} 份報告 · ${fmtDate(cols[0].date.slice(0, 7))} – ${fmtDate(cols[cols.length - 1].date.slice(0, 7))}` : `${allCols.length} 份報告，這段期間沒有`;
    const nPick = show === 'pick' ? used.length + extraNames.length : picked.length;
    return {
      sub: { title: '歷次比較', back: listURL }, fab: '',
      html: `<div class="cmptop">
          <div class="row-between"><span class="muted small">${span}</span><button type="button" class="linkbtn" id="csv">${ic('download', 'ic-s')} 匯出</button></div>
          <div class="chips-nav scroll cmprng"><span class="lbl">期間</span>${[['all', '全部'], ['1m', '近 1 個月'], ['6m', '近半年'], ['1y', '近 1 年'], ['3y', '近 3 年']].map(([k, l]) => `<a class="chipbtn ${k === rng ? 'on' : ''}" href="${cu({ rng: k === 'all' ? '' : k, rf: '', rt: '' })}">${l}</a>`).join('')}</div>
          ${rng === 'custom' ? `<div class="cmpdates"><input type="date" id="rf" value="${esc(rf)}" aria-label="開始日期"><span>～</span><input type="date" id="rt" value="${esc(rt)}" aria-label="結束日期"></div>` : ''}
          <div class="unitseg cmpabn"><a class="${show === 'all' ? 'on' : ''}" href="${cu({ show: '', grp: '' })}">全部項目</a><a class="${show === 'abn' ? 'on' : ''}" href="${cu({ show: 'abn' })}">曾經異常</a><a class="${show === 'pick' ? 'on' : ''}" href="${cu({ show: 'pick', grp: '' })}" id="pickseg">指定項目</a></div>
          ${show === 'pick' ? `<button type="button" class="pickbar" id="pickedit"><span>${picked.length ? `已指定 ${picked.length} 項${nPick < picked.length ? `（這段期間有 ${nPick} 項）` : ''}` : '還沒有指定項目'}</span><b>${picked.length ? '修改' : '選擇項目'} ›</b></button>` : ''}
          ${show !== 'pick' && grpsHave.length > 1 ? `<div class="chips-nav scroll cmpgrp">${[['', '全部分類'], ...grpsHave.map(g => [g, g])].map(([g, l]) => `<a class="chipbtn ${g === grp ? 'on' : ''}" href="${cu({ grp: g })}">${l}</a>`).join('')}</div>` : ''}
        </div>
        <div class="cmpwrap" id="mw"><table class="matrix cmpmx">
          <thead><tr><th class="sticky corner">項目</th>${cols.map((r, k) => `<th class="${k === cols.length - 1 ? 'last' : ''}"><a href="#/report/${encodeURIComponent(r.id)}?from=${encodeURIComponent(location.hash)}"><small>${r.date.slice(0, 4)}</small>${fmtMD(r.date)}</a></th>`).join('')}</tr></thead>
          <tbody>${rows || `<tr><td class="muted" style="text-align:left">沒有符合的項目</td></tr>`}</tbody></table></div>
        `,
      after() {
        const mw = $('#mw'); mw.scrollLeft = mw.scrollWidth; noBounce(mw);
        // 表格填滿到底部選單上方：上下捲動時日期列固定、左右捲動時項目欄固定
        const fit = () => { const nav = $('.bottomnav'), bot = nav && getComputedStyle(nav).display !== 'none' ? nav.getBoundingClientRect().top : innerHeight;
          const land = !$('.cmphint')?.offsetHeight;   // 橫向時說明列藏起來，表格直接到底
          mw.style.maxHeight = Math.max(land ? 160 : 260, bot - mw.getBoundingClientRect().top - (land ? 8 : 34)) + 'px'; };
        // 轉橫向／直向時重新算高度（換頁後舊的監聽會自己失效）
        fit(); if (window._cmpFit) removeEventListener('resize', window._cmpFit);
        window._cmpFit = () => { if (document.body.contains(mw)) fit(); else { removeEventListener('resize', window._cmpFit); window._cmpFit = null; } };
        addEventListener('resize', window._cmpFit);
        const setDates = () => goReplace(cu({ rng: 'custom', rf: $('#rf').value, rt: $('#rt').value }));
        if ($('#rf')) { $('#rf').onchange = setDates; $('#rt').onchange = setDates; }
        const openPick = () => openItemPicker(ctx, allCols, picked, keys => { lsSet(PK, JSON.stringify(keys)); goReplace(cu({ show: 'pick', grp: '' })); });
        if ($('#pickedit')) $('#pickedit').onclick = openPick;
        if (show === 'pick' && !picked.length) openPick();
        $('#csv').onclick = () => {
          const cell = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
          const lines = [['項目', '名稱', '單位', ...cols.map(r => r.date)].map(cell).join(',')];
          used.forEach(i => lines.push([i.abbr, i.name, i.unit, ...cols.map(r => (r.values?.[i.key] ?? '') + (otherUnit(r, i) ? ' ' + otherUnit(r, i) : ''))].map(cell).join(',')));
          extraNames.forEach(n => lines.push([n, '', '', ...cols.map(r => { const x = exOf(r, n); return x ? x.result + (x.detail ? ` (${x.detail})` : '') : ''; })].map(cell).join(',')));
          shareOrDownload(new File(['﻿' + lines.join('\r\n')], `${ctx.cat.name}-血檢-${today()}.csv`, { type: 'text/csv' }));
        };
      },
    };
  }

  // 逐份
  const i = Math.min(Math.max(+q.get('i') || 0, 0), desc.length - 1), r = desc[i], from = q.get('from') || '';
  const nav = `<div class="pager">
    ${i < desc.length - 1 ? `<a class="btn" href="${catURL(id, { tab: 'reports', view: 'paged', i: i + 1, from, style: q.get('style') === 'card' ? 'card' : '' })}">‹ 上一份</a>` : '<span class="btn ghost">‹ 上一份</span>'}
    <span class="muted">${i + 1} / ${desc.length}</span>
    ${i > 0 ? `<a class="btn" href="${catURL(id, { tab: 'reports', view: 'paged', i: i - 1, from, style: q.get('style') === 'card' ? 'card' : '' })}">下一份 ›</a>` : '<span class="btn ghost">下一份 ›</span>'}
  </div>`;
  const photos = byOrder(await dbByIdx('photos', 'reportId', r.id));
  const style = q.get('style') === 'card' ? 'card' : 'table', onlyAbn = q.get('only') === '1';
  const cards = reportCardsHTML(ctx, r, onlyAbn);
  const pu = ch => catURL(id, { tab: 'reports', view: 'paged', i, style: style === 'card' ? 'card' : '', only: onlyAbn ? '1' : '', from, ...ch });
  // v273 同一頁切換編輯模式：右上角「編輯」→ 數值變成輸入框，底部「取消／儲存」，存完回到檢視（不再另開編輯報告頁）
  if (q.get('edit') === '1') return repEditPage(ctx, r, photos, { viewURL: pu({ edit: '' }), from, listURL });
  return {
    sub: { title: '檢查報告', back: from || listURL, action: { href: pu({ edit: '1' }), label: '編輯', icon: 'pencil' } }, fab: '',
    html: nav + `<div id="page">
      <div class="card rephd"><div class="evhead"><span class="evi" aria-hidden="true">${icOf(repKind(r).icon)}</span>
        <div><h2>${esc(repTitle(r))}</h2><div class="muted">${[fmtDate(r.date) + (r.time ? ' ' + esc(r.time) : ''), clinicOf(r) ? esc(clinicOf(r)) : '', kindsTxt(r) ? `<span class="xktag">${esc(kindsTxt(r))}</span>` : '', flagHTML(r)].filter(Boolean).join(' · ')}</div></div></div>
      </div>
      ${r.note ? `<div class="card"><h3>備註</h3><div class="evnote">${esc(r.note)}</div></div>` : ''}
      ${repPhotosView(photos, '原始報告')}
      ${cards.total ? `<div class="row-between" style="margin:4px 0 10px;gap:8px">
        <div class="unitseg"><a class="${style === 'table' ? 'on' : ''}" href="${pu({ style: '' })}">表格</a><a class="${style === 'card' ? 'on' : ''}" href="${pu({ style: 'card' })}">卡片</a></div>
        ${cards.abnTotal || onlyAbn ? `<div class="unitseg"><a class="${!onlyAbn ? 'on' : ''}" href="${pu({ only: '' })}">全部</a><a class="${onlyAbn ? 'on' : ''}" href="${pu({ only: '1' })}">需注意 ${cards.abnTotal}</a></div>` : ''}
      </div>
      ${!r.rows?.length && !Object.entries(r.values || {}).some(([k, v]) => v !== '' && v != null && ctx.items.some(i => i.key === k && !i.qual && !i.snap)) ? '' : `<div class="tplbar">${r.rows?.length ? `<span>照醫院 PDF 的原始順序與名稱</span>` : `<span>報告格式：${esc(tplLabel(tplOf(r)) || '未指定')}</span>`}</div>`}` : ''}
      ${style === 'table' ? reportTablesHTML(ctx, r, onlyAbn) : cards.html}
      ${cards.total ? `<p class="muted small" style="margin-top:14px">一般衛教資訊，請以報告參考範圍與獸醫判讀為準。</p>` : ''}
      ${delBtnHTML('刪除這份報告', 'id="repdel"')}
      </div>`,
    after() {
      // 進編輯模式不多一筆瀏覽紀錄：存完或取消回到檢視時，返回鍵照常回列表
      const ha = $('#hdact'); if (ha) ha.onclick = e => { e.preventDefault(); e.stopPropagation(); goReplace(pu({ edit: '1' })); };
      $('#repdel').onclick = async () => {
        if (!await delReportFlow(r)) return;
        toast('已刪除');
        goReplace(from && /^#\/(cal|cat\/|rec\?sec=(daily|visits|all|abn|vaccines|procs)|event\/)/.test(from) ? from : listURL);
      };
      wireRepPhotosView(photos);   // v397 檢視畫面只能放大看，新增、編輯、刪除、排序在編輯畫面
      // 左右滑換報告（v93）：畫面跟著手指移動，放開超過 1/4 寬或快速滑才換，換頁有滑入動畫；最舊／最新那端有阻力
      const pg = $('#page'), W = () => pg.offsetWidth || window.innerWidth;
      if (window._repSlide) { const d = window._repSlide; window._repSlide = null;
        pg.style.transition = 'none'; pg.style.transform = `translateX(${d > 0 ? 40 : -40}%)`; pg.style.opacity = '0';
        requestAnimationFrame(() => requestAnimationFrame(() => { pg.style.transition = 'transform .28s ease-out, opacity .28s ease-out'; pg.style.transform = ''; pg.style.opacity = ''; })); }
      let st = null;
      const reset = () => { pg.style.transition = 'transform .22s ease-out'; pg.style.transform = ''; };
      pg.addEventListener('touchstart', e => {
        if (e.touches.length > 1 || e.touches[0].clientX <= 22 || e.target.closest(HSCROLL) || e.target.closest('.photos')) { st = null; return; }   // 從左邊緣開始＝返回手勢
        st = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), lock: '' };
      }, { passive: true });
      pg.addEventListener('touchmove', e => {
        if (!st || e.touches.length > 1) return;
        const dx = e.touches[0].clientX - st.x, dy = e.touches[0].clientY - st.y;
        if (!st.lock) { if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return; st.lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y'; }
        if (st.lock !== 'x') return;
        e.preventDefault();
        const ni = dx < 0 ? i + 1 : i - 1, edge = ni < 0 || ni >= desc.length;
        st.dx = edge ? dx / 4 : dx;
        pg.style.transition = 'none'; pg.style.transform = `translateX(${st.dx}px)`;
      }, { passive: false });
      const end = () => {
        if (!st) return;
        const s = st; st = null;
        if (s.lock !== 'x') return;
        const dx = s.dx || 0, ni = dx < 0 ? i + 1 : i - 1, fast = Math.abs(dx) > 40 && Date.now() - s.t < 250;
        if (ni < 0 || ni >= desc.length || !(Math.abs(dx) > W() / 4 || fast)) return reset();
        pg.style.transition = 'transform .2s ease-in, opacity .2s ease-in';
        pg.style.transform = `translateX(${dx < 0 ? -100 : 100}%)`; pg.style.opacity = '0';
        window._repSlide = dx < 0 ? 1 : -1;   // 新的一份從反方向滑進來
        setTimeout(() => { navReplace(catURL(id, { tab: 'reports', view: 'paged', i: ni, from, style: style === 'card' ? 'card' : '', only: onlyAbn ? '1' : '' })); window.scrollTo(0, 0); }, 190);
      };
      pg.addEventListener('touchend', end);
      pg.addEventListener('touchcancel', () => { if (st) { st = null; reset(); } });
    },
  };
}


// v568 報告的基本資料：新增與編輯共用同一張卡片（使用者要求兩個畫面一樣）
// 沒有內建檢驗項目的類型（影像、病理…）不顯示數值項目與 PCR 快選
const ITEMLESS_KINDS = ['imaging', 'path', 'eye', 'dental', 'ortho', 'gene', 'physio'];
const kindHasItems = k => !ITEMLESS_KINDS.includes(k);
function repHeadHTML(d, { auto = false } = {}) {
  const sel = d.sel;
  return `<div class="card rephd">
    <div class="grid2"><label class="field" id="datef"><span>日期</span><input type="date" name="date" required value="${esc(d.date || '')}"></label>${timeFieldHTML(d.time || '')}</div>
    <div class="dwarn" hidden>沒有讀到報告日期，請確認</div>
    <label class="field" id="kindf"><span>報告類型</span><select name="kind">${auto ? `<option value="auto" ${sel === 'auto' ? 'selected' : ''}>自動判斷</option>` : ''}${LAB_KINDS().map(k => `<option value="${k.k}" ${k.k === sel ? 'selected' : ''}>${esc(k.label)}</option>`).join('')}<option value="_custom" ${sel === '_custom' ? 'selected' : ''}>自訂</option></select><small id="kinddesc" hidden></small></label>
    <label class="field" id="knrow" ${sel === '_custom' ? '' : 'hidden'}><span>類型名稱</span><input name="kindName" data-hist="kindName" maxlength="20" value="${esc(d.kindName || '')}"></label>
    <div class="field xkinds" id="exk" ${sel === 'auto' ? 'hidden' : ''}></div>
    <label class="field" id="titlef"><span>名稱</span><input name="title" data-hist="${sel === 'imaging' ? 'imgType' : 'repTitle'}" value="${esc(d.title || '')}" placeholder="${esc(d.ph || '')}"></label>
    <label class="field"><span>醫院</span><input name="rep_lab" data-hist="clinic" value="${esc(d.clinic || '')}"></label>
    <label class="field"><span>備註</span><textarea name="note" class="autogrow">${esc(d.note || '')}</textarea></label>
  </div>`;
}
// 附加類型（收起來，點了展開類型標籤）；xk＝已選的 Set
function drawXkBox(box, main, xk) {
  if (!box) return;
  xk.delete(main); box.hidden = main === 'auto';
  if (main === 'auto') return;
  const open = box.querySelector('details')?.open || false, sel = LAB_KINDS().filter(k => xk.has(k.k)).map(k => k.label);
  box.innerHTML = `<span>附加類型</span><details ${open ? 'open' : ''}><summary><em>${sel.length ? esc(sel.join('、')) : '無'}</em>${ic('chev')}</summary><div class="chips">${LAB_KINDS().filter(k => k.k !== main).map(k => `<button type="button" class="chipbtn ${xk.has(k.k) ? 'on' : ''}" data-xk="${k.k}">${esc(k.label)}</button>`).join('')}</div></details>`;
}
// 名稱的建議清單跟著類型換（影像檢查列出影像種類）
function repTitleHist(root, main) { const t = root.querySelector('input[name=title]'); if (t) t.dataset.hist = main === 'imaging' ? 'imgType' : 'repTitle'; }
// 存檔時：影像檢查的名稱就是影像種類（舊的 imgType／kicon 有名稱後就不用了）
function repImgFix(r) {
  if (r.kind === 'imaging') { if (String(r.title || '').trim()) { delete r.imgType; delete r.kicon; } }
  else { delete r.imgType; delete r.kicon; }
}

// 原始報告卡片（檢視與編輯模式共用）：附件縮圖、加照片、長按排序；附件的修改直接存
const repPhotosCard = photos => `<div class="card"><h3>原始報告</h3>
        <div class="photos media repph">${photos.map(p => attThumb(p)).join('')}<label class="ph addm">${ic('camera')}<small>${CAM_LABEL}</small>${camInput('id="addcam"')}</label><label class="ph addm">${ic('clip')}<small>照片或檔案</small><input type="file" accept="image/*,video/*,application/pdf" multiple hidden id="addph"></label></div>
        </div>`;
// v397 檢視畫面用：只有縮圖，點了放大看（左右滑換張），沒有新增、編輯、刪除、排序；沒有附件就不顯示這張卡片
const repPhotosView = (photos, title) => photos.length ? `<div class="card"><h3>${title}</h3><div class="photos repph">${photos.map(p => attThumb(p)).join('')}</div></div>` : '';
function wireRepPhotosView(photos) { $$('.repph .ph[data-id]').forEach(el => el.onclick = () => openAttachment(photos.find(p => p.id === el.dataset.id), photos)); }
function wireRepPhotos(r, photos, refresh = route) {
  // 檢視器裡可以編輯（裁切、旋轉、放大縮小）或刪除，改完直接存
  const edit = {
    save: (p, blob) => dbPut('photos', { ...p, blob, rev: Date.now() }),
    del: p => dbDel('photos', p.id),
    done: () => refresh(),
  };
  $$('.photos .ph[data-id]').forEach(el => el.onclick = () => openAttachment(photos.find(p => p.id === el.dataset.id), photos, edit));
  $('#addph').onchange = async e => {
    const files = [...e.target.files]; e.target.value = '';
    if (!files.length) return;
    progToast(files.length > 1 ? `處理中 1 / ${files.length}…` : '處理中…');
    // 新照片排在最後：舊照片沒有 order 的，先照目前畫面上的順序補上編號
    if (photos.some(p => !Number.isFinite(p.order))) {
      const fresh = await Promise.all(photos.map((p, k) => freshBlobs({ ...p, order: k })));
      await tx('photos', 'readwrite', t => fresh.forEach(p => t.objectStore('photos').put(p)));
    }
    let n = photos.length - 1;
    for (const [i, f] of files.entries()) {
      if (files.length > 1) progToast(`處理中 ${i + 1} / ${files.length}…`);
      try { const res = await processFile(f, false); await dbPut('photos', { id: uid(), reportId: r.id, order: ++n, ...res.att }); }
      catch (err) { progToast(''); alert(`${f.name || '檔案'} 無法加入：${err.message}`); }
    }
    toast('已加入'); refresh();
  };
  $('#addcam').onchange = $('#addph').onchange;
  const rb = $('.repph');
  if (rb) enableReorder(rb, async ids => {
    if (ids.join() === photos.map(p => p.id).join()) return;
    photos.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    photos.forEach((p, k) => { p.order = k; });
    const fresh = await Promise.all(photos.map(p => freshBlobs(p)));   // 照片另存一份新的（見 db.js freshBlobs）
    await tx('photos', 'readwrite', t => fresh.forEach(p => t.objectStore('photos').put(p)));
    toast('已調整順序');
  });
}

// v273 報告詳情的編輯模式（取代另開的編輯報告頁）：日期、類型、名稱、醫院、備註與每一項數值、參考範圍、其他項目直接在這頁改
function repEditPage(ctx, r, photos, { viewURL, from, listURL }) {
  const st = window._repEditStash?.id === r.id ? window._repEditStash.data : null; window._repEditStash = null;
  const autoTtl = repName({ ...r, title: '' });   // v430 名稱直接帶入目前的自動名稱；沒改的話存檔時不另外存，之後內容改了名稱跟著變
  const d = st || { date: r.date, time: r.time || '', kind: r.kind === 'other' && String(r.kindName || '').trim() ? '_custom' : (r.kind || 'blood'), kindName: r.kindName || '', xk: kindsOf(r).slice(1), title: r.title || (r.kind === 'imaging' && autoTtl) ? repName(r) : '', clinic: r.clinic || '', note: r.note || '',
    vals: Object.fromEntries(Object.entries(r.values || {}).filter(([, v]) => v != null && v !== '').map(([k, v]) => {
      const it = ctx.items.find(i => i.key === k), g = r.ranges?.[k];
      const rg = hasRng(g) ? g : it && !otherUnit(r, it) ? [it.lo, it.hi] : [null, null];
      return [k, { v: String(v), lo: fmtNum(rg[0]), hi: fmtNum(rg[1]) }]; })),
    extras: (r.extras || []).map(x => ({ name: x.name || '', result: x.result || '', detail: x.detail || '' })) };
  const itemOf = k => ctx.items.find(i => i.key === k);
  // 依報告項目順序排（和檢視時一樣），不在清單裡的放最後
  const order = repSecs(r).flatMap(sec => sec.ents.map(e => e.k)).filter(k => !k.startsWith('x:'));
  const keys = Object.keys(d.vals).sort((a, b) => { const ia = order.indexOf(a), ib = order.indexOf(b); return (ia < 0 ? 1e4 : ia) - (ib < 0 ? 1e4 : ib); });
  const unitOf = k => { const it = itemOf(k); return it ? (otherUnit(r, it) || it.unit || '') : ''; };
  const vrow = k => { const it = itemOf(k), x = d.vals[k], f = flagOf(x.v, [numOrNull(x.lo), numOrNull(x.hi)]);
    return `<div class="erow" data-key="${esc(k)}"><div class="enm"><b>${esc(it ? it.abbr : k.replace(/^C_/, ''))}</b><small>${esc([it?.name, unitOf(k)].filter(Boolean).join(' · '))}</small></div>
      <div class="ev"><input class="val ${f ? 'flag-' + f : ''}" value="${esc(x.v)}" autocomplete="off" aria-label="結果"></div>
      <div class="erg"><input class="lo" value="${esc(x.lo)}" inputmode="decimal" placeholder="下限" aria-label="下限"><span>–</span><input class="hi" value="${esc(x.hi)}" inputmode="decimal" placeholder="上限" aria-label="上限"></div>
      <button type="button" class="ebdel" data-del="${esc(k)}" aria-label="移除">${ic('trash', 'ic-s')}</button></div>`; };
  const xrow = (x, n) => `<div class="exrow" data-n="${n}"><input class="xn" data-hist="exName" value="${esc(x.name)}" placeholder="項目名稱" autocomplete="off">
      <input class="xr" value="${esc(x.result)}" placeholder="結果（陰性、陽性、數值）" autocomplete="off"><input class="xd" value="${esc(x.detail)}" placeholder="說明或參考範圍" autocomplete="off">
      <button type="button" class="ebdel" data-xdel="${n}" aria-label="移除">${ic('trash', 'ic-s')}</button></div>`;
  return {
    sub: { title: '編輯檢查報告', back: viewURL }, fab: '',
    html: `<div id="repedit">
      ${repHeadHTML({ ...d, sel: d.kind, title: d.title || autoTtl, ph: autoTtl })}
      ${!r.rows?.length && Object.entries(r.values || {}).some(([k, v]) => v !== '' && v != null && ctx.items.some(i => i.key === k && !i.qual && !i.snap)) ? `<div class="tplbar"><span>報告格式：${esc(tplLabel(tplOf(r)) || '未指定')}</span><button type="button" class="linkbtn" id="tplch">更改</button></div>` : ''}
      ${repPhotosCard(photos)}
      <div class="card" id="enum"><div class="row-between"><h3 style="margin:0">數值項目</h3><span class="muted small">結果｜參考範圍</span></div>
        <div id="erows">${keys.map(vrow).join('')}</div>
        <button type="button" class="btn tint block" id="eadd" style="margin-top:12px">${ic('plus', 'ic-s')} 新增項目</button></div>
      <div class="card"><h3>其他項目</h3>
        <div id="exrows">${d.extras.map(xrow).join('')}</div>
        <button type="button" class="btn tint block" id="exadd" style="margin-top:10px">${ic('plus', 'ic-s')} 新增其他項目</button></div>
      <a class="linkrow" id="eocr" href="#/report/${encodeURIComponent(r.id)}/edit">${ic('viewfinder', 'ic-s')}<span>用照片辨識或貼上報告文字補上數值</span>›</a>
      ${delBtnHTML('刪除這份報告', 'id="repdel"')}
      <div class="savebar"><div class="sbbtns"><button type="button" class="btn" id="ecancel">取消</button><button type="button" class="btn primary" id="esave">儲存</button></div></div>
      </div>`,
    after() {
      let dirty = !!st;
      const box = $('#repedit');
      const read = () => {
        const vals = {}; $$('#erows .erow').forEach(row => { vals[row.dataset.key] = { v: $('.val', row).value.trim(), lo: $('.lo', row).value.trim(), hi: $('.hi', row).value.trim() }; });
        const g = n => box.querySelector(`[name=${n}]`).value.trim();
        return { date: g('date'), time: g('time'), kind: g('kind'), kindName: g('kindName'), xk: $$('#exk [data-xk].on').map(b => b.dataset.xk), title: g('title'), clinic: g('rep_lab'), note: g('note'), vals,
          extras: $$('#exrows .exrow').map(row => ({ name: $('.xn', row).value, result: $('.xr', row).value, detail: $('.xd', row).value })) };
      };
      const mark = () => { dirty = true; window._formDirty = true; };
      if (dirty) window._formDirty = true;
      // v345 附加類型
      const xk = new Set(d.xk || []);
      const kSel = box.querySelector('select[name=kind]'), mainK = () => kSel.value === '_custom' ? 'other' : kSel.value;
      const drawXk = () => drawXkBox($('#exk'), mainK(), xk);
      // v568 沒有內建項目的類型（影像檢查等）不顯示數值項目；已經有數值時照樣顯示
      const onKind = () => { drawXk(); $('#knrow').hidden = kSel.value !== '_custom'; repTitleHist(box, mainK());
        const show = kindHasItems(mainK()) || $$('#erows .erow').length > 0; $('#enum').hidden = !show; $('#eocr').hidden = !kindHasItems(mainK()); };
      onKind(); wireTimeField(box);
      $('#exk').onclick = e => { const b = e.target.closest('[data-xk]'); if (!b) return; xk.has(b.dataset.xk) ? xk.delete(b.dataset.xk) : xk.add(b.dataset.xk); mark(); drawXk(); };
      kSel.addEventListener('change', onKind);
      box.addEventListener('input', e => { mark();
        const row = e.target.closest('.erow'); if (!row) return;
        const v = $('.val', row), f = flagOf(v.value.trim(), [numOrNull($('.lo', row).value.trim()), numOrNull($('.hi', row).value.trim())]);
        v.className = 'val' + (f ? ' flag-' + f : ''); });
      box.addEventListener('change', mark);
      // 附件的修改直接存；重新整理畫面前先把還沒存的欄位記下來
      const keep = () => { window._repEditStash = { id: r.id, data: dirty ? read() : null }; if (!dirty) window._repEditStash = null; route(); };
      wireRepPhotos(r, photos, keep);
      // v397 報告格式從檢視畫面移到編輯畫面（選了直接存，和附件一樣）
      if ($('#tplch')) $('#tplch').onclick = () => openTplPicker(tplOf(r), async (ids, def) => {
        const cur = await dbGet('reports', r.id); if (!cur) return;
        cur.tpl = ids; cur.updatedAt = Date.now(); await dbPut('reports', cur);
        if (def) { await dbPut('kv', ids, 'repTpl'); TPL_NOW = ids.length ? ids : TPL_DEF; }
        toast(def ? '已套用，之後的報告也會用這個格式' : '已套用'); keep();
      }, true);
      $('#erows').addEventListener('click', e => { const b = e.target.closest('[data-del]'); if (!b) return; b.closest('.erow').remove(); mark(); });
      $('#exrows').addEventListener('click', e => { const b = e.target.closest('[data-xdel]'); if (!b) return; b.closest('.exrow').remove(); mark(); });
      $('#exadd').onclick = () => { $('#exrows').insertAdjacentHTML('beforeend', xrow({ name: '', result: '', detail: '' }, Date.now())); $('#exrows .exrow:last-child .xn').focus(); mark(); };
      $('#eadd').onclick = () => {
        const have = new Set($$('#erows .erow').map(x => x.dataset.key));
        const groups = orderSecs().map(sec => [sec.name, sec.keys.map(itemOf).filter(it => it && !have.has(it.key) && it.key !== 'WEIGHT')]).filter(g => g[1].length);
        const ov = document.createElement('div'); ov.className = 'sheet-ov';
        ov.innerHTML = `<div class="sheet" role="dialog" aria-label="新增項目"><div class="grab"></div><h2 style="margin:0 0 10px">新增項目</h2>
          <label class="field"><span>項目</span><select id="nk">${groups.map(([g, list]) => `<optgroup label="${esc(g)}">${list.map(it => `<option value="${esc(it.key)}">${esc(it.abbr)}　${esc(it.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
          <label class="field"><span>結果</span><input id="nv" inputmode="decimal" autocomplete="off"></label>
          ${cbarHTML('加入', { ox: 'type="button" data-a="ok"' })}</div>`;
        document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('on'));
        const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
        ov.addEventListener('click', e => {
          if (e.target === ov) return close();
          const b = e.target.closest('button'); if (!b) return;
          if (b.dataset.a === 'cancel') return close();
          const k = $('#nk', ov).value, v = $('#nv', ov).value.trim(), it = itemOf(k); if (!k) return close();
          d.vals[k] = { v, lo: fmtNum(it?.lo), hi: fmtNum(it?.hi) };
          $('#erows').querySelector('.muted')?.remove();
          $('#erows').insertAdjacentHTML('beforeend', vrow(k)); mark(); close();
          $(`#erows .erow[data-key="${CSS.escape(k)}"] .val`)?.focus();
        });
      };
      const leave = () => { window._formDirty = false; navReplace(viewURL); };
      const cancel = async () => { if (dirty && !await askConfirm('放棄這次的修改？', { ok: '放棄修改', cancel: '取消', danger: true })) return; leave(); };
      $('#ecancel').onclick = cancel;
      const bk = $('#back'); if (bk) bk.onclick = e => { e.preventDefault(); e.stopPropagation(); cancel(); };
      $('#repdel').onclick = async () => {
        if (!await delReportFlow(r)) return;
        window._formDirty = false; toast('已刪除');
        goReplace(from && /^#\/(cal|cat\/|rec\?sec=(daily|visits|all|abn|vaccines|procs)|event\/)/.test(from) ? from : listURL);
      };
      let saving = false;
      $('#esave').onclick = async () => {
        if (saving) return;
        const x = read();
        if (!x.date) { toast('請填報告日期'); box.querySelector('[name=date]').focus(); return; }
        if (x.kind === '_custom' && !x.kindName) { toast('請填寫類型名稱'); box.querySelector('[name=kindName]').focus(); return; }
        const cur = await dbGet('reports', r.id); if (!cur) { alert('找不到這份報告，可能已經被刪除'); return; }
        const values = {}, ranges = {}, bad = [];
        for (const [k, o] of Object.entries(x.vals)) {
          const v = o.v.replace(/[,，]/g, '.'); if (!v) continue;
          if (!/^[<>≤≥]?\s*-?\d+(\.\d+)?$/.test(v) && !isQualText(v)) bad.push(itemOf(k)?.abbr || k);
          values[k] = v; ranges[k] = [numOrNull(o.lo), numOrNull(o.hi)];
        }
        const kd = x.kind === '_custom' ? 'other' : x.kind;
        const nr = { ...cur, date: x.date, time: x.time, kind: kd, extraKinds: x.xk, title: x.title === autoTtl && kd !== 'imaging' ? '' : x.title, clinic: x.clinic, note: x.note, values, ranges,
          extras: x.extras.map(e => ({ name: e.name.trim(), result: e.result.trim(), detail: e.detail.trim() })).filter(e => e.name) };
        if (!nr.time) delete nr.time;
        if (x.kind === '_custom') nr.kindName = x.kindName; else delete nr.kindName;
        repImgFix(nr);
        if (nr.units) { const u = Object.fromEntries(Object.entries(nr.units).filter(([k]) => k in values)); if (Object.keys(u).length) nr.units = u; else delete nr.units; }
        if (bad.length && !await askConfirm(`這些項目不是單純的數字或陰性／陽性：${bad.join('、')}\n仍要儲存嗎？（不會畫進趨勢圖）`, { ok: '確認儲存' })) return;
        if (!await askKindFix(nr)) return;
        nr.extraKinds = kindsOf(nr).slice(1); if (!nr.extraKinds.length) delete nr.extraKinds;
        saving = true; $('#esave').disabled = true;
        try { nr.updatedAt = new Date().toISOString(); await dbPut('reports', nr); }
        catch (err) { saving = false; $('#esave').disabled = false; return alert('儲存失敗：' + err.message); }
        window._formDirty = false; toast('已儲存');
        // 日期改了順序會變：用報告 id 找回同一份
        navReplace(nr.date === r.date ? viewURL : `#/report/${encodeURIComponent(r.id)}${from ? '?from=' + encodeURIComponent(from) : ''}`);
      };
    },
  };
}

// 刪除報告：兩次確認（v220），確定後刪掉報告與附件，回傳是否刪除
async function delReportFlow(r) {
  if (!await askConfirm('', { ok: '刪除', danger: true })) return false;   // v415 只問一次「最後確認」
  await deleteReport(r.id);
  return true;
}

// 列表卡片向左滑出現刪除鍵；同時只開一張，點其他地方收回
function wireSwipeDel(box, onDel) {
  if (!box) return;
  const W = 88;
  let open = null, cur = null, x0 = 0, y0 = 0, dx = 0, dir = '', base = 0, moved = false;
  const set = (w, x, anim) => { const a = w.querySelector('.rcard'); a.style.transition = anim ? 'transform .2s' : 'none'; a.style.transform = x ? `translateX(${x}px)` : ''; w.classList.toggle('open', x < 0); };
  const close = (anim = true) => { if (open) set(open, 0, anim); open = null; };
  box.addEventListener('touchstart', e => {
    const w = e.target.closest('.rswipe'); if (!w || e.touches.length > 1) return;
    if (e.target.closest('.rsdel')) return;
    if (open && open !== w) close();
    cur = w; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; dir = ''; moved = false;
    base = open === w ? -W : 0;
  }, { passive: true });
  box.addEventListener('touchmove', e => {
    if (!cur) return;
    const t = e.touches[0], mx = t.clientX - x0, my = t.clientY - y0;
    if (!dir) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; dir = Math.abs(mx) > Math.abs(my) ? 'h' : 'v'; }
    if (dir !== 'h') { cur = null; return; }
    moved = true; e.preventDefault();
    dx = Math.min(0, Math.max(-W - 30, base + mx));
    set(cur, dx, false);
  }, { passive: false });
  box.addEventListener('touchend', () => {
    if (!cur || !moved) { cur = null; return; }
    const w = cur; cur = null;
    if (dx < -W / 2) { set(w, -W, true); open = w; } else { set(w, 0, true); if (open === w) open = null; }
  });
  // 滑過、或有一張開著時點卡片：只收回，不打開報告
  box.addEventListener('click', e => {
    const a = e.target.closest('.rcard');
    if (a && (moved || open)) { e.preventDefault(); e.stopPropagation(); moved = false; close(); return; }
    const b = e.target.closest('.rsdel');
    if (b) { e.preventDefault(); const id = b.dataset.id; onDel(id).finally(() => close()); }
  }, true);
  document.addEventListener('touchstart', e => { if (open && !e.target.closest('.rswipe.open')) close(); }, { passive: true });
}
