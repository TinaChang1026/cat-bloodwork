'use strict';
/* 首頁、貓咪資料表單、貓咪頁、總覽、圖示、捷徑設定、草稿提示（原本都在 app.js；依 index.html 的順序載入，共用全域函式） */

/* ================= 首頁：貓咪列表 ================= */
// 首頁：q 有 edit=1 時是「編輯資料」模式，點貓咪直接進資料表單
async function viewHome(q = new URLSearchParams()) {
  const editing = emOn();   // v463 右上角設定按鈕＝編輯模式（取代列表下方的「編輯資料／完成」）
  const cats = await dbAll('cats');
  sortCats(cats);
  const cards = [], wu = await weightUnit();
  for (const c of cats) {
    const ctx = await loadCat(c.id);
    const w = ctx.events.filter(e => e.type === 'weight' && e.value != null && !isNaN(+e.value)).pop();
    const sub = [c.breed, catAge(c)].filter(Boolean).join(' · ');
    // 首頁只放基本資料：照片、名字、性別、品種・年齡、最新體重（日期在貓咪頁的體重分頁）
    // 編輯模式不用連結：iPhone 長按連結會跳出網址預覽（會看到網站網址），改成一般區塊、點了再換頁
    cards.push(`${editing ? `<div class="catrow editing" role="button" tabindex="0" data-id="${c.id}" data-href="#/cat/${c.id}/edit?from=home">${cats.length > 1 ? `<span class="grip" aria-hidden="true">${ic('grip')}</span>` : ''}` : `<a class="catrow" href="${catURL(c.id)}">`}${avatarHTML(c, 64, true)}<div class="cr-main">
        <b class="cr-name">${esc(c.name)}</b>
        ${sexLine(c) ? `<span>${esc(sexLine(c))}</span>` : ''}
        ${sub ? `<span>${esc(sub)}</span>` : ''}
        ${w ? `<span>體重　<b class="cr-w">${wFmt(+w.value, wu)} ${W_UNITS[wu].label}</b></span>` : ''}
      </div>${editing ? `<span class="cr-edit">${ic('pencil', 'ic-s')}編輯</span>` : '<span class="cr-chev" aria-hidden="true">›</span>'}${editing ? '</div>' : '</a>'}`);
  }
  const dbx = await dbxState();
  // 有資料變動、但超過 7 天沒有成功備份
  const since = dbx.lastBackupAt || (dbx.connectedAt ? Date.parse(dbx.connectedAt) : 0);
  const stale = dbx.refresh && since && Date.now() - since > 7 * 864e5 && (+localStorage.getItem('catlab-changed') || 0) > (dbx.lastBackupAt || 0);
  // v494 使用者選 B：Dropbox 卡和庫存／提醒卡一樣（標題「備份」＋一句話＋查看 ›），完整說明在 設定 → 自動備份
  const dbxMsg = !dbx.refresh ? '' : dbx.error ? (/授權/.test(dbx.error) ? '授權已失效，請重新連結' : '上次備份失敗') : dbx.notice ? '資料變少了，已另外保留一份備份'
    : stale ? `已經 ${Math.floor((Date.now() - since) / 864e5)} 天沒有備份` : '';
  const acard = (href, icon, t, sub) => `<a class="card alertcard alertrow" href="${href}"><div class="alertmain"><b>${ic(icon, 'ic-s')} ${t}</b><div class="muted">${sub}</div></div><span class="alertgo">查看 ›</span></a>`;
  let dbxCard = dbxMsg ? acard('#/settings/backup', 'cloud', '備份', esc(dbxMsg)) : '';
  // v527 使用者同意（全方位檢查第 3 項）：沒有連結 Dropbox 時，從來沒下載過備份檔、或超過 14 天沒備份又有新資料，首頁提醒備份
  if (!dbx.refresh && cats.length) {
    const le = +(await dbGet('kv', 'lastExport').catch(() => 0)) || 0, ch = +localStorage.getItem('catlab-changed') || 0;
    if (!le || (Date.now() - le > 14 * 864e5 && ch > le)) dbxCard = acard('#/settings/backup', 'cloud', '備份', le ? `已經 ${Math.floor((Date.now() - le) / 864e5)} 天沒有備份` : '還沒有備份，資料只存在這支手機');
  }
  const al = await supplyAlerts();
  // v486 庫存與定期事項分成兩張卡（使用者選 A），標題「庫存」「提醒」，各自連到自己的頁面
  const isC = x => !x.catLow && !!isCare(x);
  const sb = al.bad.filter(x => !isC(x)).length, sw = al.warn.filter(x => !isC(x)).length, cb = al.bad.filter(isC).length, cw0 = al.warn.filter(isC), cd = cw0.filter(x => !careToday(x) && nextCycle(x) === today()).length, cw = cw0.length - cd;   // v624 今天到期另外算
  const alertCard = (sb || sw ? acard('#/supplies', 'box', '庫存', [sb ? `${sb} 項過期或開封太久` : '', sw ? `${sw} 項快過期或該補貨` : ''].filter(Boolean).join('、')) : '')
    + (cb || cd || cw ? acard('#/supplies?tab=care', 'cycle', '提醒', [cb ? `${cb} 項已到期` : '', cd ? `${cd} 項今天到期` : '', cw ? `${cw} 項快到期` : ''].filter(Boolean).join('、')) : '');
  // 列表下方：編輯資料／完成；新增貓咪改成右下角的藍色浮動按鈕（和「新增報告」一樣）
  const srch = !editing && cats.length ? `<a class="srentry" href="#/search">${ic('search', 'ic-s')}<span>搜尋</span></a>` : '';   // v332 全 app 搜尋入口
  const top = editing ? '' : await draftBannerHTML() + dbxCard + alertCard;
  render(srch + top + (cards.length ? `<div class="catlist${editing ? ' editlist' : ''}">${cards.join('')}</div>` : `<div class="empty"><div class="big">${ic('cat')}</div>還沒有貓咪</div>`)
    + (cards.length && !editing ? `<a class="addcat" href="#" id="catedit">編輯資料</a>` : '') + `<a class="fab" href="#/cat/new">＋ 新增貓咪</a>`, { title: '貓咪', em: cards.length > 0 });
  // v477 右上角＝設定（設定不在底部選單了）；編輯模式中照原本，右上角按鈕結束編輯
  if (!editing) {
    const ha = $('#hdact');
    ha.hidden = false; ha.href = '#/settings'; delete ha.dataset.lkh; ha.innerHTML = ic('gear', 'ic-s'); ha.classList.add('hdtune'); ha.classList.remove('emon');
    ha.setAttribute('aria-label', '設定'); ha.onclick = null;
    const ce = $('#catedit'); if (ce) ce.onclick = e => { e.preventDefault(); emEnter(); };
  }
  // 編輯模式：點貓咪進資料表單（有未儲存的順序先問）、長按拖曳調整順序（按「儲存」才寫入）
  if (editing) $('.catlist')?.addEventListener('click', e => { const r = e.target.closest('.catrow[data-href]'); if (r) emGo(r.dataset.href); });
  if (editing && cats.length > 1) enableReorder($('.catlist'), async ids => { CAT_ORDER = ids; pdKV('catOrder', ids); }, '.catrow[data-id]');
}

