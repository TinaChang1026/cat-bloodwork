"""一再重複的錯誤（v612 回歸測試，使用者：確認是否還有任何這種一再重複的錯誤存在）。
全 App 頁面（align.py PAGES）＋全部面板（scan475.py SHEETS），每一個畫面檢查：
  LOOSE  卡片裡和「名稱｜控制項」列排在一起、卻沒有自己一列的小字（v612 補貨提醒的「請在上方「標籤」選一個或多個」）
  DASH   觀看畫面顯示「—」（CLAUDE.md：沒填的列不顯示；例外：體重頁上方三格、設定 → 參考範圍的輸入框）
  EMOJI  畫面上用 Emoji 當圖示（CLAUDE.md：不用 Emoji；App 圖示與名稱畫面的寵物類型是例外）
  NAME1  報告數值列的項目名稱換成兩行（v614）
  OTHER  報告表單裡，內建項目落到「其他項目」（v611：%RETIC、BUN/CREA 一直被放到其他項目）
另外不用畫面的檢查：
  ITEMS  每個內建項目都有說明、報告樣板每一列都對到欄位、沒有重複的 key 或縮寫、下限 < 上限
  KIND   自動判斷報告類型（v606–v609 一再分錯）：18 種合成情境
  MEDIA  存附件時只給新加的附件也不能壞（v613 匯入醫院 PDF 的門診病歷失敗）
用法：python3 regress.py，印出每一項與 TOTAL。"""
import time, os
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get('BASE', 'http://localhost:8765')
W = int(os.environ.get('W', '0') or 0)
LAUNCH = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
# 刻意的例外（畫面名稱＋內容含這些字就不算）
ALLOW = [
    'DASH #/rec?sec=weight',          # 體重頁上方「比上次／近 30 天／近 90 天」算不出來時顯示 —（2026/12/6 使用者指定）
    'DASH #/settings/ranges',         # 參考範圍輸入框沒填顯示 —（v472）
    'EMOJI 面板 App 圖示',             # 寵物類型是使用者指定的例外
]
JS = r"""() => {
  const vis = e => { if (!e || !e.getClientRects().length) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity !== 0; };
  const root = [...document.querySelectorAll('.sheet-ov .sheet')].pop() || document.getElementById('app');
  const out = [];
  const txt = e => (e.textContent || '').replace(/\s+/g, ' ').trim();
  // LOOSE：同一層有 64 高的列（格子 44），自己卻是沒有分隔線、比列矮很多的小字
  root.querySelectorAll('.card *').forEach(e => {
    if (!vis(e) || e.children.length || !txt(e)) return;
    if (e.closest('button, a, label, select, input, textarea, .seg, .chips, .chipbtn, .tagbtn, .hint-ok')) return;
    let blk = e; while (blk.parentElement && getComputedStyle(blk).display.startsWith('inline')) blk = blk.parentElement;
    const par = blk.parentElement; if (!par) return;
    const sibs = [...par.children].filter(x => x !== blk && vis(x));
    const rowSib = sibs.some(x => x.getBoundingClientRect().height >= 60 && x.querySelector('input, select, .fstep, .stepper, .dcw'));
    if (!rowSib) return;
    const h = blk.getBoundingClientRect().height, fs = parseFloat(getComputedStyle(e).fontSize);
    if (fs > 14 || h >= 44) return;
    if (blk.querySelector('input, select, button')) return;
    // 有底色的提示框（.note）、欄位上方的標題（.field 的第一個字）是刻意的設計
    if (blk.closest('.note') || getComputedStyle(blk).backgroundColor !== 'rgba(0, 0, 0, 0)') return;
    if (blk.parentElement.matches('.field') && blk === blk.parentElement.firstElementChild) return;
    out.push('LOOSE 「' + txt(blk).slice(0, 24) + '」 高 ' + Math.round(h));
  });
  // NAME1：報告數值列的項目名稱只能一行（v614「紅血球分布寬度（絕對值）」換成兩行）
  root.querySelectorAll('.irow .nm b, .irow .nm small').forEach(e => { if (!vis(e)) return; const lh = parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.5; if (e.getBoundingClientRect().height > lh * 1.4) out.push('NAME1 換行 「' + txt(e).slice(0, 16) + '」'); });
  // DASH：純文字「—」（輸入框的 placeholder 不算，另外由 ALLOW 管）
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode());) { const t = n.nodeValue.trim(); if ((t === '—' || t === '-' || t === '–') && vis(n.parentElement) && !n.parentElement.closest('.fstep, .stepper, button, svg, .pvbar')) out.push('DASH 「' + txt(n.parentElement.parentElement || n.parentElement).slice(0, 24) + '」'); }
  root.querySelectorAll('input[placeholder]').forEach(i => { if (vis(i) && /^[—–-]$/.test(i.placeholder.trim()) && !i.closest('.rngrow, .ranges, [data-rng]')) out.push('DASH 輸入框 ' + (i.name || i.id)); });
  // EMOJI
  const re = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u;
  const tw2 = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw2.nextNode());) if (re.test(n.nodeValue.replace(/[✕✓×]/g, '')) && vis(n.parentElement) && !n.parentElement.closest('.pvbar')) out.push('EMOJI 「' + n.nodeValue.trim().slice(0, 16) + '」');
  // OTHER：其他項目裡填的是內建項目
  if (typeof getItems === 'function' && window._itemsCache !== false) {
    const its = (window._regItems || []);
    root.querySelectorAll('#extras input[name^=xname], #extras .xname, .rent-row input[name=exname]').forEach(i => { const v = (i.value || '').trim().toUpperCase(); if (!v) return; const hit = its.find(t => t.key === v || (t.abbr || '').toUpperCase() === v || (t.name || '').toUpperCase() === v); if (hit) out.push('OTHER 「' + i.value + '」是內建項目 ' + hit.key); });
  }
  return [...new Set(out)];
}"""
ITEMS = r"""async () => {
  const out = [], its = await getItems(), keys = new Set();
  window._regItems = its;
  const seenAb = {};
  its.forEach(t => {
    if (keys.has(t.key)) out.push('ITEMS 重複 key ' + t.key); keys.add(t.key);
    const ab = (t.abbr || '').toUpperCase(); if (ab) { if (seenAb[ab]) out.push('ITEMS 重複縮寫 ' + ab + '：' + seenAb[ab] + '／' + t.key); seenAb[ab] = t.key; }
    if (t.lo != null && t.hi != null && +t.lo >= +t.hi) out.push('ITEMS 範圍顛倒 ' + t.key);
    if (typeof GLOSSARY === 'object' && !GLOSSARY[t.key] && t.group !== 'other') out.push('ITEMS 沒有說明 ' + t.key);
  });
  if (typeof REP_TPLS === 'object') Object.entries(REP_TPLS).forEach(([n, tp]) => (tp.rows || tp.items || tp || []).forEach(r => { const k = Array.isArray(r) ? r[1] : r.key; if (!k || !keys.has(k)) out.push('ITEMS 樣板 ' + n + ' 對不到欄位 ' + (Array.isArray(r) ? r[0] : r)); }));
  return out;
}"""
KIND = r"""() => {
  if (typeof autoKinds !== 'function') return ['KIND 找不到 autoKinds'];
  const k = r => { const a = autoKinds(r); return a ? [a.main, ...a.extra].join('+') : 'null'; };
  const base = { RBC: '8', HCT: '40', HGB: '13', WBC: '10', PLT: '300', BUN: '25', CREA: '1.5', ALT: '50' };
  const T = [
    ['FIV FeLV 快篩', { values: { FIV: '陰性', FELV: '陰性' } }, 'pcr'],
    ['PCR 3 病原', { extras: [{ name: '杯狀病毒 FCV', result: '陰性' }, { name: '疱疹病毒 FHV-1', result: '陰性' }, { name: '披衣菌 Chlamydia', result: '陽性' }] }, 'pcr'],
    ['SNAP fPL＋proBNP', { values: { FPL: 'Normal', PROBNP: 'Normal' } }, 'blood'],
    ['SNAP fPL abnormal', { values: { FPL: 'Abnormal' } }, 'blood'],
    ['尿液分析', { extras: [{ name: '尿比重 USG', result: '1.045' }, { name: '尿蛋白', result: '陰性' }, { name: '尿糖', result: '陰性' }] }, 'urine'],
    ['UPC only', { values: { UPC: '0.2' } }, 'urine'],
    ['糞便寄生蟲', { extras: [{ name: '糞便寄生蟲', result: '未見' }] }, 'urine'],
    ['血檢＋FIV', { values: { ...base, FIV: '陰性' } }, 'blood+pcr'],
    ['血檢＋Coombs', { values: base, extras: [{ name: '庫姆氏檢測 Coombs', result: '陰性' }] }, 'blood'],
    ['血型', { extras: [{ name: '血型 Blood type', result: 'A' }] }, 'blood'],
    ['基因', { extras: [{ name: 'PKD1 基因', result: '陰性' }] }, 'gene'],
    ['IDEXX＋%RETIC＋BUN/CREA＋fBNP', { values: { ...base, PROBNP: 'Normal', RETICP: '0.3', BUNCREA: '19' } }, 'blood'],
    ['心絲蟲', { values: { HW: '陰性' } }, 'pcr'],
    ['FCoV 抗體', { extras: [{ name: '冠狀病毒 FCoV 抗體', result: '1:400' }] }, 'pcr'],
    ['弓漿蟲 IgG', { extras: [{ name: '弓漿蟲 Toxoplasma IgG', result: '陰性' }] }, 'pcr'],
    ['李凡他', { extras: [{ name: '李凡他試驗 Rivalta', result: '陽性' }] }, 'path'],
    ['FIP 胸水 PCR', { extras: [{ name: '貓傳染性腹膜炎病毒 PCR（胸水）', result: '陰性' }] }, 'pcr'],
    ['X光', { extras: [{ name: '胸腔 X光', result: '無明顯異常' }] }, 'imaging'],
    ['尿比重＋尿液 pH', { values: { USG: '1.045', UPH: '6.5' } }, 'urine'],
    ['尿比重＋UPC', { values: { USG: '1.020', UPC: '0.3' } }, 'urine'],
    ['尿液 pH 讀成血氣 pH', urinePh({ values: { USG: '1.030', PH: '6.0' } }), 'urine'],
    ['血氣 pH 不能搬', urinePh({ values: { PH: '7.3', PCO2: '35', HCO3: '20', USG: '1.030' } }), 'blood+urine'],
  ];
  return T.map(([n, r, e]) => k(r) === e ? null : 'KIND ' + n + ' → ' + k(r) + '（應該是 ' + e + '）').filter(Boolean);
}"""
# MEDIA：存附件時呼叫端只給 added（沒有 list）也不能壞（v613 匯入醫院 PDF 的門診病歷，v439 起一直失敗）
MEDIA = r"""async () => { try { const r = await mediaPuts({ added: [{ id: 'x', kind: 'pdf' }], removed: [] }, 'e1'); return r.length === 1 ? [] : ['MEDIA 附件數量不對']; } catch (e) { return ['MEDIA ' + e.message]; } }"""
src = open(T + '/align.py').read()
PAGES = eval(src.split('PAGES = ', 1)[1].split('\nOPEN', 1)[0]) + ['#/supply/k1/edit', '#/supply/new']
OPEN = "document.querySelectorAll('#app details').forEach(d=>d.open=true); document.querySelector('[data-other=manual]')?.click()"
with sync_playwright() as p:
    b = p.chromium.launch(**LAUNCH)
    dev = dict(p.devices['iPhone 13'])
    if W: dev['viewport'] = {'width': W, 'height': dev['viewport']['height']}
    total = 0
    for scheme in ['light', 'dark']:
        c = b.new_context(**dev, service_workers='block', color_scheme=scheme); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
        pg.goto(BASE + '/demo.html?pv=0#/'); time.sleep(2.5)
        def chk(name, r):
            global total
            r = [x for x in r if not any(a.split(' ', 1)[0] == x.split(' ', 1)[0] and a.split(' ', 1)[1] in name for a in ALLOW)]
            total += len(r)
            if r: print('BAD', scheme, name); [print('    ', x) for x in r]
        if scheme == 'light':
            chk('ITEMS', pg.evaluate(ITEMS)); chk('KIND', pg.evaluate(KIND)); chk('MEDIA', pg.evaluate(MEDIA))
        else:
            pg.evaluate(ITEMS)
        for h in PAGES:
            pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
            pg.evaluate("window._formDirty=false;location.hash='#/settings/x'"); time.sleep(.15); pg.evaluate(f"location.hash='{h}'"); time.sleep(1.3)
            pg.evaluate(OPEN); time.sleep(.5)
            chk(h, pg.evaluate(JS))
            # 用品表單：提醒方式每一種都切一次（依標籤先不選標籤，會出現提示小字，v612 就是這個狀態出錯）
            if '/supply/' in h and pg.evaluate("!!document.querySelector('[name=lowBy]')"):
                for by in ['cat', 'brand', 'item', 'tag']:
                    pg.evaluate(f"""(()=>{{const s=document.querySelector('[name=lowBy]');s.value='{by}';s.dispatchEvent(new Event('change',{{bubbles:true}}));
                      document.querySelectorAll('#tagpick .tagbtn.on').forEach(x=>x.click());}})()"""); time.sleep(.4)
                    chk(h + ' 提醒方式=' + by, pg.evaluate(JS))
        sheets = eval(open(T + '/scan475.py').read().split('SHEETS = ', 1)[1].split('\n]\n', 1)[0] + '\n]')
        for name, js in sheets:
            pg.evaluate("document.querySelectorAll('.sheet-ov').forEach(x=>x.remove())")
            try: pg.evaluate(js); time.sleep(.9)
            except Exception: print('OPENFAIL', name); continue
            chk('面板 ' + name, pg.evaluate(JS))
        if errs: print('ERRS', scheme, errs); total += len(errs)
        c.close()
    print('TOTAL', total)
    b.close()
