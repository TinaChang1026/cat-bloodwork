"""輸入框、下拉、日期格右邊沒有東西（單位、按鈕）時，要延伸到這張卡片最右邊（v486 使用者要求：不要留空欄）。
隱藏但保留位置（visibility: hidden）的東西不算「有東西」。用法：python3 fill.py [light|dark]"""
import time, sys, os, tempfile
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
SCHEME = sys.argv[1] if len(sys.argv) > 1 else 'light'
JS = r"""() => {
  const vis = e => { if (!e || !e.getClientRects().length) return false; const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const root = [...document.querySelectorAll('.sheet-ov .sheet')].pop() || document.getElementById('app');
  const out = [];
  const rowsAll = [...root.querySelectorAll('.frow, .remrow')].filter(vis);
  const cards = new Set(rowsAll.map(r => r.parentElement));
  for (const card of cards) {
    const rows = [...card.querySelectorAll(':scope > .frow, :scope > .remrow')].filter(vis);
    if (rows.length < 2) continue;
    let maxR = -1;
    const info = rows.map(r => {
      const cs = [...r.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=hidden]), select, .fstep, .stepper, .sdw, .seg, .segc, button, .btn, .unit, .u, small, b, em, i')].filter(c => vis(c));
      cs.forEach(c => { if (!c.closest('.sdw input')) maxR = Math.max(maxR, c.getBoundingClientRect().right); });
      return { r, cs };
    });
    info.forEach(({ r, cs }) => {
      const boxes = cs.filter(c => c.matches('input:not(.sdw input), select, .sdw') && !c.closest('.fstep, .stepper'));
      boxes.forEach(c => {
        const b = c.getBoundingClientRect();
        const right = cs.some(o => o !== c && !c.contains(o) && !o.contains(c) && o.getBoundingClientRect().left >= b.right - 2 && Math.abs(o.getBoundingClientRect().top + o.getBoundingClientRect().height / 2 - (b.top + b.height / 2)) < b.height);
        if (!right && b.right < maxR - 3) out.push(`右邊空著 ${Math.round(maxR - b.right)}px：${(r.querySelector(':scope > span, b')?.textContent || '').trim().slice(0, 12)}`);
      });
    });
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
        if r: print('BAD ' + h); [print('    ', x) for x in r]
    sheets = eval(open(T + '/scan475.py').read().split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
    for name, js in sheets:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        try: pg.evaluate(js); time.sleep(.9)
        except Exception: print('OPENFAIL', name); continue
        pg.evaluate("document.querySelectorAll('.sheet-ov details').forEach(d=>d.open=true)"); time.sleep(.2)
        r = pg.evaluate(JS); total += len(r)
        if r: print('BAD 面板 ' + name); [print('    ', x) for x in r]
    print('ERRS', errs); print('TOTAL', total)
    b.close()
