'use strict';
/* v496 預覽：記日常紀錄時「要不要一起完成定期事項」的確認視窗用詞（只在 demo.html?pv=ask 載入，正式 app 不載入）。
   上方選版本與情況，按「再看一次」重新打開視窗。用正式 app 的確認視窗（askConfirm1）。 */
(() => {
  const N = '全盆換砂', NEXT = '2027/01/16';
  const SIT = [['due', '今天到期'], ['soon', '還沒到期（3 天後）'], ['over', '已經超過 2 天'], ['times', '一天好幾次（今天完成 1/2 次）']];
  const dueTxt = { due: '今天到期', soon: '3 天後到期', over: '已經超過 2 天' };
  const VERS = [['0', '目前'], ['1', '1 你的版本'], ['2', '2 標題＋下次日期'], ['3', '3 問句當標題']];
  const ask = (v, s) => {
    if (s === 'times') {
      if (v === '0') return [`定期事項的「${N}」今天已完成 1 / 2 次，要把這次算進去嗎？`, { ok: '已完成', cancel: '不用' }];
      if (v === '1') return [`將「定期事項」中的「${N}」同步記一次完成？\n今天已完成 1 / 2 次`, { ok: '確認', cancel: '取消' }];
      if (v === '2') return [`「${N}」今天已完成 1 / 2 次，要把這次也算進去嗎？`, { title: '同步完成定期事項', ok: '確認', cancel: '取消' }];
      return [`這是定期事項，今天已完成 1 / 2 次。記這一次後是 2 / 2 次。`, { title: `也記一次「${N}」？`, ok: '記一次', cancel: '不用' }];
    }
    if (v === '0') return [`定期事項的「${N}」${s === 'due' ? '今天到期' : s === 'soon' ? '3 天後' : '超過 2 天'}，要一起標記為已完成嗎？\n下次會從 2026/12/07 開始算。`, { ok: '已完成', cancel: '不用' }];
    if (v === '1') return [`將「定期事項」中的「${N}」同步標記為已完成？\n${dueTxt[s]} · 下次 ${NEXT}`, { ok: '確認', cancel: '取消' }];
    if (v === '2') return [`「${N}」${dueTxt[s]}，要一起標記為已完成嗎？\n下次：${NEXT}`, { title: '同步完成定期事項', ok: '確認', cancel: '取消' }];
    return [`這是定期事項，${dueTxt[s]}。標記完成後，下次是 ${NEXT}。`, { title: `也完成「${N}」？`, ok: '標記完成', cancel: '不用' }];
  };
  const NOTE = {
    0: '目前：第二行「下次會從 12/07 開始算」不好懂；按鈕 不用｜已完成',
    1: '1：你給的寫法；第二行改成「今天到期 · 下次 2027/01/16」；按鈕 取消｜確認',
    2: '2：粗體標題「同步完成定期事項」＋一句問句＋「下次：日期」；按鈕 取消｜確認',
    3: '3：問句當粗體標題「也完成「全盆換砂」？」＋一句說明；按鈕 不用｜標記完成（按鈕直接說做什麼）',
  };
  let V = '1', S = 'due';
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:6px;align-items:center;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvbar button{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;padding:0 10px}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 96px);z-index:100001;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}`;
  document.head.append(st);
  const show = () => {
    document.querySelectorAll('.confirm-ov').forEach(x => x.remove());
    const [m, o] = ask(V, S); askConfirm1(m, o);
    let n = document.querySelector('.pvnote'); if (!n) { n = document.createElement('div'); n.className = 'pvnote'; document.body.append(n); } n.textContent = NOTE[V];
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvv" aria-label="版本">${VERS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
    <select id="pvs" aria-label="情況">${SIT.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><button type="button">再看一次</button>`;
  document.body.append(bar);
  bar.querySelector('#pvv').value = V;
  bar.querySelector('#pvv').onchange = e => { V = e.target.value; show(); };
  bar.querySelector('#pvs').onchange = e => { S = e.target.value; show(); };
  bar.querySelector('button').onclick = show;
  setTimeout(() => { location.hash = '#/rec?sec=daily'; setTimeout(show, 1200); }, 1500);
})();