/* ================= 貓咪資料表單 ================= */
async function viewCatForm(id, q = new URLSearchParams()) {
  const fromHome = q.get('from') === 'home';   // 從首頁「編輯資料」進來：返回、儲存後都回到編輯清單
  const fromInfo = id && q.get('from') === 'info';   // 從「基本資料」頁進來：回到基本資料
  const c = id ? await dbGet('cats', id) : { id: uid(), name: '', birthday: '', sex: '', breed: '', note: '', recheckMonths: '' };   // 血檢間隔不預設，使用者自己選才提醒
  if (!c) return (location.hash = '#/');
  // photo＝裁切後的大頭照（列表用）；photoSrc＝原始照片（壓縮過）、photoCrop＝裁切位置，「調整位置」才看得到完整照片
  // 性別、結紮（v530 各加「不確定」「其他」，結紮不用先選性別；存法見 core.js sexOf）
  const sx0 = sexOf(c);
  const others = (await dbAll('cats')).map(o => o.breed).filter(Boolean);
  const breeds = [...new Set([...BREEDS, ...others, ...(c.breed ? [c.breed] : [])])];
  let photo = c.photo || null, photoSrc = c.photoSrc instanceof Blob ? c.photoSrc : null, photoCrop = c.photoCrop || null;
  render(`<form id="f"><div class="card">
    <div class="avatarpick"><div id="av"></div>
      <div><label class="btn sm tint">${ic('clip', 'ic-s')} 選擇大頭照<input type="file" accept="image/*" hidden id="avf"></label>
      <button type="button" class="btn sm tint" id="avadj">調整位置</button>
      <button type="button" class="btn sm tint" id="avx">移除照片</button></div></div>
    <div class="w small" id="avbad" hidden></div>
    <label class="field"><span>名&#8203;字 *</span><input name="pet_nm" required value="${esc(c.name)}" autocomplete="off" autocorrect="off" spellcheck="false"></label>
    <div class="field"><span>生日</span><div class="bdrow">${(([y, m, d]) => `<input name="bdY" inputmode="numeric" maxlength="4" aria-label="出生年" autocomplete="off" value="${esc(y || '')}"><span class="bdunit">年</span><input name="bdM" inputmode="numeric" maxlength="2" aria-label="出生月" autocomplete="off" value="${esc(m ? String(+m) : '')}"><span class="bdunit">月</span><input name="bdD" inputmode="numeric" maxlength="2" aria-label="出生日" autocomplete="off" value="${esc(d ? String(+d) : '')}"><span class="bdunit">日</span>`)(bdPrec(c.birthday) ? c.birthday.split('-') : [])}<button type="button" class="gclr" id="bdclr" tabindex="-1">清除</button></div>
      <label class="check bdest"><input type="checkbox" name="bdEst" ${c.birthdayEst ? 'checked' : ''}> 預估（流浪貓、不確定）</label></div>
    <div class="field"><span>性別</span>${pillsHTML('gender', [['公', '公'], ['母', '母'], ['unk', '不確定'], ['other', '其他']], sx0.g)}
      <input name="sexTxt" class="othtxt" autocomplete="off" placeholder="請輸入性別" value="${esc(c.sexTxt || '')}" ${sx0.g === 'other' ? '' : 'hidden'}></div>
    <div class="field"><span>結紮</span>${pillsHTML('neut', [['yes', '已結紮'], ['no', '未結紮'], ['unk', '不確定'], ['other', '其他']], sx0.n)}
      <input name="neutTxt" class="othtxt" autocomplete="off" placeholder="請輸入結紮狀況" value="${esc(c.neutTxt || '')}" ${sx0.n === 'other' ? '' : 'hidden'}></div>
    ${pvBreedOn() ? `<div class="field"><span>品種</span><div class="acwrap"><input name="breed" id="breed" aria-label="品種" value="${esc(c.breed)}" autocomplete="off" autocorrect="off" placeholder="點一下選擇，或輸入品種"><div class="aclist" id="breedac" hidden></div></div></div>`
      : `<label class="field"><span>品種</span><input name="breed" id="breed" aria-label="品種" value="${esc(c.breed)}" autocomplete="off"></label>
    <div class="breedchips" id="breeds">${breeds.map(b => `<button type="button" data-b="${esc(b)}" class="${b === c.breed ? 'on' : ''}">${esc(b)}</button>`).join('')}</div>`}
    <label class="field"><span>晶片號碼</span><input name="chip" inputmode="numeric" autocomplete="off" value="${esc(c.chip || '')}"></label>
    <div class="field"><span>血統證明（綠單）</span>${pillsHTML('pedigree', [['yes', '有'], ['no', '沒有']], c.pedigree || '')}</div>
    <div id="pedbox" ${c.pedigree === 'yes' ? '' : 'hidden'}>
      <label class="field"><span>登記協會</span><select name="pedOrg">${['', 'CFA', 'TICA', 'WCF', 'FIFe', 'ACFA', '其他'].map(o => `<option value="${o}" ${o === (c.pedOrg || '') ? 'selected' : ''}>${o || '未填'}</option>`).join('')}</select></label>
      <label class="field"><span>證明號碼</span><input name="pedNo" autocomplete="off" value="${esc(c.pedNo || '')}" placeholder="例如 SBV 070724 040"></label>
      ${PED_FIELDS.map(([k, l, ph, ty]) => `<label class="field"><span>${l}</span><input name="${k}" ${ty ? `type="${ty}"` : 'autocomplete="off"'} value="${esc(c[k] || '')}" ${ph ? `placeholder="${esc(ph)}"` : ''}></label>`).join('')}
      <div class="field"><span>證明照片</span><div class="pedph" id="pedph"></div></div>
    </div>
    <label class="field"><span>血檢間隔</span><select name="recheckMonths">
      ${[['', '不提醒'], ['1', '每 1 個月'], ['2', '每 2 個月'], ['3', '每 3 個月'], ['6', '每 6 個月'], ['12', '每年']]
        .map(([v, l]) => `<option value="${v}" ${String(c.recheckMonths || '') === v ? 'selected' : ''}>${l}</option>`).join('')}
    </select></label>
    <label class="field"><span>健康檢查間隔</span><select name="checkupMonths">
      ${CHECKUP_OPTS.map(([v, l]) => `<option value="${v}" ${String(c.checkupMonths || '') === v ? 'selected' : ''}>${l}</option>`).join('')}
    </select></label>
    <label class="field"><span>備註</span><textarea name="note" class="autogrow">${esc(c.note)}</textarea></label>
    </div>
    ${id ? delBtnHTML('刪除這隻貓及所有資料', 'id="del"') : ''}
    <div class="savebar"><div class="sbbtns"><button type="button" class="btn" data-cancel>取消</button><button class="btn primary">儲存</button></div></div>
  </form>`, { title: id ? '編輯貓咪' : '新增貓咪', back: fromHome ? '#/?edit=1' : fromInfo ? `#/cat/${id}/info` : id ? catURL(id) : '#/' });
  const drawAv = () => {
    $('#av').innerHTML = avatarHTML({ ...c, name: $('input[name=pet_nm]').value || c.name || '?', photo }, 96);
    $('#avx').hidden = $('#avadj').hidden = !photo;
  };
  drawAv();
  // 照片檔讀不到（iOS 的資料庫問題弄壞的）：提示重新選照片；原始照片還在的話按「調整位置」就能重做大頭照
  const readable = async b => { try { (await createImageBitmap(b)).close?.(); return true; } catch (e) { return false; } };
  (async () => {
    if (!photo || await readable(photo)) return;
    const srcOk = photoSrc && await readable(photoSrc);
    if (!srcOk) { photo = photoSrc = photoCrop = null; drawAv(); }
    const w = $('#avbad'); if (!w) return;
    w.hidden = false;
    w.textContent = srcOk ? '無法讀取大頭照，請按「調整位置」重新裁切。' : '無法讀取大頭照，請按「選擇大頭照」重新選擇照片。';
  })();
  $('input[name=pet_nm]').oninput = drawAv;
  // 血統證明照片（選填欄位 pedPhoto，存在貓咪資料裡，備份會一起帶）
  let pedPhoto = c.pedPhoto instanceof Blob ? c.pedPhoto : null;
  const drawPed = () => {
    const box = $('#pedph'); box.textContent = '';
    const vid = pedPhoto && isVideoFile(pedPhoto);
    if (pedPhoto) {
      const im = document.createElement(vid ? 'video' : 'img'); im.src = URL.createObjectURL(pedPhoto);
      if (vid) { im.muted = true; im.playsInline = true; im.preload = 'metadata'; } else im.alt = '血統證明';
      im.onclick = () => openAttachment({ kind: vid ? 'video' : 'image', blob: pedPhoto, name: '血統證明' });
      box.append(im);
    }
    box.insertAdjacentHTML('beforeend', `<div class="btn3 pickrow pedpick">${ocrPickHTML({ cls: 'pedf', multiple: false })}</div>${pedPhoto ? `<div class="pedbtns">${vid ? '' : `<button type="button" class="btn sm tint" id="pedocr">${ic('viewfinder', 'ic-s')} 自動填入</button>`}<button type="button" class="btn sm tint" id="pedx">${vid ? '移除影片' : '移除照片'}</button></div>` : ''}
      <div class="pedst" id="pedst" hidden></div>`);
    $$('.pedf').forEach(inp => inp.onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      if (isVideoFile(f)) {   // v476 影片：原檔保存，不能自動填入
        if (f.size > VIDEO_MAX_MB * 1048576) return alert(`影片太大（${(f.size / 1048576).toFixed(0)} MB），上限 ${VIDEO_MAX_MB} MB。\n請先在「照片」App 裡剪短，或用較低的錄影畫質。`);
        pedPhoto = new Blob([f], { type: f.type || 'video/quicktime' }); drawPed(); return toast('影片無法辨識，已存成附件');
      }
      // v484 檔案可以選 PDF：第一頁轉成圖片
      if (isPdf(f)) { progToast('讀取 PDF…'); try { pedPhoto = await pdfPageImage(f); progToast(''); } catch (err) { progToast(''); return alert('PDF 讀取失敗：' + (err.message || err) + '\n第一次使用需要網路下載 PDF 讀取元件。'); } }
      else pedPhoto = await compressImage(f, 2400, 0.85);
      drawPed();
      if (await askConfirm('要從這張證明自動填入資料嗎？\n讀到的資料會先列出來，勾選後才會填入。', { ok: '自動填入', cancel: '取消' })) readPed();
    });
    const po = $('#pedocr'); if (po) po.onclick = readPed;
    const x = $('#pedx'); if (x) x.onclick = async () => { if (await askConfirm(isVideoFile(pedPhoto) ? '移除血統證明影片？' : '移除血統證明照片？', { ok: '移除', danger: true })) { pedPhoto = null; drawPed(); } };
  };
  // 從證明照片辨識文字（和報告用同一個辨識引擎），找出欄位後讓使用者勾選填入
  let pedBusy = false;
  async function readPed() {
    if (pedBusy || !pedPhoto) return;
    pedBusy = true;
    const st = $('#pedst'), btn = $('#pedocr');
    st.className = 'pedst'; setProgress(st, '準備辨識…'); if (btn) btn.disabled = true;
    // 辨識中被系統關掉（記憶體不足）時，下次打開這頁要提醒，不要讓使用者以為 app 壞了
    try { localStorage.setItem('catlab-pedocr', String(Date.now())); } catch {}
    try {
      const text = await pedOcrText(pedPhoto, (t, p) => setProgress(st, t, p));
      const found = parsePedigree(text || '');
      if (!Object.keys(found).length) { st.className = 'pedst w'; st.textContent = '沒有讀到證明上的資料。請確認照片清楚、整張證明都在畫面裡，或自己填寫。'; return; }
      st.hidden = true;
      openPedFill(found, $('#f'));
    } catch (e) {
      st.className = 'pedst w'; st.textContent = `辨識失敗：${e.message || e}（第一次需要網路下載辨識模型）`;
    } finally { pedBusy = false; try { localStorage.removeItem('catlab-pedocr'); } catch {} const b = $('#pedocr'); if (b) b.disabled = false; }
  }
  drawPed();
  {
    let t = 0; try { t = +localStorage.getItem('catlab-pedocr') || 0; localStorage.removeItem('catlab-pedocr'); } catch {}
    const st = $('#pedst');
    if (t && Date.now() - t < 10 * 60e3 && st) {
      st.hidden = false; st.className = 'pedst w';
      st.textContent = '上次自動填入時 app 意外中斷，可能與記憶體不足有關。已改用較省記憶體的辨識方式，可以再試一次，或手動填寫。';
    }
  }
  wirePills($('#f'));
  // 選「其他」才出現文字框
  const syncOth = () => [['gender', 'sexTxt'], ['neut', 'neutTxt']].forEach(([r, t]) => {
    const el = $('#f').elements.namedItem(t), on = $(`input[name=${r}]:checked`)?.value === 'other';
    if (el.hidden === on) { el.hidden = !on; if (on && !el.value) el.focus(); }
  });
  $$('input[name=gender], input[name=neut]').forEach(x => x.addEventListener('change', syncOth));
  $$('input[name=pedigree]').forEach(x => x.addEventListener('change', () => { $('#pedbox').hidden = $('input[name=pedigree]:checked')?.value !== 'yes'; }));
  const markBreed = () => $$('#breeds button').forEach(b => b.classList.toggle('on', b.dataset.b === $('#breed').value.trim()));
  if ($('#breedac')) acWire($('#breed'), $('#breedac'), breeds);
  else {
  $('#breed').oninput = markBreed;
  $('#breeds').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('#breed').value = b.dataset.b; markBreed(); };
  }
  $('#avf').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    const src = await compressImage(f, 1600, 0.85);
    const out = await openPhotoCropper(src).catch(err => { alert(err.message || '無法開啟這張圖片'); return null; });
    if (out) { photo = out.blob; photoSrc = src; photoCrop = out.crop; drawAv(); }
  };
  $('#avadj').onclick = async () => {
    // 舊資料只存了裁切後的照片，沒有原圖可以還原
    const out = photoSrc ? await openPhotoCropper(photoSrc, photoCrop).catch(() => null)
      : await openPhotoCropper(photo, null, '這張大頭照是舊版存的，只保留了裁切後的範圍。想看完整照片重新調整，請按「選擇大頭照」再選一次原照片。').catch(() => null);
    if (out) { photo = out.blob; if (photoSrc) photoCrop = out.crop; drawAv(); }
  };
  // v540 年月日：可以直接打字，點進去也有清單可以選（使用者要求）；年列今年到 1990、日依月份天數
  { const ty = new Date().getFullYear(), g = n => $(`[name=${n}]`);
    wireHist(g('bdY'), () => Array.from({ length: ty - 1989 }, (_, i) => String(ty - i)));
    wireHist(g('bdM'), () => Array.from({ length: 12 }, (_, i) => String(i + 1)));
    wireHist(g('bdD'), () => { const y = +g('bdY').value || 2000, m = +g('bdM').value; return Array.from({ length: m >= 1 && m <= 12 ? new Date(y, m, 0).getDate() : 31 }, (_, i) => String(i + 1)); }); }
  $('#bdclr').onclick = () => { ['bdY', 'bdM', 'bdD'].forEach(n => { $(`[name=${n}]`).value = ''; }); $('[name=bdEst]').checked = false; };   // v540 生日的清除：年月日一起清
  $('#avx').onclick = () => { photo = photoSrc = photoCrop = null; drawAv(); };
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    // v540 生日：年｜月｜日三格，可以只填年或年月
    { const t = k => String(fd.get(k) || '').replace(/[^\d]/g, ''), y = t('bdY'), m = t('bdM'), d = t('bdD'), ty = new Date().getFullYear();
      const bad = msg => { toast(msg); $('input[name=bdY]').focus(); return true; };
      if (!y && (m || d)) { if (bad('請填出生年')) return; }
      if (y && (y.length !== 4 || +y < 1980 || +y > ty)) { if (bad('出生年請填 4 位數，例如 2023')) return; }
      if (d && !m) { if (bad('有填日期時請也填月份')) return; }
      if (m && (+m < 1 || +m > 12)) { if (bad('月份請填 1 到 12')) return; }
      if (d && (+d < 1 || +d > new Date(+y, +m, 0).getDate())) { if (bad(`${+m} 月沒有 ${+d} 日`)) return; }
      const bd = !y ? '' : !m ? y : `${y}-${m.padStart(2, '0')}` + (d ? `-${d.padStart(2, '0')}` : '');
      if (bd && bdFull(bd) > today() && bdPrec(bd) === 'd') { if (bad('生日不能是未來的日期')) return; }
      fd.set('birthday', bd);
      if (bd && fd.get('bdEst')) c.birthdayEst = true; else delete c.birthdayEst; }
    for (const k of ['name', 'birthday', 'breed', 'note', 'recheckMonths', 'checkupMonths', 'chip']) c[k] = String(fd.get(k === 'name' ? 'pet_nm' : k) || '').trim();   // v180：欄位不叫 name，iPhone 才不會跳出自動填寫聯絡人
    c.breed = breedName(c.breed);   // v619 簡稱存成全名
    const g = String(fd.get('gender') || ''), n = String(fd.get('neut') || '');
    const gt = String(fd.get('sexTxt') || '').trim(), nt = String(fd.get('neutTxt') || '').trim();
    c.sex = g === '公' || g === '母' ? g + (n === 'yes' ? '（已結紮）' : '') : '';
    if (g === 'unk' || g === 'other') c.sexK = g; else delete c.sexK;
    if (g === 'other' && gt) c.sexTxt = gt; else delete c.sexTxt;
    c.neut = n;
    if (n === 'other' && nt) c.neutTxt = nt; else delete c.neutTxt;
    // 血統證明（選填欄位，舊資料沒有）：沒填就不存
    const ped = fd.get('pedigree') || '';
    const hadPed = c.pedNo || c.pedOrg || c.pedPhoto || PED_FIELDS.some(([k]) => c[k]);
    if (ped !== 'yes' && hadPed && !await askConfirm('血統證明改成「沒有」或未填，原本填的證明號碼、登記名、照片等會一起刪除。確定嗎？', { ok: '刪除並儲存', danger: true })) return;
    if (ped) c.pedigree = ped; else delete c.pedigree;
    const po = ped === 'yes' ? String(fd.get('pedOrg') || '') : '', pn = ped === 'yes' ? String(fd.get('pedNo') || '').trim() : '';
    if (po) c.pedOrg = po; else delete c.pedOrg;
    if (pn) c.pedNo = pn; else delete c.pedNo;
    for (const [k] of PED_FIELDS) { const v = ped === 'yes' ? String(fd.get(k) || '').trim() : ''; if (v) c[k] = v; else delete c[k]; }
    if (ped === 'yes' && pedPhoto) c.pedPhoto = pedPhoto; else delete c.pedPhoto;
    c.chip = c.chip.replace(/\s+/g, ''); delete c.registered;   // v66 拿掉「寵物登記」（和晶片號碼重複）
    if (c.chip && !/^\d{9,15}$/.test(c.chip) && !await askConfirm('晶片號碼通常是 15 位數字（舊型 10 位），確定要這樣存嗎？', { ok: '確認儲存' })) return;
    c.photo = photo;
    if (photoSrc) { c.photoSrc = photoSrc; c.photoCrop = photoCrop; } else { delete c.photoSrc; delete c.photoCrop; }
    await dbPut('cats', c);
    location.hash = fromHome ? '#/?edit=1' : fromInfo ? `#/cat/${c.id}/info` : id ? backTo(catURL(c.id)) : catURL(c.id);
  };
  if (id) $('#del').onclick = async () => {
    const dp = await catDeps(id), parts = [[dp.reports, '份報告'], [dp.events, '筆紀錄與體重'], [dp.photos, '個附件']].filter(x => x[0].length).map(x => x[0].length + ' ' + x[1]);
    if (!await askConfirm(`刪除「${c.name}」？${parts.length ? `\n會一起刪除：${parts.join('、')}。` : ''}\n指定給牠的品項不會刪除。\n${TRASH_NOTE}`, { title: '刪除貓咪？', ok: '刪除', danger: true })) return;
    await deleteCat(id); toast(TRASH_TOAST); location.hash = '#/';
  };
}

