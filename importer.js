'use strict';
/* 從照片／PDF／文字檔讀出血檢數值。
   PDF 用 pdf.js 讀文字；照片和掃描的 PDF 用 Tesseract.js 做文字辨識（OCR）。
   兩個函式庫第一次使用時才從網路下載。 */

const LIB = {
  pdf: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs',
  pdfWorker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs',
  tess: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',
  // PaddleOCR.js（瀏覽器版 PaddleOCR，ONNX Runtime Web 執行；模型從 PaddlePaddle 官方伺服器下載）
  paddle: 'https://cdn.jsdelivr.net/npm/@paddleocr/paddleocr-js@0.4.2/+esm',
  ort: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.26.0/dist/',
};
// 可選的 PaddleOCR 模型（det = 找文字位置、rec = 認字）
const PADDLE_MODELS = {
  p6s: ['PP-OCRv6_small_det', 'PP-OCRv6_small_rec'],
  p6t: ['PP-OCRv6_tiny_det', 'PP-OCRv6_tiny_rec'],
  p5m: ['PP-OCRv5_mobile_det', 'PP-OCRv5_mobile_rec'],
};
// 模型檔自己存在 Cache Storage（和 sw.js 的 LIB_CACHE 同一個，改版不會刪），不靠 Service Worker：
// 第一次打開 app、Service Worker 還沒接手時下載的模型也會存起來；之後更新 app 不用重新下載
const MODEL_CACHE = 'catlab-libs-v1';
const modelURL = name => `https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/${name}_onnx_infer.tar`;
const _dl = new Map();
function reportDownload() {
  let got = 0, total = 0;
  _dl.forEach(s => { got += s.got; total += s.total || s.got; });
  _progress(`下載辨識模型 ${(got / 1e6).toFixed(0)} / ${(total / 1e6).toFixed(0)} MB（只有第一次需要）`, total ? got / total : undefined);
}
async function modelFetch(url) {
  let cache = null;
  try {
    cache = await caches.open(MODEL_CACHE);
    const hit = await cache.match(url, { ignoreVary: true });
    if (hit) return hit;
  } catch (e) { console.warn('讀不到模型快取', e); }
  const res = await fetch(url);
  if (!res.ok || !res.body || typeof TransformStream === 'undefined') return res;
  const st = { got: 0, total: +res.headers.get('content-length') || 0 };
  _dl.set(url, st); reportDownload();
  const counted = res.body.pipeThrough(new TransformStream({
    transform(chunk, c) { st.got += chunk.byteLength; reportDownload(); c.enqueue(chunk); },
    flush() { st.done = true; },
  }));
  const headers = { 'content-type': res.headers.get('content-type') || 'application/octet-stream' };
  if (!cache) return new Response(counted, { headers });
  const [a, b] = counted.tee();
  cache.put(url, new Response(b, { headers })).catch(e => console.warn('模型存不進快取', e));
  return new Response(a, { headers });
}
// 這個引擎的模型是不是已經存在手機裡（設定頁顯示用）
async function modelCached(model) {
  try {
    const cache = await caches.open(MODEL_CACHE);
    const hits = await Promise.all(PADDLE_MODELS[model].map(n => cache.match(modelURL(n), { ignoreVary: true })));
    return hits.every(Boolean);
  } catch { return false; }
}
// 文字偵測的大小上限（見 getPaddle）
const PADDLE_LIMITS = {
  p6s: { textDetLimitSideLen: 1280, textDetLimitType: 'max', textDetMaxSideLimit: 1600, textDetectionBatchSize: 1, textRecognitionBatchSize: 1 },
  p6t: { textDetLimitSideLen: 960, textDetLimitType: 'max', textDetMaxSideLimit: 1600, textDetectionBatchSize: 1, textRecognitionBatchSize: 1 },
  p5m: { textDetLimitSideLen: 960, textDetLimitType: 'max', textDetMaxSideLimit: 1600, textDetectionBatchSize: 1, textRecognitionBatchSize: 1 },
};
const _paddle = {};
// v597 輕量辨識（使用者：用原本的辨識模式但稍微減輕一點）：同一個 small 模型，文字偵測縮到 960（上限 1280）、照片縮到 1600 px
const PADDLE_LITE = { textDetLimitSideLen: 960, textDetMaxSideLimit: 1280 };
function getPaddle(model, lite = false) {
  return _paddle[model + (lite ? 'L' : '')] ||= (async () => {
    _dl.clear();
    navigator.storage?.persist?.().catch(() => {});   // 請系統不要在空間不足時自動清掉模型
    const cached = await modelCached(model);
    _progress(cached ? '載入辨識模型（已存在手機裡，不用網路）…' : '準備下載辨識模型（只有第一次需要）…');
    const { PaddleOCR } = await import(LIB.paddle);
    const [det, rec] = PADDLE_MODELS[model];
    try {
      return await PaddleOCR.create({
        textDetectionModelName: det, textRecognitionModelName: rec, fetch: modelFetch,
        ortOptions: { backend: 'wasm', wasmPaths: LIB.ort, numThreads: self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1 },
        // v215：預設會把照片放大到長邊 4000 px 去找文字，記憶體跟著照片大小暴增（實測 2400 px 照片多用約 1.2 GB），
        // iPhone 上 App 直接被系統關掉。限制在 1280 px（快速模型 960 px）、一次認一個文字框：多用的記憶體少約 75%，結果相同、也比較快
        ...PADDLE_LIMITS[model], ...(lite ? PADDLE_LITE : {}),
      });
    } catch (e) {
      // 存在手機裡的模型載入失敗：多半是上次下載中斷、檔案不完整，清掉讓下次重新下載（v210）
      if (cached) { await dropModelCache(model); e.message = `${e.message || e}（已清除手機裡的模型，下次會重新下載）`; }
      throw e;
    }
  })().catch(e => { delete _paddle[model + (lite ? 'L' : '')]; throw e; });
}
async function dropModelCache(model) {
  try { const c = await caches.open(MODEL_CACHE); await Promise.all(PADDLE_MODELS[model].map(n => c.delete(modelURL(n), { ignoreVary: true }))); } catch {}
}
// 辨識失敗後放掉這個引擎（釋放記憶體），換下一個引擎時才不會兩個模型同時佔著記憶體
function dropPaddle(model) {
  [model, model.replace(/L$/, '') + 'L'].forEach(k => { const p = _paddle[k]; delete _paddle[k]; p?.then(o => { try { o?.dispose?.(); } catch {} }).catch(() => {}); });
}
// v491 辨識完（整批照片做完）立刻釋放辨識模型與 Tesseract，下次辨識再從手機裡的快取載入
async function releaseOcr() {
  Object.keys(_paddle).forEach(dropPaddle);
  const ws = Object.keys(_workers).map(k => { const p = _workers[k]; delete _workers[k]; return p; });
  await Promise.all(ws.map(p => Promise.resolve(p).then(w => w?.terminate?.()).catch(() => {})));
}
const freeCanvas = c => { if (c) c.width = c.height = 0; };
// 縮到長邊 max（本來就比較小就直接用原畫布）
function fitCanvas(src, max) {
  const k = max / Math.max(src.width, src.height);
  if (k >= 1) return src;
  const c = document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c;
}
// PaddleOCR 的結果是一個個文字框（座標＋文字＋信心分數），依高度排成一列一列
function paddleRows(items) {
  const boxes = items.filter(it => it.text && it.text.trim()).map(it => {
    const xs = it.poly.map(p => p[0]), ys = it.poly.map(p => p[1]);
    const y0 = Math.min(...ys), y1 = Math.max(...ys);
    return { t: it.text.trim(), x: Math.min(...xs), x1: Math.max(...xs), y: (y0 + y1) / 2, h: y1 - y0, s: it.score };
  }).sort((a, b) => a.y - b.y);
  const rows = [];
  for (const b of boxes) {
    const r = rows.find(r => Math.abs(r.y - b.y) < Math.min(r.h, b.h) * 0.5);
    if (r) { r.bs.push(b); r.y = (r.y * (r.bs.length - 1) + b.y) / r.bs.length; r.h = Math.max(r.h, b.h); } else rows.push({ y: b.y, h: b.h, bs: [b] });
  }
  return rows.sort((a, b) => a.y - b.y).map(r => r.bs.sort((a, b) => a.x - b.x));
}
// 回傳排好的文字；信心分數低的文字框另外記下來，畫面上請使用者核對
let _lowConf = [];
// v598 照片上下切成 3 條（每條上下多留一點重疊），一條一條辨識再依位置拼回來（使用者：用原本的然後切成 3 條，試著讓它用更少記憶體）。
// 每條用 960 的文字偵測尺寸：直式照片時和整張用 1280 的解析度一樣，但每次處理的畫素只有約 1/3。
// 重疊處：每條只留中心點落在自己負責範圍（切線到切線）裡的文字框；切到一半的文字框中心會落在範圍外，由另一條的完整版本取代。
const STRIPS = 3;
async function paddleCanvas(canvas, model) {
  const W = canvas.width, H = canvas.height, n = H >= 900 && H >= W * 0.9 ? STRIPS : 1;
  const ocr = await getPaddle(model, n > 1 || _lowMem === 'lite');
  const ov = Math.max(60, Math.round(H * 0.05)), cut = i => Math.round(H * i / n), items = [];
  for (let i = 0; i < n; i++) {
    _progress(n > 1 ? `辨識文字中（第 ${i + 1}/${n} 段）…` : '辨識文字中…', n > 1 ? i / n : undefined);
    const y0 = Math.max(0, cut(i) - ov), y1 = Math.min(H, cut(i + 1) + ov);
    const own0 = i ? cut(i) : -Infinity, own1 = i < n - 1 ? cut(i + 1) : Infinity;
    let c = canvas;
    if (n > 1) { c = document.createElement('canvas'); c.width = W; c.height = y1 - y0; c.getContext('2d').drawImage(canvas, 0, y0, W, y1 - y0, 0, 0, W, y1 - y0); }
    try {
      const [res] = await ocr.predict(c);
      (res.items || []).forEach(it => {
        const poly = it.poly.map(([x, y]) => [x, y + y0]), ys = poly.map(p => p[1]), cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        if (cy >= own0 && cy < own1) items.push({ ...it, poly });
      });
    } finally { if (c !== canvas) freeCanvas(c); }
  }
  const rows = paddleRows(items);
  rows.flat().forEach(b => { if (b.s < 0.9 && /\d/.test(b.t)) _lowConf.push(b.t); });
  return rows.map(r => r.map(b => b.t).join('  ')).join('\n');
}
// 辨識引擎：預設 PaddleOCR small；下載或執行失敗時依序改用 tiny、Tesseract
const OCR_ENGINES = {
  p6s: '高準確 · 下載約 70 MB',
  p6t: '快速 · 下載約 45 MB',
  tess: '舊版 · 準確率較低',
};
let ocrEngine = 'p6s', _usedEngine = '', _lowMem = false, _ocrErrs = [];   // _ocrErrs：這次各引擎失敗的原因（顯示在確認結果，方便找問題）   // _lowMem：省記憶體模式（v195，App 被系統關掉後重試用）
async function ocrWithFallback(canvas, mode) {
  const chain = ocrEngine === 'tess' ? ['tess'] : ocrEngine === 'p6t' || _lowMem === true ? ['p6t', 'tess'] : ['p6s', 'p6t', 'tess'];
  let lastErr;
  for (const eng of chain) {
    try { const t = await ocrCanvas(canvas, mode, eng); _usedEngine = eng; return t; }
    catch (e) {
      console.warn('OCR 引擎失敗', eng, e); lastErr = e;
      _ocrErrs.push(`${{ p6s: 'PaddleOCR', p6t: 'PaddleOCR 快速', tess: 'Tesseract' }[eng]}：${String(e?.message || e).slice(0, 160)}`);
      if (eng !== 'tess') { dropPaddle(eng); _progress('改用另一個辨識引擎…'); }
    }
  }
  throw lastErr;
}
let _pdfjs, _tess, _progress = () => {};   // _progress(文字, 進度 0–1 可省略)
const _workers = {};

