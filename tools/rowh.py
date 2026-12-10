"""「名稱｜控制項」同一行的列（名稱在控制項左邊、控制項高 44：輸入框、下拉、日期、加減格）：列高（不含上方灰帶、框線）一律 64。
v577 使用者：同樣是 − N ＋，為什麼列高差這麼多。用法：python3 rowh.py [light|dark]，印出不是 64 的列與 TOTAL。"""
import time, sys, os, tempfile
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
SCHEME = sys.argv[1] if len(sys.argv) > 1 else 'light'
WANT = 64
JS = r"""() => {
  const vis = e => { if (!e || !e.getClientRects().length) return false; const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none') return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const root = [...document.querySelectorAll('.sheet-ov .sheet')].pop() || document.getElementById('app');
  const out = [], seen = new Set();
  const ctl = [...root.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=hidden]), select, .fstep, .stepper, .sdw')].filter(vis)
    .filter(c => !c.closest('.fstep input, .stepper input, .sdw input, .sdw select') || c.matches('.fstep, .stepper, .sdw'))
    .filter(c => { const h = c.getBoundingClientRect().height; return h >= 40 && h <= 48; });
  for (const c of ctl) {
    // 列＝往上找到「左邊有名稱文字、名稱和控制項同一行」的最外層元素，且它的父元素是卡片／面板內容
    let row = c.parentElement, best = null;
    while (row && row !== root && !row.matches('.card, .sheet, form, #app, .olist, .vfbody, .rents')) {
      const rr = row.getBoundingClientRect(), cr = c.getBoundingClientRect();
      if (rr.height > 90) break;   // 名稱在上、選項在下的整段（標籤群、生日＋預估）不算
      const lab = [...row.querySelectorAll('span, b, label, div')].find(e => vis(e) && !e.contains(c) && !c.contains(e) && e.children.length === 0 && e.textContent.trim() && e.getBoundingClientRect().right <= cr.left + 1 && Math.abs((e.getBoundingClientRect().top + e.getBoundingClientRect().bottom) / 2 - (cr.top + cr.bottom) / 2) < 12);
      if (lab) best = row;
      row = row.parentElement;
    }
    if (!best || seen.has(best)) continue; seen.add(best);
    if (best.closest('.rent, .rent-row, .grid2, .vvit, .vcd, .two, .irow, .bdrow, .cd2')) continue;   // 報告數值列（.irow 名稱兩行）、生日（名稱在上）、定期事項完成（.cd2 沒有分隔線，列距用 margin）是另外的排法   // D1 一筆一筆的項目、兩欄並排是另外的排法
    const cs = getComputedStyle(best), h = best.getBoundingClientRect().height - parseFloat(cs.borderTopWidth) - parseFloat(cs.borderBottomWidth);
    if (Math.abs(h - %d) > 1) out.push(Math.round(h) + ' ' + (best.className || best.tagName).toString().slice(0, 24) + ' 「' + best.textContent.trim().replace(/\s+/g, ' ').slice(0, 12) + '」');
  }
  return out;
}""" % WANT
src = open(T + '/align.py').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0])
OPEN = "document.querySelectorAll('#app details').forEach(d=>d.open=true); document.querySelector('[data-other=manual]')?.click()"
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block', color_scheme=SCHEME); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5)
    total = 0
    for h in PAGES + ['#/supply/k1/edit']:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        pg.evaluate("window._formDirty=false;location.hash='#/settings/x'"); time.sleep(.15); pg.evaluate(f"location.hash='{h}'"); time.sleep(1.3)
        pg.evaluate(OPEN); time.sleep(.5)
        if h.endswith('/edit') and 'supply' in h: pg.evaluate("document.querySelector('#badd')?.click()"); time.sleep(.3)
        r = pg.evaluate(JS); total += len(r)
        if r: print('BAD ' + h); [print('    ', x) for x in r]
    sheets = eval(open(T + '/scan475.py').read().split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
    for name, js in sheets:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        try: pg.evaluate(js); time.sleep(.9)
        except Exception: print('OPENFAIL', name); continue
        r = pg.evaluate(JS); total += len(r)
        if r: print('BAD 面板 ' + name); [print('    ', x) for x in r]
    print('ERRS', errs); print('TOTAL', total)
    b.close()
