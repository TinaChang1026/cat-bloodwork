'use strict';
/* ================= 指標白話小百科 =================
   內容為一般衛教，協助看診前了解，不能取代獸醫診斷。 */
const GLOSSARY = {
  RBC: { what: '紅血球，負責把氧氣送到全身。', hi: ['脫水（血液變濃）', '緊張、興奮時暫時上升'], lo: ['貧血：失血、紅血球被破壞（溶血）', '慢性腎病（腎臟製造的造血荷爾蒙減少）', '慢性發炎、骨髓問題、FeLV 等感染'], tip: '通常和 HCT、HGB 一起看。' },
  HCT: { what: '血液中紅血球所佔的比例，是判斷貧血最常看的指標。', hi: ['脫水', '緊張時脾臟收縮，把紅血球擠進血液'], lo: ['貧血：失血、溶血', '慢性腎病', '慢性疾病、FeLV 等感染'], tip: '貧血時可再看網狀紅血球（RETIC），判斷骨髓有沒有在補充。' },
  HGB: { what: '血紅素，紅血球裡負責攜帶氧氣的蛋白質。', hi: ['脫水', '緊張興奮'], lo: ['貧血（原因同 HCT）'], tip: '變化通常和 HCT 一致。' },
  MCV: { what: '紅血球的平均大小。', hi: ['貧血後骨髓大量補充新生的大紅血球', 'FeLV 感染', '檢體放置太久'], lo: ['缺鐵（多半是長期慢性失血）', '肝臟血管異常（門脈分流）'], tip: '用來分類貧血的類型。' },
  MCH: { what: '每顆紅血球平均含多少血紅素。', hi: ['多半是檢體溶血或血脂高造成的誤差'], lo: ['缺鐵'], tip: '通常和 MCV 一起解讀。' },
  MCHC: { what: '紅血球內血紅素的濃度。', hi: ['多半是檢體溶血或血脂高造成的假性升高'], lo: ['貧血後的大量新生紅血球', '缺鐵'], tip: '單獨異常的臨床意義通常不大。' },
  RETIC: { what: '剛從骨髓釋放的年輕紅血球，代表骨髓的造血反應。', hi: ['貧血時偏高是好事：骨髓有在努力補充（常見於失血、溶血）'], lo: ['貧血卻偏低：骨髓沒有跟上（慢性腎病、慢性疾病、骨髓問題）'], tip: '沒有貧血時，單獨偏高或偏低意義不大。' },
  WBC: { what: '白血球總數，身體的免疫部隊。', hi: ['感染、發炎', '緊張（看醫生、抽血）', '類固醇藥物', '部分腫瘤'], lo: ['嚴重感染時被大量消耗', '病毒：貓瘟、FeLV、FIV', '骨髓抑制、某些藥物'], tip: '要看是哪一種白血球變化，才知道可能的原因。' },
  NEU: { what: '嗜中性球，對抗細菌的第一線白血球。', hi: ['細菌感染、發炎', '緊張', '類固醇'], lo: ['貓瘟', '嚴重感染', '骨髓問題、FeLV／FIV'], tip: '明顯偏低合併發燒、拉肚子要盡快就醫。' },
  LYM: { what: '淋巴球，負責製造抗體和免疫記憶。', hi: ['抽血時緊張興奮（貓很常見）', '慢性抗原刺激、疫苗後', '少數為淋巴瘤'], lo: ['長期壓力或類固醇', '病毒感染', '乳糜胸'], tip: '貓抽血時太緊張，數值常會暫時改變。' },
  MONO: { what: '單核球，負責清除壞死組織和病原。', hi: ['慢性發炎', '組織壞死', '緊張、類固醇'], lo: ['通常沒有臨床意義'], tip: '' },
  EOS: { what: '嗜酸性球，和過敏、寄生蟲有關。', hi: ['寄生蟲：跳蚤、腸道寄生蟲', '過敏：皮膚過敏、氣喘', '嗜酸性球肉芽腫'], lo: ['緊張或類固醇，通常意義不大'], tip: '偏高時可以檢查驅蟲是否確實。' },
  BASO: { what: '嗜鹼性球，數量很少，和過敏、寄生蟲相關。', hi: ['過敏、寄生蟲（同嗜酸性球）'], lo: ['通常沒有臨床意義'], tip: '' },
  PLT: { what: '血小板，負責止血與凝血。', hi: ['發炎', '缺鐵', '緊張'], lo: ['⚠️ 貓的血小板抽血時容易聚集成團，機器常算出「假性偏低」，需看血液抹片確認', '真正偏低：出血消耗、免疫性破壞、骨髓問題、感染'], tip: '偏低但沒有出血症狀時，先和醫生確認是不是血小板聚集。' },
  BUN: { what: '尿素氮，蛋白質代謝後的廢物，由腎臟排出。', hi: ['腎臟負擔（慢性腎病、急性腎損傷）', '脫水', '剛吃飯、高蛋白飲食', '腸胃道出血', '心臟問題使腎臟血流下降'], lo: ['肝功能不佳', '低蛋白飲食', '多喝多尿'], tip: '要和 CREA、SDMA、尿比重一起判斷是不是腎臟問題。' },
  CREA: { what: '肌酸酐，肌肉代謝產生、由腎臟排出的廢物，是評估腎功能的傳統指標。', hi: ['慢性腎病', '急性腎損傷', '脫水', '⚠️ 尿道阻塞（公貓頻繁跑砂盆卻尿不出來是急症）'], lo: ['肌肉量少（老貓、消瘦）——這時可能低估腎臟問題，建議搭配 SDMA'], tip: '腎功能大約要損失 75% 才會明顯升高；甲狀腺亢進也會讓 CREA 被低估。' },
  SDMA: { what: '較新的腎功能指標，比 CREA 更早反映腎臟過濾能力下降，而且不受肌肉量影響。', hi: ['早期腎病（腎功能約損失 25–40% 就可能上升）', '急性腎損傷', '脫水'], lo: ['通常沒有臨床意義'], tip: '單次輕微偏高建議 2–4 週後複驗，持續偏高才較有意義。' },
  PHOS: { what: '磷，骨骼和能量代謝需要的礦物質，由腎臟排出。', hi: ['慢性腎病（磷偏高會加速腎病惡化，所以腎臟處方飼料會限磷）', '幼貓生長期正常偏高', '檢體溶血'], lo: ['糖尿病酮酸中毒治療期間', '營養不良'], tip: '腎貓的磷控制是追蹤重點之一，必要時會加降磷劑。' },
  ALT: { what: '主要存在肝細胞內的酵素，肝細胞受傷時會釋放到血液。', hi: ['肝炎、膽管肝炎', '脂肪肝（胖貓突然不吃東西時要特別小心）', '甲狀腺亢進', '某些藥物、外傷'], lo: ['沒有臨床意義'], tip: '偏高代表肝細胞受損，不等於肝功能變差，需搭配其他指標。' },
  AST: { what: '肝臟和肌肉都有的酵素。', hi: ['肝細胞受損', '肌肉受傷（抽血時掙扎、外傷）', '檢體溶血'], lo: ['沒有臨床意義'], tip: '' },
  ALKP: { what: '鹼性磷酸酶，存在肝膽和骨骼的酵素。貓的 ALKP 很快被代謝，所以輕微上升就值得注意。', hi: ['脂肪肝', '膽管問題', '甲狀腺亢進', '糖尿病', '幼貓骨骼生長'], lo: ['沒有臨床意義'], tip: 'ALKP 高但 GGT 正常時，較常見於脂肪肝。' },
  GGT: { what: '和膽管相關的酵素。', hi: ['膽管肝炎', '膽管阻塞', '胰臟炎連帶影響膽管'], lo: ['沒有臨床意義'], tip: '' },
  TBIL: { what: '總膽紅素，紅血球分解後的產物，由肝臟處理後隨膽汁排出。', hi: ['黃疸：溶血（紅血球大量破壞）、肝病、膽道阻塞', '耳朵內側、牙齦、眼白可能發黃'], lo: ['沒有臨床意義'], tip: '出現黃疸要盡快回診。' },
  TP: { what: '總蛋白，血液中白蛋白和球蛋白的總和。', hi: ['脫水', '慢性發炎或感染（球蛋白上升）'], lo: ['失血', '蛋白質從腸道或腎臟流失', '肝功能下降、營養不良'], tip: '要拆開看白蛋白和球蛋白各自的變化。' },
  ALB: { what: '白蛋白，由肝臟製造，維持血管內的水分並運送物質。', hi: ['幾乎都是脫水'], lo: ['肝臟製造不足', '從腎臟（蛋白尿）或腸道流失', '失血、嚴重發炎'], tip: '過低時可能出現水腫或腹水。' },
  GLOB: { what: '球蛋白，包含抗體等免疫相關蛋白。', hi: ['慢性發炎或感染（例如口炎）', 'FIP（貓傳染性腹膜炎，常伴隨白蛋白／球蛋白比值偏低）', '部分腫瘤'], lo: ['失血', '幼貓', '免疫力低下'], tip: '' },
  NA: { what: '鈉，維持身體水分平衡的電解質。', hi: ['脫水、喝水不足'], lo: ['嘔吐、腹瀉流失', '腎病', '體液過多'], tip: '' },
  K: { what: '鉀，影響肌肉和心臟功能的電解質。', hi: ['⚠️ 尿道阻塞（會影響心跳，是急症）', '急性腎損傷', '檢體溶血造成假性升高'], lo: ['慢性腎病（很常見，可能造成肌肉無力、一直低著頭）', '嘔吐、腹瀉、食慾差', '多尿'], tip: '腎貓常需要補鉀。' },
  CL: { what: '氯，常和鈉一起變化，參與酸鹼平衡。', hi: ['脫水', '某些酸中毒'], lo: ['嘔吐（胃酸流失）'], tip: '' },
  CA: { what: '鈣，骨骼、神經和肌肉功能需要的礦物質。', hi: ['特發性高血鈣（貓常見，和草酸鈣結石有關）', '腫瘤', '腎病', '維生素 D 過量'], lo: ['慢性腎病', '急性胰臟炎', '白蛋白低時總鈣會跟著偏低'], tip: '總鈣異常時，可加驗游離鈣（iCa）更準確。' },
  GLU: { what: '血糖，血液中的葡萄糖。', hi: ['貓在醫院緊張時血糖常會飆高（緊迫性高血糖，可能到 200–300 以上）', '持續偏高要考慮糖尿病'], lo: ['幼貓沒進食', '胰島素過量', '嚴重感染、肝病、腫瘤'], tip: '單次偏高可能只是緊張，可加驗「果糖胺」看過去 1–2 週的平均血糖。' },
  CHOL: { what: '膽固醇。', hi: ['剛吃飯', '糖尿病', '甲狀腺低下', '腎病、膽汁淤積'], lo: ['肝功能差', '營養不良、腸道吸收不良', '甲狀腺亢進'], tip: '' },
  T4: { what: '總甲狀腺素，甲狀腺荷爾蒙。中老年貓（約 8 歲以上）建議定期篩檢甲狀腺亢進。', hi: ['甲狀腺亢進：吃很多卻變瘦、躁動、多喝多尿、嘔吐、心跳快'], lo: ['其他疾病影響（生病時 T4 會被壓低）', '甲亢治療過度', '真正的甲狀腺低下在貓很少見'], tip: '甲亢會讓腎指數被低估，治療後 CREA 可能上升，要一起追蹤。' },
  FPL: { what: '貓胰臟特異性脂肪酶，是目前評估胰臟炎較準確的指標。', hi: ['胰臟炎（貓的症狀常不明顯，可能只是食慾差、精神差、躲起來）', '常和腸炎、膽管炎同時發生（俗稱三體炎）'], lo: ['沒有臨床意義'], tip: '' },
  AMYL: { what: '澱粉酶。在貓用來判斷胰臟炎的參考價值低。', hi: ['腎臟排泄下降（腎病、脫水）', '胰臟問題（參考價值有限）'], lo: ['沒有臨床意義'], tip: '懷疑胰臟炎時以 fPL 較準確。' },
  LIPA: { what: '一般脂肪酶。對貓胰臟炎的專一性不高。', hi: ['胰臟炎', '腎病', '類固醇'], lo: ['沒有臨床意義'], tip: '懷疑胰臟炎時以 fPL 較準確。' },
  WEIGHT: { what: '體重是最容易在家追蹤的健康指標。', hi: ['過胖會增加糖尿病、關節炎、脂肪肝的風險'], lo: ['慢性腎病、甲狀腺亢進、糖尿病、腫瘤、牙齒或口腔疼痛都可能讓貓變瘦'], tip: '成貓在沒有刻意減重下，幾個月內掉 5–10% 就值得和獸醫討論。' },
};

