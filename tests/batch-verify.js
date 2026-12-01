// Batch 1+2 end-to-end verification (1 Dec 2026) — the 12 voice-call
// requirements, proven on a real test-mode server with a MOCK brain
// (Gemini generateContent), NOT by reading code. Siam's exact failing
// thread is replayed: "panjabee lagto ar ki" must give 3-5 panjabi cards
// (never an echo + team deferral), and "pochondo hoy nai" must show
// OTHER panjabis, not the same cards again.
// Run: node tests/batch-verify.js
// Fresh DB each run (backed up to /tmp, restored after). No live deploy,
// no Render, no real Facebook/Messenger calls (IB_TEST_MODE=1 fakes Graph).
const fs = require('fs');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const DB_FILE = path.join(ROOT, 'data', 'inboxbondhu.db');
const BACKUP = '/tmp/ib-batch-verify-db-backup.db';
const PAGE_ID = '61596836051362';
const PSID = 'test-psid-batch';
const SECRET = 'testsecret';
const PORT = 3102;

// The 6 REAL StyleNest panjabis (Google Sheet feed) — carousel cards
// must come only from these, never demo saree/kurti.
const REAL_PANJABI = ['15R270360056', '21072600002', '15R260360474', '15R260360402', '15R250360395', '23102600006'];

let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// --- Mock brain (Gemini generateContent) ---
// Gemini request-e system prompt alada (system_instruction) ar user
// message alada (contents[0].parts[0].text = history + 'Customer now: X').
// System prompt-ei "pochondo hoy nai"/"onno kichu" lekha ache (brain-er
// instruction), tai PURO body-te match korle prottekbar dislike branch-e
// porto (mock bug, app bug noy) — sudhu 'Customer now:'-er porer
// ongsho-tei match korte hobe. Categorize prompt system-e thake.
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
      { is_product: true, category: 'Panjabi', name: 'White Cotton Panjabi' },
    ] };
  }
  if (/pochondo hoy nai|onno kichu/i.test(now)) {
    return { reply: 'Thik ache, aro ekta panjabi dekhacchi — Multicolour Printed Cotton Panjabi, daam ৳1,909.',
      product_codes: ['23102600006'], card_code: null, order: null, needs_team: false };
  }
  if (/panjabee/i.test(now)) {
    return { reply: 'Ji, panjabi ache — ei 5 ta dekhun, jeta pochondo bolben.',
      product_codes: ['15R270360056', '21072600002', '15R260360474', '15R260360402', '15R250360395'],
      card_code: null, order: null, needs_team: false };
  }
  if (/kemon achen|obostha/i.test(now)) {
    return { reply: 'Assalamu Alaikum! Alhamdulillah valo achi. Apni kemon achen? Kon product lagbe bolun.',
      product_codes: [], card_code: null, order: null, needs_team: false };
  }
  return { reply: 'Ji bolun, kivabe sahajjo korte pari?', product_codes: [], card_code: null, order: null, needs_team: false };
}
let geminiHits = 0;
const mock = http.createServer((req, res) => {
  let body = '';
  req.on('data', c => { body += c; });
  req.on('end', () => {
    const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.url.startsWith('/gemini/v1beta/models/') && req.url.includes(':generateContent')) {
      geminiHits++;
      return send(200, { candidates: [{ content: { parts: [{ text: JSON.stringify(brainReplyFor(body)) }] } }] });
    }
    if (req.url === '/gemini/v1beta/models') {
      return send(200, { models: [{ name: 'models/gemini-flash-latest', supportedGenerationMethods: ['generateContent'] }] });
    }
    return send(404, { error: 'mock: unknown route ' + req.url });
  });
});

