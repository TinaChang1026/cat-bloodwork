'use strict';
/* v484 審查清單「要選的」預覽（只在 demo.html?pv=rev 載入，正式 app 不載入）。
   上方選題目、再選 目前｜A｜B；畫面是真的 app 頁面，A／B 只改畫面，不改資料。 */
(() => {
  const ITEMS = [
    { k: 'open', t: '開封效期說明（已拿掉）', url: '#/supply/k1/edit', vs: ['0', 'A'] },
    { k: '2', t: '首頁庫存提醒', url: '#/', vs: ['0', 'A', 'B'] },
    { k: '8', t: '加減格顏色', url: '#/supplies', vs: ['0', 'A', 'B'] },
    { k: '26', t: '剩幾天寫法', url: '#/cat/c1', vs: ['0', 'A', 'B'] },
    { k: '28', t: '提醒設定入口', url: '#/cat/c1', vs: ['0', 'A', 'B'] },
    { k: '32', t: '檢查重複頁', url: '#/dups', vs: ['0', 'A', 'B'] },
    { k: '38', t: '貓咪表單選填', url: '#/cat/c1/edit', vs: ['0', 'A'] },
    { k: '11', t: '摩卡的提醒', url: '#/cat/c1/reminders', vs: ['0', 'A'] },
    { k: '14', t: '自訂提醒面板', url: '#/cat/c1/reminders', vs: ['0', 'A'] },
    { k: '20', t: '設定→提醒', url: '#/settings/reminders', vs: ['0', 'A'] },
    { k: '21', t: '購買資訊卡', url: '#/supply/k1/edit', vs: ['0', 'A'] },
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
    async open(v) {
      const d = document.querySelector('details:has(#expcalc)'); if (d) d.open = true;
      const o = document.querySelector('input[name=openedAt]'); if (o) { o.value = ''; o.dispatchEvent(new Event('input', { bubbles: true })); }
      await wait(200);
      if (v === 'A') { const e = document.querySelector('#expcalc'); if (e) e.textContent = '開封後 30 天內要用完；記下開封日期就會算出哪天前用完、快到時提醒'; note('拿掉前（原本）：沒填開封日期時，下面多一個藍底的長說明框'); }
      else note('現在（已拿掉）：沒填開封日期時不顯示說明；填了開封日期才顯示「開封後要在 2026/12/20 前用完」');
    },
    async '2'(v) {
      const a = document.querySelector('a.alertrow'); if (!a) return;
      const sup = await dbAll('supplies'), al = await supplyAlerts();
      const sp = x => sup.find(s => s.id === (x.id || x.s?.id)) || x.s || x;
      const n = (arr, care) => arr.filter(x => !!isCare(sp(x)) === care).length;
      const sb = n(al.bad, false), sw = n(al.warn, false), cb = n(al.bad, true) + n(al.warn, true);
      const stockTxt = [sb ? `${sb} 項過期或開封太久` : '', sw ? `${sw} 項快過期或該補貨` : ''].filter(Boolean).join('　');
      if (v === 'A') {
        a.outerHTML = (stockTxt ? `<a class="card alertcard alertrow" href="#/supplies"><div class="alertmain"><b>${ic('box', 'ic-s')} 庫存提醒</b><div class="muted">${stockTxt}</div></div><span class="alertgo">查看 ›</span></a>` : '')
          + (cb ? `<a class="card alertcard alertrow" href="#/supplies?tab=care"><div class="alertmain"><b>${ic('cycle', 'ic-s')} 定期事項</b><div class="muted">${cb} 項已到期</div></div><span class="alertgo">查看 ›</span></a>` : '');
        note('A：庫存、定期事項分成兩張，各自連到自己的頁面');
      } else {
        a.outerHTML = `<div class="card alertcard pvab"><b>${ic('box', 'ic-s')} 庫存與提醒</b>
          ${stockTxt ? `<a class="pvabr" href="#/supplies"><span>庫存</span><span class="muted">${stockTxt}</span><span class="alertgo">›</span></a>` : ''}
          ${cb ? `<a class="pvabr" href="#/supplies?tab=care"><span>定期事項</span><span class="muted">${cb} 項已到期</span><span class="alertgo">›</span></a>` : ''}</div>`;
        note('B：一張卡片「庫存與提醒」，裡面兩列各自連過去');
        css(`.pvab b{display:flex;align-items:center;gap:6px;margin-bottom:4px}.pvab .pvabr{display:grid;grid-template-columns:72px minmax(0,1fr) 20px;align-items:center;min-height:44px;color:var(--text);text-decoration:none;border-top:1px solid var(--line)}`);
      }
    },
    async '8'(v) {
      const ov = document.createElement('div'); ov.className = 'sheet-ov';
      ov.innerHTML = `<form class="sheet rstock" role="dialog" data-pv="1"><div class="grab"></div><h2 style="margin:0 0 8px">三種加減格放在一起比較</h2>
        <div class="frow" style="border-top:0"><span>補貨數量</span>${stepHTML({ name: 'q', val: 2, unit: '包' })}</div>
        <div class="frow lcount"><span>次數</span>${stepHTML({ edit: false, val: 2, unit: '次' })}</div>
        <div class="flabel">本次使用的用品（定期事項完成）</div>
        <div class="uslist usepick"><div class="frow" style="border-top:0;padding:0 12px"><span>豆腐砂 原味</span>${stepHTML({ edit: false, val: 1, unit: '包' })}</div></div>
        ${cbarHTML(null, { cancel: '關閉' })}</form>`;
      document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
      ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-a=cancel]')) ov.remove(); });
      const all = '.pv8 .stepper button,.pv8 .fstep button,.pv8 .usepick .stepper button';
      if (v === 'A') { css(`${all}{width:36px!important;height:36px!important;background:var(--band)!important;color:var(--accent-ink)!important;font-size:20px!important}`); note('A：全部淺藍（和補貨一樣）'); }
      if (v === 'B') { css(`${all}{width:36px!important;height:36px!important;background:var(--surface-2)!important;color:var(--text)!important;font-size:20px!important}`); note('B：全部灰色（和日常紀錄一樣）'); }
      if (v === '0') note('目前：補貨（第一列）淺藍、日常紀錄次數（第二列）灰色、定期事項完成（第三列）白色小圓');
      ov.classList.add('pv8'); document.body.classList.add('pv8');
    },
    async '26'(v) {
      const rx = /^(?:剩餘|還有) (\d+) 天$|^已(?:超過|過) (\d+) 天$/;
      document.querySelectorAll('.tdays').forEach(e => { const m = e.textContent.trim().match(rx); if (!m) return;
        e.textContent = m[1] != null ? (v === 'A' ? `還有 ${m[1]} 天` : `剩 ${m[1]} 天`) : (v === 'A' ? `已超過 ${m[2]} 天` : `超過 ${m[2]} 天`); });
      note(v === 'A' ? 'A：全 app 一律「還有 N 天／就是今天／已超過 N 天」' : 'B：全 app 一律「剩 N 天／今天／超過 N 天」（比較短）');
    },
    async '28'(v) {
      if (v === 'A') { document.querySelector('.remset')?.remove(); note('A：只留標題右邊的「提醒設定 ›」，卡片裡那一列拿掉；頁名改「提醒設定」'); }
      else { document.querySelector(`.sec a[href$="/reminders"]`)?.remove(); note('B：只留卡片最下面那一列，標題右邊不放連結；頁名改「提醒設定」'); }
    },
    async '32'(v) {
      const c = [...document.querySelectorAll('#app .card')].find(x => x.querySelector('h2')?.textContent.includes('檢查重複'));
      if (c) c.outerHTML = `<div class="sethd">重複的資料</div>`;
      const h = document.querySelector('.topbar h1, header h1, #title'); if (h && v === 'B') h.textContent = '檢查重複';
      note(v === 'A' ? 'A：頁名維持「資料整理」（這頁也整理類型不對的報告），像搜尋框的卡片改成小標題' : 'B：頁名和設定入口都改「檢查重複」，卡片改成小標題');
    },
    async '38'(v) {
      document.querySelectorAll('#app em.opt, #app small.opt').forEach(e => e.remove());
      const n = [...document.querySelectorAll('#app .field > span')].find(s => /^名字/.test(s.textContent.trim())); if (n && !/\*/.test(n.textContent)) n.textContent = n.textContent.trim() + ' *';
      note('A：拿掉 9 個「選填」，只在必填的「名字」標 *（「請依獸醫建議」保留）');
    },
    async '11'() {
      css(`#app .remrow{display:grid;grid-template-columns:28px minmax(0,1fr);column-gap:10px;row-gap:8px}
        #app .remrow .settx{flex:none}
        #app .remctl{grid-column:2;margin:0;display:grid;grid-template-columns:148px 64px;gap:8px;justify-content:end}
        #app .remctl > select,#app .remctl > input[type=date]{grid-column:1;width:148px;height:44px;box-sizing:border-box;font-size:15px;padding:0 10px;border-radius:10px}
        #app .remctl > .btn{height:44px;min-height:44px;padding:0}`);
      document.querySelectorAll('#app .remrow .settx small').forEach(s => { if (s.textContent.trim() === '不提醒') s.remove(); });
      note('A：每列分兩層：上面名稱與狀態，下面控制項靠右；下拉、日期同寬 148、高 44，「停止」放同一欄；不提醒時不重複寫');
    },
    async '14'(v) {
      const c = await dbGet('cats', 'c1'); const r = remsOf(c)[0];
      openRemSheet('c1', r, () => {}); await wait(500);
      const f = document.querySelector('.sheet-ov form'); if (!f) return;
      f.classList.add('pvrem'); slashDates(f);
      if (v === 'A') {
        css(`.pvrem > .field{display:grid;grid-template-columns:minmax(0,1fr) 148px 44px;align-items:center;column-gap:8px;min-height:52px;margin:0;border-top:1px solid var(--line)}
          .pvrem > .field > span{margin:0}
          .pvrem > .field > input:not([type=date]),.pvrem > .field > .sdw,.pvrem > .field > input[type=date],.pvrem > .field > .remrep{grid-column:2 / 4;height:44px;box-sizing:border-box}
          .pvrem > .field > .sdw,.pvrem > .field > input[type=date]{grid-column:2}
          .pvrem .remrep{display:grid;grid-template-columns:1fr 1fr;gap:6px}
          .pvrem .remrep select{height:44px}
          .pvrem .remrep select:disabled{visibility:hidden}
          .pvrem > .field:has(textarea){display:block;padding-top:10px}`);
        note('A：和定期事項完成同一種排法：名稱｜控制項；日期 2026/12/20；不重複時旁邊的「個月」隱藏但保留位置');
      } else note('目前：上下排，日期是 iPhone 原生格式，不重複時「個月」灰色還看得到');
    },
    async '20'() {
      const subs = { '開啟 App 時跳出提醒': '每天第一次打開時列出到期項目', '加入 iPhone 行事曆': '下次日期與定期事項，前一天與當天提醒' };
      document.querySelectorAll('#app .setrow').forEach(r => { const b = r.querySelector('b')?.textContent.trim(); const s = r.querySelector('small'); if (s && subs[b]) s.textContent = subs[b]; });
      const ch = document.querySelector('#remics'), sw = document.querySelector('#app .setrow .switch');
      if (ch && sw) { const d = sw.getBoundingClientRect().right - ch.lastElementChild.getBoundingClientRect().right; css(`#app .setrow > .switch{margin-right:${-d}px}`); }
      note('A：開關和箭頭右邊對齊；兩列副標縮成一行');
    },
    async '21'() {
      const lab = document.querySelector('#app label.field input[name=store]')?.closest('label'); if (!lab) return;
      const inp = lab.querySelector('input'); const row = document.createElement('div'); row.className = 'frow';
      row.innerHTML = '<span>購買通路</span>'; row.append(inp); lab.replaceWith(row);
      const fix = () => { const u = document.querySelector('#unitp'); if (u && /^\$/.test(u.textContent)) u.textContent = u.textContent.replace(/^\$([\d.]+) \/ (.*)$/, '$1 元／$2'); };
      new MutationObserver(fix).observe(document.querySelector('#unitp'), { childList: true, characterData: true, subtree: true }); fix();
      document.querySelector('details.card.opt:has(#sum-buy)')?.setAttribute('open', '');
      css(`#app .frow > input[name=store]{width:148px;flex:none;margin-right:28px}`);
      note('A：購買通路改成和其他列一樣「名稱｜輸入框」；平均單價寫「120 元／包」（原本 $120 / 包）');
    },
  };

  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="題目">${ITEMS.map(x => `<option value="${x.k}">${x.k}. ${x.t}</option>`).join('')}</select>
    <div class="vs"><button type="button" data-v="0">目前</button><button type="button" data-v="A">A</button><button type="button" data-v="B">B</button></div>`;
  document.body.append(bar);
  const mark = () => bar.querySelectorAll('.vs button').forEach(b => { b.classList.toggle('on', b.dataset.v === V); b.hidden = !I.vs.includes(b.dataset.v); });
  const go = async () => {
    css(''); note(''); document.body.classList.remove('pv8');
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    location.hash = '#/settings/x'; await wait(80);
    location.hash = I.url; await wait(1100);
    if (V !== '0' || ['8', '14', 'open'].includes(I.k)) await P[I.k](V);
    if (I.k === '21' && V === '0') document.querySelector('details.card.opt:has(#sum-buy)')?.setAttribute('open', '');
    if (V === '0' && !['8', '14', 'open'].includes(I.k)) note('目前的樣子');
    const tg = { '26': '.todos', '28': '.todos', '21': 'details:has(#sum-buy)', open: 'details:has(#expcalc)' }[I.k];
    if (tg && document.querySelector(tg)) { const y = document.querySelector(tg).getBoundingClientRect().top + scrollY - 130; scrollTo(0, y); } else scrollTo(0, 0);
  };
  bar.querySelector('select').onchange = e => { I = ITEMS.find(x => x.k === e.target.value); V = '0'; mark(); go(); };
  bar.querySelectorAll('.vs button').forEach(b => b.onclick = () => { V = b.dataset.v; mark(); go(); });
  const k0 = new URLSearchParams(location.search).get('i'); if (k0) { I = ITEMS.find(x => x.k === k0) || I; bar.querySelector('select').value = I.k; }
  mark(); setTimeout(go, 1500);
})();
