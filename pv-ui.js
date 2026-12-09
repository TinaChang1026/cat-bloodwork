'use strict';
/* v577 預覽：UI 元件總表（設計系統第一階段，只在 demo.html?pv=ui 載入，正式 App 不載入）
   一頁放全 app 會用到的基礎樣式與元件：色彩、字級、間距、6 種卡片、輸入元件、按鈕位置。
   全部用 app 真正的 class 與共用函式（stepHTML、rentHTML、foldHdHTML、lrowHTML…）畫，所以看到的就是 app 現在的樣子；
   標「待選」的是還沒定案、要使用者從預覽選的項目。上方選單跳到各段。 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const tag = (t, k = '') => `<span class="ui-tag ${k}">${t}</span>`;
  const DONE = tag('已定'), TODO = tag('待選', 'todo'), MANY = n => tag(`目前 ${n} 種`, 'many');
  const sec = (id, t, d) => `<div class="ui-sec" id="${id}"><h2>${t}</h2>${d ? `<p class="ui-d">${d}</p>` : ''}</div>`;
  const hd = (t, x = '') => `<div class="sethd">${t}${x}</div>`;
  const note = t => `<p class="ui-n">${t}</p>`;
  const v = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
  const COLORS = [['--bg', '頁面底色'], ['--surface', '卡片'], ['--surface-2', '次要區塊、未選取'], ['--icon-bg', '淺藍：圖示底、選取'], ['--accent', '主要藍：主要按鈕'], ['--accent-ink', '藍字：操作文字'],
    ['--text', '主要文字'], ['--text-2', '次要文字、單位、說明'], ['--line', '框線、分隔線'], ['--critical', '異常、刪除'], ['--good', '正常'], ['--low', '偏低']];
  const TYPE = [['頁面標題', 'ui-t1', '20 / 500', '貓咪日記'], ['區塊標題（卡片外）', 'ui-t2', '14 / 500 灰', '本次看診'], ['卡片內標題、列名稱', 'ui-t3', '16 / 500', 'Orijen 室內成貓配方'],
    ['一般內容', 'ui-t4', '16 / 400', '成功動物醫院'], ['備註內文（v579）', 'ui-t4b', '15 / 400', '從醫院 PDF 匯入'], ['次要資訊', 'ui-t5', '14 / 400 灰', '1.8 kg · 開封中 2 包'], ['小字、單位', 'ui-t6', '13 / 400 灰', '剩餘 10 天'], ['最小（標籤、角標）', 'ui-t7', '12 / 400', '共用']];
  const SIZES = [['頁面左右留白', '16'], ['卡片圓角', '14'], ['卡片內距（左右）', '16'], ['卡片 → 卡片', '12（v577）'], ['卡片 → 區塊標題', '22（v577）'], ['區塊標題 → 卡片', '8（v577）'], ['面板', '灰底＋白色卡片（v579）'],
    ['格子（輸入框、下拉、日期、加減格）高', '44'], ['格子圓角', '10'], ['名稱｜格子 列高', '64（v577）'], ['名稱｜格子｜小欄', '名稱＝這張卡片最長的名稱＋16｜格子用剩下的｜72（v579）'], ['列表列高（一行／兩行字）', '待選：52／64'], ['圖示底框', '34（清單）／36（紀錄）／40（快捷）'], ['分隔線', '1；多筆之間灰帶 6（v577）']];
  let _di = 0;
  const body = () => `
    <div class="ui-top"><b>UI 元件總表（v579 更新）</b><small>用 App 現在（v579）的樣式畫的，你這次選的都已經放進來。${DONE}＝你已經選過的規則；${TODO}＝還沒定，要你選；${tag('目前 N 種', 'many')}＝全 App 現在有幾種寫法。</small></div>
    ${sec('c', '01 色彩', '只用這幾個顏色（深色模式自動換）。style.css 裡另外還寫死了 92 個色碼，之後要全部換成這些變數。')}
    <div class="card ui-pad"><div class="ui-sw">${COLORS.map(([k, n]) => `<div><i style="background:var(${k})"></i><b>${n}</b><small>${k} ${v(k)}</small></div>`).join('')}</div></div>
    ${sec('t', '02 字級與粗細', '粗字只用 500、一般 400（v207、v250）。style.css 現在用了 14 種字級，要收斂成下面 7 種。' + ' ' + MANY(14))}
    <div class="card ui-pad">${TYPE.map(([n, c, s, x]) => `<div class="ui-ty"><span class="${c}">${x}</span><small>${n}　${s}</small></div>`).join('')}</div>
    ${sec('s', '03 尺寸與間距', '實際畫出來量給你看：橘色＝距離，藍色＝格子欄，綠色＝最右小欄。格子欄跟著這張卡片最長的名稱走，名稱短的卡片格子比較寬。')}
    <div class="ui-dg" id="dg1">${hd('區塊標題')}<div class="card ui-dgc" data-n="1"><div class="frow arow"><span>名字</span><input value="摩卡"></div></div><div class="card ui-dgc" data-n="2">${dateRow('生日', 'uibd' + (++_di), '2024-08-01')}</div>${hd('下一個區塊標題')}<div class="card ui-dgc"><div class="frow arow lcount ui-stepc"><span>數量</span>${stepHTML({ name: 'uiq0', val: 2, unit: '包', label: '數量' })}</div><div class="frow arow"><span>類別</span><select><option>飼料</option></select></div></div></div>
    ${note('卡片之間 12 · 卡片到下一個區塊標題 22 · 區塊標題到卡片 8 · 每列 64（格子 44＋上下 10）· 名稱欄＝最長名稱＋16、格子用剩下的、小欄 72（v579）· 卡片圓角 14、格子圓角 10 · 頁面左右留白 16' + DONE)}
    ${sec('k', '04 六種卡片', '每個功能從這六種選一種，不能自己發明。標題位置依卡片種類決定。')}
    ${hd('A 設定卡片：名稱｜內容同一列')}
    <div class="ui-opt"><b>名稱短的卡片</b><small>名稱只有兩個字，格子往左延伸。</small></div>
    <div class="card ui-a"><div class="frow arow"><span>名字</span><input value="摩卡"></div>
      <div class="frow arow"><span>性別</span><select><option>公</option></select></div>
      ${dateRow('生日', 'uibd' + (++_di), '2024-08-01')}</div>
    <div class="ui-opt"><b>名稱長的卡片</b><small>最長的「開封後效期」決定名稱欄，同一張卡片其他列跟著對齊。</small></div>
    <div class="card ui-a"><div class="frow arow lcount ui-stepc"><span>開封後效期</span>${stepHTML({ name: 'uiod', val: 30, unit: '天', label: '開封後效期' })}</div>
      <div class="frow arow"><span>備註</span><input></div>
      <div class="frow arow"><span>到期提醒</span><span class="ui-sw2"><label class="switch"><input type="checkbox" checked><span></span></label></span></div></div>
    ${note('標題在卡片外 · 每列 64 · 列之間細線 · 名稱欄跟著最長的名稱（v579）' + DONE)}
    ${hd('B 表單卡片：名稱在上、格子在下')}<div class="card">
      <div class="grid2"><label class="field"><span>看診醫院</span><input placeholder="例如：〇〇動物醫院"></label><label class="field"><span>看診醫師</span><input placeholder="例如：王醫師"></label></div>
      <label class="field"><span>說明</span><textarea rows="3"></textarea></label></div>
    ${note('適合長文字、兩欄並排、多行說明 · 卡片裡沒有分隔線' + DONE)}
    ${hd('C 多筆資料卡片')}
    <div class="ui-opt"><b>同一張卡片，筆和筆之間灰帶</b><small>每筆最上面「第 N 筆（批、包）｜刪除」；新增在卡片最下面一列（③D）。疾病史、其他項目、庫存分批、開封效期都這樣。</small></div>
    <div class="card vfold open ui-c"><div class="vfbody" style="display:block;border-top:0"><div class="rents">
      ${[1, 2].map(n => rentHTML(`<div class="rent-row u3"><span>日期</span><input type="date" value="${n === 1 ? '2026-10-30' : ''}"><span></span></div><div class="rent-row"><span>內容</span><input value="眼睛分泌物多"></div>`, 'vhedit').replace('<small></small>', `<small>第 ${n} 筆</small>`)).join('')}
      </div>${foldAddHTML('新增疾病史', 'uiadd1')}</div></div>
    <div class="ui-opt"><b>一筆只有一列時：收費明細</b><small>「項目｜金額｜元」同一列，元和上面「總共」的元同一欄（v579）。</small></div>
    <div class="card vfold open ui-c"><div class="vfbody" id="uibill" style="display:block;border-top:0"><div class="rent-row u3 btot"><span>總共</span><input value="1,200" style="text-align:right"><span class="bu">元</span></div>
      <div class="rents ui-bills">${rentHTML(`<div class="rent-row bil"><input value="血液檢查"><input value="1,200" style="text-align:right"><span class="bu">元</span></div>`, 'vhedit').replace('<small></small>', '<small>第 1 筆</small>')}</div>
      ${foldAddHTML('新增明細', 'uiadd2')}</div></div>
    ${note('同一張卡片＋灰帶、每筆「第 N 筆｜刪除」、新增在最下面（v579）' + DONE)}
    ${hd('D 列表卡片：一列一筆')}<div class="card listgrp">
      ${lrowHTML({ href: '#', icon: ic('scale'), title: '體重紀錄', chip: '<span class="ctag">暖暖</span>', sub: '4.2 kg' })}
      ${lrowHTML({ href: '#', icon: ic('bowl'), title: '飲食紀錄', chip: '<span class="ctag">摩卡</span>', sub: '罐頭 · 吃完' })}</div>
    ${note('點一列進去看或改 · 列之間細線 · 可以左滑刪除 · 列高' + TODO)}
    ${hd('E 摘要卡片')}<div class="ui-two"><div class="card ui-e"><small>最新體重</small><b>4.55<i>kg</i></b><small>較上次 −0.07 kg</small></div><div class="card ui-e"><small>下次換砂</small><b>9<i>天後</i></b><small>2026/12/18</small></div></div>
    ${note('標題在卡片裡 · 只有重點數字放大，其他一律小字')}
    ${hd('F 收合卡片')}<div class="card vfold ui-f"><button type="button" class="vfhd"><span class="vfl">購買資訊</span><span class="vfs">無</span>${ic('chev', 'vfchev')}</button></div>
      <div class="card vfold ui-f"><button type="button" class="vfhd"><span class="vfl">收費</span><span class="vfs">1,200 元</span>${ic('chev', 'vfchev')}</button></div>
    ${note('收起來一列：名稱｜摘要｜⌄ · 打開後標題下面有分隔線（v579）· 看診的疾病史、收費不加圖示（v579）' + DONE)}
    ${hd('G 面板（從下面拉上來）')}<div class="ui-sheet rstock"><b class="ui-shh">補貨 · Orijen 室內成貓配方</b><div class="card shcard"><div class="frow"><span>數量</span>${stepHTML({ name: 'uirq', val: 1, unit: '包', label: '數量' })}</div>${dateRow('有效期限', 'uirx' + (++_di), '')}</div>
      <div class="cbar ui-cbar"><button type="button" class="btn">取消</button><button type="button" class="btn primary">補貨</button></div></div>
    ${note('面板灰底＋白色卡片、列一律「名稱｜格子」、下拉用一般下拉（v579）' + DONE)}

    ${sec('i', '05 輸入元件', '平常是好幾列放在同一張卡片裡，這裡也照這樣放。上面可以切換列高比較。')}
    <div class="seg segc ui-rh"><button type="button" data-rh="64" class="on">64（現在）</button><button type="button" data-rh="56">56</button><button type="button" data-rh="52">52</button></div>
    <div class="card ui-in">
      ${dateRow('有效期限', 'uiex' + (++_di), '2027-06-17')}
      <div class="frow arow lcount ui-stepc"><span>數量</span>${stepHTML({ name: 'uiq', val: 2, unit: '包', label: '數量' })}</div>
      <div class="frow arow"><span>類別</span><select><option>飼料</option></select></div>
      <div class="frow arow"><span>品牌</span><input value="Orijen"></div>
      <div class="frow arow"><span>到期提醒</span><span class="ui-sw2"><label class="switch"><input type="checkbox" checked><span></span></label></span></div></div>
    ${note('日期＋清除（v537）· 加減格 − N ＋ 單位（v574 A）· 下拉（v492）· 開關' + DONE + ' · 列高' + TODO)}
    ${hd('分段切換（2–4 個選項）')}<div class="card ui-pad"><div class="seg segc"><button type="button" class="on">便便</button><button type="button">尿尿</button></div></div>
    ${note('選中＝白底浮起。和紀錄頁上方的分頁（底線）不一樣' + MANY(3) + TODO)}
    ${hd('多選標籤＋新增')}<div class="card ui-pad"><div class="tags"><button type="button" class="tagbtn on">幼貓飼料</button><button type="button" class="tagbtn">無穀</button><button type="button" class="tagbtn add">＋ 新增</button></div></div>
    ${hd('可左右滑的建議')}<div class="card ui-pad"><div class="chips vreason">${['收據', '晶片登記', '疫苗證明', '健康證明', '保險理賠', '其他'].map(n => `<button type="button" class="chipbtn">${n}</button>`).join('')}</div></div>

    ${sec('b', '06 按鈕與位置', '每一種按鈕實際畫出來，左邊是名稱和放的位置。')}
    <div class="card ui-bl">
      ${[['返回', '左上角', `<span class="ui-x ui-back">${ic('back')}</span>`],
        ['編輯整份資料', '詳情頁右上角', `<span class="ui-x ui-edit">${ic('pencil')}編輯</span>`],
        ['新增整筆紀錄 ①', '列表頁右下角', `<span class="ui-x ui-fab">${ic('plus')}新增紀錄</span>`],
        ['區塊標題右邊的新增 ②', '標題右邊', `<button type="button" class="flbtn ui-x2">＋ 再加一批</button>`],
        ['清單裡的新增 ④', '清單最後一列', `<span class="ui-x addli ui-li"><span class="seti">${ic('plus')}</span><b>新增檢查報告</b></span>`],
        ['卡片最下面一列 ③', '卡片最下面（v579 D）', `<span class="ui-x addli ui-li"><span class="seti">${ic('plus')}</span><b>新增疾病史</b></span>`],
        ['標籤裡的新增 ⑤', '標籤最後', `<button type="button" class="tagbtn add">＋ 新增</button>`],
        ['清除', '格子右邊小欄', `<span class="ui-x ui-clr">清除</span>`],
        ['刪除一筆', '那一筆右上方', `<span class="ui-x ui-del">刪除</span>`]]
        .map(([a, b, x]) => `<div class="ui-brow"><span><b>${a}</b><small>${b}</small></span><span class="ui-bx">${x}</span></div>`).join('')}
    </div>
    ${hd('取消｜儲存（畫面最下面固定）')}<div class="ui-btns2"><button type="button" class="btn">取消</button><button type="button" class="btn primary">儲存</button></div>
    ${hd('刪除整份資料（頁面最下面、卡片外）')}<button type="button" class="btn danger block delbtn">刪除這個品項</button>

    ${sec('n', '07 新增按鈕重新設計', '③ 已經照 pv=fix 改成 D（淺藍方形圖示＋藍字）。下面三套是之前做的其他長相，要不要再換，或維持現在。')}
    ${['N1', 'N2', 'N3'].map((k, i) => `<div class="ui-opt"><b>${k} ${['藍色實心小圓＋白色加號＋藍字', '淺藍底整條按鈕（圓角 10）', '藍字＋右邊圓形加號'][i]}</b><small>${['小而清楚，加號一眼看得到；三個地方都是「圓＋字」。', '像一顆真的按鈕，點的範圍最大；區塊標題右邊用同樣的淺藍小膠囊。', '字在左、加號在右，和「›」進入下一頁的列對稱。'][i]}</small></div>
      <div class="ui-n-set ui-${k}">${hd(`<span>庫存</span><button type="button" class="ui-nadd ui-nhd"><i>${ic('plus')}</i>再加一批</button>`)}
        <div class="card"><div class="frow arow"><span>數量</span><input value="2 包"></div><button type="button" class="ui-nadd ui-nrow"><i>${ic('plus')}</i>新增疾病史</button></div>
        <div class="card listgrp">${lrowHTML({ href: '#', icon: ic('drop'), title: '血液檢查', sub: '2026年12月5日' })}<button type="button" class="ui-nadd ui-nrow"><i>${ic('plus')}</i>新增檢查報告</button></div></div>`).join('')}
    ${note('哪一套' + TODO + '（或維持現在的 ②淺藍小膠囊、④淺藍方形圖示）')}
    <div style="height:140px"></div>`;
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.9)}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px}
    #app.ui-on{padding-top:56px}
    .ui-top{padding:12px 4px 0}.ui-top b{display:block;font-size:18px;font-weight:500}.ui-top small{display:block;margin-top:6px;font-size:13px;color:var(--text-2);line-height:1.6}
    .ui-sheet{background:var(--bg);border-radius:20px 20px 0 0;padding:14px 18px 0;margin:0 0 4px;border:1px solid var(--line)}.ui-shh{display:block;font-size:18px;font-weight:500;margin:4px 0 4px}
    .ui-sheet .cbar.ui-cbar{position:static;display:flex;gap:10px;margin:0 -18px;padding:10px 18px 16px;background:var(--bg)}
    .ui-sheet .shcard > * > span:first-child{white-space:nowrap}
    .ui-t4b{font-size:15px;font-weight:400}
    #uibill .ui-bills{border-top:6px solid var(--bg);margin:0 -16px;padding:0 16px}
    .ui-sec{margin:34px 4px 0;scroll-margin-top:70px}.ui-sec h2{margin:0;font-size:18px;font-weight:500}.ui-d{margin:4px 0 0;font-size:13px;color:var(--text-2);line-height:1.5}
    .ui-n{margin:6px 4px 0;font-size:12px;color:var(--text-2);line-height:1.6}
    .ui-tag{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;font-size:11px;background:var(--good-bg);color:var(--good);vertical-align:1px;white-space:nowrap}
    .ui-tag.todo{background:#fff2d6;color:#a35d00}.ui-tag.many{background:var(--critical-bg);color:var(--critical)}
    .ui-pad{padding:12px 16px}
    .ui-sw{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ui-sw>div{display:grid;grid-template-columns:28px 1fr;column-gap:8px;align-items:center}
    .ui-sw i{grid-row:1/3;width:28px;height:28px;border-radius:8px;border:1px solid var(--line)}.ui-sw b{font-size:13px;font-weight:500}.ui-sw small{font-size:11px;color:var(--text-2)}
    .ui-ty{display:flex;flex-direction:column;padding:8px 0}.ui-ty+.ui-ty{border-top:1px solid var(--line)}.ui-ty small{font-size:12px;color:var(--text-2);margin-top:2px}
    .ui-t1{font-size:20px;font-weight:500}.ui-t2{font-size:14px;font-weight:500;color:var(--text-2)}.ui-t3{font-size:16px;font-weight:500}.ui-t4{font-size:16px}.ui-t5{font-size:14px;color:var(--text-2)}.ui-t6{font-size:13px;color:var(--text-2)}.ui-t7{font-size:12px}
    .ui-sw2{grid-column:2/4;display:flex;justify-content:flex-end}
    .ui-two{display:grid;grid-template-columns:1fr 1fr;gap:12px}.ui-two .card{margin:0}
    .ui-e{padding:12px 16px;display:flex;flex-direction:column}.ui-e small{font-size:12px;color:var(--text-2)}.ui-e b{font-size:28px;font-weight:500;margin:4px 0}.ui-e b i{font-style:normal;font-size:14px;font-weight:400;color:var(--text-2);margin-left:3px}
    .ui-btns{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:12px 0}.ui-btns .btn{margin:0}
    .ui-stepc .frow.lcount > .fstep{grid-column:2/4;display:grid;grid-template-columns:36px minmax(0,1fr) 36px 72px;width:100%;margin:0;align-items:center}.ui-stepc .frow.lcount > .fstep > input{width:100%}.ui-stepc .frow.lcount > .fstep > .u{width:auto;padding-left:8px;text-align:center}
    .ui-kv{display:flex;flex-direction:column;padding:8px 0}.ui-kv+.ui-kv{border-top:1px solid var(--line)}.ui-kv b{font-weight:500;font-size:15px}.ui-kv small{font-size:13px;color:var(--text-2);margin-top:2px}
    .ui-c .vfadd{margin:0 -16px;width:calc(100% + 32px)}
    .ui-opt{margin:14px 4px 8px}.ui-opt b{display:block;font-size:15px;font-weight:500}.ui-opt small{display:block;font-size:13px;color:var(--text-2);margin-top:2px;line-height:1.5}
    #app.ui-on .ui-rh{margin:0 0 12px}
    #app.rh56 .ui-in .frow{padding-top:6px !important;padding-bottom:6px !important}
    #app.rh52 .ui-in .frow{padding-top:4px !important;padding-bottom:4px !important}
    .ui-in .frow{min-height:44px;padding:10px 0;box-sizing:content-box}
    .ui-bl{padding:0 16px}.ui-brow{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px;min-height:56px;padding:8px 0}.ui-brow+.ui-brow{border-top:1px solid var(--line)}
    .ui-brow b{display:block;font-size:15px;font-weight:500}.ui-brow small{display:block;font-size:13px;color:var(--text-2)}
    .ui-bx{display:flex;justify-content:flex-end}.ui-x{display:inline-flex;align-items:center;gap:6px;font-size:16px;color:var(--accent-ink)}.ui-x .ic{width:22px;height:22px}
    .ui-fab{background:var(--accent);color:#fff;border-radius:999px;height:44px;padding:0 16px;box-shadow:0 4px 12px rgba(0,0,0,.18)}.ui-fab .ic{color:#fff}
    .ui-li .seti{width:34px;height:34px;display:grid;place-items:center;border-radius:9px;background:var(--icon-bg)}
    .ui-del{color:var(--critical)}.ui-clr{font-size:16px}
    .ui-btns2{display:grid;grid-template-columns:1fr 1.8fr;gap:12px}.ui-btns2 .btn{margin:0}
    .ui-n-set .sethd{display:flex;justify-content:space-between;align-items:center}
    .ui-nadd{display:flex;align-items:center;gap:10px;border:0;background:none;font:inherit;font-size:16px;color:var(--accent-ink);cursor:pointer;padding:0}
    .ui-nadd i{display:grid;place-items:center;flex:none}.ui-nadd .ic{width:16px;height:16px}
    .ui-nrow{width:calc(100% + 32px);margin:0 -16px;min-height:44px;padding:10px 16px;box-sizing:content-box;border-top:1px solid var(--line)}
    .listgrp .ui-nrow{width:100%;margin:0;padding:10px 16px;box-sizing:border-box;min-height:64px}
    .ui-N1 .ui-nadd i{width:24px;height:24px;border-radius:50%;background:var(--accent);color:#fff}.ui-N1 .ui-nadd i .ic{color:#fff}
    .ui-N1 .ui-nhd{font-size:14px}.ui-N1 .ui-nhd i{width:20px;height:20px}
    .ui-N2 .ui-nadd{justify-content:center;background:var(--icon-bg);border-radius:10px;gap:6px}.ui-N2 .ui-nrow{width:100%;margin:12px 0;min-height:44px;padding:0;border-top:0;box-sizing:border-box}
    .ui-N2 .listgrp .ui-nrow{width:calc(100% - 32px);margin:10px 16px 12px;min-height:44px;padding:0}
    .ui-N2 .ui-nhd{height:32px;padding:0 12px;border-radius:999px;font-size:14px}
    .ui-N2 .card:not(.listgrp) .ui-nrow{margin:10px 0 12px}
    .ui-N3 .ui-nrow{flex-direction:row-reverse;justify-content:space-between}.ui-N3 .ui-nadd i{width:28px;height:28px;border-radius:50%;border:1.5px solid var(--accent-ink)}
    .ui-N3 .ui-nhd{flex-direction:row-reverse;font-size:14px;gap:6px}.ui-N3 .ui-nhd i{width:22px;height:22px}
    #app.ui-on .ui-dg{position:relative}
    .ui-mk{position:absolute;pointer-events:none;font-size:11px;line-height:1;color:#fff;display:flex;align-items:center;justify-content:center;z-index:5}
    .ui-mk.o{background:rgba(245,140,35,.85)}.ui-mk.b{background:rgba(36,123,213,.22);outline:1px dashed #247bd5;color:#1b64be}.ui-mk.g{background:rgba(40,160,80,.22);outline:1px dashed #1f8a45;color:#1f6a35}
    .ui-mk.v{width:14px;border-radius:3px;font-size:9px}.ui-mk.v span{padding:1px 2px}
    .ui-stepc > span:first-child{font-size:16px !important;color:var(--text) !important}
    .ui-nrow{box-sizing:border-box !important;min-height:64px}.ui-N2 .ui-nrow{min-height:44px}.ui-mk span{background:rgba(0,0,0,.6);color:#fff;padding:2px 4px;border-radius:4px;white-space:nowrap}
`;
  document.head.append(st);
  const SECS = [['', '跳到…'], ['c', '01 色彩'], ['t', '02 字級與粗細'], ['s', '03 尺寸與間距'], ['k', '04 六種卡片'], ['i', '05 輸入元件'], ['b', '06 按鈕與位置'], ['n', '07 新增按鈕重新設計']];
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvj" aria-label="跳到">${SECS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>`;
  document.body.append(bar);

  // 03：量實際距離畫標記（橘＝距離，藍＝格子欄，綠＝最右小欄）
  const mark = () => {
    const dg = document.getElementById('dg1'); if (!dg) return;
    dg.querySelectorAll('.ui-mk').forEach(x => x.remove());
    const base = dg.getBoundingClientRect();
    const box = (cls, l, t, w, h, txt) => { const m = document.createElement('div'); m.className = 'ui-mk ' + cls; Object.assign(m.style, { left: (l - base.left) + 'px', top: (t - base.top) + 'px', width: w + 'px', height: h + 'px' }); if (txt) m.innerHTML = `<span>${txt}</span>`; dg.append(m); };
    const kids = [...dg.children].filter(x => !x.classList.contains('ui-mk'));
    for (let i = 0; i + 1 < kids.length; i++) { const a = kids[i].getBoundingClientRect(), b = kids[i + 1].getBoundingClientRect(), g = Math.round(b.top - a.bottom); if (g > 0) box('o v', base.left + 40, a.bottom, 22, g, String(g)); }
    dg.querySelectorAll('.card').forEach((c, i) => {
      const cr = c.getBoundingClientRect();
      if (i === 0) { box('o', cr.left, cr.top + 4, 16, 14, '16'); }
      c.querySelectorAll('.frow').forEach(r => {
        const rr = r.getBoundingClientRect(), kids = [...r.children].filter(x => x.getClientRects().length);
        box('o v', cr.left + 1, rr.top, 14, rr.height, String(Math.round(rr.height)));
        const ctl = kids[1]; if (!ctl) return; const k = ctl.getBoundingClientRect();
        if (ctl.classList.contains('fstep')) { const u = ctl.querySelector('.u') || ctl.lastElementChild, ur = u.getBoundingClientRect(), bw = ur.left - k.left; box('b', k.left, k.top, bw, k.height, String(Math.round(bw))); box('g', ur.left, k.top, k.right - ur.left, k.height, String(Math.round(k.right - ur.left))); }
        else if (ctl.classList.contains('dcw')) { const d = ctl.firstElementChild.getBoundingClientRect(), c2 = ctl.lastElementChild.getBoundingClientRect(); box('b', d.left, d.top, d.width, d.height, `${Math.round(d.width)}×${Math.round(d.height)}`); box('g', c2.left, d.top, c2.width, d.height, String(Math.round(c2.width))); }
        else box('b', k.left, k.top, k.width, k.height, `${Math.round(k.width)}×${Math.round(k.height)}`);
      });
    });
  };
  const draw = async () => {
    if (location.hash !== '#/settings/lab') { location.hash = '#/settings/lab'; await wait(900); }
    const app = document.getElementById('app'); const sb = app.querySelector('.savebar');
    app.innerHTML = `<div class="sform supf ui-wrap">${body()}</div>`; app.classList.add('ui-on'); if (sb) sb.remove();
    document.querySelector('#hdtitle, .hdtitle, header h1')?.replaceChildren(document.createTextNode('UI 元件總表'));
    app.querySelectorAll('.ui-f').forEach(f => f.querySelector('.vfhd').onclick = () => f.classList.toggle('open'));
    app.querySelectorAll('.ui-rh button').forEach(b => b.onclick = () => { app.classList.remove('rh56', 'rh52'); if (b.dataset.rh !== '64') app.classList.add('rh' + b.dataset.rh); app.querySelectorAll('.ui-rh button').forEach(x => x.classList.toggle('on', x === b)); });
    await wait(300); mark();
  };
  bar.querySelector('#pvj').onchange = e => { const t = document.getElementById(e.target.value); if (t) t.scrollIntoView({ block: 'start' }); e.target.value = ''; };
  setTimeout(draw, 1200);
})();
