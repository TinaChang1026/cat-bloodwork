'use strict';
/* v588 預覽：全方位檢查「等你決定的建議」18 項，原本／修改後對比（只在 demo.html?pv=sug 載入，正式 App 不載入）
   pv=sug 是外框（選項目、兩個畫面）；pv=sugb（原本）、pv=suga（修改後）是 iframe 裡的 App，各自有自己的示範資料庫 */
(() => {
  const pv = window.CATLAB_PV, Q = new URLSearchParams(window.CATLAB_Q || ''), wait = ms => new Promise(r => setTimeout(r, ms));
  const ITEMS = [
    { n: 1, t: '窄螢幕的用品表單：名稱被擠成一字一行', why: 'iPhone SE 或開「放大顯示」（320 寬）時。375 以上一樣。', fix: '格子最小寬度隨螢幕縮小，名稱至少留 4 個字。', w: 320, h: 568, go: '#/supply/k1/edit', label: '提醒門檻' },
    { n: 2, t: '打字時格子被下方「取消｜儲存」擋住', why: '模擬鍵盤跳出（畫面剩一半）。點了畫面外下一個格子之後，格子停在按鈕列後面（藍框）。', fix: '輸入框自動捲到按鈕列上面。', w: 390, h: 360, go: '#/supply/new', focus: true },
    { n: 3, t: '按鈕太小（小於 44×44）', why: '紅框＝實際可以點的範圍。使用／補貨 71×28、已完成 64×30。', fix: '按鈕看起來一樣大，兩個按鈕中間拉開一點，可以點的範圍加大到 44 高、不會重疊（綠框）。', w: 390, h: 700, go: '#/supplies' },
    { n: 4, t: '文字顏色對比不夠', why: '藍底白字 4.13（標準 4.5）、上方沒選到的分頁灰字 2.99。', fix: '藍色加深一點（5.0）；沒選到的分頁改成一般的次要文字色（4.9）。', w: 390, h: 700, go: '#/rec' },
    { n: 5, t: '紀錄很多時「全部紀錄」變慢', text: ['3000 筆紀錄（約兩年）打開「全部紀錄」約 2 秒，一次畫出全部。', '先畫最近 100 筆（約 0.1 秒），往下捲再自動接著畫。畫面一樣。'] },
    { n: 6, t: '報告編輯：長的項目名稱壓到下拉選單', why: '320 寬。往下捲到「Heartworm」。', fix: '名稱太長用「…」。', w: 320, h: 568, go: '#/report/r1/edit', scroll: 'HW' },
    { n: 7, t: '日曆沒有貓咪時沒有「新增貓咪」', why: '其他分頁都有按鈕。', fix: '補上同樣的按鈕。', w: 390, h: 600, go: '#/cal', empty: true },
    { n: 8, t: '體重用 g 輸入，編輯後沒改就存，數字會變', text: ['輸入 4125 g → 編輯時顯示 4.13 kg → 直接按儲存，變成 4130 g。', '沒改數字就不寫回，維持 4125 g。'] },
    { n: 9, t: '今年出生、只填年份的貓，年齡空白', text: ['生日「2026」→ 年齡：（空白）', '生日「2026」→ 年齡：未滿 1 歲'] },
    { n: 10, t: '參考範圍下限大於上限時沒有提醒', text: ['下限 52.3、上限 30.3 → 直接存，之後幾乎每次都標成偏高。', '按儲存時跳出「HCT 的下限比上限大，要對調嗎？」'] },
    { n: 11, t: '「生日：」下一行的日期被當成檢驗日期', text: ['「生日：」下一行 2020/01/01 → 報告日期 2020年1月1日', '標籤下一行的日期也排除 → 用真正的檢驗日期'] },
    { n: 12, t: '從最近刪除還原定期事項的紀錄，完成紀錄沒加回', text: ['刪掉「換砂」那筆紀錄 → 定期事項的上次完成往前；從最近刪除拿回來 → 上次完成還是舊的。', '拿回來時，定期事項的上次完成也一起改回來。'] },
    { n: 13, t: '「檢查重複」刪除看診時，量的體重、體溫留著', text: ['刪除重複的看診 → 那次量的體重、體溫變成單獨的紀錄。', '跳出和平常刪除看診一樣的勾選面板，可以一起刪。'] },
    { n: 14, t: '加入內容安全規則（CSP）', text: ['萬一有漏掉的地方被塞進程式碼，App 會照著執行。', '只允許 App 自己的程式和辨識用的程式庫執行，其他一律擋下。畫面一樣；要在真機確認辨識功能正常。'] },
    { n: 15, t: '辨識用的程式庫：錯誤的回應可能被永久存起來', text: ['下載程式庫時剛好出錯，錯誤的內容被存下來，之後離線辨識一直壞。', '只存下載成功的內容；出錯時下次重新下載。'] },
    { n: 16, t: 'GitHub Pages 同一個帳號的網站共用資料', text: ['同一個帳號如果放了其他網站，理論上讀得到這個 App 存在手機裡的資料。', '不要在同一個帳號放其他網站（不用改程式）；或改用自己的網域。'] },
    { n: 17, t: '「複製回報內容」會帶附件檔名', text: ['錯誤紀錄：「附件讀不出來：○○醫院_病歷12345.pdf」', '錯誤紀錄：「附件讀不出來：第 3 個附件（PDF）」'] },
    { n: 18, t: '示範資料的醫院名稱與看診內容', text: ['示範用「成功動物醫院」「王醫師」與一段看診說明，檔案是公開的。', '如果是真實的，換成虛構的名稱與內容。'] },
    { n: 19, t: '日期格：寬度超過畫面一半就加星期幾', why: '現在只有「自己一列」的日期有星期幾。新增文件的日期後面有「清除」，所以沒有星期幾，但格子有 276 寬。', fix: '格子寬度超過畫面一半（195）就加星期幾。我量了全 App 37 個日期格（390 和 320 寬都量了）：現在有星期幾的格子都超過一半，照樣有；沒有星期幾的格子都不到一半，照樣沒有。只有這一格會改變。', w: 390, h: 520, go: '#/doc/new?cat=c1', wk: true },
  ];

  /* ───── iframe 裡：原本（sugb）或修改後（suga） ───── */
  if (pv === 'suga' || pv === 'sugb') {
    const it = ITEMS.find(x => x.n === +Q.get('it')) || ITEMS[0], after = pv === 'suga';
    try { if (Q.get('th')) { localStorage.setItem('catlab-theme', Q.get('th')); window.applyTheme && applyTheme(); } } catch (_) {}
    const css = s => { const st = document.createElement('style'); st.textContent = s; document.head.appendChild(st); };
    if (after) {
      if (it.n === 1) window.fitCw = function () {
        const rg = document.createRange(), boxes = new Map();
        document.querySelectorAll(CW_ROWS).forEach(r => {
          if (!r.getClientRects().length || getComputedStyle(r).display !== 'grid') return;
          const l = r.firstElementChild; if (!l || l.matches('input, select, textarea, button, .fstep, .sdw, .dcw') || l.querySelector('input, select, textarea')) return;
          const box = r.closest('.card, .vfold, .sheet, .uslist') || r.parentElement;
          rg.selectNodeContents(l); const w = [...rg.getClientRects()].reduce((t, q) => t + q.width, 0);   // 換行時也量整行的寬度
          const cs = getComputedStyle(r), W = r.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
          const b = boxes.get(box) || { w: 0, W }; b.w = Math.max(b.w, w); b.W = Math.min(b.W, W); boxes.set(box, b);
        });
        boxes.forEach(({ w, W }, box) => {
          const tight = W - 72 - Math.ceil(w) - 16, normal = Math.max(148, Math.min(W - 72 - 40, (148 + tight) / 2));
          box.style.setProperty('--cw', Math.round(Math.max(108, Math.min(normal, tight))) + 'px');   // 窄螢幕：名稱放得下一行為止，格子最小 108
        });
      };
      if (it.n === 1) css('@media (max-width: 359px) { .card { padding-left: 12px; padding-right: 12px; } .fstep { min-width: 0; gap: 4px; } .fstep button { width: 32px; height: 32px; flex: none; } .fstep input { width: auto; min-width: 0; flex: 1 1 28px; font-size: 15px; padding: 6px 0; } :is(.arow, .frow, .xrow, .usdate, .lgrow, .bln, .bunitrow, .daterow) > :first-child { font-size: 15px; } }');   // 窄螢幕：加減格中間的數字跟著縮
      if (it.n === 2) {
        css('html { scroll-padding-top: 64px; scroll-padding-bottom: 90px; } .sheet { scroll-padding-bottom: 90px; }');
        document.addEventListener('focusin', e => { const bar = document.querySelector('.savebar'); if (!bar) return; const r = e.target.getBoundingClientRect(); if (r.bottom > bar.getBoundingClientRect().top - 8) e.target.scrollIntoView({ block: 'center' }); });
      }
      if (it.n === 3) css('.sbtns { gap: 16px !important; } .sbtns button, .cdbtn, .btn.sm, .calhead a.btn { position: relative; } .sbtns button::after, .cdbtn::after, .btn.sm::after, .calhead a.btn::after { content: ""; position: absolute; left: -2px; right: -2px; top: calc(50% - 22px); height: 44px; }');
      if (it.n === 4) css(':root { --accent: #1f6fcc !important; } .mtabs a:not(.on) { color: var(--text-2) !important; } @media (prefers-color-scheme: dark) { :root { --accent: #2a74c9 !important; } }');
      if (it.wk) setInterval(() => document.querySelectorAll('.sdw').forEach(w => {   // 預覽：寬度超過畫面一半就加星期幾
        const i = w.querySelector('input[type=date]'), t = w.querySelector('.sdv'); if (!i || !t || !i.value || !w.getClientRects().length) return;
        if (w.getBoundingClientRect().width <= innerWidth / 2 || /（.）/.test(t.textContent)) return;
        t.textContent = dateFaceTxt(i.value, true);
        for (let fs = parseFloat(getComputedStyle(i).fontSize) - 1; t.scrollWidth > t.clientWidth + 1 && fs >= 12; fs--) t.style.fontSize = fs + 'px';
      }), 300);
      if (it.n === 6) css('.irow .nm b { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }');
    }
    (async () => {
      for (let i = 0; i < 60 && !(await dbGet('cats', 'c1').catch(() => null)); i++) await wait(200);
      await wait(600);
      if (it.empty) { for (const c of await dbAll('cats')) await dbDel('cats', c.id); }
      location.hash = it.go; await wait(1400);
      if (it.empty && after) { const em = document.querySelector('#app .empty'); if (em && !em.querySelector('a')) em.insertAdjacentHTML('beforeend', '<br><a class="btn primary" style="margin-top:12px" href="#/cat/new">＋ 新增貓咪</a>'); }
      if (it.scroll) { const r = document.querySelector(`.irow[data-key="${it.scroll}"]`); if (r) { r.closest('details')?.setAttribute('open', ''); await wait(200); r.scrollIntoView({ block: 'center' }); } }
      if (it.label) { const l = (document.querySelectorAll('#app details').forEach(d => d.open = true), [...document.querySelectorAll('#app *')].find(e => !e.childElementCount && e.textContent.trim() === it.label && e.getClientRects().length)); if (l) { l.closest('details')?.setAttribute('open', ''); await wait(200); l.scrollIntoView({ block: 'center' }); } }
      if (it.focus) { window.scrollTo(0, 0); await wait(200); const f = (document.querySelectorAll('#app details').forEach(d => d.open = true), [...document.querySelectorAll('#app textarea')].find(x => x.getClientRects().length)); if (f) { window.scrollBy(0, f.getBoundingClientRect().bottom - innerHeight + 4); await wait(150); f.style.outline = '3px solid #257de0'; f.focus({ preventScroll: true }); } }   // 模擬 iPhone：捲到格子剛好在畫面最下面（被按鈕列擋住）
      if (it.n === 4) {   // 預覽：把藍底白字按鈕放到最上面，標出對比數字
        const m = document.querySelector('#app .mtabs'); const box = document.createElement('div');
        box.className = 'card'; box.style.cssText = 'margin: 12px 0';
        box.innerHTML = `<button type="button" class="btn primary" style="width:100%">儲存（藍底白字）</button><div style="margin-top:10px;font-size:14px;color:var(--text-2)">藍底白字對比 ${after ? '5.0' : '4.1'}・上方沒選到的分頁灰字 ${after ? '4.9' : '3.0'}（標準 4.5 以上）</div>`;
        if (m) m.after(box);
      }
      if (it.n === 3) {
        await wait(300);
        const sel = '.sbtns button, .cdbtn, .btn.sm, .calhead a.btn';
        document.querySelectorAll(sel).forEach(b => {
          const r = b.getBoundingClientRect(), hh = after ? Math.max(44, r.height) : r.height, top = r.top + scrollY + (r.height - hh) / 2;
          const o = document.createElement('div');
          o.style.cssText = `position:absolute;left:${r.left - (after ? 2 : 0)}px;top:${top}px;width:${r.width + (after ? 4 : 0)}px;height:${hh}px;border:2px dashed ${after ? '#22a04b' : '#e0383e'};border-radius:6px;pointer-events:none;z-index:50`;
          document.body.appendChild(o);
        });
      }
    })().catch(e => console.error('pv-sug', e));
    return;
  }

  /* ───── 外框：選項目，原本／修改後兩個畫面 ───── */
  document.title = '建議項目 原本／修改後';
  const st = document.createElement('style');
  st.textContent = `body.sugpv{background:#f2f2f7;margin:0}body.sugpv>*:not(#sug){display:none!important}
  #sug{font:15px/1.5 -apple-system,"PingFang TC",sans-serif;color:#1c1c1e;padding:calc(env(safe-area-inset-top) + 12px) 16px 40px;max-width:900px;margin:0 auto}
  #sug h1{font-size:20px;font-weight:500;margin:0 0 10px}
  #sug select{font:16px -apple-system,sans-serif;height:44px;border-radius:10px;border:1px solid #d1d1d6;padding:0 10px;background:#fff;width:100%;color:#1c1c1e}
  #sug .row{display:grid;grid-template-columns:minmax(0,1fr) 120px;gap:8px;margin-bottom:12px}
  #sug .desc{background:#fff;border:1px solid #e5e5ea;border-radius:14px;padding:12px 14px;margin-bottom:12px}
  #sug .desc p{margin:4px 0}#sug .desc b{font-weight:500}
  #sug .cmp{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:16px;align-items:start}
  #sug .col h2{font-size:15px;font-weight:500;margin:0 0 6px;display:flex;align-items:center;gap:8px}
  #sug .col h2 i{display:inline-block;width:10px;height:10px;border-radius:50%}
  #sug .frame{background:#fff;border:1px solid #d1d1d6;border-radius:14px;overflow:hidden;margin:0 auto}
  #sug iframe{border:0;display:block}
  #sug .tcard{background:#fff;border:1px solid #e5e5ea;border-radius:14px;padding:14px;min-height:80px}
  @media (prefers-color-scheme: dark){body.sugpv{background:#000}#sug{color:#f2f2f7}#sug select,#sug .desc,#sug .tcard{background:#1c1c1e;border-color:#38383a;color:#f2f2f7}#sug .frame{border-color:#38383a}}`;
  document.head.appendChild(st);
  document.body.classList.add('sugpv');
  const box = document.createElement('div'); box.id = 'sug'; document.body.appendChild(box);
  box.innerHTML = `<h1>等你決定的建議：原本／修改後</h1>
    <div class="row"><select id="sgi" aria-label="項目">${ITEMS.map(x => `<option value="${x.n}">${x.n}. ${x.t}</option>`).join('')}</select>
    <select id="sgt" aria-label="外觀"><option value="light">淺色</option><option value="dark">深色</option></select></div>
    <div class="desc" id="sgd"></div><div class="cmp" id="sgc"></div>`;
  const show = () => {
    const it = ITEMS.find(x => x.n === +$('#sgi').value), th = $('#sgt').value;
    $('#sgd').innerHTML = it.text ? `<p><b>${it.t}</b></p><p>這一項改的是資料或做法，畫面沒有差別，用文字對比。</p>`
      : `<p><b>${it.t}</b></p><p>原本：${it.why}</p><p>修改後：${it.fix}</p><p style="color:#8e8e93;font-size:13px">兩個畫面都是實際的 App（示範資料），寬 ${it.w}${it.h < 500 ? '，高度縮短＝模擬鍵盤跳出' : ''}。可以捲動、點按。</p>`;
    const col = (lab, color, inner) => `<div class="col"><h2><i style="background:${color}"></i>${lab}</h2>${inner}</div>`;
    $('#sgc').innerHTML = it.text
      ? col('原本', '#e0383e', `<div class="tcard">${it.text[0]}</div>`) + col('修改後', '#22a04b', `<div class="tcard">${it.text[1]}</div>`)
      : ['sugb', 'suga'].map((p, i) => col(i ? '修改後' : '原本', i ? '#22a04b' : '#e0383e',
          `<div class="frame" style="width:${it.w + 2}px;max-width:100%"><iframe src="demo.html?pv=${p}&it=${it.n}&th=${th}&_=${Date.now()}" style="width:${it.w}px;height:${it.h}px" title="${i ? '修改後' : '原本'}"></iframe></div>`)).join('');
    try { history.replaceState(history.state, '', `?pv=sug&it=${it.n}&th=${th}`); } catch (_) {}
  };
  const $ = s => document.querySelector(s);
  if (Q.get('it')) $('#sgi').value = Q.get('it');
  if (Q.get('th')) $('#sgt').value = Q.get('th');
  $('#sgi').onchange = show; $('#sgt').onchange = show; show();
})();
