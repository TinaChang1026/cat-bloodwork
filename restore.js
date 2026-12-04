'use strict';
/* ================= 比對還原（v76） =================
   從 Dropbox 還原或匯入備份檔時，先只讀資料（附件還不下載），和手機上的資料逐筆比對：
   - 手機上沒有：備份裡有、手機沒有（可能刪掉了）→ 預設勾選
   - 內容不同：兩邊都有但不一樣 → 每一筆都要使用者選「保留手機」或「用備份」，沒選完不能還原
   - 只有手機有、完全相同：不動，只顯示數量
   還原只會新增或覆蓋勾選的資料，不刪除任何東西（附件也是：用備份版本時只補上備份有的附件）。
   Dropbox 已連結時，還原前先把手機目前的資料另存成 /data/safe-日期-時分-restore.json。 */

const RS_GROUPS = [['cats', '貓咪'], ['reports', '報告'], ['events', '日常紀錄與體重'], ['supplies', '用品'], ['settings', '設定']];
const RS_FIELD = { name: '名字', birthday: '生日', sex: '性別', breed: '品種', note: '備註', recheckMonths: '血檢間隔', chip: '晶片號碼',
  photo: '大頭照', photoSrc: '大頭照', photoCrop: '大頭照位置', date: '日期', time: '時間', title: '標題', value: '數值', tags: '標籤', dose: '劑量',
  temp: '體溫', endDate: '結束日期', isRange: '期間', nextDate: '下次日期', vaxItem: '項目', type: '類型', kind: '類型', clinic: '醫院',
  values: '數值', ranges: '參考範圍', extras: '其他項目', units: '單位', brand: '品牌', stock: '數量', lowAt: '補貨門檻', lowBy: '補貨提醒',
  unit: '單位', cycleDays: '週期', lastDone: '上次完成', expiry: '效期', openedAt: '開封日', openDays: '開封後期限', mode: '提醒方式', cat: '類別',
  log: '完成紀錄', history: '完成紀錄', lastUsed: '上次使用', useCat: '扣庫存', useQty: '扣庫存數量', catIds: '適用貓咪', catId: '貓咪' };

// 比對用：key 排序的 JSON；空值（null、''、undefined）視為沒有這個欄位
const rsEmpty = v => v === undefined || v === null || v === '';
function rsStable(o) {
  if (o instanceof Blob) return 'blob:' + o.size;
  if (typeof o === 'string' && o.startsWith('data:')) return 'blob:' + durlSize(o);
  if (Array.isArray(o)) return '[' + o.map(rsStable).join(',') + ']';
  if (o && typeof o === 'object') return '{' + Object.keys(o).filter(k => !rsEmpty(o[k])).sort().map(k => JSON.stringify(k) + ':' + rsStable(o[k])).join(',') + '}';
  return JSON.stringify(o ?? null);
}
// dataURL 實際的檔案大小（和手機上的 Blob 大小比對）
function durlSize(u) { const b = u.slice(u.indexOf(',') + 1); return Math.floor(b.length * 3 / 4) - (b.endsWith('==') ? 2 : b.endsWith('=') ? 1 : 0); }
const rsShort = v => { if (rsEmpty(v)) return '—'; const s = Array.isArray(v) ? v.join('、') : String(v); return s.length > 14 ? null : s; };

// 兩筆資料哪裡不同：回傳簡短說明的陣列
function rsDiffs(ph, bk, skip = []) {
  const out = [], seen = new Set();
  const keys = [...new Set([...Object.keys(ph), ...Object.keys(bk)])].filter(k => k !== 'id' && !skip.includes(k));
  for (const k of keys) {
    if (rsStable(ph[k]) === rsStable(bk[k])) continue;
    if (k === 'values' && (ph.values || bk.values)) {
      const a = ph.values || {}, b = bk.values || {};
      for (const vk of [...new Set([...Object.keys(a), ...Object.keys(b)])]) {
        if (String(a[vk] ?? '') === String(b[vk] ?? '')) continue;
        const abbr = (DEFAULT_ITEMS.find(i => i.key === vk) || {}).abbr || vk.replace(/^C_/, '');
        out.push(`${abbr} 手機 ${rsShort(a[vk]) ?? '…'}／備份 ${rsShort(b[vk]) ?? '…'}`);
      }
      continue;
    }
    const label = RS_FIELD[k] || '其他欄位';
    if (seen.has(label)) continue;
    seen.add(label);
    const x = rsShort(ph[k]), y = rsShort(bk[k]);
    const scalar = !['photo', 'photoSrc', 'photoCrop', 'ranges', 'extras', 'units', 'log', 'history'].includes(k) && x !== null && y !== null;
    out.push(scalar ? `${label} 手機 ${x}／備份 ${y}` : `${label}不同`);
  }
  return out;
}

