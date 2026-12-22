# 流程檢查（v617）：每一種新增、匯入、儲存、刪除做完以後，停在哪一頁、看不看得到剛存的東西
#   python3 tools/flow.py [light|dark]     W=320 可換寬度
# 使用者回報「匯入看診紀錄後跳到貓咪頁」：之前的掃描都是單獨打開每一頁，沒有走完整流程，所以抓不到。
# 每個流程檢查：①停的那一頁對不對（hash 符合 want）②剛存的那一筆在畫面上（刪除則是不在）③一直按返回不會回到剛剛的表單 ④沒有程式錯誤
# 醫院 PDF 用假資料當場產生（瀏覽器把 HTML 印成 PDF），不用使用者的檔案。最後一行 TOTAL 0 才算通過。
import sys, os, re, time, json, tempfile
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765'); W = int(os.environ.get('W', 390))
CS = sys.argv[1] if len(sys.argv) > 1 else 'light'
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
FORM = re.compile(r'/(new|edit)\b|[?&]edit=1|^#/import')
MK = '流程測試'
TOP = "(()=>[...document.querySelectorAll('.sheet-ov.on')].pop())()"
VIS = """k=>{const id=k.id,sel=`#app [data-sdel$=":${id}"], #app [href*="${id}"], #app [data-logedit="${id}"], #app [data-id="${id}"], #app [data-ev="${id}"]`;
  const on=e=>e.getClientRects().length>0; return [...document.querySelectorAll(sel)].some(on) || location.hash.includes(id) || (!!k.mk && [...document.querySelectorAll('#app *')].some(e=>!e.children.length&&on(e)&&e.textContent.includes(k.mk)))}"""

class T:
    def __init__(s, pw):
        s.b = pw.chromium.launch(**LAUNCH)
        s.c = s.b.new_context(**{**pw.devices['iPhone 13'], 'viewport': {'width': W, 'height': 844}}, service_workers='block', color_scheme=CS)
        s.pg = s.c.new_page(); s.pg.set_default_timeout(6000); s.errs = []; s.out = []
        s.pg.on('pageerror', lambda e: s.errs.append(str(e)[:150])); s.pg.on('dialog', lambda d: d.accept())
        s.fresh()
    def fresh(s):
        s.pg.goto(BASE + '/demo.html?pv=0#/'); s.pg.wait_for_function("typeof dbAll==='function'"); time.sleep(1.8)
    def go(s, h, w=.8): s.pg.evaluate("h=>{location.hash=h}", h); time.sleep(w)
    def ids(s, st): return s.pg.evaluate("s=>dbAll(s).then(a=>a.map(x=>x.id))", st)
    def ok(s, w=1.0):   # 確認視窗、重複提醒：按最後一個（主要）按鈕，直到沒有
        for _ in range(4):
            time.sleep(.35)
            if not s.pg.evaluate("()=>{const o=[...document.querySelectorAll('.sheet-ov.on')].pop();if(!o)return false;if(o.querySelector('.sheet.choice')){const y=[...o.querySelectorAll('button')].find(x=>x.textContent.includes('仍要新增'));if(y){y.click();return true}}if(!o.querySelector('.sheet.confirm'))return false;const b=[...o.querySelectorAll('button')].filter(x=>x.offsetParent);(b.find(x=>x.matches('.primary,.danger'))||b.pop()).click();return true}"): break
        time.sleep(w)
    def save(s):
        s.pg.evaluate("()=>{document.activeElement?.blur();const o=[...document.querySelectorAll('.sheet-ov.on')].pop(),b=[...(o||document).querySelectorAll(o?'.cbar button':'.savebar button')].filter(x=>x.getClientRects().length);b.pop().click()}"); s.ok()
    def set(s, sel, v): return s.pg.evaluate("([q,v])=>{const o=[...document.querySelectorAll('.sheet-ov.on')].pop()||document,i=[...o.querySelectorAll(q)].find(x=>x.getClientRects().length);if(!i)return false;i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));return true}", [sel, v])
    def end(s, name, want, k, there=True, back=True):
        h = s.pg.evaluate("location.hash||'#/'"); bad = []
        if not re.search(want, h): bad.append(f'停在 {h}，應該是 {want}')
        if s.pg.evaluate("!!document.querySelector('.sheet-ov.on')"): bad.append('還有面板沒關'); s.pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove());document.body.classList.remove('noscroll')")
        if k is None: bad.append('沒有存進去')
        elif s.pg.evaluate(VIS, k) != there: bad.append('看不到剛存的' if there else '刪掉的還在畫面上')
        if back:
            seen = [h]
            for _ in range(6):
                if not s.pg.evaluate("()=>{const b=document.querySelector('#back');if(!b||b.hidden||!b.getClientRects().length)return false;b.click();return true}"): break
                time.sleep(.5); x = s.pg.evaluate("location.hash||'#/'"); seen.append(x)
                if FORM.search(x): bad.append('返回又回到表單：' + ' → '.join(seen)); break
        if s.errs: bad.append('錯誤 ' + '；'.join(s.errs[:2])); s.errs = []
        s.out.append((not bad, name, '；'.join(bad)))
    def step(s, name, fn):
        try: fn()
        except Exception as e:
            s.out.append((False, name, '流程走不完：' + str(e).split('\n')[0][:160])); s.errs = []; s.fresh()

