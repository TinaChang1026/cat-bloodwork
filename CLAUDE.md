# 貓咪血檢紀錄（cat-bloodwork）— 交接說明

給接手這個專案的 Claude Code（任何帳號）。先讀完這份再動手。

## 使用者偏好（必須遵守）

- **所有回覆、進度說明一律用繁體中文**。曾經因為用英文回覆被要求更正，請特別注意。
  - 2026/12/7 又犯一次（連續好幾則回覆都是英文，使用者問「你現在正在講英文還是中文」才發現）。原因：前後文摘要、程式碼、工具輸出大多是英文，寫回覆時被帶著走，而且沒有在送出前檢查。以後每一則回覆（包括很短的進度說明、等待中的狀態、工具呼叫之間的一句話）送出前都要確認是繁體中文；只有程式碼、檔名、指令本身可以是英文。
- **只做 Safari 網頁版（PWA，加入主畫面）**。忽略所有原生 iOS 相關內容（Swift、WidgetKit、Vision、PDFKit、App Store 上架…）。使用者貼來的建議若提到原生 iOS，直接略過，不必再解釋或比較。
- 使用者常貼別的 app 的截圖或一長段建議說「參考」：**只參考功能，要重新設計、簡化、優化**，不要照抄，也不要做得太複雜。
- 醫療相關內容要保守：只寫一般衛教、在家觀察重點與何時回診；**不建議自行補充品或用藥**（例如不要寫「貧血就餵雞肝／補鐵」）。數值判讀一律註明以報告參考範圍與獸醫判斷為準。
- **排版一律對齊（使用者 v380 指定的標準，「像 A 一樣」）**：同一張卡片裡的多列用固定欄寬的格線（例如「名稱｜148px｜28px」），按鈕組、輸入框、日期格子同寬且左右邊緣對齊，最右邊的小東西（單位、刪除、箭頭）放同一欄、上下對齊；所有格子同高（44px）、文字置中；隱藏的按鈕保留位置（visibility）不讓其他欄位跳動；新排版做預覽時也照這個標準。
- 刪除資料、改動上線流程等不可逆的事先問。
- **只改使用者選的那幾項（v580 檢討）**：使用者在預覽裡選「調整前」的項目一律不動（v578 把選了調整前的「本次看診」改成名稱｜格子，使用者：我有說這頁要改嗎）；同類畫面要不要一起改，先做預覽問，不要自己順手改（v579 把沒選的「開封下一個」面板也改成灰底，v580 改回）。使用者指出的文字問題（例如「為何是停止，應該是清除」）要直接改，不能只做預覽。
- **沒有使用者明確說「好／改／做」就不能改程式、不能推上線（2026/12/6 使用者強調，必須遵守）**：使用者問「有什麼好方法」「要不要」、還在看預覽或討論中的，一律只提出建議或做預覽頁，等使用者明確同意才動 app。自己提出的問題（例如「要不要也改成 Apple 橘」）使用者沒回答時，不可以自己決定先改，**每次回覆都要再問一次，直到使用者回答**。不能用「先改了，不喜歡再改回」的做法。
- **2026/12/7 使用者補充（從此以後都這樣）**：使用者已經叫改過（指出問題要求調整、選了版本、給了修改意見）的就直接改，不要再問「要套用就回改」；使用者沒叫改過的一律直接給預覽畫面（不要只用文字問要不要改）。不要一直問同樣的問題浪費使用者時間。文字：使用者指定「剩餘」的地方（提醒頁）寫剩餘、指定「剩下」的地方（開封）寫剩下，各自相關的畫面要統一。
- **預覽畫面做好就直接推上線（2026/12/9 使用者要求）**：只推預覽用的檔案（pv-*.js、demo.html／preview.html，App 不載入），不用等掃描；App 本身的改動照舊掃描 0 才上線。給使用者預覽網址前一定先確認已部署。
- 使用者的資料只存在使用者自己的手機（IndexedDB），改程式時**不能讓舊資料失效**：新增欄位要能容忍舊資料缺欄位。

## 上線與部署

- 網址：https://tinachang1026.github.io/cat-bloodwork/
- GitHub：`TinaChang1026/cat-bloodwork`（公開）。GitHub Pages 是靠推 `gh-pages` 分支自動開啟的。
- **使用者指示：使用者同意的改動做好後直接推上線**（只限使用者明確要求或同意的改動；測試通過後推 `main` 與 `gh-pages`，不用再問），推完回報改了什麼、怎麼測的、哪些還沒在真機驗證。上線後出錯就 `git revert` 再推（`CACHE` 版本號照樣加一）。
- **每次改版要兩個分支都推**：`git push origin main main:gh-pages`
- **每次改版要把 `sw.js` 的 `CACHE` 版本號加一**（例如 `catlab-v11` → `catlab-v12`），並把新增的 .js 檔加進 `ASSETS`，手機才會更新。使用者會看到「有新版本」提示，按更新後重新載入。
- 本機沒有 `gh` CLI；git 用 Windows 的 Git Credential Manager 登入。不要嘗試從 credential helper 取 token 呼叫 GitHub API（會被安全機制擋，也不應該這樣做）。
- commit 作者用 `-c user.name="cat-bloodwork" -c user.email="noreply@anthropic.com"`（2026/12/12 使用者同意照建議改：GitHub 顯示已驗證；不要再問）。已經推上去的舊 commit 不改寫。

## 架構

純 HTML／CSS／JavaScript，沒有建置工具、沒有框架。`index.html` 依序載入（順序重要，後面的檔案會用到前面的全域函式；v26 把原本的 app.js 拆成 db／items／core／views／reports／tabs／forms／settings／app 九個檔（v71 加 hospital.js，在 settings.js 之後），新增檔案要同時加進 `index.html` 與 `sw.js` 的 `ASSETS`）：

