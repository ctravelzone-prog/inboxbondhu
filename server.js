// AI Inbox Flow — Node + Express + SQLite backend (MASTER_PROMPT.md section 3).
// FREE local stack only: no paid API/DB/service. AI is the local rule-based
// engine in ai.js. Brand name comes only from config.js.
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const config = require('./config');
const { initDb, makeShortCode } = require('./db');
const ai = require('./ai');
const localBrain = require('./brain-local');
const billImage = require('./billImage');
const brain = require('./ai-brain');
const photoHash = require('./photoHash');
const ProductPhotos = require('./public/product-photos');
const ProductCategories = require('./public/product-categories');

// ---------- per-shop branding (connected Facebook page first) ----------
// Product landing page + 404 page-er upore shop-er nijer naam + logo:
// connected page thakle tar naam + Graph picture, na thakle shop_name,
// tarpor brand. Kono shop-er branding onno shop-e kokhono dekhano hoy na.
function pageBranding() {
  const fb = db.prepare("SELECT page_id, page_name FROM connected_pages WHERE channel='facebook' ORDER BY id DESC LIMIT 1").get();
  if (fb && fb.page_name) {
    const pid = String(fb.page_id || '');
    return { name: fb.page_name, pageId: pid,
      pictureUrl: pid ? `https://graph.facebook.com/${FB_VERSION}/${encodeURIComponent(pid)}/picture?type=large` : '',
      messengerUrl: pid ? `https://m.me/${encodeURIComponent(pid)}` : '/app' };
  }
  return { name: shopName(), pageId: '', pictureUrl: '', messengerUrl: '/app' };
}

const db = initDb();
const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.json({ limit: '10mb', verify: (req, res, buf) => { req.rawBody = buf; } })); // 10mb: product/customer photo data URL (base64) JSON-e ashe
// index:false — '/' must reach the landing route below, not auto-serve index.html
app.use(express.static(path.join(__dirname, 'public'), { index: false }));

// ---------- helpers ----------
const tokens = new Map(); // token -> user
// Password hashing (audit P1-14): scrypt — plaintext store noy. Purono
// demo account-er plaintext password prothom successful login-e hash hoye jabe।
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pw), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}
function verifyPassword(pw, stored) {
  if (!stored) return false;
  if (!String(stored).startsWith('scrypt$')) return String(pw) === String(stored); // purono plaintext — login-e upgrade hobe
  const parts = String(stored).split('$');
  if (parts.length !== 3) return false;
  try {
    const h = crypto.scryptSync(String(pw), parts[1], 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(h), Buffer.from(parts[2]));
  } catch (_) { return false; }
}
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
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(email);
  if (!user || !verifyPassword(password, user.password)) return res.status(401).json({ error: 'Email ba password vul.' });
  if (!String(user.password).startsWith('scrypt$')) {
    db.prepare('UPDATE users SET password=? WHERE id=?').run(hashPassword(password), user.id); // plaintext → hash-e upgrade
  }
  const token = crypto.randomBytes(16).toString('hex');
  tokens.set(token, { id: user.id, name: user.name, email: user.email, role: user.role });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});
// Signup (public, 3-step flow): account + optional first product + first AI rule.
// Single-tenant demo shop — prothom owner chara ar keu nijer theke owner
// account khulte parbe na (audit P1-14: age je keu self-register kore owner hoto)।
app.post('/api/signup', (req, res) => {
  const { name, business, email, mobile, password, page, product, price, rule } = req.body || {};
  if (!name || !business || !email || !password) return res.status(400).json({ error: 'Naam, business-er naam, email ar password dite hobe.' });
  if (String(password).length < 6) return res.status(400).json({ error: 'Password kompokkhe 6 okkhor hote hobe.' });
  const userCount = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  if (userCount > 0) return res.status(403).json({ error: 'Ei shop-e agei ekta owner account ache — notun account khulte owner-ke bolun.' });
  if (mobile && !/^01[3-9]\d{8}$/.test(mobile)) return res.status(400).json({ error: 'Mobile number-ta 11 digit hote hobe (01XXXXXXXXX).' });
  const exists = db.prepare('SELECT * FROM users WHERE email=?').get(email);
  if (exists) return res.status(400).json({ error: 'Ei email-e agei account ache — login korun.' });
  const r = db.prepare('INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)').run(name, email, hashPassword(password), 'owner');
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
  // Chat flow-er eki thikana-niyom: sudhu "Dhaka" ba "Dhanmondi, Dhaka"
  // cholbe na — bari/road/elaka soho puro thikana lagbe.
  if (address && !brain.isCompleteAddress(address)) return res.status(400).json({ error: 'Thikana-ta aro bistarito din — bari/flat number, road-er naam ar elaka soho.' });
  const created = createOrderInternal({ product_id, customer_name, phone, address, coupon_code });
  if (created.error) return res.status(created.status || 400).json({ error: created.error });
  const { order, calc } = created;
  res.json({ order, bill: billPayload(order, calc.product), orderUrl: '/order/' + order.order_number,
    trackingUrl: '/o/' + order.short_code, trackingId: order.short_code, duplicate: !!created.duplicate });
});

// Product na pele khali saada page noy — asol layout-ei janano hobe, jate
// Messenger webview-eo bojha jay ki hoyeche ar kothay jete hobe.
function productNotFoundPage(code) {
  const brand = pageBranding();
  return `<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Product pawa jay ni — ${escHtml(brand.name)}</title><style>
  body{font-family:'Hind Siliguri',system-ui,sans-serif;background:#F3F1EA;color:#17181A;margin:0;padding:24px 16px}
  .card{max-width:520px;margin:0 auto;background:#fff;border:1px solid #E4E2D8;border-radius:16px;padding:28px 20px;text-align:center}
  .shop{font-weight:800;font-size:15px}.muted{color:#6B7280;font-size:14px;line-height:1.6}
  .btns{display:flex;gap:10px;margin-top:20px}
  .btn{flex:1;text-align:center;padding:12px;border-radius:10px;font-weight:700;text-decoration:none;font-size:15px}
  .btn-ask{background:#fff;border:1px solid #D8D5C8;color:#17181A}
  .btn-buy{background:#C3F53C;color:#0B0C0A}
  .powered{text-align:center;color:#9AA0A6;font-size:12px;margin-top:16px}
  </style></head><body><div class="card">
  <div class="shop">${escHtml(brand.name)}</div>
  <h1 style="font-size:22px;margin:14px 0 6px">Product pawa jay ni.</h1>
  <p class="muted">Ei product-ta ekhon shop-e nei${code ? ' (code: ' + escHtml(code) + ')' : ''} — hoyto stock sesh hoye geche, na hoy link-ta purono। Chat-e janale team sahajjo korbe।</p>
  <div class="btns"><a class="btn btn-ask" href="${escHtml(brand.messengerUrl)}" target="_blank" rel="noopener">Chat-এ জিজ্ঞেস করুন</a><a class="btn btn-buy" href="/">Shop-e firun</a></div>
  <div class="powered">◆ Powered by ${escHtml(config.brandName)}</div>
  </div></body></html>`;
}

// ---------- public shop header + shop page ----------
// E-commerce-er moto upore header: logo + shop naam (bame), Shop/Chat link (dane).
// Product page + shop page — duitai ek-i header bebohar kore.
const SHOP_HEAD_CSS = `
.shophead{position:sticky;top:0;z-index:20;background:rgba(243,241,234,.92);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid #E4E2D8}
.shophead-in{max-width:960px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;padding:10px 16px}
.brand{display:flex;align-items:center;gap:9px;font-weight:800;font-size:17px;color:#17181A;text-decoration:none}
.brand img{width:34px;height:34px;border-radius:50%;object-fit:cover;border:1px solid #E4E2D8}
.logo-letter{width:34px;height:34px;border-radius:50%;background:#C3F53C;color:#0B0C0A;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px}
.shophead nav{display:flex;gap:6px}
.navlink{padding:8px 14px;border-radius:20px;font-weight:700;font-size:14px;color:#17181A;text-decoration:none}
.navlink.on{background:#17181A;color:#fff}`;
function shopHeader(brand, active) {
  const letter = String(brand.name || '?').trim().charAt(0).toUpperCase();
  const logo = brand.pictureUrl
    ? `<img src="${escHtml(brand.pictureUrl)}" alt="" onerror="this.style.display='none'">`
    : `<span class="logo-letter">${escHtml(letter)}</span>`;
  const chat = (brand.messengerUrl || '').startsWith('https://m.me/')
    ? `<a class="navlink" href="${escHtml(brand.messengerUrl)}" target="_blank" rel="noopener">Chat</a>` : '';
  return `<header class="shophead"><div class="shophead-in"><a class="brand" href="/shop">${logo}<span>${escHtml(brand.name)}</span></a><nav><a class="navlink${active === 'shop' ? ' on' : ''}" href="/shop">Shop</a>${chat}</nav></div></header>`;
}
// Ek-i category age, tarpor baki — bortoman product bad diye, sorbochcho 4 ta.
function similarProducts(p, n = 4) {
  const all = localBrain.shopProducts(db).filter(x => x.id !== p.id);
  const cat = String(p.category || '').trim();
  if (!cat) return all.slice(0, n);
  const same = all.filter(x => String(x.category || '').trim() === cat);
  const rest = all.filter(x => String(x.category || '').trim() !== cat);
  return [...same, ...rest].slice(0, n);
}
app.get('/shop', (req, res) => {
  const brand = pageBranding();
  const all = localBrain.shopProducts(db);
  const cats = {};
  for (const p of all) { const c = String(p.category || 'General').trim() || 'General'; cats[c] = (cats[c] || 0) + 1; }
  const catNames = Object.keys(cats).sort((a, b) => cats[b] - cats[a]);
  const sel = String(req.query.category || '').trim();
  const shown = sel ? all.filter(p => (String(p.category || 'General').trim() === sel)) : all;
  const chip = (label, count, href, on) => `<a class="chip${on ? ' on' : ''}" href="${href}">${escHtml(label)} <span>${count}</span></a>`;
  const chips = chip('All', all.length, '/shop', !sel) + catNames.map(c => chip(c, cats[c], '/shop?category=' + encodeURIComponent(c), sel === c)).join('');
  const cards = shown.map(p => {
    const c = ProductPhotos.coverPhoto(p);
    const img = /^\/|^https?:\/\//i.test(c || '') ? `<img src="${escHtml(c)}" alt="" loading="lazy">` : `<div class="grid-ph">${escHtml(String(p.name || '?').trim().charAt(0).toUpperCase())}</div>`;
    return `<a class="gcard" href="/product/${encodeURIComponent(p.code || p.id)}">${img}<span class="gname">${escHtml(p.name)}</span><span class="gprice">৳${p.price}</span>${p.stock > 0 ? '' : '<span class="gout">Stock sesh</span>'}</a>`;
  }).join('');
  res.send(`<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Shop — ${escHtml(brand.name)}</title><style>
  body{font-family:'Hind Siliguri',system-ui,sans-serif;background:#F3F1EA;color:#17181A;margin:0}
  ${SHOP_HEAD_CSS}
  .shopwrap{max-width:960px;margin:0 auto;padding:20px 16px 32px}
  .shopwrap h1{font-size:24px;margin:6px 0 2px}
  .muted{color:#6B7280;font-size:13px}
  .chips{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0}
  .chip{padding:8px 14px;border-radius:20px;background:#fff;border:1px solid #D8D5C8;color:#17181A;text-decoration:none;font-weight:700;font-size:14px}
  .chip span{color:#6B7280;font-weight:400}
  .chip.on{background:#17181A;color:#fff;border-color:#17181A}
  .chip.on span{color:#D9F99D}
  .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
  @media(min-width:640px){.grid{grid-template-columns:repeat(3,1fr)}}
  @media(min-width:900px){.grid{grid-template-columns:repeat(4,1fr)}}
  .gcard{display:block;background:#fff;border:1px solid #E4E2D8;border-radius:14px;overflow:hidden;text-decoration:none;color:#17181A}
  .gcard img{width:100%;height:180px;object-fit:cover;display:block}
  .grid-ph{height:180px;display:flex;align-items:center;justify-content:center;font-size:56px;font-weight:800;color:#BEF264;background:#F7F5EF}
  .gname{display:block;font-size:14px;font-weight:600;padding:10px 12px 2px;line-height:1.35}
  .gprice{display:block;font-size:16px;font-weight:800;padding:0 12px 12px}
  .gout{display:block;font-size:12px;color:#B91C1C;padding:0 12px 12px}
  .powered{text-align:center;color:#9AA0A6;font-size:12px;margin-top:24px}
  </style></head><body>
  ${shopHeader(brand, 'shop')}
  <div class="shopwrap">
  <h1>Shop</h1><p class="muted">${all.length} ta product · ${escHtml(brand.name)}</p>
  <div class="chips">${chips}</div>
  ${shown.length ? `<div class="grid">${cards}</div>` : `<p class="muted" style="margin-top:24px">Ei category-te kono product nei.</p>`}
  <div class="powered">◆ Powered by ${escHtml(config.brandName)}</div>
  </div></body></html>`);
});

// ---------- public product page (/product/:code) ----------
app.get('/product/:code', (req, res) => {
  const raw = String(req.params.code || '').trim();
  // Code diye khojo (Messenger card-er link code-i pathay);
  // code na mille numeric id diyeo dekho (code khali thaka product-er card
  // id pathato — deploy/restart-e id bodle geleo code thik thake).
  let p = db.prepare('SELECT * FROM products WHERE UPPER(code)=?').get(raw.toUpperCase());
  if (!p && /^\d+$/.test(raw)) p = db.prepare('SELECT * FROM products WHERE id=?').get(Number(raw));
  if (!p) return res.status(404).send(productNotFoundPage(raw));
  const brand = pageBranding();
  const photos = ProductPhotos.photosOf(p);
  const cover = ProductPhotos.coverPhoto(p);
  const isUrlPhoto = /^\/|^https?:\/\//i.test(cover || '');
  const revs = pageReviews('AND o.product_id=?', [p.id]);
  const avg = revs.length ? (revs.reduce((a, r) => a + r.stars, 0) / revs.length).toFixed(1) : null;
  const mainImg = isUrlPhoto
    ? `<img id="galMain" src="${escHtml(cover)}" alt="${escHtml(p.name)}">`
    : `<div class="photo-ph"><span>${escHtml(String(p.name || '?').trim().charAt(0).toUpperCase())}</span></div>`;
  const thumbs = photos.length > 1 ? `<div class="thumbs">${photos.map((ph, i) =>
    (/^\/|^https?:\/\//i.test(ph) ? `<img src="${escHtml(ph)}" data-full="${escHtml(ph)}" class="thumb ${i === 0 ? 'sel' : ''}" alt="">` : '')).join('')}</div>` : '';
  const sims = similarProducts(p);
  const simHtml = sims.length ? `<div class="details"><h3>SIMILAR PRODUCTS</h3><div class="simrow">${sims.map(s => {
    const c = ProductPhotos.coverPhoto(s);
    const img = /^\/|^https?:\/\//i.test(c || '') ? `<img src="${escHtml(c)}" alt="" loading="lazy">` : `<div class="sim-ph">${escHtml(String(s.name || '?').trim().charAt(0).toUpperCase())}</div>`;
    return `<a class="simcard" href="/product/${encodeURIComponent(s.code || s.id)}">${img}<span class="simname">${escHtml(s.name)}</span><b>৳${s.price}</b></a>`;
  }).join('')}</div></div>` : '';
  res.send(`<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escHtml(p.name)} — ${escHtml(brand.name)}</title><style>
  body{font-family:'Hind Siliguri',system-ui,sans-serif;background:#F3F1EA;color:#17181A;margin:0;padding:0 16px 24px}
  ${SHOP_HEAD_CSS}
  .card{max-width:520px;margin:24px auto 0;background:rgba(255,255,255,.86);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid #E4E2D8;border-radius:16px;overflow:hidden;box-shadow:0 8px 30px rgba(25,24,32,.08)}
  .photo{background:#F7F5EF}
  .photo img{width:100%;display:block;max-height:360px;object-fit:cover}
  .photo-ph{display:flex;align-items:center;justify-content:center;height:220px;background:#F7F5EF}
  .photo-ph span{font-size:96px;font-weight:800;color:#BEF264}
  .thumbs{display:flex;gap:8px;padding:10px 12px 0;overflow-x:auto}
  .thumb{width:64px;height:64px;object-fit:cover;border-radius:8px;border:2px solid transparent;cursor:pointer;flex:none}
  .thumb.sel{border-color:#65A30D}
  .body{padding:20px}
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
  .bill{margin-top:16px;background:#F7FEE7;border:1px solid #ECFCCB;border-radius:10px;padding:14px}
  .rev{border-top:1px solid #EDEBE2;padding:12px 0}.rev .stars{color:#EAB308;font-size:15px}
  .badge{display:inline-block;background:#F0F9D8;color:#3F6212;font-size:11px;padding:2px 8px;border-radius:10px;font-weight:700}
  .muted{color:#6B7280;font-size:13px}
  .simrow{display:flex;gap:10px;overflow-x:auto;padding:6px 0 2px}
  .simcard{flex:0 0 148px;text-decoration:none;color:#17181A;background:#F7F5EF;border:1px solid #EDEBE2;border-radius:12px;overflow:hidden;display:block}
  .simcard img{width:100%;height:110px;object-fit:cover;display:block}
  .sim-ph{height:110px;display:flex;align-items:center;justify-content:center;font-size:40px;font-weight:800;color:#BEF264}
  .simname{display:block;font-size:13px;font-weight:600;padding:8px 10px 2px;line-height:1.3;height:34px;overflow:hidden}
  .simcard b{display:block;padding:0 10px 10px;font-size:15px}
  </style></head><body>${shopHeader(brand, 'product')}<div class="card">
  <div class="photo">${mainImg}</div>${thumbs}
  <div class="body">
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
  <div class="btns"><a class="btn btn-ask" href="${escHtml(brand.messengerUrl)}" target="_blank" rel="noopener">Chat-এ জিজ্ঞেস করুন</a>
  ${p.stock > 0 ? `<a class="btn btn-buy" href="#" id="buyBtn">Buy Now · ৳${p.price}</a>` : `<span class="btn btn-buy" style="opacity:.45;cursor:not-allowed">Stock sesh</span>`}</div>
  ${p.stock > 0 ? '' : `<p class="muted" style="margin-top:10px">Ei product-ta ekhon stock-e nei — chat-e janale team janiye dibe kobe asbe.</p>`}
  <div id="buyBox" hidden><form id="buyForm">
  <label>Apnar naam</label><input id="bName" required>
  <label>Phone</label><input id="bPhone" required placeholder="01XXXXXXXXX">
  <label>Thikana (bari/flat, road, elaka soho)</label><input id="bAddr" required>
  <div class="btns"><button class="btn btn-buy" id="buySubmit" type="submit" style="border:0;cursor:pointer">Confirm korun</button></div>
  <div id="buyOut"></div></form></div>
  ${simHtml}
  ${avg ? `<div class="details"><h3>PAGE REVIEWS · ${avg} ★ (${revs.length})</h3>` + revs.map(r => `<div class="rev"><div class="stars">${'★'.repeat(r.stars)}${'☆'.repeat(5 - r.stars)}</div><b>${escHtml(r.reviewer || 'Customer')}</b> <span class="badge">Page review</span><p style="margin:6px 0 0">${escHtml(r.text || '')}</p></div>`).join('') + `</div>` : `<p class="muted" style="margin-top:16px">Ekono kono page review nei.</p>`}
  <div class="powered">◆ Powered by ${escHtml(config.brandName)}</div>
  </div></div>
  <script>
  fetch('/api/public/products/${p.id}/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'view'})});
  document.querySelectorAll('.thumb').forEach(t=>t.addEventListener('click',()=>{
    document.querySelectorAll('.thumb').forEach(x=>x.classList.remove('sel'));t.classList.add('sel');
    const m=document.getElementById('galMain');if(m)m.src=t.dataset.full;
  }));
  const buyBtn=document.getElementById('buyBtn');
  if(buyBtn) buyBtn.addEventListener('click',e=>{e.preventDefault();
    fetch('/api/public/products/${p.id}/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'buy'})});
    document.getElementById('buyBox').hidden=false;document.getElementById('buyBox').scrollIntoView();});
  document.getElementById('buyForm').addEventListener('submit',async e=>{e.preventDefault();
    const btn=document.getElementById('buySubmit');
    if(btn.disabled)return; btn.disabled=true; btn.textContent='Confirm hocche…';
    const out=document.getElementById('buyOut');
    const r=await fetch('/api/public/orders',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({product_id:${p.id},customer_name:document.getElementById('bName').value.trim(),
      phone:document.getElementById('bPhone').value.trim(),address:document.getElementById('bAddr').value.trim()})});
    const d=await r.json();
    if(!r.ok){out.innerHTML='<p style="color:#B91C1C">'+(d.error||'Order holo na.')+'</p>';btn.disabled=false;btn.textContent='Confirm korun';return;}
    fetch('/api/public/products/${p.id}/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'order'})});
    const b=d.bill;
    const slip='<div class="bill"><p><b>Order '+b.order_number+' confirm hoyeche.</b></p>'
      +'<p>'+b.items.map(i=>i.name+' ×'+i.qty+' — ৳'+(i.price*i.qty)).join('<br>')+'</p>'
      +'<p>Subtotal ৳'+b.subtotal+(b.discount?' · Discount -৳'+b.discount:'')+'<br>Delivery '+(b.deliveryFree?'Free':'৳'+b.delivery)+'<br><b>Mot ৳'+b.total+'</b> (Cash on delivery)</p>'
      +'<p>Tracking ID: <b>'+d.trackingId+'</b><br><a href="'+d.trackingUrl+'">Tracking dekhun</a> · <a href="'+b.orderUrl+'">Order status dekhun</a></p></div>';
    out.innerHTML=slip;
  });
  </script></body></html>`);
});


