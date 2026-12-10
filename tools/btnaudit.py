"""全 App 按鈕檢查：每一頁、每個面板裡看得到的按鈕／連結／可點的標籤
① 有沒有被別的東西擋住（中心點最上層的元素要是它自己或它裡面的東西）
② 真的用手指點一下（mouse.click）：不能有 pageerror、console error
③ 要有反應：網址變了、畫面有變動、跳出對話框、開啟選檔
每一頁用新的瀏覽器環境（示範資料重新建立），每個按鈕點之前都重新打開那一頁。
用法：python3 btnaudit.py [頁面數上限]"""
import time, sys, json
from playwright.sync_api import sync_playwright
import os, tempfile
T = os.path.dirname(os.path.abspath(__file__))   # tools 資料夾（互相讀 SHEETS 等）
S = os.environ.get('OUT') or tempfile.gettempdir()   # 截圖與結果輸出的位置（不放進專案）
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
BASE = BASE + '/demo.html?pv=0'
SEL = "button, a[href], label.btn, label:has(> input[type=file]), [role=button], summary, [data-gloss], [data-logedit], [data-logadd], .switch, label.check, label.chip, .chip"
LIST = r"""(sel) => {
  const vis = e => { if (!e.getClientRects().length) return false; const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4; };
  const root = [...document.querySelectorAll('.sheet-ov .sheet')].pop() || document;
  const all = [...root.querySelectorAll(sel)].filter(e => vis(e) && !e.closest('[disabled]') && !e.disabled);
  // 外層已經算過的（例如 label 裡的 button）只算外層
  const top = all.filter(e => !all.some(o => o !== e && o.contains(e)));
  return top.map((e, i) => ({ i, txt: (e.textContent || e.getAttribute('aria-label') || e.title || '').replace(/\s+/g, ' ').trim().slice(0, 24), tag: e.tagName, cls: String(e.className).slice(0, 40), href: e.getAttribute('href') || '', nav: !!e.closest('.bottomnav') }));
}"""
PICK = r"""([sel, i]) => {
  const vis = e => { if (!e.getClientRects().length) return false; const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4; };
  const root = [...document.querySelectorAll('.sheet-ov .sheet')].pop() || document;
  const all = [...root.querySelectorAll(sel)].filter(e => vis(e) && !e.closest('[disabled]') && !e.disabled);
  const top = all.filter(e => !all.some(o => o !== e && o.contains(e)));
  const e = top[i]; if (!e) return null;
  e.scrollIntoView({ block: 'center' });
  const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const h = document.elementFromPoint(x, y);
  const ok = h && (h === e || e.contains(h) || (e.htmlFor && h.id === e.htmlFor) || (h.tagName === 'LABEL' && h.contains(e)));
  window._mut = 0; window._mo && window._mo.disconnect();
  window._mo = new MutationObserver(ms => { window._mut += ms.length; }); window._mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
  window._h0 = location.hash;
  return { x, y, ok, hit: h ? h.tagName + '.' + String(h.className).slice(0, 30) + ' ' + (h.textContent || '').trim().slice(0, 15) : 'null', txt: (e.textContent || e.getAttribute('aria-label') || e.title || '').replace(/\s+/g, ' ').trim().slice(0, 24), same: !!e.getAttribute('href') && (e.getAttribute('href') === location.hash || (location.hash === '' && e.getAttribute('href') === '#/')), cur: e.matches('.on, .active, [aria-current], [aria-selected=true]'), em: document.body.classList.contains('emode') && !e.closest('.cedit, .savebar, .suptabs, #hdact') };
}"""
PAGES = ['#/', '#/rec', '#/rec?sec=daily', '#/rec?sec=reports', '#/rec?sec=visits', '#/rec?sec=charts', '#/rec?sec=weight', '#/rec?sec=docs',
  '#/supplies', '#/supplies?tab=care', '#/cal',
  '#/settings', *[f'#/settings/{x}' for x in 'backup cal care data diag display evtypes lab lists ocrtest order ranges rec reminders sup trash'.split()],
  '#/cat/c1', '#/cat/c1/info', '#/cat/c1/edit', '#/cat/new', '#/cat/c1/reminders',
  '#/report/new?cat=c1&kind=blood', '#/report/r1', '#/report/r1/edit', '#/report/r2',
  '#/event/new?cat=c1&type=visit', '#/event/new?cat=c1&type=vaccine',
  '#/supply/new', '#/supply/k1/edit', '#/supply/new?t=care', '#/supply/c1x/edit', '#/supply/k1',
  '#/doc/new?cat=c1', '#/search', '#/dups', '#/import?cat=c1']
