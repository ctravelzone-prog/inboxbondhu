// Code lookup test (ROUND8, 1 Dec 2026) — Siam: "product er code bolleo
// jeno ber kore dite pare".
// agentReply in-process, fresh DB: catalog code bare / dam koto sathe /
// lowercase / pure-digit -> card + asol daam; demo IB code -> card;
// phone eka kokhono code noy (kono card noy); ojana IB code -> 'pelam na';
// ojana catalog-moto code -> chupchap brain-e (kono vul claim noy).
// Run: node tests/code-lookup.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const DB_FILE = path.join(ROOT, 'data', 'inboxbondhu.db');
const BACKUP = '/tmp/ib-code-lookup-db-backup.db';
let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};

(async () => {
  try { if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, BACKUP); } catch (_) {}
  try { fs.unlinkSync(DB_FILE); } catch (_) {}
  const { initDb } = require('../db');
  const db = initDb();
  const ins = db.prepare(`INSERT INTO products (name,name_bn,price,size,stock,photo,category,description,video_link,delivery_days,code,source) VALUES (?,?,?,?,?,?,?,?,?,?,?, 'catalog')`);
  [
    ['Red Handloom Embroidered Cotton Panjabi', 'লাল পাঞ্জাবি', 1873, 'M, L, XL', 10, '', 'Panjabi', 'Premium cotton panjabi', '', '2-3 din', '15R270360056'],
    ['White Printed Cotton T-Shirt', 'সাদা টি-শার্ট', 655, 'M, L, XL', 10, '', 'T-Shirt', 'Combed cotton t-shirt', '', '2-3 din', '03Z261201021'],
    ['Light Olive Taaga Man Panjabi', 'হালকা জলপাই পাঞ্জাবি', 1459, 'M, L, XL', 10, '', 'Panjabi', 'Taaga panjabi', '', '2-3 din', '21072600002'],
    ['Beige Printed Cotton Panjabi', 'বেইজ পাঞ্জাবি', 1332, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '15R260360474'],
    ['Dark Brown Embroidered Cotton Slim Fit Panjabi', 'গাঢ় বাদামি পাঞ্জাবি', 2250, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '15R260360402'],
    ['White Printed Cotton Slim Fit Panjabi', 'সাদা পাঞ্জাবি', 1477, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '15R250360395'],
    ['Multicolour Printed Cotton Panjabi', 'বহুরঙা পাঞ্জাবি', 1909, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '23102600006'],
  ].forEach(r => ins.run(...r));
  // Demo seed product (IB code) — live-e 12 demo seed-er ekta.
  db.prepare(`INSERT INTO products (name,name_bn,price,size,stock,photo,category,description,video_link,delivery_days,code,source) VALUES (?,?,?,?,?,?,?,?,?,?,?, 'demo')`)
    .run('Panjabi', 'পাঞ্জাবি', 2250, 'M, L, XL', 10, '', 'Panjabi', 'Demo panjabi', '', '2-3 din', 'IB-PAN-0001');
  const cr = db.prepare(`INSERT INTO customers (name,phone,channel) VALUES ('Test Customer','','Messenger')`).run();
  const custId = Number(cr.lastInsertRowid);
  const mkConv = () => {
    const r = db.prepare(`INSERT INTO conversations (customer_id,channel,status,unread,last_message,is_test) VALUES (?,'Messenger','AI',0,'',1)`).run(custId);
    return db.prepare('SELECT * FROM conversations WHERE id=?').get(Number(r.lastInsertRowid));
  };
  const ai = require('../ai');

  // 1. Bare catalog code -> card + asol daam.
  let r = await ai.agentReply(db, mkConv(), '15R270360056', { isTest: true });
  check('bare catalog code 15R270360056 -> card + 1873', !!r.card && r.card.code === '15R270360056' && /1873/.test(String(r.reply || '')), JSON.stringify(r.reply || '').slice(0, 120));
  // 2. Pure-digit code bare -> card.
  r = await ai.agentReply(db, mkConv(), '21072600002', { isTest: true });
  check('bare pure-digit code 21072600002 -> card + 1459', !!r.card && r.card.code === '21072600002' && /1459/.test(String(r.reply || '')), JSON.stringify(r.reply || '').slice(0, 120));
  // 3. Code + dam koto -> card + daam.
  r = await ai.agentReply(db, mkConv(), '21072600002 dam koto', { isTest: true });
  check('code + dam koto -> Light Olive 1459', !!r.card && /1459/.test(String(r.reply || '')), JSON.stringify(r.reply || '').slice(0, 120));
  // 4. Lowercase code -> card (case-insensitive).
  r = await ai.agentReply(db, mkConv(), '15r270360056 er dam koto', { isTest: true });
  check('lowercase code -> card + 1873', !!r.card && r.card.code === '15R270360056' && /1873/.test(String(r.reply || '')), JSON.stringify(r.reply || '').slice(0, 120));
  // 5. Demo IB code -> card.
  r = await ai.agentReply(db, mkConv(), 'IB-PAN-0001', { isTest: true });
  check('demo IB code IB-PAN-0001 -> card + 2250', !!r.card && r.card.code === 'IB-PAN-0001' && /2250/.test(String(r.reply || '')), JSON.stringify(r.reply || '').slice(0, 120));
  // 6. Phone alone kokhono code noy — kono card noy, kono 'pelam na' noy.
  r = await ai.agentReply(db, mkConv(), '01740707570', { isTest: true });
  check('phone alone -> no card', !r.card, JSON.stringify(r.reply || '').slice(0, 120));
  // 7. Ojana IB code -> sototar sathe 'pelam na' (IB- nischito code).
  r = await ai.agentReply(db, mkConv(), 'IB-XXX-9999', { isTest: true });
  check('unknown IB code -> pelam na, no card', !r.card && /pelam na/i.test(String(r.reply || '')), JSON.stringify(r.reply || '').slice(0, 120));
  // 8. Ojana catalog-moto code -> chupchap brain-e (TrxID hotey pare) —
  // kono card noy, kono vul 'pelam na' claim noy.
  r = await ai.agentReply(db, mkConv(), '15R999999999', { isTest: true });
  check('unknown catalog-like code -> no card, no false claim', !r.card && !/pelam na/i.test(String(r.reply || '')), JSON.stringify(r.reply || '').slice(0, 120));

  try { db.close(); } catch (_) {}
  try { if (fs.existsSync(BACKUP)) fs.copyFileSync(BACKUP, DB_FILE); else if (fs.existsSync(DB_FILE)) fs.unlinkSync(DB_FILE); } catch (_) {}
  console.log(`\ncode-lookup: ${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('TEST ERROR:', e); try { if (fs.existsSync(BACKUP)) fs.copyFileSync(BACKUP, DB_FILE); } catch (_) {} process.exit(2); });
