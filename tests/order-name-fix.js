// Order-name fix (live bug 1 Dec 6:37 PM): customer "Hello Assalamu alaikum"
// bolle order-er naam hoye gechilo "Hello Assalamu alaikum" (bill-eo tai
// dekha geche) — greeting kokhono naam noy; naam na bolle profile-er naam
// (Facebook profile) use hobe; explicit naam thakle setai jite.
// Usage: node tests/order-name-fix.js
const fs = require('fs');
const path = require('path');
const ROOT = '/home/hatch/workspace/inboxbondhu';
const DB_FILE = path.join(ROOT, 'data', 'inboxbondhu.db');
const BAK = '/tmp/ib-ordername-backup.db';

let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};

(async () => {
  if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, BAK);
  try { fs.unlinkSync(DB_FILE); } catch (_) {}
  const { initDb } = require('../db');
  const db = initDb();
  const ai = require('../ai');

  // parseOrderDetails: greeting / chhoto kotha kokhono naam noy.
  check("parse: 'Hello Assalamu alaikum' -> no name", ai.parseOrderDetails('Hello Assalamu alaikum').name === '', JSON.stringify(ai.parseOrderDetails('Hello Assalamu alaikum')));
  check("parse: 'Assalamu alaikum' -> no name", ai.parseOrderDetails('Assalamu alaikum').name === '');
  check("parse: 'hi' -> no name", ai.parseOrderDetails('hi').name === '');
  check("parse: 'kemon achen' -> no name", ai.parseOrderDetails('kemon achen').name === '', JSON.stringify(ai.parseOrderDetails('kemon achen')));
  check("parse: 'kemon achen, amar naam Rahim' -> name Rahim", ai.parseOrderDetails('kemon achen, amar naam Rahim').name === 'Rahim', JSON.stringify(ai.parseOrderDetails('kemon achen, amar naam Rahim')));
  check("parse: 'amar naam Rahim Uddin' -> name Rahim Uddin", ai.parseOrderDetails('amar naam Rahim Uddin').name === 'Rahim Uddin');
  check("parse: phone only -> phone, no name", (() => { const d = ai.parseOrderDetails('01740707570'); return d.phone === '01740707570' && d.name === ''; })(), JSON.stringify(ai.parseOrderDetails('01740707570')));
  check("parse: address only -> address, no name", (() => { const d = ai.parseOrderDetails('Link road, Middle Badda Dhaka 1212'); return /Middle Badda/.test(d.address || '') && d.name === ''; })(), JSON.stringify(ai.parseOrderDetails('Link road, Middle Badda Dhaka 1212')));

  const mkConv = (custName, externalId) => {
    const cr = db.prepare(`INSERT INTO customers (name,phone,channel,external_id) VALUES (?,?, 'Messenger', ?)`).run(custName, '', externalId);
    const custId = Number(cr.lastInsertRowid);
    const r = db.prepare(`INSERT INTO conversations (customer_id,channel,status,unread,last_message,is_test) VALUES (?,'Messenger','AI',0,'',1)`).run(custId);
    return { custId, convId: Number(r.lastInsertRowid) };
  };
  const insMsg = db.prepare(`INSERT INTO messages (conversation_id,sender,type,text,created_at) VALUES (?, 'customer','text',?,'2026-12-01 18:35:00')`);

  // Live thread replay: profile 'Md Siam', messages greeting -> phone -> address.
  const c1 = mkConv('Md Siam', 'TEST_PSID_NAME1');
  insMsg.run(c1.convId, 'Hello Assalamu alaikum');
  insMsg.run(c1.convId, '01740707570');
  insMsg.run(c1.convId, 'Link road, Middle Badda Dhaka 1212');
  const m1 = ai.collectOrderDetails(db, c1.convId, 'Link road, Middle Badda Dhaka 1212');
  check("collect: greeting history -> profile name 'Md Siam'", m1.customer_name === 'Md Siam', JSON.stringify(m1));
  check('collect: phone from history', m1.phone === '01740707570', JSON.stringify(m1));
  check('collect: address from history', /Middle Badda/.test(m1.address || ''), JSON.stringify(m1));

  // Explicit naam profile naam-er upore jite.
  const c2 = mkConv('Profile Name', 'TEST_PSID_NAME2');
  insMsg.run(c2.convId, 'amar naam Rahim Uddin');
  insMsg.run(c2.convId, '01711111111');
  insMsg.run(c2.convId, 'House 5, Road 3, Dhanmondi, Dhaka');
  const m2 = ai.collectOrderDetails(db, c2.convId, 'House 5, Road 3, Dhanmondi, Dhaka');
  check("collect: explicit name 'Rahim Uddin' beats profile name", m2.customer_name === 'Rahim Uddin', JSON.stringify(m2));

  // Profile naam nei + explicit naam nei -> khali (naam chaite hobe).
  const c3 = mkConv('', 'TEST_PSID_NAME3');
  insMsg.run(c3.convId, '01722222222');
  const m3 = ai.collectOrderDetails(db, c3.convId, '01722222222');
  check('collect: no profile name + no explicit name -> empty (ask for name)', m3.customer_name === '' && m3.phone === '01722222222', JSON.stringify(m3));

  // Purono draft-e greeting-naam thakle bad (fix-er age save hoyeche).
  const c4 = mkConv('Md Siam', 'TEST_PSID_NAME4');
  ai.saveDraft(db, c4.convId, { product_id: 0, customer_name: 'Hello Assalamu alaikum', phone: '', address: '', stage: 'awaiting-details' });
  const m4 = ai.collectOrderDetails(db, c4.convId, 'Hello Assalamu alaikum');
  check("collect: stale greeting name in draft -> profile name 'Md Siam'", m4.customer_name === 'Md Siam', JSON.stringify(m4));

  try { db.close(); } catch (_) {}
  if (fs.existsSync(BAK)) fs.copyFileSync(BAK, DB_FILE);
  console.log(`\norder-name-fix: ${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('TEST ERROR:', e); try { if (fs.existsSync(BAK)) fs.copyFileSync(BAK, DB_FILE); } catch (_) {} process.exit(2); });
