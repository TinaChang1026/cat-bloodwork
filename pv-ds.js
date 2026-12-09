'use strict';
/* 預覽：統一設計版本比較（只在 demo.html?pv=ds 載入，正式 App 不載入）
   上方三個下拉：畫面｜版本（原本、A、B、C、D）｜外觀（淺色／深色）。選了就跳到那個畫面並套用那個版本。
   網址可以直接帶：preview.html?pv=ds&v=B&p=cat（v＝0／A／B／C／D，p＝下面 PAGES 的 key）。
   每個版本只是一組蓋在原本樣式上的 CSS（html.dsA …），不改任何 app 程式；版本定案後再正式改 style.css。
   統一的範圍（依樣式總表 pv=sg 的分類）：卡片、主要／次要／小按鈕、膠囊選項、分頁切換、區塊標題、徽章、主色對比。 */
(() => {
  const PAGES = {
    home: ['貓咪首頁', '#/'],
    cat: ['貓咪總覽（摩卡）', '#/cat/c1'],
    rec: ['紀錄（全部）', '#/rec'],
    daily: ['紀錄 → 日常', '#/rec?sec=daily'],
    rep: ['檢查報告詳情', '#/report/r1'],
    visit: ['看診紀錄詳情', '#/event/v1'],
    stock: ['庫存', '#/supplies'],
    care: ['提醒', '#/supplies?tab=care'],
    cal: ['日曆', '#/cal'],
    set: ['設定', '#/settings'],
    backup: ['設定 → 自動備份', '#/settings/backup'],
    newrep: ['新增檢查報告', '#/report/new?cat=c1&kind=blood'],
    newvisit: ['新增看診紀錄', '#/event/new?cat=c1&type=visit'],
    sup: ['編輯品項', '#/supply/k1/edit'],
    s_diet: ['面板：日常紀錄（飲食）', '#/rec?sec=daily', () => openLogSheet({ catId: 'c1', type: 'diet' })],
    s_sym: ['面板：日常紀錄（症狀）', '#/rec?sec=daily', () => openLogSheet({ catId: 'c1', type: 'symptom' })],
    s_rs: ['面板：補貨', '#/supplies', () => dbGet('supplies', 'k1').then(s => openRestock(s, () => {}))],
    s_care: ['面板：定期事項完成', '#/supplies?tab=care', () => dbGet('supplies', 'c1x').then(s => openCareDone(s, () => {}))],
    s_w: ['面板：體重', '#/cat/c1', () => openWeightSheet('c1')],
  };
  const VERS = {
    0: ['原本', '目前 v572 的樣子：卡片 19 種、按鈕 42 種、分頁 9 種、標題 9 種。'],
    A: ['A 蘋果清單', '像 iPhone 設定：底色淺灰、卡片無外框、圓角 12；按鈕一律 50 高、圓角 12；小按鈕 36；選項是灰底膠囊 36；所有切換都是灰底分段；區塊標題 13 字灰色、在卡片外。主色加深到對比 4.5 以上。'],
    B: ['B 柔和圓角', '底色暖米色、卡片無外框、圓角 20、明顯陰影；按鈕全部膠囊形 48 高；小按鈕 36；選項膠囊 36、選取時藍底白字；切換是膠囊按鈕；區塊標題 17 字粗體深色。'],
    C: ['C 清爽線框', '底色純白、卡片細外框、圓角 8、無陰影；按鈕 44 高、圓角 10；次要按鈕是藍色外框；選項是外框膠囊 36；所有切換都是底線式；區塊標題 13 字藍色粗體。'],
    D: ['D 大字好按', '整個畫面放大約 8%（字和按鈕一起變大），放大後可點的東西都在 44 以上：按鈕約 54、小按鈕與選項約 45；卡片外框、圓角 16；區塊標題 18 字粗體；說明小字顏色加深。'],
  };
  // ---------- 各版本的 CSS ----------
  const CARD = ['.card', '.catrow', '.cedit', '.olist', '.bkstat', '.setlist', '.ipane', '.cathead', '.alertcard', '.tday', '.optlist', '.fpcard', '.bcard'];
  const BTN = ['.btn:not(.sm)', '.addcat'];
  const SM = ['.btn.sm', '.cdbtn', '.tagbtn', '.stockrow .rs', 'button.rs'];
  const CHIP = ['.chipbtn', '.chips > button', '.chips > label', '.cchip', '.whochips > *', '.specchips > *', '.chipradio'];
  const TABS = ['.seg', '.tabs', '.unitseg', '.wunits', '.symtabs'];
  const HEAD = ['.logdate', '.mdsep', '.cehd', '.sethd', '.sec', '#app h3', '.grphead'];
  const sel = (v, list, suf = '') => list.map(s => `html.ds${v} ${s}${suf}`).join(', ');
  const PRI = ['.btn.primary', '.fab', '.cdbtn.due', '.chipbtn.on'];
  const css = (v, o) => `
    ${sel(v, CARD)} { border-radius: ${o.r}px !important; border: ${o.bd} !important; box-shadow: ${o.sh} !important; }
    ${sel(v, BTN)} { min-height: ${o.bh}px !important; padding-top: 0 !important; padding-bottom: 0 !important; border-radius: ${o.br} !important; font-size: ${o.bf}px !important; font-weight: 500 !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; box-sizing: border-box !important; }
    ${sel(v, ['.btn.block', '.addcat'])} { display: flex !important; }
    ${sel(v, SM)} { min-height: ${o.sm}px !important; height: auto !important; padding: 0 ${o.smp}px !important; border-radius: ${o.br} !important; font-size: ${o.smf}px !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; box-sizing: border-box !important; }
    ${sel(v, PRI)} { background: var(--ds-pri) !important; color: #fff !important; }
    ${sel(v, ['.btn.tint'])} { ${o.tint} }
    ${sel(v, CHIP)} { min-height: ${o.ch}px !important; height: auto !important; box-sizing: border-box !important; display: inline-flex !important; align-items: center !important; border-radius: ${o.cr} !important; font-size: ${o.cf}px !important; ${o.chip} }
    ${sel(v, ['.chipbtn.on', '.chips > .on', '.chips > label:has(input:checked)', '.cchip.on', '.whochips > .on', '.specchips > .on'])} { ${o.chipOn} }
    ${o.tabs}
    ${sel(v, HEAD)} { font-size: ${o.hf}px !important; font-weight: ${o.hw} !important; color: ${o.hc} !important; letter-spacing: ${o.hl || 0} !important; }
    ${sel(v, ['.badge'])} { border-radius: ${o.bgr} !important; }
    ${o.extra || ''}`;
  const segTabs = v => `
    ${sel(v, TABS)} { background: var(--ds-track) !important; border-radius: 12px !important; padding: 3px !important; border: 0 !important; box-shadow: none !important; gap: 2px !important; }
    ${sel(v, TABS, ' > a')}, ${sel(v, TABS, ' > button')} { min-height: 36px !important; border-radius: 9px !important; border: 0 !important; display: flex !important; align-items: center !important; justify-content: center !important; background: transparent !important; color: var(--text) !important; font-weight: 400 !important; box-shadow: none !important; }
    ${sel(v, TABS, ' > .on')} { background: var(--surface) !important; font-weight: 500 !important; box-shadow: 0 1px 3px rgba(0,0,0,.12) !important; }`;
  const pillTabs = v => `
    ${sel(v, TABS)} { background: transparent !important; padding: 0 !important; border: 0 !important; box-shadow: none !important; gap: 8px !important; }
    ${sel(v, TABS, ' > a')}, ${sel(v, TABS, ' > button')} { min-height: 40px !important; border-radius: 999px !important; border: 0 !important; display: flex !important; align-items: center !important; justify-content: center !important; background: var(--ds-track) !important; color: var(--text) !important; font-weight: 400 !important; box-shadow: none !important; }
    ${sel(v, TABS, ' > .on')} { background: var(--ds-pri) !important; color: #fff !important; font-weight: 500 !important; }`;
  const lineTabs = v => `
    ${sel(v, TABS)} { background: transparent !important; padding: 0 !important; border: 0 !important; border-bottom: 1px solid var(--line) !important; border-radius: 0 !important; box-shadow: none !important; gap: 0 !important; }
    ${sel(v, TABS, ' > a')}, ${sel(v, TABS, ' > button')} { min-height: 44px !important; border-radius: 0 !important; border: 0 !important; border-bottom: 3px solid transparent !important; margin-bottom: -1px !important; display: flex !important; align-items: center !important; justify-content: center !important; background: transparent !important; color: var(--text-2) !important; font-weight: 400 !important; box-shadow: none !important; }
    ${sel(v, TABS, ' > .on')} { border-bottom-color: var(--ds-pri) !important; color: var(--accent-ink) !important; font-weight: 500 !important; }`;
  const bigSeg = v => segTabs(v).replace(/min-height: 36px/g, 'min-height: 42px');
  const STYLE = `
    html { --ds-pri: #1f6bc9; --ds-track: rgba(118,118,128,.12); }
    @media (prefers-color-scheme: dark) { html { --ds-pri: #2a6fc0; --ds-track: rgba(118,118,128,.24); } }
    html[data-theme=dark] { --ds-pri: #2a6fc0; --ds-track: rgba(118,118,128,.24); }
    html[data-theme=light] { --ds-pri: #1f6bc9; --ds-track: rgba(118,118,128,.12); }
    @media (prefers-color-scheme: light) { html.dsA:not([data-theme=dark]) { --bg: #f2f2f7; } html.dsB:not([data-theme=dark]) { --bg: #f4f1ec; } html.dsC:not([data-theme=dark]) { --bg: #ffffff; } }
    html.dsA[data-theme=light] { --bg: #f2f2f7; } html.dsB[data-theme=light] { --bg: #f4f1ec; } html.dsC[data-theme=light] { --bg: #ffffff; }
    ${css('A', { r: 12, bd: '0', sh: 'none', bh: 50, br: '12px', bf: 17, sm: 36, smp: 14, smf: 15, ch: 36, cr: '999px', cf: 14,
      chip: 'background: var(--ds-track) !important; border: 0 !important; color: var(--text) !important;', chipOn: 'background: var(--ds-pri) !important; color: #fff !important;',
      tint: 'background: var(--icon-bg) !important; color: var(--accent-ink) !important; border: 0 !important;',
      tabs: segTabs('A'), hf: 13, hw: 400, hc: 'var(--text-2)', hl: '.02em', bgr: '6px' })}
    ${css('B', { r: 20, bd: '0', sh: '0 1px 2px rgba(0,0,0,.05), 0 6px 18px rgba(0,0,0,.08)', bh: 48, br: '999px', bf: 16, sm: 36, smp: 16, smf: 14, ch: 36, cr: '999px', cf: 14,
      chip: 'background: var(--surface) !important; border: 0 !important; color: var(--text) !important; box-shadow: 0 1px 3px rgba(0,0,0,.08) !important;', chipOn: 'background: var(--ds-pri) !important; color: #fff !important;',
      tint: 'background: var(--icon-bg) !important; color: var(--accent-ink) !important; border: 0 !important;',
      tabs: pillTabs('B'), hf: 17, hw: 600, hc: 'var(--text)', bgr: '999px',
      extra: `html.dsB .logdate, html.dsB .sethd { margin-top: 22px !important; }` })}
    ${css('C', { r: 8, bd: '1px solid var(--line)', sh: 'none', bh: 44, br: '10px', bf: 16, sm: 36, smp: 12, smf: 14, ch: 36, cr: '999px', cf: 14,
      chip: 'background: transparent !important; border: 1px solid var(--line) !important; color: var(--text) !important;', chipOn: 'background: var(--icon-bg) !important; border-color: var(--ds-pri) !important; color: var(--accent-ink) !important;',
      tint: 'background: transparent !important; color: var(--accent-ink) !important; border: 1px solid var(--accent-ink) !important;',
      tabs: lineTabs('C'), hf: 13, hw: 600, hc: 'var(--accent-ink)', hl: '.04em', bgr: '4px',
      extra: `html.dsC .btn:not(.primary):not(.tint):not(.danger) { background: transparent !important; border: 1px solid var(--line) !important; }` })}
    ${css('D', { r: 16, bd: '1px solid var(--line)', sh: 'none', bh: 50, br: '14px', bf: 17, sm: 42, smp: 16, smf: 15, ch: 42, cr: '999px', cf: 15,
      chip: 'background: var(--ds-track) !important; border: 0 !important; color: var(--text) !important;', chipOn: 'background: var(--ds-pri) !important; color: #fff !important;',
      tint: 'background: var(--icon-bg) !important; color: var(--accent-ink) !important; border: 0 !important;',
      tabs: bigSeg('D'), hf: 18, hw: 600, hc: 'var(--text)', bgr: '999px',
      extra: `html.dsD #app, html.dsD .sheet-ov .sheet { zoom: 1.08; } html.dsD .muted, html.dsD small { color: var(--text) !important; opacity: .78; }
        html.dsD .gclr, html.dsD .linkbtn, html.dsD .flbtn { min-height: 44px !important; display: inline-flex !important; align-items: center !important; }` })}
    .pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;display:grid;grid-template-columns:1.5fr 1fr .8fr 32px 32px;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 6px;min-width:0;width:100%}
    .pvbar button{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:16px;font-weight:600;padding:0}
    .pvbar[hidden]{display:none}
    .pvmini{position:fixed;left:10px;bottom:calc(var(--safe-b, 0px) + 84px);z-index:100001;height:40px;padding:0 14px;border-radius:20px;border:0;background:rgba(30,30,32,.88);color:#fff;font-size:14px;font-weight:600}
    .pvmini[hidden]{display:none}
    .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 56px);z-index:100002;padding:9px 12px;border-radius:12px;background:rgba(30,30,32,.9);color:#fff;font-size:13px;line-height:1.5;transition:opacity .3s}
    .pvnote[hidden]{display:block;opacity:0;pointer-events:none}
    .pvnote b{display:block;font-size:14px;margin-bottom:2px}`;
  const st = document.createElement('style'); st.textContent = STYLE; document.head.append(st);

  // ---------- 上方控制列 ----------
  const q0 = new URLSearchParams(window.CATLAB_Q || '');
  let P = PAGES[q0.get('p')] ? q0.get('p') : 'cat', V = VERS[q0.get('v')] ? q0.get('v') : '0';
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvp" aria-label="畫面">${Object.entries(PAGES).map(([k, x]) => `<option value="${k}">${x[0]}</option>`).join('')}</select>
    <select id="pvv" aria-label="版本">${Object.entries(VERS).map(([k, x]) => `<option value="${k}">${x[0]}</option>`).join('')}</select>
    <select id="pvt" aria-label="外觀"><option value="">跟著手機</option><option value="light">淺色</option><option value="dark">深色</option></select>
    <button type="button" id="pvi" aria-label="版本說明">ⓘ</button><button type="button" id="pvx" aria-label="收起選單">✕</button>`;
  document.body.append(bar);
  // 選單會蓋住頁面最上面（面板的標題、返回），可以收起來，左下角留一顆小按鈕叫回來
  const mini = document.createElement('button'); mini.type = 'button'; mini.className = 'pvmini'; mini.hidden = true; document.body.append(mini);
  const note = document.createElement('div'); note.className = 'pvnote'; note.hidden = true; document.body.append(note);
  let ht;
  const showNote = () => { note.innerHTML = `<b>${VERS[V][0]}</b>${VERS[V][1]}`; note.hidden = false; clearTimeout(ht); ht = setTimeout(() => note.hidden = true, 5000); };
  note.onclick = () => note.hidden = true;
  bar.querySelector('#pvp').value = P; bar.querySelector('#pvv').value = V;
  bar.querySelector('#pvt').value = localStorage.getItem('catlab-theme') || '';

  let seq = 0;
  const apply = async (opts = {}) => {
    const my = ++seq;
    Object.keys(VERS).forEach(k => document.documentElement.classList.toggle('ds' + k, k === V && k !== '0'));
    const [, hash, open] = PAGES[P];
    if (opts.page) {
      document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
      if (location.hash !== hash) { location.hash = hash; await new Promise(r => setTimeout(r, 800)); } else await route();
      if (my !== seq) return;
      if (open) { await open(); }
      if (my !== seq) return;
      document.querySelector('.pvsc')?.scrollTo?.(0, 0); window.scrollTo(0, 0);
    }
    if (opts.note) showNote();
  };
  bar.querySelector('#pvp').onchange = e => { P = e.target.value; apply({ page: true }); };
  bar.querySelector('#pvv').onchange = e => { V = e.target.value; apply({ note: true }); };
  bar.querySelector('#pvt').onchange = e => { localStorage.setItem('catlab-theme', e.target.value); applyTheme(); };
  bar.querySelector('#pvx').onclick = () => { bar.hidden = true; note.hidden = true; mini.textContent = '版本：' + VERS[V][0] + '　▴'; mini.hidden = false; };
  mini.onclick = () => { bar.hidden = false; mini.hidden = true; };
  bar.querySelector('#pvi').onclick = () => note.hidden ? showNote() : (note.hidden = true);
  const wait = () => window._demoReady ? setTimeout(() => apply({ page: true, note: true }), 500) : setTimeout(wait, 300);
  wait();
})();
