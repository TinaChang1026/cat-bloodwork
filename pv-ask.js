'use strict';
/* v496 預覽：記日常紀錄時「要不要一起完成定期事項」的視窗（只在 demo.html?pv=ask 載入，正式 app 不載入）。
   使用者給兩張參考圖（狀態表格、項目卡片）重做版本；用字照目前 App：提醒頁的「剩餘 N 天／超過 N 天」、按鈕「已完成」、
   日期照提醒頁右上角的設定（careMD：今年只寫月日，或一律完整日期）。另有「兩盆貓砂」情況：一個視窗勾這次換了哪幾盆。 */
(() => {
  const T = today();
  const SIT = [['due', '今天到期'], ['soon', '剩餘 3 天'], ['over', '超過 2 天'], ['times', '一天好幾次'], ['two', '兩盆貓砂']];
  const VERS = [['0', '目前'], ['B', 'B（你選的）'], ['B1', 'B1 白色卡片'], ['B2', 'B2 清單'], ['B3', 'B3 左邊色條'], ['X', '其他確認視窗（按鈕統一後）']];
  const NOTE = {
    0: '目前：一段文字＋「下次會從 12/07 開始算」；兩盆時會連續問兩次',
    A: 'A（參考圖一）：標題＋一句問句＋灰框「目前狀態｜完成後下次」兩列，狀態用提醒頁的顏色',
    B: 'B（參考圖二）：標題＋灰框裡放圖示、名稱、狀態，下面一列「完成後下次」',
    C: 'C：灰框裡的那一列和提醒頁長得一樣',
    B1: 'B1：視窗淺灰底＋每項一張白色卡片（和換砂完成面板 A2 同一套）；狀態用 App 的紅／橘標籤；按鈕 略過｜確認（灰｜藍底，和其他面板一樣）',
    B2: 'B2：不用框，像提醒頁的清單：細線分隔、第二行狀態、第三行完成後下次；按鈕同 B1',
    B3: 'B3：白色卡片左邊一條狀態色（紅＝超過、橘＝快到期、藍＝還早），狀態用同色文字；按鈕同 B1',
    X: '按鈕統一後，其他確認視窗（例如刪除）也會變成這樣：取消＝灰、主要＝藍底白字、刪除＝灰底紅字',
  };
  let V = 'B1', S = 'due', CATS = [];
  const mk = (name, back, extra = {}) => ({ id: 'pv' + name, name, icon: 'cycle', mode: 'cycle', cycleDays: 40, lastDone: addDays(T, -back), ...extra });
  const items = () => S === 'two' ? [mk('換貓砂（方）', 42, { catIds: [] }), mk('換貓砂（長）', 32, { catIds: [] })]
    : S === 'times' ? [{ id: 'pvt', name: '餵藥（心臟）', icon: 'pill', mode: 'cycle', perDay: 2, times: ['08:00', '20:00'], catIds: ['c1'], _t: 1 }]
    : [mk('全盆換砂', S === 'due' ? 40 : S === 'soon' ? 37 : 42)];
  // 狀態：和提醒頁同一套字與顏色（超過＝紅、3 天內＝橘）
  const stat = s => {
    if (s._t) return { lv: 'warn', txt: '今天完成 1 / 2 次', big: ['今天', '1', '/2'] };
    const d = daysBetween(T, nextCycle(s));
    return d < 0 ? { lv: 'bad', txt: `超過 ${-d} 天`, big: ['超過', -d, '天'] } : d === 0 ? { lv: 'warn', txt: '今天到期', big: ['剩餘', 0, '天'] }
      : { lv: d <= 3 ? 'warn' : '', txt: `剩餘 ${d} 天`, big: ['剩餘', d, '天'] };
  };
  const after = s => s._t ? '今天 2 / 2 次' : careMD(addDays(T, +s.cycleDays));
  const seg = a => a.map(x => `<span class="mseg">${x}</span>`).join(' · ');   // 每一段不從中間斷開
  const sub = s => s._t ? seg(['每天 2 次', '下一次 20:00']) : seg([`每 ${s.cycleDays} 天`, `下次 ${careMD(nextCycle(s))}`]);
  const tag = s => CATS.length < 2 ? '' : !(s.catIds || []).length ? '<span class="ctag sh">共用</span>' : (s.catIds || []).map(id => { const c = CATS.find(x => x.id === id); return c ? `<span class="ctag">${avatarHTML(c, 18)}${esc(c.name)}</span>` : ''; }).join('');
  const two = () => S === 'two';
  const chk = (s, on) => two() ? `<span class="pvck${on ? ' on' : ''}" data-ck="${s.id}">${ic('check', 'ic-s')}</span>` : '';
  const defOn = s => stat(s).lv !== '';   // 兩盆時：快到期（3 天內）或超過的先勾
  const box = list => {
    if (V === 'A') return list.map(s => { const t = stat(s); return `<div class="pvbox">${two() ? `<div class="pvrow pvh">${chk(s, defOn(s))}<b>${esc(s.name)}</b>${tag(s)}</div>` : ''}
      <div class="pvkv"><span>目前狀態</span><b class="lv-${t.lv}">${t.txt}</b></div><div class="pvkv"><span>完成後下次</span><b>${after(s)}</b></div></div>`; }).join('');
    if (V === 'B') return list.map(s => { const t = stat(s); return `<div class="pvbox"><div class="pvrow">${chk(s, defOn(s))}${supIcon(s)}<div class="pvnm"><div class="pvtl"><b>${esc(s.name)}</b>${tag(s)}</div><span class="lv-${t.lv}">${t.txt}</span></div></div>
      <div class="pvkv pvline"><span>完成後下次</span><b class="acc">${after(s)}</b></div></div>`; }).join('');
    if (/^B\d/.test(V)) return `<div class="pvl-${V}">` + list.map(s => { const t = stat(s), on = !two() || defOn(s);
      const badge = V === 'B1' ? `<span class="badge ${t.lv === 'bad' ? 'bad' : t.lv === 'warn' ? 'warn' : 'pvok'}">${t.txt}</span>` : `<span class="lv-${t.lv || 'ok'}">${t.txt}</span>`;
      const nxt = V === 'B2' ? `<span class="pvsub">完成後下次 ${after(s)}</span>` : '';
      return `<div class="pvit lv-b-${t.lv || 'ok'}${two() && on ? ' sel' : ''}" ${two() ? `data-card="${s.id}"` : ''}><div class="pvrow">${chk(s, on)}${supIcon(s)}<div class="pvnm"><div class="pvtl"><b>${esc(s.name)}</b>${tag(s)}</div>${badge}${nxt}</div></div>
        ${V === 'B2' ? '' : `<div class="pvkv pvline"><span>完成後下次</span><b>${after(s)}</b></div>`}</div>`; }).join('') + '</div>';
    return list.map(s => { const t = stat(s); return `<div class="pvbox"><div class="pvrow">${chk(s, defOn(s))}${supIcon(s)}<div class="pvnm"><div class="pvtl"><b>${esc(s.name)}</b>${tag(s)}</div><span class="pvsub">${sub(s)}</span></div>
      <span class="pvdays lv-${t.lv}"><small>${t.big[0]}</small><b>${t.big[1]}<em>${t.big[2]}</em></b></span></div>
      <div class="pvkv pvline"><span>完成後下次</span><b class="acc">${after(s)}</b></div></div>`; }).join('');
  };
  const show = () => {
    document.querySelectorAll('.confirm-ov').forEach(x => x.remove());
    const list = items();
    if (V === 'X') {
      const ov = document.createElement('div'); ov.className = 'sheet-ov confirm-ov pvask pvnew';
      ov.innerHTML = `<div class="sheet confirm" role="alertdialog"><h2>最後確認</h2><p class="cmsg">確定要刪除嗎？</p>${cbarHTML('確定刪除', { cancel: '不要刪除', cx: 'data-k="0"', ox: 'type="button" data-k="1"', cls: 'danger' })}</div>
        <div class="sheet confirm" style="margin-top:12px"><p class="cmsg">要離開嗎？還沒儲存的內容會不見。</p>${cbarHTML('離開', { cancel: '取消', cx: 'data-k="0"', ox: 'type="button" data-k="1"' })}</div>`;
      ov.style.flexDirection = 'column';
      document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
      ov.addEventListener('click', e => { if (e.target.closest('[data-k]') || e.target === ov) ov.remove(); });
    } else if (V === '0') {
      const s = list[0], t = stat(s);
      const m = s._t ? `定期事項的「${s.name}」今天已完成 1 / 2 次，要把這次算進去嗎？` : `定期事項的「${s.name}」${t.txt === '今天到期' ? '今天到期' : t.lv === 'bad' ? t.txt : '3 天後'}，要一起標記為已完成嗎？\n下次會從 ${sDate(T)} 開始算。`;
      askConfirm1(two() ? m.replace(s.name, list[0].name) + '\n（按完會再問第二盆）' : m, { ok: '已完成', cancel: '不用' });
    } else {
      const msg = two() ? '這次換了哪幾盆？' : list[0]._t ? `要把這次也算進「${esc(list[0].name)}」嗎？` : `要把「${esc(list[0].name)}」一起標記為已完成嗎？`;
      const nb = /^B\d/.test(V);
      const ov = document.createElement('div'); ov.className = `sheet-ov confirm-ov pvask${nb ? ' pvnew pv' + V : ''}`;
      ov.innerHTML = `<div class="sheet confirm" role="alertdialog"><h2>同步完成定期事項</h2>${V === 'A' || two() ? `<p class="cmsg">${msg}</p>` : ''}${box(list)}
        ${nb ? cbarHTML('確認', { cancel: '略過', cx: 'data-k="0"', ox: 'type="button" data-k="1"' }) : cbarHTML('已完成', { cancel: '不用', cx: 'data-k="0"', ox: 'type="button" data-k="1"' })}</div>`;
      document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
      const okb = ov.querySelector('[data-k="1"]'), upd = () => { okb.disabled = two() && !ov.querySelector('.pvck.on'); };
      upd();
      ov.addEventListener('click', e => { const c = e.target.closest('[data-ck], [data-card]'); if (c) { const it = c.closest('.pvit'), ck = (it || c).querySelector('[data-ck]') || c; ck.classList.toggle('on'); it && it.classList.toggle('sel', ck.classList.contains('on')); upd(); return; } const b = e.target.closest('[data-k]'); if (b || e.target === ov) ov.remove(); });
    }
    let n = document.querySelector('.pvnote'); if (!n) { n = document.createElement('div'); n.className = 'pvnote'; document.body.append(n); }
    n.textContent = NOTE[V] + (two() && V !== '0' ? '。兩盆：一個視窗列出兩盆、勾這次換了哪幾盆（快到期或超過的先勾好）' : '');
  };
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:6px;align-items:center;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvbar button{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;padding:0 10px}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 8px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvask .sheet.confirm h2{text-align:center;margin:0 4px 10px}
    .pvask .cmsg{text-align:center;margin-bottom:14px!important}
    .pvbox{background:var(--bg);border-radius:14px;padding:12px 14px;margin-bottom:10px}
    .pvbox:last-of-type{margin-bottom:16px}
    .pvkv{display:flex;justify-content:space-between;align-items:center;min-height:30px;font-size:15px}
    .pvkv span{color:var(--text-2)}.pvkv b{font-weight:500}
    .pvline{border-top:1px solid var(--line);margin-top:10px;padding-top:10px}
    .pvrow{display:flex;align-items:center;gap:12px;min-width:0}
    .pvrow.pvh{margin-bottom:6px}
    .pvrow .supic{width:40px;height:40px;flex:none}
    .pvnm{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;font-size:14px}
    .pvtl{display:flex;align-items:center;flex-wrap:wrap;gap:2px 6px;min-width:0}.pvtl b{font-size:16px;font-weight:500}
    .pvsub{color:var(--text-2)}.pvsub .mseg{white-space:nowrap}
    .pvdays{flex:none;display:flex;flex-direction:column;align-items:center;gap:2px;padding-left:12px;border-left:1px solid var(--line)}
    .pvdays small{font-size:12px;color:var(--text-2)}.pvdays b{font-size:24px;font-weight:500;line-height:1}.pvdays em{font-style:normal;font-size:13px;margin-left:2px;color:var(--text-2)}
    .lv-bad{color:#e5484d!important}.lv-warn{color:#f08c00!important}.pvdays:not(.lv-bad):not(.lv-warn) b{color:var(--accent)}
    .acc{color:var(--accent)}
    .pvck{flex:none;width:24px;height:24px;border-radius:50%;border:2px solid var(--line);display:flex;align-items:center;justify-content:center;color:transparent;cursor:pointer}
    .pvck.on{background:var(--accent);border-color:var(--accent);color:#fff}
    .pvask .cbar .btn[disabled]{opacity:.4}
    /* 按鈕和其他面板統一：取消＝灰、主要＝藍底白字（寬一點）、刪除＝灰底紅字 */
    .pvnew .sheet.confirm .cbar .btn{background:var(--surface-2);color:var(--text);border-radius:12px;min-height:48px;font-size:16px}
    .pvnew .sheet.confirm .cbar .btn.primary{background:var(--accent);color:#fff;flex:2}
    .pvnew .sheet.confirm .cbar .btn.danger{background:var(--critical-bg);color:var(--critical);flex:2}
    .pvok{background:var(--icon-bg);color:var(--accent-ink)}
    .lv-ok{color:var(--text-2)}
    .pvit{border-radius:14px;padding:12px 14px;margin-bottom:10px;position:relative}
    .pvl-B1 .pvit,.pvl-B3 .pvit{background:var(--surface);border:1.5px solid transparent}
    .pvnew.pvB1 .sheet.confirm,.pvnew.pvB3 .sheet.confirm{background:var(--bg)}
    .pvl-B1 .badge{align-self:flex-start;margin-top:2px}
    .pvl-B1 .pvit.sel,.pvl-B3 .pvit.sel{border-color:var(--accent)}
    .pvl-B2{border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin-bottom:16px}
    .pvl-B2 .pvit{padding:12px 4px;margin:0;border-radius:0}
    .pvl-B2 .pvit + .pvit{border-top:1px solid var(--line)}
    .pvl-B3 .pvit{overflow:hidden;padding-left:18px}
    .pvl-B3 .pvit::before{content:'';position:absolute;left:0;top:0;bottom:0;width:5px;background:var(--accent)}
    .pvl-B3 .pvit.lv-b-bad::before{background:#e5484d}.pvl-B3 .pvit.lv-b-warn::before{background:#f08c00}
    .pvl-B1 .pvit:last-child,.pvl-B3 .pvit:last-child{margin-bottom:16px}
    .pvit .pvline{margin-top:10px;padding-top:10px}
    .pvit .pvkv b{font-weight:500}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvv" aria-label="版本">${VERS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
    <select id="pvs" aria-label="情況">${SIT.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><button type="button">再看一次</button>`;
  document.body.append(bar);
  bar.querySelector('#pvv').value = V;
  bar.querySelector('#pvv').onchange = e => { V = e.target.value; show(); };
  bar.querySelector('#pvs').onchange = e => { S = e.target.value; show(); };
  bar.querySelector('button').onclick = show;
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (VERS.some(x => x[0] === q.get('v'))) { V = q.get('v'); bar.querySelector('#pvv').value = V; }
  if (SIT.some(x => x[0] === q.get('s'))) { S = q.get('s'); bar.querySelector('#pvs').value = S; }
  setTimeout(async () => { CATS = sortCats(await dbAll('cats')); location.hash = '#/rec?sec=daily'; setTimeout(show, 1200); }, 1500);
})();
