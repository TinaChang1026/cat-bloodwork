'use strict';
/* v577 預覽：提醒設定重新設計（只在 demo.html?pv=rem 載入，正式 App 不載入）
   使用者：提醒設定「重新設計，為何是停止，應該是清除或是取消？」。上方選版本，畫面換成那個版本的樣子（示範資料，按鈕不會存）。 */
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const R = [   // 示範資料（和示範貓「摩卡」的提醒一樣，自訂提醒是多加的例子）
    { k: 'sel', icon: 'drop', name: '定期血檢', sub: '下次 2027/06/05 · 剩餘 178 天', val: '每 6 個月' },
    { k: 'sel', icon: 'stetho', name: '定期健康檢查', sub: '', val: '不提醒' },
    { k: 'date', icon: 'dropper', name: '體外驅蟲', sub: '點藥 · 剩餘 10 天', val: '2026/12/19' },
    { k: 'date', icon: 'hospital', name: '下次門診', sub: '成功動物醫院 門診 · 剩餘 10 天', val: '2026/12/19' },
    { k: 'own', icon: 'bell', name: '剪指甲', sub: '每 14 天 · 剩餘 6 天', val: '2026/12/15' }
  ];
  const V = [
    ['目前', '現在的樣子：日期後面是「停止」，按了這個提醒就不再出現（其實就是把下次日期清掉）。名稱和格子分兩行，格子靠右。', null],
    ['A 原樣整理', '還是一張卡片、名稱和小字在上一行；下面一行的格子都對齊右邊同一欄（格子 148＋小欄 72）。「停止」改成「清除」，和全 App 日期格一樣；下拉延伸到最右邊。', 'A'],
    ['B 清單＋點進去改', '清單只顯示名稱、下次日期、剩餘天數，點一列打開面板再改（下次日期｜日期｜清除，或間隔｜下拉）。畫面最乾淨，改的時候多點一下。', 'B'],
    ['C 分組＋名稱｜格子同一列', '依種類分成三張卡（區塊標題在卡片外面）：定期檢查（間隔下拉）、下次日期（日期｜清除）、自訂提醒（編輯｜已完成）。每列 64 高，名稱｜格子同一列，和編輯品項一樣（名稱欄比較窄，所以不放圖示）。', 'C']
  ];
  const box = t => `<span class="pr-box">${t}</span>`;
  const sel = t => `<span class="pr-box pr-sel">${t}<i>⌄</i></span>`;
  const clr = '<button type="button" class="pr-clr">清除</button>';
  const name = (r, sub = true) => `<span class="pr-nm"><b>${r.name}</b>${sub && r.sub ? `<small>${r.sub}</small>` : ''}</span>`;
  const add = '<div class="pr-add"><span class="seti">' + ic('plus') + '</span><b>新增提醒</b></div>';
  const ctl = r => r.k === 'sel' ? `<span class="pr-c2">${sel(r.val)}</span>` : r.k === 'date' ? `${box(r.val)}${clr}` : '<span class="pr-c2 pr-two"><button type="button" class="btn sm tint">編輯</button><button type="button" class="btn sm primary">已完成</button></span>';
  const html = {
    A: () => `<div class="card pr-card">${R.map(r => `<div class="pr-a"><div class="pr-top"><span class="seti">${icOf(r.icon)}</span>${name(r)}</div><div class="pr-row"><span></span>${ctl(r)}</div></div>`).join('')}${add}</div>`,
    B: () => `<div class="card pr-card">${R.map((r, i) => `<div class="pr-b" data-i="${i}"><span class="seti">${icOf(r.icon)}</span><span class="pr-nm"><b>${r.name}</b><small>${r.k === 'sel' ? r.val + (r.sub ? ' · ' + r.sub : '') : '下次 ' + r.val + ' · ' + r.sub}</small></span>${ic('chev', 'pr-chev')}</div>`).join('')}${add}</div>`,
    C: () => [['定期檢查', 'sel'], ['下次日期', 'date'], ['自訂提醒', 'own']].map(([t, k]) => `<div class="sethd">${t}</div><div class="card pr-card">${R.filter(r => r.k === k).map(r => `<div class="pr-c">${name(r)}${ctl(r)}</div>`).join('')}${k === 'own' ? add : ''}</div>`).join('')
  };
  const st = document.createElement('style');
  st.textContent = `.pvbar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 6px);z-index:100001;padding:6px;border-radius:14px;background:rgba(30,30,32,.9)}
    .pvbar select{height:36px;width:100%;border-radius:10px;border:0;background:#fff;color:#1b64be;font-size:14px;font-weight:500;padding:0 8px}
    .pvnote{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 84px);z-index:100002;padding:8px 12px;border-radius:12px;background:rgba(30,30,32,.9);color:#fff;font-size:13px;line-height:1.45;pointer-events:none}
    .pvnote b{color:#ffd60a;font-weight:500}
    #app.pr-on{padding-top:56px}
    .pr-card{padding:0 16px !important}
    .pr-card .seti{width:34px;height:34px;flex:none;display:grid;place-items:center;border-radius:9px;background:var(--icon-bg);color:var(--accent-ink)}
    .pr-nm{display:flex;flex-direction:column;min-width:0}.pr-nm b{font-weight:500;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .pr-nm small{font-size:13px;color:var(--text-2);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .pr-box{display:flex;align-items:center;justify-content:center;height:44px;box-sizing:border-box;border:1px solid var(--line);border-radius:10px;background:var(--surface);font-size:16px;color:var(--text)}
    .pr-sel{justify-content:space-between;padding:0 12px}.pr-sel i{font-style:normal;color:var(--text-2)}
    .pr-clr{height:44px;border:0;background:none;color:var(--accent-ink);font:inherit;font-size:15px;padding:0}
    .pr-c2{grid-column:2/4;display:block}.pr-c2 .pr-box{width:100%}
    .pr-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.pr-two .btn{height:44px;margin:0}
    .pr-a{padding:12px 0}.pr-a+.pr-a{border-top:1px solid var(--line)}
    .pr-top{display:flex;align-items:center;gap:12px}
    .pr-row{display:grid;grid-template-columns:minmax(0,1fr) 148px 72px;align-items:center;margin-top:8px}
    .pr-b{display:flex;align-items:center;gap:12px;min-height:64px;cursor:pointer}.pr-b+.pr-b{border-top:1px solid var(--line)}.pr-b .pr-nm{flex:1}
    .pr-chev{width:16px;height:16px;transform:rotate(-90deg);color:var(--text-2);flex:none}
    .pr-c{display:grid;grid-template-columns:minmax(0,1fr) 148px 72px;column-gap:0;align-items:center;min-height:64px;padding:10px 0;box-sizing:border-box}
    .pr-c>.pr-nm{padding-right:8px}.pr-c .pr-c2{grid-column:2/4}
    .pr-c+.pr-c{border-top:1px solid var(--line)}
    .pr-add{display:flex;align-items:center;gap:12px;min-height:56px;border-top:1px solid var(--line);color:var(--accent-ink)}.pr-add b{font-weight:400}
    .pr-ov{position:fixed;inset:0;z-index:100003;background:rgba(0,0,0,.35);display:flex;align-items:flex-end}
    .pr-sh{width:100%;background:var(--bg);border-radius:16px 16px 0 0;padding:16px 16px calc(env(safe-area-inset-bottom) + 12px)}
    .pr-sh h3{margin:0 0 12px;font-size:18px;font-weight:500}
    .pr-sh .pr-card .pr-r{display:grid;grid-template-columns:minmax(0,1fr) 148px 72px;align-items:center;min-height:64px}
    .pr-sh .pr-card .pr-r+.pr-r{border-top:1px solid var(--line)}
    .pr-sh .cbar{display:grid;grid-template-columns:1fr 2fr;gap:12px;margin-top:16px}.pr-sh .cbar .btn{height:48px;margin:0}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = `<select id="pvv" aria-label="版本">${V.map((v, i) => `<option value="${i}">${v[0]}</option>`).join('')}</select>`;
  document.body.append(bar);
  const note = document.createElement('div'); note.className = 'pvnote'; document.body.append(note);
  let vi = 1;
  const sheet = r => {
    const ov = document.createElement('div'); ov.className = 'pr-ov';
    const rows = r.k === 'sel' ? `<div class="pr-r"><span>間隔</span><span class="pr-c2">${sel(r.val)}</span></div>`
      : r.k === 'date' ? `<div class="pr-r"><span>下次日期</span>${box(r.val)}${clr}</div>`
      : `<div class="pr-r"><span>名稱</span><span class="pr-c2">${box(r.name)}</span></div><div class="pr-r"><span>下次日期</span>${box(r.val)}${clr}</div>`;
    ov.innerHTML = `<div class="pr-sh"><h3>${r.name}</h3><div class="card pr-card">${rows}</div><div class="cbar"><button type="button" class="btn">取消</button><button type="button" class="btn primary">儲存</button></div></div>`;
    ov.onclick = e => { if (e.target === ov || e.target.closest('.btn')) ov.remove(); };
    document.body.append(ov);
  };
  const go = async () => {
    document.querySelectorAll('.pr-ov').forEach(x => x.remove());
    const v = V[vi]; note.innerHTML = `<b>${v[0]}</b>：${v[1]}`;
    if (location.hash !== '#/cat/c1/reminders') { location.hash = '#/cat/c1/reminders'; await wait(900); } else { await route(); await wait(200); }
    const app = document.getElementById('app');
    if (!v[2]) { app.classList.remove('pr-on'); return; }
    const sb = app.querySelector('.savebar');
    app.innerHTML = html[v[2]](); app.classList.add('pr-on'); if (sb) app.append(sb);
    app.querySelectorAll('.pr-b').forEach(b => b.onclick = () => sheet(R[+b.dataset.i]));
  };
  bar.querySelector('#pvv').onchange = e => { vi = +e.target.value; go(); };
  window.addEventListener('hashchange', () => { if (location.hash !== '#/cat/c1/reminders') document.getElementById('app')?.classList.remove('pr-on'); });
  bar.querySelector('#pvv').value = vi; setTimeout(go, 1200);
})();