async function rsBuild(raw) {
  const [pc, pr, pe, ps, pp] = await Promise.all(['cats', 'reports', 'events', 'supplies', 'photos'].map(s => dbAll(s)));
  const v = validateBackup(raw, new Set(pc.map(c => c.id)));
  if (v.fatal) throw new Error(v.fatal);
  const bk = v.data;
  // 附件清單（Dropbox 備份只有 id；備份檔裡有內容），依擁有者（報告或紀錄）分組
  const owners = new Set([...bk.reports.map(r => r.id), ...bk.events.map(e => e.id)]);
  const bkPh = new Map(), phPh = new Map();
  (raw.photos || []).filter(p => p && typeof p.id === 'string' && owners.has(p.reportId))
    .forEach(p => { if (!bkPh.has(p.reportId)) bkPh.set(p.reportId, []); bkPh.get(p.reportId).push(p); });
  pp.forEach(p => { if (!phPh.has(p.reportId)) phPh.set(p.reportId, []); phPh.get(p.reportId).push(p); });
  const attSig = l => (l || []).map(p => `${p.id}:${p.rev || 0}`).sort().join(',');
  const ordSig = l => (l || []).slice().sort((a, b) => a.id < b.id ? -1 : 1).map(p => Number.isFinite(p.order) ? p.order : '').join(',');
  const catName = id => (pc.find(c => c.id === id) || bk.cats.find(c => c.id === id) || {}).name || '';
  const label = {
    cats: c => c.name,
    reports: r => `${catName(r.catId)}・${fmtDate(r.date)} ${(REPORT_KINDS.find(k => k.k === (r.kind || 'blood')) || {}).label || '報告'}${r.clinic ? ' ' + r.clinic : ''}`,
    events: e => {
      const t = (EVENT_TYPES.find(x => x.k === e.type) || {}).label || '紀錄';
      const vx = e.type === 'vaccine' && typeof VAX_ITEMS !== 'undefined' ? (VAX_ITEMS.find(x => x.k === e.vaxItem) || {}).label : '';
      return `${catName(e.catId)}・${fmtDate(e.date)}${e.time ? ' ' + e.time : ''} ${vx || t}${e.type === 'weight' && e.value != null ? ' ' + (+e.value).toFixed(2) + ' kg' : e.title ? '：' + e.title : ''}`;
    },
    supplies: s => supName(s) || s.name,
  };
  const items = [], phoneOnly = {}, same = {};
  for (const [g, bl, pl] of [['cats', bk.cats, pc], ['reports', bk.reports, pr], ['events', bk.events, pe], ['supplies', bk.supplies, ps]]) {
    const pm = new Map(pl.map(x => [x.id, x])), bIds = new Set(bl.map(x => x.id));
    phoneOnly[g] = pl.filter(x => !bIds.has(x.id)).length; same[g] = 0;
    for (const b of bl) {
      const p = pm.get(b.id), refs = bkPh.get(b.id) || [];
      const it = { key: g + ':' + b.id, g, id: b.id, rec: b, refs, label: label[g](b), catId: g === 'reports' || g === 'events' ? b.catId : null,
        sort: g === 'cats' || g === 'supplies' ? (label[g](b) || '') : `${b.date || ''} ${b.time || ''}` };
      if (refs.length) it.extra = `${refs.length} 個附件`;
      if (!p) { it.st = 'missing'; items.push(it); continue; }
      const d = rsDiffs(p, b);
      const pa = phPh.get(b.id) || [];
      if (attSig(pa) !== attSig(refs)) d.push(`附件 手機 ${pa.length} 個／備份 ${refs.length} 個`);
      else if (ordSig(pa) !== ordSig(refs)) d.push('附件順序不同');
      if (!d.length) { same[g]++; continue; }
      it.st = 'diff'; it.detail = d.length > 3 ? d.slice(0, 3).join('、') + ` 等 ${d.length} 處` : d.join('、');
      items.push(it);
    }
  }
  // 設定：參考範圍與自訂項目、用品類別門檻、體重單位、辨識引擎（備份裡沒有的就不比）
  const pset = { items: await dbGet('kv', 'items'), supCatLow: await dbGet('kv', 'supCatLow'), weightUnit: await dbGet('kv', 'weightUnit'), ocrEngine: await dbGet('kv', 'ocrEngine') };
  const bset = { items: Array.isArray(bk.items) ? bk.items : null, supCatLow: bk.supCatLow && typeof bk.supCatLow === 'object' && !Array.isArray(bk.supCatLow) ? bk.supCatLow : null,
    weightUnit: ['kg', 'jin', 'g'].includes(bk.settings?.weightUnit) ? bk.settings.weightUnit : null, ocrEngine: ['p6s', 'p6t', 'tess'].includes(bk.settings?.ocrEngine) ? bk.settings.ocrEngine : null };
  const SL = { items: '參考範圍與自訂項目', supCatLow: '用品類別補貨門檻', weightUnit: '體重單位', ocrEngine: '照片辨識引擎' };
  const sd = Object.keys(SL).filter(k => bset[k] != null && rsStable(pset[k]) !== rsStable(bset[k]));
  same.settings = 0; phoneOnly.settings = 0;
  if (sd.length) items.push({ key: 'settings', g: 'settings', id: 'settings', rec: bset, label: '設定', sort: '',
    st: Object.keys(SL).every(k => pset[k] == null) ? 'missing' : 'diff', detail: sd.map(k => SL[k]).join('、') + '不同' });
  items.sort((a, b) => a.sort < b.sort ? 1 : a.sort > b.sort ? -1 : 0);
  return { items, phoneOnly, same, notes: v.notes, phoneCats: new Set(pc.map(c => c.id)), phonePhotos: new Map(pp.map(p => [p.id, p])) };
}

