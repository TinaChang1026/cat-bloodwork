'use strict';
/* v525 預覽：全方位檢查第 4 項（v527 第 2、3 項已正式上線）（只在 demo.html?pv=fix 載入，正式 App 不載入；App 裡的新寫法只有 pvFix() 回傳 true 時才啟用） */
(() => {
  const ITEMS = {
    4: { name: '4. 日曆「本月事件」漏掉報告與預定', hash: '#/cal?cat=all',
      note: { 0: '目前：「本月事件」只列紀錄，漏掉檢查報告、預定事項、庫存增減；圖例在最下面', 1: '建議：本月事件＝日曆上所有圓點的內容，依日期分段；點了直接打開那份報告或紀錄，預定可直接按「已完成」；圖例移到日曆正下方' } },
  };
  let K = '4', V = '1';
  window.pvFix = n => String(n) === K && V === '1';
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:1.6fr 1fr;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 86px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}`;
  document.head.append(st);
  const seed = async () => {
    const T = today(), m = T.slice(0, 8);
    const d = n => m + String(n).padStart(2, '0');
    const cats = await dbAll('cats'), c1 = cats[0]?.id, c2 = cats[1]?.id || c1;
    await dbPut('reports', { id: 'pvr1', catId: c2, kind: 'blood', title: '血液檢查', date: d(3), clinic: '成功動物醫院', values: { BUN: '28' }, ranges: {}, extras: [] });
    await dbPut('events', { id: 'pvv1', catId: c1, type: 'vaccine', vaxItem: 'fvrcp', date: addDays(T, -365), nextDate: d(26), title: '', tags: [], note: '' });
    await dbDel('kv', 'lastExport').catch(() => {});
  };
  const apply = () => {
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    const h = ITEMS[K].hash; if (location.hash !== h) location.hash = h; else route();
    note.textContent = ITEMS[K].note[V];
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvk" aria-label="哪一項">${Object.entries(ITEMS).map(([k, x]) => `<option value="${k}">${x.name}</option>`).join('')}</select>
    <select id="pvv" aria-label="版本"><option value="0">目前</option><option value="1">建議</option></select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (ITEMS[q.get('k')]) K = q.get('k');
  if (q.get('v') === '0') V = '0';
  bar.querySelector('#pvk').value = K; bar.querySelector('#pvv').value = V;
  bar.querySelector('#pvk').onchange = e => { K = e.target.value; apply(); };
  bar.querySelector('#pvv').onchange = e => { V = e.target.value; apply(); };
  setTimeout(async () => { await seed(); apply(); }, 1200);
})();