def new_of(t, st, b0, mk=None):
    n = [x for x in t.ids(st) if x not in b0]
    return {'id': n[0], 'mk': mk} if n else None

# ---- 日常、異常：從各個畫面打開面板，存完留在原頁、看得到
def daily(t, half=0):
    TY = {'diet': 1, 'water': 1, 'stool': 0, 'urine': 0, 'symptom': 0, 'med': 1, 'supp': 1, 'treatment': 0, 'teeth': 1, 'nail': 1, 'groom': 1, 'bath': 1, 'scoop': 1, 'temp': 1, 'bp': 1, 'other': 1, 'vaccine': 0, 'deworm': 0, 'custom': 1}
    def one(ty, page):
        t.go(page); b0 = t.ids('events')
        t.pg.evaluate("ty=>openLogSheet({catId:'c1',type:ty})", ty); time.sleep(.6)
        t.set('[name=title]', MK + ty); t.set('[name=note]', MK); t.set('[name=value]', '30'); t.set('[name=temp]', '38.5'); t.set('[name=sys]', '120'); t.set('[name=dia]', '80')
        t.pg.evaluate("()=>{const o=[...document.querySelectorAll('.sheet-ov.on')].pop(),b=o.querySelector('.symchips [data-tag]')||[...o.querySelectorAll('[data-tag]')].pop()||o.querySelector('[data-pk=vaxItem]');b?.click()}"); time.sleep(.2)
        t.set('[name=title]', MK + ty); t.save(); k = new_of(t, 'events', b0)
        t.end(f'新增 {ty}（{page}）', '^' + re.escape(page) + '$', k)
        return k
    ks = {}
    for ty in list(TY)[:10] if half == 0 else list(TY)[10:]:
        page = '#/rec?sec=abn&cat=c1' if ty == 'symptom' else '#/rec?sec=visits&cat=c1' if ty == 'vaccine' else '#/rec?sec=daily&cat=c1'
        t.step(f'新增 {ty}', lambda: ks.__setitem__(ty, one(ty, page)))
    if half: return
    for ty, page in (('diet', '#/rec?sec=all&cat=c1'), ('symptom', '#/cal?cat=c1'), ('stool', '#/cal?cat=c1')): t.step(f'新增 {ty} {page}', lambda: one(ty, page))
    def ed():   # 列表 → 詳情 → 編輯 → 儲存 → 回到詳情；刪除 → 回列表
        k = ks['diet']; L = '#/rec?sec=daily&cat=c1'; t.go(L); t.go('#/event/' + k['id'])
        t.pg.evaluate("id=>dbGet('events',id).then(e=>openLogSheet({existing:e}))", k['id']); time.sleep(.7); t.set('[name=title]', MK + '改'); t.save()
        t.end('編輯 飲食（詳情頁）', '^#/event/' + k['id'], {'id': 'x', 'mk': MK + '改'}, back=False)
        t.pg.evaluate("id=>dbGet('events',id).then(e=>openLogSheet({existing:e}))", k['id']); time.sleep(.7)
        t.pg.evaluate("[...document.querySelectorAll('.sheet-ov.on')].pop().querySelector('[data-a=del]').click()"); t.ok()
        t.end('刪除 飲食（詳情頁）', r'^#/rec\?sec=daily', {'id': k['id'], 'mk': MK + '改'}, there=False)
    t.step('編輯／刪除 飲食', ed)
    def wt():
        for page in ('#/rec?sec=weight&cat=c1', '#/rec?sec=daily&cat=c1'):
            t.go(page); b0 = t.ids('events'); t.pg.evaluate("openWeightSheet('c1',null,true)"); time.sleep(.7)
            t.set('input[inputmode=decimal]', '4.61' if 'weight' in page else '4.62'); t.save()
            t.end(f'新增 體重（{page}）', '^' + re.escape(page), new_of(t, 'events', b0, '4.61' if 'weight' in page else None))
    t.step('體重', wt)

