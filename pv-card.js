'use strict';
/* v494 預覽：庫存卡片拿掉「補貨門檻」、固定三行（只在 demo.html?pv=card 載入，正式 app 不載入）。
   示範資料改成使用者手機上的量：每類都有庫存、名稱很長、有兩批效期、有開封。只改畫面，不改正式資料。
   0＝目前；A＝拿掉補貨門檻（其他照舊）；B＝A＋品牌、名稱、規格每項固定一行（太長用「…」），開封另起一行；
   C＝B＋品牌和名稱放同一行（卡片更矮：品牌 名稱｜規格·效期｜開封）。 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const VERS = [['0', '目前'], ['A', 'A 拿掉補貨門檻'], ['B', 'B 拿掉＋固定三行'], ['C', 'C 拿掉＋品牌名稱同一行']];
  const NOTE = {
    0: '目前：規格、效期、補貨門檻、貓咪在同一段，太長會換行',
    A: 'A：拿掉「補貨門檻」（快不夠時上面的黃色標籤會提醒），其他照舊',
    B: 'B：A＋品牌、名稱、規格各一行，太長用「…」，每張卡片高度一致；開封中另起一行',
    C: 'C：B＋品牌和名稱放同一行，卡片更矮',
  };
  let V = 'A';
  const T = today();
  const seed = async () => {
    for (let i = 0; i < 60 && !(await dbGet('supplies', 'k1').catch(() => null)); i++) await wait(200);
    const put = o => dbPut('supplies', { mode: 'stock', lowBy: 'item', ...o });
    await put({ id: 'pc1', brand: 'Hill’s 希爾思', name: '腎臟處方 k/d 雞肉口味 低磷配方', cat: 'dry', stock: 3, unit: '包', lowAt: 1, spec: 1.5, specUnit: 'kg',
      batches: [{ qty: 1, expiry: addDays(T, 40) }, { qty: 2, expiry: addDays(T, 200) }], expiry: addDays(T, 40), openedAt: addDays(T, -10), opens: [{ id: 'x1', d: addDays(T, -10) }], catIds: ['c1'] });
    await put({ id: 'pc2', brand: '汪喵星球', name: '貓用 FRESH 鮮肉主食罐 鮭魚＋雞肉', cat: 'can', stock: 18, unit: '罐', lowAt: 6, spec: 80, specUnit: 'g', expiry: addDays(T, 300) });
    await put({ id: 'pc3', brand: '許翠花', name: '植物香氛貓砂（風鈴山谷）6L', cat: 'litter', stock: 4, unit: '包', lowAt: 2, expiry: addDays(T, 500) });
    await put({ id: 'pc4', brand: 'Vetoquinol 法國威隆', name: '營養膏 Nutri-plus Gel 120g', cat: 'supplement', stock: 2, unit: '條', lowAt: 1, expiry: addDays(T, 20) });
    await put({ id: 'pc5', brand: '', name: '寵物濕紙巾 無香料 80 抽', cat: 'goods', stock: 5, unit: '包', lowAt: 2 });
  };
  const st = document.createElement('style'); document.head.append(st);
  const BAR = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:99999;display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px;align-items:center;
    padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 6px 24px rgba(0,0,0,.25);color:#fff;font-size:14px}
    .pvbar > span{padding-left:8px}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:15px;font-weight:500;padding:0 10px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 96px);z-index:99998;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}`;
  const ONE = `.srow.scard .supname .sbrand,.srow.scard .supname b,.srow.scard .supname > .muted{white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}
    .srow.scard .supname > .muted .mseg{white-space:nowrap}`;
  const CSS = { 0: '', A: '', B: ONE, C: ONE + `.srow.scard .supname .pvbn{font-size:16px;font-weight:500;color:var(--text)}.srow.scard .supname .pvbn small{font-size:15px;font-weight:400;color:var(--text-2);margin-left:6px}` };
  const fix = () => {
    if (V === '0') return;
    document.querySelectorAll('.srow.scard .supname').forEach(n => {
      if (n.dataset.pv) return; n.dataset.pv = '1';
      const m = n.querySelector(':scope > .muted');
      if (m) {   // 拿掉「補貨門檻」那一段（連同前面的 · ）
        const segs = [...m.querySelectorAll('.mseg')], keep = segs.filter(x => !/^補貨門檻/.test(x.textContent.trim()));
        if (keep.length !== segs.length) { if (keep.length) m.innerHTML = keep.map(x => x.outerHTML).join(' · '); else m.remove(); }
      }
      if (V === 'C') {
        const br = n.querySelector('.sbrand'), b = n.querySelector(':scope > b');
        if (br && b) { const d = document.createElement('div'); d.className = 'pvbn sbrand'; d.innerHTML = `${br.textContent}<small>${b.textContent}</small>`; br.replaceWith(d); b.remove(); }
      }
    });
  };
  let mo;
  const go = async () => {
    mo && mo.disconnect();
    st.textContent = BAR + CSS[V];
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
