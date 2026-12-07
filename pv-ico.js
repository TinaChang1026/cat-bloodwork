'use strict';
/* v521 預覽（v523 加入使用者提供的 X4／X5／X6／B4）：影像檢查、異常紀錄、「開封了」三個圖示換新（只在 demo.html?pv=ico 載入，正式 app 不載入；只改畫面圖示） */
(() => {
  const SETS = {
    xray: { name: '影像檢查', hash: '#/rec?sec=reports', vers: [
      ['0', '目前：方框＋橫線', null],
      ['X1', 'X1 胸腔 X 光（脊椎＋肋骨）', '<path d="M12 3.5v17"/><path d="M12 7c-2.5-1.4-5.6-1.1-7.2 1.1M12 7c2.5-1.4 5.6-1.1 7.2 1.1M12 11c-2.6-1.3-5.8-1-7.5 1.3M12 11c2.6-1.3 5.8-1 7.5 1.3M12 15c-2.4-1.1-5.3-.8-6.8 1.1M12 15c2.4-1.1 5.3-.8 6.8 1.1"/>'],
      ['X2', 'X2 螢幕＋超音波扇形', '<rect x="3" y="4" width="18" height="13" rx="2.5"/><path d="M9 21h6M12 17v4"/><path d="M12 7.2 8.6 13.4a5 5 0 0 0 6.8 0z"/>'],
      ['X3', 'X3 掃描框＋肺', '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M12 7.5v4M12 11.5l-1.6 1.2M12 11.5l1.6 1.2"/><path d="M10.4 9.6c-1.8-.4-3 2-3 4.4 0 1 .6 1.6 1.4 1.5l1.6-.3c.5-.1.8-.5.8-1v-2.9M13.6 9.6c1.8-.4 3 2 3 4.4 0 1-.6 1.6-1.4 1.5l-1.6-.3c-.5-.1-.8-.5-.8-1v-2.9"/>'],
      ['X4', 'X4 板夾＋肺（你給的圖）', '<rect x="4" y="4.5" width="16" height="17" rx="2.2"/><path d="M8.8 4.5V3h2a1.2 1.2 0 0 1 2.4 0h2v1.5z"/><g transform="translate(12 14.6) scale(.72) translate(-12 -12.3)" stroke-width="2.5"><path d="M12 6.5v6M12 12.5l-1.9 1.5M12 12.5l1.9 1.5"/><path d="M10 9c-2.5-.1-4.2 3.5-4.2 6.8 0 1.3.8 2.1 2 1.9l1.7-.3c.8-.1 1.2-.7 1.2-1.5V9.6c0-.4-.3-.6-.7-.6zM14 9c2.5-.1 4.2 3.5 4.2 6.8 0 1.3-.8 2.1-2 1.9l-1.7-.3c-.8-.1-1.2-.7-1.2-1.5V9.6c0-.4.3-.6.7-.6z"/></g>'],
      ['X5', 'X5 四角框＋肺（你給的 01）', '<path d="M3 7.5V5a2 2 0 0 1 2-2h2.5M16.5 3H19a2 2 0 0 1 2 2v2.5M21 16.5V19a2 2 0 0 1-2 2h-2.5M7.5 21H5a2 2 0 0 1-2-2v-2.5"/><g transform="translate(12 12) scale(.82) translate(-12 -12.3)" stroke-width="2.2"><path d="M12 6.5v6M12 12.5l-1.9 1.5M12 12.5l1.9 1.5"/><path d="M10 9c-2.5-.1-4.2 3.5-4.2 6.8 0 1.3.8 2.1 2 1.9l1.7-.3c.8-.1 1.2-.7 1.2-1.5V9.6c0-.4-.3-.6-.7-.6zM14 9c2.5-.1 4.2 3.5 4.2 6.8 0 1.3-.8 2.1-2 1.9l-1.7-.3c-.8-.1-1.2-.7-1.2-1.5V9.6c0-.4.3-.6.7-.6z"/></g>'],
      ['X6', 'X6 X 光片＋肋骨（你給的 02）', '<rect x="3" y="4.5" width="18" height="15" rx="1.5"/><path d="M12 7v10"/><path d="M12 9.2c-1.6-1-3.8-1.1-5.4-.1M12 9.2c1.6-1 3.8-1.1 5.4-.1M12 12.2c-1.6-1-3.8-1.1-5.4-.1M12 12.2c1.6-1 3.8-1.1 5.4-.1M12 15.2c-1.4-.9-3.3-1-4.7-.1M12 15.2c1.4-.9 3.3-1 4.7-.1"/>'],
    ] },
    list: { name: '異常紀錄', hash: '#/rec?sec=abn', vers: [
      ['0', '目前：清單板（打勾）', null],
      ['S1', 'S1 紀錄本＋驚嘆號', '<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M12 8v5M12 16.3h.01" stroke-width="2.2"/>'],
      ['S2', 'S2 放大鏡＋驚嘆號（觀察到異狀）', '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.3 15.3 4.7 4.7"/><path d="M10.5 7.3v3.6M10.5 13.7h.01" stroke-width="2.2"/>'],
      ['S3', 'S3 體溫計', '<path d="M10 5a2 2 0 0 1 4 0v8.7a4 4 0 1 1-4 0z"/><path d="M12 9.5v6.2"/><path d="M16.5 6h2M16.5 9h2"/>'],
    ] },
    box: { name: '「開封了」', hash: '#/supplies', vers: [
      ['0', '目前：立體方塊', null],
      ['B1', 'B1 打開的箱子（蓋子掀開）', '<path d="M5 10.5h14v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M5 10.5 2.8 6.8h7.4l1.8 3.7M19 10.5l2.2-3.7h-7.4L12 10.5"/><path d="M12 10.5v10"/>'],
      ['B2', 'B2 撕開的袋子', '<path d="M7 7h10l1.4 12a1.6 1.6 0 0 1-1.6 1.8H7.2A1.6 1.6 0 0 1 5.6 19z"/><path d="M7 7l1.3-2.3 1.6 1.5 1.6-1.7 1.6 1.7 1.6-1.5L17 7"/><path d="M9.5 12.5h5"/>'],
      ['B3', 'B3 剪刀（剪開）', '<circle cx="6.5" cy="7" r="2.6"/><circle cx="6.5" cy="17" r="2.6"/><path d="M8.7 8.5 20 17M8.7 15.5 20 7"/>'],
      ['B4', 'B4 打開的箱子＋光線（你給的圖）', '<path d="M5 11.5v6.3l7 3.4 7-3.4v-6.3"/><path d="M12 14.6v6.6"/><path d="M5 11.5l7 3.1 7-3.1"/><path d="M5 11.5 2.3 8.6l7-2.8 2.7 2.8M19 11.5l2.7-2.9-7-2.8L12 8.6"/><path d="M12 1.8v2.4M7.4 2.8l1.3 1.8M16.6 2.8l-1.3 1.8"/>'],
    ] },
  };
  const KEYS = Object.keys(SETS), orig = { xray: IC.xray, list: IC.list };
  let K = 'xray', V = { xray: 'X1', list: 'S1', box: 'B1' };
  const cur = k => SETS[k].vers.find(x => x[0] === V[k]);
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:1fr 1.6fr;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 62px);z-index:100001;padding:10px 12px;border-radius:12px;background:rgba(30,30,32,.9);color:#fff;font-size:13px;line-height:1.45}
    .pvgal{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px}.pvgal div{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:11px;color:#ddd}
    .pvgal span{display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:#e8f1fc;color:#1b64be}.pvgal svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .pvgal div.on span{outline:2px solid #6aabf1;outline-offset:2px}`;
  document.head.append(st);
  const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const pathOf = (k, v) => { const x = SETS[k].vers.find(z => z[0] === v); return x[2] || (k === 'box' ? IC.box : orig[k]); };
  const fixBox = () => { const u = document.querySelector('.usechoice [data-a=open] .usic'); if (!u) return; const want = pathOf('box', V.box); if (u.dataset.pv !== V.box) { u.dataset.pv = V.box; u.innerHTML = svg(want); const s = u.querySelector('svg'); s.setAttribute('class', 'ic'); } };
  new MutationObserver(fixBox).observe(document.body, { childList: true, subtree: true });
  const seed = async () => {
    for (const c of await dbAll('cats')) {
      await dbPut('reports', { id: 'pvimg' + c.id, catId: c.id, kind: 'imaging', title: '影像檢查（胸腔X光）', date: addDays(today(), -60), values: {}, ranges: {}, extras: [] });
      await dbPut('events', { id: 'pvabn' + c.id, catId: c.id, type: 'symptom', date: addDays(today(), -3), time: '20:00', tags: ['癲癇發作'], dur: '不到1分鐘', recover: '很快恢復', severity: '輕微' });
    }
  };
  const seed2 = () => dbPut('supplies', { id: 'pvo', name: '農場盛宴', brand: 'Acana 愛肯拿', cat: 'dry', mode: 'stock', stock: 2, unit: '包', spec: 1.8, specUnit: 'kg', batches: [{ id: 'b1', qty: 2, expiry: addDays(today(), 200) }] });
  const apply = async () => {
    IC.xray = pathOf('xray', V.xray); IC.list = pathOf('list', V.list);
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    const h = SETS[K].hash; if (location.hash !== h) location.hash = h; else route();
    if (K === 'box') setTimeout(() => { const b = document.querySelector('.sup[data-id=pvo] [data-act=use]') || document.querySelector('.sup [data-act=use]'); b && b.click(); }, 900);
    draw();
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvk" aria-label="哪一個">${KEYS.map(k => `<option value="${k}">${SETS[k].name}</option>`).join('')}</select><select id="pvv" aria-label="版本"></select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  const draw = () => {
    bar.querySelector('#pvv').innerHTML = SETS[K].vers.map(([v, l]) => `<option value="${v}" ${v === V[K] ? 'selected' : ''}>${l}</option>`).join('');
    note.innerHTML = `${SETS[K].name}：目前和候選（點一下切換）<div class="pvgal">${SETS[K].vers.map(([v, l]) => `<div data-v="${v}" class="${v === V[K] ? 'on' : ''}"><span>${svg(pathOf(K, v))}</span>${v === '0' ? '目前' : v}</div>`).join('')}</div>`;
    note.querySelectorAll('[data-v]').forEach(d => d.onclick = () => { V[K] = d.dataset.v; apply(); });
  };
  const q = new URLSearchParams(window.CATLAB_Q || location.search);
  if (SETS[q.get('k')]) K = q.get('k');
  if (q.get('v')) V[K] = q.get('v');
  bar.querySelector('#pvk').value = K;
  bar.querySelector('#pvk').onchange = e => { K = e.target.value; apply(); };
  bar.querySelector('#pvv').onchange = e => { V[K] = e.target.value; apply(); };
  draw();
  setTimeout(async () => { await seed(); await seed2(); apply(); }, 1200);
})();
