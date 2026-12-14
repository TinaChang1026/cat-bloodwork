'use strict';
/* ================= 檢查重複（#/dups） =================
   掃過所有報告、日常紀錄與體重，把看起來重複的分成一組一組（判斷規則在 core.js dupReportWhy／dupEventWhy：
   同一份醫院資料、同一天且數值大多相同、同一天同樣的體重、同一天內容完全相同）。
   每組預設保留資料最完整的一筆，其他勾選刪除；按刪除前再確認一次。只刪使用者勾選的。 */

// 把會互相重複的連成一組（A=B、B=C → A、B、C 同一組）
function dupGroups(list, why) {
  const parent = list.map((_, i) => i), reason = new Map();
  const find = i => parent[i] === i ? i : (parent[i] = find(parent[i]));
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const w = why(list[i], list[j]);
    if (!w) continue;
    const a = find(i), b = find(j);
    if (a !== b) parent[b] = a;
    if (!reason.has(find(i))) reason.set(find(i), w);
  }
  const m = new Map();
  list.forEach((x, i) => { const r = find(i); if (!m.has(r)) m.set(r, []); m.get(r).push(x); });
  return [...m].filter(([, g]) => g.length > 1).map(([r, g]) => ({ items: g, why: reason.get(r) || [...reason.values()][0] || '' }));
}