function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error('無法下載辨識元件，請確認有網路'));
    document.head.appendChild(s);
  });
}
function loadPdfjs() {
  return _pdfjs ||= import(LIB.pdf).then(m => { m.GlobalWorkerOptions.workerSrc = LIB.pdfWorker; return m; })
    .catch(e => { _pdfjs = null; throw new Error('無法下載 PDF 元件，請確認有網路'); });
}
function loadTess() {
  return _tess ||= loadScript(LIB.tess).then(() => window.Tesseract).catch(e => { _tess = null; throw e; });
}
async function getWorker(lang, psm) {
  const k = lang + psm;
  if (!_workers[k]) {
    const T = await loadTess();
    _workers[k] = T.createWorker(lang, 1, {
      logger: m => { if (m.status === 'recognizing text') _progress(`辨識文字中… ${Math.round(m.progress * 100)}%`); },
    }).then(async w => { await w.setParameters({ tessedit_pageseg_mode: psm, preserve_interword_spaces: '1' }); return w; });
  }
  return _workers[k];
}
// 黑白化，並擦掉表格的長橫線、長直線（表格線會讓 OCR 讀不到格子裡的字）
function cleanForOcr(c) {
  const g = c.getContext('2d'), W = c.width, H = c.height, d = g.getImageData(0, 0, W, H), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const v = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]; a[i] = a[i + 1] = a[i + 2] = v < 150 ? 0 : 255; }
  const dark = i => a[i * 4] === 0, white = i => { a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = 255; };
  const minH = W * 0.12, minV = H * 0.04;
  for (let y = 0; y < H; y++) { let s = -1; for (let x = 0; x <= W; x++) { const dk = x < W && dark(y * W + x); if (dk && s < 0) s = x; if (!dk && s >= 0) { if (x - s > minH) for (let k = s; k < x; k++) white(y * W + k); s = -1; } } }
  for (let x = 0; x < W; x++) { let s = -1; for (let y = 0; y <= H; y++) { const dk = y < H && dark(y * W + x); if (dk && s < 0) s = y; if (!dk && s >= 0) { if (y - s > minV) for (let k = s; k < y; k++) white(k * W + x); s = -1; } } }
  g.putImageData(d, 0, 0);
  return c;
}
// 依文字的座標重新排成一列一列（同一個高度的字放在同一列）
function wordsToRows(data) {
  const words = [];
  (data.blocks || []).forEach(b => b.paragraphs.forEach(p => p.lines.forEach(l => l.words.forEach(w =>
    words.push({ t: w.text, x: w.bbox.x0, y: (w.bbox.y0 + w.bbox.y1) / 2, h: w.bbox.y1 - w.bbox.y0 })))));
  words.sort((a, b) => a.y - b.y);
  const rows = [];
  for (const w of words) {
    const r = rows.find(r => Math.abs(r.y - w.y) < Math.max(12, w.h * 0.6));
    if (r) { r.ws.push(w); r.y = (r.y * (r.ws.length - 1) + w.y) / r.ws.length; } else rows.push({ y: w.y, ws: [w] });
  }
  return rows.sort((a, b) => a.y - b.y).map(r => r.ws.sort((a, b) => a.x - b.x).map(w => w.t).join(' ')).join('\n');
}
// mode：'blood' = 院內血檢（英文縮寫＋數字）；'zh' = 外送檢驗、PCR（中文項目、表格）
async function ocrCanvas(canvas, mode = 'blood', engine = 'tess') {
  if (PADDLE_MODELS[engine]) return paddleCanvas(canvas, engine);
  const tmp = [];   // v491 中間產生的畫布，辨識完馬上釋放
  try { return await tessCanvas(canvas, mode, tmp); } finally { tmp.forEach(freeCanvas); }
}
async function tessCanvas(canvas, mode, tmp) {
  const big = _lowMem ? 2000 : 3000;   // 省記憶體模式只放大到 2000
  if (Math.max(canvas.width, canvas.height) < big) {   // Tesseract 字要夠大：放大到長邊 3000（最多 3 倍）
    const k = Math.min(3, big / Math.max(canvas.width, canvas.height)), c2 = document.createElement('canvas');
    c2.width = Math.round(canvas.width * k); c2.height = Math.round(canvas.height * k);
    c2.getContext('2d').drawImage(canvas, 0, 0, c2.width, c2.height); canvas = c2; tmp.push(c2);
  }
  _progress('下載文字辨識元件（第一次會比較久）…');
  if (mode === 'zh') {
    const w = await getWorker('chi_tra+eng', '4');
    const cc = cleanForOcr(canvas); if (cc !== canvas) tmp.push(cc);
    const { data } = await w.recognize(cc, {}, { blocks: true });
    return wordsToRows(data);
  }
  // 血檢報告：手機拍的照片常有陰影、光線不均，先做「自適應黑白化」，用兩種強度各辨識一次再合併
  // （實測 IDEXX 報告照片：辨識到的項目從 4／15 項提升到 11／16 項）
  // 6 = 當成一整塊文字，表格的同一列比較不會被拆開
  const w = await getWorker('eng', '6');
  let text = '';
  const passes = _lowMem ? [0.15] : [0.15, 0.10];   // 省記憶體模式只辨識一次
  for (const [i, t] of passes.entries()) {
    _progress(passes.length > 1 ? `辨識文字中（第 ${i + 1}/2 次）…` : '辨識文字中…');
    const bc = adaptiveBinarize(canvas, t);
    try { text += (await w.recognize(bc)).data.text + '\n'; } finally { freeCanvas(bc); }
  }
  // 日期常用中文寫（2025年7月31日），英文辨識讀不出來：沒找到日期時，只用中文辨識報告上方 40%
  if (!findDate(text)) {
    _progress('尋找報告日期…');
    const top = document.createElement('canvas');
    top.width = canvas.width; top.height = Math.round(canvas.height * 0.4);
    top.getContext('2d').drawImage(canvas, 0, 0); tmp.push(top);
    const wz = await getWorker('chi_tra+eng', '6');
    const d = findDate((await wz.recognize(top)).data.text);
    if (d) text += `\n報告日期 ${d}\n`;
  }
  return text;
}
// 自適應黑白化（Bradley）：每個點和周圍區域的平均亮度比較，陰影、光線不均也能分出文字
function adaptiveBinarize(src, t = 0.15) {
  const W = src.width, H = src.height, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  // 用 Uint8／Uint32 省記憶體（3000×2250 約 60 MB；總和最大約 17 億，在 Uint32 範圍內）
  const d = g.getImageData(0, 0, W, H), a = d.data, gray = new Uint8Array(W * H), I = new Uint32Array((W + 1) * (H + 1));
  for (let i = 0; i < W * H; i++) gray[i] = 0.299 * a[i * 4] + 0.587 * a[i * 4 + 1] + 0.114 * a[i * 4 + 2];
  for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += gray[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; } }
  const h = Math.round(W / 16) >> 1;
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - h), y1 = Math.min(H - 1, y + h);
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - h), x1 = Math.min(W - 1, x + h), cnt = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum = I[(y1 + 1) * (W + 1) + x1 + 1] - I[y0 * (W + 1) + x1 + 1] - I[(y1 + 1) * (W + 1) + x0] + I[y0 * (W + 1) + x0];
      const k = (y * W + x) * 4;
      a[k] = a[k + 1] = a[k + 2] = gray[y * W + x] * cnt < sum * (1 - t) ? 0 : 255;
    }
  }
  g.putImageData(d, 0, 0);
  return c;
}
function loadImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('無法開啟這張圖片')); };
    img.src = url;
  });
}
async function imageToCanvas(file, max, upscale = false) {
  const img = await loadImage(file);
  const s0 = max / Math.max(img.naturalWidth, img.naturalHeight), s = upscale ? Math.min(s0, 3) : Math.min(1, s0);
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  img.src = '';   // v491 放掉原始照片（iPhone 原圖解碼後很佔記憶體）
  return c;
}
// 血統證明辨識（v168）：iPhone 上整張 2400 px 的證明（下半部是轉讓表格、字很多）辨識時可能記憶體不足被系統關掉。
// 直式整頁照片只取上半部（登記資料都在上面），寬度最多 1600 px。
// v170：只取上半部後 iPhone 仍會被關掉（PaddleOCR 模型本身就很佔記憶體），證明是印刷英文字，改用較省記憶體的 Tesseract（英文）。
async function pedOcrText(blob, onProgress) {
  _lowConf = []; _usedEngine = ''; _progress = onProgress || (() => {});
  _progress('處理照片…');
  const img = await loadImage(blob);
  const w0 = img.naturalWidth, h0 = img.naturalHeight;
  const hSrc = h0 / w0 > 1.15 ? Math.round(h0 * 0.5) : h0;
  const s = Math.min(1, 1600 / w0);
  const c = document.createElement('canvas');
  c.width = Math.round(w0 * s); c.height = Math.round(hSrc * s);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, w0, hSrc, 0, 0, c.width, c.height); img.src = '';
  try { const t = await ocrCanvas(c, 'blood', 'tess'); _usedEngine = 'tess'; return t; } finally { freeCanvas(c); releaseOcr(); }
}
// v484 PDF 第一頁轉成圖片（血統證明選 PDF 檔時用）
async function pdfPageImage(file, max = 2400) {
  const pdfjs = await loadPdfjs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const page = await doc.getPage(1), vp1 = page.getViewport({ scale: 1 });
  const vp = page.getViewport({ scale: Math.min(4, max / Math.max(vp1.width, vp1.height)) });
  const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: g, viewport: vp }).promise;
  try { return await canvasToBlob(c, 0.85); } finally { c.width = c.height = 0; doc.destroy && doc.destroy(); }
}
const canvasToBlob = (c, q = 0.82) => new Promise(res => c.toBlob(res, 'image/jpeg', q));
async function compressImage(file, max = 1600, q = 0.82) {
  try { return await canvasToBlob(await imageToCanvas(file, max), q); } catch { return file; }
}

