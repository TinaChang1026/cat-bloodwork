# 全頁截圖比對（v589 安全網）：整理程式時確認「畫面完全沒變」。
#   python3 tools/shots.py base   → 存基準截圖到 OUT/shots_base
#   python3 tools/shots.py cmp    → 截新圖到 OUT/shots_new，和基準逐像素比，印出有差異的畫面
# 全部頁面（align.py 的 PAGES，分類全部展開）＋全部面板（scan475.py 的 SHEETS），淺色＋深色。
# 動畫、游標一律關掉；W=320 可指定寬度。最後一行 DIFF 0 才算畫面沒變。
# 另外存每個元素實際套用的樣式（大小、邊距、顏色、字、框、圓角、排版…，包括 hover 以外看不到的元素），cmp 時逐一比對：
# 搬樣式（第 3 步）時，畫面沒截到的狀態也能確定沒變。印出 STYLE 行，最後 STYLEDIFF 0。
import time, sys, os, tempfile
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get('OUT') or tempfile.gettempdir()
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
MODE = sys.argv[1] if len(sys.argv) > 1 else 'base'
W = os.environ.get('W')
DIR = os.path.join(OUT, 'shots_base' if MODE == 'base' else 'shots_new') + (f'_{W}' if W else '')
BDIR = os.path.join(OUT, 'shots_base') + (f'_{W}' if W else '')
os.makedirs(DIR, exist_ok=True)
src = open(T + '/align.py', encoding='utf8').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0])
src = open(T + '/scan475.py', encoding='utf8').read()
SHEETS = eval(src.split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
OPEN = "document.querySelectorAll('#app details').forEach(d=>d.open=true); document.querySelector('[data-other=manual]')?.click()"
CALM = "(()=>{const s=document.createElement('style');s.textContent='*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}';document.head.append(s)})()"
fn = lambda sc, n: os.path.join(DIR, f"{sc}_{n}".replace('/', '_').replace('#', '').replace('?', '_').replace('&', '_').replace('=', '-').replace(' ', '_') + '.png')
names = []
import json
PROPS = ['display','position','top','left','right','bottom','width','height','min-height','margin-top','margin-right','margin-bottom','margin-left','padding-top','padding-right','padding-bottom','padding-left',
  'color','background-color','background-image','border-top','border-right','border-bottom','border-left','border-radius','font-size','font-weight','line-height','letter-spacing','text-align','white-space','text-overflow',
  'gap','grid-template-columns','flex','justify-content','align-items','box-shadow','opacity','visibility','overflow-x','overflow-y','z-index','-webkit-text-stroke-width','order','transform','cursor']
STY_JS = "(P)=>{const out=[];const walk=(e,p)=>{const cs=getComputedStyle(e);out.push([p+'|'+e.tagName+'.'+(typeof e.className==='string'?e.className:''),P.map(k=>cs.getPropertyValue(k)).join(';')]);"\
  "[...e.children].forEach((c,i)=>walk(c,p+'/'+i))};walk(document.body,'b');return out}"
styles = {}
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    for sc in ('light', 'dark'):
        dev = p.devices['iPhone 13']
        if W: dev = {**dev, 'viewport': {'width': int(W), 'height': dev['viewport']['height']}}
        c = b.new_context(**dev, service_workers='block', color_scheme=sc); pg = c.new_page(); errs = []
        # 固定時間與亂數（新增貓咪的預設顏色、面板上的現在時間每次都不一樣，會誤判成有差異）
        c.add_init_script("(()=>{let s=42;Math.random=()=>((s=(s*16807)%2147483647)-1)/2147483646})()")
        pg.clock.set_fixed_time('2026-12-10T10:00:00')
        pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
        pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5); pg.evaluate(CALM)
        for h in PAGES:
            pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
            pg.evaluate("location.hash='#/settings/x'"); time.sleep(.15); pg.evaluate(f"location.hash='{h}'"); time.sleep(1.3)
            pg.evaluate(OPEN); time.sleep(.5); pg.evaluate("scrollTo(0,0)"); time.sleep(.2)
            f = fn(sc, h); pg.screenshot(path=f, full_page=True); names.append(f); styles[os.path.basename(f)] = pg.evaluate(STY_JS, PROPS)
        for name, js in SHEETS:
            pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove());document.body.classList.remove('noscroll')")
            pg.evaluate("location.hash='#/'"); time.sleep(.8)
            try: pg.evaluate(js); time.sleep(.9)
            except Exception: print('OPENFAIL', name); continue
            pg.evaluate("document.querySelectorAll('.sheet-ov details').forEach(d=>d.open=true)"); time.sleep(.2)
            f = fn(sc, '面板_' + name); pg.screenshot(path=f); names.append(f); styles[os.path.basename(f)] = pg.evaluate(STY_JS, PROPS)
        print(sc, 'ERRS', errs); c.close()
    b.close()
print('SHOTS', len(names), DIR)
json.dump(styles, open(os.path.join(DIR, 'styles.json'), 'w'))
if MODE == 'cmp':
    from PIL import Image, ImageChops
    diff = 0
    for f in names:
        g = os.path.join(BDIR, os.path.basename(f))
        if not os.path.exists(g): print('NEW ', os.path.basename(f)); diff += 1; continue
        a, bb = Image.open(g).convert('RGB'), Image.open(f).convert('RGB')
        if a.size != bb.size: print('SIZE', os.path.basename(f), a.size, '→', bb.size); diff += 1; continue
        box = ImageChops.difference(a, bb).getbbox()
        if box: print('DIFF', os.path.basename(f), box); diff += 1
    print('DIFF', diff)
    sd = 0
    try: old = json.load(open(os.path.join(BDIR, 'styles.json')))
    except Exception: old = {}; print('STYLE 基準沒有樣式紀錄，請先重跑 base')
    for k, rows in styles.items():
        o = dict(old.get(k, []))
        if not o: continue
        n = dict(rows)
        for path in sorted(set(o) | set(n)):
            if o.get(path) != n.get(path):
                sd += 1
                if sd <= 60:
                    a, b = (o.get(path) or '').split(';'), (n.get(path) or '').split(';')
                    ch = [f'{PROPS[i]}: {a[i] if i < len(a) else "—"} → {b[i] if i < len(b) else "—"}' for i in range(len(PROPS)) if (a[i] if i < len(a) else None) != (b[i] if i < len(b) else None)] if o.get(path) and n.get(path) else ['元素多出來或不見了']
                    print('STYLE', k, path[-80:], ' | '.join(ch)[:300])
    print('STYLEDIFF', sd)
