'use strict';
/* v492 預覽：小對齊 15／22／23／24，以及「剩 0 天」改「今天」的所有畫面（只在 demo.html?pv=small 載入，正式 app 不載入）。
   上方選畫面、再選 目前｜改後；改後只改畫面，不改資料。示範資料會把一些項目設成「今天到期」。 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const T = () => today();
  const FIX = {
    15: `.symed .symedhd{padding-right:13px}`,
    22: `.kindrow .kindsel{width:224px;flex:none}.kindrow .kindsel select{width:100%}`,
    23: `.vcd{grid-template-columns:1fr 1fr}`,
    24: `.pills span{min-width:0;width:96px;padding-left:0;padding-right:0;box-sizing:border-box}`,
  };
  const S = [
    { k: '15', t: '15. 編輯異常項目：分類與項目的垃圾桶', url: '#/', run: () => openSymEditor(() => {}), fix: FIX[15],
      note: ['目前：分類那列的垃圾桶比項目的垃圾桶靠右', '改後：分類的垃圾桶和項目的垃圾桶在同一欄'] },
    { k: '22a', t: '22. 報告類型下拉：新增報告', url: '#/report/new?cat=c1&kind=blood', fix: FIX[22],
      note: ['目前：新增時寬 224（有「自動判斷」）', '改後：新增、編輯一律寬 224，右邊切齊'] },
    { k: '22b', t: '22. 報告類型下拉：編輯報告', url: '#/report/r1/edit', fix: FIX[22],
      note: ['目前：編輯時只有 145 寬，和新增時不一樣', '改後：新增、編輯一律寬 224，右邊切齊'] },
    { k: '23', t: '23. 看診：醫院｜醫師兩格', url: '#/event/new?cat=c1&type=visit', fix: FIX[23], run: () => { const w = document.querySelector('#vdocw'); if (w) { w.hidden = false; window.scrollTo(0, Math.max(0, w.getBoundingClientRect().top + scrollY - 260)); } },
      note: ['目前：醫院 191、醫師 127，不一樣寬', '改後：兩格一樣寬'] },
    { k: '24', t: '24. 貓咪資料：性別、結紮、血統證明按鈕', url: '#/cat/c1/edit', fix: FIX[24], run: () => { const p = document.querySelector('.pills'); if (p) window.scrollTo(0, Math.max(0, p.getBoundingClientRect().top + scrollY - 200)); },
      note: ['目前：「公／母」64 寬、「已結紮／未結紮」77 寬，左右沒對齊', '改後：三組按鈕一律 96 寬、上下對齊'] },
    { k: '8a', t: '8. 提醒頁（定期事項今天到期）', url: '#/supplies?tab=care', fix: 'TODAY',
      note: ['目前：右邊顯示「剩 0 天」', '改後：右邊顯示「今天」'] },
    { k: '8b', t: '8. 貓咪首頁：近期事項', url: '#/cat/c1', run: () => { const t = document.querySelector('.todos'); if (t) window.scrollTo(0, Math.max(0, t.getBoundingClientRect().top + scrollY - 200)); }, same: 1,
      note: ['這裡本來就顯示「今天」，不用改'] },
    { k: '8c', t: '8. 日曆：今天的待辦', url: '#/cal?cat=c1', same: 1, run: () => { const t = document.querySelector('.vttl'); if (t) window.scrollTo(0, Math.max(0, t.getBoundingClientRect().top + scrollY - 260)); },
      note: ['這裡本來就顯示「今天」，不用改'] },
    { k: '8d', t: '8. 提醒設定頁', url: '#/cat/c1/reminders', same: 1, note: ['這裡本來就顯示「今天」，不用改'] },
    { k: '8e', t: '8. 每天第一次打開的到期提醒', url: '#/', same: 1, run: () => vaxDailyPopup(true), note: ['這裡本來就顯示「今天」，不用改'] },
    { k: '8f', t: '8. 記換貓砂時問要不要一起完成（示範資料叫「全盆換砂」）', url: '#/rec?sec=daily', same: 1, run: () => askCareDone({ id: 'pvev', catId: 'c1', type: 'custom', title: '全盆換砂', date: T(), tags: [] }),
      note: ['這裡本來就顯示「今天到期」，不用改'] },
  ];
  let I = S[0], V = '0';
  const st = document.createElement('style'); document.head.append(st);
  const BAR = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:99999;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center;
    padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 6px 24px rgba(0,0,0,.25)}
  .pvbar select{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;padding:0 8px;min-width:0;width:100%}
  .pvbar .vs{display:grid;grid-template-columns:repeat(2,56px);gap:4px}
  .pvbar .vs button{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;font-weight:500}
  .pvbar .vs button.on{background:#fff;color:#1b64be}
  .pvbar .vs button[hidden]{display:block;visibility:hidden}
  .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 76px);z-index:99998;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}`;
  const note = t => { let n = document.querySelector('.pvnote'); if (!n) { n = document.createElement('div'); n.className = 'pvnote'; document.body.append(n); } n.textContent = t; };
  // 「今天」：提醒頁右邊的大數字 0 改成「今天」
  const today0 = () => document.querySelectorAll('.care .crg ~ * b, .care b').forEach(b => {
    if (b.closest('.supname, .cname') || !/^0天$/.test(b.textContent.trim())) return;
    const sm = b.previousElementSibling; if (sm && sm.tagName === 'SMALL') sm.textContent = '到期';
    b.innerHTML = '今天';
  });
  const seed = async () => {
    for (let i = 0; i < 60 && !(await dbGet('supplies', 'c2x').catch(() => null)); i++) await wait(200);
    const s = await dbGet('supplies', 'c2x'); if (s) { s.lastDone = addDays(T(), -(+s.cycleDays || 30)); s.history = [s.lastDone]; delete s.paused; await dbPut('supplies', s); }
    const c = await dbGet('cats', 'c1'); if (c) { c.reminders = [{ id: 'pvr0', name: '心臟超音波追蹤', date: T(), every: 0 }, ...(c.reminders || []).filter(r => r.id !== 'pvr0')]; await dbPut('cats', c); }
    await dbDel('kv', 'vaxShown').catch(() => {});
  };
  const go = async () => {
    document.querySelectorAll('.sheet-ov, .modal-ov, .confirm-ov').forEach(x => x.remove());
    st.textContent = BAR + (V === 'A' && I.fix && I.fix !== 'TODAY' ? I.fix : '');
    location.hash = '#/settings/x'; await wait(80); location.hash = I.url; await wait(1200); scrollTo(0, 0);
    if (I.run) { try { I.run(); } catch (e) { console.warn(e); } await wait(700); }
    if (V === 'A' && I.fix === 'TODAY') today0();
    note(I.same ? I.note[0] : I.note[V === 'A' ? 1 : 0]);
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="畫面">${S.map(x => `<option value="${x.k}">${x.t}</option>`).join('')}</select>
    <div class="vs"><button type="button" data-v="0">目前</button><button type="button" data-v="A">改後</button></div>`;
  document.body.append(bar);
  const mark = () => bar.querySelectorAll('.vs button').forEach(b => { b.classList.toggle('on', b.dataset.v === V); b.hidden = b.dataset.v === 'A' && !!I.same; });
  bar.querySelector('select').onchange = e => { I = S.find(x => x.k === e.target.value); if (I.same) V = '0'; mark(); go(); };
  bar.querySelectorAll('.vs button').forEach(b => b.onclick = () => { V = b.dataset.v; mark(); go(); });
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (q.get('s')) { I = S.find(x => x.k === q.get('s')) || I; bar.querySelector('select').value = I.k; }
  if (q.get('v') === 'A' && !I.same) V = 'A';
  mark(); setTimeout(async () => { await seed(); go(); }, 1500);
})();