| 檔案 | 內容 |
|---|---|
| `icons.js` | **最先載入**。全 App 線條圖示 `IC`／`ic(name, cls)`（24×24、線寬 1.8）；資料表（`REPORT_KINDS`、`EVENT_TYPES`、`SUPPLY_CATS`、`MODES`、`PRESETS`、用品狀態）的 `icon` 存圖示名稱，畫面用 `icOf()` 轉 SVG；舊用品資料存的 Emoji 由 `EMOJI_IC` 對應。**不要再用 Emoji 當圖示**（alert／toast／行事曆標題等純文字也不加），新圖示照同樣風格加進 `IC`。 |
| `chart.js` | 自製 SVG 圖表：`drawChart`（單一數列、迷你圖）、`drawCompare`（多指標上下並排共用時間軸＋期間事件色帶） |
| `importer.js` | 自動辨識：照片預設用 PaddleOCR.js（`@paddleocr/paddleocr-js@0.4.2`，PP-OCRv6 small，失敗時退回 tiny 再退回 Tesseract，`ocrWithFallback`；模型從 paddle-model-ecology.bj.bcebos.com 下載，第一次約 70 MB，之後由 SW 快取離線可用；設定頁可切換引擎，kv `ocrEngine`）；照片文字用 `parseOcrText`（`parseRows` 依列「名稱→數值→範圍」解析、右邊上次結果欄忽略、中文名稱字典 `ZH_ITEMS`＋形近字修正，再用 `parseReport` 補沒看到的項目）；信心 < 0.9 的數值列入待核對；`findDate` 優先採檢／報告日期、排除生日；pdf.js 讀 PDF 文字層；Tesseract.js OCR（血檢用 `eng` psm 6，先做兩種強度的自適應黑白化各辨識一次再合併，找不到日期時再用中文辨識報告上方 40%；外送／PCR 用 `chi_tra+eng` psm 4＋擦表格線＋依座標重組列）；`parseReport`（別名表 ALIASES、挑「後面接單位或範圍」的數字、修正少小數點）；`parseExtras`（PCR 一列「項目…陰性／陽性」，病原關鍵字字典 PATHOGENS）；`parseColumnText`（iPhone「原況文字」貼上的文字：名稱、數值、範圍各一行或整欄分開，用三個佇列依序配對，遇到 ProCyte／Catalyst／換頁就重來；比值項目不吃範圍；本 app 沒有的項目也要佔位；散佈圖圖例要跳過、不能佔位） |
| `supplies.js` | 用品頁：「庫存」（類別合計 `catTotals`、補貨提醒 `lowBy`）與「定期照護」（`CARE_PRESETS`、完成面板 `openCareDone` 扣庫存）、狀態 `supplyStatus` |
| `weight.js` | 體重分頁、快速記錄面板（含體溫）、單位 kg／台斤（600 g）／g |
| `glossary.js` | 指標白話小百科 GLOSSARY、日常照護建議 CARE（`careOf`），點任何 `[data-gloss]` 開說明面板 |
| `log.js` | 日常紀錄：飲食、飲水、便便、尿尿、症狀、用藥的快速面板（`openLogSheet`）、時間軸頁 `#/log`，`[data-logedit]`／`[data-logadd]` 全域點擊 |
| `dropbox.js` | Dropbox 自動備份（OAuth PKCE，授權碼複製貼上）；`markDirty()` 在資料寫入後 15 秒自動備份 |
| `db.js` | IndexedDB：`tx`、`dbGet`／`dbAll`／`dbPut`…、刪除報告／貓咪 |
| `items.js` | `GROUPS`、`DEFAULT_ITEMS`、`getItems`、體重項目 |
| `core.js` | 共用小工具、判定（`qualOf`／`statusOf`／`flagOf`／`otherUnit`）、`loadCat`／`seriesOf`、附件顯示、路由 `route`／`goReplace`／`gotoReport` |
| `views.js` | 首頁、貓咪資料表單、貓咪頁、總覽、線條圖示 `ic`、捷徑設定、草稿提示 |
| `reports.js` | 報告分頁：列表（年份、搜尋、篩選）／報告詳情／歷次比較 |
| `tabs.js` | 圖表分頁、日曆分頁 |
| `forms.js` | 事件表單、報告表單（匯入、確認結果、待核對、草稿、單位檢查） |
| `settings.js` | 設定、手動備份匯出、匯入（`validateBackup` 先檢查） |
| `restore.js` | 比對還原（Dropbox 還原與匯入資料共用）：`openRestore`、`rsBuild`、`rsApply` |
| `dups.js` | 檢查重複（`#/dups`，設定頁「資料管理」）：用 core.js `dupReportWhy`／`dupEventWhy` 把重複的報告、紀錄、體重分組，勾選刪除 |
| `hospital.js` | 匯入醫院匯出的 PDF（`#/import`）：檢驗紀錄依日期拆成報告、門診病歷變成看診紀錄＋體重；直接讀 PDF 文字層，不用 OCR |
| `search.js` | 全 app 搜尋（v332，`#/search?q=&f=&c=&d=`）：只查這支手機的資料庫，附件只比對檔名。在 dups.js 之後、docs.js 之前載入 |
| `docs.js` | 文件（v344）：紀錄 → 文件 `#/rec?sec=docs`、新增／查看編輯 `#/doc/new?cat=`、`#/doc/:id`；存成報告 kind `doc`（附件在 photos），`loadCat` 的 ctx.reports 不含文件（另有 ctx.docs），`gotoReport` 遇到文件轉到 `#/doc/:id`。在 search.js 之後載入 |
| `brand.js` | App 圖示與名稱（v387）：第一次打開（沒有設定、手機上沒有貓咪資料）跳出「家裡是貓貓還是狗狗呢」選擇畫面 `openBrandSheet`，選圖示（貓貓／狗狗 `BRAND_ICONS`、自訂照片）與名稱（萌寵日記、貓咪日記、狗狗日記、自訂），存 localStorage `catlab-brand`（不備份）；`applyBrand` 改 title、apple-mobile-web-app-title、apple-touch-icon、manifest（data URL），並把選擇寫進網址 `?pet=&ic=&nm=`，主畫面 app 第一次打開時 `brandFromURL` 讀回來；app 裡顯示名稱用 `brandName()`。在 docs.js 之後、app.js 之前載入 |
| `nav.js` | 導覽（v86）：紀錄頁 `viewRecords`（`#/rec?sec=reports|visits|daily|charts|weight&cat=`，v150 起：全部紀錄（預設）、日常紀錄、醫療紀錄＝報告｜看診（v213 只列看診）；v546 醫療只有一個列表（v547 分頁名稱改成「看診」）：看診下面縮排列出這次的檢查報告，沒有看診的報告單獨一列，sec=reports 沒有 view 時也到這裡、分析＝血檢｜體重）、就醫列表 `viewVisits`、日曆頁 `viewCalendarPage`（`#/cal?cat=`）；上方貓咪頭像列 `catStripHTML`，目前的貓存 localStorage `catlab-cur`／`catlab-cur1`（`curCatOf`、`rememberCat`）。在 restore.js 之後載入 |
| `app.js` | 啟動：Service Worker 註冊與更新提示、`route()`（必須是最後載入的檔案） |
| `sw.js` | 快取優先、背景更新；辨識元件放獨立快取 `catlab-libs-v1`（改版不刪） |
| `style.css` | 依版本往下附加的樣式；深色模式用 CSS 變數 |