// PDF 文字依座標排成一行一行
function pdfItemsToLines(items) {
  const rows = [];
  for (const it of items) {
    if (!it.str || !it.str.trim()) continue;
    const x = it.transform[4], y = it.transform[5];
    let row = rows.find(r => Math.abs(r.y - y) < 3);
    if (!row) { row = { y, parts: [] }; rows.push(row); }
    row.parts.push({ x, s: it.str });
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map(r => r.parts.sort((a, b) => a.x - b.x).map(p => p.s).join('  ')).join('\n');
}

const isPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
const isImage = f => (f.type || '').startsWith('image/') || /\.(jpe?g|png|heic|heif|webp|gif|bmp)$/i.test(f.name || '');

// 回傳 { att: 要附在報告上的檔案, text: 讀到的文字或 null }
async function processFile(file, autoRead, onProgress, mode = 'blood', engine = 'auto', low = false) {
  _lowConf = []; _usedEngine = ''; _lowMem = low; _ocrErrs = [];
  try { return await processFile1(file, autoRead, onProgress, mode, engine, low); } finally { _lowMem = false; }
}
async function processFile1(file, autoRead, onProgress, mode, engine, low) {
  const run = (c, m) => engine === 'auto' ? ocrWithFallback(c, m) : ocrCanvas(c, m, engine).then(t => { _usedEngine = engine; return t; }, e => { _ocrErrs.push(String(e?.message || e).slice(0, 160)); throw e; });
  _progress = onProgress || (() => {});
  const name = file.name || '';
  // v476 影片：不能辨識，原檔存成附件（和日常紀錄的影片一樣，太大會拒絕）
  if (isVideoFile(file)) {
    const m = await fileToMedia(file, '');
    if (!m) throw new Error('影片太大');
    delete m.id; delete m.reportId;
    return { att: m, text: null, video: true, low: [], engine: '', errs: [] };
  }
  if (isPdf(file)) {
    _progress('讀取 PDF…');
    const pdfjs = await loadPdfjs();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const n = Math.min(doc.numPages, 8), previews = [];
    let usedOcr = false;
    let text = '';
    for (let p = 1; p <= n; p++) {
      _progress(`讀取 PDF 第 ${p}/${n} 頁…`, (p - 1) / n);
      const page = await doc.getPage(p);
      const vp1 = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: Math.min(3, 1600 / vp1.width) });
      const c = document.createElement('canvas');
      c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: g, viewport: vp }).promise;
      previews.push(await canvasToBlob(c));
      if (autoRead) {
        let t = pdfItemsToLines((await page.getTextContent()).items);
        if (t.replace(/\s/g, '').length < 20) {   // 掃描的 PDF 沒有文字層，改用 OCR
          let oc = c;
          if (mode === 'zh') {   // 中文表格需要較高解析度
            const v2 = page.getViewport({ scale: Math.min(4, (low ? 2000 : 3000) / vp1.width) });
            oc = document.createElement('canvas'); oc.width = Math.round(v2.width); oc.height = Math.round(v2.height);
            const g2 = oc.getContext('2d'); g2.fillStyle = '#fff'; g2.fillRect(0, 0, oc.width, oc.height);
            await page.render({ canvasContext: g2, viewport: v2 }).promise;
          }
          try { t = await run(oc, mode); usedOcr = true; } finally { if (oc !== c) freeCanvas(oc); }
        }
        text += t + '\n';
      }
      freeCanvas(c);   // v491 每頁做完就釋放
    }
    doc.destroy?.();   // v491
    return { att: { kind: 'pdf', name, blob: new Blob([file], { type: 'application/pdf' }), previews }, text: autoRead ? text : null, ocr: usedOcr, low: _lowConf, engine: _usedEngine, errs: _ocrErrs.slice() };
  }
  if (isImage(file)) {
    _progress('處理照片…');
    let blob, text = null;
    if (autoRead) {
      // v491 照片只解碼一次、縮到長邊 2000 px（省記憶體模式 1600），附件用同一張再縮到 1600 px
      const c = await imageToCanvas(file, low ? 1600 : 2000);
      try {
        const a = fitCanvas(c, 1600);
        try { blob = await canvasToBlob(a); } finally { if (a !== c) freeCanvas(a); }
        text = await run(c, mode);
      } finally { freeCanvas(c); }   // 辨識完馬上釋放畫布
      if (!blob) blob = await compressImage(file);
    } else blob = await compressImage(file);
    return { att: { kind: 'image', name, blob }, text, ocr: true, low: _lowConf, engine: _usedEngine, errs: _ocrErrs.slice() };
  }
  const text = await file.text();
  return { att: { kind: 'file', name, blob: new Blob([file], { type: file.type || 'text/plain' }) }, text: autoRead ? text : null };
}

// 照片讀出來的文字像 PCR／外送檢驗（病原、陰性陽性、Ct），而且幾乎沒有血檢數值（v210）
const PCR_HINT = /PCR|Mycoplasma|haemo|real-?time|陰性|陽性|Negative|Positive|Not Detected|病原|Ct\b/i;
function looksPcr(text, pr) {
  return PCR_HINT.test(text || '') && Object.values(pr?.values || {}).filter(v => /\d/.test(v)).length < 3;
}

