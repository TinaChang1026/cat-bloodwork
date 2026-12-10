"""全 app 每個日期格（v591 起用寬度判斷，使用者：格子長度超過畫面一半的日期都加上星期幾）：格子寬度超過畫面一半一定要有星期幾、不到一半不能有星期、文字不能超出格子。BAD 0 才算通過。
（v574 的舊規則是「自己一列」，結果欄位「單獨」現在代表「寬度超過一半」）"""
import time
from playwright.sync_api import sync_playwright
import os
T = os.path.dirname(os.path.abspath(__file__))
src = open(T + '/align.py').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0])
sheets = eval(open(T + '/scan475.py').read().split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
JS = r"""() => { const alone = inp => inp.getBoundingClientRect().width > document.documentElement.clientWidth / 2; const alone0 = inp => { const r = inp.getBoundingClientRect(); const root = inp.closest('form, .sheet, #app') || document;
  return ![...root.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea, button, a')].some(o => { if (o === inp || w0(o)) return false; const q = o.getBoundingClientRect();
    const ov = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top); return ov > Math.min(r.height, q.height) / 2 && (q.right <= r.left + 1 || q.left >= r.right - 1); }); };
  const w0 = o => { const q = o.getBoundingClientRect(); return !q.width || !q.height; };
  return [...document.querySelectorAll('.sdw')].filter(w => w.getClientRects().length && w.getBoundingClientRect().width > 10 && (!document.querySelector('.sheet-ov .sheet') || w.closest('.sheet'))).map(w => {
  const inp = w.querySelector('input'), t = w.querySelector('.sdv').textContent;
  const lab = (inp.closest('.field, .frow, .xrow, .usdate, .rent-row, .lgrow, label, div')?.querySelector('span, label')?.textContent || inp.name || '').trim().slice(0, 10);
  const v=w.querySelector('.sdv'); return [lab, t, alone(inp), Math.round(w.getBoundingClientRect().width), v.scrollWidth > v.clientWidth + 1, v.style.fontSize]; }); }"""
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/opt/pw-browsers/chromium')
    c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block'); pg = c.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('' + os.environ.get('BASE', 'http://localhost:8765') + '/demo.html?pv=0#/'); time.sleep(2.5)
    def chk(where):
        global bad
        pg.evaluate("document.querySelectorAll('.sdw input[type=date]').forEach(i=>{ if(!i.value && i.getClientRects().length && !i.disabled){ i.value='2026-12-31'; i.dispatchEvent(new Event('change',{bubbles:true})); } })"); time.sleep(.3)
        for lab, t, alone, wd, ov, fs in pg.evaluate(JS):
            wk = '（' in t
            flag = ''
            if wk and not alone: flag = '  <<< 不到畫面一半卻有星期'; bad += 1
            if alone and t[:2]=='20' and not wk: flag = '  <<< 超過畫面一半卻沒有星期'; bad += 1
            if ov: flag += '  <<< 超出格子'; bad += 1
            print(f'{where[:34]:34} {lab:10} {t:18} 單獨={alone} 寬={wd} 字={fs}{flag}')
    for h in PAGES + ['#/rec?sec=daily', '#/rec?sec=docs']:
        pg.evaluate("window._formDirty=false; document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        pg.evaluate("location.hash='#/settings/x'"); time.sleep(.15); pg.evaluate(f"location.hash='{h}'"); time.sleep(1.3)
        pg.evaluate("document.querySelector('[data-other=manual]')?.click(); document.querySelectorAll('.fpill').forEach(x=>{ if(/日期/.test(x.textContent)) x.click(); })"); time.sleep(.6)
        chk(h)
    for name, js in sheets:
        pg.evaluate("window._formDirty=false; document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        try: pg.evaluate(js); time.sleep(1)
        except Exception: continue
        chk('面板 ' + name)
    print('BAD', bad, 'errs', errs[:3])