路由是 hash：`#/`、`#/cat/:id?tab=overview|reports|charts|weight|calendar`、`#/report/new?cat=&kind=&archive=1`、`#/report/:id/edit`、`#/event/new`、`#/event/:id`（詳情）、`#/log`、`#/supplies`、`#/supply/new?p=`、`#/settings`（次頁面 `/backup`、`/ranges`）。
路由是 hash：`#/`、`#/cat/:id?tab=overview|reports|charts|weight|calendar`、`#/report/new?cat=&kind=&archive=1`、`#/report/:id/edit`、`#/event/new`、`#/event/:id`（詳情）、`#/log`、`#/supplies`、`#/supply/new?p=`、`#/settings`、`#/import?cat=`（匯入醫院 PDF）、`#/dups`（檢查重複）。v86 起：`#/rec?sec=&cat=`（紀錄）、`#/cal?cat=`（日曆）；舊的 `#/cat/:id?tab=reports|charts|weight|calendar` 與 `#/log` 會轉到新網址（`catURL` 也已改成產生新網址），`#/cat/:id` 只剩總覽。

### IndexedDB（名稱 `catlab`，版本 4）

- `cats`（v540 起 birthday 可以只有年 `2023` 或年月 `2023-05`，另有選填 `birthdayEst` 預估；顯示與年齡一律用 core.js `bdTxt`／`catAge`／`bdPrec`，不要直接 fmtDate(c.birthday)）：`{ id, name, birthday, sex, breed, note, recheckMonths, photo(Blob), photoSrc(Blob), photoCrop{l,t,s}, chip }`：photo 是裁切後 512×512 的大頭照；photoSrc 是原始照片（壓縮到 1600 px）、photoCrop 是裁切位置（l、t＝左上角占原圖寬高的比例，s＝圓圈邊長占原圖短邊的比例），v56 起才有，舊資料沒有。
- `reports`（索引 catId）：`{ id, catId, kind('blood'|'urine'|'pcr'|'imaging'|'physio'（理學檢查）|'path'|'eye'|'dental'|'ortho'|'gene'|'other'，見 core.js `REPORT_KINDS`；`num: true` 的血液以數值項目為主；舊的 'special'、'heart'（v542 心臟檢驗併入）讀取時當成 blood，`isNumKind`；影像檢查選填 `imgType`（影像種類，v542）、舊資料可能有 `kicon`；其他／自訂選填 `kindName`), title, date, clinic, note, values{KEY: 原始字串}, ranges{KEY:[lo,hi]}, extras[{name,result,detail}] }`。舊資料沒有 kind 時視為血液檢查。
- `photos`（索引 reportId）：報告附件與紀錄的照片／影片 `{ id, reportId, kind('image'|'pdf'|'file'|'video'), name, blob, previews[] }`。**紀錄（events）的照片／影片也存在這裡，reportId 放紀錄的 id**（沒有升級資料庫）；影片的 previews[0] 是封面縮圖。刪紀錄要用 `deleteEvent`、存紀錄＋附件用 `saveEventMedia`（db.js），不要直接 `dbDel('events')`，否則照片會留在資料庫裡。
- `events`（索引 catId）：日曆／日常紀錄 `{ id, catId, type, date, time, title, value, tags[], dose, temp, note, isRange, endDate }`。疫苗／驅蟲（type `vaccine`）另有 `vaxItem`（`VAX_ITEMS` 的 key：fvrcp／rabies／dewormIn／dewormOut／dewormAll／other）與 `nextDate`；舊資料沒有這兩個欄位，視為不提醒。體重 = `type:'weight'`，value 單位 kg。看診（type `visit`）另有選填 `cost`（總共）、`billItems[{name, amount}]`（v544 收費明細，amount 可負）；收據照片是 photos 加 `role:'receipt'`，一般附件要過濾掉。
- 庫存合計（v583，使用者要求）：類別／品牌／標籤合計一律算這一組全部品項（不管各自的提醒方式），和類別標題「共 N 包」一致；提醒方式只決定要不要提醒與門檻。新增品項預設「依類別合計」、門檻 3（v584），這一類存過後帶入上次的設定。
- `supplies`：用品 `{ id, name, cat, mode('stock'|'cycle'|'record'), stock, lowAt, unit, cycleDays, lastDone, expiry, openedAt, openDays, … }`
- `kv`：`items`（使用者改過的參考範圍與自訂項目）、`weightUnit`、`dbx`（Dropbox 狀態）
- `trash`（v227，版本 4）：最近刪除 `{ id, kind(report|event|cat|supply), at, catId, data, photos[], extra{reports,events} }`，保留 30 天，不備份。刪除一律用 `deleteReport`／`deleteEvent`／`deleteCat`／`deleteSupply`（會先放進 trash，`{ purge: true }` 才直接永久刪）。

### 檢驗項目

