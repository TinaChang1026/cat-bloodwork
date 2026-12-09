'use strict';
/* v577 預覽：卡片分類（只在 demo.html?pv=card 載入，正式 App 不載入）
   使用者：把全 app 的卡片分類（輸入、多筆、收合、左右滑、顯示），每一類看目前有哪些排版，選一個當範本。
   上面三個選單：分類｜目前的樣式｜出現在哪個畫面。選了就跳到那個畫面、用橘框標出那張卡片。 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const vis = e => e && e.getClientRects().length && e.getBoundingClientRect().height > 0;
  const q = s => () => [...document.querySelectorAll(s)].find(vis);
  const sheet = js => () => wait(300).then(js).then(() => wait(500));
  const openFold = (...ids) => () => { ids.forEach(id => { const f = document.querySelector(id); if (f && !f.classList.contains('open')) f.querySelector('.vfhd')?.click(); }); };
  const C = [
    { name: '① 輸入資料的卡片', styles: [
      ['A 名稱在上、格子在下', '名稱一行、格子在下一行，可以兩欄並排；卡片裡沒有分隔線。（看診「本次看診」你在 pv=fix 選了調整前，維持這樣）', [
        ['看診：本次看診', '#/event/v1/edit', q('#vbox .vmain')],
        ['編輯貓咪', '#/cat/c1/edit', q('#app form .card')],
        ['新增疫苗紀錄', '#/event/new?cat=c1&type=vaccine', q('#evmain')],
        ['新增文件', '#/doc/new?cat=c1', q('#docf')]]],
      ['B 名稱｜格子同一列（v579～v581 已改成這種的）', '名稱在左、格子在右同一列，每列 64 高、列之間細線；格子跟著卡片最長的名稱調整；面板是灰底＋白色卡片。', [
        ['編輯品項：名稱、單位', '#/supply/k1/edit', q('#app form > .card:not(.bcard):not(.lowpick)')],
        ['編輯品項：補貨提醒', '#/supply/k1/edit', q('.lowpick')],
        ['補貨面板', '#/supplies', () => [...document.querySelectorAll('.sheet .card')].find(vis), sheet(() => dbGet('supplies', 'k1').then(s => openRestock(s, () => {})))],
        ['使用面板', '#/supplies', () => [...document.querySelectorAll('.usesheet .card, .usesheet .uslist')].find(vis), sheet(() => dbGet('supplies', 'k1').then(s => openUseSheet(s, () => {})))],
        ['定期事項完成', '#/supplies?tab=care', () => [...document.querySelectorAll('.sheet.cd2 .card, .sheet.cd2')].find(vis), sheet(() => dbGet('supplies', 'c1x').then(s => openCareDone(s, () => {})))],
        ['提醒設定（v581 C）', '#/cat/c1/reminders', q('.remcard')]]]
    ] },
    { name: '② 可以新增好幾筆的卡片', styles: [
      ['A 第 N 筆＋刪除在上、每筆灰帶、最下面新增（G）', '每一筆最上面一行「第 N 筆（批）」和紅色刪除，筆和筆之間灰帶，最下面一列淺藍底整條「＋ 新增」。庫存分批 v579 起也是這種。', [
        ['看診：疾病史', '#/event/v1/edit', q('#vhf'), () => { openFold('#vhf')(); document.querySelector('#vhadd')?.click(); }],
        ['看診：收費', '#/event/v1/edit', q('#vbf'), () => { openFold('#vbf')(); document.querySelector('#badd')?.click(); }],
        ['新增報告：其他項目', '#/report/new?cat=c1&kind=blood', q('#excard .card'), () => wait(200).then(() => document.querySelector('[data-other=manual]')?.click()).then(() => wait(300)).then(() => document.querySelector('#exadd')?.click())],
        ['編輯品項：庫存分批', '#/supply/k1/edit', q('.bcard'), () => document.querySelector('#badd')?.click()]]],
      ['B 清單：一列一筆＋最下面新增（G）', '每一筆是一列（點進去看），列之間細線，最下面一列淺藍底整條「＋ 新增…」。', [
        ['看診：檢查報告', '#/event/v1/edit', q('#vimpc')],
        ['庫存標籤', '#/supplies/names', () => document.querySelector('#nmadd')?.closest('.setlist, .card, .olist')]]],
      ['C 標籤（膠囊）＋虛線新增', '每一筆是一個膠囊標籤，後面虛線框「＋ 新增」。', [
        ['編輯品項：標籤', '#/supply/k1/edit', () => document.querySelector('.tagbtn.add')?.closest('.card, .frow')]]]
    ] },
    { name: '③ 可以收合的卡片', vers: [['目前（A 沒有圖示、B 有圖示）', ''], ['統一：都不放圖示（疾病史、收費你說過不要圖示）', '.card.opt > summary .sumt > .ic, .card.opt > summary .sumt > svg { display: none !important; }']], styles: [
      ['A 整張卡收起：名稱｜摘要｜⌄', '收起來一列（名稱、右邊摘要「1 筆」「1,200 元」、⌄），打開後內容在同一張卡片裡。', [
        ['看診：疾病史、收費', '#/event/v1/edit', q('#vhf'), () => document.querySelectorAll('.vfold.open .vfhd').forEach(b => b.click())]]],
      ['B 圖示＋名稱｜摘要｜⌄，一項一張小卡', '每一項一張小卡，前面有圖示。', [
        ['編輯品項：其他設定', '#/supply/k1/edit', q('#optopen')]]],
      ['C 分類列：名稱（數量）｜⌄', '一個分類一張卡，名稱後面括號數量，打開是項目清單。', [
        ['設定 → 參考範圍', '#/settings/ranges', q('details.group')],
        ['新增報告：數值分類', '#/report/new?cat=c1&kind=blood', () => [...document.querySelectorAll('#app details')].find(e => vis(e) && /血球/.test(e.querySelector('summary')?.textContent || '')), () => wait(200).then(() => document.querySelector('[data-other=manual]')?.click())]]]
    ] },
    { name: '④ 可以左右滑的', styles: [
      ['A 可左右滑的建議標籤', '一排灰色小標籤，放不下可以左右滑，點了填進格子。', [
        ['新增文件：名稱建議', '#/doc/new?cat=c1', q('.chips.vreason')]]],
      ['B 左滑刪除的清單', '每一列往左滑出現刪除。', [
        ['紀錄（全部）', '#/rec', q('.card.listgrp')]]],
      ['C 上方分頁＋分段切換（v581 已定）', '紀錄頁最上面的主分頁是大字＋底線；其他一次選一個的一排按鈕都是灰底白滑塊（pv=seg X）。', [
        ['紀錄：全部｜日常｜醫療…', '#/rec', q('.mtabs')],
        ['分析：血檢｜體重、單項｜對照｜多項並列', '#/rec?sec=charts&cat=c1', q('.subtabs')],
        ['紀錄：篩選', '#/rec', q('.filters')]]]
    ] },
    { name: '⑤ 只顯示資料的卡片', vers: [['目前（圓角 14／16／18，有的有框線、有的沒有）', ''], ['統一：圓角 14、白底、細框線（黃底提醒保留黃色）', '.setlist, .catrow, .caregrp, .card.stat, .alertcard, .catlist > *, #page .card { border-radius: 14px !important; } .setlist, .catrow, .caregrp, .card.stat { border: 1px solid var(--line) !important; background: var(--surface) !important; }']], styles: [
      ['A 設定清單：圖示＋名稱＋小字＋›', '一列一項，前面淺藍方形圖示，後面 ›。', [
        ['設定', '#/settings', q('.setlist')]]],
      ['B 資訊卡：標題在卡片外（v579 改）', '灰色區塊標題在卡片外面，卡片裡只有內容（pv=fix 12）。', [
        ['檢查報告：備註、原始報告', '#/report/r1', () => { const h = [...document.querySelectorAll('.sethd, .flabel, h3, h2')].find(e => /備註|原始報告/.test(e.textContent) && vis(e)); return h && (h.closest('.card') || h.nextElementSibling); }]]],
      ['C 提醒小卡（黃底）', '黃色底，一行標題＋小字＋「查看 ›」。', [
        ['貓咪首頁', '#/', q('.alertcard')]]],
      ['D 定期事項卡', '圓角 18，左邊圖示、右邊剩下天數與進度條。', [
        ['提醒', '#/supplies?tab=care', q('.caregrp')]]],
      ['E 並排小卡', '兩張小卡左右並排（最新體重、異常項目）。', [
        ['貓咪總覽', '#/cat/c1', q('.card.stat')]]],
      ['F 貓咪卡片', '大頭照＋名字＋資料，一隻一張。', [
        ['貓咪首頁', '#/', q('.catlist')]]]
    ] }
  ];
  let ci = 0, si = 0, pi = 0;
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;display:grid;grid-template-columns:1fr 1fr 96px;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.9);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvbar #pvc{grid-column:1/-1}.pvbar #pvp{grid-column:2/4}.pvbar #pvv{grid-column:1/3}.pvbar #pvv:disabled{opacity:.6}
    .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 140px);z-index:100002;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.9);color:#fff;font-size:13px;line-height:1.45}.pvnote.min{width:auto;right:auto}.pvnote.min .pvtx{display:none}.pvnote i{font-style:normal;color:#8ab4ff;margin-left:6px}
    .pvnote b{color:#ffd60a;font-weight:500}
    .pvhl{position:relative;z-index:5;box-shadow:0 0 0 100vmax rgba(0,0,0,.45) !important}
    #app{padding-bottom:75vh !important;padding-top:var(--pvtop, 0px) !important}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvc" aria-label="分類">${C.map((c, i) => `<option value="${i}">${c.name}（${c.styles.length} 種）</option>`).join('')}</select><select id="pvs" aria-label="樣式"></select><select id="pvp" aria-label="畫面"></select><select id="pvv" aria-label="版本"></select><select id="pvt" aria-label="外觀"><option value="light">淺色</option><option value="dark">深色</option></select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const $t = bar.querySelector('#pvt');
  const sysDark = matchMedia('(prefers-color-scheme: dark)').matches;
  $t.value = curTheme() || (sysDark ? 'dark' : 'light');
  $t.onchange = () => { try { localStorage.setItem('catlab-theme', $t.value); } catch (e) {} window.applyTheme?.(); };
  const padTop = () => requestAnimationFrame(() => document.documentElement.style.setProperty('--pvtop', Math.max(0, note.getBoundingClientRect().bottom - 40) + 'px'));
  note.onclick = () => { note.classList.toggle('min'); padTop(); };
  const $c = bar.querySelector('#pvc'), $s = bar.querySelector('#pvs'), $p = bar.querySelector('#pvp'), $v = bar.querySelector('#pvv');
  const vcss = document.createElement('style'); document.head.append(vcss); let vi = 0;
  const vers = () => C[ci].vers || [['只有目前的樣子（這一類不用選）', '']];
  const applyV = () => { vcss.textContent = vers()[vi][1]; };
  const fill = () => { const c = C[ci], s = c.styles[si];
    $s.innerHTML = c.styles.map((x, i) => `<option value="${i}">${x[0]}</option>`).join('');
    $p.innerHTML = s[2].map((x, i) => `<option value="${i}">${x[0]}</option>`).join('');
    $v.innerHTML = vers().map((x, i) => `<option value="${i}">版本：${x[0]}</option>`).join('');
    $s.value = si; $p.value = pi; $v.value = vi; $v.disabled = !C[ci].vers; applyV(); };
  let seq = 0;
  const go = async () => { const my = ++seq, s = C[ci].styles[si], p = s[2][pi];
    window._formDirty = false; document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    note.innerHTML = `<b>${s[0]}</b><span class="pvtx">：${s[1]}<br>出現在：${s[2].map(x => x[0]).join('、')}</span><i>（點一下收起／展開）</i>`; padTop();
    if (location.hash !== p[1]) { location.hash = p[1]; await wait(900); } else { await route(); await wait(300); }
    if (my !== seq) return;
    if (p[3]) await p[3]();
    await wait(500); if (my !== seq) return;
    document.querySelectorAll('.pvhl').forEach(x => x.classList.remove('pvhl'));
    const t = p[2](); if (t) { t.classList.add('pvhl'); window.scrollTo(0, Math.max(0, t.getBoundingClientRect().top + scrollY - note.getBoundingClientRect().bottom - 12)); }
  };
  $c.onchange = () => { ci = +$c.value; si = 0; pi = 0; vi = 0; fill(); go(); };
  $v.onchange = () => { vi = +$v.value; applyV(); };
  $s.onchange = () => { si = +$s.value; pi = 0; fill(); go(); };
  $p.onchange = () => { pi = +$p.value; go(); };
  $c.value = ci; fill(); setTimeout(go, 1200);
})();
