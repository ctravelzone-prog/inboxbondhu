// Facebook one-click import test — mocked page posts (fixture in server.js:
// panjabi + saree + shoes with price, 1 product post with NO price,
// 2 non-product posts) + mocked Gemini brain for categorization.
// Usage: node tests/facebook-import.js
process.env.IB_TEST_MODE = '1';
process.env.PORT = '3461';
process.env.FACEBOOK_APP_SECRET = 'testsecret';
const fs = require('fs');
const http = require('http');
const { DatabaseSync } = require('node:sqlite');
const DB_PATH = require('path').join(__dirname, '..', 'data', 'inboxbondhu.db');
const BACKUP = '/tmp/ib-import-live-backup.db';
if (fs.existsSync(DB_PATH)) fs.copyFileSync(DB_PATH, BACKUP);
try { fs.unlinkSync(DB_PATH); } catch (_) {}
try { fs.unlinkSync(DB_PATH + '-journal'); } catch (_) {}
const restoreLiveDb = () => {
  try { if (fs.existsSync(BACKUP)) fs.copyFileSync(BACKUP, DB_PATH); } catch (_) {}
  try { fs.unlinkSync(DB_PATH + '-journal'); } catch (_) {}
};

let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// --- Mock Gemini (test-only classifier: keyword-based, like the real brain
// would decide from the post text itself) ---
const mock = http.createServer((req, res) => {
  let body = '';
  req.on('data', c => { body += c; });
  req.on('end', () => {
    const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.url.startsWith('/gemini/v1beta/models/') && req.url.includes(':generateContent')) {
      let userText = '';
      try {
        const j = JSON.parse(body);
        userText = (((j.contents || [])[0] || {}).parts || []).map(p => p.text || '').join('\n');
      } catch (_) {}
      // POSTS list: "1. <name>\n   <desc>\n2. ..." — classify each entry.
      const entries = [];
      const chunks = userText.split(/\n(?=\d+\. )/);
      for (const ch of chunks) {
        const m = ch.match(/^(\d+)\.\s*([\s\S]*)$/);
        if (!m) continue;
        const text = m[2].toLowerCase();
        const name = m[2].split('\n')[0].trim();
        if (/panjabi/.test(text)) entries.push({ is_product: true, category: 'Panjabi', name });
        else if (/saree/.test(text)) entries.push({ is_product: true, category: 'Saree', name });
        else if (/shoes/.test(text)) entries.push({ is_product: true, category: 'Shoes', name });
        else entries.push({ is_product: false, category: 'General', name });
      }
      return send(200, { candidates: [{ content: { parts: [{ text: JSON.stringify({ items: entries }) }] } }] });
    }
    if (req.url === '/gemini/v1beta/models') {
      return send(200, { models: [{ name: 'models/gemini-flash-latest', supportedGenerationMethods: ['generateContent'] }] });
    }
    return send(404, { error: 'mock: unknown route ' + req.url });
  });
});

const BASE = 'http://127.0.0.1:3461';
let token = '';
const api = async (method, path, body) => {
  const r = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', 'x-demo-token': token },
    body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};
const insertPageRow = () => {
  for (let i = 0; i < 10; i++) {
    try {
      const db = new DatabaseSync(DB_PATH);
      db.prepare(`INSERT OR REPLACE INTO connected_pages
        (channel, page_id, page_name, page_token, connected_at)
        VALUES ('facebook','61596836051362','StyleNest','TEST_PAGE_TOKEN', datetime('now','localtime'))`).run();
      db.close();
      return true;
    } catch (e) { if (!/busy|locked/i.test(String(e && e.message))) throw e; }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
  }
  return false;
};

