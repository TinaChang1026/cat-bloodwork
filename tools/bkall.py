import time, sys
from playwright.sync_api import sync_playwright
import os, tempfile
T = os.path.dirname(os.path.abspath(__file__))   # tools 資料夾（互相讀 SHEETS 等）
S = os.environ.get('OUT') or tempfile.gettempdir()   # 截圖與結果輸出的位置（不放進專案）
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
src = open(T + '/align.py').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0])
PAGES += ['#/event/f1', '#/event/v1', '#/doc/new?cat=c1', '#/cat/c1/reminders', '#/supplies/cats', '#/restore', '#/settings/ranges', '#/rec?sec=weight&cat=c1', '#/rec?sec=charts&cat=c1']
PAGES = list(dict.fromkeys(PAGES))
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block'); pg = c.new_page()
    pg.on('dialog', lambda d: d.accept())
    for h in PAGES:
        pg.goto(BASE + '/demo.html?pv=0' + h); time.sleep(1.8)
        seq = [pg.evaluate("location.hash")]
        for i in range(7):
            if not pg.evaluate("!document.querySelector('#back').hidden"): break
            pg.evaluate("document.querySelector('.sheet-ov')?.remove()")
            pg.click('#back', timeout=5000); time.sleep(1.0)
            # 放棄修改的確認框
            pg.evaluate("document.querySelector('.sheet-ov .btn.danger, .sheet-ov [data-a=ok]')?.click()"); time.sleep(.5)
            seq.append(pg.evaluate("location.hash"))
        top = pg.evaluate("document.querySelector('#back').hidden")
        loop = len(seq) != len(set(seq))
        ok = top and not loop
        bad += not ok
        print(('ok  ' if ok else 'BAD ') + ' → '.join(seq))
    b.close()
print('BAD', bad)
