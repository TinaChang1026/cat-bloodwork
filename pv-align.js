'use strict';
/* v581 預覽：格子裡的文字要置中還是靠左（只在 demo.html?pv=align 載入，正式 App 不載入）
   使用者：為什麼有的向左對齊、有的置中？如果全部文字框、下拉選單的文字都置中呢？ */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const F = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])';
  const ctr = s => `${s} { text-align: center !important; text-align-last: center !important; } `;
  const lft = s => `${s} { text-align: left !important; text-align-last: left !important; } `;
  const V = [
    ['目前（日期置中，其他靠左）', '現在的樣子：日期格（自己畫的「2026/12/09（三）」）置中；下拉、文字框、時間靠左。原因是日期格是另外畫的，之前為了和加減格的數字對齊改成置中，其他格子沒有跟著改。', ''],
    ['A 全部置中', '所有格子（日期、時間、下拉、文字框、備註、數字）的文字都置中。短的值整齊；但打長句子（備註、名稱）時字會從中間往兩邊長，看起來會跳。', ctr(F) + ctr('select') + ctr('textarea') + '.sdw .sdv { justify-content: center !important; } input::-webkit-date-and-time-value { text-align: center !important; } '],
    ['B 全部靠左', '所有格子的文字都靠左，日期也改成靠左。和 iPhone 設定、大部分 App 一樣；但和加減格的數字（置中）上下不對齊。', lft(F) + lft('select') + lft('textarea') + '.sdw .sdv { justify-content: flex-start !important; padding-left: 12px !important; } input::-webkit-date-and-time-value { text-align: left !important; } '],
    ['C 短的置中、長文字靠左（建議）', '只有一個「值」的格子置中：日期、時間、下拉、數字、金額；要打句子的格子靠左：名稱、備註、說明。短的值和加減格的數字上下對齊，打字時也不會跳。', ctr(`${F}[type=date], ${F}[type=time], ${F}[inputmode=decimal], ${F}[inputmode=numeric], ${F}[type=number]`) + ctr('select') + lft(`${F}[type=text], ${F}:not([type]), ${F}[type=search]`) + lft('textarea') + '.sdw .sdv { justify-content: center !important; } input::-webkit-date-and-time-value { text-align: center !important; } ']
  ];
  const P = [
    ['定期事項完成（你截圖的面板）', '#/supplies?tab=care', () => dbGet('supplies', 'c1x').then(s => openCareDone(s, () => {}))],
    ['新增飲食紀錄', '#/rec?sec=daily&cat=c1', async () => { document.querySelector('#logfab')?.click(); await wait(700); [...document.querySelectorAll('.sheet button')].find(x => x.textContent.trim() === '飲食')?.click(); }],
    ['編輯品項', '#/supply/k1/edit', null],
    ['編輯看診', '#/event/v1/edit', null]
  ];
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.9);display:grid;grid-template-columns:1fr;gap:6px}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px;text-align:left !important;text-align-last:left !important}
    .pvnote{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 98px);z-index:100002;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.9);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvnote b{color:#ffd60a;font-weight:500}`;
  document.head.append(st);
  const css = document.createElement('style'); document.head.append(css);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvv" aria-label="版本">${V.map((v, i) => `<option value="${i}">${v[0]}</option>`).join('')}</select><select id="pvp" aria-label="畫面">${P.map((p, i) => `<option value="${i}">${p[0]}</option>`).join('')}</select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  let vi = 0, pi = 0;
  const apply = () => { css.textContent = V[vi][2]; note.innerHTML = `<b>${V[vi][0]}</b>：${V[vi][1]}`; };
  const go = async () => {
    window._formDirty = false; document.querySelectorAll('.sheet-ov').forEach(x => x.remove());
    const p = P[pi];
    if (location.hash !== p[1]) { location.hash = p[1]; await wait(1100); } else { await route(); await wait(300); }
    if (p[2]) { await p[2](); await wait(600); }
  };
  bar.querySelector('#pvv').onchange = e => { vi = +e.target.value; apply(); };
  bar.querySelector('#pvp').onchange = e => { pi = +e.target.value; go(); };
  apply(); setTimeout(go, 1300);
})();
