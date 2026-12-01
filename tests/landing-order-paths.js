// Branded product landing page + two order paths test.
// Card payload (webhook -> outbox log), /product/:code branding + gallery,
// public Buy Now submit (no auth) + double-submit idempotency.
// Usage: node tests/landing-order-paths.js
process.env.IB_TEST_MODE = '1';
process.env.PORT = '3463';
process.env.FACEBOOK_APP_SECRET = 'testsecret';
const crypto = require('crypto');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const DB_PATH = require('path').join(__dirname, '..', 'data', 'inboxbondhu.db');
const BACKUP = '/tmp/ib-landing-live-backup.db';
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
const BASE = 'http://127.0.0.1:3463';
const PAGE_ID = '61596836051362';
const PSID = 'test-psid-landing';
let token = '';
const api = async (method, path, body) => {
  const r = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', 'x-demo-token': token },
    body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};
const sign = (body) => 'sha256=' + crypto.createHmac('sha256', 'testsecret').update(body).digest('hex');
async function sendWebhook(text) {
  const payload = JSON.stringify({ object: 'page', entry: [{ id: PAGE_ID, messaging: [{
    sender: { id: PSID }, recipient: { id: PAGE_ID }, timestamp: Date.now(),
    message: { mid: 'm' + Date.now() + Math.random(), text },
  }] }] });
  const r = await fetch(BASE + '/webhook/facebook', { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sign(payload) }, body: payload });
  return r.status;
}
const outbox = () => {
  try { return fs.readFileSync('/tmp/ib-outbox.log', 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); }
  catch (_) { return []; }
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
const orderCount = (num) => {
  const db = new DatabaseSync(DB_PATH);
  const row = db.prepare('SELECT COUNT(*) c FROM orders WHERE order_number=?').get(num);
  db.close();
  return row ? Number(row.c) : 0;
};

(async () => {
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

  // Fresh DB-te catalog thake na — sheet theke sync koro (smoke test-er moto).
  const sync = (await api('POST', '/api/products/sync-catalog', { feedUrl: 'https://docs.google.com/spreadsheets/d/1R0ZPLuUv87KIAf4qUu5cRddLC6Z_z7CEi_q417kLT2w/export?format=csv' })).json;
  check('sync-catalog returns synced 7', sync.ok === true && sync.synced === 7, JSON.stringify(sync).slice(0, 160));

  // 1. Landing page: no auth, correct product + THIS shop's branding.
  let r = await fetch(BASE + '/product/15R270360056');
  let html = await r.text();
  check('landing page 200 + Red Handloom + price', r.status === 200 && html.includes('Red Handloom') && html.includes('1873'), 'status=' + r.status);
  check('landing page shows connected page name StyleNest', html.includes('StyleNest'), html.slice(0, 300));
  check('landing page shows page logo (graph picture)', html.includes('graph.facebook.com') && html.includes('61596836051362'), html.slice(0, 300));
  check('landing page has Chat-ask + Buy Now', html.includes('Chat-এ জিজ্ঞেস করুন') && html.includes('Buy Now'), html.slice(0, 300));
  check('landing page Chat link goes to this page (m.me)', html.includes('m.me/61596836051362'), html.slice(0, 300));

  // 2. Missing product -> 404 with this shop's branding, never another shop's.
  r = await fetch(BASE + '/product/NOPE999');
  html = await r.text();
  check('missing product 404 + layout + StyleNest branding', r.status === 404 && html.includes('Product pawa jay ni') && html.includes('StyleNest'), 'status=' + r.status);

  // 3. Gallery product: 3 photos -> main = first, 3 thumbnails.
  const gallery = (await api('POST', '/api/products', { name: 'Gallery Panjabi', price: 1500, category: 'Panjabi', stock: 5,
    photos: ['https://example.com/g1.jpg', 'https://example.com/g2.jpg', 'https://example.com/g3.jpg'] })).json;
  check('gallery product created', !!gallery && gallery.id, JSON.stringify(gallery).slice(0, 120));
  r = await fetch(BASE + '/product/' + gallery.code);
  html = await r.text();
  check('gallery shows all 3 photos + thumbnails', html.includes('g1.jpg') && html.includes('g2.jpg') && html.includes('g3.jpg') && html.includes('thumb'), html.slice(0, 300));

  // 4. Public Buy Now: no auth, creates exactly 1 order with bill + tracking.
  // (Field contract = the page's own form: product_id + customer_name.)
  const buyBody = { product_id: gallery.id, customer_name: 'Test Buyer', phone: '01712345678', address: 'House 12, Road 5, Dhanmondi, Dhaka' };
  const buy1 = (await api('POST', '/api/public/orders', buyBody)).json;
  check('public Buy Now creates order', !!buy1 && !!buy1.order && buy1.order.order_number && buy1.bill && Number(buy1.bill.total) === 1570, JSON.stringify(buy1).slice(0, 200));
  check('Buy Now returns tracking link', !!buy1 && typeof buy1.trackingUrl === 'string' && buy1.trackingUrl.startsWith('/o/'), JSON.stringify(buy1).slice(0, 200));
  check('Buy Now returns bill', !!buy1 && buy1.bill && Number(buy1.bill.total) === 1570, JSON.stringify(buy1).slice(0, 200));
  const buy2 = (await api('POST', '/api/public/orders', buyBody)).json;
  check('double-submit returns SAME order number', !!buy2 && buy2.order && buy1.order && buy2.order.order_number === buy1.order.order_number, JSON.stringify(buy2).slice(0, 200));
  check('double-submit created only 1 order row', !!buy1.order && orderCount(buy1.order.order_number) === 1, 'count=' + (buy1.order ? orderCount(buy1.order.order_number) : 'no-order'));
  const buyBad = await api('POST', '/api/public/orders', { ...buyBody, address: 'Dhaka' });
  check('incomplete address (Dhaka only) rejected', buyBad.status === 400, 'status=' + buyBad.status);

  // 5. Card payload via webhook: default_action web_url + Buy Now web_url +
  // "এটি নিতে চাই" postback (brain down here -> rule carousel 4b).
  try { fs.unlinkSync('/tmp/ib-outbox.log'); } catch (_) {}
  console.log('webhook status:', await sendWebhook('panjabi lagbe'));
  await sleep(6000);
  const box = outbox();
  const bodies = box.map(e => { try { return JSON.parse(e.body); } catch (_) { return {}; } }).filter(b => b && typeof b === 'object');
  const generic = bodies.filter(b => b.message && b.message.attachment && b.message.attachment.type === 'template'
    && b.message.attachment.payload && b.message.attachment.payload.template_type === 'generic');
  check('webhook sent a generic carousel', generic.length >= 1, 'outbox=' + box.length + ' generic=' + generic.length);
  if (generic.length) {
    const els = generic[0].message.attachment.payload.elements || [];
    check('carousel has 3-5 cards', els.length >= 3 && els.length <= 5, 'elements=' + els.length);
    const first = els[0] || {};
    check('card has default_action web_url to its product page',
      !!(first.default_action && first.default_action.type === 'web_url' && /\/product\//.test(first.default_action.url || '')), JSON.stringify(first.default_action || null));
    const btns = (first.buttons || []).map(b => (b.title || '') + ':' + (b.type || ''));
    check('card has Buy Now web_url button', btns.some(b => b.startsWith('Buy Now:web_url')), JSON.stringify(btns));
    check('card keeps "এটি নিতে চাই" postback', btns.some(b => b.includes('এটি নিতে চাই') && b.includes('postback')), JSON.stringify(btns));
  } else {
    check('carousel has 3-5 cards', false, 'no generic template in outbox');
    check('card has default_action web_url to its product page', false, 'no generic template in outbox');
    check('card has Buy Now web_url button', false, 'no generic template in outbox');
    check('card keeps "এটি নিতে চাই" postback', false, 'no generic template in outbox');
  }

  console.log(`\nlanding-order-paths: ${pass} passed, ${fail} failed`);
  restoreLiveDb();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('CRASH:', e); restoreLiveDb(); process.exit(1); });