# ---- 看診、報告、文件
def visits(t):
    L = '#/rec?sec=visits&cat=c1'; ks = {}
    def nv(src):
        t.go(src); t.go('#/event/new?cat=c1&type=visit'); b0 = t.ids('events'); t.set('[name=vclinic]', MK + '醫院'); t.set('[name=title]', MK + src[-6:]); t.set('[name=vdesc]', MK); t.save()
        k = ks['v'] = new_of(t, 'events', b0); t.end(f'新增 看診（從 {src}）', r'^#/(rec\?sec=(visits|all)|event/|cal)', k)
    for s_ in (L, '#/rec?sec=all&cat=c1', '#/cal?cat=c1'): t.step('新增 看診 ' + s_, lambda: nv(s_))
    def ev():
        k = ks['v']; t.go(L); t.go('#/event/' + k['id']); t.go(f"#/event/{k['id']}/edit"); t.set('[name=vclinic]', MK + '改院'); t.save()
        t.end('編輯 看診', '^#/event/' + k['id'], {'id': 'x', 'mk': MK + '改院'})
    t.step('編輯 看診', ev)
    def nr(kind, src):
        t.go(src); t.go(f'#/report/new?cat=c1&kind={kind}'); b0 = t.ids('reports')
        t.pg.evaluate("[...document.querySelectorAll('#app .orow')].find(x=>x.textContent.includes('手動輸入'))?.click()"); time.sleep(.6)
        t.set('[name=date]', '2026-11-03'); t.pg.evaluate("document.querySelectorAll('#app details').forEach(d=>d.open=true)")
        t.set('[name=rep_lab]', MK + kind); t.set('[name=title]', MK + kind); t.set('input.val', '1.2'); t.save()
        k = ks[kind] = new_of(t, 'reports', b0); t.end(f'新增 {kind} 報告', r'^#/(rec\?|event/|report/)', k)
    for kd in ('blood', 'urine'): t.step('新增 報告 ' + kd, lambda: nr(kd, L))
    def er():
        k = ks['blood']; t.go(L); t.go('#/report/' + k['id'], 1.2); u = t.pg.evaluate("location.hash"); t.go(u + '&edit=1', 1.2); t.set('[name=note],.repnote textarea,textarea', MK + '備註'); t.save()
        t.end('編輯 報告', r'^#/rec\?.*view=|^#/report/', {'id': 'x', 'mk': MK + '備註'})
    t.step('編輯 報告', er)
    def dr():
        k = ks['blood']; t.go(L); t.go('#/report/' + k['id'], 1.2); t.pg.evaluate("document.querySelector('#repdel').click()"); t.ok()
        t.end('刪除 報告', r'^#/rec\?', k, there=False)
    t.step('刪除 報告', dr)
    def dv():
        k = ks['v']; t.go(L); t.go('#/event/' + k['id']); t.go(f"#/event/{k['id']}/edit"); t.pg.evaluate("document.querySelector('#del').click()"); t.ok(); 
        if t.pg.evaluate("!!document.querySelector('.sheet-ov.on')"): t.save()
        t.end('刪除 看診', r'^#/rec\?', k, there=False)
    t.step('刪除 看診', dv)
    def doc():
        D = '#/rec?sec=docs&cat=c1'; t.go(D); t.go('#/doc/new?cat=c1'); b0 = t.ids('reports'); t.set('#doc_ttl,[name=doc_ttl]', MK + '文件'); t.set('[name=note]', MK); t.save()
        k = new_of(t, 'reports', b0, MK + '文件'); t.end('新增 文件', r'^#/(rec\?sec=docs|doc/)', k)
    t.step('新增 文件', doc)

