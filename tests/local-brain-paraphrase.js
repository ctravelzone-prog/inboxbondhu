// Paraphrase test — NIJER BRAIN-er asol sokti: exact match na thakleo
// SIMILAR kotha bujhte hobe. Egulo training example-e NEI (held-out) —
// classifier-ke egulo diye check kora hoy.
// Usage: node tests/local-brain-paraphrase.js
const fs = require('fs');
const path = require('path');
const ROOT = '/home/hatch/workspace/inboxbondhu';
const DB_FILE = path.join(ROOT, 'data', 'inboxbondhu.db');
const BAK = '/tmp/ib-paraphrase-backup.db';

let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};

// [phrase, expected intent] — sob held-out (training-e nei).
const CASES = [
  ['kemon achen apnara?', 'how_are_you'],
  ['salam, keu ki achen ekhane?', 'greeting'],
  ['assalamualaikum bhaijan', 'greeting'],
  ['good morning bhai', 'greeting'],
  ['amar ekta panjabi dorkar', 'suggest'],
  ['panjabi kinte chai ekta', 'suggest'],
  ['valo ekta dress dekhan to', 'suggest'],
  ['saree kinbo', 'suggest'],
  ['notun design ki asche', 'suggest'],
  ['gift dewar moto kichu ache?', 'suggest'],
  ['eitar dam koto hobe?', 'price_ask'],
  ['koto taka porbe bolen to', 'price_ask'],
  ['damta ektu bolen', 'price_ask'],
  ['price koto eitar?', 'price_ask'],
  ['ektu komano jabe?', 'discount_ask'],
  ['kom dame diben?', 'discount_ask'],
  ['offer ki ache ekhon?', 'discount_ask'],
  ['coupon code ache?', 'discount_ask'],
  ['bkash e taka pathano jabe?', 'payment_ask'],
  ['payment kivabe korbo bolen', 'payment_ask'],
  ['advance koto dite hobe?', 'payment_ask'],
  ['product original hobe to?', 'trust_ask'],
  ['quality valo to?', 'trust_ask'],
  ['asol to eita?', 'trust_ask'],
  ['na pochondo hole ferot deya jabe?', 'return_ask'],
  ['exchange kora jabe to?', 'return_ask'],
  ['dhakar baire pathan?', 'delivery_ask'],
  ['koydin e pabo?', 'delivery_ask'],
  ['cod te ki hobe?', 'delivery_ask'],
  ['amar parcel ta kothay ache?', 'tracking_ask'],
  ['order ta kobe asbe?', 'tracking_ask'],
  ['aro koyekta pic den', 'photo_ask'],
  ['real chobi ta den', 'photo_ask'],
  ['eita ki cotton er?', 'fabric_ask'],
  ['kapor ta soft?', 'fabric_ask'],
  ['lal colour ache?', 'color_ask'],
  // 'ki colour pawa jabe?' classify loop-e nei — 'pawa jabe' stock-e tane,
  // kintu color guard (askLocal) uttor thik kore; behavior check niche ache.
  ['product ta valo ase nai', 'complaint'],
  ['ekjon manush er sathe bolte chai', 'human_request'],
  ['apnader karo sathe kotha bola jabe?', 'human_request'],
  ['ajke weather kemon?', 'weather_ask'],
  ['ami eita nite chai', 'order_want'],
  ['order ta confirm koro', 'order_want'],
  ['aro kichu ache naki?', 'show_more'],
  ['onno design gulo dekhan', 'dislike'],
  ['eita amar pochondo hoy nai', 'dislike'],
  ['arekta dekhan eita valo na', 'dislike'],
  ['onek onek dhonnobad', 'thanks'],
  ['thik ache pore asbo', 'goodbye'],
  ['allah hafez bhai', 'goodbye'],
  ['tumi ke go?', 'who_are_you'],
  ['boro size hobe eitar?', 'size_ask'],
  ['stock e ache to eita?', 'stock_ask'],
  // Live bug (conv 8, 1 Dec): 'Eita ache?' trust-e jeto ('eita'->'ekta').
  ['Eita ache?', 'stock_ask'],
  // LIFE (held-out): training-er example theke alada vasha.
  ['tomar boyos koto?', 'age_ask'],
  ['tumi kothay thako?', 'where_ask'],
  ['ki korcho ekhon?', 'doing_ask'],
  ['ekhon koyta baje?', 'time_ask'],
  ['ajke brishti hobe?', 'weather_ask'],
  ['ekta joke bolo to', 'joke_ask'],
  ['tumi onek valo', 'compliment'],
  ['tumi ki kheyecho?', 'food_ask'],
  ['tumi bangla paro?', 'language_ask'],
  ['tumi ki ki korte paro?', 'help_ask'],
  ['ajke ki bar?', 'time_ask'],
  ['what do you have?', 'suggest'],
];

