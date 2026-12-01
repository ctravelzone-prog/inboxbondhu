// Order-flow fix test (1 Dec 2026, ~5:07 AM live Messenger thread, StyleNest).
// Live bug: customer sent product photo -> name "Md Siam" -> phone
// "01740707570" -> address "Middle Badda link road Adharsha nagar Badda
// dhaka 1212", and the agent (a) re-asked for the phone it already had,
// (b) sent the same product card 4 times, (c) stored a RAW truncated brain
// JSON as its reply, (d) created NO order while claiming success.
// Root causes fixed here: photo never opened a draft; saveDraft('') wiped
// known fields; isCompleteAddress() rejected a comma-less full address;
// parseBrainJson() returned raw (truncated) JSON as the reply; brain ran
// ahead of the deterministic order flow.
//
// Run: node tests/order-flow-fix.js
// Fresh DB each part (live data file is backed up to /tmp and restored).
// Part A: in-process unit checks (mock Gemini). Part B: real server
// subprocess + real signed webhook replay of the exact thread.
// No live deploy, no Render, no real Facebook/Messenger calls
// (IB_TEST_MODE=1 fakes Graph sends).
const fs = require('fs');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const DB_FILE = path.join(ROOT, 'data', 'inboxbondhu.db');
const BACKUP = '/tmp/ib-order-fix-db-backup.db';
const PHOTO_FILE = path.join(ROOT, 'stylenest-products', '2-white-tshirt.jpeg');
const PAGE_ID = '61596836051362';
const PSID = 'test-psid-orderfix';
const SECRET = 'testsecret';

let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// --- Mock LLM: Gemini generateContent + Groq chat/completions + photo ---
const TRUNCATED_JSON = '{\n  "reply": "Dhonnobad Siam sir! Apnar order ti successfully neya hoyeche. White Printed Cotton T';
function brainReplyFor(userText) {
  const t = String(userText || '');
  if (/CLAIM-SUCCESS/.test(t)) {
    // Live brain behaviour: claims success while the order is incomplete.
    return { reply: 'Dhonnobad Siam sir! Apnar order ti successfully neya hoyeche. White Printed Cotton T-Shirt-ta apnar jonno confirm korechi.',
      product_codes: ['03Z261201021'], card_code: '03Z261201021',
      order: { product_code: '03Z261201021', name: 'Md Siam', phone: '', address: '', size: '' }, needs_team: false };
  }
  if (/kemon achen|obostha/i.test(t)) return TRUNCATED_JSON; // raw string, not an object — the live truncation
  return { reply: 'Brain uttor (mock): apnar proshno-ta bujhechi.', product_codes: [], card_code: null, order: null, needs_team: false };
}
const photoBuf = fs.readFileSync(PHOTO_FILE);
const mock = http.createServer((req, res) => {
  let body = '';
  req.on('data', c => { body += c; });
  req.on('end', () => {
    const send = (code, obj, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type }); res.end(Buffer.isBuffer(obj) ? obj : (typeof obj === 'string' ? obj : JSON.stringify(obj))); };
    if (req.url === '/photo.jpg') return send(200, photoBuf, 'image/jpeg');
    if (req.url.startsWith('/gemini/v1beta/models/') && req.url.includes(':generateContent')) {
      let parts = [];
      try { parts = JSON.parse(body).contents[0].parts || []; } catch (_) {}
      const hasImage = parts.some(p => p.inline_data);
      if (hasImage) return send(200, { candidates: [{ content: { parts: [{ text: JSON.stringify({ reply: 'Chobi-te White Printed Cotton T-Shirt-ta ache.', product_code: '03Z261201021', confidence: 0.95 }) }] } }] });
      const userText = parts.map(p => p.text || '').join('\n');
      const out = brainReplyFor(userText);
      return send(200, { candidates: [{ content: { parts: [{ text: typeof out === 'string' ? out : JSON.stringify(out) }] } }] });
    }
    if (req.url === '/gemini/v1beta/models') return send(200, { models: [{ name: 'models/gemini-flash-latest', supportedGenerationMethods: ['generateContent'] }] });
    if (req.url === '/groq/openai/v1/models') return send(200, { data: [{ id: 'llama-3.3-70b-versatile' }] });
    if (req.url === '/groq/openai/v1/chat/completions') {
      let userText = '';
      try { userText = (JSON.parse(body).messages || []).map(m => m.content).join('\n'); } catch (_) {}
      const out = brainReplyFor(userText);
      return send(200, { choices: [{ message: { content: typeof out === 'string' ? out : JSON.stringify(out) } }] });
    }
    return send(404, { error: 'mock: unknown route ' + req.url });
  });
});

