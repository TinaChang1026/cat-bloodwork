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
    ['一般內容', 'ui-t4', '16 / 400', '成功動物醫院'], ['次要資訊', 'ui-t5', '14 / 400 灰', '1.8 kg · 開封中 2 包'], ['小字、單位', 'ui-t6', '13 / 400 灰', '剩餘 10 天'], ['最小（標籤、角標）', 'ui-t7', '12 / 400', '共用']];
  const SIZES = [['頁面左右留白', '16'], ['卡片圓角', '14'], ['卡片內距（左右）', '16'], ['卡片 → 卡片', '12（v577）'], ['卡片 → 區塊標題', '22（v577）'], ['區塊標題 → 卡片', '8（v577）'],
    ['格子（輸入框、下拉、日期、加減格）高', '44'], ['格子圓角', '10'], ['名稱｜格子 列高', '64（v577）'], ['名稱｜格子｜小欄', '名稱自動｜148｜72（v570）'], ['列表列高（一行／兩行字）', '待選：52／64'], ['圖示底框', '34（清單）／36（紀錄）／40（快捷）'], ['分隔線', '1；多筆之間灰帶 6（v577）']];
  const body = () => `
    <div class="ui-top"><b>UI 元件總表（設計系統草稿）</b><small>用 App 現在的樣式畫的。${DONE}＝你已經選過的規則；${TODO}＝還沒定，要你選；${tag('目前 N 種', 'many')}＝全 App 現在有幾種寫法。</small></div>
    ${sec('c', '01 色彩', '只用這幾個顏色（深色模式自動換）。style.css 裡另外還寫死了 92 個色碼，之後要全部換成這些變數。')}
    <div class="card ui-pad"><div class="ui-sw">${COLORS.map(([k, n]) => `<div><i style="background:var(${k})"></i><b>${n}</b><small>${k} ${v(k)}</small></div>`).join('')}</div></div>
    ${sec('t', '02 字級與粗細', '粗字只用 500、一般 400（v207、v250）。style.css 現在用了 14 種字級，要收斂成下面 7 種。' + ' ' + MANY(14))}
    <div class="card ui-pad">${TYPE.map(([n, c, s, x]) => `<div class="ui-ty"><span class="${c}">${x}</span><small>${n}　${s}</small></div>`).join('')}</div>
    ${sec('s', '03 尺寸與間距', 'style.css 現在有 14 種圓角、14 種列高，要收斂成下面這些。')}
    <div class="card ui-pad">${SIZES.map(([n, x]) => `<div class="setkv"><span>${n}</span><b>${x}</b></div>`).join('')}</div>

    ${sec('k', '04 六種卡片', '每個功能從這六種選一種，不能自己發明。標題位置依卡片種類決定。')}
    ${hd('A 設定卡片：名稱｜內容同一列')}<div class="card ui-a">
      <div class="frow arow"><span>名字</span><input value="摩卡"></div>
      <div class="frow arow"><span>性別</span><select><option>公</option></select></div>
      <div class="frow arow"><span>生日</span><input type="date" value="2024-08-01"></div>
      <div class="frow arow"><span>到期提醒</span><span class="ui-sw2"><label class="switch"><input type="checkbox" checked><span></span></label></span></div></div>
    ${note('標題在卡片外 · 每列 64 · 列之間細線 · 格子欄 220（148＋72）' + DONE)}
    ${hd('B 表單卡片：名稱在上、格子在下')}<div class="card">
      <div class="grid2"><label class="field"><span>看診醫院</span><input placeholder="例如：〇〇動物醫院"></label><label class="field"><span>看診醫師</span><input placeholder="例如：王醫師"></label></div>
      <label class="field"><span>說明</span><textarea rows="3"></textarea></label></div>
    ${note('適合長文字、兩欄並排、多行說明 · 卡片裡沒有分隔線' + DONE)}
    ${hd('C 多筆資料卡片')}<div class="card vfold open ui-c"><div class="vfbody" style="display:block;border-top:0"><div class="rents">
      ${[1, 2].map(n => rentHTML(`<div class="rent-row u3"><span>日期</span><input type="date" value="${n === 1 ? '2026-10-30' : ''}"><span></span></div><div class="rent-row"><span>內容</span><input value="${n === 1 ? '眼睛分泌物多' : ''}"></div>`, 'vhedit').replace('<small></small>', `<small>第 ${n} 筆</small>`)).join('')}
      </div><button type="button" class="vfadd">＋ 新增疾病史</button></div></div>
    ${note('每筆上面「第 N 筆｜刪除」· 筆和筆之間灰帶 · 新增位置' + TODO + '（區塊標題右邊 或 卡片最下面）')}
    ${hd('D 列表卡片：一列一筆')}<div class="card listgrp">
      ${lrowHTML({ href: '#', icon: ic('scale'), title: '體重紀錄', chip: '<span class="ctag">暖暖</span>', sub: '4.2 kg' })}
      ${lrowHTML({ href: '#', icon: ic('bowl'), title: '飲食紀錄', chip: '<span class="ctag">摩卡</span>', sub: '罐頭 · 吃完' })}</div>
    ${note('點一列進去看或改 · 列之間細線 · 可以左滑刪除 · 列高' + TODO)}
    ${hd('E 摘要卡片')}<div class="ui-two"><div class="card ui-e"><small>最新體重</small><b>4.55<i>kg</i></b><small>較上次 −0.07 kg</small></div><div class="card ui-e"><small>下次換砂</small><b>9<i>天後</i></b><small>2026/12/18</small></div></div>
    ${note('標題在卡片裡 · 只有重點數字放大，其他一律小字')}
    ${hd('F 收合卡片')}<div class="card vfold ui-f"><button type="button" class="vfhd"><span class="vfl">購買資訊</span><span class="vfs">無</span>${ic('chev', 'vfchev')}</button></div>
      <div class="card vfold ui-f"><button type="button" class="vfhd"><span class="vfl">收費</span><span class="vfs">1,200 元</span>${ic('chev', 'vfchev')}</button></div>
    ${note('收起來一列：名稱｜摘要｜⌄ · 打開後用 A 或 C 的列 · 前面要不要圖示' + TODO + '（看診沒有圖示、編輯品項有）')}

    ${sec('i', '05 輸入元件', '卡片只是外框，裡面的格子全 App 共用同一種。')}
    ${hd('日期＋清除')}<div class="card"><div class="frow arow"><span>有效期限</span><input type="date" value="2027-06-17"></div></div>
    ${note('清除放在格子右邊的小欄（v537）· 必填的日期不放清除、格子延伸到最右（v538，例如看診日期）· 自己一列才放星期幾（v574）' + DONE)}
    ${hd('加減格')}<div class="card ui-stepc"><div class="frow arow lcount">${'<span>數量</span>'}${stepHTML({ name: 'uiq', val: 2, unit: '包', label: '數量' })}</div></div>
    ${note('− N ＋ 單位，格子 148（按鈕 36 圓形）＋單位 72（v574 A）' + DONE)}
    ${hd('下拉選單')}<div class="card"><div class="frow arow"><span>類別</span><select><option>飼料</option></select></div></div>
    ${note('選項多、或放不下一行時用下拉（v492）' + DONE)}
    ${hd('分段切換（2–4 個選項）')}<div class="card ui-pad"><div class="seg segc"><button type="button" class="on">便便</button><button type="button">尿尿</button></div></div>
    ${note('選中＝深色底。和紀錄頁上方的分頁（底線）不一樣' + MANY(3) + TODO)}
    ${hd('多選標籤＋新增')}<div class="card ui-pad"><div class="tags"><button type="button" class="tagbtn on">幼貓飼料</button><button type="button" class="tagbtn">無穀</button><button type="button" class="tagbtn add">＋ 新增</button></div></div>
    ${note('新增＝藍色虛線框膠囊（v576 ⑤）' + DONE)}
    ${hd('可左右滑的建議')}<div class="card ui-pad"><div class="chips vreason">${['收據', '晶片登記', '疫苗證明', '健康證明', '保險理賠', '其他'].map(n => `<button type="button" class="chipbtn">${n}</button>`).join('')}</div></div>
    ${note('點了填進格子；放不下就左右滑')}
    ${hd('開關')}<div class="card"><div class="frow arow"><span>到期提醒</span><span class="ui-sw2"><label class="switch"><input type="checkbox" checked><span></span></label></span></div></div>
    ${note('只有開／關的設定一律用開關，不用「是／否」兩顆按鈕')}

    ${sec('b', '06 按鈕與位置', '同一種動作在全 App 放同一個位置。')}
    <div class="card ui-pad">${[['返回', '左上角'], ['編輯整份資料', '詳情頁右上角'], ['新增整筆紀錄', '右下角藍色膠囊 ①' + DONE], ['區塊標題右邊的新增', '淺藍小膠囊 ②' + DONE], ['清單裡的新增', '淺藍方形圖示＋藍字 ④' + DONE], ['卡片最下面一列的新增', 'D／E／F／G ③' + TODO], ['標籤裡的新增', '虛線框膠囊 ⑤' + DONE], ['清除（清掉格子內容）', '格子右邊小欄，藍字' + DONE], ['刪除一筆（多筆裡的一筆）', '那一筆的右上方，紅字' + DONE], ['取消｜儲存', '畫面最下面固定一列，左取消右儲存' + DONE], ['刪除整份資料', '頁面最下面、卡片外，灰底紅字' + DONE]]
      .map(([a, b]) => `<div class="ui-kv"><b>${a}</b><small>${b}</small></div>`).join('')}</div>
    <div class="ui-btns"><button type="button" class="btn primary">主要</button><button type="button" class="btn tint">次要</button><button type="button" class="btn">取消</button></div>
    <div class="sethd flact"><span>區塊標題</span><button type="button" class="flbtn">＋ 再加一批</button></div>
    <div class="olist"><button type="button" class="orow vradd addli"><span class="seti">${ic('plus')}</span><span><b>新增檢查報告</b></span></button></div>
    <button type="button" class="btn danger block delbtn">刪除這個品項</button>
    <div style="height:140px"></div>`;
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.9)}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px}
    #app.ui-on{padding-top:56px}
    .ui-top{padding:12px 4px 0}.ui-top b{display:block;font-size:18px;font-weight:500}.ui-top small{display:block;margin-top:6px;font-size:13px;color:var(--text-2);line-height:1.6}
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
    .ui-c .vfadd{margin:0 -16px;width:calc(100% + 32px)}`;
  document.head.append(st);
  const SECS = [['', '跳到…'], ['c', '01 色彩'], ['t', '02 字級與粗細'], ['s', '03 尺寸與間距'], ['k', '04 六種卡片'], ['i', '05 輸入元件'], ['b', '06 按鈕與位置']];
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvj" aria-label="跳到">${SECS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>`;
  document.body.append(bar);
  const draw = async () => {
    if (location.hash !== '#/settings/lab') { location.hash = '#/settings/lab'; await wait(900); }
    const app = document.getElementById('app'); const sb = app.querySelector('.savebar');
    app.innerHTML = body(); app.classList.add('ui-on'); if (sb) sb.remove();
    document.querySelector('#hdtitle, .hdtitle, header h1')?.replaceChildren(document.createTextNode('UI 元件總表'));
    app.querySelectorAll('.ui-f').forEach(f => f.querySelector('.vfhd').onclick = () => f.classList.toggle('open'));
  };
  bar.querySelector('#pvj').onchange = e => { const t = document.getElementById(e.target.value); if (t) t.scrollIntoView({ block: 'start' }); e.target.value = ''; };
  setTimeout(draw, 1200);
})();
