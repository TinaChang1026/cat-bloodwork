"""v623 模擬 iPhone 鍵盤彈出時系統自己移動畫面（電腦瀏覽器沒有鍵盤，kb.py 測不到）：
假的 visualViewport 在點格子後 300ms 內分段變矮並往下移，App 每捲動一次就再送出事件（和 Safari 一樣）。
MODE a＝格子位置以整頁為準、MODE b＝以看得到的範圍為準（不同 iOS 版本不一樣）、MODE c＝系統每次都和 App 往不同方向移（最壞的情況，只看 App 會不會一直捲）。
檢查：點一次格子，App 自己捲動不能超過 2 次、最後 1 秒畫面不能再動、格子要在鍵盤上面看得到。用法：python3 kbios.py [light|dark]，W=320 可用。印出 TOTAL。"""
import os, sys, time
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765'); W = int(os.environ.get('W', 390)); DARK = 'dark' if 'dark' in sys.argv else 'light'
FAKE = r"""MODE => {
  const vv = new EventTarget(); vv.height = innerHeight; vv.offsetTop = 0; vv.width = innerWidth; vv.scale = 1; vv.offsetLeft = 0; vv.pageTop = 0;
  Object.defineProperty(window, 'visualViewport', { get: () => vv });
  let kb = false; const fire = n => vv.dispatchEvent(new Event(n)); window._mv = [];
  let flip = 0;
  const pan = () => { if (!kb) return; if (MODE === 'c') { flip ^= 1; vv.offsetTop = flip ? 150 : 0; return; } const a = document.activeElement; if (!a) return; const r = a.getBoundingClientRect(), y = MODE === 'a' ? r.top - vv.offsetTop : r.top;
    if (y < 0 || y + r.height > vv.height) vv.offsetTop = Math.max(0, Math.min(300, vv.offsetTop + (y + r.height > vv.height ? y + r.height - vv.height + 20 : y - 20))); else if (MODE === 'b') vv.offsetTop = 120; };
  const T = new WeakMap(); document.addEventListener('scroll', e => { const el = e.target === document ? document.scrollingElement : e.target; if (!kb || (T.get(el) ?? -1) === el.scrollTop) return; T.set(el, el.scrollTop); if (el.scrollHeight > el.clientHeight + 1 && el.clientHeight > 200) _mv.push([Math.round(performance.now() - window._t0), Math.round(el.scrollTop)]); setTimeout(() => { pan(); fire('scroll'); }, 16); }, true);
  document.addEventListener('focusin', e => { if (!e.target.matches('input,textarea')) return; kb = true; window._mv = []; window._t0 = performance.now(); const H = innerHeight; for (let i = 1; i <= 6; i++) setTimeout(() => { vv.height = H - 50 * i; pan(); fire('resize'); fire('scroll'); }, 50 * i); }, true);
  document.addEventListener('focusout', () => { kb = false; vv.height = innerHeight; vv.offsetTop = 0; fire('resize'); });
}"""
P = [('#/event/v1/edit', None), ('#/report/r1/edit', None), ('#/supply/k1/edit', None), ('#/supply/new', None), ('#/cat/c1/edit', None), ('#/search', None), ('#/doc/new?cat=c1', None),
     ('#/', "openLogSheet({catId:'c1',type:'diet'})"), ('#/', "openLogSheet({catId:'c1',type:'symptom'})"), ('#/', "openWeightSheet('c1',null,true,{})"), ('#/', "openLogSheet({catId:'c1',type:'stool'})")]
def run(mode):
    out = []; tot = 0
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/opt/pw-browsers/chromium')
        c = b.new_context(viewport={'width': W, 'height': 720}, has_touch=True, service_workers='block', color_scheme=DARK); pg = c.new_page(); pg.on('dialog', lambda d: d.accept())
        pg.add_init_script('(' + FAKE + ")('" + mode + "')"); pg.goto(BASE + '/demo.html'); time.sleep(2.5)
        for h, js in P:
            pg.evaluate("h=>{document.activeElement?.blur();document.querySelectorAll('.sheet-ov').forEach(x=>x.remove());document.body.classList.remove('noscroll');window._formDirty=false;location.hash=h}", h); time.sleep(.9); pg.evaluate("document.querySelectorAll('#app details').forEach(d=>d.open=true)"); time.sleep(.2)
            if js: pg.evaluate('()=>{' + js + '}'); time.sleep(1.2)
            pg.evaluate("()=>document.activeElement?.blur()"); time.sleep(.3)
            n = pg.evaluate("()=>{const r=[...document.querySelectorAll('.sheet-ov .sheet')].pop()||document.getElementById('app');const l=[...r.querySelectorAll('input,textarea')].filter(t=>kbIs(t)||(t.type==='number'&&t.getClientRects().length));window._L=l.length<4?l:[l[0],l[l.length>>1],l[l.length-1]];return window._L.length}")
            for i in range(n):
                r = pg.evaluate("""async i=>{const t=_L[i];t.focus({preventScroll:true});const h0=location.hash;await new Promise(r=>setTimeout(r,2100));const v=visualViewport,q=t.getBoundingClientRect(),y=__M==='a'?q.top-v.offsetTop:q.top;
                  const o={n:_mv.length,last:_mv.length?_mv[_mv.length-1][0]:0,see:y>=-1&&y+Math.min(q.height,60)<=v.height+1,y:Math.round(y),nm:t.name||t.placeholder||t.id||'',hash:h0===location.hash,foc:document.activeElement===t};t.blur();await new Promise(r=>setTimeout(r,250));return o}""".replace('__M', "'" + mode + "'"), i)
                tot += 1; bad = [k for k, v in (('一直動 %d 次、到 %dms' % (r['n'], r['last']), r['n'] > 2 or r['last'] > 1100), ('看不到格子 y=%d' % r['y'], mode != 'c' and not r['see']), ('換頁了', not r['hash']), ('焦點不見', not r['foc'])) if v]
                if bad: out.append(f"BAD {mode} {h} {js or ''} 「{r['nm']}」 " + '、'.join(bad))
        b.close()
    return tot, out
if __name__ == '__main__':
    with ThreadPoolExecutor(3) as x: R = list(x.map(run, 'abc'))
    for t, o in R: print('檢查', t, '格'); print(*o, sep='\n')
    print('TOTAL', sum(len(o) for _, o in R))
