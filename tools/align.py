"""全 app 對齊掃描：每一頁、每個面板，找出「同一種列」（同樣父層 class＋自己的 class，至少 2 列），
檢查 ① 每列最右邊的控制項（輸入框、下拉、按鈕、加減格、箭頭）右邊緣是否同一條線
② 同一種列裡的輸入框／下拉高度是否一樣 ③ 輸入框／下拉左邊緣是否同一條線（同一欄）
用法：python3 align.py [light|dark]"""
import time, sys, json
from playwright.sync_api import sync_playwright
import os, tempfile
T = os.path.dirname(os.path.abspath(__file__))   # tools 資料夾（互相讀 SHEETS 等）
S = os.environ.get('OUT') or tempfile.gettempdir()   # 截圖與結果輸出的位置（不放進專案）
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
SCHEME = sys.argv[1] if len(sys.argv) > 1 else 'light'
JS = r"""() => {
  const vis = e => { if (!e || !e.getClientRects().length) return false; const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const root = [...document.querySelectorAll('.sheet-ov .sheet')].pop() || document.getElementById('app');
  const CTRL = 'input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea, button, a.btn, .stepper, .fstep, .bpin, .uin, .switch, svg.chevr, .chevr, .kvic, .seg, .segc, .lgslide, .frow > .u';   // 列尾的單位（例如「元」）也算這一列最右邊的東西
  const keyOf = e => (e.parentElement?.className || e.parentElement?.tagName) + ' > ' + e.tagName + '.' + (e.className || '');
  const groups = {};
  root.querySelectorAll('*').forEach(e => {
    if (!vis(e) || !e.className || typeof e.className !== 'string') return;
    if (e.closest('.pvbar, .bottomnav, .savebar, .cbar, .seg, .chips, .quickrow, .photos, .catstrip, .tabs, .mtabs, .subtabs, nav')) return;
    if (!/row|kv|item|field|line|frow|irow|brow|srow|lgrow|cerow|setkv/.test(e.className)) return;
    (groups[keyOf(e)] ||= []).push(e);
  });
  const out = [];
  const inkRight = (row, after) => { let m = -1; const w = document.createTreeWalker(row, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.nodeValue.trim() || !vis(n.parentElement) || n.parentElement.closest('select, .rng')) continue; const rg = document.createRange(); rg.selectNodeContents(n); for (const r of rg.getClientRects()) if (r.left >= after - 1) m = Math.max(m, r.right); } row.querySelectorAll('svg, button, input, select, .switch').forEach(e => { if (!vis(e) || e.closest('.rng')) return; const r = e.getBoundingClientRect(); if (r.left >= after - 1) m = Math.max(m, r.right); }); return m; };
  const gap = [];
  root.querySelectorAll('.irow, .frow, .setkv, .lgrow, .brow, .srow').forEach(row => {
    if (!vis(row)) return;
    const pr = parseFloat(getComputedStyle(row).paddingRight) || 0, edge = row.getBoundingClientRect().right - pr;
    row.querySelectorAll(':scope > input, :scope > select, :scope > .fstep, :scope > .stepper').forEach(f => {
      if (!vis(f)) return; const fr = f.getBoundingClientRect();
      const box = row.closest('details, .card, .setlist, .sheet') || row.parentElement;
      const kept = [...box.querySelectorAll('.irow, .frow, .setkv, .lgrow, .brow, .srow')].some(o => o !== row && vis(o) && inkRight(o, fr.right + 1) > 0);   // 同一張卡片別列在這個位置有東西＝刻意保留的空欄
      if (!kept && inkRight(row, fr.right + 1) < 0 && edge - fr.right > 6) gap.push([row.textContent.replace(/\s+/g, ' ').trim().slice(0, 18), Math.round(edge - fr.right)]);
    });
  });
  if (gap.length) out.push({ k: '右邊空一格（最右邊的輸入框／下拉沒有貼齊這一列的右邊）', probs: [JSON.stringify(gap.slice(0, 8))] });
  for (const [k, rows] of Object.entries(groups)) {
    if (rows.length < 2) continue;
    // 只比對同一個卡片／區塊裡的列（不同卡片的寬度本來就可能不同）
    const byCard = {};
    rows.forEach(r => { const c = r.closest('.card, .setlist, .sheet, details, .group, form, #app'); const id = c ? (c.dataset.alk ||= Math.random().toString(36).slice(2)) : 'x'; (byCard[id] ||= []).push(r); });
    for (let rs of Object.values(byCard)) {
      rs = rs.filter(r => r.querySelectorAll('button').length <= 3);
      const tops = rs.map(r => Math.round(r.getBoundingClientRect().top));
      if (new Set(tops).size < tops.length) continue;   // 同一行並排的欄位（兩欄、三欄格子）
      if (rs.length < 2) continue;
      const info = rs.map(r => {
        const cs = [...r.querySelectorAll(CTRL)].filter(c => vis(c) && !c.closest('.rng, .stepper .u') && c.closest('[class]') && (c.parentElement.closest(CTRL) === null || c.matches('.stepper, .fstep, .seg, .segc, .lgslide')));
        const top = cs.filter(c => !cs.some(o => o !== c && o.contains(c)));
        const rr = r.getBoundingClientRect();
        const right = top.length ? Math.max(...top.map(c => c.getBoundingClientRect().right)) : null;
        const fld = top.filter(c => c.matches('input, select'));
        return { txt: r.textContent.replace(/\s+/g, ' ').trim().slice(0, 18), rowR: Math.round(rr.right), right: right && Math.round(right),
          fh: fld.map(c => Math.round(c.getBoundingClientRect().height)), fl: fld.map(c => Math.round(c.getBoundingClientRect().left)) };
      });
      const withC = info.filter(i => i.right != null);
      const probs = [];
      if (withC.length >= 2) {
        const rs2 = withC.map(i => i.right); if (Math.max(...rs2) - Math.min(...rs2) > 2) probs.push('右邊緣不齊 ' + JSON.stringify(withC.map(i => [i.txt, i.right])));
        const hs = withC.flatMap(i => i.fh); if (hs.length >= 2 && Math.max(...hs) - Math.min(...hs) > 2) probs.push('高度不同 ' + JSON.stringify(withC.filter(i => i.fh.length).map(i => [i.txt, i.fh])));
        const ls = withC.filter(i => i.fl.length).map(i => i.fl[0]); if (ls.length >= 2 && Math.max(...ls) - Math.min(...ls) > 2) probs.push('左邊緣不齊 ' + JSON.stringify(withC.filter(i => i.fl.length).map(i => [i.txt, i.fl[0]])));
      }
      if (probs.length) out.push({ k: k.slice(0, 90), probs });
    }
  }
  return out;
}"""
PAGES = ['#/', '#/rec', '#/rec?sec=daily', '#/rec?sec=reports', '#/supplies', '#/supplies?tab=care', '#/cal',
  '#/settings', *[f'#/settings/{x}' for x in 'backup cal care data diag display evtypes home lab lists ocrtest order ranges rec reminders sup trash'.split()],
  '#/cat/c1', '#/cat/c1/info', '#/cat/c1/edit', '#/cat/new', '#/report/new?cat=c1&kind=blood', '#/report/r1', '#/report/r1/edit', '#/report/r2',
  '#/event/new?cat=c1&type=visit', '#/event/new?cat=c1&type=vaccine', '#/supply/new', '#/supply/k1/edit', '#/supply/new?t=care', '#/supply/c1x/edit',
  '#/doc/new?cat=c1', '#/search', '#/supplies/names', '#/dups', '#/import?cat=c1', '#/supply/k1', '#/cat/c1/reminders']
