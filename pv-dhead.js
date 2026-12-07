'use strict';
/* v497 預覽：紀錄列表、日曆的日期標題寫法（只在 demo.html?pv=dhead 載入，正式 app 不載入）。
   目前：今年「12月7日（一）」、往年「2025年7月31日（四）」。只改畫面上的日期標題文字。 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const VERS = [['0', '目前'], ['A', 'A 2025 / 7 / 31（四）一律寫年'], ['B', 'B 今年 12 / 7（一）'], ['C', 'C 2025/07/31（四）']];
  const NOTE = {
    0: '目前：今年「12月7日（一）」、往年「2025年7月31日（四）」，日曆選的那天「2026年12月7日」',
    A: 'A：你說的寫法，今年也寫年份：「2026 / 12 / 7（一）」「2025 / 7 / 31（四）」',
    B: 'B：今年不寫年份「12 / 7（一）」，往年才寫「2025 / 7 / 31（四）」',
    C: 'C：和庫存、提醒頁一樣補 0、不空格：「2026/12/07（一）」「2025/07/31（四）」',
  };
  const PAGES = [['#/rec?sec=all', '紀錄 → 全部'], ['#/rec?sec=daily', '紀錄 → 日常'], ['#/rec?sec=abn', '紀錄 → 異常'], ['#/cal', '日曆']];
  let V = 'A', P = PAGES[0][0];
  const Y = () => today().slice(0, 4), W = '日一二三四五六';
  const fmt = (y, m, d) => {
    const w = W[new Date(+y, m - 1, +d).getDay()];
    if (V === 'C') return `${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}（${w}）`;
    if (V === 'B' && y === Y()) return `${+m} / ${+d}（${w}）`;
    return `${y} / ${+m} / ${+d}（${w}）`;
  };
  const fix = () => {
    if (V === '0') return;
    document.querySelectorAll('.logdate').forEach(el => {
      if (el.dataset.pv === V) return;
      const t = el.dataset.pvo || el.textContent.trim();
      const m = t.match(/^(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日(?:（.）)?$/);
      if (!m) return;
      el.dataset.pvo = t; el.dataset.pv = V; el.textContent = fmt(m[1] || Y(), +m[2], +m[3]);
    });
  };
  // 示範資料多一筆往年的紀錄（看得到往年的寫法）
  const seed = async () => {
    for (let i = 0; i < 60 && !(await dbGet('cats', 'c1').catch(() => null)); i++) await wait(200);
    await dbPut('events', { id: 'pvold', catId: 'c1', type: 'symptom', date: '2025-07-31', tags: ['癲癇發作'], severity: '輕微', note: '' });
  };
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:99999;display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 96px);z-index:99998;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}`;
  document.head.append(st);
  let mo;
  const go = async () => {
    mo && mo.disconnect();
    location.hash = '#/settings/x'; await wait(80); location.hash = P; await wait(1200); scrollTo(0, 0);
    fix(); mo = new MutationObserver(fix); mo.observe(document.body, { childList: true, subtree: true });
    let n = document.querySelector('.pvnote'); if (!n) { n = document.createElement('div'); n.className = 'pvnote'; document.body.append(n); } n.textContent = NOTE[V];
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvv" aria-label="版本">${VERS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
    <select id="pvp" aria-label="畫面">${PAGES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>`;
  document.body.append(bar);
  bar.querySelector('#pvv').value = V;
  bar.querySelector('#pvv').onchange = e => { V = e.target.value; document.querySelectorAll('.logdate[data-pvo]').forEach(el => { el.textContent = el.dataset.pvo; delete el.dataset.pv; }); go(); };
  bar.querySelector('#pvp').onchange = e => { P = e.target.value; go(); };
  setTimeout(async () => { await seed(); go(); }, 1500);
})();
