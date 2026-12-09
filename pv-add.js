'use strict';
/* v573 預覽：全 app「新增」按鈕統一（只在 demo.html?pv=add 載入，正式 App 不載入）
   上面三個選單：情境｜畫面｜版本。每個情境各自選一個版本，切換畫面時保留。 */
(() => {
  const sh = js => () => new Promise(r => setTimeout(r, 300)).then(js);
  const open = sel => () => new Promise(r => setTimeout(r, 400)).then(() => { document.querySelectorAll(sel).forEach(x => x.click()); });
  // 每個「＋ 新增」字樣前面的＋換成圓形圖示用
  const PLUS = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2.4' stroke-linecap='round'%3E%3Cpath d='M12 6v12M6 12h12'/%3E%3C/svg%3E")`;
  const PLUSB = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%231b64be' stroke-width='1.8' stroke-linecap='round'%3E%3Cpath d='M12 5v14M5 12h14'/%3E%3C/svg%3E")`;
  const S1 = '.fab';
  const S2 = '.sethd .flbtn, .flabel .flbtn, .sethd.flact #badd';
  const S3 = '.vfadd, #scadd, #eadd, .rngadd, [data-x=addcat], [data-x=add].btn';
  const S4 = '#remadd, #nmadd, .vradd';
  const S5 = '.tagbtn.add, .addchip, .emnew, .symedadd';
  const C = [
    { k: 's1', name: '① 整頁的主要新增（不變）', sel: S1,
      pages: [['日常紀錄', '#/rec?sec=daily'], ['庫存', '#/supplies'], ['貓咪首頁', '#/'], ['文件', '#/rec?sec=docs'], ['體重', '#/rec?sec=weight&cat=c1']],
      opts: [
        ['目前', '藍色實心膠囊「＋ 新增日常紀錄」，浮在右下角，有陰影。目前每個列表頁都一樣。', ''],
        ['A 圓形＋', '只有一個藍色圓形「＋」（56），不寫字，比較不擋內容。新增什麼由頁面決定。', `${S1} { width: 56px; height: 56px; padding: 0 !important; font-size: 0 !important; display: grid; place-items: center; }
          ${S1}::before { content: ''; width: 28px; height: 28px; background: ${PLUS} center / contain no-repeat; }`],
        ['B 整列按鈕', '畫面最下面一整列藍色按鈕（像儲存列），字完整、最好按；但會一直佔一列。', `${S1} { left: 16px; right: 16px !important; border-radius: 12px !important; text-align: center; box-shadow: 0 2px 10px rgba(0,0,0,.12) !important; }`],
        ['C 淺藍膠囊', '形狀和目前一樣，但改成淺藍底藍字（像次要按鈕），比較不搶眼。', `${S1} { background: var(--icon-bg) !important; color: var(--accent-ink) !important; box-shadow: 0 4px 14px rgba(0,0,0,.14) !important; }`],
      ] },
    { k: 's2', name: '② 區塊標題右邊（已改成 A）', sel: S2,
      pages: [['新增報告（其他項目、繼續匯入）', '#/report/new?cat=c1&kind=blood', open('[data-other=manual]')], ['新增庫存（再加一批、記錄開封）', '#/supply/new']],
      opts: [
        ['目前', '灰色標題右邊一行藍色小字（14），例如「＋ 新增其他項目」「＋ 再加一批」。', ''],
        ['A 淺藍小膠囊', '藍字放進淺藍底膠囊（高 32），看得出是按鈕；標題列高度不變。', `${S2} { background: var(--icon-bg) !important; border-radius: 999px !important; padding: 0 12px !important; height: 32px; align-items: center; display: inline-flex !important; }`],
        ['B 藍色圓形＋', '小字前面加藍色圓形＋（20），文字 15，和 iOS「加入」一樣的感覺。', `${S2} { font-size: 15px !important; align-items: center; gap: 6px; display: inline-flex !important; }
          :is(${S2})::before { content: ''; width: 20px; height: 20px; border-radius: 50%; background: var(--accent) ${PLUS} center / 14px no-repeat; flex: none; }`, 1],
      ] },
    { k: 's3', name: '③ 卡片最下面一列（重新設計）', sel: S3,
      pages: [['看診：疾病史、收費', '#/event/v1/edit'], ['設定 → 參考範圍（新增項目）', '#/settings/ranges'], ['庫存類別（新增類別）', '#/supplies/cats'], ['症狀編輯（新增分類）', '#/rec?sec=daily', sh(() => openSymEditor(() => {}))]],
      opts: [
        ['目前', '兩種混在一起：疾病史、收費是「置中藍字一列」；參考範圍、類別、症狀分類是「淺藍整寬按鈕」。', ''],
        ['D 方形圖示＋藍字', '和 ④ 清單裡的新增一樣：卡片最下面一列，靠左淺藍方形＋圖示＋藍字，和上面每一列的名稱對齊。全 app 的「新增一筆」長得一樣。', `${S3} { display: flex !important; align-items: center; justify-content: flex-start !important; gap: 12px; width: 100% !important; min-height: 56px; padding: 0 16px !important; margin: 0 !important; border: 0 !important; border-top: 1px solid var(--line) !important; border-radius: 0 !important; background: none !important; color: var(--accent-ink) !important; font-size: 16px !important; font-weight: 400 !important; -webkit-text-stroke-width: 0 !important; box-shadow: none !important; }
          :is(${S3})::before { content: ''; width: 34px; height: 34px; border-radius: 9px; flex: none; background: var(--icon-bg) ${PLUSB} center / 20px no-repeat; }
          :is(${S3}) .ic { display: none; }
          .vfold .vfbody > .vfadd { margin: 0 -16px !important; width: calc(100% + 32px) !important; }
          #scadd, .symed [data-x=addcat] { background: var(--surface) !important; border: 1px solid var(--line) !important; border-radius: 14px !important; margin-top: 12px !important; }   /* 不在卡片裡的（類別、症狀分類）自己是一張卡片 */`, 1],
        ['E 淺藍小膠囊置中', '和 ② 區塊標題右邊一樣的淺藍小膠囊（高 36），放在卡片最下面置中，不佔整列。', `${S3} { display: flex !important; align-items: center; justify-content: center !important; width: fit-content !important; height: 36px; min-height: 0 !important; padding: 0 16px !important; margin: 10px auto 14px !important; border: 0 !important; border-radius: 999px !important; background: var(--icon-bg) !important; color: var(--accent-ink) !important; font-size: 15px !important; font-weight: 400 !important; -webkit-text-stroke-width: 0 !important; box-shadow: none !important; }`],
        ['F 虛線框整寬', '和 ⑤ 標籤裡的新增一樣的藍色虛線框，做成整寬（高 44），看起來像「一個空位，點了放進一筆」。', `${S3} { display: flex !important; align-items: center; justify-content: center !important; width: 100% !important; min-height: 44px; padding: 0 !important; margin: 10px 0 14px !important; border: 1.5px dashed var(--accent) !important; border-radius: 12px !important; background: none !important; color: var(--accent-ink) !important; font-size: 15px !important; font-weight: 400 !important; -webkit-text-stroke-width: 0 !important; box-shadow: none !important; }`],
        ['G 白底藍框按鈕', '整寬（高 44）白底、藍色細框、藍字，像一般次要按鈕但比淺藍底輕。', `${S3} { display: flex !important; align-items: center; justify-content: center !important; width: 100% !important; min-height: 44px; padding: 0 !important; margin: 10px 0 14px !important; border: 1px solid var(--accent) !important; border-radius: 12px !important; background: var(--surface) !important; color: var(--accent-ink) !important; font-size: 15px !important; font-weight: 400 !important; -webkit-text-stroke-width: 0 !important; box-shadow: none !important; }`],
      ] },
    { k: 's4', name: '④ 清單裡的一列（已改成 B）', sel: S4,
      pages: [['提醒設定（新增提醒）', '#/cat/c1/reminders'], ['看診（新增檢查報告）', '#/event/v1/edit'], ['庫存標籤（新增標籤）', '#/supplies/names']],
      opts: [
        ['目前', '三種寫法：新增提醒＝淺藍方形圖示＋黑字；新增標籤＝藍字沒圖示；新增檢查報告＝藍字＋小圖示。', ''],
        ['A 藍色圓形＋藍字', '全部一樣：前面藍色圓形＋，後面藍字，和清單其他列的文字對齊。', `${S4} { color: var(--accent) !important; }
          :is(${S4}) b { color: var(--accent) !important; font-weight: 400 !important; }
          :is(${S4}) .seti, :is(${S4}) > .ic:first-child { background: var(--accent) ${PLUS} center / 18px no-repeat !important; border-radius: 50% !important; width: 28px !important; height: 28px !important; }
          :is(${S4}) .seti svg, :is(${S4}) > .ic:first-child { color: transparent !important; stroke: transparent !important; }
          #nmadd .settx::before { content: ''; display: inline-block; vertical-align: middle; margin-right: 12px; width: 28px; height: 28px; border-radius: 50%; background: var(--accent) ${PLUS} center / 18px no-repeat; }
          #nmadd b { vertical-align: middle; }
          #nmadd .settx { display: flex !important; flex-direction: row !important; align-items: center; }`, 1],
        ['B 淺藍方形圖示＋藍字', '保留「新增提醒」的淺藍方形圖示，文字全部改藍字，三個一樣。', `:is(${S4}) b, ${S4} { color: var(--accent-ink) !important; }
          #nmadd .settx::before { content: '＋'; display: inline-grid; place-items: center; vertical-align: middle; margin-right: 12px; width: 34px; height: 34px; border-radius: 9px; background: var(--icon-bg); color: var(--accent-ink); flex: none; }
          #nmadd .settx { display: flex !important; flex-direction: row !important; align-items: center; }`, 1],
        ['C 置中藍字', '和 ③A 一樣：一列置中藍字「＋ 新增…」，不放圖示。', `${S4} { justify-content: center !important; color: var(--accent) !important; }
          :is(${S4}) .seti, :is(${S4}) > .ic, :is(${S4}) .ochev { display: none !important; }
          :is(${S4}) .settx { flex: none !important; }
          :is(${S4}) b { color: var(--accent) !important; font-weight: 400 !important; }
          #remadd b::before { content: '＋ '; }`],
      ] },
    { k: 's5', name: '⑤ 選項標籤裡的新增（已改成 A）', sel: S5,
      pages: [['新增庫存（標籤）', '#/supply/new'], null],
      opts: [
        ['目前', '藍字「＋ 新增」膠囊，沒有底色（有的有框、有的沒有）。', ''],
        ['A 虛線框膠囊', '藍字＋藍色虛線框，和旁邊已選的標籤分得出來。', `${S5} { border: 1.5px dashed var(--accent) !important; background: none !important; color: var(--accent-ink) !important; border-radius: 999px !important; }`],
        ['B 淺藍實心膠囊', '淺藍底藍字，看起來和一般選項標籤同一組。', `${S5} { border: 0 !important; background: var(--icon-bg) !important; color: var(--accent-ink) !important; border-radius: 999px !important; }`],
      ] },
  ];
  C[4].pages[1] = ['日常紀錄 症狀（編輯模式）', '#/rec?sec=daily', () => new Promise(r => setTimeout(r, 300)).then(() => openLogSheet({ catId: 'c1', type: 'symptom' })).then(() => new Promise(r => setTimeout(r, 400))).then(() => document.querySelector('.sheet .sheettune, .sheet .fptune')?.click())];
  const pick = {}; C.forEach(c => { pick[c.k] = 0; });
  let ci = 2, pi = 0;
  const st = document.createElement('style'), dyn = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.9);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvbar #pvc{grid-column:1/-1}
    .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 98px);z-index:100002;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.9);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvhl{outline:2.5px solid #ff9f0a !important;outline-offset:2px}`;
  document.head.append(st, dyn);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvc" aria-label="情境">${C.map((c, i) => `<option value="${i}">${c.name}</option>`).join('')}</select><select id="pvp" aria-label="畫面"></select><select id="pvv" aria-label="版本"></select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const $c = bar.querySelector('#pvc'), $p = bar.querySelector('#pvp'), $v = bar.querySelector('#pvv');
  const fill = () => { const c = C[ci];
    $p.innerHTML = c.pages.map((p, i) => `<option value="${i}">${p[0]}</option>`).join('');
    $v.innerHTML = c.opts.map((o, i) => `<option value="${i}">${o[0]}</option>`).join('');
    $p.value = pi; $v.value = pick[c.k]; };
  const strip = () => C.forEach(c => { const on = !!c.opts[pick[c.k]][3];
    document.querySelectorAll(c.sel).forEach(el => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t;
      while ((t = w.nextNode())) { if (!t.nodeValue.trim()) continue;
        if (on && /^\s*[＋+]\s*/.test(t.nodeValue)) { t._pv = t.nodeValue; t.nodeValue = t.nodeValue.replace(/^\s*[＋+]\s*/, ''); }
        else if (!on && t._pv) { t.nodeValue = t._pv; t._pv = null; }
        break; } }); });
  const css = () => { dyn.textContent = C.map(c => c.opts[pick[c.k]][2]).join('\n'); strip(); };
  const hl = () => { strip(); document.querySelectorAll('.pvhl').forEach(x => x.classList.remove('pvhl')); document.querySelectorAll(C[ci].sel).forEach(x => x.classList.add('pvhl'));
    const t = [...document.querySelectorAll(C[ci].sel)].reverse().find(x => x.offsetParent && x.getBoundingClientRect().height > 0 && !x.closest('[hidden]') && !/fab/.test(x.className)); t && t.scrollIntoView({ block: 'center' }); };
  let seq = 0;
  const go = async () => { const my = ++seq, c = C[ci], p = c.pages[pi];
    window._formDirty = false; document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    css(); note.textContent = c.opts[pick[c.k]][1];
    if (location.hash !== p[1]) { location.hash = p[1]; await new Promise(r => setTimeout(r, 900)); } else { await route(); }
    if (my !== seq) return;
    document.querySelectorAll('.vfold:not(.open) .vfhd').forEach(b => b.click());
    if (p[2]) await p[2]();
    document.querySelectorAll('button').forEach(b => { if (b.textContent.trim() === '新增項目' && !b.id) b.classList.add('rngadd'); });
    setTimeout(() => { if (my === seq) hl(); }, 500);
  };
  $c.onchange = () => { ci = +$c.value; pi = 0; fill(); go(); };
  $p.onchange = () => { pi = +$p.value; go(); };
  $v.onchange = () => { pick[C[ci].k] = +$v.value; css(); note.textContent = C[ci].opts[pick[C[ci].k]][1]; setTimeout(hl, 100); };
  $c.value = ci; fill(); setTimeout(go, 1200);
})();
