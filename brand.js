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

/* 選擇畫面（v393 改成 iOS 設定風格）：上方大圖示預覽＋名稱，下面分組清單「寵物類型」（單選圈）、「App 外觀」（App 圖示、App 名稱 › 開面板選）。
   first＝第一次打開：「下一步」→ 第 2 頁加入主畫面的步驟（可跳過）；否則從設定進來（取消｜儲存） */
function openBrandSheet({ first = false } = {}) {
  const cur = brandGet();
  const st = cur ? { ...cur } : { pet: '', icon: 'cat', name: '' };
  let nameMode = cur ? (BRAND_NAMES.includes(cur.name) ? cur.name : 'custom') : '', customName = nameMode === 'custom' ? cur.name : '';
  const sa = brandStandalone();
  const nameNow = () => (nameMode === 'custom' ? customName.trim() : nameMode) || '萌寵日記';
  const radio = on => `<span class="birad${on ? ' on' : ''}">${on ? ic('check') : ''}</span>`;
  const ov = document.createElement('div');
  ov.className = 'sheet-ov brandov fullpg';
  ov.innerHTML = `<div class="sheet brandsheet">
    <div class="brpage" data-pg="1">
      ${first ? '' : `<div class="fphd"><button type="button" class="fpback" data-a="cancel" aria-label="返回">${ic('back')}</button></div>`}
      <div class="bihero"><img id="bipic" alt=""><h2 id="binm"></h2><p>${first ? '打造專屬的寵物日記' : sa ? '在這裡只會改變 app 裡顯示的名稱' : '改好後從 Safari 重新加入主畫面，主畫面圖示才會換'}</p></div>
      <div class="bihd">寵物類型</div>
      <div class="bilist" id="bipets"></div>
      <div class="bihd">App 外觀</div>
      <div class="bilist">
        <button type="button" class="birow" data-a="icon"><span class="bitx">App 圖示</span><img class="bithumb" id="bithumb" alt=""><span class="bichev">${ic('chevr')}</span></button>
        <button type="button" class="birow" data-a="name"><span class="bitx">App 名稱</span><span class="bival" id="bival"></span><span class="bichev">${ic('chevr')}</span></button>
      </div>
      ${!first && sa ? '<p class="bifoot">主畫面上的圖示與名稱在「加入主畫面」時就決定了。要換主畫面圖示，請先備份，再用 Safari 打開網址重新加入主畫面（新加入的 app 資料是空的，需要還原備份）。</p>' : ''}
      <input type="file" id="brfile" accept="image/*" hidden>
      <div class="brbar">${first ? '<button type="button" class="btn primary" data-a="ok" disabled>下一步</button>'
        : '<button type="button" class="btn" data-a="cancel">取消</button><button type="button" class="btn primary" data-a="ok">儲存</button>'}</div>
      ${first ? '<p class="bifoot center">所有偏好之後都可以在設定中調整</p>' : ''}
    </div>
    <div class="brpage" data-pg="2" hidden>
      <div class="fphd"><button type="button" class="fpback" data-a="prev" aria-label="上一步">${ic('back')}</button></div>
      <div class="bihero"><img id="brpic" alt=""><h2>加入主畫面</h2><p>從主畫面打開，用起來就像一般的 app</p></div>
      <div class="bihd">步驟</div>
      <ol class="bilist brsteps">
        <li><span class="brn">1</span><span class="brt"><b>點網址列旁的「⋯」</b><small>舊版 iOS 是畫面下方的分享按鈕</small></span><span class="bri">${ic('dots3')}</span></li>
        <li><span class="brn">2</span><span class="brt"><b>點「分享」</b><small>出現選單後往下滑</small></span><span class="bri">${ic('share')}</span></li>
        <li><span class="brn">3</span><span class="brt"><b>點「加入主畫面」</b><small>有「以網頁 App 開啟」請保持開啟</small></span><span class="bri">${ic('addsq')}</span></li>
        <li><span class="brn">4</span><span class="brt"><b>點「加入」，從主畫面打開</b><small id="brs4"></small></span><span class="bri">${ic('home')}</span></li>
      </ol>
      <p class="bifoot">主畫面 app 和 Safari 的資料是分開保存的，建議加入主畫面後，再從主畫面開始記錄。</p>
      <div class="brbar"><button type="button" class="btn tint" data-a="skip">跳過，直接使用網頁版</button></div>
    </div>
  </div>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 250); };
  const page = n => { $$('.brpage', ov).forEach(p => p.hidden = p.dataset.pg !== String(n)); $('.brandsheet', ov).scrollTop = 0; };
  const iconSrc = k => k === 'custom' ? st.img || '' : BRAND_ICONS[k].i192;
  const draw = () => {
    const src = iconSrc(st.icon) || BRAND_ICONS[st.pet || 'cat'].i192;
    $('#bipic', ov).src = src; $('#bithumb', ov).src = src;
    $('#binm', ov).textContent = nameNow(); $('#bival', ov).textContent = nameNow();
    $('#bipets', ov).innerHTML = ['cat', 'dog'].map(k => `<button type="button" class="birow" data-pet="${k}"><span class="biic biemo">${k === 'cat' ? '🐱' : '🐶'}</span><span class="bitx">${k === 'cat' ? '貓貓' : '狗狗'}</span>${radio(st.pet === k)}</button>`).join('');
    const okb = $('[data-a=ok]', ov); if (okb) okb.disabled = !st.pet || (st.icon === 'custom' && !st.img);
  };
  // 子面板：iOS 風格的單選清單（圖示：貓貓／狗狗／自訂照片；名稱：三個預設＋自訂）
  const pickSheet = (title, rowsHTML, wire) => {
    const so = document.createElement('div');
    so.className = 'sheet-ov bisub';
    so.innerHTML = `<div class="sheet"><div class="grab"></div><div class="bisubhd"><span></span><b>${title}</b><button type="button" class="bidone" data-x="done">完成</button></div>${rowsHTML}</div>`;
    document.body.appendChild(so);
    requestAnimationFrame(() => so.classList.add('on'));
    const shut = () => { so.classList.remove('on'); setTimeout(() => so.remove(), 220); draw(); };
    so.addEventListener('click', e => { if (e.target === so || e.target.closest('[data-x=done]')) return shut(); wire(e, so, shut); });
    return so;
  };
  const openIcon = () => {
    const rows = () => `<div class="bilist">${[['cat', '貓貓'], ['dog', '狗狗']].map(([k, l]) => `<button type="button" class="birow" data-ic="${k}"><img class="bithumb lead" src="${BRAND_ICONS[k].i192}" alt=""><span class="bitx">${l}</span>${radio(st.icon === k)}</button>`).join('')}
      <button type="button" class="birow" data-ic="custom">${st.img ? `<img class="bithumb lead" src="${st.img}" alt="">` : `<span class="bithumb lead biclip">${ic('clip')}</span>`}<span class="bitx">自訂<small>選擇照片或檔案</small></span>${radio(st.icon === 'custom' && st.img)}</button></div>`;
    pickSheet('App 圖示', rows(), (e, so, shut) => {
      const r = e.target.closest('[data-ic]'); if (!r) return;
      if (r.dataset.ic === 'custom') {
        const fi = $('#brfile', ov); fi.value = '';
        fi.onchange = async () => { const f = fi.files[0]; if (!f) return;
          try { st.img = await brandImgFrom(f); st.icon = 'custom'; shut(); } catch (err) { alert(err.message || '無法讀取照片'); } };
        fi.click(); return;
      }
      st.icon = r.dataset.ic; shut();
    });
  };
  const openName = () => {
    const html = `<div class="bilist">${BRAND_NAMES.map(n => `<button type="button" class="birow" data-nm="${esc(n)}"><span class="bitx">${esc(n)}</span>${radio(nameMode === n)}</button>`).join('')}
      <label class="birow bicus"><span class="bitx">自訂</span><input id="bicusin" maxlength="12" autocomplete="off" placeholder="例如：摩卡日記" value="${esc(customName)}">${radio(nameMode === 'custom')}</label></div>`;
    const so = pickSheet('App 名稱', html, (e, so, shut) => {
      const r = e.target.closest('[data-nm]'); if (r) { nameMode = r.dataset.nm; shut(); }
    });
    const inp = $('#bicusin', so);
    inp.addEventListener('focus', () => { nameMode = 'custom'; $$('.birad', so).forEach((x, i, all) => { x.classList.toggle('on', i === all.length - 1); x.innerHTML = i === all.length - 1 ? ic('check') : ''; }); });
    inp.addEventListener('input', () => { customName = inp.value; });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('[data-x=done]', so).click(); } });
  };
  ov.addEventListener('click', async ev => {
    const t = ev.target;
    const p = t.closest('[data-pet]');
    if (p) { const was = st.pet; st.pet = p.dataset.pet;
      if (was !== st.pet && st.icon !== 'custom') st.icon = st.pet;
      if (was !== st.pet && (!nameMode || BRAND_NAMES.includes(nameMode) && nameMode !== '萌寵日記')) nameMode = BRAND_DEF_NAME[st.pet];
      return draw(); }
    const a = t.closest('[data-a]')?.dataset.a;
    if (a === 'icon') return openIcon();
    if (a === 'name') return openName();
    if (a === 'cancel') return close();
    if (a === 'prev') return page(1);
    if (a === 'skip') { close(); toast(`已設定為「${brandName()}」`); return; }
    if (a === 'ok') {
      if (nameMode === 'custom' && !customName.trim()) { toast('請輸入 app 名稱'); return openName(); }
      const name = nameNow();
      const out = { pet: st.pet || 'cat', icon: st.icon, name };
      if (st.icon === 'custom' && st.img) out.img = st.img;
      if (!brandSet(out)) return alert('無法儲存設定（可能是私密瀏覽模式）');
      applyBrand();
      if (first && !sa) {   // 第二頁：加入主畫面的步驟
        $('#brpic', ov).src = brandIconSrc(out, 'i192');
        $('#brs4', ov).textContent = `主畫面會出現「${name}」`;
        return page(2);
      }
      close(); toast(first ? `已設定為「${name}」` : '已儲存');
      if (!first && location.hash.startsWith('#/settings')) goReplace(location.hash);
    }
  });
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
