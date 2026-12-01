// UI redesign verification (Dec 2026) — Node, no browser needed.
// Run: node tests/ui-redesign.js
// (a) emoji in UI chrome is 0 (same Unicode ranges as the baseline count),
//     after removing the documented message-content allowlist — emoji the
//     CUSTOMER receives (emoji picker choices, auto-reply body, broadcast
//     draft text). The allowlist is exact literal substrings, and its size
//     is asserted (17 counted chars) so it cannot silently grow.
// (b) every palette hex is still present unchanged in :root.
// (c) glass tokens exist (backdrop-filter in both stylesheets).
// (d) public/icons.svg exists with the core symbols.
// (e) the Team "Needs attention" row CSS fix from commit 4cfbac8 is intact.
// (f) no feature label was removed (must-keep strings still present).
// Exits non-zero on any failure; prints PASS/FAIL counts.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};

const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u2B00-\u2BFF\u2190-\u21FF\u2300-\u23FF\uFE0F]/gu;
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

// --- (a) emoji in UI chrome -------------------------------------------------
// Message content the customer receives (NOT ui chrome). Exact literals only.
const ALLOWLIST = [
  "['😊', '😂', '❤️', '👍', '🙏', '😍', '🎉', '👏', '🙂', '🌸', '✨', '👌']", // emoji picker choices
  'pathiye dicchi. 😊', // auto-reply body sent to a commenter
  '🎁 Offer! 12 ghontar jonno FREE delivery!', // broadcast draft (textarea default)
  '🎁 12 ghontar jonno FREE delivery!', // broadcast draft (composed message)
  '`🎁 ${p.name}', // broadcast draft with product name
];
const CHROME_FILES = [
  'public/app.js', 'public/notif-row.js',
  'public/index.html', 'public/landing.html', 'public/login.html',
  'public/signup.html', 'public/pages.html',
  'public/styles.css', 'public/site.css',
];
let strippedTotal = 0;
for (const f of CHROME_FILES) {
  let text = read(f);
  for (const lit of ALLOWLIST) {
    const n = text.split(lit).length - 1;
    if (n > 0) {
      strippedTotal += (lit.match(EMOJI_RE) || []).length * n;
      text = text.split(lit).join('');
    }
  }
  const found = text.match(EMOJI_RE) || [];
  check(`(a) no emoji in UI chrome: ${f}`, found.length === 0,
    found.length ? `found ${found.length}: ${[...new Set(found)].join(' ')}` : '');
}
check('(a) message-content allowlist is exactly the documented 17 chars',
  strippedTotal === 17, `stripped=${strippedTotal}`);

