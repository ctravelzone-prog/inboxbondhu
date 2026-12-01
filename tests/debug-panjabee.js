// DEBUG ONLY: replay greeting + panjabee with the mock brain and dump
// every agent message + outbox row + brain hits, to find why the
// carousel came back as 2 identical cards and the greeting lost its salam.
// Run: node tests/debug-panjabee.js
const fs = require('fs');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const DB_FILE = path.join(ROOT, 'data', 'inboxbondhu.db');
const BACKUP = '/tmp/ib-debug-panjabee-backup.db';
const PAGE_ID = '61596836051362';
const PSID = 'test-psid-debug';
const SECRET = 'testsecret';
const PORT = 3103;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function brainReplyFor(body) {
  let parsed = {};
  try { parsed = JSON.parse(body); } catch (_) {}
  const partsText = ((((parsed.contents || [])[0] || {}).parts || [])[0] || {}).text || '';
  const now = partsText.includes('Customer now: ') ? partsText.split('Customer now: ').pop() : partsText;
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
      env: { ...process.env, IB_TEST_MODE: '1', FACEBOOK_APP_SECRET: SECRET, PORT: String(PORT),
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
    if (!up) throw new Error('server did not start:\n' + childOut.slice(-2000));
    const login = await (await fetch(BASE + '/api/login', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@inboxbondhu.local', password: 'demo1234' }) })).json();
    const H = { 'x-demo-token': login.token };
    const api = async (p, opts = {}) => {
      const r = await fetch(BASE + p, { ...opts, headers: { ...(opts.headers || {}), ...H } });
      return { status: r.status, body: await r.json().catch(() => ({})) };
    };
    await api('/api/products/sync-catalog', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ feedUrl: 'https://docs.google.com/spreadsheets/d/1R0ZPLuUv87KIAf4qUu5cRddLC6Z_z7CEi_q417kLT2w/export?format=csv' }) });
    const { DatabaseSync } = require('node:sqlite');
    const tdb = new DatabaseSync(DB_FILE);
    tdb.exec('PRAGMA busy_timeout = 15000');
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
    const dump = (label) => {
      const db = new DatabaseSync(DB_FILE);
      db.exec('PRAGMA busy_timeout = 15000');
      const cid = db.prepare('SELECT id FROM conversations WHERE customer_id=(SELECT id FROM customers WHERE external_id=?) ORDER BY id DESC LIMIT 1').get(PSID).id;
      const msgs = db.prepare("SELECT id,sender,type,text,product_id FROM messages WHERE conversation_id=? ORDER BY id").all(cid);
      console.log(`\n--- ${label} (geminiHits=${geminiHits}) ---`);
      for (const m of msgs) {
        let pname = '';
        if (m.product_id) { const p = db.prepare('SELECT code,name FROM products WHERE id=?').get(m.product_id); pname = p ? ` [${p.code} ${p.name}]` : ' [?pid]'; }
        console.log(`#${m.id} ${m.sender}/${m.type}${pname}: ${String(m.text || '').slice(0, 200)}`);
      }
      const box = db.prepare('SELECT id,kind,status FROM outbox ORDER BY id').all();
      console.log('outbox:', JSON.stringify(box));
      db.close();
    };

    console.log('greeting status:', await sendEvent({ mid: mid(), text: 'ki obostha kemon achen?' }));
    await sleep(4000);
    dump('after greeting');
    console.log('panjabee status:', await sendEvent({ mid: mid(), text: 'panjabee lagto ar ki' }));
    await sleep(5000);
    dump('after panjabee');
    console.log('dislike status:', await sendEvent({ mid: mid(), text: 'pochondo hoy nai, onno kichu dekhan' }));
    await sleep(5000);
    dump('after dislike');
    console.log('\n--- server log tail ---');
    console.log(childOut.slice(-3000));
  } catch (e) {
    console.error('DEBUG ERROR:', e);
  } finally {
    if (child) { try { child.kill('SIGTERM'); } catch (_) {} await sleep(1200); }
    mock.close();
    try { if (fs.existsSync(BACKUP)) { fs.copyFileSync(BACKUP, DB_FILE); fs.unlinkSync(BACKUP); } } catch (_) {}
  }
})();
