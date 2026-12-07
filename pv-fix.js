'use strict';
/* v525 預覽：全方位檢查第 2、3、4 項（只在 demo.html?pv=fix 載入，正式 App 不載入；App 裡的新寫法只有 pvFix() 回傳 true 時才啟用） */
(() => {
  const ITEMS = {
    2: { name: '2. 紀錄頁跳到別隻貓', hash: '#/rec?sec=reports',
      note: { 0: '目前：剛剛在看摩卡，點下方「紀錄」卻變成第一隻貓（暖暖），容易以為摩卡的資料不見了', 1: '建議：點下方「紀錄」、「日曆」時沿用剛剛在看的那一隻貓（摩卡）' } },
    3: { name: '3. 沒連 Dropbox 時的備份提醒', hash: '#/',
      note: { 0: '目前：沒有連結 Dropbox 時，首頁從來不提醒備份；資料只存在這支手機', 1: '建議：沒連 Dropbox 時，從來沒下載過備份檔、或超過 14 天沒備份又有新資料，首頁出現「備份」卡片，點了到備份頁' } },
    4: { name: '4. 日曆「本月事件」漏掉報告與預定', hash: '#/cal?cat=all',
      note: { 0: '目前：日曆上有圓點的日子（檢查報告、預定的疫苗與提醒），下面「本月事件」卻沒列出來', 1: '建議：「本月事件」也列出這個月的檢查報告與預定事項，依日期排；點了跳到那一天' } },
  };
  let K = '2', V = '1';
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
    if (K === '2') { try { localStorage.setItem('catlab-cur', 'c1'); localStorage.setItem('catlab-cur1', 'c1'); } catch { } }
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
