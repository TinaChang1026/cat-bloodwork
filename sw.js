const CACHE = 'catlab-v497';
// 辨識元件（pdf.js、Tesseract 與語言檔、PaddleOCR 與模型）放在獨立快取，改版時不刪，離線也能辨識
const LIB_CACHE = 'catlab-libs-v1';
// PaddleOCR 模型（paddle-model-ecology.bj.bcebos.com）由頁面自己存進同一個快取（importer.js modelFetch），這裡不重複存
const LIB_HOSTS = ['cdn.jsdelivr.net', 'tessdata.projectnaptha.com'];
const ASSETS = [
  './', './index.html', './style.css', './app.js', './icons.js', './chart.js', './importer.js', './supplies.js', './weight.js', './glossary.js', './log.js', './dropbox.js', './db.js', './items.js', './core.js', './views.js', './reports.js', './tabs.js', './forms.js', './settings.js', './restore.js', './nav.js', './hospital.js', './dups.js', './search.js', './docs.js', './brand.js', './manifest.webmanifest',
  './icons/icon-v275-192.png', './icons/icon-v275-512.png', './icons/touch-v275.png', './icons/icon-dog-v391-192.png', './icons/icon-dog-v391-512.png', './icons/touch-dog-v391.png'
];

// 新版先下載好、等待中；由頁面詢問使用者後再切換（見 app.js「有新版本」）
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== LIB_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 辨識元件：網址含版本號，內容不會變 → 快取優先，沒有才下載
  if (LIB_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.open(LIB_CACHE).then(async cache => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') cache.put(req, res.clone()).catch(() => {});
        return res;
      })
    );
    return;
  }

  if (url.origin !== location.origin) return;
  // v485 預覽頁（demo.html、preview.html、pv-*.js、demo-seed.js）不經過快取，永遠讀網路上的最新版
  if (/\/(demo|preview)\.html$|\/(pv-[\w-]+|demo-seed)\.(js|css)$/.test(url.pathname)) return;
  // App 本身：先用快取（可離線），同時在背景更新快取
  e.respondWith(
    caches.open(CACHE).then(async cache => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req).then(res => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
