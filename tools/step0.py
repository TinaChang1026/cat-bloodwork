"""加減格中間不能是空白（v612，使用者：− ＋ 中間的數量預設是 0 或 1，除非空白比較合理才空白；說了好幾次）。
全 App 頁面＋面板，另外把用品表單的「提醒方式」每一種都切一次（依標籤會先選一個標籤）。
空白但刻意保留的（ALLOW）要寫原因。用法：python3 step0.py，印出空白的加減格與 TOTAL。"""
import time, sys, os
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
# 刻意空白：舊紀錄本來就沒填的（編輯舊資料時照舊空白）不在示範資料的新增流程裡，所以這裡不用列
ALLOW = []
JS = r"""() => {
  const vis = e => { if (!e || !e.getClientRects().length) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none'; };
  const root = [...document.querySelectorAll('.sheet-ov .sheet')].pop() || document.getElementById('app');
  const out = [];
  root.querySelectorAll('.fstep, .stepper').forEach(st => { if (!vis(st)) return;
    const v = st.matches('.fstep') ? st.querySelector('input')?.value : st.querySelector('b')?.textContent;
    if (String(v ?? '').trim() === '') { const lab = (st.querySelector('input')?.getAttribute('aria-label') || st.closest('.frow, .arow, .rent-row')?.firstElementChild?.textContent || '').trim(); out.push('「' + lab.slice(0, 16) + '」'); } });
  return out;
}"""
src = open(T + '/align.py').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0])
OPEN = "document.querySelectorAll('#app details').forEach(d=>d.open=true); document.querySelector('[data-other=manual]')?.click()"
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    c = b.new_context(**p.devices['iPhone 13'], service_workers='block'); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5)
    total = 0
    def chk(name):
        global total
        r = [x for x in pg.evaluate(JS) if not any(a in name + x for a in ALLOW)]; total += len(r)
        if r: print('BAD ' + name); [print('    ', x) for x in r]
    for h in PAGES + ['#/supply/k1/edit', '#/supply/new']:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        pg.evaluate("window._formDirty=false;location.hash='#/settings/x'"); time.sleep(.15); pg.evaluate(f"location.hash='{h}'"); time.sleep(1.3)
        pg.evaluate(OPEN); time.sleep(.5)
        chk(h)
        if '/supply/' in h and pg.evaluate("!!document.querySelector('[name=lowBy]')"):
            for by in ['cat', 'brand', 'item', 'tag']:
                pg.evaluate(f"""(()=>{{const s=document.querySelector('[name=lowBy]');s.value='{by}';s.dispatchEvent(new Event('change',{{bubbles:true}}));
                  const b=document.querySelector('[name=sup_brand]'); if(b&&!b.value){{b.value='測試品牌';b.dispatchEvent(new Event('input',{{bubbles:true}}));}}
                  if('{by}'==='tag'&&!document.querySelector('#tagpick .tagbtn.on'))document.querySelector('#tagpick .tagbtn:not(.add)')?.click();}})()"""); time.sleep(.4)
                chk(h + ' 提醒方式=' + by)
    sheets = eval(open(T + '/scan475.py').read().split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
    for name, js in sheets:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        try: pg.evaluate(js); time.sleep(.9)
        except Exception: print('OPENFAIL', name); continue
        chk('面板 ' + name)
    print('ERRS', errs); print('TOTAL', total)
    b.close()