/* ---------- 從文字找出項目與數值 ---------- */
// 各檢驗所的寫法不同，這裡列出常見別名（大寫）
const ALIASES = {
  // 後面幾個是 OCR 常見誤讀（MCT＝HCT、NCH＝MCH），都不是其他真正的檢驗項目
  RDWSD: ['RDW-SD', 'RDWSD', 'RDWA'], GRA: ['GRA', 'GRA#'], MID: ['MID', 'MID#'], BE: ['BE', 'BEECF', 'BE(ECF)', 'BE-ECF'], SO2: ['SO2', 'CSO2'], PO2: ['PO2'],   // v611
  RBC: ['RBC'], HCT: ['HCT', 'PCV', 'MCT', 'HCI'], HGB: ['HGB', 'HB'], MCV: ['MCV'], MCH: ['MCH', 'NCH'], MCHC: ['MCHC', 'NCHC'],
  RETIC: ['RETIC', 'RETIC#', 'RET', 'RET#', 'RETICULOCYTES'], WBC: ['WBC'],
  RETHGB: ['RETIC-HGB', 'RETHGB', 'RET-HE', 'RET-HGB'], PCT: ['PCT', 'PLATELETCRIT'], PDW: ['PDW'],
  DBIL: ['DBIL', 'D-BIL', 'D.BIL', 'DIRECT BILIRUBIN'], TSH: ['TSH', 'CTSH', 'FTSH'], CORT: ['CORT', 'CORTISOL'],
  AGP: ['AGP', 'AAG'], TLI: ['TLI', 'FTLI'], B12: ['B12', 'VIT B12', 'VITAMIN B12', 'COBALAMIN'], FOL: ['FOL', 'FOLATE', 'FOLIC ACID'],
  NEU: ['NEU', 'NEU#', 'NEUT', 'NEUT#', 'GRAN', 'GRAN#', 'NEUTROPHILS'],
  LYM: ['LYM', 'LYM#', 'LYMPH', 'LYMPH#', 'LYMPHOCYTES'], MONO: ['MONO', 'MONO#', 'MON', 'MON#', 'MONOCYTES'],
  EOS: ['EOS', 'EOS#', 'EOSINOPHILS'], BASO: ['BASO', 'BASO#', 'BAS', 'BAS#', 'BASOPHILS', 'BASD'], PLT: ['PLT', 'PLATELETS'],
  BUN: ['BUN', 'UREA NITROGEN', 'UREA'], CREA: ['CREA', 'CRE', 'CREAT', 'CREATININE'], SDMA: ['SDMA'],
  USG: ['USG', 'U-SG', 'URINE SG', 'SPECIFIC GRAVITY', 'SP.GR', 'SP GR'], UPH: ['URINE PH', 'U-PH', 'UPH'],   // v614
  UPC: ['UPC', 'UPCR', 'UP/C', 'U-P/C', 'UPC RATIO', 'UP/UC', 'UPRO/UCRE', 'UTP/UCRE', 'URINE PROTEIN/CREATININE', 'PROTEIN/CREATININE RATIO'],
  PHOS: ['PHOS', 'IP', 'PHOSPHORUS', 'P'], ALT: ['ALT', 'GPT', 'SGPT', 'ALT/GPT'], AST: ['AST', 'GOT', 'SGOT', 'AST/GOT'],
  ALKP: ['ALKP', 'ALP', 'ALK-P', 'ALK PHOS'], GGT: ['GGT', 'Γ-GT', 'GAMMA-GT', 'R-GT'],
  TBIL: ['TBIL', 'T-BIL', 'TBILI', 'T.BIL', 'T-BILI', 'TOTAL BILIRUBIN'], TP: ['TP', 'TPRO', 'T-PRO', 'TOTAL PROTEIN'],
  ALB: ['ALB', 'ALBUMIN'], GLOB: ['GLOB', 'GLO', 'GLB', 'GLOBULIN'], NA: ['NA', 'NA+', 'SODIUM'], K: ['K', 'K+', 'POTASSIUM'],
  CL: ['CL', 'CL-', 'CHLORIDE'], CA: ['CA', 'CA2+', 'CALCIUM'], GLU: ['GLU', 'GLUCOSE'],
  CHOL: ['CHOL', 'TCHO', 'T-CHO', 'CHOLESTEROL'], T4: ['T4', 'TT4', 'TOTAL T4'], FPL: ['FPL', 'SPEC FPL'],
  AMYL: ['AMYL', 'AMY', 'AMYLASE'], LIPA: ['LIPA', 'LIP', 'V-LIP', 'LIPASE'],
  RDW: ['RDW', 'RDW-CV', 'RDWC'], MPV: ['MPV'], NH3: ['NH3', 'AMMONIA'], BA: ['BA', 'TBA', 'BILE ACIDS', 'BILE ACID', 'SBA'],
  AG: ['A/G', 'A/G RATIO', 'ALB/GLOB', 'AG RATIO'], FRU: ['FRU', 'FRUC', 'FRUCTOSAMINE'],
  TRIG: ['TRIG', 'TG', 'TRIGLYCERIDE', 'TRIGLYCERIDES'], CK: ['CK', 'CPK', 'CREATINE KINASE'], LDH: ['LDH', 'LD'],
  ICA: ['ICA', 'ICA2+', 'CA++', 'IONIZED CA', 'IONIZED CALCIUM'], MG: ['MG', 'MAG', 'MAGNESIUM'], NAK: ['NA/K', 'NA/K RATIO', 'NA:K'],
  PH: ['PH'], PCO2: ['PCO2', 'PVCO2'], HCO3: ['HCO3', 'HCO3-', 'BICARBONATE'], TCO2: ['TCO2', 'TOTAL CO2'],
  ANGAP: ['ANGAP', 'AN GAP', 'ANION GAP'], LAC: ['LAC', 'LACT', 'LACTATE'],
  PROBNP: ['NT-PROBNP', 'PROBNP', 'FPROBNP', 'NTPROBNP', 'CARDIOPET PROBNP', 'SNAP FEPROBNP', 'FEPROBNP', 'FNT-PROBNP', 'FNTPROBNP', 'FBNP'],   // v601 Vcheck「f.NT-proBNP」、IDEXX「(fBNP)」
  FTNI: ['FTNI', 'CTNI', 'TNI', 'TROPONIN I'], FT4: ['FT4', 'FREE T4'], SAA: ['SAA', 'FSAA'],
  PT: ['PT'], APTT: ['APTT', 'PTT'], FIV: ['FIV', 'FIV AB'], FELV: ['FELV', 'FELV AG'], FPV: ['FPV', 'FPV AG'], HW: ['HEARTWORM', 'HW', 'HW AG'],
};
// 白血球的百分比（%）放到另一個項目，和絕對數量（#）分開
const PCT_KEY = { NEU: 'NEUP', LYM: 'LYMP', MONO: 'MONOP', EOS: 'EOSP', BASO: 'BASOP', RETIC: 'RETICP', GRA: 'GRAP', MID: 'MIDP' };
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&');
function normalizeLine(s) {
  return s.replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
    .replace(/　/g, ' ')
    .replace(/(\d),(\d{3})(?!\d)/g, '$1$2')   // 1,400 → 1400
    .replace(/(\d),(\d)/g, '$1.$2');           // 2,6 → 2.6
}
function findDate(text) {
  // 先找有標示的那一行（檢驗日期、ProCyte…），再找一般的行；生日、製造日期不算
  // v593 建議 11：「生日：」和日期被分成上下兩行時，下一行也跳過（原本會把生日當成報告日期）
  const BD = /生日|出生|BIRTH|MFG|年齡/i, DT = /(20\d{2}|1[01]\d)\s*[\/\-.年]\s*\d{1,2}|\d{1,2}\/\d{1,2}\/20\d{2}/;
  const all = String(text).split(/\r?\n/), lines = [];
  for (let i = 0; i < all.length; i++) {
    const l = all[i];
    if (BD.test(l)) { if (!DT.test(l) && /(生日|出生日期|出生|BIRTH\s*DATE|BIRTHDAY|BIRTH|DOB|MFG)\s*[:：]?\s*$/i.test(l) && i + 1 < all.length && !/檢驗日期|檢測日期|採檢|送檢日期|報告日期|病歷日期|就診日期|TEST\s*DATE/i.test(all[i + 1])) i++; continue; }
    lines.push(l);
  }
  const tagged = lines.filter(l => /檢驗日期|檢測日期|採檢|送檢日期|報告日期|病歷日期|就診日期|TEST\s*DATE|PROCYTE|CATALYST|SEDIVUE/i.test(l));
  return findDateIn(tagged.join('\n')) || findDateIn(lines.join('\n'));
}
function findDateIn(text) {
  const t = normalizeLine(text), now = today(), c = [];
  for (const m of t.matchAll(/(20\d{2})\s*[\/\-.年]\s*(\d{1,2})\s*[\/\-.月]\s*(\d{1,2})/g)) c.push([+m[1], +m[2], +m[3]]);
  for (const m of t.matchAll(/(?:^|\D)(1[01]\d)\s*[\/\-.年]\s*(\d{1,2})\s*[\/\-.月]\s*(\d{1,2})(?!\d)/g)   /* v588 民國年也接受 . 和 -（115.12.04） */) c.push([+m[1] + 1911, +m[2], +m[3]]);
  for (const m of t.matchAll(/(?:^|\D)(\d{1,2})\/(\d{1,2})\/(20\d{2})/g)) c.push([+m[3], +m[1], +m[2]]);
  for (const [y, mo, d] of c) {
    if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
    const s = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (s <= now) return s;
  }
  return null;
}
const FLAG_TOKEN = /^(H|L|HH|LL|HIGH|LOW|\*+|↑|↓|▲|▼|N|NORMAL)$/;
const UNIT_TOKEN = /(\/|%|^FL$|^PG$|^U\/L|^IU|^MG|^G\/|^MMOL|^MEQ|^ΜG|^µG|^UG|^K\/)/;
const isNumTok = t => /^[<>≤≥]?\d+(\.\d+)?$/.test(t);
// 少了小數點的數字：08 → 0.8；或比預期大約 10 倍
function fixDecimal(x, str, ref) {
  if (/^0\d/.test(str)) return +('0.' + str.slice(1));
  if (ref > 0 && !str.includes('.')) { const r = x / ref; if (r >= 7 && r <= 14) return x / 10; }
  return x;
}
function aliasMatcher(items) {
  const pairs = [];
  for (const it of items) {
    const al = new Set((ALIASES[it.key] || []).concat([it.abbr.toUpperCase()]));
    al.forEach(a => pairs.push([a, it.key]));
  }
  pairs.sort((a, b) => b[0].length - a[0].length);
  const lookup = new Map(pairs.map(([a, k]) => [a, k]));
  // 縮寫前面不能接英數或「/」（避免 BUN/CREA 這種比值被當成 CREA）；後面可以接空白、冒號、括號
  const re = new RegExp(`(?:^|[^A-Z0-9#.\\-/])(${pairs.map(p => reEsc(p[0]).replace(/ /g, '\\s+')).join('|')})(?=[\\s:：(（)）!|\\]}]|$)`);   // OCR 常把「)」讀成「! | ] }」
  return { re, lookup };
}
// 辨識完的整理：小數點不見（「680」→ 6.80、「98-162」→ 9.8–16.2、「06%」→ 0.6）。回傳改過的項目，畫面上要標出來請使用者核對
function repairDecimals(res, items) {
  const fixed = new Set(), def = k => items.find(i => i.key === k);
  const shift = (s, n) => { s = String(s); const m = s.match(/^([<>≤≥]?)(\d+)$/); if (!m || m[2].length <= n) return null; return m[1] + m[2].slice(0, -n) + '.' + m[2].slice(-n); };
  const mid = r => (r[0] + r[1]) / 2;
  for (const k of Object.keys(res.ranges)) {
    const d = def(k), r = res.ranges[k];
    if (!d || d.lo == null || d.hi == null || !r || !Number.isInteger(r[0]) || !Number.isInteger(r[1])) continue;
    const ratio = mid(r) / mid([d.lo, d.hi]);
    for (const n of [10, 100]) if (ratio / n > 0.6 && ratio / n < 1.6) { res.ranges[k] = [r[0] / n, r[1] / n]; fixed.add(k); break; }
  }
  for (const k of Object.keys(res.values)) {
    const v = String(res.values[k]).trim(), d = def(k);
    if (!/^\d+$/.test(v) || !d || d.qual) continue;
    if (/^0\d$/.test(v)) { res.values[k] = '0.' + v.slice(1); fixed.add(k); continue; }
    const r = res.ranges[k] || (d.lo != null && d.hi != null ? [d.lo, d.hi] : null);
    if (!r || r[1] <= 0 || Number.isInteger(r[0]) && Number.isInteger(r[1])) continue;   // 範圍本來就是整數的項目，數值不會有小數
    if (+v < r[1] * 3) continue;
    for (const n of [1, 2]) { const s = shift(v, n); if (s && +s >= r[0] * 0.5 && +s <= r[1] * 2) { res.values[k] = s; fixed.add(k); break; } }
  }
  // 白血球分類百分比加起來應該約 100
  const P = ['NEUP', 'LYMP', 'MONOP', 'EOSP', 'BASOP'].filter(k => res.values[k] != null);
  const sum = () => P.reduce((a, k) => a + (parseFloat(res.values[k]) || 0), 0);
  if (P.length >= 4 && sum() > 105) {
    for (const k of P) {
      const s = shift(res.values[k], 1); if (!s) continue;
      const old = res.values[k]; res.values[k] = s;
      if (Math.abs(sum() - 100) < 3) { fixed.add(k); break; }
      res.values[k] = old;
    }
  }
  return [...fixed];
}
// 找出每個數值後面接的單位（「5.2 mmol/L」），用來檢查和平常的單位是否不同
function detectUnits(text, values) {
  const out = {}, lines = String(text).split(/\r?\n/);
  for (const [k, v] of Object.entries(values)) {
    const num = String(v).replace(/[<>≤≥\s]/g, '');
    if (!/^\d+(\.\d+)?$/.test(num)) continue;
    const re = new RegExp('(?:^|[^\\d.])' + num.replace('.', '\\.') + '\\s*([A-Za-zµμ][A-Za-zµμ0-9]*\\/[A-Za-zµμ0-9]+)');
    for (const l of lines) { const m = l.match(re); if (m) { out[k] = m[1]; break; } }
  }
  return out;
}
// 小數點建議：不直接改，回傳 [{ key, value, range }] 讓使用者確認
function suggestDecimals(res, items) {
  const c = { values: { ...res.values }, ranges: { ...res.ranges } };
  return repairDecimals(c, items).map(key => ({
    key,
    value: c.values[key] !== res.values[key] ? c.values[key] : null,
    range: c.ranges[key] !== res.ranges[key] ? c.ranges[key] : null,
  }));
}
// 貼上／捷徑文字的共用解析入口：「一格一行」（原況文字、捷徑）＋「同一行」兩套規則合併，錯位時改用同一行的結果
function parseReportText(text, items) {
  const col = parseColumnText(text, items), row = parseReport(text, items, {});
  const res = { values: { ...row.values, ...col.values }, ranges: { ...row.ranges, ...col.ranges } };
  const rowBad = new Set(suspectParsed(row, items));
  suspectParsed(res, items).forEach(k => {
    if (row.values[k] == null || rowBad.has(k)) return;
    res.values[k] = row.values[k];
    if (row.ranges[k]) res.ranges[k] = row.ranges[k]; else delete res.ranges[k];
  });
  return urinePh(res);
}
function parseReport(text, items, opts = {}) {
  const { re, lookup } = aliasMatcher(items);
  const values = {}, ranges = {}, warnings = [];
  let prev = null;   // 上一行：有數字但沒有項目名稱（報告把縮寫換到下一行，例如「43.7 fL」＋「(MCV)」）
  for (const raw of text.split(/\r?\n/)) {
    const U = normalizeLine(raw).toUpperCase();
    const mm = re.exec(U);
    if (!mm) { prev = /\d/.test(U) ? U : null; continue; }
    let key = lookup.get(mm[1].replace(/\s+/g, ' '));
    if (!key) { prev = null; continue; }
    let rest = U.slice(mm.index + mm[0].length).replace(/^[\s)）!|\]}]+/, ' ');
    // 只有短短一個「(MCV)」的行，才去接上一行的數值
    let joinedPct = false;
    if (!/\d/.test(rest) && prev && U.trim().length <= mm[1].length + 6) {
      joinedPct = /\(\s*%/.test(prev);
      rest += ' ' + (joinedPct ? prev.split(/\(\s*%/).pop() : prev);   // 「(%」前面是中文名稱的亂碼，不要
    }
    prev = null;
    const shortAlias = mm[1].replace(/[^A-Z]/g, '').length <= 2;   // K、P、IP、NA… 容易和雜訊撞
    const itm = items.find(i => i.key === key);
    // NEU%、%NEU、「嗜中性球百分比 (% 61.0%」＋下一行「NEU)」這些寫法是百分比
    let pct = mm[0].startsWith('%') || /^\s*%/.test(rest) || joinedPct || /\(\s*%\s*$/.test(U.slice(0, mm.index + mm[0].length - mm[1].length));
    rest = rest.replace(/^\s*%/, ' ');
    // 陰性／陽性、Normal／Abnormal 的文字結果
    if (itm?.qual || itm?.snap) {
      const q = rest.match(/(NEGATIVE|POSITIVE|ABNORMAL|NORMAL|NEG|POS|陰性|陽性|陰|陽)/);
      if (q && !(itm.snap && /\d/.test(rest.slice(0, rest.indexOf(q[1]))))) {
        const posv = /POS|ABNORMAL|陽/.test(q[1]);
        if (values[key] == null) values[key] = itm.qual ? (posv ? '陽性' : '陰性') : (posv ? 'Abnormal' : 'Normal');
        continue;
      }
      if (itm.qual) continue;
    }
    rest = rest.replace(/[(（]?\s*(X\s*)?10\s*[\^*]\s*\d+\s*\/\s*[A-ZΜµ]+\s*[)）]?/g, ' UNIT/ ')  // 10^3/µL
      .replace(/(\d)(MG|G\/|U\/|MMOL|PMOL|ΜMOL|µMOL|UMOL|FL|PG|K\/|M\/|%)/g, '$1 $2')       // 29pmol → 29 pmol
      .replace(/\s*[-–~～]\s*/g, '-').replace(/[:：]/g, ' ');
    const toks = rest.split(/\s+/).filter(Boolean);
    // 找「後面接單位或參考範圍」的數字當結果
    let best = -1, bestScore = -1;
    toks.forEach((t, j) => {
      if (!isNumTok(t)) return;
      let k = j + 1; while (k < toks.length && FLAG_TOKEN.test(toks[k])) k++;
      const nx = toks[k] || '';
      let sc = 0;
      if (UNIT_TOKEN.test(nx)) sc = 3;
      else if (/^\d+(\.\d+)?-\d+(\.\d+)?$/.test(nx)) sc = 2;
      else if (!nx) sc = 1;
      if (sc > bestScore) { best = j; bestScore = sc; }
    });
    if (best < 0) continue;
    if (shortAlias && bestScore < 2) continue;   // 短縮寫一定要有單位或參考範圍佐證
    // 數值後面接「%」：有百分比項目（NEU%…）才當百分比；其他項目多半是 OCR 把單位讀錯，照收
    if (itm?.unit !== '%' && /^%/.test(toks[best + 1] || '') && PCT_KEY[key]) pct = true;
    if (pct && itm?.unit !== '%') { if (!PCT_KEY[key]) continue; key = PCT_KEY[key]; }
    const valStr = toks[best];
    if (values[key] != null) {
      // 同一項讀到兩次（兩種黑白化各辨識一次）：只差小數點時（26 vs 2.6），留有小數點的
      const a = values[key];
      if (!(valStr.includes('.') && !a.includes('.') && valStr.replace('.', '') === a)) continue;
    }
    const it = items.find(i => i.key === key), def = DEFAULT_ITEMS.find(i => i.key === key) || it;
    values[key] = valStr;
    // 參考範圍
    const after = toks.slice(best + 1).join(' ');
    const rm = after.match(/(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)/);
    let rg = null;
    // 報告上的單位和內建單位相同 → 數量級應該和內建範圍一樣
    const normU = u => String(u || '').toUpperCase().replace(/[ΜµΜ]/g, 'U').replace(/\s/g, '');
    const unitTok = toks.slice(best + 1).find(t => !FLAG_TOKEN.test(t)) || '';
    const unitMatch = !!def?.unit && normU(unitTok) === normU(def.unit);
    if (rm) {
      let lo = +rm[1], hi = +rm[2];
      if (opts.ocr && def) {
        const v = numOf(valStr), dh = def.hi || null;
        const valNormalScale = v != null && dh && v / dh < 6;   // 數值本身和預設同一個數量級
        if (unitMatch || valNormalScale) { lo = fixDecimal(lo, rm[1], def.lo); hi = fixDecimal(hi, rm[2], def.hi); }
      }
      if (lo <= hi) rg = [lo, hi];
    }
    if (rg) ranges[key] = rg;
    if (opts.ocr && def?.hi) {
      const v = numOf(valStr), refHi = (rg || [def.lo, def.hi])[1];
      if (v != null && !valStr.includes('.') && refHi && v / refHi >= 4 && v / refHi <= 15 && refHi < 20) warnings.push(key);
    }
  }
  return { values, ranges, warnings, date: findDate(text) };
}

/* ---------- 外送檢驗、PCR、快篩：一列「項目 … 陰性／陽性」 ---------- */
// 不同檢驗所寫法不同，用關鍵字對到同一個名稱，方便跨報告追蹤
const PATHOGENS = [
  { name: '血巴東體 M. haemofelis（俄亥俄州型）', kw: ['HAEMOFELIS', 'AEMOFELIS', 'EMOFELIS', '俄亥俄', '亥俄州', '俄州型', 'MHF', 'FE0003-2', 'E0003-2', 'E0003.2'] },
  { name: '血巴東體 M. haemominutum（加州型）', kw: ['HAEMOMINUTUM', 'AEMOMINUTUM', 'EMOMINUTUM', '加州型', 'CMHM', 'FE0003-1', 'E0003-1', 'E0003.1'] },
  { name: '血巴東體 M. turicensis', kw: ['TURICENSIS', 'CMT'] },
  { name: '貓巴貝氏蟲 Babesia', kw: ['巴貝', '貝氏蟲', '巴貝氏蟲', 'BABESIA', 'FE0029'] },
  { name: '萊姆病 Borrelia', kw: ['萊姆', '姆病', 'BORRELIA', 'LYME', 'FE0002'] },
  { name: '庫姆氏檢測 Coombs', kw: ['庫姆', '姆氏檢', 'COOMBS', 'FE0021'] },
  { name: '貓瘟 FPV', kw: ['貓瘟', 'PANLEUKOPENIA', 'FPV', 'PARVO'], item: 'FPV' },
  { name: '杯狀病毒 FCV', kw: ['杯狀', 'CALICI', 'FCV'] },
  { name: '疱疹病毒 FHV-1', kw: ['疱疹', '皰疹', 'HERPES', 'FHV'] },
  { name: '冠狀病毒 FCoV', kw: ['冠狀', 'CORONA', 'FCOV'] },
  { name: '披衣菌 Chlamydia', kw: ['披衣', 'CHLAMYD'] },
  { name: '貓黴漿菌 M. felis', kw: ['MYCOPLASMA FELIS', '黴漿'] },
  { name: '博德氏菌 Bordetella', kw: ['博德', 'BORDETELLA'] },
  { name: '梨形鞭毛蟲 Giardia', kw: ['梨形', '鞭毛', 'GIARDIA'] },
  { name: '三毛滴蟲 T. foetus', kw: ['滴蟲', 'TRITRICHOMONAS', 'FOETUS'] },
  { name: '弓漿蟲 Toxoplasma', kw: ['弓漿', '弓形', 'TOXOPLASMA'] },
  { name: '隱孢子蟲 Cryptosporidium', kw: ['隱孢', 'CRYPTOSPORIDIUM'] },
  { name: '心絲蟲 Heartworm', kw: ['心絲', 'HEARTWORM', 'DIROFILARIA'], item: 'HW' },
  { name: '心臟病指標 proBNP', kw: ['PROBNP', 'FBNP', '心臟病指標', '利鈉', 'B型利'], item: 'PROBNP' },   // v601 IDEXX「貓前B型利鈉激素 (fBNP) 正常」   // v342 SNAP proBNP 快篩（陰性／陽性）放進 NT-proBNP 欄位
  // v610 使用者同意補上（中興下痢套組、黴菌檢驗常見）
  { name: '沙門氏菌 Salmonella', kw: ['沙門', '門氏菌', 'SALMONELLA'] },
  { name: '產氣莢膜梭菌 C. perfringens', kw: ['產氣莢膜', '莢膜梭菌', 'PERFRINGENS'] },
  { name: '隱球菌 Cryptococcus', kw: ['隱球菌', 'CRYPTOCOCC'] },
  { name: '皮膚黴菌 Dermatophyte', kw: ['皮膚黴菌', '皮癬菌', 'DERMATOPHYT', 'MICROSPORUM', 'TRICHOPHYTON'] },
  { name: '巴通氏菌 Bartonella', kw: ['巴通', 'BARTONELLA'] },
  { name: '艾利希體 Ehrlichia', kw: ['艾利希', 'EHRLICHIA'] },
  { name: '無形體 Anaplasma', kw: ['無形體', 'ANAPLASMA'] },
  { name: '貓白血病 FeLV', kw: ['白血病', 'FELV'], item: 'FELV' },
  { name: '貓愛滋 FIV', kw: ['愛滋', 'FIV'], item: 'FIV' },
];
// 照片 OCR 常把 N 讀成「\ | /」、i 讀成「1 l !」、g 讀成 q：「\egative」「Negatlve」也算
const RESULT_RE = /(弱陽性|陽性|陰性|NOT\s*DETECTED|DETECTED|[N\\|\/]?E[GQ]AT[I1L!]VE|P?OS[I1L!]T[I1L!]VE|ABNORMAL|NORMAL|NEG|POS)\s*[|\]】)]*\s*$/i;
const SPECIMEN = /(全血|金血|血清|血漿|糞便|尿液|拭子|口腔|眼結膜|鼻腔|胸水|腹水|組織)/;
function normalizeResult(r) {
  const u = r.toUpperCase().replace(/\s/g, '').replace(/^[險陸隱]性$/, '陰性');   // OCR 把「陰」讀錯（v210）
  if (u === '弱陽性') return '弱陽性';
  if (/陽|POS|OSIT|^DETECTED|ABNORMAL|異常/.test(u) && !/NOT/.test(u)) return '陽性';   // v601「異常」原本被當成陰性
  if (u === 'NORMAL') return '正常';
  return '陰性';
}
// 項目名稱的關鍵字：完全包含，或 4 個字以上的中文差 1 個字也算（OCR 錯字）
function kwHit(U, kw) {
  if (U.includes(kw)) return true;
  if (kw.length < 4 || !/[一-鿿]/.test(kw)) return false;
  for (let i = 0; i + kw.length <= U.length; i++) if (editDist(U.slice(i, i + kw.length), kw) <= 1) return true;
  return false;
}
const EX_FIX = { 猫: '貓', 莱: '萊', 蠢: '蟲', 毒: '蟲', 检: '檢', 测: '測', 验: '驗', 东: '東', 钱: '俄', 疯: '瘟', 搜: '滋' };
const RES_STRONG = /(弱陽性|陽性|陰性|[險陸隱]性|NOT\s*DETECTED|DETECTED|[N\\|\/]?E[GQ]AT[I1L!]VE|P?OS[I1L!]T[I1L!]VE|NEG|POS)(?![A-Z])/i;
const RES_WEAK = /(異常|正常|ABNORMAL|NORMAL)(?![A-Z])/i;
const EX_JUNK = s => /[:：]/.test(s) || /^\d/.test(s) || /^[<>≤≥]?\s*[\d.,]+\s*([xX×*]\s*10\S*)?\s*%?$/.test(s) || /^[ACGT]\s*\/\s*[ACGT]$/.test(s)
  || /^(抗原|抗體|全血|血清|血漿|糞便|尿液|N|Z|CT|單位|結果|參考值)$/i.test(s) || /^[<>≤≥]\s*\d/.test(s) || SPECIMEN.test(s) && s.length <= 4;
