"""用品相關畫面（v494 使用者選 B）：日期格旁邊的「清除」一律顯示在格子外面的最右小欄，和同卡片的單位（包／天／元）同一欄。
掃全部頁面＋面板（編輯用品會把每一筆開封展開），列出有日期格卻沒有顯示「清除」的列（v514 使用者回報編輯用品的開封日期沒有清除；先用改壞前的版本跑過，抓得到）。
v537 使用者回報庫存分批「有效期限」沒有清除：之前只找 .frow 等列，分批的 .bln 被跳過；改成任何日期格都檢查。
v517 加：同卡片「清除」「刪除」文字中心一致、開封「剩下 N 天」和日期格置中對齊（比文字位置，不是只比按鈕外框）。
v538 使用者：一定要填的日期旁邊不需要清除、輸入框向右延伸並對齊 → 必填日期改成檢查「沒有清除」且右邊緣和同卡片最右邊的控制項一致。
用法：python3 clr.py [light|dark] [all]（all＝不限用品畫面，全部列出來看）"""
import time, sys, os
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
SCHEME = sys.argv[1] if len(sys.argv) > 1 else 'light'
ALL = 'all' in sys.argv
JS = r"""(all) => {
  const vis = e => { if (!e || !e.getClientRects().length) return false; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const root = [...document.querySelectorAll('.sheet-ov .sheet')].pop() || document.getElementById('app');
  const sup = all || /^#\/supply|^#\/supplies/.test(location.hash) || !!root.closest('.sheet-ov') && !!root.querySelector('.rstock, .usesheet, .cdone, .cd2, .supf') || root.matches('.rstock, .usesheet, .cdone, .cd2');
  if (!sup) return [];
  const out = [];
  root.querySelectorAll('input[type=date]').forEach(inp => {
    if (!vis(inp) && !vis(inp.closest('.sdw'))) return;
    if (inp.classList.contains('remdate') || inp.closest('.drange, .cmpdates')) return;   // 提醒頁日期後面是「停止」（等於清除）；篩選用的日期區間不加清除
    const row = inp.closest('.frow, .xrow, .remrow, .usdate, .bln, .opc, label, .dwrap') || inp.parentElement;   // v537：庫存分批的有效期限（.bln）之前沒掃到，任何日期格都要找得到所在的列
    const lab = (row.querySelector(':scope > span, :scope > b, label')?.textContent || inp.getAttribute('aria-label') || inp.name || '').trim().slice(0, 10);
    const clr = [...row.querySelectorAll('.dclr, .xclr, [data-clr], .gclr')].find(vis);
    if (inp.required) {   // v538 必填日期：不要清除，格子延伸到同卡片最右邊（和其他格子、單位、按鈕的右邊緣對齊）
      if (clr) out.push(`必填日期不該有清除：${lab}`);
      if (inp.closest('.grid2:not(.g1)')) return;   // 同一行並排的欄位（日期｜時間）不比右邊緣
      const box = vis(inp.closest('.sdw')) ? inp.closest('.sdw') : inp, card = inp.closest('.card, .sheet, form') || root, R = box.getBoundingClientRect().right;
      const rs = [...card.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=hidden]), select, textarea, .fstep, .u, .dclr, .xclr, .gclr, .kindsel')].filter(vis).filter(e => e !== inp && !e.closest('.grid2:not(.g1) > *:not(:last-child)')).map(e => e.getBoundingClientRect().right);
      const mx = rs.length ? Math.max(...rs) : R;
      if (R < mx - 1) out.push(`必填日期沒有延伸到最右邊 差 ${Math.round(mx - R)}px：${lab}`);
      return;
    }
    if (!clr) out.push(`沒有清除：${lab}`);   // 清除和單位是否同一欄由 col.py 檢查
  });
  // v517：同一張卡片裡最右小欄的文字按鈕（清除、刪除）文字中心要一致——v516 只比了按鈕外框（一樣），文字因為清除多了左邊 8px 內距而差 4px；
  // 開封的「剩下 N 天」文字中心要和年月日格子的文字中心一致
  const tc = e => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return (b.left + b.right) / 2; };
  root.querySelectorAll('.card, .sheet').forEach(card => {
    const bs = [...card.querySelectorAll('.dclr, .xclr, .opdel')].filter(vis).filter(e => e.closest('.card, .sheet') === card);
    if (bs.length > 1) { const cs = bs.map(tc), mn = Math.min(...cs), mx = Math.max(...cs); if (mx - mn > 1) out.push(`清除／刪除文字沒對齊 ${Math.round(mx - mn)}px：${bs.map(e => e.textContent.trim()).join('、')}`); }
    card.querySelectorAll('.ophd .oprv').forEach(l => { const d = l.closest('.opc')?.querySelector('.sdw .sdv, .sdw, input[type=date]'); if (vis(l) && d && Math.abs(tc(l) - tc(d)) > 1) out.push(`剩下天數沒和日期格置中對齊 ${Math.round(tc(l) - tc(d))}px`); });
  });
  return out;
}"""
src = open(T + '/align.py').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0])
OPEN = "document.querySelectorAll('#app details').forEach(d=>d.open=true); document.querySelector('[data-other=manual]')?.click()"
OPEN += ";document.querySelector('#hdact.hdtune:not(.emon)')?.click()" if __import__('os').environ.get('TUNE') else ''   # v531 TUNE=1：右上角編輯模式打開後再檢查一次
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block', color_scheme=SCHEME); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5)
    total = 0
    def rep(name, r):
        global total
        total += len(r)
        if r: print('BAD ' + name); [print('    ', x) for x in r]
    for h in PAGES:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        pg.evaluate("location.hash='#/settings/x'"); time.sleep(.15); pg.evaluate(f"location.hash='{h}'"); time.sleep(1.3)
        pg.evaluate(OPEN); time.sleep(.6); pg.evaluate(OPEN); time.sleep(.3)
        rep(h, pg.evaluate(JS, ALL))
        n = pg.evaluate("document.querySelectorAll('#oplist .oprow').length")
        for i in range(n):   # 每一筆開封都展開檢查
            pg.evaluate(f"document.querySelectorAll('#oplist .oprow')[{i}].click()"); time.sleep(.3)
            rep(f'{h} 開封 {i + 1}', pg.evaluate(JS, ALL))
    sheets = eval(open(T + '/scan475.py').read().split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
    for name, js in sheets:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        try: pg.evaluate(js); time.sleep(.9)
        except Exception: print('OPENFAIL', name); continue
        pg.evaluate("document.querySelectorAll('.sheet-ov details').forEach(d=>d.open=true)"); time.sleep(.2)
        rep('面板 ' + name, pg.evaluate(JS, ALL))
    print('ERRS', errs); print('TOTAL', total)
    b.close()
