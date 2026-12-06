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
function ageAt(bd, date) {
  if (!bd || !date || date < bd) return '';
  const [y1, m1, d1] = bd.split('-').map(Number), [y2, m2, d2] = date.split('-').map(Number);
  let months = (y2 - y1) * 12 + (m2 - m1), days = d2 - d1;
  if (days < 0) { months--; days += new Date(Date.UTC(y2, m2 - 1, 0)).getUTCDate(); }
  const y = Math.floor(months / 12), m = months % 12;
  if (y) return `${y} 歲${m ? ` ${m} 個月` : ''}`;
  if (m) return `${m} 個月${days ? ` ${days} 天` : ''}`;
  return `${days} 天`;
}

function weightSeries(ctx) {
  return ctx.events.filter(e => e.type === 'weight' && numOf(e.value) != null)
    .sort((a, b) => a.date.localeCompare(b.date));
}

async function tabWeight(ctx, q) {
  const id = ctx.cat.id, u = await weightUnit(), U = W_UNITS[u];
  const range = q.get('range') || 'all';
  const from = { '1y': addMonths(today(), -12), '6m': addMonths(today(), -6), '3m': addMonths(today(), -3) }[range] || null;
  const all = weightSeries(ctx);
  const list = from ? all.filter(e => e.date >= from) : all;
  const last = all[all.length - 1], prev = all[all.length - 2];
  // 約半年前最接近的一筆
  // 最接近「半年前」的一筆（至少要相隔 2 個月才有比較意義）
  let half = null;
  if (last) {
    const target = Date.parse(addMonths(last.date, -6)), limit = addMonths(last.date, -2);
    for (const e of all) if (e.date <= limit && (!half || Math.abs(Date.parse(e.date) - target) < Math.abs(Date.parse(half.date) - target))) half = e;
  }
  const pct = (a, b) => ((a - b) / b) * 100;
  let summary;
  if (!last) {
    summary = `<div class="card wsum"><div class="empty" style="padding:16px 0"><div class="big">${ic('chart')}</div>還沒有體重紀錄<br>按「＋ 記錄體重」開始</div></div>`;
  } else {
    const d1 = prev ? last.value - prev.value : null, p6 = half ? pct(last.value, half.value) : null;
    const sign = n => (n > 0 ? '↑' : n < 0 ? '↓' : '＝');
    summary = `<div class="card wsum">
      <div class="muted small">${fmtDate(last.date)}${ageAt(ctx.cat.birthday, last.date) ? ` · ${ageAt(ctx.cat.birthday, last.date)}` : ''}</div>
      <div class="wbig">${wFmt(last.value, u)}<span>${U.label}</span></div>
      <div class="wstats">
        <div><span class="muted small">比上次</span><b>${d1 == null ? '—' : `${sign(d1)} ${W_UNITS[u].from(Math.abs(d1)).toFixed(U.dp)} ${U.label}`}</b></div>
        <div><span class="muted small">${half ? `比 ${fmtDate(half.date.slice(0, 7))}` : '比半年前'}</span><b>${p6 == null ? '—' : `${sign(p6)} ${Math.abs(p6).toFixed(1)}%`}</b></div>
        <div><span class="muted small">紀錄</span><b>${all.length} 筆</b></div>
      </div>
      ${p6 != null && p6 <= -5 ? `<div class="note warnnote">從 ${fmtDate(half.date)} 到 ${fmtDate(last.date)}，體重下降 ${Math.abs(p6).toFixed(1)}%。貓咪體重持續下降值得留意，可以和獸醫討論。</div>` : ''}
    </div>`;
  }
  const unitSeg = `<div class="unitseg" role="group" aria-label="單位">${Object.entries(W_UNITS).map(([k, v]) =>
    `<button type="button" data-u="${k}" class="${k === u ? 'on' : ''}">${v.label}</button>`).join('')}</div>`;
  const rangeH = `<div class="chips-nav" style="margin:0">${[['all', '全部'], ['1y', '1 年'], ['6m', '6 個月'], ['3m', '3 個月']]
    .map(([k, l]) => `<a class="chipbtn ${k === range ? 'on' : ''}" href="${catURL(id, { tab: 'weight', range: k })}">${l}</a>`).join('')}</div>`;
  const desc = [...list].reverse();
  const rows = desc.map((e, i) => {
    const p = desc[i + 1] || all[all.indexOf(e) - 1];
    const d = p ? e.value - p.value : null;
    return `<button type="button" class="wrow" data-id="${e.id}">
      <div><div class="wval">${wFmt(e.value, u)}<small>${U.label}</small></div>
        <div class="muted small">${fmtDate(e.date)}${e.temp ? ` · 體溫 ${e.temp} °C` : ''}${e.note ? ` · ${esc(e.note)}` : ''}</div></div>
      <div class="wright">${ageAt(ctx.cat.birthday, e.date) ? `<span class="agepill">${ageAt(ctx.cat.birthday, e.date)}</span>` : ''}
        ${d != null ? `<span class="muted small">${d > 0 ? '↑' : d < 0 ? '↓' : '＝'} ${W_UNITS[u].from(Math.abs(d)).toFixed(U.dp)}</span>` : ''}</div>
    </button>`;
  }).join('');
  const chartItem = { ...WEIGHT_ITEM, unit: U.label };
  const pts = list.map(e => ({ date: e.date, raw: wFmt(e.value, u), num: +wFmt(e.value, u), range: null }));
  return {
    html: summary + (all.length ? `
      <div class="wctrl">${rangeH}${unitSeg}</div>
      <div class="card"><div class="chart-wrap" id="wchart"></div>
        ${!ctx.cat.birthday ? `<div class="muted small" style="margin-top:6px"><a href="#/cat/${ctx.cat.id}/edit">填寫生日</a>，就會顯示每次紀錄時的年齡。</div>` : ''}</div>
      <div class="card wlist">${rows || '<div class="muted">這段期間沒有紀錄</div>'}</div>` : ''),
    fab: `<button type="button" class="fab" id="wadd">＋ 記錄體重</button>`,
    after() {
      if (pts.length) drawChart($('#wchart'), chartItem, pts);
      $$('.unitseg button').forEach(b => b.onclick = async () => {
        await saveWeightUnit(b.dataset.u); route();
      });
      $$('.wrow').forEach(b => b.onclick = () => openWeightSheet(id, all.find(e => e.id === b.dataset.id)));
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
    ${types.length ? `<div class="ltabs scroll" hidden>${types.map(t => `<button type="button" data-t="${t.k}" class="${t.k === 'weight' ? 'on' : ''}">${icOf(t.icon, 'ic-s')}${t.label}</button>`).join('')}</div>` : ''}
    <div class="grid2" style="margin-top:10px">
      <label class="field" style="margin:0"><span>日期</span><input type="date" name="date" required value="${existing ? existing.date : date || today()}"></label>
      ${timeFieldHTML(existing ? existing.time || '' : nowTime())}
    </div>
    <div class="field" style="margin-top:10px"><span class="muted small">體重</span>
      <div class="wentry small"><input name="v" inputmode="decimal" autocomplete="off" placeholder="0${U.dp ? '.' + '0'.repeat(U.dp) : ''}" value="${existing ? wFmt(existing.value, u) : ''}" aria-label="體重"><span id="wul">${U.label}</span></div>
      <div class="wunits" id="wunits"></div>
      <div class="muted small" id="whint" style="text-align:center;min-height:1.4em"></div></div>
    ${existing?.temp != null ? `<label class="field" style="margin-top:10px"><span>體溫（選填）</span><input name="temp" inputmode="decimal" value="${existing.temp}" placeholder="例如：38.5（°C）"></label>` : ''}
    <label class="field" style="margin-top:10px"><span>備註</span><textarea name="note" class="autogrow note1" rows="1" placeholder="選填，例如：飯前量">${esc(existing?.note || '')}</textarea></label>
    </div>
    <div class="btnrow cbar"><button type="button" class="btn" data-a="cancel">取消</button><button class="btn primary">儲存</button></div>
    ${existing ? '<button type="button" class="btn danger block delbtn" data-a="del">刪除這筆紀錄</button>' : ''}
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
  setTimeout(() => vin.focus(), 250);
  const close = () => { ov.classList.remove('on'); document.body.classList.remove('noscroll'); setTimeout(() => ov.remove(), 220); };
  // 提示上一次的體重，方便發現輸入錯誤
  const hint = async () => {
    const evs = (await dbByIdx('events', 'catId', cur)).filter(e => e.type === 'weight' && e.id !== existing?.id && e.value != null)
      .sort((a, b) => a.date.localeCompare(b.date));
    const p = evs[evs.length - 1];
    $('#whint', ov).textContent = p ? `上一次：${wFmt(p.value, u)} ${U.label}（${fmtDate(p.date)}）` : '';
  };
  hint();
  ov.addEventListener('click', async e => {
    const a = e.target.closest('[data-a]')?.dataset.a, cb = e.target.closest('[data-cat]');
    if (e.target === ov || a === 'cancel') return close();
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
    const kg = +U.to(n).toFixed(3);
    if (kg > 15 && !await askConfirm(`${n} ${U.label} = ${kg} kg，確定沒有輸入錯嗎？`, { ok: '沒有錯' })) return;
    await saveWeightUnit(u);   // 這次選的單位，之後顯示與記錄都用它
    const ev = existing ? { ...existing } : { id: uid(), type: 'weight', title: '', catId: cur };
    ev.catId = cur; ev.date = f.elements.date.value; ev.time = f.elements.time.value; ev.value = kg; ev.note = f.elements.note.value.trim();
    ev.temp = f.elements.temp ? numOf(f.elements.temp.value) : null;   // v383 體溫獨立成類型；舊的體重紀錄有體溫才顯示這一欄
    if (ev.temp != null && (ev.temp < 35 || ev.temp > 42) && !await askConfirm(`體溫 ${ev.temp} °C 可能有誤，請確認是否正確`, { ok: '數值正確' })) return;
    if (ev.temp >= 39.5) alert('體溫偏高（貓正常約 38–39.2 °C），若同時精神或食慾差，建議就醫。');
    const dup = await checkDupEvent(ev);
    if (!dup) return;
    await dbPut('events', ev);
    if (!existing) rememberLogCat(ev.catId);
    if (dup !== 'new') await replaceOldEvent(dup.id, ev.id, true);
    close(); toast(dup !== 'new' ? '已取代舊紀錄' : '已儲存');
    const target = catURL(cur, { tab: 'weight' });
    if (stay || location.hash === target) route(); else location.hash = target;
  };
}