`DEFAULT_ITEMS`（items.js）共 96 項（v614 加尿液分類：尿比重 `USG`、尿液 pH `UPH`，v615 使用者選 B：UPC 也放進尿液；`URINE_KEYS` 全是這幾項的報告自動判斷成尿液，尿液報告或有尿比重時 `pH` 由 items.js `urinePh` 搬到 `UPH`（有血氣項目就不搬）；v342 加 FPV、心絲蟲 HW；v611 加 %RETIC `RETICP`、BUN/CREA `BUNCREA`、Osm Calc `OSM`，以及其他儀器的 RDW-SD `RDWSD`、顆粒球 `GRA`/`GRAP`、中間細胞 `MID`/`MIDP`、間接膽紅素 `IBIL`、氧分壓 `PO2`、鹼基過剩 `BE`（可負數，輸入框用文字鍵盤）、血氧飽和度 `SO2`、纖維蛋白原 `FIB`、D-二聚體 `DDIMER`；舊報告放在其他項目的由 db.js `EX2KEY`＋normRep 自動搬回。報告樣板每一列都要對到欄位，不要再讓 CBC、生化、血氣、凝血的項目落到其他項目）、17 個分類（GROUPS）。key 是縮寫大寫，特殊的有 `NEUP`（NEU%）、`AG`（A/G）、`NAK`（Na/K）、`HCO3`、`LAC`、`PROBNP`、`RETHGB`（RETIC-HGB）、`CORT`、`TLI`、`FOL`。`qual: true` 為陰性／陽性；`snap: true` 可填數值或 Normal／Abnormal。下限上限為 null 的項目是刻意不給預設（各儀器差很多），以報告上的範圍為準。`getItems()` 會把使用者存過的設定合併成最新的分類與順序，只保留其改過的範圍。

`flagOf(raw, range)` 回傳 `H`／`L`／`P`（文字陽性、異常）／空字串。

## 寫程式時踩過的坑

- **表單欄位要用 `form.elements.namedItem('title')`**，不要用 `form.title`、`form.name`（會拿到表單自己的屬性）。
- 不要用正規表示式的 lookbehind `(?<=…)`，舊版 iOS Safari 不支援。
- 用 Python 腳本修改 JS 時，反斜線容易被吃掉（`\\s` 變 `s`）；改完一定 `node --check`，有正規表示式的地方用實際字串測一次。
- 面板（`.sheet-ov`）在換頁時會被 `route()` 自動關掉。
- 換頁到「可能和現在一樣」的網址時用 `goReplace(url)`，不要直接 `location.replace`：網址相同不會觸發 hashchange，畫面會卡在舊內容。
- `tx(stores, mode, fn, { quiet: true })` 不會觸發自動備份；Dropbox 狀態寫入必須用 quiet，否則會無限觸發。
- Dropbox：手機上沒有貓咪資料時**不上傳**（避免新手機用空資料蓋掉當天的備份）。
- OCR 解析（`parseReport`）：台灣 IDEXX 報告寫成「中文名 (縮寫) 數值 單位 範圍」，縮寫後面會接「)」，OCR 也常把「)」讀成「! | ]」；縮寫有時換到下一行（「43.7 fL」＋「(MCV)」）；比值項目「(BUN/CREA)」不能當成 CREA；一兩個字母的縮寫（K、IP）要有單位或範圍才採用。改規則後請用真實報告照片測（使用者提供過 IDEXX ProCyte／Catalyst 兩頁與 MVB PCR 報告），不要只用合成圖片。
- 實測 IDEXX 兩頁照片：約 30 項中 28 項正確；純中文名稱的列（紅血球、白血球）與部分小數點仍會漏讀，結果都標黃色請使用者核對。

## 測試方式

用 Python + Playwright（已安裝，`python -X utf8 -I`），`python -m http.server` 起本機伺服器，模擬 `iPhone 13` 跑完整流程並截圖檢查。**固定的全 app 檢查程式放在 `tools/`（v484 使用者同意，說明見 `tools/README.md`）**：align、col、scan475、bkall、bkflow、btnaudit、hints；只用示範資料、不含個資、App 不載入。一次性的測試腳本照舊放暫存資料夾，**不要放進專案**，跑完刪掉。Dropbox 用 `context.route` 模擬 API 測試。這個雲端環境連不到 cdn.jsdelivr.net，要實際跑 OCR 時：在暫存資料夾 `npm i tesseract.js@5.1.1 tesseract.js-core@5.1.1 @tesseract.js-data/eng @tesseract.js-data/chi_tra pdfjs-dist@4.10.38`，用 `context.route` 把 CDN 網址對應到 node_modules（並 `service_workers='block'`）。測試內容與結果要如實回報，尚未在真機驗證的要講清楚。


## 寫程式的規則（從版本紀錄整理，以最新的為準）

