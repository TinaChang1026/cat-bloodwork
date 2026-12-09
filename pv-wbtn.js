'use strict';
/* v586 預覽：卡片加細框以後，卡片下面的白色按鈕要不要也加細框（只在 demo.html?pv=wbtn 載入，正式 App 不載入）
   沒有框線的白色按鈕只有兩個：貓咪首頁「編輯資料」、貓咪總覽「公 · 已結紮 … 基本資料 ›」；刪除按鈕本來就有框線 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const V = [['不加框（目前）', ''], ['加細框（建議）', '.addcat, .cathead.infolink { border: 1px solid var(--line) !important; }']];
  const P = [['貓咪首頁：編輯資料', '#/', '.addcat'], ['貓咪總覽：基本資料', '#/cat/c1', '.cathead.infolink'], ['設定：清除所有資料（本來就有框）', '#/settings', '.delbtn']];
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;display:grid;grid-template-columns:1fr 1fr 96px;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.9)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvbar #wp{grid-column:1/-1}
    #app{padding-top:40px !important;padding-bottom:60vh !important}
    .setlist, .catrow, .caregrp, .card.stat, .alertcard, .catlist > * { border-radius: 14px !important; }
    .setlist, .catrow, .caregrp, .card.stat { border: 1px solid var(--line) !important; background: var(--surface) !important; }`;
  document.head.append(st);
  const vcss = document.createElement('style'); document.head.append(vcss);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="wp" aria-label="畫面">${P.map((p, i) => `<option value="${i}">${p[0]}</option>`).join('')}</select><select id="wv" aria-label="版本">${V.map((v, i) => `<option value="${i}">${v[0]}</option>`).join('')}</select><select id="wt" aria-label="外觀" style="grid-column:2/4"><option value="light">淺色</option><option value="dark">深色</option></select>`;
  bar.querySelector('#wv').style.gridColumn = '1/2';
  document.body.append(bar);
  const $p = bar.querySelector('#wp'), $v = bar.querySelector('#wv'), $t = bar.querySelector('#wt');
  $t.value = curTheme() || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  $t.onchange = () => { try { localStorage.setItem('catlab-theme', $t.value); } catch (e) {} window.applyTheme?.(); };
  $v.onchange = () => { vcss.textContent = V[+$v.value][1]; };
  const go = async () => { const p = P[+$p.value]; if (location.hash !== p[1]) { location.hash = p[1]; await wait(1200); }
    const t = document.querySelector(p[2]); if (t) window.scrollTo(0, Math.max(0, t.getBoundingClientRect().top + scrollY - 260)); };
  $p.onchange = go;
  setTimeout(go, 1300);
})();
