'use strict';
/* v593 預覽：上線前自查的兩個建議（只在 demo.html?pv=qa 載入，正式 App 不載入）
   ① 隱私說明：設定 → 其他 加一列「隱私說明」，寫清楚資料存在哪裡、Dropbox、照片辨識、怎麼刪除
   ② 手機空間不夠時刪除：沒辦法先放進「最近刪除」，問要不要直接永久刪除 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const PRIV = [
    ['資料存在哪裡', '貓咪資料、紀錄、報告、照片都只存在這支手機的 App 裡。這個 App 沒有自己的伺服器，不會把資料傳給任何人。'],
    ['Dropbox 自動備份', '連結以後，備份只會上傳到你自己的 Dropbox 帳號裡本 App 的資料夾。可以隨時到「設定 → 自動備份」解除連結。'],
    ['照片辨識', '報告照片在手機上辨識，照片不會上傳。第一次辨識時會從網路下載辨識模型（約 70 MB），之後沒有網路也能用。'],
    ['刪除資料', '「設定」最下面的「清除所有資料」會刪除這支手機上的全部資料。Dropbox 裡的備份不會一起刪除，要到 Dropbox 刪除。'],
    ['請用主畫面的 App', '從主畫面打開的 App 和 Safari 網頁的資料是分開的。Safari 網頁版很久沒打開時，資料可能被系統清除，請用主畫面的 App，並開啟自動備份。']
  ];
  const privPage = () => render(PRIV.map(([h, t]) => `<div class="sethd">${h}</div><div class="card" style="font-size:15px;line-height:1.6">${t}</div>`).join(''), { title: '隱私說明', back: '#/settings' });
  const V = [
    ['① 隱私說明：調整前', '現在沒有一頁說明資料存在哪裡。只有零散的幾句（照片辨識頁寫「照片不會上傳」、第一次打開的畫面寫主畫面 App 和 Safari 資料分開）。', async () => { location.hash = '#/settings'; await wait(900); scrollTo(0, 9999); }],
    ['① 隱私說明：調整後', '設定 →「其他」加一列「隱私說明」（往下捲就看得到），點進去是下一個畫面。', async () => {
      location.hash = '#/settings'; await wait(900);
      const lists = [...document.querySelectorAll('.setlist')], other = lists[lists.length - 1];
      if (other && !document.getElementById('pvpriv')) other.insertAdjacentHTML('beforeend', `<button type="button" class="setrow" id="pvpriv"><span class="seti">${ic('shield')}</span><span class="settx"><b>隱私說明</b><small>資料存在哪裡、Dropbox、照片辨識、怎麼刪除</small></span>${setChev()}</button>`);
      const b = document.getElementById('pvpriv'); if (b) { b.onclick = privPage; b.style.outline = '2px solid #ff9500'; b.style.outlineOffset = '-2px'; b.scrollIntoView({ block: 'center' }); }
    }],
    ['① 隱私說明：點進去的畫面', '「隱私說明」頁：五段，每段一個區塊標題＋白色卡片。', async () => { location.hash = '#/settings'; await wait(700); privPage(); }],
    ['② 空間不夠時刪除：調整前', '手機空間滿的時候刪除紀錄：因為要先放進「最近刪除」（也要寫入），會失敗，跳出的訊息還寫「沒有儲存成功」，使用者沒辦法刪東西騰出空間。', async () => {
      location.hash = '#/rec?sec=daily'; await wait(900);
      alert('沒有儲存成功：手機的儲存空間不夠。這次填的內容還在，可以到 設定 → 資料管理 → 儲存空間 清理照片或影片後，再試一次。');
    }],
    ['② 空間不夠時刪除：調整後', '改成問要不要直接永久刪除（不放進「最近刪除」、不能還原）。按「永久刪除」後照現在的規則再問一次「最後確認」，才刪掉、騰出空間。', async () => {
      location.hash = '#/rec?sec=daily'; await wait(900);
      await askConfirm('手機的儲存空間不夠，沒辦法先放進「最近刪除」。\n要直接永久刪除嗎？刪除後不能還原。', { ok: '永久刪除', cancel: '取消', danger: true, twice: false });
    }]
  ];
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.9)}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;text-align:left !important;text-align-last:left !important}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 70px);z-index:100002;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.9);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvnote b{color:#ffd60a;font-weight:500}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvv" aria-label="版本">${V.map((v, i) => `<option value="${i}">${v[0]}</option>`).join('')}</select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const qi = +(new URLSearchParams(window.CATLAB_Q || '').get('it') || 0);
  const go = async i => {
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    note.innerHTML = `<b>${V[i][0]}</b>：${V[i][1]}`;
    await V[i][2]();
  };
  bar.querySelector('#pvv').value = String(qi);
  bar.querySelector('#pvv').onchange = e => go(+e.target.value);
  setTimeout(() => go(qi), 1300);
})();
