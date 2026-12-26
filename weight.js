'use strict';
/* ================= 體重 ================= */
// v356 體重單位只有 kg／g（預設 kg），記錄體重時選，選的單位記在 kv weightUnit；舊的 jin、lb、自訂單位讀到時當成 kg；體重一律存 kg
const W_UNITS = {
  kg: { label: 'kg', from: kg => kg, to: v => v, dp: 2 },
  g: { label: 'g', from: kg => kg * 1000, to: v => v / 1000, dp: 0 },
};
let _wUnit = null;
async function weightUnit() {
  if (!_wUnit) { const v = await dbGet('kv', 'weightUnit').catch(() => null); _wUnit = v === 'g' ? 'g' : 'kg'; }
  return W_UNITS[_wUnit] ? _wUnit : 'kg';
}
async function saveWeightUnit(u) {
  _wUnit = u;
  await dbPut('kv', u, 'weightUnit');
}
const wFmt = (kg, u) => W_UNITS[u].from(+kg).toFixed(W_UNITS[u].dp);

// 指定日期時的年齡：1 歲 4 個月；未滿一歲顯示到天
function ageAt(bd, date, est) {
  const p = bdPrec(bd); if (!p || !date) return '';
  const f = bdFull(bd);
  if (date < f && p === 'y' && date.slice(0, 4) === bd) return '未滿 1 歲';   // v591 只填年份、同一年的紀錄
  if (date < f && p === 'm' && date.slice(0, 7) === bd) return '未滿 1 個月';
  if (date < f) return '';
  if (p !== 'd' || est) {   // v540 生日只有年／年月或預估：只講到月（只有年只講到歲），前面加「約」
    const [a, b] = [f, date].map(x => x.split('-').map(Number)); let mo = (b[0] - a[0]) * 12 + b[1] - a[1]; if (b[2] < a[2]) mo--;
    const yy = Math.floor(mo / 12), mm = mo % 12;
    if (p === 'y') return yy ? `約 ${yy} 歲` : '未滿 1 歲';
    if (!yy && !mm) return '未滿 1 個月';   // v593 原本「約 0 個月」
    return '約 ' + (yy ? `${yy} 歲${mm ? ` ${mm} 個月` : ''}` : `${mm} 個月`);
  }
  const [y1, m1, d1] = bd.split('-').map(Number), [y2, m2, d2] = date.split('-').map(Number);
  let months = (y2 - y1) * 12 + (m2 - m1), days = d2 - d1;
  if (days < 0) { months--; days = daysBetween(addMonths(bd, months), date); }   // v593 生日在月底時原本會算出負的天數（1/31 → 3/1 顯示「1 個月 -2 天」）
  const y = Math.floor(months / 12), m = months % 12;
  if (y) return `${y} 歲${m ? ` ${m} 個月` : ''}`;
  if (m) return `${m} 個月${days ? ` ${days} 天` : ''}`;
  return `${days} 天`;
}

function weightSeries(ctx) {
  return ctx.events.filter(e => e.type === 'weight' && numOf(e.value) != null)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));   // v588 同一天依時間
}

