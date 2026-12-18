"""點輸入框時的位置（v614，使用者選 pv=kb A，要嚴謹確認所有相關排版）。
全 App 頁面（align.py PAGES＋用品表單）＋全部面板（scan475.py SHEETS），每個畫面把看得到的文字格一個一個點一次
（同一種列只點前 3 個，例如報告的數值列），用 window._kbH 模擬 300 高的鍵盤，檢查：
  TOP   格子（連同欄位名稱）有移到上方：整頁＝標題列下面 12；面板＝面板標題下面
  SEE   格子整個在看得到的範圍（標題列下面、鍵盤上面）
  LIST  輸入過的內容清單接在格子下面，下緣在鍵盤上緣再往上 64（Safari 網址列）以內，至少 96 高
  WIDE  沒有左右捲動
  PAD   離開格子後補的空白要拿掉
  BAR   整頁打字時下方的「取消｜儲存」要藏起來
用法：python3 kb.py [light|dark]，W=320 可以換寬度。印出 TOTAL。KBOFF=1 關掉移到上方（驗證這個檢查抓得到錯）。"""
import time, sys, os
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get('BASE', 'http://localhost:8765')
W = int(os.environ.get('W', '0') or 0)
SCHEME = sys.argv[1] if len(sys.argv) > 1 else 'light'
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
LIST = r"""() => {
  const root = [...document.querySelectorAll('.sheet-ov .sheet')].pop() || document.getElementById('app');
  const seen = {}, out = [];
  [...root.querySelectorAll(KB_TXT)].forEach((t, i) => {
    if (!kbIs(t)) return;
    if (!t.closest('.sheet') && kbFixed(t)) return;
    const b = kbBox(t), sig = (b.className || b.tagName) + '|' + (t.name || t.className || '') + '|' + (t.dataset.hist ? 'h' : '');
    seen[sig] = (seen[sig] || 0) + 1; if (seen[sig] > 3) return;
    t.dataset.kbt = i; out.push(i);
  });
  return out;
}"""
CHK = r"""(i) => {
  const t = document.querySelector('[data-kbt="' + i + '"]'); if (!t) return ['不見了'];
  const bad = [], name = (kbBox(t).querySelector('span, b, label')?.textContent || t.getAttribute('aria-label') || t.name || t.placeholder || '').trim().slice(0, 14);
  if (document.activeElement !== t) return ['點了沒有焦點 「' + name + '」'];
  const kt = kbTop(), r = kbBox(t).getBoundingClientRect(), ri = t.getBoundingClientRect(), sh = t.closest('.sheet');
  if (sh) {
    const hb = kbSheetHead(sh), canDown = sh.scrollTop + sh.clientHeight < sh.scrollHeight - 1;
    if (r.top < hb - 1) bad.push('SEE 被面板標題擋住（格子 ' + Math.round(r.top) + '，標題下緣 ' + Math.round(hb) + '）');
    else if (Math.abs(r.top - (hb + 12)) > 6 && canDown) bad.push('TOP 面板裡格子在標題下面 ' + Math.round(r.top - hb));
  } else {
    const tb = document.querySelector('.topbar'), tbB = tb && tb.getClientRects().length ? tb.getBoundingClientRect().bottom : 0;
    if (Math.abs(r.top - (tbB + 12)) > 6) bad.push('TOP 格子上緣 ' + Math.round(r.top) + '（應該 ' + Math.round(tbB + 12) + '）');
    if (ri.top < tbB - 1) bad.push('SEE 被標題列擋住');
    if (!document.body.classList.contains('kbon') && document.querySelector('.savebar')?.getClientRects().length && getComputedStyle(document.querySelector('.savebar')).display !== 'none' && getComputedStyle(document.querySelector('.savebar')).visibility !== 'hidden') bad.push('BAR 儲存列沒有藏起來');
  }
  if (ri.bottom > kt + 1 && ri.height < kt - 100) bad.push('SEE 格子被鍵盤擋住（下緣 ' + Math.round(ri.bottom) + '，鍵盤 ' + Math.round(kt) + '）');
  const sg = t.nextElementSibling;
  if (sg && sg.classList.contains('sugg') && !sg.hidden && sg.getClientRects().length) {
    const s = sg.getBoundingClientRect();
    if (s.top < ri.bottom - 1) bad.push('LIST 清單蓋住格子');
    if (s.bottom > kbBottom(t) + 2) bad.push('LIST 清單下緣 ' + Math.round(s.bottom) + ' 超過 ' + Math.round(kbBottom(t)));
    if (s.height < 90 && sg.scrollHeight > s.height + 2) bad.push('LIST 清單太矮 ' + Math.round(s.height));
  }
  if (document.scrollingElement.scrollWidth > innerWidth + 1) bad.push('WIDE 左右可以捲');
  return bad.map(x => x + ' 「' + name + '」');
}"""
src = open(T + '/align.py').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0]) + ['#/supply/k1/edit', '#/supply/new']
OPEN = "document.querySelectorAll('#app details').forEach(d=>d.open=true); document.querySelector('[data-other=manual]')?.click()"
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    dev = dict(p.devices['iPhone 13'])
    if W: dev['viewport'] = {'width': W, 'height': dev['viewport']['height']}
    c = b.new_context(**dev, service_workers='block', color_scheme=SCHEME); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5)
    if os.environ.get('KBOFF'): pg.evaluate('window._kbOff = 1')   # 驗證：關掉移到上方，應該抓到很多錯
    total = 0; nin = 0
    def run(name, reopen):
        global total, nin
        ids = pg.evaluate(LIST)
        for i in ids:
            pg.evaluate("window._kbH=300; document.activeElement?.blur?.()"); time.sleep(.25)
            if pg.evaluate("!!document.querySelector('.kbpad')"):
                total += 1; print('BAD', name, 'PAD 離開格子後空白沒有拿掉')
            if not pg.evaluate(f"!!document.querySelector('[data-kbt=\"{i}\"]')"):
                reopen(); pg.evaluate(LIST)
            pg.evaluate(f"(()=>{{const t=document.querySelector('[data-kbt=\"{i}\"]'); t && t.focus();}})()"); time.sleep(.5)
            r = pg.evaluate(CHK, i); nin += 1
            if r: total += len(r); print('BAD', name); [print('    ', x) for x in r]
        pg.evaluate("document.activeElement?.blur?.()"); time.sleep(.3)
        if pg.evaluate("!!document.querySelector('.kbpad')"): total += 1; print('BAD', name, 'PAD 離開格子後空白沒有拿掉')
    for h in PAGES:
        def op(h=h):
            pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
            pg.evaluate("window._formDirty=false;location.hash='#/settings/x'"); time.sleep(.15); pg.evaluate(f"location.hash='{h}'"); time.sleep(1.3)
            pg.evaluate(OPEN); time.sleep(.4)
        op(); run(h, op)
    sheets = eval(open(T + '/scan475.py').read().split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
    for name, js in sheets:
        def op(js=js):
            pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
            try: pg.evaluate(js); time.sleep(.9)
            except Exception: pass
        op(); run('面板 ' + name, op)
    print('ERRS', errs); print('INPUTS', nin); print('TOTAL', total + len(errs))
    b.close()
