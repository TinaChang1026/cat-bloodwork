'use strict';
/* 預覽「選單改版」用（只在 demo.html?pv=nav 載入，正式 app 不載入）：
   底部五個選單 貓咪｜紀錄｜庫存｜提醒｜日曆；設定移到貓咪頁右上角；貓咪頁下方「編輯」按鈕。
   庫存＝目前的「物品庫存」、提醒＝目前的「定期事項」（內容不變，只拿掉上方兩個分頁切換）。 */
(() => {
  const nav = document.querySelector('.bottomnav');
  const set = nav.querySelector('[data-nav=settings]');
  const GEAR = set.querySelector('svg').outerHTML;
  set.remove();
  const sup = nav.querySelector('[data-nav=supplies]');
  sup.lastChild.textContent = '庫存';
  const rem = document.createElement('a');
  rem.dataset.nav = 'rem'; rem.href = '#/supplies?tab=care';
  rem.innerHTML = ic('bell') + '提醒';
  sup.after(rem);
  const st = document.createElement('style');
  st.textContent = `.pvedit{display:flex;justify-content:center;margin:16px 0 8px}.pvedit .btn{min-width:120px}`;
  document.head.append(st);

  const fix = () => {
    const h = location.hash || '#/';
    const isSup = /^#\/supplies(\?|$)/.test(h), isRem = isSup && /[?&]tab=care\b/.test(h);
    // 底部選單亮哪一個
    if (/^#\/suppl/.test(h)) nav.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.dataset.nav === (isRem ? 'rem' : 'supplies')));
    if (/^#\/(settings|restore|dups|import)/.test(h)) nav.querySelectorAll('a').forEach(a => a.classList.remove('on'));
    // 庫存／提醒：拿掉上方的分頁切換，標題改名
    if (isSup) { document.querySelector('.suptabs')?.remove(); $('#title').textContent = isRem ? '提醒' : '庫存'; }
    // 設定：從貓咪頁進來，左上角有返回
    if (/^#\/settings$/.test(h)) { const b = $('#back'); b.hidden = false; b.href = '#/'; }
    // 貓咪頁：右上角＝設定，下方＝編輯
    if (/^#\/(\?|$)/.test(h) || h === '#') {
      const ha = $('#hdact');
      if (!emOn()) {
        ha.hidden = false; ha.href = '#/settings'; ha.innerHTML = GEAR; ha.classList.add('hdtune'); ha.classList.remove('emon');
        ha.setAttribute('aria-label', '設定'); ha.onclick = null;
      }
      const ab = $('#app .alertmain b'); if (ab) ab.lastChild.textContent = ' 庫存提醒';
      if (!emOn() && !$('#app .pvedit')) {   // 編輯模式中用下方原本的「取消｜儲存」結束
        const d = document.createElement('div'); d.className = 'pvedit';
        d.innerHTML = '<button type="button" class="btn tint">編輯</button>';
        d.firstChild.onclick = () => emEnter();
        const fab = $('#app .fab'); fab ? fab.before(d) : $('#app').append(d);
      }
    }
  };
  const _render = render;
  render = function (html, opts) { const r = _render(html, opts); try { fix(); } catch (e) { console.error(e); } return r; };
  addEventListener('hashchange', () => setTimeout(fix, 0));
})();
