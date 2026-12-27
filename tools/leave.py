# v624 填到一半離開先問要不要儲存、口語搜尋、今天到期（python3 tools/leave.py [dark] [1|2|3]，W=320 可用；1＝面板與文字、2 和 3＝整頁表單，不寫就全部）
import os, sys, time
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765'); W = int(os.environ.get('W', 390)); bad = []
A = next((x for x in sys.argv[1:] if x in '123'), '')
FORMS = (('看診', '#/event/v1/edit', '#f textarea[name=note]'), ('貓咪', '#/cat/c1/edit', '#f textarea[name=note]'), ('新增用品', '#/supply/new', '#f input[name=sup_item]'), ('新增提醒', '#/supply/new?t=care', '#f input[name=care_nm]'), ('編輯報告', '#/report/r1/edit', '.rform input[name=title]'), ('文件', '#/doc/new', '#docf input[name=doc_ttl]'), ('新增報告', '#/report/new?cat=c1&date=2026-11-06', '.rform .irow .val'))
def ok(n, v, got=''):
    print('OK ' if v else 'BAD', n, '' if v else got)
    if not v: bad.append(n)
T = "[...document.querySelectorAll('.sheet-ov.on')].pop()"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/opt/pw-browsers/chromium')
    c = b.new_context(viewport={'width': W, 'height': 760}, has_touch=True, service_workers='block', locale='zh-TW', timezone_id='Asia/Taipei', color_scheme='dark' if 'dark' in sys.argv else 'light')
    pg = c.new_page(); pg.set_default_timeout(5000); E = []; pg.on('pageerror', lambda e: E.append(str(e)[:160])); pg.on('dialog', lambda d: d.accept())
    pg.goto(BASE + '/demo.html'); pg.wait_for_selector('#app .card'); time.sleep(2); ev = pg.evaluate
    clr = lambda: ev("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove());document.body.classList.remove('noscroll')")
    def go(h): clr(); ev("h=>{location.hash=h}", h); time.sleep(1)
    def wait(): pg.wait_for_selector('.sheet-ov.on'); time.sleep(.35)
    clk = lambda s: (ev("s=>{%s.querySelector(s).click()}" % T, s), time.sleep(.25))
    ids = lambda: ev("dbAll('events').then(a=>a.map(x=>x.id))")
    new = lambda i: ev("i=>dbAll('events').then(a=>a.filter(x=>!i.includes(x.id)).map(x=>x.type+':'+(x.tags||[]).join('')+(x.count||'')).sort().join())", i)
    # v624 填到一半離開先問、口語搜尋、便便順序、今天到期
    ttl = lambda: ev("()=>%s?.querySelector('h2')?.textContent||''" % T); real = lambda s: (ev('document.activeElement.blur()'), time.sleep(.3), pg.locator(s).last.click(), time.sleep(.6)); LV = '內容還沒儲存'
    man = lambda nm: nm == '新增報告' and (ev("()=>[...document.querySelectorAll('#f button')].find(x=>x.textContent.trim()==='手動輸入').click()"), time.sleep(.8))
    if A in ('', '1'):
        for nm, js, touch in (('便便', "openLogSheet({catId:'c1',type:'stool',date:'2026-11-03'})", '[data-tag=軟便]'), ('尿塊', "openLogSheet({catId:'c1',type:'urine',date:'2026-11-04'})", '[data-cnt="1"]'), ('上廁所另一邊', "openLogSheet({catId:'c1',type:'toilet',date:'2026-11-05'})", '[data-tag=軟便]')):
            i = ids(); ev(js); wait(); real('.sheet-ov.on .fpback'); ok(nm + ' 沒填就直接離開', ttl() != LV); time.sleep(.4); clr()
            ev(js); wait(); real('.sheet-ov.on ' + touch)
            if nm == '上廁所另一邊': real('.sheet-ov.on [data-toi=urine]')
            real('.sheet-ov.on .fpback'); q = ttl() == LV; ok(nm + ' 填過離開先問', q)
            if q:
                real('.choice [data-k=""]'); ok(nm + ' 取消留在原畫面', ev("()=>!!%s.querySelector('.fpback')" % T)); real('.sheet-ov.on .fpback'); real('.choice [data-k=save]'); time.sleep(.8); ok(nm + ' 選儲存有存到', len(ids()) == len(i) + 1)
            clr()
        i = ids(); ev("openWeightSheet('c1',null,true,{})"); wait(); time.sleep(.5); real('.sheet-ov.on .cbar [data-a=cancel]'); ok('體重 沒填就直接離開', ttl() != LV); time.sleep(.4); clr()
        ev("openWeightSheet('c1',null,true,{})"); wait(); time.sleep(.5); pg.keyboard.type('4.6'); real('.sheet-ov.on .cbar [data-a=cancel]'); q = ttl() == LV; ok('體重 填過離開先問', q)
        if q: real('.choice [data-k=drop]'); ok('體重 不儲存就沒有存', len(ids()) == len(i) and not ev("()=>!!document.querySelector('.sheet-ov.on')"))
        clr()
        go('#/cat/c1/edit'); pg.locator('#f textarea[name=note]').first.fill('有存到'); real('#back')
        if ttl() == LV: real('.choice [data-k=save]'); time.sleep(.8)
        ok('貓咪 選儲存有存到', ev("dbGet('cats','c1').then(c=>c.note)") == '有存到')
        ev("openLogSheet({catId:'c2',type:'symptom'})"); wait()
        for w, want in (('不吃', '不進食'), ('拉肚子', '水便'), ('腹瀉', '軟便'), ('發燒', '體溫異常'), ('沒精神', '精神不佳'), ('喘', '呼吸急促'), ('後腳', '後肢無力'), ('貓咪不吃東西', '不進食'), ('嘔', '嘔吐')):
            pg.locator('#symq').fill(w); time.sleep(.1); t = ev("document.querySelector('#symhit').innerText"); ok('口語搜尋 ' + w, want in t, t[:80])
        ok('口語表的項目都存在', ev("typeof SYM_SAY!=='undefined'&&Object.keys(SYM_SAY).every(k=>SYM_BASE.some(([,l])=>l.includes(k)))")); clr()
        ok('便便型態順序', ev("LOG_CFG.stool.tags.join()") == '正常,軟便,水便,帶血,黏液,乾硬,便秘,有毛球')
        ev("dbPut('supplies',{id:'zz1',name:'測試今天',cat:'other',mode:'cycle',care:true,cycleDays:7,lastDone:addDays(today(),-7),unit:''})"); go('#/supplies?tab=care'); t = ev("()=>document.querySelector('.crow[data-id=zz1]')?.innerText||'沒有'"); ok('提醒頁今天到期寫剩餘 0 天', '剩餘' in t and '0天' in t.replace('\n', '').replace(' ', ''), t)
        go('#/'); t = ev("document.querySelector('#app').innerText"); ok('首頁寫快到期', '項快到期' in t and '今天到期' not in t, t[:200])
        for h in ('#/event/v1', '#/report/r1'):
            go(h); ok('詳情頁標題後面有貓咪名字 ' + h, ev("document.querySelector('.evhead .vttl .ctag')?.innerText||''").strip().endswith('摩卡'))
        # v626 全部也能新增、一次選好幾隻、存到哪一隻、24 小時內多次癲癇、體重差太多
        tst = lambda: ev("()=>document.querySelector('#toast')?.innerText||''"); body = lambda: ev("()=>[...document.querySelectorAll('.sheet-ov.on')].pop()?.innerText||''")
        go('#/rec?cat=all'); real('.fab'); real('.sheetcats [data-cat]:not(.on)'); ok('新增可以選兩隻貓', ev("document.querySelectorAll('.sheetcats .on').length") == 2)
        real('.lpicker [data-t=weight]'); ok('體重一次只能一隻', '一次只能記一隻' in tst()); real('.lpicker [data-t=toilet]'); i = ids(); real('.sheet-ov.on [data-tag=帶血]'); pg.locator('.sheet-ov.on .cbar .primary').click(); time.sleep(1)
        ok('兩隻各存一筆', new(i) == 'stool:帶血,stool:帶血' and ev("i=>dbAll('events').then(a=>new Set(a.filter(x=>!i.includes(x.id)).map(x=>x.catId)).size)", i) == 2 and '、' in tst(), new(i) + tst()); clr()
        for v, want in (('c1', '已儲存到'), ('c2', '已儲存'), ('all', '已儲存')):
            go('#/rec?sec=daily&cat=' + v); ev("openLogSheet({catId:'c2',type:'custom',preset:{title:'測試%s'}})" % v); wait(); pg.locator('.sheet-ov.on .cbar .primary').click(); time.sleep(.7); t = tst(); ok('提示存到哪一隻 ' + v, t.startswith(want) and (want == '已儲存到') == (len(t) > 3), t); clr()
        go('#/rec?sec=abn&cat=c1'); ev("dbAll('events').then(a=>Promise.all(a.filter(x=>isSeize(x.tags)).map(x=>dbDel('events',x.id))))")
        ev("dbPut('events',{id:'sz1',catId:'c1',type:'symptom',date:addDays(today(),-1),time:'00:00',tags:['癲癇發作'],count:1})")
        for w in (1, 2):
            ev("openLogSheet({catId:'c1',type:'symptom',date:today(),time:'%s',preset:{tags:['癲癇發作']}})" % ('00:30' if w == 1 else '05:40')); wait(); pg.locator('.sheet-ov.on .cbar .primary').click(); time.sleep(1.2); t = body(); ok('癲癇第 %d 次' % w, ('24 小時內發作 2 次' in t) == (w == 2), t); clr()
        ev("openWeightSheet('c1',null,true,{})"); wait(); time.sleep(.4); i = ids(); pg.keyboard.type('9.5'); real('.sheet-ov.on .cbar .primary'); t = body(); ok('體重差太多先問', '差很多' in t, t); ok('還沒存', len(ids()) == len(i)); clr()
    if A != '1':
        for nm, h, fld in FORMS[(0 if A in ('', '2') else 4):(4 if A == '2' else 10)]:
            for btn in ('[data-cancel]',) if nm == '新增報告' else ('#back', '[data-cancel]'):   # 新增報告第二步的返回是回上一步
                go('#/rec?cat=c1'); go(h); u = ev('location.hash'); man(nm)
                if not pg.locator(fld).count(): ok(nm + ' 找得到欄位', False, u); continue
                pg.locator(fld).first.click(); real('#doccancel' if nm == '文件' and btn != '#back' else btn); ok(nm + btn + ' 沒改就直接離開', ev('location.hash') != u and ttl() != LV, ev('location.hash')); clr()
                go(h); man(nm); pg.locator(fld).first.fill('8.8' if nm == '新增報告' else '測試內容'); btn = '#doccancel' if nm == '文件' and btn != '#back' else btn; real(btn); q = ttl() == LV; ok(nm + btn + ' 改過離開先問', q)
                if q: real('.choice [data-k=drop]'); time.sleep(.6); ok(nm + btn + ' 不儲存就離開', ev('location.hash') != u)
            go('#/rec?cat=c1'); go(h); man(nm); pg.locator(fld).first.fill('9.1' if nm == '新增報告' else '儲存測試'); real('#doccancel' if nm == '文件' else '[data-cancel]')
            if ttl() == LV: real('.choice [data-k=save]'); time.sleep(.6)
            for _ in range(2):   # 重複、日期之類的確認一律按同意
                if ev("()=>!!%s" % T): ev("()=>%s.querySelector('.btn.primary,[data-k=new]')?.click()" % T); time.sleep(.7)
            ok(nm + ' 選儲存會存好並離開', ev('location.hash') != u, ev("()=>location.hash+(document.querySelector('#toast')?.innerText||'')")); clr()
    ok('沒有程式錯誤', not E, E); print('TOTAL', len(bad)); b.close()
