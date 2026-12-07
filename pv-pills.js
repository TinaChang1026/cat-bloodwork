'use strict';
/* v502 預覽：篩選用的膠囊下拉選單（全部類型、全部日期…）外框樣式（只在 demo.html?pv=pills 載入，正式 app 不載入）。
   版本：0 目前（白底、沒有外框）／A 灰色描邊（和底下卡片同一條線）／B 淺灰底（沒有外框）。選了篩選的那顆照舊藍框藍字。 */
(() => {
  let V = 'A';
  const SCR = [
    ['#/rec', '紀錄 → 全部'],
    ['#/rec?type=diet', '紀錄 → 全部（已選「飲食」）'],
    ['#/rec?sec=daily', '紀錄 → 日常'],
    ['#/rec?sec=reports&cat=c1', '醫療 → 檢查報告'],
    ['#/supplies', '庫存'],
    ['#/supplies?tab=care', '提醒'],
    ['#/search', '搜尋'],
  ];
  let S = SCR[0][0];
  const NOTE = {
    0: '目前：白底、沒有外框（白底放在淺灰背景上）',
    A: 'A：加灰色描邊，和底下卡片同一條線；選了篩選的那顆照舊藍框藍字',
    B: 'B：改成淺灰底、沒有外框（像 iOS 的篩選按鈕）；選了的照舊藍框藍字',
  };
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 76px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    body.pvA .supfilt .fpill:not(.on), body.pvA .srfilt .fpill:not(.on){border-color:var(--line)!important}
    body.pvB .supfilt .fpill:not(.on), body.pvB .srfilt .fpill:not(.on){background:var(--surface-2)!important;border-color:transparent!important}`;
  document.head.append(st);
  const go = () => { document.querySelectorAll('.sheet-ov').forEach(x => x.remove()); location.hash = '#/settings/x'; setTimeout(() => { location.hash = S; }, 150); };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvv" aria-label="版本"><option value="0">目前</option><option value="A">A 灰色描邊</option><option value="B">B 淺灰底</option></select>
    <select id="pvs" aria-label="畫面">${SCR.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const setV = v => { V = v; document.body.classList.remove('pvA', 'pvB'); if (V !== '0') document.body.classList.add('pv' + V); note.textContent = NOTE[V]; };
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (['0', 'A', 'B'].includes(q.get('v'))) V = q.get('v');
  if (SCR.some(x => x[0] === q.get('s'))) S = q.get('s');
  bar.querySelector('#pvv').value = V; bar.querySelector('#pvs').value = S;
  bar.querySelector('#pvv').onchange = e => setV(e.target.value);
  bar.querySelector('#pvs').onchange = e => { S = e.target.value; go(); };
  setV(V);
  setTimeout(go, 1500);
})();
