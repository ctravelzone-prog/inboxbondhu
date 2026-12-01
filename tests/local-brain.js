// NIJER BRAIN (brain-local.js) regression test — kono Gemini/Groq/mock noy.
// Siam-er failing message-gulo + shop domain intent-gulo local brain-ei
// thik uttor dey kina, kono baire-r API call chara.
// Usage: node tests/local-brain.js  (nijer test-mode server spawn kore)
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { DatabaseSync } = require('node:sqlite');

const ROOT = '/home/hatch/workspace/inboxbondhu';
const DB = path.join(ROOT, 'data', 'inboxbondhu.db');
const BAK = '/tmp/ib-local-brain-backup.db';
const PORT = 3108;
const BASE = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};

(async () => {
  if (fs.existsSync(DB)) fs.copyFileSync(DB, BAK);
  try { fs.unlinkSync(DB); } catch (_) {}
  // Kono Gemini/Groq key NAI, kono mock brain-o NAI — local brain-i ekmatro.
  const child = spawn('node', ['server.js'], { cwd: ROOT,
    env: { ...process.env, IB_TEST_MODE: '1', FACEBOOK_APP_SECRET: 'testsecret', PORT: String(PORT) }, stdio: 'pipe' });
  let up = false;
  for (let i = 0; i < 40 && !up; i++) {
    try { const r = await fetch(BASE + '/api/config'); if (r.ok) up = true; } catch (_) {}
    if (!up) await sleep(500);
  }
  check('server up (no keys, no mock)', up);
  const login = await (await fetch(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@inboxbondhu.local', password: 'demo1234' }) })).json();
  const H = { 'x-demo-token': login.token, 'Content-Type': 'application/json' };
  const api = async (p, opts = {}) => { const r = await fetch(BASE + p, { headers: H, ...opts }); return r.json(); };
  // Asol catalog (Google Sheet) sync — live-er moto 7 real product (6 panjabi),
  // na hole seed-e 1-ta panjabi diye '3-5 card' test kora jay na.
  try {
    await api('/api/products/sync-catalog', { method: 'POST', body: JSON.stringify({ feedUrl: 'https://docs.google.com/spreadsheets/d/1R0ZPLuUv87KIAf4qUu5cRddLC6Z_z7CEi_q417kLT2w/export?format=csv' }) });
    for (let i = 0; i < 20; i++) { const pr = await api('/api/products'); if ((pr.products || pr || []).length >= 19 || (pr.products && pr.products.length >= 19)) break; await sleep(500); }
  } catch (e) { console.log('catalog sync note:', String(e && e.message || e).slice(0, 80)); }

  // ---- Part A: direct askLocal (in-process, same DB file) ----
  const db = new DatabaseSync(DB); db.exec('PRAGMA busy_timeout = 15000');
  const local = require('../brain-local');
  const settings = Object.fromEntries(db.prepare('SELECT key,value FROM settings').all().map(r => [r.key, r.value]));
  const conv = db.prepare('SELECT * FROM conversations WHERE id=1').get();
  const customer = db.prepare('SELECT * FROM customers WHERE id=?').get(conv.customer_id);
  const ctx = { settings, customer, greet: '', name: customer.name.split(' ')[0], honorific: 'Sir', pageName: 'StyleNest', isFirst: false };

  // 1. Greeting — brain-down noy, proper welcome (page + Sir + help offer).
  let out = await local.askLocal(db, conv, 'Hello', { ...ctx, isFirst: true });
  check('Hello -> proper greeting, no brain-down', out && out.reply && /স্বাগতম|kivabe sahajjo/i.test(out.reply) && !/jogajog hocche na/i.test(out.reply), JSON.stringify(out && out.reply).slice(0, 150));
  // 2. Suggest with misspelling — panjabee.
  out = await local.askLocal(db, conv, 'panjabee lagto ar ki', ctx);
  check('panjabee -> 3-5 product codes, no deferral', out && Array.isArray(out.product_codes) && out.product_codes.length >= 3 && !out.needs_team, JSON.stringify(out && out.product_codes));
  check('panjabee -> "Ei option-gulo dekhun"', out && /Ei option-gulo dekhun/.test(out.reply || ''), String(out && out.reply).slice(0, 120));
  // 3. Show more — age dekhano gulo bad diye baki.
  const firstCodes = out.product_codes;
  const shownIds = firstCodes.map(c => { const p = local.findProductByCode(db, c); return p ? p.id : null; }).filter(Boolean);
  for (const pid of shownIds) db.prepare("INSERT INTO messages (conversation_id, sender, text, product_id) VALUES (1, 'agent', 'card', ?)").run(pid);
  out = await local.askLocal(db, conv, 'onno kichu nei?', ctx);
  const overlap = (out.product_codes || []).filter(c => firstCodes.includes(c));
  check('onno kichu nei? -> baki products (no repeat), no echo/defer', out && out.product_codes.length > 0 && overlap.length === 0 && !/ki jante chaichen|team-er kache/i.test(out.reply || ''), JSON.stringify(out && out.product_codes) + ' | ' + String(out && out.reply).slice(0, 100));
  // 4. Dislike — na-dekhano gulo.
  out = await local.askLocal(db, conv, 'pochondo hoy nai', ctx);
  check('pochondo hoy nai -> other options, no order-collect', out && out.product_codes.length > 0 && !/naam.*phone|thikana din/i.test(out.reply || ''), JSON.stringify(out && out.product_codes));
  // 5. Price — exact catalog price + card.
  const prods = local.shopProducts(db);
  const named = prods[0];
  out = await local.askLocal(db, conv, `${named.name.split(' ')[0]}-er daam koto?`, ctx);
  check('price -> exact price + card, no invention', out && out.reply && out.reply.includes('৳' + named.price) && out.card_code, JSON.stringify(out).slice(0, 200));
  // 6. Budget filter — moddhe na thakle sototar sathe 'nei' + sostar dik theke kachakachi.
  out = await local.askLocal(db, conv, 'panjabi lagbe 1000 takar moddhe', ctx);
  const over = (out.product_codes || []).map(c => local.findProductByCode(db, c)).filter(p => p && Number(p.price) > 1000);
  const cheapestPanjabi = local.shopProducts(db).filter(p => /panjabi/i.test((p.name || '') + ' ' + (p.category || ''))).sort((a, b) => Number(a.price) - Number(b.price))[0];
  check('budget 1000 -> honest nei + cheapest first', /moddhe.*nei|nei.*moddhe/i.test(out.reply || '') && out.product_codes[0] === (cheapestPanjabi.code || String(cheapestPanjabi.id)), JSON.stringify(out.product_codes) + ' | ' + String(out.reply).slice(0, 120));
  // 7. Unknown product — honest 'nei', no invented price.
  out = await local.askLocal(db, conv, 'iphone-er daam koto?', ctx);
  check('unknown product -> honest nei, no price', out && /nei/i.test(out.reply || '') && !/৳\d/.test(out.reply || ''), String(out && out.reply).slice(0, 150));
  // 8. Delivery / COD.
  out = await local.askLocal(db, conv, 'delivery charge koto? COD ache?', ctx);
  check('delivery -> real charges + COD', out && /৳70/.test(out.reply || '') && /COD/i.test(out.reply || ''), String(out && out.reply).slice(0, 120));
  // 9b. LIVE BUG (1 Dec 4:54 PM, Siam-er test): 'Assalamualaikum keu
  // achen?' ke stock_ask-e fele 'list-e nei' bolechilo. Greeting kokhono
  // product proshno noy — salam/keu-achen/hello sob greeting-i hobe.
  const greetCases = ['Assalamualaikum keu achen?', 'keu achen?', 'assalamualaikum', 'Hey??', 'apni achen?'];
  for (const g of greetCases) {
    out = await local.askLocal(db, conv, g, { ...ctx, isFirst: true });
    check(`greeting '${g}' -> welcome, never 'list-e nei'`, out && /Assalamu Alaikum|আসসালামু আলাইকুম/.test(out.reply || '') && !/list-e nei/i.test(out.reply || '') && !(out.product_codes || []).length, JSON.stringify(out && out.reply).slice(0, 130));
  }
  // 9c. Classifier sanity: 'onno kichu nei?' classify-e dislike-e jete
  // pare (duita intent-i 3-ta token mile) — kintu askLocal-er guard
  // ('onno kichu nei' -> show_more) uttor thik kore; behavior check
  // upore (line ~64) ache, tai ekhane classify assert kora hoy na.
  // 'panjabee lagto ar ki' — shudhu classify show_more dey ('ar ki'
  // tail), kintu live path (resolveIntent: product + chai -> suggest)
  // thik kore; tai resolveIntent-ei mapo.
  const cls2 = local.resolveIntent('panjabee lagto ar ki', db);
  check('classifier: panjabee -> suggest', cls2.intent === 'suggest', JSON.stringify(cls2));
  db.close();

  // ---- Part B: wiring via draft endpoint (real agentReply path) ----
  // NOTUN conversation (kono draft/order nei) — 'Hello' bolle greeting-i
  // aste hobe (brain-down noy). Seed conv 1-e draft ache, tai ota noy.
  const db2 = new DatabaseSync(DB); db2.exec('PRAGMA busy_timeout = 15000');
  db2.prepare("INSERT INTO customers (name, phone, channel, external_id) VALUES ('Test User', '01700000001', 'facebook', 'test-user-1')").run();
  const custId = db2.prepare('SELECT last_insert_rowid() id').get().id;
  db2.prepare('INSERT INTO conversations (customer_id, channel) VALUES (?, \'facebook\')').run(custId);
  const convId = db2.prepare('SELECT last_insert_rowid() id').get().id;
  db2.prepare('INSERT INTO messages (conversation_id, sender, text) VALUES (?, \'customer\', \'Hello\')').run(convId);
  db2.close();
  const draft = await api('/api/ai/assistant/draft', { method: 'POST', body: JSON.stringify({ conversationId: convId }) });
  check('draft Hello -> greeting (source ai-brain)', draft && draft.source === 'ai-brain' && /স্বাগতম|kivabe sahajjo/i.test(draft.draft || ''), JSON.stringify(draft).slice(0, 200));
  check('draft Hello -> NO brain-down text', draft && !/jogajog hocche na/i.test(draft.draft || ''), String(draft && draft.draft).slice(0, 120));

  try { child.kill(); } catch (_) {}
  if (fs.existsSync(BAK)) fs.copyFileSync(BAK, DB);
  console.log(`\nlocal-brain: ${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('TEST ERROR:', e); process.exit(2); });