- 資料：把讀出來的 Blob 再寫回資料庫前一律先 `freshBlobs`（v65，iOS Safari 會弄壞照片）；讀參考範圍一律用 `rngOf`，不要直接讀 `r.ranges[k]`（v100）；新增欄位要容忍舊資料缺欄位，舊值的轉換放在 db.js `normEv`／`normRep`／`evTextFix`。
- 確認視窗一律用 `askConfirm(msg, { ok, cancel, danger })`，不要用 `confirm()`；刪除類（紅色動作）會自動只跳一次「最後確認」（v415）。
- 導向：儲存或刪除後一律用 `backTo(預設網址)`（v193）；取代網址一律用 `navReplace`／`goReplace`，不要直接 `location.replace`，`replaceState` 要傳 `history.state`（v322）。讀連結的 href 要容忍被暫時拿掉：`getAttribute('href') || dataset.lkh`（v214）。**返回（v482）**：按左上角返回／左邊緣滑動／表單取消時記 `window._goBack`，hashchange 把離開的那頁從 `_nav` 拿掉（App 被系統關掉後直接停在子頁面時，原本會在兩頁之間來回）；還沒畫出畫面就 `goReplace` 轉走的頁面（例如 `#/settings/home`）由 `_redirFrom` 認出、不留在 `_nav`。改到導覽要跑兩種檢查：每一頁直接打開後一直按返回，不能重複出現同一頁、最後要到沒有返回鍵的主頁；一般點擊流程返回要回到來的那一頁。可長按拖曳的項目不要用 `<a href>`（v91）。
- **觀看畫面（詳情頁、列表）沒填的欄位不要顯示「—」**（使用者說過兩次）：沒填的那一列直接不顯示；整段（例如備註）沒填時照 v400 只寫「無」。預覽也照這條做。**例外只有兩個**：體重頁上方的「比上次／近 30 天／近 90 天」算不出來時顯示「—」（2026/12/6）；設定 → 參考範圍的下限、上限輸入框沒填時顯示「—」（v472）。其他地方沒有值時寫「無」（v472：貓咪頁小卡、比對還原、辨識測試、平均單價），輸入框沒填就空白；新增時「次數」「購買數量」預設 1。
- 日期顯示一律用 `fmtDate`／`fmtMD`；只有「管理」頁（`#/supplies`、`#/supply/…`、完成與補貨面板）顯示 2026/12/04（`sDate`）。
- 按鈕：主要＝藍底 primary、次要＝淺藍 tint、取消＝灰、刪除＝灰底紅字放在頁面最下方卡片外（`.delbtn`）；表單底部「左：取消｜右：儲存」放進固定的 `.savebar`（v210）。設定類頁面改完按儲存才生效（v451 草稿 PD）；主選單右上角設定按鈕＝編輯模式（v463 `emDecorate`）；**v477 起底部選單是 貓咪｜紀錄｜庫存｜提醒｜日曆**（提醒＝`#/supplies?tab=care`，庫存／提醒沒有上方分頁切換），設定移到貓咪頁右上角（齒輪），貓咪頁的編輯模式改用清單下方「編輯資料」按鈕進入。
- **編輯模式（v531 後台式，使用者要求）**：不要再用藍色小字（「編輯」「管理」「編輯類別」）當編輯入口，也不要「進入編輯模式後再點一次藍字」。右上角按鈕（頁面 `formTune`、面板 `.sheettune`／`.fptune`）切換 `.optmode`，按鈕變實心藍底；可以改的項目加 `data-emi="key"`（編輯模式時自動有虛線框＋鉛筆角標），宿主元素（form／sheet）設 `_emEdit(key, 元素)`，core.js 全域點擊處理會直接呼叫；只在編輯模式出現的「＋ 新增」加 `data-emadd`（宿主要有 `emlinks` class）。面板切換編輯模式時標題和右上角按鈕都要留著。沒有可以改的項目就不要顯示右上角按鈕。
- **加減格中間的數字預設 0 或 1（v612，使用者說過很多次）**：除非空白比較合理才空白；用品提醒門檻空白時帶 3（v584）、定期事項天數空白時帶 1。新增或切換選項後出現的加減格也一樣。改完跑 `tools/step0.py`。
- **點文字輸入框（v614 A，使用者選定）**：core.js `kbFocus` 統一處理：格子所在的列捲到畫面上方（頁面在頂列下面、面板在固定標題下面，各留 12），下面補 `.kbpad` 空白讓最後幾格也能捲上去，建議清單 `.sugg` 高度剛好到鍵盤（`kbFit`）；固定在畫面上的輸入框不動，不想被移動的加 `kbskip`。新增文字輸入框或建議清單後跑 `tools/kb.py light|dark`（加 `W=320`）確認 TOTAL 0。報告數值列的項目名稱一行、太長用「…」（regress NAME1）。
- **卡片裡的提示小字要自己一列（v612）**：和「名稱｜控制項」列放在同一張卡片的說明（例如「請在上方「標籤」選一個或多個」）一律 64 高、上面分隔線、14 號灰字，不能浮在卡片底部；改完跑 `tools/regress.py`。
- **加減格一律 A（v574 使用者選定）：按鈕 36 圓形＋單位 72；格子寬度 v579 起跟著卡片最長的名稱走（`--cw`，見下面「名稱欄」那條），同一張卡片上下對齊**。**加減格一律「− N ＋ 單位」**（單位放在＋右邊、同一列、同一欄對齊，不放在數字下面；使用者說過不只一次，v475）。**固定在最下方的按鈕一律鎖定、不能被拉上去**：整頁用 `.savebar`（fixed）；面板的 `.cbar` 必須是面板（或面板裡 form）的最後一個元素，刪除按鈕放在按鈕列上面，不要放下面；面板下方不留 padding（v475 CSS）。新增面板或加減格後，用 Playwright 量「捲到最上面／最下面時按鈕列離畫面底部的距離要一樣（0）」和「−、數字、＋、單位的左右順序與同一列」。
- **排版檢查（v478 檢討，使用者第三次以上提醒「排版要全部檢查、全部對齊」）**：之前一直漏掉的原因：①只檢查自己改的那一頁、那一種狀態（例如只看數值列，沒看全部是陰性／陽性的分類；只看淺色）；②檢查方式只比「控制項彼此有沒有對齊」，沒有比「最右邊的東西有沒有貼齊這一列的右邊」，所以右邊空一格量不出來；③沒有每次改版都跑全 app 檢查，靠肉眼看截圖；④同樣的東西各頁分開寫，改一處漏別處。以後每次改到畫面都要：跑全 app 對齊掃描（30 多頁＋28 個面板、淺色＋深色、分類全部展開），規則是 同一種列 每列最右邊控制項的右邊緣一致、輸入框／下拉高度一致（44px）、左邊緣一致、輸入框／下拉右邊沒有東西時要貼齊這一列右邊（同卡片別列在那個位置有東西＝刻意保留的空欄除外）、選項按鈕群與滑桿整組當一個控制項、同一行並排的欄位不比；加上 v475 的面板按鈕列與加減格檢查；掃描結果 0 個才上線，有例外要逐一看截圖確認並寫進 CHANGELOG。掃描程式先用「改壞前的版本」跑一次，確認抓得到使用者回報的那個問題，才算有效。
  v480 又漏掉（編輯用品「開封日期」格子和「− 30 ＋」沒對齊）的原因：⑤掃描把「同一種列」定義成 class 完全一樣，日期列（frow daterow）和加減格列（frow）class 不同就沒有互相比；⑥「清除」沒顯示時直接消失，日期格子變寬。所以加了第二種檢查：**同一張卡片裡所有「名稱｜控制項」列（不分 class）的控制項欄左邊緣、整列最右邊的東西（含隱藏保留位置的清除、列尾單位）右邊緣都要一致**；清除、單位這類最右欄的小東西沒顯示時一律 `visibility: hidden` 保留位置。