src = open(T + '/scan475.py').read()
SHEETS = eval(src.split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
LIMIT = int(sys.argv[1]) if len(sys.argv) > 1 else 999
OPEN = "document.querySelectorAll('#app details').forEach(d=>d.open=true)"
out = open(S + '/btnaudit.txt', 'w')
def log(*a):
    s = ' '.join(str(x) for x in a); print(s); out.write(s + '\n'); out.flush()
probs = []
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    navdone = False
    jobs = [('page', h, None) for h in PAGES[:LIMIT]] + [('sheet', n, js) for n, js in SHEETS[:LIMIT]]
    for kind, name, js in jobs:
        c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block'); pg = c.new_page()
        st = {'err': [], 'dlg': [], 'fc': 0}
        pg.on('pageerror', lambda e: st['err'].append('pageerror ' + str(e)[:160]))
        pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and st['err'].append('console ' + m.text[:160]))
        pg.on('dialog', lambda d: (st['dlg'].append(d.message[:40]), d.dismiss()))
        pg.on('filechooser', lambda f: st.__setitem__('fc', st['fc'] + 1))
        pg.goto(BASE + '#/'); pg.wait_for_timeout(2500)
        def openit():
            pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
            if kind == 'page':
                pg.evaluate("location.hash='#/settings/x'"); pg.wait_for_timeout(150)
                pg.evaluate(f"location.hash={json.dumps(name)}"); pg.wait_for_timeout(1100); pg.evaluate(OPEN); pg.wait_for_timeout(250)
            else:
                pg.evaluate("location.hash='#/settings/x'"); pg.wait_for_timeout(150); pg.evaluate("location.hash='#/'"); pg.wait_for_timeout(900)
                pg.evaluate(js); pg.wait_for_timeout(800)
                pg.evaluate("document.querySelectorAll('.sheet-ov details').forEach(d=>d.open=true)"); pg.wait_for_timeout(200)
        openit()
        st['err'].clear()
        items = pg.evaluate(LIST, SEL)
        items = [x for x in items if not (x['nav'] and navdone)]
        if kind == 'page' and any(x['nav'] for x in items): navdone = True
        seen, todo = set(), []
        for x in items:
            k = (x['tag'], x['cls'], x['txt'], x['href'])
            if k in seen: continue
            seen.add(k); todo.append(x)
        todo = todo[:45]
        nbad = 0
        for x in todo:
            openit(); st['err'].clear(); st['dlg'].clear(); st['fc'] = 0
            r = pg.evaluate(PICK, [SEL, x['i']])
            if not r:
                log('  ?? 重新打開後找不到', x['txt']); continue
            if r['txt'] != x['txt']:
                log('  ?? 順序變了', x['txt'], '→', r['txt']); continue
            issue = []
            if not r['ok']: issue.append('被擋住：' + r['hit'])
            if x['href'].startswith('http'):
                if issue: probs.append((name, x['txt'], issue)); log('  BAD', x['txt'], issue)
                continue
            pg.mouse.click(r['x'], r['y']); pg.wait_for_timeout(700)
            try:
                mut, h = pg.evaluate("[window._mut || 0, location.hash, window._h0]")[0:2], pg.evaluate("location.hash !== window._h0")
            except Exception:
                mut, h = [1], True   # 整頁重新載入
            eff = h or mut[0] > 0 or st['dlg'] or st['fc'] or len(c.pages) > 1
            if st['err']: issue.append('錯誤：' + ' | '.join(st['err'][:2]))
            if not eff and not r['same'] and not r['cur'] and not r['em']: issue.append('按了沒反應')   # 編輯模式裡畫面只是預覽，點項目本來就不動作（v463）
            if issue:
                nbad += 1; probs.append((name, x['txt'], issue)); log('  BAD', repr(x['txt']), x['tag'], x['cls'][:30], issue)
        log(('BAD ' if nbad else 'ok  ') + kind + ' ' + name + f'  （{len(todo)} 個）')
        c.close()
    log('TOTAL', len(probs))
    b.close()
