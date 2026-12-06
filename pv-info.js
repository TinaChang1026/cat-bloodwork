'use strict';
/* 預覽「貓咪基本資料」重新排版用（只在 demo.html?pv=info 載入，正式 app 不載入）。
   畫面下方切換「目前／改後」：改後＝沒填的列不顯示、每列「名稱｜值靠右｜20px 圖示欄」、疾病史改成和上面一樣的清單。 */
(() => {
  let AFTER = false;
  const waitSeed = async () => { for (let i = 0; i < 60; i++) { try { if (await dbGet('cats', 'c2')) return; } catch {} await new Promise(r => setTimeout(r, 200)); } };
  const seed = async () => {
    await waitSeed();
    const c = await dbGet('cats', 'c2');
    Object.assign(c, { sex: '公（已結紮）', chip: '900012345678901', pedigree: '', recheckMonths: '', checkupMonths: '', reminders: [] });
    await dbPut('cats', c);
    await dbPut('events', { id: 'vv2', catId: 'c2', type: 'visit', date: '2026-10-02', title: '看診', note: '', hist: [{ date: '2026-03-01', text: '上呼吸道感染' }, { date: '2025-12-20', text: '結膜炎' }], desc: '例行檢查' });
  };
  const fix = () => {
    if (!AFTER || document.body.dataset.pvinfo === '1' || !document.querySelector('#app .setkv')) return;
    document.body.dataset.pvinfo = '1';
    document.querySelectorAll('.setkv').forEach(r => { const b = r.querySelector('b'); if (b && b.textContent.trim() === '無') r.remove(); });
    document.querySelectorAll('.setkv').forEach(r => {
      const btn = r.querySelector('.chipcp'); if (btn) { const b = btn.querySelector('b'), i = btn.querySelector('svg'); btn.replaceWith(b); const w = document.createElement('i'); w.className = 'kvic'; if (i) w.append(i); r.append(w); }
      const chev = r.querySelector(':scope > svg'); if (chev) { const w = document.createElement('i'); w.className = 'kvic'; w.append(chev); r.append(w); }
      if (!r.querySelector('.kvic')) { const w = document.createElement('i'); w.className = 'kvic'; r.append(w); }
    });
    const d = document.querySelector('details.cathist');
    if (d) {
      const chev = document.querySelector('.kvic svg')?.outerHTML || '';
      const rows = [...d.querySelectorAll('.vhrow')].map(a => `<a class="setkv" href="#"><span>${a.querySelector('.vnd')?.textContent || ''}</span><b>${a.querySelector('.vtext')?.textContent || ''}</b><i class="kvic">${chev}</i></a>`).join('');
      d.outerHTML = `<div class="sethd">疾病史（整理自看診紀錄）</div><div class="setlist">${rows}</div>`;
    }
    document.querySelectorAll('.setlist').forEach(l => { if (!l.children.length) { if (l.previousElementSibling?.classList.contains('sethd')) l.previousElementSibling.remove(); l.remove(); } });
  };
  const st = document.createElement('style');
  st.textContent = `
  body.pvafter .setkv{display:grid!important;grid-template-columns:auto 1fr 20px;gap:8px;min-height:44px;padding:0 12px 0 16px!important;align-items:center}
  body.pvafter .setkv>b{justify-content:flex-end;text-align:right}
  body.pvafter .kvic{display:grid;place-items:center;width:20px;height:20px;color:var(--accent-ink)}
  body.pvafter .kvic svg{width:16px;height:16px}
  body.pvafter .setkv>span{white-space:nowrap} body.pvafter a.setkv{color:var(--text)}
  .pvbar{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 76px);z-index:9000;display:flex;justify-content:center;gap:6px;padding:6px;border-radius:14px;
    background:rgba(30,30,32,.86);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 6px 24px rgba(0,0,0,.25)}
  .pvbar button{flex:1;height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;font-weight:500}
  .pvbar button.on{background:#fff;color:#1b64be}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'pvbar';
  bar.innerHTML = '<button type="button" data-a="0">目前</button><button type="button" data-a="1">改後</button>';
  document.body.append(bar);
  const mark = () => { bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.a === +AFTER)); document.body.classList.toggle('pvafter', AFTER); };
  const go = async () => {
    delete document.body.dataset.pvinfo;
    location.hash = '#/settings/x'; await new Promise(r => setTimeout(r, 80));
    location.hash = '#/cat/c2/info';
  };
  bar.querySelectorAll('button').forEach(b => b.onclick = () => { AFTER = b.dataset.a === '1'; mark(); go(); });
  let qd = false;
  new MutationObserver(() => { if (qd) return; qd = true; requestAnimationFrame(() => { qd = false; fix(); }); }).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
  mark();
  seed().then(() => setTimeout(go, 600));
})();