// --- (b) palette hexes unchanged in :root -----------------------------------
function rootBlock(css) {
  const m = css.match(/:root\s*\{([^}]*)\}/);
  return m ? m[1] : '';
}
const DASH_HEX = {
  '--accent': '#BEF264', '--accent-600': '#65A30D', '--accent-dark': '#84CC16',
  '--accent-soft': '#F7FEE7', '--accent-soft2': '#ECFCCB', '--sidebar-bg': '#FFFFFF',
  '--sidebar-text': '#3F3F46', '--sidebar-muted': '#8B8B90', '--bg': '#FAF8F4',
  '--surface': '#FFFFFF', '--surface-muted': '#F7F5F0', '--text': '#191820',
  '--muted': '#6B6B70', '--border': '#E7E3DB', '--border-strong': '#D9D4C9',
  '--green': '#16A34A', '--green-soft': '#DCFCE7', '--red': '#DC2626',
  '--red-soft': '#FEE2E2', '--amber': '#B45309', '--amber-soft': '#FEF3C7',
  '--blue': '#2563EB', '--blue-soft': '#DBEAFE',
};
const SITE_HEX = {
  '--bg': '#08090A', '--panel': '#0E0F10', '--panel2': '#141618', '--lime': '#C3F53C',
  '--lime-dim': '#A7D234', '--text': '#F3F6F2', '--muted': '#9AA0A6',
  '--border': '#232527', '--border2': '#2E3134', '--cream': '#F7F5F0',
  '--cream-input': '#FFFDFA', '--cream-text': '#191820', '--cream-muted': '#6B6A66',
  '--chat-bg': '#F0F0F0',
};
const dashRoot = rootBlock(read('public/styles.css'));
for (const [k, v] of Object.entries(DASH_HEX)) {
  check(`(b) styles.css :root ${k}=${v}`, new RegExp(k.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&') + '\\s*:\\s*' + v + '\\b', 'i').test(dashRoot));
}
check('(b) styles.css :root --radius still 10px', /--radius\s*:\s*10px/.test(dashRoot));
const siteRoot = rootBlock(read('public/site.css'));
for (const [k, v] of Object.entries(SITE_HEX)) {
  check(`(b) site.css :root ${k}=${v}`, new RegExp(k.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&') + '\\s*:\\s*' + v + '\\b', 'i').test(siteRoot));
}
check('(b) site.css :root --radius still 14px', /--radius\s*:\s*14px/.test(siteRoot));

// --- (c) glass tokens ---------------------------------------------------------
check('(c) backdrop-filter in styles.css', /backdrop-filter\s*:/.test(read('public/styles.css')));
check('(c) backdrop-filter in site.css', /backdrop-filter\s*:/.test(read('public/site.css')));
check('(c) glass tokens in styles.css :root', /--glass-bg\s*:/.test(read('public/styles.css')));
check('(c) glass tokens in site.css :root', /--glass-bg\s*:/.test(read('public/site.css')));

// --- (d) icon sprite ----------------------------------------------------------
const spritePath = path.join(ROOT, 'public/icons.svg');
check('(d) public/icons.svg exists', fs.existsSync(spritePath));
if (fs.existsSync(spritePath)) {
  const sprite = read('public/icons.svg');
  for (const name of ['inbox', 'bell', 'check', 'x', 'search', 'settings', 'chat', 'star', 'truck', 'clock']) {
    check(`(d) icons.svg has #ic-${name}`, sprite.includes(`id="ic-${name}"`));
  }
  const count = (sprite.match(/<symbol /g) || []).length;
  check('(d) icons.svg has 60+ symbols', count >= 60, `count=${count}`);
  check('(d) icons use 24x24 viewBox', /viewBox="0 0 24 24"/.test(sprite));
  // Every <use href="icons.svg#..."> in static HTML must resolve to a real
  // symbol — a bare #name href (symbols are ic-name) renders an empty icon.
  const htmlHrefs = [...new Set(['index.html', 'landing.html', 'login.html', 'signup.html', 'pages.html']
    .flatMap(f => [...read('public/' + f).matchAll(/icons\.svg#([A-Za-z0-9-]+)/g)].map(m => m[1])))];
  check('(d) static HTML uses icon hrefs', htmlHrefs.length > 0, `count=${htmlHrefs.length}`);
  for (const h of htmlHrefs) {
    check(`(d) HTML icon href icons.svg#${h} resolves`, sprite.includes(`id="${h}"`));
  }
}

// --- (e) Team row fix intact --------------------------------------------------
const css = read('public/styles.css');
check('(e) .notif-row keeps flex-wrap:wrap',
  /\.notif-row\s*\{[^}]*flex-wrap\s*:\s*wrap/.test(css));
check('(e) .notif-main keeps flex:1 1 220px',
  /\.notif-main\s*\{[^}]*flex\s*:\s*1\s+1\s+220px/.test(css));
check('(e) ≤760px: .notif-main gets its own full-width line',
  /@media\s*\(max-width:\s*760px\)[\s\S]*?\.notif-main\s*\{[^}]*flex\s*:\s*1\s+1\s+100%/.test(css));
check('(e) ≤760px: .notif-actions get their own line',
  /@media\s*\(max-width:\s*760px\)[\s\S]*?\.notif-actions\s*\{[^}]*flex\s*:\s*1\s+1\s+100%/.test(css));
check('(e) phone topbar buttons stay on one line',
  /\.topbar-right \.btn\{[^}]*white-space:\s*nowrap/.test(css));
check('(e) phone install banner stacks instead of squeezing',
  /\.install-banner\{[^}]*flex-wrap:\s*wrap/.test(css));

// --- (f) no feature label removed ----------------------------------------------
const appJs = read('public/app.js');
const indexHtml = read('public/index.html');
const notifRowJs = read('public/notif-row.js');
for (const s of ['Needs attention', 'Open chat', 'Done', 'Inbox', 'Orders', 'Products', 'Settings']) {
  check(`(f) label kept: "${s}"`, appJs.includes(s) || indexHtml.includes(s) || notifRowJs.includes(s));
}
// no literal "ICON." text leaked into rendered HTML (tokenizer corruption guard)
check('(f) no literal ICON. text in app.js templates',
  !/["'>]ICON\.[a-zA-Z]+/.test(appJs) && !/'ICON\.[a-zA-Z]+/.test(appJs));

console.log(`\nui-redesign: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
