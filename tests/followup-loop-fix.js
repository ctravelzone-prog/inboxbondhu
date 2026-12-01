// Regression test for the follow-up spam loop (1 Dec, Karim Hossain):
// a WhatsApp follow-up with no Messenger route was re-added as a local
// agent message every 5 min (23 identical copies, 04:55-06:44) because
// runScheduledJobs only marked sent=1 on 'sent'/'queued', while
// sendThreadMessage returns 'skipped' (no external_id) for WhatsApp chats.
// Fixed: no Messenger route -> mark sent=1, write NO local message.
// Messenger follow-ups with a route must still send exactly once.
// Run against a TEST-MODE server (IB_TEST_MODE=1, FACEBOOK_APP_SECRET=<redacted>)
// on localhost:3000 with a FRESH DB (seed: Karim WhatsApp lead/follow-up,
// Nusrat Messenger lead/follow-up).
// Usage: node tests/followup-loop-fix.js
const { execFileSync } = require('child_process');

const BASE = 'http://localhost:3000';
const KARIM_TEXT = 'Assalamu Alaikum Karim bhai! Jacket-ta ekhono stock-e ache';
const NUSRAT_TEXT = 'Assalamu Alaikum Nusrat apu! Saree-r aro chobi pathiye dicchi';

// GET /api/followups sudhu sent=0 gulo dey — tai sent state DB theke poro.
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

let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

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
  const post = (p, body) => api(p, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });

  // Seed state: Karim follow-up (id 1) due + unsent; conv 3 has 2 seed messages.
  let fus = await get('/api/followups');
  const karim = fus.find(f => f.id === 1);
  check('seed: Karim follow-up due + sent=0', karim && karim.sent === 0, JSON.stringify(karim));
  let conv3 = await get('/api/conversations/3');
  const karimMsgs0 = (conv3.messages || []).length;
  check('seed: Karim conv has 2 messages', karimMsgs0 === 2, 'got ' + karimMsgs0);

  // Messenger route AGE bosao — nahole 1st tick-ei Nusrat-er follow-up-o
  // (tokhon external_id nei bole) skipped hoye sent=1 hoye jeto.
  dbRun("UPDATE customers SET external_id='test-psid-nusrat' WHERE id=4");
  dbRun("INSERT INTO connected_pages (channel,page_id,page_name,page_token) VALUES ('facebook','61596836051362','StyleNest','TEST_PAGE_TOKEN')");
  // due_at Dhaka wall-clock-e lekha, kintu scheduler UTC dhore parse kore —
  // tai 10:00 AM-er follow-up UTC 10:00 na howa porjonto due hoy na.
  // Test-er jonno due_at ager dine bosao (Karim-er motoi).
  dbRun("UPDATE followups SET due_at='2026-11-30 10:00:00' WHERE id=2");
  const conv4a = await get('/api/conversations/4');
  const nusratMsgs0 = (conv4a.messages || []).length;

  // 1st scheduler tick: WhatsApp follow-up must be terminal-marked, NO local copy.
  await post('/api/test/scheduler-run');
  await sleep(300);
  check('after 1st tick: Karim follow-up sent=1', dbRow('SELECT sent FROM followups WHERE id=1')?.sent === 1);
  conv3 = await get('/api/conversations/3');
  const copies = (conv3.messages || []).filter(m => String(m.text || '').includes(KARIM_TEXT)).length;
  check('after 1st tick: 0 copies of follow-up text in Karim chat', copies === 0, 'copies=' + copies);
  check('after 1st tick: Karim conv still 2 messages', (conv3.messages || []).length === 2, 'got ' + (conv3.messages || []).length);

  // 2nd tick: nothing re-fires (the loop is dead).
  await post('/api/test/scheduler-run');
  await sleep(300);
  conv3 = await get('/api/conversations/3');
  check('after 2nd tick: still 2 messages, no loop', (conv3.messages || []).length === 2);

  // Messenger regression: Nusrat (route ache) — scheduler must deliver
  // her follow-up exactly once.
  await post('/api/test/scheduler-run');
  await sleep(300);
  check('Messenger: Nusrat follow-up sent=1', dbRow('SELECT sent FROM followups WHERE id=2')?.sent === 1);
  const conv4b = await get('/api/conversations/4');
  const nCopies = (conv4b.messages || []).filter(m => String(m.text || '').includes(NUSRAT_TEXT)).length;
  check('Messenger: exactly 1 copy delivered to Nusrat chat', nCopies === 1, 'copies=' + nCopies);
  check('Messenger: conv grew by exactly 1', (conv4b.messages || []).length === nusratMsgs0 + 1,
    `before=${nusratMsgs0} after=${(conv4b.messages || []).length}`);
  await post('/api/test/scheduler-run');
  await sleep(300);
  const conv4c = await get('/api/conversations/4');
  check('Messenger: 2nd tick adds nothing', (conv4c.messages || []).length === (conv4b.messages || []).length);

  console.log(`\n${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('TEST ERROR:', e); process.exit(1); });
