'use strict';
/* v387 App 圖示與名稱：第一次打開時問「家裡是貓貓還是狗狗」，選圖示（貓貓／狗狗／自訂照片）與名稱（萌寵日記、貓咪日記、狗狗日記、自訂）。
   存在這支手機的 localStorage catlab-brand { pet, icon, name, img }（img＝自訂圖示 512 JPEG dataURL），不備份。
   iPhone 主畫面的圖示與名稱是「加入主畫面」那一刻從網頁讀的（apple-touch-icon、apple-mobile-web-app-title），加入後就不能改；
   主畫面 app 的資料和 Safari 分開，所以選好後把選擇寫進網址（?pet=&ic=&nm=），主畫面 app 第一次打開時從網址讀回來 */
const BRAND_KEY = 'catlab-brand';
const BRAND_ICONS = {
  cat: { touch: 'icons/touch-v275.png', i192: 'icons/icon-v275-192.png', i512: 'icons/icon-v275-512.png' },
  dog: { touch: 'icons/touch-dog-v391.png', i192: 'icons/icon-dog-v391-192.png', i512: 'icons/icon-dog-v391-512.png' },
};
const BRAND_NAMES = ['萌寵日記', '貓咪日記', '狗狗日記'];
const BRAND_DEF_NAME = { cat: '貓咪日記', dog: '狗狗日記' };
function brandGet() { try { const b = JSON.parse(localStorage.getItem(BRAND_KEY) || 'null'); return b && typeof b === 'object' ? b : null; } catch { return null; } }
function brandSet(b) { try { localStorage.setItem(BRAND_KEY, JSON.stringify(b)); return true; } catch { return false; } }
const brandName = () => (brandGet()?.name || '').trim() || '貓咪日記';
const brandStandalone = () => !!(navigator.standalone || matchMedia('(display-mode: standalone)').matches);
const brandIconSrc = (b, size = 'touch') => (b?.icon === 'custom' && b.img) ? b.img : (BRAND_ICONS[b?.icon] || BRAND_ICONS.cat)[size];
const absURL = u => new URL(u, location.href).href;

function applyBrand() {
  const b = brandGet() || {}, name = brandName();
  document.title = name;
  const meta = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (meta) meta.content = name;
  const touch = document.querySelector('link[rel="apple-touch-icon"]'); if (touch) touch.href = brandIconSrc(b, 'touch');
  const fav = document.querySelector('link[rel="icon"]'); if (fav) fav.href = brandIconSrc(b, 'i192');
  if (!brandGet()) return;
  // 選擇寫進網址：加入主畫面時 iPhone 用目前的網址當主畫面 app 的起始網址
  const qs = new URLSearchParams(); qs.set('pet', b.pet || 'cat'); qs.set('ic', b.icon || 'cat'); qs.set('nm', name);
  const start = location.pathname + '?' + qs.toString();
  if (!brandStandalone() && location.search !== '?' + qs.toString()) { try { history.replaceState(history.state, '', start + location.hash); } catch {} }
  const man = document.querySelector('link[rel="manifest"]');
  if (man) {
    const i192 = absURL(brandIconSrc(b, 'i192')), i512 = absURL(brandIconSrc(b, 'i512'));
    const m = { name, short_name: name, lang: 'zh-Hant', start_url: absURL(start), scope: absURL('./'), display: 'standalone',
      background_color: '#f6f5f2', theme_color: '#f6f5f2',
      icons: [{ src: i192, sizes: '192x192', type: 'image/png' }, { src: i512, sizes: '512x512', type: 'image/png' }] };
    if (b.icon === 'custom') m.icons = [{ src: b.img, sizes: '512x512', type: 'image/jpeg' }];
    man.href = 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify(m));
  }
}

// 主畫面 app 第一次打開：從網址讀回在 Safari 選的圖示與名稱（自訂照片放不進網址，主畫面的圖示已經是那張）
function brandFromURL() {
  if (brandGet()) return false;
  const q = new URLSearchParams(location.search), pet = q.get('pet');
  if (pet !== 'cat' && pet !== 'dog') return false;
  const ic = ['cat', 'dog', 'custom'].includes(q.get('ic')) ? q.get('ic') : pet;
  brandSet({ pet, icon: ic, name: (q.get('nm') || '').trim().slice(0, 20) || BRAND_DEF_NAME[pet] });
  return true;
}

