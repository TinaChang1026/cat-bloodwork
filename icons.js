'use strict';
/* ================= 線條圖示（全 App 共用，SF Symbols 風格） =================
   必須最先載入：其他檔案的資料表（報告類型、紀錄類型、用品類別）存的是圖示名稱，畫面上用 icOf() 轉成 SVG。
   24×24、線寬 1.8、圓角端點；顏色跟著文字顏色（currentColor）。 */
const IC = {
  bolt: '<path d="M13 3 5 14h6l-1 7 8-11h-6l1-7z"/>',
  viewfinder: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M8 9h8M8 12h8M8 15h5"/>',
  more: '<circle cx="12" cy="12" r="9"/><path d="M8 12h.01M12 12h.01M16 12h.01" stroke-width="2.6"/>',
  camera: '<path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.5" r="3.5"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10" r="1.5"/><path d="m21 15-4.5-4.5L8 19"/>',
  folder: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2h7.5A2.5 2.5 0 0 1 21 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5z"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M10.3 3.6a1.8 1.8 0 0 1 3.4 0l.3.9a1.8 1.8 0 0 0 2.5 1l.8-.4a1.8 1.8 0 0 1 2.4 2.4l-.4.8a1.8 1.8 0 0 0 1 2.5l.9.3a1.8 1.8 0 0 1 0 3.4l-.9.3a1.8 1.8 0 0 0-1 2.5l.4.8a1.8 1.8 0 0 1-2.4 2.4l-.8-.4a1.8 1.8 0 0 0-2.5 1l-.3.9a1.8 1.8 0 0 1-3.4 0l-.3-.9a1.8 1.8 0 0 0-2.5-1l-.8.4a1.8 1.8 0 0 1-2.4-2.4l.4-.8a1.8 1.8 0 0 0-1-2.5l-.9-.3a1.8 1.8 0 0 1 0-3.4l.9-.3a1.8 1.8 0 0 0 1-2.5l-.4-.8a1.8 1.8 0 0 1 2.4-2.4l.8.4a1.8 1.8 0 0 0 2.5-1z"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  paste: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4V3h6v1M9 10h6M9 14h6"/>',
  clip: '<path d="M20 11.5 12.5 19a5 5 0 0 1-7-7L13 4.5a3.5 3.5 0 0 1 5 5L10.5 17a2 2 0 0 1-3-3L14 7.5"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
  // 貓咪、紀錄、用品
  cat: '<path d="M5 4.5 8.5 8a9 9 0 0 1 7 0L19 4.5V12a7 7 0 0 1-14 0z"/><path d="M9.5 12.5h.01M14.5 12.5h.01" stroke-width="2.4"/><path d="M11 15.5h2l-1 1z"/>',
  list: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 3h6v2.5H9zM9 10.5h.01M12 10.5h3M9 14.5h.01M12 14.5h3M9 18h.01" />',
  box: '<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
  // 日常紀錄
  fork: '<path d="M6 3v5a2 2 0 0 0 4 0V3M8 10v11M17 21V3c-2.2 1.2-3 4-3 7.5h3"/>',
  glass: '<path d="M6 4h12l-1.5 15.5a1.5 1.5 0 0 1-1.5 1.5H9a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M6.6 10.5h10.8"/>',
  stool: '<path d="M6 20h12a2.5 2.5 0 0 0 0-5H6a2.5 2.5 0 0 0 0 5zM8 15h8a2.5 2.5 0 0 0 0-5H8a2.5 2.5 0 0 0 0 5zM10 10h4a2.5 2.5 0 0 0 0-5h-1.5"/>',
  drops: '<path d="M9 4c-2 3-3.5 5-3.5 7a3.5 3.5 0 0 0 7 0c0-2-1.5-4-3.5-7zM16.5 11c-1.3 2-2.3 3.3-2.3 4.7a2.3 2.3 0 0 0 4.6 0c0-1.4-1-2.7-2.3-4.7z"/>',
  scale: '<path d="M6.5 8h11l2.5 12H4z"/><path d="M9.5 8a2.5 2.5 0 0 1 5 0"/>',
  chart: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="m6.5 15.5 3.5-4 3 2.5 4.5-5.5"/>',
  pills: '<path d="M4.6 12.1a3.6 3.6 0 0 1 0-5.1l2.4-2.4a3.6 3.6 0 0 1 5.1 5.1l-2.4 2.4a3.6 3.6 0 0 1-5.1 0z"/><path d="m6 6 4.5 4.5"/><circle cx="16.5" cy="16.5" r="4"/><path d="M13.7 19.3l5.6-5.6"/>',
  thermo: '<path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z"/><path d="M12 11v6"/>',
  pill: '<path d="M10.2 4.9a5 5 0 0 1 7.1 7.1l-5.3 5.3a5 5 0 0 1-7.1-7.1z"/><path d="m7.5 7.5 7 7"/>',
  hospital: '<path d="M4 20V9l8-5 8 5v11z"/><path d="M12 10v6M9 13h6"/>',
  syringe: '<path d="m17 3 4 4M19 5l-4 4M14 6l4 4M16 8l-8.5 8.5H5v-2.5L13.5 5.5M5 19l-2 2M9 12l1.5 1.5M11.5 9.5 13 11"/>',
  bandage: '<path d="M5.2 13.8 13.8 5.2a3.5 3.5 0 0 1 5 5l-8.6 8.6a3.5 3.5 0 0 1-5-5z"/><path d="M10.5 10.5h.01M13.5 13.5h.01M13.5 10.5h.01M10.5 13.5h.01" stroke-width="2.2"/>',
  doc: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  // 報告類型
  drop: '<path d="M12 3.5C9 7.5 6.5 10.5 6.5 14a5.5 5.5 0 0 0 11 0c0-3.5-2.5-6.5-5.5-10.5z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
  heart: '<path d="M12 20s-8-4.6-8-10.2A4.3 4.3 0 0 1 12 7.5a4.3 4.3 0 0 1 8 2.3C20 15.4 12 20 12 20z"/><path d="M4.5 12.5h4l1.5-2.5 2 4.5 1.5-2h6"/>',
  flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7.3 15h9.4"/>',
  virus: '<circle cx="12" cy="12" r="5"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.9 2.9M15.5 15.5l2.9 2.9M5.6 18.4l2.9-2.9M15.5 8.5l2.9-2.9"/><path d="M10.5 11h.01M13 13.5h.01" stroke-width="2.2"/>',
  dna: '<path d="M7 3c0 4.5 10 4.5 10 9s-10 4.5-10 9M17 3c0 4.5-10 4.5-10 9s10 4.5 10 9M8.5 6.5h7M8.5 17.5h7"/>',
  tube: '<path d="M9 3h6M10 3v14a2 2 0 0 0 4 0V3M10 11h4"/>',
  xray: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M12 6.5v11M9 9h6M8.5 12h7M9 15h6"/>',
  pulse: '<path d="M3 12h4l2.5-6 5 12 2.5-6h4"/>',
  // 用品
  bowl: '<path d="M3 11.5h18a9 9 0 0 1-18 0z"/><path d="M8.5 8.5h.01M12 7h.01M15.5 8.5h.01" stroke-width="2.4"/>',
  can: '<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 11.5c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/>',
  pouch: '<path d="M6 4h12l-1 16H7zM6 8h12M10 12h4"/>',
  fish: '<path d="M3 12c3-4 8-5.5 12-3l4-3v12l-4-3c-4 2.5-9 1-12-3z"/><path d="M8 11.5h.01" stroke-width="2.4"/>',
  bottle: '<path d="M9 3h6v3H9zM8 6h8a1 1 0 0 1 1 1v12.5a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 19.5V7a1 1 0 0 1 1-1zM7 11h10M7 16h10"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19l8-8"/>',
  shield: '<path d="M12 3 5 6v5.5c0 4.5 3 8 7 9.5 4-1.5 7-5 7-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
  litter: '<path d="M3 11h18M4.5 11 6 19h12l1.5-8M7 8h10M9.5 5h5"/>',
  filter: '<path d="M4 5h16l-6 7.5V19l-4 2v-8.5z"/>',
  pad: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 12h16M12 4v16"/>',
  paw: '<circle cx="6.5" cy="10.5" r="1.8"/><circle cx="10" cy="6.5" r="1.8"/><circle cx="14" cy="6.5" r="1.8"/><circle cx="17.5" cy="10.5" r="1.8"/><path d="M8.5 17c0-2.5 1.6-4.5 3.5-4.5s3.5 2 3.5 4.5c0 1.5-1 2.5-2 2.5-.6 0-1-.4-1.5-.4s-.9.4-1.5.4c-1 0-2-1-2-2.5z"/>',
  toy: '<circle cx="12" cy="12" r="8"/><path d="M5 9c4 1 10 1 14 0M5 15c4-1 10-1 14 0"/>',
  // 狀態與操作
  cycle: '<path d="M19.5 10A8 8 0 0 0 5.5 7M4.5 14a8 8 0 0 0 14 3"/><path d="M5 3v4h4M19 21v-4h-4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/>',
  warn: '<path d="M10.3 4.3 2.9 17.5A2 2 0 0 0 4.6 20.5h14.8a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4M12 17h.01"/>',
  calendar: '<rect x="4" y="5" width="16" height="16" rx="2.5"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18.5z"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  cart: '<path d="M3 4h2.5l2 11h10.5l2-8H6.5"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/>',
  zoom: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5M11 8.5v5M8.5 11h5"/>',
  note: '<path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  user: '<circle cx="12" cy="9" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || IC.doc}</svg>`;
// 舊資料（用品）裡存的是 Emoji：對應到新的圖示
const EMOJI_IC = {
  '🧺': 'litter', '🥣': 'bowl', '🥫': 'can', '🍲': 'pouch', '🐟': 'fish', '🧴': 'bottle', '💊': 'pill', '🧸': 'toy', '📦': 'box',
  '🧹': 'cycle', '🌿': 'leaf', '🛡️': 'shield', '🛡': 'shield', '💧': 'filter', '🧻': 'pad', '🐾': 'paw',
};
// 圖示名稱、舊 Emoji 都可以：回傳 SVG；認不得的就照原樣顯示文字
function icOf(v, cls = '') {
  if (!v) return '';
  if (IC[v]) return ic(v, cls);
  if (EMOJI_IC[v]) return ic(EMOJI_IC[v], cls);
  return `<span class="ic-txt">${String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))}</span>`;
}
