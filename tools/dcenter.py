"""日期、時間格子裡的日期／提示字一律置中（v492 規則，v508 全 app 補齊）。
掃全部頁面＋面板，列出可見的 input[type=date|time] 沒有置中的。用法：python3 dcenter.py [light|dark] [list]"""
import time, sys, os
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
SCHEME = sys.argv[1] if len(sys.argv) > 1 else 'light'
LIST = 'list' in sys.argv
JS = r"""() => {
  const vis = e => { if (!e || !e.getClientRects().length) return false; const s = getComputedStyle(e); if (s.display === 'none' || +s.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const root = [...document.querySelectorAll('.sheet-ov .sheet')].pop() || document.getElementById('app');
  const out = [];
  root.querySelectorAll('input[type=date], input[type=time], input[type=datetime-local], input[type=month]').forEach(el => {
    if (!vis(el) || getComputedStyle(el).visibility === 'hidden') return;
    const lab = (el.closest('.frow, .remrow, .xrow, label, .drange, .row, div')?.querySelector('span, b, label')?.textContent || el.getAttribute('aria-label') || el.name || el.id || '').trim().slice(0, 14);
    const sw = el.closest('.sdw');
    let ok, info;
    if (sw) {
      const v = sw.querySelector('.sdv'); const box = sw.getBoundingClientRect();
      const rg = document.createRange(); rg.selectNodeContents(v); const t = rg.getBoundingClientRect();
      const d = (t.left + t.right) / 2 - (box.left + box.right) / 2;
      ok = Math.abs(d) <= 3; info = `sdw 偏 ${Math.round(d)}px`;
    } else {
      const a = getComputedStyle(el).textAlign;
      let pa = ''; try { pa = getComputedStyle(el, '::-webkit-date-and-time-value').textAlign; } catch (e) {}
      ok = a === 'center'; info = `原生 text-align=${a}`;
    }
    out.push({ ok, s: `${el.type} ${lab}｜寬 ${Math.round(el.getBoundingClientRect().width)}｜${info}` });
  });
  return out;
}"""
src = open(T + '/align.py').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0])
OPEN = "document.querySelectorAll('#app details').forEach(d=>d.open=true); document.querySelector('[data-other=manual]')?.click()"
OPEN += ";document.querySelector('#hdact.hdtune:not(.emon)')?.click()" if __import__('os').environ.get('TUNE') else ''   # v531 TUNE=1：右上角編輯模式打開後再檢查一次
EXTRA = ['#/rec?sec=abn&range=custom', '#/rec?sec=daily&range=custom', '#/rec?range=custom']
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block', color_scheme=SCHEME); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5)
    total = 0
    def rep(name, r):
        global total
        bad = [x for x in r if not x['ok']]; total += len(bad)
        if bad: print('BAD ' + name); [print('    ', x['s']) for x in bad]
        if LIST and r: print('LIST ' + name); [print('    ', ('OK ' if x['ok'] else 'NG ') + x['s']) for x in r]
    for h in PAGES + EXTRA:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        pg.evaluate("location.hash='#/settings/x'"); time.sleep(.15); pg.evaluate(f"location.hash='{h}'"); time.sleep(1.3)
        pg.evaluate(OPEN); time.sleep(.6); pg.evaluate(OPEN); time.sleep(.3)
        rep(h, pg.evaluate(JS))
    sheets = eval(open(T + '/scan475.py').read().split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
    for name, js in sheets:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        try: pg.evaluate(js); time.sleep(.9)
        except Exception: print('OPENFAIL', name); continue
        pg.evaluate("document.querySelectorAll('.sheet-ov details').forEach(d=>d.open=true)"); time.sleep(.2)
        rep('面板 ' + name, pg.evaluate(JS))
    print('ERRS', errs); print('TOTAL', total)
    b.close()
