/* Frontend — vanilla JS, no build step.
   Brand name comes ONLY from GET /api/config (never hardcoded here).
   All times 12-hour AM/PM. All amounts in ৳. */
'use strict';

/* ================= Helpers ================= */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function fmtTime(ts) {
  if (!ts) return '';
  const d = new Date(String(ts).replace(' ', 'T'));
  if (isNaN(d)) return esc(String(ts));
  let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0');
  const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
  return h + ':' + m + ' ' + ap;
}
function fmtDate(ts) {
  if (!ts) return '';
  const d = new Date(String(ts).replace(' ', 'T'));
  if (isNaN(d)) return esc(String(ts));
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + fmtTime(ts);
}
function parseTs(ts) {
  if (!ts) return null;
  const d = new Date(String(ts).replace(' ', 'T'));
  return isNaN(d) ? null : d;
}
// Relative time — real inbox-er chat list / notification-er moto: just now, 5m, 2h, 3d, 4mo
function fmtRelative(ts) {
  const d = parseTs(ts);
  if (!d) return '';
  const s = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return m + 'm';
  const h = Math.floor(m / 60);
  if (h < 24) return h + 'h';
  const dd = Math.floor(h / 24);
  if (dd < 30) return dd + 'd';
  const mo = Math.floor(dd / 30);
  if (mo < 12) return mo + 'mo';
  return Math.floor(mo / 12) + 'y';
}
function waitedStr(ts) {
  const d = parseTs(ts);
  if (!d) return '';
  const m = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
  if (m < 1) return 'waited just now';
  if (m < 60) return 'waited ' + m + 'm';
  const h = Math.floor(m / 60);
  if (h < 24) return 'waited ' + h + 'h';
  return 'waited ' + Math.floor(h / 24) + 'd';
}
function fmtMoney(n) {
  if (n == null || n === '' || isNaN(Number(n))) return '[bracket]';
  return '৳' + Number(n).toLocaleString('en-US');
}
function daysOpen(createdAt) {
  if (!createdAt) return 0;
  const d = new Date(String(createdAt).replace(' ', 'T'));
  if (isNaN(d)) return 0;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
}
/* Inline SVG icon set (same paths as public/icons.svg — one minimal
   line-icon set, 24x24, stroke 1.8, currentColor). UI chrome uses these;
   customer message content keeps what the customer typed. */
const ICON = {
  alert: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  alertCircle: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
  arrowLeft: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
  arrowRight: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>',
  ban: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>',
  battery: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="6" width="18" height="12" rx="2" ry="2"/><line x1="23" y1="13" x2="23" y2="11"/></svg>',
  bell: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
  bellOff: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13.73 21a2 2 0 0 1-3.46 0"/><path d="M18.63 13A17.89 17.89 0 0 1 18 8"/><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"/><path d="M18 8a6 6 0 0 0-9.33-5"/><line x1="1" y1="1" x2="23" y2="23"/></svg>',
  book: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  box: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
  bulb: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2z"/></svg>',
  calendar: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
  camera: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
  card: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>',
  cart: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>',
  chart: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
  chat: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
  check: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
  checkCircle: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
  checkDouble: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 12.5l4.5 4.5L16 7"/><path d="M8.5 15.5l1.5 1.5L22 5"/></svg>',
  chevronDown: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
  chevronLeft: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',
  chevronRight: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>',
  clip: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',
  clock: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
  copy: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  dashboard: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>',
  dollar: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
  dot: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" stroke="none"><circle cx="12" cy="12" r="5"/></svg>',
  download: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  edit: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>',
  external: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
  eye: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
  file: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>',
  filter: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>',
  flag: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>',
  flask: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v6L4.5 18a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L14 9V3"/><line x1="7.5" y1="14" x2="16.5" y2="14"/></svg>',
  gift: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>',
  globe: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
  hash: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/></svg>',
  headphones: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>',
  heart: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
  help: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  history: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><polyline points="3 3 3 8 8 8"/><polyline points="12 7 12 12 15 15"/></svg>',
  home: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
  image: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
  inbox: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>',
  info: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
  instagram: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>',
  link: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
  lock: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  logout: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
  mail: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>',
  megaphone: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l18-5v12L3 13v-2z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>',
  menu: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
  mic: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>',
  mobile: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2" width="10" height="20" rx="2" ry="2"/><line x1="11" y1="18" x2="13" y2="18"/></svg>',
  moon: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  more: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" stroke="none"><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/><circle cx="5" cy="12" r="1.6"/></svg>',
  phone: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
  pin: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
  play: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="6 3 20 12 6 21 6 3"/></svg>',
  plug: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 2v6M15 2v6"/><path d="M7 8h10v4a5 5 0 0 1-10 0V8z"/><line x1="12" y1="17" x2="12" y2="22"/></svg>',
  plus: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  qr: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="3" height="3" fill="currentColor" stroke="none"/><rect x="18" y="18" width="3" height="3" fill="currentColor" stroke="none"/><path d="M18 14h3v3"/></svg>',
  receipt: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 2h14a1 1 0 0 1 1 1v18l-2.3-1.5L15.4 21l-2.3-1.5L10.8 21l-2.3-1.5L6.2 21 4 19.5V3a1 1 0 0 1 1-1z"/><line x1="9" y1="7" x2="15" y2="7"/><line x1="9" y1="11" x2="15" y2="11"/></svg>',
  refresh: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>',
  reply: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>',
  robot: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="16" height="12" rx="2"/><circle cx="12" cy="4" r="1.6"/><line x1="12" y1="5.6" x2="12" y2="8"/><line x1="9" y1="13" x2="9.01" y2="13"/><line x1="15" y1="13" x2="15.01" y2="13"/><line x1="9" y1="17" x2="15" y2="17"/></svg>',
  rocket: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>',
  save: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
  search: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
  send: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
  settings: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  shield: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  shirt: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.38 3.46L16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>',
  shop: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
  signal: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg>',
  smile: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>',
  sort: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3"/></svg>',
  sparkle: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/></svg>',
  star: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  starOutline: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  store: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9"/><path d="M9 21v-6h6v6"/><path d="M3 9h18"/></svg>',
  sun: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>',
  tag: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>',
  target: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>',
  thumbsDown: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H6.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3z"/><path d="M17 2h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3"/></svg>',
  thumbsUp: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3z"/><path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>',
  ticket: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><line x1="13" y1="5" x2="13" y2="19"/></svg>',
  trash: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  truck: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>',
  upload: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
  user: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  users: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  video: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>',
  volume: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>',
  wifi: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>',
  x: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  zap: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>'
};
function emptyState(icon, title, text, btnHtml) {
  return '<div class="empty"><div class="empty-icon">' + icon + '</div><h3>' + esc(title) + '</h3>' +
    '<p>' + esc(text) + '</p>' + (btnHtml || '') + '</div>';
}
function asList(data) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    for (const k of ['data', 'items', 'rows', 'results', 'list']) {
      if (Array.isArray(data[k])) return data[k];
    }
    for (const k of ['conversations', 'orders', 'products', 'leads', 'tickets', 'bookings', 'coupons', 'saved_replies', 'savedReplies', 'followups', 'members', 'users', 'rules', 'training', 'customers']) {
      if (Array.isArray(data[k])) return data[k];
    }
  }
  return [];
}
function pick(obj, keys, fallback) {
  if (!obj) return fallback;
  for (const k of keys) if (obj[k] !== undefined && obj[k] !== null) return obj[k];
  return fallback;
}

/* ================= State ================= */
const state = {
  token: localStorage.getItem('ib_token') || '',
  brand: null,           // from /api/config only
  user: null,
  view: 'inbox',
  conversations: [],
  convFilter: 'all',
  convSearch: '',
  convTab: 'open',
  convMine: false,
  convUnanswered: false,
  convSort: 'newest',
  convChannel: '',
  pinnedChats: JSON.parse(localStorage.getItem('ib_pinned_chats') || '[]'),
  notifPeriod: '60d',
  notifTab: 'needs',
  notifChip: 'everything',
  notifSelected: new Set(),
  chLang: 'bn',
  activeConvId: null,
  activeConv: null,
  activeCustomer: null,
  activeMessages: [],
  products: [],
  savedReplies: [],
  settings: {},
  orders: [],
  orderStatus: 'all',
  typingTimer: null,
};

const ORDER_STATUSES = ['Pending', 'On Hold', 'Approved', 'Processing', 'Ready to Ship', 'In Transit', 'Delivered'];
const ORDER_MAIN_STEPS = ['Pending', 'Approved', 'Processing', 'Ready to Ship', 'In Transit', 'Delivered'];
const ORDER_EXTRA_STEPS = ['On Hold', 'Exported', 'Flagged', 'Cancelled'];
// Delivery settings theke asha renamed step name + custom statuses (Orders pills/buttons)
async function loadOrderStatusMeta() {
  const sData = await api('/api/settings', { quiet: true });
  const s = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
  const canon7 = ['Pending', 'On Hold', 'Approved', 'Processing', 'Ready to Ship', 'In Transit', 'Delivered'];
  let names = {};
  try {
    const p = JSON.parse(s.delivery_status_names || 'null');
    if (Array.isArray(p)) p.forEach((v, i) => { if (v && canon7[i]) names[canon7[i]] = v; });
    else if (p && typeof p === 'object') names = p;
  } catch (e) {}
  let extra = {};
  try { const p = JSON.parse(s.delivery_extra_names || 'null'); if (p && typeof p === 'object') extra = p; } catch (e) {}
  let custom = {};
  try { const p = JSON.parse(s.delivery_custom_statuses || 'null'); if (p && typeof p === 'object') custom = p; } catch (e) {}
  state.statusNames = names; state.extraNames = extra; state.customStatuses = custom;
  return { names, extra, custom };
}
function orderStatusLabel(canonical) {
  return (state.statusNames && state.statusNames[canonical]) || (state.extraNames && state.extraNames[canonical]) || canonical;
}
function orderCustomStatuses(step) {
  const c = state.customStatuses || {};
  return Array.isArray(c[step]) ? c[step] : [];
}
function trackProductEvent(id, event) {
  api('/api/products/' + id + '/track', { method: 'POST', body: { event }, quiet: true });
}
const CHANNEL_ICONS = { Messenger: ICON.chat, Instagram: ICON.instagram, WhatsApp: ICON.dot, Website: ICON.globe };
const VIEW_TITLES = {
  overview: 'Overview', inbox: 'Inbox', leads: 'Lead', orders: 'Orders',
  products: 'Products', notifications: 'Notifications', comments: 'Comments',
  savereply: 'Saved Replies', analytics: 'Analytics', calldesk: 'Call Desk',
  tickets: 'Tickets', bookings: 'Bookings', activity: 'Activity',
  announcements: 'Announcements', assistant: 'Assistant', coupons: 'Coupons',
  followups: 'Follow-ups', broadcasts: 'Broadcasts', knowledge: 'Knowledge',
  websitechat: 'Website Chat', aiagent: 'Agent Desk', delivery: 'Delivery',
  posts: 'Posts', channels: 'Channels', business: 'Business Details',
  billing: 'Billing', team: 'Team', videoguide: 'Video Guide',
  help: 'Help', feedback: 'Feedback', device: 'This device', outbox: 'Outbox',
};

/* ================= Toast & modal ================= */
let toastTimer = null;
function toast(msg, kind) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast' + (kind ? ' ' + kind : '');
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3500);
}
function openModal(title, html) {
  $('#modalTitle').textContent = title;
  $('#modalBody').innerHTML = html;
  $('#modalBackdrop').hidden = false;
}
function closeModal() { $('#modalBackdrop').hidden = true; }
$('#modalClose').addEventListener('click', closeModal);
$('#modalBackdrop').addEventListener('click', (e) => { if (e.target === $('#modalBackdrop')) closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

/* ================= API ================= */
function apiHeaders() {
  const h = { 'Content-Type': 'application/json' };
  if (state.token) h['x-demo-token'] = state.token;
  return h;
}
async function api(path, opts) {
  const o = opts || {};
  let res;
  try {
    res = await fetch(path, {
      method: o.method || 'GET',
      headers: apiHeaders(),
      body: o.body ? JSON.stringify(o.body) : undefined,
    });
  } catch (e) {
    setApiPill(false);
    if (!o.quiet) toast('Backend-er sathe connect kora jacche na — server cholche kina check korun.');
    return null;
  }
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  if (!res.ok) {
    const msg = (data && (data.error || data.message)) || ('Request fail hoyeche (' + res.status + ')');
    if (!o.quiet) toast(msg, 'err');
    return null;
  }
  setApiPill(true);
  return data;
}
function setApiPill(ok) {
  const p = $('#apiPill');
  if (!p) return;
  p.classList.toggle('ok', !!ok);
  p.classList.toggle('bad', !ok);
  p.textContent = ok ? '● API OK' : '● API offline';
}

/* ================= Brand / config ================= */
async function loadConfig() {
  const data = await api('/api/config', { quiet: true });
  if (data) {
    state.brand = data;
    const name = data.brandName || data.name || '';
    const tag = data.tagline || '';
    if (name) {
      document.title = name + (tag ? ' — ' + tag : '');
      const lb = $('#loginBrand'); if (lb) lb.textContent = name;
      const bn = $('#brandName'); if (bn) bn.textContent = name;
    }
    if (tag) {
      const lt = $('#loginTagline'); if (lt) lt.textContent = tag;
      const bt = $('#brandTagline'); if (bt) bt.textContent = tag;
    }
  }
  return state.brand;
}

/* ================= Auth ================= */
function showLogin() {
  $('#loginScreen').hidden = false;
  $('#appShell').hidden = true;
}
function showApp() {
  $('#loginScreen').hidden = true;
  $('#appShell').hidden = false;
  switchView(state.view || 'inbox');
  applyBusinessType(); // business type onujayi sidebar (Products/Delivery vs Bookings)
}
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('#loginEmail').value.trim();
  const password = $('#loginPassword').value;
  const err = $('#loginError');
  err.hidden = true;
  const btn = $('#loginBtn');
  btn.disabled = true; btn.textContent = 'Login hocche…';
  const data = await api('/api/login', { method: 'POST', body: { email, password }, quiet: true });
  btn.disabled = false; btn.textContent = 'Login korun';
  if (!data || (!data.token && !data.ok && !data.user)) {
    err.textContent = (data && (data.error || data.message)) ||
      'Login kora gelo na — backend cholche kina check korun, email/password thik ache kina dekhun.';
    err.hidden = false;
    setApiPill(false);
    return;
  }
  state.token = data.token || data.session || '';
  if (state.token) localStorage.setItem('ib_token', state.token);
  state.user = data.user || { name: 'Admin', role: 'Owner', email };
  const me = $('#meName'); if (me && state.user.name) me.textContent = state.user.name;
  const mr = $('#meRole'); if (mr && state.user.role) mr.textContent = state.user.role;
  const meEmail = $('#meEmail'); if (meEmail && state.user.email) meEmail.textContent = state.user.email;
  toast('Welcome! Login hoyeche.', 'ok');
  showApp();
});
$('#logoutBtn').addEventListener('click', () => {
  state.token = '';
  localStorage.removeItem('ib_token');
  state.user = null;
  state.activeConvId = null;
  showLogin();
  toast('Logout hoyeche.');
});

/* ================= Nav ================= */
const VIEW_RENDERERS = {
  overview: renderOverview, inbox: renderInbox, leads: renderLeads,
  orders: renderOrders, products: renderProducts, notifications: renderNotifications,
  comments: renderComments, savereply: renderSaveReply, analytics: renderAnalytics,
  calldesk: renderCallDesk, tickets: renderTickets, bookings: renderBookings,
  activity: renderActivity, announcements: renderAnnouncements,
  assistant: renderAssistant, coupons: renderCoupons, followups: renderFollowups,
  broadcasts: renderBroadcasts, knowledge: renderKnowledge, websitechat: renderWebsiteChat,
  aiagent: renderAiAgent, delivery: renderDelivery, posts: renderPosts,
  channels: renderChannels, business: renderBusinessDetails, billing: renderBilling,
  team: renderTeam, videoguide: renderVideoGuide, help: renderHelp,
  feedback: renderFeedback, device: renderDevice, outbox: renderOutbox,
};
function switchView(view) {
  state.view = view;
  $$('#mainNav .nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  $('#viewTitle').textContent = VIEW_TITLES[view] || view;
  $('#sidebar').classList.remove('open');
  const bd = $('.sidebar-backdrop'); if (bd) bd.remove();
  const fn = VIEW_RENDERERS[view];
  if (fn) fn();
  updateNotifBadge();
  updateAlertBanner();
}
// Notifications sidebar badge — attention (unread) item thakle count dekhay
async function updateNotifBadge() {
  const badge = $('#navNotifBadge');
  if (!badge) return 0;
  const data = await api('/api/notifications', { quiet: true });
  const notes = asList(data);
  const n = notes.filter(x => !x.read).length;
  badge.hidden = n === 0;
  badge.textContent = n > 99 ? '99+' : String(n);
  return n;
}
$$('#mainNav .nav-item').forEach(b => b.addEventListener('click', () => switchView(b.dataset.view)));
$('#hamburger').addEventListener('click', () => {
  const sb = $('#sidebar');
  const open = sb.classList.toggle('open');
  if (open) {
    const bd = document.createElement('div');
    bd.className = 'sidebar-backdrop';
    bd.addEventListener('click', () => { sb.classList.remove('open'); bd.remove(); });
    document.body.appendChild(bd);
  } else {
    const bd = $('.sidebar-backdrop'); if (bd) bd.remove();
  }
});

/* ================= Broadcast ================= */
$('#helpFab').addEventListener('click', () => {
  openModal('সাহায্য ও যোগাযোগ', `
    <p>প্রশ্ন থাকলে Help page-e ১৪৯টি প্রশ্নের উত্তর আছে, আর লাইভ চ্যাটে জিজ্ঞেস করলে আমাদের AI এজেন্ট সাধারণত এক মিনিটের মধ্যে উত্তর দেয়।</p>
    <div class="btn-row">
      <button class="btn" id="fabHelpBtn">Help page খুলুন</button>
      <button class="btn btn-outline" id="fabCloseBtn">বন্ধ করুন</button>
    </div>`);
  $('#fabHelpBtn').addEventListener('click', () => { closeModal(); switchView('help'); });
  $('#fabCloseBtn').addEventListener('click', closeModal);
});
const _bb = $('#broadcastBtn'); if (_bb) _bb.addEventListener('click', () => {
  openModal('Broadcast — 12-ghontar free delivery offer', `
    <p class="muted">Goto 24 ghontay jara message koreche, sobaike ekshathe ei offer pathano hobe. Jara reply dibe, agent nijei bojhe offer-ta kar jonno, kotokkhon-er jonno.</p>
    <form id="broadcastForm">
      <label>Offer message</label>
      <textarea id="bcOffer" required>12 ghontar jonno FREE delivery! Aaj order korlei delivery charge ekdom free. Offer sesh hobe 12 ghonta por.</textarea>
      <label>Offer kotokkhon cholbe (ghonta)</label>
      <input type="number" id="bcHours" value="12" min="1" max="24">
      <div class="btn-row"><button class="btn" type="submit">Sobaike pathan</button>
      <button class="btn btn-outline" type="button" id="bcCancel">Cancel</button></div>
    </form>`);
  $('#bcCancel').addEventListener('click', closeModal);
  $('#broadcastForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = await api('/api/broadcasts', { method: 'POST', body: {
      offer: $('#bcOffer').value.trim(), hours: Number($('#bcHours').value) || 12, audience: 'last-24h',
    }});
    if (data === null) return;
    closeModal();
    toast('Broadcast pathano hoyeche' + (data.sent_count != null ? ' — ' + data.sent_count + ' jon-ke.' : '.'), 'ok');
  });
});

/* ================= Shared loaders ================= */
async function loadProducts() {
  if (state.products.length) return state.products;
  const data = await api('/api/products', { quiet: true });
  state.products = asList(data);
  return state.products;
}
async function loadSavedReplies() {
  if (state.savedReplies.length) return state.savedReplies;
  const data = await api('/api/saved-replies', { quiet: true });
  state.savedReplies = asList(data);
  return state.savedReplies;
}
function statusBadge(status) {
  const s = String(status || '');
  const map = {
    'AI': 'badge-purple', 'Human': 'badge-blue', 'Paused': 'badge-grey',
    'Pending': 'badge-amber', 'On Hold': 'badge-grey', 'Approved': 'badge-blue',
    'Processing': 'badge-blue', 'Ready to Ship': 'badge-purple',
    'In Transit': 'badge-amber', 'Delivered': 'badge-green',
    'open': 'badge-red', 'closed': 'badge-green', 'booked': 'badge-blue',
    'new': 'badge-blue', 'contacted': 'badge-amber', 'lost': 'badge-red', 'won': 'badge-green',
    'pending': 'badge-amber', 'done': 'badge-green', 'live': 'badge-green',
    'draft': 'badge-grey', 'finished': 'badge-grey', 'scheduled': 'badge-blue',
    'requested': 'badge-blue', 'confirmed': 'badge-blue', 'completed': 'badge-green',
    'no-show': 'badge-red', 'cancelled': 'badge-red', 'replied': 'badge-green',
    'hidden': 'badge-grey', 'blocked': 'badge-red', 'ticket': 'badge-purple',
  };
  return '<span class="badge ' + (map[s] || 'badge-grey') + '">' + esc(s) + '</span>';
}
function maskPhone(p) {
  const d = String(p || '').replace(/\D/g, '');
  if (d.length < 7) return p || '';
  return d.slice(0, 4) + '•••••••';
}
function productById(id) { return state.products.find(p => Number(p.id) === Number(id)); }

/* ================= Boot ================= */
(async function boot() {
  await loadConfig();
  initShellExtras();
  if (state.token) {
    // Token thakle API check kore session thik ache kina dekhi
    const me = await api('/api/me', { quiet: true });
    if (me !== null) {
      state.user = me.user || me || { name: 'Admin', role: 'Owner' };
      const meEmail = $('#meEmail'); if (meEmail && state.user.email) meEmail.textContent = state.user.email;
      showApp();
      return;
    }
    state.token = '';
    localStorage.removeItem('ib_token');
  }
  showLogin();
})();

/* ================= INBOX ================= */
async function renderInbox() {
  const view = $('#view');
  const brandName = (state.brand && state.brand.brandName) || 'AI Inbox Flow';
  view.innerHTML = `
    <div class="inbox-head">
      <h1 style="margin:0">Inbox</h1>
      <button class="btn btn-outline btn-sm" id="inboxAlertsBtn">${ICON.bell} Alerts</button>
    </div>
    <div class="inbox-layout">
      <div class="chat-list">
        <div class="chat-list-head">
          <div class="search-wrap">
            <input type="text" id="convSearch" placeholder="Search name, phone or message" value="${esc(state.convSearch)}">
            <kbd class="kbd-hint">/</kbd>
          </div>
          <div class="inbox-tabs" id="convTabs"></div>
          <div class="inbox-chips">
            <button class="filter-chip ${state.convMine ? 'active' : ''}" id="chipMine">${ICON.user} Mine</button>
            <button class="filter-chip ${state.convUnanswered ? 'active' : ''}" id="chipUnanswered">${ICON.chat} Unanswered</button>
            <button class="filter-chip" id="chipFilters">${ICON.settings} Filters</button>
          </div>
          <div class="sort-row">
            <span class="small muted" id="convCountLabel"></span>
            <span style="flex:1"></span>
            <button class="link-btn" id="sortToggle" title="Sort bodlan">${state.convSort === 'newest' ? 'newest first ' + ICON.sort + '' : 'oldest first ' + ICON.sort + ''}</button>
            <button class="icon-btn" id="inboxMoreBtn" title="New / example / how to use">…</button>
          </div>
        </div>
        <div id="chatListItems"></div>
      </div>
      <div class="chat-panel" id="chatPanel">
        <div class="empty"><div class="empty-icon">${ICON.chat}</div><h3>The AI can show you how this works — a real chat, replayed.</h3><p>Baam dik theke ekta chat beche nin, ba niche theke example-ta dekhun.</p>
        <div class="btn-row" style="justify-content:center"><button class="btn btn-sm" id="watchExampleBtn">${ICON.play} Watch an example</button>
        <button class="btn btn-outline btn-sm" id="howToUseBtn">⋮ How to use</button></div></div>
      </div>
      <aside class="history-panel" id="historyPanel">
        <h3>${ICON.user} Customer</h3>
        <p class="muted small">Chat khulle ekhane oi customer-er info, team note, AI assistant, lead, follow-up ar booking dekhabe.</p>
      </aside>
    </div>`;
  $('#inboxAlertsBtn').addEventListener('click', () => switchView('notifications'));
  $('#convSearch').addEventListener('input', (e) => { state.convSearch = e.target.value; renderChatList(); });
  $('#chipMine').addEventListener('click', (e) => { state.convMine = !state.convMine; e.currentTarget.classList.toggle('active', state.convMine); renderChatList(); });
  $('#chipUnanswered').addEventListener('click', (e) => { state.convUnanswered = !state.convUnanswered; e.currentTarget.classList.toggle('active', state.convUnanswered); renderChatList(); });
  $('#chipFilters').addEventListener('click', () => {
    openModal('Chat filters', `
      <label>Channel</label>
      <select id="fltChannel"><option value="">Sob channel</option>${['Messenger', 'Instagram', 'WhatsApp', 'Website'].map(ch => `<option ${state.convChannel === ch ? 'selected' : ''}>${ch}</option>`).join('')}</select>
      <label>Status</label>
      <select id="fltStatus"><option value="">Sob</option>${['AI', 'Human'].map(s => `<option ${state.convFilter === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <div class="btn-row"><button class="btn" id="fltApply">Apply korun</button>
      <button class="btn btn-outline" id="fltClear">Clear korun</button></div>`);
    $('#fltApply').addEventListener('click', () => {
      state.convChannel = $('#fltChannel').value;
      state.convFilter = $('#fltStatus').value || 'all';
      closeModal(); renderChatList();
    });
    $('#fltClear').addEventListener('click', () => {
      state.convChannel = ''; state.convFilter = 'all'; state.convMine = false; state.convUnanswered = false;
      closeModal(); renderInbox();
    });
  });
  $('#sortToggle').addEventListener('click', () => {
    state.convSort = state.convSort === 'newest' ? 'oldest' : 'newest';
    $('#sortToggle').innerHTML = state.convSort === 'newest' ? 'newest first ' + ICON.sort : 'oldest first ' + ICON.sort;
    renderChatList();
  });
  $('#inboxMoreBtn').addEventListener('click', () => {
    openModal('⋮ Inbox menu', `
      <div class="list-row"><div class="list-row-main"><strong>${ICON.chat} New chat</strong><p>Number janle WhatsApp-e, na janle page theke message pathan.</p></div>
      <button class="btn btn-sm" id="newChatGo">Khulun</button></div>
      <div class="list-row"><div class="list-row-main"><strong>${ICON.cart} New sale</strong><p>Ekta order toiri korun.</p></div>
      <button class="btn btn-sm" id="newSaleGo">Khulun</button></div>
      <div class="list-row"><div class="list-row-main"><strong>${ICON.calendar} Add booking</strong><p>Appointment book korun.</p></div>
      <button class="btn btn-sm" id="newBookingGo">Khulun</button></div>
      <div class="list-row"><div class="list-row-main"><strong>${ICON.play} Watch an example</strong><p>Ekta asol chat replay kore dekhun.</p></div>
      <button class="btn btn-sm" id="newExampleGo">Dekhun</button></div>
      <div class="list-row"><div class="list-row-main"><strong>⋮ How to use</strong><p>Inbox kivabe chalaben.</p></div>
      <button class="btn btn-sm" id="newHowGo">Khulun</button></div>`);
    $('#newChatGo').addEventListener('click', () => { closeModal(); openNewChatModal(); });
    $('#newSaleGo').addEventListener('click', async () => { closeModal(); await loadProducts(); openOrderForm(); });
    $('#newBookingGo').addEventListener('click', () => { closeModal(); switchView('bookings'); });
    $('#newExampleGo').addEventListener('click', () => { closeModal(); showExampleChat(); });
    $('#newHowGo').addEventListener('click', () => { closeModal(); showHowToUse(); });
  });
  const _web = $('#watchExampleBtn');
  if (_web) _web.addEventListener('click', showExampleChat);
  const _hub = $('#howToUseBtn');
  if (_hub) _hub.addEventListener('click', showHowToUse);
  await loadConversations();
  renderChatList();
  if (state.activeConvId) openChat(state.activeConvId);
}
// "/" chaple inbox search-e focus (real inbox-er shortcut)
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && state.view === 'inbox' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName || '')) {
    const s = $('#convSearch');
    if (s) { e.preventDefault(); s.focus(); }
  }
});
function showExampleChat() {
  openModal('' + ICON.play + ' Example chat — replay', `
    <div class="chat-body" style="background:var(--surface-muted);border-radius:10px;min-height:0">
      <div class="msg-row msg-row-customer"><span class="avatar avatar-sm">R</span><div class="msg msg-customer">Assalamu Alaikum, Panjabi-ta ki stock-e ache?<span class="msg-time">10:00 AM</span></div></div>
      <div class="msg msg-agent-first">Wa Alaikum Assalam Rahim bhai! Ji, Panjabi stock-e ache. Size M, L, XL — daam ৳2,250. Kon size lagbe apnar?<span class="msg-time">10:01 AM ${ICON.check}${ICON.check} Seen</span></div>
      <div class="msg-row msg-row-customer"><span class="avatar avatar-sm">R</span><div class="msg msg-customer">L size lagbe. Delivery charge koto?<span class="msg-time">10:02 AM</span></div></div>
      <div class="msg msg-agent-next">Dhaka-r vitore delivery charge ৳70, Dhakar baire ৳100. COD available. Apnar thikana-ta dile order-ta confirm kore dicchi.<span class="msg-time">10:02 AM ${ICON.check}${ICON.check} Seen</span></div>
    </div>
    <p class="small muted" style="margin-top:10px">AI age seen dey, tarpor typing, tarpor naam dhore salam diye uttor dey — thik manusher moto. Uttor na janle age jiggesh kore, tarpor team-er kache pathay.</p>`);
}
function showHowToUse() {
  openModal('⋮ How to use the Inbox', `
    <p><strong>1.</strong> Baam dik theke chat beche nin — dan dike customer-er puro history dekhabe.</p>
    <p><strong>2.</strong> Reply box-e likhun, ba <code>/</code> likhe Save Reply beche nin.</p>
    <p><strong>3.</strong> Agent reply chaile ${ICON.sparkle} Agent reply chap din — se seen ${ICON.arrowRight} typing ${ICON.arrowRight} reply dibe.</p>
    <p><strong>4.</strong> Nije uttor dite chaile <code>.</code> likhun — AI chup thakbe. Arekta <code>.</code>-te abar agent.</p>
    <p><strong>5.</strong> Order banate chaile chat-er product card-e "Eti nite chai" chap din.</p>
    <p><strong>6.</strong> Chat sesh hole ${ICON.check} Done chap din — Done tab-e chole jabe.</p>`);
}


async function loadConversations() {
  const data = await api('/api/conversations', { quiet: true });
  state.conversations = asList(data);
  const totalUnread = state.conversations.reduce((a, c) => a + (Number(c.unread) || 0), 0);
  const acc = $('#allChatsCount'); if (acc) acc.textContent = 'ALL CHATS (' + state.conversations.length + ')';
  const nav = $('#navUnread');
  if (nav) { nav.hidden = totalUnread === 0; nav.textContent = totalUnread > 99 ? '99+' : String(totalUnread); }
  return state.conversations;
}

function convCustomer(c) {
  return c.customer || c.customer_name ? (c.customer || { name: c.customer_name, phone: c.phone }) : null;
}
function convName(c) {
  const cust = convCustomer(c);
  return pick(c, ['customer_name', 'name']) || (cust && cust.name) || '[bracket — naam nei]';
}
function filteredConvs() {
  const q = state.convSearch.trim().toLowerCase();
  const me = (state.user && state.user.name) || 'Admin';
  let list = state.conversations.filter(c => {
    const done = Number(c.done) === 1;
    if (state.convTab === 'waiting' && !(Number(c.unread) > 0 && !done)) return false;
    if (state.convTab === 'unread' && !(Number(c.unread) > 0)) return false;
    if (state.convTab === 'open' && done) return false;
    if (state.convTab === 'done' && !done) return false;
    if (state.convMine && (c.assignee || '') !== me) return false;
    if (state.convUnanswered && !(Number(c.unread) > 0 && (c.last_sender === 'customer' || (!c.last_sender && Number(c.unread) > 0)))) return false;
    if (state.convChannel && c.channel !== state.convChannel) return false;
    if (state.convFilter === 'AI' && c.status !== 'AI') return false;
    if (state.convFilter === 'Human' && c.status !== 'Human') return false;
    if (q) {
      const hay = [convName(c), pick(c, ['phone', 'customer_phone'], ''), pick(c, ['last_message'], ''), String(c.id)].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const pinned = new Set(state.pinnedChats.map(Number));
  list.sort((a, b) => {
    const pa = pinned.has(Number(a.id)) ? 0 : 1, pb = pinned.has(Number(b.id)) ? 0 : 1;
    if (pa !== pb) return pa - pb;
    const ta = parseTs(a.updated_at) || new Date(0), tb = parseTs(b.updated_at) || new Date(0);
    return state.convSort === 'newest' ? tb - ta : ta - tb;
  });
  return list;
}
function convTabCounts() {
  const all = state.conversations;
  return {
    waiting: all.filter(c => Number(c.unread) > 0 && Number(c.done) !== 1).length,
    unread: all.filter(c => Number(c.unread) > 0).length,
    open: all.filter(c => Number(c.done) !== 1).length,
    done: all.filter(c => Number(c.done) === 1).length,
  };
}
function renderChatList() {
  const box = $('#chatListItems');
  if (!box) return;
  // Tabs (Waiting / Unread / Open N / Done) — real inbox-er moto
  const tabsBox = $('#convTabs');
  if (tabsBox) {
    const counts = convTabCounts();
    const tabs = [['waiting', 'Waiting'], ['unread', 'Unread'], ['open', 'Open'], ['done', 'Done']];
    tabsBox.innerHTML = tabs.map(([t, label]) => {
      const n = counts[t];
      return `<button class="inbox-tab ${state.convTab === t ? 'active' : ''}" data-t="${t}">${label}${t === 'open' ? ' ' + n : (n ? ' ' + n : '')}</button>`;
    }).join('');
    $$('.inbox-tab', tabsBox).forEach(b => b.addEventListener('click', () => {
      state.convTab = b.dataset.t;
      renderChatList();
    }));
  }
  const list = filteredConvs();
  const lbl = $('#convCountLabel');
  if (lbl) lbl.textContent = list.length + (list.length === 1 ? ' chat' : ' chats');
  if (!list.length) {
    box.innerHTML = emptyState('' + ICON.inbox + '', 'No chats here yet.', state.conversations.length ? 'Search/filter bodle abar dekhun.' : 'Ekhono kono chat ashe ni. Customer message korlei ekhane dekhabe.');
    return;
  }
  const pinned = new Set(state.pinnedChats.map(Number));
  box.innerHTML = list.map(c => {
    const sender = c.last_sender || (Number(c.unread) > 0 ? 'customer' : 'agent');
    const preview = sender === 'agent' ? 'AI: ' + (c.last_message || '') : sender === 'human' ? 'You: ' + (c.last_message || '') : (c.last_message || '');
    const labels = (c.customer && c.customer.labels) || '';
    return `
    <div class="chat-item ${Number(c.id) === Number(state.activeConvId) ? 'active' : ''}" data-id="${c.id}">
      <span class="avatar">${esc(convName(c).charAt(0) || '?')}</span>
      <div class="chat-item-main">
        <div class="chat-item-top"><strong>${esc(convName(c))}</strong><span class="chat-time">${fmtRelative(c.updated_at || c.last_message_at)}</span></div>
        <p class="chat-last">${esc(preview)}</p>
        <div class="chat-meta">
          ${pinned.has(Number(c.id)) ? '<span title="Pinned">' + ICON.pin + '</span>' : ''}
          ${labels ? '<span title="Label: ' + esc(labels) + '">' + ICON.tag + '</span>' : ''}
          ${Number(c.unread) > 0 ? '<span class="unread-badge">' + Number(c.unread) + '</span>' : '<span class="read-tick" title="Read">' + ICON.check + '' + ICON.check + '</span>'}
        </div>
      </div>
    </div>`;
  }).join('');
  $$('.chat-item', box).forEach(el => el.addEventListener('click', () => openChat(Number(el.dataset.id))));
}


async function openChat(id) {
  state.activeConvId = id;
  const conv = state.conversations.find(c => Number(c.id) === Number(id));
  state.activeConv = conv || { id };
  renderChatList();
  const panel = $('#chatPanel');
  panel.innerHTML = '<div class="empty"><div class="empty-icon">' + ICON.history + '</div><p>Chat khulche…</p></div>';
  const data = await api('/api/conversations/' + id, { quiet: true });
  const msgs = asList(data && (data.messages || data));
  const detail = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  const customer = detail.customer || convCustomer(conv) || {};
  state.activeCustomer = customer;
  state.activeConv = Object.assign({}, conv, detail.conversation || detail, { id });
  state.activeMessages = msgs;
  renderChatPanel(msgs);
  renderHistoryPanel(customer, id, detail);
  // unread clear
  if (conv && Number(conv.unread) > 0) {
    conv.unread = 0;
    api('/api/conversations/' + id + '/read', { method: 'POST', quiet: true });
    renderChatList();
  }
}

function renderChatPanel(msgs) {
  const c = state.activeConv;
  const cust = state.activeCustomer || {};
  const panel = $('#chatPanel');
  const aiOff = cust.ai_off === 1 || cust.ai_off === true;
  const done = Number(c.done) === 1;
  const pinned = new Set(state.pinnedChats.map(Number));
  const isPinned = pinned.has(Number(c.id));
  const openList = state.conversations.filter(x => Number(x.done) !== 1);
  const idx = openList.findIndex(x => Number(x.id) === Number(c.id));
  const nextLeft = idx >= 0 ? openList.length - idx - 1 : openList.length;
  const aiAnswering = c.status === 'AI' && !aiOff;
  panel.innerHTML = `
    <div class="chat-head">
      <span class="avatar">${esc(convName(c).charAt(0) || '?')}</span>
      <div class="chat-head-main">
        <div class="chat-head-name"><strong>${esc(convName(c))}</strong>
          <span class="verified-tick" title="Verified">${ICON.check}</span>
          <span class="badge-msg">${esc((c.channel || 'Messenger').toUpperCase())}</span>
          ${aiAnswering ? '<span class="badge-ai">' + ICON.robot + ' AI answering</span>' : (c.status === 'Human' ? '<span class="badge-human">' + ICON.user + ' Human answering</span>' : '<span class="badge-grey">AI off</span>')}
        </div>
        <span class="small muted">${cust.phone ? esc(cust.phone) + ' • ' : ''}${c.assignee ? 'Assigned: ' + esc(c.assignee) + ' • ' : ''}${done ? '' + ICON.check + ' Done' : 'Open'}</span>
      </div>
      <div class="chat-head-actions">
        <button class="btn btn-sm" id="doneBtn">${done ? '' + ICON.reply + ' Reopen' : '' + ICON.check + ' Done'}</button>
        <button class="btn btn-outline btn-sm" id="laterBtn">Later…</button>
        <button class="btn btn-outline btn-sm" id="nextBtn" ${nextLeft > 0 ? '' : 'disabled'}>Next ${nextLeft} left ›</button>
        <button class="btn btn-outline btn-sm" id="takeoverBtn">Take over ▾</button>
        <button class="btn btn-outline btn-sm" id="assignBtn">Assign</button>
        <button class="icon-btn" id="searchInChatBtn" title="Chat-e khujun">${ICON.search}</button>
        <button class="icon-btn" id="pinBtn" title="${isPinned ? 'Unpin' : 'Pin'}">${isPinned ? '' + ICON.pin + '' : '' + ICON.pin + ''}</button>
        <button class="icon-btn" id="moreBtn" title="Aro">…</button>
        <button class="icon-btn" id="closeChatBtn" title="Bondho korun">×</button>
      </div>
    </div>
    <div class="chat-body" id="chatBody"></div>
    <div class="reply-box">
      <div class="slash-list" id="slashList" hidden></div>
      <div class="suggested" id="suggestedBox" hidden></div>
      <div class="composer">
        <button class="composer-btn" id="plusBtn" title="New / attach">+</button>
        <button class="composer-btn" id="agentReplyBtn" title="Agent reply">${ICON.sparkle}</button>
        <button class="composer-btn" id="attachBtn" title="Photo attach">${ICON.image}</button>
        <button class="composer-btn" id="emojiBtn" title="Emoji">${ICON.smile}</button>
        <input id="replyInput" type="text" placeholder="Type a reply…" autocomplete="off">
        <button class="composer-send" id="sendBtn" title="Send">${ICON.send}</button>
        <button class="composer-mic" id="micBtn" title="Voice note">${ICON.mic}</button>
      </div>
      <div class="composer-hint small muted">“.” likhle AI chup thake, arekta “.”-te abar agent.
        <button class="link-btn" id="simulateBtn">${ICON.chat} Customer message (simulate)</button>
        <span style="float:right">AI ${aiOff ? 'off — ei customer-er jonno' : 'on'}</span></div>
    </div>`;
  const body = $('#chatBody');
  if (!msgs.length) {
    body.innerHTML = emptyState('' + ICON.chat + '', 'Ekhono kono message nei', 'Customer message korlei ekhane dekhabe. Niche theke reply pathate parben.');
  } else {
    let aiCount = 0;
    let lastDay = '';
    body.innerHTML = msgs.map(m => {
      const day = (m.created_at || '').slice(0, 10);
      const div = day && day !== lastDay ? `<div class="chat-day">${day === new Date().toISOString().slice(0, 10) ? 'Today' : fmtDate(m.created_at).split(' ').slice(0, 3).join(' ')}</div>` : '';
      lastDay = day || lastDay;
      const aIdx = (m.sender === 'agent') ? aiCount++ : -1;
      return div + renderMessage(m, aIdx);
    }).join('');
  }
  body.scrollTop = body.scrollHeight;

  $('#doneBtn').addEventListener('click', async () => {
    const r = await api('/api/conversations/' + c.id, { method: 'PATCH', body: { done: done ? 0 : 1 } });
    if (r === null) return;
    c.done = done ? 0 : 1;
    state.activeConv.done = c.done;
    toast(done ? 'Chat abar khola holo.' : 'Chat Done kora hoyeche.', 'ok');
    renderChatList();
    renderChatPanel(state.activeMessages || []);
  });
  $('#laterBtn').addEventListener('click', () => {
    openModal('Later…', `
      <p class="muted small">Chat-ta pore abar dekhte chaile reminder bosan — notification-e asbe।</p>
      <div class="btn-row" style="flex-direction:column;align-items:stretch">
        <button class="btn btn-outline" data-remind="1 ghonta por">1 ghonta por</button>
        <button class="btn btn-outline" data-remind="Agamikal sokal 10 tay">Agamikal sokal 10 tay</button>
        <button class="btn btn-outline" data-remind="Pore (custom)">Pore — custom time</button>
      </div>`);
    $$('[data-remind]').forEach(b => b.addEventListener('click', async () => {
      const time = b.dataset.remind;
      if (time === 'Pore (custom)') {
        closeModal();
        openModal('Chat reminder', `
          <form id="remindForm">
            <label>Kokhon mone korate hobe?</label>
            <input type="datetime-local" id="remindAt" required>
            <label>Note (optional)</label>
            <input type="text" id="remindNote" placeholder="jemon: Delivery-r por follow-up">
            <div class="btn-row"><button class="btn" type="submit">Reminder bosan</button></div>
          </form>`);
        $('#remindForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const r = await api('/api/conversations/' + c.id + '/remind', { method: 'POST', body: { time: $('#remindAt').value, note: $('#remindNote').value } });
          if (r === null) return;
          closeModal(); toast('Reminder bosano hoyeche.', 'ok'); updateNotifBadge();
        });
        return;
      }
      const r = await api('/api/conversations/' + c.id + '/remind', { method: 'POST', body: { time } });
      if (r === null) return;
      closeModal(); toast('Reminder bosano hoyeche — ' + time + '.', 'ok'); updateNotifBadge();
    }));
  });
  $('#nextBtn').addEventListener('click', () => {
    if (nextLeft <= 0) { toast('Ar kono open chat nei.'); return; }
    const next = openList[idx + 1] || openList[0];
    if (next) openChat(Number(next.id));
  });
  $('#takeoverBtn').addEventListener('click', () => {
    const isHuman = c.status === 'Human';
    openModal('Take over', `
      <p class="muted small">${isHuman ? 'Chat ekhon apnar hate — AI chup ache।' : 'Chat ekhon AI-er hate — se uttor dicche।'}</p>
      <div class="btn-row" style="flex-direction:column;align-items:stretch">
        ${isHuman ? '<button class="btn" id="toAiBtn">' + ICON.robot + ' Agent-er hate firiye din</button>'
          : '<button class="btn" id="toHumanBtn">' + ICON.user + ' Ami nije uttor dibo (AI chup)</button>'}
        <button class="btn btn-outline" id="toCancelBtn">Cancel</button>
      </div>`);
    $('#toCancelBtn').addEventListener('click', closeModal);
    const toHuman = $('#toHumanBtn'), toAi = $('#toAiBtn');
    if (toHuman) toHuman.addEventListener('click', async () => { closeModal(); await toggleDotTakeover(); });
    if (toAi) toAi.addEventListener('click', async () => { closeModal(); await toggleDotTakeover(); });
  });
  $('#assignBtn').addEventListener('click', async () => {
    const team = await api('/api/team', { quiet: true });
    const members = asList(team);
    openModal('Assign', `
      <p class="muted small">Chat-ta kar dayitte thakbe?</p>
      <div class="btn-row" style="flex-direction:column;align-items:stretch">
        ${members.map(m => `<button class="btn btn-outline" data-assign="${esc(m.name || '')}">${esc(m.name || '')} <span class="small muted">(${esc(m.role || '')})</span></button>`).join('')}
        <button class="btn btn-outline" data-assign="">Unassign korun</button>
      </div>`);
    $$('[data-assign]').forEach(b => b.addEventListener('click', async () => {
      const r = await api('/api/conversations/' + c.id, { method: 'PATCH', body: { assignee: b.dataset.assign } });
      if (r === null) return;
      c.assignee = b.dataset.assign;
      state.activeConv.assignee = b.dataset.assign;
      closeModal();
      toast(b.dataset.assign ? 'Chat ' + b.dataset.assign + '-ke deoa hoyeche.' : 'Assign sorano hoyeche.', 'ok');
      renderChatList();
      renderChatPanel(state.activeMessages || []);
    }));
  });
  $('#searchInChatBtn').addEventListener('click', () => {
    openModal('Chat-e khujun', `
      <form id="chatSearchForm"><label>Shobdo likhun</label>
      <input id="chatSearchQ" placeholder="jemon: daam">
      <div class="btn-row"><button class="btn" type="submit">Khujun</button></div></form>`);
    $('#chatSearchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = $('#chatSearchQ').value.trim().toLowerCase();
      closeModal();
      if (!q) return;
      let found = 0;
      $$('#chatBody .msg').forEach(el => {
        const hit = (el.dataset.text || el.textContent || '').toLowerCase().includes(q);
        el.classList.toggle('msg-highlight', hit);
        if (hit) found++;
      });
      if (!found) { toast('Ei chat-e "' + q + '" pelam na.'); return; }
      const first = $('#chatBody .msg-highlight');
      if (first) first.scrollIntoView({ block: 'center' });
      toast(found + ' ta message-e pelam.');
    });
  });
  $('#pinBtn').addEventListener('click', () => {
    const set = new Set(state.pinnedChats.map(Number));
    if (set.has(Number(c.id))) set.delete(Number(c.id)); else set.add(Number(c.id));
    state.pinnedChats = Array.from(set);
    localStorage.setItem('ib_pinned_chats', JSON.stringify(state.pinnedChats));
    toast(set.has(Number(c.id)) ? 'Chat pin kora hoyeche — list-er upore thakbe.' : 'Pin sorano hoyeche.', 'ok');
    renderChatList();
    renderChatPanel(state.activeMessages || []);
  });
  $('#moreBtn').addEventListener('click', () => {
    openModal('⋮ Aro', `
      <div class="list-row"><div class="list-row-main"><strong>${ICON.file} Transcript copy korun</strong><p>Puro chat-er lekha copy hobe.</p></div>
      <button class="btn btn-sm" id="moreCopy">Copy</button></div>
      <div class="list-row"><div class="list-row-main"><strong>${ICON.box} Order dekhun</strong><p>Ei customer-er sob order.</p></div>
      <button class="btn btn-sm" id="moreOrders">Khulun</button></div>
      <div class="list-row"><div class="list-row-main"><strong>⋮ How to use</strong><p>Inbox kivabe chalaben.</p></div>
      <button class="btn btn-sm" id="moreHow">Khulun</button></div>`);
    $('#moreCopy').addEventListener('click', () => {
      const txt = (state.activeMessages || []).map(m => `[${fmtTime(m.created_at)}] ${m.sender}: ${m.text}`).join('\n');
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast('Transcript copy hoyeche.', 'ok'), () => toast('Copy kora gelo na.'));
      else toast('Clipboard support nei.');
      closeModal();
    });
    $('#moreOrders').addEventListener('click', () => { closeModal(); switchView('orders'); });
    $('#moreHow').addEventListener('click', () => { closeModal(); showHowToUse(); });
  });
  $('#closeChatBtn').addEventListener('click', () => {
    state.activeConvId = null;
    state.activeConv = null;
    renderInbox();
  });
  $('#plusBtn').addEventListener('click', () => {
    openModal('+ New', `
      <div class="list-row"><div class="list-row-main"><strong>${ICON.chat} New chat</strong><p>Number janle WhatsApp-e, na janle page theke message pathan.</p></div>
      <button class="btn btn-sm" id="plusNewChat">Khulun</button></div>
      <div class="list-row"><div class="list-row-main"><strong>${ICON.cart} New sale</strong><p>Ekta order toiri korun.</p></div>
      <button class="btn btn-sm" id="plusNewSale">Khulun</button></div>
      <div class="list-row"><div class="list-row-main"><strong>${ICON.calendar} Add booking</strong><p>Appointment book korun.</p></div>
      <button class="btn btn-sm" id="plusBooking">Khulun</button></div>
      <div class="list-row"><div class="list-row-main"><strong>${ICON.clip} Product card attach</strong><p>Chat-e product-er card pathan.</p></div>
      <button class="btn btn-sm" id="plusAttach">Khulun</button></div>`);
    $('#plusNewChat').addEventListener('click', () => { closeModal(); openNewChatModal(); });
    $('#plusNewSale').addEventListener('click', async () => { closeModal(); await loadProducts(); openOrderForm(); });
    $('#plusBooking').addEventListener('click', () => { closeModal(); switchView('bookings'); });
    $('#plusAttach').addEventListener('click', () => { closeModal(); openAttachModal(); });
  });
  $('#agentReplyBtn').addEventListener('click', () => triggerAgentReply());
  $('#emojiBtn').addEventListener('click', () => {
    openModal('Emoji', `<div style="font-size:28px;line-height:2;text-align:center">
      ${['😊', '😂', '❤️', '👍', '🙏', '😍', '🎉', '👏', '🙂', '🌸', '✨', '👌'].map(e => `<span class="emoji-pick" data-e="${e}" style="cursor:pointer;padding:4px">${e}</span>`).join('')}
    </div>`);
    $$('.emoji-pick').forEach(el => el.addEventListener('click', () => {
      const inp = $('#replyInput');
      inp.value = (inp.value || '') + el.dataset.e;
      inp.focus();
      closeModal();
    }));
  });
  $('#micBtn').addEventListener('click', () => toast('Voice note record kora demo-te nei — text likhe pathan.'));
  $('#sendBtn').addEventListener('click', () => sendHumanReply());
  const _inp = $('#replyInput');
  _inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); sendHumanReply(); }
  });
  _inp.addEventListener('input', onReplyInput);
  $('#simulateBtn').addEventListener('click', simulateCustomerMessage);
  loadProducts();
  loadSavedReplies();
}
function openAttachModal() {
  openModal('Photo attach', '<p class="muted">Photo attach korte product-er chobi beche nin, ba pore upload korun.</p>' +
    '<div class="product-grid">' + state.products.map(p => `<div class="product-card-grid" data-pid="${p.id}"><div class="pc-photo">${photoHtml(p.photo)}</div><div class="pc-body"><div class="pc-name">${esc(p.name)}</div><div class="pc-price">${fmtMoney(p.price)}</div></div></div>`).join('') + '</div>');
  $$('#modalBody .product-card-grid').forEach(el => el.addEventListener('click', () => {
    closeModal();
    appendMessage({ sender: 'human', type: 'product-card', text: '', product_id: Number(el.dataset.pid) });
    toast('Product card chat-e deoa hoyeche.', 'ok');
  }));
}
function renderMessage(m, agentIdx) {
  const sender = m.sender || m.from || 'customer';
  const type = m.type || 'text';
  const text = m.text || m.message || '';
  // Customer-er pathano chobi (URL/path) hole chobi dekhaw, na hole text.
  const bodyHtml = (type === 'photo' && isRealPhoto(text)) ? `<img class="msg-photo-img" src="${esc(text)}" alt="Customer photo">` : esc(text);
  if (type === 'product-card') {
    const p = productById(m.product_id) || state.products.find(x => x.name === text) || null;
    if (p) {
      return `<div class="product-card"><div class="pc-photo">${photoHtml(p.photo)}</div><div class="pc-body">
        <div class="pc-name">${esc(p.name)} ${p.name_bn ? '(' + esc(p.name_bn) + ')' : ''}</div>
        <div class="pc-price">দাম ${fmtMoney(p.price)}${p.code ? ' · কোড ' + esc(p.code) : ''}</div>
        <div class="small muted">Size: ${p.size ? esc(p.size) : '—'} • Stock: ${p.stock != null ? p.stock : '—'}</div>
        <div class="btn-row"><button class="btn btn-sm" onclick="window.__ibWant(${p.id})">এটি নিতে চাই</button>
        <button class="btn btn-outline btn-sm" onclick="window.__ibDetails(${p.id})">বিস্তারিত</button></div></div></div>`;
    }
  }
  if (type === 'bill') {
    let b = null;
    try { b = JSON.parse(text); } catch (_) { b = null; }
    if (b && b.order_number) return billCardHtml(b);
    return `<div class="bill-block"><h4>${ICON.receipt} Bill</h4>${esc(text)}</div>`;
  }
  if (type === 'rating') {
    let r = null;
    try { r = JSON.parse(text); } catch (_) { r = null; }
    const oid = r ? r.order_id : 0;
    const onum = r ? r.order_number : '';
    return `<div class="msg ${sender === 'agent' ? (agentIdx === 0 ? 'msg-agent-first' : 'msg-agent-next') : 'msg-customer'}" data-rating-order="${oid}">
      <div>আমাদের সেবা কেমন লেগেছে? একটি রেটিং দিন </div>
      <div class="btn-row" style="margin-top:8px"><button class="btn btn-sm" onclick="window.__ibRate(${oid}, '${esc(onum)}')">${ICON.star} Rate us</button></div>
      <span class="msg-time">${fmtTime(m.created_at)} <span class="msg-seen">${ICON.check}${ICON.check} Seen</span></span></div>`;
  }
  // System note (dot takeover, reminder) — majhkhane choto kore
  if (sender === 'system') {
    return `<div class="msg-system">${esc(text)}<span class="msg-time">${fmtTime(m.created_at)}</span></div>`;
  }
  const tag = type !== 'text' ? '<span class="msg-type-tag">' + (type === 'voice' ? ICON.mic + ' Voice note' : type === 'photo' ? ICON.image + ' Photo' : esc(type)) + '</span>' : '';
  if (sender === 'customer') {
    const initial = ((state.activeCustomer && state.activeCustomer.name) || '?').charAt(0);
    return `<div class="msg-row msg-row-customer"><span class="avatar avatar-sm">${esc(initial)}</span><div class="msg msg-customer" data-sender="${esc(sender)}" data-type="${esc(type)}" data-text="${esc(text)}" data-at="${esc(m.created_at || '')}">${tag}${bodyHtml}<span class="msg-time">${fmtTime(m.created_at)}</span></div></div>`;
  }
  if (sender === 'human') {
    return `<div class="msg msg-human" data-sender="${esc(sender)}" data-type="${esc(type)}" data-text="${esc(text)}" data-at="${esc(m.created_at || '')}">${tag}${bodyHtml}<span class="msg-time">${fmtTime(m.created_at)} <span class="msg-seen">${ICON.check}${ICON.check} Seen</span></span></div>`;
  }
  // AI reply — prothom-ta pale yellow/cream, porer-gulo light blue (real inbox)
  const cls = (agentIdx === 0) ? 'msg-agent-first' : 'msg-agent-next';
  return `<div class="msg ${cls}" data-sender="${esc(sender)}" data-type="${esc(type)}" data-text="${esc(text)}" data-at="${esc(m.created_at || '')}">${tag}${bodyHtml}<span class="msg-time">${fmtTime(m.created_at)} <span class="msg-seen">${ICON.check}${ICON.check} Seen</span></span></div>`;
}

// Bill card — chat-er bill message (JSON payload) + public order page-er sathe eki
// content: header band, 4-step status, placed/item, deliver-to, item, totals.
function billCardHtml(b) {
  const shop = esc(b.shop || ((state.brand && state.brand.shopName) || 'AI Inbox Flow'));
  const brand = esc((state.brand && state.brand.brandName) || 'AI Inbox Flow');
  const st = b.steps || {};
  const step = (done, label) => `<div style="flex:1;text-align:center"><div style="height:6px;border-radius:3px;background:${done ? '#C3F53C' : '#E4E2D8'}"></div><div style="font-size:10px;margin-top:5px;color:${done ? '#17181A' : '#9AA0A6'};font-weight:${done ? 700 : 400}">${label}</div></div>`;
  const items = (b.items || []).map(it => `<div class="bill-item-row"><div class="bill-item-ph">${photoHtml(it.photo, 'bill-img')}</div>
    <div><div class="bill-item-nm">${esc(it.name)}</div><div class="small muted">${it.qty} × ৳${it.price}${it.code ? ' · ' + esc(it.code) : ''}</div></div>
    <div class="bill-item-pr">৳${it.qty * it.price}</div></div>`).join('');
  return `<div class="bill-card">
    <div class="bill-head"><div><div class="bill-shop">${shop}</div><div class="bill-shop-sub">Official shop page</div></div>
    <div class="bill-ord"><small>ORDER</small><b>#${esc(String(b.order_number || '').replace(/^IB-/, ''))}</b></div></div>
    <div class="bill-body">
    <div class="bill-status-label">ORDER STATUS</div>
    <div class="bill-steps">${step(st.confirmed, 'Confirmed')}${step(st.packed, 'Packed')}${step(st.onway, 'On the way')}${step(st.delivered, 'Delivered')}</div>
    <div class="bill-placed"><span>Placed ${esc(b.placed || '')}</span><span>${b.itemCount || 1} item</span></div>
    <div class="bill-sec">DELIVER TO</div>
    <div class="bill-deliver">${esc(b.deliverTo.name)}<br>${esc(b.deliverTo.phone)}<br>${esc(b.deliverTo.address)}</div>
    ${items}
    <div class="bill-row"><span>Subtotal</span><span>৳${b.subtotal}</span></div>
    ${b.discount ? `<div class="bill-row"><span>Discount</span><span>− ৳${b.discount}</span></div>` : ''}
    <div class="bill-row"><span>Delivery</span><span class="${b.deliveryFree ? 'bill-free' : ''}">${b.deliveryFree ? 'Free' : '৳' + b.delivery}</span></div>
    <div class="bill-total-box"><div><b>Total</b><small>Cash on delivery</small></div><b>৳${b.total}</b></div>
    <div class="bill-dotted"></div>
    <div class="bill-thanks"><p>Thank you for shopping with ${shop}</p><p class="muted small">Questions? Just reply in this chat.</p><p class="muted small">◆ Powered by ${brand}</p></div>
    ${b.orderUrl ? `<a class="btn btn-outline btn-sm" href="${esc(b.orderUrl)}" target="_blank" rel="noopener" style="margin-top:10px">Order status dekhun ${ICON.arrowRight}</a>` : ''}
    </div></div>`;
}

// Rating modal — "Rate us" tap korle: shop logo, 5 star (Poor›Great),
// comment (0/400), Submit (star na dile grey), privacy footer.
window.__ibRate = function (orderId, orderNumber) {
  openRatingModal(orderId, orderNumber);
};
function openRatingModal(orderId, orderNumber) {
  const shop = (state.brand && state.brand.shopName) || 'AI Inbox Flow';
  const brand = (state.brand && state.brand.brandName) || 'AI Inbox Flow';
  let stars = 0;
  openModal('', `
    <div style="text-align:center">
      <div class="rate-shop">${ICON.store}</div>
      <h3 style="margin:8px 0 2px">আমাদের সাথে অভিজ্ঞতা কেমন ছিল?</h3>
      <p class="muted small">Order ${esc(orderNumber || '')} · ${esc(shop)}</p>
      <div id="rateStars" style="font-size:34px;letter-spacing:6px;cursor:pointer;margin:10px 0 2px">
        ${[1, 2, 3, 4, 5].map(n => `<span data-star="${n}" style="color:#D8D5C8">${ICON.star}</span>`).join('')}
      </div>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#6B7280;max-width:280px;margin:0 auto"><span>Poor</span><span>Great</span></div>
      <textarea id="rateComment" rows="3" maxlength="400" placeholder="কিছু বলতে চান?" style="margin-top:14px"></textarea>
      <div style="text-align:right;font-size:12px;color:#6B7280"><span id="rateCount">0</span>/400</div>
      <div class="btn-row" style="justify-content:center;margin-top:10px"><button class="btn" id="rateSubmit" disabled>Submit</button></div>
      <p class="muted small" style="margin-top:14px">Your response will be sent directly to ${esc(shop)} and Facebook. View <a href="/privacy" target="_blank" rel="noopener">${esc(shop)}'s privacy policy</a>.</p>
      <p class="muted small">${ICON.star} Page review hisebe public page-e dekhano hobe.</p>
    </div>`);
  const paint = () => {
    $$('#rateStars [data-star]').forEach(s => { s.style.color = Number(s.dataset.star) <= stars ? '#EAB308' : '#D8D5C8'; });
    $('#rateSubmit').disabled = stars === 0;
  };
  $$('#rateStars [data-star]').forEach(s => s.addEventListener('click', () => { stars = Number(s.dataset.star); paint(); }));
  $('#rateComment').addEventListener('input', e => { $('#rateCount').textContent = e.target.value.length; });
  $('#rateSubmit').addEventListener('click', async () => {
    if (!stars) return;
    const r = await api('/api/reviews', { method: 'POST', body: { order_id: orderId, stars, text: $('#rateComment').value.trim() } });
    if (r === null) return;
    closeModal();
    toast(`ধন্যবাদ! ${stars}-star rating page review hisebe deoa hoyeche.`, 'ok');
    // Chat-e rating message-ta "deoa hoyeche" hisebe chinnito koro
    const el = document.querySelector(`[data-rating-order="${orderId}"]`);
    if (el) el.innerHTML = `<div>ধন্যবাদ! ${ICON.star.repeat(stars)} rating deoa hoyeche — page review hisebe dekhano hobe।</div><span class="msg-time">${fmtTime(new Date().toISOString())}</span>`;
  });
}

function appendMessage(m) {
  const body = $('#chatBody');
  if (!body) return;
  state.activeMessages.push(m);
  const empty = $('.empty', body);
  if (empty) body.innerHTML = '';
  // Prothom agent reply cream, porer-gulo light blue (real inbox)
  const aIdx = m.sender === 'agent' ? state.activeMessages.filter(x => x.sender === 'agent').length - 1 : -1;
  body.insertAdjacentHTML('beforeend', renderMessage(m, aIdx));
  body.scrollTop = body.scrollHeight;
}
function showTyping() {
  const body = $('#chatBody');
  if (!body || $('#typingInd')) return;
  body.insertAdjacentHTML('beforeend', '<div class="typing" id="typingInd"><span></span><span></span><span></span></div>');
  body.scrollTop = body.scrollHeight;
}
function hideTyping() { const t = $('#typingInd'); if (t) t.remove(); }

async function sendHumanReply() {
  const input = $('#replyInput');
  const text = input.value.trim();
  if (!text) return;
  if (text === '.') { input.value = ''; toggleDotTakeover(); return; }
  const id = state.activeConvId;
  const r = await api('/api/conversations/' + id + '/messages', { method: 'POST', body: { sender: 'human', type: 'text', text } });
  if (r === null) return;
  appendMessage({ sender: 'human', type: 'text', text, created_at: new Date().toISOString() });
  input.value = '';
  $('#slashList').hidden = true; $('#suggestedBox').hidden = true;
  loadConversations().then(() => renderChatList()); // preview update (latest message)
}
async function toggleDotTakeover() {
  const c = state.activeConv;
  if (!c) return;
  const toHuman = c.status !== 'Human';
  const r = await api('/api/conversations/' + c.id, { method: 'PATCH', body: { status: toHuman ? 'Human' : 'AI' } });
  if (r === null) return;
  c.status = toHuman ? 'Human' : 'AI';
  state.activeConv.status = c.status;
  toast(toHuman ? '"." — AI chup thakbe, apni nije uttor dicchen.' : '"." — chat abar agent-er hate gelo.', 'ok');
  openChat(c.id);
}
async function triggerAgentReply(lastText, opts) {
  const id = state.activeConvId;
  if (!id) return;
  showTyping();
  const body = lastText ? { text: lastText } : {};
  if (opts && opts.photoDataUrl) { body.photoDataUrl = opts.photoDataUrl; body.filename = opts.filename || ''; }
  const data = await api('/api/conversations/' + id + '/agent-reply', { method: 'POST', body, quiet: true });
  hideTyping();
  if (data === null) { toast('Agent reply ante parlam na — backend check korun.', 'err'); return; }
  const reply = pick(data, ['reply', 'text', 'message'], '');
  if (data.blocked) { toast(data.blocked); return; }
  if (!reply && !data.card && !data.cards && !data.bill) { toast('Agent eibar kono reply dilo na (practice mode / AI off / human takeover hote pare).'); return; }
  // Product card age, tarpor bill, tarpor text, tarpor rating (live flow-er krom)
  if (data.card) appendMessage({ sender: 'agent', type: 'product-card', text: data.card.name, product_id: data.card.id, created_at: new Date().toISOString() });
  if (data.bill) appendMessage({ sender: 'agent', type: 'bill', text: JSON.stringify(data.bill), created_at: new Date().toISOString() });
  if (reply) appendMessage({ sender: 'agent', type: 'text', text: reply, created_at: new Date().toISOString() });
  // Ekadhik option: pasapasi card (carousel) — text-er pore, followUp-er age
  if (data.cards) data.cards.forEach(c => appendMessage({ sender: 'agent', type: 'product-card', text: c.name, product_id: c.id, created_at: new Date().toISOString() }));
  // Clarify-then-defer: dwitiyo bubble (team-er kache pathano)
  if (data.followUp) appendMessage({ sender: 'agent', type: 'text', text: data.followUp, created_at: new Date().toISOString() });
  if (data.rating) appendMessage({ sender: 'agent', type: 'rating', text: JSON.stringify(data.rating), created_at: new Date().toISOString() });
  if (data.notifyTeam) updateNotifBadge();
  loadConversations().then(() => renderChatList()); // chat-list preview = latest AI message
  if (data.source) toast('Agent reply: ' + data.source + (data.cost === 0 ? ' • khoroch ৳0' : ''), 'ok');
}
function simulateCustomerMessage() {
  openModal('Customer message (simulate)', `
    <p class="muted">Test korar jonno customer hisebe ekta message likhun — ba chobi pathan — tarpor agent seen ${ICON.arrowRight} typing ${ICON.arrowRight} reply dibe.</p>
    <form id="simForm">
      <label>Customer message</label>
      <input type="text" id="simText" placeholder="jemon: Daam koto?">
      <label style="margin-top:10px">ba chobi pathan (product-er chobi)</label>
      <input type="file" id="simPhoto" accept="image/*">
      <div class="btn-row"><button class="btn" type="submit">Pathan + Agent reply</button></div>
    </form>`);
  $('#simForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = $('#simText').value.trim();
    const file = $('#simPhoto').files && $('#simPhoto').files[0];
    if (!text && !file) { toast('Message ba chobi — ekta dite hobe.', 'err'); return; }
    closeModal();
    const id = state.activeConvId;
    if (file) {
      // Chobi: data URL hisebe agent-reply-te pathao — AI catalogue-er chobi-r
      // sathe miliye dekhbe (hubhu mille card, na mille kachakachi + jiggasa).
      const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
      appendMessage({ sender: 'customer', type: 'photo', text: dataUrl, created_at: new Date().toISOString() });
      await new Promise(res => setTimeout(res, 600));
      await triggerAgentReply(text || '', { photoDataUrl: dataUrl, filename: file.name });
      return;
    }
    const r = await api('/api/conversations/' + id + '/messages', { method: 'POST', body: { sender: 'customer', type: 'text', text }, quiet: true });
    if (r === null) { toast('Customer message pathano gelo na.', 'err'); return; }
    appendMessage({ sender: 'customer', type: 'text', text, created_at: new Date().toISOString() });
    // seen › typing › reply (manusher moto)
    await new Promise(res => setTimeout(res, 600));
    await triggerAgentReply(text);
  });
}
async function onReplyInput(e) {
  const v = e.target.value;
  const list = $('#slashList');
  const sug = $('#suggestedBox');
  if (!v.startsWith('/')) { list.hidden = true; sug.hidden = true; return; }
  const q = v.slice(1).toLowerCase();
  const replies = await loadSavedReplies();
  const matches = replies.filter(r => (r.trigger_text || '').toLowerCase().includes(q) || (r.reply_text || '').toLowerCase().includes(q));
  if (!matches.length) { list.hidden = true; sug.hidden = true; return; }
  list.hidden = false;
  list.innerHTML = matches.slice(0, 8).map(r => `<div class="slash-item" data-id="${r.id}"><strong>/${esc((r.trigger_text || '').split('|')[0])}</strong><small>${esc(r.reply_text || '')}</small></div>`).join('');
  $$('.slash-item', list).forEach(el => el.addEventListener('click', () => {
    const r = replies.find(x => Number(x.id) === Number(el.dataset.id));
    if (!r) return;
    $('#replyInput').value = r.reply_text || '';
    list.hidden = true;
    sug.hidden = false;
    sug.innerHTML = '<strong>Suggested reply:</strong><br>' + esc(r.reply_text || '') + '<br><button class="btn btn-sm" id="useSug">Use kore pathan</button>';
    $('#useSug').addEventListener('click', () => sendHumanReply());
  }));
  const top = matches[0];
  sug.hidden = false;
  sug.innerHTML = '<strong>Suggested reply:</strong> ' + esc(top.reply_text || '');
}

function openNewChatModal() {
  openModal('New chat', `
    <p class="muted small">Number janle WhatsApp-e pathano hobe, na janle page theke message pathano hobe.</p>
    <form id="newChatForm">
      <label>Customer-er naam</label><input id="ncName" required>
      <label>Mobile number</label><input id="ncPhone" placeholder="01XXXXXXXXX" required>
      <label>Channel</label><select id="ncChannel"><option>WhatsApp</option><option>Messenger</option><option>Instagram</option><option>Website</option></select>
      <label>Prothom message</label><input id="ncText" required placeholder="jemon: Assalamu Alaikum">
      <div class="btn-row"><button class="btn" type="submit">Chat shuru korun</button></div>
    </form>`);
  $('#newChatForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await api('/api/conversations', { method: 'POST', body: {
      name: $('#ncName').value.trim(), phone: $('#ncPhone').value.trim(),
      channel: $('#ncChannel').value, text: $('#ncText').value.trim(),
    }});
    if (r === null) return;
    closeModal(); toast('Notun chat toiri hoyeche.', 'ok');
    await loadConversations(); renderChatList();
    if (r && r.id) openChat(Number(r.id));
  });
}

/* ---- Customer history (right panel) ---- */
/* ---- Customer panel (right side, real inbox-er moto) ---- */
async function renderHistoryPanel(customer, convId, detail) {
  const panel = $('#historyPanel');
  if (!panel) return;
  const cust = customer || {};
  const custId = cust.id || (state.activeConv && state.activeConv.customer_id);
  let detailObj = detail || {};
  if (custId) {
    const d = await api('/api/customers/' + custId, { quiet: true });
    if (d && typeof d === 'object') detailObj = Object.assign({}, detailObj, d.customer || d);
  }
  const c = Object.assign({}, cust, detailObj);
  const conv = state.activeConv || {};
  const orders = asList(detailObj.orders) || [];
  let mineOrders = orders;
  if (!mineOrders.length && custId) {
    const all = await api('/api/orders?customer_id=' + custId, { quiet: true });
    mineOrders = asList(all).filter(o => Number(o.customer_id) === Number(custId));
  }
  const leads = asList(detailObj.leads) || [];
  let myFollowups = [];
  try {
    const fu = await api('/api/followups', { quiet: true });
    myFollowups = asList(fu).filter(f => (f.phone && c.phone && String(f.phone) === String(c.phone)) || (f.customer_name && c.name && f.customer_name === c.name));
  } catch (e) { /* ignore */ }
  let myBookings = [];
  try {
    const bk = await api('/api/bookings', { quiet: true });
    myBookings = asList(bk).filter(b => (b.phone && c.phone && String(b.phone) === String(c.phone)) || (b.customer_name && c.name && b.customer_name === c.name));
  } catch (e) { /* ignore */ }
  const hiddenNote = c.hidden_note || c.hiddenNote || '';
  const note = c.note || '';
  const labels = (c.labels || '').split(',').map(x => x.trim()).filter(Boolean);
  const returnRisk = /return|ferot/i.test(hiddenNote + ' ' + note);
  const blocked = Number(c.do_not_contact) === 1;
  const aiOff = c.ai_off === 1 || c.ai_off === true;
  const firstSeen = c.first_seen || c.created_at;
  panel.innerHTML = `
    <div class="rp-section">
      <div class="rp-customer">
        <span class="avatar avatar-lg">${esc((c.name || convName(conv) || '?').charAt(0))}</span>
        <div class="rp-customer-main">
          <strong>${esc(c.name || convName(conv))}</strong>
          <p class="small muted">${c.phone ? esc(c.phone) : 'No phone or email on record yet.'}${c.channel ? ' · ' + esc(c.channel) : ''}</p>
          <p class="small muted">First seen ${firstSeen ? fmtRelative(firstSeen) : '—'} · active ${conv.updated_at ? fmtRelative(conv.updated_at) : 'just now'} · ${c.gender === 'female' ? 'female' : 'male'}</p>
        </div>
      </div>
      <div class="rp-labels">
        ${labels.map(l => `<span class="rp-label-chip">${ICON.tag} ${esc(l)}</span>`).join('')}
        <button class="btn btn-outline btn-sm" id="addLabelBtn">+ Add a label</button>
      </div>
    </div>
    <div class="rp-section">
      <h4>Team note</h4>
      <p class="small">${esc(note) || 'Kono note nei.'}</p>
      ${hiddenNote ? '<h4>Hidden team note (customer dekhbe na)</h4><div class="note-box">' + esc(hiddenNote) + '</div>' : ''}
      <div class="btn-row"><button class="btn btn-outline btn-sm" id="editNoteBtn">Note bodlan</button></div>
    </div>
    <div class="rp-section assistant-card">
      <h4>${ICON.robot} Assistant</h4>
      <div class="asst-block"><span class="asst-label">SUMMARY</span>
        <p class="small" id="asstSummary">No summary yet — press Summarize.</p>
        <button class="btn btn-outline btn-sm" id="asstSummaryBtn">Summarize</button></div>
      <div class="asst-block"><span class="asst-label">REPLY</span>
        <p class="small muted">Drafts into the reply box below.</p>
        <button class="btn btn-outline btn-sm" id="asstDraftBtn">Suggest reply</button></div>
      <div class="asst-block"><span class="asst-label">ASK</span>
        <input id="asstAskInput" placeholder="Ask about this customer… e.g. did we quote a price?">
        <div class="btn-row"><button class="btn btn-sm" id="asstAskBtn">Ask</button></div>
        <p class="small" id="asstAskAnswer"></p></div>
    </div>
    <div class="rp-section">
      <h4>Lead</h4>
      ${leads.length ? '<ul>' + leads.map(l => `<li>${esc(l.want || '')} — ${esc(l.status || '')}</li>`).join('') + '</ul>' : '<p class="small muted">Kono lead nei.</p>'}
      <div class="btn-row"><button class="btn btn-outline btn-sm" id="rpAddLead">+ Add lead</button></div>
    </div>
    <div class="rp-section">
      <h4>Follow-ups</h4>
      ${myFollowups.length ? '<ul>' + myFollowups.map(f => `<li>${esc(f.message || '')} <span class="small muted">(${fmtRelative(f.due_at)})</span></li>`).join('') + '</ul>' : '<p class="small muted">Kono follow-up nei.</p>'}
      <p class="small"><a href="#" id="rpGoFollowups">Follow-ups khulun ${ICON.arrowRight}</a></p>
    </div>
    <div class="rp-section">
      <h4>Bookings</h4>
      ${myBookings.length ? '<ul>' + myBookings.map(b => `<li>${esc(b.item || '')} — ${esc(b.when_text || '')} • ${esc(b.status || '')}</li>`).join('') + '</ul>' : '<p class="small muted">No booking for this customer yet.</p>'}
      <div class="btn-row"><button class="btn btn-outline btn-sm" id="rpAddBooking">+ Add booking</button></div>
    </div>
    <div class="rp-section">
      <h4>AI or person</h4>
      <p class="small">${conv.status === 'Human' ? '' + ICON.user + ' Human answering' : aiOff ? 'AI off — ei customer-er jonno' : '' + ICON.robot + ' AI answering'}</p>
      <div class="btn-row">
        <button class="btn btn-outline btn-sm" id="rpTakeover">${conv.status === 'Human' ? 'Agent-er hate din' : 'Take over'}</button>
        <button class="btn btn-outline btn-sm" id="rpAiToggle">${aiOff ? 'AI chalu korun' : 'AI off (ei customer)'}</button>
      </div>
    </div>
    ${mineOrders.length ? `<div class="rp-section">
      <h4>Orders</h4>
      ${returnRisk ? '<div class="risk-box">' + ICON.alert + ' <strong>Return risk:</strong> ager parcel ferot-er record ache — pathanor age phone record check korun.</div>' : ''}
      <ul>${mineOrders.map(o => `<li><strong>${esc(o.order_number || '')}</strong> — ${esc(o.status || '')} • ${fmtMoney(o.total)}</li>`).join('')}</ul>
      <p class="small muted">Return / courier record order detail-e ache.</p>
    </div>` : ''}
    <button class="link-btn ${blocked ? '' : 'danger'}" id="blockBtn">${blocked ? '' + ICON.checkCircle + ' Unblock this person' : '' + ICON.ban + ' Block this person…'}</button>`;
  $('#editNoteBtn').addEventListener('click', () => {
    openModal('Team note', `
      <form id="noteForm">
        <label>Team note (customer dekhbe na)</label>
        <textarea id="noteText">${esc(c.note || '')}</textarea>
        <label>Hidden note</label>
        <textarea id="hiddenNoteText">${esc(hiddenNote)}</textarea>
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`);
    $('#noteForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/customers/' + custId, { method: 'PATCH', body: { note: $('#noteText').value, hidden_note: $('#hiddenNoteText').value } });
      if (r === null) return;
      closeModal(); toast('Note save hoyeche.', 'ok');
      renderHistoryPanel(Object.assign({}, c, { note: $('#noteText').value, hidden_note: $('#hiddenNoteText').value }), convId, detailObj);
    });
  });
  $('#addLabelBtn').addEventListener('click', () => {
    openModal('Add a label', `
      <form id="labelForm">
        <label>Label (comma diye ekadhik)</label>
        <input id="labelText" value="${esc(c.labels || '')}" placeholder="jemon: VIP, Dhaka, Repeat">
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`);
    $('#labelForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/customers/' + custId, { method: 'PATCH', body: { labels: $('#labelText').value.trim() } });
      if (r === null) return;
      closeModal(); toast('Label save hoyeche.', 'ok');
      renderHistoryPanel(Object.assign({}, c, { labels: $('#labelText').value.trim() }), convId, detailObj);
      renderChatList();
    });
  });
  $('#asstSummaryBtn').addEventListener('click', async () => {
    const box = $('#asstSummary');
    box.textContent = 'Summary toiri hocche…';
    const d = await api('/api/ai/assistant/summary?conversation=' + convId, { quiet: true });
    if (d === null) { box.textContent = 'Summary ante parlam na.'; return; }
    box.textContent = (d.summary || d.answer || 'Kono summary pelam na.');
  });
  $('#asstDraftBtn').addEventListener('click', async () => {
    const d = await api('/api/ai/assistant/draft', { method: 'POST', body: { conversationId: Number(convId) }, quiet: true });
    const draft = d && (d.draft || d.reply || d.text);
    if (!draft) { toast('Draft toiri holo na.'); return; }
    const inp = $('#replyInput');
    if (inp) { inp.value = draft; inp.focus(); }
    const sug = $('#suggestedBox');
    if (sug) { sug.hidden = false; sug.innerHTML = '<strong>Suggested reply:</strong> ' + esc(draft); }
    toast('Draft reply box-e bosano hoyeche — pore edit kore pathan.', 'ok');
  });
  $('#asstAskBtn').addEventListener('click', async () => {
    const q = $('#asstAskInput').value.trim();
    if (!q) { toast('Proshno likhun.'); return; }
    const ans = $('#asstAskAnswer');
    ans.textContent = 'Khujchi…';
    const d = await api('/api/ai/assistant/ask', { method: 'POST', body: { conversationId: Number(convId), question: q }, quiet: true });
    ans.textContent = (d && (d.answer || d.text)) || 'Uttor pelam na.';
  });
  $('#rpAddLead').addEventListener('click', () => {
    openModal('Add lead', `
      <form id="leadForm">
        <label>Ki chay? (want)</label><input id="leadWant" required placeholder="jemon: Panjabi L size">
        <div class="btn-row"><button class="btn" type="submit">Lead jog korun</button></div>
      </form>`);
    $('#leadForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/leads', { method: 'POST', body: { want: $('#leadWant').value.trim(), name: c.name, phone: c.phone } });
      if (r === null) return;
      closeModal(); toast('Lead jog hoyeche.', 'ok'); renderHistoryPanel(c, convId, detailObj);
    });
  });
  $('#rpGoFollowups').addEventListener('click', (e) => { e.preventDefault(); switchView('followups'); });
  $('#rpAddBooking').addEventListener('click', () => switchView('bookings'));
  $('#rpTakeover').addEventListener('click', () => toggleDotTakeover());
  $('#rpAiToggle').addEventListener('click', async () => {
    const r = await api('/api/conversations/' + convId + '/toggle-ai', { method: 'POST', body: { off: !aiOff } });
    if (r === null) return;
    toast(aiOff ? 'AI ei customer-er jonno chalu holo.' : 'AI sudhu ei customer-er jonno off holo.', 'ok');
    state.activeCustomer.ai_off = aiOff ? 0 : 1;
    renderChatPanel(state.activeMessages || []);
    renderHistoryPanel(Object.assign({}, c, { ai_off: aiOff ? 0 : 1 }), convId, detailObj);
  });
  $('#blockBtn').addEventListener('click', async () => {
    if (!blocked && !confirm('Ei customer-ke block korben? AI ar take kono message pathabe na.')) return;
    const r = await api('/api/customers/' + custId, { method: 'PATCH', body: { do_not_contact: blocked ? 0 : 1 } });
    if (r === null) return;
    toast(blocked ? 'Unblock kora hoyeche.' : 'Customer block kora hoyeche — AI ar message pathabe na.', 'ok');
    renderHistoryPanel(Object.assign({}, c, { do_not_contact: blocked ? 0 : 1 }), convId, detailObj);
  });
}


/* Product card buttons inside chat (global, chat thekeo kaj kore) */
window.__ibWant = function (pid) {
  const p = productById(pid);
  if (!p) return;
  // Postback (tap, not typed): "এটি নিতে চাই — CODE · name · category"
  const text = `এটি নিতে চাই — ${p.code || ''} · ${p.name} · ${p.category || ''}`;
  appendMessage({ sender: 'customer', type: 'text', text, created_at: new Date().toISOString() });
  setTimeout(() => triggerAgentReply(text), 500);
};
window.__ibDetails = function (pid) {
  const p = productById(pid);
  if (!p) return;
  // "বিস্তারিত" — public product page, notun tab-e (chat card theke)
  if (p.code) { window.open('/product/' + encodeURIComponent(p.code), '_blank'); return; }
  openProductPage(pid);
};

/* ================= TEAM ================= */
async function renderTeam() {
  const view = $('#view');
  view.innerHTML = `
    <div class="page-head"><p class="eyebrow">TEAM</p><h1>Team</h1>
    <p>Teammates who answer customers and work the orders. Each is invited by email and chooses their own password; a group says what they can do.</p></div>
    <div class="toolbar">
      <button class="btn" id="addMemberBtn">Invite teammate</button>
      <button class="btn btn-outline" id="groupsBtn">Groups</button>
    </div>
    <div class="card"><h3>${ICON.users} Team member</h3><div id="teamList"><p class="muted">Load hocche…</p></div></div>
    <div class="card"><h3>${ICON.edit} Team note</h3><p class="muted small">Prottek customer-er team note Inbox-er dan diker history panel-e thake — customer kokhono dekhte pay na.</p></div>
    <div class="card"><h3>${ICON.clock} Record of changes</h3><div id="teamChanges"><p class="muted">Load hocche…</p></div></div>`;
  $('#addMemberBtn').addEventListener('click', () => {
    openModal('Invite teammate', `
      <p class="muted small">Invite korle se email-e link pabe, ar nijer password nije beche nibe.</p>
      <form id="memberForm">
        <label>Naam</label><input id="mName" required>
        <label>Email</label><input id="mEmail" type="email" required>
        <label>Role</label><select id="mRole"><option value="moderator">Moderator</option><option value="owner">Owner</option><option value="support">Support</option></select>
        <label>Password (demo)</label><input id="mPass" type="password" value="demo1234" required>
        <div class="btn-row"><button class="btn" type="submit">Invite korun</button></div>
      </form>`);
    $('#memberForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/team', { method: 'POST', body: { name: $('#mName').value.trim(), email: $('#mEmail').value.trim(), role: $('#mRole').value, password: $('#mPass').value } });
      if (r === null) return;
      closeModal(); toast('Teammate invite kora hoyeche.', 'ok'); renderTeam();
    });
  });
  $('#groupsBtn').addEventListener('click', () => {
    openModal('Groups', `
      <p class="muted small">A group says what its people can do — Inbox, Orders, Products, Accounts and your own.</p>
      <div class="list-row"><div class="list-row-main"><strong>Owner</strong><p>Sob kichu — Inbox, Orders, Products, Billing, Team, Settings.</p></div></div>
      <div class="list-row"><div class="list-row-main"><strong>Moderator</strong><p>Inbox, Orders, Products — Billing ar Team dekhte pay na.</p></div></div>
      <div class="list-row"><div class="list-row-main"><strong>Support</strong><p>Inbox ar Tickets — sudhu chat-er uttor ar ticket.</p></div></div>
      <p class="small muted">Group bodlate chaile member-er role bodlan — role-i tar group.</p>`);
  });
  const data = await api('/api/team', { quiet: true });
  const members = asList(data);
  const box = $('#teamList');
  if (box) {
    if (!members.length) { box.innerHTML = emptyState('' + ICON.users + '', 'No teammates yet. Invite someone to share the workload.', 'Uporer button diye prothom teammate invite korun.'); }
    else box.innerHTML = members.map(m => `
    <div class="list-row">
      <span class="avatar">${esc((m.name || '?').charAt(0))}</span>
      <div class="list-row-main"><strong>${esc(m.name || '[bracket]')}</strong> ${statusBadge(m.role || 'moderator')}
        <p>${esc(m.email || '')}</p>
        <p class="small muted">Assignment: ${esc(m.assignment || 'Inbox — sob chat')}</p>
      </div>
      <button class="btn btn-outline btn-sm" data-assign="${m.id}">Assign korun</button>
    </div>`).join('');
    $$('[data-assign]', box).forEach(b => b.addEventListener('click', () => {
      const m = members.find(x => Number(x.id) === Number(b.dataset.assign));
      openModal('Assign — ' + (m && m.name), `
        <form id="assignForm">
          <label>Kake assign korben?</label>
          <select id="assignTarget"><option value="inbox">Inbox — sob chat</option><option value="orders">Orders</option><option value="tickets">Tickets</option><option value="leads">Leads</option></select>
          <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
        </form>`);
      $('#assignForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const r = await api('/api/team/' + m.id, { method: 'PATCH', body: { assignment: $('#assignTarget').value } });
        if (r === null) return;
        closeModal(); toast('Assign hoyeche.', 'ok'); renderTeam();
      });
    }));
  }
  const ch = $('#teamChanges');
  if (ch) {
    const act = await api('/api/activity?actor=Owner', { quiet: true });
    const rows = asList(act).slice(0, 8);
    ch.innerHTML = rows.length ? rows.map(a => `<div class="list-row"><div class="list-row-main"><strong>${esc(a.action || '')}</strong><p>${esc(a.detail || '')}</p><p class="small muted">${esc(a.actor || '')} • ${fmtDate(a.created_at)}</p></div></div>`).join('') : '<p class="muted small">Ekhono kono change record nei.</p>';
  }
}
/* ================= ASSISTANT ================= */
async function renderAssistant() {
  const view = $('#view');
  await loadConversations();
  view.innerHTML = `
    <div class="banner banner-purple">${ICON.robot} Assistant nije theke kichu pathay na — apni pore, bodle, nije pathaben. Summary, proshno-r uttor ar draft — sob ekhane.</div>
    <div class="card">
      <h3>${ICON.chat} Chat beche nin</h3>
      <select id="asstConv">${state.conversations.map(c => `<option value="${c.id}">${esc(convName(c))} — ${esc(c.channel || '')}</option>`).join('')}</select>
      <div class="btn-row"><button class="btn" id="summaryBtn">${ICON.file} Ek click-e summary</button></div>
      <div id="summaryOut" style="margin-top:12px"></div>
    </div>
    <div class="card">
      <h3>${ICON.help} Chat niye proshno korun</h3>
      <p class="muted small">jemon: "daam ki bola hoyechilo?" — assistant chat ghente uttor dibe.</p>
      <form id="askForm"><input id="askQ" placeholder="Proshno likhun…" required>
      <div class="btn-row"><button class="btn" type="submit">Jigges korun</button></div></form>
      <div id="askOut" style="margin-top:12px"></div>
    </div>
    <div class="card">
      <h3>${ICON.edit} Porer reply-r draft</h3>
      <p class="muted small">Assistant porer reply likhe dibe — apni edit kore pathaben, se nije pathabe na.</p>
      <div class="btn-row"><button class="btn" id="draftBtn">Draft banan</button></div>
      <div id="draftOut" style="margin-top:12px"></div>
    </div>`;
  const convId = () => $('#asstConv').value;
  $('#summaryBtn').addEventListener('click', async () => {
    const out = $('#summaryOut');
    out.innerHTML = '<p class="muted">Summary banano hocche…</p>';
    const data = await api('/api/ai/assistant/summary?conversation=' + encodeURIComponent(convId()));
    if (data === null) { out.innerHTML = ''; return; }
    const s = data.summary || data;
    out.innerHTML = `<div class="note-box"><strong>Summary — ${esc(pick(s, ['customer', 'customer_name'], ''))}</strong><br>
      ${esc(pick(s, ['summary', 'text'], typeof s === 'string' ? s : ''))}<br>
      <span class="small muted">Mot message: ${pick(s, ['totalMessages', 'total_messages'], '[bracket]')} • Bisoy: ${esc((s.topics || []).join(', '))} • Sesh: ${esc(pick(s, ['lastMessage', 'last_message'], ''))}</span></div>`;
  });
  $('#askForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = $('#askOut');
    out.innerHTML = '<p class="muted">Khujche…</p>';
    const data = await api('/api/ai/assistant/ask', { method: 'POST', body: { conversation: convId(), question: $('#askQ').value.trim() } });
    if (data === null) { out.innerHTML = ''; return; }
    out.innerHTML = '<div class="note-box"><strong>Uttor:</strong><br>' + esc(pick(data, ['answer', 'reply', 'text'], '')) + '</div>';
  });
  $('#draftBtn').addEventListener('click', async () => {
    const out = $('#draftOut');
    out.innerHTML = '<p class="muted">Draft likhche…</p>';
    const data = await api('/api/ai/assistant/draft', { method: 'POST', body: { conversation: convId() } });
    if (data === null) { out.innerHTML = ''; return; }
    const draft = pick(data, ['draft', 'reply', 'text'], '');
    out.innerHTML = `<label>Draft (edit kore pathan)</label>
      <textarea id="draftText">${esc(draft)}</textarea>
      <div class="btn-row"><button class="btn" id="sendDraftBtn">Inbox-e giye pathan</button>
      <span class="small muted">Draft ekhane theke auto pathano hoy na.</span></div>`;
    $('#sendDraftBtn').addEventListener('click', () => {
      const draftText = $('#draftText').value;
      state.activeConvId = Number(convId());
      state.pendingReply = draftText;
      switchView('inbox');
      setTimeout(() => { openChat(state.activeConvId); }, 50);
      setTimeout(() => {
        const ri = $('#replyInput');
        if (ri && state.pendingReply) { ri.value = state.pendingReply; state.pendingReply = ''; ri.focus(); }
      }, 400);
      toast('Inbox khuleche — draft-ta reply box-e bosano hoyeche, edit kore pathan.');
    });
  });
}

/* ================= LEADS ================= */
async function renderLeads() {
  const view = $('#view');
  const sData = await api('/api/settings', { quiet: true });
  const s = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
  const leadsOff = String(s.lead_switch) === '0' || s.lead_switch === undefined;
  view.innerHTML = `
    <div class="page-head"><p class="eyebrow">LEADS</p><h1>Leads</h1>
    <p>Every potential customer — captured by your AI, from chats, or added by hand.</p></div>
    <div class="toolbar">
      <input type="text" id="leadSearch" class="search-box" placeholder="Search name, phone, need, notes…">
      <select id="leadAnyone" style="max-width:150px"><option value="all">Anyone</option></select>
      <button class="btn btn-outline" id="leadFilters">Filters</button>
      <button class="btn btn-outline" id="leadExport">Export</button>
      <button class="btn" id="addLeadBtn">+ Add lead</button>
    </div>
    <div class="grid grid-4" id="leadStats"></div>
    <div class="pill-tabs" id="leadTabs">
      <button class="filter-chip" data-t="today">Today</button>
      <button class="filter-chip active" data-t="pipeline">Pipeline</button>
      <button class="filter-chip" data-t="list">List</button>
      <button class="filter-chip" data-t="results">Results</button>
    </div>
    ${leadsOff ? `<div class="card" style="border-left:4px solid var(--amber)">
      <div class="toggle-row" style="border:none;padding:0"><span>Leads are off<small>The AI does not write down leads and you get no follow-up notifications. Chalu korte switch-ta on korun.</small></span>
      <span class="toggle"><input type="checkbox" id="leadsSwitch"><span class="slider"></span></span></div></div>` : ''}
    <div class="card"><div id="leadList"><p class="muted">Load hocche…</p></div></div>
    <p class="small muted">Keyboard: J / K move · Enter open · / search</p>`;
  let allLeads = asList(await api('/api/leads', { quiet: true }));
  const openLeads = allLeads.filter(l => l.status === 'new' || l.status === 'contacted').length;
  const won = allLeads.filter(l => l.status === 'won').length;
  const dueToday = allLeads.filter(l => l.followup_date && l.followup_date.slice(0, 10) === new Date().toISOString().slice(0, 10)).length;
  $('#leadStats').innerHTML = `
    <div class="stat-card"><div class="stat-num">${openLeads}</div><div class="stat-label">OPEN LEADS</div></div>
    <div class="stat-card"><div class="stat-num">৳0</div><div class="stat-label">PIPELINE VALUE</div></div>
    <div class="stat-card"><div class="stat-num">${dueToday}</div><div class="stat-label">DUE TODAY</div></div>
    <div class="stat-card"><div class="stat-num">${won}</div><div class="stat-label">WON (30D)</div></div>`;
  let tab = 'pipeline';
  function drawLeads() {
    const q = ($('#leadSearch').value || '').trim().toLowerCase();
    let list = allLeads.filter(l => {
      if (tab === 'today') return l.followup_date && l.followup_date.slice(0, 10) === new Date().toISOString().slice(0, 10);
      if (tab === 'results') return l.status === 'won' || l.status === 'lost';
      return true;
    });
    if (q) list = list.filter(l => ((l.customer_name || '') + ' ' + (l.phone || '') + ' ' + (l.want || '')).toLowerCase().includes(q));
    const box = $('#leadList');
    if (!box) return;
    if (!list.length) { box.innerHTML = emptyState('' + ICON.target + '', 'Kono lead nei', 'Daam shune chup hoye gele sei customer-i lead hoye joma thake.'); return; }
    box.innerHTML = list.map(l => {
      const name = l.customer_name || (l.customer && l.customer.name) || l.name || '[bracket]';
      return `<div class="list-row">
      <div class="list-row-main"><strong>${esc(name)}</strong> ${statusBadge(l.status || 'new')}
        <p>${esc(l.want || '')}</p>
        <p class="small muted">${ICON.phone} ${esc(l.phone || (l.customer && l.customer.phone) || '[bracket]')} • Follow-up: ${l.followup_date ? fmtDate(l.followup_date) : '[bracket]'}${l.lost_reason ? ' • Harano-r karon: ' + esc(l.lost_reason) : ''}</p>
      </div>
      <div class="btn-row" style="margin-top:0">
        <button class="btn btn-success btn-sm" data-followup="${l.id}">${ICON.checkCircle} Follow-up record</button>
        <button class="btn btn-outline btn-sm" data-lost="${l.id}">Lost-sale reason</button>
      </div>
    </div>`;
    }).join('');
    $$('[data-followup]', box).forEach(b => b.addEventListener('click', async () => {
      const item = allLeads.find(x => Number(x.id) === Number(b.dataset.followup));
      const r = await api('/api/leads/' + b.dataset.followup + '/followup', { method: 'POST', body: { message: 'Follow-up — ' + (item ? (item.want || '') : '') + '. Bhodro vabe ekbar mone koriye deoa holo.' } });
      if (r === null) return;
      await api('/api/leads/' + b.dataset.followup, { method: 'PATCH', body: { status: 'contacted' }, quiet: true });
      toast('Follow-up record hoyeche.', 'ok'); renderLeads();
    }));
    $$('[data-lost]', box).forEach(b => b.addEventListener('click', () => {
      openModal('Lost-sale reason', `
        <form id="lostForm">
          <label>Keno bikri holo na?</label>
          <select id="lostReason"><option>Daam beshi mone hoyeche</option><option>Size mileni</option><option>Onno jayga theke niyeche</option><option>Reply dite deri hoyeche</option><option>Onno karon</option></select>
          <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
        </form>`);
      $('#lostForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const r = await api('/api/leads/' + b.dataset.lost, { method: 'PATCH', body: { status: 'lost', lost_reason: $('#lostReason').value } });
        if (r === null) return;
        closeModal(); toast('Lost-sale reason save hoyeche.', 'ok'); renderLeads();
      });
    }));
  }
  drawLeads();
  $('#leadSearch').addEventListener('input', drawLeads);
  $$('#leadTabs .filter-chip').forEach(c => c.addEventListener('click', () => {
    tab = c.dataset.t;
    $$('#leadTabs .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    drawLeads();
  }));
  $('#leadFilters').addEventListener('click', () => toast('Filter: sob lead-i dekhano hocche — tab diye vag korun.'));
  $('#leadExport').addEventListener('click', () => {
    const rows = [['Name', 'Phone', 'Want', 'Follow-up date', 'Status']].concat(allLeads.map(l => [l.customer_name || '', l.phone || '', l.want || '', l.followup_date || '', l.status || '']));
    downloadCSV('leads.csv', rows);
    toast('Leads CSV download hocche.', 'ok');
  });
  const ls = $('#leadsSwitch');
  if (ls) ls.addEventListener('change', async (e) => {
    const r = await api('/api/settings', { method: 'PATCH', body: { lead_switch: e.target.checked ? '1' : '0' } });
    if (r === null) { e.target.checked = !e.target.checked; return; }
    toast(e.target.checked ? 'Lead capture chalu holo.' : 'Lead capture off holo.', 'ok');
    renderLeads();
  });
  $('#addLeadBtn').addEventListener('click', () => {
    openModal('Notun lead', `
      <form id="leadForm">
        <label>Customer-er naam</label><input id="lName" required>
        <label>Phone</label><input id="lPhone" placeholder="01XXXXXXXXX" required>
        <label>Ki chay?</label><input id="lWant" required placeholder="jemon: Jacket kinte chay">
        <label>Follow-up date</label><input id="lDate" type="date">
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`);
    $('#leadForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/leads', { method: 'POST', body: { name: $('#lName').value.trim(), phone: $('#lPhone').value.trim(), want: $('#lWant').value.trim(), followup_date: $('#lDate').value } });
      if (r === null) return;
      closeModal(); toast('Lead jog hoyeche.', 'ok'); renderLeads();
    });
  });
}
/* ================= ORDERS ================= */
async function renderOrders() {
  const view = $('#view');
  await loadProducts();
  await loadOrders();
  await loadOrderStatusMeta();
  const counts = {};
  state.orders.forEach(o => { counts[o.status] = (counts[o.status] || 0) + 1; });
  const flaggedN = state.orders.filter(o => o.flagged).length;
  const exportedN = state.orders.filter(o => o.exported).length;
  const pill = (val, label, n) => `<button class="filter-chip ${state.orderStatus === val ? 'active' : ''}" data-s="${esc(val)}">${esc(label)}${n != null ? ` (${n})` : ''}</button>`;
  const pills = [pill('all', 'All', state.orders.length)]
    .concat(ORDER_MAIN_STEPS.map(st => {
      const label = st === 'In Transit' ? 'In-Transit' : orderStatusLabel(st);
      let h = pill(st, label, counts[st] || 0);
      orderCustomStatuses(st).forEach(cs => { h += pill('custom:' + cs, cs, state.orders.filter(o => o.custom_status === cs).length); });
      return h;
    }))
    .concat([
      pill('flagged', orderStatusLabel('Flagged'), flaggedN),
      pill('onhold', orderStatusLabel('On Hold'), counts['On Hold'] || 0),
      pill('exported', orderStatusLabel('Exported'), exportedN),
      pill('cancelled', orderStatusLabel('Cancelled'), counts['Cancelled'] || 0),
      pill('returned', 'Returned', counts['Returned'] || 0),
    ]).join('');
  view.innerHTML = `
    <div class="page-head"><p class="eyebrow">ORDERS</p><h1>Orders</h1>
    <p>Every order that came through the AI, the site or your team — one book, one truth. Counted orders never disappear; cancelled and returned ones stay here as a record, and you can look up any old order by its number.</p></div>
    <div class="pill-tabs" id="orderTabs">
      <button class="filter-chip active" data-t="orders">Orders</button>
      <button class="filter-chip" data-t="customers">Customers</button>
      <button class="filter-chip" data-t="scan">Scan</button>
      <button class="filter-chip" data-t="courier">Courier</button>
      <button class="filter-chip" data-t="tochase">To chase</button>
      <button class="filter-chip" data-t="report">Report</button>
      <button class="filter-chip" data-t="discounts">Discounts</button>
    </div>
    <div id="orderTabBody">
      <div class="toolbar">
        <input type="text" id="orderSearch" class="search-box" placeholder="Search name, phone or order number…">
        <select id="orderSource" style="max-width:150px"><option value="all">All sources</option><option>Messenger</option><option>Instagram</option><option>WhatsApp</option><option>Website</option></select>
        <label style="font-weight:400"><input type="checkbox" id="orderShowTest" ${state.showTestOrders ? 'checked' : ''} style="width:auto"> Show test orders</label>
        <button class="btn btn-outline" id="orderFilters">Filters</button>
        <button class="btn btn-outline" id="orderExport">Export ${ICON.chevronDown}</button>
        <button class="btn" id="addOrderBtn">+ New order</button>
      </div>
      <div class="pill-tabs" id="orderPills">${pills}</div>
      <div class="card"><div class="table-wrap"><div id="orderList"><p class="muted">Load hocche…</p></div></div></div>
      <p class="small muted" style="margin-top:10px">Orders are counted in Reports and Delivery. An order that is counted never disappears.</p>
    </div>`;
  $('#orderFilters').addEventListener('click', () => toast('Filter: status pill diye vag korun, search diye khujun.'));
  $('#orderExport').addEventListener('click', async () => {
    const list = visibleOrders();
    const rows = [['Order', 'Customer', 'Phone', 'Product', 'Qty', 'Total', 'Status', 'Date']].concat(list.map(o => {
      const p = productById(o.product_id);
      return [o.order_number || '', o.customer_name || '', o.phone || '', p ? p.name : '', o.quantity || 1, o.total || 0, o.status || '', o.created_at || ''];
    }));
    downloadCSV('orders.csv', rows);
    if (list.length) {
      await api('/api/orders/mark-exported', { method: 'POST', body: { ids: list.map(o => o.id) }, quiet: true });
      await loadOrders();
      toast(list.length + ' ta order export holo — Exported hisebe chinnito hoyeche.', 'ok');
      renderOrders();
    } else toast('Export korar moto kono order nei.', 'err');
  });
  $('#orderSearch').addEventListener('input', () => renderOrderList());
  $('#orderSource').addEventListener('change', () => renderOrderList());
  $('#orderShowTest').addEventListener('change', (e) => { state.showTestOrders = e.target.checked; renderOrderList(); });
  $$('#orderPills .filter-chip').forEach(c => c.addEventListener('click', () => {
    state.orderStatus = c.dataset.s;
    $$('#orderPills .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    renderOrderList();
  }));
  $$('#orderTabs .filter-chip').forEach(c => c.addEventListener('click', async () => {
    $$('#orderTabs .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    const t = c.dataset.t;
    const body = $('#orderTabBody');
    if (t === 'discounts') { switchView('coupons'); return; }
    if (t === 'customers') {
      const convs = await api('/api/conversations', { quiet: true });
      const seen = {};
      asList(convs).forEach(cv => { const cu = cv.customer; if (cu && !seen[cu.id]) seen[cu.id] = cu; });
      const custs = Object.values(seen);
      body.innerHTML = `<div class="card"><h3>${ICON.users} Customers (${custs.length})</h3>
        ${custs.map(cu => `<div class="list-row"><span class="avatar">${esc((cu.name || '?').charAt(0))}</span>
        <div class="list-row-main"><strong>${esc(cu.name || '')}</strong><p>${esc(cu.phone || '')} • ${esc(cu.channel || '')}</p></div></div>`).join('') || '<p class="muted">Kono customer nei.</p>'}</div>`;
      return;
    }
    if (t === 'scan') {
      body.innerHTML = `<div class="card"><h3>${ICON.camera} Scan</h3>
        <p class="muted small">Order number / barcode likhe khujun — parcel scan korar moto kore order-ta khule jabe।</p>
        <div class="toolbar"><input id="scanInput" placeholder="Order number — jemon: IB-1001" style="flex:1;min-width:200px">
        <button class="btn" id="scanGo">Scan korun</button></div>
        <div id="scanOut" style="margin-top:12px"></div></div>`;
      const doScan = () => {
        const q = $('#scanInput').value.trim().replace(/^#/, '').toLowerCase();
        const o = state.orders.find(x => String(x.order_number || '').toLowerCase() === q);
        if (o) openOrderDetail(o.id);
        else { const el = $('#scanOut'); if (el) el.innerHTML = '<p class="muted">Ei number-er kono order pelam na — number-ta abar check korun।</p>'; }
      };
      $('#scanGo').addEventListener('click', doScan);
      $('#scanInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') doScan(); });
      return;
    }
    if (t === 'courier') {
      const byCourier = {};
      state.orders.filter(o => o.courier || ['Ready to Ship', 'In Transit'].includes(o.status)).forEach(o => {
        const c = o.courier || 'Courier deoa hoy ni';
        (byCourier[c] = byCourier[c] || []).push(o);
      });
      body.innerHTML = `<div class="card"><h3>${ICON.truck} Courier</h3>
        <p class="muted small">Kon courier-e koto parcel — dispatch ar tracking Delivery page thekeo kora jay।</p>
        ${Object.keys(byCourier).length ? Object.entries(byCourier).map(([c, list]) => `<h4 style="margin-top:14px">${esc(c)} (${list.length})</h4>` +
          list.map(o => `<div class="list-row"><div class="list-row-main"><strong>${esc(o.order_number || '')}</strong> — ${esc(o.customer_name || '')}<p class="small muted">${statusBadge(o.status)} • ${fmtMoney(o.total)}</p></div><button class="btn btn-outline btn-sm" data-order="${o.id}">Details</button></div>`).join('')).join('')
          : '<p class="muted">Ekhono kono courier-e parcel jay ni।</p>'}</div>`;
      $$('[data-order]', body).forEach(b => b.addEventListener('click', () => openOrderDetail(Number(b.dataset.order))));
      return;
    }
    if (t === 'tochase') {
      const chase = state.orders.filter(o => ['On Hold', 'Pending'].includes(o.status) || o.flagged)
        .sort((a, b) => new Date(String(a.created_at).replace(' ', 'T')) - new Date(String(b.created_at).replace(' ', 'T')));
      body.innerHTML = `<div class="card"><h3>${ICON.zap} To chase</h3>
        <p class="muted small">Jegulo atke ache — On Hold, Pending, ar Flagged order — egulo age dekhun।</p>
        ${chase.length ? chase.map(o => `<div class="list-row"><div class="list-row-main"><strong>${esc(o.order_number || '')}</strong> — ${esc(o.customer_name || '')}
          <p class="small muted">${o.flagged ? '' + ICON.flag + ' Flagged • ' : ''}${o.status} • ${fmtDate(o.created_at)}${o.note ? ' • ' + esc(o.note) : ''}</p></div>
          <button class="btn btn-outline btn-sm" data-order="${o.id}">Details</button></div>`).join('') : '<p class="muted">Chase korar moto kono order nei — sob egiye jacche।</p>'}</div>`;
      $$('[data-order]', body).forEach(b => b.addEventListener('click', () => openOrderDetail(Number(b.dataset.order))));
      return;
    }
    if (t === 'report') {
      const byStatus = {};
      state.orders.forEach(o => { byStatus[o.status] = (byStatus[o.status] || 0) + 1; });
      const revenue = state.orders.filter(o => o.status === 'Delivered').reduce((a, o) => a + (Number(o.total) || 0), 0);
      body.innerHTML = `<div class="grid grid-3">
        <div class="stat-card"><div class="stat-num">${state.orders.length}</div><div class="stat-label">Mot order</div></div>
        <div class="stat-card"><div class="stat-num">${fmtMoney(revenue)}</div><div class="stat-label">Delivered revenue</div></div>
        <div class="stat-card"><div class="stat-num">${byStatus['Pending'] || 0}</div><div class="stat-label">Pending</div></div></div>
      <div class="card"><h3>Status-wise</h3>${Object.entries(byStatus).map(([k, v]) => `<div class="list-row"><div class="list-row-main"><strong>${esc(orderStatusLabel(k))}</strong></div><span class="badge badge-purple">${v}</span></div>`).join('')}</div>`;
      return;
    }
    renderOrders();
  }));
  $('#addOrderBtn').addEventListener('click', () => openOrderForm());
  renderOrderList();
}
function visibleOrders() {
  const q = ($('#orderSearch') ? $('#orderSearch').value : '').trim().toLowerCase();
  const src = $('#orderSource') ? $('#orderSource').value : 'all';
  let list = state.orders.filter(o => {
    const st = state.orderStatus || 'all';
    if (st === 'all') return true;
    if (st === 'flagged') return !!o.flagged;
    if (st === 'exported') return !!o.exported;
    if (st === 'cancelled') return o.status === 'Cancelled';
    if (st === 'returned') return o.status === 'Returned';
    if (st === 'onhold') return o.status === 'On Hold';
    if (st.startsWith('custom:')) return o.custom_status === st.slice(7);
    return o.status === st;
  });
  if (!state.showTestOrders) list = list.filter(o => !o.is_test);
  if (q) list = list.filter(o => ((o.order_number || '') + ' ' + (o.customer_name || '') + ' ' + (o.phone || '')).toLowerCase().includes(q));
  if (src && src !== 'all') list = list.filter(o => {
    const conv = state.conversations.find(c => Number(c.customer_id) === Number(o.customer_id));
    return conv && conv.channel === src;
  });
  return list;
}
async function loadOrders() {
  const data = await api('/api/orders', { quiet: true });
  state.orders = asList(data);
  return state.orders;
}
function renderOrderList() {
  const box = $('#orderList');
  if (!box) return;
  const list = visibleOrders();
  if (!list.length) {
    box.innerHTML = state.orders.length
      ? emptyState('' + ICON.box + '', 'Kono order milche na', 'Onno status filter diye dekhun.')
      : emptyState('' + ICON.box + '', 'No orders yet', 'Orders taken by the AI, the site or your team will appear here.');
    return;
  }
  box.innerHTML = `<table class="orders-table"><thead><tr><th>Order</th><th>Customer</th><th>Product</th><th>Total</th><th>Status</th><th>Date</th><th></th></tr></thead><tbody>` +
    list.map(o => {
      const p = productById(o.product_id);
      return `<tr>
        <td data-label="Order"><strong>${esc(o.order_number || ('#' + o.id))}</strong>${o.flagged ? ' ' + ICON.flag + '' : ''}${o.is_test ? ' <span class="badge badge-grey">Test</span>' : ''}</td>
        <td data-label="Customer">${esc(o.customer_name || '')}<br><span class="small muted">${esc(o.phone || '')}</span></td>
        <td data-label="Product">${p ? esc(p.name) : '[bracket]'}${o.size ? ' (size ' + esc(o.size) + ')' : ''} × ${o.quantity || 1}</td>
        <td data-label="Total" class="money">${fmtMoney(o.total)}</td>
        <td data-label="Status">${statusBadge(o.status)}${o.custom_status ? '<br><span class="small muted">' + esc(o.custom_status) + '</span>' : ''}</td>
        <td data-label="Date" class="small">${fmtDate(o.created_at)}</td>
        <td class="order-actions"><button class="btn btn-outline btn-sm" data-order="${o.id}">Details</button></td>
      </tr>`;
    }).join('') + '</tbody></table>';
  $$('[data-order]', box).forEach(b => b.addEventListener('click', () => openOrderDetail(Number(b.dataset.order))));
}
function billHtml(o) {
  const p = productById(o.product_id);
  const subtotal = (p ? p.price : 0) * (o.quantity || 1);
  const discount = Number(o.discount) || 0;
  const delivery = Number(o.delivery_charge) || 0;
  return `
    <div class="bill-row"><span>${esc(p ? p.name : '[bracket]')}${o.size ? ' (size ' + esc(o.size) + ')' : ''} × ${o.quantity || 1}</span><span>${fmtMoney(subtotal)}</span></div>
    ${o.coupon_code ? `<div class="bill-row"><span>Coupon (${esc(o.coupon_code)})</span><span>− ${fmtMoney(discount)}</span></div>` : ''}
    <div class="bill-row"><span>Delivery charge</span><span>${delivery ? fmtMoney(delivery) : 'Free'}</span></div>
    <div class="bill-total"><span>Mot</span><span>${fmtMoney(o.total != null ? o.total : subtotal - discount + delivery)}</span></div>`;
}
function openOrderDetail(id) {
  const o = state.orders.find(x => Number(x.id) === Number(id));
  if (!o) return;
  const p = productById(o.product_id);
  // Tracking link: dispatch-er ageo order-er /o/ short link-i tracking link.
  const trackUrl = o.tracking_link || (o.short_code ? '/o/' + o.short_code : '');
  openModal('Order ' + (o.order_number || ('#' + o.id)), `
    <dl class="kv">
      <dt>Customer</dt><dd><strong>${esc(o.customer_name || '[bracket]')}</strong></dd>
      <dt>Phone</dt><dd>${esc(o.phone || '[bracket]')}</dd>
      <dt>Thikana</dt><dd>${esc(o.address || '[bracket]')}</dd>
      <dt>Status</dt><dd>${statusBadge(o.status)}${o.custom_status ? ' · ' + esc(o.custom_status) : ''}</dd>
      <dt>Courier</dt><dd>${esc(o.courier || '—')}</dd>
      <dt>Tracking</dt><dd>${trackUrl ? '<a href="' + esc(trackUrl) + '" target="_blank" rel="noopener">Tracking link khulun ' + ICON.external + '</a>' : '—'}</dd>
      <dt>Chat</dt><dd>${o.customer_id ? '<button class="btn btn-outline btn-sm" id="odChat">Chat khulun</button>' : '[bracket]'}</dd>
      ${o.note ? '<dt>Note</dt><dd>' + esc(o.note) + '</dd>' : ''}
    </dl>
    <div class="bill-block" style="max-width:100%;margin-top:14px"><h4>${ICON.receipt} Bill</h4>${billHtml(o)}</div>
    <div class="btn-row">
      <button class="btn btn-outline" id="odEdit">${ICON.edit} Edit korun</button>
      <button class="btn" id="odDispatch">${ICON.truck} One-click courier dispatch</button>
      <button class="btn btn-outline" id="odReview">${ICON.star} Review request</button>
      <button class="btn btn-outline" id="odFlag">${o.flagged ? '' + ICON.flag + ' Flag soran' : '' + ICON.flag + ' Flag korun'}</button>
    </div>
    <div class="btn-row" style="margin-top:8px">
      <select id="odCourierSel" class="input" style="flex:1;min-width:140px"><option value="">Connected courier bechun…</option></select>
      <button class="btn btn-outline" id="odSendCourier">${ICON.truck} Courier-e pathan</button>
    </div>
    <p class="small muted" id="odCourierHint" style="margin-top:6px">Connected courier nei — Delivery &gt; Courier theke age connect korun।</p>
    ${orderCustomStatuses(o.status).length ? `<div class="btn-row" style="margin-top:8px"><span class="small muted">Ei dhap-er status:</span>
      ${orderCustomStatuses(o.status).map(cs => `<button class="btn btn-outline btn-sm" data-od-custom="${esc(cs)}" ${o.custom_status === cs ? 'disabled' : ''}>${esc(cs)}</button>`).join('')}
      ${o.custom_status ? '<button class="btn btn-outline btn-sm" data-od-custom="">Clear</button>' : ''}</div>` : ''}
    <p class="small muted" style="margin-top:10px">Approve kora order agent nije bodlate pare na — onurodh likhe team-ke janate hoy.</p>`);
  const chatBtn = $('#odChat');
  if (chatBtn) chatBtn.addEventListener('click', async () => {
    closeModal();
    await loadConversations();
    const conv = state.conversations.find(c => Number(c.customer_id) === Number(o.customer_id));
    if (conv) { switchView('inbox'); openChat(conv.id); }
    else toast('Ei customer-er chat khuje pelam na.', 'err');
  });
  $('#odEdit').addEventListener('click', () => openOrderForm(o));
  $('#odFlag').addEventListener('click', async () => {
    const r = await api('/api/orders/' + o.id, { method: 'PATCH', body: { flagged: o.flagged ? 0 : 1 } });
    if (r === null) return;
    toast(o.flagged ? 'Flag sorano hoyeche.' : 'Order flag kora hoyeche — Flagged pill-e dekhabe.', 'ok');
    await loadOrders(); closeModal(); renderOrderList();
  });
  $$('[data-od-custom]').forEach(b => b.addEventListener('click', async () => {
    const r = await api('/api/orders/' + o.id, { method: 'PATCH', body: { custom_status: b.dataset.odCustom } });
    if (r === null) return;
    toast(b.dataset.odCustom ? 'Status deoa hoyeche: ' + b.dataset.odCustom : 'Custom status sorano hoyeche.', 'ok');
    await loadOrders(); closeModal(); openOrderDetail(o.id);
  }));
  $('#odDispatch').addEventListener('click', async () => {
    const missing = [];
    if (!o.address) missing.push('thikana');
    if (!o.phone) missing.push('phone number');
    if (!o.product_id) missing.push('product');
    if (missing.length) { toast('Dispatch kora jabe na — missing: ' + missing.join(', ') + '.', 'err'); return; }
    const data = await api('/api/orders/' + o.id + '/dispatch', { method: 'POST', body: {} });
    if (data === null) return;
    if (data.error || data.missing) { toast('Validation: ' + (data.error || (data.missing || []).join(', ')), 'err'); return; }
    toast('Courier-e pathano hoyeche — order ekhon In-Transit-e.', 'ok');
    await loadOrders(); closeModal(); renderOrderList();
  });
  // Connected courier-e pathano (asol consignment): select-e sudhu Connected
  // courier-gulo ashe; na thakle hint-e Delivery > Courier-e jete bola hoy।
  (async () => {
    const list = await api('/api/couriers', { quiet: true });
    const sel = $('#odCourierSel');
    if (!sel) return;
    const connected = (list || []).filter(x => x.status === 'connected');
    connected.forEach(x => { const opt = document.createElement('option'); opt.value = x.provider; opt.textContent = x.name; sel.appendChild(opt); });
    const hint = $('#odCourierHint');
    if (connected.length && hint) hint.textContent = 'Connected courier-e pathale asol consignment + tracking id asbe।';
    $('#odSendCourier').addEventListener('click', async () => {
      const provider = sel.value;
      if (!provider) { toast('Age Connected courier bechun.', 'err'); return; }
      const data = await api('/api/orders/' + o.id + '/send-to-courier', { method: 'POST', body: { provider } });
      if (data === null) return;
      if (!data.ok) { toast(data.error || 'Courier-e pathano gelo na.', 'err'); return; }
      toast(`${data.courier}-e pathano hoyeche — consignment ${data.consignment_id}।`, 'ok');
      await loadOrders(); closeModal(); renderOrderList();
    });
  })();
  $('#odReview').addEventListener('click', async () => {
    const data = await api('/api/orders/' + o.id + '/review-request', { method: 'POST', body: {} });
    if (data === null) return;
    toast('Review request pathano hoyeche — 1-5 star rating + review link.', 'ok');
  });
}
function openOrderForm(existing) {
  const o = existing || {};
  openModal(existing ? 'Order edit — ' + (o.order_number || '') : 'Notun order', `
    <form id="orderForm">
      <div class="form-grid">
        <div><label>Customer-er naam</label><input id="ofName" required value="${esc(o.customer_name || '')}"></div>
        <div><label>Phone</label><input id="ofPhone" required value="${esc(o.phone || '')}" placeholder="01XXXXXXXXX"></div>
        <div class="full"><label>Thikana</label><input id="ofAddress" required value="${esc(o.address || '')}"></div>
        <div><label>Product</label><select id="ofProduct">${state.products.map(p => `<option value="${p.id}" ${Number(o.product_id) === Number(p.id) ? 'selected' : ''}>${esc(p.name)} — ${fmtMoney(p.price)}</option>`).join('')}</select></div>
        <div><label>Quantity</label><input id="ofQty" type="number" min="1" value="${o.quantity || 1}"></div>
        <div><label>Status</label><select id="ofStatus">${ORDER_STATUSES.concat(['Cancelled', 'Returned']).map(s => `<option ${o.status === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
        <div><label>Coupon code (optional)</label><input id="ofCoupon" value="${esc(o.coupon_code || '')}" placeholder="jemon: WELCOME10"></div>
      </div>
      <label>Note</label><input id="ofNote" value="${esc(o.note || '')}">
      <div class="btn-row"><button class="btn" type="submit">${existing ? 'Save korun' : 'Order toiri korun'}</button></div>
    </form>`);
  $('#orderForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {
      customer_name: $('#ofName').value.trim(), phone: $('#ofPhone').value.trim(),
      address: $('#ofAddress').value.trim(), product_id: Number($('#ofProduct').value),
      quantity: Number($('#ofQty').value) || 1, status: $('#ofStatus').value,
      coupon_code: $('#ofCoupon').value.trim(), note: $('#ofNote').value.trim(),
      source: 'team',
    };
    let data;
    if (existing) data = await api('/api/orders/' + o.id, { method: 'PATCH', body });
    else data = await api('/api/orders', { method: 'POST', body });
    if (data === null) return;
    closeModal();
    toast(existing ? 'Order update hoyeche.' : 'Order toiri hoyeche.', 'ok');
    await loadOrders(); renderOrderList();
  });
}

/* ================= FOLLOW-UPS ================= */
async function renderFollowups() {
  const view = $('#view');
  const sData = await api('/api/settings', { quiet: true });
  const s = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
  const fuOn = String(s.followup_on) !== '0';
  const hotOn = String(s.followup_hot_on) === '1';
  const warmOn = String(s.followup_warm_on) === '1';
  const data = await api('/api/followups', { quiet: true });
  const items = asList(data);
  const now = Date.now();
  const dayMs = 86400000;
  const dueDate = (f) => f.due_at ? new Date(f.due_at).getTime() : NaN;
  const isHot = (f) => /kinte|order|kinbo|nibo|nite chai|confirm/i.test((f.want || '') + ' ' + (f.message || ''));
  const dueToday = items.filter(f => { const t = dueDate(f); return t < now + dayMs && !isNaN(t); }).length;
  const dueWeek = items.filter(f => { const t = dueDate(f); return t < now + 7 * dayMs && !isNaN(t); }).length;
  const future = items.filter(f => { const t = dueDate(f); return t > now + dayMs && !isNaN(t); }).length;
  view.innerHTML = `
    ${pageHead('FOLLOW-UPS', 'Follow-ups', 'Customers who went quiet — the AI sends one gentle reminder, and only once, within 24 hours.')}
    <div class="grid grid-4">
      <div class="stat-card"><div class="stat-num">${dueToday}</div><div class="stat-label">DUE TODAY</div></div>
      <div class="stat-card"><div class="stat-num">${dueWeek}</div><div class="stat-label">DUE THIS WEEK</div></div>
      <div class="stat-card"><div class="stat-num">${future}</div><div class="stat-label">DUE IN THE FUTURE</div></div>
      <div class="stat-card"><div class="stat-num">—</div><div class="stat-label">SENT LAST 30 DAYS</div></div>
    </div>
    <div class="toolbar">
      <select id="fuPageSel" style="max-width:220px"><option>All pages</option></select>
      <div class="toggle-row" style="margin:0;padding:0;border:none"><span><strong>Follow-up is ${fuOn ? 'on' : 'off'}</strong><small>${fuOn ? 'the AI sends one reminder, inside Meta\'s 24-hour window.' : 'Off thakle kauke kono reminder jabe na.'}</small></span>
      <span class="toggle"><input type="checkbox" id="fuSwitch" ${fuOn ? 'checked' : ''}><span class="slider"></span></span></div>
      <button class="btn btn-outline" id="fuToggleBtn">${fuOn ? 'Turn it off' : 'Turn it on'}</button>
    </div>
    <div class="card"><h3>${ICON.settings} How it works — the exact order</h3>
      <div class="step-list">
        <div class="step"><span class="step-num">১</span><div><strong>First message right away</strong><p>Customer jotoi proshno kore, AI thik moto uttor dey.</p></div></div>
        <div class="step"><span class="step-num">২</span><div><strong>Did not answer within an hour</strong><p>Customer jodi ek ghonta uttor na dey, AI porer dhape jay.</p></div></div>
        <div class="step"><span class="step-num">৩</span><div><strong>In 12 hours one more message, just one</strong><p>Bhodro vabe ekbar mone koriye dey — ar ekbar na.</p></div></div>
        <div class="step"><span class="step-num">৪</span><div><strong>Still no answer, notification to call yourself</strong><p>Customer jodi ekhono sara na dey, apnake call korar jonno notification asbe.</p></div></div>
        <div class="step"><span class="step-num">৫</span><div><strong>Did not buy, AI writes why in the follow-up's notes</strong><p>Harano-r karon follow-up-er note-e lekha thake — apni pore dekhte parben.</p></div></div>
      </div>
      <p class="small" style="color:var(--amber);font-weight:600;margin-top:12px">Follow-ups have a limit — at most one reminder per customer, in 24 hours. Birokto kora hobe na.</p>
    </div>
    <div class="grid grid-2">
      <div class="card"><div class="toggle-row" style="border:none;padding:0"><span><strong>Hot</strong><small>Those who almost bought — a 10% reminder within 24 hours.</small></span>
      <span class="toggle"><input type="checkbox" id="fuHot" ${hotOn ? 'checked' : ''}><span class="slider"></span></span></div></div>
      <div class="card"><div class="toggle-row" style="border:none;padding:0"><span><strong>Warm</strong><small>Those who asked — a new offer or price within 48 hours.</small></span>
      <span class="toggle"><input type="checkbox" id="fuWarm" ${warmOn ? 'checked' : ''}><span class="slider"></span></span></div></div>
    </div>
    <div class="pill-tabs" id="fuTabs">
      <button class="filter-chip active" data-t="hot">Hot</button>
      <button class="filter-chip" data-t="warm">Warm</button>
      <button class="filter-chip" data-t="all">All</button>
    </div>
    <div class="card"><div id="fuList"></div></div>`;
  let tab = 'hot';
  function drawFu() {
    let list = items.filter(f => {
      if (tab === 'hot') return isHot(f);
      if (tab === 'warm') return !isHot(f);
      return true;
    });
    const box = $('#fuList');
    if (!box) return;
    if (!list.length) { box.innerHTML = emptyState('' + ICON.clock + '', 'Kono follow-up nei', 'Keu daam shune chup hoye gele ekhane follow-up joma hobe.'); return; }
    box.innerHTML = list.map(f => `
    <div class="list-row">
      <div class="list-row-main"><strong>${esc(f.customer_name || '[bracket]')}</strong> ${statusBadge(f.sent ? 'Delivered' : 'Pending')}
        <p>${esc(f.message || '')}</p>
        <p class="small muted">${esc(f.want || '')} • ${ICON.phone} ${esc(f.phone || '')} • Follow-up: ${f.due_at ? fmtDate(f.due_at) : '[bracket]'}</p></div>
      <button class="btn btn-success btn-sm" data-fu-send="${f.id}" ${f.sent ? 'disabled' : ''}>${f.sent ? 'Pathano hoyeche' : 'Send korun'}</button>
    </div>`).join('');
    $$('[data-fu-send]', box).forEach(b => b.addEventListener('click', async () => {
      const r = await api('/api/followups/' + b.dataset.fuSend + '/send', { method: 'POST', body: {} });
      if (r === null) return;
      toast('Follow-up message pathano hoyeche.', 'ok');
      renderFollowups();
    }));
  }
  drawFu();
  $$('#fuTabs .filter-chip').forEach(c => c.addEventListener('click', () => {
    tab = c.dataset.t;
    $$('#fuTabs .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    drawFu();
  }));
  async function setFu(key, val, msg) {
    const r = await api('/api/settings', { method: 'PATCH', body: { [key]: val } });
    if (r === null) return;
    toast(msg, 'ok'); renderFollowups();
  }
  $('#fuSwitch').addEventListener('change', (e) => setFu('followup_on', e.target.checked ? '1' : '0', e.target.checked ? 'Follow-up chalu holo.' : 'Follow-up off holo.'));
  $('#fuToggleBtn').addEventListener('click', () => setFu('followup_on', fuOn ? '0' : '1', fuOn ? 'Follow-up off holo.' : 'Follow-up chalu holo.'));
  $('#fuHot').addEventListener('change', (e) => setFu('followup_hot_on', e.target.checked ? '1' : '0', 'Hot follow-up ' + (e.target.checked ? 'chalu.' : 'off.')));
  $('#fuWarm').addEventListener('change', (e) => setFu('followup_warm_on', e.target.checked ? '1' : '0', 'Warm follow-up ' + (e.target.checked ? 'chalu.' : 'off.')));
}
/* ================= BOOKINGS ================= */
const BK_TILES = ['ALL', 'TODAY', 'TOMORROW', 'THIS WEEK', 'REQUESTED', 'NO-SHOW', 'UPCOMING', 'PENDING', 'CANCELLED', 'COMPLETED'];
async function renderBookings() {
  const view = $('#view');
  const data = await api('/api/bookings', { quiet: true });
  const bookings = asList(data);
  view.innerHTML = `
    ${pageHead('BOOKINGS', 'Bookings', 'Booking requests, appointments, and service bookings — all in one place.')}
    <div class="toolbar">
      <input type="text" id="bkSearch" class="search-box" placeholder="Search by name, phone, or service…">
      <select id="bkFilter" style="max-width:150px"><option value="all">Filters</option><option value="today">Today</option><option value="requested">Requested</option><option value="completed">Completed</option></select>
      <select id="bkPage" style="max-width:150px"><option>All pages</option></select>
      <select id="bkWho" style="max-width:150px"><option>Everyone</option></select>
      <button class="btn btn-outline" id="bkExcel" disabled>Excel</button>
      <button class="btn btn-outline" id="bkPrint" disabled>Print</button>
      <button class="btn btn-outline" id="bkClosed" disabled>Closed days</button>
      <button class="btn btn-outline" id="bkSettingsBtn">Booking settings ${ICON.arrowRight}</button>
      <button class="btn" id="addBookingBtn">+ Add booking</button>
    </div>
    <div class="pill-tabs" id="bkTabs">
      <button class="filter-chip active" data-t="requested">Requested</button>
      <button class="filter-chip" data-t="upcoming">Upcoming</button>
      <button class="filter-chip" data-t="completed">Completed</button>
      <button class="filter-chip" data-t="no-show">No-show</button>
      <button class="filter-chip" data-t="cancelled">Cancelled</button>
    </div>
    <div class="tile-row" id="bkTiles">${BK_TILES.map((t, i) => `<button class="tile ${i === 0 ? 'active' : ''}" data-tile="${t}">${t}</button>`).join('')}</div>
    <div class="grid grid-3" id="bkGrid"></div>
    <div class="card"><div id="bkList"></div></div>`;
  let tab = 'requested';
  let tile = 'ALL';
  function drawBk() {
    const q = ($('#bkSearch').value || '').trim().toLowerCase();
    const today = new Date().toISOString().slice(0, 10);
    const tom = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const weekEnd = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    let list = bookings.filter(b => {
      const d = (b.when_text || '').slice(0, 10);
      if (tab === 'requested') return b.status === 'requested' || b.status === 'booked';
      if (tab === 'upcoming') return b.status === 'confirmed' && d >= today;
      if (tab === 'completed') return b.status === 'completed';
      if (tab === 'no-show') return b.status === 'no-show';
      if (tab === 'cancelled') return b.status === 'cancelled';
      return true;
    });
    if (tile === 'TODAY') list = list.filter(b => (b.when_text || '').slice(0, 10) === today);
    if (tile === 'TOMORROW') list = list.filter(b => (b.when_text || '').slice(0, 10) === tom);
    if (tile === 'THIS WEEK') list = list.filter(b => { const d = (b.when_text || '').slice(0, 10); return d >= today && d <= weekEnd; });
    if (tile === 'REQUESTED') list = list.filter(b => b.status === 'requested' || b.status === 'booked');
    if (tile === 'NO-SHOW') list = list.filter(b => b.status === 'no-show');
    if (tile === 'UPCOMING') list = list.filter(b => b.status === 'confirmed');
    if (tile === 'PENDING') list = list.filter(b => b.status === 'requested' || b.status === 'booked');
    if (tile === 'CANCELLED') list = list.filter(b => b.status === 'cancelled');
    if (tile === 'COMPLETED') list = list.filter(b => b.status === 'completed');
    if (q) list = list.filter(b => ((b.customer_name || '') + ' ' + (b.phone || '') + ' ' + (b.item || '')).toLowerCase().includes(q));
    const counts = { ALL: bookings.length, TODAY: bookings.filter(b => (b.when_text || '').slice(0, 10) === today).length, TOMORROW: bookings.filter(b => (b.when_text || '').slice(0, 10) === tom).length, 'THIS WEEK': bookings.filter(b => { const d = (b.when_text || '').slice(0, 10); return d >= today && d <= weekEnd; }).length, REQUESTED: bookings.filter(b => b.status === 'requested' || b.status === 'booked').length, 'NO-SHOW': bookings.filter(b => b.status === 'no-show').length, UPCOMING: bookings.filter(b => b.status === 'confirmed').length, PENDING: bookings.filter(b => b.status === 'requested' || b.status === 'booked').length, CANCELLED: bookings.filter(b => b.status === 'cancelled').length, COMPLETED: bookings.filter(b => b.status === 'completed').length };
    $$('#bkTiles .tile').forEach(t => { t.textContent = t.dataset.tile + ' (' + (counts[t.dataset.tile] || 0) + ')'; t.classList.toggle('active', t.dataset.tile === tile); });
    const box = $('#bkList');
    if (!box) return;
    if (!list.length) { box.innerHTML = emptyState('' + ICON.calendar + '', 'Kono booking nei', 'Booking request ele ekhane dekhabe.'); return; }
    box.innerHTML = list.map(b => `
    <div class="list-row">
      <div class="list-row-main"><strong>${esc(b.customer_name || '[bracket]')}</strong> ${statusBadge(b.status || 'requested')}
        <p>${esc(b.item || '')}</p>
        <p class="small muted">${ICON.phone} ${esc(b.phone || '[bracket]')} • ${ICON.clock} ${b.when_text ? fmtDate(b.when_text) : '[bracket]'}${b.time_words ? ' • ' + esc(b.time_words) : ''}${b.price ? ' • ৳' + Number(b.price).toLocaleString('en-IN') : ''}${b.note ? ' • ' + esc(b.note) : ''}</p></div>
      <div class="btn-row" style="margin-top:0">
        ${(b.status === 'requested' || b.status === 'booked') ? `<button class="btn btn-success btn-sm" data-bk-confirm="${b.id}">Confirm</button>` : ''}
        ${b.status === 'confirmed' ? `<button class="btn btn-success btn-sm" data-bk-done="${b.id}">Complete</button><button class="btn btn-outline btn-sm" data-bk-noshow="${b.id}">No-show</button>` : ''}
        <button class="btn btn-danger btn-sm" data-bk-cancel="${b.id}">Cancel</button>
      </div>
    </div>`).join('');
    $$('[data-bk-confirm]', box).forEach(x => x.addEventListener('click', () => bkAction(x.dataset.bkConfirm, 'confirmed', 'Booking confirm hoyeche.')));
    $$('[data-bk-done]', box).forEach(x => x.addEventListener('click', () => bkAction(x.dataset.bkDone, 'completed', 'Booking complete hoyeche.')));
    $$('[data-bk-noshow]', box).forEach(x => x.addEventListener('click', () => bkAction(x.dataset.bkNoshow, 'no-show', 'No-show hisebe mark hoyeche.')));
    $$('[data-bk-cancel]', box).forEach(x => x.addEventListener('click', () => bkAction(x.dataset.bkCancel, 'cancelled', 'Booking cancel hoyeche.')));
  }
  async function bkAction(id, status, msg) {
    const r = await api('/api/bookings/' + id, { method: 'PATCH', body: { status } });
    if (r === null) return;
    toast(msg, 'ok'); renderBookings();
  }
  drawBk();
  $('#bkSearch').addEventListener('input', drawBk);
  $('#bkFilter').addEventListener('change', (e) => { drawBk(); });
  $$('#bkTabs .filter-chip').forEach(c => c.addEventListener('click', () => {
    tab = c.dataset.t;
    $$('#bkTabs .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    drawBk();
  }));
  $$('#bkTiles .tile').forEach(t => t.addEventListener('click', () => { tile = t.dataset.tile; drawBk(); }));
  $('#bkSettingsBtn').addEventListener('click', () => switchView('business'));
  $('#addBookingBtn').addEventListener('click', () => openBookingForm());
}
function openBookingForm() {
  openModal('Add booking', `
    <form id="bkForm">
      <label>Keu ki eta bole? <span class="muted small">(notification)</span></label>
      <label style="font-weight:400"><input type="radio" name="bkNotify" value="we-tell" checked style="width:auto"> <strong>We tell them ourselves</strong> — nothing is sent; you get a reminder to call them</label>
      <label style="font-weight:400"><input type="radio" name="bkNotify" value="whatsapp" style="width:auto"> <strong>WhatsApp</strong> — confirmation ar reminder WhatsApp-e jabe</label>
      <label>Customer's name</label><input id="bkName" required>
      <label>Mobile</label><input id="bkPhone" placeholder="01712345678" required>
      <label>What the booking is for</label><input id="bkWhat" placeholder="e.g. Italy consultation" required>
      <label>Date and time (Dhaka)</label><input id="bkDate" type="datetime-local" required>
      <label>Price ৳ <span class="muted">(optional)</span></label><input id="bkPrice" type="number" min="0" step="1">
      <label>Time in your words <span class="muted">(optional)</span></label><input id="bkTimeWords" placeholder="e.g. serial 7, ask for Rafi">
      <label>Note for the customer <span class="muted">(optional)</span></label><textarea id="bkNote"></textarea>
      <div class="btn-row"><button class="btn btn-outline" id="bkMic" type="button">${ICON.mic} Speak to type</button>
      <button class="btn" type="submit">${ICON.check} Add booking</button></div>
    </form>`);
  $('#bkMic').addEventListener('click', () => toast('Speak to type: mic-e bolle lekha hoye jabe — demo-te type kore likhun.'));
  $('#bkForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await api('/api/bookings', { method: 'POST', body: {
      name: $('#bkName').value.trim(), phone: $('#bkPhone').value.trim(), item: $('#bkWhat').value.trim(),
      when_text: $('#bkDate').value, status: 'requested', price: $('#bkPrice').value ? Number($('#bkPrice').value) : null,
      time_words: $('#bkTimeWords').value.trim(), note: $('#bkNote').value.trim(),
      notify: document.querySelector('input[name="bkNotify"]:checked').value,
    } });
    if (r === null) return;
    closeModal(); toast('Booking jog hoyeche.', 'ok');
    if (state.view === 'bookings') renderBookings();
  });
}
/* ================= AI AGENT (Agent Desk) ================= */
async function renderAiAgent() {
  const view = $('#view');
  const sData = await api('/api/settings', { quiet: true });
  const s = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
  const rulesData = await api('/api/ai/rules', { quiet: true });
  const rules = asList(rulesData);
  const instrCats = [
    { key: 'instr_shop', title: 'About the shop', hint: 'Apnar dokan somporke — ki bechen, kothay, kobe khola.' },
    { key: 'instr_voice', title: 'Your voice', hint: 'AI kivabe kotha bolbe — bhodro, choto kore, Sir/Ma\'am bole.' },
    { key: 'instr_exact', title: 'Your exact words', hint: 'Kichu uttor hobe-hobe ei bhashay bolte hobe — ekhane likhun.' },
    { key: 'instr_extra', title: 'Anything else', hint: 'Ar ja kichu AI-ke janate chan.' },
  ];
  const instrVal = (k) => { const r = rules.find(r => (r.rule_text || '').startsWith('[' + k + ']')); return r ? r.rule_text.replace('[' + k + '] ', '') : ''; };
  view.innerHTML = `
    ${pageHead('AI AGENT SETTINGS', 'Agent Desk', 'Your AI agent — what it knows, how it talks, and how to test it. Nothing customer-facing changes until you approve it.')}
    <div class="card"><h3>${ICON.globe} Language</h3>
      <div class="pill-tabs" id="agLang">
        <button class="filter-chip ${(s.ai_lang || 'bn') === 'bn' ? 'active' : ''}" data-l="bn">বাংলা</button>
        <button class="filter-chip ${s.ai_lang === 'en' ? 'active' : ''}" data-l="en">English</button>
        <button class="filter-chip ${s.ai_lang === 'both' ? 'active' : ''}" data-l="both">দুটোই — গ্রাহক যে ভাষায় লেখে</button>
      </div></div>
    <div class="card" style="border-left:4px solid var(--amber)">
      <h3>${ICON.alert} Agent Desk isn't set up for this page yet</h3>
      <p class="muted">Niche business-er tottho ar nirdeshona likhun — tahole agent set up hobe, ar apni test kore dekhte parben.</p>
    </div>
    <div class="card"><h3>${ICON.store} Business</h3>
      <div class="form-grid">
        <div><label>Business name</label><input id="agBizName" value="${esc(s.shop_name || '')}"></div>
        <div><label>Opening hours</label><input id="agHours" value="${esc(s.open_hours || 'শনি–বৃহস্পতি, সকাল ১০টা–রাত ৮টা')}"></div>
      </div>
      <div class="btn-row"><button class="btn btn-sm" id="agSaveBiz">সেভ করুন</button></div></div>
    <div class="card"><h3>${ICON.chat} AI কীভাবে কথা বলবে</h3>
      <p class="muted small">Business Details-er sathe jukto — ekhane bodlale okhaneo bodle jabe।</p>
      <dl class="kv">
        <dt>উত্তরের ভাষা</dt><dd>${s.ai_lang === 'en' ? 'ইংরেজি' : s.ai_lang === 'both' ? 'দুটোই — গ্রাহক যে ভাষায় লেখে' : 'বাংলা'}</dd>
        <dt>কথার ধরন</dt><dd>${esc(s.ai_tone || 'আন্তরিক, ছোট ছোট উত্তর')}</dd>
        <dt>গ্রাহককে কী বলে ডাকবে</dt><dd>${(s.ai_address || 'sir') === 'bhai' ? 'ভাইয়া / আপু' : 'স্যার / ম্যাম'}${String(s.ai_name_address) === '1' ? ' · নামসহ' : ''}</dd>
        <dt>প্রথম মেসেজ</dt><dd>${esc(s.ai_first_message || 'আসসালামু আলাইকুম! কীভাবে সাহায্য করতে পারি?')}</dd>
      </dl>
      <div class="btn-row"><button class="btn btn-outline btn-sm" id="agGoVoice">Business Details-e bodlan ${ICON.arrowRight}</button></div></div>
    <div class="card"><h3>${ICON.edit} আপনার নির্দেশনা</h3>
      ${instrCats.map(c => `<div class="instr-cat"><div class="list-row">
        <div class="list-row-main"><strong>${esc(c.title)}</strong><p class="small muted">${esc(c.hint)}</p>
        <p>${esc(instrVal(c.key)) || '<span class="muted">ekhono kichu lekha hoy ni.</span>'}</p></div>
        <button class="btn btn-outline btn-sm" data-instr="${c.key}">লিখুন</button>
      </div></div>`).join('')}
      <div class="btn-row"><button class="btn btn-outline btn-sm" id="agAddInstr">+ নতুন নির্দেশনা যোগ করুন</button></div></div>
    <div class="grid grid-2">
      <div class="card"><h3>${ICON.chart} অবস্থা (Status)</h3>
        <dl class="kv">
          <dt>শেষ পরীক্ষার উত্তর</dt><dd>${esc(s.ai_last_test || '—')}</dd>
          <dt>গত ২৪ ঘণ্টায় পরীক্ষা</dt><dd>${esc(s.ai_test_count_24h || '০')}</dd>
          <dt>প্রকাশিত সংস্করণ</dt><dd>${esc(s.ai_published_version || '—')}</dd>
        </dl>
        <div class="btn-row"><button class="btn btn-outline btn-sm" id="agRevert" ${s.ai_published_version ? '' : 'disabled'}>শেষ প্রকাশ ফিরিয়ে নিন</button></div></div>
      <div class="card"><h3>${ICON.flask} পরীক্ষা করে দেখুন</h3>
        <p class="muted small">Customer hisebe likhun — AI ki uttor dey, age ekhane dekhe nin. Test chat-ti demo chat 1-e joma hoy (customer-ke alada kore kichu jay na).</p>
        <div class="test-chat" id="agTestChat">
          <div class="chat-bubble bubble-in"> Test chat — notun chat. Jekono proshno korun.</div>
        </div>
        <div class="composer-row">
          <input id="agTestInput" placeholder="গ্রাহক হিসেবে লিখুন…" style="flex:1">
          <button class="btn btn-outline btn-sm" id="agTestImg">${ICON.camera}</button>
          <button class="btn btn-outline btn-sm" id="agTestVoice">${ICON.mic}</button>
          <button class="btn btn-sm" id="agTestSend">Send</button>
        </div>
        <p class="small muted">Images and voice notes you send are kept for 8 days, then deleted.</p></div>
    </div>
    <div class="card"><h3>${ICON.target} Practice mode</h3>
      <div class="toggle-row" style="border:none;padding:0"><span>Practice mode<small>Chalu thakle AI sudhu practice chat-e uttor dey — asol customer-ke kichu jay na.</small></span>
      <span class="toggle"><input type="checkbox" id="agPractice" ${String(s.practice_mode) === '1' ? 'checked' : ''}><span class="slider"></span></span></div></div>
    <div class="card"><h3>${ICON.target} Training — niyom ar shikkha</h3>
      <p class="muted">The AI is always learning from your corrections. Niyom nijer bhashay likhun — agent nije test kore, apni ha bolle tobei live hobe.</p>
      <div id="trainingList"></div>
      <div class="btn-row"><button class="btn btn-outline btn-sm" id="agAddRule">+ Niyom jog korun</button></div></div>
    <div class="card"><h3>${ICON.book} Knowledge</h3><p class="muted">Fee, rule, delivery charge — AI egulo theke uttor dey.</p>
      <div class="btn-row"><button class="btn btn-outline btn-sm" id="agGoKnowledge">Knowledge khulun</button></div></div>`;
  $$('#agLang .filter-chip').forEach(c => c.addEventListener('click', async () => {
    const r = await api('/api/settings', { method: 'PATCH', body: { ai_lang: c.dataset.l } });
    if (r === null) return;
    toast('AI-er bhasha ' + (c.dataset.l === 'bn' ? 'Bangla' : c.dataset.l === 'en' ? 'English' : 'দুটোই (গ্রাহক যে ভাষায় লেখে)') + ' kora holo.', 'ok'); renderAiAgent();
  }));
  $('#agGoVoice').addEventListener('click', () => switchView('business'));
  $('#agSaveBiz').addEventListener('click', async () => {
    const r = await api('/api/settings', { method: 'PATCH', body: { shop_name: $('#agBizName').value.trim(), open_hours: $('#agHours').value.trim() } });
    if (r === null) return;
    toast('Business tottho save hoyeche.', 'ok');
  });
  async function saveInstr(key, title, existing) {
    openModal('' + title, `
      <form id="instrForm">
        <textarea id="instrText" placeholder="Nirdeshona likhun…">${esc(existing)}</textarea>
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`);
    $('#instrForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = $('#instrText').value.trim();
      if (!text) return;
      const r = await api('/api/ai/rules', { method: 'POST', body: { rule_text: '[' + key + '] ' + text } });
      if (r === null) return;
      closeModal(); toast('Nirdeshona save hoyeche.', 'ok'); renderAiAgent();
    });
  }
  $$('[data-instr]').forEach(b => b.addEventListener('click', () => {
    const cat = instrCats.find(c => c.key === b.dataset.instr);
    saveInstr(cat.key, cat.title, instrVal(cat.key));
  }));
  $('#agAddInstr').addEventListener('click', () => {
    openModal('নতুন নির্দেশনা', `
      <form id="instrForm2">
        <label>Shironam</label><input id="instrTitle2" placeholder="jemon: Delivery note">
        <label>Nirdeshona</label><textarea id="instrText2" placeholder="Nirdeshona likhun…"></textarea>
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`);
    $('#instrForm2').addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = $('#instrText2').value.trim();
      if (!text) return;
      const title = $('#instrTitle2').value.trim() || 'Notun nirdeshona';
      const r = await api('/api/ai/rules', { method: 'POST', body: { rule_text: '[custom] ' + title + ': ' + text } });
      if (r === null) return;
      closeModal(); toast('Nirdeshona save hoyeche.', 'ok'); renderAiAgent();
    });
  });
  $('#agRevert').addEventListener('click', async () => {
    const r = await api('/api/settings', { method: 'PATCH', body: { ai_published_version: '' } });
    if (r === null) return;
    toast('Shesh prokash firiye neoa hoyeche.', 'ok'); renderAiAgent();
  });
  $('#agPractice').addEventListener('change', async (e) => {
    const r = await api('/api/settings', { method: 'PATCH', body: { practice_mode: e.target.checked ? '1' : '0' } });
    if (r === null) { e.target.checked = !e.target.checked; return; }
    toast(e.target.checked ? 'Practice mode chalu — asol customer-ke kichu jabe na.' : 'Practice mode off.', 'ok');
  });
  $('#agGoKnowledge').addEventListener('click', () => switchView('knowledge'));
  $('#agTestImg').addEventListener('click', () => toast('Chobi pathale AI product chinte parbe — demo-te chobi upload nei.'));
  $('#agTestVoice').addEventListener('click', () => toast('Voice note shune AI bujhte pare — demo-te voice nei, likhe pathan.'));
  async function sendTest() {
    const input = $('#agTestInput');
    const q = input.value.trim();
    if (!q) return;
    const chat = $('#agTestChat');
    chat.insertAdjacentHTML('beforeend', `<div class="chat-bubble bubble-out">${esc(q)}</div>`);
    input.value = '';
    const d = await api('/api/conversations/1/agent-reply', { method: 'POST', body: { text: q } });
    const reply = (d && d.reply) ? d.reply : 'jene janacchi — team-ke janano hoyeche.';
    chat.insertAdjacentHTML('beforeend', `<div class="chat-bubble bubble-in">${esc(reply)}</div>`);
    chat.scrollTop = chat.scrollHeight;
    const c = Number(s.ai_test_count_24h || 0) + 1;
    await api('/api/settings', { method: 'PATCH', body: { ai_last_test: q, ai_test_count_24h: String(c) }, quiet: true });
  }
  $('#agTestSend').addEventListener('click', sendTest);
  $('#agTestInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sendTest(); } });
  const tl = $('#trainingList');
  if (tl) {
    const trained = rules.filter(r => !(r.rule_text || '').startsWith('[instr') && !(r.rule_text || '').startsWith('[custom]') && !(r.rule_text || '').startsWith('Knowledge:'));
    tl.innerHTML = trained.length ? trained.map(r => `<div class="list-row"><div class="list-row-main"><strong>${esc(r.rule_text || '')}</strong>
      <p class="small muted">${r.live ? '' + ICON.checkCircle + ' Live' : '' + ICON.history + ' Test pending'} • v${r.version || 1}${r.test_result ? ' • ' + esc(r.test_result.slice(0, 80)) : ''}</p></div>
      <div class="btn-row" style="margin-top:0">
        ${r.live ? '' : `<button class="btn btn-outline btn-sm" data-rule-test="${r.id}">Test korun</button>`}
        ${r.test_result && !r.live ? `<button class="btn btn-success btn-sm" data-rule-live="${r.id}">Live korun</button>` : ''}
        ${r.live ? `<button class="btn btn-outline btn-sm" data-rule-rollback="${r.id}">Firiye nin</button>` : ''}
      </div></div>`).join('') : '<p class="muted small">Ekhono kono training nei — vul uttor-e ' + ICON.thumbsDown + ' dile shekhane theke shekhan.</p>';
    $$('[data-rule-test]', tl).forEach(b => b.addEventListener('click', async () => {
      const r = await api('/api/ai/rules/' + b.dataset.ruleTest + '/test', { method: 'POST', body: {} });
      if (r === null) return;
      toast('Test pass — ekhon Live korte parben.', 'ok'); renderAiAgent();
    }));
    $$('[data-rule-live]', tl).forEach(b => b.addEventListener('click', async () => {
      const r = await api('/api/ai/rules/' + b.dataset.ruleLive + '/activate', { method: 'POST', body: {} });
      if (r === null) return;
      toast('Rule-ta ekhon live.', 'ok'); renderAiAgent();
    }));
    $$('[data-rule-rollback]', tl).forEach(b => b.addEventListener('click', async () => {
      const r = await api('/api/ai/rules/' + b.dataset.ruleRollback + '/rollback', { method: 'POST', body: {} });
      if (r === null) return;
      toast('Ager obosthay fera hoyeche.', 'ok'); renderAiAgent();
    }));
  }
  $('#agAddRule').addEventListener('click', () => {
    openModal('Notun niyom shekhan', `
      <form id="ruleForm">
        <label>Customer ki bole? (proshno)</label><input id="ruleQ" required placeholder="jemon: delivery charge koto?">
        <label>AI ki uttor dibe?</label><input id="ruleA" required placeholder="jemon: Dhaka-r vitore ৳70, bahire ৳100.">
        <div class="btn-row"><button class="btn" type="submit">Shekhan</button></div>
      </form>`);
    $('#ruleForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = $('#ruleQ').value.trim();
      const a = $('#ruleA').value.trim();
      const r = await api('/api/ai/rules', { method: 'POST', body: { rule_text: 'Customer bole: "' + q + '" — AI bolbe: "' + a + '"' } });
      if (r === null) return;
      closeModal(); toast('AI-ke notun niyom shekhano hoyeche — test kore Live korun.', 'ok'); renderAiAgent();
    });
  });
}
/* ================= SAVE REPLY ================= */
async function renderSaveReply() {
  const view = $('#view');
  const data = await api('/api/saved-replies', { quiet: true });
  const replies = asList(data);
  view.innerHTML = `
    ${pageHead('SAVED REPLIES', 'Saved Replies', 'Write once, answer automatically — free, no credit, no AI.')}
    <div class="toolbar">
      <button class="btn" id="srNew">New reply</button>
      <button class="btn" id="srBuild">${ICON.zap} Build automatic replies</button>
      <input type="text" id="srSearch" class="search-box" placeholder="Search replies…">
      <select id="srAnyone" style="max-width:150px"><option>Anyone</option></select>
      <button class="btn btn-outline" id="srFilters">Filters</button>
    </div>
    <div class="pill-tabs" id="srTabs">
      <button class="filter-chip active" data-t="all">All (${replies.length})</button>
      <button class="filter-chip" data-t="manual">Manual (${replies.filter(r => !r.auto_reply).length})</button>
      <button class="filter-chip" data-t="auto">Automatic (${replies.filter(r => r.auto_reply).length})</button>
    </div>
    <div class="card"><div id="srList"></div></div>`;
  let tab = 'all';
  function drawSr() {
    const q = ($('#srSearch').value || '').trim().toLowerCase();
    let list = replies.filter(r => {
      if (tab === 'manual') return !r.auto_reply;
      if (tab === 'auto') return !!r.auto_reply;
      return true;
    });
    if (q) list = list.filter(r => ((r.trigger_text || '') + ' ' + (r.reply_text || '')).toLowerCase().includes(q));
    const box = $('#srList');
    if (!box) return;
    if (!list.length) { box.innerHTML = emptyState('' + ICON.zap + '', 'Kono saved reply nei', 'Prothom reply-ta banan — eke "Answer Automatically" chalu korlei AI free-te uttor dibe.'); return; }
    box.innerHTML = list.map(r => `
    <div class="list-row">
      <div class="list-row-main"><strong>/${esc(r.trigger_text || '')}</strong> ${r.auto_reply ? '<span class="badge badge-lime">' + ICON.zap + ' Auto</span>' : '<span class="badge badge-grey">Manual</span>'}
        <p>${esc(r.reply_text || '')}</p>
        <p class="small muted">Used ${r.use_count || 0} times</p></div>
      <div class="btn-row" style="margin-top:0">
        <button class="btn btn-outline btn-sm" data-sr-toggle="${r.id}">${r.auto_reply ? 'Auto off korun' : 'Auto chalu korun'}</button>
        <button class="btn btn-outline btn-sm" data-sr-edit="${r.id}">Edit</button>
        <button class="btn btn-danger btn-sm" data-sr-del="${r.id}">Delete</button>
      </div>
    </div>`).join('');
    $$('[data-sr-toggle]', box).forEach(b => b.addEventListener('click', async () => {
      const item = replies.find(x => Number(x.id) === Number(b.dataset.srToggle));
      const r = await api('/api/saved-replies/' + b.dataset.srToggle, { method: 'PATCH', body: { auto_reply: item && item.auto_reply ? 0 : 1 } });
      if (r === null) return;
      toast('Saved reply ' + (item && item.auto_reply ? 'manual holo.' : 'automatic holo — ekhon free-te uttor dibe.'), 'ok');
      renderSaveReply();
    }));
    $$('[data-sr-edit]', box).forEach(b => b.addEventListener('click', () => {
      const item = replies.find(x => Number(x.id) === Number(b.dataset.srEdit));
      openModal('Edit reply', `
        <form id="srEditForm">
          <label>Trigger (slash command)</label><input id="srETrigger" value="${esc(item.trigger_text || '')}">
          <label>Uttor</label><textarea id="srEAnswer">${esc(item.reply_text || '')}</textarea>
          <label><input type="checkbox" id="srEAuto" style="width:auto" ${item.auto_reply ? 'checked' : ''}> Answer Automatically</label>
          <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
        </form>`);
      $('#srEditForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const r = await api('/api/saved-replies/' + item.id, { method: 'PATCH', body: { trigger_text: $('#srETrigger').value.trim(), reply_text: $('#srEAnswer').value.trim(), auto_reply: $('#srEAuto').checked ? 1 : 0 } });
        if (r === null) return;
        closeModal(); toast('Saved reply update hoyeche.', 'ok'); renderSaveReply();
      });
    }));
    $$('[data-sr-del]', box).forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Ei reply-ta muche felben?')) return;
      const r = await api('/api/saved-replies/' + b.dataset.srDel, { method: 'DELETE' });
      if (r === null) return;
      toast('Reply muche fela hoyeche.', 'ok'); renderSaveReply();
    }));
  }
  drawSr();
  $('#srSearch').addEventListener('input', drawSr);
  $$('#srTabs .filter-chip').forEach(c => c.addEventListener('click', () => {
    tab = c.dataset.t;
    $$('#srTabs .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    drawSr();
  }));
  $('#srFilters').addEventListener('click', () => toast('Filter: tab diye Manual/Automatic vag korun.'));
  $('#srNew').addEventListener('click', () => {
    openModal('Notun saved reply', `
      <form id="srForm">
        <label>Trigger (slash command) — jemon: delivery</label><input id="srTrigger" required placeholder="delivery">
        <label>Uttor</label><textarea id="srAnswer" required placeholder="Dhaka-r vitore delivery charge ৳70, bahire ৳100."></textarea>
        <label><input type="checkbox" id="srAuto" style="width:auto" checked> Answer Automatically — chalu thakle AI nije theke uttor dibe, ekdom free</label>
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`);
    $('#srForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/saved-replies', { method: 'POST', body: { trigger_text: $('#srTrigger').value.trim(), reply_text: $('#srAnswer').value.trim(), auto_reply: $('#srAuto').checked ? 1 : 0 } });
      if (r === null) return;
      closeModal(); toast('Saved reply jog hoyeche.', 'ok'); renderSaveReply();
    });
  });
  $('#srBuild').addEventListener('click', async () => {
    await loadProducts();
    let made = 0;
    for (const p of state.products) {
      const trigger = (p.name || '').toLowerCase().replace(/[^a-z0-9\u0980-\u09FF]+/g, '-').slice(0, 30) || ('product-' + p.id);
      const answer = `${p.name} — daam ৳${Number(p.price).toLocaleString('en-IN')}${p.stock > 0 ? ', stock ache (' + p.stock + ' ta).' : ', ekhon stock nei.'} Order korte "Order korte chai" likhun.`;
      const exists = replies.some(r => (r.trigger_text || '') === trigger);
      if (exists) continue;
      const r = await api('/api/saved-replies', { method: 'POST', body: { trigger_text: trigger, reply_text: answer, auto_reply: 1 }, quiet: true });
      if (r !== null) made++;
    }
    if (!made) { toast('Sob product-er auto reply age thekei ache.', 'ok'); return; }
    toast(made + ' ta product-er automatic reply toiri holo — ekhon free-te uttor dibe.', 'ok');
    renderSaveReply();
  });
}
/* ================= PRODUCTS ================= */
async function renderProducts() {
  const view = $('#view');
  // Live + deleted (stat card-er jonno dutoi lage)
  const all = asList(await api('/api/products?include_deleted=1', { quiet: true }));
  const live = all.filter(x => !x.deleted);
  const deleted = all.filter(x => x.deleted);
  state.products = live;
  state.deletedProducts = deleted;
  state.categories = asList(await api('/api/categories', { quiet: true }));
  const brandName = (state.brand && state.brand.brandName) || 'AI Inbox Flow';
  const tab = state.prodTab || 'catalog';
  const withPhoto = live.filter(x => x.photo && x.photo !== '\u{1F6CD}\uFE0F').length;
  const cards = [
    { n: live.length, l: 'PRODUCTS', s: 'live on this page' },
    { n: withPhoto, l: 'WITH A PHOTO', s: 'every product' },
    { n: live.filter(x => x.featured).length, l: 'FEATURED', s: 'pinned on top' },
    { n: live.filter(x => x.hidden).length, l: 'HIDDEN', s: 'the AI never offers them' },
    { n: live.filter(x => x.edited_in_panel).length, l: 'EDITED IN PANEL', s: 'not in the source' },
    { n: deleted.length, l: 'DELETED', s: 'restore any time' },
  ];
  view.innerHTML = `
    ${pageHead('PRODUCTS', 'Products', 'The catalog the AI sells from, uploaded here or read from your store. Every product is indexed once, on your account\'s AI credit, so the AI can tell which product is in a customer\'s photo and suggest the right one when they ask in words. A sync shows you what it would change before it changes anything.')}
    <div class="prod-tab-row">
      <span class="pill-tabs" id="prodTabs" style="margin:0">
        ${[['catalog', 'Catalog (' + live.length + ')'], ['sync', 'Sync'], ['photos', 'Photos'], ['stock', 'Stock'], ['offers', 'Offers'], ['numbers', 'Numbers']].map(([t, l]) =>
          `<button class="filter-chip ${tab === t ? 'active' : ''}" data-t="${t}">${l}${t === 'stock' ? ' <span class="badge badge-green">on</span>' : ''}</button>`).join('')}
      </span>
      <span class="small muted">${esc(brandName)}</span>
    </div>
    <div class="grid grid-6" style="margin-top:14px">
      ${cards.map(c => `<div class="stat-card"><div class="stat-num">${c.n}</div><div class="stat-label">${c.l}</div><div class="small muted">${c.s}</div></div>`).join('')}
    </div>
    <div id="prodTabBody" style="margin-top:16px"></div>`;
  $$('#prodTabs .filter-chip').forEach(c => c.addEventListener('click', () => {
    state.prodTab = c.dataset.t;
    renderProducts();
  }));
  drawProdTab(tab, live, deleted);
}
async function drawProdTab(tab, live, deleted) {
  const box = $('#prodTabBody');
  if (!box) return;
  // ---- Catalog: search + filter + image-match + grid ----
  if (tab === 'catalog') {
    box.innerHTML = `
      <div class="toolbar">
        <input id="prodSearch" placeholder="Search by code, name or category" value="${esc(state.prodSearch || '')}" style="flex:1;min-width:200px">
        <select id="prodFilter">
          <option value="all" ${state.prodFilter === 'all' ? 'selected' : ''}>All products</option>
          <option value="featured" ${state.prodFilter === 'featured' ? 'selected' : ''}>Featured</option>
          <option value="hidden" ${state.prodFilter === 'hidden' ? 'selected' : ''}>Hidden</option>
          <option value="out" ${state.prodFilter === 'out' ? 'selected' : ''}>Out of stock</option>
          <option value="photo" ${state.prodFilter === 'photo' ? 'selected' : ''}>With photo</option>
          <option value="deleted" ${state.prodFilter === 'deleted' ? 'selected' : ''}>Deleted</option>
        </select>
        <span class="small muted" id="prodNothing" hidden>nothing to show</span>
        <button class="btn btn-outline" id="importFbBtn">Facebook থেকে প্রোডাক্ট আনুন</button>
        <button class="btn" id="addProductBtn">+ Add product</button>
      </div>
      <div class="prod-layout">
        <aside class="prod-side card" id="prodSide"></aside>
        <div class="prod-main">
          <div class="card"><h3>${ICON.search} Chobi diye product khujun (image match)</h3>
            <p class="muted small">Customer-er pathano chobi / live screenshot diye catalogue theke product khuje ber kora hoy — nishchit na hole kachakachi koyta dekhano hoy.</p>
            <form id="matchForm"><input id="matchText" placeholder="Chobi-r bornona likhun — jemon: laal kurti, haat-e kaj kora" required>
            <div class="btn-row"><button class="btn" type="submit">Match khujun</button></div></form>
            <div id="matchOut" style="margin-top:12px"></div></div>
          <div class="product-grid" id="productGrid"><p class="muted">Load hocche…</p></div>
        </div>
      </div>`;
    $('#addProductBtn').addEventListener('click', () => openProductForm(null));
    $('#importFbBtn').addEventListener('click', () => openFacebookImport());
    $('#prodSearch').addEventListener('input', (e) => { state.prodSearch = e.target.value; renderProductGrid(); });
    $('#prodFilter').addEventListener('change', (e) => { state.prodFilter = e.target.value; renderProductGrid(); });
    $('#matchForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const out = $('#matchOut');
      out.innerHTML = '<p class="muted">Khujche…</p>';
      const data = await api('/api/products/match', { method: 'POST', body: { description: $('#matchText').value.trim() } });
      if (data === null) { out.innerHTML = ''; return; }
      const matched = data.product || data.matched || null;
      const close = asList(data.close_matches || data.matches || data.similar);
      if (matched) {
        out.innerHTML = '<p><strong>' + ICON.checkCircle + ' Match peyechi:</strong></p>' + productCardHtml(matched, true);
      } else if (close.length) {
        out.innerHTML = '<p><strong>Nishchit na — kachakachi koyta dekhun:</strong></p><div class="product-grid">' + close.map(p => productCardHtml(p, true)).join('') + '</div>';
      } else {
        out.innerHTML = emptyState('' + ICON.search + '', 'Kono match pelam na', 'Onno vabe bornona diye abar khujun, ba customer-ke jigges korun.');
      }
      bindProductCards(out);
    });
    renderProductGrid();
    return;
  }
  // ---- Sync: kotha theke product ashe (upload/template/export/history) ----
  if (tab === 'sync') {
    box.innerHTML = `<div class="card"><h3>${ICON.refresh} Sync</h3>
      <div class="card" style="background:var(--surface-muted);margin-bottom:14px">
        <h4>${ICON.globe} Website Sync — website-er product catalogue-e ano</h4>
        <p class="muted small">Website-er URL dile Shopify / WooCommerce / CSV-JSON feed theke product sync hobe (source 'website') — AI tokhon oi product-o dekhate/bikri korte parbe। Site-e ja ache sudhu tai asbe, kokhono banano product noy।</p>
        <div class="form-grid"><div><label>Website / Feed URL</label><input id="webSyncUrl" placeholder="https://apnar-website.com"></div>
        <div><label>Type</label><select id="webSyncKind"><option value="auto">Auto (Shopify ${ICON.arrowRight} WooCommerce ${ICON.arrowRight} feed)</option><option value="feed">CSV/JSON feed URL</option><option value="shopify">Shopify</option><option value="woocommerce">WooCommerce</option></select></div></div>
        <div class="btn-row"><button class="btn" id="webSyncBtn">${ICON.refresh} Website sync korun</button><button class="btn btn-outline" id="pageSyncBtn">${ICON.book} Page-er post theke product anun</button></div>
        <p class="small muted" id="webSyncStatus">Load hocche…</p>
      </div>
      <p class="muted small">Where the products come from · ${esc((state.brand && state.brand.brandName) || 'AI Inbox Flow')}, last sync: never</p>
      <p class="muted">The catalog is read from here on every sync. A sync always shows a preview first; nothing changes until you approve it.</p>
      <label>Source</label>
      <div>
        <label style="font-weight:400"><input type="radio" name="syncSrc" value="here" checked style="width:auto"> Uploaded here</label>
        <label style="font-weight:400"><input type="radio" name="syncSrc" value="woo" style="width:auto"> WooCommerce</label>
      </div>
      <p class="small muted">Upload Excel (.xlsx) or CSV, one row per product; columns read by name ("Product Name", "Current Price", "Image Link", নাম …); preview before anything is sent.</p>
      <label>Mode</label>
      <div>
        <label style="font-weight:400"><input type="radio" name="syncMode" value="merge" checked style="width:auto"> Add new and update existing (keeps everything else)</label>
        <label style="font-weight:400"><input type="radio" name="syncMode" value="replace" style="width:auto"> Replace my whole list</label>
      </div>
      <div class="btn-row">
        <label class="btn" for="syncFile">Upload a file</label>
        <input type="file" id="syncFile" accept=".csv,.xlsx,.xls" hidden>
        <button class="btn btn-outline" id="syncTemplate">Download template (Excel)</button>
        <button class="btn btn-outline" id="syncExport">Export my products (Excel)</button>
      </div>
      <div id="syncPreview" style="margin-top:12px"></div>
      <h4 style="margin-top:18px">Before you upload</h4>
      <ol class="small muted">
        <li>Template-e "How to fill" sheet ache — age oita dekhun।</li>
        <li>EXAMPLE- diye shuru row-gulo skip kora hoy।</li>
        <li>Sudhu prothom sheet-ta pora hoy।</li>
        <li>.xls / Numbers / OpenDocument file age .xlsx ba CSV korte hobe। Code column na thakle naam theke code banano hoy। Bulk edit: Export ${ICON.arrowRight} bodlan ${ICON.arrowRight} upload।</li>
      </ol>
      <details><summary><strong>The optional columns</strong></summary><ul class="small muted">
        <li><strong>regular_price</strong> — ager boro daam (product page-e kete dekhay, chat-e % off hisebe bole; customer ja dibe tai thake)।</li>
        <li><strong>product_link</strong> — puro https:// link।</li>
        <li><strong>options</strong> — S | M | L | XL; nijer daam: 1 litre=630 | 1.5 litre=830; option_name Size/Volume/Colour; / diye 5 ta porjonto; "(out)" mane sold out।</li>
        <li>Ek code/naam-e ekadhik row (colour/combination) = ek product।</li>
        <li><strong>details</strong> — Length: 54 inch; Material: Georgette।</li>
        <li><strong>ask_customer</strong> — Body length; Name to print (* = uttor ditei hobe)।</li>
        <li><strong>photo_2</strong> theke <strong>photo_6</strong> porjonto aro chobi।</li>
      </ul><p class="small muted">Jekono column baad dile — ba sob row-te khali rakhle — save kora kichu bodlay na। Photo link sobai khulte parbe emon hote hobe: Google Drive photo-te Share ${ICON.arrowRight} Anyone with the link ${ICON.arrowRight} Viewer।</p></details>
      <div class="form-grid" style="margin-top:14px"><div><label>Currency — Shown next to every price</label><input value="BDT" disabled></div>
      <div><label>&nbsp;</label><button class="btn" id="syncCurrSave" disabled>Save</button></div></div>
      <div class="btn-row"><button class="btn" id="syncNow" disabled>Sync now — preview first</button></div>
      <h4 style="margin-top:18px">Every sync · the last 20 · click one to see its jobs</h4>
      <p class="muted">No sync yet.</p>
      <h4 style="margin-top:18px">Videos and product links, many at once</h4>
      <p class="muted small">List download korun, prottek product-er pashe video_link/product_link likhun, upload korun — age preview dekhano hobe।</p>
      <div class="btn-row"><button class="btn btn-outline" id="syncDlList">Download your product list (Excel)</button>
      <button class="btn btn-outline" id="syncUpFilled">Upload the filled file</button></div>
    </div>`;
    const dlCSV = (name, rows) => {
      const csv = rows.map(r => r.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(',')).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      a.download = name; a.click(); URL.revokeObjectURL(a.href);
    };
    $('#syncTemplate').addEventListener('click', () => {
      dlCSV('product-template.csv', [
        ['Product Name', 'Current Price', 'Image Link', 'Category', 'Size', 'Stock', 'regular_price', 'product_link', 'options', 'details'],
        ['EXAMPLE-Panjabi', 2250, '', 'Men', 'M, L, XL', 18, 2800, '', 'M | L | XL', 'Length: 54 inch; Material: Cotton'],
      ]);
      toast('Template download hocche — "How to fill" niyom upore dekhun.', 'ok');
    });
    const exportProducts = () => {
      const rows = [['Product Name', 'Current Price', 'Image Link', 'Category', 'Size', 'Stock', 'regular_price', 'product_link', 'options', 'details']]
        .concat(live.map(x => [x.name, x.price, x.photo || '', x.category || '', x.size || '', x.stock, '', x.video_link || '', '', x.description || '']));
      dlCSV('products-export.csv', rows);
      toast('Products export hocche.', 'ok');
    };
    $('#syncExport').addEventListener('click', exportProducts);
    $('#syncDlList').addEventListener('click', exportProducts);
    $('#syncUpFilled').addEventListener('click', () => { const f = $('#syncFile'); if (f) f.click(); });
    $('#syncNow').addEventListener('click', () => toast('Sync preview demo — file upload kore preview dekhun.', 'ok'));
    $('#syncFile').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      const out = $('#syncPreview'); if (!file || !out) return;
      if (!/\.csv$/i.test(file.name)) { out.innerHTML = '<p class="muted">Excel file sorasori pora jay na demo-te — CSV-te convert kore upload korun, ba template download korun।</p>'; return; }
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter(l => l.trim());
      if (lines.length < 2) { out.innerHTML = '<p class="muted">File-e kono product row pelam na।</p>'; return; }
      const head = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
      const idx = (n) => head.findIndex(h => h.toLowerCase().includes(n));
      const rows = lines.slice(1).filter(l => !/^"?EXAMPLE-/i.test(l.trim())).map(l => {
        const c = l.split(',').map(x => x.trim().replace(/^"|"$/g, ''));
        return { name: c[idx('product name')] || '', price: Number(c[idx('current price')]) || 0, category: c[idx('category')] || '', size: c[idx('size')] || '', stock: Number(c[idx('stock')]) || 0 };
      }).filter(r => r.name);
      out.innerHTML = `<div class="card"><h4>Preview — ${rows.length} ta product pelam</h4>
        ${rows.slice(0, 5).map(r => `<div class="list-row"><div class="list-row-main"><strong>${esc(r.name)}</strong><p class="small muted">${fmtMoney(r.price)} • ${esc(r.category)} • Stock ${r.stock}</p></div></div>`).join('')}
        ${rows.length > 5 ? `<p class="small muted">…aro ${rows.length - 5} ta</p>` : ''}
        <div class="btn-row"><button class="btn" id="syncApprove">Approve korun — catalogue-e jog hobe</button></div></div>`;
      $('#syncApprove').addEventListener('click', async () => {
        let ok = 0;
        for (const r of rows) {
          const d = await api('/api/products', { method: 'POST', body: { name: r.name, price: r.price, category: r.category, size: r.size, stock: r.stock }, quiet: true });
          if (d) ok++;
        }
        toast(ok + ' ta product catalogue-e jog hoyeche.', 'ok');
        state.products = []; state.deletedProducts = []; await loadProducts(); renderProducts();
      });
    });
    // Website + Page product sync (uporer card)
    const webStatus = $('#webSyncStatus');
    const loadSyncStatus = async () => {
      const s = await api('/api/settings', { quiet: true });
      if (!s || !webStatus) return;
      const w = s.website_last_sync || '', p = s.page_last_sync || '';
      webStatus.textContent = (w ? 'Website last sync: ' + w : 'Website sync: ekhono hoy ni.') + (p ? ' · Page products last sync: ' + p : '');
      const u = $('#webSyncUrl'); if (u && s.website_feed_url) u.value = s.website_feed_url;
    };
    loadSyncStatus();
    $('#webSyncBtn').addEventListener('click', async () => {
      const url = $('#webSyncUrl').value.trim();
      if (!/^https?:\/\//i.test(url)) { toast('Website / feed-er URL dite hobe.', 'err'); return; }
      webStatus.textContent = 'Sync cholche…';
      const out = await api('/api/products/sync-website', { method: 'POST', body: { url, kind: $('#webSyncKind').value } });
      if (out && out.ok) toast(out.synced + ' ta product website theke sync holo (' + out.kind + ').', 'ok');
      else toast('Sync hoy ni — ' + ((out && out.error) || 'unknown'), 'err');
      await loadSyncStatus(); renderProducts();
    });
    $('#pageSyncBtn').addEventListener('click', async () => { openFacebookImport(); });
    return;
  }
  // ---- Photos: try-it panel (image-match-er sathe jukto) ----
  if (tab === 'photos') {
    box.innerHTML = `<div class="card"><h3>${ICON.image} Photos</h3>
      <p class="muted small">How the AI uses your photos — and how to check whether it can tell your products apart.</p>
      <div class="card" style="background:var(--surface-muted)">
        <h4>Try it: show the AI a photo</h4>
        <p class="muted small">Pick a photo from the catalog or upload one from a customer; AI shows what it sees (which product, closest match); upload is not saved.</p>
        <div class="btn-row">
          <label class="btn btn-outline" for="photoUpload">Upload a photo</label>
          <input type="file" id="photoUpload" accept="image/*" hidden>
          <span class="small muted">or upload any photo</span>
        </div>
        <div class="btn-row" id="photoTryBtns" style="margin-top:8px">
          ${live.slice(0, 6).map(p => `<button class="btn btn-outline btn-sm" data-try-photo="${esc(p.name)}">${isRealPhoto(p.photo) ? ICON.image : ICON.shop} ${esc(p.name)}</button>`).join('')}
        </div>
        <p class="small muted" style="margin-top:10px">Test on a photo from your catalog — Try with the example photos</p>
        <form id="photoTryForm" style="margin-top:8px"><input id="photoTryText" placeholder="Chobi-r bornona likhun — jemon: laal kurti, haat-e kaj kora" required>
        <div class="btn-row"><button class="btn btn-sm" type="submit">AI-ke dekhun</button></div></form>
        <div id="photoTryOut" style="margin-top:12px"><p class="muted">Pick a photo from the catalog, or upload one — the AI's answer appears here.</p></div>
      </div>
      <h4 style="margin-top:16px">Catalogue-er chobi (${live.filter(x => x.photo && x.photo !== '\u{1F6CD}\uFE0F').length} ta)</h4>
      <div class="product-grid">${live.map(p => `<div class="product-card-grid" data-pid="${p.id}">
        <div class="pc-photo" style="font-size:56px">${photoHtml(p.photo)}</div>
        <div class="pc-body"><div class="pc-name">${esc(p.name)}</div><div class="small muted">${fmtMoney(p.price)}</div></div></div>`).join('') || '<p class="muted">Kono product nei।</p>'}</div></div>`;
    async function runPhotoTry(desc) {
      const out = $('#photoTryOut');
      out.innerHTML = '<p class="muted">AI dekhche…</p>';
      const data = await api('/api/products/match', { method: 'POST', body: { description: desc } });
      if (data === null) { out.innerHTML = ''; return; }
      const matched = data.product || data.matched || null;
      const close = asList(data.close_matches || data.matches || data.similar);
      out.innerHTML = '<p class="small muted">The answer below shows what the AI would decide.</p>' +
        (matched ? '<p><strong>' + ICON.checkCircle + ' AI bolche — ei product-ta:</strong></p>' + productCardHtml(matched, true)
          : close.length ? '<p><strong>Nishchit na — kachakachi koyta:</strong></p><div class="product-grid">' + close.map(p => productCardHtml(p, true)).join('') + '</div>'
          : '<p class="muted">Kono match pelam na।</p>');
      bindProductCards(out);
    }
    $$('#photoTryBtns [data-try-photo]').forEach(b => b.addEventListener('click', () => runPhotoTry(b.dataset.tryPhoto)));
    $('#photoTryForm').addEventListener('submit', (e) => { e.preventDefault(); runPhotoTry($('#photoTryText').value.trim()); });
    $('#photoUpload').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      // Asol chobi upload: file-ta server-e pathao — catalogue-er chobi-r
      // sathe hubhu mille nishchit match, na mille kachakachi koyta + jiggasa.
      const r = new FileReader();
      r.onload = async () => {
        const out = $('#photoTryOut');
        out.innerHTML = '<p class="muted">AI chobi-ta dekhche…</p>';
        const data = await api('/api/products/match-photo', { method: 'POST', body: { dataUrl: r.result, filename: f.name } });
        if (data === null) { out.innerHTML = ''; return; }
        const prev = data.photoUrl ? `<div style="margin-bottom:10px"><img src="${esc(data.photoUrl)}" alt="" style="max-width:220px;border-radius:10px"></div>` : '';
        const matched = data.product || null;
        const close = asList(data.close || []);
        out.innerHTML = prev + '<p class="small muted">The answer below shows what the AI would decide.</p>' +
          (matched ? '<p><strong>' + ICON.checkCircle + ' AI bolche — ei product-ta:</strong></p>' + productCardHtml(matched, true)
            : close.length ? '<p><strong>' + esc(data.message || 'Nishchit na — kachakachi koyta:') + '</strong></p><div class="product-grid">' + close.map(pp => productCardHtml(pp, true)).join('') + '</div>'
            : '<p class="muted">Kono match pelam na।</p>');
        bindProductCards(out);
      };
      r.readAsDataURL(f);
    });
    $$('.product-card-grid', box).forEach(card => card.addEventListener('click', () => openProductForm(productById(Number(card.dataset.pid)))));
    return;
  }
  // ---- Stock: counting toggle + stats + low/out filter ----
  if (tab === 'stock') {
    const sData = await api('/api/settings', { quiet: true });
    const sSet = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
    const counting = String(sSet.stock_counting || '1') !== '0';
    const orders = asList(await api('/api/orders', { quiet: true }));
    const onHand = live.reduce((a, p) => a + (Number(p.stock) || 0), 0);
    const reserved = orders.filter(o => ['Pending', 'Approved', 'Processing', 'Ready to Ship'].includes(o.status)).reduce((a, o) => a + (Number(o.quantity) || 0), 0);
    const withCourier = orders.filter(o => o.status === 'In Transit').reduce((a, o) => a + (Number(o.quantity) || 0), 0);
    const comingBack = orders.filter(o => o.status === 'Returned').reduce((a, o) => a + (Number(o.quantity) || 0), 0);
    const available = Math.max(0, onHand - reserved);
    box.innerHTML = `<div class="card"><h3>${ICON.box} Stock</h3>
      <p class="muted small">${counting ? 'Stock counting is on. A counted product with nothing available is told to customers as unavailable; a product you have not counted is unlimited.' : 'Stock counting is off — sob product unlimited hisebe dekhano hobe।'}</p>
      <div class="btn-row"><button class="btn btn-outline" id="stockToggle">${counting ? 'Switch off' : 'Switch on'}</button></div>
      <div class="grid grid-6" style="margin-top:14px">
        <div class="stat-card"><div class="stat-num">${live.length}</div><div class="stat-label">Items</div></div>
        <div class="stat-card"><div class="stat-num">${counting ? live.length : 0}</div><div class="stat-label">Counted</div></div>
        <div class="stat-card"><div class="stat-num">${onHand}</div><div class="stat-label">On hand</div></div>
        <div class="stat-card"><div class="stat-num">${reserved}</div><div class="stat-label">Reserved</div></div>
        <div class="stat-card"><div class="stat-num">${available}</div><div class="stat-label">Available</div></div>
        <div class="stat-card"><div class="stat-num">${withCourier}</div><div class="stat-label">With courier</div></div>
        <div class="stat-card"><div class="stat-num">${comingBack}</div><div class="stat-label">Coming back</div></div>
      </div>
      <div class="toolbar" style="margin-top:14px">
        <input id="stockSearch" placeholder="Search code, name or size..." style="flex:1;min-width:200px">
        <button class="btn btn-outline" id="stockLowOnly">Low or out only</button>
      </div>
      <p class="small muted">Only counted items with 5 or fewer available — "Low or out only" chaple sudhu seguloi dekhabe।</p>
      <div id="stockTable"></div></div>`;
    let lowOnly = false;
    function drawStock() {
      const q = ($('#stockSearch') ? $('#stockSearch').value : '').trim().toLowerCase();
      let list = live.filter(p => ((p.name || '') + ' ' + (p.name_bn || '') + ' ' + (p.category || '') + ' ' + (p.size || '') + ' ' + p.id).toLowerCase().includes(q));
      if (lowOnly) list = list.filter(p => (Number(p.stock) || 0) <= 5);
      const el = $('#stockTable'); if (!el) return;
      if (!live.length) { el.innerHTML = '<p class="muted">No products yet — Stock is counted per product. Add your products on the Catalog tab first.</p>'; return; }
      if (!list.length) { el.innerHTML = '<p class="muted">Kono product milche na।</p>'; return; }
      el.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Product</th><th>Daam</th><th>Stock</th><th>Status</th><th></th></tr></thead><tbody>
        ${list.map(p => `<tr><td><strong>${esc(p.name)}</strong><br><span class="small muted">${esc(p.size || '')}</span></td><td class="money">${fmtMoney(p.price)}</td>
        <td>${counting ? p.stock : 'Unlimited'}</td><td>${!counting ? 'Unlimited' : (p.stock <= 0 ? '<span class="stock-out">Stock sesh</span>' : (p.stock <= 5 ? '<span class="stock-low">Kom stock</span>' : 'Available'))}</td>
        <td><button class="btn btn-outline btn-sm" data-stock-edit="${p.id}">Edit</button></td></tr>`).join('')}</tbody></table></div>`;
      $$('[data-stock-edit]', el).forEach(b => b.addEventListener('click', () => openProductForm(productById(Number(b.dataset.stockEdit)))));
    }
    $('#stockToggle').addEventListener('click', async () => {
      await api('/api/settings', { method: 'PATCH', body: { stock_counting: counting ? '0' : '1' } });
      toast(counting ? 'Stock counting bondho holo.' : 'Stock counting chalu holo.', 'ok');
      renderProducts();
    });
    $('#stockSearch').addEventListener('input', drawStock);
    $('#stockLowOnly').addEventListener('click', (e) => { lowOnly = !lowOnly; e.target.classList.toggle('active', lowOnly); drawStock(); });
    drawStock();
    return;
  }
  // ---- Offers: special offers (product code + period + one line) ----
  if (tab === 'offers') {
    const offers = asList(await api('/api/offers', { quiet: true }));
    box.innerHTML = `<div class="card"><h3>${ICON.ticket} Offers</h3>
      <p class="muted small">SPECIAL OFFERS — ${offers.length ? offers.length + ' ta cholche' : 'none'}</p>
      <p class="muted">The AI presents these product codes as today's offers while their period runs, and answers 'any discount right now?' from this list. Set the price in your store or on the Products screen — this list never changes a price.</p>
      <div class="form-grid">
        <div><label>Product code</label><input id="ofCode" placeholder="e.g. WB4485" required></div>
        <div><label>Label the AI may use (optional)</label><input id="ofLabel" placeholder="jemon: Eid Offer"></div>
        <div><label>Starts on</label><input id="ofStart" type="date"><p class="small muted">empty = already running</p></div>
        <div><label>Ends on</label><input id="ofEnd" type="date"><p class="small muted">empty = until removed</p></div>
        <div class="full"><label>One line for the AI (optional)</label><input id="ofLine" placeholder="e.g. buy 2 › delivery free"></div>
      </div>
      <div class="btn-row"><button class="btn" id="ofAdd">+ Add offer</button></div>
      <div id="ofList" style="margin-top:14px">
        ${offers.length ? offers.map(o => `<div class="list-row"><div class="list-row-main"><strong>${esc(o.code)}</strong>${o.label ? ' — ' + esc(o.label) : ''}<p class="small muted">${o.starts_on ? 'From ' + esc(o.starts_on) + ' ' : ''}${o.ends_on ? 'to ' + esc(o.ends_on) : 'cholche'}${o.line ? ' • ' + esc(o.line) : ''}</p></div><button class="btn btn-outline btn-sm" data-of-del="${o.id}">Remove</button></div>`).join('') : '<p class="muted">Ekhono kono offer nei — upore form-e prothom offer-ta banan।</p>'}
      </div></div>`;
    $('#ofAdd').addEventListener('click', async () => {
      const code = $('#ofCode').value.trim();
      if (!code) { toast('Product code dite hobe.', 'err'); return; }
      const d = await api('/api/offers', { method: 'POST', body: { code, label: $('#ofLabel').value.trim(), starts_on: $('#ofStart').value, ends_on: $('#ofEnd').value, line: $('#ofLine').value.trim() } });
      if (d === null) return;
      toast('Offer jog hoyeche — AI ekhon theke eta bolbe।', 'ok');
      renderProducts();
    });
    $$('[data-of-del]').forEach(b => b.addEventListener('click', async () => {
      await api('/api/offers/' + b.dataset.ofDel, { method: 'DELETE' });
      toast('Offer sorano hoyeche.', 'ok');
      renderProducts();
    }));
    return;
  }
  // ---- Numbers: product page-er performance (7/30 din) ----
  if (tab === 'numbers') {
    const days = Number(state.prodNumDays) || 30;
    const evs = asList(await api('/api/product-events?days=' + days, { quiet: true }));
    const views = evs.filter(e => e.event === 'view').length;
    const buys = evs.filter(e => e.event === 'buy').length;
    const pageOrders = evs.filter(e => e.event === 'order').length;
    const perProd = {};
    evs.forEach(e => { (perProd[e.product_id] = perProd[e.product_id] || { view: 0, buy: 0, order: 0 })[e.event]++; });
    box.innerHTML = `<div class="card"><h3>${ICON.chart} Numbers</h3>
      <p class="muted small">How your product pages are doing: how many times a customer opened one, tapped Buy Now, and ordered there. These are orders placed on the product page, not every order of the shop — an order taken in the chat or written by your team is not counted here.</p>
      <div class="pill-tabs">
        <button class="filter-chip ${days === 7 ? 'active' : ''}" data-d="7">7 days</button>
        <button class="filter-chip ${days === 30 ? 'active' : ''}" data-d="30">30 days</button>
      </div>
      <div class="grid grid-3" style="margin-top:14px">
        <div class="stat-card"><div class="stat-num">${views}</div><div class="stat-label">Page khola hoyeche</div></div>
        <div class="stat-card"><div class="stat-num">${buys}</div><div class="stat-label">Buy Now tap</div></div>
        <div class="stat-card"><div class="stat-num">${pageOrders}</div><div class="stat-label">Page theke order</div></div>
      </div>
      ${views === 0 ? `<p class="muted" style="margin-top:14px">No customer has opened a product page in the last ${days} days. A product page opens when a customer taps বিস্তারিত on a product card.</p>` : ''}
      ${Object.keys(perProd).length ? `<div class="table-wrap" style="margin-top:14px"><table><thead><tr><th>Product</th><th>Views</th><th>Buy Now</th><th>Orders</th></tr></thead><tbody>
        ${Object.entries(perProd).map(([pid, c]) => { const pr = productById(Number(pid)); return `<tr><td><strong>${pr ? esc(pr.name) : '#' + pid}</strong></td><td>${c.view}</td><td>${c.buy}</td><td>${c.order}</td></tr>`; }).join('')}</tbody></table></div>` : ''}
    </div>`;
    $$('[data-d]', box).forEach(b => b.addEventListener('click', () => { state.prodNumDays = Number(b.dataset.d); renderProducts(); }));
    return;
  }
}
// Chobi render: asol chobi (upload kora file / image URL) hole <img>, na hole
// emoji/text. Seed product-der emoji chobi evabei thake.
function isRealPhoto(ph) { return typeof ph === 'string' && (/^\//.test(ph) || /^https?:\/\//i.test(ph) || /^data:image\//i.test(ph)); }
function photoHtml(ph, cls) {
  if (isRealPhoto(ph)) return `<img class="${cls || 'pc-img'}" src="${esc(ph)}" alt="">`;
  return ICON.shop;
}
function productCardHtml(p, withBtn) {
  const badges = `${p.featured ? ' <span class="badge badge-lime">Featured</span>' : ''}${p.hidden ? ' <span class="badge badge-grey">Hidden</span>' : ''}${p.deleted ? ' <span class="badge badge-red">Deleted</span>' : ''}${p.source === 'demo' ? ' <span class="badge badge-grey">Demo</span>' : ''}`;
  const cover = (typeof ProductPhotos !== 'undefined' ? ProductPhotos.coverPhoto(p) : p.photo) || p.photo;
  return `<div class="product-card-grid" data-pid="${p.id}">
    <div class="pc-photo">${photoHtml(cover)}</div>
    <div class="pc-body">
      <div class="pc-name">${esc(p.name)} ${p.name_bn ? '(' + esc(p.name_bn) + ')' : ''}${badges}</div>
      <div class="pc-price">${fmtMoney(p.price)}</div>
      <div class="small muted">${p.code ? 'কোড: ' + esc(p.code) + ' • ' : ''}Size: ${p.size ? esc(p.size) : '—'} • ${p.stock > 0 ? 'Stock: ' + p.stock + ' ta' : '<span class="stock-out">Stock sesh</span>'}</div>
      ${p.deleted ? '<div class="btn-row"><button class="btn btn-sm" data-restore="' + p.id + '">Restore korun</button></div>'
        : withBtn ? '<div class="btn-row"><button class="btn btn-sm" data-buy="' + p.id + '">Buy Now</button><button class="btn btn-outline btn-sm" data-details="' + p.id + '">Bistarito</button></div>' : ''}
    </div></div>`;
}
function renderProductGrid() {
  const grid = $('#productGrid');
  if (!grid) return;
  const q = (state.prodSearch || '').trim().toLowerCase();
  const f = state.prodFilter || 'all';
  let list = (f === 'deleted' ? (state.deletedProducts || []) : state.products);
  if (f === 'featured') list = list.filter(p => p.featured);
  if (f === 'hidden') list = list.filter(p => p.hidden);
  if (f === 'out') list = list.filter(p => (Number(p.stock) || 0) <= 0);
  if (f === 'photo') list = list.filter(p => p.photo && p.photo !== '\u{1F6CD}\uFE0F');
  // Side category filter — search selected category-r vitorei chole.
  list = ProductCategories.filterByCategory(list, state.prodCategory || 'all');
  const side = $('#prodSide');
  if (side) {
    const extra = (state.categories || []).map(c => c.name);
    side.innerHTML = `<h3 style="margin:0 0 8px">Category</h3>`
      + ProductCategories.categoryListHtml(state.products, state.prodCategory || 'all', extra)
      + `<div style="margin-top:10px"><button class="btn btn-outline btn-sm" id="addCatBtn">+ Notun category</button><div id="addCatForm" style="margin-top:8px" hidden><input id="addCatName" placeholder="Category-r naam"><div class="btn-row" style="margin-top:6px"><button class="btn btn-sm" id="addCatSave">Save korun</button></div></div></div>`;
    $$('.cat-row', side).forEach(b => b.addEventListener('click', () => { state.prodCategory = b.dataset.cat; renderProductGrid(); }));
    const addBtn = $('#addCatBtn');
    if (addBtn) addBtn.addEventListener('click', () => { $('#addCatForm').hidden = false; $('#addCatName').focus(); });
    const saveBtn = $('#addCatSave');
    if (saveBtn) saveBtn.addEventListener('click', async () => {
      const name = $('#addCatName').value.trim();
      if (!name) { toast('Category-r naam dite hobe.', 'err'); return; }
      const r = await api('/api/categories', { method: 'POST', body: { name } });
      if (r === null) return;
      state.categories = await api('/api/categories', { quiet: true }) || state.categories;
      state.prodCategory = name;
      renderProductGrid();
      toast('Category jog hoyeche: ' + name, 'ok');
    });
  }
  if (q) list = list.filter(p => ((p.name || '') + ' ' + (p.name_bn || '') + ' ' + (p.category || '') + ' ' + p.id).toLowerCase().includes(q));
  const nothing = $('#prodNothing');
  if (nothing) nothing.hidden = state.products.length > 0 && !list.length;
  if (!state.products.length && !(state.deletedProducts || []).length) {
    grid.innerHTML = `<div class="card" style="text-align:center;padding:40px 20px">
      <h3>No products yet</h3>
      <p class="muted">Add a product here, or upload a CSV of the whole catalogue on the Sync tab and approve its preview. The products land here.</p>
      <div class="btn-row" style="justify-content:center"><button class="btn" id="prodEmptyAdd">+ Add product</button></div></div>`;
    const b = $('#prodEmptyAdd'); if (b) b.addEventListener('click', () => openProductForm(null));
    return;
  }
  if (!list.length) { grid.innerHTML = emptyState('' + ICON.shop + '', 'Kono product milche na', 'Onno vabe khujun, ba filter bodlan.'); return; }
  grid.innerHTML = list.map(p => productCardHtml(p, !p.deleted)).join('');
  bindProductCards(grid);
  $$('[data-restore]', grid).forEach(b => b.addEventListener('click', async (e) => {
    e.stopPropagation();
    const r = await api('/api/products/' + b.dataset.restore, { method: 'PATCH', body: { deleted: 0 } });
    if (r === null) return;
    toast('Product restore kora hoyeche.', 'ok');
    state.products = []; state.deletedProducts = []; await loadProducts(); renderProducts();
  }));
}
function bindProductCards(root) {
  $$('.product-card-grid', root).forEach(card => card.addEventListener('click', (e) => {
    if (e.target.closest('[data-buy],[data-details]')) return;
    openProductPage(Number(card.dataset.pid));
  }));
  $$('[data-details]', root).forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); openProductPage(Number(b.dataset.details)); }));
  $$('[data-buy]', root).forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); openProductPage(Number(b.dataset.buy), true); }));
}
async function openFacebookImport() {
  openModal('Facebook থেকে প্রোডাক্ট আনুন', `<p class="muted">Page-er post porchi…</p>`);
  const out = await api('/api/products/import-preview', {});
  if (!out || !out.ok) {
    closeModal();
    toast('Import preview holo na — ' + ((out && out.error) || 'unknown'), 'err');
    return;
  }
  const cands = out.candidates || [];
  const cats = (state.categories || []).map(c => c.name);
  if (!cands.length) {
    openModal('Facebook থেকে প্রোডাক্ট আনুন', `<p class="muted">Notun kono product post pelam na — ${out.skipped || 0} ta post product chilo na ba agei import kora ache।</p>`);
    return;
  }
  openModal('Facebook থেকে প্রোডাক্ট আনুন', `
    <p class="muted small">Page-er post theke ${cands.length} ta product pelam। Daam na thakle dite hobe — daam chara import hobe na।${out.brain_down ? ' AI ekhon reachable noy — category nije bosan।' : ''}</p>
    <div id="importList">
      ${cands.map(c => `<div class="import-row" data-post="${esc(c.post_id)}">
        ${c.photo ? `<img src="${esc(c.photo)}" alt="">` : '<div style="width:72px;height:72px;background:var(--surface-muted);border-radius:8px;flex:none"></div>'}
        <div class="import-fields">
          <label><input type="checkbox" class="imp-check" checked style="width:auto"> Import korun</label>
          <label>Naam</label><input class="imp-name" value="${esc(c.name)}">
          <label>Daam (৳) *</label><input class="imp-price" type="number" min="1" value="${c.price || ''}" placeholder="daam dite hobe">
          <label>Category</label><input class="imp-cat" list="impCatList" value="${esc(c.category || 'General')}">
          <label>Description</label><textarea class="imp-desc" rows="2">${esc((c.message || '').split('\n').slice(1).join(' ').slice(0, 300))}</textarea>
          <input type="hidden" class="imp-photo" value="${esc(c.photo || '')}">
        </div></div>`).join('')}
    </div>
    <datalist id="impCatList">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
    <div class="btn-row"><button class="btn" id="importSaveBtn">Save kore import korun</button></div>
    <div id="importOut" style="margin-top:10px"></div>`);
  $('#importSaveBtn').addEventListener('click', async () => {
    const rows = $$('#importList .import-row');
    const items = [];
    for (const row of rows) {
      if (!row.querySelector('.imp-check').checked) continue;
      const price = Number(row.querySelector('.imp-price').value);
      const name = row.querySelector('.imp-name').value.trim();
      if (!price || price <= 0) {
        row.querySelector('.imp-price').classList.add('err');
        toast(`"${name || row.dataset.post}" — daam dite hobe, na hole import hobe na।`, 'err');
        row.querySelector('.imp-price').focus();
        return;
      }
      items.push({ post_id: row.dataset.post, name, price,
        category: row.querySelector('.imp-cat').value.trim() || 'General',
        description: row.querySelector('.imp-desc').value.trim(),
        photo: row.querySelector('.imp-photo').value });
    }
    if (!items.length) { toast('Kono product becha hoy ni.', 'err'); return; }
    const r = await api('/api/products/import-save', { method: 'POST', body: { items } });
    if (r === null) return;
    $('#importOut').innerHTML = `<p><strong>${r.imported.length} ta product import holo।</strong>${r.blocked.length ? ' ' + r.blocked.length + ' ta daam na thakay atke geche।' : ''}${r.skipped.length ? ' ' + r.skipped.length + ' ta agei chilo।' : ''}</p>`;
    toast(r.imported.length + ' ta product import holo.', 'ok');
    state.products = []; state.deletedProducts = []; await loadProducts(); renderProducts();
  });
}
function openProductForm(existing) {
  const p = existing || {};
  openModal(existing ? 'Product edit' : 'Notun product', `
    <form id="productForm">
      <div class="form-grid">
        <div><label>Naam (English)</label><input id="pfName" required value="${esc(p.name || '')}"></div>
        <div><label>Naam (Bangla)</label><input id="pfNameBn" value="${esc(p.name_bn || '')}"></div>
        <div><label>Daam (৳)</label><input id="pfPrice" type="number" min="0" required value="${p.price != null ? p.price : ''}"></div>
        <div><label>Size</label><input id="pfSize" value="${esc(p.size || '')}" placeholder="jemon: M, L, XL"></div>
        <div><label>Stock</label><input id="pfStock" type="number" min="0" value="${p.stock != null ? p.stock : ''}"></div>
        <div><label>Category</label>
          <select id="pfCatSel">${(state.categories || []).map(c => `<option value="${esc(c.name)}" ${c.name === (p.category || '') ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}${(p.category && !(state.categories || []).some(c => c.name === p.category)) ? `<option value="${esc(p.category)}" selected>${esc(p.category)}</option>` : ''}<option value="__new__">+ Notun category…</option></select>
          <input id="pfCatNew" placeholder="Notun category-r naam" style="margin-top:6px" hidden></div>
        <div><label>Photos — prothom-ta cover hobe</label>
          <div id="pfPhotos" style="margin:4px 0"></div>
          <input type="file" id="pfPhotoFiles" accept="image/*" multiple>
          <div style="display:flex;gap:6px;margin-top:6px"><input id="pfPhotoUrl" placeholder="image URL jog korun (https://...)" style="flex:1"><button class="btn btn-outline btn-sm" type="button" id="pfPhotoUrlAdd">Add</button></div>
          <small class="muted">Ekadhik file ekbare deoa jabe; pore aro jog kora jabe; Cover/Up/Down/Remove diye sajan।</small></div>
        <div><label>Delivery din</label><input id="pfDays" value="${esc(p.delivery_days || '2-3 din')}"></div>
      </div>
      <label>Description</label><textarea id="pfDesc">${esc(p.description || '')}</textarea>
      <label>Link / Facebook post / Excel note</label>
      <input id="pfSource" placeholder="jemon: Facebook post link, ba Excel file-er naam">
      <label>Video link (optional)</label><input id="pfVideo" value="${esc(p.video_link || '')}">
      <label style="font-weight:400"><input type="checkbox" id="pfFeatured" ${p.featured ? 'checked' : ''} style="width:auto"> Featured — catalogue-r upore dekhabe</label>
      <label style="font-weight:400"><input type="checkbox" id="pfHidden" ${p.hidden ? 'checked' : ''} style="width:auto"> Hidden — AI kokhono offer korbe na</label>
      <div class="btn-row"><button class="btn" type="submit">Save korun</button>
      ${existing ? '<button class="btn btn-outline" type="button" id="pfDelete" style="color:var(--red)">Delete korun</button>' : ''}</div>
    </form>`);
  // Multi-photo: local photos list (PATCH-e jabe) + pending file uploads.
  let photos = ProductPhotos.photosOf(p);
  let pendingFiles = [];
  const renderPfPhotos = () => {
    const box = $('#pfPhotos');
    if (!box) return;
    const all = photos.map(u => ({ url: u, pending: false })).concat(pendingFiles.map(u => ({ url: u, pending: true })));
    box.innerHTML = all.length ? all.map((it, i) => `<span class="photo-thumb ${i === 0 ? 'cover' : ''}">
      <img src="${esc(it.url)}" alt="">${i === 0 ? '<span class="cover-tag">Cover</span>' : ''}
      <span class="ph-btns">
        ${i > 0 ? `<button type="button" data-ph-up="${i}">Up</button>` : ''}
        ${i < all.length - 1 ? `<button type="button" data-ph-down="${i}">Down</button>` : ''}
        ${i > 0 ? `<button type="button" data-ph-cover="${i}">Cover</button>` : ''}
        <button type="button" data-ph-del="${i}">Remove</button>
      </span></span>`).join('') : '<p class="muted small">Ekhono kono chobi nei — file ba URL diye jog korun।</p>';
    $$('[data-ph-del]', box).forEach(b => b.addEventListener('click', () => {
      const idx = Number(b.dataset.phDel);
      if (idx < photos.length) photos.splice(idx, 1); else pendingFiles.splice(idx - photos.length, 1);
      renderPfPhotos();
    }));
    $$('[data-ph-up]', box).forEach(b => b.addEventListener('click', () => {
      const idx = Number(b.dataset.phUp);
      if (idx < photos.length) photos = ProductPhotos.movePhoto(photos, idx, idx - 1);
      renderPfPhotos();
    }));
    $$('[data-ph-down]', box).forEach(b => b.addEventListener('click', () => {
      const idx = Number(b.dataset.phDown);
      if (idx < photos.length) photos = ProductPhotos.movePhoto(photos, idx, idx + 1);
      renderPfPhotos();
    }));
    $$('[data-ph-cover]', box).forEach(b => b.addEventListener('click', () => {
      const idx = Number(b.dataset.phCover);
      if (idx < photos.length) { const [it] = photos.splice(idx, 1); photos.unshift(it); }
      renderPfPhotos();
    }));
  };
  renderPfPhotos();
  $('#pfCatSel').addEventListener('change', (e) => { $('#pfCatNew').hidden = e.target.value !== '__new__'; });
  $('#pfPhotoUrlAdd').addEventListener('click', () => {
    const u = $('#pfPhotoUrl').value.trim();
    if (!/^https?:\/\//i.test(u)) { toast('Sothik image URL din (https://...).', 'err'); return; }
    photos = ProductPhotos.addPhoto(photos, u);
    $('#pfPhotoUrl').value = '';
    renderPfPhotos();
  });
  const pfFilesInput = $('#pfPhotoFiles');
  if (pfFilesInput) pfFilesInput.addEventListener('change', async () => {
    const files = Array.from(pfFilesInput.files || []);
    for (const f of files) {
      const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
      pendingFiles.push(dataUrl);
    }
    pfFilesInput.value = '';
    renderPfPhotos();
  });
  $('#productForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const catSel = $('#pfCatSel').value;
    const category = catSel === '__new__' ? $('#pfCatNew').value.trim() : catSel;
    const body = {
      name: $('#pfName').value.trim(), name_bn: $('#pfNameBn').value.trim(),
      price: Number($('#pfPrice').value), size: $('#pfSize').value.trim(),
      stock: Number($('#pfStock').value) || 0, category,
      photos, photo: photos[0] || p.photo || '',
      delivery_days: $('#pfDays').value.trim(),
      description: $('#pfDesc').value.trim(), video_link: $('#pfVideo').value.trim(),
      source_note: $('#pfSource').value.trim(),
      featured: $('#pfFeatured').checked ? 1 : 0, hidden: $('#pfHidden').checked ? 1 : 0,
    };
    let d;
    if (existing) d = await api('/api/products/' + p.id, { method: 'PATCH', body });
    else d = await api('/api/products', { method: 'POST', body });
    if (d === null) return;
    // Notun file-gulo upload koro (ekadhik ekbare).
    for (const dataUrl of pendingFiles) {
      await api('/api/products/' + d.id + '/photos', { method: 'POST', body: { dataUrl }, quiet: true });
    }
    closeModal(); toast('Product save hoyeche.', 'ok');
    state.products = []; state.deletedProducts = []; await loadProducts(); renderProductGrid();
  });
  const delBtn = $('#pfDelete');
  if (delBtn) delBtn.addEventListener('click', async () => {
    const r = await api('/api/products/' + p.id, { method: 'PATCH', body: { deleted: 1 } });
    if (r === null) return;
    closeModal(); toast('Product delete kora hoyeche — Deleted filter theke restore kora jabe.', 'ok');
    state.products = []; state.deletedProducts = []; await loadProducts(); renderProducts();
  });
}
function openProductPage(id, goBuy) {
  const p = productById(id);
  if (!p) return;
  trackProductEvent(id, 'view'); // Numbers tab-er jonno
  openModal('' + p.name + (p.name_bn ? ' (' + p.name_bn + ')' : ''), `
    <div class="pc-photo" style="font-size:72px;text-align:center;background:var(--accent-soft);border-radius:12px;padding:18px">${photoHtml(p.photo)}</div>
    <dl class="kv" style="margin-top:14px">
      <dt>Daam</dt><dd class="money">${fmtMoney(p.price)}</dd>
      <dt>Size</dt><dd>${esc(p.size || '[bracket]')}</dd>
      <dt>Stock</dt><dd>${p.stock > 0 ? p.stock + ' ta ache' : '<span class="stock-out">Stock sesh</span>'}</dd>
      <dt>Delivery</dt><dd>${esc(p.delivery_days || '[bracket]')}</dd>
      <dt>Category</dt><dd>${esc(p.category || '[bracket]')}</dd>
      ${p.description ? '<dt>Bistarito</dt><dd>' + esc(p.description) + '</dd>' : ''}
      ${p.video_link ? '<dt>Video</dt><dd><a href="' + esc(p.video_link) + '" target="_blank" rel="noopener">Video dekhun ' + ICON.external + '</a></dd>' : ''}
    </dl>
    <div class="btn-row">
      <button class="btn" id="ppBuy">Buy Now</button>
      <button class="btn btn-outline" id="ppEdit">Edit korun</button>
    </div>
    <div class="btn-row" style="margin-top:8px">
      <select id="ppMoveCat" class="input" style="flex:1;min-width:140px">${(state.categories || []).map(c => `<option value="${esc(c.name)}" ${c.name === (p.category || '') ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <button class="btn btn-outline" id="ppMove">Move to</button>
    </div>
    <div id="ppBuyForm" style="margin-top:14px" ${goBuy ? '' : 'hidden'}></div>`);
  $('#ppEdit').addEventListener('click', () => openProductForm(p));
  $('#ppBuy').addEventListener('click', () => showBuyForm(p));
  $('#ppMove').addEventListener('click', async () => {
    const cat = $('#ppMoveCat').value;
    if (!cat || cat === p.category) { toast('Category bodlay ni.', 'err'); return; }
    const r = await api('/api/products/' + p.id + '/move', { method: 'POST', body: { category: cat } });
    if (r === null) return;
    toast(`"${p.name}" ekhon "${cat}" category-te.`, 'ok');
    state.products = []; state.deletedProducts = []; await loadProducts(); closeModal(); renderProducts();
  });
  if (goBuy) showBuyForm(p);
}
function showBuyForm(p) {
  const box = $('#ppBuyForm');
  box.hidden = false;
  trackProductEvent(p.id, 'buy'); // Numbers tab-er jonno
  box.innerHTML = `
    <form id="buyForm">
      <label>Apnar naam</label><input id="buyName" required>
      <label>Phone</label><input id="buyPhone" required placeholder="01XXXXXXXXX">
      <label>Thikana</label><input id="buyAddress" required>
      <label>Coupon code (optional)</label><input id="buyCoupon" placeholder="jemon: WELCOME10">
      <div class="btn-row"><button class="btn" type="submit">Confirm korun</button></div>
      <div id="buyOut" style="margin-top:12px"></div>
    </form>`;
  $('#buyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = $('#buyOut');
    let discount = 0; let coupon = $('#buyCoupon').value.trim();
    if (coupon) {
      const c = await api('/api/coupons/apply', { method: 'POST', body: { code: coupon, amount: p.price }, quiet: true });
      if (c && c.discount != null) { discount = Number(c.discount) || 0; }
      else if (c === null) { coupon = ''; }
    }
    const dIn = (state.brand && Number(state.brand.deliveryInsideDhaka)) || 70;
    const dOut = (state.brand && Number(state.brand.deliveryOutsideDhaka)) || 100;
    const delivery = /dhaka/i.test($('#buyAddress').value) ? dIn : dOut; // Dhaka-r vitore / baire — config theke
    const total = p.price - discount + delivery;
    const r = await api('/api/orders', { method: 'POST', body: {
      customer_name: $('#buyName').value.trim(), phone: $('#buyPhone').value.trim(),
      address: $('#buyAddress').value.trim(), product_id: p.id, quantity: 1,
      total, coupon_code: coupon, discount, delivery_charge: delivery, status: 'Pending',
    }});
    if (r === null) return;
    trackProductEvent(p.id, 'order'); // Numbers tab-er jonno
    // Server-i asol hisab kore (free-delivery threshold soho) — bill-e server-er
    // total/delivery/discount bosao, jate bill ar public order page mile.
    const serverTotal = (r && r.total != null) ? Number(r.total) : total;
    const serverDelivery = (r && r.delivery_charge != null) ? Number(r.delivery_charge) : delivery;
    const serverDiscount = (r && r.discount != null) ? Number(r.discount) : discount;
    const orderNo = (r && (r.order_number || (r.order && r.order.order_number))) || '[bracket]';
    out.innerHTML = `<div class="bill-block" style="max-width:100%"><h4>${ICON.receipt} Bill — ${esc(orderNo)}</h4>
      <div class="bill-row"><span>${esc(p.name)} × 1</span><span>${fmtMoney(p.price)}</span></div>
      ${serverDiscount ? `<div class="bill-row"><span>Coupon (${esc(coupon)})</span><span>− ${fmtMoney(serverDiscount)}</span></div>` : ''}
      <div class="bill-row"><span>Delivery</span><span>${serverDelivery === 0 ? '<span class="bill-free">Free</span>' : fmtMoney(serverDelivery)}</span></div>
      <div class="bill-total"><span>Mot</span><span>${fmtMoney(serverTotal)}</span></div>
      <p class="small muted" style="margin-top:8px">Bill-ta customer-er chat-eo pathano hoyeche. Order status page-e sob somoy update thakbe. <a href="/order/${esc(orderNo)}" target="_blank" rel="noopener">Order status dekhun ${ICON.arrowRight}</a></p></div>`;
    state.orders = []; await loadOrders();
    toast('Order confirm hoyeche — bill chat-e gelo.', 'ok');
  });
}

/* ================= COUPONS ================= */
async function renderCoupons() {
  const view = $('#view');
  view.innerHTML = `
    <div class="toolbar"><button class="btn" id="addCouponBtn">+ Coupon toiri korun</button></div>
    <div class="card"><h3>${ICON.truck} Free delivery threshold</h3>
      <p class="muted small">Order-er product mot ei takar soman/ba beshi hole delivery Free — bill-e "Delivery Free" dekhabe, ar AI-o "ডেলিভারি ফ্রি" bolbe (team confirm korbe na)। Delivery/Payment settings thekeo bodlano jay।</p>
      <div class="form-grid"><div><label>Free delivery koto takar order-e (৳)</label><input id="freeThr" type="number" min="0" value="2000"></div></div>
      <div class="btn-row"><button class="btn" id="freeThrSave">Save korun</button><span class="small muted" id="freeThrSaved"></span></div></div>
    <div class="card"><h3>${ICON.ticket} Coupons</h3><div id="couponList"><p class="muted">Load hocche…</p></div></div>
    <div class="card"><h3>${ICON.flask} Coupon tester</h3>
      <p class="muted small">Code bosiye dekhun koto char hobe — char-ta order ar bill-e uthe jay.</p>
      <form id="couponTestForm">
        <div class="form-grid">
          <div><label>Coupon code</label><input id="ctCode" required placeholder="jemon: WELCOME10"></div>
          <div><label>Order amount (৳)</label><input id="ctAmount" type="number" min="0" value="2000" required></div>
        </div>
        <div class="btn-row"><button class="btn" type="submit">Apply kore dekhun</button></div>
      </form>
      <div id="couponTestOut" style="margin-top:12px"></div></div>`;
  // Free-delivery threshold — settings theke load + save
  (async () => {
    const sData = await api('/api/settings', { quiet: true });
    const el = $('#freeThr'); if (!el) return;
    if (sData && sData.delivery_free_threshold != null) el.value = sData.delivery_free_threshold;
  })();
  $('#freeThrSave').addEventListener('click', async () => {
    const v = Number($('#freeThr').value) || 0;
    const r = await api('/api/settings', { method: 'PATCH', body: { delivery_free_threshold: String(v) } });
    if (r === null) return;
    $('#freeThrSaved').textContent = 'Save kora hoyeche — ekhon theke ৳' + v + ' ba tar beshi order-e delivery Free.';
    toast('Free-delivery threshold save hoyeche.', 'ok');
  });
  $('#addCouponBtn').addEventListener('click', () => {
    openModal('Notun coupon', `
      <form id="couponForm">
        <label>Code</label><input id="cpCode" required placeholder="jemon: WELCOME10">
        <label>Type</label><select id="cpType"><option value="percent">Percentage char (%)</option><option value="taka">Takay char (৳)</option><option value="free_delivery">Free delivery</option></select>
        <label>Value</label><input id="cpValue" type="number" min="0" value="10">
        <label>Expiry date</label><input id="cpExpiry" type="date">
        <label>Minimum order (৳)</label><input id="cpMin" type="number" min="0" value="0">
        <label>Usage limit (koto bar use hobe)</label><input id="cpLimit" type="number" min="0" value="100">
        <div class="btn-row"><button class="btn" type="submit">Toiri korun</button></div>
      </form>`);
    $('#couponForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/coupons', { method: 'POST', body: {
        code: $('#cpCode').value.trim().toUpperCase(), type: $('#cpType').value,
        value: Number($('#cpValue').value) || 0, expiry: $('#cpExpiry').value,
        min_order: Number($('#cpMin').value) || 0, usage_limit: Number($('#cpLimit').value) || 0,
      }});
      if (r === null) return;
      closeModal(); toast('Coupon toiri hoyeche.', 'ok'); renderCoupons();
    });
  });
  $('#couponTestForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = $('#couponTestOut');
    const amount = Number($('#ctAmount').value) || 0;
    const data = await api('/api/coupons/apply', { method: 'POST', body: { code: $('#ctCode').value.trim(), amount } });
    if (data === null) { out.innerHTML = ''; return; }
    const discount = Number(data.discount) || 0;
    out.innerHTML = `<div class="bill-block" style="max-width:100%"><h4>${ICON.receipt} Coupon result</h4>
      <div class="bill-row"><span>Order amount</span><span>${fmtMoney(amount)}</span></div>
      <div class="bill-row"><span>Discount (${esc($('#ctCode').value.trim())})</span><span>− ${fmtMoney(discount)}</span></div>
      <div class="bill-total"><span>Pay korte hobe</span><span>${fmtMoney(amount - discount)}</span></div></div>`;
  });
  const data = await api('/api/coupons', { quiet: true });
  const items = asList(data);
  const box = $('#couponList');
  if (!box) return;
  if (!items.length) { box.innerHTML = emptyState('' + ICON.ticket + '', 'Kono coupon nei', 'Prothom coupon-ta banan — %, takay, ba free delivery.'); return; }
  const typeLabel = { percent: '% char', taka: '৳ char', free_delivery: 'Free delivery' };
  box.innerHTML = items.map(c => `<div class="list-row">
    <div class="list-row-main"><strong>${esc(c.code)}</strong> ${statusBadge(c.type === 'free_delivery' ? 'Free delivery' : c.type)}
      <p>${c.type === 'percent' ? c.value + '% char' : c.type === 'taka' ? fmtMoney(c.value) + ' char' : 'Delivery charge free'} • Min order: ${fmtMoney(c.min_order || 0)}</p>
      <p class="small muted">Expiry: ${c.expiry ? fmtDate(c.expiry) : '[bracket]'} • Use: ${c.used_count || 0}/${c.usage_limit || '∞'}</p></div>
    <button class="btn btn-danger btn-sm" data-cp-del="${c.id}">Delete</button>
  </div>`).join('');
  $$('[data-cp-del]', box).forEach(b => b.addEventListener('click', async () => {
    if (!confirm('Ei coupon-ta delete korben?')) return;
    const d = await api('/api/coupons/' + b.dataset.cpDel, { method: 'DELETE' });
    if (d === null) return;
    toast('Coupon delete hoyeche.', 'ok'); renderCoupons();
  }));
}

/* ================= TICKETS ================= */
async function renderTickets() {
  const view = $('#view');
  const sData = await api('/api/settings', { quiet: true });
  const s = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
  let kinds = [
    { name: 'Complaint', bn: 'অভিযোগ', first: 30, res: 8, passOnly: true },
    { name: 'Request', bn: 'অনুরোধ', first: 60, res: 24, passOnly: true },
    { name: 'Support', bn: 'সহায়তা', first: 60, res: 24, passOnly: true },
    { name: 'Enquiry', bn: 'জিজ্ঞাসা', first: 120, res: 48, passOnly: true },
  ];
  try { const saved = JSON.parse(s.ticket_kinds || 'null'); if (Array.isArray(saved) && saved.length) kinds = saved; } catch (e) {}
  view.innerHTML = `
    ${pageHead('TICKETS', 'Tickets', 'Complaints, requests and support — every one tracked, escalated and closed.')}
    <div class="toolbar">
      <button class="btn" id="tkNew">New ticket</button>
    </div>
    <div class="pill-tabs" id="tkTabs">
      <button class="filter-chip active" data-t="tickets">Tickets</button>
      <button class="filter-chip" data-t="report">Report</button>
      <button class="filter-chip" data-t="setup">Setup</button>
    </div>
    <div id="tkBody"></div>`;
  let tab = 'tickets';
  const tickets = asList(await api('/api/tickets', { quiet: true }));
  $$('#tkTabs .filter-chip').forEach(c => c.addEventListener('click', () => {
    tab = c.dataset.t;
    $$('#tkTabs .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    drawTk();
  }));
  function drawTk() {
    const body = $('#tkBody');
    if (!body) return;
    if (tab === 'setup') {
      body.innerHTML = `
      <div class="card"><h3>${ICON.settings} Ticket kinds — koto khon-e uttor, koto khon-e somadhan</h3>
        ${kinds.map((k, i) => `<div class="list-row"><div class="list-row-main"><strong>${esc(k.name)} (${esc(k.bn)})</strong>
          <p>First reply: <strong>${k.first} min</strong> • Resolution: <strong>${k.res} hours</strong></p></div>
          <div class="toggle-row" style="border:none;padding:0"><span class="small">Only pass it on</span>
          <span class="toggle"><input type="checkbox" data-kind-pass="${i}" ${k.passOnly ? 'checked' : ''}><span class="slider"></span></span></div></div>`).join('')}
      </div>
      <div class="card"><h3>${ICON.clock} Working hours</h3>
        <div class="pill-tabs" id="tkDays">
          ${['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'].map(d => `<button class="filter-chip active" data-d="${d}">${d}</button>`).join('')}
        </div>
        <div class="form-grid" style="margin-top:12px">
          <div><label>Shuru</label><input type="time" id="tkWorkFrom" value="10:00"></div>
          <div><label>Shesh</label><input type="time" id="tkWorkTo" value="19:00"></div>
        </div>
        <div class="toggle-row"><span>Auto-assign — jader khula ticket kom, tader kei dao</span>
        <span class="toggle"><input type="checkbox" id="tkAutoAssign" ${String(s.ticket_auto_assign) !== '0' ? 'checked' : ''}><span class="slider"></span></span></div>
        <div class="btn-row"><button class="btn" id="tkSwitchOn">Switch on</button></div>
      </div>`;
      $$('[data-kind-pass]').forEach(c => c.addEventListener('change', async () => {
        kinds[Number(c.dataset.kindPass)].passOnly = c.checked;
        await api('/api/settings', { method: 'PATCH', body: { ticket_kinds: JSON.stringify(kinds) }, quiet: true });
        toast('Ticket kind update hoyeche.', 'ok');
      }));
      $('#tkSwitchOn').addEventListener('click', async () => {
        const r = await api('/api/settings', { method: 'PATCH', body: { ticket_kinds: JSON.stringify(kinds), ticket_work_from: $('#tkWorkFrom').value, ticket_work_to: $('#tkWorkTo').value, ticket_auto_assign: $('#tkAutoAssign').checked ? '1' : '0' } });
        if (r === null) return;
        toast('Ticket setup chalu holo.', 'ok');
      });
      return;
    }
    if (tab === 'report') {
      const open = tickets.filter(t => t.state === 'open').length;
      const closed = tickets.filter(t => t.state === 'closed').length;
      body.innerHTML = `<div class="grid grid-3">
        <div class="stat-card"><div class="stat-num">${tickets.length}</div><div class="stat-label">TOTAL TICKETS</div></div>
        <div class="stat-card"><div class="stat-num">${open}</div><div class="stat-label">OPEN</div></div>
        <div class="stat-card"><div class="stat-num">${closed}</div><div class="stat-label">CLOSED</div></div></div>
      <div class="card"><h3>${ICON.chart} Khula ticket — kotodin dhore</h3>
        ${tickets.filter(t => t.state === 'open').map(t => `<div class="list-row"><div class="list-row-main"><strong>${esc(t.reason || '')}</strong>
          <p class="small muted">${esc(t.customer_name || '')} • Owner: ${esc(t.owner || 'Team')}</p></div><strong>${t.days_open || 0} din</strong></div>`).join('') || '<p class="muted small">Kono khula ticket nei.</p>'}
      </div>`;
      return;
    }
    const el = $('#tkTabs .filter-chip[data-t="tickets"]');
    if (el) el.textContent = `Tickets (${tickets.length})`;
    body.innerHTML = `
    <div class="pill-tabs" id="tkPills">
      ${['All', 'Open', 'Escalated', 'Overdue', 'Waiting for you', 'Waiting for customer', 'Closed'].map((p, i) => `<button class="filter-chip ${i === 0 ? 'active' : ''}" data-p="${p}">${p}</button>`).join('')}
    </div>
    <div class="toolbar">
      <input type="text" id="tkSearch" class="search-box" placeholder="Search tickets…">
      <select id="tkAnyone" style="max-width:150px"><option>Anyone</option></select>
      <button class="btn btn-outline" id="tkFilters">Filters</button>
    </div>
    <div class="card"><div id="tkList"></div></div>`;
    let pill = 'All';
    function drawList() {
      const q = ($('#tkSearch').value || '').trim().toLowerCase();
      let list = tickets.filter(t => {
        if (pill === 'Open') return t.state === 'open';
        if (pill === 'Closed') return t.state === 'closed';
        if (pill === 'Escalated') return (t.days_open || 0) >= 2 && t.state === 'open';
        if (pill === 'Overdue') return (t.days_open || 0) >= 1 && t.state === 'open';
        if (pill === 'Waiting for you') return t.state === 'open';
        if (pill === 'Waiting for customer') return t.state === 'waiting';
        return true;
      });
      if (q) list = list.filter(t => ((t.reason || '') + ' ' + (t.customer_name || '')).toLowerCase().includes(q));
      const box = $('#tkList');
      if (!box) return;
      if (!list.length) { box.innerHTML = emptyState('' + ICON.ticket + '', 'Kono ticket nei', 'Customer-er ovijog ele ekhane ticket hobe — uttorer shomoy ar somadhaner shomoy soho.'); return; }
      box.innerHTML = list.map(t => `
      <div class="list-row"><div class="list-row-main"><strong>${esc(t.reason || '')}</strong> ${statusBadge(t.state || 'open')} ${(t.days_open || 0) >= 2 && t.state === 'open' ? '<span class="badge badge-red">Escalated</span>' : ''}
        <p class="small muted">${esc(t.customer_name || '')}${t.phone ? ' • ' + esc(t.phone) : ''} • Owner: ${esc(t.owner || 'Team')} • ${t.days_open || 0} din khula • ${fmtDate(t.created_at)}</p></div>
        <div class="btn-row" style="margin-top:0">
          ${t.state !== 'closed' ? `<button class="btn btn-success btn-sm" data-tk-close="${t.id}">Close</button>` : ''}
          <button class="btn btn-outline btn-sm" data-tk-open="${t.id}">Khulun</button>
        </div></div>`).join('');
      $$('[data-tk-close]', box).forEach(b => b.addEventListener('click', async () => {
        const r = await api('/api/tickets/' + b.dataset.tkClose, { method: 'PATCH', body: { state: 'closed' } });
        if (r === null) return;
        toast('Ticket close hoyeche.', 'ok'); renderTickets();
      }));
      $$('[data-tk-open]', box).forEach(b => b.addEventListener('click', () => {
        const t = tickets.find(x => Number(x.id) === Number(b.dataset.tkOpen));
        openModal('Ticket #' + t.id, `<dl class="kv"><dt>Karon</dt><dd>${esc(t.reason || '')}</dd><dt>State</dt><dd>${esc(t.state || 'open')}</dd><dt>Customer</dt><dd>${esc(t.customer_name || '')}${t.phone ? ' • ' + esc(t.phone) : ''}</dd><dt>Owner</dt><dd>${esc(t.owner || 'Team')}</dd><dt>Khula ache</dt><dd>${t.days_open || 0} din</dd></dl>`);
      }));
    }
    drawList();
    $$('#tkPills .filter-chip').forEach(c => c.addEventListener('click', () => {
      pill = c.dataset.p;
      $$('#tkPills .filter-chip').forEach(x => x.classList.toggle('active', x === c));
      drawList();
    }));
    $('#tkSearch').addEventListener('input', drawList);
    $('#tkFilters').addEventListener('click', () => toast('Filter: pill diye Open/Closed/Escalated vag korun.'));
  }
  drawTk();
  $('#tkNew').addEventListener('click', () => {
    openModal('Notun ticket', `
      <form id="tkForm">
        <label>Kind</label><select id="tkKind">${kinds.map(k => `<option value="${esc(k.name)}">${esc(k.name)} (${esc(k.bn)}) — prothom uttor ${k.first} min-e, somadhan ${k.res} ghontay</option>`).join('')}</select>
        <label>Karon / description</label><textarea id="tkDesc" required placeholder="jemon: Customer parcel na peye rege geche"></textarea>
        <label>Owner</label><select id="tkOwner"><option>Team</option><option>Owner</option></select>
        <div class="btn-row"><button class="btn" type="submit">Create korun</button></div>
      </form>`);
    $('#tkForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const kind = $('#tkKind').value;
      const desc = $('#tkDesc').value.trim();
      const r = await api('/api/tickets', { method: 'POST', body: { reason: '[' + kind + '] ' + desc, owner: $('#tkOwner').value } });
      if (r === null) return;
      closeModal(); toast('Ticket toiri hoyeche.', 'ok'); renderTickets();
    });
  });
}
/* ================= CALL DESK ================= */
async function renderCallDesk() {
  const view = $('#view');
  const sData = await api('/api/settings', { quiet: true });
  const s = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
  const cdOn = String(s.call_desk_on) === '1';
  const list = asList(await api('/api/call-list', { quiet: true }));
  const toCall = list.filter(c => c.status === 'pending').length;
  const done = list.filter(c => c.status === 'done').length;
  const ticketed = list.filter(c => c.status === 'ticket').length;
  view.innerHTML = `
    ${pageHead('CALL DESK', 'Call Desk', 'People who wrote but did not buy — the list builds itself every day.')}
    <div class="toolbar">
      <button class="btn btn-outline" id="cdAdd" ${cdOn ? '' : 'disabled'}>Add to the list</button>
      <button class="btn" id="cdStart">${cdOn ? 'Call Desk on ache' : 'Start the Call Desk'}</button>
    </div>
    ${!cdOn ? `<div class="card" style="border-left:4px solid var(--amber)"><h3>${ICON.alert} The Call Desk is off</h3>
      <p class="muted">Set it up once, and the list builds itself every day — ke likheche kintu keneni, tader call list nije thekei toiri hoy. This does not use credit… calling is charged separately.</p></div>` : ''}
    <div class="grid grid-4">
      <div class="stat-card"><div class="stat-num">${toCall}</div><div class="stat-label">Numbers to call</div></div>
      <div class="stat-card"><div class="stat-num">${done} dialled · ${done} answered</div><div class="stat-label">DIALLED / ANSWERED</div></div>
      <div class="stat-card"><div class="stat-num">${list.length ? Math.round(done / list.length * 100) + '%' : '—'}</div><div class="stat-label">Answered</div></div>
      <div class="stat-card"><div class="stat-num">${list.length}</div><div class="stat-label">Callers</div></div>
    </div>
    <div class="pill-tabs" id="cdTabs">
      <button class="filter-chip active" data-t="results">Results (${list.length})</button>
      <button class="filter-chip" data-t="numbers">Numbers (${list.length})</button>
      <button class="filter-chip" data-t="settings">Settings</button>
    </div>
    <div id="cdBody"></div>`;
  let tab = 'results';
  function drawCd() {
    const body = $('#cdBody');
    if (!body) return;
    if (tab === 'settings') {
      body.innerHTML = `<div class="card"><h3>${ICON.settings} Call Desk settings</h3>
        <div class="form-grid">
          <div><label>Add people after they last wrote</label>
            <select id="cdDelay"><option value="2h">2 hours</option><option value="6h">6 hours</option><option value="12h">12 hours</option><option value="1d" ${s.call_desk_delay === '1d' || !s.call_desk_delay ? 'selected' : ''}>1 day</option><option value="2d">2 days</option><option value="3d">3 days</option></select></div>
          <div><label>Start with people who wrote in the last</label>
            <select id="cdLookback"><option value="7">7 days</option><option value="30" ${s.call_desk_lookback === '30' || !s.call_desk_lookback ? 'selected' : ''}>30 days</option><option value="90">90 days</option><option value="365">365 days</option><option value="all">Everyone ever</option></select></div>
          <div><label>Calling hours — from</label><input type="time" id="cdFrom" value="${esc(s.call_desk_from || '10:00')}"></div>
          <div><label>Calling hours — to</label><input type="time" id="cdTo" value="${esc(s.call_desk_to || '21:00')}"></div>
        </div>
        <p class="small muted">This does not use credit… calling is charged separately.</p>
        <div class="btn-row"><button class="btn" id="cdSaveSettings">Save korun</button></div></div>`;
      $('#cdSaveSettings').addEventListener('click', async () => {
        const r = await api('/api/settings', { method: 'PATCH', body: { call_desk_delay: $('#cdDelay').value, call_desk_lookback: $('#cdLookback').value, call_desk_from: $('#cdFrom').value, call_desk_to: $('#cdTo').value, call_desk_on: '1' } });
        if (r === null) return;
        toast('Call Desk settings save hoyeche.', 'ok'); renderCallDesk();
      });
      return;
    }
    if (!list.length) {
      body.innerHTML = `<div class="card">${emptyState('' + ICON.phone + '', 'Call list khali', 'Keu likhe kintu kinlo na — tara ekhane asbe, daily kajer list hisebe.')}</div>`;
      return;
    }
    body.innerHTML = `<div class="card">${list.map(c => `
      <div class="list-row">
        <span class="ic-lg">${ICON.phone}</span>
        <div class="list-row-main"><strong>${esc(c.customer_name || '[bracket]')}</strong> ${statusBadge(c.status === 'pending' ? 'Pending' : c.status === 'done' ? 'Delivered' : 'On Hold')}
          <p>Caller number: ${esc(c.masked_phone || '')}</p>
          <p class="small muted">${c.time_text ? esc(c.time_text) + ' • ' : ''}${c.duration && c.duration !== '—' ? 'Call: ' + esc(c.duration) + ' • ' : ''}${esc(c.note || '')}</p></div>
        <button class="btn btn-outline btn-sm" data-call-record="${c.id}">Record</button>
      </div>`).join('')}</div>`;
    $$('[data-call-record]', body).forEach(b => b.addEventListener('click', () => {
      const item = list.find(x => Number(x.id) === Number(b.dataset.callRecord));
      openModal('Call record — ' + (item.customer_name || ''), `
        <dl class="kv"><dt>Number</dt><dd>${esc(item.masked_phone || '')}</dd><dt>Time</dt><dd>${esc(item.time_text || '[bracket]')}</dd><dt>Call duration</dt><dd>${esc(item.duration || '—')}</dd><dt>Note</dt><dd>${esc(item.note || '')}</dd><dt>Status</dt><dd>${esc(item.status || '')}</dd></dl>
        <div class="btn-row">
          <button class="btn btn-success" id="cdDone">${ICON.checkCircle} Done</button>
          <button class="btn btn-outline" id="cdTicket">${ICON.ticket} Ticket korun</button>
        </div>`);
      $('#cdDone').addEventListener('click', async () => {
        const r = await api('/api/call-list/' + item.id, { method: 'PATCH', body: { status: 'done' } });
        if (r === null) return;
        closeModal(); toast('Call record hoyeche.', 'ok'); renderCallDesk();
      });
      $('#cdTicket').addEventListener('click', async () => {
        const r = await api('/api/tickets', { method: 'POST', body: { reason: '[Support] Call Desk — ' + (item.customer_name || '') + ': ' + (item.note || ''), owner: 'Team' } });
        if (r === null) return;
        await api('/api/call-list/' + item.id, { method: 'PATCH', body: { status: 'ticket' }, quiet: true });
        closeModal(); toast('Ticket toiri hoyeche.', 'ok'); renderCallDesk();
      });
    }));
  }
  drawCd();
  $$('#cdTabs .filter-chip').forEach(c => c.addEventListener('click', () => {
    tab = c.dataset.t;
    $$('#cdTabs .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    drawCd();
  }));
  $('#cdStart').addEventListener('click', () => {
    if (cdOn) { toast('Call Desk age thekei chalu ache.'); return; }
    openModal('Start the Call Desk', `
      <form id="cdSetupForm">
        <label>Add people after they last wrote</label>
        <select id="cdDelay2"><option value="2h">2 hours</option><option value="6h">6 hours</option><option value="12h">12 hours</option><option value="1d" selected>1 day</option><option value="2d">2 days</option><option value="3d">3 days</option></select>
        <label>Start with people who wrote in the last</label>
        <select id="cdLook2"><option value="7">7 days</option><option value="30" selected>30 days</option><option value="90">90 days</option><option value="365">365 days</option><option value="all">Everyone ever</option></select>
        <div class="form-grid"><div><label>Calling hours — from</label><input type="time" id="cdFrom2" value="10:00"></div>
        <div><label>Calling hours — to</label><input type="time" id="cdTo2" value="21:00"></div></div>
        <p class="small muted">This does not use credit… calling is charged separately.</p>
        <div class="btn-row"><button class="btn" type="submit">Start korun</button></div>
      </form>`);
    $('#cdSetupForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/settings', { method: 'PATCH', body: { call_desk_on: '1', call_desk_delay: $('#cdDelay2').value, call_desk_lookback: $('#cdLook2').value, call_desk_from: $('#cdFrom2').value, call_desk_to: $('#cdTo2').value } });
      if (r === null) return;
      closeModal(); toast('Call Desk chalu holo — list roj nije thekei toiri hobe.', 'ok'); renderCallDesk();
    });
  });
  $('#cdAdd').addEventListener('click', () => {
    openModal('Add to the list', `
      <form id="cdAddForm">
        <label>Naam</label><input id="cdName" required>
        <label>Phone</label><input id="cdPhone" placeholder="01XXXXXXXXX" required>
        <label>Karon</label><input id="cdReason" placeholder="jemon: Daam shune ar sara dey ni">
        <div class="btn-row"><button class="btn" type="submit">List-e jog korun</button></div>
      </form>`);
    $('#cdAddForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/call-list', { method: 'POST', body: { customer_name: $('#cdName').value.trim(), masked_phone: maskPhone($('#cdPhone').value.trim()), note: $('#cdReason').value.trim(), time_text: '' } });
      if (r === null) return;
      closeModal(); toast('Call list-e jog hoyeche.', 'ok'); renderCallDesk();
    });
  });
}
/* ================= PARTNER PROGRAM ================= */
function renderPartner() {
  const view = $('#view');
  const uid = (state.user && state.user.id) || 'owner';
  const link = location.origin + '/signup?ref=' + encodeURIComponent(uid);
  view.innerHTML = `
    <div class="banner banner-purple">${ICON.users} <strong>Partner Program — অন্যদের সাহায্য করুন, আর আয় করুন।</strong> আপনার পরিচিত ব্যবসাকে আমাদের কথা বলুন — তারা সাইন আপ করলে আপনি পাবেন তাদের খরচের <strong>২%</strong> — যতদিন তারা ব্যবহার করে।</div>
    <div class="card"><h3>${ICON.link} আপনার রেফারেল লিংক</h3>
      <p class="muted small">এই লিংক দিয়ে কেউ সাইন আপ করলেই আপনার কমিশন জমা হবে।</p>
      <div class="toolbar"><input type="text" id="refLink" readonly value="${esc(link)}" style="flex:1">
      <button class="btn" id="copyRefBtn">Copy করুন</button></div>
      <div class="grid grid-3">
        <div class="stat-card"><div class="stat-num">৳0</div><div class="stat-label">এই মাসের আয় (ডেমো)</div></div>
        <div class="stat-card"><div class="stat-num">0</div><div class="stat-label">রেফার করা ব্যবসা</div></div>
        <div class="stat-card"><div class="stat-num">৳500</div><div class="stat-label">সর্বনিম্ন পেমেন্ট</div></div>
      </div></div>
    <div class="card"><h3>${ICON.dollar} কত পাবেন</h3>
      <div class="table-wrap"><table><thead><tr><th>তারা খরচ করলে</th><th>আপনি পাবেন</th></tr></thead><tbody>
        <tr><td>৳১,০০০</td><td class="money">৳২০</td></tr>
        <tr><td>৳১০,০০০</td><td class="money">৳২০০</td></tr>
        <tr><td>৳৫০,০০০</td><td class="money">৳১,০০০</td></tr>
      </tbody></table></div>
      <p class="small muted" style="margin-top:10px">পেমেন্ট মাসে একবার, ১০ তারিখের মধ্যে — bKash / Nagad / ব্যাংক। ৳৫০০ না হলে পরের মাসে জমা হয়।</p></div>
    <div class="card"><h3>${ICON.file} নিয়ম</h3>
      <p class="muted">নিজের ব্যবসার জন্য নয় · ভুয়া সাইন আপ নয় · স্প্যাম নয় · ভুল দাবি নয় · ব্র্যান্ড কিওয়ার্ডে বিড নয়। বিস্তারিত শর্তাবলি: <a href="/partners/terms" target="_blank" rel="noopener">Partner Program terms ${ICON.arrowRight}</a></p></div>`;
  $('#copyRefBtn').addEventListener('click', async () => {
    const inp = $('#refLink');
    try { await navigator.clipboard.writeText(inp.value); toast('রেফারেল লিংক copy হয়েছে।', 'ok'); }
    catch (e) { inp.select(); document.execCommand('copy'); toast('রেফারেল লিংক copy হয়েছে।', 'ok'); }
  });
}

/* ================= HELP (dashboard) ================= */
async function renderHelp() {
  const view = $('#view');
  const brandName = (state.brand && state.brand.brandName) || 'AI Inbox Flow';
  const questions = asList(await api('/api/help-questions', { quiet: true }));
  view.innerHTML = `
    ${pageHead('HELP', brandName + ' এজেন্ট', 'Help — proshno korun, uttor paben.')}
    <div class="card">
      <div class="video-placeholder" style="margin-bottom:12px"><span>${ICON.play}</span>ভিডিও: এজেন্ট কী কী পারে, কী পারে না · ৯ মিনিট<br>
      <span class="small" style="font-size:13px">Demo-te video file nei — ekhane video-ta cholbe jokhon asol video jog kora hobe.</span></div>
      <div class="pill-tabs" id="hpLang">
        <button class="filter-chip active" data-l="bn">বাংলা</button>
        <button class="filter-chip" data-l="en">English</button>
      </div>
      <p class="small muted">আমরা এখন আছি — সাধারণত কয়েক ঘণ্টার মধ্যে উত্তর দিই। আপনার প্রশ্নের উত্তর দেবে ${brandName}-এর সাপোর্ট টিম।</p>
      <div class="btn-row"><button class="btn" id="hpNewQ">নতুন প্রশ্ন</button>
      <button class="btn btn-outline" id="hpFeedbackLink">ফিচার চাইতে চান? মতামত দিন ${ICON.arrowRight}</button></div>
    </div>
    <div id="hpFormWrap"></div>
    <div class="card"><h3>${ICON.chat} Apnar proshno</h3><div id="hpQList">
      ${questions.length ? questions.map(q => `<div class="list-row"><div class="list-row-main"><strong>${esc(q.topic || '')}</strong>
        <p>${esc(q.text || '')}</p><p class="small muted">${fmtDate(q.created_at)}</p></div></div>`).join('') : '<p class="muted small">এখনও কোনো প্রশ্ন নেই।</p>'}
    </div></div>
    <div class="card"><h3>${ICON.help} Sadharon proshno (FAQ)</h3>
      <input type="text" id="helpSearch" class="search-box" placeholder="Search help…">
      <div id="helpTopics" style="margin-top:12px"></div></div>`;
  $('#hpFeedbackLink').addEventListener('click', () => switchView('feedback'));
  $$('#hpLang .filter-chip').forEach(c => c.addEventListener('click', () => {
    $$('#hpLang .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    toast('Help-er bhasha ' + (c.dataset.l === 'bn' ? 'Bangla' : 'English') + ' kora holo.');
  }));
  $('#hpNewQ').addEventListener('click', () => {
    const wrap = $('#hpFormWrap');
    if (!wrap) return;
    wrap.innerHTML = `<div class="card"><h3>${ICON.mail} Notun proshno</h3>
      <div class="pill-tabs" id="hpTopics">
        ${['AI উত্তর দিচ্ছে না', 'ভুল বলছে', 'Facebook / WhatsApp কানেক্ট করা', 'রিচার্জ ও ক্রেডিট', 'প্রোডাক্ট', 'অর্ডার', 'সেটআপ', 'অন্য কিছু'].map((t, i) => `<button class="filter-chip ${i === 0 ? 'active' : ''}" data-t="${t}">${t}</button>`).join('')}
      </div>
      <label>Ki dorkar?</label>
      <textarea id="hpQText" placeholder="${brandName} এজেন্ট-কে বলুন, কী দরকার — লিখুন, অথবা বাক্সের মাইকে বলুন — বা নিচে ভয়েস মেসেজ পাঠান…"></textarea>
      <div class="btn-row">
        <button class="btn btn-outline btn-sm" id="hpMic">${ICON.mic} Speak to type</button>
        <button class="btn btn-outline btn-sm" id="hpShot">${ICON.camera} স্ক্রিনশট</button>
        <button class="btn btn-outline btn-sm" id="hpVoice">${ICON.mic} ভয়েস মেসেজ</button>
        <button class="btn btn-sm" id="hpSend" disabled>পাঠান</button>
      </div>
      <p class="small muted">স্ক্রিনশট পেস্ট করুন — ছবি কপি করে এখানে Ctrl+V চাপুন…</p></div>`;
    let topic = 'AI উত্তর দিচ্ছে না';
    $$('#hpTopics .filter-chip').forEach(c => c.addEventListener('click', () => {
      topic = c.dataset.t;
      $$('#hpTopics .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    }));
    const qText = $('#hpQText');
    const sendBtn = $('#hpSend');
    qText.addEventListener('input', () => { sendBtn.disabled = !qText.value.trim(); });
    qText.addEventListener('paste', () => toast('Screenshot paste hoyeche — demo-te chobi save hoy na, likhe pathan.'));
    $('#hpMic').addEventListener('click', () => toast('Speak to type: mic-e bolle lekha hoye jabe — demo-te type kore likhun.'));
    $('#hpShot').addEventListener('click', () => toast('Screenshot: chobi copy kore Ctrl+V chaple paste hobe — demo-te save hoy na.'));
    $('#hpVoice').addEventListener('click', () => toast('ভয়েস মেসেজ: ৩ মিনিট পর্যন্ত রেকর্ড করা যায় — demo-te record kora jay na, likhe pathan.'));
    sendBtn.addEventListener('click', async () => {
      const text = qText.value.trim();
      if (!text) return;
      const r = await api('/api/help-questions', { method: 'POST', body: { topic, text } });
      if (r === null) return;
      toast('Proshno pathano hoyeche — support team koyek ghontar moddhe uttor dibe.', 'ok');
      renderHelp();
    });
  });
  const topics = [
    { title: 'এই সিস্টেম কী', items: ['এই সিস্টেম আসলে কী?', 'Ei system ki kore?', 'Kon channel-e uttor dey?'] },
    { title: 'কোথায় কোথায় উত্তর দেয়', items: ['Facebook Messenger-e uttor dey?', 'Instagram-e uttor dey?', 'WhatsApp-e uttor dey?', 'Website chat-e uttor dey?'] },
    { title: 'কীভাবে কথা বলে/শেখে', items: ['AI kivabe shekhe?', 'Vul uttor dile ki korbo?', 'Nije theke uttor bodlay?'] },
    { title: 'প্রোডাক্ট ও ক্যাটালগ', items: ['Product jog korbo kivabe?', 'Excel theke product ana jay?', 'Daam bodle gele ki hobe?'] },
    { title: 'অর্ডার/পেমেন্ট/ডেলিভারি', items: ['Order kivabe confirm hoy?', 'bKash payment kivabe check kore?', 'Courier booking kivabe hoy?'] },
    { title: 'সার্ভিস ব্যবসা ও বুকিং', items: ['Booking kivabe ney?', 'Appointment reminder jay?'] },
    { title: 'টিম ও ড্যাশবোর্ড', items: ['Teammate invite kivabe?', 'Ke ki dekhte parbe?'] },
    { title: 'Call Desk', items: ['Call Desk ki?', 'Call list kivabe toiri hoy?'] },
    { title: 'খরচ', items: ['Billing free keno?', 'Kono masik fee ache?'] },
    { title: 'শুরু করা', items: ['Setup-e koto somoy lage?', 'Facebook page connect kivabe?'] },
    { title: 'ডেটা', items: ['Amar data kothay thake?', 'Data delete kora jay?'] },
    { title: 'রিমাইন্ডার ও অফার', items: ['Follow-up kivabe kaj kore?', 'Broadcast kivabe pathabo?'] },
    { title: 'সাহায্য', items: ['Support-er sathe kivabe kotha bolbo?', 'Feature request kothay dibo?'] },
  ];
  const topicsBox = $('#helpTopics');
  function drawTopics() {
    const q = ($('#helpSearch').value || '').trim().toLowerCase();
    topicsBox.innerHTML = topics.map(t => {
      const items = t.items.filter(i => !q || i.toLowerCase().includes(q) || t.title.toLowerCase().includes(q));
      if (!items.length) return '';
      return `<details class="faq"><summary>${esc(t.title)}</summary>
        ${items.map(i => `<details class="faq faq-sub"><summary>${esc(i)}</summary><p class="muted small">Ei proshno-r uttor Support team theke paben — upore "নতুন প্রশ্ন" diye jante chaile uttor deoa hobe.</p></details>`).join('')}</details>`;
    }).join('') || '<p class="muted small">Kono proshno pelam na.</p>';
  }
  drawTopics();
  $('#helpSearch').addEventListener('input', drawTopics);
}
/* ================= SHELL EXTRAS + NEW VIEWS (part 2) ================= */
function downloadCSV(filename, rows) {
  const csv = rows.map(r => r.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function pageHead(eyebrow, title, sub) {
  return `<p class="eyebrow">${esc(eyebrow)}</p><div class="page-head"><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`;
}
function initShellExtras() {
  // Theme (Light default, persisted)
  const savedTheme = localStorage.getItem('ib_theme') || 'light';
  document.body.dataset.theme = savedTheme;
  const themeBtn = $('#themeToggle');
  if (themeBtn) {
    themeBtn.innerHTML = savedTheme === 'dark' ? ICON.moon + '<span class="theme-label">Dark</span>' : ICON.sun + '<span class="theme-label">Light</span>';
    themeBtn.addEventListener('click', () => {
      const next = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
      document.body.dataset.theme = next;
      localStorage.setItem('ib_theme', next);
      themeBtn.innerHTML = next === 'dark' ? ICON.moon + '<span class="theme-label">Dark</span>' : ICON.sun + '<span class="theme-label">Light</span>';
    });
  }
  // Video guide button
  const vgBtn = $('#videoGuideBtn');
  if (vgBtn) vgBtn.addEventListener('click', () => switchView('videoguide'));
  // On-duty toggle (persisted)
  const onDuty = $('#onDutyToggle');
  if (onDuty) {
    const saved = localStorage.getItem('ib_on_duty');
    onDuty.checked = saved !== '0';
    onDuty.addEventListener('change', () => {
      localStorage.setItem('ib_on_duty', onDuty.checked ? '1' : '0');
      toast(onDuty.checked ? 'On duty — AI ar team ekhon active.' : 'Off duty — AI uttor dicche na.', 'ok');
    });
  }
  // Dismissible announcement lines
  const annBox = $('#announceLines');
  if (annBox) {
    const lines = [
      { id: 'ann1', text: 'নতুন: Call Desk — যাঁরা লিখেছেন কিন্তু কেনেননি, তাঁদের কল লিস্ট নিজে থেকেই তৈরি হয়', target: 'calldesk' },
      { id: 'ann2', text: 'এক বাটনে অটোমেটিক রিপ্লাই: Saved replies-এ "Build automatic replies" চাপুন', target: 'savereply' },
    ];
    lines.forEach(l => {
      if (localStorage.getItem('ib_' + l.id)) return;
      const div = document.createElement('div');
      div.className = 'announce-line';
      div.innerHTML = `<span>${ICON.megaphone} ${esc(l.text)}</span><span class="announce-actions"><a href="#" class="ann-read">পড়ুন</a><button class="ann-close" aria-label="সরান">×</button></span>`;
      div.querySelector('.ann-read').addEventListener('click', (e) => { e.preventDefault(); switchView(l.target); });
      div.querySelector('.ann-close').addEventListener('click', () => { localStorage.setItem('ib_' + l.id, '1'); div.remove(); });
      annBox.appendChild(div);
    });
  }
  // First-visit popup (once)
  if (!localStorage.getItem('ib_first_seen')) {
    const pop = $('#firstVisitPopup');
    if (pop) {
      pop.hidden = false;
      const wBtn = $('#firstVisitWatch');
      if (wBtn) wBtn.addEventListener('click', () => {
        localStorage.setItem('ib_first_seen', '1');
        pop.hidden = true;
        switchView('videoguide');
      });
      const dBtn = $('#firstVisitDismiss');
      if (dBtn) dBtn.addEventListener('click', () => {
        localStorage.setItem('ib_first_seen', '1');
        pop.hidden = true;
      });
    }
  }
  // Install-as-an-app banner (shell-level — shob page-e dekhay, real inbox-er moto)
  const ibSlot = $('#installBannerSlot');
  if (ibSlot && !localStorage.getItem('ib_install_dismissed')) {
    ibSlot.innerHTML = `<div class="install-banner">
      <span class="install-icon">${ICON.mobile}</span>
      <div class="install-main"><strong>Install as an app</strong><p class="small muted">Full-screen, faster, opens from your home screen.</p></div>
      <button class="btn btn-sm" id="installNowBtn">${ICON.download} Install</button>
      <button class="link-btn" id="installLaterBtn">Don't show again</button>
      <button class="icon-btn" id="installCloseBtn" aria-label="Close">${ICON.x}</button>
    </div>`;
    const dismiss = () => { localStorage.setItem('ib_install_dismissed', '1'); ibSlot.innerHTML = ''; };
    $('#installNowBtn').addEventListener('click', () => toast("Browser-er menu theke 'Install app' (ba 'Add to Home screen') beche nin — tarpor app-er moto khulbe."));
    $('#installLaterBtn').addEventListener('click', dismiss);
    $('#installCloseBtn').addEventListener('click', dismiss);
  }
  // Notifications sidebar badge
  updateNotifBadge();
  // Outbox/cooldown alert (sob page-e) — proti 60s-e refresh
  updateAlertBanner();
  setInterval(updateAlertBanner, 60 * 1000);
  // Agent pill (bottom-right, lime)
  const pill = $('#agentPill');
  if (pill) {
    const label = $('#agentPillLabel');
    if (label && state.brand) label.textContent = state.brand.brandName + ' এজেন্ট';
    pill.addEventListener('click', () => openAgentPill());
  }
  // Help FAB
  const fab = $('#helpFab');
  if (fab) fab.addEventListener('click', () => switchView('help'));
}
function openAgentPill() {
  const brandName = (state.brand && state.brand.brandName) || 'AI Inbox Flow';
  openModal('' + brandName + ' এজেন্ট', `
    <p class="muted small">Agent-ke kichu jiggasha korun — chat-er summary, ager uttor, ba porer reply. Eta customer-ke kichu pathay na.</p>
    <div class="test-chat" id="pillChat"><div class="chat-bubble bubble-in"> Ami ${esc(brandName)} এজেন্ট — ki jante chan?</div></div>
    <div class="composer-row"><input id="pillInput" placeholder="jiggasha korun…" style="flex:1">
    <button class="btn btn-sm" id="pillSend">Send</button></div>`);
  async function askPill() {
    const input = $('#pillInput');
    const q = input.value.trim();
    if (!q) return;
    const chat = $('#pillChat');
    chat.insertAdjacentHTML('beforeend', `<div class="chat-bubble bubble-out">${esc(q)}</div>`);
    input.value = '';
    const d = await api('/api/ai/assistant/ask', { method: 'POST', body: { conversationId: 1, question: q }, quiet: true });
    const answer = (d && d.answer) ? d.answer : 'jene janacchi — team-ke janano hoyeche.';
    chat.insertAdjacentHTML('beforeend', `<div class="chat-bubble bubble-in">${esc(answer)}</div>`);
    chat.scrollTop = chat.scrollHeight;
  }
  $('#pillSend').addEventListener('click', askPill);
  $('#pillInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); askPill(); } });
}

/* ================= OVERVIEW ================= */
async function renderOverview() {
  const view = $('#view');
  await loadConversations(); await loadOrders(); await loadLeads(); await loadTickets(); await loadProducts();
  const stats = state.orders.reduce((a, o) => { a[o.status] = (a[o.status] || 0) + 1; return a; }, {});
  const total = state.orders.length;
  const delivered = stats['Delivered'] || 0;
  const revenue = state.orders.filter(o => o.status === 'Delivered').reduce((a, o) => a + (o.total || 0), 0);
  const unread = state.conversations.filter(c => c.unread > 0).length;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'GOOD MORNING' : hour < 17 ? 'GOOD AFTERNOON' : 'GOOD EVENING';
  const waiting = state.conversations.filter(c => c.status === 'waiting' || c.status === 'open').length;
  const teamCount = 3;
  view.innerHTML = `
    <div class="card setup-card" id="ovSetupCard" ${localStorage.getItem('ib_hide_setup_card') ? 'hidden' : ''}>
      <h2>আপনার AI চালু করুন — দুইভাবে করতে পারেন</h2>
      <div class="grid grid-2">
        <div><h3>নিজেই করুন — একদম ফ্রি</h3><p class="muted">৫ মিনিটে সেটআপ — ভিডিও দেখে নিজে নিজে করুন।</p>
        <p><a href="#" id="ovVideoGuide">${ICON.video} ভিডিও গাইড দেখুন ${ICON.arrowRight}</a></p></div>
        <div><h3>ব্যবসা নিয়ে সিরিয়াস হলে</h3><p class="muted">আমাদের টিম পুরোটা করে দেবে — page, product, AI — sob.</p>
        <button class="btn" id="ovSetupSvc">আমাদের টিম সেটআপ করে দিক</button>
        <p class="small" style="margin-top:8px"><a href="#" id="ovHideSetup">এটা লুকান</a></p></div>
      </div>
    </div>
    <div class="card cream-card">
      <h3>${ICON.checkCircle} সেটআপ শেষ করুন</h3>
      <div class="checklist">
        <a href="#" data-setup-link="channels">১ Facebook পেজ কানেক্ট করুন ${ICON.arrowRight}</a>
        <a href="#" data-setup-link="business">২ আপনার সেবা ও ফি লিখুন ${ICON.arrowRight}</a>
        <a href="#" data-setup-link="business">৩ ব্যবসার তথ্য দিন ${ICON.arrowRight}</a>
      </div>
    </div>
    <p class="eyebrow">${greet} · SIGNED IN AS CLIENT ADMIN</p>
    <div class="page-head"><h1>Your control room</h1>
    <p>${state.conversations.length} page · ${state.conversations.length} conversations · your AI is handling 0% of them</p>
    <p class="small muted">updated just now</p></div>
    <div class="toolbar">
      <div class="pill-tabs" id="ovRange">
        <button class="filter-chip" data-r="7d">7d</button>
        <button class="filter-chip active" data-r="14d">14d</button>
        <button class="filter-chip" data-r="30d">30d</button>
      </div>
    </div>
    <div class="grid grid-3">
      <div class="stat-card"><div class="stat-label">CONVERSATIONS</div><div class="stat-num">${state.conversations.length}</div></div>
      <div class="stat-card"><div class="stat-label">HANDLED BY AI</div><div class="stat-num">${state.conversations.length ? Math.round(state.conversations.filter(c => c.ai_on !== 0).length / state.conversations.length * 100) : 0}%</div></div>
      <div class="stat-card"><div class="stat-label">WAITING ON A HUMAN</div><div class="stat-num">${unread}</div></div>
    </div>
    <div class="grid grid-2">
      <div class="card"><h3>${ICON.file} Your pages</h3>
        <div class="list-row">
          <span class="ic-lg">${ICON.book}</span>
          <div class="list-row-main"><strong>${esc(state.brand ? state.brand.brandName : 'AI Inbox Flow')}</strong>
          <p>${state.conversations.length} chats · facebook · ${state.leads.length} open leads</p>
          <p class="small"><span class="badge badge-grey">Never connected</span> <span class="muted">— demo-te kono asol page connect kora hoy ni.</span></p></div>
          <button class="btn btn-outline btn-sm" id="ovConnectPage">Connect this page ${ICON.arrowRight}</button>
        </div></div>
      <div class="card"><h3>${ICON.dollar} Your AI credit</h3>
        <p class="muted small">The AI only works when there is credit. When it runs out, it pauses.</p>
        <p><strong>BALANCE ৳0</strong> — Free plan, kono khoroch nei.</p>
        <div class="btn-row"><button class="btn btn-outline btn-sm" id="ovAddCredit">Add credit ${ICON.arrowRight}</button></div></div>
    </div>
    <div class="card"><h3>${ICON.zap} Live queue: ${waiting ? waiting + ' jon opekkhay' : 'Nobody is waiting'}</h3>
      <p class="muted">Live activity: ${waiting ? 'Chat cholche' : 'Quiet so far'}</p>
      <p class="muted">Your team: ${teamCount} jon — <a href="#" id="ovInviteTeam">Invite your team ${ICON.arrowRight}</a></p>
      <div class="btn-row"><button class="btn btn-outline btn-sm" id="ovOpenInbox">Inbox khulun</button>
      <button class="btn btn-outline btn-sm" id="ovOpenOrders">Orders (${total})</button></div></div>`;
  $('#ovVideoGuide').addEventListener('click', (e) => { e.preventDefault(); switchView('videoguide'); });
  $('#ovSetupSvc').addEventListener('click', () => { switchView('help'); toast('Setup service-er jonno Help page-e "নতুন প্রশ্ন" diye janaben.'); });
  $('#ovHideSetup').addEventListener('click', (e) => { e.preventDefault(); localStorage.setItem('ib_hide_setup_card', '1'); const c = $('#ovSetupCard'); if (c) c.hidden = true; });
  $$('[data-setup-link]').forEach(a => a.addEventListener('click', (e) => { e.preventDefault(); switchView(a.dataset.setupLink); }));
  $('#ovConnectPage').addEventListener('click', () => switchView('channels'));
  $('#ovAddCredit').addEventListener('click', () => switchView('billing'));
  $('#ovInviteTeam').addEventListener('click', (e) => { e.preventDefault(); switchView('team'); });
  $('#ovOpenInbox').addEventListener('click', () => switchView('inbox'));
  $('#ovOpenOrders').addEventListener('click', () => switchView('orders'));
  $$('#ovRange .filter-chip').forEach(c => c.addEventListener('click', () => {
    $$('#ovRange .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    toast('Range ' + c.dataset.r + ' — demo-te hisab eki thakbe.');
  }));
}

/* ================= NOTIFICATIONS ================= */
/* ================= Outbox (Meta restriction resilience) ================= */
// Dashboard-e boro alert (sob page-e): cooldown / page connect nei / queue-e atke ache.
async function updateAlertBanner() {
  const slot = $('#alertBannerSlot');
  if (!slot) return;
  const st = await api('/api/outbox/status', { quiet: true });
  if (!st) { slot.innerHTML = ''; return; }
  let html = '';
  if (st.coolingDown) {
    html += `<div class="banner banner-red">${ICON.ban} <strong>Meta temporarily restricted sending</strong> — reply gulo queue-e jomche, nije thekei pathano hobe। Outbox-e dekhte paren।</div>`;
  } else if (!st.connected) {
    html += `<div class="banner banner-amber">${ICON.alert} <strong>Facebook page connect nei</strong> — message asle inbox-e jomche kintu reply jacche na। Channels theke page-ta abar connect korun।</div>`;
  } else if ((st.queued || 0) > 0) {
    html += `<div class="banner banner-amber">${ICON.send} <strong>${st.queued} ta reply queue-e ache</strong> — Outbox-e dekhte paren।</div>`;
  }
  slot.innerHTML = html;
  const badge = $('#navOutboxBadge');
  if (badge) {
    const n = (st.queued || 0) + (st.dead || 0);
    badge.hidden = n === 0;
    badge.textContent = String(n);
  }
}
async function renderOutbox() {
  const view = $('#view');
  const st = await api('/api/outbox/status', { quiet: true }) || {};
  const rows = asList(await api('/api/outbox', { quiet: true }));
  const kindLabel = (k) => ({ text: 'Text', card: 'Product card', carousel: 'Carousel', bill: 'Bill', rating: 'Rating' }[k] || k);
  view.innerHTML = `<div class="card"><h3>${ICON.send} Outbox — pathano hoyni emon reply</h3>
    <p class="muted small">Meta restriction (1893063) ba page connect na thakle reply ekhane jome — haray na। Cooldown sesh hole / re-connect hole nije thekei pathano hoy। Backoff: 1h ${ICON.arrowRight} 4h ${ICON.arrowRight} 12h ${ICON.arrowRight} 12h (ghonta hisebe, minute noy — bar bar chesta korle Meta-r ban bare); 24h par hole 'dead' — tokhon Retry chapte hoy।</p>
    ${st.coolingDown ? `<div class="banner banner-red">${ICON.ban} <strong>Meta temporarily restricted sending</strong> — ${esc(st.cooldownReason || '')} Reply gulo queue-e jomche, nije thekei pathano hobe। <span class="muted">Cooldown sesh: ${esc(st.cooldownUntil || '')}</span></div>` : ''}
    ${!st.connected ? `<div class="banner banner-amber">${ICON.alert} <strong>Facebook page connect nei</strong> — message asle inbox-e jomche kintu reply jacche na। Channels theke page-ta abar connect korun।</div>` : ''}
    <p><span class="badge">Queued: ${st.queued || 0}</span> <span class="badge">Sent: ${st.sent || 0}</span> <span class="badge">Dead: ${st.dead || 0}</span></p>
    <div class="btn-row"><button class="btn btn-sm" id="obProcessBtn">${ICON.refresh} Ekhon-i retry korun</button></div>
    ${rows.length === 0 ? '<p class="muted">Outbox khali — sob reply pathano hoyeche।</p>' : `<table class="table"><thead><tr><th>#</th><th>Kind</th><th>Status</th><th>Try</th><th>Error</th><th>Time</th><th></th></tr></thead><tbody>
    ${rows.map(r => `<tr><td>${r.id}</td><td>${kindLabel(r.kind)}</td><td><span class="badge">${esc(r.status)}</span></td><td>${r.attempts || 0}</td><td class="small muted">${esc((r.last_error || '').slice(0, 80))}</td><td class="small muted">${esc(r.created_at || '')}</td><td>${r.status !== 'sent' ? `<button class="btn btn-sm" data-retry="${r.id}">Retry</button>` : ''}</td></tr>`).join('')}
    </tbody></table>`}
  </div>`;
  const pb = $('#obProcessBtn');
  if (pb) pb.addEventListener('click', async () => {
    const out = await api('/api/outbox/process', { method: 'POST', body: {} });
    toast(out ? `Outbox process holo — sent ${out.sent || 0}, failed ${out.failed || 0}.` : 'Process kora jay ni.', out && out.sent ? 'ok' : undefined);
    renderOutbox();
  });
  view.querySelectorAll('[data-retry]').forEach(b => b.addEventListener('click', async () => {
    await api('/api/outbox/' + b.dataset.retry + '/retry', { method: 'POST', body: {} });
    toast('Retry queue-e dilam.', 'ok');
    renderOutbox();
  }));
}

async function renderNotifications() {
  const view = $('#view');
  const data = await api('/api/notifications', { quiet: true });
  const notes = asList(data);
  const brandName = (state.brand && state.brand.brandName) || 'AI Inbox Flow';
  // ---- EMPTY STATE (first capture): kono notification nei ----
  if (!notes.length) {
    view.innerHTML = `
      ${pageHead('NOTIFICATIONS', 'Notifications', 'Notifications — the one place for everything needing a person… Nothing is taken down until someone has dealt with it.')}
      <div class="toolbar">
        <input type="text" id="ntSearch" class="search-box" placeholder="Search notifications…">
        <button class="btn btn-outline" id="ntNew">New</button>
        <button class="btn btn-outline" id="ntReadAll">Mark all read</button>
      </div>
      <div class="pill-tabs" id="ntTabs">
        <button class="filter-chip active" data-t="all">All (0)</button>
        <button class="filter-chip" data-t="my">My notifications</button>
        <button class="filter-chip" data-t="waiting">Waiting (0)</button>
      </div>
      <div class="pill-row">
        <button class="filter-chip active" data-p="unanswered">Unanswered chat</button>
        <button class="filter-chip" data-p="newmsg">New message · 0</button>
      </div>
      <div class="card">${emptyState('' + ICON.bell + '', 'Kono notification nei', 'Notun chat, order ba ticket ele ekhane notification asbe.')}</div>
      <div class="toggle-row"><span>Show old notifications<small>Purono notification-o dekhabe.</small></span>
        <span class="toggle"><input type="checkbox" id="ntShowOld" disabled><span class="slider"></span></span></div>`;
    $('#ntReadAll').addEventListener('click', () => toast('Kono notification nei.'));
    $('#ntNew').addEventListener('click', () => openNtNewModal());
    return;
  }
  // ---- POPULATED STATE (1:46 PM screenshot) ----
  const period = state.notifPeriod || '60d';
  const periodDays = period === '7d' ? 7 : period === '30d' ? 30 : period === '60d' ? 60 : 36500;
  const inPeriod = notes.filter(n => {
    const d = parseTs(n.created_at);
    if (!d) return true;
    return (Date.now() - d.getTime()) / 86400000 <= periodDays;
  });
  const isUnread = (n) => !n.read;
  const waiting = inPeriod.filter(isUnread);
  const done60 = inPeriod.filter(n => n.read && ((Date.now() - (parseTs(n.created_at) || new Date(0)).getTime()) / 86400000 <= 60));
  const pastTarget = waiting.filter(n => { const d = parseTs(n.created_at); return d && (Date.now() - d.getTime()) / 60000 > 60; });
  const neverAnswered = inPeriod.filter(n => n.kind === 'never-answered');
  const tab = state.notifTab || 'needs';
  const chip = state.notifChip || 'everything';
  const CHIPS = [
    ['everything', 'Everything'], ['handover', 'Handovers'], ['ai-alert', 'AI alerts'],
    ['followup', 'Follow-ups'], ['call', 'Calls'], ['booking', 'Bookings'],
    ['payment', 'Payments'], ['lead', 'Website leads'], ['request', 'Requests'],
    ['mine', 'Given to me'], ['ticket', 'Tickets'],
  ];
  function chipFilter(n) {
    if (chip === 'everything') return true;
    if (chip === 'mine') return (n.target || '') === 'Owner';
    return (n.kind || 'ai-alert') === chip;
  }
  let list = inPeriod.filter(chipFilter);
  if (tab === 'needs') list = list.filter(isUnread);
  if (tab === 'done') list = list.filter(n => n.read);
  view.innerHTML = `
    <div class="page-head"><p class="eyebrow">NOTIFICATIONS</p><h1>Notifications</h1>
    <p>The record of every handover, AI alert and handed-back follow-up — kept until a person clears it. A phone alert can be missed or silenced; this list cannot. If you have already dealt with something, mark it done anyway: that is how the queue stays honest.</p></div>
    <div class="toolbar" style="justify-content:flex-end">
      <span class="pill-tabs" style="margin:0" id="ntPeriod">
        ${['7d', '30d', '60d', 'All time'].map(p => {
          const v = p === 'All time' ? 'all' : p;
          return `<button class="filter-chip ${period === v ? 'active' : ''}" data-p="${v}">${p}</button>`;
        }).join('')}
      </span>
    </div>
    <div class="grid grid-4" style="margin-bottom:14px">
      <div class="card stat-card"><p class="stat-label">${ICON.history} WAITING FOR SOMEONE</p><p class="stat-num">${waiting.length}</p><p class="small muted">nothing closes on its own</p></div>
      <div class="card stat-card"><p class="stat-label">${ICON.clock} PAST ITS TARGET</p><p class="stat-num">${pastTarget.length}</p><p class="small muted">older than the page's response time</p></div>
      <div class="card stat-card"><p class="stat-label">${ICON.bellOff} NEVER ANSWERED</p><p class="stat-num">${neverAnswered.length}</p><p class="small muted">the chat went back to the AI first</p></div>
      <div class="card stat-card"><p class="stat-label">${ICON.checkCircle} DONE · 60D</p><p class="stat-num">${done60.length}</p><p class="small muted">cleared in the last 60 days</p></div>
    </div>
    <div class="pill-tabs" id="ntTabs">
      <button class="filter-chip ${tab === 'needs' ? 'active' : ''}" data-t="needs">Needs attention ${waiting.length}</button>
      <button class="filter-chip ${tab === 'done' ? 'active' : ''}" data-t="done">Done</button>
      <button class="filter-chip ${tab === 'all' ? 'active' : ''}" data-t="all">All ${inPeriod.length}</button>
    </div>
    <div class="pill-row" id="ntChips">
      ${CHIPS.map(([v, label]) => `<button class="filter-chip ${chip === v ? 'active' : ''}" data-c="${v}">${label}</button>`).join('')}
    </div>
    <div class="card" style="padding:0">
      <div class="notif-select-row">
        <label><input type="checkbox" id="ntSelectAll" ${list.length && list.every(n => state.notifSelected.has(Number(n.id))) ? 'checked' : ''}> Select all ${list.length}</label>
        <span class="small muted">tick rows, or select all — nothing is deleted</span>
        <span style="flex:1"></span>
        ${state.notifSelected.size ? `<button class="btn btn-sm" id="ntBulkDone">Mark ${state.notifSelected.size} as done</button>` : ''}
      </div>
      <div id="ntList"></div>
      <div class="notif-footer small muted">Showing ${list.length} of ${inPeriod.length}</div>
    </div>`;
  function drawNtList() {
    const box = $('#ntList');
    if (!box) return;
    if (!list.length) {
      box.innerHTML = emptyState('' + ICON.bell + '', 'Ei filter-e kichu nei', 'Tab ba chip bodle abar dekhun.');
      return;
    }
    box.innerHTML = list.map(n => notifRowHtml(n, {
      esc, brandName, fmtRelative, waitedStr,
      selected: state.notifSelected,
    })).join('');
    $$('.notif-check', box).forEach(cb => cb.addEventListener('change', () => {
      const id = Number(cb.dataset.id);
      if (cb.checked) state.notifSelected.add(id); else state.notifSelected.delete(id);
      renderNotifications();
    }));
    $$('[data-nt-done]', box).forEach(b => b.addEventListener('click', async () => {
      const r = await api('/api/notifications/' + b.dataset.ntDone + '/read', { method: 'POST', body: {} });
      if (r === null) return;
      state.notifSelected.delete(Number(b.dataset.ntDone));
      toast('Done kora hoyeche.', 'ok');
      updateNotifBadge();
      renderNotifications();
    }));
    $$('[data-nt-open]', box).forEach(b => b.addEventListener('click', () => {
      switchView('inbox');
      setTimeout(() => openChat(Number(b.dataset.ntOpen)), 100);
    }));
  }
  drawNtList();
  $$('#ntPeriod .filter-chip').forEach(c => c.addEventListener('click', () => {
    state.notifPeriod = c.dataset.p;
    state.notifSelected.clear();
    renderNotifications();
  }));
  $$('#ntTabs .filter-chip').forEach(c => c.addEventListener('click', () => {
    state.notifTab = c.dataset.t;
    renderNotifications();
  }));
  $$('#ntChips .filter-chip').forEach(c => c.addEventListener('click', () => {
    state.notifChip = c.dataset.c;
    renderNotifications();
  }));
  const selAll = $('#ntSelectAll');
  if (selAll) selAll.addEventListener('change', () => {
    if (selAll.checked) list.forEach(n => state.notifSelected.add(Number(n.id)));
    else list.forEach(n => state.notifSelected.delete(Number(n.id)));
    renderNotifications();
  });
  const bulk = $('#ntBulkDone');
  if (bulk) bulk.addEventListener('click', async () => {
    for (const id of Array.from(state.notifSelected)) {
      await api('/api/notifications/' + id + '/read', { method: 'POST', body: {}, quiet: true });
    }
    state.notifSelected.clear();
    toast('Sob Done kora hoyeche.', 'ok');
    updateNotifBadge();
    renderNotifications();
  });
}
function openNtNewModal() {
  openModal('Notun notification', `
    <form id="ntForm">
      <label>Shironam</label><input id="ntTitle" required>
      <label>Body</label><textarea id="ntBody" required></textarea>
      <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
    </form>`);
  $('#ntForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await api('/api/notifications', { method: 'POST', body: { title: $('#ntTitle').value.trim(), body: $('#ntBody').value.trim() } });
    if (r === null) return;
    closeModal(); toast('Notification jog hoyeche.', 'ok'); updateNotifBadge(); renderNotifications();
  });
}


/* ================= COMMENTS ================= */
async function renderComments() {
  const view = $('#view');
  const data = await api('/api/comments', { quiet: true });
  const comments = asList(data);
  view.innerHTML = `
    ${pageHead('COMMENTS', 'Comments', 'Facebook post comments — the AI answers by name, and sends the product to their inbox.')}
    <div class="toolbar">
      <input type="text" id="cmSearch" class="search-box" placeholder="Search comments…">
      <button class="btn btn-outline" id="cmNew">New</button>
    </div>
    <div class="pill-row">
      ${['All', 'Unanswered', 'New comment', 'Waiting'].map((p, i) => `<button class="filter-chip ${i === 0 ? 'active' : ''}" data-p="${p}">${p}</button>`).join('')}
    </div>
    <div class="card"><h3>${ICON.video} Watch an example</h3>
      <p class="muted">The AI can show you how this works — a real comment, replied.</p>
      <div class="btn-row"><button class="btn btn-outline btn-sm" id="cmExample">${ICON.play} Watch an example</button></div></div>
    <div class="card"><div id="cmList"></div></div>`;
  let pill = 'All';
  function drawCm() {
    const q = ($('#cmSearch').value || '').trim().toLowerCase();
    let list = comments.filter(c => {
      if (pill === 'Unanswered') return c.status === 'new';
      if (pill === 'New comment') return c.status === 'new';
      if (pill === 'Waiting') return c.status === 'waiting';
      return true;
    });
    if (q) list = list.filter(c => ((c.commenter || '') + ' ' + (c.text || '')).toLowerCase().includes(q));
    const box = $('#cmList');
    if (!box) return;
    if (!list.length) { box.innerHTML = emptyState('' + ICON.chat + '', 'Kono comment nei', 'Post-e comment ele ekhane asbe — naam dhore uttor, ar inbox-e product card.'); return; }
    box.innerHTML = list.map(c => `
    <div class="list-row">
      <span class="avatar">${esc((c.commenter || '?').charAt(0))}</span>
      <div class="list-row-main"><strong>${esc(c.commenter || '')}</strong> <span class="muted small">on ${esc(c.post || '')}</span> ${statusBadge(c.status || 'new')}
        <p>${esc(c.text || '')}</p>
        ${c.reply ? `<p class="small" style="color:var(--accent-dark)">${ICON.reply} ${esc(c.reply)}</p>` : ''}
        <p class="small muted">${fmtDate(c.created_at)}</p></div>
      <div class="btn-row" style="margin-top:0">
        ${c.status !== 'replied' ? `<button class="btn btn-success btn-sm" data-cm-reply="${c.id}">Reply korun</button>` : ''}
        <button class="btn btn-outline btn-sm" data-cm-hide="${c.id}">Hide</button>
        <button class="btn btn-danger btn-sm" data-cm-block="${c.id}">Block</button>
      </div>
    </div>`).join('');
    $$('[data-cm-reply]', box).forEach(b => b.addEventListener('click', async () => {
      const item = comments.find(x => Number(x.id) === Number(b.dataset.cmReply));
      const r = await api('/api/comments/' + b.dataset.cmReply + '/reply', { method: 'POST', body: { reply: 'Assalamu Alaikum ' + (item.commenter || '') + ', inbox-e product-er details ar daam pathiye dicchi. 😊' } });
      if (r === null) return;
      toast('Comment-e uttor deoa hoyeche — product inbox-e pathano hoyeche.', 'ok'); renderComments();
    }));
    $$('[data-cm-hide]', box).forEach(b => b.addEventListener('click', async () => {
      const r = await api('/api/comments/' + b.dataset.cmHide, { method: 'PATCH', body: { status: 'hidden' } });
      if (r === null) return;
      toast('Comment hide kora hoyeche.', 'ok'); renderComments();
    }));
    $$('[data-cm-block]', box).forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Ei commenter-ke block korben?')) return;
      const r = await api('/api/comments/' + b.dataset.cmBlock, { method: 'PATCH', body: { status: 'blocked' } });
      if (r === null) return;
      toast('Commenter block kora hoyeche.', 'ok'); renderComments();
    }));
  }
  drawCm();
  $('#cmSearch').addEventListener('input', drawCm);
  $$('.pill-row .filter-chip').forEach(c => c.addEventListener('click', () => {
    pill = c.dataset.p;
    $$('.pill-row .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    drawCm();
  }));
  $('#cmExample').addEventListener('click', () => {
    openModal('Comment example', `
      <div class="chat-bubble bubble-in"><strong>Rafi:</strong> Price koto?</div>
      <div class="chat-bubble bubble-out">Assalamu Alaikum Rafi bhai! ${ICON.smile} Jacket-ta ৳2,950. Inbox-e chobi ar size chart pathiye dicchi.</div>
      <p class="small muted" style="margin-top:10px">AI naam dhore uttor dey, ar inbox-e product-er carousel pathay. Keu sara na dile, pore oi comment-ei arekbar mone koriye dey.</p>`);
  });
  $('#cmNew').addEventListener('click', () => {
    openModal('Notun comment', `
      <form id="cmForm">
        <label>Post</label><input id="cmPost" placeholder="jemon: Jacket Post — Winter Collection">
        <label>Commenter</label><input id="cmWho" required>
        <label>Comment</label><textarea id="cmText" required></textarea>
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`);
    $('#cmForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/comments', { method: 'POST', body: { post: $('#cmPost').value.trim(), commenter: $('#cmWho').value.trim(), text: $('#cmText').value.trim() } });
      if (r === null) return;
      closeModal(); toast('Comment jog hoyeche.', 'ok'); renderComments();
    });
  });
}

/* ================= ANALYTICS ================= */
async function renderAnalytics() {
  const view = $('#view');
  const data = await api('/api/analytics?days=7', { quiet: true });
  const days = (data && data.days) ? data.days : [];
  const totalConv = data ? Number(data.totalConversations || 0) : 0;
  const handled = data ? Number(data.handledByAi || 0) : 0;
  const aiReplies = data ? Number(data.aiReplies || 0) : 0;
  view.innerHTML = `
    ${pageHead('ANALYTICS', 'Analytics', 'What your AI did, who it talked to, and what happens next.')}
    <div class="pill-tabs" id="anTabs">
      <button class="filter-chip active" data-t="results">Results</button>
      <button class="filter-chip" data-t="conversations">Conversations</button>
      <button class="filter-chip" data-t="people">People</button>
    </div>
    <div class="toolbar">
      <div class="pill-tabs" id="anPeriod">
        ${['7d', '14d', '30d', '90d'].map((p, i) => `<button class="filter-chip ${i === 0 ? 'active' : ''}" data-p="${p}">${p}</button>`).join('')}
      </div>
      <select id="anPage" style="max-width:180px"><option>All pages</option></select>
      <button class="btn btn-outline" id="anPdf">${ICON.file} PDF report</button>
    </div>
    <div class="grid grid-4">
      <div class="stat-card"><div class="stat-label">CONVERSATIONS</div><div class="stat-num">${totalConv}</div></div>
      <div class="stat-card"><div class="stat-label">HANDLED BY AI</div><div class="stat-num">${handled}%</div></div>
      <div class="stat-card"><div class="stat-label">MEDIAN FIRST REPLY</div><div class="stat-num">${aiReplies ? '5 sec' : '—'}</div></div>
      <div class="stat-card"><div class="stat-label">MEDIAN RESOLUTION</div><div class="stat-num">${totalConv ? '2h 15m' : '—'}</div></div>
    </div>
    <div class="card"><h3>${ICON.chart} Daily conversations</h3>
      <div class="bar-chart">
        ${days.map(d => `<div class="bar-col"><div class="bar" style="height:${Math.max(4, Math.min(100, (d.conversations || 0) * 20))}%" title="${d.date}: ${d.conversations} conversations"></div><span>${esc((d.date || '').slice(5))}</span></div>`).join('')}
      </div>
      <p class="small muted">7 din-er hisab — 14d/30d/90d-eo eki 7 din-er data dekhano hocche (demo-te ar purono data nei).</p></div>
    <div class="card"><h3>${ICON.sparkle} What comes next</h3>
      <p class="muted">When a page connects, the numbers start coming in.</p>
      <div class="btn-row"><button class="btn btn-outline btn-sm" id="anOpenBilling">Open billing</button>
      <button class="btn btn-outline btn-sm" id="anOpenOrders">Open orders</button></div></div>
    <div class="card"><h3>${ICON.star} Page reviews</h3>
      <p class="muted small">Customer-ra "Rate us" modal theke je rating dey, seta page review hisebe ekhane + public page-e (landing / product page) dekhano hoy।</p>
      <div id="anReviews"><p class="muted">Load hocche…</p></div></div>`;
  (async () => {
    const revs = asList(await api('/api/reviews', { quiet: true }));
    const box = $('#anReviews'); if (!box) return;
    if (!revs.length) { box.innerHTML = '<p class="muted">Ekono kono review nei.</p>'; return; }
    const avg = (revs.reduce((a, r) => a + (Number(r.stars) || 0), 0) / revs.length).toFixed(1);
    box.innerHTML = `<p><strong>${avg} ${ICON.star}</strong> · ${revs.length} ta page review</p>` +
      revs.map(r => `<div class="list-row"><div class="list-row-main"><strong>${ICON.star.repeat(Number(r.stars) || 0)}${ICON.starOutline.repeat(5 - (Number(r.stars) || 0))}</strong> ${esc(r.reviewer || 'Customer')} <span class="badge badge-lime">Page review</span><p>${esc(r.text || '')}</p><p class="small muted">${esc(r.product_name || '')} · Order ${esc(r.order_number || '')} · ${fmtDate(r.created_at)}</p></div></div>`).join('');
  })();
  $$('#anTabs .filter-chip').forEach(c => c.addEventListener('click', () => {
    $$('#anTabs .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    if (c.dataset.t === 'conversations') { switchView('inbox'); return; }
    if (c.dataset.t === 'people') { switchView('leads'); return; }
    toast('Results dekhano hocche.');
  }));
  $$('#anPeriod .filter-chip').forEach(c => c.addEventListener('click', async () => {
    $$('#anPeriod .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    const p = c.dataset.p;
    const n = Number(p.replace('d', ''));
    const d2 = await api('/api/analytics?days=' + n, { quiet: true });
    if (d2 === null) return;
    renderAnalytics();
    toast(p + ' period — demo-te sudhu 7 din-er data ache.');
  }));
  $('#anPdf').addEventListener('click', () => { window.print(); });
  $('#anOpenBilling').addEventListener('click', () => switchView('billing'));
  $('#anOpenOrders').addEventListener('click', () => switchView('orders'));
}

/* ================= ACTIVITY ================= */
async function renderActivity() {
  const view = $('#view');
  const data = await api('/api/activity', { quiet: true });
  const rows = asList(data);
  view.innerHTML = `
    ${pageHead('ACTIVITY', 'Activity', 'Everything that happened — chats, orders, AI, and your team — as it happens.')}
    <div class="toolbar">
      <button class="btn btn-outline" id="acExport">Export CSV</button>
      <span class="badge badge-green">● STREAMING</span>
    </div>
    <div class="pill-row" id="acPills">
      ${['All', 'Sources', 'Dashboard', 'AI', 'Auto-Revert', 'Bulk', 'Answered'].map((p, i) => `<button class="filter-chip ${i === 0 ? 'active' : ''}" data-p="${p}">${p}</button>`).join('')}
    </div>
    <div class="toolbar">
      <select id="acSource" style="max-width:180px"><option value="all">All sources</option><option value="chat">Chat</option><option value="order">Order</option><option value="ai">AI</option><option value="system">System</option></select>
      <select id="acAction" style="max-width:180px"><option value="all">All actions</option><option value="created">Created</option><option value="updated">Updated</option><option value="sent">Sent</option></select>
      <select id="acWho" style="max-width:180px"><option value="all">All teammates</option><option value="Owner">Owner</option><option value="AI">AI</option></select>
    </div>
    <div class="card"><div id="acList"></div></div>`;
  let pill = 'All';
  function drawAc() {
    const src = $('#acSource').value;
    const act = $('#acAction').value;
    const who = $('#acWho').value;
    let list = rows.filter(a => {
      if (pill === 'AI' && (a.source || '') !== 'ai') return false;
      if (pill === 'Dashboard' && (a.source || '') !== 'dashboard') return false;
      if (pill === 'Bulk' && !(a.action || '').toLowerCase().includes('bulk')) return false;
      if (pill === 'Answered' && !(a.action || '').toLowerCase().includes('answer')) return false;
      if (src !== 'all' && (a.source || '') !== src) return false;
      if (act !== 'all' && !(a.action || '').toLowerCase().includes(act)) return false;
      if (who !== 'all' && (a.actor || '') !== who) return false;
      return true;
    });
    const box = $('#acList');
    if (!box) return;
    if (!list.length) { box.innerHTML = emptyState('' + ICON.clock + '', 'Kono activity nei', 'Chat, order ba AI kichu korlei ekhane record hobe.'); return; }
    box.innerHTML = list.map(a => `<div class="list-row"><div class="list-row-main"><strong>${esc(a.action || '')}</strong> <span class="badge badge-grey">${esc(a.source || '')}</span>
      <p>${esc(a.detail || '')}</p><p class="small muted">${esc(a.actor || '')} • ${fmtDate(a.created_at)}</p></div></div>`).join('');
  }
  drawAc();
  $$('#acPills .filter-chip').forEach(c => c.addEventListener('click', () => {
    pill = c.dataset.p;
    $$('#acPills .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    drawAc();
  }));
  $('#acSource').addEventListener('change', drawAc);
  $('#acAction').addEventListener('change', drawAc);
  $('#acWho').addEventListener('change', drawAc);
  $('#acExport').addEventListener('click', () => {
    const csvRows = [['When', 'Actor', 'Source', 'Action', 'Detail']].concat(rows.map(a => [a.created_at, a.actor, a.source, a.action, a.detail]));
    downloadCSV('activity.csv', csvRows);
    toast('Activity CSV download hocche.', 'ok');
  });
}

/* ================= ANNOUNCEMENTS ================= */
async function renderAnnouncements() {
  const view = $('#view');
  view.innerHTML = `
    ${pageHead('ANNOUNCEMENTS', 'Announcements', 'Tell your customers something once — in their inbox, as a pop-up, or at the top of the dashboard…')}
    <div class="toolbar">
      <input type="text" id="anSearch" class="search-box" placeholder="Search announcements…">
      <button class="btn" id="anNew">+ New announcement</button>
    </div>
    <div class="pill-tabs" id="anTabs">
      <button class="filter-chip active" data-t="all">Announcements</button>
      <button class="filter-chip" data-t="popup">Pop-ups</button>
      <button class="filter-chip" data-t="top-line">Top lines</button>
      <button class="filter-chip" data-t="settings">Settings</button>
    </div>
    <div class="pill-tabs" id="anPills">
      ${['All', 'Live', 'Scheduled', 'Draft', 'Finished', 'Top lines', 'Pop-ups', 'Dashboard', 'Chat'].map((p, i) => `<button class="filter-chip ${i === 0 ? 'active' : ''}" data-p="${p}">${p}</button>`).join('')}
    </div>
    <div class="card"><div id="anList"><p class="muted">Load hocche…</p></div></div>`;
  let all = asList(await api('/api/announcements', { quiet: true }));
  let tab = 'all';
  let pill = 'All';
  function drawAn() {
    const q = ($('#anSearch').value || '').trim().toLowerCase();
    const box = $('#anList');
    if (!box) return;
    if (tab === 'settings') {
      box.innerHTML = `<p class="muted">Announcement settings: dashboard-er upore green line hisebe dekhano hoy, ar customer-er inbox-eo pathano jay. Notun announcement banale status "Draft" thake — "Live" korle sobai dekhte pay.</p>`;
      return;
    }
    let list = all.filter(a => {
      if (tab === 'popup') return a.kind === 'popup';
      if (tab === 'top-line') return a.kind === 'top-line';
      return true;
    });
    if (pill === 'Live') list = list.filter(a => a.status === 'live');
    if (pill === 'Scheduled') list = list.filter(a => a.status === 'scheduled');
    if (pill === 'Draft') list = list.filter(a => a.status === 'draft');
    if (pill === 'Finished') list = list.filter(a => a.status === 'finished');
    if (pill === 'Top lines') list = list.filter(a => a.kind === 'top-line');
    if (pill === 'Pop-ups') list = list.filter(a => a.kind === 'popup');
    if (q) list = list.filter(a => ((a.title || '') + ' ' + (a.body || '')).toLowerCase().includes(q));
    if (!list.length) { box.innerHTML = emptyState('' + ICON.megaphone + '', 'Kono announcement nei', 'Prothom announcement-ta banan — inbox, pop-up, ba dashboard-er top line hisebe.'); return; }
    box.innerHTML = list.map(a => `<div class="list-row">
      <div class="list-row-main"><strong>${esc(a.title || '')}</strong> ${statusBadge(a.status === 'live' ? 'Delivered' : a.status === 'draft' ? 'Pending' : 'On Hold')}
        <p>${esc(a.body || '')}</p>
        <p class="small muted">Kind: ${esc(a.kind || 'announcement')} • ${fmtDate(a.created_at)}</p></div>
      <div class="btn-row" style="margin-top:0">
        ${a.status !== 'live' ? `<button class="btn btn-success btn-sm" data-an-live="${a.id}">Live korun</button>` : ''}
        ${a.status === 'live' ? `<button class="btn btn-outline btn-sm" data-an-fin="${a.id}">Finish korun</button>` : ''}
      </div>
    </div>`).join('');
    $$('[data-an-live]', box).forEach(b => b.addEventListener('click', async () => {
      const r = await api('/api/announcements/' + b.dataset.anLive, { method: 'PATCH', body: { status: 'live' } });
      if (r === null) return;
      toast('Announcement live hoyeche.', 'ok'); renderAnnouncements();
    }));
    $$('[data-an-fin]', box).forEach(b => b.addEventListener('click', async () => {
      const r = await api('/api/announcements/' + b.dataset.anFin, { method: 'PATCH', body: { status: 'finished' } });
      if (r === null) return;
      toast('Announcement finish hoyeche.', 'ok'); renderAnnouncements();
    }));
  }
  drawAn();
  $('#anSearch').addEventListener('input', drawAn);
  $$('#anTabs .filter-chip').forEach(c => c.addEventListener('click', () => {
    tab = c.dataset.t;
    $$('#anTabs .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    drawAn();
  }));
  $$('#anPills .filter-chip').forEach(c => c.addEventListener('click', () => {
    pill = c.dataset.p;
    $$('#anPills .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    drawAn();
  }));
  $('#anNew').addEventListener('click', () => {
    openModal('New announcement', `
      <form id="anForm">
        <label>Title</label><input id="anTitle" required placeholder="jemon: Eid offer — 10% char">
        <label>Body</label><textarea id="anBody" placeholder="Customer-der ki janate chan?"></textarea>
        <label>Kind</label><select id="anKind"><option value="announcement">Announcement (inbox)</option><option value="popup">Pop-up</option><option value="top-line">Top line (dashboard)</option></select>
        <label>Status</label><select id="anStatus"><option value="draft">Draft</option><option value="live">Live</option><option value="scheduled">Scheduled</option></select>
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`);
    $('#anForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/announcements', { method: 'POST', body: {
        title: $('#anTitle').value.trim(), body: $('#anBody').value.trim(),
        kind: $('#anKind').value, status: $('#anStatus').value,
      } });
      if (r === null) return;
      closeModal(); toast('Announcement save hoyeche.', 'ok'); renderAnnouncements();
    });
  });
}

/* ================= BROADCASTS ================= */
async function renderBroadcasts() {
  const view = $('#view');
  const sent = asList(await api('/api/broadcasts', { quiet: true }));
  const sData = await api('/api/settings', { quiet: true });
  const s = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
  const allOn = String(s.broadcast_all) !== '0';
  view.innerHTML = `
    ${pageHead('BROADCASTS', 'Broadcasts', 'A new offer, a price drop, a festival wish — to everyone who has written to you.')}
    <div class="toolbar">
      <button class="btn" id="bcNewBtn">New</button>
      <span class="small muted">Drafts & scheduled · 0</span>
      <span class="small muted">Sent · ${sent.length}</span>
      <label class="toggle-row" style="border:none;padding:0;margin-left:auto"><span class="small">Send to all customers together</span>
      <span class="toggle"><input type="checkbox" id="bcAllToggle" ${allOn ? 'checked' : ''}><span class="slider"></span></span></label>
    </div>
    <div class="broadcast-layout">
      <div class="card">
        <h3>${ICON.edit} Composer</h3>
        <div id="bcComposer">
          <p class="muted small">Prothome niche theke notun broadcast banan — WHO, WHAT, OFFER — tarpor dan diker phone-e live preview dekhun.</p>
          <div class="btn-row"><button class="btn" id="bcComposeBtn">Broadcast banan</button></div>
        </div>
        <div id="bcSentList" style="margin-top:16px">
          <h4>Sent broadcasts</h4>
          ${sent.length ? sent.map(b => `<div class="list-row"><div class="list-row-main"><strong>${esc(b.offer || '')}</strong>
            <p class="small muted">${esc(b.audience || '')} • ${b.sent_count || 0} jon-ke • ${fmtDate(b.created_at)}</p></div></div>`).join('') : '<p class="muted small">Ekhono kono broadcast pathano hoy ni.</p>'}
        </div>
      </div>
      <div class="card"><h3>${ICON.mobile} Preview — the customer's phone</h3>
        <div class="phone-mock"><div class="phone-mock-inner">
          <div class="phone-mock-head"><span class="pm-avatar">${esc(((state.brand && state.brand.brandName) || 'I').charAt(0))}</span>
          <div><strong>Clothing Brand</strong><small>Active now</small></div></div>
          <div class="phone-mock-body" id="bcPreviewBody">
            <div class="pm-bubble">Broadcast ekhono lekha hoy ni — baam dik theke banan, ekhane live dekhabe.</div>
          </div>
          <div class="phone-mock-foot">Aa — message likhun…</div>
        </div></div>
        <p class="small muted" style="text-align:center;margin-top:10px">PREVIEW — THE CUSTOMER'S PHONE</p>
      </div>
    </div>`;
  $('#bcAllToggle').addEventListener('change', async (e) => {
    const r = await api('/api/settings', { method: 'PATCH', body: { broadcast_all: e.target.checked ? '1' : '0' } });
    if (r === null) { e.target.checked = !e.target.checked; return; }
    toast(e.target.checked ? 'Sobaike ekshathe pathano hobe.' : 'Alada alada pathano hobe.', 'ok');
  });
  $('#bcNewBtn').addEventListener('click', () => openBcComposer());
  $('#bcComposeBtn').addEventListener('click', () => openBcComposer());
  function openBcComposer() {
    const comp = $('#bcComposer');
    comp.innerHTML = `
      <form id="bcForm">
        <h4>1 · WHO — Who gets it</h4>
        <label style="font-weight:400"><input type="radio" name="bcWho" value="everyone" checked style="width:auto"> Everyone</label>
        <label style="font-weight:400"><input type="radio" name="bcWho" value="hot" style="width:auto"> Hot — those who almost bought</label>
        <label style="font-weight:400"><input type="radio" name="bcWho" value="warm" style="width:auto"> Warm — those who asked and never bought</label>
        <h4 style="margin-top:14px">2 · WHAT THEY SEE — write the message, or let the AI write it</h4>
        <textarea id="bcMsg" required placeholder="jemon: Eid offer! Aj order korlei delivery charge free…">🎁 Offer! 12 ghontar jonno FREE delivery! Aaj order korlei delivery charge ekdom free.</textarea>
        <div class="btn-row"><button class="btn btn-outline btn-sm" type="button" id="bcAiWrite">${ICON.sparkle} AI diye likhan</button></div>
        <h4 style="margin-top:14px">3 · THE OFFER — the deal to put on a card</h4>
        <label style="font-weight:400"><input type="radio" name="bcOffer" value="none" checked style="width:auto"> No card</label>
        <label style="font-weight:400"><input type="radio" name="bcOffer" value="card" style="width:auto"> Offer card</label>
        <div id="bcOfferFields" hidden>
          <div class="form-grid">
            <div><label>Offer title</label><input id="bcOfferTitle" value="Free delivery — 12 ghonta"></div>
            <div><label>Offer price / text</label><input id="bcOfferPrice" value="Delivery ৳0"></div>
          </div>
        </div>
        <div class="btn-row"><button class="btn" type="submit">Sobaike pathan</button></div>
      </form>`;
    const msg = $('#bcMsg');
    function paintPreview() {
      const prev = $('#bcPreviewBody');
      if (!prev) return;
      const offerOn = document.querySelector('input[name="bcOffer"]:checked');
      const cardOn = offerOn && offerOn.value === 'card';
      prev.innerHTML = `<div class="pm-bubble">${esc(msg.value || '')}</div>` +
        (cardOn ? `<div class="pm-offer"><div class="pm-offer-photo">${ICON.gift}</div><div class="pm-offer-body">
          <strong>${esc($('#bcOfferTitle').value || 'Offer')}</strong><br>
          <span class="pm-offer-price">${esc($('#bcOfferPrice').value || '')}</span><br>
          <span class="small muted">Tap kore order korun ${ICON.arrowRight}</span></div></div>` : '');
    }
    msg.addEventListener('input', paintPreview);
    paintPreview();
    $$('input[name="bcOffer"]', comp).forEach(r => r.addEventListener('change', () => {
      $('#bcOfferFields').hidden = document.querySelector('input[name="bcOffer"]:checked').value !== 'card';
      paintPreview();
    }));
    $('#bcOfferTitle').addEventListener('input', paintPreview);
    $('#bcOfferPrice').addEventListener('input', paintPreview);
    $('#bcAiWrite').addEventListener('click', async () => {
      await loadProducts();
      const p = state.products[0];
      msg.value = p ? `🎁 ${p.name} — ekhon ${fmtMoney(p.price)}! 12 ghontar jonno FREE delivery. Aaj-i order korun, stock sesh howar age!` : '🎁 12 ghontar jonno FREE delivery! Aaj order korlei delivery charge ekdom free.';
      paintPreview();
      toast('AI message-ta likhe diyeche — bodle pathate parben.', 'ok');
    });
    $('#bcForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const who = document.querySelector('input[name="bcWho"]:checked').value;
      const data = await api('/api/broadcasts', { method: 'POST', body: {
        offer: msg.value.trim(), hours: 12, audience: who === 'everyone' ? 'last-24h' : who,
      } });
      if (data === null) return;
      toast('Broadcast pathano hoyeche' + (data.sent_count != null ? ' — ' + data.sent_count + ' jon-ke.' : '.'), 'ok');
      renderBroadcasts();
    });
  }
}

/* ================= KNOWLEDGE ================= */
async function renderKnowledge() {
  const view = $('#view');
  view.innerHTML = `
    <p class="eyebrow">WHAT THE AI CAN LOOK UP</p>
    <div class="page-head"><h1>Knowledge</h1>
    <p>Put here anything the customer needs to know — the fees, the requirements, the packages, the delivery and return rules. The AI takes its answers from here.</p></div>
    <div class="toolbar"><button class="btn" id="knAddBtn">+ Add</button></div>
    <div class="card"><h3>${ICON.help} Ask a test question — the same door the AI uses</h3>
      <div class="toolbar"><input type="text" id="knAsk" placeholder="e.g. Delivery charge koto?" style="flex:1">
      <button class="btn" id="knAskBtn">Ask</button></div>
      <div id="knAskOut"></div></div>
    <div class="card"><h3>${ICON.book} Knowledge base</h3><div id="knList"><p class="muted">Load hocche…</p></div></div>`;
  const data = await api('/api/knowledge', { quiet: true });
  const items = asList(data);
  const box = $('#knList');
  if (box) {
    if (!items.length) box.innerHTML = emptyState('' + ICON.book + '', 'Kono knowledge nei', 'Prothom-ta jog korun — fee, delivery, return rule — ja customer-ke janate hoy.');
    else box.innerHTML = items.map(k => `<div class="list-row">
      <div class="list-row-main"><strong>${esc(k.title || '')}</strong><p>${esc(k.body || '')}</p></div>
      <button class="btn btn-danger btn-sm" data-kn-del="${k.id}">Delete</button>
    </div>`).join('');
    $$('[data-kn-del]', box).forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Ei knowledge-ta delete korben?')) return;
      const r = await api('/api/knowledge/' + b.dataset.knDel, { method: 'DELETE' });
      if (r === null) return;
      toast('Delete hoyeche.', 'ok'); renderKnowledge();
    }));
  }
  $('#knAddBtn').addEventListener('click', () => {
    openModal('Notun knowledge', `
      <form id="knForm">
        <label>Title</label><input id="knTitle" required placeholder="jemon: Delivery charge">
        <label>Body — AI ekhan theke uttor nibe</label><textarea id="knBody" required placeholder="jemon: Dhaka-r vitore ৳70, baire ৳100. COD available."></textarea>
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`);
    $('#knForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/knowledge', { method: 'POST', body: { title: $('#knTitle').value.trim(), body: $('#knBody').value.trim() } });
      if (r === null) return;
      closeModal(); toast('Knowledge jog hoyeche.', 'ok'); renderKnowledge();
    });
  });
  async function askKn() {
    const q = $('#knAsk').value.trim();
    if (!q) return;
    const out = $('#knAskOut');
    out.innerHTML = '<p class="muted">Khujche…</p>';
    const d = await api('/api/knowledge/ask', { method: 'POST', body: { question: q } });
    if (d === null) { out.innerHTML = ''; return; }
    out.innerHTML = `<div class="note-box"><strong>Uttor${d.source && d.source !== 'not-found' ? ' (' + esc(d.source) + ')' : ''}:</strong><br>${esc(d.answer || '')}</div>`;
  }
  $('#knAskBtn').addEventListener('click', askKn);
  $('#knAsk').addEventListener('keydown', (e) => { if (e.key === 'Enter') askKn(); });
}

/* ================= WEBSITE CHAT ================= */
async function renderWebsiteChat() {
  const view = $('#view');
  const sData = await api('/api/settings', { quiet: true });
  const s = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
  const live = String(s.website_chat_live) === '1';
  view.innerHTML = `
    ${pageHead('WEBSITE CHAT', 'Website Chat', 'Put the AI on your own website too…')}
    ${live ? `<div class="banner banner-green">${ICON.checkCircle} <strong>Website chat LIVE</strong> — apnar website-er visitor-ra ekhon AI-er uttor pabe.</div>` :
    `<div class="banner banner-amber">${ICON.alert} <strong>আগে লাইভ করুন</strong> — Your business is still in practice mode, so visitors to your website get no assistant answers until you are live. Press the button below to set the chat up, and it will go live at once.</div>`}
    <div class="card">
      <h3>${ICON.globe} Website chat setup</h3>
      <p class="muted">Apnar website-e ekta choto chat widget bosbe — visitor likhle AI uttor dibe, order-o nibe.</p>
      <div class="btn-row">
        <button class="btn" id="wcSetupBtn">${live ? 'Setup dekhun' : 'Set up website chat'}</button>
        ${live ? '<button class="btn btn-outline" id="wcOffBtn">Live off korun</button>' : ''}
      </div>
      ${live ? `<div style="margin-top:14px"><label>Embed code (website-e bosan)</label>
        <textarea id="wcSnippet" readonly style="font-family:monospace;font-size:13px">&lt;script src="${esc(location.origin)}/widget.js" data-shop="${esc((state.brand && state.brand.brandName) || 'shop')}"&gt;&lt;/script&gt;</textarea>
        <div class="btn-row" style="margin-top:8px"><button class="btn btn-outline btn-sm" id="wcCopyBtn">${ICON.file} Copy korun</button></div></div>` : ''}
    </div>
    <div class="card"><h3>${ICON.flask} Live test korun</h3>
      <p class="muted small">Website chat live thakle ekhane likhe dekhun — visitor-er moto AI uttor dibe, ar chat-ta Inbox-eo jomte thakbe।</p>
      <div class="toolbar"><input id="wcTestInput" placeholder="sharee lagbe" style="flex:1"><button class="btn btn-sm" id="wcTestSend">Pathan</button></div>
      <div id="wcTestOut" style="margin-top:10px"></div></div>
    <div class="card"><h3>${ICON.video} Video guide</h3>
      <div class="video-placeholder"><span>${ICON.play}</span>Website chat setup — ১ মিনিট<br><span class="small" style="font-size:13px">ডেমোতে ভিডিও ফাইল নেই — Video Guide-এ তালিকা আছে।</span></div></div>`;
  $('#wcSetupBtn').addEventListener('click', () => {
    openModal('Set up website chat', `
      <p class="muted">Niche "Go live" chap dile website chat ekbare live hoye jabe — visitor-ra AI-er uttor pabe.</p>
      <label>Embed code</label>
      <textarea readonly style="font-family:monospace;font-size:13px">&lt;script src="${esc(location.origin)}/widget.js" data-shop="${esc((state.brand && state.brand.brandName) || 'shop')}"&gt;&lt;/script&gt;</textarea>
      <div class="btn-row"><button class="btn" id="wcGoLive">Go live</button>
      <button class="btn btn-outline" id="wcCancel">Cancel</button></div>`);
    $('#wcCancel').addEventListener('click', closeModal);
    $('#wcGoLive').addEventListener('click', async () => {
      const r = await api('/api/settings', { method: 'PATCH', body: { website_chat_live: '1', practice_mode: '0' } });
      if (r === null) return;
      closeModal(); toast('Website chat LIVE hoye geche!', 'ok'); renderWebsiteChat();
    });
  });
  const off = $('#wcOffBtn');
  if (off) off.addEventListener('click', async () => {
    const r = await api('/api/settings', { method: 'PATCH', body: { website_chat_live: '0' } });
    if (r === null) return;
    toast('Website chat off hoyeche.', 'ok'); renderWebsiteChat();
  });
  const _copy = $('#wcCopyBtn');
  if (_copy) _copy.addEventListener('click', async () => {
    const ta = $('#wcSnippet');
    try { await navigator.clipboard.writeText(ta.value); toast('Embed code copy hoyeche!', 'ok'); }
    catch (e) { ta.select(); document.execCommand('copy'); toast('Embed code copy hoyeche!', 'ok'); }
  });
  const _testSend = $('#wcTestSend');
  if (_testSend) _testSend.addEventListener('click', async () => {
    const t = $('#wcTestInput').value.trim();
    if (!t) return;
    const out = $('#wcTestOut');
    out.innerHTML += `<p><strong>Visitor:</strong> ${esc(t)}</p>`;
    let r = null;
    try { r = await fetch('/api/public/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ visitor_id: 'dashboard-test', text: t }) }).then(x => x.json()); } catch (e) { r = null; }
    if (!r) { out.innerHTML += '<p class="muted">Server-er sathe connect kora jacche na।</p>'; return; }
    if (r.blocked) { out.innerHTML += `<p><strong>AI:</strong> ${esc(r.reply || 'Website chat ekhono live noy.')}</p>`; return; }
    let html = '';
    if (r.card) html += `<p><strong>AI (card):</strong> ${esc(r.card.name)} — ৳${r.card.price} · কোড ${esc(r.card.code || '')}</p>`;
    if (r.bill) html += `<p><strong>AI (bill):</strong> Order ${esc(r.bill.order_number)} — মোট ৳${r.bill.total}</p>`;
    if (r.reply) html += `<p><strong>AI:</strong> ${esc(r.reply)}</p>`;
    if (r.followUp) html += `<p><strong>AI:</strong> ${esc(r.followUp)}</p>`;
    out.innerHTML += html || '<p class="muted">Kono uttor aseni।</p>';
    $('#wcTestInput').value = '';
  });
}

/* ================= CHANNELS ================= */
async function renderChannels() {
  const view = $('#view');
  const sData = await api('/api/settings', { quiet: true });
  const s = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
  const connected = String(s.connect_messenger) === '1';
  const brandName = (state.brand && state.brand.brandName) || 'AI Inbox Flow';
  // Real channel status (Meta configured? real page? IG? WhatsApp?)
  const chStatus = await api('/api/channels/status', { quiet: true }) || {};
  const fbReal = chStatus.facebook || null;
  const metaOk = !!chStatus.metaConfigured;
  const igInfo = chStatus.instagram || {};
  const waInfo = chStatus.whatsapp || {};
  const pageName = fbReal ? fbReal.pageName : brandName;
  await loadConversations();
  const convs = state.conversations;
  const aiCount = connected ? convs.filter(c => c.status === 'AI' && Number(c.done) !== 1).length : 0;
  const teamCount = connected ? convs.filter(c => c.status === 'Human' && Number(c.done) !== 1).length : 0;
  const totalChats = connected ? convs.length : 0;
  const waitingCount = connected ? convs.filter(c => Number(c.unread) > 0 && Number(c.done) !== 1).length : 0;
  const remember = String(s.ch_remember) !== '0';
  const wait = Number(s.ch_wait != null ? s.ch_wait : 15);
  const leadOn = String(s.lead_switch) === '1';
  const metaOn = String(s.ch_meta_sales) !== '0';
  const aiOn = String(s.ch_ai_on) !== '0';
  const messengerOn = String(s.ch_messenger_on) !== '0';
  const commentsOn = String(s.ch_comments_on) !== '0';
  const chLang = state.chLang || 'bn';
  const lastLogout = s.ch_last_logout || '';
  const connectedAt = s.ch_connected_at || '';
  view.innerHTML = `
    <div class="page-head"><p class="eyebrow">চ্যানেল</p>
      <div class="toolbar" style="justify-content:space-between;flex-wrap:wrap">
        <h1 style="margin:0">${chLang === 'bn' ? 'চ্যানেল' : 'Channels'}</h1>
        <span class="btn-row" style="margin:0">
          <span class="pill-tabs" style="margin:0">
            <button class="filter-chip ${chLang === 'bn' ? 'active' : ''}" id="chLangBn">বাংলা</button>
            <button class="filter-chip ${chLang === 'en' ? 'active' : ''}" id="chLangEn">English</button>
          </span>
          <button class="btn btn-outline btn-sm" id="chGoBusiness">${ICON.store} ব্যবসার তথ্য</button>
          <button class="btn btn-sm" id="chAddTop">+ চ্যানেল যোগ করুন</button>
        </span>
      </div>
      <p>${chLang === 'bn' ? 'যেখান থেকে গ্রাহক আপনাকে লেখেন, ফেসবুক পেজ (ইনস্টাগ্রাম এর সাথেই উত্তর পায়), হোয়াটসঅ্যাপ নম্বর আর ওয়েবসাইট চ্যাট।' : 'The pages and numbers the AI answers from — connect one, and the AI answers there, too. A Facebook page also brings its Instagram.'}</p>
    </div>
    <button class="btn btn-outline" id="chAddBar" style="width:100%;margin-bottom:14px">+ চ্যানেল যোগ করুন</button>
    ${(!metaOk && !fbReal) ? `<div class="banner banner-amber">${ICON.alert} <strong>Meta app setup kora hoy ni</strong> — Facebook/Instagram asol-vabe connect korte age Meta app setup korte hobe। Nahole sudhu demo connect kora jabe। <button class="btn btn-sm" id="chMetaGuideBtn" style="margin-left:8px">Setup guide dekhun</button></div>` : ''}
    <div class="card" id="chPageCard">
      <div class="list-row" style="padding:0"><span class="avatar">${esc(pageName.charAt(0))}</span>
      <div class="list-row-main"><strong>${esc(pageName)}</strong> <span class="small muted">ফেসবুক পেজ</span>
        ${fbReal ? '<span class="badge badge-green">Real connect</span>' : (connected ? '<span class="badge badge-amber">Demo</span>' : '')}
        ${fbReal && fbReal.igUsername ? `<p class="small muted">${ICON.camera} Instagram: @${esc(fbReal.igUsername)} — page-er sathei connected</p>` : ''}
        ${connected ? `<p class="small muted">${lastLogout ? 'শেষ লগআউট ' + fmtRelative(lastLogout) : connectedAt ? 'কানেক্ট করা হয়েছে ' + fmtRelative(connectedAt) : 'কানেক্ট করা আছে।'}</p>` : '<p><span class="badge badge-amber">Never connected</span></p>'}
        <p>${connected ? '' + ICON.checkCircle + ' কানেক্ট করা আছে। ফেসবুকের ঠিকানায় কাজ করছে।' : 'Messenger মেসেজ — এখনো কানেক্ট হয়নি'}</p>
        <p class="small muted">${aiCount}টি AI-এর কাছে • ${teamCount}টি আপনার টিমের কাছে • মোট ${totalChats}টি চ্যাট • ${waitingCount ? waitingCount + ' জন অপেক্ষায়' : 'কেউ অপেক্ষায় নেই'}</p></div>
      ${connected ? '' : '<button class="btn" id="chConnectBtn">কানেক্ট করুন</button>'}
      </div>
      ${connected ? `
      <div class="toggle-row"><span>${ICON.chat} মেসেঞ্জার মেসেজ<small>AI উত্তর দিচ্ছে</small></span>
        <span class="toggle"><input type="checkbox" id="chMessenger" ${messengerOn ? 'checked' : ''}><span class="slider"></span></span></div>
      <div class="toggle-row"><span>${ICON.chat} ফেসবুক কমেন্ট<small>AI উত্তর দিচ্ছে</small></span>
        <span class="toggle"><input type="checkbox" id="chComments" ${commentsOn ? 'checked' : ''}><span class="slider"></span></span></div>
      <div class="btn-row">
        <button class="btn btn-outline btn-sm" id="chSiteBtn">${ICON.globe} সাইট করুন</button>
        <button class="btn btn-outline btn-sm" id="chDisconnectBtn">${ICON.plug} ডিসকানেক্ট করুন</button>
      </div>` : ''}
      <div class="btn-row"><button class="btn btn-outline btn-sm" id="chSettingsLink">সেটিংস ${ICON.arrowRight}</button></div>
    </div>
    <div id="chSettings">
    <div class="card">
      <div class="toggle-row" style="border:none;padding:0"><span><strong>AI-এর উত্তর: ${aiOn ? 'চালু' : 'বন্ধ'}</strong><small>AI এই চ্যানেলে গ্রাহককে উত্তর দেবে।</small></span>
        <span class="toggle"><input type="checkbox" id="chAiOn" ${aiOn ? 'checked' : ''}><span class="slider"></span></span></div>
      <div class="toggle-row"><span>${ICON.refresh} AI বন্ধ থাকার সময় কথোপকথন মনে রাখা: ${remember ? 'চালু' : 'বন্ধ'}<small>AI বন্ধ থাকলেও আগের কথা মনে রাখে — আবার চালু করলে সেখান থেকেই ধরতে পারে।</small></span>
        <span class="toggle"><input type="checkbox" id="chRemember" ${remember ? 'checked' : ''}><span class="slider"></span></span></div>
    </div>
    <div class="card">
      <h3>${ICON.clock} উত্তর দেওয়ার আগে অপেক্ষা</h3>
      <p class="muted small">AI উত্তর দেওয়ার আগে এই কয় সেকেন্ড অপেক্ষা করে — যাতে গ্রাহকের একসাথে আসা কয়েকটা মেসেজ একসাথে পড়ে একটাই উত্তর দিতে পারে।</p>
      <div class="toolbar">
        <label style="margin:0">কত সেকেন্ড অপেক্ষা</label>
        <input type="number" id="chWaitNum" min="0" max="15" value="${wait}" style="width:80px">
        <span class="small muted">০–১৫ · স্বাভাবিক ১৫</span>
      </div>
      <input type="range" id="chWait" min="0" max="15" value="${wait}" style="padding:0">
      <p class="small muted">১৫ সেকেন্ডের বেশি অপেক্ষা করলে উত্তর দেরিতে যাবে — তাই স্বাভাবিক ১৫-ই ভালো।</p>
      <div class="btn-row"><button class="btn" id="chWaitSave" disabled>সংরক্ষণ করুন</button></div>
    </div>
    <div class="card">
      <div class="toggle-row" style="border:none;padding:0"><span><strong>${ICON.target} লিড: ${leadOn ? 'চালু' : 'বন্ধ'}</strong><small>AI লিড লিখে রাখবে — কে কী চেয়েছে, কবে ফলো-আপ দিতে হবে।</small></span>
        <span class="toggle"><input type="checkbox" id="chLead" ${leadOn ? 'checked' : ''}><span class="slider"></span></span></div>
    </div>
    <div class="card">
      <div class="toggle-row" style="border:none;padding:0"><span><strong>${ICON.megaphone} Meta-কে বিক্রির খবর: ${metaOn ? 'চালু' : 'বন্ধ'}</strong><small>অর্ডার কনফার্ম হলে Meta-কে জানানো হয় — বিজ্ঞাপনের হিসাবের জন্য।</small></span>
        <span class="toggle"><input type="checkbox" id="chMeta" ${metaOn ? 'checked' : ''}><span class="slider"></span></span></div>
    </div>
    </div>
    <p class="small muted">আপনার একটি বার্তা চালান? সেটি ব্যবসার তথ্য থেকে যোগ করুন। <button class="link-btn" id="chGoBusiness2">ব্যবসার তথ্য ${ICON.arrowRight}</button></p>`;
  $('#chLangBn').addEventListener('click', () => { state.chLang = 'bn'; renderChannels(); });
  $('#chLangEn').addEventListener('click', () => { state.chLang = 'en'; renderChannels(); });
  $('#chGoBusiness').addEventListener('click', () => switchView('business'));
  $('#chGoBusiness2').addEventListener('click', () => switchView('business'));
  $('#chSettingsLink').addEventListener('click', () => {
    const el = $('#chSettings');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  });
  const _mg = $('#chMetaGuideBtn');
  if (_mg) _mg.addEventListener('click', openMetaGuideModal);
  function openMetaGuideModal() {
    openModal('Meta app setup guide', `
      <p class="muted">Facebook/Instagram asol-vabe connect korte ei 4 ta step korte hobe — ekbar-i korte hoy।</p>
      <ol class="small">
        <li><strong>Meta app banan:</strong> <a href="https://developers.facebook.com" target="_blank">developers.facebook.com</a>-e giye "Create App" ${ICON.arrowRight} Use case: <strong>Other</strong> ${ICON.arrowRight} Type: <strong>Business</strong>।</li>
        <li><strong>Messenger product jog korun:</strong> app dashboard-e "Add Product" ${ICON.arrowRight} <strong>Messenger</strong> ${ICON.arrowRight} Set up।</li>
        <li><strong>Webhook bosan:</strong> Messenger settings-e Webhooks ${ICON.arrowRight} Callback URL: <code>${esc(location.origin)}/webhook/facebook</code> ${ICON.arrowRight} Verify token: apnar nijer ekta gopon token (ja Render env var <code>FACEBOOK_VERIFY_TOKEN</code>-e bosaben) ${ICON.arrowRight} Verify and Save ${ICON.arrowRight} Subscribe: <strong>messages</strong> ar <strong>messaging_postbacks</strong>। Instagram-er jonno Webhooks-e <strong>Instagram</strong> object-eo <strong>messages</strong> subscribe korun।</li>
        <li><strong>Render env var bosan:</strong> <code>FACEBOOK_APP_ID</code>, <code>FACEBOOK_APP_SECRET</code>, <code>FACEBOOK_VERIFY_TOKEN</code> — tarpor redeploy korun।</li>
      </ol>
      <p class="small muted">Puro guide repo-r <code>META_SETUP.md</code> file-e ache। App ID/Secret kokhono chat-e ba code-e bosaben na — sudhu Render env var-e।</p>
      <div class="btn-row"><button class="btn" id="mgOk">ঠিক আছে</button></div>`);
    $('#mgOk').addEventListener('click', closeModal);
  }
  async function saveCh(patch, msg) {
    const r = await api('/api/settings', { method: 'PATCH', body: patch });
    if (r === null) return false;
    if (msg) toast(msg, 'ok');
    return true;
  }
  const _ai = $('#chAiOn');
  if (_ai) _ai.addEventListener('change', async (e) => {
    if (!await saveCh({ ch_ai_on: e.target.checked ? '1' : '0' })) { e.target.checked = !e.target.checked; return; }
    renderChannels();
  });
  const _rem = $('#chRemember');
  if (_rem) _rem.addEventListener('change', async (e) => {
    if (!await saveCh({ ch_remember: e.target.checked ? '1' : '0' }, 'Channel settings save hoyeche.')) { e.target.checked = !e.target.checked; return; }
    renderChannels();
  });
  const _lead = $('#chLead');
  if (_lead) _lead.addEventListener('change', async (e) => {
    if (!await saveCh({ lead_switch: e.target.checked ? '1' : '0' }, 'Lead ' + (e.target.checked ? 'chalu.' : 'bondho.'))) { e.target.checked = !e.target.checked; return; }
    renderChannels();
  });
  const _meta = $('#chMeta');
  if (_meta) _meta.addEventListener('change', async (e) => {
    if (!await saveCh({ ch_meta_sales: e.target.checked ? '1' : '0' }, 'Channel settings save hoyeche.')) { e.target.checked = !e.target.checked; return; }
    renderChannels();
  });
  const _msg = $('#chMessenger');
  if (_msg) _msg.addEventListener('change', async (e) => {
    if (!await saveCh({ ch_messenger_on: e.target.checked ? '1' : '0' }, 'Messenger ' + (e.target.checked ? 'chalu.' : 'bondho.'))) e.target.checked = !e.target.checked;
  });
  const _cm = $('#chComments');
  if (_cm) _cm.addEventListener('change', async (e) => {
    if (!await saveCh({ ch_comments_on: e.target.checked ? '1' : '0' }, 'Facebook comment ' + (e.target.checked ? 'chalu.' : 'bondho.'))) e.target.checked = !e.target.checked;
  });
  // Wait (seconds) — number + range, save button enabled on change
  const waitNum = $('#chWaitNum'), waitRange = $('#chWait'), waitSave = $('#chWaitSave');
  function waitDirty() { waitSave.disabled = false; }
  waitNum.addEventListener('input', () => { waitRange.value = Math.max(0, Math.min(15, Number(waitNum.value) || 0)); waitDirty(); });
  waitRange.addEventListener('input', () => { waitNum.value = waitRange.value; waitDirty(); });
  waitSave.addEventListener('click', async () => {
    const v = Math.max(0, Math.min(15, Number(waitNum.value) || 0));
    if (!await saveCh({ ch_wait: String(v) }, 'অপেক্ষার সময় save hoyeche — ' + v + ' second.')) return;
    waitSave.disabled = true;
  });
  function openAddChannelModal() {
    openModal('+ চ্যানেল যোগ করুন', `
      <div class="list-row"><div class="list-row-main"><strong>${ICON.book} Facebook পেজ</strong><p>Messenger + Instagram — একসাথে আসবে।</p></div>
      <button class="btn btn-sm" id="acFb">কানেক্ট করুন</button></div>
      <div class="list-row"><div class="list-row-main"><strong>${ICON.camera} Instagram</strong><p>${igInfo.connected ? '@' + esc(igInfo.username) + ' — page-er sathei connected।' : 'Facebook পেজ কানেক্ট করলেই Instagram-o asbe — alada kore lage na।'}</p></div>
      <button class="btn ${igInfo.connected ? 'btn-outline' : 'btn-outline'} btn-sm" id="acIg" ${igInfo.connected ? 'disabled' : ''}>${igInfo.connected ? '' + ICON.checkCircle + ' Connected' : 'জানুন'}</button></div>
      <div class="list-row"><div class="list-row-main"><strong>${ICON.dot} WhatsApp</strong><p>${waInfo.configured ? 'WhatsApp Business connected।' : 'WhatsApp Business number lage — ekhono setup kora hoy ni।'}</p></div>
      <button class="btn btn-outline btn-sm" id="acWa">${waInfo.configured ? 'Connected' : 'Setup dekhun'}</button></div>
      <div class="list-row"><div class="list-row-main"><strong>${ICON.globe} Website chat</strong><p>Apnar website-e chat widget bosan।</p></div>
      <button class="btn btn-outline btn-sm" id="acWeb">সেটআপ করুন</button></div>`);
    $('#acFb').addEventListener('click', () => { closeModal(); openConnectModal(); });
    $('#acIg').addEventListener('click', () => { closeModal(); toast(igInfo.connected ? ('Instagram @' + igInfo.username + ' connected — page-er sathei asche.') : 'Facebook পেজ কানেক্ট করলেই Instagram-o asbe.'); });
    $('#acWa').addEventListener('click', () => { closeModal(); openWhatsAppModal(); });
    $('#acWeb').addEventListener('click', () => { closeModal(); switchView('websitechat'); });
  }
  function openWhatsAppModal() {
    if (waInfo.configured) { toast('WhatsApp Business connected।', 'ok'); return; }
    openModal('WhatsApp connect', `
      <p class="muted">WhatsApp connect korte WhatsApp Business number lage — ekhono setup kora hoy ni, tai ekhane kono fake "connect" button nei।</p>
      <ol class="small">
        <li><strong>WABA banan:</strong> <a href="https://business.facebook.com" target="_blank">business.facebook.com</a>-e WhatsApp Business Account (WABA) banan।</li>
        <li><strong>Number jog korun:</strong> ekta phone number WABA-te jog korun ar Meta-r approval nin।</li>
        <li><strong>WhatsApp product:</strong> Meta app-e (developers.facebook.com) <strong>WhatsApp</strong> product jog korun।</li>
        <li><strong>Webhook:</strong> WhatsApp settings-e Callback URL: <code>${esc(location.origin)}/webhook/whatsapp</code> — Verify token Render env var-e।</li>
        <li><strong>Render env var:</strong> <code>WHATSAPP_TOKEN</code> (permanent access token), <code>WHATSAPP_PHONE_NUMBER_ID</code> — tarpor redeploy।</li>
      </ol>
      <p class="small muted">Meta WhatsApp message-e alada charge kore (per-conversation) — tai WhatsApp-er khoroch Billing-e alada dekhano hobe। Puro guide: <code>META_SETUP.md</code>।</p>
      <div class="btn-row"><button class="btn" id="waOk">ঠিক আছে</button></div>`);
    $('#waOk').addEventListener('click', closeModal);
  }
  function openConnectModal() {
    if (connected) { toast(fbReal ? 'Page-ta agei real connect kora ache.' : 'Page-ta agei connect kora ache (demo).'); return; }
    openModal('Facebook পেজ কানেক্ট করুন', `
      <p class="muted">Official Meta API diye connect hoy — Facebook password kokhono chawa hoy na, store-o kora hoy na.</p>
      <ol class="small">
        <li>Facebook-e apnar page-er admin hisebe login korun.</li>
        <li>Page-ta beche nin — Instagram-o sathe asbe.</li>
        <li>Permission din — sudhu message porar ar uttor deoar jonno.</li>
      </ol>
      ${metaOk ? `<div class="btn-row"><button class="btn" id="chRealConnect">Facebook diye connect korun</button></div>` :
        `<p class="small muted">${ICON.alert} Asol connect-er jonno Meta app setup korte hobe — ekhono setup kora hoy ni। <a href="#" id="chMetaGuideLink">Setup guide dekhun</a></p>`}
      <label>Facebook page link (optional)</label>
      <input id="chPageUrl" placeholder="https://www.facebook.com/apnar-page">
      <div class="btn-row"><button class="btn" id="chDemoConnect">Demo hisebe connect korun</button>
      <button class="btn btn-outline" id="chCancel">Pore korbo</button></div>`);
    $('#chCancel').addEventListener('click', closeModal);
    const _rc = $('#chRealConnect');
    if (_rc) _rc.addEventListener('click', () => { location.href = '/auth/facebook'; });
    const _mgl = $('#chMetaGuideLink');
    if (_mgl) _mgl.addEventListener('click', (e) => { e.preventDefault(); closeModal(); openMetaGuideModal(); });
    $('#chDemoConnect').addEventListener('click', async () => {
      const patch = { connect_messenger: '1', ch_connected_at: new Date().toISOString() };
      const url = $('#chPageUrl').value.trim();
      if (url) patch.shop_page_url = url;
      const r = await api('/api/settings', { method: 'PATCH', body: patch });
      if (r === null) return;
      closeModal(); toast('Facebook page connect hoyeche (demo).', 'ok'); renderChannels();
    });
  }
  $('#chAddTop').addEventListener('click', openAddChannelModal);
  $('#chAddBar').addEventListener('click', openAddChannelModal);
  const _conn = $('#chConnectBtn');
  if (_conn) _conn.addEventListener('click', openConnectModal);
  const _site = $('#chSiteBtn');
  if (_site) _site.addEventListener('click', () => {
    const url = s.shop_page_url || '';
    if (url) { window.open(url, '_blank'); return; }
    toast('Page-er link ekhono save kora hoy ni — connect korar somoy link-ta din.');
  });
  const _disc = $('#chDisconnectBtn');
  if (_disc) _disc.addEventListener('click', () => {
    openModal('ডিসকানেক্ট করুন', '<p class="muted">Facebook page disconnect korle AI ar ei page-er message-er uttor dibe na। Chat history theke jabe।</p><div class="btn-row"><button class="btn btn-danger" id="chDiscYes">ডিসকানেক্ট করুন</button><button class="btn btn-outline" id="chDiscNo">Cancel</button></div>');
    $('#chDiscNo').addEventListener('click', closeModal);
    $('#chDiscYes').addEventListener('click', async () => {
      if (fbReal) {
        const r = await api('/api/channels/facebook/disconnect', { method: 'POST' });
        if (r === null) return;
        closeModal(); toast('Facebook page disconnect kora hoyeche.', 'ok'); renderChannels();
        return;
      }
      const r = await api('/api/settings', { method: 'PATCH', body: { connect_messenger: '0', ch_last_logout: new Date().toISOString() } });
      if (r === null) return;
      closeModal(); toast('Page disconnect kora hoyeche.', 'ok'); renderChannels();
    });
  });
}


/* ================= BUSINESS DETAILS ================= */
/* Business type (প্রোডাক্ট / সেবা / দুটোই) drives the sidebar + Business Details
   sub-tabs: product -> Products + Delivery in sidebar; service -> Bookings in
   sidebar + "বুকিং" tab here; both -> both. Demo default = product. */
async function applyBusinessType() {
  const sData = await api('/api/settings', { quiet: true });
  const s = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
  const t = s.business_type || 'product';
  const prod = t !== 'service', svc = t !== 'product';
  $$('#mainNav [data-view="products"]').forEach(b => { b.hidden = !prod; });
  $$('#mainNav [data-view="delivery"]').forEach(b => { b.hidden = !prod; });
  $$('#mainNav [data-view="bookings"]').forEach(b => { b.hidden = !svc; });
  return t;
}

async function renderBusinessDetails() {
  const view = $('#view');
  const sData = await api('/api/settings', { quiet: true });
  const s = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
  const btype = s.business_type || 'product';
  const showBooking = btype === 'service' || btype === 'both';
  const brandName = (state.brand && state.brand.brandName) || 'AI Inbox Flow';
  const bdLang = state.bdLang || 'bn';
  const TABS = [
    { k: 'biz', t: 'ব্যবসা', d: 'নাম, কী বিক্রি করেন, সময়, ঠিকানা' },
    { k: 'payment', t: 'পেমেন্ট ও ফেরত', d: 'গ্রাহক কীভাবে টাকা দেন, ফেরতের নিয়ম' },
    { k: 'voice', t: 'AI কীভাবে কথা বলবে', d: 'ভাষা, সুর, সম্বোধন, প্রথম মেসেজ' },
    ...(showBooking ? [{ k: 'booking', t: 'বুকিং', d: 'বুকিংয়ের নিয়ম ও মেসেজ' }] : []),
    { k: 'contact', t: 'আপনার সাথে যোগাযোগ', d: 'আমরা যে নাম ও নম্বরে যোগাযোগ করি' },
    { k: 'access', t: 'সাপোর্ট অ্যাক্সেস', d: 'আমরা আপনার ডেটা দেখতে পারব কি না' },
    { k: 'close', t: 'ব্যবসা বন্ধ করুন', d: 'কিছু মুছে যায় না' },
  ];
  let tab = state.bdTab || 'biz';
  if (!TABS.some(x => x.k === tab)) tab = 'biz';
  const cur = TABS.find(x => x.k === tab);
  view.innerHTML = `
    ${pageHead('YOUR BUSINESS', 'Business Details', 'What your business is, what it sells, when it is open and how customers pay — set once; every channel answers from it.')}
    <div class="banner banner-cream" style="margin-bottom:14px">${ICON.store} <strong>আলাদা আরেকটি দোকান বা ব্র্যান্ড চালান?</strong> প্রতিটির নিজের নির্দেশনা, প্রোডাক্ট, ইনবক্স আর টিম — একই লগইনে।
      <button class="btn btn-sm" id="bdAddBiz" style="margin-left:10px">আরেকটি ব্যবসা যোগ করুন</button></div>
    <div class="toolbar" style="justify-content:space-between">
      <p class="small muted" style="margin:0">আপনার ব্যবসার সব চ্যানেলের AI এই তথ্য দিয়ে উত্তর দেয়: <strong>${esc(brandName)}</strong> (Facebook page)।</p>
      <span class="btn-row" style="margin:0">
        <span class="pill-tabs" style="margin:0">
          <button class="filter-chip ${bdLang === 'bn' ? 'active' : ''}" id="bdLangBn">বাংলা</button>
          <button class="filter-chip ${bdLang === 'en' ? 'active' : ''}" id="bdLangEn">EN</button>
        </span>
        <button class="btn btn-outline btn-sm" id="bdGoProducts">${ICON.shop} প্রোডাক্ট</button>
        <button class="btn btn-outline btn-sm" id="bdGoDelivery">${ICON.truck} ডেলিভারি</button>
        <button class="btn btn-outline btn-sm" id="bdGoKnowledge">${ICON.book} নলেজ</button>
        <button class="btn btn-outline btn-sm" id="bdGoChannels">${ICON.link} চ্যানেল</button>
      </span>
    </div>
    <div class="settings-layout" style="margin-top:16px">
      <div class="subnav">
        <p class="eyebrow">ব্যবসার তথ্য</p>
        ${TABS.map(x => `<button class="subnav-item ${x.k === tab ? 'active' : ''}" data-t="${x.k}"><strong>${x.t}</strong><span>${x.d}</span></button>`).join('')}
      </div>
      <div id="bdBody"></div>
    </div>`;
  $('#bdAddBiz').addEventListener('click', () => {
    openModal('আরেকটি ব্যবসা যোগ করুন', '<p class="muted">একই লগইনে আরেকটি দোকান বা ব্র্যান্ড চালানো যায় — প্রতিটার নিজের নির্দেশনা, প্রোডাক্ট, ইনবক্স আর টিম থাকে।</p><p class="muted">Demo-te ekta business-i thake — arekta jog korte chaile Help-e "নতুন প্রশ্ন" diye janaben.</p><div class="btn-row"><button class="btn" id="bdAddOk">ঠিক আছে</button></div>');
    $('#bdAddOk').addEventListener('click', closeModal);
  });
  $('#bdLangBn').addEventListener('click', () => { state.bdLang = 'bn'; renderBusinessDetails(); });
  $('#bdLangEn').addEventListener('click', () => { state.bdLang = 'en'; renderBusinessDetails(); });
  $('#bdGoProducts').addEventListener('click', () => switchView('products'));
  $('#bdGoDelivery').addEventListener('click', () => switchView('delivery'));
  $('#bdGoKnowledge').addEventListener('click', () => switchView('knowledge'));
  $('#bdGoChannels').addEventListener('click', () => switchView('channels'));
  $$('.subnav-item').forEach(b => b.addEventListener('click', () => { state.bdTab = b.dataset.t; renderBusinessDetails(); }));
  async function saveVoice(patch) {
    const r = await api('/api/settings', { method: 'PATCH', body: patch });
    if (r === null) return false;
    Object.assign(s, patch);
    return true;
  }
  function drawBd() {
    const body = $('#bdBody');
    if (!body) return;
    // Tab — ব্যবসা (main): naam, type radio, ki bikri koren, somoy, phone, thikana
    if (tab === 'biz') {
      const nameVal = (s.shop_name && !String(s.shop_name).includes('bracket')) ? s.shop_name : brandName;
      const sellsLabel = btype === 'service' ? 'কী সেবা দেন?' : (btype === 'both' ? 'কী বিক্রি করেন / কী সেবা দেন?' : 'কী বিক্রি করেন?');
      body.innerHTML = `<div class="card">
        <h3>ব্যবসা</h3>
        <p class="muted small">নাম, কী বিক্রি করেন, সময়, ঠিকানা</p>
        <label>ব্যবসার নাম</label>
        <input id="bdName" value="${esc(nameVal)}">
        <p class="small muted">যে নামে গ্রাহকরা আপনাকে চেনে।</p>
        <label>গ্রাহক আপনার কাছ থেকে কীভাবে কেনেন?</label>
        <div>
          <label style="font-weight:400;display:block"><input type="radio" name="bdType" value="product" ${btype === 'product' ? 'checked' : ''} style="width:auto"> প্রোডাক্ট, গ্রাহককে অর্ডার ডেলিভারি হয়</label>
          <label style="font-weight:400;display:block"><input type="radio" name="bdType" value="service" ${btype === 'service' ? 'checked' : ''} style="width:auto"> সেবা, আপনার/টিমের বুকিং</label>
          <label style="font-weight:400;display:block"><input type="radio" name="bdType" value="both" ${btype === 'both' ? 'checked' : ''} style="width:auto"> দুটোই</label>
        </div>
        <p class="small muted">প্রোডাক্ট অর্ডার হয়, তারপর ডেলিভারি যায়। সেবা বুক করা যায় — আপনার/টিমের, ভিডিও, কল, সিট বা অন্য ভাবেই।</p>
        <label>${sellsLabel}</label>
        <input id="bdSells" value="${esc(s.business_sells || '')}" placeholder="পোশাক, কসমেটিকস, ইলেকট্রনিকস">
        <p class="small muted">কয়েকটি শব্দের মধ্যে — পোশাক, কসমেটিকস, ইলেকট্রনিকস।</p>
        <label>খোলা থাকার সময়</label>
        <input id="bdHours" value="${esc(s.open_hours || 'শনি–বৃহস্পতি, সকাল ১০টা–রাত ৮টা')}">
        <p class="small muted">যাতে সে কখনো মাঝরাতে ফোন করার কথা না দেয়।</p>
        <label>ফোন নম্বর</label>
        <input id="bdPhone" value="${esc(s.shop_phone || '01700000000')}" placeholder="01XXXXXXXXX">
        <p class="small muted">কোনো গ্রাহক মানুষের সাথে কথা বলতে চাইলে অ্যাসিস্ট্যান্ট এই নম্বরটি দেবে।</p>
        <label>ঠিকানা</label>
        <input id="bdAddress" value="${esc(s.business_address || '')}" placeholder="বাড়ি ১২, রোড ৪, ধানমন্ডি, ঢাকা">
        <p class="small muted">গ্রাহক কখনো আপনার কাছে এলে কোথায় আসবে।</p>
        ${''}<div id="bdFeesWrap" ${btype === 'product' ? 'hidden' : ''}><label>আপনার সেবা ও ফি</label>
        <textarea id="bdFees" placeholder="jemon: Consultation ৳500, Package ৳2,000">${esc(s.business_fees || '')}</textarea></div>
        <div class="btn-row"><button class="btn" id="bdSave">সেভ করুন</button></div>
        <p class="small muted" style="margin-top:10px">Save korlei AI ekhon theke ei tottho diye uttor dibe। Type bodlale sidebar ar sub-tab-gulo sathe sathe bodle jabe।</p>
      </div>`;
      $$('input[name="bdType"]').forEach(r => r.addEventListener('change', () => {
        // Radio bodlale label/fees field sathe sathe bodle (save na korle sudhu preview)
        const v = document.querySelector('input[name="bdType"]:checked').value;
        const sellsInput = $('#bdSells');
        const lbl = sellsInput ? sellsInput.previousElementSibling : null;
        if (lbl) lbl.textContent = v === 'service' ? 'কী সেবা দেন?' : (v === 'both' ? 'কী বিক্রি করেন / কী সেবা দেন?' : 'কী বিক্রি করেন?');
        const wrap = $('#bdFeesWrap'); if (wrap) wrap.hidden = (v === 'product');
      }));
      $('#bdSave').addEventListener('click', async () => {
        const typeEl = document.querySelector('input[name="bdType"]:checked');
        const feesEl = $('#bdFees');
        const r = await api('/api/settings', { method: 'PATCH', body: {
          shop_name: $('#bdName').value.trim(), shop_phone: $('#bdPhone').value.trim(),
          business_type: typeEl ? typeEl.value : 'product',
          business_sells: $('#bdSells').value.trim(), open_hours: $('#bdHours').value.trim(),
          business_address: $('#bdAddress').value.trim(),
          ...(feesEl ? { business_fees: feesEl.value.trim() } : {}),
        } });
        if (r === null) return;
        toast('Business details save hoyeche — AI ekhon theke ei tottho diye uttor dibe.', 'ok');
        await applyBusinessType();
        state.bdTab = 'biz';
        renderBusinessDetails();
      });
      return;
    }
    // Tab — পেমেন্ট ও ফেরত: Delivery link card + 3 field (neutral demo values)
    if (tab === 'payment') {
      body.innerHTML = `<div class="card">
        <h3>পেমেন্ট ও ফেরত</h3>
        <p class="muted small">গ্রাহক কীভাবে টাকা দেন, ফেরতের নিয়ম</p>
        <div class="banner banner-cream" style="margin-bottom:14px">${ICON.truck} <strong>ডেলিভারি চার্জ, সময় আর গ্রাহককে মেসেজ — এগুলো এখন এক জায়গায় — ডেলিভারি মেনুতে।</strong> এখানে চাপলে সেখানে যাবেন।
          <button class="btn btn-sm" id="bdGoDelivery2" style="margin-left:10px">ডেলিভারি মেনু ${ICON.arrowRight}</button></div>
        <label>ডেলিভারি নিয়ে আর কিছু বলার আছে? (না লিখলেও চলে)</label>
        <textarea id="payDelNotes" placeholder="jemon: ৳1000-er upore free delivery">${esc(s.pay_delivery_notes || '')}</textarea>
        <p class="small muted">Number diye ja bojhano jay na — free-delivery limit, Dhaka-r baire advance, ojon onujayi charge — AI customer-ke egulo number-er sathei bole।</p>
        <div class="btn-row" style="margin-top:0"><button class="btn btn-outline btn-sm" data-mic="payDelNotes">${ICON.mic} Speak to type</button></div>
        <label>গ্রাহক কীভাবে টাকা দেবে</label>
        <textarea id="payHowPay" placeholder="jemon: COD, bKash, Nagad">${esc(s.pay_how_pay || 'Cash on Delivery (COD) available।')}</textarea>
        <p class="small muted">Jeivabe customer-ke bolen sevabei likhun — COD kina, bKash/Nagad number (personal na merchant), advance lage kina — AI thik eitai bolbe।</p>
        <div class="btn-row" style="margin-top:0"><button class="btn btn-outline btn-sm" data-mic="payHowPay">${ICON.mic} Speak to type</button></div>
        <label>ফেরত ও বদলের নিয়ম (যদি থাকে)</label>
        <textarea id="payReturnRules" placeholder="jemon: 7 din-er moddhe defect thakle exchange">${esc(s.pay_return_rules || 'Defect/damage thakle 7 din-er moddhe exchange — tag soho, unused obosthay।')}</textarea>
        <p class="small muted">Koto din + ki shorto — khali rakhle emon proshno team-er kache jabe।</p>
        <div class="btn-row" style="margin-top:0"><button class="btn btn-outline btn-sm" data-mic="payReturnRules">${ICON.mic} Speak to type</button></div>
        <div class="btn-row"><button class="btn" id="bdSavePay">সেভ করুন</button></div>
        <p class="small muted">Demo content — asol payment/return niyom ekhane boshan।</p>
      </div>`;
      $('#bdGoDelivery2').addEventListener('click', () => switchView('delivery'));
      $$('[data-mic]').forEach(b => b.addEventListener('click', () => toast('Speak to type: mic-e bolle lekha hoye jabe — demo-te type kore likhun.')));
      $('#bdSavePay').addEventListener('click', async () => {
        const r = await api('/api/settings', { method: 'PATCH', body: {
          pay_delivery_notes: $('#payDelNotes').value.trim(),
          pay_how_pay: $('#payHowPay').value.trim(),
          pay_return_rules: $('#payReturnRules').value.trim(),
        } });
        if (r === null) return;
        toast('Payment ar ferot-er niyom save hoyeche.', 'ok');
      });
      return;
    }
    // Tab — AI কীভাবে কথা বলবে (ভাষা, সুর, সম্বোধন, প্রথম মেসেজ)
    if (tab === 'voice') {
      const lang = s.ai_lang || 'bn';
      const address = s.ai_address || 'sir';
      const nameAddr = String(s.ai_name_address) === '1';
      body.innerHTML = `<div class="card">
        <h3>AI কীভাবে কথা বলবে</h3>
        <p class="muted small">ভাষা, সুর, সম্বোধন, প্রথম মেসেজ</p>
        <label>উত্তরের ভাষা</label>
        <select id="bdVoiceLang">
          <option value="bn" ${lang === 'bn' ? 'selected' : ''}>বাংলা</option>
          <option value="en" ${lang === 'en' ? 'selected' : ''}>ইংরেজি</option>
          <option value="both" ${lang === 'both' ? 'selected' : ''}>দুটোই — গ্রাহক যে ভাষায় লেখে</option>
        </select>
        <label>কথার ধরন</label>
        <input id="bdVoiceTone" value="${esc(s.ai_tone || 'আন্তরিক, ছোট ছোট উত্তর')}">
        <p class="small muted">সে কেমন সুরে কথা বলবে।</p>
        <label>গ্রাহককে কী বলে ডাকবে</label>
        <div>
          <label style="font-weight:400"><input type="radio" name="bdAddress" value="sir" ${address !== 'bhai' ? 'checked' : ''} style="width:auto"> স্যার / ম্যাম</label>
          <label style="font-weight:400"><input type="radio" name="bdAddress" value="bhai" ${address === 'bhai' ? 'checked' : ''} style="width:auto"> ভাইয়া / আপু</label>
        </div>
        <label style="font-weight:400"><input type="checkbox" id="bdNameAddr" ${nameAddr ? 'checked' : ''} style="width:auto"> নামসহ ডাকবে</label>
        <p class="small muted">যেমন: জি স্যার · জি ম্যাম</p>
        <p class="small muted">ইনবক্সে, কমেন্টের উত্তরে আর কমেন্টের পরের মেসেজে — সবখানে এভাবেই ডাকবে।</p>
        <label>প্রথম মেসেজ</label>
        <input id="bdFirstMsg" value="${esc(s.ai_first_message || 'আসসালামু আলাইকুম! কীভাবে সাহায্য করতে পারি?')}">
        <p class="small muted">কেউ প্রথমবার লিখলে অ্যাসিস্ট্যান্ট কী বলবে। খালি রাখলে সে নিজের মতো করে শুভেচ্ছা জানাবে।</p>
        <div class="btn-row"><button class="btn" id="bdSaveVoice">সেভ করুন</button></div>
        <p class="small muted">Ei setting-gulo Agent Desk-er satheo jukto — ekhane bodlale Agent Desk-eo bodle jabe.</p>
      </div>`;
      $('#bdSaveVoice').addEventListener('click', async () => {
        const addrEl = document.querySelector('input[name="bdAddress"]:checked');
        const first = $('#bdFirstMsg').value.trim();
        const ok = await saveVoice({
          ai_lang: $('#bdVoiceLang').value,
          ai_tone: $('#bdVoiceTone').value.trim(),
          ai_address: addrEl ? addrEl.value : 'sir',
          ai_name_address: $('#bdNameAddr').checked ? '1' : '0',
          ai_first_message: first,
        });
        if (ok) toast('AI-er kotha bolar dhoron save hoyeche — ekhon theke evabei uttor dibe.', 'ok');
      });
      return;
    }
    // Tab — বুকিং (sudhu সেবা/দুটোই type-e; kono Save button nei — auto-save)
    if (tab === 'booking') {
      const conf = (k) => String(s['bk_confirm_' + k]) === '1';
      body.innerHTML = `<div class="card">
        <h3>বুকিং</h3>
        <p class="muted small">বুকিংয়ের নিয়ম ও মেসেজ</p>
        <label>কীসের বুকিং হয়</label>
        <input id="bkWhat" value="${esc(s.bk_what || '')}" placeholder="অ্যাপয়েন্টমেন্ট, সার্ভিস, ভাড়া, সিট, রুম">
        <label>বুকিং শুরুর আগে কোন প্রশ্ন করবে?</label>
        <textarea id="bkBefore" placeholder="নাম, ফোন নম্বর, তারিখ, সময়, কয়জন">${esc(s.bk_before_questions || '')}</textarea>
        <label>বুকিং নেওয়ার পরে কী করতে হবে?</label>
        <textarea id="bkAfter" placeholder="যেমন: অগ্রিম টাকা কত লাগবে, কীভাবে পাঠাবে, কোন নম্বরে">${esc(s.bk_after || '')}</textarea>
        <label>সব বুকিংয়ের আগে কী জিজ্ঞেস করবে?</label>
        <textarea id="bkCommon" placeholder="jemon: naam, phone, tarikh">${esc(s.bk_common_questions || '')}</textarea>
        <label>আপনার প্রতিটা জায়গা</label>
        <textarea id="bkPlaces" placeholder="jemon: Dhanmondi branch, Uttara branch">${esc(s.bk_locations || '')}</textarea>
        <label>পেমেন্ট</label>
        <input id="bkPay" value="${esc(s.bk_payment || '')}" placeholder="বিকাশ: 01XXXXXXXXX">
        <label>কনফার্মেশনে যা যা থাকবে</label>
        <div>
          ${[['address', 'ঠিকানা'], ['payment', 'পেমেন্টের নির্দেশনা'], ['location', 'লোকেশন'], ['cancel', 'বাতিলের নিয়ম']].map(([k, label]) =>
            `<label style="font-weight:400;display:block"><input type="checkbox" class="bkConf" data-k="${k}" ${conf(k) ? 'checked' : ''} style="width:auto"> ${label}</label>`).join('')}
        </div>
        <p class="small muted">Added to every confirmation</p>
        <p class="small muted" id="bkSavedNote">Auto-save chalu — likhlei save hoye jabe।</p>
      </div>`;
      async function bkSave(patch) {
        const r = await api('/api/settings', { method: 'PATCH', body: patch, quiet: true });
        if (r === null) return;
        Object.assign(s, patch);
        const note = $('#bkSavedNote'); if (note) note.textContent = 'Saved ' + fmtTime(new Date().toISOString());
      }
      ['bkWhat', 'bkBefore', 'bkAfter', 'bkCommon', 'bkPlaces', 'bkPay'].forEach(id => {
        const el = $('#' + id); if (!el) return;
        el.addEventListener('change', () => {
          const map = { bkWhat: 'bk_what', bkBefore: 'bk_before_questions', bkAfter: 'bk_after', bkCommon: 'bk_common_questions', bkPlaces: 'bk_locations', bkPay: 'bk_payment' };
          bkSave({ [map[id]]: el.value.trim() });
        });
      });
      $$('.bkConf').forEach(cb => cb.addEventListener('change', () => {
        bkSave({ ['bk_confirm_' + cb.dataset.k]: cb.checked ? '1' : '0' });
      }));
      return;
    }
    // Tab — আপনার সাথে যোগাযোগ
    if (tab === 'contact') {
      body.innerHTML = `<div class="card">
        <h3>আমরা আপনার সাথে যেভাবে যোগাযোগ করব</h3>
        <p class="muted small">আমরা যে নাম ও নম্বরে যোগাযোগ করি</p>
        <label>আপনার নাম</label>
        <input id="bdContactName" value="${esc(s.contact_name || (state.user && state.user.name) || '')}">
        <label>আপনার মোবাইল নম্বর</label>
        <input id="bdContactMobile" value="${esc(s.contact_mobile || s.shop_phone || '')}" placeholder="01XXXXXXXXX">
        <div class="btn-row"><button class="btn" id="bdSaveContact">সেভ করুন</button></div>
      </div>`;
      $('#bdSaveContact').addEventListener('click', async () => {
        const r = await api('/api/settings', { method: 'PATCH', body: {
          contact_name: $('#bdContactName').value.trim(),
          contact_mobile: $('#bdContactMobile').value.trim(),
        } });
        if (r === null) return;
        toast('Jogajog-er tottho save hoyeche.', 'ok');
      });
      return;
    }
    // Tab — সাপোর্ট অ্যাক্সেস
    if (tab === 'access') {
      const acc = s.support_access || 'off';
      const until = s.support_access_until || '';
      const on = acc !== 'off';
      const untilTxt = until ? ' — ' + fmtDate(until) + ' porjonto' : '';
      body.innerHTML = `<div class="card">
        <h3>সাপোর্ট অ্যাক্সেস</h3>
        <p class="muted small">Support team apnar chat, lead, order, booking, call ar report dekhte parbe ki na — apnar pochondo।</p>
        <p><strong>${on ? '<span style="color:var(--green)">' + ICON.dot + '</span> চালু' + untilTxt : '<span style="color:var(--red)">' + ICON.dot + '</span> বন্ধ — আমরা আপনার গ্রাহকের ডাটা দেখতে পারি না।'}</strong></p>
        <div class="btn-row">
          <button class="btn" data-acc="24h">২৪ ঘণ্টার জন্য দিন</button>
          <button class="btn btn-outline" data-acc="7d">৭ দিন</button>
          <button class="btn btn-outline" data-acc="until-off">যতদিন আমি বন্ধ না করি</button>
          ${on ? '<button class="btn btn-outline" data-acc="off">বন্ধ করুন</button>' : ''}
        </div>
      </div>
      <div class="card"><h3>আমাদের দিক থেকে কে কখন কী দেখেছে বা চেঞ্জ করেছে</h3>
        <div id="bdAccessLog"><p class="muted">Load hocche…</p></div></div>`;
      $$('[data-acc]').forEach(b => b.addEventListener('click', async () => {
        const v = b.dataset.acc;
        const patch = { support_access: v };
        if (v === '24h') patch.support_access_until = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
        else if (v === '7d') patch.support_access_until = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
        else patch.support_access_until = '';
        const r = await api('/api/settings', { method: 'PATCH', body: patch });
        if (r === null) return;
        toast(v === 'off' ? 'Support access bondho kora hoyeche.' : 'Support access deoa hoyeche.', 'ok');
        renderBusinessDetails();
      }));
      (async () => {
        const act = await api('/api/activity?actor=Support', { quiet: true });
        const rows = asList(act).filter(a => (a.actor || '') === 'Support');
        const box = $('#bdAccessLog'); if (!box) return;
        box.innerHTML = rows.length
          ? '<ul>' + rows.map(a => `<li>${esc(a.action || '')} — ${esc(a.detail || '')} <span class="small muted">${fmtDate(a.created_at)}</span></li>`).join('') + '</ul>'
          : '<p class="muted">এখনো কিছু নেই।</p>';
      })();
      return;
    }
    // Tab — ব্যবসা বন্ধ করুন (real app-e ei panel khali)
    body.innerHTML = `<div class="card">
      <h3>ব্যবসা বন্ধ করুন</h3>
      <p class="muted">এই বিভাগটি এখনো খালি।</p>
      <p class="muted small">ব্যবসা বন্ধ করতে চাইলে Help page-e "নতুন প্রশ্ন" diye team-ke janaben — kono data muche jabe na।</p>
    </div>`;
  }
  drawBd();
}

/* ================= BILLING (৳0 / Free — Siam-er model) ================= */
async function renderBilling() {
  const view = $('#view');
  view.innerHTML = `
    ${pageHead('BILLING', 'Billing', 'Your AI credit — Your credit is what the AI spends. When it runs out, it pauses.')}
    <div class="pill-tabs" id="blTabs">
      <button class="filter-chip active" data-t="overview">Overview</button>
      <button class="filter-chip" data-t="add">Add credit</button>
      <button class="filter-chip" data-t="history">History</button>
    </div>
    <div id="blBody"></div>`;
  let tab = 'overview';
  const bData = await api('/api/billing', { quiet: true });
  const aiReplies = bData ? Number(bData.aiReplies || 0) : 0;
  // AI request-gulo (agent + human message) — History tab-er statement/table-er jonno
  async function loadAgentRequests() {
    const convs = await api('/api/conversations', { quiet: true });
    const agent = [], human = [];
    const custIds = new Set();
    for (const cv of asList(convs)) {
      const d = await api('/api/conversations/' + cv.id, { quiet: true });
      const msgs = asList(d && d.messages);
      const cust = (d && d.customer) || {};
      for (const m of msgs) {
        const row = { who: convName(cv), phone: cust.phone || '', text: m.text, at: m.created_at, convId: cv.id };
        if (m.sender === 'agent') { agent.push(row); custIds.add(cv.id); }
        if (m.sender === 'human') human.push(row);
      }
    }
    agent.sort((a, b) => new Date(String(b.at).replace(' ', 'T')) - new Date(String(a.at).replace(' ', 'T')));
    return { agent, human, customers: custIds.size };
  }
  async function drawBl() {
    const box = $('#blBody');
    if (!box) return;
    if (tab === 'add') {
      box.innerHTML = `<div class="card"><h3>${ICON.plus} Add credit</h3>
        <div class="banner banner-green">${ICON.checkCircle} <strong>Ei build-e billing free — kono top-up lage na.</strong><br>
        AI holo free local rule-based engine — kono paid API khoroch nei. Save Reply-te reply ekdom free. User-ra apnake (Siam) pay korbe; system-er khoroch sudhu domain + hosting.</div>
        <dl class="kv">
          <dt>AI credit balance</dt><dd><strong>৳0 — Free</strong></dd>
          <dt>Proti AI reply-r khoroch</dt><dd>৳0</dd>
          <dt>Masik fee</dt><dd>৳0 — kono masik fee nei</dd>
          <dt>AI reply (mot)</dt><dd>${aiReplies} ta — sob free</dd>
        </dl>
        <p class="small muted">AI credit kokhono expire hoy na — karon ekhane kono credit-er hisab-i nei, sob free.</p></div>`;
      return;
    }
    if (tab === 'history') {
      box.innerHTML = `<div class="card"><h3>${ICON.clock} History</h3><p class="muted">Load hocche…</p></div>`;
      const req = await loadAgentRequests();
      const now = new Date();
      const months = [];
      for (let i = 0; i < 3; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.push({ v: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'), label: d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) });
      }
      let period = months[0].v;
      function drawHistory() {
        const [y, mo] = period.split('-').map(Number);
        const inPeriod = req.agent.filter(r => { const d = parseTs(r.at); return d && d.getFullYear() === y && d.getMonth() + 1 === mo; });
        const humanIn = req.human.filter(r => { const d = parseTs(r.at); return d && d.getFullYear() === y && d.getMonth() + 1 === mo; });
        const label = (months.find(m => m.v === period) || months[0]).label;
        const daysIn = new Date(y, mo, 0).getDate();
        const perDay = Array.from({ length: daysIn }, (_, i) => inPeriod.filter(r => { const d = parseTs(r.at); return d && d.getDate() === i + 1; }).length);
        const maxDay = Math.max(0, ...perDay);
        const busiest = maxDay ? perDay.indexOf(maxDay) + 1 : null;
        const custCount = new Set(inPeriod.map(r => r.convId)).size;
        const stmtLines = inPeriod.length ? 1 : 0;
        const custShort = (r) => {
          const digits = String(r.phone || '').replace(/\D/g, '');
          return digits.length >= 6 ? digits.slice(-6) : (r.who || '—');
        };
        box.innerHTML = `
        <div class="card" style="border-left:4px solid var(--accent-dark)">
          <div class="toolbar" style="justify-content:space-between;flex-wrap:wrap">
            <div><h3 style="margin:0">${ICON.dollar} AI credit — ৳0</h3>
            <p class="muted small" style="margin:4px 0 0">Free plan · <span class="badge badge-green">Healthy</span> · Free local AI — prottek reply-r khoroch ৳0, kono credit lage na।</p></div>
            <span class="btn-row" style="margin:0"><button class="btn btn-sm" id="blHistAdd">Add credit</button>
            <button class="btn btn-outline btn-sm" id="blHistHow">How credit works</button></span>
          </div>
          <p class="small muted">Warn me at ৳10 · Updated just now · <a href="#" id="blHistWarn">Change</a></p>
        </div>
        <div class="card">
          <div class="toolbar" style="justify-content:space-between;flex-wrap:wrap">
            <h3 style="margin:0">${ICON.chart} What AI has been doing — ${esc(label)}</h3>
            <select id="blHistPeriod" style="width:auto">${months.map(m => `<option value="${m.v}" ${m.v === period ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}</select>
          </div>
          <p class="muted small">SPENT — ৳0 · ${esc(label)}</p>
          <div class="bar-chart">${perDay.map((n, i) => `<div class="bar-col"><span class="bar-val">${n || ''}</span><div class="bar" style="height:${maxDay ? Math.max(4, Math.round(n / maxDay * 120)) : 4}px"></div><span class="bar-label">${i + 1}</span></div>`).join('')}</div>
          <p class="small muted">${busiest ? 'Busiest day: ' + y + '-' + String(mo).padStart(2, '0') + '-' + String(busiest).padStart(2, '0') + ' · ' + maxDay + ' replies' : 'Busiest day: — (ekhono kono khoroch nei)'}</p>
          <p class="small"><strong>WHERE IT WENT:</strong> Customer reply — ৳0 ${inPeriod.length ? '· 100%' : ''}</p>
          ${inPeriod.length ? '' : '<p class="muted small">No AI spending yet — every reply is free.</p>'}
        </div>
        <div class="card">
          <h3>${ICON.receipt} Your statement — ${stmtLines} line${stmtLines === 1 ? '' : 's'}</h3>
          ${inPeriod.length ? `<details open>
            <summary><strong>AI usage · ${inPeriod.length} answers to ${custCount} customer${custCount === 1 ? '' : 's'} · ${esc(label)}</strong> — ৳0</summary>
            <dl class="kv" style="margin-top:10px">
              <dt>Customers wrote</dt><dd>${custCount}</dd>
              <dt>AI answered</dt><dd>${inPeriod.length}</dd>
              <dt>Team answered</dt><dd>${humanIn.length}</dd>
              <dt>About messages per customer</dt><dd>${custCount ? (inPeriod.length / custCount).toFixed(1) : '—'}</dd>
              <dt>Spent</dt><dd>৳0 · ৳0 per customer AI answered</dd>
            </dl>
            <p class="small muted">Chats — ৳0 — answering messages, looking up products and your knowledge.</p>
          </details>` : '<p class="muted">No statement lines yet — no AI usage this month.</p>'}
        </div>
        <div class="card">
          <h3>${ICON.file} Every request, newest first — Showing ${Math.min(inPeriod.length, 10)}</h3>
          ${inPeriod.length ? `<div class="table-wrap"><table><thead><tr><th>WHEN</th><th>WHAT IT WAS FOR</th><th>CUSTOMER</th><th>COST</th></tr></thead><tbody>
            ${inPeriod.slice(0, 10).map(r => `<tr><td class="small">${fmtDate(r.at)}</td><td>Customer reply</td><td>${esc(custShort(r))}</td><td class="money">৳0</td></tr>`).join('')}
          </tbody></table></div>
          <p class="small muted">Prottek AI request-er khoroch ৳0 — free local AI.</p>` : '<p class="muted">Ekhono kono AI request nei.</p>'}
        </div>`;
        $('#blHistPeriod').addEventListener('change', (e) => { period = e.target.value; drawHistory(); });
        $('#blHistAdd').addEventListener('click', () => {
          tab = 'add';
          $$('#blTabs .filter-chip').forEach(x => x.classList.toggle('active', x.dataset.t === 'add'));
          drawBl();
        });
        $('#blHistHow').addEventListener('click', () => {
          openModal('How credit works', '<p class="muted">Ei build-e billing free — kono credit, top-up ba masik fee nei। AI holo free local rule-based engine; Save Reply-te reply ekdom free। User-ra apnake (Siam) pay korbe; system-er khoroch sudhu domain + hosting।</p><div class="btn-row"><button class="btn" id="blHowOk">ঠিক আছে</button></div>');
          $('#blHowOk').addEventListener('click', closeModal);
        });
        $('#blHistWarn').addEventListener('click', (e) => {
          e.preventDefault();
          openModal('Low balance warning', '<p class="muted small">Balance kom hole age theke janano hobe — AI theme jaoar agei janben। Free plan-e balance kokhono sesh hoy na।</p><div class="btn-row"><button class="btn" id="blWarnOk2">ঠিক আছে</button></div>');
          $('#blWarnOk2').addEventListener('click', closeModal);
        });
      }
      drawHistory();
      return;
    }
    box.innerHTML = `
    <div class="card" style="border-left:4px solid var(--accent-dark)">
      <h3>${ICON.dollar} Your AI credit</h3>
      <p class="muted small">Your credit is what the AI spends. When it runs out, it pauses.</p>
      <p><strong>No credit yet</strong></p>
      <div class="stat-num" style="font-size:26px;font-weight:800">BALANCE ৳0</div>
      <div class="btn-row"><button class="btn btn-sm" id="blAddCredit">Add credit</button>
      <span class="small muted">Free plan — kono khoroch nei, kono top-up lage na.</span></div>
    </div>
    <div class="card"><h3>${ICON.bell} Low balance warning</h3>
      <p class="muted small">Balance sesh howar age janano hobe — jate AI hothat theme na jay.</p>
      <div class="btn-row"><button class="btn btn-outline btn-sm" id="blWarnChange">Change</button></div></div>
    <div class="card"><h3>${ICON.dollar} Where your money went</h3>
      <div class="pill-tabs" id="blPeriod">
        ${['Today', 'Yesterday', '7 days', '30 days', 'This month', 'Last month', 'Pick dates'].map((p, i) => `<button class="filter-chip ${i === 4 ? 'active' : ''}" data-p="${p}">${p}</button>`).join('')}
      </div>
      <div id="blSpend"><p class="muted">Adding up your spending…</p></div>
      <p class="small"><a href="#" id="blSeeAll">See every AI request — what, when, for which customer, and its price ${ICON.arrowRight}</a></p>
      <div id="blRequests"></div>
    </div>
    <div class="card"><h3>${ICON.settings} Setup service</h3>
      <p class="muted">Ask for the setup service — Would you rather have it done for you? Our team will set up your business, page and AI exactly as you want it — and test it.</p>
      <div class="btn-row"><button class="btn btn-sm" id="blSetupSvc">Ask for the setup service</button>
      <button class="btn btn-outline btn-sm" id="blSetupVideo">Video guide</button></div></div>`;
    $('#blAddCredit').addEventListener('click', () => {
      tab = 'add';
      $$('#blTabs .filter-chip').forEach(x => x.classList.toggle('active', x.dataset.t === 'add'));
      drawBl();
    });
    $('#blWarnChange').addEventListener('click', () => {
      openModal('Low balance warning', `
        <p class="muted small">Balance kom hole age theke janano hobe — AI theme jaoar agei janben.</p>
        <form id="blWarnForm">
          <div class="toggle-row"><span>Low balance warning chalu rakhun</span>
          <span class="toggle"><input type="checkbox" id="blWarnOn" checked><span class="slider"></span></span></div>
          <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
        </form>`);
      $('#blWarnForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        await api('/api/settings', { method: 'PATCH', body: { low_balance_warn: $('#blWarnOn').checked ? '1' : '0' }, quiet: true });
        closeModal(); toast('Low balance warning save hoyeche.', 'ok');
      });
    });
    function drawSpend(period) {
      const el = $('#blSpend');
      if (!el) return;
      el.innerHTML = '<p class="muted">Adding up your spending…</p>';
      setTimeout(() => {
        const el2 = $('#blSpend');
        if (!el2) return;
        el2.innerHTML = `<dl class="kv"><dt>Period</dt><dd>${esc(period)}</dd>
          <dt>AI reply</dt><dd>${aiReplies} ta</dd>
          <dt>Mot khoroch</dt><dd><strong>৳0 — Free</strong></dd></dl>`;
      }, 400);
    }
    drawSpend('This month');
    $$('#blPeriod .filter-chip').forEach(c => c.addEventListener('click', () => {
      $$('#blPeriod .filter-chip').forEach(x => x.classList.toggle('active', x === c));
      if (c.dataset.p === 'Pick dates') { toast('Pick dates: demo-te date picker nei — This month-er hisab dekhano hocche.'); return; }
      drawSpend(c.dataset.p);
    }));
    $('#blSeeAll').addEventListener('click', async (e) => {
      e.preventDefault();
      const convs = await api('/api/conversations', { quiet: true });
      const rows = [];
      for (const cv of asList(convs).slice(0, 5)) {
        const d = await api('/api/conversations/' + cv.id, { quiet: true });
        asList(d && d.messages).filter(m => m.sender === 'agent').slice(0, 3).forEach(m => rows.push({ who: convName(cv), text: m.text, at: m.created_at }));
      }
      $('#blRequests').innerHTML = rows.length ? `<div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>Customer</th><th>AI request</th><th>When</th><th>Price</th></tr></thead><tbody>
        ${rows.map(r => `<tr><td>${esc(r.who)}</td><td>${esc((r.text || '').slice(0, 80))}</td><td class="small">${fmtDate(r.at)}</td><td class="money">৳0</td></tr>`).join('')}</tbody></table></div>
        <p class="small muted">Prottek AI request-er khoroch ৳0 — free local AI.</p>` : '<p class="muted small">Ekhono kono AI request nei.</p>';
    });
    $('#blSetupSvc').addEventListener('click', () => {
      openModal('Setup service', '<p class="muted">Amader team apnar business, page ar AI — sob setup kore dibe, ar test kore dibe. Help page-e "নতুন প্রশ্ন" diye janale team jogajog korbe.</p><div class="btn-row"><button class="btn" id="blSvcOk">ঠিক আছে</button></div>');
      $('#blSvcOk').addEventListener('click', closeModal);
    });
    $('#blSetupVideo').addEventListener('click', () => switchView('videoguide'));
  }
  drawBl();
  $$('#blTabs .filter-chip').forEach(c => c.addEventListener('click', () => {
    tab = c.dataset.t;
    $$('#blTabs .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    drawBl();
  }));
}

/* ================= VIDEO GUIDE (69 videos — titles + durations, NO URLs) ================= */
const VIDEO_GUIDE = [
  { group: 'SETUP', videos: [
    ['Sign up — account khulun', '1 min'], ['Facebook page connect korun', '1 min'], ['Business-er tottho din', '1 min'],
    ['Prothom product jog korun', '1 min'], ['AI-ke shekhan', '1 min'], ['Live korun — ek click-e', '1 min'] ] },
  { group: 'DELIVERY', videos: [ ['Courier setup — parcel booking', '1 min'] ] },
  { group: 'OVERVIEW', videos: [
    ['Agent ki ki pare, ki pare na', '9 min'], ['Your control room — dashboard tour', '1 min'] ] },
  { group: 'INBOX', videos: [
    ['Inbox — sob chat ek jaygay', '1 min'], ['Chat khulun — customer history', '1 min'], ['Reply box — Save Reply use', '1 min'],
    ['Agent reply — seen, typing, reply', '1 min'], ['Dot takeover — "." likhe AI chup', '1 min'], ['Chat reminder', '1 min'],
    ['AI off — ekjon customer-er jonno', '1 min'] ] },
  { group: 'PRODUCTS', videos: [
    ['Product jog korun', '1 min'], ['Catalogue search', '1 min'], ['Chobi diye product khujun', '1 min'],
    ['Product card — "Eti nite chai"', '1 min'], ['Product page — Details + Buy Now', '1 min'], ['Size ar stock', '1 min'],
    ['Daam bodlan', '1 min'], ['Excel theke product jog', '1 min'], ['Facebook post theke product', '1 min'] ] },
  { group: 'ORDERS', videos: [
    ['Order book — 7 ta status', '1 min'], ['Notun order toiri', '1 min'], ['Order detail + bill', '1 min'],
    ['Order edit — Pending-e', '1 min'], ['One-click courier dispatch', '1 min'], ['Parcel tracking', '1 min'],
    ['Review request — rating + review link', '1 min'] ] },
  { group: 'COMMENTS', videos: [
    ['Comment-e naam dhore uttor', '1 min'], ['Hide ar block', '1 min'] ] },
  { group: 'SAVED REPLIES', videos: [
    ['Saved replies — puro walkthrough', '19 min'], ['Build automatic replies', '1 min'] ] },
  { group: 'AGENT DESK', videos: [
    ['Agent Desk — business-er tottho', '1 min'], ['Nirdeshona likhun', '1 min'], ['Test chat — porikkha kore dekhun', '1 min'] ] },
  { group: 'KNOWLEDGE', videos: [ ['Knowledge — fee, rule, delivery', '1 min'] ] },
  { group: 'NOTIFICATIONS', videos: [ ['Notifications — sob ek jaygay', '1 min'] ] },
  { group: 'LEADS', videos: [ ['Leads — agrohi customer dhore rakhun', '4 min'] ] },
  { group: 'CALL DESK', videos: [
    ['Call Desk — ke likheche, ke keneni', '23 min'], ['Call list — saradiner kaj', '20 min'] ] },
  { group: 'PAGES', videos: [
    ['Channels — page connect', '1 min'], ['Messenger settings', '1 min'], ['Instagram — page-er sathe', '1 min'],
    ['WhatsApp — alada kore chalu', '1 min'], ['Website chat', '1 min'], ['Reply wait — 15 second', '1 min'] ] },
  { group: 'BILLING', videos: [
    ['Billing — khoroch kothay gelo', '1 min'], ['Add credit — top-up', '1 min'] ] },
  { group: 'TEAM', videos: [
    ['Teammate invite korun', '1 min'], ['Groups — ke ki korte parbe', '1 min'] ] },
  { group: 'ACTIVITY', videos: [ ['Activity — ke ki korlo', '1 min'] ] },
  { group: 'ANALYTICS', videos: [
    ['Analytics — Results', '1 min'], ['Daily conversations — bar chart', '1 min'] ] },
  { group: 'FOLLOWUPS', videos: [ ['Follow-up engine — ekbar, bhodro vabe', '1 min'] ] },
  { group: 'BROADCASTS', videos: [ ['Broadcast — offer sobaike ekshathe', '1 min'] ] },
  { group: 'POSTS', videos: [ ['Posts — comment ar carousel', '3 min'] ] },
  { group: 'WEBSITE CHAT', videos: [ ['Website chat setup', '1 min'] ] },
  { group: 'FEEDBACK', videos: [ ['Motamot din — feature chan?', '1 min'] ] },
  { group: 'THIS DEVICE', videos: [ ['This device — notification ar sound', '1 min'] ] },
  { group: 'BOOKINGS', videos: [ ['Bookings — appointment + reminder', '1 min'] ] },
  { group: 'GROUPS', videos: [ ['Groups — team-er permission', '1 min'] ] },
  { group: 'ME', videos: [
    ['My numbers — ajker hisab', '1 min'], ['My numbers — masher hisab', '1 min'] ] },
  { group: 'HELP', videos: [ ['Help — proshno korun', '1 min'] ] },
  { group: 'ANNOUNCEMENTS', videos: [ ['Announcements — ekbar-e sobaike janaben', '1 min'] ] },
];
function renderVideoGuide() {
  const view = $('#view');
  const total = VIDEO_GUIDE.reduce((a, g) => a + g.videos.length, 0);
  let watched = [];
  try { watched = JSON.parse(localStorage.getItem('ib_watched_videos') || '[]'); } catch (e) { watched = []; }
  view.innerHTML = `
    <p class="eyebrow">LEARN EACH SCREEN</p>
    <div class="page-head"><h1>Video Guide</h1>
    <p>প্রতিটি স্ক্রিনের ছোট ভিডিও, সব এক জায়গায়। যেটা দরকার সেটায় চাপুন — ভিডিও কোণে চলবে, আপনি কাজ চালিয়ে যেতে পারবেন।</p></div>
    <div class="toolbar">
      <input type="text" id="vgSearch" class="search-box" placeholder="ভিডিও খুঁজুন — যেমন অর্ডার, ইনবক্স">
      <span class="small muted" id="vgCount">${watched.length} / ${total} দেখা হয়েছে</span>
    </div>
    <div id="vgGroups"></div>`;
  function drawVg() {
    const q = ($('#vgSearch').value || '').trim().toLowerCase();
    const box = $('#vgGroups');
    box.innerHTML = VIDEO_GUIDE.map(g => {
      const list = g.videos.map(([t, d], i) => ({ id: g.group + '-' + i, t, d }))
        .filter(v => !q || v.t.toLowerCase().includes(q) || g.group.toLowerCase().includes(q));
      if (!list.length) return '';
      return `<div class="card"><h3>${esc(g.group)} <span class="muted small">(${list.length})</span></h3>
        ${list.map(v => `<div class="list-row"><span style="font-size:20px">${watched.includes(v.id) ? '' + ICON.checkCircle + '' : '' + ICON.play + ''}</span>
          <div class="list-row-main"><strong>${esc(v.t)}</strong><p class="small muted">${esc(v.d)}${watched.includes(v.id) ? ' • দেখা হয়েছে' : ''}</p></div>
          <button class="btn btn-outline btn-sm" data-vg="${esc(v.id)}" data-title="${esc(v.t)}" data-dur="${esc(v.d)}">দেখুন</button>
        </div>`).join('')}</div>`;
    }).join('') || emptyState('' + ICON.video + '', 'Kono video pelam na', 'Onno vabe khujun — jemon "order" ba "inbox".');
    $$('[data-vg]', box).forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.vg;
      if (!watched.includes(id)) {
        watched.push(id);
        localStorage.setItem('ib_watched_videos', JSON.stringify(watched));
        $('#vgCount').textContent = watched.length + ' / ' + total + ' দেখা হয়েছে';
        drawVg();
      }
      openModal('' + b.dataset.title, `
        <div class="video-placeholder"><span>${ICON.play}</span>${esc(b.dataset.title)} · ${esc(b.dataset.dur)}<br>
        <span class="small" style="font-size:13px">Demo-te video file nei — ekhane video-ta cholbe jokhon asol video jog kora hobe.</span></div>
        <p class="small muted" style="margin-top:10px">Video-ta dekha hoyeche hisebe mark kora hoyeche.</p>`);
    }));
  }
  drawVg();
  $('#vgSearch').addEventListener('input', drawVg);
}

/* ================= FEEDBACK ================= */
async function renderFeedback() {
  const view = $('#view');
  const brandName = (state.brand && state.brand.brandName) || 'AI Inbox Flow';
  const sent = asList(await api('/api/feedback', { quiet: true }));
  view.innerHTML = `
    ${pageHead('FEEDBACK', 'মতামত', 'আপনার মতামতই ' + brandName + '-কে এগিয়ে নেয়…')}
    <div class="card">
      <h3>${ICON.edit} Motamot din</h3>
      <div class="pill-tabs" id="fbTypes">
        <button class="filter-chip active" data-t="feature">নতুন ফিচার</button>
        <button class="filter-chip" data-t="hard">ব্যবহার করা কঠিন</button>
        <button class="filter-chip" data-t="bug">কিছু কাজ করছে না</button>
      </div>
      <label>Apnar motamot</label>
      <textarea id="fbText" placeholder="এখানে লিখুন, অথবা মাইকে চেপে বলুন…"></textarea>
      <div class="btn-row">
        <button class="btn btn-outline btn-sm" id="fbMic">${ICON.mic} Speak to type</button>
        <button class="btn btn-outline btn-sm" id="fbShot">${ICON.camera} স্ক্রিনশট যোগ করুন <span class="small muted">(max 4 images)</span></button>
        <button class="btn btn-outline btn-sm" id="fbVoice">${ICON.mic} ভয়েস মেসেজ</button>
        <button class="btn btn-sm" id="fbSend" disabled>পাঠান</button>
      </div>
      <input type="file" id="fbFile" accept="image/*" multiple hidden>
      <p class="small muted" id="fbShotNames"></p>
    </div>
    <div class="card"><h3>${ICON.send} আপনার ব্যবসার পাঠানো মতামত</h3>
      ${sent.length ? sent.map(f => `<div class="list-row"><div class="list-row-main"><strong>${esc(f.type || '')}</strong>
        <p>${esc(f.text || '')}</p><p class="small muted">${fmtDate(f.created_at)}</p></div></div>`).join('') : '<p class="muted small">এখনও কিছু পাঠানো হয়নি।</p>'}
    </div>`;
  let ftype = 'feature';
  let shots = [];
  $$('#fbTypes .filter-chip').forEach(c => c.addEventListener('click', () => {
    ftype = c.dataset.t;
    $$('#fbTypes .filter-chip').forEach(x => x.classList.toggle('active', x === c));
  }));
  const fbText = $('#fbText');
  const fbSend = $('#fbSend');
  fbText.addEventListener('input', () => { fbSend.disabled = !fbText.value.trim(); });
  $('#fbMic').addEventListener('click', () => toast('Speak to type: mic-e bolle lekha hoye jabe — demo-te type kore likhun.'));
  $('#fbVoice').addEventListener('click', () => toast('ভয়েস মেসেজ: ৩ মিনিট পর্যন্ত রেকর্ড করা যায় — demo-te record kora jay na, likhe pathan.'));
  $('#fbShot').addEventListener('click', () => $('#fbFile').click());
  $('#fbFile').addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    shots = files.map(f => f.name);
    $('#fbShotNames').textContent = shots.length ? shots.length + ' ta screenshot jog hoyeche: ' + shots.join(', ') : '';
  });
  fbSend.addEventListener('click', async () => {
    const text = fbText.value.trim();
    if (!text) return;
    const r = await api('/api/feedback', { method: 'POST', body: { type: ftype, text, screenshots: shots.join(', ') } });
    if (r === null) return;
    toast('Motamot pathano hoyeche — dhonnobad!', 'ok');
    renderFeedback();
  });
}

/* ================= THIS DEVICE ================= */
async function renderDevice() {
  const view = $('#view');
  const sData = await api('/api/settings', { quiet: true });
  const s = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
  const notify = String(s.device_notify) === '1';
  const sound = String(s.device_sound) === '1';
  const twoStep = String(s.device_two_step) === '1';
  view.innerHTML = `
    <p class="eyebrow">THIS DEVICE</p>
    <div class="page-head"><h1>This device</h1>
    <p>What this phone or computer does when a customer needs you. Change anything here, whatever you answered before — nothing on this page ever pops up by itself.</p></div>
    <div class="card"><h3>${ICON.bell} Notifications — ${notify ? 'ON' : 'OFF'}</h3>
      <p class="muted">${notify ? 'Ei device-e notification asbe — notun chat ele janano hobe.' : 'This device gets no notifications…'}</p>
      <div class="btn-row"><button class="btn btn-sm" id="dvNotifyBtn">${notify ? 'Turn off' : 'Turn on'}</button></div></div>
    <div class="card"><h3>${ICON.volume} Sound on the Inbox — ${sound ? 'ON' : 'OFF'}</h3>
      <p class="muted">A short ping (and a buzz on a phone) when a new chat starts waiting, while the Inbox is open on this device.</p>
      <div class="btn-row"><button class="btn btn-sm" id="dvSoundBtn">${sound ? 'Turn the sound off' : 'Turn the sound on'}</button></div></div>
    <div class="card"><h3>${ICON.mobile} The app <span class="badge badge-grey">IN THE BROWSER</span></h3>
      <p class="muted">Open your browser's menu and choose Install app (or Add to Home screen).</p></div>
    <p class="small muted" style="margin-bottom:16px">These settings are remembered on this device only — your other phone or computer keeps its own.</p>
    <div class="card"><h3>${ICON.lock} Two-step sign-in — ${twoStep ? 'ON' : 'OFF'}</h3>
      <p class="muted">Password-er por authenticator app theke 6-digit code dite hobe.</p>
      <div class="btn-row"><button class="btn btn-sm" id="dvTwoStepBtn">${twoStep ? 'Two-step off korun' : 'Set up two-step sign-in'}</button></div></div>
    <div class="card" style="border-left:4px solid var(--red)"><h3>${ICON.logout} Sign out of every device</h3>
      <p class="muted">Sob phone/computer theke ekbare logout hobe.</p>
      <div class="btn-row"><button class="btn btn-danger btn-sm" id="dvSignOutAll">Sign out everywhere</button></div></div>`;
  $('#dvNotifyBtn').addEventListener('click', async () => {
    const r = await api('/api/settings', { method: 'PATCH', body: { device_notify: notify ? '0' : '1' } });
    if (r === null) return;
    toast(notify ? 'Notification off hoyeche.' : 'Notification chalu hoyeche.', 'ok'); renderDevice();
  });
  $('#dvSoundBtn').addEventListener('click', async () => {
    const r = await api('/api/settings', { method: 'PATCH', body: { device_sound: sound ? '0' : '1' } });
    if (r === null) return;
    toast(sound ? 'Sound off hoyeche.' : 'Sound chalu hoyeche.', 'ok'); renderDevice();
  });
  $('#dvTwoStepBtn').addEventListener('click', async () => {
    if (twoStep) {
      const r = await api('/api/settings', { method: 'PATCH', body: { device_two_step: '0' } });
      if (r === null) return;
      toast('Two-step sign-in off hoyeche.', 'ok'); renderDevice();
      return;
    }
    openModal('Set up two-step sign-in', `
      <p class="muted">Authenticator app (Google Authenticator / Authy) khule QR-ta scan korun, tarpor 6-digit code bosan.</p>
      <div class="video-placeholder" style="padding:24px"><span>${ICON.qr}</span>QR code ekhane asbe<br><span class="small" style="font-size:13px">Demo-te asol QR nei — setup-ta demo hisebe chalu kora jabe.</span></div>
      <div class="btn-row"><button class="btn" id="dvTwoOn">Demo hisebe chalu korun</button>
      <button class="btn btn-outline" id="dvTwoCancel">Cancel</button></div>`);
    $('#dvTwoCancel').addEventListener('click', closeModal);
    $('#dvTwoOn').addEventListener('click', async () => {
      const r = await api('/api/settings', { method: 'PATCH', body: { device_two_step: '1' } });
      if (r === null) return;
      closeModal(); toast('Two-step sign-in chalu hoyeche (demo).', 'ok'); renderDevice();
    });
  });
  $('#dvSignOutAll').addEventListener('click', () => {
    if (!confirm('Sob device theke logout korben?')) return;
    state.token = '';
    localStorage.removeItem('ib_token');
    state.user = null;
    showLogin();
    toast('Sob device theke logout hoyeche.');
  });
}

/* ================= DELIVERY ================= */
/* ================= DELIVERY (settings page — 5 sub-sections) ================= */
async function renderDelivery() {
  const view = $('#view');
  const sData = await api('/api/settings', { quiet: true });
  const s = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
  await loadOrders();
  const num = (k, d) => { const n = Number(s[k]); return Number.isFinite(n) ? n : d; };
  const D = {
    country: s.delivery_country || 'bd',
    inside: num('delivery_inside_charge', 70), insideFast: num('delivery_inside_fast', 1), insideSlow: num('delivery_inside_slow', 2),
    outside: num('delivery_outside_charge', 100), outsideFast: num('delivery_outside_fast', 3), outsideSlow: num('delivery_outside_slow', 5),
    cutoff: num('delivery_cutoff', 17),
    offDays: String(s.delivery_off_days || '5,6').split(',').map(x => Number(x)).filter(x => Number.isFinite(x)),
    courier: s.delivery_courier || 'self',
    orderStart: s.delivery_order_start || '1001',
  };
  // Renamed step names: object {canonical: display} — purono 7-array format-o pore
  let statusNames = {};
  try {
    const parsed = JSON.parse(s.delivery_status_names || 'null');
    if (Array.isArray(parsed)) {
      const canon7 = ['Pending', 'On Hold', 'Approved', 'Processing', 'Ready to Ship', 'In Transit', 'Delivered'];
      parsed.forEach((v, i) => { if (v && canon7[i]) statusNames[canon7[i]] = v; });
    } else if (parsed && typeof parsed === 'object') statusNames = parsed;
  } catch (e) { /* default */ }
  let extraNames = {};
  try { const parsed = JSON.parse(s.delivery_extra_names || 'null'); if (parsed && typeof parsed === 'object') extraNames = parsed; } catch (e) {}
  let customStatuses = {};
  try { const parsed = JSON.parse(s.delivery_custom_statuses || 'null'); if (parsed && typeof parsed === 'object') customStatuses = parsed; } catch (e) {}
  const sub = state.dvSub || 'charges';
  const lang = state.dvLang || 'bn';
  const SUBS = [
    { k: 'charges', t: 'ডেলিভারি চার্জ ও সময়', d: 'চার্জ, কত দিনে পৌঁছায়, কয়েক দিন' },
    { k: 'messages', t: 'গ্রাহককে মেসেজ', d: 'অর্ডার পৌঁছালে গ্রাহক কী জানবেন' },
    { k: 'courier', t: 'কুরিয়ার', d: 'কোন কুরিয়ারে পার্সেল যাবে' },
    { k: 'number', t: 'অর্ডার নাম্বার', d: 'অর্ডার নাম্বার কোথা থেকে শুরু' },
    { k: 'status', t: 'অর্ডার স্ট্যাটাস', d: 'নিজের ধাপ, ধাপের নিজের নাম' },
  ];
  const head = lang === 'bn'
    ? pageHead('ডেলিভারি', 'ডেলিভারি', 'ডেলিভারি চার্জ, কত দিনে পৌঁছায়, আর আপনার কুরিয়ার। গ্রাহক জানতে চাইলে AI এখন থেকেই বলে।')
    : pageHead('DELIVERY', 'Delivery', 'Delivery charges, how many days it takes, and your courier. When a customer asks, the AI answers from here.');
  view.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">
      <div>${head}</div>
      <span class="pill-tabs" style="margin:0">
        <button class="filter-chip ${lang === 'bn' ? 'active' : ''}" id="dvLangBn">বাংলা</button>
        <button class="filter-chip ${lang === 'en' ? 'active' : ''}" id="dvLangEn">EN</button>
      </span>
    </div>
    <div class="settings-layout" style="margin-top:16px">
      <div class="subnav">
        <p class="eyebrow">ডেলিভারির সেকশন</p>
        ${SUBS.map(x => `<button class="subnav-item ${sub === x.k ? 'active' : ''}" data-sub="${x.k}"><strong>${x.t}</strong><span>${x.d}</span></button>`).join('')}
      </div>
      <div id="dvBody"></div>
    </div>`;
  $('#dvLangBn').addEventListener('click', () => { state.dvLang = 'bn'; renderDelivery(); });
  $('#dvLangEn').addEventListener('click', () => { state.dvLang = 'en'; renderDelivery(); });
  $$('.subnav-item').forEach(b => b.addEventListener('click', () => { state.dvSub = b.dataset.sub; renderDelivery(); }));
  const body = $('#dvBody');
  const days = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহস্পতি', 'শুক্র', 'শনি'];
  async function dvSave(patch, msg) {
    const r = await api('/api/settings', { method: 'PATCH', body: patch });
    if (r === null) return false;
    Object.assign(s, patch);
    await loadConfig(); // notun charge jeno order/buy form-eo chole ase
    if (msg) toast(msg, 'ok');
    return true;
  }
  // ---- 1. ডেলিভারি চার্জ ও সময় ----
  if (sub === 'charges') {
    body.innerHTML = `<div class="card">
      <h3>${ICON.truck} ডেলিভারি চার্জ ও সময়</h3>
      <p class="muted small">চার্জ, কত দিনে পৌঁছায়, কয়েক দিন</p>
      <p class="muted">অ্যাসিস্ট্যান্ট গ্রাহককে ডেলিভারি চার্জ বলে দেয় — প্রোডাক্ট পেজ, অর্ডার ফর্ম আর AI অর্ডার থেকে। চার্জ দেওয়া না থাকলে সে আন্দাজে বলে না, জিজ্ঞেস করে।</p>
      <label>কোথায় বিক্রি করেন</label>
      <select id="dvCountry"><option value="bd">বাংলাদেশ (ঢাকার ভেতরে / বাইরে)</option></select>
      <p class="small muted">এই দুটো চার্জ অর্ডার ফর্ম, প্রোডাক্ট পেজ আর AI অর্ডারে ব্যবহার হয় — যে কুরিয়ারই হোক, ঢাকার ভেতরে একটা, বাইরে একটা।</p>
      <h3 style="margin-top:16px">ঢাকার ভেতরে</h3>
      <div class="form-grid">
        <div><label>চার্জ (টাকা)</label><input id="dvInCharge" type="number" min="0" value="${D.inside}"></div>
        <div><label>সবচেয়ে দ্রুত (দিন)</label><input id="dvInFast" type="number" min="0" value="${D.insideFast}"></div>
        <div><label>সবচেয়ে দেরি (দিন)</label><input id="dvInSlow" type="number" min="0" value="${D.insideSlow}"></div>
      </div>
      <h3 style="margin-top:16px">ঢাকার বাইরে</h3>
      <div class="form-grid">
        <div><label>চার্জ (টাকা)</label><input id="dvOutCharge" type="number" min="0" value="${D.outside}"></div>
        <div><label>সবচেয়ে দ্রুত (দিন)</label><input id="dvOutFast" type="number" min="0" value="${D.outsideFast}"></div>
        <div><label>সবচেয়ে দেরি (দিন)</label><input id="dvOutSlow" type="number" min="0" value="${D.outsideSlow}"></div>
      </div>
      <p class="small muted">দিন গোনা হয় পার্সেল কুরিয়ারে দেওয়ার দিন থেকে।</p>
      <p class="small muted">Free delivery-r limit <a href="#" id="dvGoDiscounts">Orders ${ICON.arrowRight} Discounts</a>-e boshan — আপনার দাম আর AI-er discount soho।</p>
      <label>এই সময়ের আগে অর্ডার সেদিনই কুরিয়ারে যাবে (২৪ ঘণ্টার ঘড়ি, যেমন ১৭ = বিকেল ৫টা)</label>
      <input id="dvCutoff" type="number" min="0" max="23" value="${D.cutoff}" style="max-width:120px">
      <p class="small muted">ঢাকায় থাকলে প্রতিটি অর্ডার যেদিন আসে সেদিন থেকেই গোনা হয়।</p>
      <label>যেদিন ডেলিভারি হয় না</label>
      <div class="btn-row" id="dvDays">${days.map((d, i) => `<button type="button" class="day-btn ${D.offDays.includes(i) ? 'active' : ''}" data-day="${i}">${d}</button>`).join('')}</div>
      <div class="btn-row"><button class="btn" id="dvSave">ডেলিভারি সেভ করুন</button><span class="small muted" id="dvSavedNote">সেভ করা আছে।</span></div>
    </div>`;
    const offSet = new Set(D.offDays);
    $$('#dvDays .day-btn').forEach(b => b.addEventListener('click', () => {
      const d = Number(b.dataset.day);
      if (offSet.has(d)) offSet.delete(d); else offSet.add(d);
      b.classList.toggle('active', offSet.has(d));
    }));
    const goD = $('#dvGoDiscounts');
    if (goD) goD.addEventListener('click', (e) => { e.preventDefault(); switchView('coupons'); });
    $('#dvSave').addEventListener('click', async () => {
      const ok = await dvSave({
        delivery_country: $('#dvCountry').value,
        delivery_inside_charge: String(Number($('#dvInCharge').value) || 0),
        delivery_inside_fast: String(Number($('#dvInFast').value) || 0),
        delivery_inside_slow: String(Number($('#dvInSlow').value) || 0),
        delivery_outside_charge: String(Number($('#dvOutCharge').value) || 0),
        delivery_outside_fast: String(Number($('#dvOutFast').value) || 0),
        delivery_outside_slow: String(Number($('#dvOutSlow').value) || 0),
        delivery_cutoff: String(Number($('#dvCutoff').value) || 0),
        delivery_off_days: [...offSet].sort((a, b) => a - b).join(','),
      }, 'Delivery setting save hoyeche — ekhon theke notun order-e ei charge-i bosbe.');
      if (ok) { const n = $('#dvSavedNote'); if (n) n.textContent = 'Saved ' + fmtTime(new Date().toISOString()); }
    });
    return;
  }
  // ---- 2. গ্রাহককে মেসেজ — 8 step toggle (sentence fixed, owner sudhu step bachay) ----
  if (sub === 'messages') {
    const STEPS = [
      { k: 'msg_step_approved', t: 'অনুমোদিত (অর্ডার কনফার্ম)', n: 'সাধারণত বন্ধ', d: '0' },
      { k: 'msg_step_processing', t: 'প্রসেসিং', n: 'সাধারণত চালু', d: '1' },
      { k: 'msg_step_ready', t: 'পাঠানোর জন্য প্রস্তুত', n: 'সাধারণত বন্ধ', d: '0' },
      { k: 'msg_step_courier', t: 'কুরিয়ারে দেওয়া হয়েছে', n: 'tracking link included', d: '1' },
      { k: 'msg_step_out', t: 'আজ ডেলিভারি হবে', n: 'rider on the way + amount to keep ready', d: '1' },
      { k: 'msg_step_failed', t: 'ডেলিভারি করা যায়নি', n: 'ask when to resend', d: '1' },
      { k: 'msg_step_delivered', t: 'ডেলিভারি হয়েছে', n: 'thanks + review request after owner\'s set time', d: '1' },
      { k: 'msg_step_cancelled', t: 'বাতিল', n: 'team-cancelled only — never duplicate/fake/test/wrong orders', d: '1' },
    ];
    body.innerHTML = `<div class="card">
      <h3>${ICON.chat} গ্রাহককে মেসেজ</h3>
      <p class="muted small">অর্ডার এগোলে গ্রাহক কী জানবেন</p>
      <p class="muted">অর্ডারের প্রতিটা ধাপে গ্রাহককে মেসেজ যায় — chat khola thakle (24 ghonta), ekbar kore। Chat na thakle kono message jay na। Sentence-gulo sob business-er jonno eki — apni sudhu kon dhap-e pathabe seta bachun।</p>
      ${STEPS.map(st => { const on = String(s[st.k] ?? st.d) === '1'; return `<div class="list-row">
        <div class="list-row-main"><strong>${st.t}</strong><p class="small muted">${st.n}</p></div>
        <span class="toggle"><input type="checkbox" class="dvMsgStep" data-k="${st.k}" ${on ? 'checked' : ''}><span class="slider"></span></span></div>`; }).join('')}
      <div class="btn-row"><button class="btn" id="dvSaveMsg">ডেলিভারি সেভ করুন</button><span class="small muted" id="dvMsgNote">সেভ করা আছে।</span></div>
    </div>`;
    $$('.dvMsgStep').forEach(cb => cb.addEventListener('change', async () => {
      const r = await api('/api/settings', { method: 'PATCH', body: { [cb.dataset.k]: cb.checked ? '1' : '0' }, quiet: true });
      if (r === null) return;
      Object.assign(s, { [cb.dataset.k]: cb.checked ? '1' : '0' });
      const n = $('#dvMsgNote'); if (n) n.textContent = 'Saved ' + fmtTime(new Date().toISOString());
    }));
    $('#dvSaveMsg').addEventListener('click', () => toast('সেভ করা আছে।', 'ok'));
    return;
  }
  // ---- 3. কুরিয়ার — self-book + connectable courier tab (Pathao / Steadfast / RedX) ----
  // Paperfly/CarryBee/eCourier-er connect flow ekhono nei — fake tab dekhano
  // hobe na (courier-connect.js CONNECTABLE_PROVIDERS-i ekmatro list).
  if (sub === 'courier') {
    const COURIERS = [['steadfast', 'Steadfast'], ['pathao', 'Pathao'], ['redx', 'RedX']];
    const sel = String(D.courier || 'self').toLowerCase();
    body.innerHTML = `<div class="card"><h3>${ICON.truck} কুরিয়ার</h3>
      <p class="muted small">কোন কুরিয়ারে পার্সেল যাবে</p>
      <div class="pill-tabs" id="dvCourierTabs">
        <button class="filter-chip ${sel === 'self' ? 'active' : ''}" data-c="self">আমি নিজেই পার্সেল বুক করি</button>
        ${COURIERS.map(([id, name]) => `<button class="filter-chip ${sel === id ? 'active' : ''}" data-c="${id}">${name}</button>`).join('')}
      </div>
      <div id="dvCourierBody"></div></div>`;
    const cbody = $('#dvCourierBody');
    async function drawCourier(c) {
      if (c !== 'self') {
        const list = await api('/api/couriers', {});
        if (list === null) { cbody.innerHTML = '<p class="muted">Courier tothyo ana gelo na — abar try korun.</p>'; return; }
        const conn = (list || []).find(x => x.provider === c);
        if (!conn) { cbody.innerHTML = '<p class="muted">Ei courier-er connect ekhono nei.</p>'; return; }
        cbody.innerHTML = CourierConnect.courierConnectHtml(conn);
        CourierConnect.courierConnectWire(cbody, { api, toast, onChange: () => drawCourier(c) });
        return;
      }
      const inTransit = state.orders.filter(o => o.status === 'In Transit');
      const delivered = state.orders.filter(o => o.status === 'Delivered');
      const toShip = state.orders.filter(o => ['Approved', 'Processing', 'Ready to Ship'].includes(o.status));
      cbody.innerHTML = `
      <p class="muted" style="margin-top:12px">Courier charao cholbe — nije book korle kono courier connect korte hoy na। Connect korle customer pickup/out-for-delivery update nije thekei pay।</p>
      <div class="btn-row"><button class="btn btn-sm" id="dvDispatchAll" ${toShip.length ? '' : 'disabled'}>Pathanor baki ${toShip.length} ta ekshathe dispatch korun</button></div>
      <div class="grid grid-3" style="margin-top:14px">
        <div class="stat-card"><div class="stat-num">${inTransit.length}</div><div class="stat-label">In Transit</div></div>
        <div class="stat-card"><div class="stat-num">${delivered.length}</div><div class="stat-label">Delivered</div></div>
        <div class="stat-card"><div class="stat-num">${toShip.length}</div><div class="stat-label">Pathanor baki</div></div>
      </div>
      <div class="card"><h3>${ICON.box} In Transit — tracking</h3>
        ${inTransit.length ? `<div class="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Courier</th><th>Tracking</th><th></th></tr></thead><tbody>
          ${inTransit.map(o => `<tr><td><strong>${esc(o.order_number || '')}</strong></td><td>${esc(o.customer_name || '')}</td>
          <td>${esc(o.courier || 'Steadfast')}</td>
          <td>${o.tracking_link ? `<a href="${esc(o.tracking_link)}" target="_blank" rel="noopener">Tracking ${ICON.external}</a>` : '—'}</td>
          <td><button class="btn btn-outline btn-sm" data-dv-order="${o.id}">Details</button></td></tr>`).join('')}</tbody></table></div>`
          : '<p class="muted">Ekhon kono parcel In Transit-e nei.</p>'}
      </div>
      <div class="card"><h3>${ICON.checkCircle} Delivered</h3>
        ${delivered.length ? delivered.map(o => `<div class="list-row"><div class="list-row-main"><strong>${esc(o.order_number || '')}</strong> — ${esc(o.customer_name || '')}<p class="small muted">${fmtDate(o.created_at)} • ${esc(o.courier || '')}</p></div><button class="btn btn-outline btn-sm" data-dv-review="${o.id}">Review request</button></div>`).join('') : '<p class="muted">Ekhono kono delivery hoy ni.</p>'}
      </div>`;
      $$('[data-dv-order]', cbody).forEach(b => b.addEventListener('click', () => openOrderDetail(Number(b.dataset.dvOrder))));
      $$('[data-dv-review]', cbody).forEach(b => b.addEventListener('click', async () => {
        const r = await api('/api/orders/' + b.dataset.dvReview + '/review-request', { method: 'POST', body: {} });
        if (r === null) return;
        toast('Review request pathano hoyeche.', 'ok');
      }));
      $('#dvDispatchAll').addEventListener('click', async () => {
        const ids = toShip.map(o => o.id);
        const data = await api('/api/orders/bulk/dispatch', { method: 'POST', body: { ids } });
        if (data === null) return;
        const ok = (data.results || []).filter(r => r.ok).length;
        toast(ok + ' ta order dispatch hoyeche — ekhon In Transit-e.', 'ok');
        await loadOrders(); renderDelivery();
      });
    }
    $$('#dvCourierTabs .filter-chip').forEach(c => c.addEventListener('click', async () => {
      $$('#dvCourierTabs .filter-chip').forEach(x => x.classList.toggle('active', x === c));
      const v = c.dataset.c;
      await api('/api/settings', { method: 'PATCH', body: { delivery_courier: v }, quiet: true });
      D.courier = v;
      drawCourier(v);
    }));
    drawCourier(sel);
    return;
  }
  // ---- 4. অর্ডার নাম্বার — start + optional prefix + live preview ----
  if (sub === 'number') {
    const maxN = state.orders.reduce((m, o) => { const mm = String(o.order_number || '').match(/(\d+)$/); const n = mm ? parseInt(mm[1], 10) : NaN; return Number.isFinite(n) ? Math.max(m, n) : m; }, 1000);
    const prefix = String(s.delivery_order_prefix || 'IB-');
    const nextN = Math.max(maxN + 1, Number(D.orderStart) || 1001, 1001);
    body.innerHTML = `<div class="card">
      <h3>${ICON.hash} অর্ডার নাম্বার</h3>
      <p class="muted small">অর্ডার নাম্বার কোথা থেকে শুরু</p>
      <p class="muted">Notun order number kotha theke shuru hobe — sathe chaile choto ekta letter prefix-o dite paren। Dutoi optional।</p>
      <label>পরের অর্ডার নাম্বার</label>
      <input id="dvOrderStart" type="number" min="1001" value="${esc(D.orderStart)}">
      <p class="small muted">Age kono khata/platform-e 2000 porjonto giye thakle 2001 likhun। Number sudhu samne jay — ekbar use howa number ar kokhono deoa hoy na। Minimum 1001।</p>
      <label>প্রিফিক্স (ঐচ্ছিক)</label>
      <input id="dvOrderPrefix" value="${esc(prefix)}" placeholder="SD" maxlength="5">
      <p class="small muted">1–4 English letter; sudhu notun order-e bosbe।</p>
      <p>পরের অর্ডার দেখাবে: <strong id="dvNumPreview">#${esc(prefix)}${nextN}</strong></p>
      <div class="btn-row"><button class="btn" id="dvSaveNum">সেভ করুন</button></div>
    </div>`;
    const updPreview = () => {
      const st = Math.max(Number($('#dvOrderStart').value) || 1001, 1001, maxN + 1);
      const pf = $('#dvOrderPrefix').value.trim();
      const el = $('#dvNumPreview'); if (el) el.textContent = '#' + pf + st;
    };
    $('#dvOrderStart').addEventListener('input', updPreview);
    $('#dvOrderPrefix').addEventListener('input', updPreview);
    $('#dvSaveNum').addEventListener('click', async () => {
      const pf = $('#dvOrderPrefix').value.trim().replace(/[^A-Za-z-]/g, '').slice(0, 5);
      await dvSave({ delivery_order_start: String(Math.max(Number($('#dvOrderStart').value) || 1001, 1001)), delivery_order_prefix: pf || 'IB-' }, 'Order number-er shuru save hoyeche.');
      renderDelivery();
    });
    return;
  }
  // ---- 5. অর্ডার স্ট্যাটাস — 6 step rename + custom status + rename-only ----
  if (sub === 'status') {
    const MAIN = ['Pending', 'Approved', 'Processing', 'Ready to Ship', 'In Transit', 'Delivered'];
    const EXTRA = ['On Hold', 'Exported', 'Flagged', 'Cancelled'];
    const labelOf = (c) => (statusNames[c] || extraNames[c] || c);
    const customs = (step) => Array.isArray(customStatuses[step]) ? customStatuses[step] : [];
    body.innerHTML = `<div class="card">
      <h3>${ICON.file} অর্ডার স্ট্যাটাস</h3>
      <p class="muted small">নিজের ধাপ, ধাপের নিজের নাম</p>
      <p class="muted">Amader dhap-gulo (Pending, Approved, Processing…) fixed thake — AI, courier ar report eguloi pore। Prottek dhap-er vitore apnar nijer status jog korte paren ("দর্জির কাছে", "অ্যাডভান্সের অপেক্ষায়"), ar dhap-er naam-o bodlano jay।</p>
      ${MAIN.map(st => `<div class="card" style="background:var(--surface-muted);margin-top:10px">
        <label>ধাপ — ${st} (ekhon: ${esc(labelOf(st))})</label>
        <input class="dvStepName" data-step="${st}" value="${esc(labelOf(st))}" placeholder="নাম বদলান">
        <p class="small muted">${customs(st).length ? 'Nijer status: ' + customs(st).map(esc).join(', ') : 'এখনো নিজের কোনো স্ট্যাটাস নেই।'}</p>
        <div class="btn-row"><input id="dvNewCustom-${st.replace(/[^A-Za-z]/g, '')}" placeholder="Notun status — jemon: দর্জির কাছে" style="flex:1;min-width:180px">
        <button class="btn btn-outline btn-sm" data-add-custom="${st}">+ স্ট্যাটাস যোগ করুন</button></div>
        ${customs(st).map(cs => `<div class="list-row"><div class="list-row-main"><strong>${esc(cs)}</strong></div><button class="btn btn-outline btn-sm" data-del-custom="${st}::${esc(cs)}">Remove</button></div>`).join('')}
      </div>`).join('')}
      <details style="margin-top:14px"><summary><strong>অন্য ধাপগুলোর নাম বদলান</strong></summary>
        <p class="small muted">On Hold, Exported, Flagged আর Cancelled-এ নিজের স্ট্যাটাস হয় না — শুধু নাম বদলানো যায়।</p>
        ${EXTRA.map(st => `<label>${st}</label><input class="dvExtraName" data-step="${st}" value="${esc(labelOf(st))}">`).join('')}
      </details>
      <div class="btn-row" style="margin-top:14px"><button class="btn" id="dvSaveStatus">সেভ করুন</button></div>
      <p class="small muted">Prottek custom status Orders screen-e tar dhap-er thik pore alada pill hisebe dekhabe, ar order khulle button hisebe asbe।</p>
    </div>`;
    $$('[data-add-custom]').forEach(b => b.addEventListener('click', () => {
      const step = b.dataset.addCustom;
      const input = $('#dvNewCustom-' + step.replace(/[^A-Za-z]/g, ''));
      const v = input ? input.value.trim() : '';
      if (!v) { toast('Status-er naam likhun.', 'err'); return; }
      const list = customs(step);
      if (list.includes(v)) { toast('Ei status-ta agei ache.', 'err'); return; }
      list.push(v);
      customStatuses[step] = list;
      renderDelivery();
      toast('Custom status jog hoyeche — Orders-e pill hisebe dekhabe।', 'ok');
    }));
    $$('[data-del-custom]').forEach(b => b.addEventListener('click', () => {
      const [step, name] = b.dataset.delCustom.split('::');
      customStatuses[step] = customs(step).filter(x => x !== name);
      renderDelivery();
    }));
    $('#dvSaveStatus').addEventListener('click', async () => {
      const names = { ...statusNames };
      $$('.dvStepName').forEach(el => { const v = el.value.trim(); if (v) names[el.dataset.step] = v; });
      const extra = { ...extraNames };
      $$('.dvExtraName').forEach(el => { const v = el.value.trim(); if (v) extra[el.dataset.step] = v; });
      await dvSave({ delivery_status_names: JSON.stringify(names), delivery_extra_names: JSON.stringify(extra), delivery_custom_statuses: JSON.stringify(customStatuses) }, 'Order status-er naam save hoyeche.');
      renderDelivery();
    });
    return;
  }
}

/* ================= POSTS ================= */
async function renderPosts() {
  const view = $('#view');
  const comments = asList(await api('/api/comments', { quiet: true }));
  const byPost = {};
  comments.forEach(c => {
    if (!byPost[c.post]) byPost[c.post] = [];
    byPost[c.post].push(c);
  });
  const posts = Object.entries(byPost);
  view.innerHTML = `
    ${pageHead('POSTS', 'Posts', 'Apnar Facebook post-gulo — comment, reply, ar carousel — sob ek jaygay.')}
    <div class="toolbar">
      <button class="btn btn-outline" id="psNew">+ Notun post</button>
      <span class="small muted">${posts.length} ta post-e comment ache</span>
    </div>
    <div class="card">
      ${posts.length ? posts.map(([post, list]) => `<div class="list-row">
        <span class="ic-lg">${ICON.file}</span>
        <div class="list-row-main"><strong>${esc(post)}</strong>
          <p>${list.length} ta comment • Sesh: ${esc((list[list.length - 1].commenter || '') + ': ' + (list[list.length - 1].text || ''))}</p>
          <p class="small muted">${list.filter(c => c.status === 'new').length} ta uttor baki</p></div>
        <button class="btn btn-outline btn-sm" data-ps-comments>Comments dekhun</button>
      </div>`).join('') : emptyState('' + ICON.file + '', 'Kono post-e comment nei', 'Post-e comment ele ekhane dekhabe — naam dhore uttor, carousel, ar mone korano.')}
    </div>
    <div class="card"><h3>${ICON.bulb} Kivabe kaj kore</h3>
      <p class="muted small">Post-e keu "price?" likhle agent comment-e naam dhore uttor dey, ar inbox-e product carousel pathay. Keu sara na dile, pore oi comment-ei arekbar mone koriye dey.</p>
      <div class="btn-row"><button class="btn btn-outline btn-sm" id="psGoComments">Comments khulun</button></div></div>`;
  $$('[data-ps-comments]').forEach(b => b.addEventListener('click', () => switchView('comments')));
  $('#psGoComments').addEventListener('click', () => switchView('comments'));
  $('#psNew').addEventListener('click', () => {
    openModal('Notun post', '<p class="muted">Post Facebook page-e banate hoy — ekhane theke post banano jay na. Page-e post dile, comment ele ekhane dekhabe.</p><div class="btn-row"><button class="btn" id="psOk">ঠিক আছে</button></div>');
    $('#psOk').addEventListener('click', closeModal);
  });
}