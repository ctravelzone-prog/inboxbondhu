// InboxBondhu — Node + Express + SQLite backend (MASTER_PROMPT.md section 3).
// FREE local stack only: no paid API/DB/service. AI is the local rule-based
// engine in ai.js. Brand name comes only from config.js.
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');
const { initDb } = require('./db');
const ai = require('./ai');

const db = initDb();
const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.json({ limit: '1mb' }));
// index:false — '/' must reach the landing route below, not auto-serve index.html
app.use(express.static(path.join(__dirname, 'public'), { index: false }));

// ---------- helpers ----------
const tokens = new Map(); // token -> user
function nowLocal() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
function fmtTime(ts) { // 12-hour AM/PM for API consumers that want a display string
  if (!ts) return '';
  const d = new Date(ts.replace(' ', 'T'));
  if (isNaN(d)) return ts;
  let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0');
  const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
  return `${h}:${m} ${ap}`;
}
function auth(req, res, next) {
  const t = req.headers['x-demo-token'];
  if (t && tokens.has(t)) { req.user = tokens.get(t); return next(); }
  return res.status(401).json({ error: 'Login korte hobe (demo login diye).' });
}
function getSetting(key) {
  const r = db.prepare('SELECT value FROM settings WHERE key=?').get(key);
  return r ? r.value : null;
}
// Shop display name: setting theke, kintu bracket placeholder thakle brand name
// (nahole bill/order page-e "Thank you for shopping with [bracket…]" dekhay).
function shopName() {
  const s = getSetting('shop_name');
  return (s && !String(s).includes('bracket')) ? s : config.brandName;
}
// Delivery charge/time — Delivery settings page-e save korle settings table-i
// source of truth; na thakle config.js-er default (inside 70 / outside 100).
function effectiveDelivery() {
  const num = (k, d) => { const v = getSetting(k); const n = v == null ? NaN : Number(v); return Number.isFinite(n) ? n : d; };
  return {
    inside: num('delivery_inside_charge', config.deliveryInsideDhaka),
    outside: num('delivery_outside_charge', config.deliveryOutsideDhaka),
    insideFast: num('delivery_inside_fast', 1), insideSlow: num('delivery_inside_slow', 2),
    outsideFast: num('delivery_outside_fast', 3), outsideSlow: num('delivery_outside_slow', 5),
    cutoff: num('delivery_cutoff', 17),
    offDays: getSetting('delivery_off_days') || '5,6',
    courier: getSetting('delivery_courier') || 'Steadfast',
    // Free-delivery threshold: product mot ei takar soman/ba beshi hole delivery Free.
    freeThreshold: num('delivery_free_threshold', 2000),
  };
}
function convWithCustomer(c) {
  const cust = db.prepare('SELECT * FROM customers WHERE id=?').get(c.customer_id);
  return { ...c, customer: cust, display_time: fmtTime(c.updated_at) };
}
function addMessage(convId, sender, type, text, productId = 0) {
  const r = db.prepare('INSERT INTO messages (conversation_id,sender,type,text,product_id,created_at) VALUES (?,?,?,?,?,?)')
    .run(convId, sender, type, text, productId || 0, nowLocal());
  // Chat-list preview: bill/rating JSON jeno na dekha jay — sundor preview.
  let preview = text;
  if (type === 'bill') { try { preview = `🧾 Bill — Order ${JSON.parse(text).order_number}`; } catch (_) { preview = '🧾 Bill'; } }
  if (type === 'rating') { try { preview = `⭐ Rating — Order ${JSON.parse(text).order_number}`; } catch (_) { preview = '⭐ Rating'; } }
  if (type === 'product-card') preview = text || 'Product card';
  db.prepare('UPDATE conversations SET last_message=?, last_sender=?, updated_at=? WHERE id=?').run(preview, sender, nowLocal(), convId);
  return Number(r.lastInsertRowid);
}

// ---------- public ----------
app.get('/api/config', (req, res) => {
  const d = effectiveDelivery();
  res.json({ brandName: config.brandName, tagline: config.tagline, shopName: shopName(),
    currency: config.currency, demoEmail: config.demoEmail, demoPassword: config.demoPassword,
    deliveryInsideDhaka: d.inside, deliveryOutsideDhaka: d.outside,
    deliveryInsideFast: d.insideFast, deliveryInsideSlow: d.insideSlow,
    deliveryOutsideFast: d.outsideFast, deliveryOutsideSlow: d.outsideSlow,
    deliveryCutoff: d.cutoff, deliveryOffDays: d.offDays, deliveryCourier: d.courier,
    aiMode: config.aiMode });
});
app.post('/api/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE email=? AND password=?').get(email, password);
  if (!user) return res.status(401).json({ error: 'Email ba password vul.' });
  const token = crypto.randomBytes(16).toString('hex');
  tokens.set(token, { id: user.id, name: user.name, email: user.email, role: user.role });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});
