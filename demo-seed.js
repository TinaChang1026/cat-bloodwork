'use strict';
/* 預覽頁（demo.html）專用：放示範資料後再畫第一個畫面。不屬於 app 本身，正式的 index.html 不載入這個檔。 */
(async () => {
  // 安全檢查：一定要是預覽專用的資料庫與記憶體裡的 localStorage，否則什麼都不做（不會清掉真的資料）
  if (!window.CATLAB_DB || DB_NAME !== window.CATLAB_DB || !/^catlab-preview-/.test(DB_NAME) || !window.CATLAB_SHIM) throw new Error('這個瀏覽器無法開預覽（為了保護資料，已停止）。請先重新整理一次再試。');
  const T = today(), D = n => addDays(T, n);
  const page = (title, lines, seed) => new Promise(res => {
    const c = document.createElement('canvas'); c.width = 600; c.height = 800; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 800); g.fillStyle = '#333'; g.font = 'bold 26px sans-serif'; g.fillText(title, 40, 60);
    g.font = '15px sans-serif';
    for (let i = 0; i < lines; i++) { const y = 110 + i * 26; g.fillStyle = '#ddd'; g.fillRect(40, y + 8, 520, 1); g.fillStyle = '#555'; g.fillText('項目 ' + (i + 1 + seed), 44, y); g.fillText((Math.round((i * 7.3 + seed) % 40 * 10) / 10) + '', 300, y); g.fillText('0.0 - 10.0', 420, y); }
    c.toBlob(b => res(b), 'image/jpeg', .8);
  });
  const stores = ['cats', 'reports', 'photos', 'kv', 'events', 'supplies', 'trash'];
  await tx(stores, 'readwrite', t => stores.forEach(s => t.objectStore(s).clear()), { quiet: true });
  await tx(['kv'], 'readwrite', x => x.objectStore('kv').put(T, 'vaxShown'), { quiet: true });
  await dbPut('cats', { id: 'c1', name: '摩卡', sex: '公（已結紮）', breed: '英國短毛貓', birthday: '2024-08-01', recheckMonths: 6, chip: '900123456789012', note: '' });
  await dbPut('cats', { id: 'c2', name: '暖暖', sex: '母（已結紮）', breed: '英國短毛貓', birthday: '2023-03-12' });
  const R = (id, x) => dbPut('reports', { id, catId: 'c1', values: {}, ranges: {}, extras: [], title: '', clinic: '', note: '', ...x });
  await R('r1', { kind: 'blood', date: D(-4), note: '從醫院 PDF 匯入（ProCyte Dx 20:22）',
    values: { RBC: '6.1', HCT: '20.5', HGB: '7.0', MCV: '43.7', MCH: '14.2', MCHC: '32.6', WBC: '8.2', NEUP: '62.0', NEU: '5.1', LYM: '2.4', PLT: '310', CREA: '1.6', BUN: '27', GLU: '128', ALT: '60', ALKP: '38', TP: '7.6', ALB: '3.0' },
    ranges: { RBC: [6.54, 12.2], HCT: [30.3, 52.3], HGB: [9.8, 16.2], MCV: [35.9, 53.1], MCH: [11.8, 17.3], MCHC: [28.1, 35.8], WBC: [2.87, 17.02], NEUP: [null, null], NEU: [2.3, 10.29], LYM: [0.92, 6.88], PLT: [151, 600], CREA: [0.8, 2.4], BUN: [16, 36], GLU: [74, 159], ALT: [12, 130], ALKP: [14, 111], TP: [5.7, 8.9], ALB: [2.2, 4.0] } });
  await R('r2', { kind: 'pcr', date: D(-34), extras: [{ name: 'FIV', result: '陰性', detail: '' }, { name: 'FeLV', result: '陰性', detail: '' }, { name: '貓瘟', result: '陰性', detail: '' }] });
  await R('r3', { kind: 'blood', date: D(-120), values: { HCT: '28.1', HGB: '9.0', CREA: '1.7', BUN: '30' }, ranges: { HCT: [30.3, 52.3], HGB: [9.8, 16.2], CREA: [0.8, 2.4], BUN: [16, 36] } });
  await R('d1', { kind: 'doc', title: '晶片登記', date: '2024-11-29', note: '寵物登記證明' });
  for (const [i, t] of [[1, 'ProCyte Dx'], [2, 'Catalyst One']]) await dbPut('photos', { id: 'p' + i, reportId: 'r1', kind: 'image', name: t + '.jpg', blob: await page(t, 24, i * 3), order: i });
  await dbPut('photos', { id: 'p3', reportId: 'd1', kind: 'image', name: 'doc.jpg', blob: await page('寵物登記', 10, 1), order: 1 });
  const E = (id, type, date, x) => dbPut('events', { id, catId: 'c1', type, date, time: '', title: '', tags: [], note: '', ...x });
  await E('v1', 'visit', D(-4), { time: '20:06', clinic: '成功動物醫院', title: '門診', doctor: '王醫師', desc: 'PCV 降低，飼主想繼續停止鐵劑，下次回診看狀況看是否需要。', hist: [{ date: D(-40), text: '眼睛分泌物多，點眼藥一週。' }], cost: 1200, nextVisit: D(10) });
  await E('w1', 'weight', D(0), { time: '09:10', value: 4.55 });
  await E('w2', 'weight', D(-30), { time: '09:10', value: 4.62 });
  await E('s1', 'stool', D(0), { time: '08:30', tags: ['正常'] });
  await E('u1', 'urine', D(0), { time: '08:20', tags: ['正常'], count: 2 });
  await E('f1', 'diet', D(0), { time: '07:30', title: '罐頭' });
  await E('m1', 'med', D(-1), { time: '21:00', title: '降磷劑', dose: '1/4 顆' });
  await E('t1', 'teeth', D(-1), { time: '22:00' });
  await E('a1', 'symptom', D(-2), { time: '20:00', tags: ['癲癇發作'], dur: '不到1分鐘', recover: '很快恢復', severity: '輕微' });
  await E('a2', 'symptom', D(-6), { time: '18:00', tags: ['嘔吐'], count: 2, vomit: '白色泡沫', severity: '輕微' });
  await dbPut('events', { id: 'w3', catId: 'c2', type: 'weight', date: D(0), time: '09:15', title: '', tags: [], note: '', value: 4.2 });
  await dbPut('events', { id: 'v2', catId: 'c2', type: 'visit', date: D(-4), time: '19:30', clinic: '成功動物醫院', title: '健康檢查', tags: [], note: '' });
  await E('dw', 'deworm', D(-20), { time: '10:00', vaxItem: 'dewormOut', route: '點在皮膚上', nextDate: D(10) });
  await dbPut('supplies', { id: 'k1', name: '室內成貓配方', brand: 'Orijen', cat: 'dry', mode: 'stock', stock: 2, unit: '包', lowAt: 1, lowBy: 'item', spec: 1.8, specUnit: 'kg', openedAt: D(-15), opens: [{ id: 'op1', d: D(-15), note: '放冰箱上層' }, { id: 'op2', d: D(-4) }], moves: [{ id: 'mv1', date: D(-1), time: '10:00', kind: 'use', qty: 1, parts: [] }] });
  await dbPut('supplies', { id: 'k2', name: '雞肉主食罐', brand: 'Ziwi', cat: 'can', mode: 'stock', stock: 12, unit: '罐', lowAt: 6, lowBy: 'item', spec: 85, specUnit: 'g' });
  await dbPut('supplies', { id: 'k3', name: '豆腐砂 原味', brand: 'Pidan', cat: 'litter', mode: 'stock', stock: 1, unit: '包', lowAt: 2, lowBy: 'item' });
  await dbPut('supplies', { id: 'c1x', name: '飲水機濾心', icon: 'filter', mode: 'cycle', cycleDays: 30, lastDone: D(-34) });
  await dbPut('supplies', { id: 'c2x', name: '全盆換砂', icon: 'cycle', mode: 'cycle', cycleDays: 40, lastDone: D(-31) });
  await dbPut('supplies', { id: 'c3x', name: '點藥', icon: 'dropper', mode: 'cycle', cycleDays: 30, lastDone: D(-1), catIds: ['c1'] });
  window._demoReady = true;
  await route();
  // 預覽要打開的面板：open=紀錄 id（日常紀錄面板）或 open=edit（右上角編輯）
  const op = new URLSearchParams(window.CATLAB_Q || '').get('open');
  if (op) { let n = 0; const done = () => op === 'edit' ? /edit=1/.test(location.hash) : !!document.querySelector('.sheet-ov');
    const tryOpen = () => { if (done() || n++ > 15) return; const el = op === 'edit' ? document.querySelector('#hdact:not([hidden])') : document.querySelector(`[data-logedit="${op}"]`); el?.click(); setTimeout(tryOpen, 700); };
    setTimeout(tryOpen, 600); }
})().catch(e => { document.body.insertAdjacentHTML('afterbegin', '<p style="padding:20px;color:red">預覽資料載入失敗：' + e.message + '</p>'); });