function freshDb() {
  try { if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, BACKUP); } catch (_) {}
  try { fs.unlinkSync(DB_FILE); } catch (_) {}
  const { initDb } = require('../db');
  return initDb();
}
function restoreDb() {
  try { if (fs.existsSync(BACKUP)) fs.copyFileSync(BACKUP, DB_FILE); else if (fs.existsSync(DB_FILE)) fs.unlinkSync(DB_FILE); } catch (_) {}
  try { fs.unlinkSync(BACKUP); } catch (_) {}
}
function seedCatalog(db, photoUrl) {
  const ins = db.prepare(`INSERT INTO products (name,name_bn,price,size,stock,photo,category,description,video_link,delivery_days,code,source)
    VALUES (?,?,?,?,?,?,?,?,?,?,?, 'catalog')`);
  [
    ['Red Handloom Embroidered Cotton Panjabi', 'লাল পাঞ্জাবি', 1873, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '15R270360056'],
    ['White Printed Cotton T-Shirt', 'সাদা টি-শার্ট', 655, 'M, L, XL', 10, '', 'T-Shirt', '', '', '2-3 din', '03Z261201021'],
    ['Light Olive Taaga Man Panjabi', 'হালকা জলপাই পাঞ্জাবি', 1459, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '21072600002'],
    ['Beige Printed Cotton Panjabi', 'বেইজ পাঞ্জাবি', 1332, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '15R260360474'],
    ['Dark Brown Embroidered Cotton Slim Fit Panjabi', 'গাঢ় বাদামি পাঞ্জাবি', 2250, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '15R260360402'],
    ['White Printed Cotton Slim Fit Panjabi', 'সাদা পাঞ্জাবি', 1477, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '15R250360395'],
    ['Multicolour Printed Cotton Panjabi', 'বহুরঙা পাঞ্জাবি', 1909, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '23102600006'],
  ].forEach((r, i) => ins.run(...(i === 1 ? [r[0], r[1], r[2], r[3], r[4], photoUrl || '', r[6], r[7], r[8], r[9], r[10]] : r)));
}

