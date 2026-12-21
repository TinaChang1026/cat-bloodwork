'use strict';
/* v615 預覽：紀錄頁上方的貓咪頭像列＋分頁要不要固定在上方（只在 demo.html?pv=stk 載入，正式 App 不載入）
   使用者：上方的 ALL 摩卡 暖暖、全部 日常 等等，永遠固定在上方會比較好嗎 */
(() => {
  const q = new URLSearchParams(window.CATLAB_Q || location.search), V = q.get('v') || 'C', S = q.get('s') || 'daily';
  const VS = {
    now: ['目前', '頭像和分頁跟著內容一起捲走，要換貓或換分頁得先捲回最上面。'],
    A: ['A 頭像＋分頁都固定', '頭像和分頁一直留在上面，隨時可以換。缺點：固定的部分約佔畫面 1/4，下面看得到的紀錄變少。'],
    B: ['B 只固定分頁', '分頁一直留在上面，頭像跟著捲走。換分頁方便、看得到的紀錄多；換貓要捲回最上面。'],
    C: ['C 都固定，往下捲時頭像縮小', '往下捲時頭像縮成一排小圖（不顯示名字），分頁照樣在下面；捲回最上面恢復原本大小。兩個都隨時可以換，佔的空間比 A 少。'],
  };
  const SC = { daily: ['紀錄：日常', '#/rec?sec=daily&cat=c1'], all: ['紀錄：全部', '#/rec?sec=all&cat=c1'], med: ['紀錄：看診', '#/rec?sec=visits&cat=c1'] };
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 90px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.9);display:grid;grid-template-columns:1fr 1fr;gap:6px}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 140px);z-index:100002;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.9);color:#fff;font-size:13px;line-height:1.5}
    .pvnote b{color:#ffd60a;font-weight:500}
    .pvstk{position:sticky;z-index:30;background:var(--bg);margin:0 -16px;padding:0 16px}
    .pvstk .catstrip{transition:padding .2s}
    .pvstk .catstrip .avatar,.pvstk .catstrip .avatar img{transition:width .2s,height .2s}
    .pvstk.sm .catstrip{padding-top:4px;padding-bottom:4px}
    .pvstk.sm .catstrip a>span:not(.avatar){display:none}
    #app .pvstk.sm .catstrip a .avatar{width:32px!important;height:32px!important;font-size:12px}
    #app .pvstk.sm .catstrip a img.avatar{width:32px!important;height:32px!important}
    .pvstk .mtabs{margin-bottom:0}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="版本">${Object.entries(VS).map(([k, v]) => `<option value="${k}" ${k === V ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>
    <select aria-label="畫面">${Object.entries(SC).map(([k, v]) => `<option value="${k}" ${k === S ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>`;
  document.body.append(bar);
  const go = (v, s) => { const u = new URLSearchParams(window.CATLAB_Q || location.search); u.set('v', v); u.set('s', s); location.href = location.pathname + '?' + u + SC[s][1]; };
  const [sv, ss] = bar.querySelectorAll('select');
  sv.onchange = () => go(sv.value, ss.value); ss.onchange = () => go(sv.value, ss.value);
  const note = document.createElement('div'); note.className = 'pvnote'; note.innerHTML = `<b>${VS[V][0]}</b>：${VS[V][1]}<i style="opacity:.7">（點一下收起）</i>`; document.body.append(note);
  note.onclick = () => note.hidden = true;
  if (!location.hash || location.hash === '#/') location.hash = SC[S][1];
  if (V === 'now') return;
  const topH = () => { const t = document.querySelector('.topbar'); return t ? Math.round(t.getBoundingClientRect().height) : 0; };
  const wrap = () => {
    const app = document.getElementById('app'); if (!app || app.querySelector('.pvstk')) return;
    const strip = app.querySelector(':scope > .hsw, :scope > .catstrip'), tabs = app.querySelector(':scope > .mtabs');
    if (!tabs) return;
    const box = document.createElement('div'); box.className = 'pvstk'; box.style.top = topH() + 'px';
    if (V === 'B') { tabs.before(box); box.append(tabs); return; }
    (strip || tabs).before(box); if (strip) box.append(strip); box.append(tabs);
  };
  new MutationObserver(wrap).observe(document.body, { childList: true, subtree: true });
  addEventListener('scroll', () => {
    if (V !== 'C') return; const b = document.querySelector('.pvstk'); if (!b) return;
    const sm = scrollY > 30; if (b.classList.contains('sm') === sm) return; b.classList.toggle('sm', sm);
    // style.css 的頭像大小在 @layer 裡且是 !important，只能用行內 !important 蓋過
    b.querySelectorAll('.catstrip .avatar').forEach(a => { if (sm) { a.style.setProperty('width', '32px', 'important'); a.style.setProperty('height', '32px', 'important'); } else { a.style.removeProperty('width'); a.style.removeProperty('height'); a.style.width = a.style.height = '40px'; } });
  }, { passive: true });
})();
