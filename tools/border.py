"""白色區塊要有細框（v587，使用者：卡片加細框以後白色按鈕也都加、尚未設定自動備份沒有細框）。
全 app 每一頁（align.py 的 PAGES）找背景是 --surface（白／深色卡片色）、寬 150 以上、高 36 以上、沒有框線也沒有陰影、
外層也沒有底色的區塊（＝直接放在灰底上的白色塊）。淺色＋深色各跑一次。用法：python3 border.py，TOTAL 0 才算過。"""
import time, os
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
JS = r"""() => { const t = document.createElement('div'); t.style.background = 'var(--surface)'; document.body.append(t); const sb = getComputedStyle(t).backgroundColor; t.remove();
  const out = []; document.querySelectorAll('#app *').forEach(e => { if (!e.getClientRects().length) return; const c = getComputedStyle(e); if (c.backgroundColor !== sb) return;
    const r = e.getBoundingClientRect(); if (r.width < 150 || r.height < 36) return; if (parseFloat(c.borderTopWidth) > 0 || c.boxShadow !== 'none') return;
    if (e.matches('input, select, textarea, .sdw, .dcw')) return;
    for (let p = e.parentElement; p && p.id !== 'app'; p = p.parentElement) if (getComputedStyle(p).backgroundColor !== 'rgba(0, 0, 0, 0)') return;
    out.push(e.tagName + '.' + String(e.className).split(' ').slice(0, 2).join('.') + ' 「' + e.textContent.trim().replace(/\s+/g, ' ').slice(0, 14) + '」'); }); return out; }"""
src = open(T + '/align.py').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0])
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    total = 0
    for sc in ['light', 'dark']:
        c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block', color_scheme=sc); pg = c.new_page()
        pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5)
        for h in PAGES:
            pg.evaluate("window._formDirty=false;document.querySelectorAll('.sheet-ov').forEach(x=>x.remove());location.hash='#/settings/x'"); time.sleep(.15)
            pg.evaluate(f"location.hash='{h}'"); time.sleep(1.3)
            bad = sorted(set(pg.evaluate(JS))); total += len(bad)
            if bad: print('BAD', sc, h); [print('    ', x) for x in bad]
        c.close()
    print('TOTAL', total)
