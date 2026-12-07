'use strict';
/* v486 還要選的預覽（8 加減格、14 自訂提醒）（只在 demo.html?pv=rev 載入，正式 app 不載入）。
   上方選題目、再選 目前｜A｜B；畫面是真的 app 頁面，A／B 只改畫面，不改資料。 */
(() => {
  const ITEMS = [
    { k: '8a', t: '加減格：症狀「次數」', url: '#/cat/c1', vs: ['0', 'A', 'B'] },
    { k: '8b', t: '加減格：換砂「豆腐砂」', url: '#/supplies?tab=care', vs: ['0', 'A', 'B'] },
    { k: '14', t: '自訂提醒面板「重複」', url: '#/cat/c1/reminders', vs: ['0', 'A', 'B'] },
  ];
  let I = ITEMS[0], V = '0';
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const st = document.createElement('style'); st.id = 'pvrevcss'; document.head.append(st);
  const css = t => { st.textContent = BAR_CSS + (t || ''); };
  const BAR_CSS = `
  .pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:99999;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center;
    padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff;font-size:13px;box-shadow:0 6px 24px rgba(0,0,0,.25)}
  .pvbar select{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;padding:0 8px;min-width:0;width:100%}
  .pvbar .vs{display:grid;grid-template-columns:repeat(3,44px);gap:4px}
  .pvbar .vs button{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;font-weight:500}
  .pvbar .vs button.on{background:#fff;color:#1b64be}
  .pvbar .vs button[hidden]{display:block;visibility:hidden}
  .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 76px);z-index:99998;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}`;
  const note = t => { let n = document.querySelector('.pvnote'); if (!t) { n?.remove(); return; } if (!n) { n = document.createElement('div'); n.className = 'pvnote'; document.body.append(n); } n.textContent = t; };

  const P = {
    async '8a'(v) { const e = await dbGet('events', 'a2'); openLogSheet({ catId: e.catId, type: e.type, existing: e }); await wait(700); P.step8(v, '.lcount'); },
    async '8b'(v) {
      const sp = await dbGet('supplies', 'c2x'); openCareDone(sp, () => {}); await wait(500);
      [...document.querySelectorAll('.usecats [data-uc]')].find(x => x.dataset.uc === 'litter')?.click(); await wait(400); P.step8(v, '.usepick');
    },
    step8(v, tg) {
      const all = '.sheet-ov .lcount .stepper button, .sheet-ov .usepick .stepper button';
      if (v === 'A') { css(`${all}{width:36px!important;height:36px!important;border-radius:50%!important;border:0!important;background:var(--band)!important;color:var(--accent-ink)!important;font-size:20px!important}`); note('A：改成淺藍（和補貨、購買數量的 − ＋ 一樣）'); }
      else if (v === 'B') { css(`${all}{width:36px!important;height:36px!important;border-radius:50%!important;border:0!important;background:var(--surface-2)!important;color:var(--text)!important;font-size:20px!important}.sheet-ov .usepick .stepper button{background:var(--surface)!important}`); note(tg === '.usepick' ? 'B：維持中性色（這裡是灰底，所以按鈕是白色）；大小和補貨一樣' : 'B：灰色圓，大小和補貨一樣（顏色不變藍）'); }
      else note('目前的樣子');
      const t = document.querySelector('.sheet-ov ' + tg); const sh = t?.closest('.sheet'); if (t && sh) sh.scrollTop = t.offsetTop - 120;
    },
    async '14'(v) {
      const c = await dbGet('cats', 'c1'); const r = remsOf(c)[0] || { id: 'rx', name: '心臟超音波追蹤', date: addDays(today(), 14), every: 0, unit: 'm' };
      openRemSheet('c1', r, () => {}); await wait(500);
      const f = document.querySelector('.sheet-ov form'); if (!f) return;
      const rep = f.querySelector('.remrep'), ev = f.querySelector('[name=every]'), un = f.querySelector('[name=unit]');
      if (v === 'A') {
        const opts = [['0', '', '不重複'], ['1', 'd', '每天'], ['1', 'w', '每週'], ['2', 'w', '每 2 週'], ['1', 'm', '每個月'], ['2', 'm', '每 2 個月'], ['3', 'm', '每 3 個月'], ['6', 'm', '每 6 個月'], ['1', 'y', '每年']];
        const sel = document.createElement('select'); sel.innerHTML = opts.map(([n, u, l]) => `<option value="${n}|${u}">${l}</option>`).join('') + '<option value="c">自訂…</option>';
        sel.value = `${ev.value}|${ev.value === '0' ? '' : un.value}`;
        rep.style.display = 'none'; rep.after(sel); sel.style.width = '100%';
        sel.onchange = () => { if (sel.value === 'c') { sel.remove(); rep.style.display = ''; return; } const [n, u] = sel.value.split('|'); ev.value = n; if (u) un.value = u; ev.onchange && ev.onchange(); };
        note('A：只有一個下拉：不重複、每天、每週、每 2 週、每個月、每 3 個月、每 6 個月、每年；要別的間隔選「自訂…」才出現兩格');
      } else if (v === 'B') {
        css(`.remrep:has(select[name=unit]:disabled) select[name=unit]{display:none}`);
        note('B：不重複時只有一格（整列寬）；選了「每 N」右邊才出現「天／週／個月／年」');
      } else note('目前：選「不重複」時，右邊的「個月」灰色還在');
    },
  };

  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="題目">${ITEMS.map(x => `<option value="${x.k}">${x.k}. ${x.t}</option>`).join('')}</select>
    <div class="vs"><button type="button" data-v="0">目前</button><button type="button" data-v="A">A</button><button type="button" data-v="B">B</button></div>`;
  document.body.append(bar);
  const mark = () => bar.querySelectorAll('.vs button').forEach(b => { b.classList.toggle('on', b.dataset.v === V); b.hidden = !I.vs.includes(b.dataset.v); });
  const go = async () => {
    css(''); note(''); 
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    location.hash = '#/settings/x'; await wait(80);
    location.hash = I.url; await wait(1100); scrollTo(0, 0);
    await P[I.k](V);
  };
  bar.querySelector('select').onchange = e => { I = ITEMS.find(x => x.k === e.target.value); V = '0'; mark(); go(); };
  bar.querySelectorAll('.vs button').forEach(b => b.onclick = () => { V = b.dataset.v; mark(); go(); });
  const k0 = new URLSearchParams(location.search).get('i'); if (k0) { I = ITEMS.find(x => x.k === k0) || I; bar.querySelector('select').value = I.k; }
  mark(); setTimeout(go, 1500);
})();