/* ---------- 畫面 ---------- */
// opt: { title, source: 'dropbox'|'file', fetchPhotos(refs, prog) → { photos, missing } }；回傳 Promise<是否已還原>
async function openRestore(raw, opt) {
  let m;
  try { m = await rsBuild(raw); } catch (e) { alert(e.message); return false; }
  const linked = !!(await dbxState()).refresh;
  const sel = new Map();
  m.items.forEach(it => sel.set(it.key, it.st === 'missing' ? true : null));
  const miss = m.items.filter(it => it.st === 'missing'), diff = m.items.filter(it => it.st === 'diff');
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  return new Promise(resolve => {
    const ov = document.createElement('div');
    ov.className = 'sheet-ov';
    const rowMiss = it => `<label class="rsrow" data-k="${esc(it.key)}"><input type="checkbox" data-k="${esc(it.key)}" checked>
      <span class="rstx"><b>${esc(it.label)}</b>${it.extra ? `<small>${esc(it.extra)}</small>` : ''}</span></label>`;
    const rowDiff = it => `<div class="rsrow" data-k="${esc(it.key)}"><span class="rstx"><b>${esc(it.label)}</b><small>${esc(it.detail)}</small></span>
      <div class="rsseg"><button type="button" data-k="${esc(it.key)}" data-c="phone">保留手機</button><button type="button" data-k="${esc(it.key)}" data-c="backup">用備份</button></div></div>`;
    const groups = RS_GROUPS.map(([g, l]) => [g, l, miss.filter(it => it.g === g)]).filter(x => x[2].length);
    ov.innerHTML = `<div class="sheet rsheet"><div class="grab"></div>
      <h2 style="margin:0 0 4px">${esc(opt.title)}</h2>
      <div class="rsum"><span><b>${miss.length}</b>手機上沒有</span><span><b>${diff.length}</b>內容不同</span><span><b>${sum(m.phoneOnly)}</b>只有手機有</span><span><b>${sum(m.same)}</b>相同</span></div>
      ${m.notes.filter(n => !/不在這個備份檔裡/.test(n) || opt.source === 'file').map(n => `<div class="note">${esc(n)}</div>`).join('')}
      ${!miss.length && !diff.length ? '<div class="note ok">這份備份裡的資料手機上都有，而且內容相同，不需要還原。</div>' : ''}
      ${diff.length ? `<div class="rshd"><b>內容不同（${diff.length}）</b><span><button type="button" class="btn sm" data-all="phone">全部保留手機</button><button type="button" class="btn sm" data-all="backup">全部用備份</button></span></div>
        <div class="muted small rsnote">兩邊都有、但內容不一樣。每一筆請選要留下哪一個。</div>
        <div class="setlist">${diff.map(rowDiff).join('')}</div>` : ''}
      ${miss.length ? `<div class="rshd"><b>手機上沒有（${miss.length}）</b></div>
        <div class="muted small rsnote">備份裡有、手機上沒有（可能刪掉了）。勾選的會加回手機。</div>
        ${groups.map(([g, l, list]) => `<div class="rsgh"><label><input type="checkbox" data-g="${g}" checked> ${l}（${list.length}）</label>${list.length > 12 ? `<button type="button" class="btn sm" data-exp="${g}">展開</button>` : ''}</div>
          <div class="setlist" data-list="${g}"${list.length > 12 ? ' hidden' : ''}>${list.map(rowMiss).join('')}</div>`).join('')}` : ''}
      <div class="muted small rsnote" style="margin-top:14px">只有手機有的資料不會變動；還原只會新增或覆蓋選到的資料，不會刪除任何東西。${!m.phoneCats.size ? '' : linked ? '還原前會先把手機目前的資料另存一份到 Dropbox（還原清單裡的「還原前另存」）。' : '還沒連結 Dropbox，無法自動另存；如果擔心，可以先「匯出資料」。'}</div>
      <div id="rsst" class="note" hidden></div>
      <div class="rsbar"><button type="button" class="btn" data-close>取消</button><button type="button" class="btn primary" id="rsgo"></button></div>
    </div>`;
    document.body.appendChild(ov); document.body.classList.add('noscroll');
    requestAnimationFrame(() => ov.classList.add('on'));
    let busy = false;
    const close = ok => { if (busy) return; ov.classList.remove('on'); document.body.classList.remove('noscroll'); setTimeout(() => ov.remove(), 220); resolve(ok); };
    const go = $('#rsgo', ov), st = $('#rsst', ov);
    const refresh = () => {
      diff.forEach(it => $$(`.rsseg button[data-k="${CSS.escape(it.key)}"]`, ov).forEach(b => b.classList.toggle('on', b.dataset.c === sel.get(it.key))));
      groups.forEach(([g, , list]) => { const gb = $(`input[data-g="${g}"]`, ov), n = list.filter(it => sel.get(it.key)).length; gb.checked = n === list.length; gb.indeterminate = n > 0 && n < list.length; });
      miss.forEach(it => { const cb = $(`input[data-k="${CSS.escape(it.key)}"]`, ov); if (cb) cb.checked = !!sel.get(it.key); });
      const left = diff.filter(it => !sel.get(it.key)).length;
      const n = miss.filter(it => sel.get(it.key)).length + diff.filter(it => sel.get(it.key) === 'backup').length;
      go.disabled = !!left || !n;
      go.textContent = left ? `還有 ${left} 筆內容不同還沒選` : n ? `還原 ${n} 筆` : '沒有選要還原的';
    };
    // 報告／紀錄的貓咪手機上沒有時，要連同貓咪一起還原
    const needCat = it => it.catId && !m.phoneCats.has(it.catId) ? m.items.find(x => x.key === 'cats:' + it.catId) : null;
    const setMiss = (it, on) => {
      sel.set(it.key, on);
      if (on) { const c = needCat(it); if (c) sel.set(c.key, true); }
      if (!on && it.g === 'cats') miss.filter(x => x.catId === it.id).forEach(x => sel.set(x.key, false));
    };
    ov.addEventListener('click', e => {
      if (e.target === ov || e.target.closest('[data-close]')) return close(false);
      const b = e.target.closest('button');
      if (b?.dataset.all) { diff.forEach(it => sel.set(it.key, b.dataset.all)); refresh(); return; }
      if (b?.dataset.c) { sel.set(b.dataset.k, b.dataset.c); refresh(); return; }
      if (b?.dataset.exp) { const l = $(`[data-list="${b.dataset.exp}"]`, ov); l.hidden = !l.hidden; b.textContent = l.hidden ? '展開' : '收合'; }
    });
    ov.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.g) groups.find(x => x[0] === t.dataset.g)[2].forEach(it => setMiss(it, t.checked));
      else if (t.dataset.k) setMiss(m.items.find(x => x.key === t.dataset.k), t.checked);
      refresh();
    });
    go.onclick = async () => {
      busy = true; go.disabled = true; st.hidden = false;
      $$('button, input', ov).forEach(x => { x.disabled = true; });
      try {
        const r = await rsApply(m, sel, opt, linked, msg => { st.textContent = msg; });
        busy = false; close(true);
        alert(`已還原 ${r.n} 筆資料${r.photos ? `、${r.photos} 個附件` : ''}。${r.missing ? `\n\n有 ${r.missing} 個附件下載失敗，沒有還原；其他資料都已還原。` : ''}`);
      } catch (err) {
        busy = false; st.textContent = '還原失敗：' + err.message + '（手機上的資料沒有變動）';
        $$('button, input', ov).forEach(x => { x.disabled = false; }); refresh();
      }
    };
    refresh();
  });
}

