# 貓咪血檢紀錄（cat-bloodwork）— 交接說明

給接手這個專案的 Claude Code（任何帳號）。先讀完這份再動手。

## 使用者偏好（必須遵守）

- **所有回覆、進度說明一律用繁體中文**。曾經因為用英文回覆被要求更正，請特別注意。
- **只做 Safari 網頁版（PWA，加入主畫面）**。忽略所有原生 iOS 相關內容（Swift、WidgetKit、Vision、PDFKit、App Store 上架…）。使用者貼來的建議若提到原生 iOS，直接略過，不必再解釋或比較。
- 使用者常貼別的 app 的截圖或一長段建議說「參考」：**只參考功能，要重新設計、簡化、優化**，不要照抄，也不要做得太複雜。
- 醫療相關內容要保守：只寫一般衛教、在家觀察重點與何時回診；**不建議自行補充品或用藥**（例如不要寫「貧血就餵雞肝／補鐵」）。數值判讀一律註明以報告參考範圍與獸醫判斷為準。
- 刪除資料、改動上線流程等不可逆的事先問。
- 使用者的資料只存在使用者自己的手機（IndexedDB），改程式時**不能讓舊資料失效**：新增欄位要能容忍舊資料缺欄位。

## 上線與部署

- 網址：https://tinachang1026.github.io/cat-bloodwork/
- GitHub：`TinaChang1026/cat-bloodwork`（公開）。GitHub Pages 是靠推 `gh-pages` 分支自動開啟的。
- **使用者指示：每次有改動都直接推上線**（測試通過後推 `main` 與 `gh-pages`，不用再問），推完回報改了什麼、怎麼測的、哪些還沒在真機驗證。上線後出錯就 `git revert` 再推（`CACHE` 版本號照樣加一）。
- **每次改版要兩個分支都推**：`git push origin main main:gh-pages`
- **每次改版要把 `sw.js` 的 `CACHE` 版本號加一**（例如 `catlab-v11` → `catlab-v12`），並把新增的 .js 檔加進 `ASSETS`，手機才會更新。使用者會看到「有新版本」提示，按更新後重新載入。
- 本機沒有 `gh` CLI；git 用 Windows 的 Git Credential Manager 登入。不要嘗試從 credential helper 取 token 呼叫 GitHub API（會被安全機制擋，也不應該這樣做）。
- commit 作者用 `-c user.name="cat-bloodwork" -c user.email="noreply@example.com"`。

## 架構

純 HTML／CSS／JavaScript，沒有建置工具、沒有框架。`index.html` 依序載入（順序重要，後面的檔案會用到前面的全域函式；v26 把原本的 app.js 拆成 db／items／core／views／reports／tabs／forms／settings／app 九個檔，新增檔案要同時加進 `index.html` 與 `sw.js` 的 `ASSETS`）：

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
| `app.js` | 啟動：Service Worker 註冊與更新提示、`route()`（必須是最後載入的檔案） |
| `sw.js` | 快取優先、背景更新；辨識元件放獨立快取 `catlab-libs-v1`（改版不刪） |
| `style.css` | 依版本往下附加的樣式；深色模式用 CSS 變數 |

路由是 hash：`#/`、`#/cat/:id?tab=overview|reports|charts|weight|calendar`、`#/report/new?cat=&kind=&archive=1`、`#/report/:id/edit`、`#/event/new`、`#/log`、`#/supplies`、`#/supply/new?p=`、`#/settings`（次頁面 `/backup`、`/ranges`）。

### IndexedDB（名稱 `catlab`，版本 3）

- `cats`：`{ id, name, birthday, sex, breed, note, recheckMonths, photo(Blob), photoSrc(Blob), photoCrop{l,t,s}, chip }`：photo 是裁切後 512×512 的大頭照；photoSrc 是原始照片（壓縮到 1600 px）、photoCrop 是裁切位置（l、t＝左上角占原圖寬高的比例，s＝圓圈邊長占原圖短邊的比例），v56 起才有，舊資料沒有。
- `reports`（索引 catId）：`{ id, catId, kind('blood'|'heart'|'special'|'pcr'|'gene'|'urine'|'imaging'|'physio'|'other'，見 core.js `REPORT_KINDS`；`num: true` 的血液／心臟／特殊檢驗以數值項目為主，`isNumKind`), title, date, clinic, note, values{KEY: 原始字串}, ranges{KEY:[lo,hi]}, extras[{name,result,detail}] }`。舊資料沒有 kind 時視為血液檢查。
- `photos`（索引 reportId）：報告附件與紀錄的照片／影片 `{ id, reportId, kind('image'|'pdf'|'file'|'video'), name, blob, previews[] }`。**紀錄（events）的照片／影片也存在這裡，reportId 放紀錄的 id**（沒有升級資料庫）；影片的 previews[0] 是封面縮圖。刪紀錄要用 `deleteEvent`、存紀錄＋附件用 `saveEventMedia`（db.js），不要直接 `dbDel('events')`，否則照片會留在資料庫裡。
- `events`（索引 catId）：日曆／日常紀錄 `{ id, catId, type, date, time, title, value, tags[], dose, temp, note, isRange, endDate }`。疫苗／驅蟲（type `vaccine`）另有 `vaxItem`（`VAX_ITEMS` 的 key：fvrcp／rabies／dewormIn／dewormOut／dewormAll／other）與 `nextDate`；舊資料沒有這兩個欄位，視為不提醒。體重 = `type:'weight'`，value 單位 kg。
- `supplies`：用品 `{ id, name, cat, mode('stock'|'cycle'|'record'), stock, lowAt, unit, cycleDays, lastDone, expiry, openedAt, openDays, … }`
- `kv`：`items`（使用者改過的參考範圍與自訂項目）、`weightUnit`、`dbx`（Dropbox 狀態）

### 檢驗項目

`DEFAULT_ITEMS`（items.js）共 77 項、16 個分類（GROUPS）。key 是縮寫大寫，特殊的有 `NEUP`（NEU%）、`AG`（A/G）、`NAK`（Na/K）、`HCO3`、`LAC`、`PROBNP`、`RETHGB`（RETIC-HGB）、`CORT`、`TLI`、`FOL`。`qual: true` 為陰性／陽性；`snap: true` 可填數值或 Normal／Abnormal。下限上限為 null 的項目是刻意不給預設（各儀器差很多），以報告上的範圍為準。`getItems()` 會把使用者存過的設定合併成最新的分類與順序，只保留其改過的範圍。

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

