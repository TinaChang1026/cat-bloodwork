'use strict';
/* 文件（v344）：收據、晶片登記、疫苗證明、保險、合約等貓咪的相關文件。
   存成報告 kind 'doc'（reports 物件庫，附件照樣放 photos、reportId＝這份文件），所以備份、還原、最近刪除、搜尋都照常；
   loadCat 的 ctx.reports 不含文件（檢查報告、圖表、歷次比較、總覽都不會出現），文件另外在 ctx.docs。
   紀錄 → 文件 #/rec?sec=docs&cat=；新增 #/doc/new?cat=；v395 詳情 #/doc/:id（標題、附件、備註，右上編輯、最下方刪除）、編輯 #/doc/:id/edit */

const DOC_NAMES = ['收據', '晶片登記', '疫苗證明', '健康證明', '保險', '領養合約', '血統證明', '其他'];
const isDocRep = r => r && r.kind === 'doc';
// 以前用「其他」只存檔案的報告（沒有任何數值、其他項目）：可以一次移到文件
const looseDoc = r => r && r.kind === 'other' && !Object.values(r.values || {}).some(v => v !== '' && v != null) && !(r.extras || []).some(x => x && (x.name || x.result));

async function viewDocs(cats, cur, head) {
  const byId = Object.fromEntries(cats.map(c => [c.id, c]));
  const [reports, media] = await Promise.all([dbAll('reports'), dbAll('photos')]);
  const nMedia = {}; media.forEach(p => { nMedia[p.reportId] = (nMedia[p.reportId] || 0) + 1; });
  const mine = r => byId[r.catId] && (cur === 'all' || r.catId === cur);
  const list = reports.filter(r => isDocRep(r) && mine(r)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
  const loose = reports.filter(r => looseDoc(r) && mine(r));
  const here = location.hash;
  let h = head;
  if (loose.length) h += `<div class="card docmove"><div><b>檢查報告裡有 ${loose.length} 份只存檔案的「其他」報告</b><div class="muted small">${esc(loose.slice(0, 4).map(r => repTitle(r)).join('、'))}${loose.length > 4 ? '…' : ''}，要移到文件嗎？</div></div>
    <button type="button" class="btn sm tint" id="docmove">移到文件</button></div>`;
  if (!list.length) h += `<div class="empty"><div class="big">${ic('folder')}</div>還沒有文件<br><small>收據、晶片登記、疫苗證明、保險、合約等，可以拍照或選 PDF 存在這裡</small></div>`;
  let year = '';
  for (const r of list) {
    const y = (r.date || '').slice(0, 4);
    if (y !== year) { if (year) h += '</div>'; year = y; h += `<div class="sec">${y || '沒有日期'}</div><div class="card vcard">`; }
    const c = byId[r.catId];
    h += `<a class="vrow" href="#/doc/${encodeURIComponent(r.id)}?from=${encodeURIComponent(here)}"><div class="vdate"><b>${r.date ? fmtMD(r.date) : '—'}</b></div>
      <div class="vmain"><b>${esc(r.title || '文件')}</b>${cur === 'all' ? ` <span class="catchip">${avatarHTML(c, 20)}${esc(c.name)}</span>` : ''}
        ${r.note ? `<div class="muted small clamp1">${esc(r.note)}</div>` : ''}
        ${nMedia[r.id] ? `<div class="muted small">${ic('clip', 'ic-s')} ${nMedia[r.id]} 個附件</div>` : ''}</div>
      <span class="setchev">${ic('chev')}</span></a>`;
  }
  if (list.length) h += '</div>';
  h += `<a class="fab" href="#" id="adddoc">＋ 新增文件</a>`;
  render(h, { title: '紀錄' });
  $('#adddoc').onclick = async ev => {
    ev.preventDefault();
    let id = cur;
    if (cur === 'all') { id = cats.length === 1 ? cats[0].id : await askChoice('新增文件', '是哪一隻貓咪的文件？', cats.map(c => ({ k: c.id, label: c.name }))); if (!id) return; }
    location.hash = `#/doc/new?cat=${encodeURIComponent(id)}&from=${encodeURIComponent(here)}`;
  };
  const mv = $('#docmove');
  if (mv) mv.onclick = async () => {
    if (!await askConfirm(`把這 ${loose.length} 份移到「文件」？\n${loose.map(r => `${r.date ? fmtDate(r.date) + ' ' : ''}${repTitle(r)}`).join('\n')}\n附件與內容不變，只是不再出現在檢查報告裡。`, { ok: '移到文件' })) return;
    await tx('reports', 'readwrite', t => loose.forEach(r => t.objectStore('reports').put({ ...r, kind: 'doc', title: r.title || '文件' })));
    toast('已移到文件'); route();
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
      <label class="field"><span>文件名稱</span><input name="doc_ttl" data-hist="docTitle" value="${esc(r.title || '')}" placeholder="例如：晶片登記證明" required></label>
      <div class="chips vreason" id="docnm">${DOC_NAMES.map(n => `<button type="button" class="chipbtn" data-dn="${n}">${n}</button>`).join('')}</div>
      <label class="field"><span>日期<em class="opt">選填</em></span><input type="date" name="date" value="${esc(r.date || '')}"></label>
      <label class="field"><span>備註<em class="opt">選填</em></span><textarea name="note" class="autogrow" placeholder="金額、單位、號碼等">${esc(r.note || '')}</textarea></label>
      <div class="field" id="docmedia"></div>
    </form>
    ${id ? '<button type="button" id="docdel" class="btn danger block delbtn">刪除這份文件</button>' : ''}
    <div class="savebar"><div class="sbbtns"><button type="button" class="btn" id="doccancel">取消</button><button type="button" class="btn primary" id="docsave">儲存</button></div></div>`,
    { title: id ? '編輯文件' : '新增文件', back: viewURL || listURL });
  const f = $('#docf'), el = n => f.elements.namedItem(n);
  const media = mediaField($('#docmedia'), photos, r.id);
  let dirty = false; const mark = () => { dirty = true; window._formDirty = true; };
  f.addEventListener('input', mark); f.addEventListener('change', mark);
  const syncNm = () => { const v = el('doc_ttl').value.trim(); $$('#docnm [data-dn]').forEach(b => b.classList.toggle('on', b.dataset.dn === v)); };
  syncNm(); el('doc_ttl').addEventListener('input', syncNm);
  $('#docnm').onclick = ev => { const b = ev.target.closest('[data-dn]'); if (!b) return; el('doc_ttl').value = b.dataset.dn; mark(); syncNm(); };
  const leave = () => { window._formDirty = false; location.hash = viewURL ? backTo(viewURL) : backTo(listURL); };
  const gone = () => { window._formDirty = false; location.hash = backTo(listURL, `/doc/${id}`); };
  $('#doccancel').onclick = async () => {
    if ((dirty || media.added.length || media.removed.size) && !await askConfirm('放棄這次的修改？', { ok: '放棄', cancel: '繼續編輯', danger: true })) return;
    leave();
  };
  $('#docsave').onclick = async () => {
    const title = el('doc_ttl').value.trim();
    if (!title) { el('doc_ttl').focus(); return toast('請填文件名稱'); }
    if (media.busy) return toast('附件還在處理中，請稍候');
    const rec = { ...r, kind: 'doc', title, catId: el('catId')?.value || r.catId, date: el('date').value || '', note: el('note').value.trim() };
    const base = media.list.filter(p => !media.added.includes(p));
    let ord = base.reduce((m, p) => Math.max(m, Number.isFinite(p.order) ? p.order : -1), base.length - 1) + 1;
    try {
      await tx(['reports', 'photos'], 'readwrite', t => {
        t.objectStore('reports').put(rec);
        media.removed.forEach(pid => t.objectStore('photos').delete(pid));
        media.added.forEach(p => t.objectStore('photos').put({ ...p, reportId: rec.id, order: ord++ }));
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
    <div class="card"><h3>附件</h3>
      <div class="photos repph">${photos.map(p => attThumb(p)).join('')}<label class="ph addph">${ic('camera')}拍照<input type="file" accept="image/*" capture="environment" hidden id="addcam"></label><label class="ph addph">${ic('clip')}照片或檔案<input type="file" accept="image/*,application/pdf" multiple hidden id="addph"></label></div>
      <div class="muted small" style="margin-top:8px">${photos.length ? `點一下放大查看${photos.length > 1 ? '，左右滑換張；長按拖曳可以調整順序' : ''}` : '還沒有附件，可以拍照或加入照片、PDF'}</div></div>
    <div class="card"><h3>備註</h3>${r.note ? `<div class="evnote">${esc(r.note)}</div>` : '<div class="muted">沒有備註，按右上角「編輯」可以補上。</div>'}</div>
    <button type="button" id="docdel" class="btn danger block delbtn">刪除這份文件</button>`,
    { title: '文件', back: listURL, action: { href: `#/doc/${encodeURIComponent(id)}/edit${from ? '?from=' + encodeURIComponent(from) : ''}`, label: '編輯', icon: 'pencil' } });
  wireRepPhotos(r, photos);
  $('#docdel').onclick = async () => {
    const n = photos.length;
    if (!await askConfirm(`刪除「${r.title || '文件'}」？${n ? `\n${n} 個附件會一起刪除。` : ''}\n${TRASH_NOTE}`, { ok: '刪除', danger: true })) return;
    await deleteReport(r.id);
    toast(`已刪除（${TRASH_DAYS} 天內可在「最近刪除」還原）`);
    location.hash = backTo(listURL, `/doc/${id}`);
  };
}