# ---- 庫存、定期事項、貓咪
def others(t):
    ks = {}
    def sn(cyc):
        P = '#/supplies?tab=care' if cyc else '#/supplies'; t.go(P); b0 = t.ids('supplies')
        t.pg.evaluate("document.querySelector('.fab').click()"); time.sleep(1.2); nm = MK + ('事項' if cyc else '品項')
        t.set('[name=sup_item],[name=sup_nm],[name=care_nm],#app input[required]', nm); t.save()
        k = ks[cyc] = new_of(t, 'supplies', b0, nm); t.end('新增 ' + ('定期事項' if cyc else '庫存品項'), '^' + re.escape(P) + '$', k)
    t.step('新增 庫存', lambda: sn(False)); t.step('新增 定期事項', lambda: sn(True))
    def se():
        k = ks[False]; t.go('#/supplies'); t.go(f"#/supply/{k['id']}/edit"); t.set('[name=sup_item]', MK + '品改'); t.save(); t.end('編輯 庫存品項', r'^#/supplies', {'id': k['id'], 'mk': MK + '品改'})
        t.go('#/supplies'); t.go(f"#/supply/{k['id']}/edit"); t.pg.evaluate("document.querySelector('#del').click()"); t.ok(); t.end('刪除 庫存品項', r'^#/supplies', {'id': k['id'], 'mk': MK + '品改'}, there=False)
    t.step('編輯／刪除 庫存', se)
    def cat():
        t.go('#/'); t.go('#/cat/new'); b0 = t.ids('cats'); t.set('[name=pet_nm]', MK + '貓'); t.save(); k = new_of(t, 'cats', b0, MK + '貓'); t.end('新增 貓咪', r'^#/(cat/[^/]+)?$', k)
        i = k['id']; t.go('#/'); t.go('#/cat/' + i); t.go(f'#/cat/{i}/info'); t.go(f'#/cat/{i}/edit'); t.set('[name=pet_nm]', MK + '改貓'); t.save(); t.end('編輯 貓咪', '^#/cat/' + i, {'id': 'x', 'mk': MK + '改貓'})
        t.go('#/'); t.go(f'#/cat/{i}/edit'); t.pg.evaluate("document.querySelector('#del').click()"); t.ok(); t.end('刪除 貓咪', r'^#/$', {'id': i, 'mk': MK + '改貓'}, there=False)
    t.step('貓咪', cat)

# ---- 匯入醫院 PDF（假資料）
LAB = """<pre style="font:11px monospace">示範動物醫院
檢驗紀錄
寵物：摩卡    病歷號：99001
檢驗時間：2026/11/11 10:20:03 (ProCyte_Dx)
項目(英)    項目(中)    結果    單位    範圍    說明
RBC    紅血球    7.55    M/μL    6.54~12.20
HCT    血容比    35.1    %    30.3~52.3
HGB    血紅素    11.2    g/dL    9.8~16.2
</pre>"""
REC = """<pre style="font:11px monospace">示範動物醫院
門診病歷摘要
寵物：摩卡    病歷號：99001
病歷日期：2026/11/12 11:30
體重：4.70 kg
看診醫師：王小明
流程測試主訴：食慾正常，回診追蹤
</pre>"""
def imp(t):
    d = tempfile.mkdtemp(); fs = {}
    for n, h in (('lab', LAB), ('rec', REC)):
        q = t.c.new_page(); q.set_content('<meta charset=utf8>' + h); fs[n] = f'{d}/{n}.pdf'; q.pdf(path=fs[n]); q.close()
    def one(name, files, src, via):
        t.fresh(); t.go(src); t.go(via); b0, r0 = t.ids('events'), t.ids('reports')
        if 'event/new' in via: t.pg.evaluate("document.querySelector('#vimpc a.orow').click()"); time.sleep(1)
        else: t.go('#/import?cat=c1')
        t.pg.set_input_files('.hosp-pick input', files); go = "()=>[...document.querySelectorAll('.savebar button.primary, #impgo')].some(b=>b.getClientRects().length&&!b.disabled)"
        t.pg.wait_for_function(go, timeout=25000); t.pg.evaluate("[...document.querySelectorAll('.savebar button.primary, #impgo')].filter(b=>b.getClientRects().length).pop().click()")
        t.pg.wait_for_function("!location.hash.startsWith('#/import')||!!document.querySelector('.sheet.confirm')", timeout=25000); t.ok()
        k = new_of(t, 'events', b0) if 'rec' in ''.join(files).split('/')[-1] else new_of(t, 'reports', r0)
        t.end(name, r'^#/rec\?sec=visits&cat=c1$', k)
    V = '#/event/new?cat=c1&type=visit'
    t.step('匯入 門診病歷', lambda: one('匯入 門診病歷（看診列表 → 新增看診）', [fs['rec']], '#/rec?sec=visits&cat=c1', V))
    t.step('匯入 門診病歷 2', lambda: one('匯入 門診病歷（貓咪頁 → 新增看診）', [fs['rec']], '#/cat/c1', V))
    t.step('匯入 檢驗紀錄', lambda: one('匯入 檢驗紀錄（新增報告）', [fs['lab']], '#/rec?sec=all&cat=c1', '#/report/new?cat=c1&kind=blood'))

def run(fn):
    with sync_playwright() as pw:
        t = T(pw); fn(t); t.b.close(); return t.out
if __name__ == '__main__':
    with ThreadPoolExecutor(5) as ex: res = [x for r in ex.map(run, (daily, lambda t: daily(t, 1), visits, others, imp)) for x in r]
    for good, n, why in res: print(('ok  ' if good else 'BAD ') + n + ('  ' + why if why else ''))
    print('TOTAL', sum(not r[0] for r in res))
