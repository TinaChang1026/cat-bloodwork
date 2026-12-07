'use strict';
/* v497 預覽：App 裡所有確認視窗，按鈕 目前／統一後（只在 demo.html?pv=confirms 載入，正式 app 不載入）。
   清單在 pv-confirms-data.js（從程式自動抓出來）；「○○」是實際使用時會填入的名稱或數字。 */
(() => {
  let V = 'A';
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px;align-items:center;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff;font-size:14px}
    .pvbar > span{padding-left:8px}.pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:15px;font-weight:500;padding:0 10px;min-width:0;width:100%}
    .pvgal{position:fixed;inset:0;z-index:100000;overflow-y:auto;background:var(--bg);padding:calc(env(safe-area-inset-top) + 64px) 16px 40px}
    .pvgal .pvi{max-width:340px;margin:0 auto 22px}
    .pvgal .pvw{color:var(--text-2);font-size:13px;margin:0 6px 6px;opacity:.9}
    .pvgal .sheet.confirm{position:static;transform:none;opacity:1;width:100%;max-width:340px;border-radius:22px;padding:22px 18px 16px;margin:0;max-height:none;box-sizing:border-box;box-shadow:0 2px 12px rgba(0,0,0,.08)}
    .pvgal .pvh{color:var(--text);font-size:15px;font-weight:500;margin:0 6px 14px}
    .pvnew .sheet.confirm .cbar .btn{background:var(--surface-2);color:var(--text);border-radius:12px;min-height:48px;font-size:16px}
    .pvnew .sheet.confirm .cbar .btn.primary{background:var(--accent);color:#fff;flex:2}
    .pvnew .sheet.confirm .cbar .btn.danger{background:var(--critical-bg);color:var(--critical);flex:2}`;
  document.head.append(st);
  const draw = () => {
    document.querySelector('.pvgal')?.remove();
    const list = window.PV_CONFIRMS || [];
    const g = document.createElement('div'); g.className = 'pvgal' + (V === 'A' ? ' pvnew' : '');
    g.innerHTML = `<div class="pvh">App 裡所有確認視窗，共 ${list.length} 種（內容一樣的合併；刪除類實際只跳「最後確認」）。「○○」是實際使用時填入的名稱或數字。</div>` + list.map(x => `<div class="pvi"><div class="pvw">${esc(x.w)}${x.n > 1 ? `（${x.n} 個地方）` : ''}</div>
      <div class="sheet confirm">${x.t ? `<h2>${esc(x.t)}</h2>` : ''}<p class="cmsg">${esc(x.m)}</p>${cbarHTML(esc(x.ok), { cancel: esc(x.c), cx: '', ox: 'type="button"', cls: x.d ? 'danger' : 'primary' })}</div></div>`).join('');
    document.body.append(g);
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<span>確認視窗</span><select aria-label="版本"><option value="A">按鈕統一後</option><option value="0">目前</option></select>`;
  document.body.append(bar);
  bar.querySelector('select').onchange = e => { V = e.target.value; const y = document.querySelector('.pvgal')?.scrollTop || 0; draw(); document.querySelector('.pvgal').scrollTop = y; };
  const s = document.createElement('script'); s.src = 'pv-confirms-data.js?' + Date.now(); s.onload = () => setTimeout(draw, 800); document.head.append(s);
})();