OPEN = "document.querySelectorAll('#app details').forEach(d=>d.open=true); document.querySelector('[data-other=manual]')?.click()"
OPEN += ";document.querySelector('#hdact.hdtune:not(.emon)')?.click()" if __import__('os').environ.get('TUNE') else ''   # v531 TUNE=1：右上角編輯模式打開後再檢查一次
SHEETS = [l.split(', ', 1) for l in []]
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block', color_scheme=SCHEME); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5)
    total = 0
    for h in PAGES:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        pg.evaluate("location.hash='#/settings/x'"); time.sleep(.15); pg.evaluate(f"location.hash='{h}'"); time.sleep(1.3)
        pg.evaluate(OPEN); time.sleep(.6); pg.evaluate(OPEN); time.sleep(.3)
        r = pg.evaluate(JS); total += len(r)
        print(('BAD ' if r else 'ok  ') + h)
        for x in r:
            print('    ', x['k']); [print('       ', q[:300]) for q in x['probs']]
    # 面板
    from importlib.machinery import SourceFileLoader
    src = open(T + '/scan475.py').read()
    sheets = eval(src.split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
    for name, js in sheets:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        try: pg.evaluate(js); time.sleep(.9)
        except Exception as e: print('OPENFAIL', name); continue
        pg.evaluate("document.querySelectorAll('.sheet-ov details').forEach(d=>d.open=true)"); time.sleep(.2)
        r = pg.evaluate(JS); total += len(r)
        print(('BAD ' if r else 'ok  ') + '面板 ' + name)
        for x in r:
            print('    ', x['k']); [print('       ', q[:300]) for q in x['probs']]
    print('ERRS', errs); print('TOTAL', total)
    b.close()
