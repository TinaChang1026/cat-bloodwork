'use strict';
/* v612 預覽：手動輸入報告時，CBC／生化只列常用的項目（只在 demo.html?pv=man 載入，正式 App 不載入）
   使用者：「手動輸入報告時，現在會列出全部 94 個項目」是什麼意思 → 做前後對比 */
(() => {
  const q = new URLSearchParams(window.CATLAB_Q || location.search), V = q.get('v') || 'A';
  const VS = {
    now: ['目前', '手動輸入血液報告時，CBC 30 項、生化 37 項全部列出來（其他分類收起）。很多是別台儀器才有的項目（例如 RDW-SD、GRA、MID、間接膽紅素），要一直往下滑才找得到要填的。'],
    A: ['A 只列常用項目', 'CBC、生化只列你常用儀器（IDEXX ProCyte、Catalyst）報告上有的項目。其他項目收在每個分類最下面的「＋ 顯示其他 N 項」，點了才出現。已經填了數值的項目一定會顯示。照片辨識讀到的項目也照常顯示。'],
  };
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.9)}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px}
    .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 56px);z-index:100002;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.9);color:#fff;font-size:13px;line-height:1.5}
    .pvnote b{color:#ffd60a;font-weight:500}
    body.pvtyping .pvbar, body.pvtyping .pvnote{display:none}
    .irow.pvhid{display:none!important}
    .pvmore{margin:10px 0 4px}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="版本">${Object.entries(VS).map(([k, v]) => `<option value="${k}" ${k === V ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>`;
  document.body.append(bar);
  bar.querySelector('select').onchange = e => { const u = new URLSearchParams(window.CATLAB_Q || location.search); u.set('v', e.target.value); location.href = location.pathname + '?' + u + '#/report/new?cat=c1&kind=blood'; };
  const note = document.createElement('div'); note.className = 'pvnote';
  note.innerHTML = `<b>${VS[V][0]}</b>：${VS[V][1]}<i style="opacity:.7">（點一下收起）</i>`; document.body.append(note);
  note.onclick = () => note.hidden = true;
  document.addEventListener('focusin', e => { if (e.target.matches?.('input, textarea') && !e.target.closest('.pvbar')) document.body.classList.add('pvtyping'); });
  document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches?.('input, textarea')) document.body.classList.remove('pvtyping'); }, 250));
  if (!location.hash || location.hash === '#/') location.hash = '#/report/new?cat=c1&kind=blood';
  if (V !== 'A') return;
  const common = () => new Set(['procyte', 'catalyst'].flatMap(id => (REP_TPLS[id]?.rows || []).map(r => r[1]).filter(Boolean)));
  const apply = () => {
    const set = common();
    document.querySelectorAll('details.group').forEach(d => {
      if (!['CBC', '生化'].includes(d.dataset.g) || d._pvman) return;
      d._pvman = true;
      const rows = [...d.querySelectorAll('.irow')];
      const hide = rows.filter(r => !set.has(r.dataset.key) && !(r.querySelector('.val')?.value || '').trim());
      if (!hide.length) return;
      hide.forEach(r => r.classList.add('pvhid'));
      const box = document.createElement('div'); box.className = 'pvmore';
      box.innerHTML = gAddBtn(`顯示其他 ${hide.length} 項`, 'type="button"');
      box.querySelector('button').onclick = () => { hide.forEach(r => r.classList.remove('pvhid')); box.remove(); };
      d.querySelector('.items').append(box);
    });
  };
  new MutationObserver(apply).observe(document.documentElement, { childList: true, subtree: true });
})();
