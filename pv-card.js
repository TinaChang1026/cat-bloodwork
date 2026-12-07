'use strict';
/* v495 預覽：庫存卡片重做（只在 demo.html?pv=card 載入，正式 app 不載入）。
   使用者：不要「最早過期」，同樣效期合併成一行、不同效期分開；每一行不要太長、不能被「…」切掉。
   全部版本都拿掉「補貨門檻」和「共 N 批」；名稱太長自動換行（不截字）。
   示範資料改成使用者手機上的量：名稱很長、有兩三批效期（其中兩批同一天）、有開封。只改畫面，不改正式資料。 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const VERS = [['0', '目前'], ['A', 'A 每種效期一行'], ['B', 'B 效期小表格'], ['C', 'C 品牌接名稱'], ['D', 'D 效期寫在數量旁']];
  const NOTE = {
    0: '目前：好幾批時只寫「最早過期」，規格、效期、補貨門檻擠在同一段',
    A: 'A：品牌｜名稱｜規格・貓咪｜每種效期一行「2027/01/16 到期 · 1 包」（同一天合併）｜開封，每行都很短',
    B: 'B：同 A，效期改成小表格：日期一欄、數量一欄，上下對齊，「效期」只寫一次',
    C: 'C：品牌和名稱接在一起（太長自動換行），其他同 A，卡片矮一行',
    D: 'D：同 A，但效期行寫「1 包 2027/01/16」，數量放前面',
  };
  let V = 'A', SUP = {}, CATS = {};
  const T = today();
  const seed = async () => {
    for (let i = 0; i < 60 && !(await dbGet('supplies', 'k1').catch(() => null)); i++) await wait(200);
    const put = o => dbPut('supplies', { mode: 'stock', lowBy: 'item', ...o });
    await put({ id: 'pc1', brand: 'Hill’s 希爾思', name: '腎臟處方 k/d 雞肉口味 低磷配方', cat: 'dry', stock: 3, unit: '包', lowAt: 1, spec: 1.5, specUnit: 'kg',
      batches: [{ id: 'b1', qty: 1, expiry: addDays(T, 40) }, { id: 'b2', qty: 2, expiry: addDays(T, 200) }], expiry: addDays(T, 40), openedAt: addDays(T, -10), opens: [{ id: 'x1', d: addDays(T, -10) }], catIds: ['c1'] });
    await put({ id: 'pc2', brand: '汪喵星球', name: '貓用 FRESH 鮮肉主食罐 鮭魚＋雞肉', cat: 'can', stock: 18, unit: '罐', lowAt: 6, spec: 80, specUnit: 'g',
      batches: [{ id: 'b3', qty: 6, expiry: addDays(T, 120) }, { id: 'b4', qty: 6, expiry: addDays(T, 120) }, { id: 'b5', qty: 6, expiry: addDays(T, 300) }], expiry: addDays(T, 120), catIds: ['c1', 'c2'] });
    await put({ id: 'pc3', brand: '許翠花', name: '植物香氛貓砂（風鈴山谷）6L', cat: 'litter', stock: 4, unit: '包', lowAt: 2, expiry: addDays(T, 500) });
    await put({ id: 'pc4', brand: 'Vetoquinol 法國威隆', name: '營養膏 Nutri-plus Gel 120g', cat: 'supplement', stock: 2, unit: '條', lowAt: 1, expiry: addDays(T, 20) });
    await put({ id: 'pc5', brand: '', name: '寵物濕紙巾 無香料 80 抽', cat: 'goods', stock: 5, unit: '包', lowAt: 2 });
  };
  const st = document.createElement('style'); document.head.append(st);
  const BAR = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:99999;display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px;align-items:center;
    padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 6px 24px rgba(0,0,0,.25);color:#fff;font-size:14px}
    .pvbar > span{padding-left:8px}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:15px;font-weight:500;padding:0 10px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 96px);z-index:99998;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvl{white-space:nowrap}
    .pvbt{display:grid;grid-template-columns:auto auto 1fr;column-gap:8px;font-size:13px;color:var(--text-2);line-height:1.45}
    .pvbt > :nth-child(3n){text-align:left}
    .pvbn .sbrand{display:inline;margin-right:4px}`;

  // 同一天到期的合併
  const expGroups = s => {
    const m = new Map();
    batchesOf(s).forEach(b => m.set(b.expiry || '', (m.get(b.expiry || '') || 0) + b.qty));
    return [...m.entries()].sort((a, b) => (a[0] || '9').localeCompare(b[0] || '9'));
  };
  const line = t => `<div class="muted small pvl">${t}</div>`;
  const body = (n, s) => {
    const unit = s.unit || supplyCat(s.cat).unit, brand = (s.brand || '').trim(), name = brand ? (s.name || '') : supName(s);
    const cats = (s.catIds || []).map(id => CATS[id]).filter(Boolean).join('、');
    const keep = [...n.querySelectorAll(':scope > .muted.small')].filter(x => /^開封中/.test(x.textContent.trim())).map(x => x.outerHTML).join('');
    const bad = n.querySelector('.sbad')?.outerHTML || '';
    const tags = tagsOf(s).map(t => `<span class="stag">${esc(t)}</span>`).join(' ');
    const g = expGroups(s).filter(([e]) => e || expGroups(s).length > 1);
    let ex = '';
    if (g.length === 1) ex = line(`效期 ${sDate(g[0][0])}`);
    else if (g.length > 1) {
      if (V === 'B') ex = `<div class="pvbt">${g.map(([e, q], i) => `<span>${i ? '' : '效期'}</span><span>${e ? sDate(e) : '沒有效期'}</span><span>${fmtNum(q)} ${esc(unit)}</span>`).join('')}</div>`;
      else if (V === 'D') ex = g.map(([e, q]) => line(`${fmtNum(q)} ${esc(unit)}　${e ? sDate(e) + ' 到期' : '沒有效期'}`)).join('');
      else ex = g.map(([e, q]) => line(`${e ? sDate(e) + ' 到期' : '沒有效期'} · ${fmtNum(q)} ${esc(unit)}`)).join('');
    }
    const head = V === 'C' && brand ? `<b class="pvbn"><span class="sbrand">${esc(brand)}</span>${esc(name)}</b>` : `${brand ? `<div class="sbrand">${esc(brand)}</div>` : ''}<b>${esc(name)}</b>`;
    const sub = [specTxt(s), esc(cats)].filter(Boolean).join(' · ');
    n.innerHTML = head + (sub ? line(sub) : '') + (tags ? `<div class="muted small">${tags}</div>` : '') + ex + keep + bad;
  };
  const fix = () => {
    if (V === '0') return;
    document.querySelectorAll('.srow.scard').forEach(r => {
      const n = r.querySelector('.supname'), s = SUP[r.dataset.id];
      if (!n || !s || n.dataset.pv === V) return;
      n.dataset.pv = V; body(n, s);
    });
  };
  let mo;
  const go = async () => {
    mo && mo.disconnect();
    st.textContent = BAR;
    SUP = Object.fromEntries((await dbAll('supplies')).map(s => [s.id, s]));
    CATS = Object.fromEntries((await dbAll('cats')).map(c => [c.id, c.name]));
    location.hash = '#/settings/x'; await wait(80); location.hash = '#/supplies'; await wait(1200); scrollTo(0, 0);
    fix(); mo = new MutationObserver(fix); mo.observe(document.body, { childList: true, subtree: true });
    let n = document.querySelector('.pvnote'); if (!n) { n = document.createElement('div'); n.className = 'pvnote'; document.body.append(n); } n.textContent = NOTE[V];
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<span>庫存卡片</span><select aria-label="版本">${VERS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>`;
  document.body.append(bar);
  const sel = bar.querySelector('select');
  sel.onchange = () => { V = sel.value; go(); };
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (VERS.some(x => x[0] === q.get('v'))) V = q.get('v');
  sel.value = V;
  setTimeout(async () => { await seed(); go(); }, 1500);
})();
