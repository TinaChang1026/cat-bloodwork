'use strict';
/* v530 預覽：表單、面板裡的藍色「編輯」小字收進右上角編輯模式（只在 demo.html?pv=em 載入，正式 App 不載入；App 裡的新寫法只有 pvEm() 回傳 true 時才啟用） */
(() => {
  const PAGES = {
    sup: { name: '新增品項（庫存）', hash: '#/supply/new', note: ['目前：類別旁「編輯類別」、規格旁「編輯單位」、標籤旁「管理」三個藍色小字', '建議：三個都收起來，按右上角設定圖示才出現，再按一次收起'] },
    care: { name: '新增定期事項', hash: '#/supply/new?t=care', note: ['目前：常用右邊有藍色「編輯」', '建議：收起來，按右上角設定圖示才出現'] },
    pick: { name: '新增日常紀錄（選類型）', hash: '#/rec?sec=daily&cat=c1', open: async () => openLogPicker('c1', await dbAll('cats')), note: ['目前：標題右邊藍色「編輯」文字', '建議：改成和其他頁同一個設定圖示（點了一樣到類型設定）'] },
    breed: { name: '品種（新增貓咪）', hash: '#/cat/new', open: () => setTimeout(() => { const b = $('#breed'); b?.scrollIntoView({ block: 'center' }); b?.focus(); }, 300), note: ['目前：輸入框下面一排品種按鈕，左右滑動', '建議：點輸入框列出全部品種，打字只留下有包含的（例如打「短」），點一下填入；清單沒有的可以自己打'] },
    fab: { name: '首頁新增貓咪按鈕', hash: '#/', open: () => window.scrollTo(0, 9999), note: ['目前：「＋ 新增貓咪」浮在右下角，還沒往下滑時蓋住「編輯資料」', '建議：不浮動，放在貓咪清單下面和「編輯資料」並排（左：編輯資料｜右：新增貓咪）'] },
    icon: { name: '選擇圖案', hash: '#/supply/new?t=care', open: () => openIconPicker('cycle', () => {}), note: ['目前：「常用」旁邊藍色「編輯」', '建議：標題右邊設定圖示，點了進入編輯常用圖案'] },
  };
  let P = 'sup', V = '1';
  window.pvEm = () => V === '1' && !['breed', 'fab'].includes(P);
  window.pvBreed = () => V === '1' && P === 'breed';
  window.pvFab = () => V === '1' && P === 'fab';
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:64px;top:calc(env(safe-area-inset-top) + 8px);z-index:100001;display:grid;grid-template-columns:1.6fr 1fr;gap:6px;padding:6px;border-radius:14px;background:rgba(30,30,32,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
    .pvbar select{height:36px;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;min-width:0;width:100%}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 86px);z-index:100002;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.88);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvnote.top{bottom:auto;top:calc(env(safe-area-inset-top) + 64px)}`;
  document.head.append(st);
  const apply = async () => {
    document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    const x = PAGES[P];
    if (location.hash !== x.hash) { location.hash = x.hash; await new Promise(r => setTimeout(r, 700)); } else { await route(); }
    if (x.open) await x.open();
    note.textContent = x.note[+V];
    note.classList.toggle('top', P === 'fab');   // 首頁按鈕在最下面，說明改放上面
  };
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvp" aria-label="畫面">${Object.entries(PAGES).map(([k, x]) => `<option value="${k}">${x.name}</option>`).join('')}</select>
    <select id="pvv" aria-label="版本"><option value="0">目前</option><option value="1">建議</option></select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  bar.querySelector('#pvv').value = V;
  bar.querySelector('#pvp').onchange = e => { P = e.target.value; apply(); };
  bar.querySelector('#pvv').onchange = e => { V = e.target.value; apply(); };
  setTimeout(apply, 1200);
})();