/* ================= 貓咪頁 ================= */
async function viewCat(id, q) {
  const ctx = await loadCat(id);
  if (!ctx) return (location.hash = '#/');
  const tab = q.get('tab') || 'overview';
  if (tab !== 'overview') return goReplace(catURL(id, Object.fromEntries(q)));   // 舊網址（?tab=reports…）轉到新位置
  const c = ctx.cat;
  rememberCat(id);
  const allCats = sortCats(await dbAll('cats'));
  const strip = allCats.length > 1 ? `<nav class="catstrip" aria-label="切換貓咪">${allCats.map(o =>
    `<a href="${catURL(o.id, { tab })}" class="${o.id === id ? 'on' : ''}">${avatarHTML(o, 44)}<span>${esc(o.name)}</span></a>`).join('')}</nav>` : '';
  // 上方一行摘要，點了進「基本資料」（名字、生日、性別、結紮、品種、晶片…）
  const head = strip + `<a class="cathead infolink" href="#/cat/${c.id}/info">${allCats.length > 1 ? '' : avatarHTML(c, 44)}
      <div style="flex:1;min-width:0"><div class="muted ell">${[sexLine(c), catAge(c), c.breed].filter(Boolean).map(esc).join(' · ') || '還沒填基本資料'}</div></div>
      <span class="infomore">基本資料 ›</span></a>
    `;
  const body = await tabOverview(ctx, q);
  render((emOn() ? '' : await draftBannerHTML(c.id)) + head + body.html + (body.fab ?? ''), { title: c.name, back: '#/', em: true   /* v463 右上角設定按鈕＝總覽的編輯模式（取代 v413 的「編輯」→ 設定 → 貓咪首頁） */   /* v413 編輯總覽畫面；貓咪資料在「基本資料 › 編輯」 */ });
  body.after?.();
}

