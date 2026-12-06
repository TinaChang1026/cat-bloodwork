'use strict';
/* 預覽「拿掉「—」」7 個地方用（只在 demo.html?pv=dash 載入，正式 app 不載入）。
   畫面下方切換列：選畫面、切換「目前／改後」。「改後」是在真的畫面上套用建議的改法。 */
(() => {
  let AFTER = false;
  const waitSeed = async () => { for (let i = 0; i < 60; i++) { try { if (await dbGet('cats', 'c1')) return; } catch {} await new Promise(r => setTimeout(r, 200)); } };
  // 第 1 項要一隻還沒有體重、沒有報告的貓
  const addCat = async () => { await waitSeed(); if (!await dbGet('cats', 'c3')) await dbPut('cats', { id: 'c3', name: '小橘', sex: '公（已結紮）', breed: '米克斯', birthday: '2025-05-01' }); };
  // 第 2 項：用示範資料做一份「備份」，改幾個欄位（有的變空白、有的從空白變有內容）再進比對畫面
  const fakeRestore = async () => {
    const raw = await buildBackupData(false);
    const ev = id => raw.events.find(e => e.id === id);
    if (ev('f1')) ev('f1').note = '吃得很好';
    if (ev('m1')) ev('m1').dose = '';
    const r1 = raw.reports.find(r => r.id === 'r1'); if (r1) r1.clinic = '';
    await rsStart([{ raw, label: '示範備份', size: 1 }], { source: 'file', title: '示範備份檔', size: 1 });
    location.hash = '#/restore/diff';
    center(withArrow);
  };
  // 第 3 項：辨識測試失敗時的結果（真的跑要一張照片；這裡直接畫出跑完沒有結果時的樣子）
  const fakeOcr = () => {
    const info = ['結果：失敗', '用了：—', '選的引擎：auto', '總時間：12.4 秒', '檔案：image/jpeg，2.1 MB', '讀到：數值項目 0 項、陰性陽性類 0 項、日期 沒有'];
    $('#otOut').innerHTML = `<div class="card"><h3>結果</h3>${info.map(x => `<div class="small" style="word-break:break-all">${esc(x)}</div>`).join('')}
      <h3 style="margin-top:12px">錯誤訊息</h3><div class="small flag-H">辨識元件下載失敗</div>
      <button type="button" class="btn tint block" style="margin-top:12px">複製結果（不含原始文字）</button></div>`;
    $('#otOut').scrollIntoView({ block: 'center' });
  };
  const click = s => document.querySelector(s)?.click();
  // 等畫面畫好再把要看的地方捲到中間（最多等 4 秒）
  const center = s => { let n = 0; const t = () => { const el = typeof s === 'function' ? s() : document.querySelector(s); if (el && el.offsetParent) el.scrollIntoView({ block: 'center' }); else if (n++ < 20) setTimeout(t, 200); }; setTimeout(t, 300); };
  const withArrow = () => [...document.querySelectorAll('#app *')].find(x => !x.children.length && /→/.test(x.textContent) && x.offsetParent);
  const SCREENS = [
    ['1 貓咪頁：最新體重、最近檢驗', '#/cat/c3'],
    ['2 比對還原', null, fakeRestore],
    ['3 設定 → 辨識測試', '#/settings/ocrtest', fakeOcr],
    ['4 日常紀錄面板：次數', '#/event/a2', () => { click('#hdact'); center('.sheet .lcount'); }],
    ['5 報告表單：陰性／陽性', '#/report/new?cat=c1&kind=blood', () => { click('[data-other="manual"]');
      // 陰性／陽性項目在收起來的分類裡（傳染病等）：打開那一類再捲到中間
      setTimeout(() => { const sel = document.querySelector('select.val'); const d = sel?.closest('details'); if (d) d.open = true; center('select.val'); }, 600); }],
    ['6 庫存：新增物品（購買資訊）', '#/supply/new', () => { const d = document.querySelector('#unitp')?.closest('details'); if (d) d.open = true; center('input[name="qtyBought"]'); }],
    ['6 定期事項：新增（把天數清空）', '#/supply/new?t=care', () => { const i = document.querySelector('input[name="cycleDays"]'); if (i) { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); } center('input[name="cycleDays"]'); }],
    ['7 設定 → 參考範圍', '#/settings/ranges', () => { const e = [...document.querySelectorAll('input.lo, input.hi')].find(i => !i.value); const d = e?.closest('details'); if (d) d.open = true; center(() => e); }],
  ];

  // 「改後」：照建議的改法套用在畫面上
  const fix = () => {
    if (!AFTER) return;
    // 1 小卡的「—」拿掉
    document.querySelectorAll('.card.stat .sv.muted').forEach(x => { if (x.textContent.trim() === '—') x.remove(); });
    // 2 比對還原：空白的那一邊不寫「—」
    document.querySelectorAll('#app td').forEach(td => { if (td.textContent.trim() === '—') td.textContent = ''; });
    const w = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT); let n; const ns = [];
    while ((n = w.nextNode())) if (/—/.test(n.nodeValue)) ns.push(n);
    ns.forEach(t => { const v = t.nodeValue.replace(/ — → /g, ' 空白 → ').replace(/ → —/g, ' → 空白'); if (v !== t.nodeValue) t.nodeValue = v; });
    // 3 辨識測試「用了：—」這一行不顯示
    document.querySelectorAll('#otOut .small').forEach(x => { if (x.textContent.trim() === '用了：—') x.remove(); });
    // 4 面板的次數：沒填時空白，格子大小不變
    document.querySelectorAll('#lcnt').forEach(b => { if (b.textContent.trim() === '—') b.textContent = ''; if (!b.style.minWidth) { b.style.minWidth = '2em'; b.style.display = 'inline-block'; b.style.textAlign = 'center'; } });
    // 5 陰性／陽性下拉的空選項改成「未填」
    document.querySelectorAll('select.val option').forEach(o => { if (o.textContent === '—') o.textContent = '未填'; });
    // 6、7 輸入框裡的「—」改成空白；平均單價算不出來時那一列不顯示
    document.querySelectorAll('input[placeholder="—"]').forEach(i => { i.placeholder = ''; });
    const up = $('#unitp'); if (up) { const d = up.textContent.trim() === '—' ? 'none' : ''; if (up.closest('.frow').style.display !== d) up.closest('.frow').style.display = d; }
  };
  let qd = false; window._pvfix = 0;
  new MutationObserver(() => { if (qd) return; qd = true; requestAnimationFrame(() => { qd = false; window._pvfix++; fix(); }); }).observe(document.body, { childList: true, subtree: true, characterData: true });

  const st = document.createElement('style');
  st.textContent = `
  .pvbar{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 76px);z-index:9000;display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center;
    padding:6px;border-radius:14px;background:rgba(30,30,32,.86);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff;font-size:13px;box-shadow:0 6px 24px rgba(0,0,0,.25)}
  body.formmode .pvbar{bottom:calc(env(safe-area-inset-bottom) + 84px)}
  .pvbar select{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;padding:0 8px;min-width:0;width:100%}
  .pvbar .vs{display:grid;grid-template-columns:repeat(2,52px);gap:4px}
  .pvbar .vs button{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;font-weight:500}
  .pvbar .vs button.on{background:#fff;color:#1b64be}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="畫面">${SCREENS.map(([t], i) => `<option value="${i}">${t}</option>`).join('')}</select>
    <div class="vs"><button type="button" data-a="0">目前</button><button type="button" data-a="1">改後</button></div>`;
  document.body.append(bar);
  let cur = 0;
  const mark = () => bar.querySelectorAll('[data-a]').forEach(b => b.classList.toggle('on', +b.dataset.a === +AFTER));
  const go = async i => {
    cur = i;
    const [, url, after] = SCREENS[i];
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    location.hash = '#/settings/x';
    await new Promise(r => setTimeout(r, 80));
    if (url) { location.hash = url; await new Promise(r => setTimeout(r, 800)); }
    if (after) await after();
    setTimeout(fix, 300);
  };
  // 切換「目前／改後」：重新打開同一個畫面，看到的是同樣的資料
  bar.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { AFTER = b.dataset.a === '1'; mark(); go(cur); });
  bar.querySelector('select').onchange = e => go(+e.target.value);
  mark();
  addCat().then(() => setTimeout(() => go(0), 600));
})();
