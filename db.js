// AI Inbox Flow — SQLite schema + demo seed data (MASTER_PROMPT.md section 15-16).
// Free local DB file in data/. No paid service. Demo data only — asol naam/daam noy.
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, 'data', 'inboxbondhu.db');

function initDb() {
  // Render free clone-e data/ folder thake na (git empty dir track kore na) —
  // folder na thakle DatabaseSync open-ei fail korto. Tai age folder banai.
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, email TEXT UNIQUE,
    password TEXT, role TEXT DEFAULT 'moderator', created_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, phone TEXT, gender TEXT DEFAULT 'male',
    channel TEXT DEFAULT 'Messenger', first_seen TEXT, note TEXT DEFAULT '', hidden_note TEXT DEFAULT '',
    ai_off INTEGER DEFAULT 0, do_not_contact INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT, customer_id INTEGER, channel TEXT DEFAULT 'Messenger',
    status TEXT DEFAULT 'AI', unread INTEGER DEFAULT 0, is_test INTEGER DEFAULT 0,
    last_message TEXT DEFAULT '', updated_at TEXT DEFAULT (datetime('now','localtime')),
    FOREIGN KEY(customer_id) REFERENCES customers(id));
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, conversation_id INTEGER, sender TEXT,
    type TEXT DEFAULT 'text', text TEXT, created_at TEXT DEFAULT (datetime('now','localtime')),
    FOREIGN KEY(conversation_id) REFERENCES conversations(id));
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, name_bn TEXT, price INTEGER, size TEXT,
    stock INTEGER, photo TEXT, photos TEXT DEFAULT '', category TEXT, category_manual INTEGER DEFAULT 0,
    description TEXT, video_link TEXT DEFAULT '',
    delivery_days TEXT DEFAULT '2-3 din', code TEXT DEFAULT '', source TEXT DEFAULT 'demo',
    created_at TEXT DEFAULT (datetime('now','localtime')));
  -- Chat order drafts: postback "এটি নিতে চাই" theke order confirm porjonto
  -- customer-er naam/thikana/phone jomano hoy (live flow: name+address -> phone).
  CREATE TABLE IF NOT EXISTS order_drafts (
    conversation_id INTEGER PRIMARY KEY, product_id INTEGER, customer_name TEXT DEFAULT '',
    address TEXT DEFAULT '', phone TEXT DEFAULT '', size TEXT DEFAULT '', stage TEXT DEFAULT 'awaiting-details',
    coupon_code TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now','localtime')));
  -- Reviews: order confirm-er por "Rate us" (1-5 star + comment) ekhane jome.
  -- Page review: public page-e (landing / product page) dekhano hoy.
  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER, customer_id INTEGER,
    stars INTEGER, text TEXT DEFAULT '', is_page_review INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT, order_number TEXT UNIQUE, short_code TEXT DEFAULT '', customer_id INTEGER,
    product_id INTEGER, quantity INTEGER DEFAULT 1, total INTEGER, customer_name TEXT,
    phone TEXT, address TEXT, size TEXT DEFAULT '', status TEXT DEFAULT 'Pending', courier TEXT DEFAULT '',
    tracking_link TEXT DEFAULT '', note TEXT DEFAULT '', coupon_code TEXT DEFAULT '',
    discount INTEGER DEFAULT 0, delivery_charge INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now','localtime')),
    FOREIGN KEY(customer_id) REFERENCES customers(id), FOREIGN KEY(product_id) REFERENCES products(id));
  CREATE TABLE IF NOT EXISTS courier_connections (
    provider TEXT PRIMARY KEY, api_key_enc TEXT DEFAULT '', api_secret_enc TEXT DEFAULT '',
    extra_enc TEXT DEFAULT '', status TEXT DEFAULT 'not-connected',
    last_tested_at TEXT DEFAULT '', last_error TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now','localtime')),
    updated_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS coupons (
    id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE, type TEXT, value INTEGER,
    expiry TEXT, min_order INTEGER DEFAULT 0, usage_limit INTEGER DEFAULT 0, used_count INTEGER DEFAULT 0);
  CREATE TABLE IF NOT EXISTS saved_replies (
    id INTEGER PRIMARY KEY AUTOINCREMENT, trigger_text TEXT, reply_text TEXT,
    kind TEXT DEFAULT 'text', auto_reply INTEGER DEFAULT 1, use_count INTEGER DEFAULT 0,
    product_id INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT, customer_id INTEGER, want TEXT, followup_date TEXT,
    status TEXT DEFAULT 'new', lost_reason TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now','localtime')), FOREIGN KEY(customer_id) REFERENCES customers(id));
  CREATE TABLE IF NOT EXISTS followups (
    id INTEGER PRIMARY KEY AUTOINCREMENT, lead_id INTEGER, message TEXT, due_at TEXT,
    sent INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now','localtime')),
    FOREIGN KEY(lead_id) REFERENCES leads(id));
  CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT, customer_id INTEGER, owner TEXT DEFAULT 'Team',
    reason TEXT, state TEXT DEFAULT 'open', created_at TEXT DEFAULT (datetime('now','localtime')),
    FOREIGN KEY(customer_id) REFERENCES customers(id));
  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT, customer_id INTEGER, item TEXT, when_text TEXT,
    status TEXT DEFAULT 'booked', created_at TEXT DEFAULT (datetime('now','localtime')),
    FOREIGN KEY(customer_id) REFERENCES customers(id));
  CREATE TABLE IF NOT EXISTS ai_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT, rule_text TEXT, written_by TEXT DEFAULT 'owner',
    test_result TEXT DEFAULT '', live INTEGER DEFAULT 0, version INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS ai_training (
    id INTEGER PRIMARY KEY AUTOINCREMENT, wrong_reply TEXT, reason TEXT, correct_reply TEXT,
    feedback TEXT DEFAULT 'down', created_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT, target TEXT, text TEXT, read INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS broadcasts (
    id INTEGER PRIMARY KEY AUTOINCREMENT, offer TEXT, audience TEXT, hours INTEGER DEFAULT 12,
    sent_count INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT, post TEXT, commenter TEXT, text TEXT,
    status TEXT DEFAULT 'new', created_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, body TEXT, kind TEXT DEFAULT 'announcement',
    status TEXT DEFAULT 'draft', created_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS knowledge (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, body TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS activity (
    id INTEGER PRIMARY KEY AUTOINCREMENT, actor TEXT, source TEXT, action TEXT, detail TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime')));
  -- Outbox queue (Meta restriction resilience): Messenger-e pathanor moto
  -- prottek message ekhane thake — send fail hole (1893063 restriction,
  -- connection nei, network down) kokhono harabe na; backoff-e retry hobe.
  -- status: queued | sent | dead (24h par ba 4 bar fail — owner retry korte parbe).
  CREATE TABLE IF NOT EXISTS outbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT, recipient_id TEXT DEFAULT '', page_id TEXT DEFAULT '',
    kind TEXT DEFAULT 'text', payload TEXT DEFAULT '', conversation_id INTEGER DEFAULT 0,
    status TEXT DEFAULT 'queued', attempts INTEGER DEFAULT 0, next_try_at TEXT DEFAULT '',
    last_error TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now','localtime')),
    sent_at TEXT DEFAULT '');
  -- Webhook message-id dedupe (audit P1-2): Meta 20s-er vitore 200 na pele
  -- eki message abar pathay (cold start-e hoy) — eki mid dubar process
  -- korle duplicate reply / duplicate order hobe। Age dekha mid hole skip।
  CREATE TABLE IF NOT EXISTS processed_mids (
    mid TEXT PRIMARY KEY, conversation_id INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now','localtime')));
  -- Comment replies (dedupe): ek comment-e ekbar-i reply — page comment-er
  -- webhook dubar eleo abar reply jabe na.
  CREATE TABLE IF NOT EXISTS comment_replies (
    comment_id TEXT PRIMARY KEY, post_id TEXT DEFAULT '', commenter_id TEXT DEFAULT '',
    commenter_name TEXT DEFAULT '', text TEXT DEFAULT '', reply_text TEXT DEFAULT '',
    replied_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, text TEXT, screenshots TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS help_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, topic TEXT, text TEXT, status TEXT DEFAULT 'open',
    created_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS call_list (
    id INTEGER PRIMARY KEY AUTOINCREMENT, customer_name TEXT, masked_phone TEXT,
    status TEXT DEFAULT 'pending', duration TEXT DEFAULT '—', time_text TEXT DEFAULT '',
    note TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE IF NOT EXISTS offers (
    id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT, label TEXT DEFAULT '',
    starts_on TEXT DEFAULT '', ends_on TEXT DEFAULT '', line TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS product_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER, event TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime')));
  `);
  // Bookings: add-booking dialog-er extra field-gulo (purono DB-teo jeno thake)
  const bookingCols = [
    ['customer_name', "TEXT DEFAULT ''"], ['phone', "TEXT DEFAULT ''"],
    ['price', 'INTEGER DEFAULT 0'], ['time_words', "TEXT DEFAULT ''"],
    ['note', "TEXT DEFAULT ''"],
  ];
  bookingCols.forEach(([col, def]) => {
    try { db.exec(`ALTER TABLE bookings ADD COLUMN ${col} ${def}`); } catch (e) { /* already exists */ }
  });
  // Comments: reply column (post-er comment-e uttor deoar jonno)
  try { db.exec(`ALTER TABLE comments ADD COLUMN reply TEXT DEFAULT ''`); } catch (e) { /* already exists */ }
  // Orders: flagged/exported/custom-status/test flags (Orders book pills)
  [['flagged', 'INTEGER DEFAULT 0'], ['exported', 'INTEGER DEFAULT 0'],
   ['custom_status', "TEXT DEFAULT ''"], ['is_test', 'INTEGER DEFAULT 0']].forEach(([col, def]) => {
    try { db.exec(`ALTER TABLE orders ADD COLUMN ${col} ${def}`); } catch (e) { /* already exists */ }
  });
  // Order size ("size L"): draft + order — duitatei thakbe (purono DB-teo).
  [['order_drafts', 'size'], ['orders', 'size']].forEach(([tbl, col]) => {
    try { db.exec(`ALTER TABLE ${tbl} ADD COLUMN ${col} TEXT DEFAULT ''`); } catch (e) { /* already exists */ }
  });
  // Products: featured/hidden/deleted/edited-in-panel flags (Products page stat cards)
  [['featured', 'INTEGER DEFAULT 0'], ['hidden', 'INTEGER DEFAULT 0'],
   ['deleted', 'INTEGER DEFAULT 0'], ['edited_in_panel', 'INTEGER DEFAULT 0'],
   ['photos', "TEXT DEFAULT ''"], ['category_manual', 'INTEGER DEFAULT 0']].forEach(([col, def]) => {
    try { db.exec(`ALTER TABLE products ADD COLUMN ${col} ${def}`); } catch (e) { /* already exists */ }
  });
  // User-created categories (Products side list — free-text, kono fixed list noy).
  db.exec(`CREATE TABLE IF NOT EXISTS categories (
    name TEXT PRIMARY KEY, created_at TEXT DEFAULT (datetime('now','localtime')))`);
  // Orders: short_code — tracking link /o/XXXXXXX (7 okkhor-er short link).
  try { db.exec(`ALTER TABLE orders ADD COLUMN short_code TEXT DEFAULT ''`); } catch (e) { /* already exists */ }
  // Products: code (public product page /product/:code + chat postback "এটি নিতে চাই — CODE").
  try { db.exec(`ALTER TABLE products ADD COLUMN code TEXT DEFAULT ''`); } catch (e) { /* already exists */ }
  // Products: phash — product chobi-r 8x8 average-hash (photoHash.js);
  // Messenger-e chobi ele screenshot/forward miliye product chena jay.
  try { db.exec(`ALTER TABLE products ADD COLUMN phash TEXT DEFAULT ''`); } catch (e) { /* already exists */ }
  // Products: source — 'demo' (seed/website) na 'catalog' (Facebook page catalog sync).
  try { db.exec(`ALTER TABLE products ADD COLUMN source TEXT DEFAULT 'demo'`); } catch (e) { /* already exists */ }
  // Messages: product_id (product-card message kon product-er, render-er jonno).
  try { db.exec(`ALTER TABLE messages ADD COLUMN product_id INTEGER DEFAULT 0`); } catch (e) { /* already exists */ }
  // Conversations: nudged_at (proactive nudge — customer 30 min chup thakle
  // brain nije theke ekbar msg kore; customer abar bolle reset hoy).
  try { db.exec(`ALTER TABLE conversations ADD COLUMN nudged_at TEXT DEFAULT ''`); } catch (e) { /* already exists */ }
  // Reviews: is_page_review flag (purono DB-teo jeno thake).
  try { db.exec(`ALTER TABLE reviews ADD COLUMN is_page_review INTEGER DEFAULT 1`); } catch (e) { /* already exists */ }
  // Order drafts: coupon_code (chat-e coupon bolle draft-e boshe, confirm-e apply hoy).
  try { db.exec(`ALTER TABLE order_drafts ADD COLUMN coupon_code TEXT DEFAULT ''`); } catch (e) { /* already exists */ }
  // Orders: status_changed_at (scheduler: delivery-r 1 din por review request) +
  // review_requested (ekbar-i pathano hobe).
  try { db.exec(`ALTER TABLE orders ADD COLUMN status_changed_at TEXT DEFAULT ''`); } catch (e) { /* already exists */ }
  try { db.exec(`ALTER TABLE orders ADD COLUMN review_requested INTEGER DEFAULT 0`); } catch (e) { /* already exists */ }
  // Courier connect: consignment/tracking id (Pathao/Steadfast/RedX theke asol).
  try { db.exec(`ALTER TABLE orders ADD COLUMN courier_ref TEXT DEFAULT ''`); } catch (e) { /* already exists */ }
  // Comments: comment_id (dashboard theke asol Facebook comment-e reply dite lage).
  try { db.exec(`ALTER TABLE comments ADD COLUMN comment_id TEXT DEFAULT ''`); } catch (e) { /* already exists */ }
  // Customers: do_not_contact (follow-up/broadcast-e somman korte hobe).
  try { db.exec(`ALTER TABLE customers ADD COLUMN do_not_contact INTEGER DEFAULT 0`); } catch (e) { /* already exists */ }
  // Notun setting-er default (purono DB-teo jeno thake — seed sudhu khali DB-te chole).
  db.prepare('INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)')
    .run('delivery_free_threshold', '2000');
  // Code backfill: khali code thakle naam theke banao (seed-er motoi niyom).
  db.prepare('SELECT id,name FROM products WHERE code IS NULL OR code=?').all('').forEach(p => {
    const prefix = p.name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
    db.prepare('UPDATE products SET code=? WHERE id=?').run(`IB-${prefix}-${String(p.id).padStart(4, '0')}`, p.id);
  });
  // Inbox (real screenshot): conversations — done / assignee / last_sender;
  // customers — labels (Add a label); notifications — rich handover fields.
  const convCols = [
    ['done', 'INTEGER DEFAULT 0'], ['assignee', "TEXT DEFAULT ''"], ['last_sender', "TEXT DEFAULT ''"],
  ];
  convCols.forEach(([col, def]) => {
    try { db.exec(`ALTER TABLE conversations ADD COLUMN ${col} ${def}`); } catch (e) { /* already exists */ }
  });
  try { db.exec(`ALTER TABLE customers ADD COLUMN labels TEXT DEFAULT ''`); } catch (e) { /* already exists */ }
  const notifCols = [
    ['kind', "TEXT DEFAULT 'ai-alert'"], ['customer_name', "TEXT DEFAULT ''"],
    ['reason', "TEXT DEFAULT ''"], ['quote', "TEXT DEFAULT ''"],
    ['ai_action', "TEXT DEFAULT ''"], ['conversation_id', 'INTEGER'],
    ['context_json', "TEXT DEFAULT ''"],
  ];
  notifCols.forEach(([col, def]) => {
    try { db.exec(`ALTER TABLE notifications ADD COLUMN ${col} ${def}`); } catch (e) { /* already exists */ }
  });
  // Channels (real connect): connected Facebook page + Instagram + WhatsApp.
  // Page token kokhono API response-e pathano hoy na, log-eo lekha hoy na.
  db.exec(`CREATE TABLE IF NOT EXISTS connected_pages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, channel TEXT DEFAULT 'facebook',
    page_id TEXT DEFAULT '', page_name TEXT DEFAULT '', page_token TEXT DEFAULT '',
    ig_id TEXT DEFAULT '', ig_username TEXT DEFAULT '',
    phone_number_id TEXT DEFAULT '', connected_at TEXT DEFAULT (datetime('now','localtime')))`);
  // Customers: external channel id (Messenger PSID / Instagram scoped id / web visitor id).
  try { db.exec(`ALTER TABLE customers ADD COLUMN external_id TEXT DEFAULT ''`); } catch (e) { /* already exists */ }
  // Seed fix (1 Dec): 'daam koto' Save Reply-ta demo daam-er list chilo
  // (Panjabi ৳2,250, Saree ৳2,850...) — asol customer-ke demo daam jeto.
  // Sudhu HUBHU oi seed text-ta bodlao — owner bodle thakle (onno text)
  // seta chhoya hobe na.
  try {
    db.prepare(`UPDATE saved_replies SET reply_text=? WHERE reply_text=?`).run(
      'Daam jante kon product-ta bolun — naam-ta bollei daam janiye dicchi.',
      'Daam jante kon product-ta bolun — Panjabi ৳2,250, Saree ৳2,850, Kurti ৳1,450, T-shirt ৳650, Shirt ৳1,150.');
  } catch (e) { /* purono DB-te table na thakle skip */ }
  // Seed sudhu tokhon-i jokhon users table khali — file ache kintu khali thakleo
  // (Render restart/redeploy-e file wipe holeo) demo data abar toiri hobe.
  // Seed-ta ekta transaction-e hoy — majhkhane process morle half-seed roll
  // back hobe, porer start-e abar chesta korbe (half-seeded DB atke thakbe na).
  const userCount = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  if (userCount === 0) {
    db.exec('BEGIN IMMEDIATE');
    try { seed(db); db.exec('COMMIT'); }
    catch (e) { try { db.exec('ROLLBACK'); } catch (_) {} throw e; }
  }
  // Short-code backfill: purono order-eo /o/ link thakbe; track.example
  // placeholder thakle nijer order page-er link-e bodle dao.
  for (const row of db.prepare("SELECT id FROM orders WHERE short_code IS NULL OR short_code=''").all()) {
    const code = makeShortCode(db);
    db.prepare('UPDATE orders SET short_code=? WHERE id=?').run(code, row.id);
  }
  for (const row of db.prepare("SELECT id, short_code FROM orders WHERE tracking_link LIKE 'https://track.example/%'").all()) {
    db.prepare('UPDATE orders SET tracking_link=? WHERE id=?').run('/o/' + (row.short_code || ''), row.id);
  }
  return db;
}

// Tracking short code — 7 okkhor, unambiguous (0/O/1/I/L bad).
function makeShortCode(db) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 7; i++) code += chars[Math.floor(Math.random() * chars.length)];
    const hit = db.prepare('SELECT id FROM orders WHERE short_code=?').get(code);
    if (!hit) return code;
  }
  return 'X' + Date.now().toString(36).toUpperCase().slice(-6);
}

function seed(db) {
  const now = () => new Date().toISOString();
  // --- users / team ---
  const u = db.prepare('INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)');
  u.run('Admin', 'admin@inboxbondhu.local', 'demo1234', 'owner');
  u.run('Rina Akter', 'rina@inboxbondhu.local', 'demo1234', 'moderator');
  u.run('Tanvir Hasan', 'tanvir@inboxbondhu.local', 'demo1234', 'moderator');
  // --- settings ---
  const s = db.prepare('INSERT INTO settings (key,value) VALUES (?,?)');
  s.run('practice_mode', '0');
  s.run('shop_name', 'AI Inbox Flow');
  s.run('desktop_notify', '1');
  // Business type: product (demo default — product-selling demo; drives sidebar + tabs)
  s.run('business_type', 'product');
  s.run('business_sells', 'পোশাক, জুতা, ব্যাগ');
  s.run('open_hours', 'শনি–বৃহস্পতি, সকাল ১০টা–রাত ৮টা');
  // Delivery defaults (inside ৳70 / 1–2 days, outside ৳100 / 3–5 days)
  s.run('delivery_inside_charge', '70');
  s.run('delivery_inside_fast', '1');
  s.run('delivery_inside_slow', '2');
  s.run('delivery_outside_charge', '100');
  s.run('delivery_outside_fast', '3');
  s.run('delivery_outside_slow', '5');
  s.run('delivery_cutoff', '17');
  s.run('delivery_off_days', '5,6');
  s.run('delivery_country', 'bd');
  s.run('delivery_courier', 'self');
  s.run('delivery_order_start', '1001');
  // Free-delivery threshold — initDb-er backfill-e INSERT OR IGNORE hoy
  // (seed ekhane abar INSERT korle UNIQUE constraint fail korto).
  // Customer-message step toggles (Delivery > গ্রাহককে মেসেজ — real defaults)
  s.run('msg_step_approved', '0');
  s.run('msg_step_processing', '1');
  s.run('msg_step_ready', '0');
  s.run('msg_step_courier', '1');
  s.run('msg_step_out', '1');
  s.run('msg_step_failed', '1');
  s.run('msg_step_delivered', '1');
  s.run('msg_step_cancelled', '1');
  // Stock counting (Products > Stock)
  s.run('stock_counting', '1');
  // --- products (12) — code: IB-<naam-er prothom 3 okkhor>-<4-digit id> ---
  const p = db.prepare(`INSERT INTO products (name,name_bn,price,size,stock,photo,category,description,video_link,delivery_days,code)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  const products = [
    ['Panjabi','পাঞ্জাবি',2250,'M, L, XL',18,'👘','Men','Premium cotton panjabi — Eid collection','','2-3 din','IB-PAN-0001'],
    ['Saree','শাড়ি',2850,'Free size',12,'🥻','Women','Handloom saree, soft silk blend','','2-3 din','IB-SAR-0002'],
    ['Kurti','কুর্তি',1450,'S, M, L',25,'👗','Women','Cotton kurti, daily wear','','2-3 din','IB-KUR-0003'],
    ['T-shirt','টি-শার্ট',650,'M, L, XL',40,'👕','Men','Combed cotton t-shirt','','1-2 din','IB-TSH-0004'],
    ['Shirt','শার্ট',1150,'M, L, XL',22,'👔','Men','Formal shirt, slim fit','','2-3 din','IB-SHI-0005'],
    ['Jeans','জিন্স',1800,'30, 32, 34',15,'👖','Men','Stretch denim jeans','','2-3 din','IB-JEA-0006'],
    ['Jacket','জ্যাকেট',2950,'M, L',8,'🧥','Men','Winter jacket, warm lining','','3-4 din','IB-JAC-0007'],
    ['Dress','ড্রেস',1950,'S, M, L',14,'👗','Women','Party dress, georgette','','2-3 din','IB-DRE-0008'],
    ['Hijab','হিজাব',550,'Free size',60,'🧕','Women','Soft chiffon hijab','','1-2 din','IB-HIJ-0009'],
    ['Shoe','জুতা',2400,'39-44',10,'👟','Men','Sneaker, comfortable sole','','3-4 din','IB-SHO-0010'],
    ['Bag','ব্যাগ',1650,'Free size',20,'👜','Women','Leather handbag','','2-3 din','IB-BAG-0011'],
    ['Watch','ঘড়ি',3000,'Free size',6,'⌚','Accessories','Analog watch, water resistant','','3-4 din','IB-WAT-0012'],
  ];
  products.forEach(r => p.run(...r));
  // --- customers (8) ---
  const c = db.prepare(`INSERT INTO customers (name,phone,gender,channel,first_seen,note,hidden_note)
    VALUES (?,?,?,?,?,?,?)`);
  const customers = [
    ['Rahim Uddin','01711111111','male','Messenger','2026-11-27','Regular customer','Ager 2 ta order niyeche, kono return nei'],
    ['Farzana Rahman','01722222222','female','Instagram','2026-11-28','Voice-e order dite pochondo kore','Voice note theke thikana nite hoy'],
    ['Karim Hossain','01733333333','male','WhatsApp','2026-11-25','Daam shune chup hoye gechilo','Follow-up dite hobe, ekbar-i'],
    ['Nusrat Jahan','01744444444','female','Messenger','2026-11-29','Saree kinte chay',''],
    ['Sakib Ahmed','01755555555','male','Website','2026-11-26','Parcel return korechilo ekbar','RETURN RISK: ager parcel ferot diyeche — pathanor age check koro'],
    ['Ayesha Siddika','01766666666','female','Messenger','2026-11-29','Panjabi kinbe gift-er jonno',''],
    ['Mizanur Rahman','01777777777','male','Instagram','2026-11-24','Ragi customer — raat 2 tay message korechilo','Ragi hole torko na kore team-e pathao'],
    ['Tania Akter','01788888888','female','WhatsApp','2026-11-30','Notun customer, "eita ache?" jigges kore',''],
  ];
  customers.forEach(r => c.run(...r));
  // --- conversations + messages (demo chats) ---
  const conv = db.prepare(`INSERT INTO conversations (customer_id,channel,status,unread,last_message,updated_at) VALUES (?,?,?,?,?,?)`);
  const msg = db.prepare(`INSERT INTO messages (conversation_id,sender,type,text,created_at) VALUES (?,?,?,?,?)`);
  const convIds = [];
  const convDefs = [
    [1,'Messenger','AI',1,'Panjabi-ta ki stock-e ache?','2026-11-30 11:20:00'],
    [2,'Instagram','AI',2,'Voice note pathalam, order-ta confirm koren','2026-11-30 10:05:00'],
    [3,'WhatsApp','AI',0,'Daam koto?','2026-11-29 06:40:00'],
    [4,'Messenger','AI',1,'Saree-r aro chobi din to','2026-11-30 09:15:00'],
    [5,'Website','Human',0,'Amar parcel koi?','2026-11-29 08:30:00'],
    [6,'Messenger','AI',1,'Gift-er jonno panjabi lagbe','2026-11-30 11:45:00'],
    [7,'Instagram','Human',3,'Apnara ki manush naki robot? Baje service!','2026-11-30 02:10:00'],
    [8,'WhatsApp','AI',1,'Eita ache?','2026-11-30 11:55:00'],
  ];
  convDefs.forEach(d => { const r = conv.run(...d); convIds.push(Number(r.lastInsertRowid)); });
  const chats = {
    1: [ // long 3-day chat — Rahim
      ['customer','text','Assalamu Alaikum, Panjabi-ta ki stock-e ache?','2026-11-27 10:00:00'],
      ['agent','text','Wa Alaikum Assalam Rahim bhai! Ji, Panjabi stock-e ache. Size M, L, XL — daam ৳2,250. Kon size lagbe apnar?','2026-11-27 10:01:00'],
      ['customer','text','L size lagbe. Delivery charge koto?','2026-11-28 03:20:00'],
      ['agent','text','Dhaka-r vitore delivery charge ৳70, Dhakar baire ৳100. COD available. Apnar thikana-ta dile order-ta confirm kore dicchi.','2026-11-28 03:21:00'],
      ['customer','text','Dhaka, Mirpur 10. Ar ekta T-shirt-o nibo.','2026-11-29 07:15:00'],
      ['agent','text','Thik ache! Panjabi (L) ৳2,250 + T-shirt ৳650 = ৳2,900. Delivery ৳70. Mot ৳2,970. Confirm korbo?','2026-11-29 07:16:00'],
      ['customer','text','Panjabi-ta ki stock-e ache?','2026-11-30 11:20:00'],
    ],
    2: [ // voice-order chat — Farzana
      ['customer','text','Assalamu Alaikum','2026-11-30 09:50:00'],
      ['agent','text','Wa Alaikum Assalam Farzana apu! Kivabe sahajjo korte pari?','2026-11-30 09:51:00'],
      ['customer','voice','[Voice note] Naam Farzana Rahman, phone 01722222222, thikana Basa 14, Road 7, Dhanmondi, Dhaka. Kurti ekta order korte chai.','2026-11-30 10:05:00'],
      ['agent','text','Dhonnobad apu! Voice note theke order-ta nilam — Kurti ৳1,450, delivery ৳70. Mot ৳1,520. Confirm korbo?','2026-11-30 10:06:00'],
    ],
    3: [ // price then silent — Karim (follow-up lead)
      ['customer','text','Daam koto?','2026-11-29 06:40:00'],
      ['agent','text','Assalamu Alaikum Karim bhai! Kon product-er daam jante chan? Panjabi ৳2,250, T-shirt ৳650, Jacket ৳2,950.','2026-11-29 06:41:00'],
    ],
    4: [ // more photos — Nusrat
      ['customer','text','Saree-r aro chobi din to','2026-11-30 09:15:00'],
      ['agent','text','Ji apu, Saree-r aro chobi pathiye dicchi. Daam ৳2,850. Apnar pochondo hole "Eti nite chai" button-e tap korun.','2026-11-30 09:16:00'],
    ],
    5: [ // parcel where — Sakib
      ['customer','text','Amar parcel koi?','2026-11-29 08:30:00'],
      ['human','text','Apnar parcel In Transit-e ache, ajkei peye jaben inshaAllah. Tracking link pathiye dicchi.','2026-11-29 08:35:00'],
    ],
    6: [ // gift panjabi — Ayesha
      ['customer','text','Gift-er jonno panjabi lagbe','2026-11-30 11:45:00'],
      ['agent','text','Assalamu Alaikum Ayesha apu! Gift-er jonno Panjabi khub valo choice — ৳2,250. Size M, L, XL ache. Kar jonno nicchen?','2026-11-30 11:46:00'],
    ],
    7: [ // angry customer — Mizanur
      ['customer','text','Apnara ki manush naki robot? Baje service!','2026-11-30 02:10:00'],
      ['customer','text','2 din holo parcel pai nai!','2026-11-30 02:11:00'],
      ['customer','text','Keu ki ache?','2026-11-30 02:12:00'],
    ],
    8: [ // "eita ache?" — Tania (reply to photo)
      ['customer','text','Eita ache?','2026-11-30 11:55:00'],
      ['agent','text','Ji apu! Chobi-r product-ta amader Kurti — daam ৳1,450, stock-e ache. Size S, M, L. Order korte chaile bolun.','2026-11-30 11:56:00'],
    ],
  };
  Object.entries(chats).forEach(([ci, list]) => {
    list.forEach(([sender, type, text, at]) => msg.run(convIds[Number(ci) - 1], sender, type, text, at));
  });
  // --- orders (12) across 7 statuses ---
  const o = db.prepare(`INSERT INTO orders (order_number,customer_id,product_id,quantity,total,customer_name,phone,address,status,courier,tracking_link,note,coupon_code,discount,delivery_charge,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const orders = [
    ['IB-1001',1,1,1,2320,'Rahim Uddin','01711111111','Mirpur 10, Dhaka','Delivered','Steadfast','https://track.example/IB-1001','','',0,70,'2026-11-27 10:30:00'],
    ['IB-1002',2,3,1,1520,'Farzana Rahman','01722222222','Basa 14, Road 7, Dhanmondi, Dhaka','In Transit','Pathao','https://track.example/IB-1002','','',0,70,'2026-11-30 10:10:00'],
    ['IB-1003',5,5,1,1220,'Sakib Ahmed','01755555555','Uttara, Dhaka','In Transit','Steadfast','https://track.example/IB-1003','','',0,70,'2026-11-29 08:00:00'],
    ['IB-1004',4,2,1,2950,'Nusrat Jahan','01744444444','Chittagong','Ready to Ship','Pathao','','','',0,100,'2026-11-30 09:20:00'],
    ['IB-1005',6,1,1,2250,'Ayesha Siddika','01766666666','Banani, Dhaka','Approved','','','','WELCOME10',225,0,'2026-11-30 11:50:00'],
    ['IB-1006',1,4,2,1370,'Rahim Uddin','01711111111','Mirpur 10, Dhaka','Processing','','','','',0,70,'2026-11-29 07:30:00'],
    ['IB-1007',8,3,1,1550,'Tania Akter','01788888888','Sylhet','Pending','','','','',0,100,'2026-11-30 11:56:00'],
    ['IB-1008',3,7,1,3050,'Karim Hossain','01733333333','Khulna','On Hold','','','Customer daam shune chup — follow-up baki','',0,100,'2026-11-29 06:45:00'],
    ['IB-1009',7,10,1,2470,'Mizanur Rahman','01777777777','Rajshahi','Processing','','Ragi customer — ticket khula','','',0,70,'2026-11-30 02:15:00'],
    ['IB-1010',2,9,2,1170,'Farzana Rahman','01722222222','Dhanmondi, Dhaka','Delivered','Steadfast','https://track.example/IB-1010','','FREEDEL',0,0,'2026-11-28 04:00:00'],
    ['IB-1011',4,8,1,2050,'Nusrat Jahan','01744444444','Chittagong','Pending','','','','FLAT100',100,100,'2026-11-30 09:25:00'],
    ['IB-1012',5,6,1,1870,'Sakib Ahmed','01755555555','Uttara, Dhaka','Approved','','','Return risk — phone record check kora hoyeche','',0,70,'2026-11-29 08:05:00'],
  ];
  orders.forEach(r => o.run(...r));
  // --- coupons (3) ---
  const cp = db.prepare('INSERT INTO coupons (code,type,value,expiry,min_order,usage_limit,used_count) VALUES (?,?,?,?,?,?,?)');
  cp.run('WELCOME10','percent',10,'2026-12-31',0,100,2);
  cp.run('FLAT100','taka',100,'2026-12-31',1000,50,1);
  cp.run('FREEDEL','free_delivery',0,'2026-12-31',500,50,1);
  // --- saved replies (8) ---
  const sr = db.prepare('INSERT INTO saved_replies (trigger_text,reply_text,kind,auto_reply,use_count,product_id) VALUES (?,?,?,?,?,?)');
  const replies = [
    ['delivery charge|delivery koto|delivery fee','Dhaka-r vitore delivery charge ৳70, Dhakar baire ৳100. COD available.','text',1,24,0],
    ['cod|cash on delivery','Ji, Cash on Delivery (COD) available ache. Product hate peye taka diben.','text',1,18,0],
    ['size chart|size gulo','Size chart: Panjabi M, L, XL | T-shirt M, L, XL | Jeans 30, 32, 34 | Kurti S, M, L. Kon product-er size lagbe?','text',1,15,0],
    ['daam koto|price|dam koto','Daam jante kon product-ta bolun — naam-ta bollei daam janiye dicchi.','text',1,31,0],
    ['stock ache|stock-e ache|available','Ji, stock-e ache. Kon product-ta lagbe bolun, stock check kore dicchi.','text',1,12,0],
    ['offer|discount|char ache','Ekhon WELCOME10 code-e 10% char, ar FREEDEL code-e free delivery!','text',1,9,0],
    ['bkash|bikash','bKash number: 01700000000 (Send Money). Taka pathanor por screenshot-ta diben.','text',1,21,0],
    ['return|ferot|exchange','Return policy: 7 din-er vitore product ferot/exchange kora jabe, jodi product-e kono somossa thake.','text',1,6,0],
  ];
  replies.forEach(r => sr.run(...r));
  // --- leads ---
  const l = db.prepare('INSERT INTO leads (customer_id,want,followup_date,status,lost_reason) VALUES (?,?,?,?,?)');
  l.run(3,'Jacket kinte chay — daam shune chup','2026-11-30','new','');
  l.run(4,'Saree — aro chobi dekhe decide korbe','2026-12-01','new','');
  l.run(8,'Kurti — "eita ache?" jigges koreche','2026-11-30','contacted','');
  // --- followups ---
  const f = db.prepare('INSERT INTO followups (lead_id,message,due_at,sent) VALUES (?,?,?,?)');
  f.run(1,'Assalamu Alaikum Karim bhai! Jacket-ta ekhono stock-e ache — ৳2,950. Aaj order korle delivery charge-e 10% char paben.','2026-11-30 06:00:00',0);
  f.run(2,'Assalamu Alaikum Nusrat apu! Saree-r aro chobi pathiye dicchi — pochondo hole bolben.','2026-12-01 10:00:00',0);
  // --- tickets ---
  const t = db.prepare('INSERT INTO tickets (customer_id,owner,reason,state,created_at) VALUES (?,?,?,?,?)');
  t.run(7,'Team','Ragi customer — raat 2 tay parcel na peye rege geche, torko na kore team-e pathano hoyeche','open','2026-11-30 02:12:00');
  t.run(5,'Team','Parcel return — customer parcel ney ni, courier record check','open','2026-11-29 09:00:00');
  // --- bookings ---
  const b = db.prepare('INSERT INTO bookings (customer_id,item,when_text,status) VALUES (?,?,?,?)');
  b.run(4,'Saree booking — live theke','2026-12-02 08:00:00','booked');
  b.run(6,'Panjabi gift booking','2026-12-01 06:00:00','booked');
  // --- ai rules ---
  const ar = db.prepare('INSERT INTO ai_rules (rule_text,written_by,test_result,live,version) VALUES (?,?,?,?,?)');
  ar.run('Shukrobar amra bondho — Shukrobare order nile delivery Shonibar hobe.','owner','Test pass — customer-ke thik moto janano hoyeche',1,1);
  ar.run('Raate 10 tar por order confirm hole porer din sokale confirm kora hobe.','owner','',0,1);
  // --- ai training ---
  const at = db.prepare('INSERT INTO ai_training (wrong_reply,reason,correct_reply,feedback) VALUES (?,?,?,?)');
  at.run('Delivery charge ৳50','Vul daam boleche — asol charge Dhaka ৳70','Delivery charge Dhaka-r vitore ৳70, baire ৳100.','down');
  at.run('Ji, stock-e ache.','Customer khushi hoyeche','Ji, stock-e ache!','up');
  // --- notifications ---
  const n = db.prepare(`INSERT INTO notifications
    (target,text,read,created_at,kind,customer_name,reason,quote,ai_action,conversation_id)
    VALUES (?,?,?,?,?,?,?,?,?,?)`);
  // done=1 (read) rows = Done tab; done=0 row = Needs attention (populated layout).
  n.run('Team','Ragi customer Mizanur Rahman-er chat team-e pathano hoyeche — ticket khula ache.',
    1,'2026-11-30 02:12:00','handover','Mizanur Rahman','রাগী কাস্টমার — রাত ২টায় পার্সেল না পেয়ে রেগে গেছেন',
    'Apnara ki manush naki robot? Baje service!','Reply calmly, do not argue — hand to the team',7);
  n.run('Owner','Notun order IB-1007 — Tania Akter, Kurti ৳1,450.',
    1,'2026-11-30 11:56:00','order','Tania Akter','নতুন অর্ডার IB-1007 — Kurti ৳1,450',
    'Eita ache?','Confirm the order and share the bill',8);
  n.run('Owner','Unanswered chat: Karim Hossain — daam shune chup hoye geche, follow-up baki.',
    0,'2026-11-29 06:45:00','followup','Karim Hossain','দাম শুনে চুপ হয়ে গেছেন — ফলো-আপ দরকার',
    'Daam koto?','Follow up once, politely — one reminder only',3);
  // --- comments (post-er comment) ---
  const cm = db.prepare('INSERT INTO comments (post,commenter,text,created_at) VALUES (?,?,?,?)');
  cm.run('Panjabi — Eid collection post','Rahim Uddin','Price?','2026-11-30 11:18:00');
  cm.run('Saree — Handloom post','Nusrat Jahan','Aro chobi din to, please','2026-11-30 09:14:00');
  cm.run('Kurti — Daily wear post','Tania Akter','Eita ache?','2026-11-30 11:55:00');
  // --- announcements (1 ta live top-line) ---
  const an = db.prepare('INSERT INTO announcements (title,body,kind,status) VALUES (?,?,?,?)');
  an.run('নতুন: Call Desk — যাঁরা লিখেছেন কিন্তু কেনেননি, তাঁদের কল লিস্ট নিজে থেকেই তৈরি হয়','Call Desk-e jara likheche kintu keneni, tader call list nije thekei toiri hoy.','top-line','live');
  // --- knowledge (AI jekhan theke uttor ney) ---
  const kn = db.prepare('INSERT INTO knowledge (title,body) VALUES (?,?)');
  kn.run('Delivery charge','Dhaka-r vitore delivery charge ৳70, Dhakar baire ৳100. COD available.');
  kn.run('Return policy','7 din-er vitore product ferot/exchange kora jabe, jodi product-e kono somossa thake.');
  kn.run('bKash payment','bKash number: 01700000000 (Send Money). Taka pathanor por screenshot-ta diben. 11 digit thik ache kina check koro.');
  // --- activity log ---
  const ac = db.prepare('INSERT INTO activity (actor,source,action,detail,created_at) VALUES (?,?,?,?,?)');
  ac.run('AI','AI','Answered chat','Rahim Uddin-ke Panjabi-r daam janano hoyeche','2026-11-30 11:20:00');
  ac.run('Owner','Dashboard','Approved order','Order IB-1005 approve kora hoyeche','2026-11-30 11:50:00');
  ac.run('AI','Auto-Revert','Follow-up sent','Karim Hossain-ke follow-up pathano hoyeche','2026-11-30 06:00:00');
  ac.run('Team','Dashboard','Ticket opened','Mizanur Rahman-er jonno ticket khula hoyeche','2026-11-30 02:12:00');
  ac.run('AI','AI','Answered chat','Farzana Rahman-er voice note theke order neoa hoyeche','2026-11-30 10:06:00');
  // --- call list (Call Desk — caller-er asol number gopon) ---
  const cl = db.prepare('INSERT INTO call_list (customer_name,masked_phone,status,duration,time_text,note) VALUES (?,?,?,?,?,?)');
  cl.run('Rahim Uddin','0171•••••••','done','4:32','11:20 AM','Panjabi (L) order confirm — delivery ৳70, COD.');
  cl.run('Farzana Rahman','0172•••••••','done','6:05','10:05 AM','Voice note theke order — Kurti, thikana Dhanmondi.');
  cl.run('Karim Hossain','0173•••••••','pending','—','09:40 AM','Daam shune chup — call-back dite hobe.');
  cl.run('Mizanur Rahman','0177•••••••','ticket','8:14','02:12 AM','Ragi customer — parcel na peye rege geche, ticket khula.');
  cl.run('Tania Akter','0178•••••••','done','2:47','11:55 AM','"Eita ache?" — Kurti dekhano hoyeche.');
  // --- reviews (page reviews — public page-e dekhano hoy) ---
  const rv = db.prepare('INSERT INTO reviews (order_id,customer_id,stars,text,is_page_review,created_at) VALUES (?,?,?,?,?,?)');
  rv.run(1, 1, 5, 'Panjabi-ta khub valo quality, delivery-o somoy moto pelam. Dhonnobad!', 1, '2026-11-28 06:00:00');
  rv.run(10, 2, 5, 'Hijab-gulo soft ar rong thik motoi. Abar kinbo inshaAllah.', 1, '2026-11-29 05:30:00');
}

module.exports = { initDb, makeShortCode };
