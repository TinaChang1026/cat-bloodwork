'use strict';
/* v581 預覽：分段切換是什麼、現在有幾種（只在 demo.html?pv=seg 載入，正式 App 不載入）
   使用者回「不懂」：用實際的樣子說明，並列出統一的選項。 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const V = [
    ['目前（3 種長相）', ''],
    ['X 第 3 種也改成灰底白滑塊（全部統一）', 'X'],
    ['Y 第 2 種改成藍字底線（反過來統一）', 'Y']
  ];
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.9)}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px}
    #app.sg-on{padding-top:56px}
    .sg-intro{font-size:15px;line-height:1.6;color:var(--text);padding:14px 16px}
    .sg-intro b{font-weight:500}
    .sg-k{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text-2);margin:12px 0 8px}
    .sg-n{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--accent);color:#fff;font-size:12px;flex:none}
    .sg-card{padding:14px 16px !important}
    .sg-card .mtabs,.sg-card .subtabs{position:static !important;margin:0 !important}
    .sg-where{font-size:13px;color:var(--text-2);margin-top:10px;line-height:1.5}
    .sg-keep{display:inline-block;font-size:12px;padding:1px 8px;border-radius:999px;background:#e3f4e8;color:#1e7b3c;margin-left:6px}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="版本">${V.map((v, i) => `<option value="${i}">${v[0]}</option>`).join('')}</select>`;
  document.body.append(bar);
  let vi = 0;
  const seg4 = l => `<div class="seg segc themeseg">${l.map((t, i) => `<button type="button" class="${i ? '' : 'on'}">${t}</button>`).join('')}</div>`;
  const sub2 = l => `<nav class="tabs subtabs">${l.map((t, i) => `<a href="javascript:void 0" class="${i ? '' : 'on'}">${t}</a>`).join('')}</nav>`;
  const seg3 = l => `<nav class="seg">${l.map((t, i) => `<a href="javascript:void 0" class="${i ? '' : 'on'}">${t}</a>`).join('')}</nav>`;
  const as = (n, l) => { const m = V[vi][1]; if (n === 1) return `<nav class="mtabs">${l.map((t, i) => `<a href="javascript:void 0" class="${i ? '' : 'on'}">${t}</a>`).join('')}</nav>`;
    if (m === 'X') return seg4(l); if (m === 'Y') return seg3(l); return n === 2 ? seg4(l) : seg3(l); };
  const item = (n, name, l, where, keep) => `<div class="sg-k"><span class="sg-n">${n}</span>${name}${keep ? '<span class="sg-keep">保留不改</span>' : ''}</div>
    <div class="card sg-card">${as(n, l)}<div class="sg-where">用在：${where}</div></div>`;
  const go = async () => {
    if (location.hash !== '#/settings/display') { location.hash = '#/settings/display'; await wait(900); } else { await route(); await wait(200); }
    const app = document.getElementById('app');
    app.innerHTML = `<div class="card sg-intro"><b>「分段切換」</b>是一排連在一起的按鈕，<b>一次只能選一個</b>，選了就切換下面的內容。例如設定頁的「淺色｜深色｜自動」、日常紀錄的「便便｜尿尿」。<br>現在 App 裡有 <b>3 種長相</b>，下面每一種都是實際的樣子，可以點點看。最上面選單可以看「統一之後」的樣子。</div>
      ${item(1, '頁面最上面的分頁（大字＋底線）', ['全部', '日常', '異常', '看診', '文件', '分析'], '紀錄頁最上面（主選單，用途和下面兩種不同）', true)}
      ${item(2, '灰底白滑塊', ['血檢', '體重'], '紀錄 → 分析「血檢｜體重」；設定 → 外觀「淺色｜深色｜自動」、字級、預設頁；日常紀錄「便便｜尿尿」；定期事項「每隔幾天｜每天多次」；比對還原（目前有的高 44、有的高 42，統一時一起改成 44）')}
      ${item(3, '藍字底線（小）', ['單項', '對照', '多項並列'], '分析 → 血檢「單項｜對照｜多項並列」（就在「血檢｜體重」正下方，兩種長相疊在一起）')}`;
    app.classList.add('sg-on');
    app.querySelectorAll('.sg-card nav, .sg-card .seg').forEach(g => g.addEventListener('click', e => { const b = e.target.closest('a, button'); if (!b) return; e.preventDefault(); g.querySelectorAll('a, button').forEach(x => x.classList.toggle('on', x === b)); }));
  };
  bar.querySelector('select').onchange = e => { vi = +e.target.value; go(); };
  window.addEventListener('hashchange', () => { if (location.hash !== '#/settings/display') document.getElementById('app')?.classList.remove('sg-on'); });
  setTimeout(go, 1200);
})();