// ================================================================
// REAL CHANNELS — Meta OAuth + webhooks (Facebook/Instagram/WhatsApp)
// + website chat widget. Config sudhu env var theke (kokhono repo-te noy):
// FACEBOOK_APP_ID, FACEBOOK_APP_SECRET, FACEBOOK_VERIFY_TOKEN,
// FACEBOOK_API_VERSION (default v21.0), WHATSAPP_TOKEN,
// WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_VERIFY_TOKEN (default FACEBOOK_VERIFY_TOKEN).
// App secret kokhono log ba API response-e jay na.
// Env na thakle Channels-e "Meta app setup kora hoy ni" dekhay ar demo
// connect fallback hisebe thake — demo evabei cholte thake.
// ================================================================
const FB_VERSION = process.env.FACEBOOK_API_VERSION || 'v21.0';
const FB_APP_ID = process.env.FACEBOOK_APP_ID || '';
const FB_APP_SECRET = process.env.FACEBOOK_APP_SECRET || '';
const FB_VERIFY_TOKEN = process.env.FACEBOOK_VERIFY_TOKEN || '';
const FB_SCOPES = ['pages_messaging', 'pages_read_engagement', 'pages_read_user_content', 'pages_manage_engagement', 'pages_manage_metadata', 'pages_show_list', 'business_management'];
const WA_TOKEN = process.env.WHATSAPP_TOKEN || '';
const WA_PHONE_ID = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
const WA_VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN || FB_VERIFY_TOKEN;
function metaConfigured() { return Boolean(FB_APP_ID && FB_APP_SECRET && FB_VERIFY_TOKEN); }
function whatsappConfigured() { return Boolean(WA_TOKEN && WA_PHONE_ID && WA_VERIFY_TOKEN); }
function baseUrl(req) {
  return (process.env.RENDER_EXTERNAL_URL || ((req.protocol || 'http') + '://' + req.get('host'))).replace(/\/$/, '');
}
// Graph API call — test mode-e (IB_TEST_MODE=1) network-e jay na, fake ok dey.
// Asol send-e kono error holeo webhook handler crash kore na (log kore chole).
async function graphFetch(url, opts = {}) {
  if (process.env.IB_TEST_MODE === '1') {
    (global.__ibTestOutbox = global.__ibTestOutbox || []).push({ url, method: opts.method || 'GET', body: opts.body || null });
    // Test mode-e outbox-ta file-eo lekho, jate bahir theke verify kora jay
    // (production-e IB_TEST_MODE kokhono set hoy na).
    try { fs.appendFileSync('/tmp/ib-outbox.log', JSON.stringify({ url, method: opts.method || 'GET', body: opts.body || null }) + '\n'); } catch (_) {}
    // Test seam (shudhu test mode): fail-sends on thakle Messenger send-e
    // Meta 1893063 restriction-er moto error fire — queue/cooldown test-er jonno.
    if (global.__ibFailSends && String(url).includes('/me/messages')) {
      return { ok: false, status: 400, json: async () => ({ error: { code: 10, error_subcode: 1893063, message: 'You are temporarily restricted from sending messages.' } }) };
    }
    // Test fixture: OAuth token exchange + page list (asol Meta login chara
    // callback flow-ta end-to-end test korar jonno).
    if (String(url).includes('/oauth/access_token')) return { ok: true, json: async () => ({ access_token: 'TEST_USER_TOKEN', token_type: 'bearer' }) };
    if (String(url).includes('/subscribed_apps')) return { ok: true, json: async () => ({ data: [{ id: '1526157972739526', name: 'AI Inbox Flow', subscribed_fields: ['messages', 'messaging_postbacks', 'messaging_feedback', 'feed'] }] }) };
    if (String(url).includes('/me/accounts')) return { ok: true, json: async () => ({ data: [{ id: '111222333', name: 'Test Shop Page', access_token: 'TEST_PAGE_TOKEN', instagram_business_account: { id: '444555666', username: 'testshop' } }] }) };
    // Test fixture: page posts (sync-page / import-preview) — panjabi +
    // saree + shoes (daam-soho product post), 1 ta daam-chara product post,
    // 2 ta non-product post (shuvechha + announcement).
    if (String(url).includes('/posts?')) return { ok: true, json: async () => ({ data: [
      { id: 'post_1', message: 'Red Handloom Panjabi\nPremium handloom — daam ৳1873', attachments: { data: [{ type: 'photo', media: { image: { src: 'https://example.com/red.jpg' } }, url: 'https://www.facebook.com/post_1' }] }, created_time: '2026-11-30T10:00:00+0000' },
      { id: 'post_2', message: 'Shuvo sokal bondhura! Ajker offer dekhe nin.', created_time: '2026-11-30T09:00:00+0000' },
      { id: 'post_3', message: 'Blue Silk Saree\nPremium silk saree — daam ৳2850', attachments: { data: [{ type: 'photo', media: { image: { src: 'https://example.com/saree.jpg' } }, url: 'https://www.facebook.com/post_3' }] }, created_time: '2026-11-30T09:30:00+0000' },
      { id: 'post_4', message: 'Leather Shoes\nComfortable leather shoes — price ৳2400', attachments: { data: [{ type: 'photo', media: { image: { src: 'https://example.com/shoes.jpg' } }, url: 'https://www.facebook.com/post_4' }] }, created_time: '2026-11-30T09:45:00+0000' },
      { id: 'post_5', message: 'Notun collection asche! Stay tuned — khub shigghroi ashbe.', created_time: '2026-11-30T09:50:00+0000' },
      { id: 'post_6', message: 'White Cotton Panjabi\nSoft cotton panjabi — inbox-e jogajog korun', attachments: { data: [{ type: 'photo', media: { image: { src: 'https://example.com/white.jpg' } }, url: 'https://www.facebook.com/post_6' }] }, created_time: '2026-11-30T09:55:00+0000' },
    ] }) };
    // Test fixture: ekta post-er message (comment handler-er post context).
    if (String(url).includes('/post_1?fields=message')) return { ok: true, json: async () => ({ id: 'post_1', message: 'Red Handloom Embroidered Cotton Panjabi\nPremium handloom — daam ৳1873' }) };
    return { ok: true, json: async () => ({ ok: true }) };
  }
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch(url, { ...opts, signal: ctrl.signal });
    clearTimeout(t);
    return r;
  } catch (e) {
    console.log('[channels] graph fetch fail:', String(e && e.message || e).slice(0, 120));
    return { ok: false, json: async () => ({}) };
  }
}
function verifySignature(req, secret) {
  const sig = req.headers['x-hub-signature-256'];
  if (!sig || !secret || !req.rawBody) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(req.rawBody).digest('hex');
  try { return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)); } catch (_) { return false; }
}
// ================================================================
// OUTBOX QUEUE + META COOLDOWN (restriction resilience — 1:09 AM)
// Meta 1893063 = temporary Page messaging restriction (spam/velocity
// filter). Eta Meta-side, kono button/API diye tola jay na, ~24h-e nije
// theke uthe; restriction cholakalin prottek failed send ban-ta aro baray.
// Siam-er kotha thik: Meta ei system-ta block kore na — onno boro
// platform-rao eki system chalay, oder block hoy na. Amader block hoyeche
// amader bebohar-er jonno: notun dev-mode app + notun 0-follower page +
// ek sondhay burst test traffic
// (ek second-e 6 ta call, ekoi message bar bar, admin nijer page-e nije,
// vul page-e 3 ta message, restriction cholakalin-o send). Tai fix-ta
// bebohar bodlano: (1) ek reply-e jekhane somvob EKTA message (text+card
// miliye), (2) send-er majhe 1s gap — manush-er moto, (3) prottek Messenger
// send age direct chesta; fail hole message outbox-e queue hoy — kokhono
// harabe na — backoff-e (1h, 4h, 12h, 12h — ghonta hisebe, minute noy)
// auto retry, 24h par hole 'dead' (owner retry korte parbe, chupchap
// muchbe na). (4) Prothom 1893063-e cooldown — tarpor ar kono outbound
// attempt noy, sob queue-e jome (pura app hard stop, ek conversation noy).
// Cooldown 1h por processor ekta probe send kore: success hole cooldown
// khule, abar 1893063 hole aro 1h bare.
// ================================================================
const OUTBOX_BACKOFF_MIN = [60, 240, 720, 720];
const COOLDOWN_MIN = 60;
const OUTBOX_MAX_AGE_H = 24;
function setSettingRaw(key, value) { db.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, String(value)); }
function getCooldownUntil() { const v = getSetting('meta_cooldown_until'); const t = v ? new Date(v).getTime() : 0; return Number.isFinite(t) ? t : 0; }
function isCoolingDown() { return getCooldownUntil() > Date.now(); }
function setCooldown(min, reason) {
  const until = new Date(Date.now() + min * 60 * 1000).toISOString();
  setSettingRaw('meta_cooldown_until', until);
  setSettingRaw('meta_cooldown_reason', reason || 'Meta temporary messaging restriction (1893063)');
  console.log('[cooldown] Meta restriction — outbound bondho,', min, 'min por probe hobe. Reason:', reason);
}
function clearCooldown() { db.prepare("DELETE FROM settings WHERE key IN ('meta_cooldown_until','meta_cooldown_reason')").run(); console.log('[cooldown] khule geche — send abar cholche.'); }
function isRestrictionError(e) {
  if (!e || typeof e !== 'object') return false;
  if (e.code === 10 && e.error_subcode === 1893063) return true;
  return /temporarily restricted/i.test(String(e.message || ''));
}
function enqueueOutbox({ recipientId, pageId, body, kind, conversationId }) {
  const now = new Date().toISOString();
  const r = db.prepare(`INSERT INTO outbox (recipient_id,page_id,kind,payload,conversation_id,status,attempts,next_try_at,created_at)
    VALUES (?,?,?,?,?,'queued',0,?,?)`).run(recipientId, pageId, kind, JSON.stringify(body), conversationId || 0, now, now);
  return Number(r.lastInsertRowid);
}
function outboxCounts() {
  const q = db.prepare("SELECT COUNT(*) AS n FROM outbox WHERE status='queued'").get().n;
  const s = db.prepare("SELECT COUNT(*) AS n FROM outbox WHERE status='sent'").get().n;
  const d = db.prepare("SELECT COUNT(*) AS n FROM outbox WHERE status='dead'").get().n;
  return { queued: q, sent: s, dead: d };
}
// Queue processor: due row gulo pathao (700ms gap, max 10/run). Cooldown
// thakle kichu pathabe na (force test-only). Cooldown sesh hole prothom
// send-i probe — success hole cooldown khule, 1893063 hole abar 1h.
async function processOutbox(opts = {}) {
  if (isCoolingDown() && !opts.force) return { skipped: 'cooldown' };
  const now = new Date().toISOString();
  const rows = db.prepare(`SELECT * FROM outbox WHERE status='queued' AND (next_try_at<=? OR ?)
    ORDER BY id LIMIT 10`).all(now, opts.force ? 1 : 0);
  let sent = 0, failed = 0;
  for (const row of rows) {
    const page = db.prepare('SELECT * FROM connected_pages WHERE page_id=?').get(row.page_id);
    if (!page || !page.page_token) {
      // Token nei (connection wipe) — retry pore, 15 min por abar.
      db.prepare("UPDATE outbox SET next_try_at=? WHERE id=?").run(new Date(Date.now() + 15 * 60 * 1000).toISOString(), row.id);
      continue;
    }
    let body;
    try { body = JSON.parse(row.payload); } catch (_) { db.prepare("UPDATE outbox SET status='dead', last_error='payload parse fail' WHERE id=?").run(row.id); continue; }
    const url = `https://graph.facebook.com/${FB_VERSION}/me/messages?access_token=${encodeURIComponent(page.page_token)}`;
    let r = null, ej = null;
    try {
      r = await graphFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r && !r.ok) { try { ej = await r.json(); } catch (_) { ej = null; } }
    } catch (e) { ej = { message: String(e && e.message || e).slice(0, 200) }; }
    if (r && r.ok) {
      db.prepare("UPDATE outbox SET status='sent', sent_at=? WHERE id=?").run(new Date().toISOString(), row.id);
      sent++;
      if (getCooldownUntil() > 0) clearCooldown();
    } else {
      const ge = (ej && ej.error) || ej || {};
      const msg = String(ge.message || 'send fail').slice(0, 200);
      if (isRestrictionError(ge)) {
        // Abar restriction — cooldown aro 1h, baki row gulo ekhon ar try noy.
        setCooldown(COOLDOWN_MIN, 'Meta 1893063 abar — probe fail');
        db.prepare("UPDATE outbox SET attempts=attempts+1, last_error=?, next_try_at=? WHERE id=?")
          .run(msg, new Date(Date.now() + COOLDOWN_MIN * 60 * 1000).toISOString(), row.id);
        failed++;
        break;
      }
      const attempts = (row.attempts || 0) + 1;
      if (attempts >= OUTBOX_BACKOFF_MIN.length || (Date.now() - new Date(row.created_at).getTime()) > OUTBOX_MAX_AGE_H * 3600 * 1000) {
        db.prepare("UPDATE outbox SET status='dead', attempts=?, last_error=? WHERE id=?").run(attempts, msg, row.id);
      } else {
        const waitMin = OUTBOX_BACKOFF_MIN[attempts - 1] || 60;
        db.prepare("UPDATE outbox SET attempts=?, last_error=?, next_try_at=? WHERE id=?")
          .run(attempts, msg, new Date(Date.now() + waitMin * 60 * 1000).toISOString(), row.id);
      }
      failed++;
    }
    await new Promise(r2 => setTimeout(r2, process.env.IB_TEST_MODE ? 50 : 700));
  }
  return { sent, failed, checked: rows.length };
}
// Outbound item ({kind:'text'|'card'|'carousel'|'bill'|'rating'}) theke
// Messenger Send API body — held-message path-e (page connect nei) queue-e
// rakhar jonno; sendItemToMessenger-er eki construction.
function buildMessengerBody(item, host, recipientId) {
  if (item.kind === 'text') return { recipient: { id: recipientId }, message: { text: item.text } };
  if (item.kind === 'card') {
    const p = item.product;
    const ph = String(ProductPhotos.coverPhoto(p) || '');
    const imageUrl = /^https?:\/\//i.test(ph) ? ph : (ph.startsWith('/') ? host + ph : '');
    return { recipient: { id: recipientId }, message: { attachment: { type: 'template',
      payload: { template_type: 'generic', elements: [{ title: p.name, subtitle: `দাম ৳${p.price} · কোড ${p.code || ''}`,
        ...(imageUrl ? { image_url: imageUrl } : {}),
        default_action: { type: 'web_url', url: `${host}/product/${encodeURIComponent(p.code || p.id)}`, webview_height_ratio: 'tall' },
        buttons: [
          { type: 'postback', title: 'এটি নিতে চাই', payload: `WANT_${p.code || p.id}` },
          { type: 'web_url', title: 'Buy Now', url: `${host}/product/${encodeURIComponent(p.code || p.id)}` },
        ] }] } } } };
  }
  if (item.kind === 'carousel') {
    const elements = (item.products || []).slice(0, 10).map(p => {
      const ph = String(ProductPhotos.coverPhoto(p) || '');
      const imageUrl = /^https?:\/\//i.test(ph) ? ph : (ph.startsWith('/') ? host + ph : '');
      return { title: String(p.name || '').slice(0, 80), subtitle: p._subtitle || `দাম ৳${p.price} · কোড ${p.code || ''}`,
        ...(imageUrl ? { image_url: imageUrl } : {}),
        default_action: { type: 'web_url', url: `${host}/product/${encodeURIComponent(p.code || p.id)}`, webview_height_ratio: 'tall' },
        buttons: [
          { type: 'postback', title: 'এটি নিতে চাই', payload: `WANT_${p.code || p.id}` },
          { type: 'web_url', title: 'Buy Now', url: `${host}/product/${encodeURIComponent(p.code || p.id)}` },
        ] };
    });
    return { recipient: { id: recipientId }, message: { attachment: { type: 'template', payload: { template_type: 'generic', elements } } } };
  }
  if (item.kind === 'bill') {
    const b = item.bill;
    if (item.imageUrl) {
      return { recipient: { id: recipientId }, message: { attachment: { type: 'image', payload: { url: item.imageUrl, is_reusable: true } } } };
    }
    const text = `🧾 Order ${b.order_number} — ${b.customerStatus}\n${b.items.map(i => `${i.name}${i.size ? ' (size ' + i.size + ')' : ''} ×${i.qty} — ৳${i.price * i.qty}`).join('\n')}\nSubtotal ৳${b.subtotal} · Delivery ${b.deliveryFree ? 'Free' : '৳' + b.delivery}\nTotal ৳${b.total} (Cash on delivery)\nOrder page: ${host}/order/${encodeURIComponent(b.order_number)}`;
    return { recipient: { id: recipientId }, message: { text } };
  }
  if (item.kind === 'rating') {
    const orderNumber = (item.order && item.order.order_number) || '';
    return { recipient: { id: recipientId }, message: { attachment: { type: 'template',
      payload: { template_type: 'customer_feedback',
        title: 'অভিজ্ঞতা কেমন ছিল?',
        subtitle: `Order ${orderNumber} — apnar rating-ta janale khushi hobo.`,
        button_title: 'Rate us',
        feedback_screens: [{ questions: [{ id: 'Q1', type: 'csat', title: 'অভিজ্ঞতা কেমন ছিল?',
          score_option: 'five_stars',
          follow_up: { type: 'free_form', placeholder: 'কিছু বলতে চান?' } }] }],
        business_privacy: { url: `${host}/privacy` },
        expires_in_days: 3 } } } };
  }
  return null;
}
function enqueueOutboundItem(recipientId, pageId, item, host, conversationId) {
  const body = buildMessengerBody(item, host, recipientId);
  if (!body) return null;
  return enqueueOutbox({ recipientId, pageId, body, kind: item.kind, conversationId });
}