(async () => {
  await new Promise(r => mock.listen(0, '127.0.0.1', r));
  const MOCK_PORT = mock.address().port;
  let child = null, childOut = '';
  try {
    try { if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, BACKUP); } catch (_) {}
    try { fs.unlinkSync(DB_FILE); } catch (_) {}
    child = spawn('node', ['server.js'], {
      cwd: ROOT,
      env: { ...process.env, IB_TEST_MODE: '1', FACEBOOK_APP_SECRET: SECRET, PORT: String(PORT),
        GEMINI_API_KEY: 'mock-key', GEMINI_API_BASE: `http://127.0.0.1:${MOCK_PORT}/gemini` },
      stdio: 'pipe',
    });
    child.stdout.on('data', d => { childOut += d; });
    child.stderr.on('data', d => { childOut += d; });
    const BASE = 'http://127.0.0.1:' + PORT;
    let up = false;
    for (let i = 0; i < 30 && !up; i++) {
      try { const r = await fetch(BASE + '/api/config'); if (r.ok) up = true; } catch (_) {}
      if (!up) await sleep(500);
    }
    check('test server is up', up, childOut.slice(-500));
    if (!up) throw new Error('server did not start:\n' + childOut.slice(-2000));

    const login = await (await fetch(BASE + '/api/login', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@inboxbondhu.local', password: 'demo1234' }) })).json();
    const H = { 'x-demo-token': login.token };
    const api = async (p, opts = {}) => {
      const r = await fetch(BASE + p, { ...opts, headers: { ...(opts.headers || {}), ...H } });
      return { status: r.status, body: await r.json().catch(() => ({})) };
    };

    // StyleNest page row (Messenger send path + import needs it).
    const { DatabaseSync } = require('node:sqlite');
    const tdb = new DatabaseSync(DB_FILE);
    tdb.exec('PRAGMA busy_timeout = 15000');
    tdb.prepare(`INSERT INTO connected_pages (channel,page_id,page_name,page_token,connected_at)
      VALUES ('facebook',?,'StyleNest','TEST_PAGE_TOKEN',datetime('now','localtime'))`).run(PAGE_ID);
    tdb.close();

    // Catalog: boot auto-restore sudhu CATALOG_FEED_URL env thakle chole
    // (Render-e ache, local-e nei) — tai sync-catalog-ei feed URL dao.
    const syncRes = await api('/api/products/sync-catalog', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ feedUrl: 'https://docs.google.com/spreadsheets/d/1R0ZPLuUv87KIAf4qUu5cRddLC6Z_z7CEi_q417kLT2w/export?format=csv' }) });
    check('sync-catalog: 7 real products synced', syncRes.body.ok === true && syncRes.body.synced === 7,
      JSON.stringify(syncRes.body).slice(0, 200));
    // Wait for catalog auto-restore (real sheet fetch): 19 products.
    let prods = [];
    for (let i = 0; i < 20; i++) {
      const r = await api('/api/products');
      prods = Array.isArray(r.body) ? r.body : [];
      if (prods.length >= 19) break;
      await sleep(1000);
    }
    check('catalog restored: 19 products (7 real + 12 demo)', prods.length >= 19, 'got ' + prods.length);

    // ================= A: panjabee thread (webhook replay) =================
    const sign = (body) => 'sha256=' + crypto.createHmac('sha256', SECRET).update(body).digest('hex');
    const sendEvent = async (message) => {
      const payload = JSON.stringify({ object: 'page', entry: [{ id: PAGE_ID, messaging: [{
        sender: { id: PSID }, recipient: { id: PAGE_ID }, timestamp: Date.now(), message,
      }] }] });
      const r = await fetch(BASE + '/webhook/facebook', { method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sign(payload) }, body: payload });
      return r.status;
    };
    const mid = () => 'm' + Date.now() + Math.random().toString(36).slice(2, 8);
    const qdb = new DatabaseSync(DB_FILE);
    qdb.exec('PRAGMA busy_timeout = 15000');
    const convId = () => qdb.prepare('SELECT id FROM conversations WHERE customer_id=(SELECT id FROM customers WHERE external_id=?) ORDER BY id DESC LIMIT 1').get(PSID).id;
    const agentTexts = (cid) => qdb.prepare("SELECT * FROM messages WHERE conversation_id=? AND sender='agent' AND type='text' ORDER BY id").all(cid);
    const agentCards = (cid) => qdb.prepare("SELECT * FROM messages WHERE conversation_id=? AND sender='agent' AND type IN ('product-card','carousel') ORDER BY id").all(cid);
    const cardCodes = (cid) => agentCards(cid).map(c => {
      const p = c.product_id ? qdb.prepare('SELECT code FROM products WHERE id=?').get(c.product_id) : null;
      return p ? p.code : (String(c.text || '').match(/[A-Z0-9]{6,}/) || ['?'])[0];
    });
    const DEFER = /টিমের কাছে|team-?er kache|confirm kore janacchi/i;
    const ECHO = /আপনি কি জানতে চাইছেন/i;

    check('webhook greeting 200', (await sendEvent({ mid: mid(), text: 'ki obostha kemon achen?' })) === 200);
    await sleep(4000);
    let cid = convId();
    let texts = agentTexts(cid);
    check('brain answered the greeting WITHOUT any third-party call (mock Gemini hits=0 — nijer brain)', geminiHits === 0, 'hits=' + geminiHits);
    check('greeting is a real brain greeting (Assalamu Alaikum)', texts.some(m => /Assalamu Alaikum/i.test(String(m.text || ''))));
    check('greeting does NOT defer to team', !texts.some(m => DEFER.test(String(m.text || ''))));
    check('greeting does NOT invent saree/kurti categories', !texts.some(m => /Saree|Kurti/i.test(String(m.text || ''))),
      texts.map(m => String(m.text).slice(0, 80)).join(' | '));

    check('webhook panjabee 200', (await sendEvent({ mid: mid(), text: 'panjabee lagto ar ki' })) === 200);
    await sleep(5000);
    texts = agentTexts(cid);
    const cards1 = agentCards(cid);
    const codes1 = cardCodes(cid);
    check('panjabee: 3-5 product cards (carousel, not one)', cards1.length >= 3 && cards1.length <= 5, 'cards=' + cards1.length + ' codes=' + codes1.join(','));
    check('panjabee: every card is a REAL panjabi', codes1.length > 0 && codes1.every(c => REAL_PANJABI.includes(c)), 'codes=' + codes1.join(','));
    check('panjabee: NO team deferral', !texts.some(m => DEFER.test(String(m.text || ''))),
      texts.map(m => String(m.text).slice(0, 80)).join(' | '));
    check('panjabee: NO echo-clarify', !texts.some(m => ECHO.test(String(m.text || ''))));

    const cardsBeforeDislike = cards1.length;
    check('webhook dislike 200', (await sendEvent({ mid: mid(), text: 'pochondo hoy nai, onno kichu dekhan' })) === 200);
    await sleep(5000);
    const cards2 = agentCards(cid);
    const codes2 = cardCodes(cid).slice(cardsBeforeDislike);
    check('dislike: new card(s) shown', cards2.length > cardsBeforeDislike, `before=${cardsBeforeDislike} after=${cards2.length}`);
    check('dislike: new card is a panjabi NOT shown before', codes2.length > 0 && codes2.every(c => REAL_PANJABI.includes(c) && !codes1.includes(c)),
      'new=' + codes2.join(',') + ' first=' + codes1.join(','));
    qdb.close();

    // ================= B: Buy Now (landing page order path) =================
    const pageRes = await fetch(BASE + '/product/15R270360056');
    const pageHtml = await pageRes.text();
    check('product page 200 + Red Handloom', pageRes.status === 200 && /Red Handloom/i.test(pageHtml), 'status=' + pageRes.status);
    check('product page has Buy Now (not Bistarito)', /Buy Now/i.test(pageHtml) && !/বিস্তারিত/.test(pageHtml));
    const ordersBefore = (await api('/api/orders')).body.length || 0;
    const orderRes = await api('/api/public/orders', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product_id: prods.find(p => p.code === '15R270360056').id,
        customer_name: 'Batch Test', phone: '01700000000',
        address: 'House 12, Road 5, Dhanmondi, Dhaka 1205' }) });
    const ord = orderRes.body.order || {};
    check('Buy Now: order created with number + tracking ID', orderRes.status === 200 && !!ord.order_number && !!orderRes.body.trackingId,
      'status=' + orderRes.status + ' ' + JSON.stringify(orderRes.body).slice(0, 200));
    check('Buy Now: total 1873 + 70 = 1943 (inside Dhaka)', Number(ord.total) === 1943, 'total=' + ord.total);
    const dupRes = await api('/api/public/orders', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product_id: prods.find(p => p.code === '15R270360056').id,
        customer_name: 'Batch Test', phone: '01700000000',
        address: 'House 12, Road 5, Dhanmondi, Dhaka 1205' }) });
    check('Buy Now: double-submit = ONE order (duplicate flag)', dupRes.body.duplicate === true && dupRes.body.order.order_number === ord.order_number,
      JSON.stringify(dupRes.body).slice(0, 200));
    const badAddr = await api('/api/public/orders', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product_id: prods.find(p => p.code === '15R270360056').id,
        customer_name: 'Batch Test', phone: '01700000000', address: 'Dhaka' }) });
    check('Buy Now: incomplete address rejected (400)', badAddr.status === 400, 'status=' + badAddr.status);

    // ================= C: Facebook product import =================
    const prev = await api('/api/products/import-preview');
    check('import-preview ok + brain classified (not down)', prev.body.ok === true && prev.body.brain_down === false,
      JSON.stringify(prev.body).slice(0, 300));
    const cands = prev.body.candidates || [];
    check('import-preview: panjabi + saree + shoes candidates', ['Red Handloom Panjabi', 'Blue Silk Saree', 'Leather Shoes'].every(n => cands.some(c => String(c.name || '').includes(n))),
      cands.map(c => c.name + ':' + c.category + ':' + c.price).join(' | '));
    check('import-preview: prices from posts (1873/2850/2400)', cands.some(c => Number(c.price) === 1873) && cands.some(c => Number(c.price) === 2850) && cands.some(c => Number(c.price) === 2400));
    check('import-preview: non-product posts skipped (>=2)', (prev.body.skipped || 0) >= 2, 'skipped=' + prev.body.skipped);
    const saree = cands.find(c => String(c.name || '').includes('Saree'));
    const saveRes = await api('/api/products/import-save', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [{ post_id: saree.post_id, name: saree.name, price: saree.price, category: saree.category, photo: saree.photo }] }) });
    check('import-save: saree saved as website product', saveRes.body.ok === true && (saveRes.body.imported || []).length === 1,
      JSON.stringify(saveRes.body).slice(0, 300));
    const afterImport = await api('/api/products');
    check('import-save: product in DB with page code', (afterImport.body || []).some(p => p.code === 'WEB-PAGE-post_3'));
    const noPrice = await api('/api/products/import-save', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [{ post_id: 'post_6', name: 'White Cotton Panjabi', price: null, category: 'Panjabi', photo: 'https://example.com/white.jpg' }] }) });
    check('import-save: price-less product blocked (never invented)', (noPrice.body.blocked || []).length === 1,
      JSON.stringify(noPrice.body).slice(0, 200));

    // ================= D: category data + client filter module =================
    const allProds = (await api('/api/products')).body || [];
    const panjabiNamed = allProds.filter(p => /panjabi/i.test(p.name || ''));
    check('category: panjabi products carry a category', panjabiNamed.length >= 6 && panjabiNamed.every(p => (p.category || '').trim() !== ''),
      panjabiNamed.map(p => p.name + ':' + p.category).join(' | '));
    const catMod = fs.readFileSync(path.join(ROOT, 'public', 'product-categories.js'), 'utf8');
    check('category: client filter module (filterByCategory + counts)', /filterByCategory/.test(catMod) && /categoryListHtml/.test(catMod));

    // ================= E: dashboard + Team view load =================
    const appRes = await fetch(BASE + '/app');
    check('dashboard loads (200)', appRes.status === 200, 'status=' + appRes.status);
    const teamRes = await api('/api/team');
    check('team API loads', teamRes.status === 200 && Array.isArray(teamRes.body));

    console.log(`\n[batch-verify] ${pass} PASS, ${fail} FAIL`);
  } catch (e) {
    console.error('TEST ERROR:', e);
    fail++;
  } finally {
    if (child) { try { child.kill('SIGTERM'); } catch (_) {} await sleep(1500); }
    mock.close();
    try { if (fs.existsSync(BACKUP)) { fs.copyFileSync(BACKUP, DB_FILE); fs.unlinkSync(BACKUP); } } catch (_) {}
    console.log(`[batch-verify] FINAL ${pass} PASS, ${fail} FAIL`);
    process.exit(fail ? 1 : 0);
  }
})();
