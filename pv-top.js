'use strict';
/* v528 預覽：文件、看診紀錄篩選列左邊的空位（只在 demo.html?pv=top 載入，正式 App 不載入；App 裡的新寫法只有 pvTop() 回傳版本時才啟用） */
(() => {
  const PAGES = { docs: ['文件', '#/rec?sec=docs&cat=c1'], visits: ['看診紀錄', '#/rec?sec=visits&cat=c1'] };
  const NOTE = { 0: '目前：左邊空白，只有右邊「全部日期」', A: 'A：左邊寫「共 N 份／共 N 筆」，數字跟著篩選變', B: 'B：左邊放「新到舊／舊到新」排序（數量不顯示）' };
  let P = 'docs', V = 'A';
  window.pvTop = () => V === '0' ? '' : V;
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 86px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}`;
  document.head.append(st);
  const seed = async () => {   // 示範資料多放幾份文件，看得出數字與排序
    const cats = await dbAll('cats'), c1 = cats.find(c => c.id === 'c1')?.id || cats[0]?.id;
    const docs = [['pvd1', '疫苗證明', '2026-10-02'], ['pvd2', '寵物保險保單', '2026-03-15'], ['pvd3', '購買合約', '2025-06-20']];
    for (const [id, title, date] of docs) await dbPut('reports', { id, catId: c1, kind: 'doc', title, date, values: {}, ranges: {}, extras: [] });
  };
  const apply = () => { const h = PAGES[P][1]; if (location.hash !== h) location.hash = h; else route(); note.textContent = NOTE[V]; };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvp" aria-label="頁面">${Object.entries(PAGES).map(([k, x]) => `<option value="${k}">${x[0]}</option>`).join('')}</select>
    <select id="pvv" aria-label="版本"><option value="0">目前</option><option value="A">A 共 N 份</option><option value="B">B 排序</option></select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  bar.querySelector('#pvv').value = V;
  bar.querySelector('#pvp').onchange = e => { P = e.target.value; apply(); };
  bar.querySelector('#pvv').onchange = e => { V = e.target.value; apply(); };
  setTimeout(async () => { await seed(); apply(); }, 1200);
})();
