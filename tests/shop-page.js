// SHOP PAGE (1 Dec 2026, Siam-er nirdesh) — product page-er upore header
// (logo + naam, Shop link), /shop e-commerce page (category onujai sob
// product), ar product page-er niche similar products.
// Run: node tests/shop-page.js
// Fresh DB each run (backed up to /tmp, restored after). Self-spawning
// server on :3110, IB_TEST_MODE=1 (Graph fake).
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const DB_FILE = path.join(ROOT, 'data', 'inboxbondhu.db');
const BACKUP = '/tmp/ib-shop-page-backup.db';
const PAGE_ID = '61596836051362';
const SECRET = 'testsecret';
const PORT = 3110;
const FEED_URL = 'https://docs.google.com/spreadsheets/d/1R0ZPLuUv87KIAf4qUu5cRddLC6Z_z7CEi_q417kLT2w/export?format=csv';

let pass = 0, fail = 0;
function check(label, cond, extra = '') {
  if (cond) { pass++; console.log(`PASS ${label}`); }
  else { fail++; console.log(`FAIL ${label} ${extra ? '— ' + String(extra).slice(0, 220) : ''}`); }
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

(async () => {
  let child = null, childOut = '';
  try {
    try { if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, BACKUP); } catch (_) {}
    try { fs.unlinkSync(DB_FILE); } catch (_) {}
    child = spawn('node', ['server.js'], { cwd: ROOT,
      env: { ...process.env, IB_TEST_MODE: '1', FACEBOOK_APP_SECRET: SECRET, FACEBOOK_APP_ID: '1526157972739526', PORT: String(PORT) },
      stdio: 'pipe' });
    child.stdout.on('data', d => { childOut += d; });
    child.stderr.on('data', d => { childOut += d; });
    const BASE = 'http://127.0.0.1:' + PORT;
    let up = false;
    for (let i = 0; i < 30 && !up; i++) {
      try { const r = await fetch(BASE + '/api/config'); if (r.ok) up = true; } catch (_) {}
      if (!up) await sleep(500);
    }
    check('server up', up, childOut.slice(-400));
    if (!up) throw new Error('server did not start:\n' + childOut.slice(-2000));

    const loginRes = await fetch(BASE + '/api/login', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@inboxbondhu.local', password: 'demo1234' }) });
    const login = await loginRes.json();
    const H = { 'x-demo-token': login.token };
    const get = async (p) => { const r = await fetch(BASE + p); return { status: r.status, text: await r.text() }; };
    const api = async (p, opts = {}) => {
      const r = await fetch(BASE + p, { ...opts, headers: { ...(opts.headers || {}), ...H } });
      return { status: r.status, body: await r.json().catch(() => ({})) };
    };

    // ---- Setup: page row + catalog (7 real + 12 demo = 19) ----
    const { DatabaseSync } = require('node:sqlite');
    const tdb = new DatabaseSync(DB_FILE);
    tdb.exec('PRAGMA busy_timeout = 15000');
    tdb.prepare(`INSERT INTO connected_pages (channel,page_id,page_name,page_token,connected_at)
      VALUES ('facebook',?,'StyleNest','TEST_PAGE_TOKEN',datetime('now','localtime'))`).run(PAGE_ID);
    tdb.close();
    const syncRes = await api('/api/products/sync-catalog', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ feedUrl: FEED_URL }) });
    check('catalog sync 7 real products', syncRes.body.ok === true && syncRes.body.synced === 7, JSON.stringify(syncRes.body).slice(0, 200));

    // ---- /shop ----
    let s = await get('/shop');
    check('/shop 200', s.status === 200);
    check('/shop header-e StyleNest naam', /StyleNest/.test(s.text));
    check('/shop header-e Shop link', /href="\/shop"/.test(s.text));
    check('/shop category chip Panjabi', /\/shop\?category=Panjabi/.test(s.text));
    check('/shop Red Panjabi card + daam', /\/product\/15R270360056/.test(s.text) && /৳1873/.test(s.text));
    check('/shop T-Shirt card ache', /\/product\/03Z261201021/.test(s.text));

    s = await get('/shop?category=Panjabi');
    check('/shop?category=Panjabi 200', s.status === 200);
    check('/shop Panjabi filter-e Red ache', /\/product\/15R270360056/.test(s.text));
    check('/shop Panjabi filter-e T-Shirt card nei', !/\/product\/03Z261201021/.test(s.text));
    check('/shop Panjabi chip active', /class="chip on" href="\/shop\?category=Panjabi"/.test(s.text));

    s = await get('/shop?category=NoSuchCategory');
    check('/shop khali category-te empty message', /kono product nei/.test(s.text));

    // ---- /product/:code ----
    s = await get('/product/15R270360056');
    check('/product 200', s.status === 200);
    check('/product header-e Shop link', /href="\/shop"/.test(s.text));
    check('/product purono shop row sorano', !/Official shop page/.test(s.text));
    check('/product similar section ache', /SIMILAR PRODUCTS/.test(s.text));
    check('/product similar-e Light Olive (ek-i category)', /\/product\/21072600002/.test(s.text));
    check('/product similar-e nijer card nei', !/simcard" href="\/product\/15R270360056"/.test(s.text));

    s = await get('/product/03Z261201021');
    check('/product T-Shirt-eo similar section', /SIMILAR PRODUCTS/.test(s.text));
    check('/product T-Shirt similar onno category diye vore', /\/product\/15R270360056/.test(s.text));

    s = await get('/product/999999');
    check('/product ochena code 404', s.status === 404);

    console.log(`\nshop-page: ${pass} PASS, ${fail} FAIL`);
    process.exitCode = fail ? 1 : 0;
  } catch (e) {
    console.log('ERROR', e && e.message || e);
    process.exitCode = 1;
  } finally {
    if (child) { try { child.kill('SIGTERM'); } catch (_) {} }
    await sleep(300);
    try { if (fs.existsSync(BACKUP)) { fs.copyFileSync(BACKUP, DB_FILE); fs.unlinkSync(BACKUP); } } catch (_) {}
  }
})();
