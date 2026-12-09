'use strict';
/* v578 預覽：逐項排版調整（只在 demo.html?pv=fix 載入，正式 App 不載入）
   使用者 2026/12/9 傳 16 張截圖：「這些排版都還需要再調整，一個一個給我建議與調整後的排版，並放上調整前後的對比圖」。
   上面選「第幾項」，下面切「調整前｜調整後」；調整後是在真的畫面上套預覽用的樣式與搬動，看到的就是改完的樣子。 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const vis = e => e && e.getClientRects().length && e.getBoundingClientRect().height > 0;
  const q = s => () => [...document.querySelectorAll(s)].find(vis);
  const H = s => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild; };
  const openFold = (...ids) => ids.forEach(id => { const f = document.querySelector(id); if (f && !f.classList.contains('open')) f.querySelector('.vfhd')?.click(); });
  const addRow = (label, cls = '') => H(`<button type="button" class="fxadd addli ${cls}"><span class="seti">${ic('plus')}</span><b>${label}</b></button>`);
  const sheetOf = sel => document.querySelector(sel);
  const firstNoLine = card => { let first = true; [...card.children].forEach(c => { if (!vis(c)) return; c.style.borderTop = first ? '0' : ''; first = false; }); };

  const ITEMS = [
    { name: '1 補貨面板', route: '#/supplies', open: () => dbGet('supplies', 'k1').then(s => openRestock(s, () => {})), target: q('.sheet.rstock'),
      why: '列直接放在白色面板上，和其他頁面「灰底＋白色卡片」不一樣；數量和有效期限中間的線一直延伸到面板邊緣。',
      fix: '面板底色改灰，「數量」「有效期限」放進一張白色卡片（名稱｜格子 148｜小欄 72，列高 64），和編輯品項的卡片一模一樣。',
      after: () => { const f = sheetOf('.sheet.rstock'); f.classList.add('fxsh'); const rows = [...f.querySelectorAll(':scope > .frow')]; const c = H('<div class="card fxcard"></div>'); rows[0].before(c); rows.forEach(r => c.appendChild(r)); firstNoLine(c); } },
    { name: '2 使用面板', route: '#/supplies', open: () => dbGet('supplies', 'k1').then(s => openUseSheet(s, () => {})), target: q('.usesheet'),
      why: '面板是白色、裡面的卡片是灰色，和全 App「灰底＋白卡」相反；「這次是」字比其他區塊標題小。',
      fix: '面板底色改灰、兩張卡片改白色加細框，「這次是」改成和其他區塊標題一樣（14 字、卡片上方 22）。',
      after: () => sheetOf('.usesheet').classList.add('fxsh', 'fxuse') },
    { name: '3 定期事項完成面板', route: '#/supplies?tab=care', open: () => dbGet('supplies', 'c1x').then(s => openCareDone(s, () => {})), target: q('.sheet.cd2'),
      why: '日期、兩個膠囊下拉、備註三種排法混在一起：日期是名稱｜格子，膠囊沒有名稱、看不出是什麼，備註又是名稱在上。',
      fix: '全部放進一張白色卡片，一律「名稱｜格子」：日期、記到（貓咪）、扣除庫存、備註，每列 64、格子右邊對齊。',
      after: () => {
        const f = sheetOf('.sheet.cd2'); f.classList.add('fxsh');
        const c = H('<div class="card fxcard"></div>'), d = f.querySelector('.xrow.xdate'); d.before(c);
        const row = (name, ctl) => { const r = H(`<div class="frow fxrow"><span>${name}</span></div>`); r.appendChild(ctl); c.appendChild(r); };
        d.classList.add('frow'); c.appendChild(d);
        const nm = { cdrec: '記到', cduc: '扣除庫存' };
        f.querySelectorAll('.xpills select').forEach(s => { s.className = 'fxsel'; row(nm[s.id] || '', s); });
        f.querySelector('.xpills')?.remove();
        const n = f.querySelector('textarea[name=note]'); if (n) { n.closest('label').remove(); n.rows = 1; row('備註', n); }
        firstNoLine(c);
      } },
    { name: '4 看診：本次看診', route: '#/event/v1/edit', target: q('#vbox .vmain'),
      why: '名稱在上、格子在下，兩欄、三欄並排，每個格子寬度都不一樣；同一張表單下面的疾病史、收費卻是名稱｜格子同一列。',
      fix: '改成名稱｜格子同一列（格子 220，右邊對齊），每列 64、細線分隔；只有「說明」這種長文字保留名稱在上、格子全寬。',
      after: () => { document.body.classList.add('fx-vm'); const c = document.querySelector('#vbox .vmain'); const fs = [...c.querySelectorAll('.field')].filter(vis); fs.forEach((x, i) => x.style.borderTop = i ? '' : '0'); } },
    { name: '5 看診：下次回診', route: '#/event/v1/edit', target: q('#vbox .vsep'),
      why: '一個日期自己一張卡片，名稱在上、格子在下，格子很長、清除在外面，和疾病史、收費的列不一樣。',
      fix: '改成一列「下次回診｜日期 148｜清除 72」，和其他日期格同一個位置。',
      after: () => { document.body.classList.add('fx-vm'); const f = document.querySelector('#vbox .vsep .field'); if (f) f.style.borderTop = '0'; } },
    { name: '6 看診：疾病史、收費（收起來）', route: '#/event/v1/edit', setup: () => document.querySelectorAll('.vfold.open .vfhd').forEach(b => b.click()), target: q('#vhf'),
      why: '編輯品項的「其他設定」收合卡前面有圖示，看診的疾病史、收費沒有，兩種收合卡長得不一樣。',
      fix: '疾病史、收費前面也加淺藍圖示，和「開封效期、購買資訊、使用對象」同一種收合卡（③B）。',
      after: () => { [['#vhf', 'list'], ['#vbf', 'cart']].forEach(([id, i]) => { const l = document.querySelector(id + ' .vfl'); if (l && !l.querySelector('.ic')) l.insertAdjacentHTML('afterbegin', ic(i)); }); document.body.classList.add('fx-fi'); } },
    { name: '7 看診：疾病史（打開）', route: '#/event/v1/edit', setup: () => { openFold('#vhf'); document.querySelector('#vhadd')?.click(); }, target: q('#vhf'),
      why: '最下面「＋ 新增疾病史」是置中藍字，收費是靠左，其他清單的新增又是淺藍方形圖示＋藍字，三種寫法。',
      fix: '卡片最下面的新增一律「淺藍方形圖示＋藍字」靠左（③D，和清單裡的新增④一樣）；收合列加圖示。',
      after: () => { ITEMS[5].after(); const b = document.querySelector('#vhadd'); b.innerHTML = `<span class="seti">${ic('plus')}</span><b>新增疾病史</b>`; b.classList.add('addli', 'fxbot'); } },
    { name: '8 看診：收費（打開）', route: '#/event/v1/edit', setup: () => { openFold('#vbf'); document.querySelector('#badd')?.click(); }, target: q('#vbf'),
      why: '「＋ 新增明細」在收據照片下面，離明細很遠；按了新的一筆卻出現在照片上面。',
      fix: '順序改成：總共 → 明細（第 N 筆）→ ＋ 新增明細 → 灰帶 → 收據照片；新增按鈕和疾病史同一種（③D）。',
      after: () => { ITEMS[5].after(); const b = document.querySelector('#vbf #badd'), m = document.querySelector('#rmedia'); b.innerHTML = `<span class="seti">${ic('plus')}</span><b>新增明細</b>`; b.classList.add('addli', 'fxbot'); m.before(b); m.classList.add('fxmed'); } },
    { name: '9 新增報告：其他項目', route: '#/report/new?cat=c1&kind=blood', setup: () => wait(200).then(() => document.querySelector('[data-other=manual]')?.click()).then(() => wait(300)).then(() => document.querySelector('#exadd')?.click()), target: q('#exlist'),
      why: '「＋ 新增其他項目」在區塊標題右邊，疾病史、收費的新增在卡片最下面，同一種多筆卡片新增位置不一樣。',
      fix: '新增移到卡片最下面一列（③D），區塊標題右邊不放按鈕；和疾病史、收費、庫存分批、開封全部一樣。',
      after: () => { const a = document.querySelector('#exadd'), l = document.querySelector('#exlist'); a.style.display = 'none'; l.appendChild(addRow('新增其他項目', 'fxbot')); } },
    { name: '10 編輯品項：庫存分批', route: '#/supply/k1/edit', setup: () => document.querySelector('#badd')?.click(), target: q('.bcard'),
      why: '每一批最下面多一整列只放「刪除」（空了一列）；新增在區塊標題右邊，和疾病史不一樣。',
      fix: '每一批最上面一行「第 N 批｜刪除」（和疾病史同一種），拿掉只有刪除的那一列；「＋ 再加一批」移到合計上面一列（③D）。',
      after: () => {
        const c = document.querySelector('.bcard');
        c.querySelectorAll('.brow').forEach((b, i) => { b.querySelector('.bft').style.display = 'none'; b.prepend(H(`<div class="rent-hd fxhd"><small>第 ${i + 1} 批</small><button type="button" class="rent-del">刪除</button></div>`)); });
        document.querySelector('#badd').style.visibility = 'hidden';
        document.querySelector('#btotal').before(addRow('再加一批', 'fxbot fxband'));
      } },
    { name: '11 編輯品項：開封效期', route: '#/supply/k1/edit', setup: () => { const d = document.querySelector('#optopen'); if (d) d.open = true; }, target: q('#optopen'),
      why: '「第 1 包｜剩下 15 天｜刪除」這列比別的列高、字比較大，「剩下 15 天」沒有對齊下面的日期格；新增「記錄開封」放在收合列裡，和其他卡片不一樣。',
      fix: '「第 N 包」改成和疾病史一樣的小標題列（44 高、灰字），「剩下 N 天」放在格子那一欄置中、「刪除」放最右小欄；「＋ 記錄開封」移到卡片最下面（③D）。',
      after: () => {
        document.body.classList.add('fx-op');
        const d = document.querySelector('#optopen'), a = document.querySelector('#opadd');
        a.style.display = 'none'; d.appendChild(addRow('記錄開封', 'fxbot fxband'));
      } },
    { name: '12 報告詳情：備註、原始報告', route: '#/report/r1', target: () => [...document.querySelectorAll('#app .card')].find(c => vis(c) && (/^備註/.test(c.querySelector('h3')?.textContent || '') || /^備註/.test(c.previousElementSibling?.textContent || ''))),
      why: '標題寫在卡片裡（灰色小字），但同一頁上面的「血液檢查」、表單頁的區塊標題都在卡片外面。',
      fix: '「備註」「原始報告」移到卡片外面當區塊標題（14 字、卡片上方 22、標題到卡片 8），卡片裡只放內容。',
      after: () => { [...document.querySelectorAll('#app .card')].filter(c => vis(c)).forEach(c => { const h = c.querySelector(':scope > h3'); if (h && /^(備註|原始報告)/.test(h.textContent)) { c.before(H(`<div class="sethd">${esc(h.textContent)}</div>`)); h.remove(); } }); } },
    { name: '13 提醒設定', route: '#/cat/c1/reminders', target: q('.remlist'),
      why: '每一列「圖示＋名稱＋小字」下面再接一列格子和「停止」，三種不同的列（下拉、日期＋停止、編輯＋已完成）混在一起。',
      fix: '已經另外做了重新設計的預覽：pv=rem（A 原樣整理／B 清單＋點進去改／C 分組）。這一頁只是對照，請在 pv=rem 選。',
      after: () => {} }
  ];

  const css = document.createElement('style');
  css.textContent = `
    #fxbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:9999;background:#2b2b2f;color:#fff;border-radius:14px;padding:8px;box-shadow:0 4px 16px rgba(0,0,0,.25);font-size:13px}
    #fxbar select{width:100%;height:36px;border-radius:9px;border:0;padding:0 10px;font-size:14px;margin:0;background:#fff;color:#1b64bc}
    #fxbar .fxseg{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px}
    #fxbar .fxseg button{height:34px;border-radius:9px;border:0;background:#45454b;color:#fff;font:inherit;font-size:14px}
    #fxbar .fxseg button.on{background:#f5a623;color:#222;font-weight:500}
    #fxbar .fxn{margin-top:6px;line-height:1.45;max-height:30vh;overflow:auto}
    #fxbar .fxn b{color:#ffd166;font-weight:500}
    .fxhl{outline:3px solid #f5a623 !important;outline-offset:3px;border-radius:14px}
    /* 共用：面板灰底＋白卡 */
    .sheet.fxsh{background:var(--bg)}
    .sheet.fxsh .fxcard{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:0 16px;margin:8px 0 12px}
    .sheet.fxsh .fxcard > .frow{border-top:1px solid var(--line);min-height:44px;padding:10px 0;box-sizing:content-box}
    .sheet.fxsh .fxcard > .frow:first-child{border-top:0}
    .fxrow{display:grid !important;grid-template-columns:minmax(0,1fr) 220px;align-items:center;column-gap:8px}
    .fxrow > span:first-child{font-size:16px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .fxrow > input, .fxrow > select, .fxrow > textarea{width:100%;height:44px;min-height:44px;margin:0;box-sizing:border-box}
    .fxrow > textarea{resize:none;padding-top:10px}
    .fxrow > select.fxsel{display:block;position:static;opacity:1;appearance:auto}
    .usesheet.fxuse .uslist{background:var(--surface) !important;border:1px solid var(--line);border-radius:14px}
    .usesheet.fxuse .ushint{font-size:14px;color:var(--text-2);margin:22px 4px 8px}
    /* 4、5 看診：名稱｜格子 */
    body.fx-vm #vbox .vmain .vcd, body.fx-vm #vbox .vmain .vvit, body.fx-vm #vbox .vmain #vdochome, body.fx-vm #vbox .vmain #vrow2{display:block !important;margin:0 !important;padding:0 !important;border:0 !important}
    body.fx-vm #vbox .vmain{display:block !important}
    body.fx-vm #vbox .vmain, body.fx-vm #vbox .vsep{padding-top:0;padding-bottom:0}
    body.fx-vm #vbox .vmain .field, body.fx-vm #vbox .vsep .field{display:grid !important;grid-template-columns:minmax(0,1fr) 220px;align-items:center;column-gap:8px;margin:0 !important;padding:10px 0;border-top:1px solid var(--line);min-height:44px;box-sizing:content-box}
    body.fx-vm #vbox .vmain .field > span:first-child, body.fx-vm #vbox .vsep .field > span:first-child{font-size:16px;color:var(--text);margin:0;white-space:nowrap}
    body.fx-vm #vbox .vmain .field > :not(span:first-child), body.fx-vm #vbox .vsep .field > :not(span:first-child){width:100%;min-width:0;margin:0}
    body.fx-vm #vbox .vmain .field:has(textarea){display:block !important;padding-bottom:16px}
    body.fx-vm #vbox .vmain .field:has(textarea) > span:first-child{display:block;margin:0 0 8px}
    body.fx-vm #vbox .vsep .dcw{display:grid;grid-template-columns:148px 72px;width:220px}
    body.fx-vm #vbox .vsep .dcw > .sdw, body.fx-vm #vbox .vsep .dcw > input{width:100%}
    body.fx-vm #vbox .vsep .dcw > .gclr{width:72px;padding:0;margin:0;text-align:center;justify-content:center}
    /* 6 收合列圖示 */
    body.fx-fi .vfl{display:flex;align-items:center;gap:12px}
    body.fx-fi .vfl .ic{width:22px;height:22px;color:var(--accent-ink);flex:none}
    /* 7–11 卡片最下面的新增（③D） */
    .fxadd, .vfold .vfadd.fxbot{display:flex !important;align-items:center;justify-content:flex-start !important;gap:12px;width:calc(100% + 32px);margin:0 -16px;min-height:44px;padding:10px 16px !important;box-sizing:content-box;border:0;border-top:1px solid var(--line);background:none;font:inherit;font-size:16px;text-align:left;cursor:pointer}
    .fxadd{width:100%;margin:0;padding:10px 0 !important}
    .fxadd.fxband, #exlist .fxadd{margin:0 -16px;width:calc(100% + 32px);padding:10px 16px !important;border-top:6px solid var(--bg)}
    .vfold > .vfbody > .vfadd.fxbot{border-top:6px solid var(--bg)}
    .vfold > .vfbody > #vhist:empty + .vfadd.fxbot{border-top:0}
    #vbill > .vfadd.fxbot{margin:0 -16px !important;padding:10px 16px !important;width:calc(100% + 32px) !important;border-top:6px solid var(--bg) !important}
    #vbill .fxmed{border-top:6px solid var(--bg);margin:0 -16px;padding:12px 16px 16px}
    .bcard .fxhd{margin:0}
    .bcard .brow + .brow .fxhd{margin-top:0}
    /* 11 開封：第 N 包＝小標題列 */
    body.fx-op #optopen .oprow.ophd{min-height:44px !important;padding:0 !important;box-sizing:border-box}
    body.fx-op #optopen .ophd > span{font-weight:400;-webkit-text-stroke-width:0;font-size:14px;color:var(--text-2)}
    body.fx-op #optopen .ophd .oprv{font-size:14px}
    body.fx-op #optopen .ophd .opdel{height:44px}
  `;
  document.head.appendChild(css);

  let cur = 0, after = false, busy = false;
  try { const v = JSON.parse(localStorage.getItem('catlab-pvfix') || '{}'); cur = Math.min(ITEMS.length - 1, v.i || 0); } catch (e) {}
  const bar = document.createElement('div');
  bar.id = 'fxbar';
  bar.innerHTML = `<select id="fxsel">${ITEMS.map((it, i) => `<option value="${i}">${esc(it.name)}</option>`).join('')}</select>
    <div class="fxseg"><button type="button" data-a="0">調整前</button><button type="button" data-a="1">調整後</button></div><div class="fxn"></div>`;
  const show = async () => {
    if (busy) return; busy = true;
    try { localStorage.setItem('catlab-pvfix', JSON.stringify({ i: cur })); } catch (e) {}
    const it = ITEMS[cur];
    bar.querySelector('#fxsel').value = cur;
    bar.querySelectorAll('.fxseg button').forEach(b => b.classList.toggle('on', +b.dataset.a === +after));
    bar.querySelector('.fxn').innerHTML = after ? `<b>調整後：</b>${esc(it.fix)}` : `<b>問題：</b>${esc(it.why)}`;
    document.querySelectorAll('.sheet-ov').forEach(o => o.remove());
    document.body.classList.remove('fx-vm', 'fx-fi', 'fx-op');
    location.hash = it.route + (it.route.includes('?') ? '&' : '?') + 'fx=' + Date.now();
    await wait(1300);
    if (it.open) { await it.open(); await wait(700); }
    if (it.setup) { await it.setup(); await wait(500); }
    if (after) { try { await it.after(); } catch (e) { console.error(e); } await wait(200); }
    document.querySelectorAll('.fxhl').forEach(x => x.classList.remove('fxhl'));
    const t = it.target();
    if (t) {
      t.classList.add('fxhl');
      if (!t.closest('.sheet-ov')) { const top = t.getBoundingClientRect().top + scrollY - bar.getBoundingClientRect().bottom - 16; scrollTo(0, Math.max(0, top)); }
    }
    busy = false;
  };
  bar.querySelector('#fxsel').onchange = e => { cur = +e.target.value; after = false; show(); };
  bar.querySelectorAll('.fxseg button').forEach(b => b.onclick = () => { after = b.dataset.a === '1'; show(); });
  const start = () => { document.body.appendChild(bar); show(); };
  if (document.readyState === 'complete') setTimeout(start, 800); else addEventListener('load', () => setTimeout(start, 800));
  window._pvfix = { ITEMS, go: (i, a) => { cur = i; after = a; return show(); }, busy: () => busy };
})();
