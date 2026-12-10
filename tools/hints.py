"""把全 App 每一頁、每個面板看得到的說明小字抓出來（muted / small / hint / note / preview / help 類），去重，輸出 hints.tsv"""
import time, json
from playwright.sync_api import sync_playwright
import os, tempfile
T = os.path.dirname(os.path.abspath(__file__))   # tools 資料夾（互相讀 SHEETS 等）
S = os.environ.get('OUT') or tempfile.gettempdir()   # 截圖與結果輸出的位置（不放進專案）
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
JS = r"""() => {
  const vis = e => { if (!e.getClientRects().length) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none'; };
  const root = [...document.querySelectorAll('.sheet-ov .sheet')].pop() || document.getElementById('app');
  const out = [];
  root.querySelectorAll('.muted, .small, small, .hint, .note, .preview, .help, .fhint, .ushint, .desc, .sub, p, .empty, .tip, .info, .warn, em.opt, .bnote, .pvnote').forEach(e => {
    if (!vis(e) || e.closest('.pvbar, .bottomnav, .catstrip')) return;
    if ([...e.children].some(c => c.matches('.muted, .small, small, .hint, .note, .preview, p'))) return;
    const t = e.textContent.replace(/\s+/g, ' ').trim();
    if (t.length < 4) return;
    out.push([e.tagName.toLowerCase() + '.' + String(e.className).split(' ').slice(0, 2).join('.'), t.slice(0, 160)]);
  });
  return out;
}"""
PAGES = ['#/', '#/rec', '#/rec?sec=daily', '#/rec?sec=reports', '#/rec?sec=visits', '#/rec?sec=charts', '#/rec?sec=weight', '#/rec?sec=docs',
  '#/supplies', '#/supplies?tab=care', '#/cal',
  '#/settings', *[f'#/settings/{x}' for x in 'backup cal care data diag display evtypes lab lists ocrtest order ranges rec reminders sup trash'.split()],
  '#/cat/c1', '#/cat/c1/info', '#/cat/c1/edit', '#/cat/new', '#/cat/c1/reminders',
  '#/report/new?cat=c1&kind=blood', '#/report/new?cat=c1&kind=blood&archive=1', '#/report/r1', '#/report/r1/edit', '#/report/r2',
  '#/event/new?cat=c1&type=visit', '#/event/new?cat=c1&type=vaccine',
  '#/supply/new', '#/supply/k1/edit', '#/supply/new?t=care', '#/supply/c1x/edit', '#/supply/k1',
  '#/doc/new?cat=c1', '#/search', '#/dups', '#/import?cat=c1']
src = open(T + '/scan475.py').read()
SHEETS = eval(src.split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
OPEN = "document.querySelectorAll('#app details').forEach(d=>d.open=true)"
seen = {}
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block'); pg = c.new_page()
    pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5)
    for h in PAGES:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        pg.evaluate("location.hash='#/settings/x'"); time.sleep(.15); pg.evaluate(f"location.hash={json.dumps(h)}"); time.sleep(1.2)
        pg.evaluate(OPEN); time.sleep(.4); pg.evaluate(OPEN); time.sleep(.2)
        for cls, t in pg.evaluate(JS): seen.setdefault(t, (h, cls))
    for name, js in SHEETS:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        try: pg.evaluate(js); time.sleep(.9)
        except Exception: continue
        pg.evaluate("document.querySelectorAll('.sheet-ov details').forEach(d=>d.open=true)"); time.sleep(.2)
        for cls, t in pg.evaluate(JS): seen.setdefault(t, ('面板 ' + name, cls))
    b.close()
with open(S + '/hints.tsv', 'w') as f:
    for t, (h, cls) in seen.items(): f.write(f'{h}\t{cls}\t{t}\n')
print(len(seen))