// 自訂圖示：照片從中間裁成正方形，512×512 JPEG
async function brandImgFrom(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('無法讀取照片')); i.src = url; });
    const s = Math.min(im.naturalWidth, im.naturalHeight), cv = document.createElement('canvas'); cv.width = cv.height = 512;
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512);
    g.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, 512, 512);
    const d = cv.toDataURL('image/jpeg', 0.86); cv.width = cv.height = 0; return d;
  } finally { URL.revokeObjectURL(url); }
}

/* 選擇畫面：first＝第一次打開（①選圖示與名稱→「下一步」→②加入主畫面的步驟，可以跳過）；否則從設定進來（取消｜儲存）
   v392 排版：所有格子同一條左右邊線，寵物 2 欄、圖示 3 欄、名稱 4 欄都等寬；選取時藍框＋右上角勾勾，沒選的勾勾保留位置 */
function openBrandSheet({ first = false } = {}) {
  const cur = brandGet();
  const st = cur ? { ...cur } : { pet: '', icon: 'cat', name: '' };
  let nameMode = cur ? (BRAND_NAMES.includes(cur.name) ? cur.name : 'custom') : '';
  const sa = brandStandalone();
  const tick = `<span class="brtick">${ic('check')}</span>`;
  const ov = document.createElement('div');
  ov.className = 'sheet-ov brandov fullpg';
  ov.innerHTML = `<div class="sheet brandsheet">
    <div class="brpage" data-pg="1">
      ${first ? '' : `<div class="fphd"><button type="button" class="fpback" data-a="cancel" aria-label="返回">${ic('back')}</button></div>`}
      ${first ? '<div class="brstep">1 / 2</div>' : ''}
      <h2 class="brhd">家裡是貓貓還是狗狗呢？</h2>
      <p class="brsub">${first ? '選好後也可以在「設定 → 顯示與外觀」更改' : sa ? '在這裡只會改變 app 裡顯示的名稱' : '改好後從 Safari 重新加入主畫面，主畫面圖示才會換'}</p>
      <div class="brgrid brpet">${['cat', 'dog'].map(k => `<button type="button" data-pet="${k}">${tick}<img src="${BRAND_ICONS[k].i192}" alt=""><span>${k === 'cat' ? '貓貓' : '狗狗'}</span></button>`).join('')}</div>
      <div class="brrest">
        <div class="brlbl">App 圖示</div>
        <div class="brgrid bricon">
          ${['cat', 'dog'].map(k => `<button type="button" data-ic="${k}">${tick}<img src="${BRAND_ICONS[k].i192}" alt=""><span>${k === 'cat' ? '貓貓' : '狗狗'}</span></button>`).join('')}
          <button type="button" data-ic="custom">${tick}<span class="brcus" id="brcus"></span><span>自訂</span></button>
        </div>
        <input type="file" id="brfile" accept="image/*" hidden>
        <div class="brlbl">App 名稱</div>
        <div class="brnames">${[...BRAND_NAMES, 'custom'].map(n => `<button type="button" data-nm="${esc(n)}">${n === 'custom' ? '自訂' : esc(n)}</button>`).join('')}</div>
        <input class="brcustom" id="brname" maxlength="12" autocomplete="off" placeholder="輸入名稱，例如：摩卡日記" hidden>
        ${!first && sa ? '<p class="brnote">主畫面上的圖示與名稱在「加入主畫面」時就決定了。要換主畫面圖示，請先備份，再用 Safari 打開網址重新加入主畫面（新加入的 app 資料是空的，需要還原備份）。</p>' : ''}
      </div>
      <div class="brbar">${first ? '<button type="button" class="btn primary" data-a="ok" disabled>下一步</button>'
        : '<button type="button" class="btn" data-a="cancel">取消</button><button type="button" class="btn primary" data-a="ok">儲存</button>'}</div>
    </div>
    <div class="brpage" data-pg="2" hidden>
      <div class="fphd"><button type="button" class="fpback" data-a="prev" aria-label="上一步">${ic('back')}</button></div>
      <div class="brstep">2 / 2</div>
      <div class="brprev"><img id="brpic" alt=""><span id="brpnm"></span></div>
      <h2 class="brhd">加入主畫面</h2>
      <p class="brsub">從主畫面打開，畫面更完整，用起來就像一般的 app</p>
      <ol class="brsteps">
        <li><span class="brn">1</span><span class="brt"><b>點網址列旁的「⋯」</b><small>舊版 iOS 是畫面下方的分享按鈕</small></span><span class="bri">${ic('dots3')}</span></li>
        <li><span class="brn">2</span><span class="brt"><b>點「分享」</b><small>出現選單後往下滑</small></span><span class="bri">${ic('share')}</span></li>
        <li><span class="brn">3</span><span class="brt"><b>點「加入主畫面」</b><small>有「以網頁 App 開啟」請保持開啟</small></span><span class="bri">${ic('addsq')}</span></li>
        <li><span class="brn">4</span><span class="brt"><b>點「加入」，從主畫面打開</b><small id="brs4"></small></span><span class="bri">${ic('home')}</span></li>
      </ol>
      <p class="brnote">主畫面 app 和 Safari 的資料是分開保存的，建議加入主畫面後，再從主畫面開始記錄。</p>
      <div class="brbar"><button type="button" class="btn tint" data-a="skip">跳過，直接使用網頁版</button></div>
    </div>
  </div>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 250); };
  const page = n => { $$('.brpage', ov).forEach(p => p.hidden = p.dataset.pg !== String(n)); $('.brandsheet', ov).scrollTop = 0; };
  const draw = () => {
    $$('[data-pet]', ov).forEach(b => b.classList.toggle('on', b.dataset.pet === st.pet));
    $('.brrest', ov).hidden = !st.pet;
    $$('[data-ic]', ov).forEach(b => b.classList.toggle('on', b.dataset.ic === st.icon));
    $('#brcus', ov).innerHTML = st.img ? `<img src="${st.img}" alt="">` : ic('clip');
    $$('[data-nm]', ov).forEach(b => b.classList.toggle('on', b.dataset.nm === nameMode));
    $('#brname', ov).hidden = nameMode !== 'custom';
    const okb = $('[data-a=ok]', ov); if (okb) okb.disabled = !st.pet || (st.icon === 'custom' && !st.img && !(cur && cur.icon === 'custom'));
  };
  if (nameMode === 'custom') $('#brname', ov).value = cur.name || '';
  ov.addEventListener('click', async ev => {
    const t = ev.target;
    const p = t.closest('[data-pet]');
    if (p) { const was = st.pet; st.pet = p.dataset.pet;
      if (was !== st.pet && st.icon !== 'custom') st.icon = st.pet;
      if (was !== st.pet && (!nameMode || BRAND_NAMES.includes(nameMode) && nameMode !== '萌寵日記')) nameMode = BRAND_DEF_NAME[st.pet];
      return draw(); }
    const i = t.closest('[data-ic]');
    if (i) { if (i.dataset.ic === 'custom') { $('#brfile', ov).value = ''; $('#brfile', ov).click(); if (st.img) st.icon = 'custom'; } else st.icon = i.dataset.ic; return draw(); }
    const n = t.closest('[data-nm]');
    if (n) { nameMode = n.dataset.nm; draw(); if (nameMode === 'custom') $('#brname', ov).focus(); return; }
    const a = t.closest('[data-a]')?.dataset.a;
    if (a === 'cancel') return close();
    if (a === 'prev') return page(1);
    if (a === 'skip') { close(); toast(`已設定為「${brandName()}」`); return; }
    if (a === 'ok') {
      const name = nameMode === 'custom' ? $('#brname', ov).value.trim() : nameMode;
      if (!name) { toast('請輸入 app 名稱'); return $('#brname', ov).focus(); }
      const out = { pet: st.pet, icon: st.icon, name };
      if (st.icon === 'custom' && (st.img || cur?.img)) out.img = st.img || cur.img;
      if (!brandSet(out)) return alert('無法儲存設定（可能是私密瀏覽模式）');
      applyBrand();
      if (first && !sa) {   // 第二頁：加入主畫面的步驟
        $('#brpic', ov).src = brandIconSrc(out, 'i192'); $('#brpnm', ov).textContent = name;
        $('#brs4', ov).textContent = `主畫面會出現「${name}」`;
        return page(2);
      }
      close(); toast(first ? `已設定為「${name}」` : '已儲存');
      if (!first && location.hash.startsWith('#/settings')) goReplace(location.hash);
    }
  });
  $('#brfile', ov).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { st.img = await brandImgFrom(f); st.icon = 'custom'; draw(); } catch (err) { alert(err.message || '無法讀取照片'); }
  };
  draw();
}

// 第一次打開：沒有設定過、手機上也還沒有貓咪資料時才問（舊使用者不打擾）
async function brandFirstRun() {
  if (brandFromURL()) { applyBrand(); return; }
  if (brandGet()) return;
  try { localStorage.setItem('catlab-brand-t', '1'); localStorage.removeItem('catlab-brand-t'); } catch { return; }
  const cats = await dbAll('cats').catch(() => [1]);
  if (cats.length) return;
  if (document.querySelector('.sheet-ov')) return;
  openBrandSheet({ first: true });
}
applyBrand();
