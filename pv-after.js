'use strict';
/* 預覽「修改後」用：在真的 app 畫面上套用建議的排版（只在 demo.html?pv=1 載入，正式 app 不載入）。 */
(() => {
  const TITLES = [[/^報告詳情$/, '檢查報告'], [/^.+ · 看診$/, '看診紀錄'], [/^編輯報告$/, '編輯檢查報告'], [/^.+ · 編輯看診紀錄$/, '編輯看診紀錄'], [/^.+ · 新增看診紀錄$/, '新增看診紀錄'], [/^.+ · 新增報告$/, '新增檢查報告']];
  const optFix = root => root.querySelectorAll('.field > span, .frow > span, label > span, .lsec > span, h4, .flabel').forEach(sp => {
    for (const n of [...sp.childNodes]) if (n.nodeType === 3 && /（選填）/.test(n.nodeValue)) {
      n.nodeValue = n.nodeValue.replace('（選填）', ''); const s = document.createElement('small'); s.className = 'opt'; s.textContent = '選填'; n.after(s);
    }
  });
  const fixPage = () => {
    const t = $('#title'); if (t) for (const [re, v] of TITLES) if (re.test(t.textContent)) t.textContent = v;
    // 報告詳情：標題卡和看診一樣（不寫「· 報告」，備註另成一張卡）
    const hd = $('.card.rephd');
    if (hd && !hd.dataset.pv) {
      hd.dataset.pv = 1;
      const m = hd.querySelector('.evhead .muted'); if (m) m.textContent = m.textContent.replace(' · 報告', '');
      const bd = hd.querySelector('.evhead > .badge');   // 異常徽章移到日期後面，名稱有整行可以顯示
      if (bd && m) { const s = document.createElement('span'); s.className = 'pvflag ' + (bd.classList.contains('bad') ? 'bad' : bd.classList.contains('good') ? 'good' : ''); s.textContent = bd.textContent; m.append(' · ', s); bd.style.display = 'none'; }
      const note = hd.querySelector('.rhnote');
      if (note) { const c = document.createElement('div'); c.className = 'card'; c.innerHTML = '<h3>備註</h3><div class="evnote"></div>'; c.querySelector('.evnote').textContent = note.textContent; note.remove(); const ref = $('.card.linkcard') || hd; ref.after(c); }
    }
    // 看診詳情：不寫「· 看診」
    $$('.card.evhead:not(.rephd):not([data-pv])').forEach(h => { h.dataset.pv = 1; const m = h.querySelector('.muted'); if (m && / · 看診$/.test(m.textContent)) m.textContent = m.textContent.replace(/ · 看診$/, ''); });
    // 同一天的檢查報告：和「同一天的看診紀錄」一樣的列（圖示＋標題＋日期）
    $$('.card.linkcard a.rcard:not([data-pv])').forEach(async a => {
      a.dataset.pv = 1; const id = decodeURIComponent((a.getAttribute('href') || a.dataset.lkh || '').split('/report/')[1]?.split('?')[0] || '');
      const r = id && await dbGet('reports', id); if (!r) return;
      const bd = a.querySelector('.badge'), badge = bd ? ` · <span class="pvflag ${bd.classList.contains('bad') ? 'bad' : bd.classList.contains('good') ? 'good' : ''}">${esc(bd.textContent)}</span>` : '';
      const row = document.createElement('a'); row.className = 'evrow'; row.href = a.getAttribute('href') || a.dataset.lkh;
      row.innerHTML = `<span class="evi" aria-hidden="true">${icOf(repKind(r).icon)}</span><div style="flex:1;min-width:0"><b>${esc(repTitle(r))}</b><div class="muted">${fmtDate(r.date)}${badge}</div></div>`;
      a.replaceWith(row);
    });
    // 同一天的看診紀錄：名稱寫醫院＋事由，第二行只有日期時間
    $$('.card.linkcard a.evrow:not([data-pv])').forEach(async a => {
      a.dataset.pv = 1; const id = (a.getAttribute('href') || a.dataset.lkh || '').split('/event/')[1]?.split('?')[0];
      const e = id && await dbGet('events', id); if (!e) return;
      const t = a.querySelector('b'); if (t && e.type === 'visit') t.textContent = visitName(e);
      a.querySelectorAll('.muted, small, .small').forEach(x => { x.textContent = x.textContent.replace(/ · 看診$/, ''); });
    });
    optFix($('#app'));
  };
  // 日常紀錄整頁畫面：標題列和其他頁一樣，欄位放進白色卡片
  const fixSheet = ov => {
    if (ov.dataset.pv) return; ov.dataset.pv = 1;
    const f = ov.querySelector('form.sheet'), hd = f.querySelector('.fphd'), tt = f.querySelector('.fptitle');
    if (hd && tt) { const h = document.createElement('h1'); h.className = 'pvh'; h.textContent = tt.querySelector('h2').textContent; hd.append(h); tt.remove(); }
    const card = document.createElement('div'); card.className = 'card pvcard';
    const kids = [...f.children].filter(k => !k.matches('.fphd, .grab, .cbar, .delbtn, .sbbtns, [data-a], .lbtns') && !k.querySelector('[data-a="save"]'));
    if (kids.length) { kids[0].before(card); kids.forEach(k => card.append(k)); }
    optFix(ov);
    new MutationObserver(() => optFix(ov)).observe(ov, { childList: true, subtree: true });
  };
  const mo = new MutationObserver(() => { fixPage(); $$('.sheet-ov.fullpg').forEach(fixSheet); });
  mo.observe(document.body, { childList: true, subtree: true });
})();