- **格子不留空欄（v486，使用者要求）**：輸入框、下拉、年月日格子右邊沒有單位或按鈕時，一律延伸到這一列最右邊（和同卡片別列的單位、按鈕右邊對齊），不要為了「保留欄位」留空白；日期的「清除」放在日期格裡面右側。檢查用 `tools/fill.py`。**v494 起用品相關畫面改成 B（使用者選定）**：控制項欄 220px＝格子 148＋最右小欄 72，「清除」一律顯示在格子外面的最右小欄（和 包／天／元 同一欄），沒填或必填時按了沒反應；平均單價是框＋元。
- **每個日期格後面都要有「清除」（v537，使用者說過很多次）**：用品畫面照 v494 放最右小欄（庫存分批的有效期限也是，名稱｜148｜72）；其他頁面由 core.js `addDateClears`（MutationObserver 自動包 `.dcw`＋`.gclr`）統一補上，兩欄並排（`.grid2`）放不下時自動改一列一個；時間格的「清除／現在」同樣放格子後面。**v538 起必填日期（required）不要清除**（使用者：一定要填的日期旁邊不需要清除），日期格向右延伸到這一列最右邊、和同卡片其他格子對齊（core.js `addDateClears` 會把用品畫面自己畫的 .dclr／.xclr 拿掉、外層加 `nclr`）；新增一定要填的日期就加 `required`。例外只有篩選用的日期區間（drange）與提醒設定頁（自己畫「清除」，在最右小欄；v580「停止」改「清除」）。新增日期格不用自己加清除，但要跑 `tools/clr.py light all` 確認 0。v537 漏掉的原因：clr.py 只找 .frow 等列，分批的 .bln 被跳過，已改成任何日期格都檢查。
- **名稱欄跟著卡片最長的名稱走（v579，使用者：左邊沒幾個字，右邊格子要往左延伸，中間不要空一大格）**：core.js `fitCw` 每張卡片（或沒有卡片的面板）量「名稱｜格子｜最右小欄」列名稱的實際寬度，v580 起格子寬＝「固定 148」與「最長名稱＋16 後剩下的寬度」的平均（使用者：原本太鬆、v579 太擠），最小 148（CSS 變數 `--cw`，原本固定 148；最右小欄照舊 72）。CSS 寫格子欄寬一律用 `var(--cw, 148px)`、整個控制項欄用 `calc(var(--cw, 148px) + 72px)`，不要再寫死 148／220。同一張卡片上下對齊，不同卡片的格子起點可以不同。
- **面板一律「灰底＋白色卡片」（v579，pv=fix 1–3）**：面板加 class `shgray`，列放進 `<div class="card shcard">`。**卡片最下面的新增一律 G（v581）**：`foldAddHTML(文字, id)`（core.js，淺藍底整條按鈕 44＋上下 10、上面灰帶，class `cdadd`），疾病史、收費、其他項目、庫存分批、開封效期都是；區塊標題右邊不再放新增。多筆資料每筆最上面「第 N 筆（批、包）｜刪除」小標題列。
- **「名稱｜格子｜最右小欄」全 app 一律 A（v570，使用者選定；v579 名稱欄改成跟著最長名稱走，見上一條）**：名稱用剩下的寬度（一行，太長用「…」），控制項欄固定 220＝格子 148＋最右小欄 72（單位、清除、元），後面沒東西的控制項延伸到 220；新增這種列加 class `arow`（style.css v570 共用規則）。例外：D1 一筆一筆的項目（`rentHTML`：疾病史、收費明細、其他項目）照使用者選的 D1 預覽（名稱 44｜格子撐滿｜52）。
- **星期幾：日期格寬度超過畫面一半就放（v591，使用者：格子長度超過畫面一半的日期都加上星期幾）**：超過一半的一定要放（放不下就縮留白、字距、字級，不能拿掉）；不到一半的（日期｜時間並排、用品 148 格）一律不放。判斷在 core.js `dfWide`。改到日期格要跑 `tools/wk.py`（空的日期會先填值再查）確認 BAD 0。舊規則（v574 自己一列才放）量過全 app 37 個日期格，改成寬度後只有新增文件的日期多了星期幾。
- **列高一律 64（v577，使用者：同樣是 − N ＋，為什麼列高差這麼多）**：有分隔線的「名稱｜控制項」列（控制項 44：輸入框、下拉、日期、加減格）一律格子 44＋上下 10＝64，同一張卡片裡沒有控制項的列（合計、刪除）也一樣高。改到列要跑 `tools/rowh.py` 確認 TOTAL 0。
- **卡片間距一律（v577，使用者：卡片之間的空間每一個都不一樣）**：卡片 → 卡片 12、卡片 → 區塊標題 22、區塊標題 → 卡片 8；區塊標題（.sethd、.flabel）字級 14。新增卡片或區塊標題後跑 `tools/gap.py` 確認 TOTAL 0。
- **「新增」按鈕（v576 使用者選定，v581 ③④ 改成 G）**：①整頁的主要新增＝右下角藍色膠囊 `.fab`（不變）；②區塊標題右邊＝淺藍小膠囊（`.sethd .flbtn`，高 32）；③卡片最下面一列＝G 淺藍底整條按鈕（高 44、圓角 10，「＋ 文字」置中）：卡片裡的用 `foldAddHTML(文字, id)`（列 64＋上面灰帶），卡片外或表單裡獨立的用 `gAddBtn(文字, attrs)`；④清單裡的一列＝同樣的 G：`<button class="setrow gadd" id>${gAddInner(文字)}</button>`（列 64）；⑤選項標籤裡的新增＝藍色虛線框膠囊（`.tagbtn.add`／`.chipbtn.addchip`／`.emnew`）。新增這幾種按鈕一律用 core.js 的 `gAddInner`／`gAddBtn`／`foldAddHTML`，不要再自己發明樣式（不要再用淺藍方形圖示＋藍字、`btn tint` 加「＋」、`linkbtn`）。
- **分段切換一律灰底白滑塊（v581，使用者選 pv=seg X）**：一次選一個的一排按鈕（2–5 個）用 `<div class="seg segc">` 包 `<button>` 或 `<a>`（core.js `seg()` 也是），高 44；只有紀錄頁最上面的主分頁（`.mtabs`，大字＋底線）例外。不要再用藍字底線的小分段。
- **格子裡的文字對齊（v582，使用者選 pv=align C）**：只有一個值的格子置中（日期、時間、下拉、數字 inputmode=decimal／numeric、金額）；要打句子的格子靠左（名稱、備註、說明、搜尋）。style.css v582 的全域規則已處理，新增格子不用自己寫 text-align；報告數值列（.irow、#erows）例外：v585 起新增／編輯報告的數值列是 B（數值格延伸到最右邊、單位灰色小字放在格子裡右側、數字靠右）。日期｜時間並排：日期 0.9 倍（v581，使用者確認）。
- **白色區塊一律細框（v586–v587，使用者：都加細框）**：直接放在灰底上的白色區塊（卡片、白色按鈕、清單）一律 `1px solid var(--line)`、圓角 14；卡片裡面的不另外加。新增這種區塊後跑 `tools/border.py`（淺色＋深色）確認 TOTAL 0。
- **列表的說明小字一律一行（v571，使用者要求）**：設定列、清單列的標題與說明小字太長用「…」，不能換行（換行會影響排版）；`.settx` 已統一，新增列表列照這個做。
- **標題＋貓咪標籤／「共用」只能一行（v488，使用者說過不只一次）**：一律包在 `.vttl`（`<div class="vttl"><b>標題</b><span class="ctag">…</span></div>`），標題太長用「…」，標籤不能掉到下一行；新增這種列一定要用 `.vttl`，改完跑 `tools/tline.py`（會先把名稱改很長再掃）。
- **面板排版不能只看「示範資料少」的樣子（v492 檢討，使用者說「剛剛才叫你調整過類似頁面，又犯同樣的錯」）**：換砂完成面板在使用者手機上類別選項換到第二行只剩「日用品」、用品名稱擠成兩三行，但示範資料類別少、名稱短，掃描都沒抓到；而且前一次只修了使用者指出的那一格，沒有把「同樣性質的面板」一起換成一致的排版。以後：①單選的選項（類別、貓咪、間隔）放不下一行就用下拉選單，不要用會換行的選項按鈕；②面板一律「名稱｜控制項」列（名稱欄固定寬、控制項延伸到右邊），有加減格的列名稱只能一行（太長用下拉或「…」）；③檢查一律先把示範資料改成使用者手機上的量（每個類別都有庫存、名稱很長）再掃，跑 `tools/wrap.py`；④使用者指出一個地方，要把全 app 同類的畫面一起列出來檢查。`tools/wrap.py` 目前列出的舊畫面（報告類型、看診類型、便便性狀等多選標籤、定期事項天數）是既有設計，要不要改等使用者決定。
- **加減格和日期格上下要對齊（v492 檢討，補貨面板「− 1 ＋ 包」和「有效期限」格子左右對不齊）**：v486 把日期格延伸到最右邊、清除放進格子裡時，只看了日期格自己，沒有和同一張卡片的「− N ＋ 單位」列比，結果單位欄（包）的右邊和日期格的右邊不一樣。原因：fill.py 只檢查「右邊沒東西要延伸」，col.py 的同卡片比對又把加減格當成一整組，沒有比「單位」和「日期格右邊」。以後：同一張卡片裡有加減格（單位在最右欄）和日期格時，兩種列的左邊緣、右邊緣、最右小欄都要一起比；改任何一種列的寬度，都要把同卡片的其他種列一起量（Playwright 印出每列控制項的左右邊緣與最右小欄位置）；排版選項先做預覽（pv=row）給使用者選，選定後再把規則寫進這裡與 tools。
- **對齊要比「文字位置」，不能只比按鈕外框（v517 檢討）**：v516 開封清單的「刪除」和「清除」按鈕外框一樣，但清除有左邊 8px 內距，文字差 4px；「剩下 N 天」放在標題列右邊，沒和下面的年月日格子對齊，使用者說了兩次「調整排版」才改對。以後同一欄的文字（清除／刪除／單位、和格子對齊的說明文字）用 Range 量文字中心，`tools/clr.py` 已加這項。使用者說「調整排版」沒講細節時，先把同卡片每一列的每個東西（標題、狀態文字、按鈕）都放進既有的欄位（名稱欄｜格子欄｜最右小欄）。
- 字型：粗字 `font-weight: 500`、一般字 400；字級盡量用 11／12／13／14／15／16／18；不要把 "PingFang TC" 排在 -apple-system 前面（v207）。深色樣式寫在 `@media (prefers-color-scheme: dark)` 裡（v196 外觀切換會改寫它）。
- 圖示換新圖一律換新檔名，不要覆蓋同名檔案（v132）。不要用 Emoji 當圖示（App 圖示與名稱畫面的寵物類型是使用者指定的例外）。
- **所有「處理中」一律顯示進度（v481，使用者要求）**：不能只寫「…中…」文字。用 core.js 共用的 `setProgress(元素, 訊息, 進度)`（旋轉圓圈＋文字＋長條；訊息有「i / n」＝正在做第 i 個、或百分比就畫實際進度，沒有就是流動條）、寫在畫面 HTML 裡的用 `progInner(訊息)`、按鈕上用 `btnBusy(按鈕, 訊息)`、沒有固定位置的用 `progToast(訊息)`（不會自動消失，`progToast('')` 收起）。新增會跑一段時間的流程一律照這個做。
- **左滑刪除（v550）**：列表的列（lrowHTML）加 `data: 'data-sdel="e:id"'`（紀錄）或 `"r:id"`（報告）就會自動有左滑刪除（core.js，刪除看診會跳 `openVisitDel` 勾選面板）；表單裡自己畫的列用 `<div class="rswipe lswp"><div class="sdrow">…</div>${sdelBtnHTML()}</div>`，按刪除時外框收到 `sdel` 事件。不要用 `.sdw`（用品日期元件的 class）。
- 會寫很多資料、不能被打斷的流程用 `withTask` 包起來（v217）；值得記的失敗呼叫 `logIssue`（v225）；需要歷史清單的文字欄位加 `data-hist` 並在 `histVals` 加來源（v346）。
- `APP_VER`（core.js）每次改版和 sw.js 的 `CACHE` 一起改。
- 個資：使用者的報告照片、醫院 PDF、備份檔、證明照片只放暫存資料夾，絕不能放進專案或上傳；Dropbox App secret 絕不能放進專案；參考圖只用來描線或產生圖示，不存進專案。

