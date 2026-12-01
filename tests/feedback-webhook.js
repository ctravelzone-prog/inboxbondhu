// Native Facebook feedback (Customer Feedback template submit): webhook-e
// messaging_feedback event asle review save hobe (stars + comment) + thanks
// message jabe. Live bug 1 Dec 6:41 PM: Siam star diye submit korleo page-er
// review-e dekhay ni — karon submitter page admin (Facebook-er niyom:
// admin nijer page-e review dite pare na, Facebook event-tao discard kore);
// kintu asol customer submit korle event ashe — ei test setai proman kore
// (amader dashboard-er review hisebe save hoy).
// Run against a TEST-MODE server (IB_TEST_MODE=1, FACEBOOK_APP_SECRET=testsecret)
// on localhost:3000 with a FRESH DB (like followup-loop-fix.js).
// Usage: node tests/feedback-webhook.js
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const BASE = 'http://localhost:3000';
const SECRET = 'testsecret';
const PAGE_ID = '61596836051362';
const PSID = 'TEST_PSID_FB1';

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

  // Seed: connected page + customer (Messenger, PSID) + conversation + order.
  dbRun(`INSERT OR IGNORE INTO connected_pages (channel,page_id,page_name,page_token) VALUES ('facebook','${PAGE_ID}','StyleNest','TEST_PAGE_TOKEN')`);
  dbRun(`INSERT INTO customers (name,phone,channel,external_id) VALUES ('Test Buyer','','Messenger','${PSID}')`);
  const cust = dbRow(`SELECT id FROM customers WHERE external_id='${PSID}'`);
  check('seed: customer with PSID', !!(cust && cust.id), JSON.stringify(cust));
  dbRun(`INSERT INTO conversations (customer_id,channel,status,unread,last_message,is_test) VALUES (${cust.id},'Messenger','AI',0,'',1)`);
  const conv = dbRow(`SELECT id FROM conversations WHERE customer_id=${cust.id} ORDER BY id DESC LIMIT 1`);
  const prod = dbRow(`SELECT id FROM products LIMIT 1`);
  dbRun(`INSERT INTO orders (order_number,customer_id,product_id,quantity,total,customer_name,phone,address,status) VALUES ('IB-TEST1',${cust.id},${prod.id},1,1000,'Test Buyer','01700000000','Test address','Confirmed')`);

  // Native feedback submit (Meta Customer Feedback template, CSAT 5 star).
  const sign = (body) => 'sha256=' + crypto.createHmac('sha256', SECRET).update(body).digest('hex');
  const payload = JSON.stringify({ object: 'page', entry: [{ id: PAGE_ID, messaging: [{
    sender: { id: PSID }, recipient: { id: PAGE_ID }, timestamp: Date.now(),
    feedback: { feedback_screens: [{ questions: [{ id: 'Q1', type: 'csat', payload: 5 }] }] },
  }] }] });
  const r = await fetch(BASE + '/webhook/facebook', { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sign(payload) }, body: payload });
  check('webhook feedback 200', r.status === 200, 'got ' + r.status);
  await sleep(1500);

  const rev = dbRow(`SELECT * FROM reviews WHERE customer_id=${cust.id} ORDER BY id DESC LIMIT 1`);
  check('review saved with 5 stars', rev && rev.stars === 5, JSON.stringify(rev));
  check('review linked to latest order IB-TEST1', rev && dbRow(`SELECT order_number AS n FROM orders WHERE id=${rev ? rev.order_id : -1}`) && dbRow(`SELECT order_number AS n FROM orders WHERE id=${rev ? rev.order_id : -1}`).n === 'IB-TEST1', JSON.stringify(rev));
  const fb = await api('/api/public/reviews');
  check('GET /api/public/reviews lists the review (page reviews)', Array.isArray(fb) && fb.some(x => x.stars === 5 && /Test Buyer/.test(x.reviewer || '')), JSON.stringify(fb).slice(0, 200));
  // Thanks message queued/sent to the customer (agent message, no raw claim).
  const thanks = dbRow(`SELECT text AS t FROM messages WHERE conversation_id=${conv.id} AND sender='agent' ORDER BY id DESC LIMIT 1`);
  check('thanks message sent (honest wording, no page-review claim)', thanks && /Dhonnobad/.test(thanks.t || '') && !/page review hisebe/.test(thanks.t || ''), JSON.stringify(thanks));

  console.log(`\nfeedback-webhook: ${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('TEST ERROR:', e); process.exit(2); });
