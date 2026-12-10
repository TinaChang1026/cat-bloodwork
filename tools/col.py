"""同一張卡片裡的「名稱｜控制項」列（.frow、.daterow、.irow…，不分 class）：控制項欄左邊緣、整列最右邊的東西右邊緣要一致。
用法：python3 col.py [light|dark]"""
import time, sys
from playwright.sync_api import sync_playwright
import os, tempfile
T = os.path.dirname(os.path.abspath(__file__))   # tools 資料夾（互相讀 SHEETS 等）
S = os.environ.get('OUT') or tempfile.gettempdir()   # 截圖與結果輸出的位置（不放進專案）
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
SCHEME = sys.argv[1] if len(sys.argv) > 1 else 'light'
JS = r"""() => {
  const vis = e => { if (!e || !e.getClientRects().length) return false; const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none') return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const root = [...document.querySelectorAll('.sheet-ov .sheet')].pop() || document.getElementById('app');
  const out = [];
  const cards = new Set([...root.querySelectorAll('.frow')].filter(vis).map(r => r.parentElement));
  for (const card of cards) {
    const rows = [...card.querySelectorAll(':scope > .frow')].filter(vis).map(r => {
      // 控制項：日期框、加減格、輸入框、下拉（含包在 .dwrap/.odset/.sdw 裡的）
      const cs = [...r.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=hidden]), select, .fstep, .stepper, .sdw, .seg, .segc')].filter(c => vis(c) && !c.closest('.fstep input, .sdw input') );
      const top = cs.filter(c => !cs.some(o => o !== c && o.contains(c)));
      if (!top.length) return null;
      const L = Math.min(...top.map(c => c.getBoundingClientRect().left));
      let R = -1; const occ = e => { if (!e.getClientRects().length || getComputedStyle(e).display === 'none') return false; const q = e.getBoundingClientRect(); return q.width > 2 && q.height > 2; };   // 隱藏但保留位置（visibility）的也算
      r.querySelectorAll('*').forEach(e => { if (!occ(e) || e.children.length && !e.matches('button, select, .fstep, .sdw')) return; const b = e.getBoundingClientRect(); if (b.left >= L - 1) R = Math.max(R, b.right); });
      if (top.some(c => c.matches('.seg, .segc'))) return null;
      return { t: (r.querySelector(':scope > span')?.textContent || r.textContent).trim().slice(0, 10), L: Math.round(L), R: Math.round(R), top: Math.round(r.getBoundingClientRect().top) };
    }).filter(Boolean);
    if (rows.length < 2 || new Set(rows.map(r => r.top)).size < rows.length) continue;
    const Ls = rows.map(r => r.L), Rs = rows.map(r => r.R), p = [];
    if (Math.max(...Ls) - Math.min(...Ls) > 2) p.push('控制項左邊緣不齊');
    if (Math.max(...Rs) - Math.min(...Rs) > 3) p.push('最右邊不齊');
    if (p.length) out.push(p.join('、') + ' ' + JSON.stringify(rows.map(r => [r.t, r.L, r.R])));
  }
  return out;
}"""
src = open(T + '/align.py').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0])
OPEN = "document.querySelectorAll('#app details').forEach(d=>d.open=true); document.querySelector('[data-other=manual]')?.click()"
OPEN += ";document.querySelector('#hdact.hdtune:not(.emon)')?.click()" if __import__('os').environ.get('TUNE') else ''   # v531 TUNE=1：右上角編輯模式打開後再檢查一次
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block', color_scheme=SCHEME); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5)
    total = 0
    for h in PAGES:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        pg.evaluate("location.hash='#/settings/x'"); time.sleep(.15); pg.evaluate(f"location.hash='{h}'"); time.sleep(1.3)
        pg.evaluate(OPEN); time.sleep(.6); pg.evaluate(OPEN); time.sleep(.3)
        r = pg.evaluate(JS); total += len(r)
        if r: print('BAD ' + h); [print('    ', x[:400]) for x in r]
    sheets = eval(open(T + '/scan475.py').read().split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
    for name, js in sheets:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        try: pg.evaluate(js); time.sleep(.9)
        except Exception: print('OPENFAIL', name); continue
        pg.evaluate("document.querySelectorAll('.sheet-ov details').forEach(d=>d.open=true)"); time.sleep(.2)
        r = pg.evaluate(JS); total += len(r)
        if r: print('BAD 面板 ' + name); [print('    ', x[:400]) for x in r]
    print('ERRS', errs); print('TOTAL', total)
    b.close()
