'use strict';
// 不能縮放整個畫面（雙指放大、點兩下放大）；看照片有自己的縮放（core.js enableZoom）
['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
// 大頭照讀不出來（照片檔已損壞）：改顯示預設的貓臉圖示，不要出現「?」
document.addEventListener('error', e => {
  const im = e.target;
  if (!(im instanceof HTMLImageElement) || !im.classList.contains('avatar')) return;
  const sp = document.createElement('span');
  sp.className = 'avatar face'; sp.style.cssText = im.style.cssText; sp.innerHTML = ic('cat'); sp.title = '照片讀不到，請到編輯資料重新選照片';
  im.replaceWith(sp);
}, true);
/* 啟動：Service Worker 更新提示、第一次載入（原本都在 app.js；依 index.html 的順序載入，共用全域函式） */

/* ================= 啟動 ================= */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  // 有新版本時：新版在背景下載好後跳出提示，按「更新」才切換並重新載入
  const showUpdate = w => {
    if (!w || $('#updbar')) return;
    const bar = document.createElement('div');
    bar.id = 'updbar'; bar.setAttribute('role', 'status');
    bar.innerHTML = `<span>有新版本可以使用</span><button type="button" class="btn primary">更新</button><button type="button" class="x" aria-label="稍後">✕</button>`;
    $('.btn', bar).onclick = async () => {
      if (window.reportBusy) return alert('正在辨識報告，完成後再更新。');
      $('.btn', bar).disabled = true;
      await window.flushDraft?.();   // 新增到一半的報告先存成草稿，更新後可以接著做
      wantReload = true; w.postMessage('skipWaiting');
    };
    $('.x', bar).onclick = () => bar.remove();
    document.body.appendChild(bar);
  };
  let wantReload = false, reloading = false;   // 只有按了「更新」才重新載入（第一次安裝不必）
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!wantReload || reloading) return;
    reloading = true; location.reload();
  });
  navigator.serviceWorker.register('sw.js').then(reg => {
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w);
      });
    });
    // 從主畫面開的 app 常常只是切回前景、不會重新載入，回到前景時也檢查一次
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }).catch(() => {});
}
navigator.storage?.persist?.().catch(() => {});
route();
// 疫苗／驅蟲到期：每天第一次打開（或切回前景）時提醒一次
setTimeout(() => vaxDailyPopup().catch(() => {}), 1200);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') setTimeout(() => vaxDailyPopup().catch(() => {}), 800);
});
