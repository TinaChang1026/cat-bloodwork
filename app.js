'use strict';
// 不能縮放整個畫面（雙指放大、點兩下放大）；看照片有自己的縮放（core.js enableZoom）
['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
// 大頭照讀不出來（照片檔已損壞）：改顯示預設的貓臉圖示，不要出現「?」
document.addEventListener('error', e => {
  const im = e.target;
  if (!(im instanceof HTMLImageElement) || !im.classList.contains('avatar')) return;
  const sp = document.createElement('span');
  sp.className = 'avatar face'; sp.style.cssText = im.style.cssText; sp.innerHTML = ic('cat'); sp.title = '無法讀取照片，請到編輯資料重新選擇照片';
  im.replaceWith(sp);
}, true);
/* 啟動：Service Worker 更新提示、第一次載入（原本都在 app.js；依 index.html 的順序載入，共用全域函式） */

/* ================= 啟動 ================= */
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.CATLAB_PV) {   // v485 預覽頁（demo.html）不註冊，永遠讀最新檔案
  // 有新版本時：新版在背景下載好後跳出提示，按「更新」才切換並重新載入
  const showUpdate = w => {
    if (!w || $('#updbar')) return;
    const bar = document.createElement('div');
    bar.id = 'updbar'; bar.setAttribute('role', 'status');
    bar.innerHTML = `<span>有新版本可以使用</span><button type="button" class="btn primary">更新</button><button type="button" class="x" aria-label="稍後">✕</button>`;
    // v217 更新前：正在辨識、備份還原、匯入等工作時不更新；一般表單有沒儲存的修改先問；報告草稿要確定存成功才更新；
    // 失敗或 10 秒沒換成新版就恢復按鈕可以再按（原本草稿存檔出錯時按鈕會一直停用）
    const btn = $('.btn', bar);
    btn.onclick = async () => {
      const why = busyWhy();
      if (why) return alert(why);
      if (formDirtyNow() && !await askConfirm('目前的編輯還沒儲存，更新後會遺失。', { ok: '確認更新', cancel: '取消' })) return;
      btn.disabled = true;
      try {
        if (window.flushDraft && (await window.flushDraft()) === false) throw new Error('報告草稿沒有存成功');
        if (busyWhy()) throw new Error(busyWhy());
        const target = (swReg && swReg.waiting) || w;
        wantReload = true; target.postMessage('skipWaiting');
        setTimeout(() => { if (!reloading) { wantReload = false; btn.disabled = false; toast('更新沒有完成，請再按一次「更新」'); } }, 10000);
      } catch (e) {
        wantReload = false; btn.disabled = false;
        alert('先不更新：' + e.message + '\n請稍後再按一次「更新」。');
      }
    };
    $('.x', bar).onclick = () => bar.remove();
    document.body.appendChild(bar);
  };
  let wantReload = false, reloading = false, swReg = null;   // 只有按了「更新」才重新載入（第一次安裝不必）
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!wantReload || reloading) return;
    reloading = true; location.reload();
  });
  navigator.serviceWorker.register('sw.js').then(reg => {
    swReg = reg;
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
// v281 打開 app 時的畫面（設定 → 顯示與外觀）：只在沒有指定網址時套用
{ const st = (() => { try { return localStorage.getItem(START_KEY) || ''; } catch { return ''; } })();
  if (/^#\/(rec|supplies|cal)$/.test(st) && (!location.hash || location.hash === '#/' || location.hash === '#')) history.replaceState(history.state, '', st); }
route();
// v321 先轉換舊紀錄（等它寫完）再清理最近刪除，兩個不同時跑；轉換期間算進 busyWhy（不更新版本）
setTimeout(async () => {
  try { await withTask('整理舊資料', () => migrateEvText()); } catch {}
  try { if (await withTask('整理舊資料', () => mergeDupVitals())) route(); } catch {}   // v568 重複的體重、體溫、血壓自動合併
  try { if (await withTask('整理舊資料', async () => (await dropDraftVisits()) + (await soloRepsToVisits())) && !/\/(new|edit)\b|^#\/(report|event|doc|supply)\//.test(location.hash)) route(); } catch (e) { logIssue('db', '舊報告放進看診失敗：' + (e?.message || e)); }   // v602
  purgeTrash().catch(() => {});
}, 1500);   // v296 尿尿選項舊名稱改成新名稱   // v226 超過 30 天的最近刪除自動永久刪除
// 疫苗／驅蟲到期：每天第一次打開（或切回前景）時提醒一次
setTimeout(() => vaxDailyPopup().catch(() => {}), 1200);
setTimeout(() => brandFirstRun().catch(() => {}), 700);   // v387 第一次打開：選貓貓／狗狗、app 圖示與名稱
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') setTimeout(() => vaxDailyPopup().catch(() => {}), 800);
});
