import time
from playwright.sync_api import sync_playwright
import os, tempfile
T = os.path.dirname(os.path.abspath(__file__))   # tools 資料夾（互相讀 SHEETS 等）
S = os.environ.get('OUT') or tempfile.gettempdir()   # 截圖與結果輸出的位置（不放進專案）
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
res = []
def ck(n, ok, info=''): res.append(ok); print(('PASS ' if ok else 'FAIL ') + n, info)
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block'); pg = c.new_page()
    pg.on('dialog', lambda d: d.accept())
    hs = lambda: pg.evaluate("location.hash")
    def go(sel): pg.click(sel); time.sleep(1.2); return hs()
    def H(h): pg.evaluate(f"location.hash='{h}'"); time.sleep(1.3); return hs()
    pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5)
    # 1 首頁 → 貓咪 → 基本資料 → 返回 → 返回
    a = go('#app a[href^="#/cat/c1"]'); i = H('#/cat/c1/info')
    ck('貓咪 → 基本資料 → 返回貓咪', go('#back') == a, hs()); ck('再返回首頁', go('#back') in ('#/', ''), hs())
    # 2 設定 → 診斷 → 辨識測試 → 返回 ×3
    go('#hdact'); go('a[href="#/settings/diag"]'); go('a[href="#/settings/ocrtest"]')
    ck('辨識測試 返回 診斷', go('#back') == '#/settings/diag'); ck('診斷 返回 設定', go('#back') == '#/settings'); ck('設定 返回 首頁', go('#back') in ('#/', ''))
    # 3 紀錄（醫療）→ 報告 → 返回同一個篩選
    go('.bottomnav a[data-nav=log]'); r0 = H('#/rec?sec=reports&cat=c1')
    r1 = H('#/report/r1')
    ck('報告 返回紀錄同一頁', r1 != r0 and go('#back') == r0, (r0, r1, hs()))
    # 4 日曆 → 紀錄 → 返回日曆
    go('.bottomnav a[data-nav=cal]'); c0 = hs()
    H('#/event/f1'); ck('日曆 → 紀錄 → 返回日曆', go('#back') == c0, (c0, hs()))
    # 5 庫存 → 編輯用品 → 取消
    go('.bottomnav a[data-nav=supplies]'); s0 = hs()
    pg.click('.sup[data-id="k1"] .supmain'); time.sleep(1.3)
    ck('編輯用品 取消 回庫存', go('[data-cancel]') == s0, hs())
    # 6 編輯用品 → 返回後再返回不會回到編輯頁
    pg.click('.sup[data-id="k1"] .supmain'); time.sleep(1.3); go('#back')
    ck('庫存是最上層（沒有返回鍵）', pg.evaluate("document.querySelector('#back').hidden"))
    # 7 設定 → 資料管理 → 最近刪除 → 返回 ×2
    go('.bottomnav a[data-nav=cats]'); go('#hdact'); go('a[href="#/settings/data"]'); go('a[href="#/settings/trash"]')
    ck('最近刪除 返回 資料管理', go('#back') == '#/settings/data'); ck('資料管理 返回 設定', go('#back') == '#/settings')
    b.close()
print('ALL', all(res))