/* ---------- 說明面板 ---------- */
async function openGlossary(key, catId) {
  const items = await getItems();
  const it = key === 'WEIGHT' ? WEIGHT_ITEM : items.find(i => i.key === key);
  if (!it) return;
  const g = GLOSSARY[key];
  let recent = '';
  if (catId) {
    const ctx = await loadCat(catId);
    const pts = ctx ? seriesOf(ctx, key) : [];
    if (pts.length) {
      recent = `<div class="glrecent"><div class="muted small">${esc(ctx.cat.name)} 最近的數值</div>
        ${pts.slice(-3).reverse().map(p => { const f = flagOf(p.raw, p.range || [it.lo, it.hi]);
          return `<div class="row-between"><span>${fmtDate(p.date)}</span><b class="${f ? 'flag-' + f : ''}">${esc(p.raw)} ${esc(it.unit)} ${f ? FLAG_TXT[f] : ''}</b></div>`; }).join('')}
        ${pts.length > 1 ? `<a class="btn sm block" style="margin-top:8px" href="${catURL(catId, { tab: 'charts', item: key })}" data-close>看趨勢圖 ›</a>` : ''}</div>`;
    }
  }
  const list = (arr, cls) => arr?.length ? `<ul class="gl ${cls}">${arr.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const ov = document.createElement('div');
  ov.className = 'sheet-ov';
  ov.innerHTML = `<div class="sheet" role="dialog" aria-label="${esc(it.abbr)} 說明">
    <div class="grab"></div>
    <div class="row-between"><div><h2 style="margin:0">${esc(it.abbr)}</h2><div class="muted">${esc(it.name)}${it.unit ? ` · ${esc(it.unit)}` : ''}${rangeTxt([it.lo, it.hi]) ? ` · 參考 ${rangeTxt([it.lo, it.hi])}` : ''}</div></div>
      <button type="button" class="btn sm" data-close>關閉</button></div>
    ${g ? `<p class="glwhat">${esc(g.what)}</p>
      ${g.hi?.length ? `<div class="glh flag-H">▲ 偏高的常見原因</div>${list(g.hi)}` : ''}
      ${g.lo?.length ? `<div class="glh flag-L">▼ 偏低的常見原因</div>${list(g.lo)}` : ''}
      ${g.tip ? `<div class="note">💡 ${esc(g.tip)}</div>` : ''}`
    : `<p class="muted">這是自訂項目，沒有內建說明。</p>`}
    ${recent}
    <p class="muted small" style="margin-top:14px">以上為一般衛教資訊，幫助你看診前先了解；實際原因需要獸醫綜合症狀、病史和其他檢查判斷。</p>
  </div>`;
  document.body.appendChild(ov);
  document.body.classList.add('noscroll');
  requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); document.body.classList.remove('noscroll'); setTimeout(() => ov.remove(), 220); };
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-close]')) close(); });
}

// 任何帶 data-gloss 的元素點了都會打開說明
document.addEventListener('click', e => {
  const t = e.target.closest('[data-gloss]');
  if (!t) return;
  e.preventDefault(); e.stopPropagation();
  const m = location.hash.match(/#\/cat\/([^?/]+)/);
  openGlossary(t.dataset.gloss, t.dataset.cat || (m && m[1]));
}, true);