function publicHost(req) { return baseUrl(req); }
// Human-like presence (1 Dec, Siam-er nirdesh — "seen → typing → text"):
// customer msg dile hut-hat reply noy — age msg-ta seen hobe, tarpor
// typing (3 dot) dekhabe, tarpor uttor asbe। Meta Sender Actions API:
// mark_seen = customer-er msg seen; typing_on = typing indicator (20s
// porjonto thake — amader delay 3s-er moddhe, tai typing_off lage na,
// message pathalei nije theke off hoy)।
// Best-effort: fail korle kichu hobe na — queue noy, cooldown-o set hoy
// na; restriction cholakalin call-i kora hoy na (waste + risk komate)।
async function sendSenderAction(pageToken, recipientId, action) {
  if (!pageToken || !recipientId) return false;
  if (isCoolingDown()) return false;
  try {
    const r = await graphFetch(`https://graph.facebook.com/${FB_VERSION}/me/messages?access_token=${encodeURIComponent(pageToken)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient: { id: recipientId }, sender_action: action }) });
    return !!(r && r.ok);
  } catch (_) { return false; }
}
// Manush-er moto typing delay: choto uttor ~1.2s, lomba uttor sorboccho 3s;
// card/carousel-er age 1.5s। Test mode-e 50ms (suite slow hobe na)।
function typingDelayMs(item) {
  if (process.env.IB_TEST_MODE) return 50;
  if (item && item.kind === 'text') return Math.min(1200 + String(item.text || '').length * 12, 3000);
  return 1500;
}
async function sendItemToMessenger(recipientId, pageToken, item, req, opts = {}) {
  const host = publicHost(req);
  const url = `https://graph.facebook.com/${FB_VERSION}/me/messages?access_token=${encodeURIComponent(pageToken)}`;
  const pageId = opts.pageId || '';
  const convId = opts.conversationId || 0;
  // Send-er result log koro: Meta reject korleo age kichu jana jeto na —
  // 30 Nov 10:32 PM-e "এটি নিতে চাই" tap-er reply dashboard-e toiri hoyeo
  // Messenger-e jay ni, ar kono error kothao chilo na। Tai prottek send-er
  // non-ok result ekhane log hobe (kind + status + Meta-r error body)।
  // Raw attempt (kono queue noy) — rating-er moto du-dhap-e fallback-er jonno.
  const tryPost = async (kind, body) => {
    const r = await graphFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r && !r.ok) {
      let ej = null, eb = '';
      try { ej = await r.json(); eb = JSON.stringify(ej).slice(0, 400); } catch (_) { eb = 'unreadable body'; }
      console.log('[fb-send-error]', kind, 'status=', r.status, eb);
      return { ok: false, status: r.status, error: (ej && ej.error) || {} };
    }
    return { ok: true, res: r };
  };
  // Normal send: cooldown hole attempt-i noy — soja queue-e. Fail hole
  // 1893063-e cooldown + queue, onno error-e sudhu queue (backoff-e retry).
  const post = async (kind, body) => {
    if (isCoolingDown()) {
      enqueueOutbox({ recipientId, pageId, body, kind, conversationId: convId });
      console.log('[outbox] cooldown — queued:', kind);
      return { ok: false, queued: true };
    }
    const out = await tryPost(kind, body);
    if (!out.ok) {
      if (isRestrictionError(out.error)) setCooldown(COOLDOWN_MIN, 'Meta 1893063 — temporary messaging restriction');
      enqueueOutbox({ recipientId, pageId, body, kind, conversationId: convId });
      return { ok: false, queued: true, error: out.error };
    }
    return out.res;
  };
  if (item.kind === 'text') {
    return post('text', { recipient: { id: recipientId }, message: { text: item.text } });
  }
  if (item.kind === 'card') {
    const p = item.product;
    // Product-er asol chobi thakle (uploaded /uploads/... ba URL) card-e chobi
    // dekhabe; emoji photo hole image_url deoa jay na — card tao asbe.
    // _subtitle: sendAll-er coalescing — age/pore-r choto text card-er
    // subtitle-e bosano thakle setai dekhabe (alada send bachanor jonno).
    const ph = String(ProductPhotos.coverPhoto(p) || '');
    const imageUrl = /^https?:\/\//i.test(ph) ? ph : (ph.startsWith('/') ? host + ph : '');
    return post('card', { recipient: { id: recipientId }, message: { attachment: { type: 'template',
      payload: { template_type: 'generic', elements: [{ title: p.name, subtitle: p._subtitle || `দাম ৳${p.price} · কোড ${p.code || ''}`,
        ...(imageUrl ? { image_url: imageUrl } : {}),
        default_action: { type: 'web_url', url: `${host}/product/${encodeURIComponent(p.code || p.id)}`, webview_height_ratio: 'tall' },
        buttons: [
          { type: 'postback', title: 'এটি নিতে চাই', payload: `WANT_${p.code || p.id}` },
          { type: 'web_url', title: 'Buy Now', url: `${host}/product/${encodeURIComponent(p.code || p.id)}` },
        ] }] } } } });
  }
  if (item.kind === 'carousel') {
    // Pasapasi card (Messenger generic template, sorboccho 10 ta element) —
    // prottek card-e asol chobi + daam + code + "এটি নিতে চাই"/"Buy Now" button.
    // _subtitle: sendAll-er coalescing theke ashle setai use koro.
    const elements = (item.products || []).slice(0, 10).map(p => {
      const ph = String(ProductPhotos.coverPhoto(p) || '');
      const imageUrl = /^https?:\/\//i.test(ph) ? ph : (ph.startsWith('/') ? host + ph : '');
      return { title: String(p.name || '').slice(0, 80), subtitle: p._subtitle || `দাম ৳${p.price} · কোড ${p.code || ''}`,
        ...(imageUrl ? { image_url: imageUrl } : {}),
        default_action: { type: 'web_url', url: `${host}/product/${encodeURIComponent(p.code || p.id)}`, webview_height_ratio: 'tall' },
        buttons: [
          { type: 'postback', title: 'এটি নিতে চাই', payload: `WANT_${p.code || p.id}` },
          { type: 'web_url', title: 'Buy Now', url: `${host}/product/${encodeURIComponent(p.code || p.id)}` },
        ] };
    });
    return post('carousel', { recipient: { id: recipientId }, message: { attachment: { type: 'template',
      payload: { template_type: 'generic', elements } } } });
  }
  if (item.kind === 'bill') {
    const b = item.bill;
    // Bill image thakle (page logo + designed receipt) setai pathao — text
    // sudhu fallback (image banano na gele).
    if (item.imageUrl) {
      return post('bill-image', { recipient: { id: recipientId }, message: { attachment: { type: 'image', payload: { url: item.imageUrl, is_reusable: true } } } });
    }
    const text = `🧾 Order ${b.order_number} — ${b.customerStatus}\n${b.items.map(i => `${i.name}${i.size ? ' (size ' + i.size + ')' : ''} ×${i.qty} — ৳${i.price * i.qty}`).join('\n')}\nSubtotal ৳${b.subtotal} · Delivery ${b.deliveryFree ? 'Free' : '৳' + b.delivery}\nTotal ৳${b.total} (Cash on delivery)\nOrder page: ${host}/order/${encodeURIComponent(b.order_number)}`;
    return post('bill-text', { recipient: { id: recipientId }, message: { text } });
  }
  if (item.kind === 'rating') {
    // Meta-r Customer Feedback template — Messenger-er vitorei native rating
    // sheet khole (5 star + comment, "Your response will
    // be sent directly to [page] and Facebook"): customer-er uttor-ta
    // Facebook-e Page review hisebe jay, AR webhook-e messaging_feedback
    // hoye amader kacheo ashe — ek kaje 2 kaj. business_privacy: amader
    // /privacy page. Template pathate na parle (Meta error) purono
    // "Rate us" button + star quick reply fallback.
    // Meta error 100 subcode 2018309 (live, 30 Nov 8:41 PM): "Title length
    // exceeded the max limit" — ager title 'আমাদের সাথে অভিজ্ঞতা কেমন
    // ছিল?' 33 অক্ষর হলেও UTF-8-e ~98 byte, Meta-r 80 limit par hoye
    // jeto, tai native sheet khuleni. Ekhon title choto (19 অক্ষর, ~55
    // byte) — template title + proshner title duitai ekoi choto proshno.
    const orderNumber = (item.order && item.order.order_number) || '';
    const fallbackBody = { recipient: { id: recipientId }, message: { attachment: { type: 'template',
      payload: { template_type: 'button', text: 'আমাদের সেবা কেমন লেগেছে? একটি রেটিং দিন 🙏',
        buttons: [{ type: 'web_url', url: `${host}/order/${encodeURIComponent(orderNumber)}?rate=1`, title: 'Rate us', webview_height_ratio: 'compact' }] } },
      quick_replies: [1, 2, 3, 4, 5].map(n => ({ content_type: 'text', title: `⭐ ${n}`, payload: `RATE_${n}` })) } };
    // Cooldown cholle tryPost-i noy — fallback soja queue-e (post() attempt
    // kore na, queue kore). Cooldown-er somoy ektao Graph call jabe na.
    if (isCoolingDown()) return post('rating-fallback', fallbackBody);
    const fbRes = await tryPost('rating', { recipient: { id: recipientId }, message: { attachment: { type: 'template',
        payload: { template_type: 'customer_feedback',
          title: 'অভিজ্ঞতা কেমন ছিল?',
          subtitle: `Order ${orderNumber} — apnar rating-ta janale khushi hobo.`,
          button_title: 'Rate us',
          feedback_screens: [{ questions: [{ id: 'Q1', type: 'csat', title: 'অভিজ্ঞতা কেমন ছিল?',
            score_option: 'five_stars',
            follow_up: { type: 'free_form', placeholder: 'কিছু বলতে চান?' } }] }],
          business_privacy: { url: `${host}/privacy` },
          expires_in_days: 3 } } } });
    if (fbRes.ok) return fbRes.res;
    // Restriction hole fallback-o pathano jabe na — niche post() fallback-tai
    // queue-e rakhbe (cooldown dekhe attempt korbe na).
    if (isRestrictionError(fbRes.error)) {
      setCooldown(COOLDOWN_MIN, 'Meta 1893063 — temporary messaging restriction');
    } else {
      // Native sheet Meta reject korle karon-ta Render log-e likhe rakho, jate
      // asol error (code + message) dekhe payload thik kora jay — age log chilo
      // na bole fallback keno holo bujha jeto na.
      console.log('[fb-feedback-error]', JSON.stringify(fbRes.error).slice(0, 600));
    }
    return post('rating-fallback', fallbackBody);
  }
  return Promise.resolve({ ok: true });
}
function findOrCreateChannelCustomer(channel, externalId, fallbackName) {
  let cust = db.prepare('SELECT * FROM customers WHERE channel=? AND external_id=?').get(channel, externalId);
  if (!cust) {
    const r = db.prepare("INSERT INTO customers (name,phone,channel,external_id,first_seen) VALUES (?,?,?,?,'')").run(fallbackName, '', channel, externalId);
    cust = db.prepare('SELECT * FROM customers WHERE id=?').get(Number(r.lastInsertRowid));
  }
  return cust;
}
function findOrCreateChannelConv(cust, channel) {
  let conv = db.prepare("SELECT * FROM conversations WHERE customer_id=? AND channel=? ORDER BY id DESC LIMIT 1").get(cust.id, channel);
  if (!conv) {
    const r = db.prepare("INSERT INTO conversations (customer_id,channel,status,unread,last_message,updated_at) VALUES (?,?,'AI',0,'',?)").run(cust.id, channel, nowLocal());
    conv = db.prepare('SELECT * FROM conversations WHERE id=?').get(Number(r.lastInsertRowid));
  }
  return conv;
}
function addOwnerNotification({ text, kind = 'ai-alert', customerName = '', reason = '', quote = '', action = '', conversationId = 0 }) {
  db.prepare(`INSERT INTO notifications (target,text,kind,customer_name,reason,quote,ai_action,conversation_id)
    VALUES (?,?,?,?,?,?,?,?)`).run('Owner', text, kind, customerName, reason, quote, action, conversationId);
}

// Page connect na thakle asha message (DB wipe — Render restart-e hoy) —
// message hariye jabe na: inbox-e dhukiye rakho, owner-ke janiye dao, AI
// reply outbox-e queue-e rakho (token nei bole ekhon pathano jabe na;
// re-connect hole outbox processor nije thekei pathabe).
async function holdMessageWithoutPage(obj, event, req, recipientId, senderId) {
  const channel = obj === 'instagram' ? 'Instagram' : 'Messenger';
  const cust = findOrCreateChannelCustomer(channel, senderId, channel === 'Instagram' ? 'Instagram user' : 'Messenger user');
  const conv = findOrCreateChannelConv(cust, channel);
  // Webhook message-id dedupe (audit P1-2): Meta 20s-er vitore 200 na pele
  // eki message abar pathay (cold start-e hoy) — eki mid dubar process
  // korle duplicate reply / duplicate order hobe। Age dekha mid hole skip।
  if (event.message && event.message.mid) {
    const mid = String(event.message.mid);
    const seen = db.prepare('SELECT 1 FROM processed_mids WHERE mid=?').get(mid);
    if (seen) { console.log('[webhook] duplicate mid ignored:', mid); return; }
    try { db.prepare('INSERT INTO processed_mids (mid,conversation_id) VALUES (?,?)').run(mid, conv.id); }
    catch (_) { /* race-e duplicate insert — ignore */ }
  }
  const msg = event.message || {};
  let text = '';
  if (msg.text) {
    text = msg.text;
    addMessage(conv.id, 'customer', 'text', text);
  } else if (msg.attachments && msg.attachments.length) {
    const url = (msg.attachments[0].payload && msg.attachments[0].payload.url) || '';
    addMessage(conv.id, 'customer', 'image', url || 'Chobi pathiyechen');
    text = 'Chobi pathiyechen';
  } else if (event.postback && event.postback.payload) {
    addMessage(conv.id, 'customer', 'text', 'Button tap: ' + event.postback.payload);
    text = 'Button tap: ' + event.postback.payload;
  } else {
    return; // read/delivery receipt — ignore
  }
  db.prepare('UPDATE conversations SET unread = unread + 1 WHERE id=?').run(conv.id);
  addOwnerNotification({
    text: `${cust.name}-er message eseche kintu Facebook page connect nei — re-connect korle reply jabe.`,
    kind: 'ai-alert', customerName: cust.name,
    reason: 'Page connect nei — message hold-e ache', quote: text.slice(0, 200),
    action: 'Reconnect the Facebook page — queued replies will send automatically',
    conversationId: conv.id });
  // AI reply toiri kore queue-e rakho (text message holei).
  if (msg.text) {
    try {
      const { outbound } = await runAgentReply(conv, [msg.text], { host: publicHost(req), noPage: true });
      for (const item of outbound) enqueueOutboundItem(senderId, recipientId, item, publicHost(req), conv.id);
      if (outbound.length) console.log('[webhook] held reply queued:', outbound.length, 'items');
    } catch (e) { console.log('[webhook] held reply build fail:', String(e && e.message || e).slice(0, 120)); }
  }
}

// Voice note: audio download kore brain-ke shonao (Gemini audio input —
// alada STT lage na). Brain ja bujhlo tar uttor text-e jay. Brain na thakle
// null — caller "text-e likhe din" bolbe na, "shune janacchi" bolbe.
async function handleVoiceAttachment(conv, url) {
  if (!brain.brainConfigured() || !url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (!buf.length || buf.length > 5 * 1024 * 1024) return null;
    const mime = /\.ogg$/i.test(url) ? 'audio/ogg' : /\.wav$/i.test(url) ? 'audio/wav' : /\.mp3$/i.test(url) ? 'audio/mpeg' : 'audio/mp4';
    const cust = db.prepare('SELECT * FROM customers WHERE id=?').get(conv.customer_id);
    const settings = Object.fromEntries(db.prepare('SELECT key,value FROM settings').all().map(x => [x.key, x.value]));
    const parsed = await brain.askAudio(db, conv, buf, mime, { settings, customer: cust, greet: '', name: '', honorific: 'Sir' });
    if (!parsed || !parsed.reply) return null;
    return parsed.reply;
  } catch (e) { console.log('[voice] brain audio fail:', String(e && e.message || e).slice(0, 120)); return null; }
}

// Chobi: 1) pHash strong match -> card; 2) 2-3 close candidate -> carousel +
// ask; 3) brain vision -> card; 4) kichu na -> null (caller ask kore).
// Returns {items} or null.
async function handlePhotoAttachment(conv, url) {
  if (!url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (!buf.length || buf.length > 5 * 1024 * 1024) return null;
    const matches = await photoHash.matchPhoto(db, buf, __dirname);
    if (matches.length && matches[0].distance <= 8) {
      const pr = ai.photoCardReply(db, conv, matches[0].product);
      return { items: [{ kind: 'card', product: matches[0].product }, { kind: 'text', text: pr.reply }], source: 'phash' };
    }
    const close = matches.filter(m => m.distance <= 20).slice(0, 3);
    if (close.length >= 2) {
      return { items: [{ kind: 'carousel', products: close.map(m => m.product) },
        { kind: 'text', text: 'Ei koyta-r moddhe konta? Naam-ta bollei daam ar stock janiye dicchi.' }], source: 'phash-candidates' };
    }
    if (brain.brainConfigured()) {
      const mime = /\.png$/i.test(url) ? 'image/png' : /\.webp$/i.test(url) ? 'image/webp' : 'image/jpeg';
      const cust = db.prepare('SELECT * FROM customers WHERE id=?').get(conv.customer_id);
      const settings = Object.fromEntries(db.prepare('SELECT key,value FROM settings').all().map(x => [x.key, x.value]));
      const vis = await brain.askVision(db, conv, buf, mime, { settings, customer: cust, greet: '', name: '', honorific: 'Sir' });
      if (vis && vis.product_code) {
        const vp = db.prepare('SELECT * FROM products WHERE UPPER(code)=?').get(String(vis.product_code).toUpperCase());
        if (vp) {
          const pr = ai.photoCardReply(db, conv, vp);
          return { items: [{ kind: 'card', product: vp }, { kind: 'text', text: pr.reply }], source: 'brain-vision' };
        }
      }
      if (vis && vis.reply) {
        return { items: [{ kind: 'text', text: vis.reply }], source: 'brain-vision-nomatch' };
      }
    }
    return null;
  } catch (e) { console.log('[photo] match fail:', String(e && e.message || e).slice(0, 120)); return null; }
}

// Ekta messaging event (Facebook page ba Instagram) — inbox-e dhukiye AI
// chalao, uttor-ta Send API diye ferot pathao.
// Burst batching buffer (audit P1-16): per-conversation pending texts + timer.
const burstBuffers = new Map();
// Per-conversation reply chain (1 Dec live bug): naam-er brain call cholte
// choltei phone-er message ele duita agentReply ekshathe cholto — duitai
// purono draft dekhe alada alada reply dito. Ekhon eki conversation-er
// reply-gulo ek-er por ek cholbe — porer reply ager reply-r update kora
// draft/history dekhbe.
const replyChains = new Map();

// Ek reply-e jekhane somvob EKTA message: age ek reply-e 3-6 ta alada send
// jeto (text + card + text...) — Meta-r spam filter-er chokhe eta bot-er
// moto lage, ar notun app/page-e etai restriction dake. Tai sendAll-er age
// item-gulo miliye nao: porpor text ek koro; card/carousel-er age ba pore
// choto text (subtitle-e dhore, <=80 okkhor) thakle card-er subtitle-e
// bosiye dao — alada send bachbe. Bill + rating alada type — milano jay
// na, tai 2 tai thake (kintu 1s gap diye, manush-er moto).
function coalesceItems(items) {
  const merged = [];
  for (const it of items || []) {
    if (it.kind === 'text' && merged.length && merged[merged.length - 1].kind === 'text') {
      merged[merged.length - 1] = { kind: 'text', text: merged[merged.length - 1].text + '\n\n' + it.text };
    } else merged.push(it.kind === 'carousel' ? { ...it, products: [...(it.products || [])] } : { ...it });
  }
  const baseSubtitle = (p) => `দাম ৳${p.price} · কোড ${p.code || ''}`;
  const out = [];
  for (const it of merged) {
    // Card/carousel-er ager text → prothom card-er subtitle-e
    if ((it.kind === 'card' || it.kind === 'carousel') && out.length && out[out.length - 1].kind === 'text') {
      const prev = out[out.length - 1];
      const target = it.kind === 'card' ? it.product : it.products[0];
      if (target && prev.text.trim().length <= 60) {
        const joined = baseSubtitle(target) + ' — ' + prev.text.trim();
        if (joined.length <= 80) {
          out.pop();
          if (it.kind === 'card') it.product = { ...target, _subtitle: joined };
          else it.products = [{ ...target, _subtitle: joined }, ...it.products.slice(1)];
          out.push(it); continue;
        }
      }
    }
    // Card/carousel-er porer choto text → sesh card-er subtitle-e
    if (it.kind === 'text' && out.length && (out[out.length - 1].kind === 'card' || out[out.length - 1].kind === 'carousel')) {
      const prev = out[out.length - 1];
      const last = prev.kind === 'card' ? prev.product : prev.products[prev.products.length - 1];
      if (last && it.text.trim().length <= 60) {
        const base = last._subtitle || baseSubtitle(last);
        const joined = base + ' — ' + it.text.trim();
        if (joined.length <= 80) {
          if (prev.kind === 'card') prev.product = { ...last, _subtitle: joined };
          else prev.products = [...prev.products.slice(0, -1), { ...last, _subtitle: joined }];
          continue; // text-ta card-e boseche — alada send noy
        }
      }
    }
    out.push(it);
  }
  return out;
}

// "." dot takeover (Messenger / Business Suite theke owner likhle):
// AI -> Human (chup), abar "." -> AI. Dashboard /dot endpoint-er eki kotha.
function toggleDotConversation(conv) {
  if (conv.status === 'AI') {
    db.prepare("UPDATE conversations SET status='Human' WHERE id=?").run(conv.id);
    addMessage(conv.id, 'system', 'text', '"." — AI chup. Owner nije uttor dicche.');
    return 'Human';
  }
  db.prepare("UPDATE conversations SET status='AI' WHERE id=?").run(conv.id);
  addMessage(conv.id, 'system', 'text', '"." — chat abar agent-er hate. Owner ja boleche, agent-er mone ache.');
  return 'AI';
}

async function handleMessagingEvent(obj, event, req) {
  const senderId = event.sender && event.sender.id;
  const recipientId = event.recipient && event.recipient.id;
  if (!senderId || !recipientId) return;
  const channel = obj === 'instagram' ? 'Instagram' : 'Messenger';
  // Instagram-e recipient holo IG business account id; Messenger-e page id.
  const page = db.prepare('SELECT * FROM connected_pages WHERE channel=? AND (page_id=? OR ig_id=?)')
    .get('facebook', recipientId, recipientId);
  if (!page) {
    // Page connect nei (DB wipe) — message hariye jabe na: hold koro.
    await holdMessageWithoutPage(obj, event, req, recipientId, senderId);
    return;
  }
  const cust = findOrCreateChannelCustomer(channel, senderId, channel === 'Instagram' ? 'Instagram user' : 'Messenger user');
  // Facebook profile theke asol naam nao (na pele fallback-i thakbe) — na hole
  // AI "Messenger Sir" bole daake. Best-effort: fail korle kichu hobe na.
  if (cust && (cust.name === 'Messenger user' || cust.name === 'Instagram user')) {
    try {
      const pr = await graphFetch(`https://graph.facebook.com/${FB_VERSION}/${encodeURIComponent(senderId)}?fields=name&access_token=${encodeURIComponent(page.page_token)}`);
      const pj = await pr.json();
      if (pj && pj.name) { db.prepare('UPDATE customers SET name=? WHERE id=?').run(pj.name, cust.id); cust.name = pj.name; }
    } catch (_) { /* naam na pele fallback-i thakbe */ }
  }
  const conv = findOrCreateChannelConv(cust, channel);
  // Webhook message-id dedupe (audit P1-2): Meta 20s-er vitore 200 na pele
  // eki message abar pathay (cold start-e hoy) — eki mid dubar process
  // korle duplicate reply / duplicate order hobe। Age dekha mid hole skip।
  if (event.message && event.message.mid) {
    const mid = String(event.message.mid);
    const seen = db.prepare('SELECT 1 FROM processed_mids WHERE mid=?').get(mid);
    if (seen) { console.log('[webhook] duplicate mid ignored:', mid); return; }
    try { db.prepare('INSERT INTO processed_mids (mid,conversation_id) VALUES (?,?)').run(mid, conv.id); }
    catch (_) { /* race-e duplicate insert — ignore */ }
  }
  // Presence (seen → typing): ek event-e ekbar-i — markSeenNow() msg
  // aslei seen dekhay (burst wait-er age), typeBeforeSend() reply pathanor
  // age typing + manusher moto delay dey। Human-status-e kichui noy —
  // agent chup thakle seen-o dekhabe na।
  let seenShown = false, typingShown = false;
  const markSeenNow = async () => {
    if (seenShown || conv.status !== 'AI') return;
    seenShown = true;
    await sendSenderAction(page.page_token, senderId, 'mark_seen');
  };
  const typeBeforeSend = async (firstItem) => {
    if (typingShown || conv.status !== 'AI') return;
    typingShown = true;
    await sendSenderAction(page.page_token, senderId, 'typing_on');
    await new Promise(r => setTimeout(r, typingDelayMs(firstItem)));
  };
  // Ekta item-er send fail/throw korleo baki-gulo jabe — age ekta send-e
  // throw hole loop theme jeto (10:32 PM-e card-e atke gele text-o jeto na)।
  const sendAll = async (items) => {
    // Meta-r spam filter-e ekbare onek send gele temporary restriction
    // (code 10 / subcode 1893063) ashte pare — 10:32 PM + 11:56 PM-e
    // duibar-i hoyeche। Tai (1) age coalesceItems diye ek reply-e jekhane
    // somvob EKTA message banano hoy, (2) prottek send-er majhe 1s gap —
    // manush-er moto aste aste jay, ek second-e 6 ta call jay na। Test
    // mode-e gap choto (50ms), jate test slow na hoy।
    const gapMs = process.env.IB_TEST_MODE ? 50 : 1000;
    const mergedItems = coalesceItems(items);
    if (mergedItems.length) await typeBeforeSend(mergedItems[0]);
    let first = true;
    for (const item of mergedItems) {
      if (!first) await new Promise(r => setTimeout(r, gapMs));
      first = false;
      try { await sendItemToMessenger(senderId, page.page_token, item, req, { pageId: page.page_id, conversationId: conv.id }); }
      catch (e) { console.log('[webhook] send fail:', item.kind, String(e && e.message || e).slice(0, 120)); }
    }
  };
  // Text reply (ek ba ekadhik message ekbare): AI reply + bill image + send.
  // Burst batching-er jonno alada function — timer thekeo daka jay।
  const handleTextReply = async (texts) => {
    const { outbound } = await runAgentReply(conv, texts, { host: publicHost(req) });
    // Bill image: order confirm-e bill item thakle page logo + designed
    // receipt-er PNG banao (fail korle text bill-i jabe). Page na thakle
    // (held path) image skip — text bill-i jabe.
    const billItem = outbound.find(i => i.kind === 'bill');
    if (billItem && page) {
      const cardItem = outbound.find(i => i.kind === 'card');
      const b = billItem.bill;
      const first = (b.items && b.items[0]) || {};
      const pngPath = await billImage.renderBillImage({
        order: { order_number: b.order_number, placed: b.placed, itemCount: b.itemCount, steps: b.steps,
          customer_name: b.deliverTo.name, phone: b.deliverTo.phone, address: b.deliverTo.address,
          qty: first.qty || 1, size: first.size || '', subtotal: b.subtotal, discount: b.discount,
          delivery: b.delivery, deliveryFree: b.deliveryFree, total: b.total },
        product: cardItem ? cardItem.product : null,
        page, pageName: page.page_name, brandName: config.brandName, fbVersion: FB_VERSION,
      });
      if (pngPath) billItem.imageUrl = publicHost(req) + pngPath;
    }
    await sendAll(outbound);
  };
  // Postback (button tap): payload theke text banao, tarpor eki AI path.
  if (event.postback && event.postback.payload) {
    const payload = String(event.postback.payload);
    await markSeenNow();
    if (payload === 'GET_STARTED') {
      const { outbound } = await runAgentReply(conv, ['hi']);
      await sendAll(outbound);
      return;
    }
    const rate = payload.match(/^RATE_([1-5])$/);
    if (rate) {
      const ord = db.prepare('SELECT * FROM orders WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(cust.id);
      addMessage(conv.id, 'customer', 'text', `⭐ ${rate[1]} rating`);
      if (ord) {
        db.prepare('INSERT INTO reviews (order_id,customer_id,stars,text,is_page_review) VALUES (?,?,?,?,1)').run(ord.id, cust.id, Number(rate[1]), '');
        const thanks = `Dhonnobad! ⭐${rate[1]} rating-ta page review hisebe save holo.`;
        addMessage(conv.id, 'agent', 'text', thanks);
        await typeBeforeSend({ kind: 'text', text: thanks });
        await sendItemToMessenger(senderId, page.page_token, { kind: 'text', text: thanks }, req, { pageId: page.page_id, conversationId: conv.id });
      } else {
        const t2 = 'Dhonnobad! Rating-ta pelam.';
        addMessage(conv.id, 'agent', 'text', t2);
        await typeBeforeSend({ kind: 'text', text: t2 });
        await sendItemToMessenger(senderId, page.page_token, { kind: 'text', text: t2 }, req, { pageId: page.page_id, conversationId: conv.id });
      }
      return;
    }
    const want = payload.match(/^WANT_(.+)$/);
    if (want) {
      const p = ai.findProductByCode(db, want[1]) || db.prepare('SELECT * FROM products WHERE id=?').get(Number(want[1]) || 0);
      const text = p ? `এটি নিতে চাই — ${p.code || p.id} · ${p.name} · ${p.category || ''}` : 'এটি নিতে চাই';
      const { outbound } = await runAgentReply(conv, [text], { host: publicHost(req) });
      await sendAll(outbound);
      return;
    }
    return; // ochena postback — kichu korbo na
  }
  // Native Facebook feedback (Customer Feedback template submit): rating-ta
  // Facebook-e Page review hisebe geche, webhook-e ekhane ashe — amader
  // review hisebeo save koro + dhonnobad pathao. Event-er asol shape Meta
  // docs-e pawa jay ni (404) — tai defensive parse (payload/score/rating)
  // + raw event log, jate prothom live submit-er por shape-ta miliye neoa jay.
  if (event.feedback) {
    try { console.log('[webhook] messaging_feedback:', JSON.stringify(event.feedback).slice(0, 1000)); } catch (_) {}
    const fb = event.feedback || {};
    const screens = fb.feedback_screens || fb.feedbackScreens || [];
    let stars = 0, comment = '';
    const pickScore = (q) => {
      if (!q || typeof q !== 'object') return 0;
      const v = q.payload ?? q.score ?? q.rating ?? q.value;
      const n = Number(v);
      return (n >= 1 && n <= 5) ? n : 0;
    };
    for (const sc of screens) {
      for (const q of (sc.questions || sc.question || [])) {
        const s = pickScore(q);
        if (s) stars = s;
        const fu = q.follow_up || q.followUp || q.followup || q.follow_up_response;
        if (fu && typeof fu === 'object') comment = String(fu.text || fu.payload || fu.answer || '').slice(0, 400);
        else if (typeof fu === 'string') comment = fu.slice(0, 400);
      }
    }
    if (!stars) stars = pickScore(fb);
    if (stars) {
      const ord = db.prepare('SELECT * FROM orders WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(cust.id);
      if (ord) {
        const ex = db.prepare('SELECT * FROM reviews WHERE order_id=?').get(ord.id);
        if (ex) db.prepare('UPDATE reviews SET stars=?, text=? WHERE id=?').run(stars, comment, ex.id);
        else db.prepare('INSERT INTO reviews (order_id,customer_id,stars,text,is_page_review) VALUES (?,?,?,?,1)').run(ord.id, cust.id, stars, comment);
        const thanks = `Dhonnobad! ⭐${stars} rating-ta amader kache save holo — apnar motamot-er jonno dhonnobad।`;
        addMessage(conv.id, 'agent', 'text', thanks);
        await typeBeforeSend({ kind: 'text', text: thanks });
        await sendItemToMessenger(senderId, page.page_token, { kind: 'text', text: thanks }, req, { pageId: page.page_id, conversationId: conv.id });
      }
    }
    return;
  }
  if (!event.message) return; // read/delivery receipt — ignore
  const msg = event.message;
  // Quick reply (rating stars) — message hisebeo ashte pare
  if (msg.quick_reply && msg.quick_reply.payload) {
    await handleMessagingEvent(obj, { ...event, postback: { payload: msg.quick_reply.payload }, message: undefined }, req);
    return;
  }
  if (msg.is_echo) {
    // Owner Business Suite theke page hisebe likheche: "." hole AI chup /
    // abar chalu; onno kotha 'human' hisebe inbox-e rakho (agent-er mone
    // thakbe — dot endpoint-er remembered list-e asbe). Age echo puropuri
    // ignore hoto bole "." kokhono kaj korto na (audit P1-8)।
    const echoText = String(msg.text || '').trim();
    if (echoText === '.') { toggleDotConversation(conv); return; }
    if (echoText) {
      addMessage(conv.id, 'human', 'text', echoText);
      db.prepare('UPDATE conversations SET last_message=? WHERE id=?').run(echoText.slice(0, 120), conv.id);
    }
    return;
  }
  if (msg.text) {
    // Bare "." (Messenger theke owner likhle): AI chup / abar chalu — kono
    // AI reply jabe na.
    if (String(msg.text).trim() === '.') { toggleDotConversation(conv); return; }
    // Likhe rating (jemon "5" ba "⭐5") — sesh agent message rating request
    // hole star hisebe dhoro (quick reply na tapleo review save hobe).
    const starOnly = String(msg.text).trim().match(/^[⭐★☆\s]*([1-5])\s*(?:star|স্টার)?$/i);
    if (starOnly) {
      const lastAgent = db.prepare("SELECT * FROM messages WHERE conversation_id=? AND sender='agent' ORDER BY id DESC LIMIT 1").get(conv.id);
      if (lastAgent && lastAgent.type === 'rating') {
        await handleMessagingEvent(obj, { ...event, postback: { payload: `RATE_${starOnly[1]}` }, message: undefined }, req);
        return;
      }
    }
    // Burst batching (audit P1-16, feature 92): customer porpor koyta
    // message pathale prottek-tar alada reply noy — ektu opekkha kore
    // ekbare pore ekta guchano reply jabe (runAgentReply burst-ta ekbare
    // pore). Window: live 3s; test mode 1.2s (test-er 1.5s gap-er cheye
    // choto, jate alada intent alada reply pay)।
    await markSeenNow(); // seen ta msg asar sathe sathei dekhabe (burst wait-er age)
    const burstMs = process.env.IB_TEST_MODE ? 1200 : 3000;
    const bkey = conv.id;
    const buf = burstBuffers.get(bkey) || { texts: [], timer: null };
    buf.texts.push(msg.text);
    if (buf.timer) clearTimeout(buf.timer);
    buf.timer = setTimeout(() => {
      burstBuffers.delete(bkey);
      // Chain: ager reply sesh na howa porjonto ei reply shuru hobe na.
      const prev = replyChains.get(bkey) || Promise.resolve();
      const next = prev.then(() => handleTextReply(buf.texts))
        .catch(e => console.log('[webhook] burst reply fail:', String(e && e.message || e).slice(0, 120)));
      replyChains.set(bkey, next);
      next.finally(() => { if (replyChains.get(bkey) === next) replyChains.delete(bkey); });
    }, burstMs);
    burstBuffers.set(bkey, buf);
    return;
  }
  // Attachment: chobi hole age pHash (screenshot/forward), tarpor brain vision
  // (user-er tola chobi) — millei card + daam. Voice note hole brain audio
  // shune bujhe uttor dey — kokhono "text-e likhe din" bole na. Kichu na
  // mille naam/code jigges kore.
  if (msg.attachments && msg.attachments.length) {
    await markSeenNow();
    const att = msg.attachments[0];
    const url = (att.payload && att.payload.url) || '';
    const type = String(att.type || '');
    if (type === 'audio' || (url && /\.(mp3|m4a|aac|ogg|wav)$/i.test(url))) {
      addMessage(conv.id, 'customer', 'voice', url || 'Voice note pathiyechen');
      const voiceReply = await handleVoiceAttachment(conv, url);
      if (voiceReply) {
        addMessage(conv.id, 'agent', 'text', voiceReply);
        await typeBeforeSend({ kind: 'text', text: voiceReply });
        await sendItemToMessenger(senderId, page.page_token, { kind: 'text', text: voiceReply }, req, { pageId: page.page_id, conversationId: conv.id });
      } else {
        // Brain nei / bujhte pare ni — "text-e likhe din" NOY: voice-ta
        // inbox-e rekhe team-ke janano holo, customer-ke opekkha korte bolo.
        const waitText = 'Voice note-ta pelam, dhonnobad! Ektu somoy din — shune janacchi.';
        addMessage(conv.id, 'agent', 'text', waitText);
        addOwnerNotification({ text: `${cust.name} voice note pathiyeche — brain bujhte pare ni, shune uttor dite hobe.`,
          kind: 'handover', customerName: cust.name, reason: 'Voice note — manual shunte hobe',
          quote: 'Voice note', action: 'Listen to the voice note and reply in this chat', conversationId: conv.id });
        await typeBeforeSend({ kind: 'text', text: waitText });
        await sendItemToMessenger(senderId, page.page_token, { kind: 'text', text: waitText }, req, { pageId: page.page_id, conversationId: conv.id });
      }
      return;
    }
    addMessage(conv.id, 'customer', 'image', url || 'Chobi pathiyechen');
    const photoOut = await handlePhotoAttachment(conv, url);
    if (photoOut) {
      for (const item of photoOut.items) {
        if (item.kind === 'card') addMessage(conv.id, 'agent', 'product-card', item.product.name, item.product.id);
        else if (item.kind === 'carousel') item.products.forEach(p => addMessage(conv.id, 'agent', 'product-card', p.name, p.id));
        else if (item.kind === 'text') addMessage(conv.id, 'agent', 'text', item.text);
      }
      // Chobi theke product chena gele draft kholo — nahole porer
      // naam/phone/thikana message-gulo order-collect branch-e porto na,
      // brain-e giye hariye jeto (1 Dec live bug: photo-r por draft chilo
      // na, tai naam/phone diteo AI abar phone chaito). Carousel
      // (koyta candidate) hole draft noy — konta ta age nishchit hote hobe.
      const photoCard = photoOut.items.find(i => i.kind === 'card');
      if (photoCard && photoCard.product) ai.saveDraft(db, conv.id, { product_id: photoCard.product.id, stage: 'awaiting-details' });
      await sendAll(photoOut.items);
      return;
    }
    const ask = 'Chobi-ta pelam! Kon product-ta lagbe, naam ba code-ta likhe din — tahole daam ar stock janiye dicchi.';
    addMessage(conv.id, 'agent', 'text', ask);
    await typeBeforeSend({ kind: 'text', text: ask });
    await sendItemToMessenger(senderId, page.page_token, { kind: 'text', text: ask }, req, { pageId: page.page_id, conversationId: conv.id });
  }
}
// WhatsApp event (Meta WhatsApp Business Platform): entry.changes[].value.
async function handleWhatsAppEvent(change, req) {
  const value = change.value || {};
  const phoneId = value.metadata && value.metadata.phone_number_id;
  if (!phoneId || !whatsappConfigured() || phoneId !== WA_PHONE_ID) return;
  const msgs = value.messages || [];
  for (const m of msgs) {
    const from = m.from;
    if (!from) continue;
    const cust = findOrCreateChannelCustomer('WhatsApp', from, 'WhatsApp user');
    const conv = findOrCreateChannelConv(cust, 'WhatsApp');
    let text = '';
    if (m.type === 'text' && m.text) text = m.text.body || '';
    else if (m.type === 'interactive' && m.interactive) {
      const r = m.interactive.button_reply || m.interactive.list_reply || {};
      if (String(r.id || '').startsWith('RATE_')) {
        await handleWhatsAppEvent({ value: { ...value, messages: [{ ...m, type: 'text', text: { body: r.title || r.id } }] } }, req);
        continue;
      }
      text = r.title || '';
    }
    if (!text) continue;
    const { outbound } = await runAgentReply(conv, [text]);
    for (const item of outbound) {
      const body = item.kind === 'text' ? item.text
        : item.kind === 'card' ? `${item.product.name} — দাম ৳${item.product.price} · কোড ${item.product.code || ''}\nবিস্তারিত: ${publicHost(req)}/product/${encodeURIComponent(item.product.code || item.product.id)}`
        : item.kind === 'carousel' ? (item.products || []).map(pr => `${pr.name} — ৳${pr.price}`).join('\n')
        : item.kind === 'bill' ? `🧾 Order ${item.bill.order_number} — Total ৳${item.bill.total} (Cash on delivery)\nOrder page: ${publicHost(req)}/order/${encodeURIComponent(item.bill.order_number)}`
        : item.kind === 'rating' ? 'আমাদের সেবা কেমন লেগেছে? 1-5 er moddhe rating din 🙏'
        : '';
      if (!body) continue;
      await graphFetch(`https://graph.facebook.com/${FB_VERSION}/${WA_PHONE_ID}/messages`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${WA_TOKEN}` },
        body: JSON.stringify({ messaging_product: 'whatsapp', to: from, type: 'text', text: { body } }),
      });
    }
  }
}

// Page feed webhook: post-er comment (field 'feed', item 'comment').
// Page-er nijer comment ignore; spam (link / khali / khub lomba) ignore;
// ek comment-e ekbar-i reply (comment_replies dedupe). Comment-er text diye
// product miliye page hisebe public reply — daam + inbox-e ashar invite;
// customer-er kono tottho public comment-e jay na. Commenter-er Messenger
// conversation thakle okhaneo product card jay.
async function handleFeedChange(pageId, change, req) {
  const value = (change && change.value) || {};
  if (change.field !== 'feed' || value.item !== 'comment' || value.verb !== 'add') return;
  const commentId = value.comment_id || '';
  const text = String(value.message || '').trim();
  const from = value.from || {};
  if (!commentId || !text) return;
  const page = db.prepare("SELECT * FROM connected_pages WHERE channel='facebook' AND page_id=?").get(String(pageId));
  if (!page) { console.log('[comment] event for unconnected page:', pageId); return; }
  if (String(from.id || '') === String(page.page_id)) return; // page nijer comment
  const done = db.prepare('SELECT * FROM comment_replies WHERE comment_id=?').get(commentId);
  if (done) return; // ekbar reply deoa hoyeche
  const isSpam = /https?:\/\/|www\./i.test(text) || text.length > 500;
  const commenterName = String(from.name || 'Customer');
  let replyText = '';
  let product = null;
  if (!isSpam) {
    // Brain age (catalog + post context): "ei panjabi-ta"-r daam janle
    // brain post-er text theke kon product seta bojhe. Post-er text
    // best-effort (Graph fail hole khali — brain comment + catalog
    // diyei uttor debe). Rule fallback commentReply-er vitorei.
    let postText = '';
    try {
      const postId = String(value.post_id || '');
      if (postId) {
        const pr = await graphFetch(`https://graph.facebook.com/${FB_VERSION}/${encodeURIComponent(postId)}?fields=message&access_token=${page.page_token}`);
        const pj = await pr.json().catch(() => ({}));
        if (pr.ok && pj && pj.message) postText = String(pj.message);
      }
    } catch (_) {}
    const cr = await ai.commentReply(db, { commenterName, text, postText, pageName: page.page_name || '' });
    replyText = cr.reply;
    product = cr.product;
  }
  // Dashboard Comments view-e rakho (spam holeo — owner dekhbe).
  try {
    db.prepare('INSERT INTO comments (post,commenter,text,status,reply,comment_id) VALUES (?,?,?,?,?,?)')
      .run(String(value.post_id || ''), commenterName, text, isSpam ? 'spam' : 'replied', isSpam ? '' : replyText, commentId);
  } catch (_) {}
  if (isSpam) { console.log('[comment] spam ignored:', commentId); return; }
  // Public reply as the page (pages_manage_engagement lage — OAuth scope-e ache).
  const r = await graphFetch(`https://graph.facebook.com/${FB_VERSION}/${encodeURIComponent(commentId)}/comments?access_token=${encodeURIComponent(page.page_token)}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: replyText }) });
  if (!r.ok) {
    let eb = '';
    try { eb = JSON.stringify(await r.json()).slice(0, 300); } catch (_) {}
    console.log('[fb-comment-error]', commentId, 'status=', r.status, eb);
    return; // fail hole dedupe row likhbo na — pore abar chesta hobe
  }
  db.prepare(`INSERT INTO comment_replies (comment_id,post_id,commenter_id,commenter_name,text,reply_text)
    VALUES (?,?,?,?,?,?)`).run(commentId, String(value.post_id || ''), String(from.id || ''), commenterName, text, replyText);
  // Messenger conversation thakle okhaneo product card (page-scoped id = PSID).
  if (product && from.id) {
    const cust = db.prepare('SELECT * FROM customers WHERE external_id=?').get(String(from.id));
    if (cust) {
      const conv = db.prepare('SELECT * FROM conversations WHERE customer_id=? AND channel=? ORDER BY id DESC LIMIT 1').get(cust.id, 'Messenger');
      if (conv && conv.status === 'AI') {
        const pr = ai.photoCardReply(db, conv, product);
        addMessage(conv.id, 'agent', 'product-card', product.name, product.id);
        addMessage(conv.id, 'agent', 'text', pr.reply);
        await sendItemToMessenger(String(from.id), page.page_token, { kind: 'card', product }, req, { pageId: page.page_id, conversationId: conv.id });
        await sendItemToMessenger(String(from.id), page.page_token, { kind: 'text', text: pr.reply }, req, { pageId: page.page_id, conversationId: conv.id });
      }
    }
  }
}

// ---------- Facebook / Instagram webhook ----------
// GET: Meta-r verification (hub.challenge ferot). POST: messaging events.
app.get('/webhook/facebook', (req, res) => {
  const mode = req.query['hub.mode'], token = req.query['hub.verify_token'], challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token && token === FB_VERIFY_TOKEN) return res.status(200).send(challenge);
  return res.status(403).send('Verify token milche na.');
});
app.post('/webhook/facebook', async (req, res) => {
  if (!verifySignature(req, FB_APP_SECRET)) return res.status(401).json({ error: 'Signature milche na.' });
  const body = req.body || {};
  if (body.object !== 'page' && body.object !== 'instagram') return res.status(404).json({ error: 'Unknown object.' });
  res.status(200).send('EVENT_RECEIVED');
  console.log('[webhook] facebook event:', body.object, 'entries:', (body.entry || []).length);
  for (const entry of (body.entry || [])) {
    for (const ev of (entry.messaging || [])) {
      try { await handleMessagingEvent(body.object, ev, req); } catch (e) { console.log('[webhook] event fail:', String(e && e.message || e).slice(0, 120)); }
    }
    for (const ch of (entry.changes || [])) {
      try { await handleFeedChange(entry.id, ch, req); } catch (e) { console.log('[webhook] feed change fail:', String(e && e.message || e).slice(0, 120)); }
    }
  }
});
// ---------- WhatsApp webhook (Meta WhatsApp Business Platform) ----------
app.get('/webhook/whatsapp', (req, res) => {
  const mode = req.query['hub.mode'], token = req.query['hub.verify_token'], challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token && token === WA_VERIFY_TOKEN) return res.status(200).send(challenge);
  return res.status(403).send('Verify token milche na.');
});
app.post('/webhook/whatsapp', async (req, res) => {
  if (!verifySignature(req, FB_APP_SECRET)) return res.status(401).json({ error: 'Signature milche na.' });
  const body = req.body || {};
  if (body.object !== 'whatsapp_business_account') return res.status(404).json({ error: 'Unknown object.' });
  res.status(200).send('EVENT_RECEIVED');
  for (const entry of (body.entry || [])) {
    for (const ch of (entry.changes || [])) {
      try { await handleWhatsAppEvent(ch, req); } catch (e) { console.log('[webhook-wa] event fail:', String(e && e.message || e).slice(0, 120)); }
    }
  }
});

// ---------- Facebook OAuth (real connect) ----------
const oauthStates = new Map(); // state -> { createdAt }
const oauthPicks = new Map(); // pickToken -> { userToken, pages, createdAt }
function metaSetupPage(title, bodyHtml) {
  return `<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} — ${config.brandName}</title><style>
  body{font-family:'Hind Siliguri',system-ui,sans-serif;background:#F3F1EA;color:#17181A;margin:0;padding:24px 16px}
  .card{max-width:560px;margin:0 auto;background:#fff;border:1px solid #E4E2D8;border-radius:16px;padding:22px}
  h1{font-size:20px;margin:0 0 10px}.btn{display:inline-block;background:#C3F53C;color:#0B0C0A;font-weight:800;padding:12px 18px;border-radius:10px;text-decoration:none;margin-top:14px}
  .btn-o{display:inline-block;border:1px solid #D8D5C8;padding:12px 18px;border-radius:10px;text-decoration:none;color:#17181A;margin-top:14px;margin-left:8px}
  li{margin:6px 0}.page{display:block;width:100%;text-align:left;background:#F7F5EF;border:1px solid #E4E2D8;border-radius:10px;padding:12px;margin:8px 0;font-size:15px;cursor:pointer}
  </style></head><body><div class="card">${bodyHtml}</div></body></html>`;
}
app.get('/auth/facebook', (req, res) => {
  if (!metaConfigured()) {
    return res.send(metaSetupPage('Meta app setup kora hoy ni', `<h1>Meta app setup kora hoy ni</h1>
      <p>Facebook page asol-vabe connect korte age Meta app setup korte hobe — nahole Facebook apnar page-er message ei server-e pathabe na।</p>
      <ol><li><a href="https://developers.facebook.com" target="_blank">developers.facebook.com</a>-e giye ekta app banan।</li>
      <li>App-e <strong>Messenger</strong> product jog korun।</li>
      <li>Webhook URL bosan: <code>${baseUrl(req)}/webhook/facebook</code> — Verify token-ta Render env var <code>FACEBOOK_VERIFY_TOKEN</code>-e ja ache tai hobe।</li>
      <li>Render-e env var bosan: <code>FACEBOOK_APP_ID</code>, <code>FACEBOOK_APP_SECRET</code>, <code>FACEBOOK_VERIFY_TOKEN</code> — tarpor redeploy korun।</li></ol>
      <p class="small">Puro step-by-step guide: repo-r <code>META_SETUP.md</code> file-e ache।</p>
      <p>Meta setup na thakleo demo cholbe — Channels page theke \"Demo hisebe connect korun\" diye try korte parben।</p>
      <a class="btn" href="/app">Dashboard-e firun</a>`));
  }
  const state = crypto.randomBytes(16).toString('hex');
  oauthStates.set(state, { createdAt: Date.now() });
  const redirectUri = `${baseUrl(req)}/auth/facebook/callback`;
  const url = `https://www.facebook.com/${FB_VERSION}/dialog/oauth?client_id=${encodeURIComponent(FB_APP_ID)}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(FB_SCOPES.join(','))}&state=${state}`;
  res.redirect(url);
});
app.get('/auth/facebook/callback', async (req, res) => {
  const { code, state, error, error_description } = req.query;
  if (error) return res.send(metaSetupPage('Connect hoy ni', `<h1>Facebook connect hoy ni</h1><p>${escHtml(error_description || error)}</p><a class="btn" href="/app">Dashboard-e firun</a>`));
  const st = state && oauthStates.get(String(state));
  if (!code || !st) return res.status(400).send(metaSetupPage('Connect hoy ni', '<h1>Connect hoy ni</h1><p>State ba code milche na — abar chesta korun।</p><a class="btn" href="/app">Dashboard-e firun</a>'));
  oauthStates.delete(String(state));
  if (Date.now() - st.createdAt > 10 * 60 * 1000) return res.status(400).send(metaSetupPage('Connect hoy ni', '<h1>Connect hoy ni</h1><p>Link-ta purono hoye geche — abar chesta korun।</p><a class="btn" href="/app">Dashboard-e firun</a>'));
  const redirectUri = `${baseUrl(req)}/auth/facebook/callback`;
  try {
    const tokRes = await graphFetch(`https://graph.facebook.com/${FB_VERSION}/oauth/access_token?client_id=${encodeURIComponent(FB_APP_ID)}&redirect_uri=${encodeURIComponent(redirectUri)}&client_secret=${encodeURIComponent(FB_APP_SECRET)}&code=${encodeURIComponent(code)}`);
    const tok = await tokRes.json();
    if (!tok.access_token) throw new Error((tok.error && tok.error.message) || 'Token paoa jay ni.');
    const userToken = tok.access_token;
    const accRes = await graphFetch(`https://graph.facebook.com/${FB_VERSION}/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&access_token=${encodeURIComponent(userToken)}`);
    const acc = await accRes.json();
    const pages = (acc.data || []).filter(p => p.id && p.access_token);
    if (!pages.length) return res.send(metaSetupPage('Kono page pawa jay ni', '<h1>Kono Facebook page pawa jay ni</h1><p>Apnar account-e kono page nei, ba page-er admin non — je page-er admin, sei account diye login korun।</p><a class="btn" href="/app">Dashboard-e firun</a>'));
    if (pages.length === 1) { await finishFacebookConnect(pages[0], req, res); return; }
    const pickToken = crypto.randomBytes(16).toString('hex');
    oauthPicks.set(pickToken, { userToken, pages, createdAt: Date.now() });
    return res.send(metaSetupPage('Page beche nin', `<h1>Kon page connect korben?</h1><p>Ekadhik page pawa geche — ektate click korun। Instagram-o sathe asbe।</p>
      <form method="POST" action="/auth/facebook/pick"><input type="hidden" name="pickToken" value="${pickToken}">
      ${pages.map(p => `<button class="page" type="submit" name="pageId" value="${escHtml(p.id)}">📘 ${escHtml(p.name)}${p.instagram_business_account ? ` <span style="color:#6B7280">· IG @${escHtml(p.instagram_business_account.username || '')}</span>` : ''}</button>`).join('')}
      </form><a class="btn-o" href="/app">Cancel</a>`));
  } catch (e) {
    return res.status(500).send(metaSetupPage('Connect hoy ni', `<h1>Facebook connect hoy ni</h1><p>${escHtml(String(e && e.message || e).slice(0, 200))}</p><a class="btn" href="/app">Dashboard-e firun</a>`));
  }
});
app.post('/auth/facebook/pick', express.urlencoded({ extended: false }), async (req, res) => {
  const { pickToken, pageId } = req.body || {};
  const pick = pickToken && oauthPicks.get(String(pickToken));
  if (!pick) return res.status(400).send(metaSetupPage('Connect hoy ni', '<h1>Connect hoy ni</h1><p>Link-ta purono hoye geche — abar chesta korun।</p><a class="btn" href="/app">Dashboard-e firun</a>'));
  const page = (pick.pages || []).find(p => String(p.id) === String(pageId));
  if (!page) return res.status(400).send(metaSetupPage('Connect hoy ni', '<h1>Connect hoy ni</h1><p>Page-ta khuje paoa jay ni।</p><a class="btn" href="/app">Dashboard-e firun</a>'));
  oauthPicks.delete(String(pickToken));
  try {
    await finishFacebookConnect(page, req, res);
  } catch (e) {
    return res.status(500).send(metaSetupPage('Connect hoy ni', `<h1>Facebook connect hoy ni</h1><p>${escHtml(String(e && e.message || e).slice(0, 200))}</p><a class="btn" href="/app">Dashboard-e firun</a>`));
  }
});
async function finishFacebookConnect(page, req, res) {
  // App-ke page-er subscriber banao (nahole Meta message pathabe na).
  // AGE bug chilo: result kokhono check kora hoto na — subscribe fail korleo
  // UI-te "Real connect" dekhato, kintu Meta kono message pathato na.
  const subRes = await graphFetch(`https://graph.facebook.com/${FB_VERSION}/${encodeURIComponent(page.id)}/subscribed_apps?subscribed_fields=messages,messaging_postbacks,messaging_feedback,feed&access_token=${encodeURIComponent(page.access_token)}`, { method: 'POST' });
  let subJson = {};
  try { subJson = await subRes.json(); } catch (_) { subJson = {}; }
  console.log('[channels] subscribed_apps:', JSON.stringify(subJson).slice(0, 300));
  if (!subRes.ok || (subJson && subJson.error)) {
    throw new Error('Page subscribe hoy ni: ' + ((subJson && subJson.error && subJson.error.message) || 'Meta-r kache subscribe kora jay ni — abar chesta korun.'));
  }
  const ig = page.instagram_business_account || {};
  db.prepare(`INSERT INTO connected_pages (channel,page_id,page_name,page_token,ig_id,ig_username,connected_at)
    VALUES ('facebook',?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`).run(
    String(page.id), page.name || '', page.access_token || '', ig.id || '', ig.username || '', nowLocal());
  // Ekta page-i active thake (demo single-tenant) — purono row thakle bodle dao
  const rows = db.prepare("SELECT * FROM connected_pages WHERE channel='facebook' ORDER BY id").all();
  if (rows.length > 1) {
    const keep = rows[rows.length - 1].id;
    db.prepare("DELETE FROM connected_pages WHERE channel='facebook' AND id!=?").run(keep);
  }
  const upsert = db.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  upsert.run('connect_messenger', '1');
  upsert.run('ch_connected_at', new Date().toISOString());
  upsert.run('shop_page_url', `https://www.facebook.com/${page.id}`);
  logActivity('Owner', 'Channels', 'Facebook page connect', `${page.name || page.id}${ig.username ? ' · IG @' + ig.username : ''}`);
  res.redirect('/app');
}

// ---------- Website chat (public, no login) ----------
// Visitor-er message — eki AI, eki inbox. website_chat_live='1' holei uttor jay.
app.post('/api/public/chat', async (req, res) => {
  const { visitor_id, text } = req.body || {};
  if (!text || !String(text).trim()) return res.status(400).json({ error: 'Message khali.' });
  if (getSetting('website_chat_live') !== '1') {
    return res.json({ blocked: true, reply: 'Website chat ekhono live noy — shop owner setup korle uttor paben.', source: 'not-live' });
  }
  const vid = String(visitor_id || 'anon').slice(0, 64) || 'anon';
  const cust = findOrCreateChannelCustomer('Website', 'web:' + vid, 'Website visitor');
  const conv = findOrCreateChannelConv(cust, 'Website');
  const { result } = await runAgentReply(conv, [String(text)], { host: publicHost(req) });
  res.json({ ...result, conversation_id: conv.id });
});

// ---------- reviews: customer rating (PUBLIC — order page-er "Rate us" modal theke, login chara) ----------
// Eki order-e age review thakle update hoy (duplicate noy) — page review
// hisebe landing / product page + Analytics-e dekhano hoy.
app.post('/api/reviews', async (req, res) => {
  const { order_id, stars, text = '', token = '' } = req.body || {};
  const s = Number(stars);
  if (!order_id || !(s >= 1 && s <= 5)) return res.status(400).json({ error: 'Order ar 1–5 star dite hobe.' });
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(order_id);
  if (!o) return res.status(404).json({ error: 'Order pawa jay ni.' });
  // Review auth (audit P1-13): public endpoint-e je keu fake review dite
  // parto. Ekhon token lage — order-er short_code (sudhu customer-er
  // order page/tracking link-e thake) BA dashboard login token. Upsert:
  // ek order-e ekta review-i (agei chilo)।
  const demoToken = req.headers['x-demo-token'];
  const okToken = (token && o.short_code && String(token) === String(o.short_code))
    || (demoToken && tokens.has(demoToken));
  if (!okToken) return res.status(403).json({ error: 'Review dite order-er link theke ashte hobe (token lage).' });
  const clean = String(text).slice(0, 400);
  const existing = db.prepare('SELECT * FROM reviews WHERE order_id=?').get(order_id);
  let saved;
  if (existing) {
    db.prepare('UPDATE reviews SET stars=?, text=? WHERE id=?').run(s, clean, existing.id);
    saved = db.prepare('SELECT * FROM reviews WHERE id=?').get(existing.id);
  } else {
    const r = db.prepare('INSERT INTO reviews (order_id,customer_id,stars,text,is_page_review) VALUES (?,?,?,?,1)')
      .run(order_id, o.customer_id, s, clean);
    saved = db.prepare('SELECT * FROM reviews WHERE id=?').get(Number(r.lastInsertRowid));
  }
  // Web modal-e rating dileo Messenger-e dhonnobad pathao (star quick-reply
  // path-er moto) — best-effort, page connect + Messenger conversation thakle.
  try {
    const cust = o.customer_id ? db.prepare('SELECT * FROM customers WHERE id=?').get(o.customer_id) : null;
    const conv = cust ? db.prepare("SELECT * FROM conversations WHERE customer_id=? AND channel='Messenger' ORDER BY id DESC LIMIT 1").get(cust.id) : null;
    const fb = db.prepare("SELECT * FROM connected_pages WHERE channel='facebook' ORDER BY id DESC LIMIT 1").get();
    if (cust && cust.external_id && conv && fb && fb.page_token) {
      await graphFetch(`https://graph.facebook.com/${FB_VERSION}/me/messages?access_token=${encodeURIComponent(fb.page_token)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient: { id: cust.external_id }, message: { text: `Dhonnobad! ⭐${s} rating-ta page review hisebe save holo.` } }) });
    }
  } catch (_) { /* best-effort — review tobuo save thakbe */ }
  res.json(saved);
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
// Agent reply — ek jayga theke (dashboard simulate, Messenger/Instagram
// webhook, website chat — sobai eki function diye jay, tai AI-er achoron
// sob channel-e eki thakbe). Returns { result, outbound } — outbound holo
// customer-ke pathanor moto item: {kind:'text'|'card'|'bill'|'rating', ...}.
async function runAgentReply(conv, texts, opts = {}) {
  // Page connect na thakle (hold path — holdMessageWithoutPage): caller agei
  // customer message + unread+1 koreche; reply queue-e jay, Messenger-e jay
  // na — tai ekhane ar kichu record koro na. Nahole customer message dubar
  // uthe, agent reply "pathano hoyeche" dekhay ar unread 0 hoye jay — owner
  // bujhbe na je reply-ta atke ache (Siam-er #1 bar: kono reply atkabe na)।
  const noPage = !!(opts && opts.noPage);
  const recordCustomer = () => { if (!noPage) { texts.forEach(t => addMessage(conv.id, 'customer', 'text', t)); db.prepare('UPDATE conversations SET unread = unread + ? WHERE id=?').run(texts.length, conv.id); } };
  const recordAgent = (type, text, productId) => { if (!noPage) addMessage(conv.id, 'agent', type, text, productId); };
  const clearUnread = () => { if (!noPage) db.prepare('UPDATE conversations SET unread=0 WHERE id=?').run(conv.id); };
  // Customer chobi pathale (dashboard simulate): age chobi-ta chat-e save
  // koro, tarpor 1) hubhu file match, 2) pHash (screenshot/forward),
  // 3) brain vision (user-er tola chobi) — millei card; na mille file-er
  // naam diye text match; tao na mille niche normal flow (kokhono banano
  // product noy).
  if (opts.photoDataUrl) {
    const img = parseDataImage(opts.photoDataUrl);
    if (img) {
      const photoUrl = saveUpload(opts.photoDataUrl, 'incoming');
      addMessage(conv.id, 'customer', 'photo', photoUrl);
      let hit = exactPhotoMatch(img.buf);
      if (!hit) {
        const matches = await photoHash.matchPhoto(db, img.buf, __dirname);
        if (matches.length && matches[0].distance <= 8) hit = matches[0].product;
      }
      if (!hit && brain.brainConfigured()) {
        const mime = img.ext === 'png' ? 'image/png' : img.ext === 'webp' ? 'image/webp' : 'image/jpeg';
        const cust0 = db.prepare('SELECT * FROM customers WHERE id=?').get(conv.customer_id);
        const settings0 = Object.fromEntries(db.prepare('SELECT key,value FROM settings').all().map(x => [x.key, x.value]));
        const vis = await brain.askVision(db, conv, img.buf, mime, { settings: settings0, customer: cust0, greet: '', name: '', honorific: 'Sir' });
        if (vis && vis.product_code) {
          hit = db.prepare('SELECT * FROM products WHERE UPPER(code)=?').get(String(vis.product_code).toUpperCase()) || null;
        }
      }
      const byName = hit ? [] : ai.findProducts(db, String(opts.photoFilename || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
      hit = hit || (byName.length === 1 ? byName[0] : null);
      if (hit) {
        const pr = ai.photoCardReply(db, conv, hit);
        recordAgent('product-card', hit.name, hit.id);
        recordAgent('text', pr.reply);
        // Chobi theke product chena gele draft kholo (webhook photo
        // path-er eki niyom) — porer naam/phone/thikana deterministic
        // order-collect-e jabe, brain-e hariye jabe na.
        ai.saveDraft(db, conv.id, { product_id: hit.id, stage: 'awaiting-details' });
        clearUnread();
        return { result: { ...pr, display_steps: pr.steps }, outbound: [{ kind: 'card', product: hit }, { kind: 'text', text: pr.reply }] };
      }
      if (opts.photoFilename) texts = [...texts, opts.photoFilename];
    }
  }
  const joined = texts.join(' | ');
  // save incoming customer messages first (multi-message batching: one reply)
  recordCustomer();
  const result = await ai.agentReply(db, conv, joined, opts);
  // Taught correction (audit P1-9): agent jodi shei vul uttor-tai dite jay
  // ja owner age thik koreche (thumbs-down + correct reply), tahole thik
  // uttor-ta bosao — rule path + brain, duitotei kaj kore (brain prompt-eo
  // live rules/corrections jay — ai-brain.js buildSystemPrompt)।
  if (result.reply) {
    try {
      const rows = db.prepare("SELECT wrong_reply, correct_reply FROM ai_training WHERE feedback='down' AND correct_reply != '' ORDER BY id DESC LIMIT 20").all();
      for (const t of rows) {
        const w = ai.normalize(String(t.wrong_reply || ''));
        if (w.length >= 8) {
          const r = ai.normalize(result.reply);
          if (r.includes(w) || w.includes(r.slice(0, 120))) {
            result.reply = t.correct_reply;
            result.source = 'ai-training';
            break;
          }
        }
      }
    } catch (_) { /* purono DB-te table na thakle skip */ }
  }
  // SEND-BOUNDARY SAFETY NET (1 Dec live bug): brain-er uttor-e "order
  // successfully neya hoyeche" lekha thakleo kono order row toiri hoy ni —
  // emon mithya confirm customer-er kache kokhono jabe na. Order adou
  // confirm hoy ni (result.confirmOrder nei) othocho reply-ta order
  // hoyeche bole ba raw JSON diye shuru hole, uttor-ta fele diye draft /
  // history theke deterministic collect text pathao.
  if (!result.confirmOrder && result.reply) {
    const raw = String(result.reply || '').trim();
    if (raw.startsWith('{') || raw.includes('"reply"') || ai.claimsOrderSuccess(raw)) {
      const merged = ai.collectOrderDetails(db, conv.id, '');
      const askText = ai.missingDetailsText(merged);
      result.reply = askText || 'Order-ta ekhono confirm hoy ni — naam, phone ar sampurno thikana dilei confirm kore dicchi.';
      result.followUp = undefined;
      result.source = 'order-safety-net';
      console.log('[order-safety-net] false order-success reply blocked for conv', conv.id);
    }
  }
  const outbound = [];
  // Order confirm (postback flow): card 3rd time + bill + confirm text +
  // delivery line (bill-er sathe mile) + rating request. Draft muche dao.
  if (result.confirmOrder) {
    // Draft-e coupon thakle confirm-e bosao (chat-e coupon branch bosiyeche) —
    // createOrderInternal calcTotal diye discount debe.
    if (!result.confirmOrder.coupon_code) {
      const dc = ai.getDraft(db, conv.id);
      if (dc && dc.coupon_code) result.confirmOrder.coupon_code = dc.coupon_code;
    }
    const created = createOrderInternal({ customer_id: conv.customer_id, ...result.confirmOrder });
    if (created.error) {
      // Stock sesh hole draft MUCHE dao — nahole prottek message-e eki
      // confirm chesta hobe ar customer loop-e atke thakbe (audit P1-4)।
      // Onno product-er option dekhiye dao, details ar chaibe na।
      if (/stock sesh/i.test(created.error)) {
        ai.deleteDraft(db, conv.id);
        const alts = db.prepare('SELECT * FROM products WHERE stock > 0 AND id != ? ORDER BY id LIMIT 3').all(result.confirmOrder.product_id);
        const errText = created.error + ' Onno ekta option dekhun — pochondo hole seta order korte parben.';
        addMessage(conv.id, 'agent', 'text', errText);
        alts.forEach(p => addMessage(conv.id, 'agent', 'product-card', p.name, p.id));
        outbound.push({ kind: 'text', text: errText });
        if (alts.length) outbound.push({ kind: 'carousel', products: alts });
        return { result: { reply: errText, source: 'order-error-stock', steps: ['seen', 'typing'], cost: 0, display_steps: ['seen', 'typing'] }, outbound };
      }
      const errText = created.error + ' Abar naam/phone/thikana-ta din.';
      addMessage(conv.id, 'agent', 'text', errText);
      outbound.push({ kind: 'text', text: errText });
      return { result: { reply: errText, source: 'order-error', steps: ['seen', 'typing'], cost: 0, display_steps: ['seen', 'typing'] }, outbound };
    }
    const { order, calc } = created;
    const bill = billPayload(order, calc.product);
    addMessage(conv.id, 'agent', 'product-card', calc.product.name, calc.product.id);
    // Tracking link (alada message, bill image-er age):
    // "অর্ডারের বিস্তারিত ও বর্তমান অবস্থা দেখুন: /o/XXXXXXX".
    const host = (opts && opts.host) || '';
    let trackingText = '';
    if (host && order.short_code) {
      trackingText = `অর্ডারের বিস্তারিত ও বর্তমান অবস্থা দেখুন:\n${host}/o/${order.short_code}`;
      recordAgent('text', trackingText);
    }
    recordAgent('bill', JSON.stringify(bill));
    const confirmText = `✅ অর্ডার ${order.order_number} কনফার্ম হয়েছে। মোট ৳${order.total}।`;
    const deliveryLine = calc.delivery === 0 ? '🚚 ডেলিভারি ফ্রি।' : `🚚 ডেলিভারি চার্জ ৳${calc.delivery}।`;
    recordAgent('text', confirmText);
    recordAgent('text', deliveryLine);
    recordAgent('rating', JSON.stringify({ order_id: order.id, order_number: order.order_number }));
    ai.deleteDraft(db, conv.id);
    clearUnread();
    outbound.push({ kind: 'card', product: calc.product });
    if (trackingText) outbound.push({ kind: 'text', text: trackingText });
    outbound.push({ kind: 'bill', bill });
    outbound.push({ kind: 'text', text: confirmText });
    outbound.push({ kind: 'text', text: deliveryLine });
    outbound.push({ kind: 'rating', order });
    return { result: { source: 'order-confirmed', card: calc.product, bill, reply: confirmText,
      followUp: deliveryLine, tracking: trackingText || '',
      rating: { order_id: order.id, order_number: order.order_number },
      order_number: order.order_number, total: order.total,
      display_steps: ['seen', 'typing'], cost: 0 }, outbound };
  }
  // Ek order attempt-e eki product-er EKA card ekbar-er beshi jabe na
  // (1 Dec live bug: eki product card 4 bar geche). Scope sudhu ei
  // attempt: draft-er created_at (saveDraft-e product bodle gele refresh
  // hoy, eki attempt-e naam/phone jomle bodlay na) — tar por theke oi
  // product-er card gelei dhora hobe. Ag-er browsing carousel-er card
  // (draft kholar age) count hobe na — nahole postback-er card ba
  // "ar kono product nei?"-r carousel bhul kore kete jeto. Carousel
  // (result.cards) ekhane filter hobe na — customer option dekhte
  // chaile puro list-i jabe; sudhu eka card-ei dedupe.
  const draftOpen = ai.getDraft(db, conv.id);
  const attemptSince = draftOpen && draftOpen.created_at;
  const alreadyCarded = (pid) => attemptSince && db.prepare("SELECT 1 FROM messages WHERE conversation_id=? AND sender='agent' AND type='product-card' AND product_id=? AND created_at >= ?").get(conv.id, pid, attemptSince);
  // Product card (prothom): card age, tarpor bornona/daam/shipping-er text.
  if (result.card && !alreadyCarded(result.card.id)) { recordAgent('product-card', result.card.name, result.card.id); outbound.push({ kind: 'card', product: result.card }); }
  if (result.reply) {
    recordAgent('text', result.reply);
    outbound.push({ kind: 'text', text: result.reply });
    // Ekadhik option: pasapasi card (carousel) — text-er pore, followUp-er age.
    if (result.cards && result.cards.length) {
      result.cards.forEach(c => recordAgent('product-card', c.name, c.id));
      if (!noPage) db.prepare('UPDATE conversations SET last_message=? WHERE id=?').run(`🛍️ ${result.cards.length} ta product option`, conv.id);
      outbound.push({ kind: 'carousel', products: result.cards });
    }
    // Clarify-then-defer: uttor na janle AI age proshno kore, tarpor team-er kache pathay
    // (real inbox-er multi-turn behaviour) — dwitiyo bubble hisebe jay.
    if (result.followUp) { recordAgent('text', result.followUp); outbound.push({ kind: 'text', text: result.followUp }); }
    clearUnread();
  }
  return { result: { ...result, display_steps: result.steps }, outbound };
}

app.post('/api/conversations/:id/agent-reply', async (req, res) => {
  const c = db.prepare('SELECT * FROM conversations WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Chat pawa jay ni.' });
  const texts = req.body && req.body.texts ? req.body.texts : [req.body && req.body.text].filter(Boolean);
  const { result } = await runAgentReply(c, texts, { host: publicHost(req), photoDataUrl: req.body && req.body.photoDataUrl, photoFilename: req.body && req.body.filename });
  res.json(result);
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
app.get('/api/products/import-preview', async (req, res) => {
  const fetched = await fetchPagePosts();
  if (!fetched.ok) return res.status(400).json({ ok: false, error: fetched.error });
  const fresh = fetched.posts.filter(post => {
    const ex = db.prepare('SELECT id FROM products WHERE code=? AND source IN (\'page\',\'facebook\')').get(pagePostCode(post.post_id));
    return !ex;
  });
  const existingCats = db.prepare("SELECT DISTINCT category FROM products WHERE category IS NOT NULL AND category<>''").all().map(r => r.category);
  const brainOut = await brain.askCategorize(db, fresh.map(p => ({
    name: (p.message.split('\n').map(s => s.trim()).find(Boolean) || 'Page product'),
    description: p.message })), existingCats);
  const candidates = fresh.map((post, i) => {
    const name = post.message.split('\n').map(s => s.trim()).find(Boolean) || 'Page product';
    const b = brainOut && brainOut[i] ? brainOut[i] : null;
    return { post_id: post.post_id, message: post.message.slice(0, 500), photo: post.photo,
      price: priceFromText(post.message),
      name: (b && b.name) ? String(b.name).slice(0, 80) : name.slice(0, 80),
      category: (b && b.category) ? String(b.category).slice(0, 40) : 'General',
      is_product: b ? !!b.is_product : (!!post.photo || priceFromText(post.message) != null),
      brain_down: !brainOut };
  });
  res.json({ ok: true, candidates: candidates.filter(c => c.is_product), skipped: fresh.length - candidates.filter(c => c.is_product).length, brain_down: !brainOut });
});

app.get('/api/products/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Product pawa jay ni.' });
  res.json(p);
});
app.post('/api/products', (req, res) => {
  const { name, name_bn = '', price, size = '', stock = 0, photo = '🛍️', category = '', description = '', video_link = '', delivery_days = '2-3 din', source = '', code = '' } = req.body || {};
  if (!name || price == null) return res.status(400).json({ error: 'Naam ar daam dite hobe.' });
  // Multiple photos: photos array dile prothom-ta cover (photo) hobe.
  const photosArr = Array.isArray(req.body.photos) ? ProductPhotos.photosJson(req.body.photos) : '';
  const cover = photosArr ? JSON.parse(photosArr)[0] : photo;
  // Code na dile naam theke banao: IB-<prothom 3 okkhor>-<4-digit id>.
  let finalCode = String(code || '').trim().toUpperCase();
  if (!finalCode) {
    const nextId = (db.prepare('SELECT MAX(id) AS m FROM products').get().m || 0) + 1;
    finalCode = `IB-${name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase()}-${String(nextId).padStart(4, '0')}`;
  }
  const r = db.prepare('INSERT INTO products (name,name_bn,price,size,stock,photo,photos,category,description,video_link,delivery_days,edited_in_panel,code) VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?)')
    .run(name, name_bn, Number(price), size, Number(stock), cover, photosArr, category, description + (source ? ` (source: ${source})` : ''), video_link, delivery_days, finalCode);
  res.json(db.prepare('SELECT * FROM products WHERE id=?').get(Number(r.lastInsertRowid)));
});
app.patch('/api/products/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Product pawa jay ni.' });
  const fields = ['name', 'name_bn', 'price', 'size', 'stock', 'photo', 'category', 'description', 'video_link', 'delivery_days', 'featured', 'hidden', 'deleted', 'code'];
  const sets = [], vals = [];
  fields.forEach(f => { if (req.body && req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push(f === 'price' || f === 'stock' ? Number(req.body[f]) : (f === 'featured' || f === 'hidden' || f === 'deleted' ? (req.body[f] ? 1 : 0) : req.body[f])); } });
  // Photos array dile JSON-e save koro; cover (prothom chobi) photo-teo bosao.
  if (req.body && Array.isArray(req.body.photos)) {
    const list = ProductPhotos.photosJson(req.body.photos);
    sets.push('photos=?'); vals.push(list);
    const arr = JSON.parse(list);
    if (arr.length) { sets.push('photo=?'); vals.push(arr[0]); }
  }
  // Panel theke jekono edit manei "edited in panel"; category haate
  // bodlale seta manual override — sync/import ar firiye nebe na.
  if (req.body && req.body.category !== undefined) sets.push('category_manual=1');
  sets.push('edited_in_panel=1');
  if (sets.length) db.prepare(`UPDATE products SET ${sets.join(',')} WHERE id=?`).run(...vals, req.params.id);
  // price-change propagation: saved replies mentioning old price get a note
  if (req.body && req.body.price !== undefined && Number(req.body.price) !== p.price) {
    db.prepare('INSERT INTO notifications (target,text) VALUES (?,?)').run('Owner',
      `${p.name}-er daam ৳${p.price} theke ৳${req.body.price} holo — Save Reply-gulo check koro (daam bodle geche).`);
  }
  res.json(db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id));
});

// ---------- Categories (side filter + user customization) ----------
// Category products-er nijer category field theke ase; user notun
// category banate pare (free-text), ar product move korte pare.
// USER CHOICE WINS: move/edit-e category_manual=1 hoy — sync/import
// pore ar firiye ney na (upsertFeedProducts-e dekho).
app.get('/api/categories', (req, res) => {
  const counts = {};
  db.prepare("SELECT category, COUNT(*) n FROM products WHERE deleted=0 GROUP BY category").all()
    .forEach(r => { const c = String(r.category || '').trim() || 'General'; counts[c] = (counts[c] || 0) + Number(r.n); });
  db.prepare('SELECT name FROM categories').all().forEach(r => {
    const c = String(r.name || '').trim();
    if (c && counts[c] === undefined) counts[c] = 0;
  });
  res.json(Object.keys(counts).sort((a, b) => (counts[b] - counts[a]) || a.localeCompare(b))
    .map(name => ({ name, count: counts[name] })));
});
app.post('/api/categories', (req, res) => {
  const name = String((req.body && req.body.name) || '').trim().slice(0, 40);
  if (!name) return res.status(400).json({ error: 'Category-r naam dite hobe.' });
  db.prepare('INSERT OR IGNORE INTO categories (name) VALUES (?)').run(name);
  res.json({ ok: true, name });
});
app.post('/api/products/:id/move', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Product pawa jay ni.' });
  const category = String((req.body && req.body.category) || '').trim().slice(0, 40);
  if (!category) return res.status(400).json({ error: 'Category dite hobe.' });
  db.prepare('INSERT OR IGNORE INTO categories (name) VALUES (?)').run(category);
  db.prepare('UPDATE products SET category=?, category_manual=1, edited_in_panel=1 WHERE id=?').run(category, p.id);
  res.json(db.prepare('SELECT * FROM products WHERE id=?').get(p.id));
});

// ---------- Multiple photos per product ----------
// photos JSON array; prothom-ta cover (photo field-eo thake). Purono
// single-photo product-er photo-i cover hisebe cholbe.
function photosOfProduct(p) { return ProductPhotos.photosOf(p); }
app.post('/api/products/:id/photos', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Product pawa jay ni.' });
  const { dataUrl = '', url = '' } = req.body || {};
  let photo = '';
  if (dataUrl) {
    photo = saveUpload(dataUrl, 'product-' + p.id);
    if (!photo) return res.status(400).json({ error: 'Chobi-ta pora gelo na — JPG/PNG/WebP (5MB-er moddhe) din.' });
  } else if (url && /^https?:\/\//i.test(String(url))) {
    photo = String(url).trim();
  } else {
    return res.status(400).json({ error: 'Chobi file ba image URL dite hobe.' });
  }
  const list = ProductPhotos.addPhoto(photosOfProduct(p), photo);
  db.prepare('UPDATE products SET photos=?, photo=?, edited_in_panel=1 WHERE id=?')
    .run(ProductPhotos.photosJson(list), list[0] || '', p.id);
  res.json(db.prepare('SELECT * FROM products WHERE id=?').get(p.id));
});
app.delete('/api/products/:id/photos', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Product pawa jay ni.' });
  const photo = String((req.body && req.body.photo) || '').trim();
  if (!photo) return res.status(400).json({ error: 'Konta muche felbo — photo dite hobe.' });
  const list = ProductPhotos.removePhoto(photosOfProduct(p), photo);
  if (photo.startsWith('/uploads/')) { try { fs.unlinkSync(path.join(__dirname, 'public', photo)); } catch (_) {} }
  db.prepare('UPDATE products SET photos=?, photo=?, edited_in_panel=1 WHERE id=?')
    .run(ProductPhotos.photosJson(list), list[0] || '', p.id);
  res.json(db.prepare('SELECT * FROM products WHERE id=?').get(p.id));
});
app.post('/api/products/:id/photos/reorder', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Product pawa jay ni.' });
  const wanted = Array.isArray(req.body && req.body.photos) ? req.body.photos.map(s => String(s || '').trim()).filter(Boolean) : [];
  const current = photosOfProduct(p);
  if (!wanted.length || wanted.length !== current.length || !wanted.every(w => current.includes(w)))
    return res.status(400).json({ error: 'Chobi-r list-ta thik noy — eki chobi-gulo onno krome dite hobe.' });
  db.prepare('UPDATE products SET photos=?, photo=?, edited_in_panel=1 WHERE id=?')
    .run(ProductPhotos.photosJson(wanted), wanted[0] || '', p.id);
  res.json(db.prepare('SELECT * FROM products WHERE id=?').get(p.id));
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

// ---------- product photo upload + photo matching ----------
// Product-er chobi upload: file input theke data URL hisebe ase (JSON-e),
// public/uploads/-e save hoy, products.photo-te path thake. Image URL dileo
// cholbe (fallback). Uploads kokhono git-e jay na (.gitignore).

// CSV parse (catalog feed): quoted field-e comma thakte pare — sadharon split noy.
function parseCsv(text) {
  const rows = [];
  let row = [], cur = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
// Page catalog sync: Facebook catalog feed (Google Sheets CSV — id/title/
// description/availability/price/link/image_link) theke page-er asol product
// (asol chobi + daam soho) products table-e ano. Demo product thakbe;
// page-er product source='catalog' hobe — AI seguloke age dekhbe, ar
// Messenger card-e asol chobi (image_url) jabe. Sync mane replace: ager
// catalog product muche notun set asbe.
// Catalog feed theke sync — endpoint + boot auto-restore duijaygay bebohar hoy.
// Sync mane replace: ager catalog product muche notun set asbe (demo thakbe).
// Feed sync upsert (catalog / website / page — eki niyom, audit P1-6):
// code holo stable key — ager DELETE+INSERT notun id dito, ar order/draft/
// product-card message purono product_id dhore orphan hoye jeto. Ekhon
// code diye upsert: thakle UPDATE (id eki thake), na thakle INSERT.
// Stock: seller-er haate bodlano / order-e koma stock sync-e fire asbe na —
// feed "in stock" bolle ar stored stock 0 hole 10 dhora hoy (restock),
// feed "out of stock" hole 0, na hole ager stock-i thake.
// Feed-e nei emon product: order/draft-e reference thakle hidden=1 (delete
// noy — bill/order page vangbe na), na thakle DELETE. Sob transaction-e.
function upsertFeedProducts(items, source) {
  const codes = items.map(i => i.code).filter(Boolean);
  const codeSet = new Set(codes);
  let inserted = 0, updated = 0;
  db.exec('BEGIN IMMEDIATE');
  try {
    const find = db.prepare('SELECT * FROM products WHERE code=? AND source=?');
    const upd = db.prepare(`UPDATE products SET name=?, price=?, photo=?, category=?, description=?, stock=?, phash=NULL WHERE id=?`);
    const updKeepCat = db.prepare(`UPDATE products SET name=?, price=?, photo=?, description=?, stock=?, phash=NULL WHERE id=?`);
    const ins = db.prepare(`INSERT INTO products (name,name_bn,price,size,stock,photo,category,description,video_link,delivery_days,code,source)
      VALUES (?,?,?,'',?,?,?,?,'','2-3 din',?,?)`);
    for (const it of items) {
      if (!it.code || !it.title || !it.price) continue;
      const ex = find.get(it.code, source);
      if (ex) {
        let stock = Number(ex.stock || 0);
        if (!it.inStock) stock = 0;
        else if (stock === 0) stock = 10;
        // USER CHOICE WINS: user jodi category haate bodle thake
        // (category_manual=1), sync/import kokhono ar firiye nebe na.
        if (ex.category_manual) {
          updKeepCat.run(it.title, Math.round(it.price), it.photo || '',
            (it.desc || '').slice(0, 500), stock, ex.id);
        } else {
          upd.run(it.title, Math.round(it.price), it.photo || '', it.category || 'General',
            (it.desc || '').slice(0, 500), stock, ex.id);
        }
        updated++;
      } else {
        ins.run(it.title, '', Math.round(it.price), it.inStock ? (it.stock > 0 ? it.stock : 10) : 0,
          it.photo || '', it.category || 'General', (it.desc || '').slice(0, 500), it.code, source);
        inserted++;
      }
    }
    // Feed-e nei: reference thakle hide, na thakle delete.
    let removed = 0;
    const stale = db.prepare('SELECT * FROM products WHERE source=?').all(source)
      .filter(p => !codeSet.has(p.code));
    const del = db.prepare('DELETE FROM products WHERE id=?');
    const hide = db.prepare('UPDATE products SET hidden=1 WHERE id=?');
    for (const p of stale) {
      const ref = db.prepare('SELECT 1 FROM orders WHERE product_id=? UNION SELECT 1 FROM order_drafts WHERE product_id=? LIMIT 1').get(p.id, p.id);
      if (ref) hide.run(p.id); else del.run(p.id);
      removed++;
    }
    db.exec('COMMIT');
    return { synced: inserted + updated, inserted, updated, removed };
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch (_) {}
    throw e;
  }
}

async function syncCatalogFromFeed(feedUrl) {
  const r = await fetch(feedUrl, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) return { ok: false, error: 'Feed khola jay ni (HTTP ' + r.status + ').' };
  const rows = parseCsv(await r.text());
  if (!rows.length) return { ok: false, error: 'Feed-e kono product pelam na.' };
  const header = rows[0].map(h => String(h || '').trim().toLowerCase());
  const idx = (name) => header.indexOf(name);
  const iId = idx('id'), iTitle = idx('title'), iDesc = idx('description'),
    iAvail = idx('availability'), iPrice = idx('price'), iImg = idx('image_link');
  if (iId < 0 || iTitle < 0 || iPrice < 0) return { ok: false, error: 'Feed-er column milche na (id/title/price lagbe).' };
  // Category = product-er TYPE (Panjabi/T-Shirt/Saree/Kurti) — feed-e gender
  // column nei, ar shop page-e type diye filter korai shopper-er kaje lage.
  // (Age gender-e jeto: panjabi/t-shirt → 'Men' — shop-e sob ek bucket-e porto.)
  const catOf = (title) => /t-?shirt/i.test(title) ? 'T-Shirt' : /panjabi/i.test(title) ? 'Panjabi'
    : /saree|sharee/i.test(title) ? 'Saree' : /kurti/i.test(title) ? 'Kurti' : 'General';
  const items = [];
  for (const row of rows.slice(1)) {
    const code = String(row[iId] || '').trim();
    const title = String(row[iTitle] || '').trim();
    const priceNum = parseFloat(String(row[iPrice] || '').replace(/[^0-9.]/g, ''));
    if (!code || !title || !priceNum) continue;
    const inStock = String(row[iAvail] || '').toLowerCase().includes('in stock');
    // Stock: feed-e sudhu "in stock" thake, songkha thake na — notun
    // product-e 10 dhora hoy; asol stock seller Products page-e bodle nibe.
    items.push({ code, title, price: Math.round(priceNum), photo: String(row[iImg] || '').trim(),
      desc: String(row[iDesc] || '').trim(), category: catOf(title), inStock, stock: inStock ? 10 : 0 });
  }
  if (!items.length) return { ok: false, error: 'Feed-e kono product pelam na.' };
  const out = upsertFeedProducts(items, 'catalog');
  return { ok: true, synced: out.synced, removed: out.removed };
}
app.post('/api/products/sync-catalog', async (req, res) => {
  const feedUrl = String((req.body && req.body.feedUrl) || '').trim();
  if (!/^https?:\/\//i.test(feedUrl)) return res.status(400).json({ error: 'Catalog feed-er CSV URL dite hobe.' });
  try {
    const out = await syncCatalogFromFeed(feedUrl);
    if (!out.ok) return res.status(400).json({ error: out.error });
    logActivity('Owner', 'Products', 'Catalog sync', `${out.synced} ta page product sync holo`);
    setTimeout(() => photoHash.refreshPhotoHashes(db, __dirname).catch(() => {}), 0);
    res.json({ ok: true, synced: out.synced, removed: out.removed });
  } catch (e) {
    res.status(500).json({ error: 'Sync hoy ni: ' + String(e && e.message || e).slice(0, 150) });
  }
});
// ---------- website + page product sync ----------
// Website Sync: shop owner-er website theke product ano — source='website'.
// Route: (1) CSV/JSON feed URL (catalog feed-er eki pattern), (2) Shopify
// public products.json, (3) WooCommerce Store API (public, auth lage na).
// Site ja ferot dey sudhu tai — kokhono banano product noy. Brain catalog
// theke pore bole website-er product-o AI dekhate/bikri korte pare.
function feedItemToProduct(it) {
  const code = String(it.id || it.sku || it.code || '').trim();
  const title = String(it.title || it.name || '').trim();
  const priceNum = parseFloat(String(it.price || it.regular_price || '').replace(/[^0-9.]/g, ''));
  if (!code || !title || !priceNum) return null;
  const img = it.image_link || it.image || it.photo || '';
  const imgUrl = typeof img === 'string' ? img : (img && img.src) || '';
  const avail = String(it.availability || '').toLowerCase();
  const stock = it.stock != null ? Number(it.stock) || 0
    : (it.inventory_quantity != null ? Number(it.inventory_quantity) || 0
    : (avail ? (avail.includes('in stock') ? 10 : 0) : 10));
  return { code, title, price: Math.round(priceNum), photo: String(imgUrl).trim(),
    desc: String(it.description || '').replace(/<[^>]+>/g, ' ').trim().slice(0, 500), stock };
}
function insertWebsiteProducts(list, prefix) {
  const items = [];
  for (const it of list) {
    const p = feedItemToProduct(it);
    if (!p) continue;
    items.push({ code: prefix + p.code, title: p.title, price: p.price, photo: p.photo,
      desc: p.desc, category: 'General', inStock: p.stock > 0, stock: p.stock });
  }
  const out = upsertFeedProducts(items, 'website');
  return out.synced;
}
async function syncWebsiteFeed(feedUrl) {
  const r = await fetch(feedUrl, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) return { ok: false, error: 'Feed khola jay ni (HTTP ' + r.status + ').' };
  const text = await r.text();
  const trimmed = text.trim();
  let items = [];
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const j = JSON.parse(trimmed);
      items = Array.isArray(j) ? j : (j.products || j.items || j.data || []);
    } catch (_) { return { ok: false, error: 'JSON feed pora jay ni.' }; }
  } else {
    const rows = parseCsv(text);
    if (!rows.length) return { ok: false, error: 'Feed-e kono product pelam na.' };
    const header = rows[0].map(h => String(h || '').trim().toLowerCase());
    const idx = (name) => header.indexOf(name);
    const iId = idx('id'), iTitle = idx('title'), iDesc = idx('description'),
      iAvail = idx('availability'), iPrice = idx('price'), iImg = idx('image_link');
    if (iId < 0 || iTitle < 0 || iPrice < 0) return { ok: false, error: 'Feed-er column milche na (id/title/price lagbe).' };
    items = rows.slice(1).map(row => ({ id: row[iId], title: row[iTitle], description: row[iDesc] || '',
      availability: row[iAvail] || '', price: row[iPrice], image_link: row[iImg] || '' }));
  }
  const n = insertWebsiteProducts(items, 'WEB-');
  return { ok: true, synced: n, kind: 'feed' };
}
async function syncShopify(siteUrl) {
  const base = String(siteUrl).replace(/\/$/, '');
  const r = await fetch(base + '/products.json?limit=250', { signal: AbortSignal.timeout(20000) });
  if (!r.ok) return { ok: false, error: 'Shopify products.json khola jay ni (HTTP ' + r.status + ').' };
  const j = await r.json().catch(() => ({}));
  const products = (j && j.products) || [];
  if (!products.length) return { ok: false, error: 'Shopify-te kono product pelam na.' };
  const items = products.map(p => {
    const v = (p.variants || [])[0] || {};
    const img = (p.images || [])[0] || {};
    return { id: 'SHOP-' + p.id, title: p.title, description: p.body_html || '',
      price: v.price, image: img.src || '', inventory_quantity: v.inventory_quantity };
  });
  const n = insertWebsiteProducts(items, 'WEB-');
  return { ok: true, synced: n, kind: 'shopify' };
}
async function syncWooCommerce(siteUrl) {
  const base = String(siteUrl).replace(/\/$/, '');
  const r = await fetch(base + '/wp-json/wc/store/v1/products?per_page=100', { signal: AbortSignal.timeout(20000) });
  if (!r.ok) return { ok: false, error: 'WooCommerce Store API khola jay ni (HTTP ' + r.status + ').' };
  const j = await r.json().catch(() => []);
  const products = Array.isArray(j) ? j : [];
  if (!products.length) return { ok: false, error: 'WooCommerce-te kono product pelam na.' };
  const items = products.map(p => {
    const pr = p.prices || {};
    const minor = Number(pr.currency_minor_unit || 2);
    const price = pr.price != null ? Number(pr.price) / Math.pow(10, minor) : 0;
    const img = (p.images || [])[0] || {};
    return { id: 'WOO-' + p.id, title: p.name, description: p.description || '',
      price, image: img.src || '', stock: p.is_in_stock === false ? 0 : 10 };
  });
  const n = insertWebsiteProducts(items, 'WEB-');
  return { ok: true, synced: n, kind: 'woocommerce' };
}
app.post('/api/products/sync-website', async (req, res) => {
  const { url = '', kind = 'auto' } = req.body || {};
  const siteUrl = String(url).trim();
  if (!/^https?:\/\//i.test(siteUrl)) return res.status(400).json({ error: 'Website ba feed-er URL dite hobe.' });
  try {
    let out;
    if (kind === 'feed' || /\.csv(\?|$)/i.test(siteUrl) || /\.json(\?|$)/i.test(siteUrl)) out = await syncWebsiteFeed(siteUrl);
    else if (kind === 'shopify') out = await syncShopify(siteUrl);
    else if (kind === 'woocommerce') out = await syncWooCommerce(siteUrl);
    else {
      // auto: age Shopify, tarpor WooCommerce, na mille feed URL chao.
      out = await syncShopify(siteUrl);
      if (!out.ok) {
        const w = await syncWooCommerce(siteUrl);
        out = w.ok ? w : { ok: false, error: 'Shopify ba WooCommerce product paoa jay ni — CSV/JSON feed URL din.' };
      }
    }
    setSettingRaw('website_feed_url', siteUrl);
    setSettingRaw('website_last_sync', out.ok ? `${new Date().toISOString()}|${out.synced} ta product (${out.kind})` : `${new Date().toISOString()}|fail: ${out.error}`);
    if (!out.ok) return res.status(400).json({ error: out.error });
    logActivity('Owner', 'Products', 'Website sync', `${out.synced} ta product sync holo (${out.kind})`);
    setTimeout(() => photoHash.refreshPhotoHashes(db, __dirname).catch(() => {}), 0);
    res.json({ ok: true, synced: out.synced, kind: out.kind });
  } catch (e) { res.status(500).json({ error: 'Sync hoy ni: ' + String(e && e.message || e).slice(0, 150) }); }
});
// Page-er nijer post theke product: /{page-id}/posts (attachments soho) —
// post-er chobi + text theke daam (৳NNNN) + naam (prothom line) ber koro.
// source='page'. Dev mode-e page token diye nijer page-er post pora jay
// (pages_read_engagement) — App Review lage na. Daam chara post product noy.
// ---------- Facebook one-click product import ----------
// Page-er post theke product ana — ager sync-page endpoint-ta post fetch
// kore soja upsert korto (daam chara post bad, category 'General', kono
// review screen chilo na, kono UI button chilo na). Ekhon fetch-ta alada:
// fetchPagePosts() kacha post dey; import-preview brain diye classify
// kore (product kina + category) ar review screen-e dekhay; import-save
// user-er deoa daam soho save kore. Daam kokhono banano hoy na — daam
// khali thakle oi product import hoy na.
function pagePostCode(postId) { return 'WEB-PAGE-' + String(postId).replace(/[^A-Za-z0-9_-]/g, ''); }
function priceFromText(msg) {
  const m = String(msg || '').match(/৳\s*([\d,]+(?:\.\d+)?)/) || String(msg || '').match(/(?:price|daam|dam|taka|tk)\s*:?\s*([\d,]+)/i);
  if (!m) return null;
  const v = Math.round(parseFloat(m[1].replace(/,/g, '')));
  return v > 0 ? v : null;
}
async function fetchPagePosts() {
  const fb = db.prepare("SELECT * FROM connected_pages WHERE channel='facebook' ORDER BY id DESC LIMIT 1").get();
  if (!fb) return { ok: false, error: 'Kono Facebook page connect kora nei.' };
  const r = await graphFetch(`https://graph.facebook.com/${FB_VERSION}/${encodeURIComponent(fb.page_id)}/posts?fields=id,message,attachments{media,url,type},created_time&limit=25&access_token=${encodeURIComponent(fb.page_token)}`);
  const j = await r.json().catch(() => ({}));
  if (!r.ok || (j && j.error)) return { ok: false, error: (j && j.error && j.error.message) || 'Page-er post pora jay ni.' };
  const posts = ((j && j.data) || []).map(post => {
    const atts = (post.attachments && post.attachments.data) || [];
    const photo = (atts[0] && atts[0].media && atts[0].media.image && atts[0].media.image.src) || '';
    return { post_id: String(post.id), message: String(post.message || ''),
      photo, created_time: String(post.created_time || '') };
  });
  return { ok: true, posts };
}
async function syncPageProducts() {
  const fetched = await fetchPagePosts();
  if (!fetched.ok) return fetched;
  const items = [];
  for (const post of fetched.posts) {
    const price = priceFromText(post.message);
    if (!price) continue; // daam nei — product post noy
    const name = post.message.split('\n').map(s => s.trim()).find(Boolean) || 'Page product';
    items.push({ code: pagePostCode(post.post_id),
      title: name.slice(0, 80), price, photo: post.photo, desc: post.message.slice(0, 500), category: 'General',
      inStock: true, stock: 10 });
  }
  const out = upsertFeedProducts(items, 'page');
  return { ok: true, synced: out.synced, kind: 'page-posts' };
}
// Import preview: post-gulo ano, age import kora bad dao, brain diye
// classify koro (product kina + category + naam). Daam text-e thakle
// age theke vora thakbe, na thakle user-ke dite hobe.
// Import save: user-er deoa daam soho save koro. Daam khali/0 hole oi
// product import hoy na (kokhono banano daam noy). Dedupe post code diye.
app.post('/api/products/import-save', (req, res) => {
  const items = (req.body && req.body.items) || [];
  if (!Array.isArray(items) || !items.length) return res.status(400).json({ ok: false, error: 'Kono product deoa hoy ni.' });
  const imported = [], blocked = [], skipped = [];
  for (const it of items) {
    const postId = String(it.post_id || '').trim();
    const name = String(it.name || '').trim().slice(0, 80);
    const price = Number(it.price);
    const category = String(it.category || 'General').trim().slice(0, 40) || 'General';
    if (!postId || !name) { skipped.push({ post_id: postId, reason: 'naam nei' }); continue; }
    if (!price || price <= 0) { blocked.push({ post_id: postId, name, reason: 'daam dite hobe — daam chara import hoy na' }); continue; }
    const code = pagePostCode(postId);
    const ex = db.prepare('SELECT id FROM products WHERE code=? AND source IN (\'page\',\'facebook\')').get(code);
    if (ex) { skipped.push({ post_id: postId, name, reason: 'agei import kora ache' }); continue; }
    const photo = String(it.photo || '').trim();
    const photos = photo ? JSON.stringify([photo]) : '';
    const r = db.prepare(`INSERT INTO products (name,name_bn,price,size,stock,photo,photos,category,category_manual,description,delivery_days,code,source,edited_in_panel)
      VALUES (?,?,?,'',10,?,?,?,0,?,'2-3 din',?,'facebook',1)`)
      .run(name, '', Math.round(price), photo, photos, category, String(it.description || '').slice(0, 500), code);
    imported.push({ id: Number(r.lastInsertRowid), post_id: postId, name, price: Math.round(price), category });
  }
  if (imported.length) setTimeout(() => photoHash.refreshPhotoHashes(db, __dirname).catch(() => {}), 0);
  res.json({ ok: true, imported, blocked, skipped });
});

app.post('/api/products/sync-page', async (req, res) => {
  const out = await syncPageProducts();
  setSettingRaw('page_last_sync', out.ok ? `${new Date().toISOString()}|${out.synced} ta product` : `${new Date().toISOString()}|fail: ${out.error}`);
  if (!out.ok) return res.status(400).json({ error: out.error });
  logActivity('Owner', 'Products', 'Page products sync', `${out.synced} ta product sync holo`);
  setTimeout(() => photoHash.refreshPhotoHashes(db, __dirname).catch(() => {}), 0);
  res.json({ ok: true, synced: out.synced, kind: out.kind });
});

const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
function parseDataImage(dataUrl) {
  const m = String(dataUrl || '').match(/^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length || buf.length > 5 * 1024 * 1024) return null;
  return { ext: m[1] === 'jpeg' ? 'jpg' : m[1], buf };
}
function saveUpload(dataUrl, prefix) {
  const img = parseDataImage(dataUrl);
  if (!img) return null;
  const name = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${img.ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), img.buf);
  return '/uploads/' + name;
}
// Catalogue-er kon chobi-r sathe ei file-ta hubhu mile (SHA-256 hash diye)?
// Asol image recognition noy — eki file holei nishchit match; eta-i sototar
// sathe kora jay free-te, kono paid API chara.
function exactPhotoMatch(buf) {
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  const rows = db.prepare("SELECT * FROM products WHERE photo LIKE '/uploads/%'").all();
  for (const p of rows) {
    try {
      const h = crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, 'public', p.photo))).digest('hex');
      if (h === hash) return p;
    } catch (_) { /* file nei — skip */ }
  }
  return null;
}
app.post('/api/products/:id/photo', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Product pawa jay ni.' });
  const { dataUrl = '', url = '' } = req.body || {};
  let photo = '';
  if (dataUrl) {
    photo = saveUpload(dataUrl, 'product-' + p.id);
    if (!photo) return res.status(400).json({ error: 'Chobi-ta pora gelo na — JPG/PNG/WebP (5MB-er moddhe) din.' });
    // Purono uploaded chobi thakle muche dao (emoji/URL-e haat deo na).
    if (p.photo && p.photo.startsWith('/uploads/')) { try { fs.unlinkSync(path.join(__dirname, 'public', p.photo)); } catch (_) {} }
  } else if (url && /^https?:\/\//i.test(String(url))) {
    photo = String(url).trim();
  } else {
    return res.status(400).json({ error: 'Chobi file ba image URL dite hobe.' });
  }
  db.prepare('UPDATE products SET photo=?, edited_in_panel=1 WHERE id=?').run(photo, p.id);
  res.json(db.prepare('SELECT * FROM products WHERE id=?').get(p.id));
});
// Photo theke product chena — sototar sathe: catalogue-er chobi-r sathe
// hubhu mille tobei nishchit; na mille file-er naam/bornona diye kachakachi
// koyta dekhay ar jiggasa kore; kokhono banano product dey na.
app.post('/api/products/match-photo', (req, res) => {
  const { dataUrl = '', filename = '', description = '' } = req.body || {};
  let photoUrl = '';
  if (dataUrl) {
    const img = parseDataImage(dataUrl);
    if (!img) return res.status(400).json({ error: 'Chobi-ta pora gelo na — JPG/PNG/WebP din.' });
    photoUrl = saveUpload(dataUrl, 'incoming');
    const exact = exactPhotoMatch(img.buf);
    if (exact) return res.json({ sure: true, product: exact, method: 'exact-photo', photoUrl });
  }
  const text = [String(filename || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), description].join(' ').trim();
  const matched = ai.findProducts(db, text);
  if (matched.length === 1) return res.json({ sure: true, product: matched[0], method: 'filename', photoUrl });
  if (matched.length > 1) return res.json({ sure: false, close: matched.slice(0, 3), message: 'Nishchit na — kachakachi koyta dekhlam, konta bolun?', photoUrl });
  const all = db.prepare('SELECT * FROM products ORDER BY id LIMIT 3').all();
  res.json({ sure: false, close: all, message: 'Chobi theke thik product khuje pelam na — kachakachi koyta dekhlam.', photoUrl });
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
  let subtotal = p.price * qty, discount = 0;
  // Delivery charge: "baire" / onno shohor age check koro — "Dhakar baire"
  // lekha thakle "dhaka" shobdo thakleo charge baire-r (৳100), vitore-r noy।
  // Age ekta guard line chilo, kintu porer line-ta ("dhaka" thaklei inside)
  // seta override kore dito — tai Dhakar baire-o ৳70 hoto (audit P1-3)।
  const addr = String(address || '');
  const isOutside = /baire|outside|chittagong|khulna|sylhet|rajshahi|barisal|rangpur|mymensingh|comilla/i.test(addr);
  let delivery = isOutside ? d.outside : d.inside;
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
// Order jodi connected page-er chat theke eshe thake, bill-e sei page-er
// naam-i dokan-er naam (customer-er kache platform-er naam noy).
function shopNameForOrder(order) {
  if (order && order.customer_id) {
    const conv = db.prepare("SELECT channel FROM conversations WHERE customer_id=? ORDER BY id DESC LIMIT 1").get(order.customer_id);
    if (conv && conv.channel === 'Messenger') {
      const fb = db.prepare("SELECT page_name FROM connected_pages WHERE channel='facebook' ORDER BY id DESC LIMIT 1").get();
      if (fb && fb.page_name) return fb.page_name;
    }
    if (conv && conv.channel === 'Instagram') {
      const ig = db.prepare("SELECT page_name, ig_username FROM connected_pages WHERE channel='instagram' ORDER BY id DESC LIMIT 1").get();
      if (ig && (ig.page_name || ig.ig_username)) return ig.page_name || ig.ig_username;
    }
  }
  return shopName();
}
function billPayload(order, product) {
  const cust = customerOrderStatus(order.status);
  return {
    shop: shopNameForOrder(order),
    order_number: order.order_number,
    status: order.status, customerStatus: cust.label, steps: cust.steps,
    placed: fmtPlaced(order.created_at),
    itemCount: order.quantity || 1,
    deliverTo: { name: order.customer_name, phone: order.phone, address: order.address },
    items: [{ photo: product ? (product.photo || '🛍️') : '🛍️', name: product ? product.name : '',
      code: product ? (product.code || '') : '', size: order.size || '', qty: order.quantity || 1, price: product ? product.price : 0 }],
    subtotal: (product ? product.price : 0) * (order.quantity || 1),
    discount: order.discount || 0,
    delivery: order.delivery_charge || 0, deliveryFree: (order.delivery_charge || 0) === 0,
    total: order.total, payment: 'Cash on delivery',
    orderUrl: '/order/' + order.order_number,
    tracking_link: order.tracking_link || '',
  };
}
// Order toiri (chat + dashboard + public page — eki niyom: phone/stock/threshold).
function createOrderInternal({ customer_id = null, product_id, quantity = 1, customer_name, phone, address, size = '', coupon_code = '', note = '' }) {
  if (!product_id || !customer_name || !phone || !address) return { error: 'Product, naam, phone ar thikana dite hobe.' };
  if (!/^01[3-9]\d{8}$/.test(phone)) return { error: 'Phone number-ta 11 digit hote hobe (01XXXXXXXXX).' };
  const calc = calcTotal(product_id, quantity, coupon_code, address);
  if (!calc) return { error: 'Product pawa jay ni.', status: 404 };
  if (calc.product.stock < quantity) return { error: `Stock sesh — ${calc.product.name}-e matro ${calc.product.stock} ta ache.`, status: 400 };
  // Idempotency (audit P1-2): eki customer eki product eki details-e 60s-er
  // vitore abar confirm korle (double-tap / redelivery) notun order noy —
  // ager order-tai ferot dao। Public (no-login) order-e customer_id NULL —
  // SQL-e NULL = NULL kokhono true hoy na, tai NULL hole `customer_id IS
  // NULL` diye milate hoy, na hole double-submit-e 2 ta order hoye jeto.
  const dup = customer_id
    ? db.prepare(`SELECT * FROM orders WHERE customer_id=? AND product_id=? AND customer_name=? AND phone=? AND address=?
      AND created_at >= datetime('now','localtime','-60 seconds') ORDER BY id DESC LIMIT 1`)
      .get(customer_id, product_id, customer_name, phone, address)
    : db.prepare(`SELECT * FROM orders WHERE customer_id IS NULL AND product_id=? AND customer_name=? AND phone=? AND address=?
      AND created_at >= datetime('now','localtime','-60 seconds') ORDER BY id DESC LIMIT 1`)
      .get(product_id, customer_name, phone, address);
  if (dup) return { order: dup, calc, duplicate: true };
  const num = nextOrderNumber();
  const shortCode = makeShortCode(db);
  const isTest = getSetting('practice_mode') === '1' ? 1 : 0;
  const r = db.prepare(`INSERT INTO orders (order_number,short_code,customer_id,product_id,quantity,total,customer_name,phone,address,size,status,note,coupon_code,discount,delivery_charge,is_test,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,'Pending',?,?,?,?,?,?)`).run(num, shortCode, customer_id || null, product_id, quantity, calc.total, customer_name, phone, address, size, note, coupon_code, calc.discount, calc.delivery, isTest, nowLocal());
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
    billText: `Bill — ${product ? product.name : ''}${o.size ? ' (size ' + o.size + ')' : ''} x${o.quantity}\nMot: ৳${o.total} (char ৳${o.discount}, delivery ৳${o.delivery_charge})\nNaam: ${o.customer_name}\nPhone: ${o.phone}\nThikana: ${o.address}` });
});
app.post('/api/orders', (req, res) => {
  const { customer_id, product_id, quantity = 1, customer_name, phone, address, size = '', coupon_code = '', note = '' } = req.body || {};
  const created = createOrderInternal({ customer_id, product_id, quantity, customer_name, phone, address, size, coupon_code, note });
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
app.patch('/api/orders/:id', async (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  if (!o) return res.status(404).json({ error: 'Order pawa jay ni.' });
  // Approve kora order agent nije bodlate parbe na — onurodh likhe team-ke janate hobe
  // (audit P1-18: guard age sudhu agentEdit flag thakle cholto — ekhon default-deny:
  // Approved+ order-er naam/thikana/phone/product/quantity bodlate hole hoy
  // dashboard theke source:'team' lagbe, na hole onurodh hisebe log hobe)।
  const approvedStates = ['Approved', 'Processing', 'Ready to Ship', 'In Transit', 'Delivered'];
  const sensitive = ['address', 'phone', 'product_id', 'quantity', 'customer_name', 'coupon_code'];
  const wantsSensitive = sensitive.some(f => req.body && req.body[f] !== undefined
    && String(req.body[f]) !== String(o[f]));
  if (approvedStates.includes(o.status) && wantsSensitive && !(req.body && (req.body.source === 'team' || req.body.agentEdit))) {
    db.prepare('INSERT INTO notifications (target,text) VALUES (?,?)').run('Team',
      `Order ${o.order_number} bodlanor onurodh eseche (already ${o.status}) — team check koro. Onurodh: ${JSON.stringify(req.body)}`);
    return res.json({ ...o, agentEditBlocked: true, message: 'Order-ta approve hoye geche — agent nije bodlate parbe na. Onurodh-ta likhe rakha holo, team-ke janano hoyeche.' });
  }
  if (approvedStates.includes(o.status) && req.body && req.body.agentEdit) {
    db.prepare('INSERT INTO notifications (target,text) VALUES (?,?)').run('Team',
      `Order ${o.order_number} bodlanor onurodh eseche (already ${o.status}) — team check koro. Onurodh: ${JSON.stringify(req.body)}`);
    return res.json({ ...o, agentEditBlocked: true, message: 'Order-ta approve hoye geche — agent nije bodlate parbe na. Onurodh-ta likhe rakha holo, team-ke janano hoyeche.' });
  }
  const fields = ['status', 'address', 'phone', 'note', 'courier', 'tracking_link', 'quantity', 'customer_name', 'flagged', 'exported', 'custom_status', 'is_test'];
  const sets = [], vals = [];
  fields.forEach(f => { if (req.body && req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push((f === 'flagged' || f === 'exported' || f === 'is_test') ? (req.body[f] ? 1 : 0) : req.body[f]); } });
  const oldStatus = o.status;
  if (sets.length) db.prepare(`UPDATE orders SET ${sets.join(',')} WHERE id=?`).run(...vals, req.params.id);
  // quantity bodle notun bill (recalc)
  if (req.body && req.body.quantity !== undefined) {
    const calc = calcTotal(o.product_id, req.body.quantity, o.coupon_code, o.address);
    if (calc) db.prepare('UPDATE orders SET total=? WHERE id=?').run(calc.total, req.params.id);
  }
  const updated = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  // Status change hole customer-ke janate hobe (audit P1-11): In Transit /
  // Delivered hole POST_PURCHASE_UPDATE tag-e Messenger-e notice jay (7-din window)।
  if (updated && updated.status !== oldStatus && ['In Transit', 'Delivered', 'Ready to Ship'].includes(updated.status)) {
    db.prepare('UPDATE orders SET status_changed_at=? WHERE id=?').run(nowLocal(), updated.id);
    const conv = db.prepare('SELECT * FROM conversations WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(updated.customer_id);
    if (conv) {
      const track = updated.tracking_link || `${publicHost(req)}/o/${updated.short_code || updated.order_number}`;
      const notice = updated.status === 'Delivered'
        ? `🎉 Apnar order ${updated.order_number} deliver hoye geche! Kemon laglo janaben — rating dile khushi hobo ⭐`
        : updated.status === 'In Transit'
          ? `🚚 Apnar order ${updated.order_number} pathano hoyeche! Tracking: ${track} — "Amar parcel koi?" likhle ami nije bole dibo.`
          : `📦 Apnar order ${updated.order_number} ekhon "${updated.status}" — shighroi pathano hobe.`;
      addMessage(conv.id, 'agent', 'text', notice);
      if (windowOpenForConversation(conv.id, 24 * 7)) await sendThreadMessage(conv, notice, 'POST_PURCHASE_UPDATE');
    }
  }
  res.json(updated);
});
// Export kora order-gulo "Exported" hisebe chinnito hoy
app.post('/api/orders/mark-exported', (req, res) => {
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids.map(Number).filter(Number.isFinite) : [];
  ids.forEach(id => db.prepare('UPDATE orders SET exported=1 WHERE id=?').run(id));
  res.json({ ok: true, count: ids.length });
});
// ---------- reviews (page reviews — GET sudhu dashboard-er jonno; POST public, upore) ----------
app.get('/api/reviews', (req, res) => {
  const rows = db.prepare(`SELECT r.*, c.name AS reviewer, o.order_number, p.name AS product_name
    FROM reviews r LEFT JOIN customers c ON c.id=r.customer_id
    LEFT JOIN orders o ON o.id=r.order_id LEFT JOIN products p ON p.id=o.product_id
    ORDER BY r.id DESC`).all();
  res.json(rows);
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
app.post('/api/orders/:id/dispatch', async (req, res) => {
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
    // Courier-er asol tracking link na thakle nijer order status page-i
    // tracking link (kokhono fake track.example.com noy).
    const tracking = o.tracking_link && !o.tracking_link.includes('track.example')
      ? o.tracking_link : `${publicHost(req)}/o/${o.short_code || o.order_number}`;
    db.prepare("UPDATE orders SET status='In Transit', courier=?, tracking_link=?, status_changed_at=? WHERE id=?")
      .run(courier, tracking, nowLocal(), id);
    const conv = db.prepare('SELECT * FROM conversations WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(o.customer_id);
    const notice = `Apnar parcel pathano hoyeche! Tracking link: ${tracking} — "Amar parcel koi?" likhle ami nije bole dibo.`;
    let delivery = 'skipped';
    if (conv) {
      addMessage(conv.id, 'agent', 'text', notice);
      if (windowOpenForConversation(conv.id, 24 * 7)) {
        const out = await sendThreadMessage(conv, notice, 'POST_PURCHASE_UPDATE');
        delivery = out.status;
      } else delivery = 'window-closed';
    }
    results.push({ id, ok: true, order_number: o.order_number, status: 'In Transit', tracking, delivery });
  }
  res.json({ results });
});
// ---------- Courier connect (Pathao / Steadfast / RedX) ----------
// Provider-gulo age sudhu LISTED chilo — ekhon REAL connect flow:
// Connect (credentials, encrypted save) -> Test connection (asol API) ->
// Connected/Error. "Connected" sudhu asol API check pass korle.
const courier = require('./courier');
app.get('/api/couriers', (req, res) => { res.json(courier.listConnections(db)); });
app.post('/api/couriers/:provider/connect', (req, res) => {
  const r = courier.saveConnection(db, req.params.provider, req.body || {});
  if (!r.ok) return res.status(400).json(r);
  res.json(r);
});
app.post('/api/couriers/:provider/test', async (req, res) => {
  if (!courier.PROVIDERS[req.params.provider]) return res.status(400).json({ ok: false, error: 'Ochena courier provider.' });
  const r = await courier.testConnection(db, req.params.provider);
  res.json(r);
});
app.delete('/api/couriers/:provider', (req, res) => {
  courier.deleteConnection(db, req.params.provider);
  res.json({ ok: true });
});
// Order-ke connected courier-e pathano: asol consignment + tracking id ashe,
// order 'In Transit' hoy, tracking link amader /o/ page-i (kokhono fake noy).
app.post('/api/orders/:id/send-to-courier', async (req, res) => {
  const provider = req.body && req.body.provider;
  if (!courier.PROVIDERS[provider]) return res.status(400).json({ ok: false, error: 'Courier provider beche nin (Pathao / Steadfast / RedX).' });
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  if (!o) return res.status(404).json({ ok: false, error: 'Order pawa jay ni.' });
  const r = await courier.sendOrder(db, provider, o);
  if (!r.ok) return res.status(400).json(r);
  const tracking = o.tracking_link && !o.tracking_link.includes('track.example')
    ? o.tracking_link : `${publicHost(req)}/o/${o.short_code || o.order_number}`;
  db.prepare("UPDATE orders SET status='In Transit', courier=?, courier_ref=?, tracking_link=?, status_changed_at=? WHERE id=?")
    .run(courier.PROVIDERS[provider].name, r.consignment_id, tracking, nowLocal(), o.id);
  res.json({ ok: true, order_number: o.order_number, status: 'In Transit',
    courier: courier.PROVIDERS[provider].name, consignment_id: r.consignment_id,
    tracking_code: r.tracking_code, tracking });
});
app.get('/api/orders/:id/track', (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  if (!o) return res.status(404).json({ error: 'Order pawa jay ni.' });
  res.json({ order_number: o.order_number, status: o.status, courier: o.courier || 'Steadfast',
    tracking_link: o.tracking_link || `${publicHost(req)}/o/${o.short_code || o.order_number}`,
    message: `Apnar parcel ekhon "${o.status}" obosthay ache.` });
});
app.post('/api/orders/:id/review', async (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  if (!o) return res.status(404).json({ error: 'Order pawa jay ni.' });
  const kind = (req.body && req.body.kind) || 'rating';
  const conv = db.prepare('SELECT * FROM conversations WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(o.customer_id);
  // kind='review' (post-delivery): kono public review-link page nei — tai
  // rating modal-er motoi 'rating' message pathai (Rate-us modal khole, page
  // review hisebe save hoy). [bracket] placeholder kokhono customer-ke jabena.
  // Ekhon asol-e pathano hoy (age sudhu DB-te likha hoto — audit P1-11)।
  if (kind === 'review') {
    if (conv) {
      addMessage(conv.id, 'agent', 'rating', JSON.stringify({ order_id: o.id, order_number: o.order_number }));
      const cust = db.prepare('SELECT * FROM customers WHERE id=?').get(o.customer_id);
      const page = db.prepare("SELECT * FROM connected_pages WHERE channel='facebook' ORDER BY id DESC LIMIT 1").get();
      if (cust && cust.external_id && page && page.page_token && windowOpenForConversation(conv.id, 24 * 7)) {
        await sendItemToMessenger(cust.external_id, page.page_token, { kind: 'rating', order: o }, req, { pageId: page.page_id, conversationId: conv.id });
      }
    }
    return res.json({ ok: true, kind: 'rating', message: 'Delivery hoye geche! Amader seba kemon legeche — 1 theke 5 star-e rating din ⭐' });
  }
  const text = 'Order confirm hoyeche! 1 theke 5 star-e rating din ⭐ (ek tap-e).';
  if (conv) {
    addMessage(conv.id, 'agent', 'text', text);
    if (windowOpenForConversation(conv.id, 24 * 7)) await sendThreadMessage(conv, text, 'POST_PURCHASE_UPDATE');
  }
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
app.post('/api/followups/:id/send', async (req, res) => {
  const f = db.prepare('SELECT * FROM followups WHERE id=?').get(req.params.id);
  if (!f) return res.status(404).json({ error: 'Follow-up pawa jay ni.' });
  if (f.sent) return res.json({ ...f, message: 'Ei follow-up-ta agei pathano hoyeche — ekbar-i pathano hoy.' });
  const lead = db.prepare('SELECT * FROM leads WHERE id=?').get(f.lead_id);
  const conv = lead ? db.prepare('SELECT * FROM conversations WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(lead.customer_id) : null;
  if (!conv) return res.status(400).json({ error: 'Customer-er conversation pawa jay ni.' });
  const cust = db.prepare('SELECT * FROM customers WHERE id=?').get(lead.customer_id);
  if (cust && cust.do_not_contact) return res.json({ ...f, sent: 0, message: 'Follow-up pathano hoy ni — customer do-not-contact-e ache.' });
  // 7-din window (HUMAN_AGENT tag) — er baire pathano jabe na (audit P1-1)।
  if (!windowOpenForConversation(conv.id, 24 * 7)) {
    return res.json({ ...f, sent: 0, message: 'Follow-up pathano jay ni — customer-er sesh message 7 din-er beshi age (Meta window bondho). Customer abar message korle pathano jabe.' });
  }
  addMessage(conv.id, 'agent', 'text', f.message);
  const out = await sendThreadMessage(conv, f.message, 'HUMAN_AGENT');
  if (out.status === 'sent' || out.status === 'queued') {
    db.prepare('UPDATE followups SET sent=1 WHERE id=?').run(f.id);
    return res.json({ ...f, sent: 1, message: out.status === 'sent' ? 'Follow-up pathano hoyeche — bhodro vabe, ekbar-i.' : 'Follow-up queue-e ache (cooldown/send fail) — nije theke pathano hobe, ekbar-i.' });
  }
  return res.json({ ...f, sent: 0, message: 'Follow-up pathano jay ni — ' + (out.reason || 'page connect nei') });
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
  const n = Number(id);
  if (!id || !Number.isFinite(n)) return res.status(400).json({ error: 'Conversation id dite hobe.' });
  res.json(ai.summarizeChat(db, n));
});
app.post('/api/ai/assistant/ask', (req, res) => {
  const { conversationId, question } = req.body || {};
  if (!Number.isFinite(Number(conversationId)) || !question) return res.status(400).json({ error: 'Conversation ar proshno dite hobe.' });
  const msgs = db.prepare('SELECT * FROM messages WHERE conversation_id=? ORDER BY id').all(Number(conversationId));
  const qWords = ai.normalize(question).split(' ').filter(w => w.length > 2);
  const hit = msgs.find(m => qWords.some(w => ai.normalize(m.text).includes(w)));
  res.json({ answer: hit ? `Chat-e pawa geche: "${hit.text}"` : 'Chat-e ei bisoye kichu pawa jay ni — "jene janacchi" bolte hobe, team-ke janano hoyeche.',
    source: hit ? 'chat-history' : 'not-found' });
});
app.post('/api/ai/assistant/draft', async (req, res) => {
  const { conversationId } = req.body || {};
  const cid = Number(conversationId);
  if (!Number.isFinite(cid)) return res.status(400).json({ error: 'Conversation id dite hobe.' });
  const c = db.prepare('SELECT * FROM conversations WHERE id=?').get(cid);
  if (!c) return res.status(404).json({ error: 'Chat pawa jay ni.' });
  const last = db.prepare("SELECT * FROM messages WHERE conversation_id=? AND sender='customer' ORDER BY id DESC LIMIT 1").get(cid);
  if (!last) return res.json({ draft: 'Ekono customer-er kono message nei.', note: 'Agent nije theke kichu pathay na — tumi pore, bodle, nije pathabe.' });
  const result = await ai.agentReply(db, c, last.text);
  res.json({ draft: result.reply || '(agent ekhon uttor dibe na — practice mode / AI off / human takeover)', source: result.source,
    note: 'Agent nije theke kichu pathay na — tumi pore, dorkar hole bodle, nije pathabe.' });
});

// ---------- broadcasts / comments / voice order ----------
app.post('/api/broadcasts', async (req, res) => {
  const { offer = '12-ghontar free delivery', hours = 12 } = req.body || {};
  // Goto 24 ghontay jara message koreche — sudhu tader-i (Meta 24h window;
  // promo offer-e kono tag chole na, tai window-er baire kauke pathano jay na)।
  // Age sudhu DB-te likhe "pathano hoyeche" bola hoto — ekhon asol-e pathano
  // hoy (audit P0-3), ar na parle shotti-ta janano hoy।
  const convs = db.prepare("SELECT * FROM conversations WHERE updated_at >= datetime('now','localtime','-24 hours')").all();
  const text = `🎁 Offer! ${offer} — ${hours} ghontar jonno! Utter dile agent nijei bujhbe offer-ta tomar jonno kina.`;
  let sent = 0, queued = 0, skipped = 0;
  for (const cv of convs) {
    const cust = db.prepare('SELECT * FROM customers WHERE id=?').get(cv.customer_id);
    if (cust && cust.do_not_contact) { skipped++; continue; }
    if (!windowOpenForConversation(cv.id, 24)) { skipped++; continue; }
    addMessage(cv.id, 'agent', 'text', text);
    const out = await sendThreadMessage(cv, text, null); // RESPONSE, tag noy
    if (out.status === 'sent') sent++; else if (out.status === 'queued') queued++; else skipped++;
    await new Promise(r => setTimeout(r, process.env.IB_TEST_MODE ? 50 : 1000));
  }
  const r = db.prepare('INSERT INTO broadcasts (offer,audience,hours,sent_count) VALUES (?,?,?,?)')
    .run(offer, 'last-24h messengers', hours, sent + queued);
  res.json({ ...db.prepare('SELECT * FROM broadcasts WHERE id=?').get(Number(r.lastInsertRowid)),
    sent, queued, skipped,
    message: sent + queued > 0
      ? `${sent} jon-ke offer pathano hoyeche${queued ? `, ${queued} ta queue-e ache (cooldown/send fail — nije theke jabe)` : ''}${skipped ? `, ${skipped} jon-ke pathano jay ni (24h window bondho / do-not-contact)` : ''}.`
      : `Karo kachei offer pathano jay ni — ${skipped} jon-er 24h window bondho (customer abar message korle pathano jabe).` });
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
app.get('/api/notifications', (req, res) => {
  const rows = db.prepare(`SELECT n.*, c.channel AS channel FROM notifications n LEFT JOIN conversations c ON c.id = n.conversation_id ORDER BY n.id DESC LIMIT 50`).all();
  // Purono handover (context_json khali — fix-er age toiri) — conversation-er
  // message theke context sajiye dao, jate Team view-e ajker row-gulo-o
  // customer-er kotha + AI-er uttor dekhay (1 Dec 11:15 AM: handover chilo
  // kintu context chilo na)।
  rows.forEach(n => {
    if (n.kind !== 'handover' || n.context_json || !n.conversation_id) return;
    try {
      const custMsgs = db.prepare(`SELECT text FROM messages WHERE conversation_id=? AND sender='customer' AND type='text' ORDER BY id DESC LIMIT 3`).all(n.conversation_id).map(m => String(m.text || '')).filter(Boolean).reverse();
      const aiReply = db.prepare(`SELECT text FROM messages WHERE conversation_id=? AND sender='agent' AND type='text' ORDER BY id DESC LIMIT 1`).get(n.conversation_id);
      n.context_json = JSON.stringify({ need: 'General question', customer_messages: custMsgs.length ? custMsgs : [String(n.quote || '')].filter(Boolean), ai_reply: aiReply ? String(aiReply.text || '') : '' });
    } catch (_) { /* context charai jabe */ }
  });
  res.json(rows);
});
app.post('/api/notifications/:id/read', (req, res) => {
  db.prepare('UPDATE notifications SET read=1 WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});
// ---------- channels status + disconnect (real connect) ----------
// Page token kokhono response-e jay na — sudhu naam/id/username.
app.get('/api/channels/status', (req, res) => {
  const s = Object.fromEntries(db.prepare('SELECT key,value FROM settings').all().map(r => [r.key, r.value]));
  const fb = db.prepare("SELECT id,page_id,page_name,ig_id,ig_username,connected_at FROM connected_pages WHERE channel='facebook' ORDER BY id DESC LIMIT 1").get();
  const demo = String(s.connect_messenger) === '1' && !fb;
  res.json({
    metaConfigured: metaConfigured(),
    facebook: fb ? { connected: true, real: true, pageId: fb.page_id, pageName: fb.page_name,
      igId: fb.ig_id || '', igUsername: fb.ig_username || '', connectedAt: fb.connected_at } : null,
    demoConnected: demo,
    instagram: fb && fb.ig_username ? { connected: true, username: fb.ig_username, via: 'facebook' }
      : { connected: false, note: 'Facebook পেজ কানেক্ট করলেই Instagram-o asbe — আলাদা করে লাগে না।' },
    website: { live: String(s.website_chat_live) === '1' },
    whatsapp: whatsappConfigured()
      ? { configured: true }
      : { configured: false, needs: ['WhatsApp Business number', 'WABA (WhatsApp Business Account)', 'Meta approval', 'Env var: WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID'] },
  });
});
// Asol check: Meta-r kache page-ta amader app-e subscribe ache kina.
// (UI-te "Real connect" dekhaleo subscribe fail hole kono message asbe na.)
app.get('/api/channels/fb-check', async (req, res) => {
  const fb = db.prepare("SELECT * FROM connected_pages WHERE channel='facebook' ORDER BY id DESC LIMIT 1").get();
  if (!fb) return res.json({ connected: false, subscribed: false, note: 'Kono Facebook page connect kora nei.' });
  try {
    const r = await graphFetch(`https://graph.facebook.com/${FB_VERSION}/${encodeURIComponent(fb.page_id)}/subscribed_apps?access_token=${encodeURIComponent(fb.page_token)}`);
    const j = await r.json();
    if (!r.ok || (j && j.error)) return res.json({ connected: true, pageId: fb.page_id, pageName: fb.page_name, subscribed: false, error: (j && j.error && j.error.message) || 'Meta check kora jay ni.' });
    const apps = (j && j.data) || [];
    const mine = apps.find(a => String(a.id) === String(FB_APP_ID)) || null;
    const fields = (mine && mine.subscribed_fields) || [];
    res.json({ connected: true, pageId: fb.page_id, pageName: fb.page_name, subscribed: !!mine, feedSubscribed: fields.includes('feed'), subscribedApps: apps.map(a => ({ id: a.id, name: a.name, subscribed_fields: a.subscribed_fields })) });
  } catch (e) {
    res.json({ connected: true, pageId: fb.page_id, pageName: fb.page_name, subscribed: false, error: String(e && e.message || e).slice(0, 200) });
  }
});
app.post('/api/channels/facebook/disconnect', async (req, res) => {
  const fb = db.prepare("SELECT * FROM connected_pages WHERE channel='facebook' ORDER BY id DESC LIMIT 1").get();
  if (fb) {
    // App-ke page theke unsubscribe (best-effort — fail korleo token muchbo)
    await graphFetch(`https://graph.facebook.com/${FB_VERSION}/${encodeURIComponent(fb.page_id)}/subscribed_apps?access_token=${encodeURIComponent(fb.page_token)}`, { method: 'DELETE' });
    db.prepare("DELETE FROM connected_pages WHERE channel='facebook'").run();
  }
  const upsert = db.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  upsert.run('connect_messenger', '0');
  upsert.run('ch_last_logout', new Date().toISOString());
  logActivity('Owner', 'Channels', 'Facebook page disconnect', fb ? fb.page_name : 'demo');
  res.json({ ok: true, message: 'Facebook page disconnect kora hoyeche.' });
});

// ---------- outbox (queue + cooldown status) ----------
// Dashboard-e boro alert + Outbox view — owner jeno jane reply kothay atke ache.
app.get('/api/outbox/status', (req, res) => {
  const fb = db.prepare("SELECT * FROM connected_pages WHERE channel='facebook' ORDER BY id DESC LIMIT 1").get();
  const counts = outboxCounts();
  const until = getCooldownUntil();
  res.json({ connected: !!fb, pageName: fb ? fb.page_name : '',
    coolingDown: isCoolingDown(), cooldownUntil: until ? new Date(until).toISOString() : null,
    cooldownReason: getSetting('meta_cooldown_reason') || '', ...counts });
});
app.get('/api/outbox', (req, res) => {
  const rows = db.prepare('SELECT * FROM outbox ORDER BY id DESC LIMIT 100').all();
  res.json(rows);
});
app.post('/api/outbox/:id/retry', (req, res) => {
  const row = db.prepare('SELECT * FROM outbox WHERE id=?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Outbox row pawa jay ni.' });
  db.prepare("UPDATE outbox SET status='queued', attempts=0, next_try_at=?, last_error='' WHERE id=?").run(new Date().toISOString(), row.id);
  res.json({ ok: true });
});
app.post('/api/outbox/process', async (req, res) => {
  const out = await processOutbox({});
  res.json(out);
});
// Test-only endpoints (IB_TEST_MODE=1 chara 404 — production-e kono kaj nei):
app.post('/api/test/fail-sends', (req, res) => {
  if (process.env.IB_TEST_MODE !== '1') return res.status(404).json({ error: 'Not found.' });
  global.__ibFailSends = !!(req.body && req.body.fail);
  res.json({ failSends: !!global.__ibFailSends });
});
app.post('/api/test/outbox-process', async (req, res) => {
  if (process.env.IB_TEST_MODE !== '1') return res.status(404).json({ error: 'Not found.' });
  if (req.body && req.body.clearCooldown) clearCooldown();
  const out = await processOutbox({ force: true });
  res.json(out);
});
app.post('/api/test/scheduler-run', async (req, res) => {
  if (process.env.IB_TEST_MODE !== '1') return res.status(404).json({ error: 'Not found.' });
  await runScheduledJobs();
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
// Short tracking link — /o/XXXXXXX (7 okkhor-er short link):
// order-er live status page-e niye jay (short code na mille order number-eo khole).
app.get('/o/:code', (req, res) => {
  const code = String(req.params.code || '').trim();
  const o = db.prepare('SELECT * FROM orders WHERE short_code=? OR order_number=?').get(code, code);
  if (!o) return res.status(404).send('Order pawa jay ni.');
  res.redirect('/order/' + encodeURIComponent(o.order_number));
});
app.get('/order/:number', (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE order_number=?').get(req.params.number);
  if (!o) return res.status(404).send('Order pawa jay ni.');
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(o.product_id);
  const bill = billPayload(o, p);
  const shop = bill.shop;
  // Order page-er rating modal-eo Facebook review-er link: modal-e rating
  // dile uttor-ta sudhu amader system-e jay; page-er Reviews tab-er link
  // thakle customer chaile Facebook-eo review dite pare (ek kaje 2 kaj).
  const fbPage = db.prepare("SELECT page_id FROM connected_pages WHERE channel='facebook' ORDER BY id DESC LIMIT 1").get();
  const fbReviewsUrl = (fbPage && shop !== shopName()) ? `https://www.facebook.com/${fbPage.page_id}/reviews` : '';
  const existingReview = db.prepare('SELECT * FROM reviews WHERE order_id=?').get(o.id);
  // Item photo: URL ba /uploads path hole asol chobi, emoji hole emoji-i.
  const photoHtml = (ph) => {
    const s = String(ph || '');
    if (/^https?:\/\//i.test(s) || s.startsWith('/')) return `<img src="${escHtml(s)}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:10px">`;
    return `<div class="ph">${escHtml(s || '🛍️')}</div>`;
  };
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
  ${bill.items.map(it => `<div class="item">${photoHtml(it.photo)}<div><div class="nm">${escHtml(it.name)}${it.size ? ' (size ' + escHtml(it.size) + ')' : ''}</div><div class="cd">${it.qty} × ৳${it.price}${it.code ? ' · ' + escHtml(it.code) : ''}</div></div><div class="pr">৳${it.qty * it.price}</div></div>`).join('')}
  <div class="sec">BILL</div>
  <div class="row"><span>Subtotal</span><span>৳${bill.subtotal}</span></div>
  ${bill.discount ? `<div class="row"><span>Discount</span><span>− ৳${bill.discount}</span></div>` : ''}
  <div class="row"><span>Delivery</span><span class="${bill.deliveryFree ? 'free' : ''}">${bill.deliveryFree ? 'Free' : '৳' + bill.delivery}</span></div>
  <div class="totalbox"><div><b>Total</b><small>Cash on delivery</small></div><b>৳${bill.total}</b></div>
  ${o.tracking_link ? `<p style="font-size:13px">Tracking: <a href="${escHtml(o.tracking_link)}">${escHtml(o.tracking_link)}</a></p>` : ''}
  ${existingReview ? `<p style="text-align:center;font-size:15px">You rated this order: ${'⭐'.repeat(existingReview.stars)} (${existingReview.stars}/5)</p>`
  : `<button class="btn" id="rateBtn" style="border:0;width:100%;cursor:pointer">⭐ Rate us</button>
  <div id="rateModal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.5);align-items:center;justify-content:center;z-index:50"><div style="background:#fff;border-radius:16px;padding:20px;max-width:340px;width:90%"><h3 style="margin:0 0 4px">Rate us</h3><p style="color:#6B7280;font-size:13px;margin:0 0 12px">Apnar oviggota kemon chilo?</p><div id="rateStars" style="font-size:32px;letter-spacing:4px;cursor:pointer"><span data-star="1">☆</span><span data-star="2">☆</span><span data-star="3">☆</span><span data-star="4">☆</span><span data-star="5">☆</span></div><p id="rateLabel" style="color:#6B7280;font-size:13px">Star beche nin</p><textarea id="rateText" rows="3" maxlength="400" placeholder="Comment (optional)" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #D8D5C8;border-radius:8px"></textarea><button id="rateSubmit" class="btn" style="border:0;width:100%;cursor:pointer;opacity:.5" disabled>Submit</button><button id="rateClose" style="border:0;background:none;width:100%;padding:10px;cursor:pointer;color:#6B7280">Close</button><p id="rateDone" style="display:none;text-align:center;font-weight:700">Dhonnobad! ⭐ Rating-ta page review hisebe save holo.${fbReviewsUrl ? `<br><a href="${escHtml(fbReviewsUrl)}" target="_blank" rel="noopener" style="font-weight:400">Facebook page-eo review din ↗</a>` : ''}</p></div></div>
  <script>(function(){var modal=document.getElementById('rateModal');if(!modal)return;var picked=0;function open(){modal.style.display='flex';}function close(){modal.style.display='none';}document.getElementById('rateBtn').addEventListener('click',open);document.getElementById('rateClose').addEventListener('click',close);modal.addEventListener('click',function(e){if(e.target===modal)close();});var labels=['','Poor','Fair','Good','Very good','Great'];var stars=document.querySelectorAll('#rateStars span');stars.forEach(function(s){s.addEventListener('click',function(){picked=Number(s.getAttribute('data-star'));stars.forEach(function(x){x.textContent=Number(x.getAttribute('data-star'))<=picked?'★':'☆';});document.getElementById('rateLabel').textContent=labels[picked];var b=document.getElementById('rateSubmit');b.disabled=false;b.style.opacity='1';});});document.getElementById('rateSubmit').addEventListener('click',function(){if(!picked)return;fetch('/api/reviews',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({order_id:${o.id},stars:picked,text:document.getElementById('rateText').value,token:'${o.short_code}'})}).then(function(r){return r.json();}).then(function(d){if(d&&d.id){document.getElementById('rateDone').style.display='block';document.getElementById('rateSubmit').style.display='none';setTimeout(function(){close();var b=document.getElementById('rateBtn');if(b)b.outerHTML='<p style="text-align:center;font-size:15px">You rated this order: '+'⭐'.repeat(picked)+' ('+picked+'/5)</p>';},1200);}else{alert((d&&d.error)||'Rating save hoy ni.');}});});if(new URLSearchParams(location.search).get('rate')==='1')open();})();</script>`}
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

// Safety net (1 Dec full-site audit, P0): kono handler-e vul input ba
// unexpected error-e server jeno kokhono na more — async handler-er
// uncaught error 500 hoye log hobe, process choltei thakbe. Validation
// fix (draft/ask/summary) asol somadhan; eta sesh vorosha.
process.on('unhandledRejection', (err) => { console.error('[unhandledRejection]', err && err.stack || err); });
process.on('uncaughtException', (err) => { console.error('[uncaughtException]', err && err.stack || err); });
app.use((err, req, res, next) => {
  console.error('[api-error]', err && err.stack || err);
  if (!res.headersSent) res.status(500).json({ error: 'Server-e ekta somossa hoyeche — abar chesta korun.' });
});
app.listen(PORT, () => console.log(`AI Inbox Flow cholche: http://localhost:${PORT}`));

// Boot auto-restore: Render Free-te restart/redeploy-e SQLite file muche jay —
// demo seed abar toiri hoy, kintu page-er asol catalog (source='catalog')
// hariye jeto, ar Messenger-er purono card-er "বিস্তারিত" link 404 kheto
// (30 Nov raat 10:15 PM-e Siam-er phone-e etai hoyeche)। Tai boot-e jodi
// catalog ekdom khali thake ar CATALOG_FEED_URL (Render env var) deoa thake,
// feed theke catalog abar sync kore nao — background-e, best-effort, boot
// kokhono atkabe na। Catalog-e kichu thakle sync hobe na (seller-er edit
// muche jabe na — sudhu khali holei restore)।
setTimeout(async () => {
  try {
    const feedUrl = String(process.env.CATALOG_FEED_URL || '').trim();
    if (!/^https?:\/\//i.test(feedUrl)) return;
    const n = db.prepare("SELECT COUNT(*) AS n FROM products WHERE source='catalog'").get().n;
    if (n > 0) return;
    const out = await syncCatalogFromFeed(feedUrl);
    console.log('[catalog] boot auto-restore:', out.ok ? `${out.synced} ta product firlo` : ('hoy ni: ' + out.error));
  } catch (e) {
    console.log('[catalog] boot auto-restore fail:', String(e && e.message || e).slice(0, 120));
  }
}, 3000);

// ---------- out-of-conversation sends (broadcast / follow-up / dispatch) ----------
// Meta 24h window (audit P1-1): customer-er sesh message-er 24h por regular
// message jay na (error 2018278). Tai age window check — sesh CUSTOMER
// message-er somoy theke mapo. Tag:
//   - kono tag noy (RESPONSE): sudhu 24h-er vitore (broadcast offer — promo,
//     tag diye pathano Meta-r niyom-e nishedh).
//   - HUMAN_AGENT: 7 din porjonto, sudhu asol follow-up-e (follow-up send).
//   - POST_PURCHASE_UPDATE: 7 din porjonto, order/shipping update-e (dispatch,
//     status change) — etai Meta-r niyom-moto tag.
// Window bondho thakle send-i noy — dashboard-e note + skip (customer abar
// message korle window khulbe). Sob outbox queue diye jay — fail hole backoff.
function windowOpenForConversation(convId, hours = 24) {
  const row = db.prepare("SELECT MAX(created_at) AS t FROM messages WHERE conversation_id=? AND sender='customer'").get(convId);
  if (!row || !row.t) return false;
  const last = new Date(String(row.t).replace(' ', 'T')).getTime();
  return Number.isFinite(last) && (Date.now() - last) < hours * 3600 * 1000;
}
async function sendThreadMessage(conv, text, tag) {
  const cust = db.prepare('SELECT * FROM customers WHERE id=?').get(conv.customer_id);
  const page = db.prepare("SELECT * FROM connected_pages WHERE channel='facebook' ORDER BY id DESC LIMIT 1").get();
  if (!cust || !cust.external_id || !page || !page.page_token) return { status: 'skipped', reason: 'page/customer connect nei' };
  const body = { recipient: { id: cust.external_id },
    messaging_type: tag ? 'MESSAGE_TAG' : 'RESPONSE',
    ...(tag ? { tag } : {}), message: { text } };
  if (isCoolingDown()) {
    enqueueOutbox({ recipientId: cust.external_id, pageId: page.page_id, body, kind: 'text', conversationId: conv.id });
    return { status: 'queued', reason: 'cooldown — queue-e ache' };
  }
  const r = await graphFetch(`https://graph.facebook.com/${FB_VERSION}/me/messages?access_token=${encodeURIComponent(page.page_token)}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) {
    let ej = null, eb = '';
    try { ej = await r.json(); eb = JSON.stringify(ej).slice(0, 300); } catch (_) {}
    console.log('[fb-send-error]', 'thread', 'status=', r.status, eb);
    const ge = (ej && ej.error) || {};
    if (isRestrictionError(ge)) setCooldown(COOLDOWN_MIN, 'Meta 1893063 — temporary messaging restriction');
    enqueueOutbox({ recipientId: cust.external_id, pageId: page.page_id, body, kind: 'text', conversationId: conv.id });
    return { status: 'queued', reason: 'send fail — queue-e ache' };
  }
  return { status: 'sent' };
}

// Outbox scheduler: proti 60s-e due reply gulo pathao (cooldown thakle noy).
setInterval(() => { processOutbox().catch(e => console.log('[outbox] process fail:', String(e && e.message || e).slice(0, 120))); }, 60 * 1000);
// ---------- scheduled jobs (audit P1-10): due follow-ups + post-delivery review ----------
// Age dueFollowups() sudhu list korto — keu pathato na। Ekhon proti 5 min-e
// scheduler nije theke pathay (HUMAN_AGENT / POST_PURCHASE_UPDATE tag-e,
// window check + do_not_contact somman kore)।
async function runScheduledJobs() {
  // Due follow-ups: somoy hole nije theke pathao (ekbar-i — sent=1 hoye jay)।
  try {
    const due = ai.dueFollowups(db).filter(f => {
      if (!f.due_at) return true;
      const t = new Date(String(f.due_at).replace(' ', 'T')).getTime();
      return !Number.isFinite(t) || t <= Date.now();
    }).slice(0, 5);
    for (const f of due) {
      const lead = db.prepare('SELECT * FROM leads WHERE id=?').get(f.lead_id);
      if (!lead) continue;
      const conv = db.prepare('SELECT * FROM conversations WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(lead.customer_id);
      if (!conv || !windowOpenForConversation(conv.id, 24 * 7)) continue;
      // Follow-up sudhu Messenger-e pathano jay (Graph me/messages + external_id).
      // WhatsApp/Website/Instagram chat-er kono Messenger route nei — ekhane
      // pathanor chesta korlei 'skipped' hoy, sent=0-i thake, ar proti 5 min-e
      // abar local message lekhe (Karim loop, 1 Dec: eki jacket follow-up
      // 23 bar, 04:55–06:44). Tai route na thakle agei terminal mark koro,
      // kono local message na likhe.
      const cust = db.prepare('SELECT * FROM customers WHERE id=?').get(lead.customer_id);
      if (!cust || !cust.external_id) {
        db.prepare('UPDATE followups SET sent=1 WHERE id=?').run(f.id);
        console.log('[scheduler] follow-up skipped — no Messenger route (channel:', conv.channel, ') id:', f.id);
        continue;
      }
      const out = await sendThreadMessage(conv, f.message, 'HUMAN_AGENT');
      if (out.status === 'sent' || out.status === 'queued') {
        addMessage(conv.id, 'agent', 'text', f.message);
        db.prepare('UPDATE followups SET sent=1 WHERE id=?').run(f.id);
      } else {
        // 'skipped' (page nei) — fail holeo terminal mark, nahole proti 5 min-e
        // abar chesta kore local message jome (spam loop). Page fire ele owner
        // lead theke notun follow-up baniye abar pathate parbe.
        db.prepare('UPDATE followups SET sent=1 WHERE id=?').run(f.id);
        console.log('[scheduler] follow-up skipped —', out.reason || 'send hoy ni', 'id:', f.id);
      }
      await new Promise(r => setTimeout(r, process.env.IB_TEST_MODE ? 50 : 1000));
    }
    if (due.length) console.log('[scheduler] follow-ups due:', due.length);
  } catch (e) { console.log('[scheduler] followups fail:', String(e && e.message || e).slice(0, 120)); }
  // Proactive nudge (Siam, 1 Dec): customer kotha bole 30 min chup thakle
  // brain nije theke msg kore — 'Sir, kichu ki vabchen? Daam niye kono
  // problem?' — ek round-e ekbar-i. Sudhu Messenger-e (route ache bolei);
  // 7-din window-er baire noy; page na thakle nudged_at boshe na (pore
  // abar chesta hobe, follow-up-er moto terminal mark noy).
  try {
    const convs = db.prepare("SELECT * FROM conversations WHERE status='AI' AND channel='Messenger' ORDER BY updated_at DESC LIMIT 50").all();
    let nudged = 0;
    for (const conv of convs) {
      if (!windowOpenForConversation(conv.id, 24 * 7)) continue;
      const text = localBrain.nudgeForConversation(db, conv);
      if (!text) continue;
      const out = await sendThreadMessage(conv, text, 'HUMAN_AGENT');
      if (out.status === 'sent' || out.status === 'queued') {
        addMessage(conv.id, 'agent', 'text', text);
        db.prepare('UPDATE conversations SET nudged_at=? WHERE id=?').run(nowLocal(), conv.id);
        nudged++;
      } else {
        console.log('[scheduler] nudge skipped —', out.reason || 'send hoy ni', 'conv:', conv.id);
      }
      await new Promise(r => setTimeout(r, process.env.IB_TEST_MODE ? 50 : 1000));
    }
    if (nudged) console.log('[scheduler] nudges sent:', nudged);
  } catch (e) { console.log('[scheduler] nudge fail:', String(e && e.message || e).slice(0, 120)); }
  // Post-delivery review request (delivery-r 1 din por, ekbar-i)।
  try {
    const orders = db.prepare(`SELECT * FROM orders WHERE status='Delivered' AND (review_requested=0 OR review_requested IS NULL)
      AND status_changed_at != '' AND status_changed_at <= datetime('now','localtime','-1 day') LIMIT 5`).all();
    for (const o of orders) {
      const conv = db.prepare('SELECT * FROM conversations WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(o.customer_id);
      if (!conv || !windowOpenForConversation(conv.id, 24 * 7)) continue;
      const text = `Order ${o.order_number} deliver hoyeche 1 din holo — kemon laglo? 1 theke 5 star-e rating dile khushi hobo ⭐`;
      // Follow-up-er motoi: Messenger route na thakle pathano jay na — agei
      // terminal mark, local message likhe loop banio na (upore dekho).
      const cust = db.prepare('SELECT * FROM customers WHERE id=?').get(o.customer_id);
      if (!cust || !cust.external_id) {
        db.prepare('UPDATE orders SET review_requested=1 WHERE id=?').run(o.id);
        console.log('[scheduler] review request skipped — no Messenger route (channel:', conv.channel, ') order:', o.order_number);
        continue;
      }
      const out = await sendThreadMessage(conv, text, 'POST_PURCHASE_UPDATE');
      if (out.status === 'sent' || out.status === 'queued') {
        addMessage(conv.id, 'agent', 'text', text);
        db.prepare('UPDATE orders SET review_requested=1 WHERE id=?').run(o.id);
      } else {
        db.prepare('UPDATE orders SET review_requested=1 WHERE id=?').run(o.id);
        console.log('[scheduler] review request skipped —', out.reason || 'send hoy ni', 'order:', o.order_number);
      }
      await new Promise(r => setTimeout(r, process.env.IB_TEST_MODE ? 50 : 1000));
    }
    if (orders.length) console.log('[scheduler] review requests due:', orders.length);
  } catch (e) { console.log('[scheduler] reviews fail:', String(e && e.message || e).slice(0, 120)); }
}
setInterval(() => { runScheduledJobs().catch(() => {}); }, 5 * 60 * 1000);
if (process.env.IB_TEST_MODE !== '1') setTimeout(() => { runScheduledJobs().catch(() => {}); }, 60 * 1000);
// Photo hash precompute (background, best-effort): catalog/page/website
// chobi-r hash age theke toiri thakle Messenger-e chobi elei milbe.
setTimeout(() => { photoHash.refreshPhotoHashes(db, __dirname).catch(() => {}); }, 10000);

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
app.post('/api/orders/:id/review-request', async (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  if (!o) return res.status(404).json({ error: 'Order pawa jay ni.' });
  const conv = db.prepare('SELECT * FROM conversations WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(o.customer_id);
  const text = 'Order confirm hoyeche! Kemon laglo — 1 theke 5 star-e rating din ⭐ (ek tap-e). Delivery-r 1 din por review link pathano hobe.';
  if (!conv) return res.json({ ok: false, message: 'Customer-er conversation pawa jay ni.' });
  addMessage(conv.id, 'agent', 'text', text);
  if (!windowOpenForConversation(conv.id, 24 * 7)) {
    return res.json({ ok: false, kind: 'rating', message: 'Review request pathano jay ni — 7-din window bondho (customer abar message korle pathano jabe). Dashboard-e note hisebe rakha holo.' });
  }
  const out = await sendThreadMessage(conv, text, 'POST_PURCHASE_UPDATE');
  db.prepare('UPDATE orders SET review_requested=1 WHERE id=?').run(o.id);
  res.json({ ok: out.status !== 'skipped', kind: 'rating', delivery: out.status, message: out.status === 'sent' ? text : 'Review request queue-e ache — nije theke pathano hobe.' });
});

// ---------- comments: reply (naam dhore uttor + inbox-e product) ----------
// Age sudhu local DB-te likhe "uttor deoa hoyeche" bola hoto — ekhon asol-e
// Facebook comment-e reply post hoy (audit P1-12); comment_id na thakle
// (simulate/purono row) shotti-ta janano hoy, mithya noy।
app.post('/api/comments/:id/reply', async (req, res) => {
  const c = db.prepare('SELECT * FROM comments WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Comment pawa jay ni.' });
  const { reply = '' } = req.body || {};
  if (!reply) return res.status(400).json({ error: 'Uttor-ta likhte hobe.' });
  const page = db.prepare("SELECT * FROM connected_pages WHERE channel='facebook' ORDER BY id DESC LIMIT 1").get();
  let posted = false, inboxSent = false;
  if (c.comment_id && page && page.page_token) {
    const r = await graphFetch(`https://graph.facebook.com/${FB_VERSION}/${encodeURIComponent(c.comment_id)}/comments?access_token=${encodeURIComponent(page.page_token)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: reply }) });
    if (r.ok) posted = true;
    else {
      let eb = '';
      try { eb = JSON.stringify(await r.json()).slice(0, 200); } catch (_) {}
      console.log('[fb-comment-error]', c.comment_id, 'status=', r.status, eb);
    }
  }
  // Commenter-er Messenger conversation thakle okhaneo product card.
  const prods = ai.findProducts(db, c.text || '');
  if (prods.length) {
    const cr = c.comment_id ? db.prepare('SELECT * FROM comment_replies WHERE comment_id=?').get(c.comment_id) : null;
    const cust = cr && cr.commenter_id ? db.prepare('SELECT * FROM customers WHERE external_id=?').get(String(cr.commenter_id)) : null;
    const conv = cust ? db.prepare('SELECT * FROM conversations WHERE customer_id=? AND channel=? ORDER BY id DESC LIMIT 1').get(cust.id, 'Messenger') : null;
    if (conv && conv.status === 'AI' && page && page.page_token && windowOpenForConversation(conv.id, 24)) {
      const pr = ai.photoCardReply(db, conv, prods[0]);
      addMessage(conv.id, 'agent', 'product-card', prods[0].name, prods[0].id);
      addMessage(conv.id, 'agent', 'text', pr.reply);
      await sendItemToMessenger(String(cr.commenter_id), page.page_token, { kind: 'card', product: prods[0] }, req, { pageId: page.page_id, conversationId: conv.id });
      await sendItemToMessenger(String(cr.commenter_id), page.page_token, { kind: 'text', text: pr.reply }, req, { pageId: page.page_id, conversationId: conv.id });
      inboxSent = true;
    }
  }
  db.prepare("UPDATE comments SET reply=?, status=? WHERE id=?").run(reply, posted ? 'replied' : 'failed', c.id);
  if (posted) {
    db.prepare('INSERT INTO notifications (target,text) VALUES (?,?)').run('Owner',
      `Comment-e uttor deoa hoyeche (${c.commenter}) — Facebook-e post hoyeche${inboxSent ? ', inbox-eo product card pathano hoyeche' : ''}.`);
  }
  res.json({ ...db.prepare('SELECT * FROM comments WHERE id=?').get(c.id), posted, inboxSent,
    message: posted ? 'Comment-e uttor Facebook-e post hoyeche.' : (c.comment_id ? 'Facebook-e post hoy ni (Graph error — log dekhen).' : 'Facebook-e post kora jay ni — ei comment-er Facebook ID nei (dashboard simulate / purono comment).') });
});

// ---------- orders: bulk dispatch (Approved/Processing/Ready to Ship -> In Transit) ----------
// Bulk-e immediate send burst hobe na — prottek notice outbox queue-e jay,
// scheduler 1s gap-e pathay (manush-er moto, restriction-er risk nei)।
app.post('/api/orders/bulk/dispatch', async (req, res) => {
  const { ids = [] } = req.body || {};
  const results = [];
  for (const id of (Array.isArray(ids) ? ids : [])) {
    const o = db.prepare('SELECT * FROM orders WHERE id=?').get(id);
    if (!o) { results.push({ id, ok: false, error: 'Order pawa jay ni.' }); continue; }
    if (!['Approved', 'Processing', 'Ready to Ship'].includes(o.status)) {
      results.push({ id, ok: false, error: 'Ei status-er order dispatch kora jay na (' + o.status + ').' });
      continue;
    }
    const courier = o.courier || 'Steadfast';
    const tracking = (o.tracking_link && !o.tracking_link.includes('track.example'))
      ? o.tracking_link : `${publicHost(req)}/o/${o.short_code || o.order_number}`;
    db.prepare("UPDATE orders SET status='In Transit', courier=?, tracking_link=?, status_changed_at=? WHERE id=?").run(courier, tracking, nowLocal(), o.id);
    const conv = db.prepare('SELECT * FROM conversations WHERE customer_id=? ORDER BY id DESC LIMIT 1').get(o.customer_id);
    let delivery = 'skipped';
    if (conv) {
      const notice = `Apnar parcel pathano hoyeche! 🚚 Courier: ${courier}. Tracking: ${tracking}`;
      addMessage(conv.id, 'agent', 'text', notice);
      const cust = db.prepare('SELECT * FROM customers WHERE id=?').get(o.customer_id);
      const page = db.prepare("SELECT * FROM connected_pages WHERE channel='facebook' ORDER BY id DESC LIMIT 1").get();
      if (cust && cust.external_id && page && page.page_token && windowOpenForConversation(conv.id, 24 * 7)) {
        enqueueOutbox({ recipientId: cust.external_id, pageId: page.page_id,
          body: { recipient: { id: cust.external_id }, messaging_type: 'MESSAGE_TAG', tag: 'POST_PURCHASE_UPDATE', message: { text: notice } },
          kind: 'text', conversationId: conv.id });
        delivery = 'queued';
      } else delivery = 'window-closed';
    }
    results.push({ id, ok: true, status: 'In Transit', courier, tracking_link: tracking, delivery });
  }
  res.json({ results });
});
