# 資料與安全檢查（v589，上線前檢查清單「這次新增」的部分）：python3 tools/data.py
# 全部用示範資料（demo.html?pv=0）；Dropbox 用 context.route 模擬，不會連到網路。
#  A 被改過的備份檔：validateBackup 擋掉含程式碼的 id；所有文字欄位塞入 <img onerror>，掃全部頁面與面板不能被執行
#  B Dropbox：新手機第一次備份先另存、不蓋掉月備份；同時兩個備份只上傳一次；沒有貓咪不上傳；壞附件略過、其他照傳
#  C 連按兩次儲存只存一筆（體重面板）
#  D 很長的名稱不會撐出畫面；空白資料每頁沒有錯誤；3000 筆紀錄每頁 3 秒內畫完
# 每一項印 ok／BAD，最後一行 TOTAL 0 才算通過。
import time, json, os
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get('BASE', 'http://localhost:8765')
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
src = open(T + '/align.py', encoding='utf8').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0])
src = open(T + '/scan475.py', encoding='utf8').read()
SHEETS = eval(src.split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
MAIN = ['#/', '#/rec', '#/rec?sec=daily', '#/rec?sec=reports', '#/rec?sec=charts', '#/rec?sec=weight', '#/supplies', '#/supplies?tab=care', '#/cal', '#/cat/c1', '#/search', '#/dups', '#/settings']
bad = 0
def check(ok, name, info=''):
    global bad
    if not ok: bad += 1
    print(('ok  ' if ok else 'BAD ') + name + (f'  {info}' if info else ''))
def ready(pg):
    pg.goto(BASE + '/demo.html?pv=0#/')
    pg.wait_for_function("typeof dbAll==='function'", timeout=20000)
    pg.wait_for_function("dbAll('cats').then(c=>window.__n=c.length), window.__n>0", timeout=20000)
    time.sleep(2)
def go(pg, h, wait=1.2):
    pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove());document.body.classList.remove('noscroll')")
    pg.evaluate("location.hash='#/settings/x'"); time.sleep(.15); pg.evaluate(f"location.hash={json.dumps(h)}"); time.sleep(wait)

MUT = r"""async () => {
  const SKIP = 'id catId reportId type kind date time endDate nextDate lastDone openedAt expiry mode vaxItem lowBy d at isRange order role'.split(' ');
  let n = 0; const P = () => `"'><img src=x onerror=__h(${n++})>`;
  const walk = o => {
    if (Array.isArray(o)) return o.map(v => typeof v === 'string' ? v + P() : (v && typeof v === 'object' && !(v instanceof Blob)) ? walk(v) : v);
    const r = {};
    for (const [k, v] of Object.entries(o)) r[k] = SKIP.includes(k) || v instanceof Blob ? v : typeof v === 'string' ? v + P() : (v && typeof v === 'object') ? walk(v) : v;
    return r;
  };
  for (const s of ['cats', 'reports', 'events', 'supplies', 'photos']) for (const rec of await dbAll(s)) await dbPut(s, walk(rec));
  return n;
}"""
CALLS = []
def dbx_route(listing):
    def h(route):
        req = route.request; u = req.url; arg = req.headers.get('dropbox-api-arg', '')
        CALLS.append((u.split('.com/2')[-1], json.loads(arg).get('path') if arg else (req.post_data or '')[:200]))
        if 'list_folder' in u: return route.fulfill(status=200, content_type='application/json', body=json.dumps({'entries': listing(), 'has_more': False}))
        return route.fulfill(status=200, content_type='application/json', body='{}')
    return h
DBX_ON = "dbxSave({refresh:'r',access:'a',expiresAt:Date.now()+3e6,appKey:'k',uploaded:[]})"