async function tabWeight(ctx, q) {
  const id = ctx.cat.id, u = await weightUnit(), U = W_UNITS[u];
  // v606 時間區間和血檢同一套（近 1 個月～近 3 年、全部、自訂），留在分析時記住上次選的
  const range = q.get('range') || window._rngMem || 'all', from = rangeFrom(range), to = rangeTo(range);
  window._rngMem = range;
  const all = weightSeries(ctx);
  const list = all.filter(e => (!from || e.date >= from) && (!to || e.date <= to));
  const last = all[all.length - 1], prev = all[all.length - 2];
  // v467 近 30／90 天變化：和那段期間內最早的一筆比（期間內少於 2 筆時顯示「—」）
  const since = days => { if (!last) return null; const lim = new Date(Date.parse(last.date) - days * 864e5).toISOString().slice(0, 10);
    const f = all.find(e => e.date >= lim); return f && f !== last ? f : null; };
  const w30 = since(30), w90 = since(90);
  const pct = (a, b) => ((a - b) / b) * 100;
  let summary;
  if (!last) {
    summary = `<div class="empty">還沒有紀錄</div>`;   // v531 和其他空白畫面一樣（不放卡片）
  } else {
    const d1 = prev ? last.value - prev.value : null;
    const sign = n => (n > 0 ? '↑' : n < 0 ? '↓' : '＝');
    const pc = f => { if (!f) return '<b>—</b>'; const v = pct(last.value, f.value);
      return `<b class="${v <= -5 ? 'wdrop' : ''}">${sign(v)} ${Math.abs(v).toFixed(1)}%</b>`; };
    summary = `<div class="card wsum">
      <div class="muted small">${fmtDate(last.date)}${ageAt(ctx.cat.birthday, last.date, ctx.cat.birthdayEst) ? ` · ${ageAt(ctx.cat.birthday, last.date, ctx.cat.birthdayEst)}` : ''}</div>
      <div class="wbig">${wFmt(last.value, u)}<span>${U.label}</span></div>
      <div class="wstats">
        <div><span class="muted small">比上次</span><b>${d1 == null ? '—' : `${sign(d1)} ${W_UNITS[u].from(Math.abs(d1)).toFixed(U.dp)} ${U.label}`}</b></div>
        <div><span class="muted small">近 30 天</span>${pc(w30)}</div>
        <div><span class="muted small">近 90 天</span>${pc(w90)}</div>
      </div>
    </div>`;
  }
  const unitSeg = `<div class="unitseg" role="group" aria-label="單位">${Object.entries(W_UNITS).map(([k, v]) =>
    `<button type="button" data-u="${k}" class="${k === u ? 'on' : ''}">${v.label}</button>`).join('')}</div>`;
  const rangeH = rangeChipsHTML(range, r => catURL(id, { tab: 'weight', range: r }));
  const desc = [...list].reverse();
  const rows = desc.map((e, i) => {
    const p = desc[i + 1] || all[all.indexOf(e) - 1];
    const d = p ? e.value - p.value : null;
    return `<button type="button" class="wrow" data-id="${e.id}">
      <div><div class="wval">${wFmt(e.value, u)}<small>${U.label}</small></div>
        <div class="muted small">${fmtDate(e.date)}${e.temp ? ` · 體溫 ${e.temp} °C` : ''}${e.note ? ` · ${esc(e.note)}` : ''}</div></div>
      <div class="wright">${ageAt(ctx.cat.birthday, e.date, ctx.cat.birthdayEst) ? `<span class="agepill">${ageAt(ctx.cat.birthday, e.date, ctx.cat.birthdayEst)}</span>` : ''}
        ${d != null ? `<span class="muted small">${d > 0 ? '↑' : d < 0 ? '↓' : '＝'} ${W_UNITS[u].from(Math.abs(d)).toFixed(U.dp)}</span>` : ''}</div>
    </button>`;
  }).join('');
  const chartItem = { ...WEIGHT_ITEM, unit: U.label };
  const pts = list.map(e => ({ date: e.date, raw: wFmt(e.value, u), num: +wFmt(e.value, u), range: null }));
  return {
    html: summary + (all.length ? `
      <div class="wctrl">${rangeH.split(/(?=<div class="drange)/)[0]}${unitSeg}</div>${rangeH.split(/(?=<div class="drange)/)[1] || ''}
      <div class="card"><div class="chart-wrap" id="wchart"></div>${pts.length ? saveChartBtn('wsave') : ''}
</div>
      <div class="card wlist">${rows || '<div class="muted">這段期間沒有紀錄</div>'}</div>` : ''),
    fab: `<button type="button" class="fab" id="wadd">＋ 記錄體重</button>`,
    after() {
      if (pts.length) drawChart($('#wchart'), chartItem, pts);
      if (pts.length) $('#wsave').onclick = ev => saveChartPNG($('#wchart'), { title: `體重（${U.label}）`, sub: `${ctx.cat.name} · 製圖 ${fmtDate(today())}`, file: '體重' }, ev.currentTarget);
      $$('.unitseg button').forEach(b => b.onclick = async () => {
        await saveWeightUnit(b.dataset.u); route();
      });
      $$('.wrow').forEach(b => b.onclick = () => { location.hash = `#/event/${b.dataset.id}`; });   // v468 先看詳情，按「編輯」才改
      $('#wadd').onclick = () => openWeightSheet(id);
      if (q.get('add') === '1') { history.replaceState(history.state, '', catURL(id, { tab: 'weight', range })); openWeightSheet(id); }
      if (q.get('edit')) {
        const e = all.find(x => x.id === q.get('edit'));
        history.replaceState(history.state, '', catURL(id, { tab: 'weight', range }));
        if (e) openWeightSheet(id, e);
      }
    },
  };
}

