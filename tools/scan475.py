import time, sys, json
from playwright.sync_api import sync_playwright
import os, tempfile
T = os.path.dirname(os.path.abspath(__file__))   # tools 資料夾（互相讀 SHEETS 等）
S = os.environ.get('OUT') or tempfile.gettempdir()   # 截圖與結果輸出的位置（不放進專案）
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
TAG = sys.argv[1] if len(sys.argv) > 1 else 'a'
# 每個加減格：− 、數字、＋、單位 的位置
STEP_JS = r"""() => [...document.querySelectorAll('.stepper, .fstep')].filter(x => x.offsetParent).map(x => {
  const r = e => e ? e.getBoundingClientRect() : null;
  const mi = x.querySelector('[data-d="-1"],[data-cnt="-1"]'), pl = x.querySelector('[data-d="1"],[data-cnt="1"]');
  const num = x.querySelector('input, b');
  let u = x.querySelector('.u, small'); if (!u || !u.textContent.trim()) { const s = x.parentElement.querySelector('.uslot, .u'); if (s && s.textContent.trim()) u = s; }
  const out = { txt: (x.closest('.frow, .srow, .brow, .lowset, label')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30), unit: u ? u.textContent.trim() : '' };
  const [a, n, b, uu] = [mi, num, pl, u].map(r);
  if (a && n && b) { out.order = a.left < n.left && n.left < b.left; out.unitRight = !uu || !out.unit || uu.left >= b.right - 1; out.sameLine = !uu || !out.unit || Math.abs((uu.top + uu.bottom) / 2 - (n.top + n.bottom) / 2) < 6; }
  return out; })"""
