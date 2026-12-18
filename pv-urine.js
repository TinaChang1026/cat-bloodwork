'use strict';
/* v610 預覽：尿液數值欄位（只在 demo.html?pv=urine 載入，正式 App 不載入）
   使用者：要加「尿比重」「尿液 pH」兩個欄位嗎？先做預覽 */
(() => {
  const q = new URLSearchParams(window.CATLAB_Q || location.search), V = q.get('v') || 'A', S = q.get('s') || 'form';
  const VS = {
    now: ['目前', '尿比重、尿液 pH 沒有欄位，要在「其他項目」裡自己打名稱和結果，不能畫圖表。'],
    A: ['A 新增「尿液」分類（UPC 留在腎臟）', '報告多一個「尿液」分類：尿比重、尿液 pH。可以畫圖表；沒有預設參考範圍，以報告上的範圍為準。UPC 照舊在「生化」（腎臟）。'],
    B: ['B 新增「尿液」分類（UPC 也搬過來）', '和 A 一樣，另外把 UPC（尿蛋白／肌酸酐比）也放進「尿液」分類，尿液的數值都在同一區。舊資料不受影響，只是 UPC 顯示的位置改變。'],
  };
  if (V !== 'now' && !DEFAULT_ITEMS.some(i => i.key === 'USG')) {   // v614 App 已經有尿液分類就不再加
    GROUPS.push('尿液');
    DEFAULT_ITEMS.push({ key: 'USG', abbr: 'USG', name: '尿比重', unit: '', lo: null, hi: null, group: '尿液' },
      { key: 'UPH', abbr: '尿 pH', name: '尿液酸鹼值', unit: '', lo: null, hi: null, group: '尿液' });
    if (V === 'B') DEFAULT_ITEMS.find(i => i.key === 'UPC').group = '尿液';
  }
  const SC = { form: ['新增尿液報告', '#/report/new?cat=c1&kind=urine'], detail: ['尿液報告詳情', '#/report/u3'], chart: ['分析圖表（尿比重）', '#/rec?sec=charts&cat=c1&item=USG'] };
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.9);display:grid;grid-template-columns:1fr 1fr;gap:6px}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px}
    .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 56px);z-index:100002;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.9);color:#fff;font-size:13px;line-height:1.5}
    .pvnote b{color:#ffd60a;font-weight:500}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="版本">${Object.entries(VS).map(([k, v]) => `<option value="${k}" ${k === V ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>
    <select aria-label="畫面">${Object.entries(SC).map(([k, v]) => `<option value="${k}" ${k === S ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>`;
  document.body.append(bar);
  const go = (v, s) => { const u = new URLSearchParams(window.CATLAB_Q || location.search); u.set('v', v); u.set('s', s); location.href = location.pathname + '?' + u + SC[s][1]; };
  const [sv, ss] = bar.querySelectorAll('select');
  sv.onchange = () => go(sv.value, ss.value); ss.onchange = () => go(sv.value, ss.value);
  const note = document.createElement('div'); note.className = 'pvnote'; note.innerHTML = `<b>${VS[V][0]}</b>：${VS[V][1]}<i style="opacity:.7">（點一下收起）</i>`; document.body.append(note);
  note.onclick = () => note.hidden = true;
  document.body.style.paddingTop = '40px';
  // 示範的尿液報告（三次，畫得出趨勢）
  const T = today(), D = n => addDays(T, n);
  const seed = async () => {
    const U = (id, d, sg, ph, upc) => dbPut('reports', { id, catId: 'c1', kind: 'urine', date: D(d), title: '', clinic: '星光動物醫院', note: '',
      values: V === 'now' ? { UPC: upc } : { USG: sg, UPH: ph, UPC: upc }, ranges: V === 'now' ? {} : { USG: [1.035, null] },
      extras: [...(V === 'now' ? [{ name: '尿比重 USG', result: sg, detail: '' }, { name: '尿液 pH', result: ph, detail: '' }] : []),
        { name: '尿蛋白', result: '陰性', detail: '' }, { name: '尿糖', result: '陰性', detail: '' }, { name: '潛血', result: '陰性', detail: '' }] });
    await U('u1', -150, '1.045', '6.5', '0.2'); await U('u2', -60, '1.038', '6.0', '0.3'); await U('u3', -5, '1.030', '6.5', '0.3');
    await getItems();
    if (location.hash !== SC[S][1]) location.hash = SC[S][1]; else route();
    if (S === 'form') setTimeout(() => { document.querySelector('[data-other=manual]')?.click();
      setTimeout(() => { const gs = [...document.querySelectorAll('details.group')], u = gs.find(d => /^尿液/.test(d.querySelector('summary')?.textContent || ''));
        if (u) { gs[0].before(u); u.open = true; }   // 預覽：尿液報告時「尿液」分類放最上面、打開（正式版照這樣做）
        gs.forEach(d => { if (d !== u) d.open = false; }); }, 500); }, 800);
  };
  const t0 = Date.now(), wait = () => (document.querySelector('.cathead, .catrow, #app > *') || Date.now() - t0 > 6000) ? setTimeout(seed, 600) : setTimeout(wait, 200);
  wait();
})();