// 血統證明的其他欄位（都是選填，舊資料沒有）：照證明上的順序
const PED_FIELDS = [['pedName', '登記名', '例如 Artisttw Mocha CH'], ['pedColor', '毛色', ''], ['pedSire', '父親（SIRE）', '登記號碼與名字'],
  ['pedDam', '母親（DAM）', '登記號碼與名字'], ['pedBreeder', '繁殖者／貓舍', ''], ['pedDate', '登記日期', '', 'date']];
// 常見品種（台灣常見的說法）；其他貓填過的品種也會列出來
const BREEDS = ['米克斯', '英國短毛貓', '美國短毛貓', '蘇格蘭摺耳貓', '布偶貓', '波斯貓', '異國短毛貓', '緬因貓', '俄羅斯藍貓', '曼赤肯', '孟加拉貓', '暹羅貓', '挪威森林貓', '阿比西尼亞貓', '德文捲毛貓', '斯芬克斯（無毛貓）'];
// 一排可選的按鈕（單選，再點一次已選的會取消）
const pillsHTML = (name, opts, cur) => `<div class="pills">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${esc(v)}" ${v === cur ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>`;
function wirePills(root) {
  $$('.pills label', root).forEach(l => {
    const x = $('input', l);
    l.addEventListener('pointerdown', () => { l._was = x.checked; });
    l.addEventListener('click', e => {
      if (e.target === x || !l._was || x.disabled) return;
      e.preventDefault(); l._was = false; x.checked = false; x.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
}

/* ---------- 基本資料（#/cat/:id/info）：只看，按「編輯資料」才改 ---------- */
async function viewCatInfo(id) {
  const c = await dbGet('cats', id);
  if (!c) return (location.hash = '#/');
  const sxo = sexOf(c);
  // v479 基本資料：每列「名稱｜值靠右」，有圖示（複製、箭頭）的列最右邊多一欄 20px；沒填的列不顯示，整段沒有列時連標題也不顯示
  // v501 沒有圖示的列不留空欄，值貼齊右邊（使用者：為什麼要全部左移）；不顯示疾病史（使用者要求）
  const kvi = (k, v, icon = '') => `<span>${k}</span><b>${v}</b>${icon ? `<i class="kvic">${icon}</i>` : ''}`;
  const kv = (k, v) => v ? `<div class="setkv">${kvi(k, esc(v))}</div>` : '';
  const sec = (t, rows) => rows.trim() ? `<div class="sethd">${t}</div><div class="setlist">${rows}</div>` : '';
  const chevR = ic('chevr', 'ic-s');
  const rm = String(c.recheckMonths || '');
  const bd = bdPrec(c.birthday) ? `${bdTxt(c)}${catAge(c) ? `（${catAge(c)}）` : ''}` : '';
  const rems = remsOf(c);
  render(`<div class="catinfo"><div class="infohero">${avatarHTML(c, 96)}<b>${esc(c.name)}</b></div>
    ${sec('基本資料', kv('生日', bd) + kv('性別', sxo.gl) + kv('結紮', sxo.nl) + kv('品種', c.breed))}
    ${sec('身分', (c.chip ? `<button type="button" class="setkv kvicr" id="chipcopy" aria-label="複製晶片號碼">${kvi('晶片號碼', esc(c.chip), ic('paste', 'ic-s'))}</button>` : '')
      + kv('血統證明（綠單）', c.pedigree === 'yes' ? ['有', c.pedOrg].filter(Boolean).join(' · ') : c.pedigree === 'no' ? '沒有' : ''))}
    ${c.pedigree === 'yes' ? sec('血統證明', (c.pedNo ? kv('證明號碼', c.pedNo) : '')
      + PED_FIELDS.filter(([k]) => c[k]).map(([k, l]) => kv(l.replace(/（.*）/, ''), k === 'pedDate' ? fmtDate(c[k]) : c[k])).join('')
      + (c.pedPhoto instanceof Blob ? `<div class="setkv">${kvi(isVideoFile(c.pedPhoto) ? '證明影片' : '證明照片', isVideoFile(c.pedPhoto) ? '<video class="pedthumb" id="pedthumb" muted playsinline preload="metadata"></video>' : '<img class="pedthumb" id="pedthumb" alt="血統證明">')}</div>` : '')) : ''}
    ${sec('定期檢查', kv('血檢間隔', rm === '12' ? '每年' : rm ? `每 ${rm} 個月` : '不提醒')
      + kv('健康檢查間隔', checkupTxt(c.checkupMonths))
      + `<a class="setkv kvicr" href="#/cat/${c.id}/reminders">${kvi('自訂提醒', rems.length ? esc(rems.map(r => r.name).join('、')) : '', chevR)}</a>`)}
    ${c.note ? `<div class="sethd">備註</div><div class="setlist setpad infonote">${esc(c.note)}</div>` : ''}
    </div>`,
    { title: '基本資料', back: catURL(c.id), action: { href: `#/cat/${c.id}/edit?from=info`, label: '編輯', icon: 'pencil' } });
  const cp = $('#chipcopy'); if (cp) cp.onclick = async () => {
    try { await navigator.clipboard.writeText(c.chip); toast('已複製晶片號碼'); } catch { prompt('長按複製晶片號碼', c.chip); }
  };
  const pt = $('#pedthumb'); if (pt) { pt.src = URL.createObjectURL(c.pedPhoto); pt.onclick = () => openAttachment({ kind: isVideoFile(c.pedPhoto) ? 'video' : 'image', blob: c.pedPhoto, name: '血統證明' }); }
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
// v423 總覽沒有內容的區塊一律一行靠左的灰字（使用者選預覽 C，最近異常 v419 先改）
const ovLine = t => `<div class="card ovline ovlist">${t}</div>`;
async function tabOverview(ctx) {
  const { cat, reports, events } = ctx, t0 = today(), wu = await weightUnit();
  const last = reports.filter(isBloodReport).pop() || reports[reports.length - 1];
  let h = '';
  const cfg = typeof PREFS !== 'undefined' ? PREFS.homeCfg : { order: ['stats', 'attn', 'today', 'todo', 'abn', 'recent'], hidden: ['abn'], todoN: 3, recentN: 3, today: ['diet', 'water', 'urine', 'stool'] };
  const parts = {}, put = k => { parts[k] = h; h = ''; };   // v330 各區塊先分開組好，最後依「貓咪首頁」設定的順序與顯示組合
  // ① 最新體重｜最近檢驗
  const ws = seriesOf(ctx, 'WEIGHT'), lw = ws[ws.length - 1], pw = ws[ws.length - 2];
  const dw = lw && pw ? lw.num - pw.num : null;
  const wCard = lw ? `<a class="card stat" href="${catURL(cat.id, { tab: 'weight' })}"><div class="muted small">最新體重</div>
      <div class="sv">${wFmt(lw.num, wu)}<small> ${W_UNITS[wu].label}</small></div>
      <div class="muted small">${dw != null ? `較上次 ${dw > 0 ? '+' : dw < 0 ? '−' : '±'}${wFmt(Math.abs(dw), wu)} ${W_UNITS[wu].label}` : ''}</div>
      <div class="muted small">${fmtDate(lw.date)}</div></a>`
    : `<a class="card stat" href="${catURL(cat.id, { tab: 'weight', add: 1 })}"><div class="muted small">最新體重</div><div class="sv muted">無</div><div class="small acc">＋ 記錄體重</div></a>`;
  const rCard = last ? `<a class="card stat" href="#/report/${encodeURIComponent(last.id)}?from=${encodeURIComponent(catURL(cat.id))}"><div class="muted small">最近檢驗</div>
      <div class="sv">${fmtMD(last.date)}${last.date.slice(0, 4) === t0.slice(0, 4) ? '' : `<small> ${last.date.slice(0, 4)}</small>`}</div>
      <div class="muted small ell">${esc(repTitle(last))}${clinicOf(last) ? ' · ' + esc(clinicOf(last)) : ''}</div>
      <div>${badgeHTML(last)}</div></a>`
    : `<a class="card stat" href="#/report/new?cat=${cat.id}"><div class="muted small">最近檢驗</div><div class="sv muted">無</div><div class="small acc">＋ 新增報告</div></a>`;
  h += `<div class="ovstats">${wCard}${rCard}</div>`; put('stats');
  // 最近檢驗需要注意的項目（小字是和上一次相比的變化）
  if (last) {
    const abn = ctx.items.filter(i => flagOf(last.values?.[i.key], rngOf(last, i.key)));
    if (abn.length) h += `<div class="card"><div class="row-between"><b>需注意的項目</b></div><div class="chips" style="margin-bottom:0">${abn.map(i => {
      const f = flagOf(last.values[i.key], rngOf(last, i.key)), dv = deltaOf(ctx, i.key, last);
      const d = dv == null ? '' : Math.abs(dv) < 1e-9 ? '比上次 持平' : `比上次 ${dv > 0 ? '+' : '−'}${fmtNum(Math.abs(dv))}`;   // v484 原本「↓7.6」和高低箭頭並排看不懂
      return `<span class="chip flag-${f}" data-gloss="${esc(i.key)}">${esc(i.abbr)} ${esc(last.values[i.key])}${flagMark(f)}${d ? `<small>${d}</small>` : ''}</span>`;
    }).join('')}</div></div>`;
    else h += ovLine('最近一次檢驗沒有需注意的項目');   // v410 打開了就一定看得到這一區
  } else h += ovLine('還沒有檢驗報告');   // v621 沒有標題的框寫「還沒有紀錄」，記過體重、飲食的人會看不懂
  put('attn');
  // ② 今日紀錄：點一下直接開快速記錄
  const todays = events.filter(e => e.date === t0);
  h += `<div class="sec row-between"><span>今日紀錄</span><a href="#/rec?sec=daily&cat=${cat.id}">全部 ›</a></div>
    <div class="todaygrid n${todayKeys(cfg.today).filter(todayTypeOf).length}">${todayKeys(cfg.today).filter(todayTypeOf).map(k => {
      const t = todayTypeOf(k), list = todays.filter(e => todayMatch(k, e)).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      const lt = list.length ? list[list.length - 1].time : '';
      return `<button type="button" class="tday ${list.length ? 'has' : ''}" data-logadd="${k}" data-cat="${cat.id}"><span class="evi">${icOf(t.icon)}</span>
        <b>${esc(t.label)}</b><small>${list.length ? `${list.length} 次${lt ? ' · ' + lt : ''}` : '尚未記錄'}</small></button>`;
    }).join('')}</div>`;
  put('today');
  // ③ 近期事項（v304 由「近期照護事項」改名）：下次血檢、疫苗／驅蟲、用品的定期照護（適用這隻貓或沒指定貓的）。每一項都有「已完成」，可以提早做
  const todo = [];
  // v213 下次回診：最近一次看診有填下次回診才列出；之後再記一筆看診就算完成
  visitDue(events).forEach(x => todo.push({ date: x.date, icon: 'hospital', title: x.label, sub: visitName(x.e) || '看診', done: c => `<a class="btn ${c} sm" href="${visitDoneURL(x.e)}">已完成</a>` }));
  const due = nextDue(ctx);
  if (due) todo.push({ date: due, icon: 'drop', title: '定期血檢', sub: `每 ${cat.recheckMonths} 個月`, done: c => `<a class="btn ${c} sm" href="#/report/new?cat=${cat.id}">已完成</a>` });
  const ckd = checkupDue(cat, events);   // v339 定期健康檢查、自訂提醒
  if (ckd) todo.push({ date: ckd, icon: 'stetho', title: '定期健康檢查', sub: checkupTxt(cat.checkupMonths), done: c => `<a class="btn ${c} sm" href="${checkupURL(cat.id)}">已完成</a>` });
  remsOf(cat).forEach(r => todo.push({ date: r.date, icon: 'bell', title: r.name, sub: `自訂提醒 · ${remEveryTxt(r)}`, done: c => `<button type="button" class="btn ${c} sm" data-remdone="${cat.id}|${r.id}">已完成</button>` }));
  vaxDue(events).forEach(x => todo.push({ date: x.date, icon: evType(x.e.type).icon, title: x.label, sub: evType(x.e.type).label, done: c => `<a class="btn ${c} sm" href="${vaxDoneURL(cat.id, x.e)}">已完成</a>` }));
  (await dbAll('supplies')).filter(s => isCare(s) && nextCycle(s) && (!(s.catIds || []).length || s.catIds.includes(cat.id)))
    .forEach(s => todo.push({ date: nextCycle(s), icon: s.icon || 'cycle', title: s.name, sub: (s.catIds || []).length ? '定期事項' : '定期事項 · 共用', done: c => `<button type="button" class="btn ${c} sm" data-caredone="${s.id}">已完成</button>` }));
  todo.sort((a, b) => a.date.localeCompare(b.date));
  const soon = todo.slice(0, cfg.todoN || 3);   // v305 只列最近幾項（v330 筆數可在設定改）
  const row = x => { const n = daysBetween(t0, x.date);
    return `<div class="todo ${n < 0 ? 'bad' : n <= 3 ? 'warn' : ''}"><span class="evi">${icOf(x.icon)}</span>
      <div class="tmain"><b>${esc(x.title)}</b><div class="muted">${esc(x.sub)}</div></div>
      <span class="tact"><span class="tdays">${vaxDueTxt(x.date)}</span>${x.done(n <= 3 ? 'primary' : 'tint')}</span></div>`; };
  // v305 拿掉「＋ 疫苗／＋ 點藥」、「之後還有 N 項」、設定血檢間隔與加入行事曆的說明列；沒有事項時不顯示這一區
  // v457 每隻貓的提醒設定；v486 只留標題右邊的連結（使用者選 28A），卡片裡那一列拿掉；v490 文字改成「全部 ›」和其他區塊統一
  h += `<div class="sec row-between"><span>近期事項</span><a href="#/cat/${cat.id}/reminders">全部 ›</a></div>
    <div class="card todos ovlist">${soon.length ? soon.map(row).join('') : '<div class="tnone">目前沒有近期事項</div>'}</div>`;   // v410 沒有事項也顯示標題與說明
  put('todo');
  // v330 最近異常（預設不顯示，設定 → 貓咪首頁 打開）：最近 30 天的異常紀錄
  const abnL = events.filter(e => e.date <= t0 && e.date >= addDays(t0, -30) && isAbnEvent(e)).slice(-3).reverse();
  h += `<div class="sec row-between"><span>最近異常</span><a href="#/rec?sec=abn&cat=${cat.id}">全部 ›</a></div>${abnL.length ? `<div class="card ovlist">${abnL.map(eventRow).join('')}</div>` : ovLine('最近 30 天沒有異常')}`;
  put('abn');
  // ④ 重點項目趨勢：v304 移除（趨勢在「紀錄 → 分析」看）
  // ⑤ 最近紀錄（今天的飲食、飲水、尿尿、便便已經在上面）
  const recent = events.filter(e => e.date <= t0 && !(e.date === t0 && !cfg.hidden.includes('today') && todayKeys(cfg.today).some(k => todayMatch(k, e)))).slice(-(cfg.recentN || 3)).reverse();
  h += `<div class="sec row-between"><span>最近紀錄</span><a href="#/rec?cat=${cat.id}">全部 ›</a></div>
    ${recent.length ? `<div class="card ovlist">${recent.map(eventRow).join('')}</div>` : ovLine(events.some(e => e.date === t0) ? '沒有更早的紀錄' : '還沒有紀錄')}`;   // v621 今天記的在上面「今日紀錄」
  put('recent');
  const edit = emOn();
  // v463 編輯模式：所有區塊都列出（隱藏的變淡），每一區上方一條設定列：拖曳把手、名稱、顯示開關；今日紀錄可改類型、近期事項與最近紀錄可改筆數
  if (edit) {
    const nSeg = (k, cur) => emSeg(`data-emn="${k}" data-v`, [[3, '3 筆'], [5, '5 筆'], [10, '10 筆']], cur);
    const extra = { today: emRow('顯示類型', `<button type="button" class="btn tint sm" id="emToday">更改類型</button>`), todo: emRow('顯示筆數', nSeg('todoN', cfg.todoN || 3)), recent: emRow('顯示筆數', nSeg('recentN', cfg.recentN || 3)) };
    h = `<div id="ovsecs">${cfg.order.map(k => `<div class="ovsec${cfg.hidden.includes(k) ? ' off' : ''}" data-id="${k}">
      <div class="cedit ovbar"><div class="ovbarhd"><span class="grip" aria-hidden="true">${ic('grip')}</span><b>${HOME_SECS[k]}</b>${emSw('hs-' + k, !cfg.hidden.includes(k), HOME_SECS[k])}</div>${extra[k] || ''}</div>
      <div class="ovbody">${parts[k] || ''}</div></div>`).join('')}</div><button type="button" class="ceReset" id="ovReset">恢復預設</button>`;
  } else h = cfg.order.filter(k => !cfg.hidden.includes(k)).map(k => parts[k] || '').join('');
  return {
    html: h,
    after() {
      if (edit) wireOvEdit();
      drawMinis(ctx);
      const b = $('#ics'); if (b) b.onclick = () => downloadICS(`${cat.name} 血檢`, due, brandName() + '提醒');
      $$('[data-caredone]').forEach(x => x.onclick = async () => { const s = await dbGet('supplies', x.dataset.caredone); if (s) openCareDone(s, () => route()); });
    },
  };
}

// iPhone「捷徑」的名稱：app 用這個名字打開捷徑
const SHORTCUT_NAME = '貓咪報告辨識';

// 新增報告草稿（kv 'draft'）：只有一份，正式儲存後清除；不觸發自動備份
const clearDraft = () => tx('kv', 'readwrite', t => t.objectStore('kv').delete('draft'), { quiet: true }).catch(() => {});
const draftTime = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return (new Date().toDateString() === d.toDateString() ? '' : `${d.getMonth() + 1}月${d.getDate()}日 `) + `${p(d.getHours())}:${p(d.getMinutes())}`; };
async function draftBannerHTML(onlyCat) {
  const d = await dbGet('kv', 'draft').catch(() => null);
  if (!d || (onlyCat && d.catId !== onlyCat)) return '';
  const c = await dbGet('cats', d.catId);
  if (!c) return '';
  const n = (d.rows || []).filter(x => String(x.v || '').trim()).length + (d.extras || []).length;
  return `<a class="card draftcard" href="#/report/new?cat=${encodeURIComponent(d.catId)}&draft=1"><div><b>有一份尚未完成的報告</b><small>${esc(c.name)} · ${esc(REPORT_KINDS.find(k => k.k === d.kind)?.label || '')}${n ? ` · ${n} 項` : ''}${d.pending?.files?.length ? ' · 辨識未完成' : ''} · 最後編輯 ${draftTime(d.at)}</small></div><span class="dbtns"><span class="btn sm primary">繼續編輯</span><button type="button" class="btn sm danger" data-draftdel>刪除</button></span></a>`;
}
// 草稿卡片上的「刪除」：卡片本身是連結，要擋掉換頁
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-draftdel]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  if (!await askConfirm('刪除這份尚未完成的報告？', { ok: '刪除', danger: true })) return;
  await clearDraft();
  b.closest('.draftcard')?.remove();
  toast('已刪除');
});

// 大頭照裁切：拖曳移動、雙指或滑桿縮放，圓圈內就是大頭照的樣子；圓圈外的部分變暗但看得到，可以看到整張照片。
// crop＝上次的位置 { l, t, s }（左、上占原圖寬高的比例，s＝圓圈邊長占原圖短邊的比例）。
// 回傳 { blob: 512×512 的 Blob, crop }，取消回傳 null
async function openPhotoCropper(file, crop = null, note = '') {
  const img = await loadImage(file);
  const W = img.naturalWidth, H = img.naturalHeight;
  if (!W || !H) throw new Error('無法開啟這張圖片');
  const S = Math.min(260, window.innerWidth - 90), base = S / Math.min(W, H), MAXZ = 5;
  // 外框比圓圈大，直的、橫的照片超出圓圈的部分也看得到
  const WH = Math.min(Math.round(S * 1.55), Math.round(window.innerHeight * 0.5));
  let z = 1, x = (S - W * base) / 2, y = (S - H * base) / 2;
  if (crop && crop.s > 0) {
    z = Math.min(MAXZ, Math.max(1, 1 / crop.s));
    x = -crop.l * W * base * z; y = -crop.t * H * base * z;
  }
  return new Promise(resolve => {
    const ov = document.createElement('div');
    ov.className = 'sheet-ov';
    ov.innerHTML = `<div class="sheet" role="dialog" aria-label="調整大頭照">
      <div class="grab"></div>
      <h2 style="margin:0 0 2px">調整大頭照</h2>
      <p class="muted small" style="margin:0 0 12px">拖曳移動，兩指縮放</p>
      ${note ? `<div class="note" style="margin-top:0">${esc(note)}</div>` : ''}
      <div class="crop-wrap" style="height:${WH}px"><div class="crop-stage" style="width:${S}px;height:${S}px;top:${(WH - S) / 2}px"><img alt="" draggable="false"><div class="crop-ring"></div></div></div>
      <div class="crop-zoom"><span>－</span><input type="range" min="1" max="${MAXZ}" step="0.01" value="1" aria-label="縮放"><span>＋</span></div>
      <div class="crop-prev"><canvas width="112" height="112"></canvas><span class="muted small">列表上看起來的樣子</span></div>
      ${cbarHTML('使用這張', { ox: 'type="button" data-a="ok"', style: 'margin-top:12px' })}
    </div>`;
    document.body.appendChild(ov);
    document.body.classList.add('noscroll');
    requestAnimationFrame(() => ov.classList.add('on'));
    const stage = ov.querySelector('.crop-stage'), wrap = ov.querySelector('.crop-wrap'), im = ov.querySelector('img'), range = ov.querySelector('input[type=range]');
    const pv = ov.querySelector('canvas').getContext('2d');
    const url = URL.createObjectURL(file); im.src = url;
    im.style.width = W + 'px'; im.style.height = H + 'px';
    const clamp = () => {
      const sc = base * z;
      x = Math.min(0, Math.max(S - W * sc, x));
      y = Math.min(0, Math.max(S - H * sc, y));
    };
    let raf = 0;
    const draw = () => {
      clamp();
      const sc = base * z;
      im.style.transform = `translate(${x}px,${y}px) scale(${sc})`;
      range.value = z;
      if (!raf) raf = requestAnimationFrame(() => {
        raf = 0;
        const s2 = base * z;
        pv.clearRect(0, 0, 112, 112);
        pv.save(); pv.beginPath(); pv.arc(56, 56, 56, 0, Math.PI * 2); pv.clip();
        pv.drawImage(img, -x / s2, -y / s2, S / s2, S / s2, 0, 0, 112, 112);
        pv.restore();
      });
    };
    // 以畫面上的 (cx, cy) 為中心縮放
    const zoomTo = (nz, cx = S / 2, cy = S / 2) => {
      nz = Math.min(MAXZ, Math.max(1, nz));
      const k = nz / z;
      x = cx - (cx - x) * k; y = cy - (cy - y) * k; z = nz;
      draw();
    };
    draw();
    const pts = new Map();
    let last = null;
    const local = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const snap = () => {
      const a = [...pts.values()];
      if (a.length >= 2) return { two: true, d: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), cx: (a[0][0] + a[1][0]) / 2, cy: (a[0][1] + a[1][1]) / 2 };
      return a.length ? { two: false, cx: a[0][0], cy: a[0][1] } : null;
    };
    // 整個外框都能拖曳（不只圓圈內）
    wrap.addEventListener('pointerdown', e => { e.preventDefault(); wrap.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, local(e)); last = snap(); });
    wrap.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, local(e));
      const now = snap();
      if (last && now && now.two === last.two) {
        x += now.cx - last.cx; y += now.cy - last.cy;
        if (now.two && last.d > 0) zoomTo(z * now.d / last.d, now.cx, now.cy); else draw();
      }
      last = now;
    });
    const up = e => { pts.delete(e.pointerId); last = snap(); };
    wrap.addEventListener('pointerup', up);
    wrap.addEventListener('pointercancel', up);
    wrap.addEventListener('wheel', e => { e.preventDefault(); const [cx, cy] = local(e); zoomTo(z * Math.exp(-e.deltaY / 300), cx, cy); }, { passive: false });
    range.oninput = () => zoomTo(+range.value);
    const close = val => {
      ov.classList.remove('on'); document.body.classList.remove('noscroll');
      setTimeout(() => { ov.remove(); URL.revokeObjectURL(url); }, 220);
      resolve(val);
    };
    ov.addEventListener('click', async e => {
      if (e.target === ov || e.target.closest('[data-a=cancel]')) { e.preventDefault(); close(null); }
      else if (e.target.closest('[data-a=ok]')) {
        const sc = base * z, out = document.createElement('canvas');
        out.width = out.height = 512;
        out.getContext('2d').drawImage(img, -x / sc, -y / sc, S / sc, S / sc, 0, 0, 512, 512);
        close({ blob: await canvasToBlob(out, 0.85), crop: { l: -x / sc / W, t: -y / sc / H, s: 1 / z } });
      }
    });
  });
}

