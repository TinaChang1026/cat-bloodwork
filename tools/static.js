'use strict';
// 靜態檢查（v589 安全網，不用瀏覽器）：node tools/static.js
// 1. index.html 載入的 .js 與 sw.js ASSETS、CLAUDE.md 架構表三份清單一致
// 2. 兩個檔案定義同一個全域函式／變數（後載入的會蓋掉前面的）
// 3. CSS 用了沒定義的變數 var(--x)（沒有預設值時，背景會變透明等）
// 4. 統計（只印出，不算錯誤）：!important、重複定義的選擇器、寫死的 148／220
// 最後一行 TOTAL 0 才算通過。
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
const rd = f => fs.readFileSync(path.join(R, f), 'utf8');
let bad = 0; const err = m => { bad++; console.log('BAD', m); };

// 1. 清單
const idx = rd('index.html');
const loaded = [...idx.matchAll(/<script src="([^"]+\.js)"><\/script>/g)].map(m => m[1]);
const sw = rd('sw.js');
const assets = [...(sw.match(/const ASSETS = \[([\s\S]*?)\];/) || ['', ''])[1].matchAll(/'\.\/([^']+\.js)'/g)].map(m => m[1]);
const md = rd('CLAUDE.md');
const table = [...md.matchAll(/^\| `([\w-]+\.js)` \|/gm)].map(m => m[1]);
for (const f of loaded) {
  if (!fs.existsSync(path.join(R, f))) err(`index.html 載入的 ${f} 不存在`);
  if (!assets.includes(f)) err(`${f} 有載入，但不在 sw.js ASSETS（手機離線時會缺）`);
  if (!table.includes(f) && f !== 'sw.js') err(`${f} 沒寫進 CLAUDE.md 架構表`);
}
for (const f of assets) if (!loaded.includes(f)) err(`sw.js ASSETS 有 ${f}，但 index.html 沒載入`);
if (loaded[0] !== 'icons.js') err('icons.js 必須最先載入');
if (loaded[loaded.length - 1] !== 'app.js') err('app.js 必須最後載入');
if (/pv-|demo-seed/.test(loaded.join(' ') + assets.join(' '))) err('預覽檔被 App 載入');

// 2. 全域名稱重複（只看最外層）
const defs = {};
for (const f of loaded) {
  const src = rd(f).replace(/\/\*[\s\S]*?\*\//g, '');
  let depth = 0;
  src.split('\n').forEach((ln, i) => {
    if (depth === 0) {
      const m = ln.match(/^(?:async\s+)?function\s*\*?\s*([\w$]+)\s*\(/) || ln.match(/^(?:const|let|var|class)\s+([\w$]+)/);
      if (m) (defs[m[1]] = defs[m[1]] || []).push(`${f}:${i + 1}`);
    }
    const code = ln.replace(/\/\/.*$/, '').replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, '');
    for (const c of code) { if (c === '{') depth++; else if (c === '}') depth = Math.max(0, depth - 1); }
  });
}
for (const [k, v] of Object.entries(defs)) if (v.length > 1 && new Set(v.map(x => x.split(':')[0])).size > 1) err(`全域名稱 ${k} 定義兩次：${v.join('、')}`);

// 3. CSS 變數
const css = rd('style.css').replace(/\/\*[\s\S]*?\*\//g, '');
const allSrc = css + loaded.map(rd).join('\n') + idx;
const defined = new Set([...allSrc.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]).concat([...allSrc.matchAll(/setProperty\(\s*'(--[\w-]+)'/g)].map(m => m[1])));
const uses = {};
for (const src of [['style.css', css], ...loaded.map(f => [f, rd(f)])]) {
  for (const m of src[1].matchAll(/var\(\s*(--[\w-]+)\s*(,)?/g)) if (!m[2] && !defined.has(m[1])) (uses[m[1]] = uses[m[1]] || new Set()).add(src[0]);
}
for (const [k, v] of Object.entries(uses)) err(`CSS 變數 ${k} 沒有定義（${[...v].join('、')}）`);

// 4. 統計
const imp = (css.match(/!important/g) || []).length;
const sel = {}; css.replace(/([^{}]+)\{/g, (m, s) => { s.split(',').map(x => x.trim().replace(/\s+/g, ' ')).filter(x => x && !x.startsWith('@')).forEach(x => sel[x] = (sel[x] || 0) + 1); });
const hard = (css.match(/\b(148|220)px/g) || []).length;
console.log(`INFO 樣式 ${css.split('\n').length} 行、!important ${imp}、重複定義的選擇器 ${Object.values(sel).filter(n => n > 1).length}、寫死 148／220 ${hard} 處`);
// v591 內容安全規則（CSP）：index.html 開頭那段 <script> 的雜湊要和 CSP 裡的一樣，否則 App 一打開就被擋
{
  const html = rd('index.html');
  const m = /<script>([\s\S]*?)<\/script>/.exec(html), csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html);
  if (!csp) err('index.html 沒有 Content-Security-Policy');
  else if (m) {
    const h = require('crypto').createHash('sha256').update(m[1], 'utf8').digest('base64');
    if (!csp[1].includes(`'sha256-${h}'`)) err(`CSP 的雜湊和 index.html 開頭的 <script> 不一樣（應該是 sha256-${h}）`);
    if ((html.match(/<script>/g) || []).length > 1) err('index.html 有一段以上的內嵌 <script>，CSP 只放了一個雜湊');
  }
  if (/ on[a-z]+=["']/.test(html.replace(/<!--[\s\S]*?-->/g, ''))) err('index.html 有 onclick 之類的內嵌事件（CSP 會擋）');
}
console.log('TOTAL', bad);
