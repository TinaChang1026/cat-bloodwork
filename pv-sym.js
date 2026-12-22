'use strict';
/* v617 預覽：異常紀錄的項目合不合理（只在 demo.html?pv=sym 載入，正式 App 不載入）
   使用者：確認目前所有異常紀錄的項目是否都合理 */
(() => {
  const q = new URLSearchParams(window.CATLAB_Q || location.search), V = q.get('v') || 'new', I = q.get('i') || '癲癇發作';
  const WHY = {
    '癲癇發作': ['沒有「次數」，一天發作好幾次時記不了', '加「次數」；選「5分鐘以上」會提醒立即就醫'],
    '抽搐': ['沒有「次數」', '加「次數」；選「5分鐘以上」會提醒立即就醫'],
    '出血': ['選了「出血」，出血狀況裡還有「沒有出血」，互相矛盾', '改成 少量｜持續出血｜已止血（「受傷」照舊保留「沒有出血」）'],
    '食慾下降': ['食量裡的「完全不吃」和另一項「不進食」重複', '拿掉「完全不吃」，完全不吃就選「不進食」'],
    '不進食': ['沒有提醒', '選了會提醒：超過 24 小時沒吃，建議盡快就醫'],
    '體溫異常': ['和日常的「體溫」紀錄重複，同樣是量體溫卻存在兩個地方', '點了改開「體溫」紀錄（和軟便、血尿一樣的做法），偏高偏低會自動算異常'],
    '張口呼吸': ['沒有提醒', '選了會提醒立即就醫'], '呼吸困難': ['沒有提醒', '選了會提醒立即就醫'],
    '流鼻水': ['只能選嚴重程度', '加「目前狀況」（流口水、呼吸聲異常也一樣）'],
    '異常叫聲': ['只能選嚴重程度', '加「持續時間」（行為改變也一樣）'],
    '後肢無力': ['沒有這一項', '新增；選了會提醒立即就醫'], '昏倒': ['沒有這一項', '新增；選了會提醒立即就醫'],
    '牙齦蒼白或變黃': ['沒有這一項', '新增；選了會提醒盡快就醫'], '牙齦紅腫': ['沒有這一項', '新增'], '口臭': ['沒有這一項', '新增'], '甩頭抓耳': ['沒有這一項', '新增，可選左耳／右耳／雙耳'], '腹部腫脹': ['沒有這一項', '新增；選了會提醒盡快就醫'],
  };
  const NEWI = ['後肢無力', '昏倒', '牙齦蒼白或變黃', '牙齦紅腫', '口臭', '甩頭抓耳', '腹部腫脹'];
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 84px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.92);color:#fff}
    .pvbar>div{display:grid;grid-template-columns:1fr 1fr;gap:6px}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px}
    .pvbar p{margin:6px 4px 2px;font-size:13px;line-height:1.5}.pvbar b{color:#ffd60a;font-weight:500}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar'; const w = WHY[I] || ['', ''];
  bar.innerHTML = `<div><select aria-label="版本"><option value="now">目前</option><option value="new">建議</option></select><select aria-label="項目">${Object.keys(WHY).map(k => `<option>${k}</option>`).join('')}</select></div><p><b>${V === 'now' ? '目前' : '建議'}</b>：${V === 'now' ? w[0] : w[1]}</p>`;
  document.body.append(bar);
  const [sv, si] = bar.querySelectorAll('select'); sv.value = V; si.value = I;
  const go = () => { const u = new URLSearchParams(window.CATLAB_Q || location.search); u.set('v', sv.value); u.set('i', si.value); location.href = location.pathname + '?' + u + '#/rec?sec=abn&cat=c1'; };
  sv.onchange = si.onchange = go;
  const URG = { '張口呼吸': '貓張口呼吸通常代表呼吸困難，請立即就醫！', '呼吸困難': '呼吸困難可能很快危及生命，請立即就醫！', '昏倒': '突然昏倒可能是心臟或神經問題，請立即就醫！', '後肢無力': '後腳突然無力、拖行或冰冷，可能是血栓，請立即就醫！',
    '不進食': '貓超過 24 小時沒吃東西可能影響肝臟，建議盡快就醫。', '牙齦蒼白或變黃': '牙齦蒼白或變黃可能是貧血或黃疸，建議盡快就醫。', '腹部腫脹': '腹部突然變大或變硬，建議盡快就醫。' };
  if (V === 'new') {
    Object.assign(SYM_F, { bleed2: { k: 'bleed', p: '出血狀況', opts: ['少量', '持續出血', '已止血'] }, app2: { k: 'appetite', p: '食量', opts: ['比平常少', '吃不到一半'] } });
    Object.assign(SYM_FIELDS, { '癲癇發作': ['count', 'dur', 'recover'], '抽搐': ['count', 'dur', 'recover'], '出血': ['part', 'bleed2'], '食慾下降': ['app2', 'dur'], '流鼻水': ['status'], '流口水': ['status'], '呼吸聲異常': ['status'],
      '異常叫聲': ['dur'], '行為改變': ['dur'], '甩頭抓耳': ['ear'], '後肢無力': ['status'], '昏倒': ['count', 'dur', 'recover'] });
    SYM_TO['體溫異常'] = ['temp', []];
    const add = (n, l) => { const c = SYM_BASE.find(x => x[0] === n); if (c) c[1].push(...l); };
    add('眼睛、耳朵與口鼻', ['甩頭抓耳', '口臭', '牙齦紅腫', '牙齦蒼白或變黃']); add('消化與排泄', ['腹部腫脹']); add('神經與活動', ['後肢無力', '昏倒']);
    document.addEventListener('click', e => {
      const t = e.target.closest('.symchips [data-tag]'), d = e.target.closest('[data-pk="dur"]');
      if (t && URG[t.dataset.tag] && !t.classList.contains('on')) setTimeout(() => alert(URG[t.dataset.tag]), 50);
      if (d && d.dataset.pv === '5分鐘以上' && !d.classList.contains('on')) setTimeout(() => alert('發作超過 5 分鐘屬於緊急狀況，請立即就醫！'), 50);
    }, true);
  }
  const open = async () => {
    for (let i = 0; i < 60 && !(await dbAll('cats').catch(() => [])).length; i++) await new Promise(r => setTimeout(r, 150));
    await new Promise(r => setTimeout(r, 700));
    if (!location.hash.includes('sec=abn')) location.hash = '#/rec?sec=abn&cat=c1';
    setSymCats(SYM_BASE);
    await new Promise(r => setTimeout(r, 500));
    const has = V === 'new' || !NEWI.includes(I), to = SYM_TO[I];
    await openLogSheet(to ? { catId: 'c1', type: to[0] } : { catId: 'c1', type: 'symptom', preset: { tags: has ? [I] : [] } });
    // 捲到有差別的地方（專屬欄位），不要被下方的說明擋住
    const sheet = () => { const o = [...document.querySelectorAll('.sheet-ov.on')].pop(), sh = o?.querySelector('.sheet'), x = has && !to ? o?.querySelector('#lfields > :nth-child(2)') : null;
      if (!sh) return; { const cd = o.querySelector('.fpcard'); if (cd) cd.style.marginBottom = '220px'; } if (x) sh.scrollTop += x.getBoundingClientRect().top - 90; };
    if (V === 'new' && NEWI.includes(I)) { const c = SYM_BASE.find(b => b[1].includes(I)); if (c) document.querySelector(`.sheet-ov [data-symcat="${c[0]}"]`)?.click(); }
    setTimeout(sheet, 500);
    if (V === 'new' && URG[I]) setTimeout(() => alert(URG[I]), 500);
  };
  open();
})();
