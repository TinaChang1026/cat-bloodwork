'use strict';
/* v492 預覽：定期事項完成面板（換砂）重新設計（只在 demo.html?pv=cdone 載入，正式 app 不載入）。
   共同：拿掉「下次」、貓咪和用品分類兩個下拉放同一行（像庫存頁上方的「全部類別 ▾」「全部品牌 ▾」），
   這一類有庫存的品項全部列出來用勾選，勾了才扣；預設扣效期最短的那一批，可以改成別批。
   A1–A4（v494 使用者要求以 A 為基礎改效期寫法、試白色卡片）。A＝一列一個品項，勾了右邊出現 − N ＋，名稱下面「效期 2027/04/06 ▾」可以改批次。
   B＝勾了往下展開兩列：效期（下拉）、數量（− N ＋）。
   C＝每一批一列（品項當小標題），直接勾要扣哪一批。
   只改畫面，按儲存只會跳提示，不改資料。 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const VERS = [['0', '目前'], ['A', 'A（上次看的）'], ['A1', 'A1 灰底＋效期框'], ['A2', 'A2 白卡分開＋效期框'], ['A3', 'A3 白色大卡＋效期框'], ['A4', 'A4 白卡分開＋效期一般字'], ['B', 'B'], ['C', 'C']];
  const AV = v => /^A/.test(v);
  const NOTE = {
    A: 'A：一列一個品項，勾了下面出現「效期 ▾」和 − N ＋（效期點開可以改成別批）',
    B: 'B：勾了往下展開「效期」「數量」兩列',
    C: 'C：每一批一列，直接勾要扣哪一批（品項當小標題）',
    A1: 'A1：灰底清單；效期改成和 − N ＋ 一樣高的框（▾ 可以換批），框從勾選框左邊開始',
    A2: 'A2：面板底色淺灰，每個品項一張白色卡片；效期框',
    A3: 'A3：面板底色淺灰，一張白色大卡＋細分隔線（像庫存列表）；效期框',
    A4: 'A4：白卡分開；效期用一般大小的黑字＋灰色 ▾（沒有框、不是藍色），和勾選框左邊對齊',
  };
  let V = 'A';
  const st = document.createElement('style'); document.head.append(st);
  st.textContent = `
  .pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:99999;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center;
    padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 6px 24px rgba(0,0,0,.25);color:#fff;font-size:14px}
  .pvbar .vs{display:grid;grid-template-columns:repeat(4,52px);gap:4px}
  .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:15px;font-weight:500;padding:0 10px;min-width:0;width:100%}
  .pvbar.sel{grid-template-columns:auto minmax(0,1fr)}
  /* A1–A4：效期框（和加減格同高 44），框占 勾選＋名稱 兩欄 */
  .pvd .xr2.bx{grid-template-columns:minmax(0,1fr) 124px 28px;column-gap:8px;padding:0 0 12px;margin-top:-4px}
  .pvd .xbx{position:relative;display:flex;align-items:center;justify-content:space-between;gap:4px;height:44px;padding:0 10px 0 12px;box-sizing:border-box;border:1px solid var(--line);border-radius:10px;background:var(--surface);font-size:15px;color:var(--text);min-width:0;white-space:nowrap;overflow:hidden}
  .pvd .xbx .ic{width:16px;height:16px;color:var(--text-2);flex:none}
  .pvd .xbx small{font-size:13px;color:var(--text-2);margin-right:4px}
  .pvd .xbx select{position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;padding:0;border:0}
  .pvd .xbx.one{justify-content:flex-start}
  .pvd.w2 .xlist .xbx, .pvd.w3 .xlist .xbx{background:var(--surface-2);border-color:transparent}
  /* A4：效期一般字 */
  .pvd .xet{position:relative;display:inline-flex;align-items:center;gap:4px;font-size:15px;color:var(--text);min-width:0;white-space:nowrap;height:44px}
  .pvd .xet .ic{width:16px;height:16px;color:var(--text-2)}
  .pvd .xet select{position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;padding:0;border:0}
  /* 白卡：面板底色淺灰 */
  .pvd.w2, .pvd.w3{background:var(--bg)}
  .pvd.w2 .xpill, .pvd.w3 .xpill{background:var(--surface)}
  .pvd.w2 .xlist{background:none;padding:0;display:flex;flex-direction:column;gap:10px}
  .pvd.w2 .xit{background:var(--surface);border-radius:14px;padding:0 12px}
  .pvd.w2 .xit + .xit{border-top:0}
  .pvd.w3 .xlist{background:var(--surface)}
  .pvd.w2 .xst button, .pvd.w3 .xst button{background:var(--surface-2)}
  .pvbar .vs button{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;font-weight:500}
  .pvbar .vs button.on{background:#fff;color:#1b64be}
  .pvbar > span{padding-left:8px}
  .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 60px);z-index:99998;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
  .pvd .xrow{display:grid;grid-template-columns:88px minmax(0,1fr);align-items:center;column-gap:12px;min-height:44px;margin-top:12px}
  .pvd .xrow > span{font-weight:500;-webkit-text-stroke-width:var(--fwb)}
  .pvd .xrow > .sdw{width:100%;height:44px}
  .pvd .xrow > .sdw input[type=date]{width:100%;height:44px;min-height:44px;box-sizing:border-box;margin:0}
  .pvd .xrow > .sdw input[type=date]::-webkit-calendar-picker-indicator{display:none}
  .pvd .xrow > .sdw .sdv{justify-content:center;padding:0}
  /* 兩個下拉同一行（像庫存頁的篩選） */
  .pvd .xpills{display:flex;gap:8px;margin:16px 0 8px}
  .pvd .xpill{position:relative;display:inline-flex;align-items:center;gap:4px;height:36px;padding:0 12px 0 14px;border-radius:999px;background:var(--surface-2);font-size:15px;max-width:60%}
  .pvd .xpill > span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .pvd .xpill > .ic{width:16px;height:16px;color:var(--text-2);flex:none}
  .pvd .xpill select{position:absolute;inset:0;width:100%;height:100%;opacity:0;margin:0;padding:0;border:0}
  .pvd .xlist{border-radius:14px;background:var(--surface-2);padding:0 12px}
  .pvd .xit + .xit{border-top:1px solid var(--line)}
  /* 每一列：勾選｜名稱｜− N ＋｜單位 */
  .pvd .xr{display:grid;grid-template-columns:28px minmax(0,1fr) 124px 28px;align-items:center;column-gap:8px;min-height:60px;padding:8px 0;box-sizing:border-box}
  .pvd .xr input[type=checkbox]{width:22px;height:22px;margin:0;accent-color:var(--accent)}
  .pvd .xr .xn{min-width:0}
  .pvd .xr .xn b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:500;-webkit-text-stroke-width:var(--fwb)}
  .pvd .xr .xn small{display:block;font-size:13px;color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .pvd .xst{display:grid;grid-template-columns:36px 52px 36px;align-items:center;height:44px}
  .pvd .xst button{width:36px;height:36px;border-radius:50%;border:0;background:var(--surface);color:var(--text);font-size:20px;padding:0}
  .pvd .xst b{text-align:center;font-size:17px;font-weight:400;-webkit-text-stroke-width:0;font-variant-numeric:tabular-nums}
  .pvd .xu{text-align:center;font-size:16px}
  .pvd .off .xst, .pvd .off .xu{visibility:hidden}
  .pvd .xa .xr{grid-template-columns:28px minmax(0,1fr)}
  .pvd .xr2{display:grid;grid-template-columns:28px minmax(0,1fr) 124px 28px;align-items:center;column-gap:8px;padding:0 0 10px;margin-top:-6px}
  .pvd .xr2 .xexp{min-width:0;white-space:nowrap;overflow:hidden;font-size:14px}
  /* A：名稱下面的效期（可以點開改） */
  .pvd .xexp{position:relative;display:inline-flex;align-items:center;gap:2px;font-size:13px;color:var(--accent-ink)}
  .pvd .xexp .ic{width:14px;height:14px}
  .pvd .xexp select{position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;padding:0;border:0}
  /* B：勾了往下展開 */
  .pvd .xmore{display:grid;grid-template-columns:28px 64px minmax(0,1fr);align-items:center;column-gap:8px;padding:0 0 8px}
  .pvd .xmore > span:nth-child(2){font-size:15px;color:var(--text-2)}
  .pvd .xmore select{width:100%;height:44px;min-height:44px;margin:0;box-sizing:border-box;background:var(--surface)}
  .pvd .xmore .xq{display:grid;grid-template-columns:124px 28px;justify-content:end;column-gap:8px;align-items:center}
  .pvd .xmore.qty{padding-bottom:12px}
  /* C：品項小標題＋每一批一列 */
  .pvd .xgh{padding:12px 0 0;font-weight:500;-webkit-text-stroke-width:var(--fwb)}
  .pvd .xgh small{font-weight:400;-webkit-text-stroke-width:0;color:var(--text-2);font-size:13px;margin-left:6px}
  .pvd .xgrp + .xgrp{border-top:1px solid var(--line)}
  .pvd .xgrp .xr{min-height:52px}
  .pvd .xhint{margin-top:8px}`;

  // 示範資料（只在預覽的資料庫）：三款貓砂，兩款有兩批
  const T = today();
  const ITEMS = [
    { id: 'cd1', brand: 'Pidan', name: '豆腐砂 原味', batches: [{ id: 'a', qty: 2, expiry: addDays(T, 120) }, { id: 'b', qty: 3, expiry: addDays(T, 300) }] },
    { id: 'cd2', brand: '超凝小姐', name: '礦砂', batches: [{ id: 'a', qty: 4, expiry: addDays(T, 400) }] },
    { id: 'cd3', brand: '許翠花', name: '植物香氛貓砂（風鈴山谷）', batches: [{ id: 'a', qty: 1, expiry: addDays(T, 60) }, { id: 'b', qty: 2, expiry: addDays(T, 210) }] },
  ];
  const seed = async () => {
    for (let i = 0; i < 60 && !(await dbGet('supplies', 'c2x').catch(() => null)); i++) await wait(200);
    for (const x of ITEMS) await dbPut('supplies', { id: x.id, brand: x.brand, name: x.name, cat: 'litter', mode: 'stock', unit: '包', stock: x.batches.reduce((t, b) => t + b.qty, 0), batches: x.batches, expiry: x.batches[0].expiry });
    const s = await dbGet('supplies', 'c2x'); if (s) { s.lastUsed = { id: 'cd1', name: 'Pidan 豆腐砂 原味', qty: 1, unit: '包' }; s.useCat = 'litter'; await dbPut('supplies', s); }
  };
  const step = n => `<div class="xst"><button type="button" data-d="-1" aria-label="減少">−</button><b>${n}</b><button type="button" data-d="1" aria-label="增加">＋</button></div>`;
  const nm = x => `${x.brand} ${x.name}`;
  const bOpt = (x, b, sel) => `<option value="${b.id}" ${sel ? 'selected' : ''}>${sDate(b.expiry)}（剩 ${b.qty} 包）</option>`;

  async function show() {
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    document.querySelector('.pvnote')?.remove();
    location.hash = '#/settings/x'; await wait(80); location.hash = '#/supplies?tab=care'; await wait(1100); scrollTo(0, 0);
    const s = await dbGet('supplies', 'c2x');
    if (V === '0') { openCareDone(s, () => {}); return; }
    const cats = sortCats(await dbAll('cats'));
    // 狀態：每個品項 勾了沒、數量、扣哪一批（預設效期最短）
    const sel = {}; ITEMS.forEach(x => { sel[x.id] = { on: x.id !== 'cd3' || V !== 'A', q: 1, b: x.batches[0].id }; });
    if (V === 'C') { ITEMS.forEach(x => x.batches.forEach(b => { sel[x.id + b.id] = { on: x.id === 'cd1' && b === x.batches[0], q: 1 }; })); }
    const ov = document.createElement('div'); ov.className = 'sheet-ov';
    const wc = V === 'A2' || V === 'A4' ? 'w2' : V === 'A3' ? 'w3' : '';
    ov.innerHTML = `<form class="sheet pvd cdone ${wc}" role="dialog" onsubmit="return false"><div class="grab"></div>
      <h2 style="margin:0 0 4px">${esc(s.name)} · 完成</h2>
      <div class="xrow"><span>日期</span><input type="date" value="${T}" max="${T}"></div>
      <div class="xpills">
        <label class="xpill"><span id="xcatt">全部貓咪</span>${ic('chev', 'ic-s')}<select id="xcat"><option value="">全部貓咪</option>${cats.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
        <label class="xpill"><span id="xkt">貓砂</span>${ic('chev', 'ic-s')}<select id="xk"><option value="">不扣除庫存</option><option value="litter" selected>貓砂</option><option value="dry">飼料</option><option value="goods">日用品</option></select></label>
      </div>
      <div id="xbox"></div>
      <div class="muted small xhint" id="xhint"></div>
      <label class="field" style="margin-top:12px"><span>備註<small class="opt">選填</small></span><textarea class="autogrow note1" rows="1"></textarea></label>
      ${cbarHTML()}</form>`;
    document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-a=cancel]')) { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); } });
    ov.querySelector('.cbar .primary').onclick = () => toast('預覽：勾的品項會扣庫存');
    const box = ov.querySelector('#xbox'), hint = ov.querySelector('#xhint');
    let kind = 'litter';
    const draw = () => {
      if (!kind) { box.innerHTML = ''; hint.textContent = '本次不扣除庫存'; return; }
      if (kind !== 'litter') { box.innerHTML = ''; hint.textContent = '（預覽只做了貓砂）'; return; }
      if (V === 'A') box.innerHTML = `<div class="xlist">${ITEMS.map(x => { const v = sel[x.id], b = x.batches.find(y => y.id === v.b), tot = x.batches.reduce((t, y) => t + y.qty, 0);
        return `<div class="xit xa ${v.on ? '' : 'off'}" data-i="${x.id}"><div class="xr"><input type="checkbox" ${v.on ? 'checked' : ''} aria-label="${esc(nm(x))}">
          <div class="xn"><b>${esc(nm(x))}</b>${v.on ? '' : `<small>庫存 ${tot} 包 · 最早 ${sDate(x.batches[0].expiry)}</small>`}</div></div>
          ${v.on ? `<div class="xr2"><span></span>${x.batches.length > 1 ? `<span class="xexp">效期 ${sDate(b.expiry)}${ic('chev', 'ic-s')}<select aria-label="扣哪一批">${x.batches.map(y => bOpt(x, y, y.id === v.b)).join('')}</select></span>` : `<span class="muted small">效期 ${sDate(b.expiry)}</span>`}${step(v.q)}<span class="xu">包</span></div>` : ''}</div>`; }).join('')}</div>`;
      if (AV(V) && V !== 'A') box.innerHTML = `<div class="xlist">${ITEMS.map(x => { const v = sel[x.id], b = x.batches.find(y => y.id === v.b), tot = x.batches.reduce((t, y) => t + y.qty, 0), many = x.batches.length > 1;
        const pick = many ? `<select aria-label="扣哪一批">${x.batches.map(y => bOpt(x, y, y.id === v.b)).join('')}</select>` : '';
        const exp = V === 'A4' ? `<span class="xet">效期 ${sDate(b.expiry)}${many ? ic('chev', 'ic-s') + pick : ''}</span>`
          : `<span class="xbx ${many ? '' : 'one'}"><span><small>效期</small>${sDate(b.expiry)}</span>${many ? ic('chev', 'ic-s') + pick : ''}</span>`;
        return `<div class="xit xa ${v.on ? '' : 'off'}" data-i="${x.id}"><div class="xr"><input type="checkbox" ${v.on ? 'checked' : ''} aria-label="${esc(nm(x))}">
          <div class="xn"><b>${esc(nm(x))}</b>${v.on ? '' : `<small>庫存 ${tot} 包 · 最早 ${sDate(x.batches[0].expiry)}</small>`}</div></div>
          ${v.on ? `<div class="xr2 bx ${V === 'A4' ? 'tx' : ''}">${exp}${step(v.q)}<span class="xu">包</span></div>` : ''}</div>`; }).join('')}</div>`;
      if (V === 'B') box.innerHTML = `<div class="xlist">${ITEMS.map(x => { const v = sel[x.id], tot = x.batches.reduce((t, y) => t + y.qty, 0);
        return `<div class="xit" data-i="${x.id}"><div class="xr" style="grid-template-columns:28px minmax(0,1fr)"><input type="checkbox" ${v.on ? 'checked' : ''} aria-label="${esc(nm(x))}">
          <div class="xn"><b>${esc(nm(x))}</b><small>庫存 ${tot} 包 · 最早 ${sDate(x.batches[0].expiry)}</small></div></div>
          ${v.on ? `<div class="xmore"><span></span><span>效期</span>${x.batches.length > 1 ? `<select aria-label="扣哪一批">${x.batches.map(y => bOpt(x, y, y.id === v.b)).join('')}</select>` : `<span>${sDate(x.batches[0].expiry)}</span>`}</div>
          <div class="xmore qty"><span></span><span>數量</span><div class="xq">${step(v.q)}<span class="xu">包</span></div></div>` : ''}</div>`; }).join('')}</div>`;
      if (V === 'C') box.innerHTML = `<div class="xlist">${ITEMS.map(x => `<div class="xgrp"><div class="xgh">${esc(nm(x))}<small>庫存 ${x.batches.reduce((t, y) => t + y.qty, 0)} 包</small></div>
        ${x.batches.map(b => { const v = sel[x.id + b.id]; return `<div class="xit ${v.on ? '' : 'off'}" data-i="${x.id + b.id}"><div class="xr"><input type="checkbox" ${v.on ? 'checked' : ''} aria-label="${sDate(b.expiry)}">
          <div class="xn"><b style="font-weight:400;-webkit-text-stroke-width:0;font-size:15px">${sDate(b.expiry)}</b><small>效期 · 剩 ${b.qty} 包</small></div>${step(v.q)}<span class="xu">包</span></div></div>`; }).join('')}</div>`).join('')}</div>`;
      box.querySelectorAll('.xit').forEach(el => {
        const v = sel[el.dataset.i];
        el.querySelector('input[type=checkbox]').onchange = e => { v.on = e.target.checked; if (v.on && !v.q) v.q = 1; draw(); };
        el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { v.q = Math.max(0, v.q + +b.dataset.d); if (!v.q) { v.on = false; v.q = 1; } draw(); });
        el.querySelectorAll('select').forEach(x => x.onchange = e => { v.b = e.target.value; draw(); });
      });
      const n = Object.values(sel).filter(v => v.on).reduce((t, v) => t + v.q, 0);
      hint.textContent = n ? `共扣除 ${n} 包` : '沒有勾選，不扣除庫存';
    };
    ov.querySelector('#xk').onchange = e => { kind = e.target.value; ov.querySelector('#xkt').textContent = e.target.selectedOptions[0].text; draw(); };
    ov.querySelector('#xcat').onchange = e => { ov.querySelector('#xcatt').textContent = e.target.selectedOptions[0].text; };
    draw();
    const n = document.createElement('div'); n.className = 'pvnote'; n.textContent = NOTE[V]; document.body.append(n);
  }
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.className = 'pvbar sel';
  bar.innerHTML = `<span>換砂完成面板</span><select aria-label="版本">${VERS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>`;
  document.body.append(bar);
  const mark = () => { bar.querySelector('select').value = V; };
  bar.querySelector('select').onchange = e => { V = e.target.value; show(); };
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (VERS.some(x => x[0] === q.get('v'))) V = q.get('v');
  mark(); setTimeout(async () => { await seed(); show(); }, 1500);
})();