// 捷徑設定：第一次使用的建立步驟
function openShortcutHelp() {
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<div class="sheet" role="dialog" aria-label="捷徑設定">
    <div class="grab"></div>
    <h2 style="margin:0 0 4px">捷徑設定</h2>
    
    <ol class="steps">
      <li>打開「捷徑」app，點右上角「＋」。</li>
      <li>把捷徑名稱改成「${SHORTCUT_NAME}」（要一字不差）。</li>
      <li>加入「選取照片」，展開後打開「選取多個」。</li>
      <li>加入「重複每一個項目」。</li>
      <li>在重複裡面加入「從影像擷取文字」，影像選「重複項目」。</li>
      <li>在「結束重複」下面加入「合併文字」，輸入選「重複結果」，以「新行」合併。</li>
      <li>最後加入「拷貝到剪貼板」，點「完成」。</li>
    </ol>
    <p class="muted small">選照片 → 跑完返回 → 按「匯入結果」</p>
    <button type="button" class="btn block" data-a="cancel" style="margin-top:6px">完成</button>
  </div>`;
  document.body.appendChild(ov);
  document.body.classList.add('noscroll');
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); document.body.classList.remove('noscroll'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-a=cancel]')) { e.preventDefault(); close(); } });
}

/* ---------- 血統證明照片辨識（v160）：從證明上的英文欄位找出資料，讓使用者勾選後填入表單 ---------- */
const PED_LABELS = [
  ['pedName', ['CAT NAME', "CAT'S NAME", 'REGISTERED NAME', 'NAME OF CAT']],
  ['pedNo', ['REGISTRATION NUMBER', 'REGISTRATION NO', 'REG. NO', 'REG NO', 'REG #', 'REG#', 'NUMBER']],
  ['pedDate', ['DATE REGISTERED', 'REGISTRATION DATE', 'REGISTERED', 'REG. DATE', 'REG DATE']],
  ['birthday', ['DATE OF BIRTH', 'BIRTH DATE', 'BIRTHDATE', 'DOB', 'D.O.B.', 'D.O.B', 'BORN']],
  ['sex', ['SEX', 'GENDER']],
  ['chip', ['MICROCHIP NUMBER', 'MICROCHIP NO', 'MICROCHIP', 'CHIP NO', 'CHIP', 'ID#', 'ID #', 'ID NO']],
  ['breed', ['BREED']],
  ['pedColor', ['COLOR/PATTERN', 'COLOUR/PATTERN', 'COLOR', 'COLOUR']],
  ['pedSire', ['SIRE']], ['pedDam', ['DAM']], ['pedBreeder', ['BREEDER']], ['_owner', ['OWNER']], ['_name', ['NAME']],
];
const PED_BREED_ZH = { 'british shorthair': '英國短毛貓', 'american shorthair': '美國短毛貓', 'scottish fold': '蘇格蘭摺耳貓', ragdoll: '布偶貓',
  persian: '波斯貓', 'exotic shorthair': '異國短毛貓', exotic: '異國短毛貓', 'maine coon': '緬因貓', 'russian blue': '俄羅斯藍貓', munchkin: '曼赤肯',
  bengal: '孟加拉貓', siamese: '暹羅貓', 'norwegian forest cat': '挪威森林貓', 'norwegian forest': '挪威森林貓', abyssinian: '阿比西尼亞貓',
  'devon rex': '德文捲毛貓', sphynx: '斯芬克斯（無毛貓）' };
function pedOrgOf(t) {
  if (/\bTICA\b|International\s+Cat\s+Association/i.test(t)) return 'TICA';
  if (/\bCFA\b|Cat\s+Fanciers.?\s+Association/i.test(t)) return 'CFA';
  if (/\bWCF\b|World\s+Cat\s+Federation/i.test(t)) return 'WCF';
  if (/\bFIFe\b|F[ée]d[ée]ration\s+Internationale\s+F[ée]line/i.test(t)) return 'FIFe';
  if (/\bACFA\b|American\s+Cat\s+Fanciers/i.test(t)) return 'ACFA';
  return '';
}
const PED_MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
// 證明上的日期：美國協會（TICA、CFA、ACFA）寫 月/日/年，歐洲（WCF、FIFe）寫 日/月/年；有一邊大於 12 就以那邊為準
function pedDate(v, org) {
  const ok = (y, m, d) => y > 1980 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '';
  let m = v.match(/(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})/);
  if (m) return ok(+m[1], +m[2], +m[3]);
  m = v.match(/(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{4})/);
  if (m) {
    const a = +m[1], b = +m[2], y = +m[3];
    if (a > 12) return ok(y, b, a);
    if (b > 12) return ok(y, a, b);
    return ['WCF', 'FIFe'].includes(org) ? ok(y, b, a) : ok(y, a, b);
  }
  m = v.match(/([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/);
  if (m && PED_MON[m[1].slice(0, 4).toLowerCase()] || m && PED_MON[m[1].slice(0, 3).toLowerCase()]) return ok(+m[3], PED_MON[m[1].slice(0, 4).toLowerCase()] || PED_MON[m[1].slice(0, 3).toLowerCase()], +m[2]);
  m = v.match(/(\d{1,2})[\s-]+([A-Za-z]{3,9})\.?[\s-]+(\d{4})/);
  if (m && PED_MON[m[2].slice(0, 3).toLowerCase()]) return ok(+m[3], PED_MON[m[2].slice(0, 3).toLowerCase()], +m[1]);
  return '';
}
function parsePedigree(text) {
  const org = pedOrgOf(text), out = {}, raw = {};
  const alias = PED_LABELS.flatMap(([k, as]) => as.map(a => [a, k])).sort((x, y) => y[0].length - x[0].length);
  const esc2 = s => s.replace(/[.*+?^${}()|[\]\\#]/g, '\\$&').replace(/ /g, '\\s*');
  const re = new RegExp(`(^|[^A-Za-z])(${alias.map(a => esc2(a[0])).join('|')})\\s*([:：;])?`, 'gi');
  const keyOf = s => { const n = s.replace(/\s+/g, ' ').toUpperCase().replace(/ ?# ?/, '#'); return (alias.find(a => a[0].replace(/ ?# ?/, '#') === n) || [])[1]; };
  const lines = String(text || '').split(/\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/transfer\s+of\s+ownership|new\s+owner|payment\s+information/i.test(line)) break;   // 下面是轉讓表格，不讀
    const hits = [];
    let m; re.lastIndex = 0;
    while ((m = re.exec(line))) {
      const lab = m[2], k = keyOf(lab);
      // 有冒號才不分大小寫；沒冒號時要整個大寫（證明上的欄位名稱），避免讀到一般句子裡的字
      if (k && (m[3] || (lab === lab.toUpperCase() && lab.length > 2))) hits.push({ k, s: m.index + m[1].length, e: m.index + m[0].length });
      if (m[0].length === 0) re.lastIndex++;
    }
    hits.forEach((h, j) => {
      let v = line.slice(h.e, j + 1 < hits.length ? hits[j + 1].s : undefined).trim();
      if (!v && j === hits.length - 1 && lines[i + 1] && !re.test(lines[i + 1])) v = lines[i + 1].trim();
      re.lastIndex = 0;
      // 去掉辨識時多讀到的雜訊：右邊遠處的零星符號（「British Shorthair      )」）、Not For Breeding 註記
      v = v.replace(/\s*Not\s+For\s+Breeding.*$/i, '').replace(/(\s{4,}\S{1,2})+\s*$/, '')
        .replace(/^[\s:：;|.\-]+|[\s|;]+$/g, '').replace(/\s+/g, ' ').trim();
      if (v && !(h.k in raw)) raw[h.k] = v;
    });
  }
  if (!raw.pedName && raw._name) raw.pedName = raw._name;
  if (org) out.pedOrg = org;
  for (const k of ['pedName', 'pedColor', 'pedSire', 'pedDam', 'pedBreeder']) if (raw[k] && /[A-Za-z0-9\u4e00-\u9fff]/.test(raw[k])) out[k] = raw[k];
  const no = raw.pedNo && raw.pedNo.match(/[A-Z]{2,4}\s?\d[\d\s-]{4,}\d|\d[\d\s-]{4,}\d/i) || text.match(/\b[A-Z]{3}\s?\d{6}\s?\d{3}\b/);
  if (no) out.pedNo = no[0].replace(/\s+/g, ' ').trim();
  const chip = (raw.chip || '').replace(/[\s-]/g, '').match(/\d{9,15}/) || text.match(/\b\d{15}\b/);
  if (chip) out.chip = chip[0];
  if (raw.birthday) out.birthday = pedDate(raw.birthday, org);
  if (raw.pedDate) out.pedDate = pedDate(raw.pedDate, org);
  if (raw.sex) {
    const s = raw.sex;
    out.gender = /female|^f\b|母|queen/i.test(s) ? '母' : /male|^m\b|公|tom/i.test(s) ? '公' : '';
    if (/neuter|spay|alter/i.test(s)) out.neut = 'yes';
  }
  if (raw.breed) { const b = raw.breed.replace(/\s+/g, ' ').trim(); out.breed = PED_BREED_ZH[b.toLowerCase()] || b; }
  Object.keys(out).forEach(k => { if (!out[k]) delete out[k]; });
  return out;
}

const PED_FILL = [['pedOrg', '登記協會'], ['pedNo', '證明號碼'], ['pedName', '登記名'], ['pedColor', '毛色'], ['pedSire', '父親'], ['pedDam', '母親'],
  ['pedBreeder', '繁殖者／貓舍'], ['pedDate', '登記日期'], ['birthday', '生日'], ['gender', '性別'], ['neut', '結紮'], ['breed', '品種'], ['chip', '晶片號碼']];
// 列出讀到的資料：表單空白或相同的預先勾選，和表單不同的不勾（顯示目前的值），按「填入」才改表單（還要按儲存才會存）
function openPedFill(found, f) {
  const bdCur = () => { const g = n => String(f.elements.namedItem(n)?.value || '').trim(), y = g('bdY'), m = g('bdM'), d = g('bdD'); return !y ? '' : !m ? y : `${y}-${m.padStart(2, '0')}` + (d ? `-${d.padStart(2, '0')}` : ''); };   // v540 生日是三格
  const cur = k => k === 'birthday' ? bdCur() : k === 'gender' || k === 'neut' ? (f.querySelector(`input[name=${k}]:checked`)?.value || '') : String(f.elements.namedItem(k)?.value || '').trim();
  const show = (k, v) => !v ? '' : k === 'pedDate' || k === 'birthday' ? fmtDate(v) : k === 'neut' ? (v === 'yes' ? '已結紮' : '未結紮') : v;
  const rows = PED_FILL.filter(([k]) => found[k]);
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<form class="sheet" role="dialog" aria-label="從證明讀到的資料"><div class="grab"></div>
    <h2 style="margin:0 0 4px">從證明讀到的資料</h2>
    <p class="muted small" style="margin:0 0 10px">請對照證明確認，按「儲存」才會存</p>
    <div class="pflist">${rows.map(([k, l]) => { const c0 = cur(k), same = c0 === found[k], on = !c0 || same;
      return `<label class="pfrow"><input type="checkbox" data-k="${k}" ${on ? 'checked' : ''}><span class="pfl">${l}</span>
        <span class="pfv"><b>${esc(show(k, found[k]))}</b>${c0 && !same ? `<small>目前：${esc(show(k, c0))}</small>` : same ? '<small>和目前相同</small>' : ''}</span></label>`; }).join('')}</div>
    ${cbarHTML('', { ox: 'id="pfok"' })}</form>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const form = ov.querySelector('form'), close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
  const upd = () => { const n = $$('input[data-k]:checked', ov).length; $('#pfok', ov).textContent = n ? `填入 ${n} 項` : '填入'; $('#pfok', ov).disabled = !n; };
  ov.addEventListener('change', upd); upd();
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-a=cancel]')) close(); });
  form.onsubmit = e => {
    e.preventDefault();
    const ks = $$('input[data-k]:checked', ov).map(x => x.dataset.k);
    const order = ks;
    for (const k of order) {
      if (!ks.includes(k)) continue;
      const v = found[k];
      if (k === 'gender' || k === 'neut') {
        const r = f.querySelector(`input[name=${k}][value="${v}"]`);
        if (r && !r.disabled) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
      } else if (k === 'pedOrg') {
        const s = f.elements.namedItem('pedOrg'); s.value = [...s.options].some(o => o.value === v) ? v : '其他';
      } else if (k === 'birthday') {
        const [y, m, d] = String(v).split('-'); [['bdY', y], ['bdM', m], ['bdD', d]].forEach(([n, x]) => { const el = f.elements.namedItem(n); if (el) el.value = x ? String(n === 'bdY' ? x : +x) : ''; });
      } else {
        const el = f.elements.namedItem(k); if (!el) continue;
        el.value = v; el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    close();
    toast(`已填入 ${ks.length} 項，請核對後按「儲存」`);
  };
}

// v463 貓咪總覽的編輯模式（原本「設定 → 貓咪首頁」的內容）：區塊順序、顯示、今日紀錄類型、筆數；按底部「儲存」才寫入
function wireOvEdit() {
  enableReorder($('#ovsecs'), async ids => { await savePref('homeCfg', { order: ids }); }, '.ovsec');
  $$('[id^="hs-"]').forEach(x => x.onchange = async () => {
    const k = x.id.slice(3), hid = PREFS.homeCfg.hidden.filter(y => y !== k);
    if (!x.checked) hid.push(k);
    await savePref('homeCfg', { hidden: hid });
    x.closest('.ovsec').classList.toggle('off', !x.checked);
  });
  $$('[data-emn]').forEach(b => b.onclick = async () => { await savePref('homeCfg', { [b.dataset.emn]: +b.dataset.v }); await emRerender(); });
  const tb = $('#emToday');
  if (tb) tb.onclick = () => {
    const keys = todayKeys(PREFS.homeCfg.today), daily = pickTypes().filter(t => !t.hidden && t.k !== 'visit');
    keys.forEach(k => { if (!daily.some(t => t.k === k) && todayTypeOf(k)) daily.push(todayTypeOf(k)); });
    openTodayPicker(daily, keys, async l => { await savePref('homeCfg', { today: l }); await emRerender(); });
  };
  $('#ovReset').onclick = async () => { await resetPref('homeCfg'); await emRerender(); };
}