用 Python + Playwright（已安裝，`python -X utf8 -I`），`python -m http.server` 起本機伺服器，模擬 `iPhone 13` 跑完整流程並截圖檢查。測試腳本放在暫存資料夾，**不要放進專案**，跑完刪掉。Dropbox 用 `context.route` 模擬 API 測試。這個雲端環境連不到 cdn.jsdelivr.net，要實際跑 OCR 時：在暫存資料夾 `npm i tesseract.js@5.1.1 tesseract.js-core@5.1.1 @tesseract.js-data/eng @tesseract.js-data/chi_tra pdfjs-dist@4.10.38`，用 `context.route` 把 CDN 網址對應到 node_modules（並 `service_workers='block'`）。測試內容與結果要如實回報，尚未在真機驗證的要講清楚。

## 版本紀錄

v1 基本血檢紀錄 → v2 日曆、自動辨識、多種顯示 → v3 多貓大頭照、用品 → v4 體重分頁 → v5 用品常用品項與三種提醒 → v6 對照圖、小百科、行事曆匯出 → v7 擴充 67 項、定性結果 → v8 報告類型、其他項目、PCR 中文 OCR、只留存檔案 → v9 報告卡片頁、日常紀錄時間軸 → v10 Dropbox 自動備份 → v11 新版本提示、辨識元件離線快取、匯出降低記憶體 → v12 血檢照片辨識改善（自適應黑白化、括號縮寫、換行、日期） → v13 新增「貼上報告文字」（iPhone 原況文字，實測 IDEXX 兩頁 40 項全對，最推薦的輸入方式） → v14 修正貼上文字錯位：第 2 頁散佈圖圖例（「嗜中性球 (NEU) ■ 淋巴球 (LYM)」）被當成項目佔位置，導致後面全部錯 3 格；新增 `isLegendLine` 跳過圖例、`suspectParsed` 錯位保險（範圍和內建範圍數量級差太多、或數值離範圍十倍以上就標紅框提醒，貼上時改用同一行讀到的結果）；預設範圍對齊 IDEXX（NEU 2.30、GLU 74、RDW 15–27、MPV 11.4–21.6、TRIG 10–114）；新增別名 GLO／GLB、UREA、RDWC、V-LIP；新增 10 項：RETIC-HGB、PCT、PDW、DBIL、TSH、Cortisol、AGP，以及新分類「腸胃吸收」的 fTLI、B12、Folate（範圍除 IDEXX 報告上有的 RETIC-HGB、PCT 外都不給預設）。其他少見項目（蛋白電泳、凝血進階、藥物濃度等）不加欄位，請用「其他項目」。 → v15 報告「清單」可直接改日期、編輯、刪除；多頁報告：相簿一次選多張合併辨識（顯示第幾張）、辨識完可「再拍下一頁／從相簿加一頁」、貼上文字可一頁一頁貼並累計。 → v16 報告分頁改成「報告列表／單份內容／歷次比較」（預設列表）；拿掉列表上方的「外送／PCR」「只上傳檔案」按鈕與列表卡片的日期／編輯／刪除列（使用者覺得難懂、怪），改成按「＋新增報告」先選類型（院內血液檢查／外送檢驗・PCR・快篩／只存檔案留底）。編輯、刪除在單份內容頁最下方。 → v17 修正刪除報告後畫面卡住（刪完導向的網址和原本一樣，hashchange 不觸發）：新增 `goReplace(url)`，刪除後回到報告列表。 → v18 儲存報告時檢查重複：同一隻貓同一天、有 3 項以上且 8 成相同數值 → 警告「好像已經存過了」；同一天同類型 → 提醒可能是同一份的另一頁，建議到原本那份編輯補上。都可以選擇仍要儲存。 → v19 iPhone 捷徑辨識：報告表單的貼上區加「①選照片」（`shortcuts://run-shortcut?name=貓咪報告辨識`，名稱在 `SHORTCUT_NAME`）與「②貼上並辨識」（讀剪貼簿後直接辨識），附建立捷徑步驟（選取照片→重複每一個→從影像擷取文字→合併文字→拷貝到剪貼板）。主畫面網頁 app 收不到捷徑直接送來的資料（捷徑只能開 Safari，資料庫不同），所以要回到 app 按②。（v21 已用真實捷徑輸出驗證。） → v20 按②後顯示「已填入 N 項」提示並捲到結果；剪貼簿和上次相同時提醒「已經辨識過了」（使用者以為沒反應、重複按了好幾次）。捷徑無法自動跳回主畫面 app（只能開 Safari），用左上角「◀ 返回」。 → v21 依使用者提供的「捷徑擷取文字」真實輸出修正（原本只對 7/42）：一行兩組範圍（「6.54 - 12.20 30.3 - 52.3」）、比值缺右括號（「(BUN/CREA」）、行尾「（96」＝「(%」；整列「中文名 數值 範圍」＋下一行「(縮寫)」直接配對不進佇列（`orphan`）。實測捷徑兩頁 42/42、單頁 23/23 與 19/19 全對。 → v23 依 2026/6/3 報告的捷徑輸出修正（原本 6/23）：單獨一行日期（「2026/5/19」）之後是右邊的「上次結果」欄，到下一區段前全部略過；略過電話列；範圍小數點讀成空白（「28 1 - 35.8」）會合併；新增 `repairDecimals`（importer.js）：整數範圍比內建範圍大 10／100 倍就除回去（「98-162」→9.8–16.2）、範圍有小數的項目數值超過上限 3 倍就補小數點（「680」→6.80）、「06」→0.6、白血球分類百分比總和超過 105 就找一項除以 10 讓總和接近 100（「78%」→7.8）；單位讀成亂碼的短行也當數值（「161亿」）。補過的項目標紅框並列出請使用者核對。實測 6/3 報告 23/23、舊報告 42/42。 → v24 新增報告頁重新設計：拿掉先選類型的面板（＋新增報告直接進表單，類型用頂端的標籤切換；`?kind=`、`?archive=1` 仍可用）；表單分兩步「匯入」（#step1）→「確認結果」（#step2），只是切換顯示，不會清掉已填資料；匯入有三個互斥展開區：捷徑辨識（預設展開，選擇照片／匯入結果，教學移到「捷徑設定」面板 `openShortcutHelp`）、OCR 自動辨識（拍照／相簿／檔案，`.pick[data-auto=1]`）、其他匯入方式（貼上文字、只存檔案 `data-auto=0`、手動輸入）；辨識完自動切到確認結果並勾「只顯示已填的項目」；編輯報告直接開確認結果。線條圖示 `ic(name)`（SF Symbols 風格 SVG）。 → v25 依使用者貼的檢討建議：
  - 判定：`qualOf`（先弱陽性／疑似，再否定詞 Not Detected／Non Reactive／非陽性，最後陽性）、`statusOf` 回傳 H／L／P／Q（疑似）／N（正常）／X（無參考範圍）／U（未判定）；`flagOf` 只回傳需要注意的 H／L／P／Q，所以舊的 truthy 判斷照常用；顯示文字用 `statusTxt`，沒有範圍不再顯示「正常」。報告徽章 `reportSummary`（異常／全部正常／均為陰性／未見異常・n 項未判定／僅存檔）。「<0.1」「>1000」用 `cmpOf` 判斷為檢測界限值（圖表空心點）。
  - 修正：歷次比較日期與總覽最近血檢改用 `#/report/:id`（原本 index 遇到僅存檔報告會錯位）；`addMonths` 月底不溢位；快篩常見項目不預設陰性。
  - 新增報告：類型改下拉選單；匯入方式分段「捷徑｜OCR｜僅存檔」＋收合的「其他方式」（貼上文字、手動輸入）；確認結果頁有摘要（辨識項目／待核對／附件）與待核對清單（`review` Map：conflict 不同次匯入數值不同不覆蓋、sug 小數點建議不自動改要按「套用建議」、suspect、check）；藍色＝自動填入、黃色＝待核對；辨識中鎖住儲存、防重複送出；沒讀到日期要確認。貼上文字的解析入口 `parseReportText`、小數點建議 `suggestDecimals`（importer.js）。
  - 草稿：新增報告時自動存在 kv `draft`（quiet，不觸發 Dropbox），含附件；首頁與貓咪頁顯示「有一份尚未完成的報告」，`#/report/new?cat=&draft=1` 恢復；正式儲存後清除。按「更新」前先存草稿、辨識中不更新。
  - （v25 當時尚未做的項目已在 v26 完成：）報告列表年份分組／篩選／搜尋、備份匯入驗證、單位不一致檢查（目前資料沒有存每次的單位）、程式拆檔。
→ v26 單位不一致檢查：`detectUnits`（importer.js）讀報告上的單位，和內建單位不同（例如 GLU mmol/L）就列入待核對、存檔時記在報告的 `units{KEY: 單位}`（選填欄位，舊資料沒有）；`unitFam`／`unitDiffers`／`otherUnit`（core.js），單位不同的值不畫進趨勢圖、不算變化量，歷次比較與 CSV 會標單位。報告列表依年份分組，可搜尋（名稱、醫院、項目）、依類型篩選、只看異常。備份匯入先 `validateBackup`（settings.js，`BACKUP_VERSION = 3`）：較新版本或損壞的檔案拒絕、不完整的資料略過並列出；設定頁顯示上次手動匯出時間（kv `lastExport`）與儲存空間用量。app.js 拆成 db／items／core／views／reports／tabs／forms／settings／app。外送／PCR 的 `RESULT_RE` 容忍 OCR 把 Negative 讀成「\egative」「Negatlve」。
→ v27 報告類型下拉選單改成有底色的樣式（`.kindsel`，和匯入方式分段一致）。 → v28 判定顏色：偏低用藍色（`--low`，徽章 `.badge.low`、卡片 `.icard.abn-L`、圖表點 `.pt.out.lo`），偏高／陽性／疑似維持紅色。
→ v29 首頁貓咪卡片不再顯示「N 項異常」徽章（貓咪頁、報告裡照常顯示）；大頭照選完會開裁切面板 `openPhotoCropper`（views.js）：拖曳移動、兩指或滑桿縮放、圓圈遮罩與列表大小預覽，輸出 512×512 JPEG；已有照片可按「調整位置」（只存裁切後的照片，所以只能在現有範圍內再放大移動）。移除未使用的 `cropSquare`。

→ v30 照片辨識改用 PaddleOCR（見 importer.js 說明）。用使用者提供的 12 張真實報告照片做正解比對（只放在暫存資料夾，**含個資，絕不能放進專案或上傳**）：數值 176 項，Tesseract 舊版 38.1% → PaddleOCR v6 small 100%、tiny 99.4%；外送／PCR 項目 13/13；日期 12/12。iPhone 13 模擬（Chromium）每張約 13 秒，第一次含下載約 80 秒；GitHub Pages 無法開 crossOriginIsolated，所以只能單執行緒。尚未在真機 Safari 驗證速度與記憶體。報告分頁第二層改成底線樣式，「單份內容」改名「報告明細」（v32 再改為「報告詳情」）；報告列表標題已是類型名稱時不重複顯示。
→ v31 報告類型擴充為九類（血液檢查、心臟檢驗、特殊檢驗、PCR／傳染病、基因檢測、尿液／糞便、影像檢查、生理檢查、其他），舊的 key 不變；表單類型下方顯示說明。深色模式配色（#121212／#1C1C1E／#2C2C2E／#3A3A3C、主色 #3089E5、連結 #64AAF0、文字 #F2F2F7／#A1A1AA、分隔線 #303032、異常 #FF6961）。首頁標題「我的貓咪」，卡片改成方案 B：大頭照（沒照片時灰底貓臉圖示）、名字、品種、「公・已結紮」、›，下方年齡／體重兩欄（體重依使用者單位、附日期），回診 30 天內才多一行提醒。

→ v32 第二層分頁改為「報告列表／報告詳情／歷次比較」；貓咪頁的性別也顯示成「公・已結紮」（`sexTxt`，存的值不變）；體重顯示容忍字串數值（`wFmt` 先轉數字，避免手改的備份讓體重頁出錯）。

→ v33 首頁改成「貓咪」：無外框區塊列出照片（沒有照片時依貓咪用 🐈／🐈‍⬛ 灰底圖示，`CAT_EMOJI`）、名字、性別、品種・年齡、最新體重、›；拿掉報告數、下次血檢、浮動按鈕，「＋ 新增貓咪」放在列表下方；頁面預設標題改為「貓咪」。用字統一：完整紀錄→歷史紀錄、用量／週期／純記錄→庫存提醒／定期提醒／僅記錄、安全庫存→補貨門檻、全換貓砂→全盆換砂（只改常用品項，使用者已存的名稱不變）、空白自訂→自訂用品、有效期限與開封→效期與開封、開封後幾天內用完→開封後使用期限（說明改「依產品標示」）、品牌／口味→品牌／規格、購買地點→購買通路、給哪隻貓→適用貓咪與備註；移除「都填好了」「需要時再展開」「必填都好了…」。

→ v34 全 App Emoji 換成統一的線條圖示（新增 icons.js，沿用報告頁的 `ic()` 風格並補齊約 50 個）：底部選單、日常紀錄、報告類型、用品類別／提醒方式／狀態、空白狀態、設定、日曆、小百科的警示。圖示塊是淡藍底＋藍色圖案（`--icon-bg`），未選取灰、選取藍；設定齒輪重畫；展開收合的＋／－改成上下箭頭；沒有照片的貓咪預設圖示改成貓臉線條圖示（貓咪頁上方的切換列仍用名字第一個字）。舊用品裡存的 Emoji 會自動對應到新圖示，資料不改。

→ v35 首頁體重數字稍微收斂（16px；v37 字重再降為 500；v38 顏色介於主要與次要文字之間；v39 字重回到 600；v40 顏色再淡；v41 使用者從預覽選定：字重 600、顏色主要文字 65%＋次要文字 35%），層次：名字（20px 粗）＞體重＞其他資訊。

→ v36 新增報告「僅存檔」面板補上和 OCR 相同格式的說明行（標題＋說明、三顆按鈕、下方提示），兩個面板版面一致。

→ v42 日常紀錄的「排便／排尿」改名「便便／尿尿」（只改顯示名稱，type 仍是 stool／urine）。

→ v43 紀錄首頁依使用者截圖改版：快捷格無外框、較大的淡藍圖示塊；篩選下拉改成有上下箭頭的樣式；日期標題只顯示「12/02（三）」；紀錄卡片加大圖示與字級、貓咪標籤附大頭照。體重圖示改成折線圖（`chart`）、症狀改成清單（`list`）、用藥改成膠囊＋藥錠（`pills`）。修正：類型篩選選項原本顯示圖示名稱（v34 遺留）。

→ v44 底部選單圖示換成使用者提供的樣式（坐姿貓 `catsit`、記事本＋鉛筆 `notebook`、膠帶紙箱 `parcel`，也加進 `IC`），選取藍、其他灰。整個 app 不能縮放：viewport `maximum-scale=1`、body `touch-action: pan-x pan-y`、`overflow-x: clip`、app.js 擋 `gesturestart`；可左右捲的區塊（`HSCROLL`，core.js）`overscroll-behavior-x: contain`、隱藏捲軸，報告翻頁滑動從這些區塊開始時不翻頁。看照片改用自己的縮放 `enableZoom`（core.js）：雙指縮放 1–5 倍、點兩下放大 2.5 倍／還原、放大後單指拖曳；點圖片不再關閉，只能按「關閉」或（未放大時）點背景。

→ v45 底部選單三個圖示改成依使用者提供的圖（坐姿貓、筆記、用品方塊）逐條描線疊圖校正，線寬照原圖比例各自設定（path 上的 `stroke-width`：貓 1.35、筆記 1.7、方塊 1.85）。

→ v46 底部選單三個圖示線條粗細統一，拿掉各自的 `stroke-width`，和全 App 圖示一樣用 `.ic` 的 1.8。

→ v47 日期／時間欄位在 iOS 不再凸出（`appearance: none`、`min-width: 0`、靠左對齊）；報告詳情的原始報告照片改成和編輯表單一樣的三欄等大縮圖（`.repph`，從頂端裁切），拿掉第一張大圖；報告底部摘要只留「報告日期（完整 2025/07/31）」與「需注意」兩欄（`.sumbar.two`）。

→ v48 報告詳情底部的摘要（報告日期／需注意）整個拿掉，和上方報告卡片重複；只留衛教說明。

→ v49 刪除按鈕（`.btn.danger`，報告、事件、紀錄、體重、用品、貓咪）改成紅底白字，深淺色模式都用 #d83b3b。

→ v50 報告詳情的「編輯」改成淺藍底藍字（`.btn.tint`：`--icon-bg` 底、`--accent-ink` 字），其他主要按鈕不變。

→ v51 新增報告的匯入方式順序改為「OCR｜捷徑｜僅存檔」，預設開 OCR（`?archive=1` 仍開僅存檔）。

→ v52 「有一份尚未完成的報告」卡片（首頁與貓咪頁）在「繼續」左邊加「刪除」（`[data-draftdel]`，views.js 全域點擊，擋掉卡片連結），確認後清除 kv `draft` 並移除卡片。

→ v53 日常紀錄可加照片／影片：快速記錄面板與完整事件表單都有「照片／影片（選填）」欄位（`mediaField`，core.js），可一次選多個；照片用 `compressImage` 壓縮，影片存原檔、上限 50 MB（`VIDEO_MAX_MB`，太大會提醒先剪短），封面用 `videoPoster` 取 0.5 秒畫面（讀不到就顯示影片圖示）。只有照片／影片、沒選狀況也能儲存。紀錄時間軸卡片顯示最多 4 張小縮圖（`mediaStrip`，log.js），影片有播放符號；點縮圖在檢視器裡看（影片用內建播放器，可「分享／儲存影片」，不套用縮放）。備份：`validateBackup` 的附件可以屬於報告或紀錄；手動匯出照常把影片轉成文字放進檔案（檔案會變大）；Dropbox 影片改成原檔上傳 `/files/{id}.bin`＋說明檔 `/files/{id}.json`（`raw: true`），還原時下載原檔，`importBackupData` 也接受直接給的 `blob`。新增圖示 `video`、`play`。測試：本機 Chromium 模擬 iPhone，用畫布產生的照片與 MediaRecorder 錄的 webm 影片測新增、編輯、移除、刪除（照片一起刪）、手動備份往返、模擬 Dropbox 上傳與還原、50 MB 上限、完整事件表單。**尚未在真機 Safari 測過**（iPhone 的 .mov／HEVC 封面擷取、大影片的記憶體）。

→ v54 日常紀錄的附件也可以是 PDF 和其他文件（Word、Excel…）：欄位改名「照片／影片／文件（選填）」，選檔不設 accept（iOS 會出現相簿、拍照錄影、檔案三種來源）。PDF 用 `processFile(file, false)` 產生每頁縮圖（沒網路時照存，只是沒縮圖），kind `pdf`；其他檔案 kind `file`，上限 30 MB（`FILE_MAX_MB`）。檢視器：PDF 一頁一頁看；其他檔案顯示檔名與「無法在 app 裡預覽，請按分享／開啟原檔」（`.fileview`）。Dropbox 除了照片以外的附件（影片、PDF、文件，含報告的 PDF）都改成原檔上傳 `.bin`＋說明檔，舊的 JSON 格式照樣能還原。測試：本機 Chromium 模擬 iPhone，自製 1 頁 PDF＋2 KB 的 .docx，測新增、縮圖、時間軸、檢視器、模擬 Dropbox 上傳還原（大小與類型一致）、30 MB 上限。尚未在真機測。

→ v55 首頁（貓咪）：列表下方原本的「＋ 新增貓咪」改成「編輯資料」（`#/?edit=1`，`viewHome(q)`）：編輯模式下卡片有藍框與「編輯」，點了進 `#/cat/:id/edit?from=home`，返回與儲存後都回到編輯清單，下方按「完成」回首頁；編輯模式不顯示草稿、用品、Dropbox 提醒。「＋ 新增貓咪」改成右下角藍色浮動按鈕（`.fab`，和「新增報告」一樣）。

→ v56 大頭照「調整位置」看得到完整照片：選照片時另存原圖 `photoSrc` 與裁切位置 `photoCrop`，`openPhotoCropper(file, crop, note)` 從上次的位置開始，回傳 `{ blob, crop }`；裁切畫面外框（`.crop-wrap`）比圓圈大，圓圈外的照片變暗但看得到，整個外框都能拖曳。舊資料只有裁切後的照片，按「調整位置」會提示重新選一次原照片。備份（手動、Dropbox）會一起帶 photoSrc（dataURL），還原時轉回 Blob。測試：本機模擬 iPhone，直式照片選取、放大拖曳、儲存後重開還原位置、舊資料提示、備份往返。

→ v57 OCR 穩定性與進度：
  - 模型快取：PaddleOCR 模型改由頁面自己存進 Cache Storage `catlab-libs-v1`（importer.js `modelFetch`，傳給 `PaddleOCR.create({ fetch })`；邊下載邊存、顯示「下載辨識模型 x / 31 MB」），不再依賴 Service Worker（第一次打開 app、SW 還沒接手時下載的也會存）；sw.js 的 `LIB_HOSTS` 拿掉模型網域避免重複存。`navigator.storage.persist()` 請系統不要清掉。已下載過會顯示「載入辨識模型（已存在手機裡，不用網路）」；設定頁顯示這個引擎的模型是否已存在手機裡（`modelCached`）。實測：重新載入後再辨識，模型網域 0 個請求。
  - 進度：`#prog` 移到匯入方式下方，改成卡片（轉圈＋文字＋細進度條＋經過時間，`.ocrprog`）；下載佔 40%、之後每張平分；認字沒有百分比，用時間慢慢往前（`PHASES`、`progTick`），進度條有流動光澤，看得出沒當機。
  - 背景／被系統關掉：網頁 app 在背景會被 iOS 暫停，無法真的背景執行。改成可接續：開始辨識前把照片存進草稿 `pending { files, auto, tries }`，每辨識完一張就存一次（含已讀到的數值與日期）；重新打開時首頁草稿卡片顯示「辨識未完成」，按繼續會自動接著辨識剩下的；連續中斷兩次就不自動重跑，改顯示「重新辨識剩下的 N 張」並建議改用快速引擎。辨識中用 Wake Lock 讓螢幕不自動鎖定。
  - 草稿卡片按鈕順序改為「繼續｜刪除」。
  - 修正：日期提醒「沒有讀到報告日期，請確認」一直顯示（`.dwarn { display:block }` 蓋過 hidden，加 `.dwarn[hidden]`）；讀到日期馬上填入，中途被中斷也不會遺失。

→ v58 附件排序與檢視器換張：報告詳情與報告表單的附件縮圖可以長按（0.45 秒）拖曳換位置（`enableReorder`，core.js；拖曳中不捲動、放開後不會誤開照片），順序存在附件的 `order`（選填欄位，舊資料沒有就照原本順序，`byOrder`）；報告詳情調整後馬上存，表單在儲存時寫入。`openAttachment(p, list)` 可傳整組附件：沒放大時左右滑切換上一張／下一張，上方顯示「2 / 3」；放大時左右滑是移動圖片。日常紀錄的附件也可以左右滑。

→ v59 紀錄頁類型選「檢驗報告」時日期自動改成「全部」（報告通常幾個月一份，原本停在「近 30 天」看起來像沒有報告）；這段期間沒有符合的紀錄時，顯示最近一筆的日期與「顯示全部日期」按鈕。

→ v60 紀錄頁日期選項：全部、近 7 天、近 30 天、近 3 個月、近 1 年、指定區間（`#/log?range=custom&from=&to=`，下方出現兩個日期欄位，留空的一邊不限）；不是今年的日期標題顯示年份。

→ v61 紀錄頁篩選預設都是「全部」（貓咪、類型、日期）；拿掉 v59 選檢驗報告時自動改日期的規則。

→ v62 晶片號碼與疫苗／驅蟲提醒：貓咪資料新增「晶片號碼」（存時去空白，不是 9–15 位數字會先確認）與「寵物登記」（已登記／未登記），總覽有「身分資料」卡，點晶片號碼可複製。疫苗／驅蟲（完整事件表單）多「項目」（`VAX_ITEMS`，core.js）與「下次日期」（依常見間隔自動帶入：疫苗 12 個月、體內驅蟲 3 個月、體外與體內外 1 個月；註明以獸醫建議為準；可勾「不需要提醒」）；快速記錄面板選疫苗／驅蟲會轉到完整表單。`vaxDue(events)`：每隻貓每個項目只看最新一筆，有 nextDate 就是待辦，**記錄新的一筆＝完成**。顯示：總覽「疫苗／驅蟲」卡倒數（到期有「完成了」）、日曆在下次日期標鈴鐺並列出「預定」、事件列顯示項目與下次日期。提醒：`vaxDailyPopup`（app.js 啟動與切回前景時呼叫）每天第一次打開 app 跳出到期／過期清單（kv `vaxShown` 記今天已顯示），按「完成了」→ `#/event/new?cat=&type=vaccine&item=&done=1`，日期預設今天、可改成實際日期、細節選填，存檔後提醒停止並算出下次日期；「不再提醒」把最新一筆的 nextDate 清空；表單或報告辨識中不跳。行事曆匯出加入每個項目（前一天與當天 9 點提醒，`alarms`）；App 圖示數字加上 3 天內到期與已過期的項目。**網頁 app 關著時無法自己跳通知**（需要推播伺服器），所以「每天提醒」是打開 app 時跳出；要真的推播得另外架 Web Push。測試：本機 Chromium 模擬 iPhone，晶片與登記存取、自動帶入下次日期、過期跳出、同一天不重複、完成流程（帶入項目、存檔後停止）、不再提醒、總覽、日曆、行事曆匯出項目、圖示數字、快速面板轉完整表單。尚未在真機測。
→ v63 貓咪頁上方拿掉「編輯資料」（使用者想編輯報告時常誤按，進到貓咪資料）；編輯貓咪資料改從首頁「編輯資料」進入。總覽「下次血檢」的提示改成「設定血檢間隔」連結、體重頁改成「填寫生日」連結，直接開貓咪資料表單。

→ v64 Vcheck 心臟小票（成功動物醫院 NT-proBNP／fTnI）辨識修正：使用者手機上 PaddleOCR 沒成功、退回 Tesseract，把說明文字讀成 Na 107、NT-proBNP 0.20。`parseOcrText` 先用 `dropNoise` 拿掉小票說明列（Operator、Version、Interpretation、「< 100 pmol/L: Normal」這類判讀標準、If NT-proBNP results are…）；`applyBelowAbove`：「= Below 50.00」記成「<50.00」（Above → >，名稱讀錯時用同樣數字找項目）。退回 Tesseract 時確認結果頁顯示紅字提醒（`#sEng`，來源顯示「Tesseract（改用舊版）」）。回歸：22 張真實照片 × 2 種模式，只有這份報告結果改變。**手機為什麼 PaddleOCR 失敗還不知道**（記憶體或模型下載），尚未在真機確認。

→ v65 修正大頭照變成「?」：使用者只改晶片號碼、照片沒換就存檔後，照片壞掉。推測是 iOS Safari 的 IndexedDB 問題：從資料庫讀出的 Blob 原封不動再 put 回去（覆蓋舊紀錄）時，照片檔可能被刪掉。修正：`freshBlobs`（db.js）存檔前把 Blob 讀出來另做一份新的；`dbPut` 一律套用（貓咪、用品），報告照片換順序（reports.js）、編輯報告存附件（forms.js）、草稿恢復（`restoreDraft` 先換新、`flushDraft` 等 `freshP`）也套用。**以後任何把讀出來的 Blob 再寫回資料庫的地方都要先 `freshBlobs`。** 已經壞掉的照片救不回來：`img.avatar` 載入失敗改顯示貓臉圖示（app.js）；貓咪資料表單用 `createImageBitmap` 檢查，讀不到就提示（原始照片還在→按「調整位置」重做，否則重新選照片）。Chromium 無法重現這個 iOS 問題，只測了功能沒壞，**尚未在真機驗證**。

→ v66 拿掉貓咪資料的「寵物登記」（使用者說和晶片號碼是同一件事），只留晶片號碼；舊資料的 `registered` 欄位不再顯示，下次儲存貓咪資料時移除。

→ v67 重複紀錄可取代：存檔時發現重複，跳出選擇面板 `askChoice`（core.js）「取代舊的／另外存一份／取消」。報告沿用 v18 的判斷（同一天 3 項以上 8 成數值相同，或同一天同類型）；日常紀錄與體重用 `checkDupEvent`：同一隻貓、同一天、內容完全一樣（`evSig`）且時間差 30 分鐘內。取代＝刪掉舊的（`replaceOldReport`／`replaceOldEvent`，db.js），新的沒有附件時把舊的附件搬過來。報告照片可編輯：檢視器（`openAttachment(p, list, edit)`）多「編輯」「刪除」；`openImageEditor(blob)`（core.js）拖四個角裁切、兩指或滑桿放大縮小、拖曳移動、旋轉 90°、還原，輸出 JPEG（長邊最多 3000 px）。報告詳情一定有「原始報告」卡與「加照片」格（照片或 PDF，排在最後；舊照片沒有 order 的先補上），編輯／刪除馬上存；報告表單裡編輯過的舊照片按儲存才寫入（`editedOld`）。新增圖示 rotate、crop、trash。測試：本機 Chromium 模擬 iPhone（滑鼠模擬拖曳角落），尚未在真機測兩指縮放與拖曳手感。


→ v68 用品重新規劃：分成「庫存」（家裡有哪些品牌、款式、各幾包）與「定期照護」（全盆換砂、換濾心多久做一次）兩頁（`#/supplies?tab=stock|care`，分頁上有提醒數字）。庫存依類別分組，組標題顯示合計；補貨提醒三選一（選填欄位 `lowBy`）：類別合計（貓砂預設，門檻存在 kv `supCatLow {類別: 數字或 null}`，備份會帶；沒設定過就用該類別品項最大的 `lowAt`）／只算這一款（其他類別預設，`lowAt`）／不提醒（舊的 `record` 視為不提醒）。`catTotals` 算各類別合計，`supplyAlerts` 會把合計不足算成一項 warn。品牌 `brand` 與款式 `name` 分開填，顯示用 `supName`。定期照護只設一個天數；常用項目 `CARE_PRESETS`（全盆換砂 35 天、飲水機濾心、換貓抓板），驅蟲不再放這裡（舊資料照常顯示）。按「完成了」開 `openCareDone`：可改日期，若設了「完成時從庫存扣」（`useCat`、`useQty`）就列出該類別有庫存的每一款，自己選這次用哪款幾包（預選順序：上次用的那款 `lastUsed`＞只有一款有庫存＞都不選），顯示扣完的合計與是否會提醒補貨；有備品的（濾心）勾選扣一份；完成紀錄存在選填欄位 `log [{date, note, used}]`，編輯頁顯示。舊資料不用轉換。測試：本機 Chromium 模擬 iPhone，舊資料分組與合計、類別門檻存 kv、單款門檻、已用完切換、加減、新增品項換類別帶預設、照護完成（兩款貓砂手選、上次那款預選、只剩一款自動選、扣庫存與補貨提示、濾心扣備品）、首頁提醒、行事曆、備份帶 supCatLow，無 JS 錯誤。尚未在真機測。

→ v69 修正 Dropbox「① 前往 Dropbox 授權」在 iPhone 按了沒反應：原本先 await（算 PKCE、寫 IndexedDB）再 `window.open`，iOS 認為不是使用者直接觸發而擋掉。改成真正的連結 `<a target=_blank>`：輸入 App key 時就用 `dbxPrepare` 算好網址放進 href，按下直接開；還沒備好時提示再按一次。同一個 App key 沿用已存的 verifier（授權回來 app 若被重新載入，授權碼仍對得上）。測試：本機 Chromium，沒填 key 會擋、網址與 challenge 正確、重新進設定頁 verifier 不變。尚未在真機測。

→ v70 Dropbox 備份不會再一直轉圈：所有 Dropbox 連線改用 `dbxFetch`（有逾時：一般 30 秒、上傳 1 分鐘＋每秒 50 KB 估算、下載 5 分鐘），網路卡住或 app 被切到背景時顯示錯誤；備份進度顯示在設定頁 Dropbox 卡片（`#dbxprog`，`dbxProgress`：上傳資料／照片與附件 n / N／整理舊備份，背景自動備份也看得到）；正在備份時再按「立即備份」提示稍候；失敗時說明已上傳的照片不會重傳、再按會接著傳；完成連結後的第一次備份和「立即備份」一樣顯示進度。測試：本機 Chromium 模擬 Dropbox（逾時、中途失敗後接著傳、進度文字、背景備份中重進設定頁）。尚未在真機測。

→ v71 貓咪總覽改版（`tabOverview` 改成 async，views.js）：最上面「最新體重｜最近檢驗」兩張小卡並排（`.ovstats`，體重依使用者單位、較上次變化；檢驗顯示日期、類型、醫院、徽章）；最近檢驗有異常才出現「需注意的項目」；「今日紀錄」四格（飲食、飲水、尿尿、便便，今天幾次、最後時間，點了開快速記錄）；「近期照護事項」一張清單合併下次血檢、疫苗／驅蟲（`vaxDue`）、用品的定期照護（適用這隻貓或沒指定貓的），30 天內的列出、之後的收合，到期的有「標記完成」（用品開 `openCareDone`）；原本的「下次血檢」「疫苗／驅蟲」卡併入清單，「事件」卡縮成「最近紀錄」3 筆。定期照護卡片依使用者貼的建議改版：右上「剩餘／已超過 N 天」大字（3 天內黃、超過紅）、進度條下「已過 N / 週期 天」、「上次完成」與粗體「預計下次」，按鈕改「標記完成」，浮動按鈕「＋ 新增定期照護」。底部選單仍叫「用品」（疫苗、驅蟲在貓咪總覽，不放進用品頁）。測試：本機 Chromium 模擬 iPhone 淺色／深色，總覽各區塊、今日紀錄開對應類型、總覽按標記完成後清單更新、沒有資料的貓咪、定期照護卡片四種狀態，無 JS 錯誤。尚未在真機測。


→ v72 「完成了」「標記完成」統一改成「已完成」，而且可以提早完成：總覽「近期照護事項」每一項都有「已完成」（3 天內或過期用藍底主要按鈕，其他用淺藍 `.btn.tint`；定期血檢的「已完成」開新增報告），日曆的預定疫苗／驅蟲也一律有按鈕，用品定期照護卡片、每天跳出的疫苗／驅蟲提醒、行事曆說明文字都改名。提早完成＝記錄實際日期，下次從這天開始算。


→ v73 備份漏洞修正：
  - 附件改過會重傳：Dropbox 已上傳清單改記 `id@大小-rev`（`dbxSig`；舊版只記 id 的、沒編輯過的視為已傳）；報告照片在檢視器編輯後寫入選填欄位 `rev`（reports.js、forms.js）。
  - 附件排列順序 `order` 與 `rev` 一起備份（`photoMeta`，settings.js）：手動匯出、Dropbox 資料檔的附件清單、附件說明檔都帶；還原時順序以資料檔清單為準。
  - 還原時下載失敗的附件會在確認畫面與完成後告知數量（`data._missing`），不再默默略過。
  - 資料一下子少很多（貓咪變少，或報告／紀錄／附件／用品原本 3 筆以上、少了 3 成以上，`dbxDrops`，比對 dbx 狀態的 `lastCounts`）時，覆蓋當天備份前先複製成 `/data/safe-日期-時分.json`（保留 10 份），並在首頁與設定頁提醒（dbx `notice`，看過設定頁後清除）。
  - 每月第一次備份另存 `/data/month-YYYY-MM.json`（保留 12 個月）。還原清單分組：每天、資料減少前另存、每月保留（`dbxLabel`）。
  - 首頁提醒：已連結但有資料變動、超過 7 天沒成功備份。
  - 備份途中又改了資料，完成後 15 秒再備份一次。
  - 小設定（體重單位、辨識引擎）一起備份與還原（`settings`）。設定頁說明刪掉的照片會留在 Dropbox 的 files 資料夾。
  - 測試：本機 Chromium 模擬 Dropbox API（上傳、下載、列表、複製、刪除），檢查舊清單相容、編輯後重傳、未改不重傳、刪除 3 份報告時另存與提醒、還原清單分組、附件下載失敗提示、順序與設定還原、手動匯出帶順序、7 天未備份提醒，無 JS 錯誤。使用者已在真機連結 Dropbox 並成功備份（v72 時），這次的修正尚未在真機測。


→ v74 清理已刪除的附件（設定頁 Dropbox 卡片「清理已刪除的附件」，`dbxCleanSheet`／`dbxScanFiles`／`dbxDeleteGroups`，dropbox.js）：app 裡刪掉的照片原本會一直留在 Dropbox 的 files 資料夾。清理前讀 /files 清單與 /data 裡每一份備份（每天、每月、另存）的附件清單：手機還在用的不動；手機沒有、所有備份也用不到的列為「可以清理」；手機沒有但舊備份還用得到的另外列出，建議留著，要按紅色「連同這些一起清理」並確認才刪（之後還原那些舊備份會少這些附件，`_missing` 會提示）。任何一份備份讀不到就整個停止；手機上沒有貓咪資料時不清理；檢查與刪除期間暫停自動備份；刪除後同步移除 `uploaded` 裡的紀錄。測試：本機 Chromium 模擬 Dropbox，確認每月備份與「資料減少前另存」引用的附件不會被當成可清理、兩種清理、備份損壞時停止、沒有貓咪時停止、v73 備份回歸，無 JS 錯誤。尚未在真機測。


→ v75 設定頁改成 iOS 設定風格的分組清單（settings.js，樣式 `.sethd`／`.setlist`／`.setrow`／`.setkv`／`.switch`）：主頁只放常用操作與狀態，分「通知與提醒」（iPhone 行事曆、App 圖示標記開關）、「雲端備份」（Dropbox 已連結／未連結、上次備份「今天 12:01」`whenTxt`、自動備份、立即備份）、「資料管理」（還原備份〔已連結才顯示〕、匯出資料、匯入資料、附件管理）、「其他」（照片辨識引擎、預設參考範圍）。次頁面：`#/settings/backup`（`viewBackupSettings`：未連結時是連結表單 `dbxConnectHTML`；已連結時顯示狀態、備份紀錄〔日期、大小〕、保留方式、解除連結）、`#/settings/ranges`（`viewRangeSettings`，原本的範圍與自訂項目）。設定頁隱藏底部選單與右上齒輪（body `setmode`）。圖示標記開關存 kv `badgeOn`（舊資料沒有：有通知權限就視為開啟），關掉時 `updateBadge` 清除數字；不支援的裝置開關停用並說明。附件管理（`openFilesSheet`，取代 v74 的清理面板）先列出手機上照片／影片／PDF 與文件的數量與大小，已連結再檢查 Dropbox 可清理的附件。「中斷連結」改名「解除連結」。功能都保留，只是換位置。測試：本機 Chromium 模擬 iPhone 淺色／深色，未連結與已連結兩種主頁、連結表單、備份紀錄、附件管理、範圍頁、立即備份更新時間、解除連結回設定頁，v73／v74 回歸，無 JS 錯誤。尚未在真機測（圖示標記開關需 iOS 16.4 以上從主畫面開啟）。


→ v76 比對還原（新檔 `restore.js`，在 settings.js 之後載入）：從 Dropbox 還原與「匯入資料」共用。先只讀資料檔（附件還不下載），`rsBuild` 和手機逐筆比對（貓咪、報告、紀錄與體重、用品、設定；附件依擁有者比 id＋rev 與順序；空值視為沒有欄位、照片比大小）：手機上沒有（預設勾選，依類別分組、可整組勾，超過 12 筆先收合）／內容不同（列出差在哪，例如「CREA 手機 1.8／備份 1.6」；**使用者選定每一筆都要自己選「保留手機／用備份」，沒選完不能還原**，有「全部保留手機／全部用備份」）／只有手機有、相同（只顯示數量）。報告或紀錄的貓咪手機上沒有時，勾選會連帶勾貓咪、取消貓咪會連帶取消。`rsApply`：還原只新增或覆蓋，不刪任何東西（用備份版本時只補上備份有的附件、順序照備份）；Dropbox 已連結且手機有資料時，先 `dbxSafetyCopy` 把手機目前資料（含未上傳附件）存成 `/data/safe-日期-時分-restore.json`（還原清單標「還原前另存」，和資料減少前另存共用 10 份），失敗就不還原；之後只下載選到的附件（`dbxFetchPhotos`／`fileFetchPhotos`），從 Dropbox 下載的附件記成已上傳。附件上傳迴圈抽成 `dbxUploadPending`。移除 `importBackupData`（`validateBackup` 保留）。測試：本機 Chromium 模擬 iPhone＋模擬 Dropbox：刪報告、改數值、改庫存、新增紀錄、改體重單位後還原（分類數量、差異說明、沒選完按鈕停用、選擇結果正確寫入、只有手機有的不動、另存檔含手機新資料、清單標籤）；新手機全部還原與貓咪連帶勾選；備份檔匯入與相同備份；v74／v75 回歸，無 JS 錯誤。尚未在真機測。


→ v77 依使用者先前貼的「管理」頁建議補齊名稱：底部選單「用品」改「管理」、頁面標題「管理」，分頁「庫存｜定期照護」改「用品庫存｜日常管理」（使用者指定「日常管理」；網址參數仍是 `tab=stock|care`，資料不變），浮動按鈕「＋ 新增事項」、表單標題「新增／編輯日常管理事項」，卡片「已過」改「已使用 N / 週期 天」，總覽近期照護事項的副標「日常管理」、首頁提醒卡「管理提醒」。按鈕維持使用者指定的「已完成」。測試：本機 Chromium 模擬 iPhone 淺色／深色截圖，無 JS 錯誤。

→ v78 管理頁分頁改名「物品庫存｜日常管理」（使用者指定）。

## 目前待辦／已知限制

- 使用者同意的後續順序（v68 起）：用品（v68 完成）→ 貓咪總覽（v71 完成）→ 設定頁（v75 完成分組清單與上次備份時間）→ 比對還原（v76 完成）。之後還有：體重頁加變化百分比與近 30／90 天變化量；日常紀錄自動帶入上次選的貓咪；CLAUDE.md 版本紀錄移到 CHANGELOG.md；style.css 慢慢清理重複樣式。

- Dropbox：使用者已在 iPhone 實際連結並備份成功（2026/12/4）。還原尚未在真機測。
- 照片 OCR 準確度有限，結果都標黃色請使用者核對；外送報告的日期格常讀不到，會提醒確認日期。
- 網頁版做不到：桌面小工具、背景自動備份、直接寫入 iCloud Drive。