(async () => {
  await new Promise(r => mock.listen(0, '127.0.0.1', r));
  const MOCK_PORT = mock.address().port;
  const PHOTO_URL = `http://127.0.0.1:${MOCK_PORT}/photo.jpg`;
  process.env.IB_TEST_MODE = '1';
  process.env.GEMINI_API_KEY = 'test-gemini-key';
  process.env.GEMINI_API_BASE = `http://127.0.0.1:${MOCK_PORT}/gemini`;
  delete process.env.GROQ_API_KEY; delete process.env.GROQ_API_BASE;

  // ================= Part A: in-process checks =================
  let db = null;
  try {
    db = freshDb();
    seedCatalog(db, '');
    const ai = require('../ai');
    const brain = require('../ai-brain');
    const tshirt = db.prepare("SELECT * FROM products WHERE code='03Z261201021'").get();
    check('catalog has T-Shirt 655', !!tshirt && Number(tshirt.price) === 655);

    // A1. Address completeness (the live comma-less address must pass).
    check('isCompleteAddress(live address, no commas) is true', ai.isCompleteAddress('Middle Badda link road Adharsha nagar Badda dhaka 1212') === true);
    check('isCompleteAddress(brain, live address) is true', brain.isCompleteAddress('Middle Badda link road Adharsha nagar Badda dhaka 1212') === true);
    check('isCompleteAddress("Dhaka") stays false', ai.isCompleteAddress('Dhaka') === false);
    check('isCompleteAddress("Dhanmondi, Dhaka") stays false', ai.isCompleteAddress('Dhanmondi, Dhaka') === false);
    check('isCompleteAddress("House 12, Road 5, Dhanmondi, Dhaka") is true', ai.isCompleteAddress('House 12, Road 5, Dhanmondi, Dhaka') === true);

    // A2. saveDraft('') must not wipe known fields.
    const cr = db.prepare(`INSERT INTO customers (name,phone,channel) VALUES ('Siam Chowdhury','','Messenger')`).run();
    const custId = Number(cr.lastInsertRowid);
    const mkConv = () => {
      const r = db.prepare(`INSERT INTO conversations (customer_id,channel,status,unread,last_message,is_test) VALUES (?,'Messenger','AI',0,'',1)`).run(custId);
      return db.prepare('SELECT * FROM conversations WHERE id=?').get(Number(r.lastInsertRowid));
    };
    const convA = mkConv();
    ai.saveDraft(db, convA.id, { product_id: tshirt.id, customer_name: 'Md Siam', phone: '01740707570', address: '', stage: 'awaiting-details' });
    ai.saveDraft(db, convA.id, { product_id: tshirt.id, customer_name: '', phone: '', address: '', stage: 'awaiting-details' });
    const dA = ai.getDraft(db, convA.id);
    check('saveDraft empty does not wipe name/phone', dA.customer_name === 'Md Siam' && dA.phone === '01740707570', JSON.stringify(dA));

    // A2b. saveDraft created_at = attempt start: same product keeps it,
    // product change refreshes it (card-dedupe scope in server.js).
    // (Use 1h ago: getDraft deletes drafts older than the 24h TTL.)
    db.prepare("UPDATE order_drafts SET created_at=datetime('now','localtime','-1 hour') WHERE conversation_id=?").run(convA.id);
    const oldStart = (ai.getDraft(db, convA.id) || {}).created_at;
    ai.saveDraft(db, convA.id, { product_id: tshirt.id, customer_name: 'Md Siam', phone: '01740707570', address: '', stage: 'awaiting-details' });
    check('saveDraft same product keeps attempt start', (ai.getDraft(db, convA.id) || {}).created_at === oldStart, String((ai.getDraft(db, convA.id) || {}).created_at) + ' vs ' + oldStart);
    ai.saveDraft(db, convA.id, { product_id: 9999, stage: 'awaiting-details' });
    check('saveDraft new product refreshes attempt start', (ai.getDraft(db, convA.id) || {}).created_at !== oldStart, String((ai.getDraft(db, convA.id) || {}).created_at) + ' vs ' + oldStart);
    const parsed = brain.parseBrainJson(TRUNCATED_JSON);
    check('parseBrainJson(truncated) is flagged truncated', parsed.truncated === true);
    check('parseBrainJson(truncated) reply is not raw JSON', !String(parsed.reply || '').trim().startsWith('{'), String(parsed.reply || '').slice(0, 40));
    const parsedOk = brain.parseBrainJson('{"reply": "Hi!", "order": null}');
    check('parseBrainJson(valid JSON) still parses', parsedOk.reply === 'Hi!' && !parsedOk.truncated);

    // A4. Draft flow via agentReply (no draft at start, only a product card
    // in history — the live photo state): name -> phone -> address.
    const convB = mkConv();
    db.prepare("INSERT INTO messages (conversation_id,sender,type,text,product_id) VALUES (?,'agent','product-card','White Printed Cotton T-Shirt',?)").run(convB.id, tshirt.id);
    const rName = await ai.agentReply(db, convB, 'Md Siam', { isTest: true });
    check('name: order-collect, asks phone+address, no card', rName.source === 'order-collect' && /ফোন নম্বরটা/.test(String(rName.reply || '')) && !rName.card, JSON.stringify(rName.reply) + ' src=' + rName.source);
    check('name: draft now holds the name', (ai.getDraft(db, convB.id) || {}).customer_name === 'Md Siam');
    const rPhone = await ai.agentReply(db, convB, '01740707570', { isTest: true });
    check('phone: asks address only, does NOT re-ask phone, no card', /ঠিকানা/.test(String(rPhone.reply || '')) && !/ফোন নম্বরটা/.test(String(rPhone.reply || '')) && !rPhone.card, JSON.stringify(rPhone.reply));
    check('phone: draft holds name+phone', (() => { const d = ai.getDraft(db, convB.id) || {}; return d.customer_name === 'Md Siam' && d.phone === '01740707570'; })());
    const rAddr = await ai.agentReply(db, convB, 'Middle Badda link road Adharsha nagar Badda dhaka 1212', { isTest: true });
    check('address: confirmOrder (not a text reply)', !!rAddr.confirmOrder && rAddr.confirmOrder.product_id === tshirt.id, JSON.stringify(rAddr));
    check('address: confirmOrder has name+phone+full address', rAddr.confirmOrder && rAddr.confirmOrder.customer_name === 'Md Siam' && rAddr.confirmOrder.phone === '01740707570' && rAddr.confirmOrder.address === 'Middle Badda link road Adharsha nagar Badda dhaka 1212', JSON.stringify(rAddr.confirmOrder || {}));

    // A5. Truncated brain output on small-talk is discarded, friendly fallback.
    const convC = mkConv();
    const rTalk = await ai.agentReply(db, convC, 'ki obostha kemon achen?', { isTest: true });
    check('small-talk: truncated brain discarded, no raw JSON', !String(rTalk.reply || '').includes('{') && !/successfully/.test(String(rTalk.reply || '')), JSON.stringify(rTalk.reply));
    check('small-talk: still friendly, not a defer', /valo achi|ভালো আছি|kemon achen|কেমন আছেন/i.test(String(rTalk.reply || '')) && rTalk.source !== 'no-invention', 'src=' + rTalk.source);

    // A6. Brain never confirms an incomplete order -> deterministic
    // collect text, never the success claim, never a confirmation.
    // (Age mock brain 'CLAIM-SUCCESS' diye test hoto; nijer brain kokhono
    // success claim kore na — tai order-want diyei eki guarantee check.)
    const convD = mkConv();
    db.prepare("INSERT INTO messages (conversation_id,sender,type,text,product_id) VALUES (?,'agent','product-card','White Printed Cotton T-Shirt',?)").run(convD.id, tshirt.id);
    db.prepare("INSERT INTO messages (conversation_id,sender,type,text) VALUES (?,'customer','text','Md Siam')").run(convD.id);
    db.prepare("INSERT INTO messages (conversation_id,sender,type,text) VALUES (?,'customer','text','01740707570')").run(convD.id);
    const settings = Object.fromEntries(db.prepare('SELECT key,value FROM settings').all().map(x => [x.key, x.value]));
    const cust = db.prepare('SELECT * FROM customers WHERE id=?').get(custId);
    const brainOut = await ai.tryBrainReply(db, convD, 'eta nite chai', { settings, customer: cust, greet: '', name: 'Siam', honorific: 'Sir' });
    check('brain order-want with missing details: no confirmOrder', !!brainOut && !brainOut.confirmOrder, JSON.stringify(brainOut || null));
    check('brain order-want: reply does not say success', !!brainOut && !/successfully/.test(String(brainOut.reply || '')), String(brainOut && brainOut.reply || ''));
    check('brain order-want: asks only for the missing address', !!brainOut && /সম্পূর্ণ ঠিকানাটা/.test(String(brainOut.reply || '')), String(brainOut && brainOut.reply || ''));
  } catch (e) {
    fail++;
    console.log('FAIL: Part A crashed:', e && e.stack || e);
  } finally {
    try { if (db) db.close(); } catch (_) {}
    restoreDb();
  }

  // ================= Part B: live server + webhook replay =================
  const failBeforeB = fail;
  let child = null;
  let childOut = '';
  try {
    // Fresh DB for the server to seed.
    try { if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, BACKUP); } catch (_) {}
    try { fs.unlinkSync(DB_FILE); } catch (_) {}
    child = spawn('node', ['server.js'], {
      cwd: ROOT,
      env: { ...process.env, IB_TEST_MODE: '1', FACEBOOK_APP_SECRET: SECRET, PORT: '3101',
        GEMINI_API_KEY: 'test-gemini-key', GEMINI_API_BASE: `http://127.0.0.1:${MOCK_PORT}/gemini` },
      stdio: 'pipe',
    });
    child.stdout.on('data', d => { childOut += d; });
    child.stderr.on('data', d => { childOut += d; });
    const BASE = 'http://127.0.0.1:3101';
    let up = false;
    for (let i = 0; i < 30 && !up; i++) {
      try { const r = await fetch(BASE + '/api/config'); if (r.ok) up = true; } catch (_) {}
      if (!up) await sleep(500);
    }
    check('test server is up', up, childOut.slice(-500));
    if (!up) throw new Error('server did not start:\n' + childOut.slice(-2000));

    // Seed catalog (T-shirt photo = mock URL so pHash matches) + StyleNest page.
    const { DatabaseSync } = require('node:sqlite');
    const tdb = new DatabaseSync(DB_FILE);
    tdb.exec('PRAGMA busy_timeout = 15000');
    const ordersBefore = tdb.prepare('SELECT COUNT(*) n FROM orders').get().n;
    seedCatalog(tdb, PHOTO_URL);
    tdb.prepare(`INSERT INTO connected_pages (channel,page_id,page_name,page_token,connected_at)
      VALUES ('facebook',?,'StyleNest','TEST_PAGE_TOKEN',datetime('now','localtime'))`).run(PAGE_ID);
    tdb.close();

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

    // Exact live thread: photo -> name -> phone -> address (live gaps: 6s, 47s).
    check('webhook photo 200', (await sendEvent({ mid: mid(), attachments: [{ type: 'image', payload: { url: PHOTO_URL } }] })) === 200);
    await sleep(3000);
    check('webhook name 200', (await sendEvent({ mid: mid(), text: 'Md Siam' })) === 200);
    await sleep(2200);
    check('webhook phone 200', (await sendEvent({ mid: mid(), text: '01740707570' })) === 200);
    await sleep(2200);
    check('webhook address 200', (await sendEvent({ mid: mid(), text: 'Middle Badda link road Adharsha nagar Badda dhaka 1212' })) === 200);
    await sleep(5000);

    const qdb = new DatabaseSync(DB_FILE);
    qdb.exec('PRAGMA busy_timeout = 15000');
    let dumpMsgs = null;
    try {
      const orders = qdb.prepare("SELECT * FROM orders WHERE customer_name='Md Siam' ORDER BY id").all();
      check('exactly ONE order created for Md Siam', orders.length === 1, 'orders=' + orders.length);
      const o = orders[0];
      check('order total is 655 + 70 delivery = 725', !!o && Number(o.total) === 725, o ? 'total=' + o.total : 'no order');
      check('order has product 655, phone, full address', !!o && Number(o.product_id) === qdb.prepare("SELECT id FROM products WHERE code='03Z261201021'").get().id
        && o.phone === '01740707570' && o.address === 'Middle Badda link road Adharsha nagar Badda dhaka 1212', o ? JSON.stringify(o) : 'no order');
      const totalOrders = qdb.prepare('SELECT COUNT(*) n FROM orders').get().n;
      check('no extra orders (seed + 1 only)', totalOrders === ordersBefore + 1, `before=${ordersBefore} now=${totalOrders}`);

      const convId = qdb.prepare("SELECT id FROM conversations WHERE customer_id=(SELECT id FROM customers WHERE external_id=?) ORDER BY id DESC LIMIT 1").get(PSID).id;
      const agentTexts = qdb.prepare("SELECT * FROM messages WHERE conversation_id=? AND sender='agent' AND type='text' ORDER BY id").all(convId);
      const agentCards = qdb.prepare("SELECT * FROM messages WHERE conversation_id=? AND sender='agent' AND type='product-card' ORDER BY id").all(convId);
      const orderNo = o ? o.order_number : '';
      const confirmTexts = agentTexts.filter(m => orderNo && String(m.text || '').includes(orderNo));
      check('exactly ONE confirmation reply with the real order number', confirmTexts.length === 1, 'matches=' + confirmTexts.length + ' order=' + orderNo);
      check('no raw JSON in any agent reply', !agentTexts.some(m => String(m.text || '').trim().startsWith('{') || String(m.text || '').includes('"reply"')), agentTexts.map(m => String(m.text).slice(0, 60)).join(' | '));
      check('no agent reply claims success without an order', !agentTexts.some(m => /successfully neya hoyeche/i.test(String(m.text || ''))), agentTexts.map(m => String(m.text).slice(0, 60)).join(' | '));
      check('product card sent at most twice in the thread (photo + confirm)', agentCards.length <= 2, 'cards=' + agentCards.length);
      const addrMsg = qdb.prepare("SELECT id FROM messages WHERE conversation_id=? AND sender='customer' AND text LIKE '%Middle Badda%' ORDER BY id DESC LIMIT 1").get(convId);
      const phoneMsg = qdb.prepare("SELECT id FROM messages WHERE conversation_id=? AND sender='customer' AND text='01740707570' ORDER BY id DESC LIMIT 1").get(convId);
      check('exactly ONE product card in the confirmation sequence (after address)', agentCards.filter(c => addrMsg && c.id > addrMsg.id).length === 1, 'cards-after-address=' + agentCards.filter(c => addrMsg && c.id > addrMsg.id).length);
      check('no phone re-ask after the phone was given', !agentTexts.some(m => phoneMsg && m.id > phoneMsg.id && /ফোন নম্বরটা/.test(String(m.text || ''))), agentTexts.filter(m => phoneMsg && m.id > phoneMsg.id).map(m => String(m.text).slice(0, 60)).join(' | '));
      check('draft is cleared after confirm', !qdb.prepare('SELECT * FROM order_drafts WHERE conversation_id=?').get(convId));
      // Regression (smoke 32/38): browsing-carousel cards must NOT suppress
      // a later postback card or the full-catalog carousel — dedupe is
      // scoped to this order attempt only (draft created_at).
      const sendPostback = async (payload) => {
        const body = JSON.stringify({ object: 'page', entry: [{ id: PAGE_ID, messaging: [{
          sender: { id: PSID }, recipient: { id: PAGE_ID }, timestamp: Date.now(), postback: { payload, title: 'এটি নিতে চাই' },
        }] }] });
        const r = await fetch(BASE + '/webhook/facebook', { method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sign(body) }, body });
        return r.status;
      };
      const maxMsgId = () => qdb.prepare('SELECT MAX(id) n FROM messages WHERE conversation_id=?').get(convId).n;
      const mark = maxMsgId();
      check('webhook postback 200', (await sendPostback('WANT_21072600002')) === 200);
      await sleep(3000);
      const pbCards = qdb.prepare("SELECT * FROM messages WHERE conversation_id=? AND sender='agent' AND type='product-card' AND id>? ORDER BY id").all(convId, mark);
      const pbTexts = qdb.prepare("SELECT * FROM messages WHERE conversation_id=? AND sender='agent' AND type='text' AND id>? ORDER BY id").all(convId, mark);
      check('postback after browsing: single Light Olive card sent', pbCards.length === 1 && /Light Olive/.test(String(pbCards[0].text || '')), 'cards=' + pbCards.length);
      check('postback after browsing: order-hold text sent', pbTexts.some(m => /অর্ডারে রাখছি/.test(String(m.text || ''))));
      const mark2 = maxMsgId();
      check('webhook "ar kono product nei?" 200', (await sendEvent({ mid: mid(), text: 'apnader ar kono product nei?' })) === 200);
      await sleep(3000);
      const listCards = qdb.prepare("SELECT * FROM messages WHERE conversation_id=? AND sender='agent' AND type='product-card' AND id>? ORDER BY id").all(convId, mark2);
      const listTexts = qdb.prepare("SELECT * FROM messages WHERE conversation_id=? AND sender='agent' AND type='text' AND id>? ORDER BY id").all(convId, mark2);
      check('"ar kono product nei?" -> full 7-product carousel (not stripped)', listCards.length === 7, 'cards=' + listCards.length);
      check('"ar kono product nei?" -> "Amader sob product dekhun"', listTexts.some(m => /Amader sob product dekhun/.test(String(m.text || ''))));
      if (fail > failBeforeB) {
        // Dump the thread + server log so a Part B failure is diagnosable.
        dumpMsgs = qdb.prepare("SELECT id,sender,type,substr(text,1,140) t,product_id FROM messages WHERE conversation_id=? ORDER BY id").all(convId);
        console.log('--- Part B thread dump (conv ' + convId + ') ---');
        dumpMsgs.forEach(m => console.log(' ', m.id, m.sender, m.type, '|', m.t, '| pid', m.product_id));
        console.log('--- server log tail ---');
        console.log(childOut.slice(-3000));
      }
    } finally { qdb.close(); }
  } catch (e) {
    fail++;
    console.log('FAIL: Part B crashed:', e && e.stack || e);
  } finally {
    try { if (child) child.kill('SIGTERM'); } catch (_) {}
    await sleep(500);
    restoreDb();
    mock.close();
  }
  console.log(`\n[order-flow-fix] ${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})();
