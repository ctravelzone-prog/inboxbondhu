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
  // ROUND 6 (held-out): sales, English, life — training-e exact nei.
  ['daam ta onek beshi hoye gelo', 'objection_price'],
  ['price ta beshi lagche amar', 'objection_price'],
  ['too costly for me', 'objection_price'],
  ['ami vabchi kinbo kina', 'thinking'],
  ['ektu vebe janabo', 'thinking'],
  ['accha thik ache', 'acknowledge'],
  ['show me your best products', 'suggest'],
  ['what is the price of this?', 'price_ask'],
  ['is this item in stock?', 'stock_ask'],
  ['i want to buy this panjabi', 'order_want'],
  ['delivery charge koto porbe?', 'delivery_ask'],
  ['amar order ta kothay?', 'tracking_ask'],
  ['thank you so much bhai', 'thanks'],
  ['goodbye, see you', 'goodbye'],
  ['any offer running now?', 'discount_ask'],
  ['can i talk to a real person?', 'human_request'],
  ['are you a human or robot?', 'who_are_you'],
  ['how are you doing today?', 'how_are_you'],
  ['sorir ta valo lagche na', 'health_ask'],
  ['exam ta kobe hobe?', 'study_ask'],
  ['chakri ta kemon cholche?', 'job_ask'],
  ['taka jomate chai', 'money_ask'],
  ['ghurte jete mon chacche', 'travel_ask'],
  ['ajke cricket khela ache?', 'sports_ask'],
  ['deshe ki khobor cholche?', 'news_ask'],
  ['amar phone ta hang korche', 'tech_ask'],
  ['biye korar plan ache', 'relation_ask'],
  ['namaz porecho ajke?', 'religion_ask'],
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
  // ROUND 7 (held-out): generic dress + aro pattern — training-er exact
  // phrase noy, kachakachi vasha (mismatch jeno na hoy).
  ['ami kichu dress nite chai', 'suggest'],
  ['notun dress dekhte chai ami', 'suggest'],
  ['hi assalamu alaikum apu', 'greeting'],
  ['dam ta koto porbe eitar?', 'price_ask'],
  ['eita ki stock e pawa jabe?', 'stock_ask'],
  ['eta order dite chai ami', 'order_want'],
  ['parcel pete koydin lagbe?', 'delivery_ask'],
  ['amar parcel ta ekhono hat e pai nai', 'tracking_ask'],
  ['discount ki pabo ami?', 'discount_ask'],
  ['medium size ta ache?', 'size_ask'],
  ['color gulo ki ki?', 'color_ask'],
  ['product er chobi gulo den', 'photo_ask'],
  ['taka ta kivabe dibo?', 'payment_ask'],
  ['review gulo kemon apnader?', 'trust_ask'],
  ['ferot dewar niyom ki?', 'return_ask'],
  ['kotokhon khola thaken?', 'shop_info'],
  ['onek onek thanks', 'thanks'],
  ['pore dekha hobe', 'goodbye'],
  ['service ta valo laglo na amar', 'complaint'],
  ['manush keu thakle den', 'human_request'],
  ['baki product gulo dekhan', 'show_more'],
  ['onno rokom kichu dekhan', 'dislike'],
  ['dam ta ektu komale valo hoto', 'objection_price'],
  ['ektu vebe bolchi', 'thinking'],
  ['ha thik ache', 'acknowledge'],
  ['jhor jhor lagche', 'health_ask'],
  ['porashona te mon boste chai na', 'study_ask'],
  ['chakri ta pabo kobe?', 'job_ask'],
  ['taka jomano shuru korbo kivabe?', 'money_ask'],
  ['tour e jete chai dhakar baire', 'travel_ask'],
  ['ajke ke jitbe match e?', 'sports_ask'],
  ['ajker potrika te ki khobor?', 'news_ask'],
  ['net ta slow hoye geche', 'tech_ask'],
  ['biye korbo ami eibar', 'relation_ask'],
  ['allah ke dua korlam', 'religion_ask'],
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
  // Live bug (conv 6, 1 Dec): 'Gift-er jonno panjabi lagbe'-te nei-prefix
  // 'panjabi amader kache nei' bolechilo — category-te panjabi chilo na.
  out = await local.askLocal(db, conv, 'Gift-er jonno panjabi lagbe', ctx);
  check('behavior: gift panjabi -> NO nei prefix (panjabi IS in catalog)', out && !/panjabi amader kache nei/i.test(out.reply || '') && (out.product_codes || []).length >= 3, String(out && out.reply).slice(0, 120));
  // Live bug (conv 8, 1 Dec): bare 'Eita ache?' (fresh conv, kono shown
  // product nei) 'এই product list-e nei' bolechilo — ekhon kon product jigges korbe.
  const r2 = db.prepare(`INSERT INTO conversations (customer_id,channel,status,unread,last_message,is_test) VALUES (?,'Messenger','AI',0,'',1)`).run(custId);
  const convFresh = db.prepare('SELECT * FROM conversations WHERE id=?').get(Number(r2.lastInsertRowid));
  out = await local.askLocal(db, convFresh, 'Eita ache?', ctx);
  check('behavior: bare Eita ache? (fresh) -> asks which product, never nei', out && /Kon product-ta/.test(out.reply || '') && !/list-e nei/i.test(out.reply || ''), String(out && out.reply).slice(0, 120));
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
  // Guard-covered: 'thik ache pore asbo' — classifier acknowledge dey,
  // kintu askLocal-er 'pore asbo' override goodbye-te pathay.
  out = await local.askLocal(db, conv, 'thik ache pore asbo', ctx);
  check('behavior: thik ache pore asbo -> goodbye reply', out && /Valo thakben|abar asben/i.test(out.reply || ''), String(out && out.reply).slice(0, 120));

  // ROUND 6 behavior: variety, English, sales, fact, knowledge, comment, nudge.
  // Variety: eki greeting, ekta message pore — alada variant ashte hobe.
  const ctx2 = { ...ctx, isFirst: false };
  const g1 = await local.askLocal(db, conv, 'hello', ctx2);
  db.prepare("INSERT INTO messages (conversation_id,sender,type,text,created_at) VALUES (?,'customer','text','hi','2026-12-01 18:00:00')").run(conv.id);
  const g2 = await local.askLocal(db, conv, 'hello', ctx2);
  check('behavior: variety — same greeting twice, different reply', g1 && g2 && g1.reply !== g2.reply, `${String(g1 && g1.reply).slice(0, 60)} || ${String(g2 && g2.reply).slice(0, 60)}`);
  check('behavior: English greeting -> English reply', g1 && /How can I help you|Welcome back|Hello, Sir/.test(g1.reply || ''), String(g1 && g1.reply).slice(0, 120));
  out = await local.askLocal(db, conv, 'daam beshi', ctx);
  check('behavior: objection_price -> cheaper options + team notified', out && out.needs_team === true && (out.product_codes || []).length >= 1 && /sostar|Coupon|Team/i.test(out.reply || ''), JSON.stringify(out && out.reply).slice(0, 160));
  out = await local.askLocal(db, conv, 'vabchi', ctx);
  check('behavior: thinking -> no pressure, warm', out && /tara nei/i.test(out.reply || ''), String(out && out.reply).slice(0, 120));
  out = await local.askLocal(db, conv, 'Bangladesh-er rajdhani ki?', ctx);
  check('behavior: fact -> Dhaka (no invention)', out && /Dhaka/.test(out.reply || ''), String(out && out.reply).slice(0, 120));
  // Knowledge (site-e upload kora tottho): owner-er entry theke uttor.
  db.prepare("INSERT INTO knowledge (title,body) VALUES ('Test delivery info','Test shohore delivery 2 din lage.')").run();
  out = await local.askLocal(db, conv, 'test shohore delivery koto din lage?', ctx);
  check('behavior: knowledge -> owner-uploaded answer', out && /2 din/.test(out.reply || ''), String(out && out.reply).slice(0, 120));
  // Comment brain (own brain): post-er product chine asol daam + inbox invite.
  const cm = await local.askCommentLocal(db, { commenterName: 'Rahim', text: 'eitar dam koto?', postText: 'Red Handloom Embroidered Cotton Panjabi — notun design!' });
  check('behavior: comment -> real price 1873 + inbox invite, no phone ask', cm && /1873/.test(cm.reply || '') && /inbox/i.test(cm.reply || '') && !/phone|thikana/i.test(cm.reply || ''), String(cm && cm.reply).slice(0, 140));
  const cmEn = await local.askCommentLocal(db, { commenterName: 'John', text: 'what is the price?', postText: 'Red Handloom Embroidered Cotton Panjabi — notun design!' });
  check('behavior: comment English -> English reply + price', cmEn && /price ৳1873/i.test(cmEn.reply || ''), String(cmEn && cmEn.reply).slice(0, 140));
  // Comment-context: age comment kore inbox-e asle sei product-er daam.
  db.prepare("UPDATE customers SET external_id='TEST_PSID_1' WHERE id=?").run(custId);
  db.prepare("INSERT INTO comment_replies (comment_id,post_id,commenter_id,commenter_name,text,reply_text) VALUES ('c1','p1','TEST_PSID_1','Test','Red Handloom panjabi ta valo','dhonnobad')").run();
  const r3 = db.prepare(`INSERT INTO conversations (customer_id,channel,status,unread,last_message,is_test) VALUES (?,'Messenger','AI',0,'',1)`).run(custId);
  const convCmt = db.prepare('SELECT * FROM conversations WHERE id=?').get(Number(r3.lastInsertRowid));
  out = await local.askLocal(db, convCmt, 'daam koto?', ctx);
  check('behavior: comment-context -> commented product price 1873', out && /1873/.test(out.reply || ''), String(out && out.reply).slice(0, 120));
  // Nudge (30 min chup): product dekha customer-ke nije theke msg.
  const fmt = d => { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
  const prodId = db.prepare("SELECT id FROM products WHERE code='15R270360056'").get().id;
  const r4 = db.prepare(`INSERT INTO conversations (customer_id,channel,status,unread,last_message,is_test) VALUES (?,'Messenger','AI',0,'',1)`).run(custId);
  const convNudge = db.prepare('SELECT * FROM conversations WHERE id=?').get(Number(r4.lastInsertRowid));
  const tCust = new Date(Date.now() - 60 * 60 * 1000), tAgent = new Date(Date.now() - 55 * 60 * 1000);
  db.prepare("INSERT INTO messages (conversation_id,sender,type,text,product_id,created_at) VALUES (?,'customer','text','Red Handloom-er daam koto?',0,?)").run(convNudge.id, fmt(tCust));
  db.prepare("INSERT INTO messages (conversation_id,sender,type,text,product_id,created_at) VALUES (?,'agent','text','Red Handloom Embroidered Cotton Panjabi — দাম ৳1873।',?,?)").run(convNudge.id, prodId, fmt(tAgent));
  const nudge = local.nudgeForConversation(db, convNudge);
  check('behavior: nudge after 30min silence -> price-aware message', nudge && /daam/i.test(nudge), String(nudge || '').slice(0, 140));
  db.prepare('UPDATE conversations SET nudged_at=? WHERE id=?').run(fmt(new Date()), convNudge.id);
  const convNudge2 = db.prepare('SELECT * FROM conversations WHERE id=?').get(convNudge.id);
  check('behavior: nudge once per round -> null after nudged', local.nudgeForConversation(db, convNudge2) === null, '');
  const r5 = db.prepare(`INSERT INTO conversations (customer_id,channel,status,unread,last_message,is_test) VALUES (?,'Messenger','AI',0,'',1)`).run(custId);
  const convGreet = db.prepare('SELECT * FROM conversations WHERE id=?').get(Number(r5.lastInsertRowid));
  db.prepare("INSERT INTO messages (conversation_id,sender,type,text,product_id,created_at) VALUES (?,'customer','text','hello',0,?)").run(convGreet.id, fmt(tCust));
  db.prepare("INSERT INTO messages (conversation_id,sender,type,text,product_id,created_at) VALUES (?,'agent','text','Assalamu Alaikum!',0,?)").run(convGreet.id, fmt(tAgent));
  check('behavior: nudge skips greeting-only chat', local.nudgeForConversation(db, convGreet) === null, '');

  // ROUND 7 behavior: live bugs 1 Dec 6:35/6:37 PM.
  // (1) Generic dress: "Ami to kichu dress kinte chachhi" — kokhono 'nei' noy,
  // ekta intro, type jigges korbe (Panjabi, T-Shirt), 3+ card.
  out = await local.askLocal(db, conv, 'Ami to kichu dress kinte chachhi', ctx);
  check('behavior: generic dress -> NO nei, ONE intro, asks type', out && !/nei/i.test(out.reply || '') && (out.reply.match(/Ei option-gulo dekhun/g) || []).length <= 1 && /Kon dhoroner dress/.test(out.reply || '') && (out.product_codes || []).length >= 3, String(out && out.reply).slice(0, 220));
  // (2) Specific type ekhono sototar sathe nei: 'saree lagbe' -> nei + options.
  out = await local.askLocal(db, conv, 'saree lagbe', ctx);
  check('behavior: saree -> honest nei + options, ONE intro', out && /saree amader kache nei/i.test(out.reply || '') && (out.product_codes || []).length >= 3 && (out.reply.match(/Ei option-gulo dekhun/g) || []).length <= 1, String(out && out.reply).slice(0, 220));
  // (3) Greeting single salam: customer salam dile Wa Alaikum ekbar-i,
  // tarpor ar 'Assalamu Alaikum' noy.
  const ctxGreet = { ...ctx, greet: 'Wa Alaikum Assalam, Sir! ', isFirst: true };
  out = await local.askLocal(db, conv, 'Hello Assalamu alaikum', ctxGreet);
  check('behavior: salam greeting -> single salam (no 2nd Assalamu)', out && out.reply.startsWith('Wa Alaikum Assalam') && (out.reply.match(/Assalamu Alaikum/g) || []).length === 0, String(out && out.reply).slice(0, 160));
  // (4) Plain hello (first) -> spec greeting (Assalamu Alaikum + page + help).
  out = await local.askLocal(db, conv, 'hello', { ...ctx, greet: '', isFirst: true });
  check('behavior: plain hello (first) -> spec greeting', out && /Assalamu Alaikum, Sir! StyleNest/.test(out.reply || ''), String(out && out.reply).slice(0, 160));
  // (5) Comment: generic 'dress lagbe' comment -> 'dress nei' noy, inbox invite.
  const cmDress = await local.askCommentLocal(db, { commenterName: 'Rahim', text: 'dress lagbe', postText: 'Notun collection!' });
  check('behavior: comment dress lagbe -> no dress-nei, inbox invite', cmDress && !/dress amader kache nei/i.test(cmDress.reply || '') && /inbox/i.test(cmDress.reply || ''), String(cmDress && cmDress.reply).slice(0, 140));
  // (6) Guard-covered: 'apni valo to?' — classifier 'apni'-ke who_are_you-te
  // tane (max-pooled centroid), kintu askLocal-er override how_are_you-te pathay.
  out = await local.askLocal(db, conv, 'apni valo to?', ctx);
  check('behavior: apni valo to? -> how-are-you reply, not who-are-you', out && /ভালো আছি|কেমন আছেন|doing well/i.test(out.reply || '') && !/AI সহকারী|assistant of/i.test(out.reply || ''), String(out && out.reply).slice(0, 140));

  try { db.close(); } catch (_) {}
  if (fs.existsSync(BAK)) fs.copyFileSync(BAK, DB_FILE);
  console.log(`\nlocal-brain-paraphrase: ${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('TEST ERROR:', e); try { if (fs.existsSync(BAK)) fs.copyFileSync(BAK, DB_FILE); } catch (_) {} process.exit(2); });