# 面板底部按鈕：捲到最上面和捲到最下面時，按鈕列離畫面底部的距離
BAR_JS = r"""async (force) => {
  const sh = [...document.querySelectorAll('.sheet-ov .sheet')].pop(); if (!sh) return null;
  const bar = sh.querySelector(':scope > .cbar, :scope form > .cbar, :scope > .btnrow.cbar'); if (!bar) return { nobar: true };
  if (force && !sh.querySelector('.pvspacer')) { const sp = document.createElement('div'); sp.className = 'pvspacer'; sp.style.height = '1500px'; bar.parentElement.insertBefore(sp, bar.parentElement.firstElementChild?.nextSibling || null); }
  const vb = () => innerHeight - bar.getBoundingClientRect().bottom;
  const sc = sh.scrollHeight > sh.clientHeight + 2 ? sh : bar.closest('form');
  sh.scrollTop = 0; await new Promise(r => setTimeout(r, 120)); const top = vb();
  sh.scrollTop = 1e6; await new Promise(r => setTimeout(r, 120)); const end = vb();
  const after = [...bar.parentElement.children].slice([...bar.parentElement.children].indexOf(bar) + 1).filter(e => e.offsetParent).map(e => e.className || e.tagName);
  return { top: Math.round(top), end: Math.round(end), scrolls: sh.scrollHeight > sh.clientHeight + 2, after };
}"""
SHEETS = [
  ('定期事項完成', "dbGet('supplies','c1x').then(s=>openCareDone(s,()=>{})).then(()=>new Promise(r=>setTimeout(r,400))).then(()=>{const b=[...document.querySelectorAll('.usecats [data-uc]')].find(x=>x.dataset.uc==='dry');b&&b.click()})"),
  ('編輯提醒', "openRemSheet('c1',{id:'r9',name:'回診',date:'2026-12-20',every:0,unit:'m'},()=>{})"),
  ('名稱圖案 有刪除', "openNameIconSheet({title:'編輯',cur:{label:'abc',icon:'cycle'},del:'刪除這個項目',onSave:()=>{}})"),
  ('類別 編輯', "openSupCatSheet(supplyCat('dry'),()=>0)"),
  ('類別 新增', "openSupCatSheet(null,()=>0)"),
  ('體重 編輯', "dbAll('events').then(es=>{const e=es.find(x=>x.type==='weight');return openWeightSheet(e.catId,e)})"),
  ('補貨', "dbGet('supplies','k1').then(s=>openRestock(s,()=>{}))"),
  ('使用', "dbGet('supplies','k1').then(s=>openUseSheet(s,()=>{}))"),
  ('記錄開封', "dbGet('supplies','k1').then(s=>openNextOpen(s,()=>{}))"),
  ('異動紀錄', "dbGet('supplies','k1').then(s=>openMoveSheet(s,s.moves[0],()=>{}))"),
  ('日常紀錄 飲食', "openLogSheet({catId:'c1',type:'diet'})"),
  ('日常紀錄 症狀', "openLogSheet({catId:'c1',type:'symptom'})"),
  ('日常紀錄 上廁所', "openLogSheet({catId:'c1',type:'toilet'})"),
  ('日常紀錄 編輯 a2', "dbGet('events','a2').then(e=>openLogSheet({catId:e.catId,type:e.type,existing:e}))"),
  ('體重', "openWeightSheet('c1')"),
  ('新增日常紀錄', "dbAll('cats').then(cs=>openLogPicker('c1',cs))"),
  ('提醒', "openRemAdd('c1',()=>{})"),
  ('健檢', "openCheckupSheet('c1',()=>{})"),
  ('日期選擇', "(()=>{const i=document.createElement('input');i.type='date';document.body.append(i);openDatePicker(i)})()"),
  ('名稱圖案', "openNameIconSheet({title:'新增項目',cur:{label:'',icon:'cycle'},onSave:()=>{}})"),
  ('圖案選擇', "openIconPicker('cycle',()=>{})"),
  ('單位', "openUnitPicker('dry',()=>{})"),
  ('今日捷徑', "openTodayPicker(pickTypes(),['diet'],()=>{})"),
  ('單位類別', "openUnitCats()"),
  ('選項群組', "openOptGroups('diet')"),
  ('症狀編輯', "openSymEditor(()=>{})"),
  ('範本', "openTplPicker([],()=>{})"),
]
PAGES = [('新增物品', '#/supply/new', "document.querySelectorAll('details').forEach(d=>d.open=true)"),
         ('編輯物品 k1', '#/supply/k1/edit', "document.querySelectorAll('details').forEach(d=>d.open=true)"),
         ('新增定期事項', '#/supply/new?t=care', "document.querySelectorAll('details').forEach(d=>d.open=true)"),
         ('編輯定期事項', '#/supply/c1x/edit', "document.querySelectorAll('details').forEach(d=>d.open=true)")]
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    c = b.new_context(**(lambda d: {**d, 'viewport': {'width': int(__import__('os').environ['W']), 'height': d['viewport']['height']}} if __import__('os').environ.get('W') else d)(p.devices['iPhone 13']), service_workers='block')
    pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5)
    bad = 0
    for name, js in SHEETS:
        pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove());document.body.classList.remove('noscroll')")
        try:
            pg.evaluate(js); time.sleep(.9)
        except Exception as e:
            print('OPENFAIL', name, str(e)[:100]); continue
        st = pg.evaluate(STEP_JS)
        real = pg.evaluate(BAR_JS, False)
        forced = pg.evaluate(BAR_JS, True)
        sb = [x for x in st if not (x.get('order') and x.get('unitRight') and x.get('sameLine'))]
        barbad = forced and not forced.get('nobar') and (abs(forced['top'] - forced['end']) > 2 or forced['after'])
        bad += bool(sb) + bool(barbad)
        print(('BAD ' if sb or barbad else 'ok  ') + name, '| 加減格', st, '| 按鈕列 實際', real, '強制捲動', forced)
        if name == '定期事項完成':
            pg.evaluate("document.querySelector('.pvspacer')?.remove()"); time.sleep(.2)
            pg.screenshot(path=f'{S}/s475_{TAG}_care.png')
    pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove());document.body.classList.remove('noscroll')")
    for name, url, js in PAGES:
        pg.evaluate(f"location.hash='{url}'"); time.sleep(1.2); pg.evaluate(js); time.sleep(.4)
        st = pg.evaluate(STEP_JS)
        sb = [x for x in st if not (x.get('order') and x.get('unitRight') and x.get('sameLine'))]
        bar = pg.evaluate("(()=>{const s=document.querySelector('.savebar');if(!s)return null;const a=innerHeight-s.getBoundingClientRect().bottom;scrollTo(0,1e6);const b=innerHeight-s.getBoundingClientRect().bottom;scrollTo(0,0);return [Math.round(a),Math.round(b),getComputedStyle(s).position]})()")
        bad += bool(sb)
        print(('BAD ' if sb else 'ok  ') + name, '| 不對的加減格', sb, '| 共', len(st), '| savebar', bar)
    print('ERRS', errs)
    print('BADCOUNT', bad)
    b.close()