/* ---------- 寫入 ---------- */
async function rsApply(m, sel, opt, linked, prog) {
  const chosen = m.items.filter(it => it.st === 'missing' ? sel.get(it.key) === true : sel.get(it.key) === 'backup');
  // 1. 保險：先把手機目前的資料另存到 Dropbox（失敗就不還原）
  if (linked && m.phoneCats.size) await dbxSafetyCopy(prog);
  // 2. 只下載選到的報告／紀錄需要的附件（手機上已有同一版本的不下載）
  const owners = chosen.filter(it => it.g === 'reports' || it.g === 'events');
  const need = owners.flatMap(it => it.refs.filter(r => { const p = m.phonePhotos.get(r.id); return !p || (p.rev || 0) !== (r.rev || 0); }));
  const got = need.length ? await opt.fetchPhotos(need, prog) : { photos: [], missing: 0 };
  // 手機上已有的附件：順序照備份
  const reorder = owners.flatMap(it => it.refs.filter(r => { const p = m.phonePhotos.get(r.id); return p && (p.rev || 0) === (r.rev || 0) && (Number.isFinite(r.order) ? r.order : null) !== (Number.isFinite(p.order) ? p.order : null); }));
  prog('寫入資料…');
  const isDataURL = v => typeof v === 'string' && v.startsWith('data:');
  const unPhoto = async o => {
    const x = { ...o, photo: isDataURL(o.photo) ? await dataURLToBlob(o.photo) : o.photo instanceof Blob ? o.photo : null };
    if (isDataURL(o.photoSrc)) x.photoSrc = await dataURLToBlob(o.photoSrc); else if (!(o.photoSrc instanceof Blob)) { delete x.photoSrc; delete x.photoCrop; }
    return x;
  };
  const recs = { cats: [], reports: [], events: [], supplies: [] };
  let setRec = null;
  for (const it of chosen) {
    if (it.g === 'settings') setRec = it.rec;
    else recs[it.g].push(it.g === 'cats' || it.g === 'supplies' ? await unPhoto(it.rec) : it.rec);
  }
  await tx(['cats', 'reports', 'photos', 'events', 'supplies', 'kv'], 'readwrite', t => {
    for (const g of ['cats', 'reports', 'events', 'supplies']) recs[g].forEach(x => t.objectStore(g).put(x));
    got.photos.forEach(p => t.objectStore('photos').put(p));
    if (setRec) {
      if (setRec.items) t.objectStore('kv').put(setRec.items, 'items');
      if (setRec.supCatLow) t.objectStore('kv').put(setRec.supCatLow, 'supCatLow');
      if (setRec.weightUnit) t.objectStore('kv').put(setRec.weightUnit, 'weightUnit');
      if (setRec.ocrEngine) t.objectStore('kv').put(setRec.ocrEngine, 'ocrEngine');
    }
  });
  for (const r of reorder) {   // 讀出來再寫回的附件要換新 Blob（dbPut 會處理）
    const p = await dbGet('photos', r.id);
    if (p) { const x = { ...p }; if (Number.isFinite(r.order)) x.order = r.order; else delete x.order; await dbPut('photos', x); }
  }
  if (setRec && typeof _wUnit !== 'undefined') _wUnit = null;
  // 從 Dropbox 下載的附件本來就在 Dropbox 上，記成已上傳
  if (opt.source === 'dropbox' && got.photos.length) {
    const s = await dbxState(), up = new Set(s.uploaded || []);
    got.photos.forEach(p => { [...up].forEach(x => { if (x === p.id || x.startsWith(p.id + '@')) up.delete(x); }); up.add(dbxSig(p)); });
    await dbxSave({ uploaded: [...up] });
  }
  return { n: chosen.length, photos: got.photos.length, missing: got.missing };
}

// 備份檔裡的附件（內容是 dataURL）轉回檔案
async function fileFetchPhotos(refs, prog) {
  const photos = []; let missing = 0;
  for (const [i, p] of refs.entries()) {
    prog(`整理附件 ${i + 1} / ${refs.length}…`);
    if (!(p.blob instanceof Blob) && !(typeof p.data === 'string' && p.data.startsWith('data:'))) { missing++; continue; }
    photos.push({ id: p.id, reportId: p.reportId, kind: p.kind || 'image', name: p.name || '', ...photoMeta(p),
      blob: p.blob instanceof Blob ? p.blob : await dataURLToBlob(p.data),
      previews: p.previews ? await Promise.all(p.previews.map(dataURLToBlob)) : undefined });
  }
  return { photos, missing };
}
