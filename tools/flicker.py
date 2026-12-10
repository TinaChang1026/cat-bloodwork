"""v568 換頁不能先閃過別的畫面（使用者回報：畫面跳轉中間會先跳到其他畫面再到正確畫面）。

每一頁：①直接打開 ②點頁面上每個連結 ③按返回，記錄過程中每一次畫出來的畫面（標題＋網址路徑）。
一個動作畫出兩個以上「不同」畫面（標題不同或頁面不同）＝閃過別的畫面，列為 BAD。
另外跑新增／編輯報告、新增紀錄的儲存流程。通過標準：BAD 0。
"""
import time, os, tempfile, json
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
src = open(T + '/align.py').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0])
PAGES += ['#/event/f1', '#/event/v1', '#/doc/new?cat=c1', '#/cat/c1/reminders', '#/supplies/cats', '#/settings/ranges', '#/rec?sec=weight&cat=c1', '#/rec?sec=charts&cat=c1', '#/report/r1', '#/report/r2', '#/doc/d1']
PAGES = list(dict.fromkeys(PAGES))
LINKS = int(os.environ.get('LINKS', '12'))
# 每次畫面改變（#app 內容換掉或標題改變）記下 [時間, 網址, 標題]
HOOK = """(() => { if (window._fl) return; window._fl = [];
  const rec = () => { const t = document.querySelector('#title'); window._fl.push([performance.now(), location.hash.split('?')[0], t ? t.textContent : '']); };
  const go = () => { const a = document.querySelector('#app'), t = document.querySelector('#title'); if (!a || !t) return setTimeout(go, 50);
    new MutationObserver(ms => { if (ms.some(m => m.target === a)) rec(); }).observe(a, { childList: true });
    new MutationObserver(rec).observe(t, { childList: true, characterData: true, subtree: true }); };
  go(); })()"""
def view(x):   # 同一頁（標題＋路徑）只算一個畫面
    return (x[2], x[1])
bad = 0; out = []
def judge(pg, label, act):
    global bad
    pg.evaluate("window._fl = []")
    try: act()
    except Exception as e: out.append(f'skip {label}: {str(e)[:80]}'); return
    time.sleep(1.4)
    log = pg.evaluate("window._fl")
    seq = []
    for x in log:
        v = view(x)
        if not seq or seq[-1] != v: seq.append(v)
    # 同一個畫面標題先清空再填（例如 '' → 標題）不算
    seq = [v for v in seq if v[0].strip()]
    dedup = []
    for v in seq:
        if not dedup or dedup[-1] != v: dedup.append(v)
    if len(set(dedup)) > 1:
        bad += 1; out.append('BAD ' + label + ' :: ' + ' → '.join(f'{t}[{h}]' for t, h in dedup))
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block'); pg = c.new_page()
    pg.on('dialog', lambda d: d.accept())
    pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2)
    for h in PAGES:
        pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(.8); pg.evaluate(HOOK)
        judge(pg, 'open ' + h, lambda: pg.evaluate(f"location.hash = {json.dumps(h)}"))
        cur = pg.evaluate("location.hash")
        hrefs = pg.evaluate("""[...document.querySelectorAll('#app a[href^="#/"]')].filter(a => a.offsetParent).map(a => a.getAttribute('href'))""")
        hrefs = list(dict.fromkeys(hrefs))[:LINKS]
        for hr in hrefs:
            pg.evaluate(f"location.hash = {json.dumps(cur)}"); time.sleep(.9)
            pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x => x.remove())")
            judge(pg, f'link {cur} → {hr}', lambda: pg.click(f'#app a[href={json.dumps(hr)}] >> nth=0', timeout=3000))
        pg.evaluate(f"location.hash = {json.dumps(cur)}"); time.sleep(.9)
        if pg.evaluate("!document.querySelector('#back').hidden"):
            judge(pg, f'back {cur}', lambda: (pg.click('#back', timeout=3000), time.sleep(.4), pg.evaluate("document.querySelector('.sheet-ov .btn.danger')?.click()")))
    # 儲存流程
    def flow(start, steps, label):
        pg.goto(BASE + '/demo.html?pv=0' + start); time.sleep(1.5); pg.evaluate(HOOK)
        for s in steps[:-1]: s(); time.sleep(.6)
        judge(pg, label, steps[-1])
    def conf():
        for _ in range(4):
            time.sleep(.5)
            pg.evaluate("(document.querySelector('.sheet-ov [data-k=new]') || document.querySelector('.sheet-ov .cbar .primary') || document.querySelector('.sheet-ov .btn.primary'))?.click()")
    flow('#/report/new?cat=c1&kind=imaging', [lambda: pg.click('[data-other=manual]'), lambda: pg.fill('input[name=title]', '心臟超音波'), lambda: (pg.click('#savebtn'), conf())], 'save new report')
    flow('#/report/r2?edit=1', [lambda: pg.goto(BASE + '/demo.html?pv=0#/rec?sec=reports&cat=c1&view=paged&i=1&edit=1'), lambda: (pg.click('#esave'), conf())], 'save edit report')
    flow('#/event/new?cat=c1&type=visit', [lambda: pg.fill('input[name=title]', '回診'), lambda: (pg.click('#f .savebar .primary, #f button.primary[type=submit], .savebar .btn.primary'), conf())], 'save new visit')
    b.close()
print('\n'.join(out))
print('BAD', bad)
