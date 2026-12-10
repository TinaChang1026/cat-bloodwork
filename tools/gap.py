"""卡片間距（v577，使用者：卡片之間的空間每一個都不一樣）：卡片 → 卡片 12、卡片 → 區塊標題 22、區塊標題 → 卡片 8。
相鄰兩塊之間距離 40 以內但不是規定值就印出（超過 40 表示中間有別的東西，例如日期小標、選項列；負數是左右並排的小卡，都不比）。用法：python3 gap.py，TOTAL 0 才算過。"""
import time, sys, os
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
WANT = {('卡', '卡'): 12, ('卡', '標題'): 22, ('標題', '卡'): 8}
JS = r"""() => { const vis = e => e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  const bl = [...document.querySelectorAll('#app .card, #app .olist, #app .sethd, #app .flabel')].filter(vis).filter((e, i, a) => !a.some(o => o !== e && o.contains(e)));
  bl.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  const k = e => e.matches('.sethd, .flabel') ? '標題' : '卡', n = e => e.matches('.sethd, .flabel') ? '「' + e.textContent.trim().slice(0, 6) + '」' : '[' + (e.id || e.className.split(' ').slice(0, 2).join('.')) + ']';
  const o = []; for (let i = 1; i < bl.length; i++) { const a = bl[i - 1], b = bl[i]; o.push([k(a), k(b), Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom), n(a) + ' → ' + n(b)]); } return o; }"""
src = open(T + '/align.py').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0])
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block'); pg = c.new_page()
    pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5)
    total = 0
    for h in PAGES:
        pg.evaluate("window._formDirty=false;document.querySelectorAll('.sheet-ov').forEach(x=>x.remove());location.hash='#/settings/x'"); time.sleep(.15)
        pg.evaluate(f"location.hash='{h}'"); time.sleep(1.3)
        bad = [x for x in pg.evaluate(JS) if (x[0], x[1]) in WANT and 0 <= x[2] <= 40 and abs(x[2] - WANT[(x[0], x[1])]) > 1]
        total += len(bad)
        if bad: print('BAD ' + h); [print('    ', x[3], x[2], '應該', WANT[(x[0], x[1])]) for x in bad]
    print('TOTAL', total)