(async () => {
  if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, BAK);
  try { fs.unlinkSync(DB_FILE); } catch (_) {}
  const { initDb } = require('../db');
  const db = initDb();
  // 7 real product (live catalog-er moto).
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
  db.prepare("INSERT OR IGNORE INTO coupons (code, type, value, min_order) VALUES ('WELCOME10','percent',10,0),('FLAT100','taka',100,1000),('FREEDEL','free_delivery',0,500)").run();
  const cr = db.prepare(`INSERT INTO customers (name,phone,channel) VALUES ('Test Customer','','Messenger')`).run();
  const custId = Number(cr.lastInsertRowid);
  const r = db.prepare(`INSERT INTO conversations (customer_id,channel,status,unread,last_message,is_test) VALUES (?,'Messenger','AI',0,'',1)`).run(custId);
  const conv = db.prepare('SELECT * FROM conversations WHERE id=?').get(Number(r.lastInsertRowid));
  const customer = db.prepare('SELECT * FROM customers WHERE id=?').get(custId);
  const settings = Object.fromEntries(db.prepare('SELECT key,value FROM settings').all().map(x => [x.key, x.value]));

  const local = require('../brain-local');
  for (const [phrase, want] of CASES) {
    const got = local.classify(phrase);
    check(`'${phrase}' -> ${want}`, got.intent === want && got.score >= 0.08, JSON.stringify(got));
  }
  // Behavior checks (handler-level): greeting kokhono 'list-e nei' noy,
  // discount-e asol coupon, complaint-e team, color-e color list.
  const ctx = { settings, customer, greet: '', name: 'Test', honorific: 'Sir', pageName: 'StyleNest', isFirst: true };
  let out = await local.askLocal(db, conv, 'salam, keu ki achen ekhane?', ctx);
  check('behavior: salam -> welcome, no cards, no nei', out && /Assalamu Alaikum/.test(out.reply || '') && !(out.product_codes || []).length && !/list-e nei/i.test(out.reply || ''), String(out && out.reply).slice(0, 100));
  out = await local.askLocal(db, conv, 'offer ki ache ekhon?', ctx);
  check('behavior: discount -> real coupons (WELCOME10)', out && /WELCOME10/.test(out.reply || ''), String(out && out.reply).slice(0, 120));
  out = await local.askLocal(db, conv, 'product ta valo ase nai', ctx);
  check('behavior: complaint -> team notified', out && out.needs_team === true, JSON.stringify(out));
  out = await local.askLocal(db, conv, 'ki colour pawa jabe?', ctx);
  check('behavior: color -> lists catalog colors', out && /লাল|সাদা/.test(out.reply || ''), String(out && out.reply).slice(0, 120));
  // LIFE behavior: time asol Dhaka somoy, math asol hishab, weather sototar sathe 'nei'.
  out = await local.askLocal(db, conv, 'ekhon koyta baje?', ctx);
  check('behavior: time -> real Dhaka time (AM/PM + date)', out && /AM|PM/i.test(out.reply || '') && /2026/.test(out.reply || ''), String(out && out.reply).slice(0, 120));
  out = await local.askLocal(db, conv, '2+2 koto?', ctx);
  check('behavior: math 2+2 -> 4', out && /2 \+ 2 = 4/.test(out.reply || ''), String(out && out.reply).slice(0, 80));
  out = await local.askLocal(db, conv, 'ajke brishti hobe?', ctx);
  check('behavior: weather -> honest nei, no invention', out && /nei/.test(out.reply || '') && !/brishti hobe|hobe na/.test((out.reply || '').replace('brishti hobe?', '')), String(out && out.reply).slice(0, 120));
  out = await local.askLocal(db, conv, 'tumi ki amake valobaso?', ctx);
  check('behavior: love -> polite redirect, no fake promise', out && /assistant/.test(out.reply || ''), String(out && out.reply).slice(0, 120));
  // Guard-covered cases (classifier vul kore, kintu askLocal-er guard thik kore):
  out = await local.askLocal(db, conv, 'ami eta niye khushi na', ctx);
  check('behavior: complaint guard -> team notified', out && out.needs_team === true, JSON.stringify(out));
  out = await local.askLocal(db, conv, 'tumi vat kheyecho?', ctx);
  check('behavior: food guard -> food reply, not who-are-you', out && /khabar khai na/.test(out.reply || ''), String(out && out.reply).slice(0, 120));
  out = await local.askLocal(db, conv, '2+2 koto?', ctx);
  check('behavior: math guard -> 4 (not price)', out && /2 \+ 2 = 4/.test(out.reply || ''), String(out && out.reply).slice(0, 80));
  out = await local.askLocal(db, conv, 'what do you have?', ctx);
  check('behavior: what do you have -> product cards', out && (out.product_codes || []).length >= 3, JSON.stringify(out && out.product_codes));
  out = await local.askLocal(db, conv, 'o bhai keu achen?', ctx);
  check('behavior: greeting guard o bhai keu achen -> welcome', out && /Assalamu Alaikum/.test(out.reply || '') && !/list-e nei/i.test(out.reply || ''), String(out && out.reply).slice(0, 120));

  try { db.close(); } catch (_) {}
  if (fs.existsSync(BAK)) fs.copyFileSync(BAK, DB_FILE);
  console.log(`\nlocal-brain-paraphrase: ${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('TEST ERROR:', e); try { if (fs.existsSync(BAK)) fs.copyFileSync(BAK, DB_FILE); } catch (_) {} process.exit(2); });