/* ---------- 從下方滑出的快速記錄面板 ---------- */
// v626 和這天之前最近一次的體重差超過 20%：先問數字對不對（使用者同意）
async function weightOK(catId, date, kg, exId, u = 'kg') {
  const p = (await dbByIdx('events', 'catId', catId)).filter(x => x.type === 'weight' && x.id !== exId && +x.value > 0 && x.date <= date)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '')).pop();
  if (!p || Math.abs(kg - p.value) / p.value <= 0.2) return true;
  const t = v => `${wFmt(v, u)} ${W_UNITS[u].label}`;
  return askConfirm(`上次 ${t(p.value)}，這次 ${t(kg)}，差很多，請確認是否正確`, { ok: '正確，儲存', cancel: '回去修改' });
}
async function openWeightSheet(catId, existing, stay = false, { date, instant, tabX } = {}) {   // stay：存完留在原頁（日曆裡直接改）
  const cats = sortCats(await dbAll('cats'));
  let u = await weightUnit(), U = W_UNITS[u];
  let cur = existing ? existing.catId : (catId || lastLogCat(cats));
  const ov = document.createElement('div');
  ov.className = 'sheet-ov fullpg';
  const types = existing ? [] : shownEvTypes('weight').filter(t => t.k !== 'visit');
  ov.innerHTML = `<form class="sheet" role="dialog" aria-label="記錄體重">
    <div class="fphd"><button type="button" class="fpback" data-a="cancel" aria-label="返回">${ic('back')}</button><h1 class="fph">${existing ? '編輯' : '新增'}${esc(evType('weight').label)}紀錄</h1></div>
    <div class="card fpcard">
    ${!existing && cats.length > 1 ? `<div class="sheetcats">${cats.map(c => `<button type="button" data-cat="${c.id}" class="${c.id === cur ? 'on' : ''}">${avatarHTML(c, 42)}<span>${esc(c.name)}</span></button>`).join('')}</div>` : ''}
    ${types.length ? `<div class="ltabs scroll" hidden>${types.map(t => `<button type="button" data-t="${t.k}" class="${t.k === 'weight' ? 'on' : ''}">${icOf(t.icon, 'ic-s')}${esc(t.label)}</button>`).join('')}</div>` : ''}
    <div class="grid2" style="margin-top:10px">
      <label class="field" style="margin:0"><span>日期</span><input type="date" name="date" required value="${existing ? existing.date : date || today()}"></label>
      ${timeFieldHTML(existing ? existing.time || '' : nowTime())}
    </div>
    <div class="field" style="margin-top:10px"><span class="muted small">體重</span>
      <div class="wentry small"><input name="v" inputmode="decimal" autocomplete="off" placeholder="0${U.dp ? '.' + '0'.repeat(U.dp) : ''}" value="${existing ? wFmt(existing.value, u) : ''}" aria-label="體重"><span id="wul">${U.label}</span></div>
      <div class="wunits" id="wunits"></div>
      <div class="muted small" id="whint" style="text-align:center;min-height:1.4em"></div></div>
    ${existing?.temp != null ? `<label class="field" style="margin-top:10px"><span>體溫</span><input name="temp" inputmode="decimal" value="${existing.temp}" placeholder="例如：38.5（°C）"></label>` : ''}
    <label class="field" style="margin-top:10px"><span>備註</span><textarea name="note" class="autogrow note1" rows="1">${esc(existing?.note || '')}</textarea></label>
    </div>
    ${existing ? delBtnHTML('刪除這筆紀錄', 'data-a="del"') : ''}
    ${cbarHTML()}
  </form>`;
  document.body.appendChild(ov);
  document.body.classList.add('noscroll');
  if (instant) { ov.classList.add('instant', 'on'); requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.remove('instant'))); }
  else requestAnimationFrame(() => ov.classList.add('on'));
  const f = $('form', ov), vin = f.elements.v;
  wireTimeField(f);
  // 單位：kg｜g，換單位時已輸入的數字跟著換算
  const drawUnits = () => {
    $('#wunits', ov).innerHTML = ['kg', 'g'].map(k => `<button type="button" data-wu="${k}" class="${k === u ? 'on' : ''}">${W_UNITS[k].label}</button>`).join('');
  };
  const useUnit = nu => {
    const n = numOf(vin.value.replace(/，/g, '.'));
    const kg = n != null && n > 0 ? U.to(n) : null;
    u = nu; U = W_UNITS[u];
    if (kg != null) vin.value = wFmt(kg, u);
    vin.placeholder = '0' + (U.dp ? '.' + '0'.repeat(U.dp) : '');
    $('#wul', ov).textContent = U.label;
    drawUnits(); hint();
  };
  drawUnits();
  const tab0 = $('.ltabs .on', ov); if (tab0) $('.ltabs', ov).scrollLeft = tabX != null ? tabX : tab0.offsetLeft - 60;
  setTimeout(() => { vin._kbUntil = Date.now() + 1500; vin.focus(); }, 250);   // v621 剛打開時不往下捲（原本貓咪、日期會被捲走，看不出記的是哪隻）
  const close = () => { ov.classList.remove('on'); document.body.classList.remove('noscroll'); setTimeout(() => ov.remove(), 220); };
  // 提示上一次的體重，方便發現輸入錯誤
  const hint = async () => {
    const evs = (await dbByIdx('events', 'catId', cur)).filter(e => e.type === 'weight' && e.id !== existing?.id && e.value != null)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));   // v621 同一天兩筆要比時間
    const p = evs[evs.length - 1];
    $('#whint', ov).textContent = p ? `上一次：${wFmt(p.value, u)} ${U.label}（${fmtDate(p.date)}）` : '';
  };
  hint();
  ov.addEventListener('click', async e => {
    const a = e.target.closest('[data-a]')?.dataset.a, cb = e.target.closest('[data-cat]');
    if (e.target === ov || a === 'cancel') {   // v624
      if (formChanged(f)) { const k = await askLeave(); if (!k) return; if (k === 'save') return $('.cbar .primary', f).click(); }
      return close();
    }
    const tb = e.target.closest('[data-t]');
    if (tb && tb.dataset.t !== 'weight') {   // v314 換到其他類型：開同樣格式的紀錄面板
      const ty = tb.dataset.t, d = f.elements.date.value, x = $('.ltabs', ov).scrollLeft;
      if (FULL_TYPES.includes(ty)) close(); else ov.remove();
      if (FULL_TYPES.includes(ty)) { location.hash = `#/event/new?cat=${cur}&date=${d}&type=${ty}`; return; }
      const ex = EV_EXTRA.find(x => x.k === ty);
      return openLogSheet(ex ? { catId: cur, date: d, type: 'custom', preset: { title: ex.label, icon: ex.icon }, instant: true, tabX: x } : { catId: cur, date: d, type: ty, instant: true, tabX: x });
    }
    const wb = e.target.closest('[data-wu]');
    if (wb) { useUnit(wb.dataset.wu); return; }
    if (cb) { cur = cb.dataset.cat; $$('.sheetcats button', ov).forEach(b => b.classList.toggle('on', b === cb)); hint(); }
    if (a === 'del' && await askConfirm('刪除這筆體重紀錄？\n' + TRASH_NOTE, { ok: '刪除', danger: true })) { await deleteEvent(existing.id); close(); toast(TRASH_TOAST); route(); }
  });
  f.onsubmit = async e => {
    e.preventDefault();
    const n = numOf(vin.value.replace(/，/g, '.'));
    if (n == null || n <= 0) { vin.focus(); return toast('請輸入體重'); }
    // v591 建議 8：編輯時沒改數字就不寫回（例如存的是 4125 g，畫面顯示 4.13 kg，直接儲存不會變成 4130 g）
    const kg = existing && existing.value != null && vin.value.trim() === wFmt(existing.value, u) ? +existing.value : +U.to(n).toFixed(3);
    if (kg > 15 && !await askConfirm(`體重 ${n} ${U.label}${u === 'kg' ? '' : `（${kg} kg）`} 可能有誤，請確認是否正確`, { ok: '確認無誤' })) return;
    if (kg <= 15 && !(existing && kg === +existing.value && cur === existing.catId) && !await weightOK(cur, f.elements.date.value, kg, existing?.id, u)) return;   // v626
    await saveWeightUnit(u);   // 這次選的單位，之後顯示與記錄都用它
    const ev = existing ? { ...existing } : { id: uid(), type: 'weight', title: '', catId: cur };
    ev.catId = cur; ev.date = f.elements.date.value; ev.time = f.elements.time.value; ev.value = kg; ev.note = f.elements.note.value.trim();
    ev.temp = f.elements.temp ? numOf(f.elements.temp.value) : null;   // v383 體溫獨立成類型；舊的體重紀錄有體溫才顯示這一欄
    if (ev.temp != null && (ev.temp < 35 || ev.temp > 42) && !await askConfirm(`體溫 ${ev.temp} °C 可能有誤，請確認是否正確`, { ok: '確認無誤' })) return;
    if (ev.temp >= 39.5) alert('體溫偏高（貓正常約 38–39.2 °C），若同時精神或食慾差，建議就醫。');
    const dup = await checkDupEvent(ev);
    if (!dup) return;
    await dbPut('events', ev);
    const okTxt = await savedTxt([ev.catId]);
    if (!existing) rememberLogCat(ev.catId);
    if (dup !== 'new') await replaceOldEvent(dup.id, ev.id, true);
    close(); toast(dup !== 'new' ? '已取代舊紀錄' : okTxt);
    const target = catURL(cur, { tab: 'weight' });
    if (stay || location.hash === target) route(); else location.hash = target;
  };
  guardSubmit(f);   // v588 連按兩次儲存只存一次
}