(async () => {
  await new Promise(r => mock.listen(0, '127.0.0.1', r));
  const MPORT = mock.address().port;
  delete process.env.GROQ_API_KEY; delete process.env.GROQ_API_BASE;
  process.env.GEMINI_API_KEY = 'testkey';
  process.env.GEMINI_API_BASE = `http://127.0.0.1:${MPORT}/gemini`;

  require('../server');
  for (let i = 0; i < 30; i++) {
    try { const r = await fetch(BASE + '/api/config'); if (r.ok) break; } catch (_) {}
    await sleep(500);
  }
  check('page row inserted', insertPageRow());
  const login = await (await fetch(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@inboxbondhu.local', password: 'demo1234' }) })).json();
  token = login.token || '';
  check('login ok', !!token);

  // 1. Preview: 4 product candidates, 2 non-product skipped.
  const prev = (await api('GET', '/api/products/import-preview')).json;
  check('preview ok', prev.ok === true, JSON.stringify(prev).slice(0, 200));
  const cands = prev.candidates || [];
  check('preview shows 4 product posts', cands.length === 4, 'got ' + cands.length);
  check('preview skips 2 non-product posts', prev.skipped === 2, 'skipped=' + prev.skipped);
  const byId = Object.fromEntries(cands.map(c => [c.post_id, c]));
  check('panjabi category + price 1873', byId.post_1 && byId.post_1.category === 'Panjabi' && byId.post_1.price === 1873, JSON.stringify(byId.post_1 || null));
  check('saree category + price 2850', byId.post_3 && byId.post_3.category === 'Saree' && byId.post_3.price === 2850, JSON.stringify(byId.post_3 || null));
  check('shoes category + price 2400', byId.post_4 && byId.post_4.category === 'Shoes' && byId.post_4.price === 2400, JSON.stringify(byId.post_4 || null));
  check('no-price product post shown with price null', byId.post_6 && byId.post_6.category === 'Panjabi' && (byId.post_6.price === null || byId.post_6.price === undefined), JSON.stringify(byId.post_6 || null));
  check('brain was used (not brain_down)', prev.brain_down !== true, 'brain_down=' + prev.brain_down);

  // 2. Save with the no-price item missing a price -> it is blocked, others import.
  const save1 = (await api('POST', '/api/products/import-save', { items: [
    { post_id: 'post_1', name: 'Red Handloom Panjabi', price: 1873, category: 'Panjabi', description: 'Premium handloom', photo: 'https://example.com/red.jpg' },
    { post_id: 'post_3', name: 'Blue Silk Saree', price: 2850, category: 'Saree', description: 'Premium silk', photo: 'https://example.com/saree.jpg' },
    { post_id: 'post_4', name: 'Leather Shoes', price: 2400, category: 'Shoes', description: 'Comfortable', photo: 'https://example.com/shoes.jpg' },
    { post_id: 'post_6', name: 'White Cotton Panjabi', category: 'Panjabi', description: 'Soft cotton', photo: 'https://example.com/white.jpg' },
  ] })).json;
  check('missing-price blocks 1 item', (save1.blocked || []).length === 1 && (save1.blocked[0] || {}).post_id === 'post_6', JSON.stringify(save1));
  check('priced items import (3)', (save1.imported || []).length === 3, JSON.stringify(save1));

  // 3. Fill the price -> the blocked item now imports.
  const save2 = (await api('POST', '/api/products/import-save', { items: [
    { post_id: 'post_6', name: 'White Cotton Panjabi', price: 1477, category: 'Panjabi', description: 'Soft cotton', photo: 'https://example.com/white.jpg' },
  ] })).json;
  check('price filled -> imports', (save2.imported || []).length === 1 && (save2.blocked || []).length === 0, JSON.stringify(save2));

  // 4. Duplicate import is a no-op.
  const save3 = (await api('POST', '/api/products/import-save', { items: [
    { post_id: 'post_1', name: 'Red Handloom Panjabi', price: 1873, category: 'Panjabi', photo: 'https://example.com/red.jpg' },
  ] })).json;
  check('duplicate import is a no-op', (save3.imported || []).length === 0 && (save3.skipped || []).length === 1, JSON.stringify(save3));
  const prev2 = (await api('GET', '/api/products/import-preview')).json;
  check('preview empty after full import', (prev2.candidates || []).length === 0, 'got ' + (prev2.candidates || []).length);

  // 5. Imported products are real shop products with the user-set price,
  // and the AI brain's catalog (shopProducts) sees them.
  const all = (await api('GET', '/api/products')).json;
  const list = Array.isArray(all) ? all : (all.products || []);
  const saree = list.find(p => p.code === 'WEB-PAGE-post_3');
  check('imported saree in Products (source facebook, 2850, Saree)',
    !!saree && saree.source === 'facebook' && Number(saree.price) === 2850 && saree.category === 'Saree', JSON.stringify(saree || null));
  const wp = list.find(p => p.code === 'WEB-PAGE-post_6');
  check('imported white panjabi price 1477', !!wp && Number(wp.price) === 1477, JSON.stringify(wp || null));
  const brain = require('../ai-brain');
  const db = new DatabaseSync(DB_PATH);
  const shop = brain.shopProducts(db);
  db.close();
  check('brain catalog includes imported saree at 2850',
    shop.some(p => p.code === 'WEB-PAGE-post_3' && Number(p.price) === 2850), 'shop=' + shop.length);

  console.log(`\nfacebook-import: ${pass} passed, ${fail} failed`);
  restoreLiveDb();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('CRASH:', e); restoreLiveDb(); process.exit(1); });
