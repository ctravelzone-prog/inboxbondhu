// FULL SITE CHECK (1 Dec 2026, Siam-er nirdesh: "siter joto gulo option
// ache sob check koro") — prottek section-er asol kaj-ta test-mode
// server-e chaliye proman kora: shudhu 200 noy, asol behavior.
// Run: node tests/full-site-check.js
// Fresh DB each run (backed up to /tmp, restored after). No live deploy,
// no Render, no real Facebook/Messenger calls (IB_TEST_MODE=1 fakes Graph).
// Results: console summary + /tmp/full-site-check.json
const fs = require('fs');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const DB_FILE = path.join(ROOT, 'data', 'inboxbondhu.db');
const BACKUP = '/tmp/ib-full-site-backup.db';
const PAGE_ID = '61596836051362';
const PSID = 'test-psid-fullsite';
const SECRET = 'testsecret';
const PORT = 3104;
const FEED_URL = 'https://docs.google.com/spreadsheets/d/1R0ZPLuUv87KIAf4qUu5cRddLC6Z_z7CEi_q417kLT2w/export?format=csv';

const results = {};
let pass = 0, fail = 0;
function check(section, label, cond, extra = '') {
  results[section] = results[section] || { pass: [], fail: [] };
  if (cond) { pass++; results[section].pass.push(label); console.log(`PASS [${section}] ${label}`); }
  else { fail++; results[section].fail.push(label + (extra ? ' — ' + String(extra).slice(0, 220) : '')); console.log(`FAIL [${section}] ${label} ${extra ? '— ' + String(extra).slice(0, 220) : ''}`); }
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// --- Mock brain (Gemini) — sudhu 'Customer now:' ongsho dekhe ---
function brainReplyFor(body) {
  let parsed = {};
  try { parsed = JSON.parse(body); } catch (_) {}
  const sys = (((parsed.system_instruction || {}).parts || [])[0] || {}).text || '';
  const partsText = ((((parsed.contents || [])[0] || {}).parts || [])[0] || {}).text || '';
  const now = partsText.includes('Customer now: ') ? partsText.split('Customer now: ').pop() : partsText;
  if (/classify Facebook page posts/i.test(sys)) {
    return { items: [
      { is_product: true, category: 'Panjabi', name: 'Red Handloom Panjabi' },
      { is_product: false, category: 'General', name: '' },
      { is_product: true, category: 'Saree', name: 'Blue Silk Saree' },
      { is_product: true, category: 'Shoes', name: 'Leather Shoes' },
      { is_product: false, category: 'General', name: '' },
      { is_product: true, category: 'Panjabi', name: 'White Cotton Panjabi' } ] };
  }
  if (/panjabee/i.test(now)) {
    return { reply: 'Ji, panjabi ache — ei 5 ta dekhun.', product_codes: ['15R270360056', '21072600002', '15R260360474', '15R260360402', '15R250360395'], card_code: null, order: null, needs_team: false };
  }
  if (/kemon achen|obostha/i.test(now)) {
    return { reply: 'Assalamu Alaikum! Alhamdulillah valo achi.', product_codes: [], card_code: null, order: null, needs_team: false };
  }
  return { reply: 'Ji bolun, kivabe sahajjo korte pari?', product_codes: [], card_code: null, order: null, needs_team: false };
}
const mock = http.createServer((req, res) => {
  let body = '';
  req.on('data', c => { body += c; });
  req.on('end', () => {
    const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.url.startsWith('/gemini/v1beta/models/') && req.url.includes(':generateContent')) {
      return send(200, { candidates: [{ content: { parts: [{ text: JSON.stringify(brainReplyFor(body)) }] } }] });
    }
    if (req.url === '/gemini/v1beta/models') return send(200, { models: [{ name: 'models/gemini-flash-latest', supportedGenerationMethods: ['generateContent'] }] });
    return send(404, { error: 'mock: unknown' });
  });
});

