'use strict';
/* v499 預覽：App 裡所有按鈕（文字＋顏色），目前／建議修改（只在 demo.html?pv=btns 載入，正式 app 不載入）。
   用 App 實際的按鈕樣式畫；有建議修改的標「改」並寫原本的字。 */
(() => {
  let V = 'A';
  // 每一項：b＝按鈕列 [左, 右, 右邊樣式]，或 t＝單一按鈕；c＝樣式（'' 灰、primary、tint、danger），sm＝小按鈕；n＝建議改成；w＝出現在哪裡
  const SEC = [
    ['一、面板／表單最下面的按鈕列（左｜右）', [
      { b: ['取消', '儲存'], w: '大部分表單、面板' },
      { b: ['取消', '新增'], w: '新增類別' },
      { b: ['取消', '套用'], w: '報告格式' },
      { b: ['取消', '補貨'], w: '補貨面板' },
      { b: ['取消', '已完成'], w: '定期事項完成' },
      { b: ['取消', '使用這張'], w: '裁切大頭照' },
      { b: ['還沒開', '記錄開封'], n: ['取消', '記錄開封'], w: '開封下一個？' },
      { b: ['略過', '確認'], w: '同步完成定期事項（你指定保留「略過」）', care: 1 },
      { b: ['關閉', '編輯用品', 'tint'], w: '用品詳情' },
      { t: '關閉', w: '規格單位、標籤選項等只有一個按鈕的面板', block: 1 },
      { t: '回到本月', w: '日曆', block: 1 },
    ]],
    ['二、確認視窗（左邊一律「取消」）', [
      ...['刪除', '移除', '清理', '捨棄', '清除', '永久刪除', '全部永久刪除', '刪除並儲存', '放棄修改', '放棄報告'].map(x => ({ b: ['取消', x, 'danger'], w: '確認視窗（紅字）' })),
      ...['確認儲存', '確認更新', '確認無誤', '儲存', '繼續', '復原', '還原預設', '加入行事曆', '解除連結', '移至文件', '自動填入', '不再提醒'].map(x => ({ b: ['取消', x], w: '確認視窗' })),
    ]],
    ['三、刪除按鈕（灰底紅字，頁面最下面）', [
      ...['刪除這份報告', '刪除這份文件', '刪除這筆紀錄', '刪除這筆開封', '刪除這個事項', '刪除這個提醒', '刪除這個用品', '刪除這個項目', '刪除這個類別', '刪除這個標籤', '清除所有資料'].map(x => ({ t: x, c: 'danger', block: 1, w: '' })),
      { t: '刪除這隻貓和所有資料', n: '刪除這隻貓及所有資料', c: 'danger', block: 1, w: '編輯貓咪' },
      { t: '連同這些一起清理', n: '一併清理', c: 'danger', block: 1, w: 'Dropbox 清理舊備份' },
      { t: '永久刪除', c: 'danger', sm: 1, w: '回收桶（小按鈕，旁邊是「還原」）' },
    ]],
    ['四、主要按鈕（藍底白字）', [
      ...['＋ 新增貓咪', '立即備份', '設定自動備份', '① 前往 Dropbox 授權', '選擇 PDF 檔案', '辨識文字', '繼續辨識', '複製回報內容', '選其他備份', '重試失敗的附件', '更新', '完成', '下一步'].map(x => ({ t: x, c: 'primary', w: '' })),
      { t: '下一步 ›', n: '下一步', c: 'primary', w: '比對還原（App 圖示與名稱畫面寫「下一步」，統一）' },
      { t: '回到報告內容 ›', n: '返回報告內容 ›', c: 'primary', w: '新增報告' },
      { t: '繼續', n: '繼續編輯', c: 'primary', sm: 1, w: '首頁「有一份尚未完成的報告」（新增報告頁的同一個提示寫「繼續編輯」）' },
      { t: '繼續編輯', c: 'primary', w: '新增報告頁的草稿提示' },
      { t: '已完成', c: 'primary', sm: 1, w: '到期提醒（疫苗、驅蟲）' },
    ]],
    ['五、次要按鈕（淺藍）', [
      ...['＋ 新增一項', '＋ 新增分類', '＋ 新增選項', '＋ 新增類別', '新增項目', '新增疾病史', '加入', '今天', '更改', '編輯', '編輯用品', '更改類型', '修改', '調整位置', '移除照片',
        '還原資料', '還原', '還原預設範圍', '還原預設順序', '復原本次還原', '全部使用備份', '全部保留目前', '全選', '複製授權網址', '③ 完成連結', '套用建議', '加為附加類型',
        '顯示全部日期', '顯示血檢數值項目', 'ⓘ 說明', '複製結果（不含原始文字）', '已完成'].map(x => ({ t: x, c: 'tint', w: '' })),
      { t: '選大頭照', n: '選擇大頭照', c: 'tint', w: '貓咪資料' },
      { t: '沒問題', n: '確認無誤', c: 'tint', sm: 1, w: '新增報告 → 待核對（和確認視窗的「確認無誤」一樣）' },
      { t: '單位其實一樣', n: '單位相同', c: 'tint', sm: 1, w: '新增報告 → 待核對（單位不同時）' },
      { t: '移到文件', n: '移至文件', c: 'tint', sm: 1, w: '檢查報告（確認視窗已經是「移至文件」）' },
      { t: '看趨勢圖 ›', n: '查看趨勢圖 ›', c: 'tint', sm: 1, w: '指標說明' },
      { t: '不辨識，只附上檔案', n: '只附加檔案，不辨識', c: 'tint', w: '新增報告（辨識失敗時）' },
      { t: '用省記憶體模式辨識', n: '以省記憶體模式辨識', c: 'tint', w: '新增報告（辨識失敗時）' },
      { t: '跳過，直接使用網頁版', n: '略過，直接使用網頁版', c: 'tint', w: 'App 圖示與名稱（第一次打開）' },
    ]],
    ['六、一般按鈕（灰）', [
      ...['拍照', '相簿', '檔案', '從剪貼簿貼上', '停止', '捨棄草稿', '清除', '✕ 關閉', '‹ 上一份', '下一份 ›', '‹', '›'].map(x => ({ t: x, c: '', w: '' })),
      { t: '維持原本', n: '保留原類型', c: '', sm: 1, w: '檢查重複 → 報告類型建議（旁邊是「加為附加類型」）' },
      { t: '今天先不要', n: '稍後提醒', c: '', block: 1, w: '到期提醒面板最下面' },
    ]],
  ];
  const nChg = SEC.reduce((a, [, l]) => a + l.filter(x => x.n).length, 0);
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px;align-items:center;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff;font-size:14px}
    .pvbar > span{padding-left:8px}.pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:15px;font-weight:500;padding:0 10px;min-width:0;width:100%}
    .pvgal{position:fixed;inset:0;z-index:100000;overflow-y:auto;background:var(--bg);padding:calc(env(safe-area-inset-top) + 64px) 16px 40px}
    .pvgal .pvh{color:var(--text);font-size:15px;margin:0 4px 14px;line-height:1.5}
    .pvgal h3{font-size:16px;font-weight:500;margin:22px 4px 10px;color:var(--text)}
    .pvgal .pvsec{background:var(--surface);border-radius:16px;padding:6px 14px}
    .pvgal .pvi{padding:12px 0}.pvgal .pvi + .pvi{border-top:1px solid var(--line)}
    .pvgal .pvi .cbar{display:flex;gap:10px;margin:0}
    .pvgal .pvone{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    .pvgal .pvw{color:var(--text-2);font-size:13px;margin-top:6px;line-height:1.45}
    .pvgal .pvchg{display:inline-block;font-size:12px;font-weight:500;color:#fff;background:#f08c00;border-radius:6px;padding:1px 6px;margin-right:6px}
    .pvgal .pvi.chg{background:linear-gradient(90deg,rgba(240,140,0,.10),transparent);margin:0 -14px;padding:12px 14px}
    .pvgal .ccare-bar .btn{background:var(--surface-2);color:var(--text);border-radius:12px;min-height:48px;font-size:16px}
    .pvgal .ccare-bar .btn.primary{background:var(--accent);color:#fff;flex:2}`;
  document.head.append(st);
  const btn = (t, c, sm, block) => `<button type="button" class="btn${c ? ' ' + c : ''}${sm ? ' sm' : ''}${block ? ' block' : ''}">${esc(t)}</button>`;
  const item = x => {
    const chg = V === 'A' && x.n;
    const cur = chg ? x.n : x.b || x.t;
    const body = x.b ? `<div class="${x.care ? 'ccare-bar ' : ''}">${cbarHTML(esc(cur[1]), { cancel: esc(cur[0]), cx: '', ox: 'type="button"', cls: x.b[2] || 'primary' })}</div>`
      : `<div class="pvone">${btn(cur, x.c, x.sm, x.block)}</div>`;
    const was = chg ? `<span class="pvchg">改</span>原本：${esc(x.b ? x.b.join('｜') : x.t)}` : '';
    const w = [was, esc(x.w || '')].filter(Boolean).join('　');
    return `<div class="pvi${chg ? ' chg' : ''}">${body}${w ? `<div class="pvw">${w}</div>` : ''}</div>`;
  };
  const draw = () => {
    const y = document.querySelector('.pvgal')?.scrollTop || 0;
    document.querySelector('.pvgal')?.remove();
    const g = document.createElement('div'); g.className = 'pvgal';
    g.innerHTML = `<div class="pvh">App 裡所有按鈕（文字＋顏色），用 App 實際的按鈕樣式畫。${V === 'A' ? `建議修改 ${nChg} 處，標「改」的是建議的新文字（下面寫原本的字）；顏色、樣式都不變。` : '這是目前上線版本的樣子。'}</div>`
      + SEC.map(([h, l]) => { const out = []; let grp = [];   // 沒有說明、沒有修改的單一按鈕併在同一行
        const flush = () => { if (grp.length) out.push(`<div class="pvi"><div class="pvone">${grp.map(x => btn(x.t, x.c, x.sm)).join('')}</div></div>`); grp = []; };
        l.forEach(x => { if (x.t && !x.w && !x.n && !x.block) grp.push(x); else { flush(); out.push(item(x)); } }); flush();
        return `<h3>${h}</h3><div class="pvsec">${out.join('')}</div>`; }).join('');
    document.body.append(g); g.scrollTop = y;
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<span>全部按鈕</span><select aria-label="版本"><option value="A">建議修改（${nChg} 處）</option><option value="0">目前</option></select>`;
  document.body.append(bar);
  bar.querySelector('select').onchange = e => { V = e.target.value; draw(); };
  setTimeout(draw, 1200);
})();
