# v621 模擬使用者測試找到的錯誤，做成固定檢查（python3 tools/ux.py [dark]，W=320 可用）
import os, sys, time
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765'); W = int(os.environ.get('W', 390)); bad = []
def ok(n, v, got=''):
    print('OK ' if v else 'BAD', n, '' if v else got)
    if not v: bad.append(n)
T = "[...document.querySelectorAll('.sheet-ov.on')].pop()"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/opt/pw-browsers/chromium')
    c = b.new_context(viewport={'width': W, 'height': 760}, has_touch=True, service_workers='block', locale='zh-TW', timezone_id='Asia/Taipei', color_scheme='dark' if 'dark' in sys.argv else 'light')
    pg = c.new_page(); E = []; pg.on('pageerror', lambda e: E.append(str(e)[:160])); pg.on('dialog', lambda d: d.accept())
    pg.goto(BASE + '/demo.html'); pg.wait_for_selector('#app .card'); time.sleep(2); ev = pg.evaluate
    clr = lambda: ev("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove());document.body.classList.remove('noscroll')")
    def go(h): clr(); ev("h=>{location.hash=h}", h); time.sleep(1)
    def wait(): pg.wait_for_selector('.sheet-ov.on'); time.sleep(.35)
    clk = lambda s: (ev("s=>{%s.querySelector(s).click()}" % T, s), time.sleep(.25))
    ids = lambda: ev("dbAll('events').then(a=>a.map(x=>x.id))")
    new = lambda i: ev("i=>dbAll('events').then(a=>a.filter(x=>!i.includes(x.id)).map(x=>x.type+':'+(x.tags||[]).join('')+(x.count||'')).sort().join())", i)
    # 上廁所：便便、尿尿都要存
    i = ids(); ev("openLogSheet({catId:'c2',type:'toilet'})"); wait(); [clk(s) for s in ('[data-tag=軟便]', '[data-toi=urine]', '[data-cnt="1"]', '[data-toi=stool]', '[data-toi=urine]', '.cbar .primary')]; time.sleep(.8)
    ok('上廁所切換兩邊都存', new(i) == 'stool:軟便,urine:1', new(i)); clr()
    # 異常 → 便便：先問要不要儲存
    i = ids(); ev("openLogSheet({catId:'c2',type:'symptom'})"); wait(); ev("()=>[...%s.querySelectorAll('[data-symcat]')].find(x=>x.textContent.includes('排泄')).click()" % T); time.sleep(.3)
    ev("()=>%s.querySelector('[data-tag=嘔吐]').click()" % T); time.sleep(.3); clk('[data-symto]'); time.sleep(.4); q = ev("()=>!!%s.querySelector('[data-k=save]')" % T)
    if q: clk('[data-k=save]'); time.sleep(1)
    ok('又吐又拉不會丟掉前面填的', q and new(i).startswith('symptom:嘔吐'), new(i)); clr()
    # 體重打開看得到貓咪、日期
    ev("openWeightSheet('c1',null,true,{})"); wait(); time.sleep(1.5); ok('體重面板打開停在最上面', ev("()=>%s.querySelector('.sheet').scrollTop" % T) == 0); clr()
    # 日期面板：連按下個月按鈕不移位
    ev("()=>{const i=document.createElement('input');i.type='date';i.value='2026-12-10';document.body.append(i);openDatePicker(i)}"); wait(); ys = set()
    for _ in range(14): ys.add(ev("Math.round(document.querySelector('.dpick [data-a=next]').getBoundingClientRect().top)")); ev("document.querySelector('.dpick [data-a=next]').click()")
    ok('下個月按鈕不移位', len(ys) == 1, ys); clr()
    # 回診：日曆、到期提醒；別家醫院不算完成
    ev("dbGet('events','v1').then(e=>{e.nextVisit=today();return dbPut('events',e)})"); go('#/cal?cat=c1'); ok('日曆有下次回診', '預定：下次' in ev("document.querySelector('#app').innerText"))
    ev("vaxDailyPopup(true)"); time.sleep(.8); ok('到期提醒有回診', '下次門診' in (ev("()=>%s?.innerText||''" % T))); clr()
    ok('別家醫院的看診不算回診完成', ev("visitDue([{id:'a',catId:'c',type:'visit',date:'2026-01-01',clinic:'甲',title:'門診',nextVisit:'2026-02-01'},{id:'b',catId:'c',type:'visit',date:'2026-01-20',clinic:'乙',title:'門診'}]).length") == 1)
    # 日曆新增紀錄：可以選類型
    go('#/cal?cat=c1'); ev("document.querySelector('.fab').click()"); wait(); ok('日曆新增可以選類型', ev("()=>!!%s.querySelector('[data-t=symptom]')&&!!%s.querySelector('[data-t=visit]')" % (T, T))); clr()
    # 尿液試紙
    r = ev("t=>JSON.stringify([parseExtras(t).map(x=>x.name+x.result),autoKinds({values:{USG:'1.018'},extras:parseExtras(t),ranges:{}}).extra])", '尿液檢查\n潛血  +\n尿糖  -\n尿蛋白  2+'); ok('尿液試紙的 + 讀得到、不算傳染病', r == '[["潛血+","尿糖-","尿蛋白2+"],[]]', r)
    # 備份按取消不算備份
    go('#/settings/data'); ev("()=>{navigator.canShare=()=>true;navigator.share=async()=>{const e=new Error('x');e.name='AbortError';throw e}}"); ev("document.querySelector('#exp').click()"); time.sleep(1); ok('備份按取消不算已備份', not ev("dbGet('kv','lastExport')"))
    # 手指放在卡片上可以捲動
    for h, s in (('#/rec?sec=daily&cat=c1', '.lrow'), ('#/rec?cat=c1', '.catstrip')):
        go(h); ev("scrollTo(0,0)"); r = ev("s=>{const b=document.querySelector(s).getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]}", s); pg.mouse.move(*r); pg.mouse.wheel(0, 200); time.sleep(.4); ok('在 ' + s + ' 上可以捲動', ev("scrollY") > 0)
    # v622 紀錄頁上方固定的部分：捲動前後位置要完全一樣（原本一捲就先往上跳 15px）
    for sec in ('all', 'daily', 'abn', 'visits', 'docs', 'charts', 'weight'):
        go('#/rec?cat=c1' + ('' if sec == 'all' else '&sec=' + sec)); ev("()=>{const r=document.querySelector('.recstk'),d=document.createElement('div');d.style.height='1200px';r.parentElement.append(d)}")
        P = "()=>[...document.querySelectorAll('.recstk .avatar,.recstk .mtabs a,.recstk .mtabs button')].map(e=>Math.round(e.getBoundingClientRect().top*10)/10)"
        a = None; mv = []
        for y in (0, 3, 10, 40, 300, 9999, 0):
            ev("y=>scrollTo(0,y)", y); time.sleep(.12); n = ev(P); a = a or n; mv.append(max(abs(i - j) for i, j in zip(a, n)))
        ok('紀錄頁上方不會動 ' + sec, max(mv) < .6, mv)
    ok('沒有程式錯誤', not E, E); print('TOTAL', len(bad)); b.close()
