'use strict';
/* 預覽「記換貓砂時，對得上的定期事項一次列出」用（只在 demo.html?pv=care 載入，正式 app 不載入）。
   示範資料：定期事項「換貓砂（長）」還有 8 天、「換貓砂（方）」還有 25 天。情境：在日常紀錄記了一筆「換貓砂」並儲存。
   目前＝一個一個跳確認視窗（真的呼叫 app 的 askCareDone）。
   A＝一個面板列出全部，每項一個勾選框（預設勾最快到期的那個），按一次「已完成」。
   B＝一個面板列出全部，點哪一個就完成哪一個（另有「全部都完成」）。
   A、B 只改畫面，按下去只會跳提示，不改資料。 */
(() => {
  let V = 'A';
  const T = today();
  const ITEMS = [{ id: 'pvl', name: '換貓砂（長）', cycleDays: 40, last: -32 }, { id: 'pvs', name: '換貓砂（方）', cycleDays: 40, last: -15 }];
  const seed = async () => {
    for (let i = 0; i < 60; i++) { try { if (await dbGet('supplies', 'c2x')) break; } catch {} await new Promise(r => setTimeout(r, 200)); }
    await dbDel('supplies', 'c2x').catch(() => {});
    for (const x of ITEMS) await dbPut('supplies', { id: x.id, name: x.name, icon: 'cycle', mode: 'cycle', cycleDays: x.cycleDays, lastDone: addDays(T, x.last) });
  };
  const left = x => daysBetween(T, addDays(addDays(T, x.last), x.cycleDays));
  const leftTxt = x => { const d = left(x); return d > 0 ? `還有 ${d} 天` : d === 0 ? '今天到期' : `已超過 ${-d} 天`; };
  const sheet = inner => {
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    const ov = document.createElement('div'); ov.className = 'sheet-ov';
    ov.innerHTML = `<form class="sheet rstock usesheet pvcare" role="dialog" aria-label="定期事項" data-pv="1"><div class="grab"></div>
      <div class="ushd"><span class="supic" aria-hidden="true">${ic('cycle')}</span>
        <div class="usnm"><b>換貓砂</b><div class="muted small">${sDate(T)} 已記錄</div></div></div>
      ${inner}</form>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('on'));
    const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); };
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-a=cancel]')) close(); });
    return { ov, close };
  };
  const showA = () => {
    const soon = ITEMS.reduce((a, b) => left(a) <= left(b) ? a : b);
    const { ov, close } = sheet(`<div class="ushint">也完成了這些定期事項嗎？</div>
      <div class="uslist pvlist">${ITEMS.map(x => `<label class="pvck"><span class="ust"><b>${x.name}</b><small>${leftTxt(x)}</small></span><input type="checkbox" value="${x.id}" ${x === soon ? 'checked' : ''} aria-label="${x.name}"></label>`).join('')}</div>
      ${cbarHTML('已完成', { cancel: '不用', ox: 'type="button" data-a="ok"' })}`);
    const ok = ov.querySelector('[data-a=ok]');
    const sync = () => { const n = ov.querySelectorAll('.pvck input:checked').length; ok.disabled = !n; ok.textContent = n > 1 ? `${n} 項已完成` : '已完成'; };
    ov.querySelectorAll('.pvck input').forEach(i => i.onchange = sync); sync();
    ok.onclick = () => { close(); toast('預覽：勾的事項會標記完成，下次從今天起算'); };
  };
  const showB = () => {
    const { ov, close } = sheet(`<div class="ushint">也完成了哪個定期事項？</div>
      <div class="uslist usechoice">${ITEMS.map(x => `<button type="button" data-pk="${x.id}"><span class="usic">${ic('cycle')}</span><span class="ust"><b>${x.name}</b><small>${leftTxt(x)}</small></span><span class="usv">已完成</span></button>`).join('')}
        <button type="button" data-pk="all"><span class="usic">${ic('check')}</span><span class="ust"><b>全部都完成</b><small>${ITEMS.length} 項</small></span><span class="usv"></span></button></div>
      ${cbarHTML(null, { cancel: '不用' })}`);
    ov.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { close(); toast('預覽：' + (b.dataset.pk === 'all' ? '全部' : b.querySelector('b').textContent) + '標記完成'); });
  };
  const go = async () => {
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    location.hash = '#/settings/x'; await new Promise(r => setTimeout(r, 80));
    location.hash = '#/rec?sec=daily'; await new Promise(r => setTimeout(r, 900));
    if (V === '0') { askCareDone({ id: 'pvev', catId: 'c1', type: 'custom', title: '換貓砂', date: T, tags: [] }); }
    else if (V === 'A') showA(); else showB();
  };
  const st = document.createElement('style');
  st.textContent = `
  .pvcare .pvlist{display:block}
  .pvcare .pvck{display:grid;grid-template-columns:minmax(0,1fr) 28px;align-items:center;gap:12px;min-height:64px;padding:10px 16px;box-sizing:border-box}
  .pvcare .pvck + .pvck{border-top:1px solid var(--line)}
  .pvcare .pvck .ust{display:flex;flex-direction:column;gap:2px;min-width:0}
  .pvcare .pvck .ust b{font-weight:400;font-size:16px}
  .pvcare .pvck .ust small{color:var(--text-2);font-size:13px}
  .pvcare .pvck input{width:24px;height:24px;margin:0;justify-self:end;accent-color:var(--accent)}
  .pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:99999;display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center;
    padding:6px;border-radius:14px;background:rgba(30,30,32,.86);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff;font-size:13px;box-shadow:0 6px 24px rgba(0,0,0,.25)}
  .pvbar .pvt{padding:0 8px;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .pvbar .vs{display:grid;grid-template-columns:repeat(3,44px);gap:4px}
  .pvbar .vs button{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;font-weight:500}
  .pvbar .vs button.on{background:#fff;color:#1b64be}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<span class="pvt">記了「換貓砂」之後</span>
    <div class="vs"><button type="button" data-v="0">目前</button><button type="button" data-v="A">A</button><button type="button" data-v="B">B</button></div>`;
  document.body.append(bar);
  const mark = () => bar.querySelectorAll('.vs button').forEach(b => b.classList.toggle('on', b.dataset.v === V));
  bar.querySelectorAll('.vs button').forEach(b => b.onclick = () => { V = b.dataset.v; mark(); go(); });
  mark();
  seed().then(() => setTimeout(go, 600));
})();
