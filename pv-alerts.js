'use strict';
/* v494 預覽：首頁（貓咪頁）所有可能出現的黃色警告（只在 demo.html?pv=alerts 載入，正式 app 不載入）。
   卡片用正式 app 的同一段 HTML／樣式（views.js viewHome 的 acard、dbxCard），只是把每一種情況都列出來，上方灰字寫什麼時候會出現。 */
(() => {
  const acard = (href, icon, t, sub) => `<a class="card alertcard alertrow" href="${href}"><div class="alertmain"><b>${ic(icon, 'ic-s')} ${t}</b><div class="muted">${sub}</div></div><span class="alertgo">查看 ›</span></a>`;
  const dcard = (t, sub) => `<a class="card alertcard" href="#/settings/backup"><b>${ic('cloud', 'ic-s')} ${t}</b><div class="muted small">${esc(sub)}　點這裡處理 ›</div></a>`;
  const draft = `<a class="card draftcard" href="#/"><div><b>有一份尚未完成的報告</b><small>摩卡 · 血液檢查 · 12 項 · 最後編輯 今天 11:20</small></div><span class="dbtns"><span class="btn sm primary">繼續</span><span class="btn sm danger">刪除</span></span></a>`;
  const S = [
    ['庫存', [
      ['只有「快過期或該補貨」', '效期剩 30 天內（設定可改天數）、開封後快要用完、庫存到了補貨門檻、類別／標籤／品牌合計不夠', acard('#/supplies', 'box', '庫存', '4 項快過期或該補貨')],
      ['只有「過期或開封太久」', '已經過期、開封超過可以用的天數', acard('#/supplies', 'box', '庫存', '1 項過期或開封太久')],
      ['兩種都有', '同一張卡片、兩段並排', acard('#/supplies', 'box', '庫存', '1 項過期或開封太久　4 項快過期或該補貨')],
    ]],
    ['提醒', [
      ['只有「快到期」', '3 天內要處理、今天還差 1 次沒完成', acard('#/supplies?tab=care', 'cycle', '提醒', '1 項快到期')],
      ['只有「已到期」', '超過日期還沒處理、今天還差 2 次以上沒完成', acard('#/supplies?tab=care', 'cycle', '提醒', '1 項已到期')],
      ['兩種都有', '同一張卡片、兩段並排', acard('#/supplies?tab=care', 'cycle', '提醒', '1 項已到期　1 項快到期')],
    ]],
    ['Dropbox 備份（有連結 Dropbox 才會出現）', [
      ['備份失敗', '授權失效、網路或 Dropbox 出錯；下一次備份成功就消失', dcard('Dropbox 備份出了問題', 'Dropbox 授權已失效，請重新連結')],
      ['資料突然變少', '這次備份的資料比上次少很多，另外保留一份減少前的備份', dcard('Dropbox 已另外保留一份備份', '資料比上次備份少了很多（報告 12 → 3），已另外保留一份減少前的備份（2026/12/07 11:20）。如果是不小心刪除的，可以到設定的「還原資料」選它。')],
      ['很久沒備份', '超過 7 天沒有成功備份、而且之後有改過資料', dcard('Dropbox 已經很久沒有備份', '上次成功備份是 10 天前，之後的資料還沒備份。到設定 →「自動備份」按「立即備份」。')],
    ]],
    ['全部同時出現時（由上到下的順序）', [
      ['草稿 → Dropbox → 庫存 → 提醒', '草稿卡不是黃色（藍色左邊線），一起列出來給你看位置', draft + dcard('Dropbox 備份出了問題', 'Dropbox 授權已失效，請重新連結') + acard('#/supplies', 'box', '庫存', '1 項過期或開封太久　4 項快過期或該補貨') + acard('#/supplies?tab=care', 'cycle', '提醒', '1 項已到期　1 項快到期')],
    ]],
  ];
  const html = `<div class="pvgal">${S.map(([g, list]) => `<div class="pvg">${esc(g)}</div>` + list.map(([t, w, c], i) =>
    `<div class="pvt">${list.length > 1 ? `${i + 1}. ` : ''}${esc(t)}</div><div class="pvw">${esc(w)}</div>${c}`).join('')).join('')}<div class="pvg">以下是平常的首頁</div></div>`;
  const st = document.createElement('style');
  st.textContent = `.pvgal{margin-bottom:8px}.pvg{font-size:16px;font-weight:500;margin:24px 4px 4px}.pvgal .pvg:first-child{margin-top:4px}
    .pvt{font-size:14px;font-weight:500;color:var(--text);margin:12px 4px 2px}.pvw{font-size:13px;color:var(--text-2);margin:0 4px 8px}
    .pvgal a{pointer-events:none}`;
  document.head.append(st);
  const fix = () => {
    if ((location.hash || '#/') !== '#/' || document.querySelector('.pvgal')) return;
    const app = document.querySelector('#app'), list = app && app.querySelector('.catlist');
    if (!list) return;
    app.querySelectorAll(':scope > .alertcard, :scope > .draftcard').forEach(x => x.remove());
    list.insertAdjacentHTML('beforebegin', html);
  };
  new MutationObserver(fix).observe(document.documentElement, { childList: true, subtree: true });
})();
