// Human-like presence (seen → typing → text): customer msg dile age
// mark_seen, tarpor typing_on, tarpor uttor — hut-hat text noy.
// Run against a TEST-MODE server (IB_TEST_MODE=1, FACEBOOK_APP_SECRET=<redacted>)
// on localhost:3000 with a FRESH DB (like followup-loop-fix.js).
// Test mode-e prottek Graph call /tmp/ib-outbox.log-e lekha hoy — shekhan
// thekei sender_action-er order verify kora hoy.
// Usage: node tests/seen-typing.js
const crypto = require('crypto');
const fs = require('fs');
const { execFileSync } = require('child_process');

const BASE = 'http://localhost:3000';
const SECRET = 'testsecret';
const PAGE_ID = '61596836051362';
const PSID = 'TEST_PSID_SEEN1';

let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function dbRow(sql) {
  const out = execFileSync('node', ['-e',
    `const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync('data/inboxbondhu.db');` +
    `console.log(JSON.stringify(db.prepare(${JSON.stringify(sql)}).get()||null));db.close();`],
    { encoding: 'utf8' });
  return JSON.parse(out);
}
function dbRun(sql) {
  execFileSync('node', ['-e',
    `const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync('data/inboxbondhu.db');` +
    `db.prepare(${JSON.stringify(sql)}).run();db.close();`], { stdio: 'pipe' });
}
async function api(path, opts = {}) {
  const r = await fetch(BASE + path, opts);
  return r.json();
}

(async () => {
  const login = await api('/api/login', { method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@inboxbondhu.local', password: 'demo1234' }) });
  const H = { 'x-demo-token': login.token };
  const get = (p) => api(p, { headers: H });

  // Seed: connected page + customer (Messenger, PSID) + conversation.
  dbRun(`INSERT OR IGNORE INTO connected_pages (channel,page_id,page_name,page_token) VALUES ('facebook','${PAGE_ID}','StyleNest','TEST_PAGE_TOKEN')`);
  dbRun(`INSERT INTO customers (name,phone,channel,external_id) VALUES ('Test Buyer','','Messenger','${PSID}')`);
  const cust = dbRow(`SELECT id FROM customers WHERE external_id='${PSID}'`);
  check('seed: customer with PSID', !!(cust && cust.id), JSON.stringify(cust));
  dbRun(`INSERT INTO conversations (customer_id,channel,status,unread,last_message,is_test) VALUES (${cust.id},'Messenger','AI',0,'',1)`);
  const conv = dbRow(`SELECT id FROM conversations WHERE customer_id=${cust.id} ORDER BY id DESC LIMIT 1`);

  // Outbox log porishkar koro — shudhu ei test-er call-guloi thakbe.
  try { fs.unlinkSync('/tmp/ib-outbox.log'); } catch (_) {}

  // Customer message "Hi" (HMAC-signed webhook event).
  const sign = (body) => 'sha256=' + crypto.createHmac('sha256', SECRET).update(body).digest('hex');
  const payload = JSON.stringify({ object: 'page', entry: [{ id: PAGE_ID, messaging: [{
    sender: { id: PSID }, recipient: { id: PAGE_ID }, timestamp: Date.now(),
    message: { mid: 'mid.seen1.' + Date.now(), text: 'Hi' },
  }] }] });
  const r = await fetch(BASE + '/webhook/facebook', { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sign(payload) }, body: payload });
  check('webhook message 200', r.status === 200, 'got ' + r.status);
  // Burst wait (test mode 1.2s) + brain + typing delay (test mode 50ms) + send.
  await sleep(5000);

  // Graph call-er order: mark_seen -> typing_on -> message send.
  let lines = [];
  try { lines = fs.readFileSync('/tmp/ib-outbox.log', 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)); }
  catch (e) { lines = []; }
  const sends = lines.filter(x => String(x.url || '').includes('/me/messages'));
  const findIdx = (pred) => sends.findIndex(x => {
    try { const b = JSON.parse(x.body || '{}'); return pred(b); } catch (_) { return false; }
  });
  const iSeen = findIdx(b => b.sender_action === 'mark_seen');
  const iTyping = findIdx(b => b.sender_action === 'typing_on');
  const iMsg = findIdx(b => b.message && typeof b.message.text === 'string');
  check('mark_seen sent to the customer PSID', iSeen >= 0, JSON.stringify(sends.map(s => s.body).slice(0, 4)));
  check('typing_on sent to the customer PSID', iTyping >= 0);
  check('reply message sent after typing', iMsg >= 0);
  check('order: seen -> typing -> text', iSeen >= 0 && iTyping > iSeen && iMsg > iTyping,
    `seen=${iSeen} typing=${iTyping} msg=${iMsg}`);
  check('mark_seen exactly once per reply', sends.filter(x => { try { return JSON.parse(x.body || '{}').sender_action === 'mark_seen'; } catch (_) { return false; } }).length === 1);
  check('typing_on exactly once per reply', sends.filter(x => { try { return JSON.parse(x.body || '{}').sender_action === 'typing_on'; } catch (_) { return false; } }).length === 1);

  // Agent reply-ta DB-te ache (greeting) — uttor-o geche, shudhu presence noy.
  const lastAgent = dbRow(`SELECT text AS t FROM messages WHERE conversation_id=${conv.id} AND sender='agent' ORDER BY id DESC LIMIT 1`);
  check('agent greeting reply stored', lastAgent && /স্বাগতম/.test(lastAgent.t || ''), JSON.stringify(lastAgent));

  console.log(`\nseen-typing: ${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})();
