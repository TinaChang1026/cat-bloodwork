'use strict';
/* v580 預覽：全 app「新增」按鈕重新選（只在 demo.html?pv=add2 載入，正式 App 不載入）
   上面三個選單：情境｜畫面｜版本。每個情境各自記住選的版本，換畫面、換情境時保留。 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const sh = js => () => wait(300).then(js);
  const open = sel => () => wait(400).then(() => { document.querySelectorAll(sel).forEach(x => x.click()); });
  const PLUSW = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2.4' stroke-linecap='round'%3E%3Cpath d='M12 6v12M6 12h12'/%3E%3C/svg%3E")`;
  const PLUSB = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%231b64be' stroke-width='1.8' stroke-linecap='round'%3E%3Cpath d='M12 5v14M5 12h14'/%3E%3C/svg%3E")`;

  // ① 整頁的主要新增（右下角）
  const S1 = '.fab';
  // ② 區塊標題右邊
  const S2 = '.flbtn';
  // ③ 卡片最下面一列（新增一筆）
  const S3 = ':is(.cdadd, #scadd, [data-x=addcat], .rngadd, .symedadd, #eadd)';
  // ④ 清單裡的一列
  const S4 = ':is(#remadd, #nmadd, .vradd)';
  // ⑤ 選項標籤裡的新增
  const S5 = ':is(.tagbtn.add, .addchip, .emnew)';

  // ③④ 共用：一列的新增按鈕。先把原本的圖示、底色拿掉，再依版本畫
  const rowBase = S => `${S} { display: flex !important; align-items: center !important; gap: 12px; background: none !important; box-shadow: none !important; color: var(--accent-ink) !important; font-size: 16px !important; font-weight: 400 !important; -webkit-text-stroke-width: 0 !important; text-decoration: none !important; }
    ${S} .seti, ${S} > .ic:first-child, ${S} .ochev { display: none !important; }
    ${S} b, ${S} .settx, ${S} .settx b { color: var(--accent-ink) !important; font-weight: 400 !important; -webkit-text-stroke-width: 0 !important; font-size: 16px !important; }
    ${S} .settx { flex: none !important; display: block !important; }
    #scadd, [data-x=addcat] { background: var(--surface) !important; border: 1px solid var(--line) !important; border-radius: 14px !important; padding: 0 16px !important; min-height: 64px; width: 100% !important; box-sizing: border-box; margin-top: 12px !important; }`;
  const before = (S, css) => `${S}::before { content: ''; flex: none; ${css} }`;
  const rowVers = S => [
    ['目前', '現在的樣子。', ''],
    ['A 淺藍方形＋藍字（靠左）', '淺藍底方形（34，圓角 9）裡面一個藍色＋，後面藍字，和上面每一列的名稱對齊。', rowBase(S) + `${S} { justify-content: flex-start !important; }` + before(S, `width: 34px; height: 34px; border-radius: 9px; background: var(--icon-bg) ${PLUSB} center / 20px no-repeat;`), 1],
    ['B 藍色實心圓＋藍字（靠左）', '藍色實心小圓（28）白色＋，後面藍字。加號最明顯。', rowBase(S) + `${S} { justify-content: flex-start !important; }` + before(S, `width: 28px; height: 28px; border-radius: 50%; background: var(--accent) ${PLUSW} center / 18px no-repeat;`), 1],
    ['C 淺藍圓形＋藍字（靠左）', '和 B 一樣是圓形，但改成淺藍底藍色＋，比較柔和。', rowBase(S) + `${S} { justify-content: flex-start !important; }` + before(S, `width: 30px; height: 30px; border-radius: 50%; background: var(--icon-bg) ${PLUSB} center / 18px no-repeat;`), 1],
    ['D 只有藍字＋號（靠左）', '不放底色圖示，只有藍色「＋ 新增…」一行字，最安靜。', rowBase(S) + `${S} { justify-content: flex-start !important; }` + before(S, `width: 20px; height: 20px; background: ${PLUSB} center / 20px no-repeat;`), 1],
    ['E 藍字置中', '「＋ 新增…」一行藍字放在正中間。', rowBase(S) + `${S} { justify-content: center !important; gap: 6px; }` + before(S, `width: 18px; height: 18px; background: ${PLUSB} center / 18px no-repeat;`), 1],
    ['F 藍字在左、圓形＋在右', '字在左邊、藍色圓框＋在最右邊，和「›」進入下一頁的列一樣是右邊放符號。', rowBase(S) + `${S} { justify-content: space-between !important; } ${S}::after { content: ''; flex: none; width: 30px; height: 30px; border-radius: 50%; border: 1.5px solid var(--accent); box-sizing: border-box; background: ${PLUSB} center / 16px no-repeat; }`, 1],
    ['G 淺藍底整條按鈕', '一整條淺藍底（高 44、圓角 10），字置中。看起來最像按鈕、最好按。', rowBase(S) + `${S} { justify-content: center !important; gap: 6px; } ${S} b, ${S} .settx { display: flex !important; align-items: center; justify-content: center; flex: 1 !important; height: 44px; border-radius: 10px; background: var(--icon-bg); }
      ${S} b::before, ${S} .settx b::before { content: '＋ '; } ${S} .settx b { background: none; height: auto; flex: none !important; } ${S} .settx b::before { content: ''; } ${S} .settx::before { content: '＋'; margin-right: 6px; }
      ${S}:not(:has(b, .settx)) { background: var(--icon-bg) !important; border: 0 !important; border-radius: 10px !important; min-height: 44px !important; margin-top: 12px !important; justify-content: center !important; } ${S}:not(:has(b, .settx))::before { content: '＋'; margin-right: 6px; }`, 1],
    ['H 藍色虛線框整條', '一整條藍色虛線框（高 44），像「這裡空一格，點了放一筆進來」。', rowBase(S) + `${S} { justify-content: center !important; } ${S} b, ${S} .settx { display: flex !important; align-items: center; justify-content: center; flex: 1 !important; height: 44px; border-radius: 10px; border: 1.5px dashed var(--accent); box-sizing: border-box; }
      ${S} b::before { content: '＋ '; } ${S} .settx b { border: 0; height: auto; flex: none !important; } ${S} .settx b::before { content: ''; } ${S} .settx::before { content: '＋'; margin-right: 6px; }
      ${S}:not(:has(b, .settx)) { background: none !important; border: 1.5px dashed var(--accent) !important; border-radius: 10px !important; min-height: 44px !important; margin-top: 12px !important; justify-content: center !important; } ${S}:not(:has(b, .settx))::before { content: '＋'; margin-right: 6px; }`, 1],
    ['I 白底藍框整條', '一整條白底、藍色細框（高 44），像一般的次要按鈕。', rowBase(S) + `${S} { justify-content: center !important; } ${S} b, ${S} .settx { display: flex !important; align-items: center; justify-content: center; flex: 1 !important; height: 44px; border-radius: 10px; border: 1px solid var(--accent); background: var(--surface); box-sizing: border-box; }
      ${S} b::before { content: '＋ '; } ${S} .settx b { border: 0; height: auto; flex: none !important; } ${S} .settx b::before { content: ''; } ${S} .settx::before { content: '＋'; margin-right: 6px; }
      ${S}:not(:has(b, .settx)) { background: var(--surface) !important; border: 1px solid var(--accent) !important; border-radius: 10px !important; min-height: 44px !important; margin-top: 12px !important; justify-content: center !important; } ${S}:not(:has(b, .settx))::before { content: '＋'; margin-right: 6px; }`, 1],
  ];

  const C = [
    { k: 's1', name: '① 整頁的主要新增（右下角）', sel: S1,
      pages: [['日常紀錄', '#/rec?sec=daily'], ['庫存', '#/supplies'], ['貓咪首頁', '#/'], ['文件', '#/rec?sec=docs'], ['體重', '#/rec?sec=weight&cat=c1']],
      opts: [
        ['目前', '藍色實心膠囊「＋ 新增日常紀錄」，浮在右下角，有陰影。', ''],
        ['A 藍色圓形＋', '只有一個藍色圓形（56）白色＋，不寫字，最不擋內容。', `${S1} { width: 56px; height: 56px; padding: 0 !important; font-size: 0 !important; display: grid !important; place-items: center; border-radius: 50% !important; } ${S1}::before { content: ''; width: 26px; height: 26px; background: ${PLUSW} center / contain no-repeat; }`],
        ['B 小一號膠囊', '形狀不變，高 44、字 15，比較不搶眼。', `${S1} { height: 44px !important; min-height: 0 !important; padding: 0 18px !important; font-size: 15px !important; display: inline-flex !important; align-items: center; }`],
        ['C 淺藍膠囊', '淺藍底藍字，有陰影浮起來，像次要按鈕。', `${S1} { background: var(--icon-bg) !important; color: var(--accent-ink) !important; box-shadow: 0 4px 14px rgba(0,0,0,.14) !important; }`],
        ['D 白底藍字膠囊', '白底、藍字、陰影，和白色卡片同一組顏色。', `${S1} { background: var(--surface) !important; color: var(--accent-ink) !important; box-shadow: 0 4px 16px rgba(0,0,0,.16) !important; }`],
        ['E 藍色圓角方形＋', '藍色圓角方形（56，圓角 16）白色＋，不寫字。', `${S1} { width: 56px; height: 56px; padding: 0 !important; font-size: 0 !important; display: grid !important; place-items: center; border-radius: 16px !important; } ${S1}::before { content: ''; width: 26px; height: 26px; background: ${PLUSW} center / contain no-repeat; }`],
        ['F 最下面整列', '畫面最下面一整列藍色按鈕（圓角 12），字完整、最好按，但一直佔一列。', `${S1} { left: 16px !important; right: 16px !important; border-radius: 12px !important; text-align: center; justify-content: center; display: flex !important; align-items: center; }`],
      ] },
    { k: 's2', name: '② 區塊標題右邊', sel: S2,
      pages: [['編輯檢查報告（新增其他項目）', '#/rec?sec=reports&cat=c1&view=paged&i=0&edit=1']],
      opts: [
        ['目前', '淺藍小膠囊（高 32）藍字。注意：這頁的「其他項目」還是舊的寫法（新增在標題右邊），新增報告那頁已經改成卡片最下面（③）。', ''],
        ['A 只有藍字', '不放底色，一行藍色小字「＋ 繼續匯入」（14）。', `${S2} { background: none !important; padding: 0 !important; height: auto !important; }`],
        ['B 藍色實心圓＋藍字', '藍色實心小圓（22）白色＋，後面藍字。', `${S2} { background: none !important; padding: 0 !important; gap: 6px; display: inline-flex !important; align-items: center; } ${S2}::before { content: ''; width: 22px; height: 22px; border-radius: 50%; background: var(--accent) ${PLUSW} center / 14px no-repeat; flex: none; }`, 1],
        ['C 白底藍框膠囊', '白底、藍色細框膠囊（高 32）。', `${S2} { background: var(--surface) !important; border: 1px solid var(--accent) !important; }`],
        ['D 虛線框膠囊', '藍色虛線框膠囊（高 32），和標籤裡的新增一樣。', `${S2} { background: none !important; border: 1.5px dashed var(--accent) !important; }`],
        ['E 藍色實心膠囊', '藍底白字小膠囊（高 32），最明顯。', `${S2} { background: var(--accent) !important; color: #fff !important; }`],
      ] },
    { k: 's3', name: '③ 卡片最下面一列（新增一筆）', sel: S3,
      pages: [['看診：疾病史、收費', '#/event/v1/edit'], ['編輯品項：再加一批、記錄開封', '#/supply/k1/edit', sh(() => { const d = document.querySelector('#optopen'); if (d) d.open = true; })],
        ['新增報告：其他項目', '#/report/new?cat=c1&kind=blood', open('[data-other=manual]')], ['編輯檢查報告（新增項目）', '#/rec?sec=reports&cat=c1&view=paged&i=0&edit=1'], ['設定 → 參考範圍（新增項目）', '#/settings/ranges'], ['庫存類別（新增類別）', '#/supplies/cats'], ['症狀編輯（新增分類）', '#/rec?sec=daily', sh(() => openSymEditor(() => {}))]],
      opts: rowVers(S3) },
    { k: 's4', name: '④ 清單裡的一列', sel: S4,
      pages: [['提醒設定（新增提醒）', '#/cat/c1/reminders'], ['看診（新增檢查報告）', '#/event/v1/edit'], ['庫存標籤（新增標籤）', '#/supplies/names']],
      opts: rowVers(S4) },
    { k: 's5', name: '⑤ 選項標籤裡的新增', sel: S5,
      pages: [['新增庫存（標籤）', '#/supply/new'], ['日常紀錄 症狀（編輯模式）', '#/rec?sec=daily', () => wait(300).then(() => openLogSheet({ catId: 'c1', type: 'symptom' })).then(() => wait(400)).then(() => document.querySelector('.sheet .sheettune, .sheet .fptune')?.click())]],
      opts: [
        ['目前', '藍色虛線框膠囊、藍字。', ''],
        ['A 淺藍實心膠囊', '淺藍底藍字，和其他標籤同一組。', `${S5} { border: 0 !important; background: var(--icon-bg) !important; color: var(--accent-ink) !important; }`],
        ['B 白底藍框膠囊', '白底、藍色實線細框。', `${S5} { border: 1px solid var(--accent) !important; background: var(--surface) !important; color: var(--accent-ink) !important; }`],
        ['C 只有圓形＋', '一個藍色虛線圓形＋（高度和標籤一樣），不寫字，最省位置。', `${S5} { font-size: 0 !important; width: 36px !important; min-width: 36px !important; padding: 0 !important; border: 1.5px dashed var(--accent) !important; border-radius: 50% !important; background: ${PLUSB} center / 18px no-repeat !important; } ${S5} * { display: none !important; }`],
        ['D 藍色實心膠囊', '藍底白字，最明顯（但和「已選」的標籤顏色接近）。', `${S5} { border: 0 !important; background: var(--accent) !important; color: #fff !important; }`],
        ['E 只有藍字', '沒有框也沒有底色，只有藍字「＋ 新增」。', `${S5} { border: 0 !important; background: none !important; color: var(--accent-ink) !important; }`],
      ] },
  ];

  const pick = {}; C.forEach(c => { pick[c.k] = 0; });
  let ci = 2, pi = 0;
  const st = document.createElement('style'), dyn = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.9);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvbar #pvc{grid-column:1/-1}
    .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 98px);z-index:100002;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.9);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvsum{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 8px);z-index:100002;padding:6px 12px;border-radius:12px;background:rgba(30,30,32,.9);color:#fff;font-size:12px;line-height:1.45;pointer-events:none}
    .pvhl{outline:2.5px solid #ff9f0a !important;outline-offset:2px}`;
  document.head.append(st, dyn);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvc" aria-label="情境">${C.map((c, i) => `<option value="${i}">${c.name}</option>`).join('')}</select><select id="pvp" aria-label="畫面"></select><select id="pvv" aria-label="版本"></select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const sum = document.createElement('div'); sum.className = 'pvsum'; document.body.append(sum);
  const $c = bar.querySelector('#pvc'), $p = bar.querySelector('#pvp'), $v = bar.querySelector('#pvv');
  const showSum = () => { sum.textContent = '目前選：' + C.map(c => c.name.slice(0, 1) + ' ' + c.opts[pick[c.k]][0].split(' ')[0]).join('　'); };
  const fill = () => { const c = C[ci];
    $p.innerHTML = c.pages.map((p, i) => `<option value="${i}">${p[0]}</option>`).join('');
    $v.innerHTML = c.opts.map((o, i) => `<option value="${i}">${o[0]}</option>`).join('');
    $p.value = pi; $v.value = pick[c.k]; };
  // 版本自己畫＋的，把文字前面的「＋」拿掉（換回沒有自己畫＋的版本時放回去）
  const strip = () => C.forEach(c => { const on = !!c.opts[pick[c.k]][3];
    document.querySelectorAll(c.sel).forEach(el => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t;
      while ((t = w.nextNode())) { if (!t.nodeValue.trim()) continue;
        if (on && /^\s*[＋+]\s*/.test(t.nodeValue)) { t._pv = t.nodeValue; t.nodeValue = t.nodeValue.replace(/^\s*[＋+]\s*/, ''); }
        else if (!on && t._pv) { t.nodeValue = t._pv; t._pv = null; }
        break; } }); });
  const css = () => { dyn.textContent = C.map(c => c.opts[pick[c.k]][2]).join('\n'); strip(); showSum(); };
  const hl = () => { strip(); document.querySelectorAll('.pvhl').forEach(x => x.classList.remove('pvhl')); document.querySelectorAll(C[ci].sel).forEach(x => x.classList.add('pvhl'));
    const t = [...document.querySelectorAll(C[ci].sel)].reverse().find(x => x.offsetParent && x.getBoundingClientRect().height > 0 && !x.closest('[hidden]') && !/fab/.test(x.className)); t && t.scrollIntoView({ block: 'center' }); };
  let seq = 0;
  const go = async () => { const my = ++seq, c = C[ci], p = c.pages[pi];
    window._formDirty = false; document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    css(); note.textContent = c.opts[pick[c.k]][1];
    if (location.hash !== p[1]) { location.hash = p[1]; await wait(900); } else { await route(); }
    if (my !== seq) return;
    document.querySelectorAll('.vfold:not(.open) .vfhd').forEach(b => b.click());
    if (p[2]) await p[2]();
    document.querySelectorAll('button').forEach(b => { if (/^\s*[＋+]?\s*新增項目\s*$/.test(b.textContent) && !b.id && !b.classList.contains('symedadd')) b.classList.add('rngadd'); });
    setTimeout(() => { if (my === seq) hl(); }, 500);
  };
  $c.onchange = () => { ci = +$c.value; pi = 0; fill(); go(); };
  $p.onchange = () => { pi = +$p.value; go(); };
  $v.onchange = () => { pick[C[ci].k] = +$v.value; css(); note.textContent = C[ci].opts[pick[C[ci].k]][1]; setTimeout(hl, 100); };
  $c.value = ci; fill(); setTimeout(go, 1200);
})();