// Signup (public, 3-step flow): account + optional first product + first AI rule
app.post('/api/signup', (req, res) => {
  const { name, business, email, mobile, password, page, product, price, rule } = req.body || {};
  if (!name || !business || !email || !password) return res.status(400).json({ error: 'Naam, business-er naam, email ar password dite hobe.' });
  if (String(password).length < 6) return res.status(400).json({ error: 'Password kompokkhe 6 okkhor hote hobe.' });
  if (mobile && !/^01[3-9]\d{8}$/.test(mobile)) return res.status(400).json({ error: 'Mobile number-ta 11 digit hote hobe (01XXXXXXXXX).' });
  const exists = db.prepare('SELECT * FROM users WHERE email=?').get(email);
  if (exists) return res.status(400).json({ error: 'Ei email-e agei account ache — login korun.' });
  const r = db.prepare('INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)').run(name, email, password, 'owner');
  const userId = Number(r.lastInsertRowid);
  // Business info save (demo shop — single tenant)
  const upsert = db.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  upsert.run('shop_name', business);
  if (mobile) upsert.run('shop_phone', mobile);
  if (page) upsert.run('connect_messenger', '1');
  // Prothom product (step 3)
  if (product && price != null) {
    db.prepare('INSERT INTO products (name,name_bn,price,size,stock,photo,category,description,video_link,delivery_days) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .run(product, '', Number(price), '', 10, '🛍️', '', 'Signup theke jog kora', '', '2-3 din');
  }
  // Prothom AI rule (step 3)
  if (rule) {
    db.prepare('INSERT INTO ai_rules (rule_text,written_by,test_result,live,version) VALUES (?,?,?,0,1)')
      .run(rule, 'owner', 'Test pending — owner confirm korle live hobe');
  }
  const token = crypto.randomBytes(16).toString('hex');
  tokens.set(token, { id: userId, name, email, role: 'owner' });
  res.json({ token, user: { id: userId, name, email, role: 'owner' },
    message: 'Account toiri hoyeche — AI live!' });
});

// ---------- public (no login) — product page, public orders, page reviews ----------
// "Ask in chat" / "Buy Now" public page thekeo kaj korte hobe — tai ei
// endpoint-gulo auth-er age: customer-er kono login lage na.
const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function pageReviews(where, params) {
  return db.prepare(`SELECT r.*, c.name AS reviewer, o.order_number, p.name AS product_name
    FROM reviews r LEFT JOIN customers c ON c.id=r.customer_id
    LEFT JOIN orders o ON o.id=r.order_id LEFT JOIN products p ON p.id=o.product_id
    WHERE r.is_page_review=1 ${where} ORDER BY r.id DESC`).all(...params);
}
app.get('/api/public/reviews', (req, res) => {
  const rows = pageReviews('', []);
  res.json(rows.map(r => ({ id: r.id, stars: r.stars, text: r.text, reviewer: r.reviewer || 'Customer',
    product: r.product_name || '', order_number: r.order_number || '', created_at: r.created_at })));
});
app.post('/api/public/reviews', (req, res) => {
  const { order_id, stars, text = '' } = req.body || {};
  const s = Number(stars);
  if (!order_id || !(s >= 1 && s <= 5)) return res.status(400).json({ error: 'Order ar 1–5 star dite hobe.' });
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(order_id);
  if (!o) return res.status(404).json({ error: 'Order pawa jay ni.' });
  const r = db.prepare('INSERT INTO reviews (order_id,customer_id,stars,text,is_page_review) VALUES (?,?,?,?,1)')
    .run(order_id, o.customer_id, s, String(text).slice(0, 400));
  res.json(db.prepare('SELECT * FROM reviews WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.post('/api/public/products/:id/track', (req, res) => {
  const ev = (req.body && req.body.event) || 'view';
  if (!['view', 'buy', 'order'].includes(ev)) return res.status(400).json({ error: 'Event thik noy.' });
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Product pawa jay ni.' });
  db.prepare('INSERT INTO product_events (product_id,event) VALUES (?,?)').run(req.params.id, ev);
  res.json({ ok: true });
});
app.post('/api/public/orders', (req, res) => {
  const { product_id, customer_name, phone, address, coupon_code = '' } = req.body || {};
  const created = createOrderInternal({ product_id, customer_name, phone, address, coupon_code });
  if (created.error) return res.status(created.status || 400).json({ error: created.error });
  const { order, calc } = created;
  res.json({ order, bill: billPayload(order, calc.product), orderUrl: '/order/' + order.order_number });
});

// ---------- public product page (/product/:code) ----------
app.get('/product/:code', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE UPPER(code)=?').get(String(req.params.code).toUpperCase());
  if (!p) return res.status(404).send('Product pawa jay ni.');
  const shop = shopName();
  const brand = config.brandName;
  const revs = pageReviews('AND o.product_id=?', [p.id]);
  const avg = revs.length ? (revs.reduce((a, r) => a + r.stars, 0) / revs.length).toFixed(1) : null;
  res.send(`<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escHtml(p.name)} — ${escHtml(shop)}</title><style>
  body{font-family:'Hind Siliguri',system-ui,sans-serif;background:#F3F1EA;color:#17181A;margin:0;padding:24px 16px}
  .card{max-width:520px;margin:0 auto;background:#fff;border:1px solid #E4E2D8;border-radius:16px;overflow:hidden}
  .photo{font-size:96px;text-align:center;background:#F7F5EF;padding:36px 16px}
  .body{padding:20px}
  .shop{font-weight:800;font-size:15px}.shop small{display:block;color:#6B7280;font-weight:400}
  h1{font-size:22px;margin:10px 0 4px}.code{color:#6B7280;font-size:13px}
  .price{font-size:26px;font-weight:800;margin:10px 0}
  .details{border-top:1px solid #EDEBE2;margin-top:14px;padding-top:10px}
  .details h3{font-size:12px;letter-spacing:1px;color:#6B7280;margin:0 0 8px}
  .kv{display:flex;justify-content:space-between;padding:5px 0;font-size:14px}.kv b{font-weight:600}
  .btns{display:flex;gap:10px;margin-top:18px}
  .btn{flex:1;text-align:center;padding:12px;border-radius:10px;font-weight:700;text-decoration:none;font-size:15px}
  .btn-ask{background:#fff;border:1px solid #D8D5C8;color:#17181A}
  .btn-buy{background:#C3F53C;color:#0B0C0A}
  .powered{text-align:center;color:#9AA0A6;font-size:12px;margin-top:16px}
  form label{display:block;font-size:13px;margin:10px 0 4px}form input{width:100%;padding:10px;border:1px solid #D8D5C8;border-radius:8px;box-sizing:border-box}
  .bill{margin-top:16px}.rev{border-top:1px solid #EDEBE2;padding:12px 0}.rev .stars{color:#EAB308;font-size:15px}
  .badge{display:inline-block;background:#F0F9D8;color:#3F6212;font-size:11px;padding:2px 8px;border-radius:10px;font-weight:700}
  .muted{color:#6B7280;font-size:13px}
  </style></head><body><div class="card">
  <div class="photo">${escHtml(p.photo || '🛍️')}</div>
  <div class="body">
  <div class="shop">${escHtml(shop)}<small>Official shop page</small></div>
  <h1>${escHtml(p.name)}${p.name_bn ? ' | ' + escHtml(p.name_bn) : ''}</h1>
  <div class="code">Code ${escHtml(p.code || '')}</div>
  <div class="price">৳${p.price}</div>
  <div class="details"><h3>DETAILS</h3>
  <div class="kv"><span>Category</span><b>${escHtml(p.category || '—')}</b></div>
  <div class="kv"><span>Size</span><b>${escHtml(p.size || '—')}</b></div>
  <div class="kv"><span>Stock</span><b>${p.stock > 0 ? p.stock + ' ta ache' : 'Stock sesh'}</b></div>
  <div class="kv"><span>Delivery</span><b>${escHtml(p.delivery_days || '—')}</b></div>
  ${p.description ? `<div class="kv"><span>Bistarito</span><b>${escHtml(p.description)}</b></div>` : ''}
  </div>
  <div class="btns"><a class="btn btn-ask" href="/app">Ask in chat</a>
  <a class="btn btn-buy" href="#" id="buyBtn">Buy Now · ৳${p.price}</a></div>
  <div id="buyBox" hidden><form id="buyForm">
  <label>Apnar naam</label><input id="bName" required>
  <label>Phone</label><input id="bPhone" required placeholder="01XXXXXXXXX">
  <label>Thikana</label><input id="bAddr" required>
  <div class="btns"><button class="btn btn-buy" type="submit" style="border:0;cursor:pointer">Confirm korun</button></div>
  <div id="buyOut"></div></form></div>
  ${avg ? `<div class="details"><h3>PAGE REVIEWS · ${avg} ★ (${revs.length})</h3>` + revs.map(r => `<div class="rev"><div class="stars">${'★'.repeat(r.stars)}${'☆'.repeat(5 - r.stars)}</div><b>${escHtml(r.reviewer || 'Customer')}</b> <span class="badge">Page review</span><p style="margin:6px 0 0">${escHtml(r.text || '')}</p></div>`).join('') + `</div>` : `<p class="muted" style="margin-top:16px">Ekono kono page review nei.</p>`}
  <div class="powered">◆ Powered by ${escHtml(brand)}</div>
  </div></div>
  <script>
  fetch('/api/public/products/${p.id}/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'view'})});
  document.getElementById('buyBtn').addEventListener('click',e=>{e.preventDefault();
    fetch('/api/public/products/${p.id}/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'buy'})});
    document.getElementById('buyBox').hidden=false;document.getElementById('buyBox').scrollIntoView();});
  document.getElementById('buyForm').addEventListener('submit',async e=>{e.preventDefault();
    const out=document.getElementById('buyOut');
    const r=await fetch('/api/public/orders',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({product_id:${p.id},customer_name:document.getElementById('bName').value.trim(),
      phone:document.getElementById('bPhone').value.trim(),address:document.getElementById('bAddr').value.trim()})});
    const d=await r.json();
    if(!r.ok){out.innerHTML='<p style="color:#B91C1C">'+(d.error||'Order holo na.')+'</p>';return;}
    fetch('/api/public/products/${p.id}/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'order'})});
    const b=d.bill;
    out.innerHTML='<div class="bill"><p><b>✅ অর্ডার '+b.order_number+' কনফার্ম হয়েছে। মোট ৳'+b.total+'।</b></p>'
      +'<p>'+(b.deliveryFree?'🚚 ডেলিভারি ফ্রি।':'🚚 ডেলিভারি চার্জ ৳'+b.delivery+'।')+'</p>'
      +'<p><a href="'+b.orderUrl+'">Order status dekhun →</a></p></div>';
  });
  </script></body></html>`);
});

app.use('/api', auth);

// ---------- dashboard / stats ----------
app.get('/api/dashboard', (req, res) => {
  const q = (sql, ...a) => db.prepare(sql).get(...a);
  res.json({
    unread: q('SELECT COUNT(*) c FROM conversations WHERE unread>0').c,
    conversations: q('SELECT COUNT(*) c FROM conversations').c,
    orders: q('SELECT COUNT(*) c FROM orders').c,
    ordersByStatus: db.prepare('SELECT status, COUNT(*) c FROM orders GROUP BY status').all(),
    revenue: q("SELECT COALESCE(SUM(total),0) s FROM orders WHERE status='Delivered'").s,
    leads: q('SELECT COUNT(*) c FROM leads').c,
    openTickets: q("SELECT COUNT(*) c FROM tickets WHERE state='open'").c,
    saveReplyUses: q('SELECT COALESCE(SUM(use_count),0) s FROM saved_replies').s,
    billing: { total: 0, currency: '৳', mode: 'Free' },
  });
});
app.get('/api/billing', (req, res) => {
  res.json({ total: 0, currency: '৳', mode: 'Free', perReply: 0, monthlyFee: 0,
    aiReplies: db.prepare("SELECT COUNT(*) c FROM messages WHERE sender='agent'").get().c,
    note: 'Free local AI — kono khoroch nei. Save Reply-te reply ekdom free.' });
});
app.get('/api/stats', (req, res) => {
  res.json({ savedReplyUses14d: db.prepare('SELECT id, trigger_text, use_count FROM saved_replies ORDER BY use_count DESC').all() });
});

// ---------- conversations / inbox ----------
app.get('/api/conversations', (req, res) => {
  const { search, filter } = req.query;
  let rows = db.prepare('SELECT * FROM conversations ORDER BY updated_at DESC').all().map(convWithCustomer);
  if (search) {
    const s = search.toLowerCase();
    rows = rows.filter(c => (c.customer && (c.customer.name.toLowerCase().includes(s) || c.customer.phone.includes(s)))
      || (c.last_message || '').toLowerCase().includes(s));
  }
  if (filter === 'unread') rows = rows.filter(c => c.unread > 0);
  if (filter === 'ai') rows = rows.filter(c => c.status === 'AI');
  if (filter === 'human') rows = rows.filter(c => c.status === 'Human');
  if (filter === 'paused') rows = rows.filter(c => c.status === 'Paused');
  if (filter && ['Messenger', 'Instagram', 'WhatsApp', 'Website'].includes(filter)) rows = rows.filter(c => c.channel === filter);
  res.json(rows);
});
app.get('/api/conversations/:id', (req, res) => {
  const c = db.prepare('SELECT * FROM conversations WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Chat pawa jay ni.' });
  const out = convWithCustomer(c);
  out.messages = db.prepare('SELECT * FROM messages WHERE conversation_id=? ORDER BY id').all(req.params.id)
    .map(m => ({ ...m, display_time: fmtTime(m.created_at) }));
  out.orders = db.prepare('SELECT * FROM orders WHERE customer_id=? ORDER BY id DESC').all(c.customer_id);
  out.leads = db.prepare('SELECT * FROM leads WHERE customer_id=?').all(c.customer_id);
  out.tickets = db.prepare("SELECT * FROM tickets WHERE customer_id=? AND state='open'").all(c.customer_id);
  out.returnHistory = db.prepare('SELECT order_number,status,created_at FROM orders WHERE customer_id=?').all(c.customer_id);
  res.json(out);
});
app.post('/api/conversations/:id/message', (req, res) => {
  const { text, sender = 'customer', type = 'text' } = req.body || {};
  if (!text) return res.status(400).json({ error: 'Message khali.' });
  const c = db.prepare('SELECT * FROM conversations WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Chat pawa jay ni.' });
  const id = addMessage(c.id, sender, type, text);
  if (sender === 'customer') db.prepare('UPDATE conversations SET unread = unread + 1 WHERE id=?').run(c.id);
  // bKash digit warning
  const bk = ai.bkashCheck(text);
  res.json({ id, bkashWarning: bk.ok ? null : bk.warning });
});
// Agent reply: seen -> typing -> reply (simulated instantly, steps returned)
app.post('/api/conversations/:id/agent-reply', (req, res) => {
  const c = db.prepare('SELECT * FROM conversations WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Chat pawa jay ni.' });
  const texts = req.body && req.body.texts ? req.body.texts : [req.body && req.body.text].filter(Boolean);
  const joined = texts.join(' | ');
  // save incoming customer messages first (multi-message batching: one reply)
  texts.forEach(t => addMessage(c.id, 'customer', 'text', t));
  db.prepare('UPDATE conversations SET unread = unread + ? WHERE id=?').run(texts.length, c.id);
  const result = ai.agentReply(db, c, joined);
  // Order confirm (postback flow): card 3rd time + bill + confirm text +
  // delivery line (bill-er sathe mile) + rating request. Draft muche dao.
  if (result.confirmOrder) {
    const created = createOrderInternal({ customer_id: c.customer_id, ...result.confirmOrder });
    if (created.error) {
      const errText = created.error + ' Abar naam/phone/thikana-ta din.';
      addMessage(c.id, 'agent', 'text', errText);
      return res.json({ reply: errText, source: 'order-error', steps: ['seen', 'typing'], cost: 0, display_steps: ['seen', 'typing'] });
    }
    const { order, calc } = created;
    const bill = billPayload(order, calc.product);
    addMessage(c.id, 'agent', 'product-card', calc.product.name, calc.product.id);
    addMessage(c.id, 'agent', 'bill', JSON.stringify(bill));
    const confirmText = `✅ অর্ডার ${order.order_number} কনফার্ম হয়েছে। মোট ৳${order.total}।`;
    const deliveryLine = calc.delivery === 0 ? '🚚 ডেলিভারি ফ্রি।' : `🚚 ডেলিভারি চার্জ ৳${calc.delivery}।`;
    addMessage(c.id, 'agent', 'text', confirmText);
    addMessage(c.id, 'agent', 'text', deliveryLine);
    addMessage(c.id, 'agent', 'rating', JSON.stringify({ order_id: order.id, order_number: order.order_number }));
    ai.deleteDraft(db, c.id);
    db.prepare('UPDATE conversations SET unread=0 WHERE id=?').run(c.id);
    return res.json({ source: 'order-confirmed', card: calc.product, bill, reply: confirmText,
      followUp: deliveryLine, rating: { order_id: order.id, order_number: order.order_number },
      order_number: order.order_number, total: order.total,
      display_steps: ['seen', 'typing'], cost: 0 });
  }
  // Product card (prothom): card age, tarpor bornona/daam/shipping-er text.
  if (result.card) addMessage(c.id, 'agent', 'product-card', result.card.name, result.card.id);
  if (result.reply) {
    addMessage(c.id, 'agent', 'text', result.reply);
    // Clarify-then-defer: uttor na janle AI age proshno kore, tarpor team-er kache pathay
    // (real inbox-er multi-turn behaviour) — dwitiyo bubble hisebe jay.
    if (result.followUp) addMessage(c.id, 'agent', 'text', result.followUp);
    db.prepare('UPDATE conversations SET unread=0 WHERE id=?').run(c.id);
  }
  res.json({ ...result, display_steps: result.steps });
});
// "." dot takeover: AI -> Human, next "." -> AI (agent remembers owner's words)
app.post('/api/conversations/:id/dot', (req, res) => {
  const c = db.prepare('SELECT * FROM conversations WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Chat pawa jay ni.' });
  if (c.status === 'AI') {
    db.prepare("UPDATE conversations SET status='Human' WHERE id=?").run(c.id);
    addMessage(c.id, 'system', 'text', '"." — AI chup. Owner nije uttor dicche.');
    return res.json({ status: 'Human', message: 'AI chup — ekhon tumi nije uttor dao. Sesh hole arekta "." likho.' });
  }
  const humanMsgs = db.prepare("SELECT text FROM messages WHERE conversation_id=? AND sender='human' ORDER BY id DESC LIMIT 5").all(c.id);
  db.prepare("UPDATE conversations SET status='AI' WHERE id=?").run(c.id);
  addMessage(c.id, 'system', 'text', '"." — chat abar agent-er hate. Owner ja boleche, agent-er mone ache.');
  res.json({ status: 'AI', message: 'Chat abar agent-er hate.', remembered: humanMsgs.map(m => m.text) });
});
app.post('/api/conversations/:id/toggle-ai', (req, res) => {
  const c = db.prepare('SELECT * FROM conversations WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Chat pawa jay ni.' });
  const off = req.body && req.body.off ? 1 : 0;
  db.prepare('UPDATE customers SET ai_off=? WHERE id=?').run(off, c.customer_id);
  res.json({ aiOff: !!off, message: off ? 'AI sudhu ei customer-er jonno off. Baki sobar jonno cholbe.' : 'AI abar chalu.' });
});
app.post('/api/conversations/:id/remind', (req, res) => {
  const { time } = req.body || {};
  db.prepare('INSERT INTO notifications (target,text,kind,conversation_id) VALUES (?,?,?,?)').run('Owner',
    `Reminder: conversation #${req.params.id} — ${time || 'pore'} abar dekhte hobe.`, 'followup', req.params.id);
  res.json({ ok: true, message: `Reminder set: ${time || 'pore'}` });
});

