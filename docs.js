'use strict';
/* 文件（v344）：收據、晶片登記、疫苗證明、保險、合約等貓咪的相關文件。
   存成報告 kind 'doc'（reports 物件庫，附件照樣放 photos、reportId＝這份文件），所以備份、還原、最近刪除、搜尋都照常；
   loadCat 的 ctx.reports 不含文件（檢查報告、圖表、歷次比較、總覽都不會出現），文件另外在 ctx.docs。
   紀錄 → 文件 #/rec?sec=docs&cat=；新增 #/doc/new?cat=；v395 詳情 #/doc/:id（標題、附件、備註，右上編輯、最下方刪除）、編輯 #/doc/:id/edit */

const DOC_NAMES = ['收據', '晶片登記', '疫苗證明', '健康證明', '保險', '領養合約', '血統證明', '其他'];
// v528 文件類型：名稱裡有哪個常用名稱就歸哪類（「晶片登記證明」→晶片登記、「寵物保險保單」→保險、「購買合約」→領養合約以外的合約歸其他）
const docTypeOf = r => { const t = String(r.title || ''); return DOC_NAMES.find(n => n !== '其他' && t.includes(n)) || '其他'; };
const isDocRep = r => r && r.kind === 'doc';
// 以前用「其他」只存檔案的報告（沒有任何數值、其他項目）：可以一次移到文件
const looseDoc = r => r && r.kind === 'other' && !Object.values(r.values || {}).some(v => v !== '' && v != null) && !(r.extras || []).some(x => x && (x.name || x.result));