// v621 尿液試紙：結果寫成 +、2+、±、trace（潛血、尿糖、酮體…），原本整列漏掉、畫面卻寫辨識完成
const DIP_NAME = /潛血|隱血|尿糖|尿蛋白|葡萄糖|蛋白質?$|酮體|膽紅素|尿膽素原|亞硝酸|白血球|紅血球|OCCULT|KETONE|NITRITE|UROBIL|BILIRUBIN|GLUCOSE|PROTEIN|LEUKO/i;
const DIP_RES = /^(?:[+＋]{1,4}|[1-4]\s*[+＋]|[+＋]\s*[1-4]|[±]|[+＋]\s*[\/／]\s*[-−–]|[-−–]|TRACE|NEG(?:ATIVE)?)$/i;
function parseDips(text) {
  if (!/尿|URIN/i.test(text)) return [];   // 只有尿液報告才用
  const out = [];
  for (const raw of text.split(/\r?\n/)) {
    const seg = raw.split(/\s{2,}|[|｜]|\s+(?=[+＋±\-−–])|\s+(?=[1-4]\s*[+＋])/).map(x => x.trim()).filter(Boolean);
    if (seg.length < 2 || seg[0].length > 16 || !DIP_NAME.test(seg[0]) || !DIP_RES.test(seg[1])) continue;
    const nm = seg[0].replace(/^葡萄糖/, '尿糖').replace(/^蛋白質?$/, '尿蛋白').replace(/^(膽紅素|白血球|紅血球)/, '尿中$1');   // 和血液同名的加上「尿」，不會被當成血檢項目
    out.push({ name: nm, result: seg[1].replace(/＋/g, '+').replace(/[−–]/g, '-').replace(/\s/g, ''), detail: '', auto: true });
  }
  return out;
}
function parseExtras(text) {
  const out = [], seen = new Set(), lines = text.split(/\r?\n/);
  for (const [li, raw] of lines.entries()) {
    let line = normalizeLine(raw).replace(/[_~]/g, ' ').replace(/./g, c => EX_FIX[c] || ZH_FIX[c] || c).trim();
    line = line.replace(/([陰陽險陸隱])\s+性/g, '$1性');   // 「陰 性」
    const cols = /\S\s{2,}\S/.test(line);              // PaddleOCR：欄位之間是兩個空白
    if (!cols) line = line.replace(/([一-鿿])\s+(?=[一-鿿])/g, '$1');   // Tesseract：中文字之間的空白
    if (line.length > 110 || /若為|表示|僅提供|不作為|請勿|說明|偏限|侷限/.test(line)) continue;   // 說明文字
    // 欄位：PaddleOCR 用兩個空白分開；其他來源用「|」或一個空白
    const segs = (cols ? line.split(/\s{2,}|[|｜]/) : line.split(/\s+|[|｜]/)).map(x => x.trim()).filter(Boolean)
      .flatMap(x => { const m = x.match(/^(.*[一-鿿A-Za-z)）])(弱陽性|陽性|陰性|正常|異常)$/); return m ? [m[1], m[2]] : [x]; });   // v601 中文名稱和結果中間只有一個空白時會被上一行黏在一起（「貓前B型利鈉激素正常」）
    let r = segs.findIndex(x => RES_STRONG.test(x) && x.replace(/\s/g, '').length <= 16), weak = false;
    if (r < 0) { r = segs.findIndex(x => RES_WEAK.test(x) && x.length <= 8); weak = true; }
    if (r <= 0) continue;
    const before = segs.slice(0, r).join(' '), U = before.toUpperCase();
    // 中文字之間有空白（「加 州 型」）也要認得；拉丁學名常換到下一行（「haemofelis」）（v210）
    // 往下看最多 3 行（遇到下一個結果就停）：只認拉丁學名與檢驗代碼
    const U2 = U.replace(/\s/g, '');
    let nx = '';
    for (let j = li + 1; j <= li + 3 && j < lines.length && !RES_STRONG.test(lines[j]); j++) nx += lines[j].toUpperCase().replace(/\s/g, '');
    const pg = PATHOGENS.find(p => p.kw.some(k => kwHit(U, k) || kwHit(U2, k))) || (nx && PATHOGENS.find(p => p.kw.some(k => (/^[A-Z0-9.\-]{6,}$/.test(k) || /^F[A-Z]{3,}$/.test(k)) && nx.includes(k))));
    if (weak && !pg) continue;                         // 「正常」只有在檢驗項目認得時才算（理學檢查的「視力 正常」不要）
    let result = normalizeResult(segs[r].match(weak ? RES_WEAK : RES_STRONG)[1]);
    if (weak) result = result === '陽性' ? '陽性' : '陰性';   // 快篩寫「正常」＝陰性
    if (pg?.item === 'PROBNP') result = result === '陽性' ? 'Abnormal' : 'Normal';   // v601 NT-proBNP 欄位填數值或 Normal／Abnormal
    let name = pg?.name;
    if (!name) {
      // 不在字典裡：結果前面的欄位，去掉代碼、檢體、Ct 值、基因型等
      name = segs.slice(0, r).filter(x => !EX_JUNK(x)).join(' ').split(SPECIMEN)[0]
        .replace(/^[\[\]【】|!Il\s]*/, '').replace(/^[A-Z]{0,3}\d{2,5}([-.]\d)?\s*/i, '').replace(/[\[\]|]/g, '').trim();
      if (!name || name.length < 2 || /^\d/.test(name) || /^(檢驗結果|結果|RESULT|陰性|陽性)/i.test(name) || RES_STRONG.test(name)) continue;
    }
    if (seen.has(name)) continue;
    seen.add(name);
    const ct = segs.slice(0, r).map(x => x.match(/^([<>≤≥]\s*\d{1,2}(?:\.\d+)?|\d{1,2}\.\d{1,2})$/)).find(Boolean)
      || !cols && before.match(/(?:^|\s|\|)([<>≤≥]\s*\d{1,2}(?:\.\d+)?|\d{1,2}\.\d{1,2})(?=\s|\||$)/);
    out.push({ name, result, detail: ct ? `Ct ${ct[1].replace(/\s/g, '')}` : '', item: pg?.item, auto: true });
  }
  parseDips(text).forEach(d => { if (!out.some(x => x.name === d.name)) out.push(d); });
  return out;
}

