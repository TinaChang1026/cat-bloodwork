"""全 app 每個日期格（v572）：日期自己一列一定要有星期幾、並排的不能有星期、文字不能超出格子。BAD 0 才算通過"""
import time
from playwright.sync_api import sync_playwright
import os
T = os.path.dirname(os.path.abspath(__file__))
src = open(T + '/align.py').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0])
sheets = eval(open(T + '/scan475.py').read().split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
JS = r"""() => [...document.querySelectorAll('.sdw')].filter(w => w.getClientRects().length && w.getBoundingClientRect().width > 10 && (!document.querySelector('.sheet-ov .sheet') || w.closest('.sheet'))).map(w => {
  const inp = w.querySelector('input'), t = w.querySelector('.sdv').textContent;
  const lab = (inp.closest('.field, .frow, .xrow, .usdate, .rent-row, .lgrow, label, div')?.querySelector('span, label')?.textContent || inp.name || '').trim().slice(0, 10);
  const v=w.querySelector('.sdv'); return [lab, t, dfAlone(inp), Math.round(w.getBoundingClientRect().width), v.scrollWidth > v.clientWidth + 1, v.style.fontSize]; })"""
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/opt/pw-browsers/chromium')
    c = b.new_context(**p.devices['iPhone 13'], service_workers='block'); pg = c.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('' + os.environ.get('BASE', 'http://localhost:8765') + '/demo.html?pv=0#/'); time.sleep(2.5)
    def chk(where):
        global bad
        for lab, t, alone, wd, ov, fs in pg.evaluate(JS):
            wk = '（' in t
            flag = ''
            if wk and not alone: flag = '  <<< 並排卻有星期'; bad += 1
            if alone and t[:2]=='20' and not wk: flag = '  <<< 自己一列卻沒有星期'; bad += 1
            if ov: flag += '  <<< 超出格子'; bad += 1
            print(f'{where[:34]:34} {lab:10} {t:18} 單獨={alone} 寬={wd} 字={fs}{flag}')
    for h in PAGES + ['#/rec?sec=daily', '#/rec?sec=docs']:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        pg.evaluate("location.hash='#/settings/x'"); time.sleep(.15); pg.evaluate(f"location.hash='{h}'"); time.sleep(1.3)
        pg.evaluate("document.querySelector('[data-other=manual]')?.click(); document.querySelectorAll('.fpill').forEach(x=>{ if(/日期/.test(x.textContent)) x.click(); })"); time.sleep(.6)
        chk(h)
    for name, js in sheets:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        try: pg.evaluate(js); time.sleep(1)
        except Exception: continue
        chk('面板 ' + name)
    print('BAD', bad, 'errs', errs[:3])
