"""標題後面接貓咪標籤／「共用」（.ctag）時必須在同一行：標題太長用「…」，標籤不能掉到第二行（v488 使用者要求）。
先把示範資料的名稱都改成很長，再掃全部頁面與日曆每一天（所有貓咪、單一貓咪）。用法：python3 tline.py [light|dark]"""
import time, sys, os
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
SCHEME = sys.argv[1] if len(sys.argv) > 1 else 'light'
LONG = r"""async () => {
  const L = '測試測試測試測試測試測試';
  for (const s of await dbAll('supplies')) { s.name = s.name + L; await dbPut('supplies', s); }
  for (const e of await dbAll('events')) { if (e.title) e.title = e.title + L; if (e.nextDate || e.nextVisit) e.title = (e.title || '') + L; await dbPut('events', e); }
  for (const c of await dbAll('cats')) { c.reminders = [...(c.reminders || []), { id: 'rlong', name: '心臟超音波追蹤' + L, date: today(), every: 0 }]; await dbPut('cats', c); }
  for (const r of await dbAll('reports')) { r.title = (r.title || '') + L; await dbPut('reports', r); }
}"""
JS = r"""() => {
  const vis = e => e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  const out = [];
  document.querySelectorAll('.ctag').forEach(t => {
    if (!vis(t) || t.closest('.pvbar')) return;
    const b = [...t.parentElement.children].filter(x => /^(B|H2)$/.test(x.tagName) && vis(x)).pop() || t.parentElement.querySelector('b, .ctitle > span, .vttl > span');
    if (!b || !vis(b)) return;
    const rb = b.getBoundingClientRect(), rt = t.getBoundingClientRect();
    const lh = parseFloat(getComputedStyle(b).lineHeight) || parseFloat(getComputedStyle(b).fontSize) * 1.4;
    const why = rt.top >= rb.bottom - 2 ? '標籤掉到下一行' : b.getClientRects().length > 1 || rb.height > lh * 1.6 ? '標題變兩行' : '';
    if (why) out.push(why + '：' + b.textContent.trim().slice(0, 16));
  });
  return [...new Set(out)];
}"""
src = open(T + '/align.py').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0])
PAGES += ['#/event/v1', '#/cal?cat=all', '#/rec?cat=all', '#/rec?sec=daily&cat=all', '#/rec?sec=med&cat=all', '#/rec?sec=docs&cat=all', '#/supplies?tab=care']
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block', color_scheme=SCHEME); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5); pg.evaluate(LONG); time.sleep(.5)
    total = 0
    def check(name):
        global total
        r = pg.evaluate(JS); total += len(r)
        if r: print('BAD ' + name); [print('    ', x) for x in r]
    for h in PAGES:
        pg.evaluate("location.hash='#/settings/x'"); time.sleep(.15); pg.evaluate(f"location.hash='{h}'"); time.sleep(1.2)
        check(h)
    for cat in ['all', 'c1']:
        for d in pg.evaluate("(()=>{const t=today(),o=[];for(let i=-45;i<=45;i++)o.push(addDays(t,i));return o})()"):
            pg.evaluate(f"location.hash='#/settings/x'"); time.sleep(.08); pg.evaluate(f"location.hash='#/cal?cat={cat}&day={d}'"); time.sleep(.5)
            check(f'#/cal?cat={cat}&day={d}')
    print('ERRS', errs); print('TOTAL', total)
    b.close()
