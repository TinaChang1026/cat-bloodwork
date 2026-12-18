'use strict';
/* v612 預覽：點文字輸入框、鍵盤跳出來時的顯示位置（只在 demo.html?pv=kb 載入，正式 App 不載入）
   使用者：文字輸入框一點下去，鍵盤彈出來時整個畫面跳到奇怪的位置。格子應該在螢幕上方，清單剛好可以完整呈現。
   ?v=now|A|B|C  &s=畫面  &kb=1（截圖用：畫一個假鍵盤，電腦上看效果） */
(() => {
  const q = new URLSearchParams(window.CATLAB_Q || location.search), V = q.get('v') || 'B', S = q.get('s') || 'img', FAKE = q.get('kb') === '1';
  const VS = {
    now: ['目前', '點進去後清單接在格子下面，iPhone 鍵盤跳出來時畫面會被系統再捲一次，格子常常被推到畫面外面。'],
    A: ['A 格子移到上方＋清單接在下面', '格子捲到標題列下面，清單接在格子下面，高度剛好到鍵盤上緣（項目多可以在清單裡捲動）。頁面下方不夠捲時自動補空白。'],
    B: ['B 打開輸入畫面（推薦）', '點有建議的格子會打開一個輸入畫面：最上面是欄位名稱、格子、「完成」，下面整個都是清單，鍵盤上緣剛好接住。不受原本頁面捲動影響，最穩定。'],
    C: ['C 格子移到上方＋建議在鍵盤上方一排', '格子捲到標題列下面，建議變成鍵盤正上方一排可以左右滑的標籤，原本的頁面不會被清單推開。'],
  };
  const SC = {
    img: ['影像檢查：名稱（你截圖的那一格）', '#/report/new?cat=c1&kind=imaging', 'manual', 'input[name=title]'],
    lab: ['檢查報告：醫院', '#/report/new?cat=c1&kind=imaging', 'manual', 'input[name=rep_lab]'],
    note: ['檢查報告：備註（沒有清單的格子）', '#/report/new?cat=c1&kind=imaging', 'manual', 'textarea[name=note]'],
    ex: ['血液檢查：其他項目名稱', '#/report/new?cat=c1&kind=blood', 'manual', 'input.exn'],
    vclinic: ['看診：看診醫院', '#/event/new?cat=c1&type=visit', '', 'input[name=vclinic]'],
    vdoc: ['看診：看診醫師', '#/event/new?cat=c1&type=visit', '', 'input[name=vdoc]'],
    vtitle: ['看診：事由', '#/event/new?cat=c1&type=visit', '', 'input[name=title]'],
    doc: ['文件：文件名稱', '#/doc/new?cat=c1', '', 'input[name=doc_ttl]'],
    rem: ['提醒：名稱（面板）', '#/cat/c1', 'rem', 'input[name=rem_nm]'],
    store: ['庫存：購買通路', '#/supply/new', 'buy', 'input[name=store]'],
  };
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.9);display:grid;grid-template-columns:1fr 1fr;gap:6px}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px}
    .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 56px);z-index:100002;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.9);color:#fff;font-size:13px;line-height:1.5}
    .pvnote b{color:#ffd60a;font-weight:500}
    body.pvkbf .pvbar, body.pvkbf .pvnote, body.pvtyping .pvbar, body.pvtyping .pvnote{display:none}
    body.pvsafari .kbov .kbls{padding-bottom:64px}
    .fakekb{position:fixed;left:0;right:0;bottom:0;height:var(--fkb,300px);z-index:100005;background:#d1d3d9;border-top:1px solid #b9bcc3;display:flex;align-items:center;justify-content:center;color:#6b6e75;font-size:15px}
    @media (prefers-color-scheme: dark){.fakekb{background:#2c2c2e;border-color:#3a3a3c;color:#98989d}}
    /* B 輸入畫面 */
    .kbov{position:fixed;left:0;right:0;top:0;height:100vh;z-index:100003;background:var(--bg);display:flex;flex-direction:column}
    .kbov .kbhd{display:grid;grid-template-columns:1fr auto;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top) + 10px) 16px 8px}
    .kbov .kbhd b{font-size:14px;font-weight:400;color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .kbov .kbhd button{height:32px;padding:0 14px;border-radius:16px;border:0;background:var(--accent);color:#fff;font:inherit;font-size:15px;font-weight:500}
    .kbov .kbin{margin:0 16px;display:grid;grid-template-columns:1fr 44px;height:44px;border:1px solid var(--line);border-radius:10px;background:var(--surface);overflow:hidden}
    .kbov .kbin input,.kbov .kbin textarea{border:0!important;outline:none!important;box-shadow:none!important;border-radius:0!important;background:none;font:inherit;font-size:16px;padding:0 12px;color:var(--text);min-width:0;text-align:left;height:42px}
    .kbov .kbin button{border:0;background:none;color:var(--text-2);font-size:13px}
    .kbov .kbls{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;margin:12px 16px 0;padding-bottom:12px}
    .kbov .kbls .kbcard{background:var(--surface);border:1px solid var(--line);border-radius:14px;overflow:hidden}
    .kbov .kbls .kbt{font-size:14px;color:var(--text-2);margin:0 4px 8px}
    .kbov .kbls button{display:block;width:100%;min-height:48px;border:0;background:none;text-align:left;padding:0 16px;font:inherit;font-size:16px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .kbov .kbls button + button{border-top:1px solid var(--line)}
    .kbov .kbls .kbem{padding:14px 16px;color:var(--text-2);font-size:14px}
    /* C 鍵盤上方一排 */
    .kbchips{position:fixed;left:0;right:0;z-index:100004;display:flex;gap:8px;overflow-x:auto;padding:8px 12px;background:var(--surface);border-top:1px solid var(--line);-webkit-overflow-scrolling:touch;scrollbar-width:none}
    .kbchips::-webkit-scrollbar{display:none}
    .kbchips button{flex:none;height:36px;padding:0 14px;border-radius:18px;border:1px solid var(--line);background:var(--surface-2);color:var(--text);font:inherit;font-size:15px;white-space:nowrap}
    body.pvc .sugg{display:none!important}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="版本">${Object.entries(VS).map(([k, v]) => `<option value="${k}" ${k === V ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>
    <select aria-label="畫面">${Object.entries(SC).map(([k, v]) => `<option value="${k}" ${k === S ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>`;
  document.body.append(bar);
  const go = (v, s) => { const u = new URLSearchParams(window.CATLAB_Q || location.search); u.set('v', v); u.set('s', s); location.href = location.pathname + '?' + u + SC[s][1]; };
  const [sv, ss] = bar.querySelectorAll('select');
  sv.onchange = () => go(sv.value, ss.value); ss.onchange = () => go(sv.value, ss.value);
  const note = document.createElement('div'); note.className = 'pvnote'; note.innerHTML = `<b>${VS[V][0]}</b>：${VS[V][1]}點「${SC[S][0].split('：').pop()}」試試看。<i style="opacity:.7">（點一下收起）</i>`; document.body.append(note);
  note.onclick = () => note.hidden = true;

  /* ---------- 共用：鍵盤上緣、標題列下緣（畫面上的座標） ---------- */
  const KBH = 300;
  // Safari（不是主畫面 App）鍵盤上方還有網址列和「自動填寫」列，會蓋住頁面下面約 56px
  const SAFE = navigator.standalone ? 8 : 64;
  if (!navigator.standalone) document.body.classList.add('pvsafari');
  document.addEventListener('focusin', e => { if (e.target.matches && e.target.matches('input, textarea') && !e.target.closest('.pvbar')) document.body.classList.add('pvtyping'); });
  document.addEventListener('focusout', () => setTimeout(() => { const a = document.activeElement; if (!(a && a.matches && a.matches('input, textarea'))) document.body.classList.remove('pvtyping'); }, 250));
  const vvTop = () => (window.visualViewport ? visualViewport.offsetTop : 0);
  const kbTop = () => FAKE && document.body.classList.contains('pvkbf') ? innerHeight - KBH : (window.visualViewport ? visualViewport.offsetTop + visualViewport.height : innerHeight);
  const headBottom = () => { const tb = document.querySelector('.topbar'); const b = tb && tb.getClientRects().length ? tb.getBoundingClientRect().bottom : 0; return Math.max(b, vvTop() + (b ? b - Math.min(b, vvTop()) : 0)); };
  let fk = null;
  const fakeKb = on => { if (!FAKE) return; document.body.classList.toggle('pvkbf', on); if (on && !fk) { fk = document.createElement('div'); fk.className = 'fakekb'; fk.style.setProperty('--fkb', KBH + 'px'); fk.textContent = '（鍵盤）'; document.body.append(fk); } if (fk) fk.hidden = !on; };
  const TXT = 'input:not([type]), input[type=text], input[type=search], textarea';
  const isTxt = t => t && t.matches && t.matches(TXT) && !t.closest('.kbov') && !t.closest('.pvbar') && !t.readOnly;
  const labelOf = t => (t.closest('label.field')?.querySelector('span')?.textContent || t.closest('.frow, .rent-row, .arow')?.querySelector('span')?.textContent || t.getAttribute('aria-label') || t.placeholder || '輸入').replace(/[​*＊]/g, '').trim();
  // 格子移到標題列下面（A、C、以及 B 沒有清單的格子）：頁面下面不夠捲就先補空白
  let pad = null;
  const ensurePad = () => { if (!pad) { pad = document.createElement('div'); pad.className = 'kbpad'; pad.style.height = innerHeight + 'px'; } const host = document.querySelector('.sheet-ov.on .sheet') || document.querySelector('#app') || document.body; if (pad.parentNode !== host) host.append(pad); };
  const dropPad = () => setTimeout(() => { const a = document.activeElement; if (!(a && isTxt(a))) pad?.remove(); }, 200);
  const toTop = t => {
    const sh = t.closest('.sheet');
    const align = () => {
      if (document.activeElement !== t) return;
      const r = (t.closest('label.field') || t.closest('.frow, .rent-row, .arow') || t).getBoundingClientRect();   // 欄位名稱也要看得到
      if (sh) { const sr = sh.getBoundingClientRect(); const d = r.top - Math.max(sr.top, vvTop()) - 56; if (Math.abs(d) > 4) sh.scrollTop += d; return; }
      // 標題列（固定在上方）有出現在看得到的範圍裡，就對齊到它下面；看不到就對齊到最上面
      const tb = document.querySelector('.topbar'), vt = vvTop();
      const tbB = tb && tb.getClientRects().length ? tb.getBoundingClientRect().bottom - vt : 0;
      const d = (r.top - vt) - (Math.max(0, tbB) + 12); if (Math.abs(d) > 4) window.scrollBy(0, d);
    };
    ensurePad(); fakeKb(true);
    const until = Date.now() + 1500;   // 點下去 1.5 秒內：iPhone 鍵盤動畫、系統自己捲動之後都再對齊一次
    const again = () => { if (Date.now() < until && document.activeElement === t) { align(); fitList(t); } };
    if (window.visualViewport) { visualViewport.addEventListener('resize', again); visualViewport.addEventListener('scroll', again); setTimeout(() => { visualViewport.removeEventListener('resize', again); visualViewport.removeEventListener('scroll', again); }, 1600); }
    [0, 120, 360, 650, 1000, 1400].forEach(ms => setTimeout(() => { align(); fitList(t); }, ms));
  };
  const fitList = t => { const box = t.nextElementSibling; if (!box || !box.classList.contains('sugg') || box.hidden) return; const top = box.getBoundingClientRect().top; box.style.maxHeight = Math.max(96, kbTop() - top - SAFE) + 'px'; };
  if (window.visualViewport) { visualViewport.addEventListener('resize', () => { const a = document.activeElement; if (a && isTxt(a) && V !== 'now') fitList(a); }); }

  /* ---------- 清單資料（和正式版一樣：用過的內容＋預設） ---------- */
  const listOf = async t => { const k = t.dataset.hist; if (!k) return null; const l = await histVals(k).catch(() => []); const m = new Map(); l.forEach((v, i) => { const kk = String(v).toLowerCase(), o = m.get(kk); if (o) o.n++; else m.set(kk, { v: String(v), n: 1, i }); }); return [...m.values()].sort((a, b) => b.n - a.n || a.i - b.i); };
  const filt = (l, s) => { const t = s.trim().toLowerCase(); let m = l.filter(x => x.v.toLowerCase() !== t); if (t) m = m.filter(x => x.v.toLowerCase().includes(t)).sort((a, b) => (a.v.toLowerCase().startsWith(t) ? 0 : 1) - (b.v.toLowerCase().startsWith(t) ? 0 : 1)); return m; };
  const setVal = (t, v) => { t.value = v; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); };

  /* ---------- A ---------- */
  if (V === 'A') {
    document.addEventListener('focusin', e => { if (isTxt(e.target)) toTop(e.target); });
    document.addEventListener('focusout', () => { dropPad(); setTimeout(() => { if (!isTxt(document.activeElement)) fakeKb(false); }, 200); });
  }

  /* ---------- C ---------- */
  if (V === 'C') {
    document.body.classList.add('pvc');
    let chips = null, cur = null, all = [];
    const place = () => { if (chips) chips.style.top = (kbTop() - chips.offsetHeight) + 'px'; };
    const draw = () => { if (!chips || !cur) return; const m = filt(all, cur.value); chips.hidden = !m.length; chips.innerHTML = m.slice(0, 30).map((x, i) => `<button type="button" data-i="${i}">${esc(x.v)}</button>`).join(''); chips._m = m; chips.scrollLeft = 0; place(); };
    document.addEventListener('focusin', async e => {
      const t = e.target; if (!isTxt(t)) return; toTop(t); cur = t;
      if (!t.dataset.hist) { if (chips) chips.hidden = true; return; }
      all = await listOf(t) || [];
      if (!chips) { chips = document.createElement('div'); chips.className = 'kbchips'; document.body.append(chips);
        chips.addEventListener('mousedown', ev => ev.preventDefault()); chips.addEventListener('touchstart', () => {}, { passive: true });
        chips.addEventListener('click', ev => { const b = ev.target.closest('button[data-i]'); if (!b || !cur) return; setVal(cur, chips._m[+b.dataset.i].v); draw(); }); }
      draw(); [120, 360, 650].forEach(ms => setTimeout(place, ms));
    });
    document.addEventListener('input', e => { if (e.target === cur) draw(); });
    document.addEventListener('focusout', () => { dropPad(); setTimeout(() => { if (!isTxt(document.activeElement)) { if (chips) chips.hidden = true; cur = null; fakeKb(false); } }, 200); });
    if (window.visualViewport) { visualViewport.addEventListener('resize', place); visualViewport.addEventListener('scroll', place); }
  }

  /* ---------- B ---------- */
  if (V === 'B') {
    // 有清單的格子：點一下打開輸入畫面（原本的格子不跳鍵盤）；沒有清單的格子照 A 移到上方
    const mark = root => (root.querySelectorAll ? root.querySelectorAll('input[data-hist]') : []).forEach(i => { if (!i._kbB) { i._kbB = true; i.readOnly = true; i.classList.add('kbro'); } });
    mark(document); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches?.('input[data-hist]')) mark({ querySelectorAll: () => [n] }); mark(n); } }))).observe(document.documentElement, { childList: true, subtree: true });
    const st2 = document.createElement('style'); st2.textContent = 'input.kbro{color:var(--text)!important;-webkit-user-select:none;user-select:none}input.kbro + .sugg{display:none!important}'; document.head.append(st2);
    let ov = null;
    const fit = () => { if (!ov) return; const vv = window.visualViewport; ov.style.top = (vv ? vv.offsetTop : 0) + 'px'; ov.style.height = (FAKE ? innerHeight - KBH : vv ? vv.height : innerHeight) + 'px'; };
    if (window.visualViewport) { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); }
    const open = async t => {
      if (ov) return;
      fakeKb(true);
      ov = document.createElement('div'); ov.className = 'kbov'; ov.setAttribute('role', 'dialog');
      ov.innerHTML = `<div class="kbhd"><b>${esc(labelOf(t))}</b><button type="button" data-k="ok">完成</button></div>
        <div class="kbin"><input type="text" autocomplete="off" enterkeyhint="done" placeholder="${esc(t.placeholder || '')}" maxlength="${t.maxLength > 0 ? t.maxLength : 60}" aria-label="${esc(labelOf(t))}"><button type="button" data-k="clr">清除</button></div>
        <div class="kbls"></div>`;
      document.body.append(ov); fit();
      const inp = ov.querySelector('input'), ls = ov.querySelector('.kbls');
      inp.value = t.value; inp.focus();   // 一定要在點擊的同一個動作裡 focus，iPhone 才會跳出鍵盤
      const all = await listOf(t) || [];
      const draw = () => { const m = filt(all, inp.value); ls._m = m;
        ls.innerHTML = m.length ? `<div class="kbt">${inp.value.trim() ? '符合的內容' : '輸入過的內容'}</div><div class="kbcard">${m.map((x, i) => `<button type="button" data-i="${i}">${esc(x.v)}</button>`).join('')}</div>` : inp.value.trim() ? '' : '<div class="kbcard"><div class="kbem">還沒有輸入過的內容</div></div>'; ls.scrollTop = 0; };
      draw();
      const close = v => { if (v != null) setVal(t, v); ov.remove(); ov = null; fakeKb(false); };
      inp.addEventListener('input', draw);
      inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); close(inp.value); } });
      ov.addEventListener('mousedown', ev => { if (ev.target.closest('button')) ev.preventDefault(); });
      ov.addEventListener('click', ev => {
        const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.k === 'ok') return close(inp.value);
        if (b.dataset.k === 'clr') { inp.value = ''; draw(); inp.focus(); return; }
        if (b.dataset.i != null) close(ls._m[+b.dataset.i].v);
      });
    };
    document.addEventListener('click', e => { const t = e.target.closest?.('input.kbro'); if (t) { e.preventDefault(); open(t); } }, true);
    document.addEventListener('focusin', e => { if (isTxt(e.target) && !e.target.dataset.hist) toTop(e.target); });
    document.addEventListener('focusout', () => { dropPad(); setTimeout(() => { if (!ov && !isTxt(document.activeElement)) fakeKb(false); }, 200); });
  }

  /* ---------- 打開畫面 ---------- */
  const prep = () => {
    const [, hash, act, sel] = SC[S];
    if (location.hash !== hash) location.hash = hash; else route();
    setTimeout(async () => {
      if (act === 'manual') document.querySelector('[data-other=manual]')?.click();
      if (act === 'rem') openRemSheet('c1', null, () => {});
      if (act === 'buy') document.querySelectorAll('details').forEach(d => { if (d.querySelector('input[name=store]')) d.open = true; });
      if (act === 'manual' && S === 'ex') setTimeout(() => document.querySelector('#exadd, [data-exadd], .cdadd')?.click(), 500);
      if (FAKE) setTimeout(() => {   // 截圖用：自動點那一格
        const t = document.querySelector(sel); if (!t) return;
        t.scrollIntoView({ block: 'end' }); window.scrollBy(0, 120);
        if (V === 'B' && t.classList.contains('kbro')) t.click(); else t.focus();
      }, 900);
    }, 900);
  };
  const t0 = Date.now(), wait = () => (document.querySelector('.cathead, .catrow, #app > *') || Date.now() - t0 > 6000) ? setTimeout(prep, 600) : setTimeout(wait, 200);
  wait();
})();
