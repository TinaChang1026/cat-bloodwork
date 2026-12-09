'use strict';
/* v581 預覽：日期｜時間並排的寬度配比（只在 demo.html?pv=dt 載入，正式 App 不載入）
   使用者：給我日期、時間輸入格不同長度配比的比較。上方選配比，畫面會打開「新增飲食紀錄」，下方顯示實際寬度。 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const V = [
    ['原本（日期 1.0 倍）', '1'],
    ['日期 0.95 倍', '0.95'],
    ['日期 0.9 倍（你指定的，v581）', '0.9'],
    ['日期 0.85 倍', '0.85'],
    ['日期 0.8 倍', '0.8'],
    ['日期 0.7 倍', '0.7'],
    ['日期、時間一樣寬', 'half']
  ];
  const st = document.createElement('style'); st.id = 'pvdtbase';
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.9)}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px}
    .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 56px);z-index:100002;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.9);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvnote b{color:#ffd60a;font-weight:500}
    .grid2.gdt > .field:last-child .dcw { display: flex; width: 100%; }
    .grid2.gdt .dcw > input[type=time] { flex: 1 1 auto; width: auto; min-width: 0; }
    .grid2.gdt { outline: 2px solid #ff9500; outline-offset: 4px; border-radius: 4px; }`;
  document.head.append(st);
  const ratio = document.createElement('style'); document.head.append(ratio);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="配比">${V.map((v, i) => `<option value="${i}">${v[0]}</option>`).join('')}</select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  let vi = 2;
  const apply = () => {
    const f = V[vi][1];
    ratio.textContent = f === 'half' ? '.grid2.gdt { grid-template-columns: calc((100% - 54px) / 2) minmax(0, 1fr) !important; }'
      : `.grid2.gdt { grid-template-columns: calc((100% - 158px) * ${f}) minmax(0, 1fr) !important; }`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const g = [...document.querySelectorAll('.grid2.gdt')].find(x => x.getClientRects().length); if (!g) { note.textContent = '找不到日期｜時間'; return; }
      const d = g.querySelector('input[type=date]'), t = g.querySelector('input[type=time]');
      const w = x => x ? Math.round((x.closest('.sdw') || x).getBoundingClientRect().width) : 0;
      note.innerHTML = `<b>${V[vi][0]}</b>：日期格 ${w(d)}、時間格 ${w(t)}（清除不變）。橘框是日期｜時間那一列。`;
    }));
  };
  const open = async () => {
    if (document.querySelector('.grid2.gdt')?.getClientRects().length) return;
    location.hash = '#/rec?sec=daily&cat=c1'; await wait(1200);
    document.querySelector('#logfab')?.click(); await wait(700);
    [...document.querySelectorAll('.sheet button')].find(x => x.textContent.trim() === '飲食')?.click(); await wait(1200);
  };
  bar.querySelector('select').onchange = e => { vi = +e.target.value; apply(); };
  bar.querySelector('select').value = vi;
  setTimeout(async () => { await open(); apply(); }, 1500);
  new MutationObserver(() => { if (document.querySelector('.grid2.gdt')?.getClientRects().length) apply(); }).observe(document.body, { childList: true });
})();
