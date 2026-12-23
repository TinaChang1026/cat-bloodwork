'use strict';
/* v621 預覽：模擬使用者測試後的建議（只在 demo.html?pv=ux 載入，正式 App 不載入）
   每一項都打開真的畫面，下方切換「目前／建議」 */
(() => {
  const q = new URLSearchParams(window.CATLAB_Q || location.search), V = q.get('v') || 'new', I = Math.min(11, Math.max(1, +q.get('i') || 1));
  const sl = ms => new Promise(r => setTimeout(r, ms)), top = () => [...document.querySelectorAll('.sheet-ov.on')].pop();
  const go = async h => { location.hash = h; await sl(1100); };
  const crow = (icon, name, sub, big, lab, due) => `<div class="sup care crow ${due ? 'warn' : ''}"><a class="crg" href="#" onclick="return false"><span class="supic">${ic(icon)}</span><div class="crt"><div class="ctitle"><b>${name}</b><span class="ctag"><span class="avatar" style="width:18px;height:18px;font-size:8px;background:#6a4de0">摩</span>摩卡</span></div><div class="crsub">${sub}</div></div><span class="crdays"><small>${lab}</small><b>${big}<em>天</em></b><button type="button" class="cdbtn${due ? ' due' : ''}">已完成</button></span></a></div>`;
  const fillStool = async () => { await openLogSheet({ catId: 'c1', type: 'stool' }); await sl(500); top().querySelector('[data-tag="軟便"]').click(); };
  // [名稱, 目前的問題, 建議的做法, 打開畫面(n＝是不是建議版)]
  const L = [
    ['提醒頁也列出回診、疫苗', '回診、疫苗到期只在貓咪頁，提醒頁看不到', '提醒頁多一張「看診與預防」', async n => {
      await go('#/supplies?tab=care'); if (n) document.querySelector('.caregrp').insertAdjacentHTML('beforebegin', `<div class="card caregrp"><div class="cghd"><b>看診與預防</b><span>共 2 項</span></div>${crow('hospital', '回診', '星光動物醫院 · 下次 01/02', 10, '剩餘')}${crow('syringe', '三合一疫苗', '每年 · 下次 01/20', 28, '剩餘')}</div>`); }],
    ['填到一半離開', '按取消或返回，填的內容直接不見，沒有詢問', '先問要不要儲存', async n => {
      await fillStool(); await sl(700); if (n) askChoice('內容還沒儲存', '便便紀錄：軟便', [{ k: 's', label: '儲存', cls: 'primary' }, { k: 'x', label: '不儲存，直接離開' }]); else { top()?.querySelector('.cbar .btn:not(.primary)')?.click(); } }],
    ['異常搜尋聽得懂口語', '打「不吃」找不到「不進食」', '同義詞也找得到，例如 拉肚子、發燒、沒精神', async n => {
      await openLogSheet({ catId: 'c1', type: 'symptom' }); await sl(600); const i = top().querySelector('#symq'); i.value = '不吃'; i.dispatchEvent(new Event('input', { bubbles: true })); await sl(300);
      const add = [...top().querySelectorAll('button')].find(b => b.textContent.includes('新增「不吃」')); if (n && add) ['不進食', '食慾下降'].forEach(t => add.insertAdjacentHTML('beforebegin', `<button type="button" class="tagbtn">${t}</button>`)); }],
    ['24 小時內多次癲癇', '一天發作 3 次也沒有提醒', '儲存後提醒就醫', async n => {
      await go('#/rec?sec=abn&cat=c1'); toast('已儲存'); if (n) askConfirm('24 小時內癲癇發作 3 次，建議盡快就醫。', { ok: '知道了', cancel: '看這幾筆' }); }],
    ['存到別隻貓', '正在看摩卡，存到暖暖：只寫「已儲存」，列表也看不到', '寫出存到哪一隻，可以直接看', async n => {
      await go('#/rec?sec=daily&cat=c1'); toast(n ? '已儲存到 暖暖' : '已儲存'); setInterval(() => toast(n ? '已儲存到 暖暖' : '已儲存'), 2500); }],
    ['「全部」也能新增', '紀錄 › 全部 沒有新增按鈕', '加「＋ 新增紀錄」，先選類型', async n => {
      await go('#/rec?cat=all'); if (n && !document.querySelector('.fab')) document.querySelector('#app').insertAdjacentHTML('beforeend', '<a class="fab" href="#" data-logadd="any" data-cat="" data-date="' + today() + '">＋ 新增紀錄</a>'); }],
    ['詳情頁寫出是哪一隻貓', '看診、報告詳情看不出是哪一隻', '標題旁邊加貓咪標籤', async n => {
      const e = (await dbAll('events')).find(x => x.type === 'visit'); await go('#/event/' + e.id); if (!n) return;
      const w = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) if (/^\d{4}年\d+月\d+日/.test(t.data.trim())) { const s = document.createElement('span'); s.className = 'ctag'; s.style.marginLeft = '8px'; s.innerHTML = '<span class="avatar" style="width:18px;height:18px;font-size:8px;background:#6a4de0">摩</span>摩卡'; t.parentElement.append(s); break; } }],
    ['提醒可以延後', '今天沒空做，只能按已完成或一直顯示超過', '加「延後」，不會算成已完成', async n => {
      await go('#/supplies?tab=care'); if (n) askChoice('飲水機濾心', '超過 4 天', [{ k: 'd', label: '已完成', cls: 'primary' }, { k: '1', label: '明天再提醒' }, { k: '3', label: '3 天後再提醒' }, { k: '7', label: '1 週後再提醒' }]); else { const s = (await dbAll('supplies')).find(x => x.id === 'c1x'); openCareDone(s, () => {}); } }],
    ['體重打錯', '上次 4.55 kg，打成 9.5 kg 直接存', '和上次差超過 20% 先確認', async n => {
      await openWeightSheet('c1', null, true, {}); await sl(700); const i = top().querySelector('input[inputmode=decimal]'); i.value = '9.5'; i.dispatchEvent(new Event('input', { bubbles: true })); if (n) askConfirm('上次 4.55 kg，這次 9.5 kg，差很多，請確認是否正確', { ok: '正確，儲存', cancel: '回去修改' }); }],
    ['帶血排在前面', '「帶血」要往右滑才看得到', '需要注意的排前面', async n => {
      if (n) LOG_TYPES_PV(['正常', '軟便', '水便', '帶血', '黏液', '乾硬', '便秘', '有毛球']); await openLogSheet({ catId: 'c1', type: 'stool' }); }],
    ['今天到期', '今天要做的寫「剩餘 0 天」、首頁寫「快到期」', '寫「今天」', async n => {
      await go('#/supplies?tab=care'); const d = document.querySelectorAll('.crdays')[1]; if (!d) return; d.querySelector('b').innerHTML = n ? '今天' : '0<em>天</em>'; d.querySelector('small').textContent = n ? '到期' : '剩餘'; if (n) d.querySelector('b').style.fontSize = '18px'; const cs = document.querySelectorAll('.crow .crsub')[1]; if (cs) cs.textContent = '每 40 天 · 下次 ' + today().slice(5).replace('-', '/'); const bar = document.querySelectorAll('.crow .cprog2 i')[1]; if (bar) bar.style.width = '100%'; }],
  ];
  window.LOG_TYPES_PV = a => { for (const o of [typeof LOG !== 'undefined' ? LOG : null, typeof LOG_CFG !== 'undefined' ? LOG_CFG : null, typeof LOG_FORMS !== 'undefined' ? LOG_FORMS : null]) if (o?.stool) o.stool.tags = a; };
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;padding:8px;border-radius:14px;background:rgba(30,30,32,.95);color:#fff}
    .pvbar>div{display:grid;grid-template-columns:1fr 64px 64px;gap:6px}.pvbar select,.pvbar button{height:40px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px}
    .pvbar button.on{background:#1b64be;color:#fff}.pvbar p{margin:6px 4px 0;font-size:13px;line-height:1.5}
    body>#app,body .topbar,.sheet-ov.logfull{margin-top:0}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<div><select aria-label="項目">${L.map((x, k) => `<option value="${k + 1}">${k + 1}. ${x[0]}</option>`).join('')}</select><button type="button" data-v="now" class="${V === 'now' ? 'on' : ''}">目前</button><button type="button" data-v="new" class="${V !== 'now' ? 'on' : ''}">建議</button></div><p>${V === 'now' ? '目前：' + L[I - 1][1] : '建議：' + L[I - 1][2]}</p>`;
  document.body.append(bar); const se = bar.querySelector('select'); se.value = I;
  const nav = (i, v) => { const u = new URLSearchParams(window.CATLAB_Q || location.search); u.set('i', i); u.set('v', v); location.href = location.pathname + '?' + u; };
  se.onchange = () => nav(se.value, 'now'); bar.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => nav(I, b.dataset.v); });
  // 上方的說明列不要蓋住畫面：畫面整個往下移
  const push = () => { const h = bar.offsetHeight + 10; document.body.style.paddingTop = h + 'px'; st.textContent += `.topbar{top:${h}px !important}.sheet-ov{top:${h}px !important}.recstk{top:calc(var(--tbh, 56px) + ${h}px) !important}`; };
  (async () => { for (let i = 0; i < 60 && !(await dbAll('cats').catch(() => [])).length; i++) await sl(150); push(); await sl(800); try { await L[I - 1][3](V !== 'now'); } catch (e) { console.error('pvux', e); } })();
})();