async function viewDocs(cats, cur, head) {
  const byId = Object.fromEntries(cats.map(c => [c.id, c]));
  const [reports, media] = await Promise.all([dbAll('reports'), dbAll('photos')]);
  const mediaOf = {}; media.forEach(p => { (mediaOf[p.reportId] ||= []).push(p); });
  const mine = r => byId[r.catId] && (cur === 'all' || r.catId === cur);
  // v528 使用者要求：文件也可以篩選日期（和日常紀錄同一組選項、同一種膠囊下拉，網址 range=&from=&to=）
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  const range = q.get('range') || 'all', custom = range === 'custom';
  const dFrom = custom ? q.get('from') || '' : dateSince(range), dTo = custom ? q.get('to') || '' : '';
  const sort = pvTopV() === 'B' && q.get('sort') === 'asc' ? 'asc' : '';
  const dtype = q.get('dtype') || '';   // v528 使用者選 C：文件類型（照新增時的名稱自動分類）
  const url = ch => '#/rec?' + new URLSearchParams(Object.entries({ sec: 'docs', cat: q.get('cat') || '', range, ...(custom ? { from: dFrom, to: dTo } : {}), dtype, sort, ...ch }).filter(([k, v]) => v && !(k === 'range' && v === 'all'))).toString();
  const all = reports.filter(r => isDocRep(r) && mine(r));
  const list = all.filter(r => (!dtype || docTypeOf(r) === dtype) && (!dFrom || (r.date || '') >= dFrom) && (!dTo || (r.date || '') <= dTo)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
  if (sort === 'asc') list.reverse();
  const loose = reports.filter(r => looseDoc(r) && mine(r));
  const here = location.hash;
  let h = head;
  if (loose.length) h += `<div class="card docmove"><div><b>檢查報告裡有 ${loose.length} 份只存檔案的「其他」報告</b><div class="muted small">${esc(loose.slice(0, 4).map(r => repTitle(r)).join('、'))}${loose.length > 4 ? '…' : ''}，要移到文件嗎？</div></div>
    <button type="button" class="btn sm tint" id="docmove">移至文件</button></div>`;
  const dtHave = new Set(all.map(docTypeOf)), dtList = DOC_NAMES.filter(n => dtHave.has(n) || n === dtype);
  const pDt = dtList.length > 1 || dtype ? fpill('', `<select id="fdt" aria-label="文件類型"><option value="">全部類型</option>${dtList.map(n => `<option value="${n}" ${n === dtype ? 'selected' : ''}>${n}</option>`).join('')}</select>`) : '';
  if (all.length) h += `<div class="filters supfilt rfpills">${pDt || topLeftHTML(list.length, '份', sort)}${fpill('', `<select id="fr" aria-label="日期">${dateOptsHTML(range)}</select>`, range !== 'all').replace('class="fpill', 'class="fpill fright')}</div>
    ${custom ? `<div class="drange"><input type="date" id="fd1" value="${dFrom}" max="${dTo || ''}" aria-label="開始日期"><span>～</span><input type="date" id="fd2" value="${dTo}" min="${dFrom || ''}" aria-label="結束日期"></div>` : ''}`;
  if (all.length && !list.length) h += `<div class="empty"><div class="big">${ic('folder')}</div>${dtype && !dFrom && !dTo ? `沒有${dtype}文件` : '沒有符合的文件'}<br><a class="btn sm tint" style="margin-top:12px" href="${url({ dtype: '', range: 'all', from: '', to: '' })}">顯示全部</a></div>`;
  else if (!list.length) h += `<div class="empty"><div class="big">${ic('folder')}</div>還沒有文件<br><small>收據、晶片登記、疫苗證明、保險、合約等，可以拍照或選 PDF 存在這裡</small></div>`;
  let year = '';
  for (const r of list) {
    const y = (r.date || '').slice(0, 4);
    if (y !== year) { if (year) h += '</div>'; year = y; h += `<div class="logdate">${y ? y + ' 年' : '沒有日期'}</div><div class="card listgrp">`; }
    const c = byId[r.catId], md = mediaOf[r.id];
    // v458 和其他紀錄列表同一種列：第二行「11月29日 · 備註第一行」，右邊第一個附件的縮圖
    h += lrowHTML({ href: `#/doc/${encodeURIComponent(r.id)}?from=${encodeURIComponent(here)}`, icon: icOf(repKind(r).icon), title: esc(r.title || '文件'),
      chip: cur === 'all' ? ctagOf(c) : '', sub: esc([r.date ? fmtMD(r.date) : '', (r.note || '').split('\n')[0] || (md && !showThumbs() ? `附件 ${md.length} 個` : '')].filter(Boolean).join(' · ')),
      end: listThumb(md) });
  }
  if (list.length) h += '</div>';
  h += `<a class="fab" href="#" id="adddoc">＋ 新增文件</a>`;
  render(h, { title: '紀錄', em: true });
  $$('.rfpills select').forEach(sel => { const l = sel.closest('.fpill'); l.querySelector('span').textContent = sel.selectedOptions[0]?.text || ''; l.classList.toggle('on', sel.id === 'fr' ? sel.value !== 'all' : !!sel.value); });
  if ($('#fdt')) $('#fdt').onchange = ev => navReplace(url({ dtype: ev.target.value }));
  if ($('#fsort')) $('#fsort').onchange = ev => navReplace(url({ sort: ev.target.value }));
  if ($('#fr')) {
    $('#fr').onchange = ev => navReplace(url(ev.target.value === 'custom' ? { range: 'custom', from: dFrom || addDays(today(), -29), to: dTo || today() } : { range: ev.target.value, from: '', to: '' }));
    if ($('#fd1')) { $('#fd1').onchange = ev => navReplace(url({ from: ev.target.value })); $('#fd2').onchange = ev => navReplace(url({ to: ev.target.value })); }
  }
  $('#adddoc').onclick = async ev => {
    ev.preventDefault();
    let id = cur;
    if (cur === 'all') { id = cats.length === 1 ? cats[0].id : await askChoice('新增文件', '是哪一隻貓咪的文件？', cats.map(c => ({ k: c.id, label: c.name }))); if (!id) return; }
    location.hash = `#/doc/new?cat=${encodeURIComponent(id)}&from=${encodeURIComponent(here)}`;
  };
  const mv = $('#docmove');
  if (mv) mv.onclick = async () => {
    if (!await askConfirm(`把這 ${loose.length} 份移到「文件」？\n${loose.map(r => `${r.date ? fmtDate(r.date) + ' ' : ''}${repTitle(r)}`).join('\n')}\n附件與內容不變，只是不再出現在檢查報告裡。`, { ok: '移至文件' })) return;
    await tx('reports', 'readwrite', t => loose.forEach(r => t.objectStore('reports').put({ ...r, kind: 'doc', title: r.title || '文件' })));
    toast('已移至文件'); route();
  };
}

async function viewDocForm(id, q) {
  const cats = sortCats(await dbAll('cats'));
  if (!cats.length) return goReplace('#/');
  const old = id ? await dbGet('reports', id) : null;
  if (id && !old) return goReplace('#/rec?sec=docs');
  const r = old || { id: uid(), catId: cats.some(c => c.id === q.get('cat')) ? q.get('cat') : cats[0].id, kind: 'doc', title: '', date: today(), clinic: '', note: '', values: {}, ranges: {}, extras: [], createdAt: new Date().toISOString() };
  const from = /^#\/(rec\?|search|cal|cat\/)/.test(q.get('from') || '') ? q.get('from') : '';
  const listURL = from || `#/rec?sec=docs&cat=${encodeURIComponent(r.catId)}`;
  const viewURL = id ? `#/doc/${encodeURIComponent(id)}${from ? '?from=' + encodeURIComponent(from) : ''}` : '';
  const photos = id ? byOrder(await dbByIdx('photos', 'reportId', id)) : [];
  render(`<form id="docf" class="card" autocomplete="off">
      ${cats.length > 1 ? `<label class="field"><span>貓咪</span><select name="catId">${cats.map(c => `<option value="${esc(c.id)}" ${c.id === r.catId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>` : ''}
      <label class="field"><span>文件名稱 *</span><input name="doc_ttl" data-hist="docTitle" value="${esc(r.title || '')}" placeholder="例如：晶片登記證明" required></label>
      <div class="chips vreason" id="docnm">${DOC_NAMES.map(n => `<button type="button" class="chipbtn" data-dn="${n}">${n}</button>`).join('')}</div>
      <label class="field"><span>日期<em class="opt">選填</em></span><input type="date" name="date" value="${esc(r.date || '')}"></label>
      <label class="field"><span>備註<em class="opt">選填</em></span><textarea name="note" class="autogrow" placeholder="金額、單位、號碼等">${esc(r.note || '')}</textarea></label>
      <div class="field" id="docmedia"></div>
    </form>
    ${id ? delBtnHTML('刪除這份文件', 'id="docdel"') : ''}
    <div class="savebar"><div class="sbbtns"><button type="button" class="btn" id="doccancel">取消</button><button type="button" class="btn primary" id="docsave">儲存</button></div></div>`,
    { title: id ? '編輯文件' : '新增文件', back: viewURL || listURL });
  const f = $('#docf'), el = n => f.elements.namedItem(n);
  const media = mediaField($('#docmedia'), photos, r.id);
  let dirty = false; const mark = () => { dirty = true; window._formDirty = true; };
  f.addEventListener('input', mark); f.addEventListener('change', mark);
  const syncNm = () => { const v = el('doc_ttl').value.trim(); $$('#docnm [data-dn]').forEach(b => b.classList.toggle('on', b.dataset.dn === v)); };
  syncNm(); el('doc_ttl').addEventListener('input', syncNm);
  $('#docnm').onclick = ev => { const b = ev.target.closest('[data-dn]'); if (!b) return; if (b.dataset.dn === '其他') { el('doc_ttl').focus(); return; } el('doc_ttl').value = b.dataset.dn; mark(); syncNm(); };   // v484「其他」只把游標移到名稱
  const leave = () => { window._formDirty = false; location.hash = viewURL ? backTo(viewURL) : backTo(listURL); };
  const gone = () => { window._formDirty = false; location.hash = backTo(listURL, `/doc/${id}`); };
  $('#doccancel').onclick = async () => {
    if ((dirty || media.added.length || media.removed.size || media.reordered) && !await askConfirm('放棄這次的修改？', { ok: '放棄修改', cancel: '取消', danger: true })) return;
    leave();
  };
  $('#docsave').onclick = async () => {
    const title = el('doc_ttl').value.trim();
    if (!title) { el('doc_ttl').focus(); return toast('請填文件名稱'); }
    if (media.busy) return toast('附件還在處理中，請稍候');
    const rec = { ...r, kind: 'doc', title, catId: el('catId')?.value || r.catId, date: el('date').value || '', note: el('note').value.trim() };
    try {
      const puts = await mediaPuts(media, rec.id);   // v439 含調整過的順序
      await tx(['reports', 'photos'], 'readwrite', t => {
        t.objectStore('reports').put(rec);
        media.removed.forEach(pid => t.objectStore('photos').delete(pid));
        puts.forEach(p => t.objectStore('photos').put(p));
      });
    } catch (e) { logIssue('error', '文件儲存失敗', String(e?.message || e)); return toast('儲存失敗：' + (e?.message || e)); }
    toast('已儲存'); leave();
  };
  const del = $('#docdel');
  if (del) del.onclick = async () => {
    const n = photos.length;
    if (!await askConfirm(`刪除「${r.title || '文件'}」？${n ? `\n${n} 個附件會一起刪除。` : ''}\n${TRASH_NOTE}`, { ok: '刪除', danger: true })) return;
    await deleteReport(r.id);
    toast(`已刪除（${TRASH_DAYS} 天內可在「最近刪除」還原）`); gone();
  };
}

/* v395 文件詳情：和讀報告一樣——上方標題（文件名稱、日期、貓咪），接著附件（圖片或 PDF，點了放大、左右滑換張，可以加入、長按排序），
   再來備註；右上角「編輯」，最下方「刪除這份文件」 */
async function viewDocView(id, q) {
  const r = await dbGet('reports', id);
  if (!r || r.kind !== 'doc') return goReplace('#/rec?sec=docs');
  const cat = await dbGet('cats', r.catId);
  const from = /^#\/(rec\?|search|cal|cat\/)/.test(q.get('from') || '') ? q.get('from') : '';
  const listURL = from || `#/rec?sec=docs&cat=${encodeURIComponent(r.catId)}`;
  const photos = byOrder(await dbByIdx('photos', 'reportId', id));
  const meta = [r.date ? fmtDate(r.date) : '', cat?.name || ''].filter(Boolean).join(' · ');
  render(`<div class="card evhead dochead"><span class="evi" aria-hidden="true">${ic('doc')}</span>
      <div><h2>${esc(r.title || '文件')}</h2>${meta ? `<div class="muted">${esc(meta)}</div>` : ''}</div></div>
    ${repPhotosView(photos, '附件')}
    <div class="card"><h3>備註</h3>${r.note ? `<div class="evnote">${esc(r.note)}</div>` : '<div class="muted">無</div>'}</div>
    ${delBtnHTML('刪除這份文件', 'id="docdel"')}`,
    { title: '文件', back: listURL, action: { href: `#/doc/${encodeURIComponent(id)}/edit${from ? '?from=' + encodeURIComponent(from) : ''}`, label: '編輯', icon: 'pencil' } });
  wireRepPhotosView(photos);   // v397 檢視畫面只能放大看，改附件請按右上角「編輯」
  $('#docdel').onclick = async () => {
    const n = photos.length;
    if (!await askConfirm(`刪除「${r.title || '文件'}」？${n ? `\n${n} 個附件會一起刪除。` : ''}\n${TRASH_NOTE}`, { ok: '刪除', danger: true })) return;
    await deleteReport(r.id);
    toast(`已刪除（${TRASH_DAYS} 天內可在「最近刪除」還原）`);
    location.hash = backTo(listURL, `/doc/${id}`);
  };
}
