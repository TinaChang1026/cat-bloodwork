"""選項按鈕（chips）不能換行、有加減格的列名稱不能變好幾行（v492 使用者要求：換砂完成面板的類別選項換到第二行只剩「日用品」、
用品名稱擠成兩三行）。先把示範資料的名稱改長，掃全部頁面與面板（和 align／fill 同一份清單）。
規則：①同一組選項按鈕（.chips 裡的 .chipbtn）全部要在同一行（v502 起 App 自動改成一行左右滑動，放不下時右邊漸淡＋「›」，這裡檢查「›」有出現、上下置中、貼齊右邊）；③可以左右滑動的列都要有 ‹ ›（v530）；②同一列有加減格（.stepper／.fstep）時，
名稱最多一行，太長用「…」或改成下拉。用法：python3 wrap.py [light|dark]"""
import time, sys, os
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
SCHEME = sys.argv[1] if len(sys.argv) > 1 else 'light'
LONG = r"""async () => {
  for (const s of await dbAll('supplies')) { s.name = s.name + '植物香氛（風鈴山谷）'; await dbPut('supplies', s); }
  // 每個類別都有庫存（使用者手機上的樣子），完成面板的類別選項才會多到換行
  for (const c of SUPPLY_CATS) await dbPut('supplies', { id: 'wr' + c.k, name: c.label + '示範', cat: c.k, mode: 'stock', stock: 3, unit: c.unit });
  // v530 貓咪多到頭像列放不下（貓咪頁、面板的貓咪選擇）
  for (const n of ['小橘子', '芝麻湯圓', '奶茶', '可可', '布丁', '雪球']) await dbPut('cats', { id: 'wc' + n, name: n, sex: '', breed: '' });
}"""
JS = r"""() => {
  const vis = e => e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  const out = [];
  document.querySelectorAll('.chips').forEach(g => {
    if (!vis(g) || g.closest('.pvbar')) return;
    const bs = [...g.children].filter(x => vis(x) && x.matches('.chipbtn, button, label'));
    if (bs.length < 2) return;
    const tops = new Set(bs.map(x => Math.round(x.getBoundingClientRect().top / 8)));
    if (tops.size > 1) out.push(`選項換行（${bs.length} 個分成 ${tops.size} 行）：` + bs.map(x => x.textContent.trim()).join('、').slice(0, 40));
  });
  document.querySelectorAll('.stepper, .fstep').forEach(st => {
    if (!vis(st) || st.closest('.pvbar')) return;
    const row = st.closest('.srow, .frow, .lrow, .urow, li, .row') || st.parentElement;
    const b = row && [...row.querySelectorAll('b, .supname > b, span')].find(x => vis(x) && !st.contains(x) && x.textContent.trim().length > 1);
    if (!b) return;
    const lh = parseFloat(getComputedStyle(b).lineHeight) || parseFloat(getComputedStyle(b).fontSize) * 1.4;
    if (b.getBoundingClientRect().height > lh * 1.6) out.push('有加減格的名稱變好幾行：' + b.textContent.trim().slice(0, 24));
  });
  // v502 一行左右滑動（.hsw）：放不下時「›」要出現，和選項上下置中、貼齊選項區右邊
  document.querySelectorAll('.hsw.ov').forEach(w => {
    if (!vis(w)) return;
    const g = w.querySelector(':scope > .hsg'), b = g.querySelector(':scope > .chipbtn, :scope > button, :scope > a, :scope > label, .chipbtn, button'), a = w.querySelector('.hswar.r');
    if (!b || !a) { out.push('左右滑動沒有箭頭'); return; }
    const br = b.getBoundingClientRect(), ar = a.getBoundingClientRect(), gr = g.getBoundingClientRect(), pr = parseFloat(getComputedStyle(g).paddingRight) || 0;
    if (g.scrollLeft < 2 && getComputedStyle(a).opacity === '0') out.push('右邊還有選項但沒有「›」：' + g.textContent.trim().slice(0, 20));
    if (Math.abs((br.top + br.height / 2) - (ar.top + ar.height / 2)) > 2) out.push('「›」和選項沒有上下置中：' + g.textContent.trim().slice(0, 20));
    if (Math.abs(ar.right - (gr.right - pr)) > 2) out.push('「›」沒有貼齊選項區右邊：' + g.textContent.trim().slice(0, 20));
  });
  // v531 灰色圓角選項（很多個）不能換成兩行，一律一行左右滑動（使用者：所有這種灰色圓弧框、列很多選擇的都改成左右滑動）
  document.querySelectorAll('body *').forEach(g => {
    if (!vis(g) || g.closest('.pvbar, .hsw')) return;
    const cs = getComputedStyle(g); if (cs.display !== 'flex' || cs.flexWrap !== 'wrap') return;
    const kids = [...g.children].filter(x => vis(x));
    const pills = kids.filter(x => { const el = x.matches('label') ? (x.querySelector('span') || x) : x; return x.matches('button, a, label, .chipbtn') && parseFloat(getComputedStyle(el).borderTopLeftRadius) >= el.getBoundingClientRect().height / 2 - 2; });
    if (pills.length < 2 || pills.length < kids.length * .8) return;
    if (new Set(pills.map(x => Math.round(x.getBoundingClientRect().top / 8))).size > 1) out.push('圓角選項換行（要改成左右滑動）：' + g.className + ' ' + pills.map(x => x.textContent.trim()).join('、').slice(0, 24));
  });
  // v530 可以左右滑動的列都要有箭頭（品種選項滑動卻沒有 ‹ ›）：overflow-x 可捲動、內容超出，又不在 .hsw 裡的就是漏掉
  document.querySelectorAll('body *').forEach(e => {
    if (!vis(e) || e.closest('.pvbar') || e.matches('.matrix-wrap, .chart-wrap, textarea, input, select')) return;
    const ox = getComputedStyle(e).overflowX; if (ox !== 'auto' && ox !== 'scroll') return;
    if (e.scrollWidth - e.clientWidth <= 2 || e.parentElement.classList.contains('hsw')) return;
    out.push('左右滑動沒有 ‹ ›：' + e.className + ' ' + e.textContent.trim().replace(/\s+/g, ' ').slice(0, 20));
  });
  return [...new Set(out)];
}"""
src = open(T + '/align.py').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0])
OPEN = src.split('OPEN = ', 1)[1].split('\n', 1)[0].strip('"')
OPEN += ";document.querySelector('#hdact.hdtune:not(.emon)')?.click()" if __import__('os').environ.get('TUNE') else ''   # v531 TUNE=1：右上角編輯模式打開後再檢查一次
sheets = eval(open(T + '/scan475.py').read().split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block', color_scheme=SCHEME); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5); pg.evaluate(LONG); time.sleep(.5)
    total = 0
    def check(name):
        global total
        r = pg.evaluate(JS); total += len(r)
        print(('BAD ' if r else 'ok  ') + name); [print('    ', x) for x in r]
    for h in PAGES:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        pg.evaluate("location.hash='#/settings/x'"); time.sleep(.15); pg.evaluate(f"location.hash='{h}'"); time.sleep(1.3)
        pg.evaluate(OPEN); time.sleep(.5)
        check(h)
    for name, js in sheets:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
        try: pg.evaluate(js); time.sleep(.9)
        except Exception: print('OPENFAIL', name); continue
        pg.evaluate("document.querySelectorAll('.sheet-ov details').forEach(d=>d.open=true)"); time.sleep(.2)
        # 完成面板：每個類別都點一次再檢查
        ucs = pg.evaluate("[...document.querySelectorAll('.sheet-ov [data-uc]')].map(x=>x.dataset.uc)")
        if ucs:
            for k in ucs:
                pg.evaluate(f"document.querySelector('.sheet-ov [data-uc=\"{k}\"]')?.click()"); time.sleep(.3); check(f'面板 {name}（{k or "不扣除"}）')
        else: check('面板 ' + name)
    print('ERRS', errs); print('TOTAL', total)
    b.close()