// New chat: number janle WhatsApp, na janle page theke (Inbox "New" menu)
app.post('/api/conversations', (req, res) => {
  const { name, phone, channel = 'Messenger', text = '' } = req.body || {};
  if (!name || !phone) return res.status(400).json({ error: 'Naam ar phone dite hobe.' });
  let cust = db.prepare('SELECT * FROM customers WHERE phone=?').get(phone);
  if (!cust) {
    const r = db.prepare('INSERT INTO customers (name,phone,channel,first_seen) VALUES (?,?,?,?)').run(name, phone, channel, nowLocal());
    cust = db.prepare('SELECT * FROM customers WHERE id=?').get(Number(r.lastInsertRowid));
  }
  const r = db.prepare('INSERT INTO conversations (customer_id,channel,status,unread,last_message,updated_at) VALUES (?,?,?,0,?,?)')
    .run(cust.id, channel, 'AI', text, nowLocal());
  const convId = Number(r.lastInsertRowid);
  if (text) addMessage(convId, 'customer', 'text', text);
  logActivity('Owner', 'Dashboard', 'New chat', `${name} — ${channel}`);
  res.json(convWithCustomer(db.prepare('SELECT * FROM conversations WHERE id=?').get(convId)));
});

// ---------- products ----------
app.get('/api/products', (req, res) => {
  let rows = db.prepare('SELECT * FROM products ORDER BY id').all();
  if (req.query.include_deleted !== '1') rows = rows.filter(p => !p.deleted);
  if (req.query.search) {
    const s = req.query.search.toLowerCase();
    rows = rows.filter(p => (p.name + p.name_bn + p.category + (p.code || '')).toLowerCase().includes(s));
  }
  res.json(rows);
});
app.get('/api/products/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Product pawa jay ni.' });
  res.json(p);
});
app.post('/api/products', (req, res) => {
  const { name, name_bn = '', price, size = '', stock = 0, photo = '🛍️', category = '', description = '', video_link = '', delivery_days = '2-3 din', source = '', code = '' } = req.body || {};
  if (!name || price == null) return res.status(400).json({ error: 'Naam ar daam dite hobe.' });
  // Code na dile naam theke banao: IB-<prothom 3 okkhor>-<4-digit id>.
  let finalCode = String(code || '').trim().toUpperCase();
  if (!finalCode) {
    const nextId = (db.prepare('SELECT MAX(id) AS m FROM products').get().m || 0) + 1;
    finalCode = `IB-${name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase()}-${String(nextId).padStart(4, '0')}`;
  }
  const r = db.prepare('INSERT INTO products (name,name_bn,price,size,stock,photo,category,description,video_link,delivery_days,edited_in_panel,code) VALUES (?,?,?,?,?,?,?,?,?,?,1,?)')
    .run(name, name_bn, Number(price), size, Number(stock), photo, category, description + (source ? ` (source: ${source})` : ''), video_link, delivery_days, finalCode);
  res.json(db.prepare('SELECT * FROM products WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.patch('/api/products/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Product pawa jay ni.' });
  const fields = ['name', 'name_bn', 'price', 'size', 'stock', 'photo', 'category', 'description', 'video_link', 'delivery_days', 'featured', 'hidden', 'deleted', 'code'];
  const sets = [], vals = [];
  fields.forEach(f => { if (req.body && req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push(f === 'price' || f === 'stock' ? Number(req.body[f]) : (f === 'featured' || f === 'hidden' || f === 'deleted' ? (req.body[f] ? 1 : 0) : req.body[f])); } });
  // Panel theke jekono edit manei "edited in panel"
  sets.push('edited_in_panel=1');
  if (sets.length) db.prepare(`UPDATE products SET ${sets.join(',')} WHERE id=?`).run(...vals, req.params.id);
  // price-change propagation: saved replies mentioning old price get a note
  if (req.body && req.body.price !== undefined && Number(req.body.price) !== p.price) {
    db.prepare('INSERT INTO notifications (target,text) VALUES (?,?)').run('Owner',
      `${p.name}-er daam ৳${p.price} theke ৳${req.body.price} holo — Save Reply-gulo check koro (daam bodle geche).`);
  }
  res.json(db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id));
});
// Image match: photo/screenshot description -> catalogue match (no code needed)
app.post('/api/products/match', (req, res) => {
  const { description = '' } = req.body || {};
  const matched = ai.findProducts(db, description);
  if (matched.length === 1) return res.json({ sure: true, product: matched[0] });
  if (matched.length > 1) return res.json({ sure: false, close: matched.slice(0, 3), message: 'Nishchit na — kachakachi koyta dekhlam, konta bolun?' });
  const all = db.prepare('SELECT * FROM products ORDER BY id LIMIT 3').all();
  res.json({ sure: false, close: all, message: 'Chobi theke thik product khuje pelam na — kachakachi koyta dekhlam.' });
});

// ---------- orders ----------
function nextOrderNumber() {
  const r = db.prepare('SELECT order_number FROM orders ORDER BY id DESC LIMIT 1').get();
  const m = r ? String(r.order_number).match(/(\d+)$/) : null;
  const last = m ? parseInt(m[1], 10) + 1 : 1001;
  const start = Number(getSetting('delivery_order_start') || 1001);
  const n = Math.max(last, Number.isFinite(start) ? start : 1001, 1001);
  const prefix = String(getSetting('delivery_order_prefix') || 'IB-').replace(/[^A-Za-z-]/g, '').slice(0, 5) || 'IB-';
  return `${prefix}${n}`;
}
function calcTotal(productId, qty, couponCode, address) {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(productId);
  if (!p) return null;
  const d = effectiveDelivery();
  let subtotal = p.price * qty, discount = 0, delivery = /dhaka/i.test(address || '') && !/baire|chittagong|khulna|sylhet|rajshahi/i.test(address || '') ? d.inside : d.outside;
  if (/dhaka/i.test(address || '')) delivery = d.inside; else delivery = d.outside;
  let coupon = null;
  if (couponCode) {
    coupon = db.prepare('SELECT * FROM coupons WHERE code=?').get(couponCode);
    if (coupon && (!coupon.expiry || coupon.expiry >= new Date().toISOString().slice(0, 10))
      && subtotal >= (coupon.min_order || 0) && (coupon.usage_limit === 0 || coupon.used_count < coupon.usage_limit)) {
      if (coupon.type === 'percent') discount = Math.round(subtotal * coupon.value / 100);
      else if (coupon.type === 'taka') discount = coupon.value;
      else if (coupon.type === 'free_delivery') delivery = 0;
    } else coupon = null;
  }
  // Free-delivery threshold (Delivery/Payment settings): product mot threshold-er
  // soman/ba beshi hole delivery Free — bill + AI-er kotha duitotei eki hobe.
  if (d.freeThreshold > 0 && subtotal >= d.freeThreshold) delivery = 0;
  return { product: p, subtotal, discount, delivery, total: subtotal - discount + delivery, coupon };
}
// ---------- bill + order page (chat bill ar public order page EKI data) ----------
// "Placed 30 Nov 2026, 2:20 PM" — bill + order page duitotei eki format.
function fmtPlaced(ts) {
  if (!ts) return '';
  const d = new Date(String(ts).replace(' ', 'T'));
  if (isNaN(d)) return String(ts);
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0');
  const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
  return `${d.getDate()} ${mon} ${d.getFullYear()}, ${h}:${m} ${ap}`;
}
// Customer-facing status: vitore "Pending" holeo customer dekhbe "Confirmed".
// Progress: Confirmed / Packed / On the way / Delivered.
function customerOrderStatus(internal) {
  const steps = { confirmed: true, packed: false, onway: false, delivered: false };
  let label = 'Confirmed';
  if (['Approved', 'Processing', 'Ready to Ship'].includes(internal)) steps.packed = true;
  if (internal === 'In Transit') { steps.packed = true; steps.onway = true; }
  if (internal === 'Delivered') { steps.packed = true; steps.onway = true; steps.delivered = true; }
  if (['On Hold', 'Flagged', 'Exported'].includes(internal)) label = 'Confirmed · On Hold';
  if (internal === 'Cancelled') { label = 'Cancelled'; steps.confirmed = false; }
  if (internal === 'Returned') { label = 'Returned'; steps.confirmed = false; }
  return { label, steps };
}
// Bill payload — chat-er bill message (JSON) ar public /order page — eki content:
// header, status progress, placed/item count, deliver-to, item line, totals.
function billPayload(order, product) {
  const cust = customerOrderStatus(order.status);
  return {
    shop: shopName(),
    order_number: order.order_number,
    status: order.status, customerStatus: cust.label, steps: cust.steps,
    placed: fmtPlaced(order.created_at),
    itemCount: order.quantity || 1,
    deliverTo: { name: order.customer_name, phone: order.phone, address: order.address },
    items: [{ photo: product ? (product.photo || '🛍️') : '🛍️', name: product ? product.name : '',
      code: product ? (product.code || '') : '', qty: order.quantity || 1, price: product ? product.price : 0 }],
    subtotal: (product ? product.price : 0) * (order.quantity || 1),
    discount: order.discount || 0,
    delivery: order.delivery_charge || 0, deliveryFree: (order.delivery_charge || 0) === 0,
    total: order.total, payment: 'Cash on delivery',
    orderUrl: '/order/' + order.order_number,
    tracking_link: order.tracking_link || '',
  };
}
// Order toiri (chat + dashboard + public page — eki niyom: phone/stock/threshold).
function createOrderInternal({ customer_id = null, product_id, quantity = 1, customer_name, phone, address, coupon_code = '', note = '' }) {
  if (!product_id || !customer_name || !phone || !address) return { error: 'Product, naam, phone ar thikana dite hobe.' };
  if (!/^01[3-9]\d{8}$/.test(phone)) return { error: 'Phone number-ta 11 digit hote hobe (01XXXXXXXXX).' };
  const calc = calcTotal(product_id, quantity, coupon_code, address);
  if (!calc) return { error: 'Product pawa jay ni.', status: 404 };
  if (calc.product.stock < quantity) return { error: `Stock sesh — ${calc.product.name}-e matro ${calc.product.stock} ta ache.`, status: 400 };
  const num = nextOrderNumber();
  const isTest = getSetting('practice_mode') === '1' ? 1 : 0;
  const r = db.prepare(`INSERT INTO orders (order_number,customer_id,product_id,quantity,total,customer_name,phone,address,status,note,coupon_code,discount,delivery_charge,is_test,created_at)
    VALUES (?,?,?,?,?,?,?,?,'Pending',?,?,?,?,?,?)`).run(num, customer_id || null, product_id, quantity, calc.total, customer_name, phone, address, note, coupon_code, calc.discount, calc.delivery, isTest, nowLocal());
  db.prepare('UPDATE products SET stock = stock - ? WHERE id=?').run(quantity, product_id);
  if (calc.coupon) db.prepare('UPDATE coupons SET used_count = used_count + 1 WHERE id=?').run(calc.coupon.id);
  const order = db.prepare('SELECT * FROM orders WHERE id=?').get(Number(r.lastInsertRowid));
  logActivity('Owner', 'Dashboard', 'Order created', `Order ${num} — ${customer_name}, ৳${calc.total}`);
  return { order, calc };
}
app.get('/api/orders', (req, res) => {
  let rows = db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
  if (req.query.status) rows = rows.filter(o => o.status === req.query.status);
  if (req.query.customer) rows = rows.filter(o => String(o.customer_id) === String(req.query.customer));
  res.json(rows.map(o => ({ ...o, display_time: fmtTime(o.created_at) })));
});
app.get('/api/orders/:id', (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  if (!o) return res.status(404).json({ error: 'Order pawa jay ni.' });
  const product = db.prepare('SELECT * FROM products WHERE id=?').get(o.product_id);
  const customer = db.prepare('SELECT * FROM customers WHERE id=?').get(o.customer_id);
  // Return-risk check: ager order + courier record + hidden team note
  const history = db.prepare('SELECT order_number,status,created_at FROM orders WHERE customer_id=?').all(o.customer_id);
  const returns = history.filter(h => h.status === 'On Hold').length;
  res.json({ ...o, product, customer, display_time: fmtTime(o.created_at),
    returnRisk: { previousOrders: history.length, holds: returns, hiddenNote: customer ? customer.hidden_note : '' },
    billText: `Bill — ${product ? product.name : ''} x${o.quantity}\nMot: ৳${o.total} (char ৳${o.discount}, delivery ৳${o.delivery_charge})\nNaam: ${o.customer_name}\nPhone: ${o.phone}\nThikana: ${o.address}` });
});
app.post('/api/orders', (req, res) => {
  const { customer_id, product_id, quantity = 1, customer_name, phone, address, coupon_code = '', note = '' } = req.body || {};
  const created = createOrderInternal({ customer_id, product_id, quantity, customer_name, phone, address, coupon_code, note });
  if (created.error) return res.status(created.status || 400).json({ error: created.error });
  const { order, calc } = created;
  // Bill chat-e pathano (styled bill card — public order page-er sathe eki content)
  const conv = customer_id ? db.prepare('SELECT * FROM conversations WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(customer_id) : null;
  if (conv) {
    addMessage(conv.id, 'agent', 'bill', JSON.stringify(billPayload(order, calc.product)));
    // Rating request right after order confirm ("Rate us" modal)
    addMessage(conv.id, 'agent', 'rating', JSON.stringify({ order_id: order.id, order_number: order.order_number }));
  }
  res.json(order);
});
app.patch('/api/orders/:id', (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  if (!o) return res.status(404).json({ error: 'Order pawa jay ni.' });
  // Approve kora order agent nije bodlate parbe na — onurodh likhe team-ke janate hobe
  const approvedStates = ['Approved', 'Processing', 'Ready to Ship', 'In Transit', 'Delivered'];
  if (approvedStates.includes(o.status) && req.body && req.body.agentEdit) {
    db.prepare('INSERT INTO notifications (target,text) VALUES (?,?)').run('Team',
      `Order ${o.order_number} bodlanor onurodh eseche (already ${o.status}) — team check koro. Onurodh: ${JSON.stringify(req.body)}`);
    return res.json({ ...o, agentEditBlocked: true, message: 'Order-ta approve hoye geche — agent nije bodlate parbe na. Onurodh-ta likhe rakha holo, team-ke janano hoyeche.' });
  }
  const fields = ['status', 'address', 'phone', 'note', 'courier', 'tracking_link', 'quantity', 'customer_name', 'flagged', 'exported', 'custom_status', 'is_test'];
  const sets = [], vals = [];
  fields.forEach(f => { if (req.body && req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push((f === 'flagged' || f === 'exported' || f === 'is_test') ? (req.body[f] ? 1 : 0) : req.body[f]); } });
  if (sets.length) db.prepare(`UPDATE orders SET ${sets.join(',')} WHERE id=?`).run(...vals, req.params.id);
  // quantity bodle notun bill (recalc)
  if (req.body && req.body.quantity !== undefined) {
    const calc = calcTotal(o.product_id, req.body.quantity, o.coupon_code, o.address);
    if (calc) db.prepare('UPDATE orders SET total=? WHERE id=?').run(calc.total, req.params.id);
  }
  res.json(db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id));
});
// Export kora order-gulo "Exported" hisebe chinnito hoy
app.post('/api/orders/mark-exported', (req, res) => {
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids.map(Number).filter(Number.isFinite) : [];
  ids.forEach(id => db.prepare('UPDATE orders SET exported=1 WHERE id=?').run(id));
  res.json({ ok: true, count: ids.length });
});
// ---------- reviews (page reviews — "Rate us" modal theke) ----------
// Rating ekta PAGE review: store + public page-e (landing / product page) dekhano hoy.
app.get('/api/reviews', (req, res) => {
  const rows = db.prepare(`SELECT r.*, c.name AS reviewer, o.order_number, p.name AS product_name
    FROM reviews r LEFT JOIN customers c ON c.id=r.customer_id
    LEFT JOIN orders o ON o.id=r.order_id LEFT JOIN products p ON p.id=o.product_id
    ORDER BY r.id DESC`).all();
  res.json(rows);
});
app.post('/api/reviews', (req, res) => {
  const { order_id, stars, text = '' } = req.body || {};
  const s = Number(stars);
  if (!order_id || !(s >= 1 && s <= 5)) return res.status(400).json({ error: 'Order ar 1–5 star dite hobe.' });
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(order_id);
  if (!o) return res.status(404).json({ error: 'Order pawa jay ni.' });
  const r = db.prepare('INSERT INTO reviews (order_id,customer_id,stars,text,is_page_review) VALUES (?,?,?,?,1)')
    .run(order_id, o.customer_id, s, String(text).slice(0, 400));
  res.json(db.prepare('SELECT * FROM reviews WHERE id=?').get(Number(r.lastInsertRowid)));
});
// ---------- offers (Products > Offers: special offers) ----------
app.get('/api/offers', (req, res) => res.json(db.prepare('SELECT * FROM offers ORDER BY id DESC').all()));
app.post('/api/offers', (req, res) => {
  const { code, label = '', starts_on = '', ends_on = '', line = '' } = req.body || {};
  if (!code) return res.status(400).json({ error: 'Product code dite hobe.' });
  const r = db.prepare('INSERT INTO offers (code,label,starts_on,ends_on,line) VALUES (?,?,?,?,?)').run(code, label, starts_on, ends_on, line);
  res.json(db.prepare('SELECT * FROM offers WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.delete('/api/offers/:id', (req, res) => {
  db.prepare('DELETE FROM offers WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});
// ---------- product page events (Products > Numbers: views / Buy Now / orders) ----------
app.post('/api/products/:id/track', (req, res) => {
  const ev = (req.body && req.body.event) || 'view';
  if (!['view', 'buy', 'order'].includes(ev)) return res.status(400).json({ error: 'Event thik noy.' });
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Product pawa jay ni.' });
  db.prepare('INSERT INTO product_events (product_id,event) VALUES (?,?)').run(req.params.id, ev);
  res.json({ ok: true });
});
app.get('/api/product-events', (req, res) => {
  const days = Number(req.query.days) || 30;
  const rows = db.prepare(`SELECT * FROM product_events WHERE created_at >= datetime('now','localtime', ?) ORDER BY id DESC`).all(`-${days} days`);
  res.json(rows);
});
// One-click courier dispatch (single + bulk via ?bulk=ids)
app.post('/api/orders/:id/dispatch', (req, res) => {
  const ids = req.params.id === 'bulk' && req.body && req.body.ids ? req.body.ids : [req.params.id];
  const results = [];
  for (const id of ids) {
    const o = db.prepare('SELECT * FROM orders WHERE id=?').get(id);
    if (!o) { results.push({ id, ok: false, error: 'Order pawa jay ni.' }); continue; }
    const missing = [];
    if (!o.address) missing.push('thikana');
    if (!o.phone) missing.push('phone');
    if (!o.product_id) missing.push('product');
    if (o.status !== 'Approved' && o.status !== 'Processing' && o.status !== 'Ready to Ship' && o.status !== 'Pending') {
      results.push({ id, ok: false, error: `Order-ta ${o.status} obosthay ache — dispatch kora jabe na.` }); continue;
    }
    if (missing.length) { results.push({ id, ok: false, error: 'Kichu bad ache: ' + missing.join(', '), missing }); continue; }
    const courier = o.courier || 'Steadfast';
    db.prepare("UPDATE orders SET status='In Transit', courier=?, tracking_link=? WHERE id=?")
      .run(courier, `https://track.example/${o.order_number}`, id);
    const conv = db.prepare('SELECT * FROM conversations WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(o.customer_id);
    if (conv) addMessage(conv.id, 'agent', 'text', `Apnar parcel pathano hoyeche! Tracking link: https://track.example/${o.order_number} — "Amar parcel koi?" likhle ami nije bole dibo.`);
    results.push({ id, ok: true, order_number: o.order_number, status: 'In Transit', tracking: `https://track.example/${o.order_number}` });
  }
  res.json({ results });
});
app.get('/api/orders/:id/track', (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  if (!o) return res.status(404).json({ error: 'Order pawa jay ni.' });
  res.json({ order_number: o.order_number, status: o.status, courier: o.courier || 'Steadfast',
    tracking_link: o.tracking_link || `https://track.example/${o.order_number}`,
    message: `Apnar parcel ekhon "${o.status}" obosthay ache.` });
});
app.post('/api/orders/:id/review', (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  if (!o) return res.status(404).json({ error: 'Order pawa jay ni.' });
  const kind = (req.body && req.body.kind) || 'rating';
  const conv = db.prepare('SELECT * FROM conversations WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(o.customer_id);
  const text = kind === 'review'
    ? 'Delivery hoye geche! Amader review link-e giye apnar review-ta din ⭐ — [bracket — review link]'
    : 'Order confirm hoyeche! 1 theke 5 star-e rating din ⭐ (ek tap-e).';
  if (conv) addMessage(conv.id, 'agent', 'text', text);
  res.json({ ok: true, kind, message: text });
});

// ---------- saved replies ----------
app.get('/api/saved-replies', (req, res) => res.json(db.prepare('SELECT * FROM saved_replies ORDER BY id').all()));
app.get('/api/saved-replies/stats', (req, res) => {
  res.json(db.prepare('SELECT id, trigger_text, use_count FROM saved_replies ORDER BY use_count DESC').all());
});
app.get('/api/saved-replies/suggest', (req, res) => {
  const q = req.query.q || '';
  res.json(ai.findSaveReplies(db, q));
});
app.post('/api/saved-replies', (req, res) => {
  const { trigger_text, reply_text, kind = 'text', auto_reply = 1, product_id = 0 } = req.body || {};
  if (!trigger_text || !reply_text) return res.status(400).json({ error: 'Trigger ar reply dite hobe.' });
  const r = db.prepare('INSERT INTO saved_replies (trigger_text,reply_text,kind,auto_reply,use_count,product_id) VALUES (?,?,?,?,0,?)')
    .run(trigger_text, reply_text, kind, auto_reply ? 1 : 0, product_id);
  res.json(db.prepare('SELECT * FROM saved_replies WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.patch('/api/saved-replies/:id', (req, res) => {
  const fields = ['trigger_text', 'reply_text', 'kind', 'auto_reply', 'product_id'];
  const sets = [], vals = [];
  fields.forEach(f => { if (req.body && req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push(req.body[f]); } });
  if (sets.length) db.prepare(`UPDATE saved_replies SET ${sets.join(',')} WHERE id=?`).run(...vals, req.params.id);
  res.json(db.prepare('SELECT * FROM saved_replies WHERE id=?').get(req.params.id));
});
app.delete('/api/saved-replies/:id', (req, res) => {
  db.prepare('DELETE FROM saved_replies WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

// ---------- coupons ----------
app.get('/api/coupons', (req, res) => res.json(db.prepare('SELECT * FROM coupons ORDER BY id').all()));
app.post('/api/coupons', (req, res) => {
  const { code, type, value = 0, expiry = '', min_order = 0, usage_limit = 0 } = req.body || {};
  if (!code || !type) return res.status(400).json({ error: 'Code ar type dite hobe (percent / taka / free_delivery).' });
  if (!['percent', 'taka', 'free_delivery'].includes(type)) return res.status(400).json({ error: 'Type hote hobe: percent, taka, ba free_delivery.' });
  const r = db.prepare('INSERT INTO coupons (code,type,value,expiry,min_order,usage_limit,used_count) VALUES (?,?,?,?,?,?,0)')
    .run(code.toUpperCase(), type, Number(value), expiry, Number(min_order), Number(usage_limit));
  res.json(db.prepare('SELECT * FROM coupons WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.post('/api/coupons/apply', (req, res) => {
  const { code, total = 0 } = req.body || {};
  const c = db.prepare('SELECT * FROM coupons WHERE code=?').get((code || '').toUpperCase());
  if (!c) return res.json({ ok: false, message: 'Coupon code-ta thik na.' });
  if (c.expiry && c.expiry < new Date().toISOString().slice(0, 10)) return res.json({ ok: false, message: 'Coupon-er meyad sesh.' });
  if (Number(total) < (c.min_order || 0)) return res.json({ ok: false, message: `Minimum order ৳${c.min_order} hote hobe.` });
  if (c.usage_limit > 0 && c.used_count >= c.usage_limit) return res.json({ ok: false, message: 'Coupon-er use limit sesh.' });
  let discount = 0, freeDelivery = false;
  if (c.type === 'percent') discount = Math.round(Number(total) * c.value / 100);
  else if (c.type === 'taka') discount = c.value;
  else if (c.type === 'free_delivery') freeDelivery = true;
  res.json({ ok: true, code: c.code, type: c.type, discount, freeDelivery, newTotal: Number(total) - discount });
});

// ---------- leads / follow-ups ----------
app.get('/api/leads', (req, res) => {
  res.json(db.prepare(`SELECT l.*, c.name AS customer_name, c.phone FROM leads l LEFT JOIN customers c ON c.id=l.customer_id ORDER BY l.id DESC`).all());
});
app.post('/api/leads', (req, res) => {
  const { customer_id, name, phone, want, followup_date, status = 'new' } = req.body || {};
  if (!want) return res.status(400).json({ error: 'Ki chay — dite hobe.' });
  let cid = customer_id || null;
  if (!cid && phone) {
    const existing = db.prepare('SELECT * FROM customers WHERE phone=?').get(phone);
    if (existing) cid = existing.id;
    else if (name) {
      const r = db.prepare('INSERT INTO customers (name,phone,channel,first_seen) VALUES (?,?,?,?)')
        .run(name, phone, 'Messenger', nowLocal());
      cid = Number(r.lastInsertRowid);
    }
  }
  if (!cid && !name) return res.status(400).json({ error: 'Customer-er naam ba phone dite hobe.' });
  const r = db.prepare('INSERT INTO leads (customer_id,want,followup_date,status) VALUES (?,?,?,?)').run(cid, want, followup_date || '', status);
  res.json(db.prepare('SELECT * FROM leads WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.patch('/api/leads/:id', (req, res) => {
  const fields = ['want', 'followup_date', 'status', 'lost_reason'];
  const sets = [], vals = [];
  fields.forEach(f => { if (req.body && req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push(req.body[f]); } });
  if (sets.length) db.prepare(`UPDATE leads SET ${sets.join(',')} WHERE id=?`).run(...vals, req.params.id);
  res.json(db.prepare('SELECT * FROM leads WHERE id=?').get(req.params.id));
});
app.post('/api/leads/:id/followup', (req, res) => {
  const { message } = req.body || {};
  const lead = db.prepare('SELECT * FROM leads WHERE id=?').get(req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead pawa jay ni.' });
  const r = db.prepare('INSERT INTO followups (lead_id,message,due_at,sent) VALUES (?,?,?,0)').run(lead.id, message || 'Follow-up', nowLocal());
  res.json(db.prepare('SELECT * FROM followups WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.get('/api/followups', (req, res) => res.json(ai.dueFollowups(db)));
app.post('/api/followups/:id/send', (req, res) => {
  const f = db.prepare('SELECT * FROM followups WHERE id=?').get(req.params.id);
  if (!f) return res.status(404).json({ error: 'Follow-up pawa jay ni.' });
  if (f.sent) return res.json({ ...f, message: 'Ei follow-up-ta agei pathano hoyeche — ekbar-i pathano hoy.' });
  const lead = db.prepare('SELECT * FROM leads WHERE id=?').get(f.lead_id);
  const conv = lead ? db.prepare('SELECT * FROM conversations WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(lead.customer_id) : null;
  if (conv) addMessage(conv.id, 'agent', 'text', f.message);
  db.prepare('UPDATE followups SET sent=1 WHERE id=?').run(f.id);
  res.json({ ...f, sent: 1, message: 'Follow-up pathano hoyeche — bhodro vabe, ekbar-i.' });
});

// ---------- tickets ----------
app.get('/api/tickets', (req, res) => {
  const rows = db.prepare(`SELECT t.*, c.name AS customer_name, c.phone,
    CAST(julianday('now','localtime') - julianday(t.created_at) AS INTEGER) AS days_open
    FROM tickets t LEFT JOIN customers c ON c.id=t.customer_id ORDER BY t.id DESC`).all();
  res.json(rows);
});
app.post('/api/tickets', (req, res) => {
  const { customer_id, owner = 'Team', reason } = req.body || {};
  if (!reason) return res.status(400).json({ error: 'Karon likhte hobe.' });
  const r = db.prepare("INSERT INTO tickets (customer_id,owner,reason,state,created_at) VALUES (?,?,?,'open',?)")
    .run(customer_id || null, owner, reason, nowLocal());
  logActivity('Team', 'Dashboard', 'Ticket opened', reason);
  res.json(db.prepare('SELECT * FROM tickets WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.patch('/api/tickets/:id', (req, res) => {
  const fields = ['owner', 'reason', 'state'];
  const sets = [], vals = [];
  fields.forEach(f => { if (req.body && req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push(req.body[f]); } });
  if (sets.length) db.prepare(`UPDATE tickets SET ${sets.join(',')} WHERE id=?`).run(...vals, req.params.id);
  res.json(db.prepare('SELECT * FROM tickets WHERE id=?').get(req.params.id));
});

// ---------- team ----------
app.get('/api/team', (req, res) => res.json(db.prepare('SELECT id,name,email,role,assignment,created_at FROM users ORDER BY id').all()));
app.post('/api/team', (req, res) => {
  const { name, email, password = 'demo1234', role = 'moderator' } = req.body || {};
  if (!name || !email) return res.status(400).json({ error: 'Naam ar email dite hobe.' });
  const r = db.prepare('INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)').run(name, email, password, role);
  res.json(db.prepare('SELECT id,name,email,role,assignment FROM users WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.patch('/api/team/:id', (req, res) => {
  const fields = ['assignment', 'role'];
  const sets = [], vals = [];
  fields.forEach(f => { if (req.body && req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push(req.body[f]); } });
  if (sets.length) db.prepare(`UPDATE users SET ${sets.join(',')} WHERE id=?`).run(...vals, req.params.id);
  res.json(db.prepare('SELECT id,name,email,role,assignment FROM users WHERE id=?').get(req.params.id));
});

// ---------- bookings ----------
app.get('/api/bookings', (req, res) => {
  res.json(db.prepare(`SELECT b.*, c.name AS customer_name, c.phone FROM bookings b LEFT JOIN customers c ON c.id=b.customer_id ORDER BY b.id DESC`).all());
});
app.post('/api/bookings', (req, res) => {
  const { customer_id, name, phone, item, when_text, status = 'booked', price = 0, time_words = '', note = '' } = req.body || {};
  if (!item) return res.status(400).json({ error: 'Ki booking — dite hobe.' });
  let cid = customer_id || null;
  // Naam + mobile dile customer khuje na pele notun customer banano hoy
  if (!cid && phone) {
    const existing = db.prepare('SELECT * FROM customers WHERE phone=?').get(phone);
    if (existing) cid = existing.id;
    else if (name) {
      const r = db.prepare('INSERT INTO customers (name,phone,channel,first_seen) VALUES (?,?,?,?)')
        .run(name, phone, 'Messenger', nowLocal());
      cid = Number(r.lastInsertRowid);
    }
  }
  if (!cid && !name) return res.status(400).json({ error: 'Customer-er naam ba phone dite hobe.' });
  const r = db.prepare('INSERT INTO bookings (customer_id,customer_name,phone,item,when_text,status,price,time_words,note) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(cid, name || '', phone || '', item, when_text || '', status, Number(price) || 0, time_words, note);
  logActivity('Owner', 'Dashboard', 'Booking created', `${name || ''} — ${item}`);
  res.json(db.prepare('SELECT * FROM bookings WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.patch('/api/bookings/:id', (req, res) => {
  const fields = ['item', 'when_text', 'status'];
  const sets = [], vals = [];
  fields.forEach(f => { if (req.body && req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push(req.body[f]); } });
  if (sets.length) db.prepare(`UPDATE bookings SET ${sets.join(',')} WHERE id=?`).run(...vals, req.params.id);
  res.json(db.prepare('SELECT * FROM bookings WHERE id=?').get(req.params.id));
});

// ---------- AI agent: rules, training, assistant ----------
app.get('/api/ai/rules', (req, res) => res.json(db.prepare('SELECT * FROM ai_rules ORDER BY id DESC').all()));
app.post('/api/ai/rules', (req, res) => {
  const { rule_text } = req.body || {};
  if (!rule_text) return res.status(400).json({ error: 'Niyom-ta likhte hobe (nijer bhashay).' });
  const r = db.prepare('INSERT INTO ai_rules (rule_text,written_by,test_result,live,version) VALUES (?,?,?,0,1)').run(rule_text, 'owner', '');
  res.json(db.prepare('SELECT * FROM ai_rules WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.post('/api/ai/rules/:id/test', (req, res) => {
  const rule = db.prepare('SELECT * FROM ai_rules WHERE id=?').get(req.params.id);
  if (!rule) return res.status(404).json({ error: 'Rule pawa jay ni.' });
  // Agent nije test kore + customer-er phone-e kemon dekhabe (preview)
  const preview = `Customer-er phone-e preview: "${rule.rule_text}" — ei niyom onujayi uttor jabe.`;
  db.prepare('UPDATE ai_rules SET test_result=? WHERE id=?').run('Test pass — ' + preview, rule.id);
  res.json({ ...db.prepare('SELECT * FROM ai_rules WHERE id=?').get(rule.id), preview });
});
app.post('/api/ai/rules/:id/activate', (req, res) => {
  const rule = db.prepare('SELECT * FROM ai_rules WHERE id=?').get(req.params.id);
  if (!rule) return res.status(404).json({ error: 'Rule pawa jay ni.' });
  if (!rule.test_result) return res.status(400).json({ error: 'Age test korte hobe — test chara live kora jabe na.' });
  db.prepare('UPDATE ai_rules SET live=1 WHERE id=?').run(rule.id);
  res.json({ ...rule, live: 1, message: 'Tumi ha bolecho — rule-ta ekhon live.' });
});
app.post('/api/ai/rules/:id/rollback', (req, res) => {
  const rule = db.prepare('SELECT * FROM ai_rules WHERE id=?').get(req.params.id);
  if (!rule) return res.status(404).json({ error: 'Rule pawa jay ni.' });
  db.prepare('UPDATE ai_rules SET live=0, version=version+1, test_result=? WHERE id=?')
    .run('Rollback kora hoyeche — ager obosthay fera hoyeche.', rule.id);
  res.json({ ...db.prepare('SELECT * FROM ai_rules WHERE id=?').get(rule.id), message: 'Ek click-e ager obosthay fera hoyeche.' });
});
app.get('/api/ai/training', (req, res) => res.json(db.prepare('SELECT * FROM ai_training ORDER BY id DESC').all()));
app.post('/api/ai/training', (req, res) => {
  const { wrong_reply = '', reason = '', correct_reply, feedback = 'down' } = req.body || {};
  if (!correct_reply) return res.status(400).json({ error: 'Thik uttor-ta dite hobe.' });
  const r = db.prepare('INSERT INTO ai_training (wrong_reply,reason,correct_reply,feedback) VALUES (?,?,?,?)')
    .run(wrong_reply, reason, correct_reply, feedback);
  // Vul-er jayga thik holo — matching Save Reply thakle update koro
  if (feedback === 'down' && wrong_reply) {
    const rows = db.prepare('SELECT * FROM saved_replies WHERE reply_text=?').all(wrong_reply);
    rows.forEach(sr => db.prepare('UPDATE saved_replies SET reply_text=? WHERE id=?').run(correct_reply, sr.id));
  }
  res.json(db.prepare('SELECT * FROM ai_training WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.get('/api/ai/assistant/summary', (req, res) => {
  const id = req.query.conversation;
  if (!id) return res.status(400).json({ error: 'Conversation id dite hobe.' });
  res.json(ai.summarizeChat(db, Number(id)));
});
app.post('/api/ai/assistant/ask', (req, res) => {
  const { conversationId, question } = req.body || {};
  if (!conversationId || !question) return res.status(400).json({ error: 'Conversation ar proshno dite hobe.' });
  const msgs = db.prepare('SELECT * FROM messages WHERE conversation_id=? ORDER BY id').all(conversationId);
  const qWords = ai.normalize(question).split(' ').filter(w => w.length > 2);
  const hit = msgs.find(m => qWords.some(w => ai.normalize(m.text).includes(w)));
  res.json({ answer: hit ? `Chat-e pawa geche: "${hit.text}"` : 'Chat-e ei bisoye kichu pawa jay ni — "jene janacchi" bolte hobe, team-ke janano hoyeche.',
    source: hit ? 'chat-history' : 'not-found' });
});
app.post('/api/ai/assistant/draft', (req, res) => {
  const { conversationId } = req.body || {};
  const c = db.prepare('SELECT * FROM conversations WHERE id=?').get(conversationId);
  if (!c) return res.status(404).json({ error: 'Chat pawa jay ni.' });
  const last = db.prepare("SELECT * FROM messages WHERE conversation_id=? AND sender='customer' ORDER BY id DESC LIMIT 1").get(conversationId);
  if (!last) return res.json({ draft: 'Ekono customer-er kono message nei.', note: 'Agent nije theke kichu pathay na — tumi pore, bodle, nije pathabe.' });
  const result = ai.agentReply(db, c, last.text);
  res.json({ draft: result.reply || '(agent ekhon uttor dibe na — practice mode / AI off / human takeover)', source: result.source,
    note: 'Agent nije theke kichu pathay na — tumi pore, dorkar hole bodle, nije pathabe.' });
});

// ---------- broadcasts / comments / voice order ----------
app.post('/api/broadcasts', (req, res) => {
  const { offer = '12-ghontar free delivery', hours = 12 } = req.body || {};
  // Goto 24 ghontay jara message koreche
  const convs = db.prepare("SELECT * FROM conversations WHERE updated_at >= datetime('now','localtime','-24 hours')").all();
  const text = `🎁 Offer! ${offer} — ${hours} ghontar jonno! Utter dile agent nijei bujhbe offer-ta tomar jonno kina.`;
  convs.forEach(cv => addMessage(cv.id, 'agent', 'text', text));
  const r = db.prepare('INSERT INTO broadcasts (offer,audience,hours,sent_count) VALUES (?,?,?,?)')
    .run(offer, 'last-24h messengers', hours, convs.length);
  res.json({ ...db.prepare('SELECT * FROM broadcasts WHERE id=?').get(Number(r.lastInsertRowid)),
    message: `${convs.length} jon-ke offer pathano hoyeche. Tara uttor dile agent nijei bojhe offer-ta kar jonno, kotokkhon-er jonno.` });
});
app.get('/api/broadcasts', (req, res) => res.json(db.prepare('SELECT * FROM broadcasts ORDER BY id DESC').all()));
app.post('/api/comments/simulate', (req, res) => {
  const { commenter = 'Customer', text = '' } = req.body || {};
  const prods = ai.findProducts(db, text);
  const reply = `${commenter}, dhonnobad! ${prods.length ? prods[0].name + ' — ৳' + prods[0].price + '. Inbox-e product-gulo pathiye dicchi, dekhun.' : 'Daam-ta inbox-e pathiye dicchi — ektu check korun.'}`;
  db.prepare('INSERT INTO notifications (target,text) VALUES (?,?)').run('Owner',
    `Comment-e uttor deoa hoyeche (${commenter}) — naam dhore, carousel soho inbox-e pathano hoyeche.`);
  res.json({ reply, byName: true, carousel: prods.length ? prods.slice(0, 3) : db.prepare('SELECT * FROM products LIMIT 3').all(),
    remindLater: 'Keu sara na dile pore oi comment-ei arekbar mone korano hobe.' });
});
// Voice note theke order (demo text transcript hisebe)
app.post('/api/voice-order', (req, res) => {
  const { transcript = '' } = req.body || {};
  if (!transcript) return res.status(400).json({ error: 'Voice transcript dite hobe (demo text hisebe).' });
  const parsed = ai.parseVoiceOrder(transcript);
  const prods = ai.findProducts(db, transcript);
  if (!parsed.phone || !prods.length) {
    return res.json({ parsed, product: prods[0] || null, needsConfirmation: true,
      message: 'Voice note theke kichu tottho pelam na — naam, phone, thikana ar product-ta abar bolun.' });
  }
  const calc = calcTotal(prods[0].id, 1, '', parsed.address || 'Dhaka');
  const num = nextOrderNumber();
  const cust = db.prepare('SELECT * FROM customers WHERE phone=?').get(parsed.phone);
  const r = db.prepare(`INSERT INTO orders (order_number,customer_id,product_id,quantity,total,customer_name,phone,address,status,note,coupon_code,discount,delivery_charge,created_at)
    VALUES (?,?,?,1,?,?,?,?,'Pending','Voice note theke order','',0,?,?)`)
    .run(num, cust ? cust.id : null, prods[0].id, calc.total, parsed.name || 'Customer', parsed.phone, parsed.address || 'Dhaka', calc.delivery, nowLocal());
  res.json({ parsed, product: prods[0], order: db.prepare('SELECT * FROM orders WHERE id=?').get(Number(r.lastInsertRowid)),
    message: `Voice note theke order neoa hoyeche — ${prods[0].name} ৳${calc.total}. Customer-ke ar likhte hoy ni.` });
});

// ---------- notifications / settings ----------
app.get('/api/notifications', (req, res) => res.json(db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 50').all()));
app.post('/api/notifications/:id/read', (req, res) => {
  db.prepare('UPDATE notifications SET read=1 WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});
app.get('/api/settings', (req, res) => {
  res.json(Object.fromEntries(db.prepare('SELECT key,value FROM settings').all().map(r => [r.key, r.value])));
});
app.patch('/api/settings', (req, res) => {
  Object.entries(req.body || {}).forEach(([k, v]) => {
    db.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, String(v));
  });
  res.json(Object.fromEntries(db.prepare('SELECT key,value FROM settings').all().map(r => [r.key, r.value])));
});

// ---------- comments (post-er comment — reply / hide / block) ----------
app.get('/api/comments', (req, res) => res.json(db.prepare('SELECT * FROM comments ORDER BY id DESC').all()));
app.post('/api/comments', (req, res) => {
  const { post = '', commenter = 'Customer', text = '' } = req.body || {};
  if (!text) return res.status(400).json({ error: 'Comment-ta likhte hobe.' });
  const r = db.prepare('INSERT INTO comments (post,commenter,text,status) VALUES (?,?,?,?)').run(post, commenter, text, 'new');
  res.json(db.prepare('SELECT * FROM comments WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.patch('/api/comments/:id', (req, res) => {
  const c = db.prepare('SELECT * FROM comments WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Comment pawa jay ni.' });
  const fields = ['status', 'text'];
  const sets = [], vals = [];
  fields.forEach(f => { if (req.body && req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push(req.body[f]); } });
  if (sets.length) db.prepare(`UPDATE comments SET ${sets.join(',')} WHERE id=?`).run(...vals, req.params.id);
  res.json(db.prepare('SELECT * FROM comments WHERE id=?').get(req.params.id));
});

// ---------- announcements ----------
app.get('/api/announcements', (req, res) => res.json(db.prepare('SELECT * FROM announcements ORDER BY id DESC').all()));
app.post('/api/announcements', (req, res) => {
  const { title, body = '', kind = 'announcement', status = 'draft' } = req.body || {};
  if (!title) return res.status(400).json({ error: 'Title dite hobe.' });
  const r = db.prepare('INSERT INTO announcements (title,body,kind,status) VALUES (?,?,?,?)').run(title, body, kind, status);
  res.json(db.prepare('SELECT * FROM announcements WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.patch('/api/announcements/:id', (req, res) => {
  const a = db.prepare('SELECT * FROM announcements WHERE id=?').get(req.params.id);
  if (!a) return res.status(404).json({ error: 'Announcement pawa jay ni.' });
  const fields = ['title', 'body', 'kind', 'status'];
  const sets = [], vals = [];
  fields.forEach(f => { if (req.body && req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push(req.body[f]); } });
  if (sets.length) db.prepare(`UPDATE announcements SET ${sets.join(',')} WHERE id=?`).run(...vals, req.params.id);
  res.json(db.prepare('SELECT * FROM announcements WHERE id=?').get(req.params.id));
});

// ---------- knowledge (AI jekhan theke uttor ney) ----------
app.get('/api/knowledge', (req, res) => res.json(db.prepare('SELECT * FROM knowledge ORDER BY id DESC').all()));
app.post('/api/knowledge', (req, res) => {
  const { title, body = '' } = req.body || {};
  if (!title) return res.status(400).json({ error: 'Title dite hobe.' });
  const r = db.prepare('INSERT INTO knowledge (title,body) VALUES (?,?)').run(title, body);
  res.json(db.prepare('SELECT * FROM knowledge WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.delete('/api/knowledge/:id', (req, res) => {
  db.prepare('DELETE FROM knowledge WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});
// Test question — AI knowledge theke uttor khuje; na pele "jene janacchi" + team notify
app.post('/api/knowledge/ask', (req, res) => {
  const { question = '' } = req.body || {};
  if (!question) return res.status(400).json({ error: 'Proshno likhte hobe.' });
  const words = ai.normalize(question).split(' ').filter(w => w.length > 2);
  const entries = db.prepare('SELECT * FROM knowledge').all();
  const hit = entries.find(k => words.some(w => ai.normalize(k.title + ' ' + k.body).includes(w)));
  if (hit) return res.json({ answer: hit.body, source: hit.title });
  db.prepare(`INSERT INTO notifications (target,text,kind,reason,quote,ai_action) VALUES (?,?,?,?,?,?)`).run('Team',
    `Knowledge-e uttor pelam na — proshno: "${question}". Team-ke janano holo.`,
    'handover', `“${question}” — ei proshno-r uttor jana nei`, question,
    'Confirm the answer with the team and reply in this chat');
  res.json({ answer: 'Jene janacchi — ei proshno-r uttor knowledge-e nei, team-ke janano hoyeche.', source: 'not-found' });
});

// ---------- activity log ----------
app.get('/api/activity', (req, res) => {
  const { source, actor } = req.query;
  let rows = db.prepare('SELECT * FROM activity ORDER BY id DESC LIMIT 200').all();
  if (source) rows = rows.filter(r => r.source === source);
  if (actor) rows = rows.filter(r => r.actor === actor);
  res.json(rows);
});
function logActivity(actor, source, action, detail) {
  try { db.prepare('INSERT INTO activity (actor,source,action,detail) VALUES (?,?,?,?)').run(actor, source, action, detail); } catch (e) { /* log fail hole app thambe na */ }
}

// ---------- feedback ----------
app.get('/api/feedback', (req, res) => res.json(db.prepare('SELECT * FROM feedback ORDER BY id DESC').all()));
app.post('/api/feedback', (req, res) => {
  const { type = 'feature', text = '', screenshots = '' } = req.body || {};
  if (!text) return res.status(400).json({ error: 'Motamot-ta likhte hobe.' });
  const r = db.prepare('INSERT INTO feedback (type,text,screenshots) VALUES (?,?,?)').run(type, text, screenshots);
  res.json(db.prepare('SELECT * FROM feedback WHERE id=?').get(Number(r.lastInsertRowid)));
});

// ---------- help questions (dashboard Help-er "notun proshno") ----------
app.get('/api/help-questions', (req, res) => res.json(db.prepare('SELECT * FROM help_questions ORDER BY id DESC').all()));
app.post('/api/help-questions', (req, res) => {
  const { topic = 'অন্য কিছু', text = '' } = req.body || {};
  if (!text) return res.status(400).json({ error: 'Proshno-ta likhte hobe.' });
  const r = db.prepare("INSERT INTO help_questions (topic,text,status) VALUES (?,?,'open')").run(topic, text);
  res.json(db.prepare('SELECT * FROM help_questions WHERE id=?').get(Number(r.lastInsertRowid)));
});

// ---------- call desk list ----------
app.get('/api/call-list', (req, res) => res.json(db.prepare('SELECT * FROM call_list ORDER BY id').all()));
app.post('/api/call-list', (req, res) => {
  const { customer_name, masked_phone, note = '', time_text = '' } = req.body || {};
  if (!customer_name || !masked_phone) return res.status(400).json({ error: 'Naam ar phone dite hobe.' });
  const r = db.prepare('INSERT INTO call_list (customer_name,masked_phone,status,duration,time_text,note) VALUES (?,?,?,?,?,?)')
    .run(customer_name, masked_phone, 'pending', '—', time_text, note);
  res.json(db.prepare('SELECT * FROM call_list WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.patch('/api/call-list/:id', (req, res) => {
  const c = db.prepare('SELECT * FROM call_list WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Call pawa jay ni.' });
  const fields = ['status', 'duration', 'note'];
  const sets = [], vals = [];
  fields.forEach(f => { if (req.body && req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push(req.body[f]); } });
  if (sets.length) db.prepare(`UPDATE call_list SET ${sets.join(',')} WHERE id=?`).run(...vals, req.params.id);
  res.json(db.prepare('SELECT * FROM call_list WHERE id=?').get(req.params.id));
});

// ---------- notifications: create ----------
app.post('/api/notifications', (req, res) => {
  const { target = 'Owner', text = '', title = '', body = '' } = req.body || {};
  const finalText = text || (title ? (body ? title + ' — ' + body : title) : '');
  if (!finalText) return res.status(400).json({ error: 'Notification-er lekha dite hobe.' });
  const cols = ['target', 'text'];
  const vals = [target, finalText];
  for (const f of ['kind', 'customer_name', 'reason', 'quote', 'ai_action', 'conversation_id']) {
    if (req.body && req.body[f] !== undefined) { cols.push(f); vals.push(req.body[f]); }
  }
  const r = db.prepare(`INSERT INTO notifications (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...vals);
  res.json(db.prepare('SELECT * FROM notifications WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.post('/api/notifications/read-all', (req, res) => {
  db.prepare('UPDATE notifications SET read=1').run();
  res.json({ ok: true });
});

// ---------- analytics (7 din-er bar chart-er jonno) ----------
app.get('/api/analytics', (req, res) => {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' });
    const convs = db.prepare("SELECT COUNT(*) c FROM conversations WHERE date(updated_at)=?").get(key).c;
    const msgs = db.prepare("SELECT COUNT(*) c FROM messages WHERE date(created_at)=?").get(key).c;
    const aiMsgs = db.prepare("SELECT COUNT(*) c FROM messages WHERE date(created_at)=? AND sender='agent'").get(key).c;
    days.push({ date: key, label, conversations: convs, messages: msgs, ai: aiMsgs });
  }
  const totalMsgs = db.prepare("SELECT COUNT(*) c FROM messages").get().c;
  const aiMsgs = db.prepare("SELECT COUNT(*) c FROM messages WHERE sender='agent'").get().c;
  res.json({ days, totals: { conversations: db.prepare('SELECT COUNT(*) c FROM conversations').get().c,
    messages: totalMsgs, aiMessages: aiMsgs,
    handledByAi: totalMsgs ? Math.round(aiMsgs / totalMsgs * 100) : 0 } });
});

// ---------- public order-status page (live order page link) ----------
app.get('/order/:number', (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE order_number=?').get(req.params.number);
  if (!o) return res.status(404).send('Order pawa jay ni.');
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(o.product_id);
  const bill = billPayload(o, p);
  const shop = bill.shop;
  const step = (done, label) => `<div style="flex:1;text-align:center"><div style="height:6px;border-radius:3px;background:${done ? '#C3F53C' : '#E4E2D8'}"></div><div style="font-size:11px;margin-top:6px;color:${done ? '#17181A' : '#9AA0A6'};font-weight:${done ? 700 : 400}">${label}</div></div>`;
  res.send(`<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Order ${escHtml(o.order_number)} — ${escHtml(shop)}</title><style>
  body{font-family:'Hind Siliguri',system-ui,sans-serif;background:#F3F1EA;color:#17181A;margin:0;padding:24px 16px}
  .card{max-width:520px;margin:0 auto;background:#fff;border:1px solid #E4E2D8;border-radius:16px;overflow:hidden}
  .head{background:#0B0C0A;color:#fff;padding:18px 20px;display:flex;justify-content:space-between;align-items:center}
  .head .shop{font-weight:800;font-size:17px}.head .shop small{display:block;color:#9AA0A6;font-weight:400;font-size:12px}
  .head .ord{text-align:right}.head .ord small{display:block;color:#9AA0A6;font-size:11px;letter-spacing:1px}.head .ord b{color:#C3F53C;font-size:20px}
  .body{padding:20px}
  .status-label{font-size:15px;font-weight:700;margin:0 0 4px}.status-sub{color:#6B7280;font-size:13px;margin:0 0 14px}
  .steps{display:flex;gap:6px}
  .placed{display:flex;justify-content:space-between;color:#6B7280;font-size:13px;margin:14px 0}
  .sec{font-size:12px;letter-spacing:1px;color:#6B7280;font-weight:700;margin:16px 0 6px}
  .item{display:flex;gap:12px;align-items:center}.item .ph{font-size:40px;background:#F7F5EF;border-radius:10px;width:64px;height:64px;display:flex;align-items:center;justify-content:center}
  .item .nm{font-weight:700}.item .cd{color:#6B7280;font-size:13px}.item .pr{margin-left:auto;font-weight:800;white-space:nowrap}
  .row{display:flex;justify-content:space-between;padding:5px 0;font-size:14px}
  .free{color:#15803D;font-weight:700}
  .totalbox{background:#F0F9D8;border-radius:12px;padding:14px 16px;margin-top:12px;display:flex;justify-content:space-between;align-items:center}
  .totalbox b{font-size:20px}.totalbox small{display:block;color:#6B7280;font-size:12px}
  .dotted{border-top:1px dashed #D8D5C8;margin:18px 0 14px}
  .thanks{text-align:center;font-weight:800}.thanks p{margin:4px 0}.thanks .q{color:#6B7280;font-weight:400;font-size:13px}.thanks .pw{color:#9AA0A6;font-size:12px}
  .btn{display:block;text-align:center;background:#C3F53C;color:#0B0C0A;font-weight:800;padding:12px;border-radius:10px;text-decoration:none;margin-top:18px}
  .pill{display:inline-block;background:#F0F9D8;color:#3F6212;padding:2px 10px;border-radius:12px;font-size:12px;font-weight:700}
  </style></head><body><div class="card">
  <div class="head"><div class="shop">${escHtml(shop)}<small>Official shop page</small></div>
  <div class="ord"><small>ORDER</small><b>#${escHtml(o.order_number.replace(/^IB-/, ''))}</b></div></div>
  <div class="body">
  <p class="status-label">${bill.customerStatus === 'Confirmed' ? 'Your order is confirmed.' : 'Order: ' + escHtml(bill.customerStatus)}</p>
  <p class="status-sub">${bill.customerStatus === 'Confirmed' ? 'The shop is getting it ready.' : 'Order-er bortoman obostha niche dekhun.'} <span class="pill">${escHtml(bill.customerStatus)}</span></p>
  <div class="steps">${step(bill.steps.confirmed, 'Confirmed')}${step(bill.steps.packed, 'Packed')}${step(bill.steps.onway, 'On the way')}${step(bill.steps.delivered, 'Delivered')}</div>
  <div class="placed"><span>Placed ${escHtml(bill.placed)}</span><span>${bill.itemCount} item</span></div>
  <div class="sec">DELIVER TO</div>
  <div>${escHtml(bill.deliverTo.name)}<br>${escHtml(bill.deliverTo.phone)}<br>${escHtml(bill.deliverTo.address)}</div>
  <div class="sec">ITEM</div>
  ${bill.items.map(it => `<div class="item"><div class="ph">${escHtml(it.photo)}</div><div><div class="nm">${escHtml(it.name)}</div><div class="cd">${it.qty} × ৳${it.price}${it.code ? ' · ' + escHtml(it.code) : ''}</div></div><div class="pr">৳${it.qty * it.price}</div></div>`).join('')}
  <div class="sec">BILL</div>
  <div class="row"><span>Subtotal</span><span>৳${bill.subtotal}</span></div>
  ${bill.discount ? `<div class="row"><span>Discount</span><span>− ৳${bill.discount}</span></div>` : ''}
  <div class="row"><span>Delivery</span><span class="${bill.deliveryFree ? 'free' : ''}">${bill.deliveryFree ? 'Free' : '৳' + bill.delivery}</span></div>
  <div class="totalbox"><div><b>Total</b><small>Cash on delivery</small></div><b>৳${bill.total}</b></div>
  ${o.tracking_link ? `<p style="font-size:13px">Tracking: <a href="${escHtml(o.tracking_link)}">${escHtml(o.tracking_link)}</a></p>` : ''}
  <a class="btn" href="/app">Ask the shop in chat</a>
  <div class="dotted"></div>
  <div class="thanks"><p>Thank you for shopping with ${escHtml(shop)}</p><p class="q">Questions? Just reply in this chat.</p><p class="pw">◆ Powered by ${escHtml(config.brandName)}</p></div>
  </div></div></body></html>`);
});

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'landing.html')));
app.get('/app', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html')));
app.get('/signup', (req, res) => res.sendFile(path.join(__dirname, 'public', 'signup.html')));
// Info pages (one shell, content from site.js PAGES router)
['/about', '/help', '/careers', '/partners', '/partners/terms', '/privacy', '/security', '/terms', '/refund-policy', '/data-deletion', '/partner']
  .forEach(p => app.get(p, (req, res) => res.sendFile(path.join(__dirname, 'public', 'pages.html'))));

app.listen(PORT, () => console.log(`InboxBondhu cholche: http://localhost:${PORT}`));

// ---------- compatibility endpoints (frontend app.js calls these) ----------
// Team assignment column (older DBs may not have it)
try { db.exec("ALTER TABLE users ADD COLUMN assignment TEXT DEFAULT ''"); } catch (e) { /* already exists */ }

app.get('/api/me', (req, res) => res.json(req.user));

app.post('/api/conversations/:id/messages', (req, res) => {
  const { text, sender = 'customer', type = 'text' } = req.body || {};
  if (!text) return res.status(400).json({ error: 'Message khali.' });
  const c = db.prepare('SELECT * FROM conversations WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Chat pawa jay ni.' });
  const id = addMessage(c.id, sender, type, text);
  if (sender === 'customer') db.prepare('UPDATE conversations SET unread = unread + 1 WHERE id=?').run(c.id);
  const bk = ai.bkashCheck(text);
  res.json({ id, bkashWarning: bk.ok ? null : bk.warning });
});

// PATCH conversation ("." dot takeover via status Human/AI)
app.patch('/api/conversations/:id', (req, res) => {
  const c = db.prepare('SELECT * FROM conversations WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Chat pawa jay ni.' });
  if (req.body && req.body.status) {
    const to = req.body.status === 'Human' ? 'Human' : 'AI';
    db.prepare('UPDATE conversations SET status=? WHERE id=?').run(to, c.id);
    if (to === 'Human') addMessage(c.id, 'system', 'text', '"." — AI chup. Owner nije uttor dicche.');
    else addMessage(c.id, 'system', 'text', '"." — chat abar agent-er hate. Owner ja boleche, agent-er mone ache.');
    return res.json({ ...c, status: to });
  }
  if (req.body && req.body.unread !== undefined) {
    db.prepare('UPDATE conversations SET unread=? WHERE id=?').run(req.body.unread ? 1 : 0, c.id);
  }
  if (req.body && req.body.done !== undefined) {
    db.prepare('UPDATE conversations SET done=? WHERE id=?').run(req.body.done ? 1 : 0, c.id);
  }
  if (req.body && req.body.assignee !== undefined) {
    db.prepare('UPDATE conversations SET assignee=? WHERE id=?').run(String(req.body.assignee), c.id);
  }
  res.json(db.prepare('SELECT * FROM conversations WHERE id=?').get(req.params.id));
});
// Mark chat read (Inbox open korle unread clear hoy)
app.post('/api/conversations/:id/read', (req, res) => {
  const c = db.prepare('SELECT * FROM conversations WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Chat pawa jay ni.' });
  db.prepare('UPDATE conversations SET unread=0 WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

// Customers: get + patch (note / hidden team note / ai_off)
app.get('/api/customers/:id', (req, res) => {
  const c = db.prepare('SELECT * FROM customers WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Customer pawa jay ni.' });
  res.json(c);
});
app.patch('/api/customers/:id', (req, res) => {
  const c = db.prepare('SELECT * FROM customers WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Customer pawa jay ni.' });
  const fields = ['name', 'phone', 'gender', 'channel', 'note', 'hidden_note', 'ai_off', 'do_not_contact', 'labels'];
  const sets = [], vals = [];
  fields.forEach(f => { if (req.body && req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push(req.body[f]); } });
  if (sets.length) db.prepare(`UPDATE customers SET ${sets.join(',')} WHERE id=?`).run(...vals, req.params.id);
  res.json(db.prepare('SELECT * FROM customers WHERE id=?').get(req.params.id));
});

// Team member patch (assignment / role / name)
app.patch('/api/team/:id', (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.params.id);
  if (!u) return res.status(404).json({ error: 'Team member pawa jay ni.' });
  const fields = ['name', 'role', 'assignment'];
  const sets = [], vals = [];
  fields.forEach(f => { if (req.body && req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push(req.body[f]); } });
  if (sets.length) db.prepare(`UPDATE users SET ${sets.join(',')} WHERE id=?`).run(...vals, req.params.id);
  res.json(db.prepare('SELECT id,name,email,role,assignment FROM users WHERE id=?').get(req.params.id));
});

// AI rule patch (e.g. live toggle from UI)
app.patch('/api/ai/rules/:id', (req, res) => {
  const rule = db.prepare('SELECT * FROM ai_rules WHERE id=?').get(req.params.id);
  if (!rule) return res.status(404).json({ error: 'Rule pawa jay ni.' });
  const fields = ['rule_text', 'test_result', 'live'];
  const sets = [], vals = [];
  fields.forEach(f => { if (req.body && req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push(req.body[f]); } });
  if (sets.length) db.prepare(`UPDATE ai_rules SET ${sets.join(',')} WHERE id=?`).run(...vals, req.params.id);
  res.json(db.prepare('SELECT * FROM ai_rules WHERE id=?').get(req.params.id));
});

// Knowledge: PDF / link / chobi theke knowledge jog (agent sekhan theke shikhe)
app.post('/api/ai/knowledge', (req, res) => {
  const { text } = req.body || {};
  if (!text) return res.status(400).json({ error: 'Knowledge-ta likhte hobe (PDF link, website link ba note).' });
  const r = db.prepare('INSERT INTO ai_rules (rule_text,written_by,test_result,live,version) VALUES (?,?,?,0,1)')
    .run('Knowledge: ' + text, 'knowledge', 'Test pending — owner confirm korle live hobe');
  db.prepare('INSERT INTO notifications (target,text) VALUES (?,?)').run('Owner', 'Notun knowledge jog hoyeche — customer-er kache kichu jabe na confirm chara.');
  res.json({ ...db.prepare('SELECT * FROM ai_rules WHERE id=?').get(Number(r.lastInsertRowid)),
    message: 'Knowledge jog hoyeche. Customer-er kache kichu jabe na confirm chara.' });
});
app.get('/api/ai/knowledge', (req, res) => {
  res.json(db.prepare("SELECT * FROM ai_rules WHERE written_by='knowledge' ORDER BY id DESC").all());
});

// Review-request alias (frontend calls this name)
app.post('/api/orders/:id/review-request', (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  if (!o) return res.status(404).json({ error: 'Order pawa jay ni.' });
  const conv = db.prepare('SELECT * FROM conversations WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(o.customer_id);
  const text = 'Order confirm hoyeche! Kemon laglo — 1 theke 5 star-e rating din ⭐ (ek tap-e). Delivery-r 1 din por review link pathano hobe.';
  if (conv) addMessage(conv.id, 'agent', 'text', text);
  res.json({ ok: true, kind: 'rating', message: text });
});

// ---------- comments: reply (naam dhore uttor + inbox-e product) ----------
app.post('/api/comments/:id/reply', (req, res) => {
  const c = db.prepare('SELECT * FROM comments WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Comment pawa jay ni.' });
  const { reply = '' } = req.body || {};
  if (!reply) return res.status(400).json({ error: 'Uttor-ta likhte hobe.' });
  db.prepare("UPDATE comments SET reply=?, status='replied' WHERE id=?").run(reply, c.id);
  db.prepare('INSERT INTO notifications (target,text) VALUES (?,?)').run('Owner',
    `Comment-e uttor deoa hoyeche (${c.commenter}) — naam dhore, carousel soho inbox-e pathano hoyeche.`);
  res.json(db.prepare('SELECT * FROM comments WHERE id=?').get(c.id));
});

// ---------- orders: bulk dispatch (Approved/Processing/Ready to Ship -> In Transit) ----------
app.post('/api/orders/bulk/dispatch', (req, res) => {
  const { ids = [] } = req.body || {};
  const results = [];
  (Array.isArray(ids) ? ids : []).forEach(id => {
    const o = db.prepare('SELECT * FROM orders WHERE id=?').get(id);
    if (!o) { results.push({ id, ok: false, error: 'Order pawa jay ni.' }); return; }
    if (!['Approved', 'Processing', 'Ready to Ship'].includes(o.status)) {
      results.push({ id, ok: false, error: 'Ei status-er order dispatch kora jay na (' + o.status + ').' });
      return;
    }
    const courier = o.courier || 'Steadfast';
    const tracking = o.tracking_link || ('https://track.example/' + o.order_number);
    db.prepare("UPDATE orders SET status='In Transit', courier=?, tracking_link=? WHERE id=?").run(courier, tracking, o.id);
    const conv = db.prepare('SELECT * FROM conversations WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(o.customer_id);
    if (conv) addMessage(conv.id, 'agent', 'text', `Apnar parcel pathano hoyeche! 🚚 Courier: ${courier}. Tracking: ${tracking}`);
    results.push({ id, ok: true, status: 'In Transit', courier, tracking_link: tracking });
  });
  res.json({ results });
});