with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    def ctx(listing=lambda: []):
        c = b.new_context(**p.devices['iPhone 13'], service_workers='block')
        c.route(lambda u: 'dropboxapi.com' in u, dbx_route(listing))
        c.route(lambda u: not u.startswith('http://localhost') and 'dropboxapi.com' not in u, lambda r: r.fulfill(status=503, body='x'))
        c.add_init_script("window.__hits=new Set();window.__h=i=>window.__hits.add(location.hash+'|'+i)")
        pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:150])); pg.on('dialog', lambda d: d.accept())
        return c, pg, errs

    # ---- A 被改過的備份檔
    c, pg, errs = ctx(); ready(pg)
    r = pg.evaluate("""()=>{const X='x"><img src=x onerror=alert(1)>';const v=validateBackup({app:'catlab',version:3,cats:[{id:'c'+X,name:'n'},{id:'ok1',name:'n'}],events:[{id:'e'+X,catId:'ok1',date:'2026-01-01',type:'diet'}],supplies:[{id:'s'+X,name:'s'}],reports:[],photos:[]});return {c:v.data.cats.length,e:v.data.events.length,s:v.data.supplies.length}}""")
    check(r == {'c': 1, 'e': 0, 's': 0}, 'A 備份檔裡含程式碼的 id 被擋掉', r)
    n = pg.evaluate(MUT); hits = set()
    for h in PAGES + ['#/rec?sec=visits&cat=c1', '#/event/v1', '#/search?q=img']:
        go(pg, h); pg.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)"); time.sleep(.3)
        hits |= set(pg.evaluate("[...window.__hits]")); pg.evaluate("window.__hits.clear()")
    for name, js in SHEETS:
        go(pg, '#/', .8)
        try: pg.evaluate(js); time.sleep(.9)
        except Exception: pass
        hits |= set(pg.evaluate("[...window.__hits]")); pg.evaluate("window.__hits.clear()")
    check(not hits, f'A 所有文字欄位塞入程式碼（{n} 處），掃 {len(PAGES)} 頁＋{len(SHEETS)} 個面板都沒被執行', sorted(hits)[:8])
    c.close()

    # ---- B Dropbox
    c, pg, errs = ctx(); ready(pg); pg.evaluate(DBX_ON); CALLS.clear()
    r = pg.evaluate("(async()=>{localStorage.setItem('catlab-changed',String(Date.now()));return Promise.all([dbxAutoBackup(),dbxAutoBackup()])})()")
    ups = [x for x in CALLS if 'upload' in x[0] and (x[1] or '').startswith('/data/backup')]
    check(len(ups) == 1, 'B 同時兩個備份只上傳一次', f'{r} 上傳 {len(ups)} 次')
    pg.evaluate("(async()=>{await tx(['photos'],'readwrite',t=>t.objectStore('photos').put({id:'badp',reportId:'r1',kind:'image',name:'壞掉的照片',blob:new Blob(['x'],{type:'image/jpeg'})}),{quiet:true});const o=window.photoToJSON;window.photoToJSON=p=>p.id==='badp'?Promise.reject(Object.assign(new Error('NotReadableError'),{name:'NotReadableError'})):o(p);localStorage.setItem('catlab-changed',String(Date.now()+9))})()")
    CALLS.clear(); r = pg.evaluate("dbxAutoBackup(true).then(x=>String(x)).catch(e=>'ERR '+e.message)")
    st = pg.evaluate("dbxState().then(s=>s.uploaded||[])")
    check(not r.startswith('ERR') and not any(x.startswith('badp') for x in st) and len(st) > 0, 'B 壞附件略過、其他照常上傳', f'{r} 已上傳 {len(st)}')
    pg.evaluate("tx(['cats'],'readwrite',t=>t.objectStore('cats').clear(),{quiet:true}).then(()=>localStorage.setItem('catlab-changed',String(Date.now()+20)))")
    CALLS.clear(); pg.evaluate("dbxAutoBackup(true).catch(()=>0)")
    check(not [x for x in CALLS if 'upload' in x[0]], '沒有貓咪資料時不上傳'.join(['B ', '']), CALLS[:3])
    c.close()
    c, pg, errs = ctx(lambda: [{'.tag': 'file', 'name': 'backup-x.json', 'path_lower': '/data/backup-x.json', 'size': 9e5}, {'.tag': 'file', 'name': f'month-{time.strftime("%Y-%m")}.json', 'path_lower': '/data/m.json', 'size': 8e5}])
    ready(pg)
    pg.evaluate("""(async()=>{const st=['cats','reports','events','photos','supplies'];await tx(st,'readwrite',t=>st.forEach(s=>t.objectStore(s).clear()),{quiet:true});await dbPut('cats',{id:'n1',name:'新貓'});
      await tx('kv','readwrite',t=>t.objectStore('kv').put({appKey:'k',refresh:'r',access:'a',expiresAt:Date.now()+3e6,connectedAt:new Date().toISOString(),uploaded:[]},'dbx'),{quiet:true});})()""")
    CALLS.clear(); pg.evaluate("dbxAutoBackup(true).catch(()=>0)")
    safe = [x for x in CALLS if 'copy' in x[0]]; month = [x for x in CALLS if 'upload' in x[0] and '/month-' in (x[1] or '')]
    check(bool(safe) and not month, 'B 新手機第一次備份：先另存當天的備份、不蓋掉月備份', f'另存 {len(safe)}、月備份上傳 {len(month)}')
    c.close()

    # ---- C 連按兩次
    c, pg, errs = ctx(); ready(pg)
    n0 = pg.evaluate("dbAll('events').then(e=>e.filter(x=>x.type==='weight').length)")
    pg.evaluate("openWeightSheet('c1')"); time.sleep(1)
    pg.evaluate("(()=>{const f=[...document.querySelectorAll('.sheet-ov form')].pop();const i=f.querySelector('input[inputmode=decimal]');if(i){i.value='4.2';i.dispatchEvent(new Event('input',{bubbles:true}))}f.requestSubmit();f.requestSubmit()})()"); time.sleep(1.5)
    n1 = pg.evaluate("dbAll('events').then(e=>e.filter(x=>x.type==='weight').length)")
    check(n1 - n0 == 1, 'C 體重連按兩次儲存只存一筆', f'{n0} → {n1}')
    c.close()

    # ---- D 很長的名稱
    c, pg, errs = ctx(); ready(pg)
    L = '很長很長的名字' * 8
    pg.evaluate(f"""(async()=>{{for(const c of await dbAll('cats'))await dbPut('cats',{{...c,name:c.name+'{L}'}});for(const s of await dbAll('supplies'))await dbPut('supplies',{{...s,name:s.name+'{L}',brand:'{L}'}});for(const e of await dbAll('events'))await dbPut('events',{{...e,title:(e.title||'')+'{L}',note:'{L}'}});for(const r of await dbAll('reports'))await dbPut('reports',{{...r,title:'{L}',clinic:'{L}'}})}})()""")
    wide = []
    for h in PAGES:
        go(pg, h); pg.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)"); time.sleep(.3)
        w = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
        if w > 0: wide.append(f'{h} +{w}px')
    check(not wide and not errs, f'D 很長的名稱：{len(PAGES)} 頁都沒有撐出畫面、沒有錯誤', wide[:6] + errs[:3])
    c.close()
    # ---- D 空白資料
    c, pg, errs = ctx(); ready(pg)
    pg.evaluate("(async()=>{const st=['cats','reports','photos','events','supplies','trash'];await tx(st,'readwrite',t=>st.forEach(s=>t.objectStore(s).clear()),{quiet:true})})()")
    for h in MAIN + ['#/cat/c1/info', '#/report/r1', '#/supply/k1/edit', '#/event/v2', '#/rec?sec=visits', '#/supplies/names', '#/event/new', '#/report/new', '#/doc/new', '#/import']: go(pg, h)
    check(not errs, 'D 空白資料：每一頁都沒有錯誤', errs[:4])
    c.close()
    # ---- D 3000 筆
    c, pg, errs = ctx(); ready(pg)
    pg.evaluate("""(async()=>{const ty=['diet','water','stool','urine','symptom','med','weight','visit','vaccine','note'];const T=today();const ev=[];
      for(let i=0;i<3000;i++){const t=ty[i%10];ev.push({id:'big'+i,catId:i%2?'c1':'c2',type:t,date:addDays(T,-Math.floor(i/4)),time:'0'+(i%10)+':15',title:t==='visit'?'回診':'',tags:[],note:i%5?'':'備註 '+i,value:t==='weight'?4+(i%7)/10:undefined})}
      await tx(['events'],'readwrite',t=>ev.forEach(e=>t.objectStore('events').put(e)),{quiet:true})})()""")
    slow = []
    for h in MAIN:
        pg.evaluate("location.hash='#/settings/x'"); time.sleep(.4)
        ms = pg.evaluate("""async h=>new Promise(res=>{const t0=performance.now();let last=t0;const mo=new MutationObserver(()=>last=performance.now());mo.observe(document.body,{childList:true,subtree:true});
          const done=()=>{if(performance.now()-last>600){mo.disconnect();res(Math.round(last-t0))}else setTimeout(done,100)};location.hash=h;setTimeout(done,700)})""", h)
        if ms > 3000: slow.append(f'{h} {ms}ms')
    check(not slow and not errs, 'D 3000 筆紀錄：主要頁面都在 3 秒內畫完、沒有錯誤', slow + errs[:3])
    c.close()
    b.close()
print('TOTAL', bad)