async function viewDups() {
  const [cats, reports, events, photos] = await Promise.all(['cats', 'reports', 'events', 'photos'].map(s => dbAll(s)));
  const catName = id => (cats.find(c => c.id === id) || {}).name || '';
  const nAtt = new Map();
  photos.forEach(p => nAtt.set(p.reportId, (nAtt.get(p.reportId) || 0) + 1));
  // 分組：報告依貓；紀錄依貓＋類型（不同貓、不同類型不會重複）
  const by = (list, key) => { const m = new Map(); list.forEach(x => { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return [...m.values()]; };
  const groups = [
    ...by(reports, r => r.catId).flatMap(l => dupGroups(l, dupReportWhy).map(g => ({ ...g, store: 'reports' }))),
    ...by(events, e => e.catId + '|' + e.type).flatMap(l => dupGroups(l, dupEventWhy).map(g => ({ ...g, store: 'events' }))),
  ];
  // 每組保留資料最多的一筆（附件、數值、內容較多；一樣多就留最早建立的）
  const score = (x, s) => (nAtt.get(x.id) || 0) * 1000 + (s === 'reports' ? Object.keys(x.values || {}).length * 10 + (x.extras || []).length + (kindMismatch(x) ? 0 : 5) : String(x.note || '').length > 0 ? 10 : 0) + (x.src ? 1 : 0);
  groups.forEach(g => {
    g.items.sort((a, b) => score(b, g.store) - score(a, g.store) || String(a.createdAt || a.id).localeCompare(String(b.createdAt || b.id)));
    g.date = g.items[0].date || '';
  });
  groups.sort((a, b) => b.date.localeCompare(a.date));
  const del = new Set(groups.flatMap(g => g.items.slice(1).map(x => x.id)));

  const rowHTML = (x, store) => {
    const att = nAtt.get(x.id) || 0, from = x.src ? '醫院 PDF 匯入' : '';
    let t, sub, href;
    if (store === 'reports') {
      t = `${fmtDate(x.date)} ${repTitle(x)}`;
      sub = [`${Object.keys(x.values || {}).length + (x.extras || []).length} 項`, att && `${att} 個附件`, x.clinic, from].filter(Boolean).join(' · ');
      href = `#/report/${x.id}`;
    } else {
      const tp = evType(x.type).label;
      t = `${fmtDate(x.date)}${x.time ? ' ' + x.time : ''} ${x.type === 'weight' && x.value != null ? `體重 ${fmtNum(x.value)} kg` : x.title || tp}`;
      const sm = x.type === 'weight' ? (x.temp ? `體溫 ${x.temp} °C` : '') : evSummary(x);
      sub = [x.type !== 'weight' && x.title ? tp : '', sm, String(x.note || '').split('\n')[0].slice(0, 30), att && `${att} 個附件`, from].filter(Boolean).join(' · ');
      href = `#/event/${x.id}/edit`;
    }
    return `<label class="duprow"><input type="checkbox" data-id="${esc(x.id)}" data-s="${store}" ${del.has(x.id) ? 'checked' : ''}>
      <span class="duptx"><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>
      <a class="duplink" href="${href}">查看</a></label>`;
  };
  // v224 類型可能不對的報告（例如只有 PCR 陰性結果卻存成血液檢查）
  const mis = reports.map(r => ({ r, g: kindMismatch(r) })).filter(x => x.g).sort((a, b) => b.r.date.localeCompare(a.r.date));
  const misHTML = mis.length ? `<div class="card kindfix"><h3>類型可能不對的報告（${mis.length}）</h3>
      
      ${mis.map(({ r, g }) => `<div class="kfrow"><span class="duptx"><b>${esc(catName(r.catId))} · ${fmtDate(r.date)}</b><small>目前：${esc(repTitle(r))}</small><small>建議：${esc(repKind({ kind: g.k }).label)}（${esc(g.why)}）</small></span>
        <span class="kfbtns"><a class="duplink" href="#/report/${esc(r.id)}">查看</a><button type="button" class="btn sm tint" data-fix="${esc(r.id)}" data-k="${g.k}">改成${esc(repKind({ kind: g.k }).label)}</button>
        <button type="button" class="btn sm tint" data-fix="${esc(r.id)}" data-k="${g.k}" data-m="add">加為其他檢查項目</button><button type="button" class="btn sm" data-fix="${esc(r.id)}" data-k="${g.k}" data-m="keep">保留原類型</button></span></div>`).join('')}</div>` : '';
  render(misHTML + `<div class="sethd">重複的資料</div>
    ${groups.length ? `<div class="muted small dupnote">找到 ${groups.length} 組，打勾的會刪除。</div>
      ${groups.map((g, gi) => `<div class="card dupgrp" data-g="${gi}">
        <div class="duphd"><b>${esc(catName(g.items[0].catId))} · ${g.store === 'reports' ? '檢驗報告' : evType(g.items[0].type).label}</b><span class="muted small">${esc(g.why)}</span></div>
        ${g.items.map(x => rowHTML(x, g.store)).join('')}</div>`).join('')}
      
      <div class="savebar"><button type="button" class="btn danger" id="dupdel"></button></div>`
    : `<div class="note ok">${ic('check', 'ic-s')} 沒有找到重複的資料。</div>`}`, { title: '檢查重複', back: '#/settings/data' });
  $$('[data-fix]').forEach(b => b.onclick = async () => {
    const r = await dbGet('reports', b.dataset.fix); if (!r) return;
    const k = b.dataset.k, m = b.dataset.m;   // v345 加為附加類型／維持原本（之後不再提醒）
    if (m === 'add') r.extraKinds = [...(r.extraKinds || []), k];
    else if (m === 'keep') r.kindAck = k;
    else { r.kind = k; if (r.extraKinds) r.extraKinds = r.extraKinds.filter(x => x !== k); }
    if (r.extraKinds) { r.extraKinds = kindsOf(r).slice(1); if (!r.extraKinds.length) delete r.extraKinds; }
    r.updatedAt = new Date().toISOString();
    await dbPut('reports', r); toast(m === 'keep' ? `已維持${repKind(r).label}` : m === 'add' ? `已加上${repKind({ kind: k }).label}` : `已改成${repKind(r).label}`); viewDups();
  });
  if (!groups.length) return;
  const btn = $('#dupdel');
  const count = () => { const n = $$('.dupgrp input:checked').length; btn.textContent = n ? `刪除勾選的 ${n} 筆` : '沒有勾選要刪除的'; btn.disabled = !n; };
  count();
  $$('.dupgrp').forEach(g => g.addEventListener('change', count));
  btn.onclick = async () => {
    const all = [...$$('.dupgrp')].map(g => [...$$('input', g)]);
    if (all.some(l => l.every(c => c.checked))) return alert('每一組至少要留一筆。請在全部打勾的那一組取消一個。');
    const chosen = all.flat().filter(c => c.checked).map(c => ({ id: c.dataset.id, s: c.dataset.s }));
    if (!chosen.length) return;
    // v591 建議 13：看診和平常刪除一樣跳勾選面板（那次量的體重、體溫、血壓可以一起刪）；其他的照舊一次刪
    const visits = (await Promise.all(chosen.filter(c => c.s !== 'reports').map(c => dbGet('events', c.id)))).filter(e => e && e.type === 'visit');
    const vids = new Set(visits.map(v => v.id)), rest = chosen.filter(c => !vids.has(c.id));
    if (rest.length && !await askConfirm(`要刪除 ${rest.length} 筆重複的資料嗎？（連同它們的附件）\n${TRASH_NOTE}`, { ok: '刪除', danger: true })) return;
    btn.disabled = true;
    let n = 0;
    if (rest.length) await withTask('刪除重複的資料', async () => { try {
      for (const [i, c] of rest.entries()) {
        btnBusy(btn, `刪除中 ${i + 1} / ${rest.length}…`);
        if (c.s === 'reports') await deleteReport(c.id); else await deleteEvent(c.id);
        n++;
      }
    } catch (e) { alert('刪除到一半失敗：' + e.message); } });
    for (const v of visits) if ((await openVisitDel(v)).any) n++;
    if (!n) { viewDups(); return; }
    toast(`已刪除 ${n} 筆`);
    viewDups();
  };
}