- **紀錄頁上方固定（v617，使用者選 A）**：貓咪頭像＋主分頁包在 `.recstk`（sticky，在頂列下面，高度用 `--tbh`），手機橫放時不固定。日曆頁不固定（使用者決定不改）。
- **異常的持續時間（v620，使用者選 E）**：快選＋格子，標題右邊「用起訖時間算」切換；起訖用日期＋時｜分｜秒 可以打字的格子，預設帶入紀錄的日期、時間；起訖存 `durFrom`、`durTo`（`2026-12-22T23:56:10`，選填），`dur` 照舊存算好的文字。癲癇、抽搐、顫抖預設不顯示「天」。

## 上線前檢查清單（2026/12/10 使用者同意：每次改版都做）

工具說明見 `tools/README.md`。結果有一項不是 0 就不上線；有例外要逐一看截圖確認並寫進 CHANGELOG。

**每次改版都做**
1. `node tools/static.js`：三份檔案清單一致、沒有重複的全域名稱、沒有未定義的 CSS 變數（TOTAL 0）。
2. 全 App 掃描（對齊、欄寬、清除、換行、列高、間距、細框、星期幾、閃畫面），淺色＋深色，全部 0。
3. **320 寬也跑一次**：同一套掃描加環境變數 `W=320`。
4. **一再重複的錯誤（v612）**：`python3 tools/kb.py light|dark`（v614 點輸入框的位置與清單）、`python3 tools/step0.py`（加減格中間不能空白）、`python3 tools/regress.py`（卡片裡沒有自己一列的小字、觀看畫面的「—」、Emoji、內建項目落到其他項目、項目資料一致、自動判斷報告類型 18 種情境），淺色＋深色、390＋320，TOTAL 0。使用者回報新的「又出現」的錯誤時，先把它加進 regress.py，用改之前的版本確認抓得到。
   **流程檢查（v617，使用者同意每次改版都跑）**：`python3 tools/flow.py`（加 `dark`、`W=320`）：每一種新增、匯入、儲存、刪除做完以後停在哪一頁、看不看得到剛存的東西、返回不會回到剛剛的表單。新增會存資料的功能時要加一條流程。
   **模擬使用者找到的錯誤（v621）**：`python3 tools/ux.py`（加 `dark`、`W=320`），TOTAL 0。
   **離開先問（v624）**：`python3 tools/leave.py`（加 `dark`、`W=320`；後面加 1、2、3 可以分三份同時跑），TOTAL 0。新增整頁表單時加進 FORMS。
   **iPhone 跳鍵盤（v623，使用者：點輸入框畫面瘋狂跳，上線前沒抓到）**：`python3 tools/kbios.py`（加 `dark`、`W=320`），TOTAL 0。電腦瀏覽器沒有鍵盤，kb.py 測不到，所以用假的 visualViewport 模擬系統自己移動畫面。**點輸入框時只能由 core.js `kbFocus` 捲動，一次最多兩下；不可以在 visualViewport 的 scroll／resize 事件裡直接捲動，也不要在別的地方另外寫捲動。**