// 圖例：有「■」等符號、同一行有兩個以上的縮寫，或縮寫前面是用空白隔開的好幾個中文名稱
function isLegendLine(U, mm, re) {
  if (/[■□▪▫●•◆■]/.test(U)) return true;
  const rest = U.slice(mm.index + mm[0].length);
  if (re.exec(rest) || /\(\s*[A-Z]{2,6}\s*\)/.test(rest)) return true;
  if (!/\d/.test(rest) && /[\u4e00-\u9fff]/.test(rest)) return true;           // 「(NEU) 淋巴球」
  const before = U.slice(0, mm.index + mm[0].length - mm[1].length).replace(/[\s(（%]+$/, '');
  return /[\u4e00-\u9fff]+\s+[\u4e00-\u9fff]/.test(before) && !/\d/.test(U);    // 「紅血球 網狀紅血球 血小板 (PLT)」
}
/* 對錯列的保險：參考範圍和內建範圍的數量級差太多，或數值離參考範圍十倍以上，
   多半是錯位或單位不同（國際單位），標出來請使用者核對。 */
function suspectParsed(res, items) {
  const out = [];
  for (const k of Object.keys(res.values)) {
    if (['LIPA', 'AMYL'].includes(k)) continue;   // 不同儀器的方法差很多
    const def = DEFAULT_ITEMS.find(i => i.key === k), v = numOf(res.values[k]), r = res.ranges[k];
    if (v == null) continue;
    let bad = false;
    if (r && def && def.lo != null && def.hi) {
      const ratio = ((r[0] + r[1]) / 2) / ((def.lo + def.hi) / 2);
      if (ratio < 0.35 || ratio > 3) bad = true;
    }
    const lo = r ? r[0] : def?.lo, hi = r ? r[1] : def?.hi;
    if (hi > 0 && v > hi * 10) bad = true;
    if (lo > 0 && v < lo / 10) bad = true;
    if (bad) out.push(k);
  }
  return out;
}
/* ---------- 一列一列的報告（PaddleOCR 依座標排好的列）----------
   每列是「名稱 數值 單位 參考範圍 … 上次結果」：只取名稱後面第一個數值，和緊接在後的範圍，右邊的上次結果不要。
   名稱：先找英文縮寫；沒有縮寫時看下一行是不是只有「(縮寫)」（名稱換行），再查中文名稱。 */
const ZH_ITEMS = {
  RBC: ['紅血球', '紅血球數'], WBC: ['白血球', '白血球數'], HCT: ['血球容積比', '血比容', '紅血球容積比'], HGB: ['血紅素', '血色素'],
  MCV: ['平均紅血球體積'], MCH: ['平均紅血球血紅素量'], MCHC: ['平均紅血球血紅素濃度'], RDW: ['紅血球分布寬度'],
  RETIC: ['網織球', '網狀紅血球'], RETHGB: ['網織球血紅素', '網狀紅血球血紅素'],
  NEUP: ['嗜中性球百分比'], LYMP: ['淋巴球百分比'], MONOP: ['單核球百分比'], EOSP: ['嗜酸性球百分比'], BASOP: ['嗜鹼性球百分比'],
  NEU: ['嗜中性球'], LYM: ['淋巴球'], MONO: ['單核球'], EOS: ['嗜酸性球'], BASO: ['嗜鹼性球'],
  PLT: ['血小板'], MPV: ['平均血小板體積'], PCT: ['血小板容積比'],
  GLU: ['血糖'], CREA: ['肌酸酐'], BUN: ['血中尿素氮', '尿素氮'], PHOS: ['磷離子', '無機磷'], CA: ['鈣離子'], TP: ['總蛋白'],
  ALB: ['白蛋白'], GLOB: ['球蛋白'], AG: ['白蛋白/球蛋白'], ALT: ['丙胺酸轉胺酶'], AST: ['天門冬胺酸轉胺酶'], ALKP: ['鹼性磷酸酶'],
  TBIL: ['總膽紅素'], CHOL: ['膽固醇'], TRIG: ['三酸甘油酯'], CK: ['肌酸磷酸激酶'], NA: ['鈉離子'], K: ['鉀離子'], CL: ['氯離子'],
  NAK: ['鈉離子/鉀離子'], USG: ['尿比重'], UPH: ['尿液酸鹼值', '尿液酸鹼度', '尿液pH', '尿pH'], UPC: ['尿蛋白/肌酸酐比', '尿蛋白肌酸酐比', '尿蛋白/肌酸酐比值'], NH3: ['氨', '血氨'], AMYL: ['澱粉酶'], LIPA: ['脂肪酶'],
  // v608 補上只寫中文名稱的項目（原本找不到時會用「單位相同」猜，γ-麩胺醯轉移酶被猜成 AST、直接膽紅素被猜成總膽紅素）
  GGT: ['γ-麩胺醯轉移酶', '麩胺醯轉移酶', '加瑪麩氨酰轉換酶', '丙麩胺酸轉移酶'], DBIL: ['直接膽紅素'], BA: ['膽汁酸', '膽酸', '總膽酸'], FRU: ['果糖胺'],
  LDH: ['乳酸脫氫酶', '乳酸去氫酶'], LAC: ['乳酸'], ICA: ['離子鈣', '游離鈣'], MG: ['鎂離子'], T4: ['總甲狀腺素', '甲狀腺素'], FT4: ['游離甲狀腺素'],
  TSH: ['促甲狀腺素', '甲狀腺刺激素'], CORT: ['皮質醇'], SDMA: ['對稱性二甲基精胺酸', '對稱二甲基精氨酸', '對稱性二甲基精氨酸'], PT: ['凝血酶原時間'],
  APTT: ['活化部分凝血活酶時間', '部分凝血活酶時間'], SAA: ['血清澱粉樣蛋白A', '血清類澱粉蛋白A'], AGP: ['α1-酸性糖蛋白', '酸性糖蛋白'],
  FPL: ['胰臟特異性脂肪酶', '貓胰臟特異性脂肪酶'], PROBNP: ['貓心臟生物標記', '前B型利鈉激素', 'B型利鈉胜肽'], FTNI: ['心肌旋轉蛋白I', '心肌旋轉蛋白'],
  TLI: ['胰蛋白酶樣免疫反應物'], B12: ['維生素B12', '鈷胺素'], FOL: ['葉酸'], PCO2: ['二氧化碳分壓'], HCO3: ['碳酸氫根', '碳酸氫鹽'], TCO2: ['總二氧化碳'],
  ANGAP: ['陰離子間隙'], PH: ['酸鹼值'], PDW: ['血小板分布寬度'],
  RETICP: ['網織球百分比', '網狀紅血球百分比'], OSM: ['估算滲透壓'],   // v611
  RDWSD: ['紅血球分布寬度標準差'], GRA: ['顆粒球'], MID: ['中間細胞'], IBIL: ['間接膽紅素'], PO2: ['氧分壓'], BE: ['鹼基過剩'], SO2: ['血氧飽和度'], FIB: ['纖維蛋白原'], DDIMER: ['D-二聚體'],
};
// v608 同一個項目的其他中文寫法（台灣報告常見）
ZH_ITEMS.MCV.push('平均紅血球容積'); ZH_ITEMS.MCH.push('平均紅血球血紅素'); ZH_ITEMS.PCT.push('血小板比容'); ZH_ITEMS.CK.push('肌酸激酶');
ZH_ITEMS.CA.push('總鈣'); ZH_ITEMS.PHOS.push('血磷'); ZH_ITEMS.CA.push('血鈣');
const ZH_ONE = { 鈉: 'NA', 鉀: 'K', 氯: 'CL', 鈣: 'CA', 磷: 'PHOS', 鎂: 'MG', 氨: 'NH3' };
// 兩個字串差幾個字（OCR 常錯一個字：單核球→軍核球）
function editDist(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
// 辨識常出現的簡體字、形近字 → 報告上的繁體字
const ZH_FIX = { 红: '紅', 杠: '紅', 钠: '鈉', 钾: '鉀', 总: '總', 单: '單', 軍: '單', 网: '網', 织: '織', 胆: '膽', 钙: '鈣', 碱: '鹼', 触: '鹼', 嘴: '嗜', 曙: '嗜', 喝: '嗜', 电: '嗜', 积: '積', 精: '積', 体: '體', 镇: '積', 馈: '體', 宽: '寬', 寞: '寬', 育: '寬', 浓: '濃', 满: '濃', 爽: '素', 漏: '濃', 来: '素', 案: '素', 离: '離', 转: '轉' };
// 中文名稱查項目：差 1～2 個字也算（依名稱長度），同分時用單位決定；都對不上時，找單位相同、長度相近、有兩個字相同、還沒填的那一項
function zhItem(name, unit, items, filled) {
  const n = name.replace(/[\s()（）:：.*·•\]|]/g, '').replace(/./g, c => ZH_FIX[c] || c);
  // v608 只寫一個字的電解質（鈉、鉀、氯、鈣、磷、鎂、氨）：後面要有單位才算，避免醫院名稱、備註裡的字被讀成項目
  if (n.length === 1) { const k = ZH_ONE[n]; return k && !filled?.[k] && /MMOL|MEQ|MG\/DL|[UΜµ]MOL/i.test(String(unit || '')) ? k : null; }
  if (!n) return null;
  const normU = u => String(u || '').toUpperCase().replace(/[ΜµΜ]/g, 'U').replace(/\s/g, '');
  const U = normU(unit), unitOf = k => normU(items.find(i => i.key === k)?.unit);
  let best = null, bs = 9, tie = false;
  for (const [key, names] of Object.entries(ZH_ITEMS)) for (const zh of names) {
    const d = editDist(n, zh), lim = zh.length >= 6 ? 2 : zh.length >= 4 ? 1 : 0;
    if (d > lim) continue;
    const sc = d - (U && unitOf(key) === U ? 0.5 : 0);
    if (sc < bs) { best = key; bs = sc; tie = false; } else if (sc === bs && key !== best) tie = true;
  }
  if (best && !tie) return best;
  if (!U || n.length < 4) return null;
  const cands = Object.entries(ZH_ITEMS).filter(([key, names]) => !filled[key] && unitOf(key) === U
    && names.some(zh => Math.abs(zh.length - n.length) <= 1 && [...new Set(zh)].filter(c => n.includes(c)).length >= 2));
  return cands.length === 1 ? cands[0][0] : null;
}
// 照片／PDF 辨識結果的解析入口：一列一列的規則為主，沒讀到的項目才用舊規則補
// 檢驗機器小票上的說明文字（判讀標準、操作者、版本…）不是結果，先拿掉；
// 不然 Tesseract 會把「> 0.28 ng/mL : Abnormal」「Operator ID」裡的數字當成某一項的結果
const NOISE_LINE = /(Operator|Version\s*[:：]|Mfg\.?\s*Date|Patient\s*ID|Procedural\s*Control|Interpretation|resu\w*\s+are|\bIf\s+NT|recommended|laboratory\s+establish|reference\s+range|congestive|most\s+likely)/i;
const RULE_LINE = /^\s*(?:[<>≤≥«»]|>=|<=|[\d.]+\s*[~～-]\s*[\d.]+)[^:：]{0,24}[:：]\s*["'”]?\s*(?:Norma|Abnorma|Equivoca)/i;
const dropNoise = text => text.split('\n').filter(l => !NOISE_LINE.test(l) && !RULE_LINE.test(l)).join('\n');
// 「NT-proBNP = Below 50.00」＝低於檢測下限，結果記成「<50.00」（Above → >）
function applyBelowAbove(text, values, items) {
  const { re, lookup } = aliasMatcher(items);
  const re2 = /([A-Za-z][\w.\-]{1,15})?\s*[=:：]\s*(Be[l1I|]ow|Above|Under|Over)\s*([\d.]+)/gi;
  let m;
  while ((m = re2.exec(text))) {
    const op = /^B|Under/i.test(m[2]) ? '<' : '>', num = m[3];
    const nm = (' ' + (m[1] || '').toUpperCase().replace(/^F\./, 'F')).match(re);
    let k = nm && lookup.get(nm[1].replace(/\s+/g, ' '));
    if (!k) { const ks = Object.keys(values).filter(x => numOf(values[x]) === +num); if (ks.length === 1) k = ks[0]; }   // 名稱讀錯（fTnI → finI）：用同樣的數字找
    if (k && (values[k] == null || numOf(values[k]) === +num)) values[k] = op + num;
  }
}
function parseOcrText(text, items) {
  text = dropNoise(text);
  const rows = parseRows(text, items), old = parseReport(text, items, { ocr: true });
  const values = { ...rows.values }, ranges = { ...rows.ranges };
  // 列裡看過這一項（例如寫「--.-」沒有結果）就不要用舊規則補
  for (const k of Object.keys(old.values)) if (values[k] == null && !rows.seen.has(k)) { values[k] = old.values[k]; if (old.ranges[k]) ranges[k] = old.ranges[k]; }
  applyBelowAbove(text, values, items);
  return urinePh({ values, ranges, extras: rows.extras, warnings: old.warnings.filter(k => !(k in rows.values)), date: findDate(text) });
}
function parseRows(text, items) {
  const { re, lookup } = aliasMatcher(items);
  const values = {}, ranges = {}, seen = new Set(), extras = [];   // v606 extras：App 沒有欄位的 %RETIC、BUN/CREA 放進其他項目
  const prep = l => normalizeLine(l).toUpperCase()
    .replace(/([一-鿿)）])\s*(?=[<>≤≥*]?\d)/g, '$1 ')        // 「血紅素量13.6」「(PCT)0.60」
    .replace(/(^|\s)O(?=\s*(U\/L|MG|G\/|%))/g, '$10')                    // 「OU/L」＝ 0 U/L
    .replace(/[*·•\]|]\s*(?=[.\d])/g, '')                                     // 「* 5.47」：IDEXX 的註記
    .replace(/(^|\s)\.(\d)/g, '$10.$2');                               // 「.49」
  const lines = text.split(/\r?\n/).map(prep).filter(l => l.trim());
  // 只有縮寫的一行：「(MCV)」「度(MCHC)」「(%NEU)」「NEU)」
  const abbrOnly = l => {
    if (!l) return null;
    const m = re.exec(l.startsWith('(') ? l : '(' + l.replace(/^[^A-Z%(]*/, ''));
    if (!m) return null;
    const rest = l.replace(m[1], '');
    if (/\d/.test(rest) || l.replace(/[^一-鿿]/g, '').length > 2) return null;
    return { key: lookup.get(m[1].replace(/\s+/g, ' ')), pct: /%/.test(l) };
  };
  const NUM = /^([<>≤≥]?)\s*(\d+(?:\.\d+)?)/;
  for (let i = 0; i < lines.length; i++) {
    const U = lines[i];
    if (/[:：]/.test(U) && !/\d\s*[:：]\s*\d/.test(U)) continue;                    // 表頭（飼主：…）
    // v606 比值 BUN/CREA（「血中尿素氮/肌酸酐 19」＋下一行「(BUN/CREA)」）：App 沒有欄位，放進其他項目
    const rt = U.match(/(?:尿素氮|BUN)\s*\/\s*(?:肌酸酐|CREA)\s*\)?\s*(\d+(?:\.\d+)?)(?!\s*[-–~～\d.])/);
    if (rt) { if (values.BUNCREA == null && items.some(it => it.key === 'BUNCREA')) { values.BUNCREA = rt[1]; seen.add('BUNCREA'); } continue; }   // v611 有自己的欄位
    if (abbrOnly(U)) continue;                                                     // 已經和上一行一起處理
    let key = null, pct = false, rest;
    const mm = re.exec(U);
    if (mm && !isLegendLine(U, mm, re)) {
      key = lookup.get(mm[1].replace(/\s+/g, ' '));
      const before = U.slice(0, mm.index + mm[0].length - mm[1].length);
      pct = /%\s*$/.test(before) || mm[0].startsWith('%') || /百分比/.test(before);
      rest = U.slice(mm.index + mm[0].length).replace(/^[\s)）!|\]}]+/, ' ');
    } else {
      const lead = U.match(/^([^\d<>≤≥]*?)\s*(?=[<>≤≥]?\d|-+\s*[.,]?\s*-|$)/);
      const name = lead ? lead[1] : '';
      rest = U.slice(name.length);
      const nx = abbrOnly(lines[i + 1]);
      if (nx) { key = nx.key; pct = nx.pct || /\(\s*%|百分比/.test(name); i++; }
      else if (/[一-鿿]/.test(name)) key = zhItem(name.replace(/\(\s*%.*$/, ''), (rest.match(/^\s*[<>≤≥]?\d+(?:\.\d+)?\s*([^\d\s]+)/) || [])[1], items, values);
      if (!key) continue;
      if (/\(\s*%|百分比/.test(name) && !nx) pct = true;
    }
    if (!key) continue;
    let exName = null;
    if (pct && !key.endsWith('P')) { const pk = PCT_KEY[key]; if (pk) key = pk; else if (key === 'RETIC') key = 'RETICP'; else continue; }   // v611 網織球百分比有自己的欄位
    const itm = items.find(it => it.key === key);
    if (!exName && (!itm || itm.qual)) continue;
    if (!exName) seen.add(key);
    rest = rest.replace(/^[\s:：]+/, '').replace(/^[一-鿿\s]+(?=\d)/, '');   // 縮寫後面還有中文名稱（「fProBNP 前腦排鈉利尿胜肽 50.00」）
    const neg = key === 'BE' && /^[-−]\s?\d/.test(rest) ? '-' : '';   // v611 鹼基過剩常是負數
    if (neg) rest = rest.replace(/^[-−]\s?/, '');
    if (/^-+\s*[.,]?\s*-*\s*(%|[A-Z]|$)/.test(rest)) continue;                                   // 「--.-」：沒有結果
    const vm = rest.match(NUM);
    if (!vm) continue;
    let after = rest.slice(vm[0].length), v = vm[2];
    if (/^\s*[-–~～]\s*\d/.test(after)) continue;                                   // 第一個數字是範圍，不是結果
    // 小數點讀成空白（「34 0 %」）或不見（「06 %」）
    const sp = !v.includes('.') && after.match(/^ (\d)(?=\s*(%|[A-Z]))/);
    if (sp) { v += '.' + sp[1]; after = after.slice(sp[0].length); }
    else if (/^0\d+$/.test(v)) v = '0.' + v.slice(1);
    if (exName) { if (!extras.some(x => x.name === exName)) extras.push({ name: exName, result: vm[1] + v + (/^\s*%/.test(after) ? ' %' : ''), detail: '', auto: true }); continue; }
    if (values[key] == null) values[key] = neg + vm[1] + v;
    // 範圍要緊接在數值（和單位、高低標記）後面，中間不能再有別的數字
    const rm = after.match(/^\s*[^\d\s]*(?:\s+[^\d\s]+)*?\s*(\d+(?:\.\d+)?)\s*[-–~～]\s*(\d+(?:\.\d+)?)/);
    if (rm && !ranges[key] && +rm[1] <= +rm[2]) ranges[key] = [+rm[1], +rm[2]];
  }
  return { values, ranges, seen, extras };
}

/* ---------- iPhone「原況文字」等貼上的文字：一格一行 ----------
   拷貝出來常常是「名稱／數值／範圍」各一行（生化），或整欄名稱、整欄數值、整欄範圍分開（血球）。
   做法：名稱、數值、範圍各排成佇列，依出現順序配對；遇到新區段（ProCyte、Catalyst、換頁）重新開始。 */
// 報告上有、但本 app 沒有的項目：仍要佔位置，後面的數值才不會錯位
const CN_NAMES = [
  { re: /^紅血球\.?$/, key: 'RBC' },
  { re: /^白血球\.?$/, key: 'WBC' },
  { re: /^網.{1,2}球血紅素$/, key: 'RETHGB', range: true },
];
function parseColumnText(text, items) {
  const { re, lookup } = aliasMatcher(items);
  const values = {}, ranges = {};
  let needValue = [], needRange = [], pendValue = [], pendRange = [], pctNext = false, orphan = null, history = false;
  const reset = () => { needValue = []; needRange = []; pendValue = []; pendRange = []; pctNext = false; history = false; };
  const setValue = (it, v) => { if (!it.key.startsWith('_') && values[it.key] == null) values[it.key] = v; };
  const setRange = (it, r) => { if (!it.key.startsWith('_') && !ranges[it.key]) ranges[it.key] = r; };
  const addName = (key, pct, hasRange, inlineValue) => {
    if (pct) key = PCT_KEY[key] || '_PCT_' + key;
    const it = { key };
    if (inlineValue != null) setValue(it, inlineValue);
    else if (pendValue.length) setValue(it, pendValue.shift());
    else needValue.push(it);
    if (hasRange && !pct) { if (pendRange.length) setRange(it, pendRange.shift()); else needRange.push(it); }
  };
  const firstNum = s => (s.match(/[<>≤≥]?\s*\d+(?:\.\d+)?/) || [''])[0].replace(/\s/g, '');
  for (const raw of text.split(/\r?\n/)) {
    let U = normalizeLine(raw).trim().toUpperCase()
      .replace(/\(\s*96(?=[A-Z]|\s*$)/g, '(%').replace(/\(\s*%6/g, '(%').replace(/\(\s*%\s*(?=\d)/g, '(% ');
    if (!U) continue;
    const orph = orphan; orphan = null;   // 上一行是「中文名 數值 範圍」但沒有縮寫的整列
    if (/PROCYTE|CATALYST|SEDIVUE|[已己巳]列印|頁數|PAGE\s*\d/.test(U)) { reset(); continue; }   // 新區段
    // 單獨一行日期（「2026/5/19」）：報告右邊的「上次結果」欄，到下一個區段前都略過
    if (/^20\d{2}\s*[\/.-]\s*\d{1,2}\s*[\/.-]\s*\d{1,2}$/.test(U)) { history = true; continue; }
    if (history) continue;
    if (/[:：]/.test(U)) continue;                                                          // 飼主、體重等表頭
    if (/^\(?0\d{1,3}\)?[-\s]?\d{3,4}[-\s]\d{3,4}$/.test(U)) continue;                     // 電話
    // 範圍的小數點被讀成空白：「28 1 - 35.8」「0.92 - 6 88」「0 17-1.57」
    if (/^[\d.\s\-–~～]+$/.test(U) && !/^(\d+(?:\.\d+)?\s*[-–~～]\s*\d+(?:\.\d+)?\s*)+$/.test(U)) {
      const U2 = U.replace(/(^|[^\d.])(\d+) (\d+)(?![\d.])/g, '$1$2.$3');
      if (/^(\d+(?:\.\d+)?\s*[-–~～]\s*\d+(?:\.\d+)?\s*)+$/.test(U2)) U = U2;
    }
    // 參考範圍：「74-159」「0.0 - 0.9」
    const RG = /(\d+(?:\.\d+)?)\s*[-–~～]\s*(\d+(?:\.\d+)?)/g;
    if (/^(\d+(?:\.\d+)?\s*[-–~～]\s*\d+(?:\.\d+)?\s*)+$/.test(U)) {
      for (const m of U.matchAll(RG)) {
        const r = [+m[1], +m[2]];
        if (r[0] <= r[1]) { if (needRange.length) setRange(needRange.shift(), r); else pendRange.push(r); }
      }
      continue;
    }
    // 比值（BUN/CREA）：佔位置、沒有範圍
    if (/\(\s*[A-Z]+\s*\/\s*[A-Z]+\s*(\)|$)/.test(U) && !re.exec(U)) { addName('_RATIO', false, false, null); continue; }
    const mm = re.exec(U);
    // 散佈圖的圖例（「■ 嗜中性球 (NEU) ■ 淋巴球 (LYM)」）不是檢驗結果：跳過，不能佔位置，否則後面全部錯位
    if (mm && isLegendLine(U, mm, re)) continue;
    const cn = !mm && !/\d/.test(U) && CN_NAMES.find(c => c.re.test(U.replace(/\s/g, '')));
    if (mm || cn) {
      const key = mm ? lookup.get(mm[1].replace(/\s+/g, ' ')) : cn.key;
      // 「平均紅血球體積 43.7 fL 35.9 - 53.1」＋下一行「(MCV)」：整列的值直接給這個縮寫，不經過佇列
      if (orph && mm && !/\d/.test(U)) { setValue({ key }, orph.v); if (orph.r) setRange({ key }, orph.r); continue; }
      const before = mm ? U.slice(0, mm.index + mm[0].length - mm[1].length) : '';
      const pct = pctNext || /%\s*$/.test(before) || (mm && mm[0].startsWith('%'));
      pctNext = false;
      const rest = mm ? U.slice(mm.index + mm[0].length).replace(/^[\s)）!|\]}]+/, '') : '';
      const inline = /^\d/.test(rest) ? firstNum(rest) : null;
      const noRange = ['AG', 'NAK'].includes(key);
      addName(key, pct, cn ? (cn.range ?? true) : !noRange, inline);
      continue;
    }
    // 一整列「中文名 數值 單位 範圍」但沒有縮寫：中文名認得就直接填；不認得就等下一行的「(縮寫)」，都不進佇列
    const full = !mm && U.match(/^([^\d]*[\u4e00-\u9fff][^\d]*?)\s*([<>≤≥]?\d+(?:\.\d+)?)\s*[A-ZΜµ%\/]*[^\d]*?(\d+(?:\.\d+)?)\s*[-–~～]\s*(\d+(?:\.\d+)?)/);
    if (full && !/[(（]/.test(full[1])) {
      const v = full[2], r = [+full[3], +full[4]], c2 = CN_NAMES.find(c => c.re.test(full[1].replace(/[\s.]/g, '')));
      if (c2) { setValue({ key: c2.key }, v); if (r[0] <= r[1]) setRange({ key: c2.key }, r); }
      else orphan = { v, r: r[0] <= r[1] ? r : null };
      continue;
    }
    // 不認得的「(縮寫)」：佔位置（例如 PCT）
    if (/\(\s*[A-Z]{2,6}\s*\)/.test(U)) { addName('_UNK', false, true, null); continue; }
    // 括號沒在同一行結束的不認得縮寫（「估算滲透壓 (Osm」＋「Calc)」）：也佔位置
    if (/[\u4e00-\u9fff]\s*\(\s*[A-Z]{2,6}\s*$/.test(U)) { addName('_UNK', false, true, null); continue; }
    // 「嗜中性球百分比（%」：縮寫換到下一行，標記下一個名稱是百分比
    if (/\(\s*%/.test(U)) { pctNext = true; }
    // 數值：「142 mg/dL」「43.7 %6」「28.6 96」「平均紅血球血紅素濃度 33.2g/dL」
    const vm = U.match(/(?:^|[^\dA-Z.])([<>≤≥]?\s*\d+(?:\.\d+)?)(?=\s*[A-ZΜµ%/]|\s*$|\s+\d)/)
      || U.match(/^([<>≤≥]?\d+(?:\.\d+)?)\s*[^\d\s]{1,3}$/);   // 單位讀成亂碼：「161亿」
    if (vm && U.replace(/[^\u4e00-\u9fff]/g, '').length < 15 && !/^\d{3,}[-\s]\d/.test(U)) {
      const v = vm[1].replace(/\s/g, '');
      if (needValue.length) setValue(needValue.shift(), v); else pendValue.push(v);
    }
  }
  return { values, ranges };
}
