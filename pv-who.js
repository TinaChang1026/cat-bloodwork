'use strict';
/* v626 預覽：看診、報告詳情寫出是哪一隻貓（只在 demo.html?pv=who 載入，正式 App 不載入） */
(() => {
  const q = new URLSearchParams(window.CATLAB_Q || location.search); let V = q.get('v') || 'A', P = q.get('p') || 'v';
  const css = document.createElement('style'); css.textContent = `.pvw{position:fixed;left:10px;right:10px;bottom:calc(74px + env(safe-area-inset-bottom));z-index:999;display:flex;flex-direction:column;gap:6px;background:rgba(40,40,44,.94);padding:8px;border-radius:14px}
  .pvw div{display:flex;gap:6px}.pvw button{flex:1;height:36px;border:0;border-radius:9px;font:inherit;font-size:14px;background:#55555b;color:#fff}.pvw button.on{background:#fff;color:#1f6fd0}
  .pvrow{display:flex;align-items:center;gap:8px;min-width:0}.pvrow h2{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pvrow .ctag{flex:none}
  .evhead.pvc{display:flex}.evhead.pvc>div:not(.pvav){flex:1;min-width:0}.pvav{margin-left:auto;flex:none;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:12px;color:var(--text-2)}`;
  document.head.append(css);
  const paint = async () => {
    const hd = document.querySelector('#app .evhead'); if (!hd || hd.dataset.pv === V) return;
    const cat = (await dbAll('cats')).find(c => c.id === 'c1'), tag = catTagEl(cat), h2 = hd.querySelector('h2'), sub = hd.querySelector('.muted');
    hd.querySelectorAll('.ctag,.pvav').forEach(x => x.remove()); hd.classList.remove('pvc'); hd.dataset.pv = V;
    const row = (el) => { if (!el.parentElement.classList.contains('pvrow')) { const d = document.createElement('div'); d.className = 'pvrow'; el.before(d); d.append(el); } return el.parentElement; };
    if (V === 'A') row(sub).append(tag);
    if (V === 'B') row(h2).append(tag);
    if (V === 'C') { hd.classList.add('pvc'); hd.insertAdjacentHTML('beforeend', `<div class="pvav">${avatarHTML(cat, 40)}<span>${esc(cat.name)}</span></div>`); }
  };
  const catTagEl = c => { const s = document.createElement('span'); s.className = 'ctag'; s.innerHTML = `${avatarHTML(c, 16)}${esc(c.name)}`; return s; };
  const go = () => { location.hash = P === 'v' ? '#/event/v1' : '#/report/r1'; };
  const bar = document.createElement('div'); bar.className = 'pvw';
  const draw = () => { bar.innerHTML = `<div>${[['0', '目前'], ['A', 'A'], ['B', 'B'], ['C', 'C']].map(([k, t]) => `<button data-v="${k}" class="${V === k ? 'on' : ''}">${t}</button>`).join('')}</div><div>${[['v', '看診'], ['r', '檢查報告']].map(([k, t]) => `<button data-p="${k}" class="${P === k ? 'on' : ''}">${t}</button>`).join('')}</div>`; };
  bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.v) V = b.dataset.v; if (b.dataset.p) { P = b.dataset.p; go(); } draw(); paint(); };
  setTimeout(() => { if (q.get('bar') !== '0') document.body.append(bar); draw(); go(); new MutationObserver(paint).observe(document.querySelector('#app'), { childList: true, subtree: true }); paint(); }, 1500);
})();