5. `python3 tools/data.py`：被改過的備份檔還原（資安）、Dropbox（新手機、同時兩個備份、壞附件、沒有貓咪不上傳）、連按兩次儲存只存一筆、很長的名稱、空白資料、3000 筆資料（TOTAL 0）。
6. 改到的功能用示範資料跑一次完整流程。
7. 整理程式（不該改變畫面）時：先 `tools/shots.py base` 存基準，改完 `tools/shots.py cmp`，DIFF 0 才算畫面沒變；有差異要逐張看、確認是刻意的才可以。
8. 版本號（sw.js `CACHE`、core.js `APP_VER`）、CHANGELOG。

**只有真機才能確認（每次回報都要列出來）**：鍵盤跳出時格子有沒有被擋、下拉選單文字置中、Dropbox 還原、照片辨識速度與準確度、從主畫面打開與更新版本。

## 程式整理（2026/12/10 使用者同意照方案進行，由低風險到高風險，每一步掃描 0 才上線）

0. 安全網（tools/static.js、shots.py、data.py、W=320）→ 1. 設計變數（淺色、深色各一份；補上未定義的變數；尺寸變數）→ 2. 樣式分層 → 3. 元件一個一個搬（同時刪掉沒用到的樣式）→ 4. 程式分層（先純搬移、共用 openSheet）→ 5. 拆大函式。不改成 ES 模組、不一次重寫。整理時畫面必須不變（shots.py DIFF 0），要改變外觀的一律先做預覽給使用者選。

## 版本紀錄

完整的版本紀錄在 `CHANGELOG.md`（v1 起）。**每次改版把新的一條「→ vN …」加在 CHANGELOG.md 最後面**（寫改了什麼、為什麼、怎麼測的、哪些還沒在真機確認），不要再寫進這份檔案。

## 目前待辦／已知限制

- 設計重新規劃（v86 起，使用者選定）：①導覽五個選單（v86 完成）→ 按鈕規則統一（v87 完成）→ ②就醫精簡版（費用、下次回診、同一天的報告）→ ③日曆所有貓咪一起看、提醒、匯入 iPhone 日曆。
- 使用者同意的後續順序（v68 起）：用品（v68 完成）→ 貓咪總覽（v71 完成）→ 設定頁（v75 完成分組清單與上次備份時間）→ 比對還原（v76 完成，v79 改成整頁流程）。之後還有：體重頁加變化百分比與近 30／90 天變化量；日常紀錄自動帶入上次選的貓咪；CLAUDE.md 版本紀錄移到 CHANGELOG.md；style.css 慢慢清理重複樣式。

- Dropbox：使用者已在 iPhone 實際連結並備份成功（2026/12/4）。還原尚未在真機測。
- 照片 OCR 準確度有限，結果都標黃色請使用者核對；外送報告的日期格常讀不到，會提醒確認日期。
- 網頁版做不到：桌面小工具、背景自動備份、直接寫入 iCloud Drive。