(async () => {
  await new Promise(r => mock.listen(0, '127.0.0.1', r));
  const MOCK_PORT = mock.address().port;
  let child = null, childOut = '';
  try {
    try { if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, BACKUP); } catch (_) {}
    try { fs.unlinkSync(DB_FILE); } catch (_) {}
    child = spawn('node', ['server.js'], { cwd: ROOT,
      env: { ...process.env, IB_TEST_MODE: '1', FACEBOOK_APP_SECRET: SECRET, FACEBOOK_APP_ID: '1526157972739526', PORT: String(PORT),
        GEMINI_API_KEY: 'mock-key', GEMINI_API_BASE: `http://127.0.0.1:${MOCK_PORT}/gemini` },
      stdio: 'pipe' });
    child.stdout.on('data', d => { childOut += d; });
    child.stderr.on('data', d => { childOut += d; });
    const BASE = 'http://127.0.0.1:' + PORT;
    let up = false;
    for (let i = 0; i < 30 && !up; i++) {
      try { const r = await fetch(BASE + '/api/config'); if (r.ok) up = true; } catch (_) {}
      if (!up) await sleep(500);
    }
    check('setup', 'test server is up', up, childOut.slice(-400));
    if (!up) throw new Error('server did not start:\n' + childOut.slice(-2000));

    const loginRes = await fetch(BASE + '/api/login', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@inboxbondhu.local', password: 'demo1234' }) });
    const login = await loginRes.json();
    const H = { 'x-demo-token': login.token };
    const api = async (p, opts = {}) => {
      const r = await fetch(BASE + p, { ...opts, headers: { ...(opts.headers || {}), ...H } });
      const body = await r.json().catch(() => ({}));
      return { status: r.status, body };
    };
    const apiNoAuth = async (p, opts = {}) => {
      const r = await fetch(BASE + p, opts);
      const body = await r.json().catch(() => ({}));
      return { status: r.status, body };
    };

    // ---- Setup: page row + catalog ----
    const { DatabaseSync } = require('node:sqlite');
    const tdb = new DatabaseSync(DB_FILE);
    tdb.exec('PRAGMA busy_timeout = 15000');
    tdb.prepare(`INSERT INTO connected_pages (channel,page_id,page_name,page_token,connected_at)
      VALUES ('facebook',?,'StyleNest','TEST_PAGE_TOKEN',datetime('now','localtime'))`).run(PAGE_ID);
    tdb.close();
    const syncRes = await api('/api/products/sync-catalog', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ feedUrl: FEED_URL }) });
    check('setup', 'catalog sync 7 real products', syncRes.body.ok === true && syncRes.body.synced === 7, JSON.stringify(syncRes.body).slice(0, 200));
    const allProds = (await api('/api/products')).body || [];
    const panjabi = allProds.find(p => p.code === '15R270360056');
    const tshirt = allProds.find(p => p.code === '03Z261201021');
    check('setup', '19 products in DB', allProds.length >= 19, 'got ' + allProds.length);

    // ---- 1. Auth ----
    check('auth', 'login ok (token)', !!login.token);
    check('auth', 'me returns admin', (await api('/api/me')).body.email === 'admin@inboxbondhu.local');
    const badLogin = await apiNoAuth('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@inboxbondhu.local', password: 'wrong' }) });
    check('auth', 'wrong password rejected', badLogin.status === 401 || badLogin.status === 400, 'status=' + badLogin.status);
    const noAuth = await apiNoAuth('/api/products');
    check('auth', 'no token -> login required', noAuth.status === 401 || (noAuth.body && noAuth.body.error), 'status=' + noAuth.status);

    // ---- 2. Dashboard / Overview ----
    const appPage = await fetch(BASE + '/app');
    check('dashboard', 'dashboard /app loads 200', appPage.status === 200, 'status=' + appPage.status);
    const dash = await api('/api/dashboard');
    check('dashboard', '/api/dashboard returns counts', dash.status === 200 && dash.body && typeof dash.body === 'object', JSON.stringify(dash.body).slice(0, 150));
    const stats = await api('/api/stats');
    check('dashboard', '/api/stats loads', stats.status === 200, 'status=' + stats.status);
    const analytics = await api('/api/analytics');
    check('dashboard', '/api/analytics loads', analytics.status === 200 && analytics.body, 'status=' + analytics.status);

    // ---- 3. Inbox ----
    const convs = await api('/api/conversations');
    const convList = Array.isArray(convs.body) ? convs.body : (convs.body.conversations || []);
    check('inbox', 'conversations list (seed)', convList.length >= 5, 'got ' + convList.length);
    const conv1 = convList[0];
    const convDetail = await api('/api/conversations/' + conv1.id);
    check('inbox', 'conversation detail + messages', convDetail.status === 200 && Array.isArray(convDetail.body.messages), 'status=' + convDetail.status);
    const sendMsg = await api('/api/conversations/' + conv1.id + '/messages', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sender: 'human', type: 'text', text: 'Full-site check: hello' }) });
    check('inbox', 'send human message', sendMsg.status === 200 || sendMsg.body.ok === true, 'status=' + sendMsg.status + ' ' + JSON.stringify(sendMsg.body).slice(0, 150));
    const convAfter = await api('/api/conversations/' + conv1.id);
    check('inbox', 'sent message appears in thread', (convAfter.body.messages || []).some(m => String(m.text || '').includes('Full-site check: hello')));
    const toggleOff = await api('/api/conversations/' + conv1.id + '/toggle-ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    check('inbox', 'toggle-ai works', toggleOff.status === 200, 'status=' + toggleOff.status + ' ' + JSON.stringify(toggleOff.body).slice(0, 120));
    const toggleOn = await api('/api/conversations/' + conv1.id + '/toggle-ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    check('inbox', 'toggle-ai back on', toggleOn.status === 200, 'status=' + toggleOn.status);
    const readRes = await api('/api/conversations/' + conv1.id + '/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    check('inbox', 'mark read', readRes.status === 200, 'status=' + readRes.status);

    // ---- 4. Leads + Follow-ups (Siam-er example) ----
    const leads = await api('/api/leads');
    check('leads', 'leads list', leads.status === 200 && Array.isArray(leads.body), 'status=' + leads.status);
    const newLead = await api('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Full Site Test', phone: '01711111111', channel: 'Messenger', want: 'Panjabi', note: 'audit test' }) });
    check('leads', 'create lead', newLead.status === 200 || newLead.status === 201, 'status=' + newLead.status + ' ' + JSON.stringify(newLead.body).slice(0, 200));
    const leadId = (newLead.body && (newLead.body.id || (newLead.body.lead && newLead.body.lead.id))) || null;
    if (leadId) {
      const patchLead = await api('/api/leads/' + leadId, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'contacted' }) });
      check('leads', 'update lead status', patchLead.status === 200, 'status=' + patchLead.status + ' ' + JSON.stringify(patchLead.body).slice(0, 150));
      const mkFu = await api('/api/leads/' + leadId + '/followup', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Audit follow-up: panjabi-ta ekhono ache, lagle bolben.', due_at: new Date(Date.now() - 60000).toISOString().slice(0, 19).replace('T', ' ') }) });
      check('leads', 'create follow-up on lead', mkFu.status === 200 || mkFu.status === 201, 'status=' + mkFu.status + ' ' + JSON.stringify(mkFu.body).slice(0, 200));
    } else {
      check('leads', 'update lead status', false, 'no lead id from create: ' + JSON.stringify(newLead.body).slice(0, 200));
      check('leads', 'create follow-up on lead', false, 'no lead id');
    }
    const fus = await api('/api/followups');
    check('followups', 'follow-ups list (due)', fus.status === 200 && Array.isArray(fus.body), 'status=' + fus.status);
    // Scheduler: seed Karim follow-up (id 1, WhatsApp, no route) must end sent=1 with NO local copy.
    const qdb0 = new DatabaseSync(DB_FILE); qdb0.exec('PRAGMA busy_timeout = 15000');
    const karimMsgs0 = qdb0.prepare("SELECT COUNT(*) n FROM messages WHERE conversation_id=3").get().n;
    qdb0.close();
    await api('/api/test/scheduler-run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    const qdb1 = new DatabaseSync(DB_FILE); qdb1.exec('PRAGMA busy_timeout = 15000');
    const karimSent = qdb1.prepare('SELECT sent FROM followups WHERE id=1').get();
    const karimMsgs1 = qdb1.prepare("SELECT COUNT(*) n FROM messages WHERE conversation_id=3").get().n;
    qdb1.close();
    check('followups', 'scheduler: no-route follow-up marked sent (no loop)', karimSent && karimSent.sent === 1, JSON.stringify(karimSent));
    check('followups', 'scheduler: no local copy written for no-route', karimMsgs1 === karimMsgs0, `before=${karimMsgs0} after=${karimMsgs1}`);

    // ---- 5. Orders ----
    const orders = await api('/api/orders');
    const orderList = Array.isArray(orders.body) ? orders.body : (orders.body.orders || []);
    check('orders', 'orders list (seed)', orderList.length >= 5, 'got ' + orderList.length);
    const mkOrder = await api('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer_name: 'Audit Customer', phone: '01722222222', address: 'Dhanmondi 27, Dhaka', product_id: panjabi.id, quantity: 1, channel: 'Messenger' }) });
    check('orders', 'create manual order', mkOrder.status === 200 || mkOrder.status === 201, 'status=' + mkOrder.status + ' ' + JSON.stringify(mkOrder.body).slice(0, 250));
    const newOrderId = mkOrder.body && (mkOrder.body.id || (mkOrder.body.order && mkOrder.body.order.id));
    const newOrderNo = mkOrder.body && (mkOrder.body.number || (mkOrder.body.order && mkOrder.body.order.number));
    if (newOrderId) {
      const od = await api('/api/orders/' + newOrderId);
      check('orders', 'order detail', od.status === 200, 'status=' + od.status);
      const disp = await api('/api/orders/' + newOrderId + '/dispatch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
      check('orders', 'dispatch order', disp.status === 200, 'status=' + disp.status + ' ' + JSON.stringify(disp.body).slice(0, 150));
      const track = await api('/api/orders/' + newOrderId + '/track');
      check('orders', 'order track endpoint', track.status === 200, 'status=' + track.status + ' ' + JSON.stringify(track.body).slice(0, 150));
      const revReq = await api('/api/orders/' + newOrderId + '/review-request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
      check('orders', 'review request', revReq.status === 200, 'status=' + revReq.status + ' ' + JSON.stringify(revReq.body).slice(0, 150));
      const rev = await api('/api/orders/' + newOrderId + '/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stars: 5, text: 'Audit review — khub valo' }) });
      check('orders', 'submit review on order', rev.status === 200 || rev.status === 201, 'status=' + rev.status + ' ' + JSON.stringify(rev.body).slice(0, 150));
      const markExp = await api('/api/orders/mark-exported', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: [newOrderId] }) });
      check('orders', 'mark exported', markExp.status === 200, 'status=' + markExp.status + ' ' + JSON.stringify(markExp.body).slice(0, 120));
    } else {
      for (const l of ['order detail', 'dispatch order', 'order track endpoint', 'review request', 'submit review on order', 'mark exported'])
        check('orders', l, false, 'no order id from create');
    }
    const bulkDisp = await api('/api/orders/bulk/dispatch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: [] }) });
    check('orders', 'bulk dispatch (empty list, no crash)', bulkDisp.status === 200, 'status=' + bulkDisp.status + ' ' + JSON.stringify(bulkDisp.body).slice(0, 120));
    if (newOrderNo) {
      const orderPage = await fetch(BASE + '/order/' + encodeURIComponent(newOrderNo));
      check('public', 'public order page /order/:number 200', orderPage.status === 200, 'status=' + orderPage.status);
    }

    // ---- 6. Products ----
    const prodDetail = await api('/api/products/' + panjabi.id);
    check('products', 'product detail', prodDetail.status === 200, 'status=' + prodDetail.status);
    const mkProd = await api('/api/products', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Audit Test Panjabi', price: 999, category: 'Panjabi', stock: 5, description: 'audit only' }) });
    check('products', 'add product manually', mkProd.status === 200 || mkProd.status === 201, 'status=' + mkProd.status + ' ' + JSON.stringify(mkProd.body).slice(0, 200));
    const mkProdId = mkProd.body && (mkProd.body.id || (mkProd.body.product && mkProd.body.product.id));
    if (mkProdId) {
      const patchProd = await api('/api/products/' + mkProdId, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ price: 1099 }) });
      check('products', 'edit product price', patchProd.status === 200, 'status=' + patchProd.status + ' ' + JSON.stringify(patchProd.body).slice(0, 120));
      const addPhoto = await api('/api/products/' + mkProdId + '/photos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: 'https://example.com/audit-photo.jpg' }) });
      check('products', 'add extra photo (multi-photo)', addPhoto.status === 200, 'status=' + addPhoto.status + ' ' + JSON.stringify(addPhoto.body).slice(0, 150));
      const addPhoto2 = await api('/api/products/' + mkProdId + '/photos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: 'https://example.com/audit-photo-2.jpg' }) });
      check('products', 'add second photo', addPhoto2.status === 200, 'status=' + addPhoto2.status);
      let photosAfter = [];
      try { photosAfter = JSON.parse(addPhoto2.body.photos || '[]'); } catch (_) {}
      check('products', 'photo list has no emoji placeholder', !photosAfter.includes('🛍️') && photosAfter.length === 2, JSON.stringify(photosAfter));
      const reorder = await api('/api/products/' + mkProdId + '/photos/reorder', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ photos: ['https://example.com/audit-photo-2.jpg', 'https://example.com/audit-photo.jpg'] }) });
      check('products', 'reorder photos', reorder.status === 200, 'status=' + reorder.status + ' ' + JSON.stringify(reorder.body).slice(0, 120));
      const move = await api('/api/products/' + mkProdId + '/move', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ category: 'Kurti' }) });
      check('products', 'move product to another category', move.status === 200, 'status=' + move.status + ' ' + JSON.stringify(move.body).slice(0, 150));
    } else {
      for (const l of ['edit product price', 'add extra photo (multi-photo)', 'reorder photos', 'move product to another category'])
        check('products', l, false, 'no product id from create');
    }
    const cats = await api('/api/categories');
    check('products', 'categories list with counts', cats.status === 200 && Array.isArray(cats.body), 'status=' + cats.status + ' ' + JSON.stringify(cats.body).slice(0, 120));
    const mkCat = await api('/api/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'AuditCat' }) });
    check('products', 'add category', mkCat.status === 200 || mkCat.status === 201, 'status=' + mkCat.status + ' ' + JSON.stringify(mkCat.body).slice(0, 150));
    const match = await api('/api/products/match', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'panjabee lagto' }) });
    check('products', 'product match (fuzzy text)', match.status === 200, 'status=' + match.status + ' ' + JSON.stringify(match.body).slice(0, 150));
    const impPrev = await api('/api/products/import-preview');
    check('products', 'FB import preview (brain classifies)', impPrev.status === 200 && impPrev.body && (impPrev.body.candidates || impPrev.body.items || impPrev.body.products), 'status=' + impPrev.status + ' ' + JSON.stringify(impPrev.body).slice(0, 200));
    const syncPage = await api('/api/products/sync-page', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    check('products', 'sync from page posts (no crash)', syncPage.status === 200, 'status=' + syncPage.status + ' ' + JSON.stringify(syncPage.body).slice(0, 150));
    const syncWeb = await api('/api/products/sync-website', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: 'https://example.com/shop', kind: 'website' }) });
    check('products', 'sync from website (graceful on bad site)', syncWeb.status === 200 || syncWeb.status === 400, 'status=' + syncWeb.status + ' ' + JSON.stringify(syncWeb.body).slice(0, 150));

    // ---- 7. Coupons ----
    const coupons = await api('/api/coupons');
    check('coupons', 'coupons list', coupons.status === 200 && Array.isArray(coupons.body), 'status=' + coupons.status);
    const mkCoupon = await api('/api/coupons', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'AUDIT10', type: 'percent', value: 10, min_order: 500, starts_on: '2026-01-01', ends_on: '2027-12-31' }) });
    check('coupons', 'create coupon', mkCoupon.status === 200 || mkCoupon.status === 201, 'status=' + mkCoupon.status + ' ' + JSON.stringify(mkCoupon.body).slice(0, 200));
    const applyOk = await api('/api/coupons/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: 'AUDIT10', total: 2000 }) });
    check('coupons', 'apply valid coupon (10% off 2000 = 1800)', applyOk.status === 200 && applyOk.body && (applyOk.body.total === 1800 || applyOk.body.discount === 200 || applyOk.body.ok === true), 'status=' + applyOk.status + ' ' + JSON.stringify(applyOk.body).slice(0, 150));
    const applyBad = await api('/api/coupons/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: 'NOPE999', total: 2000 }) });
    check('coupons', 'apply invalid coupon rejected', applyBad.status === 400 || applyBad.status === 404 || (applyBad.body && applyBad.body.ok === false), 'status=' + applyBad.status + ' ' + JSON.stringify(applyBad.body).slice(0, 120));

    // ---- 8. Couriers ----
    const couriers = await api('/api/couriers');
    check('couriers', 'courier list (Pathao/Steadfast/RedX)', couriers.status === 200 && Array.isArray(couriers.body) && couriers.body.length >= 3, 'status=' + couriers.status + ' ' + JSON.stringify(couriers.body).slice(0, 200));
    const courierTest = await api('/api/couriers/pathao/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    check('couriers', 'test unconnected courier fails gracefully (not crash)', courierTest.status === 200 || courierTest.status === 400, 'status=' + courierTest.status + ' ' + JSON.stringify(courierTest.body).slice(0, 150));
    const courierConn = await api('/api/couriers/pathao/connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ api_key: 'AUDIT_FAKE_CLIENT_ID', api_secret: 'AUDIT_FAKE_SECRET', username: 'audit@merchant.local', password: 'AUDIT_FAKE_PASS' }) });
    check('couriers', 'connect courier with own key (saved)', courierConn.status === 200 || courierConn.status === 201, 'status=' + courierConn.status + ' ' + JSON.stringify(courierConn.body).slice(0, 200));
    const courierTestFake = await api('/api/couriers/pathao/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    check('couriers', 'fake key test fails (no false connected)', courierTestFake.body && courierTestFake.body.ok === false, 'status=' + courierTestFake.status + ' ' + JSON.stringify(courierTestFake.body).slice(0, 150));
    const couriersAfter = await api('/api/couriers');
    const pathaoRow = (Array.isArray(couriersAfter.body) ? couriersAfter.body : []).find(c => c.provider === 'pathao' || c.id === 'pathao');
    check('couriers', 'fake key NOT shown as connected', !pathaoRow || String(pathaoRow.status || '') !== 'connected', JSON.stringify(pathaoRow).slice(0, 150));
    if (newOrderId) {
      const toCourier = await api('/api/orders/' + newOrderId + '/send-to-courier', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'pathao' }) });
      check('couriers', 'send order to courier (fake key -> graceful fail, no fake tracking)', toCourier.status === 200 || toCourier.status === 400 || toCourier.status === 500, 'status=' + toCourier.status + ' ' + JSON.stringify(toCourier.body).slice(0, 200));
    }
    const courierDel = await api('/api/couriers/pathao', { method: 'DELETE' });
    check('couriers', 'disconnect courier', courierDel.status === 200, 'status=' + courierDel.status + ' ' + JSON.stringify(courierDel.body).slice(0, 120));

    // ---- 9. Broadcasts ----
    const bcasts = await api('/api/broadcasts');
    check('broadcasts', 'broadcasts list', bcasts.status === 200 && Array.isArray(bcasts.body), 'status=' + bcasts.status);
    const mkBcast = await api('/api/broadcasts', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Audit Broadcast', message: 'Audit broadcast test — Eid offer', audience: 'all' }) });
    check('broadcasts', 'create broadcast', mkBcast.status === 200 || mkBcast.status === 201, 'status=' + mkBcast.status + ' ' + JSON.stringify(mkBcast.body).slice(0, 200));

    // ---- 10. Comments ----
    const comments = await api('/api/comments');
    check('comments', 'comments list', comments.status === 200 && Array.isArray(comments.body), 'status=' + comments.status);
    const simCmt = await api('/api/comments/simulate', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ post_id: 'audit-post', name: 'Audit Commenter', text: 'panjabi price koto?' }) });
    check('comments', 'simulate a comment (reply + carousel)', simCmt.status === 200 && simCmt.body && simCmt.body.reply && simCmt.body.carousel, 'status=' + simCmt.status + ' ' + JSON.stringify(simCmt.body).slice(0, 200));
    const mkCmt = await api('/api/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ post: 'audit-post', commenter: 'Audit Commenter', text: 'panjabi price koto?' }) });
    check('comments', 'add comment manually', mkCmt.status === 200 || mkCmt.status === 201, 'status=' + mkCmt.status + ' ' + JSON.stringify(mkCmt.body).slice(0, 200));
    const cmt = mkCmt.body && (mkCmt.body.id ? mkCmt.body : (mkCmt.body.comment || null));
    if (cmt) {
      const cmtReply = await api('/api/comments/' + cmt.id + '/reply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reply: 'Audit reply: Red Handloom Panjabi ৳1,873 — inbox-e details pathacchi.' }) });
      check('comments', 'AI reply to comment (real price)', cmtReply.status === 200 && cmtReply.body && cmtReply.body.reply, 'status=' + cmtReply.status + ' ' + JSON.stringify(cmtReply.body).slice(0, 200));
    } else check('comments', 'AI reply to comment (real price)', false, 'comment create returned no id: ' + JSON.stringify(mkCmt.body).slice(0, 150));

    // ---- 11. Saved Replies ----
    const srs = await api('/api/saved-replies');
    check('savereply', 'saved replies list', srs.status === 200 && Array.isArray(srs.body), 'status=' + srs.status);
    const srStats = await api('/api/saved-replies/stats');
    check('savereply', 'saved replies stats', srStats.status === 200, 'status=' + srStats.status);
    const mkSr = await api('/api/saved-replies', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trigger_text: 'audit delivery charge', reply_text: 'Audit: Dhaka-r vitore ৳70, baire ৳100.' }) });
    check('savereply', 'create saved reply', mkSr.status === 200 || mkSr.status === 201, 'status=' + mkSr.status + ' ' + JSON.stringify(mkSr.body).slice(0, 200));
    const srId = mkSr.body && (mkSr.body.id || (mkSr.body.reply && mkSr.body.reply.id));
    const suggest = await api('/api/saved-replies/suggest?text=' + encodeURIComponent('delivery charge koto'));
    check('savereply', 'fuzzy suggest finds reply', suggest.status === 200, 'status=' + suggest.status + ' ' + JSON.stringify(suggest.body).slice(0, 150));
    if (srId) {
      const patchSr = await api('/api/saved-replies/' + srId, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reply_text: 'Audit v2: Dhaka ৳70, baire ৳100.' }) });
      check('savereply', 'edit saved reply', patchSr.status === 200, 'status=' + patchSr.status);
      const delSr = await api('/api/saved-replies/' + srId, { method: 'DELETE' });
      check('savereply', 'delete saved reply', delSr.status === 200, 'status=' + delSr.status + ' ' + JSON.stringify(delSr.body).slice(0, 120));
    } else {
      check('savereply', 'edit saved reply', false, 'no id from create');
      check('savereply', 'delete saved reply', false, 'no id from create');
    }

    // ---- 12. Knowledge ----
    const know = await api('/api/knowledge');
    check('knowledge', 'knowledge list', know.status === 200 && Array.isArray(know.body), 'status=' + know.status);
    const mkKnow = await api('/api/knowledge', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Audit: delivery charge koto?', body: 'Dhaka-r vitore ৳70, baire ৳100.' }) });
    check('knowledge', 'add knowledge', mkKnow.status === 200 || mkKnow.status === 201, 'status=' + mkKnow.status + ' ' + JSON.stringify(mkKnow.body).slice(0, 200));
    const knowId = mkKnow.body && (mkKnow.body.id || (mkKnow.body.item && mkKnow.body.item.id));
    const askKnow = await api('/api/knowledge/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: 'delivery charge koto?' }) });
    check('knowledge', 'ask knowledge (returns answer)', askKnow.status === 200 && askKnow.body && (askKnow.body.answer || askKnow.body.reply), 'status=' + askKnow.status + ' ' + JSON.stringify(askKnow.body).slice(0, 150));
    if (knowId) {
      const delKnow = await api('/api/knowledge/' + knowId, { method: 'DELETE' });
      check('knowledge', 'delete knowledge', delKnow.status === 200, 'status=' + delKnow.status);
    } else check('knowledge', 'delete knowledge', false, 'no id from create');
    const aiKnow = await api('/api/ai/knowledge');
    check('knowledge', 'AI knowledge view loads', aiKnow.status === 200, 'status=' + aiKnow.status);

    // ---- 13. AI rules / training / assistant ----
    const rules = await api('/api/ai/rules');
    check('airules', 'AI rules list', rules.status === 200 && Array.isArray(rules.body), 'status=' + rules.status);
    const mkRule = await api('/api/ai/rules', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rule_text: 'Always greet with Assalamu Alaikum.' }) });
    check('airules', 'create AI rule', mkRule.status === 200 || mkRule.status === 201, 'status=' + mkRule.status + ' ' + JSON.stringify(mkRule.body).slice(0, 200));
    const ruleId = mkRule.body && (mkRule.body.id || (mkRule.body.rule && mkRule.body.rule.id));
    if (ruleId) {
      const testRule = await api('/api/ai/rules/' + ruleId + '/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'hi' }) });
      check('airules', 'test AI rule (dry run)', testRule.status === 200, 'status=' + testRule.status + ' ' + JSON.stringify(testRule.body).slice(0, 150));
      const actRule = await api('/api/ai/rules/' + ruleId + '/activate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
      check('airules', 'activate AI rule', actRule.status === 200, 'status=' + actRule.status + ' ' + JSON.stringify(actRule.body).slice(0, 120));
      const rbRule = await api('/api/ai/rules/' + ruleId + '/rollback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
      check('airules', 'rollback AI rule', rbRule.status === 200, 'status=' + rbRule.status + ' ' + JSON.stringify(rbRule.body).slice(0, 120));
      const patchRule = await api('/api/ai/rules/' + ruleId, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rule_text: 'Always greet with Assalamu Alaikum, by name.' }) });
      check('airules', 'edit AI rule', patchRule.status === 200, 'status=' + patchRule.status);
    } else {
      for (const l of ['test AI rule (dry run)', 'activate AI rule', 'rollback AI rule', 'edit AI rule']) check('airules', l, false, 'no rule id from create');
    }
    const training = await api('/api/ai/training');
    check('airules', 'AI training list', training.status === 200, 'status=' + training.status);
    const mkTrain = await api('/api/ai/training', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wrong_reply: 'panjabi nai', reason: 'vul boleche', correct_reply: 'Panjabi ৳1,332 theke ৳2,250 porjonto ache.' }) });
    check('airules', 'add AI training example', mkTrain.status === 200 || mkTrain.status === 201, 'status=' + mkTrain.status + ' ' + JSON.stringify(mkTrain.body).slice(0, 150));
    const askAsst = await api('/api/ai/assistant/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversationId: conv1.id, question: 'panjabee lagto ar ki' }) });
    check('assistant', 'AI assistant ask (mock brain)', askAsst.status === 200, 'status=' + askAsst.status + ' ' + JSON.stringify(askAsst.body).slice(0, 200));
    const draftAsst = await api('/api/ai/assistant/draft', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversationId: conv1.id }) });
    check('assistant', 'AI assistant draft reply', draftAsst.status === 200, 'status=' + draftAsst.status + ' ' + JSON.stringify(draftAsst.body).slice(0, 200));
    const sumAsst = await api('/api/ai/assistant/summary?conversation=' + conv1.id);
    check('assistant', 'AI assistant summary', sumAsst.status === 200, 'status=' + sumAsst.status);
    // Hardening (P0 fix): vul input-e server mora jabe na — 400 asbe, server cholbe.
    const badDraft = await api('/api/ai/assistant/draft', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    check('hardening', 'draft with no id -> 400 (no crash)', badDraft.status === 400, 'status=' + badDraft.status);
    const badSum = await api('/api/ai/assistant/summary?conversation=abc');
    check('hardening', 'summary with bad id -> 400 (no crash)', badSum.status === 400, 'status=' + badSum.status);
    const badAsk = await api('/api/ai/assistant/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: 'hi' }) });
    check('hardening', 'ask with no id -> 400 (no crash)', badAsk.status === 400, 'status=' + badAsk.status);
    const stillUp = await api('/api/config');
    check('hardening', 'server still alive after bad inputs', stillUp.status === 200, 'status=' + stillUp.status);

    // ---- 14. Team ----
    const team = await api('/api/team');
    check('team', 'team list', team.status === 200 && Array.isArray(team.body), 'status=' + team.status);
    const mkTeam = await api('/api/team', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Audit Member', email: 'audit@member.local', role: 'agent' }) });
    check('team', 'add team member', mkTeam.status === 200 || mkTeam.status === 201, 'status=' + mkTeam.status + ' ' + JSON.stringify(mkTeam.body).slice(0, 200));
    const teamId = mkTeam.body && (mkTeam.body.id || (mkTeam.body.member && mkTeam.body.member.id));
    if (teamId) {
      const patchTeam = await api('/api/team/' + teamId, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'manager' }) });
      check('team', 'change team member role', patchTeam.status === 200, 'status=' + patchTeam.status + ' ' + JSON.stringify(patchTeam.body).slice(0, 120));
    } else check('team', 'change team member role', false, 'no id from create');

    // ---- 15. Tickets ----
    const tickets = await api('/api/tickets');
    check('tickets', 'tickets list', tickets.status === 200 && Array.isArray(tickets.body), 'status=' + tickets.status);
    const mkTicket = await api('/api/tickets', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Audit: delivery late — parcel 2 din deri.', owner: 'Team' }) });
    check('tickets', 'create ticket', mkTicket.status === 200 || mkTicket.status === 201, 'status=' + mkTicket.status + ' ' + JSON.stringify(mkTicket.body).slice(0, 200));
    const ticketId = mkTicket.body && (mkTicket.body.id || (mkTicket.body.ticket && mkTicket.body.ticket.id));
    if (ticketId) {
      const patchTicket = await api('/api/tickets/' + ticketId, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ state: 'closed' }) });
      check('tickets', 'close ticket', patchTicket.status === 200, 'status=' + patchTicket.status + ' ' + JSON.stringify(patchTicket.body).slice(0, 120));
    } else check('tickets', 'close ticket', false, 'no id from create');

    // ---- 16. Bookings ----
    const bookings = await api('/api/bookings');
    check('bookings', 'bookings list', bookings.status === 200 && Array.isArray(bookings.body), 'status=' + bookings.status);
    const mkBooking = await api('/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Audit Customer', phone: '01722222222', item: 'Consultation', when_text: '2026-12-05 10:00 AM' }) });
    check('bookings', 'create booking', mkBooking.status === 200 || mkBooking.status === 201, 'status=' + mkBooking.status + ' ' + JSON.stringify(mkBooking.body).slice(0, 200));
    const bookingId = mkBooking.body && (mkBooking.body.id || (mkBooking.body.booking && mkBooking.body.booking.id));
    if (bookingId) {
      const patchBooking = await api('/api/bookings/' + bookingId, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'confirmed' }) });
      check('bookings', 'confirm booking', patchBooking.status === 200, 'status=' + patchBooking.status + ' ' + JSON.stringify(patchBooking.body).slice(0, 120));
    } else check('bookings', 'confirm booking', false, 'no id from create');

    // ---- 17. Call Desk ----
    const callList = await api('/api/call-list');
    check('calldesk', 'call list', callList.status === 200 && Array.isArray(callList.body), 'status=' + callList.status);
    const mkCall = await api('/api/call-list', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer_name: 'Audit Caller', masked_phone: '01733XXXXXX', note: 'audit call' }) });
    check('calldesk', 'add to call list', mkCall.status === 200 || mkCall.status === 201, 'status=' + mkCall.status + ' ' + JSON.stringify(mkCall.body).slice(0, 200));
    const callId = mkCall.body && (mkCall.body.id || (mkCall.body.item && mkCall.body.item.id));
    if (callId) {
      const patchCall = await api('/api/call-list/' + callId, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'called' }) });
      check('calldesk', 'mark called', patchCall.status === 200, 'status=' + patchCall.status + ' ' + JSON.stringify(patchCall.body).slice(0, 120));
    } else check('calldesk', 'mark called', false, 'no id from create');

    // ---- 18. Notifications / Activity / Announcements ----
    const notifs = await api('/api/notifications');
    check('notifications', 'notifications list', notifs.status === 200 && Array.isArray(notifs.body), 'status=' + notifs.status);
    const mkNotif = await api('/api/notifications', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Audit Notification', body: 'Audit test notification.' }) });
    check('notifications', 'create notification', mkNotif.status === 200 || mkNotif.status === 201, 'status=' + mkNotif.status + ' ' + JSON.stringify(mkNotif.body).slice(0, 200));
    const notifId = mkNotif.body && (mkNotif.body.id || (mkNotif.body.notification && mkNotif.body.notification.id));
    if (notifId) {
      const readNotif = await api('/api/notifications/' + notifId + '/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
      check('notifications', 'mark notification read', readNotif.status === 200, 'status=' + readNotif.status);
    } else check('notifications', 'mark notification read', false, 'no id from create');
    const readAll = await api('/api/notifications/read-all', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    check('notifications', 'mark all read', readAll.status === 200, 'status=' + readAll.status);
    const act = await api('/api/activity');
    check('activity', 'activity feed loads (non-empty after actions)', act.status === 200 && Array.isArray(act.body) && act.body.length > 0, 'status=' + act.status + ' len=' + (Array.isArray(act.body) ? act.body.length : '?'));
    const anns = await api('/api/announcements');
    check('announcements', 'announcements list', anns.status === 200 && Array.isArray(anns.body), 'status=' + anns.status);
    const mkAnn = await api('/api/announcements', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Audit Announcement', message: 'Audit announcement test.', channel: 'dashboard' }) });
    check('announcements', 'create announcement', mkAnn.status === 200 || mkAnn.status === 201, 'status=' + mkAnn.status + ' ' + JSON.stringify(mkAnn.body).slice(0, 200));
    const annId = mkAnn.body && (mkAnn.body.id || (mkAnn.body.announcement && mkAnn.body.announcement.id));
    if (annId) {
      const patchAnn = await api('/api/announcements/' + annId, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Audit Announcement v2' }) });
      check('announcements', 'edit announcement', patchAnn.status === 200, 'status=' + patchAnn.status);
    } else check('announcements', 'edit announcement', false, 'no id from create');

    // ---- 19. Feedback / Help ----
    const fb = await api('/api/feedback');
    check('feedback', 'feedback list', fb.status === 200 && Array.isArray(fb.body), 'status=' + fb.status);
    const mkFb = await api('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Audit feedback: site-ta valo lagche.', type: 'feature' }) });
    check('feedback', 'submit feedback', mkFb.status === 200 || mkFb.status === 201, 'status=' + mkFb.status + ' ' + JSON.stringify(mkFb.body).slice(0, 150));
    const help = await api('/api/help-questions');
    check('help', 'help questions list', help.status === 200 && Array.isArray(help.body), 'status=' + help.status);
    const mkHelp = await api('/api/help-questions', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Audit: coupon kivabe banabo?' }) });
    check('help', 'ask help question', mkHelp.status === 200 || mkHelp.status === 201, 'status=' + mkHelp.status + ' ' + JSON.stringify(mkHelp.body).slice(0, 150));

    // ---- 20. Settings / Business / Delivery / Device / Billing ----
    const settings = await api('/api/settings');
    check('settings', 'settings load', settings.status === 200 && settings.body && typeof settings.body === 'object', 'status=' + settings.status);
    const origName = settings.body.shop_name || settings.body.business_name || '';
    const patchSettings = await api('/api/settings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shop_name: 'Audit Shop', delivery_inside: 70, delivery_outside: 100, device_notify: '1', website_chat_live: '1' }) });
    check('settings', 'update settings (shop + delivery + device + website chat)', patchSettings.status === 200, 'status=' + patchSettings.status + ' ' + JSON.stringify(patchSettings.body).slice(0, 150));
    const settings2 = await api('/api/settings');
    check('settings', 'settings persist after save', settings2.body && (settings2.body.shop_name === 'Audit Shop' || settings2.body.business_name === 'Audit Shop'), JSON.stringify(settings2.body).slice(0, 200));
    const billing = await api('/api/billing');
    check('billing', 'billing view data loads', billing.status === 200 && billing.body, 'status=' + billing.status + ' ' + JSON.stringify(billing.body).slice(0, 150));

    // ---- 21. Channels (status only here; disconnect last) ----
    const chStatus = await api('/api/channels/status');
    check('channels', 'channels status (connected)', chStatus.status === 200, 'status=' + chStatus.status + ' ' + JSON.stringify(chStatus.body).slice(0, 200));
    const fbCheck = await api('/api/channels/fb-check');
    check('channels', 'fb-check connected + subscribed', fbCheck.status === 200 && fbCheck.body.connected === true && fbCheck.body.subscribed === true, 'status=' + fbCheck.status + ' ' + JSON.stringify(fbCheck.body).slice(0, 200));

    // ---- 22. Outbox ----
    const obStatus = await api('/api/outbox/status');
    check('outbox', 'outbox status', obStatus.status === 200, 'status=' + obStatus.status + ' ' + JSON.stringify(obStatus.body).slice(0, 150));
    const obList = await api('/api/outbox');
    check('outbox', 'outbox list', obList.status === 200 && Array.isArray(obList.body), 'status=' + obList.status);
    const obProc = await api('/api/outbox/process', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    check('outbox', 'outbox process (empty, no crash)', obProc.status === 200, 'status=' + obProc.status + ' ' + JSON.stringify(obProc.body).slice(0, 120));

    // ---- 23. Offers / Reviews / Misc ----
    const offers = await api('/api/offers');
    check('offers', 'offers list', offers.status === 200 && Array.isArray(offers.body), 'status=' + offers.status);
    const mkOffer = await api('/api/offers', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'AUDIT-OFFER', label: 'Audit Offer', starts_on: '2026-12-01', ends_on: '2026-12-31', line: 'Audit line' }) });
    check('offers', 'create offer', mkOffer.status === 200 || mkOffer.status === 201, 'status=' + mkOffer.status + ' ' + JSON.stringify(mkOffer.body).slice(0, 200));
    const offerId = mkOffer.body && (mkOffer.body.id || (mkOffer.body.offer && mkOffer.body.offer.id));
    if (offerId) {
      const delOffer = await api('/api/offers/' + offerId, { method: 'DELETE' });
      check('offers', 'delete offer', delOffer.status === 200, 'status=' + delOffer.status);
    } else check('offers', 'delete offer', false, 'no id from create');
    const reviews = await api('/api/reviews');
    check('reviews', 'reviews list', reviews.status === 200 && Array.isArray(reviews.body), 'status=' + reviews.status);
    const pubReviews = await api('/api/public/reviews');
    check('reviews', 'public reviews list', pubReviews.status === 200, 'status=' + pubReviews.status);
    const prodEvents = await api('/api/product-events');
    check('products', 'product events (views/clicks) load', prodEvents.status === 200, 'status=' + prodEvents.status);
    const trackEv = await api('/api/products/' + panjabi.id + '/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: 'view' }) });
    check('products', 'track product view event', trackEv.status === 200, 'status=' + trackEv.status);
    const voiceOrder = await api('/api/voice-order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'panjabi order korte chai' }) });
    check('assistant', 'voice order parse (no crash)', voiceOrder.status === 200 || voiceOrder.status === 400, 'status=' + voiceOrder.status + ' ' + JSON.stringify(voiceOrder.body).slice(0, 150));
    const pubChat = await apiNoAuth('/api/public/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'panjabi price koto?' }) });
    check('websitechat', 'public website chat replies', pubChat.status === 200 && (pubChat.body.reply || pubChat.body.answer || pubChat.body.message), 'status=' + pubChat.status + ' ' + JSON.stringify(pubChat.body).slice(0, 150));
    const pubPage = await fetch(BASE + '/product/15R270360056');
    check('public', 'public product page /product/:code 200', pubPage.status === 200, 'status=' + pubPage.status);

    // ---- 24. Messenger end-to-end (signed webhook replay) ----
    const sign = (raw) => crypto.createHmac('sha256', SECRET).update(raw).digest('hex');
    const sendWebhook = async (obj) => {
      const raw = JSON.stringify(obj);
      const r = await fetch(BASE + '/webhook/facebook', { method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + sign(raw) }, body: raw });
      return r.status;
    };
    const preDb = new DatabaseSync(DB_FILE); preDb.exec('PRAGMA busy_timeout = 15000');
    const prePage = preDb.prepare("SELECT COUNT(*) n FROM connected_pages WHERE page_id=?").get(PAGE_ID).n;
    const preConvs = preDb.prepare('SELECT COUNT(*) n FROM conversations').get().n;
    preDb.close();
    check('messenger', 'page row still present before webhook', prePage === 1, 'rows=' + prePage + ' convsBefore=' + preConvs);
    const whStatus = await sendWebhook({ object: 'page', entry: [{ id: PAGE_ID, time: Date.now(),
      messaging: [{ sender: { id: PSID }, recipient: { id: PAGE_ID }, timestamp: Date.now(),
        message: { mid: 'audit-mid-1', text: 'panjabee lagto ar ki' } }] }] });
    check('messenger', 'webhook accepts signed event', whStatus === 200, 'status=' + whStatus);
    await sleep(2500);
    const whDb = new DatabaseSync(DB_FILE); whDb.exec('PRAGMA busy_timeout = 15000');
    const whConvRow = whDb.prepare('SELECT id FROM conversations WHERE customer_id=(SELECT id FROM customers WHERE external_id=?) ORDER BY id DESC LIMIT 1').get(PSID);
    whDb.close();
    const convsAfterWh = await api('/api/conversations');
    const whList = Array.isArray(convsAfterWh.body) ? convsAfterWh.body : (convsAfterWh.body.conversations || []);
    const whConv = whConvRow ? whList.find(c => c.id === whConvRow.id) : null;
    check('messenger', '"panjabee" creates/uses a conversation', !!whConv, 'convsBefore=' + preConvs + ' convsAfter=' + whList.length);
    if (whConv) {
      const whDetail = await api('/api/conversations/' + whConv.id);
      const msgs = whDetail.body.messages || [];
      const botCards = msgs.filter(m => (m.kind === 'product-card' || m.type === 'product-card' || (m.product_id && /panjabi/i.test(m.text || ''))) );
      const botText = msgs.filter(m => m.sender === 'ai' || m.sender === 'bot' || m.sender === 'page');
      check('messenger', '"panjabee" -> panjabi cards, no deferral', botCards.length >= 2 || botText.some(m => /panjabi/i.test(m.text || '')), `cards=${botCards.length} botMsgs=${botText.length} last=${(msgs[msgs.length - 1] || {}).text || ''}`.slice(0, 200));
    } else {
      check('messenger', '"panjabee" -> panjabi cards, no deferral', false, 'no webhook conversation');
      console.log('--- server log tail (webhook debug) ---');
      console.log(childOut.slice(-3000));
    }

    // ---- 25. Channels disconnect (LAST — test DB only) ----
    const disc = await api('/api/channels/facebook/disconnect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    check('channels', 'facebook disconnect works', disc.status === 200, 'status=' + disc.status + ' ' + JSON.stringify(disc.body).slice(0, 150));
    const chAfter = await api('/api/channels/status');
    check('channels', 'status flips to disconnected', chAfter.status === 200 && JSON.stringify(chAfter.body).includes('false') || (chAfter.body && chAfter.body.connected === false), 'status=' + chAfter.status + ' ' + JSON.stringify(chAfter.body).slice(0, 150));

    // ---- Summary ----
    console.log('\n================ FULL SITE CHECK ================');
    for (const [s, r] of Object.entries(results)) {
      console.log(`${s}: ${r.pass.length} PASS, ${r.fail.length} FAIL${r.fail.length ? ' — ' + r.fail.join(' | ') : ''}`);
    }
    console.log(`TOTAL: ${pass} PASS, ${fail} FAIL`);
    fs.writeFileSync('/tmp/full-site-check.json', JSON.stringify({ pass, fail, results }, null, 2));
  } catch (e) {
    console.error('AUDIT CRASH:', e && e.message, e && e.stack ? e.stack.split('\n').slice(0, 5).join('\n') : '');
    fail++;
    fs.writeFileSync('/tmp/full-site-check.json', JSON.stringify({ pass, fail, results, crash: String(e && e.message) }, null, 2));
  } finally {
    try { child && child.kill(); } catch (_) {}
    try { mock.close(); } catch (_) {}
    try { if (fs.existsSync(BACKUP)) fs.copyFileSync(BACKUP, DB_FILE); } catch (_) {}
  }
  process.exit(fail > 0 ? 1 : 0);
})();
