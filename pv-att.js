'use strict';
/* 預覽「附件按鈕」三種版本用（只在 demo.html?pv=att 載入，正式 app 不載入）。
   畫面下方有切換列：選畫面、選版本 1／2／3。
   1＝一個「加入」按鈕，跳出 iPhone 系統選單；2＝一個「加入」按鈕，跳出自己做的選單；3＝目前（拍照＋照片或檔案 兩個按鈕）。
   不改原本的處理程式：1、2 都是觸發原本那兩個檔案欄位，選到的檔案照原本的流程加入。 */
(() => {
  let V = 1;
  const DOCS = 'application/pdf,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt';
  const SCREENS = [
    ['新增報告：自動辨識', '#/report/new?cat=c1'],
    ['新增報告：僅儲存原始報告', '#/report/new?cat=c1', () => document.querySelector('[data-other="arch"]')?.click()],
    ['編輯報告：原始報告', '#/report/r1', () => document.querySelector('#hdact')?.click()],
    ['看診紀錄：新增', '#/event/new?cat=c1&type=visit'],
    ['日常紀錄：面板', '#/event/f1', () => document.querySelector('#hdact')?.click()],
    ['文件：新增', '#/doc/new?cat=c1'],
    ['貓咪資料：血統證明', '#/cat/c1/edit', () => { const x = document.querySelector('input[name=pedigree][value=yes]'); if (x && !x.checked) x.closest('label').click(); }],
  ];
  const st = document.createElement('style');
  st.textContent = `
  .pvbar{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 76px);z-index:9000;display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center;
    padding:6px;border-radius:14px;background:rgba(30,30,32,.86);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff;font-size:13px;box-shadow:0 6px 24px rgba(0,0,0,.25)}
  body.formmode .pvbar{bottom:calc(env(safe-area-inset-bottom) + 84px)}
  .pvbar select{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;padding:0 8px;min-width:0;width:100%}
  .pvbar .vs{display:grid;grid-template-columns:repeat(3,36px);gap:4px}
  .pvbar .vs button{height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:15px;font-weight:500}
  .pvbar .vs button.on{background:#fff;color:#1b64be}
  .pvhide{display:none!important}
  .pickrow .pvone{grid-column:1/-1}
  .pvov{position:fixed;inset:0;z-index:9500}
  .pvmenu{position:fixed;z-index:9600;width:250px;border-radius:14px;background:rgba(250,250,250,.86);-webkit-backdrop-filter:blur(30px) saturate(1.8);backdrop-filter:blur(30px) saturate(1.8);
    box-shadow:0 10px 40px rgba(0,0,0,.2);overflow:hidden;transform-origin:top left;transform:scale(.25);opacity:0;transition:transform .32s cubic-bezier(.2,1.3,.4,1),opacity .18s}
  .pvmenu.up{transform-origin:bottom left}.pvmenu.show{transform:scale(1);opacity:1}
  .pvmenu button{display:grid;grid-template-columns:1fr 28px;align-items:center;width:100%;height:46px;padding:0 16px;border:0;border-top:.5px solid rgba(60,60,67,.18);background:none;color:#1c1c1e;font-size:17px;text-align:left}
  .pvmenu button:first-child{border-top:0}.pvmenu button:active{background:rgba(127,127,127,.18)}.pvmenu svg{width:22px;height:22px;justify-self:end}
  @media (prefers-color-scheme: dark){.pvmenu{background:rgba(44,44,46,.86)}.pvmenu button{color:#fff;border-top-color:rgba(84,84,88,.6)}}`;
  document.head.append(st);

  // 找出「拍照＋照片或檔案」成對的按鈕
  const pairs = () => [...document.querySelectorAll('label')].filter(l => l.querySelector(':scope > input[type=file][capture]')).map(cam => {
    const box = cam.parentElement;
    const other = [...box.children].find(x => x !== cam && x.tagName === 'LABEL' && x.querySelector(':scope > input[type=file]:not([capture])'));
    return other ? { cam, other, camIn: cam.querySelector('input'), otherIn: other.querySelector('input') } : null;
  }).filter(Boolean);
  const PLUS = () => ic('plus');
  const setLabel = (el, txt) => {   // 換掉圖示與文字，保留 input
    const small = el.querySelector('small');
    [...el.childNodes].forEach(n => { if (n.nodeType === 3 || (n.nodeType === 1 && n.tagName !== 'INPUT')) n.remove(); });
    el.insertAdjacentHTML('afterbegin', PLUS() + (small ? `<small>${txt}</small>` : txt));
  };
  let menuEl, ovEl;
  const closeMenu = () => { menuEl?.remove(); ovEl?.remove(); menuEl = ovEl = null; };
  const openMenu = (btn, p) => {
    closeMenu();
    const orig = p.otherIn.getAttribute('accept') || '';
    const onlyImg = /^image\/\*$/.test(orig);
    const items = [['照片圖庫', 'photo', () => { p.otherIn.setAttribute('accept', /video/.test(orig) || !orig ? 'image/*,video/*' : 'image/*'); p.otherIn.click(); }],
      ['拍照', 'camera', () => p.camIn.click()]];
    if (!onlyImg) items.push(['選擇檔案', 'folder', () => { p.otherIn.setAttribute('accept', DOCS); p.otherIn.click(); }]);
    ovEl = document.createElement('div'); ovEl.className = 'pvov'; ovEl.onclick = closeMenu;
    menuEl = document.createElement('div'); menuEl.className = 'pvmenu';
    menuEl.innerHTML = items.map(([t, i], k) => `<button type="button" data-k="${k}"><span>${t}</span>${ic(i)}</button>`).join('');
    menuEl.querySelectorAll('button').forEach(b => b.onclick = () => {
      items[+b.dataset.k][2]();
      setTimeout(() => { orig ? p.otherIn.setAttribute('accept', orig) : p.otherIn.removeAttribute('accept'); closeMenu(); }, 400);
    });
    document.body.append(ovEl, menuEl);
    const r = btn.getBoundingClientRect(), h = items.length * 46, up = r.bottom + h + 16 > innerHeight - 90;
    menuEl.classList.toggle('up', up);
    menuEl.style.left = Math.max(8, Math.min(r.left, innerWidth - 258)) + 'px';
    menuEl.style.top = (up ? r.top - h - 8 : r.bottom + 8) + 'px';
    requestAnimationFrame(() => menuEl.classList.add('show'));
  };
  const apply = () => {
    for (const p of pairs()) {
      if (p.cam.dataset.pvv === String(V)) continue;
      // 先還原
      p.cam.dataset.pvv = String(V);
      p.cam.classList.remove('pvhide'); p.other.classList.remove('pvhide', 'pvone');
      p.cam.parentElement.querySelectorAll(':scope > .pvadd').forEach(x => x.remove());
      if (!p.other.dataset.pvorig) p.other.dataset.pvorig = p.other.innerHTML.replace(/<input[^>]*>/, '');
      else { const inp = p.otherIn; p.other.innerHTML = p.other.dataset.pvorig; p.other.append(inp); }
      if (V === 3) continue;
      p.cam.classList.add('pvhide');
      if (V === 1) { setLabel(p.other, '加入'); p.other.classList.add('pvone'); continue; }
      // V === 2：原本兩個按鈕藏起來，換成一個按鈕開自己的選單
      p.other.classList.add('pvhide');
      const b = document.createElement('button'); b.type = 'button'; b.className = p.other.className.replace(/\bpvhide\b/, '') + ' pvadd pvone';
      b.innerHTML = p.other.dataset.pvorig; setLabel(b, '加入');
      b.onclick = e => { e.preventDefault(); openMenu(b, p); };
      p.other.after(b);
    }
  };
  new MutationObserver(() => apply()).observe(document.body, { childList: true, subtree: true });

  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select aria-label="畫面">${SCREENS.map(([t], i) => `<option value="${i}">${t}</option>`).join('')}</select>
    <div class="vs">${[1, 2, 3].map(v => `<button type="button" data-v="${v}">${v}</button>`).join('')}</div>`;
  document.body.append(bar);
  const mark = () => bar.querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', +b.dataset.v === V));
  bar.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { V = +b.dataset.v; mark(); document.querySelectorAll('[data-pvv]').forEach(x => delete x.dataset.pvv); apply(); });
  const go = i => {
    const [, url, after] = SCREENS[i];
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    location.hash = '#/settings/x';
    // 換畫面後把附件按鈕捲到畫面中間
    const show = () => { const p = pairs().find(x => x.cam.offsetParent || x.other.offsetParent || x.cam.parentElement.querySelector('.pvadd')?.offsetParent);
      const el = p && (p.cam.parentElement); if (el) el.scrollIntoView({ block: 'center' }); };
    setTimeout(() => { location.hash = url; setTimeout(() => { if (after) after(); setTimeout(show, 700); }, 700); }, 80);
  };
  bar.querySelector('select').onchange = e => go(+e.target.value);
  mark();
  // 預覽一打開就到第一個畫面
  const start = () => { if (document.querySelector('#app')?.children.length) go(0); else setTimeout(start, 300); };
  setTimeout(start, 1200);
})();
