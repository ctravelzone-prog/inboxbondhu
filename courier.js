// AI Inbox Flow — Courier connect (Pathao / Steadfast / RedX).
// Siam (1 Dec): Delivery/Courier section-e provider-gulo LISTED chilo kintu
// connect korar kono upay chilo na — Connect button-ta sudhu demo toast
// dito. Ekhon prottek provider-er REAL connect flow:
//   Connect (API credentials form) -> save (encrypted) -> Test connection
//   (provider-er asol API-te real call) -> Connected / Error status.
// API key kokhono repo-te noy, kokhono puro dekhano hoy na (sudhu sesh
// 4 digit hint), ar "connected" bola hoy sudhu asol API check pass korle.
// Key encrypt kora thake AES-256-GCM-e; key-ta env COURIER_ENC_KEY-e na
// thakle data/courier.key file-e toiri hoy (gitignored — kokhono commit noy).
// Steadfast-er kono sandbox nei — live key-e booking asol parcel; tai
// Test connection-e sudhu read-only /check-balance call kora hoy.
// Pathao OAuth password grant; RedX bearer token. Provider API docs:
//   Steadfast: portal.packzy.com/api/v1 — Api-Key + Secret-Key headers;
//     test GET /check-balance; create POST /create_order.
//   Pathao: api-hermes.pathao.com — POST /aladdin/api/v1/issue-token
//     (password grant) -> Bearer; create POST /aladdin/api/v1/orders.
//   RedX: openapi.redx.com.bd/v1.0.0-beta — API-ACCESS-TOKEN: Bearer;
//     test GET /areas; create POST /parcel.
// Base URL override: saved base_url, na thakle COURIER_<PROVIDER>_BASE env
// (test-e mock server-e point korar jonno), na thakle default.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PROVIDERS = {
  steadfast: {
    name: 'Steadfast',
    baseUrl: 'https://portal.packzy.com/api/v1',
    fields: [
      { key: 'api_key', label: 'API Key', required: true, hint: 'Steadfast merchant panel-er API section theke nin' },
      { key: 'api_secret', label: 'Secret Key', required: true, hint: 'Steadfast merchant panel-er API section theke nin' },
    ],
    guidance: 'API key nei? Steadfast merchant panel-er API section theke key + secret nin, tarpor ekhane bosan.',
    testNote: 'Test-e sudhu balance check (read-only) — kono parcel book hoy na.',
  },
  pathao: {
    name: 'Pathao',
    baseUrl: 'https://api-hermes.pathao.com',
    fields: [
      { key: 'api_key', label: 'Client ID', required: true, hint: 'Pathao merchant panel — Merchant API credentials' },
      { key: 'api_secret', label: 'Client Secret', required: true, hint: 'Pathao merchant panel — Merchant API credentials' },
      { key: 'username', label: 'Merchant email', required: true, hint: 'Pathao merchant login email' },
      { key: 'password', label: 'Merchant password', required: true, hint: 'Pathao merchant login password' },
      { key: 'store_id', label: 'Store ID (optional)', required: false, hint: 'Pathao store ID — na dile Test-er somoy store list theke prothom-ta neoa hobe' },
    ],
    guidance: 'API key nei? Pathao merchant panel-er Merchant API credentials theke Client ID + Client Secret nin.',
    testNote: 'Test-e sudhu access token neoa hoy (read-only) — kono order toiri hoy na.',
  },
  redx: {
    name: 'RedX',
    baseUrl: 'https://openapi.redx.com.bd/v1.0.0-beta',
    fields: [
      { key: 'api_key', label: 'API Access Token', required: true, hint: 'RedX merchant panel — OpenAPI token (JWT Bearer)' },
      { key: 'delivery_area_id', label: 'Delivery Area ID (optional)', required: false, hint: 'Parcel pathate lagbe — RedX panel / GET /areas theke nin' },
      { key: 'delivery_area', label: 'Delivery Area name (optional)', required: false, hint: 'Jemon: Dhaka' },
    ],
    guidance: 'API token nei? RedX merchant panel-er OpenAPI section theke access token nin.',
    testNote: 'Test-e sudhu delivery area list pora hoy (read-only) — kono parcel toiri hoy na.',
  },
};
const PROVIDER_IDS = Object.keys(PROVIDERS);

// --- Encryption (AES-256-GCM, key env ba gitignored local file) ---
function encryptionKey() {
  const envKey = String(process.env.COURIER_ENC_KEY || '').trim();
  if (envKey) {
    const buf = Buffer.from(envKey, 'base64');
    if (buf.length === 32) return buf;
    return crypto.createHash('sha256').update(envKey).digest();
  }
  const keyFile = path.join(__dirname, 'data', 'courier.key');
  try {
    if (fs.existsSync(keyFile)) {
      const buf = Buffer.from(fs.readFileSync(keyFile, 'utf8').trim(), 'base64');
      if (buf.length === 32) return buf;
    }
  } catch (_) {}
  const key = crypto.randomBytes(32);
  try { fs.mkdirSync(path.dirname(keyFile), { recursive: true }); fs.writeFileSync(keyFile, key.toString('base64'), { mode: 0o600 }); } catch (_) {}
  return key;
}
function enc(plain) {
  if (plain == null || String(plain) === '') return '';
  const key = encryptionKey();
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const out = Buffer.concat([c.update(String(plain), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), out]).toString('base64');
}
function dec(blob) {
  if (!blob) return '';
  try {
    const buf = Buffer.from(String(blob), 'base64');
    const iv = buf.subarray(0, 12), tag = buf.subarray(12, 28), data = buf.subarray(28);
    const d = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString('utf8');
  } catch (_) { return ''; }
}
function mask(value) {
  const v = String(value || '');
  if (!v) return '';
  return '••••' + v.slice(-4);
}

// --- DB ---
function ensureTables(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS courier_connections (
    provider TEXT PRIMARY KEY, api_key_enc TEXT DEFAULT '', api_secret_enc TEXT DEFAULT '',
    extra_enc TEXT DEFAULT '', status TEXT DEFAULT 'not-connected',
    last_tested_at TEXT DEFAULT '', last_error TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now','localtime')),
    updated_at TEXT DEFAULT (datetime('now','localtime')))`);
  try { db.exec(`ALTER TABLE orders ADD COLUMN courier_ref TEXT DEFAULT ''`); } catch (e) { /* already exists */ }
}
function baseFor(provider, savedBase) {
  const envBase = String(process.env['COURIER_' + provider.toUpperCase() + '_BASE'] || '').trim();
  return (envBase || String(savedBase || '').trim() || PROVIDERS[provider].baseUrl).replace(/\/$/, '');
}
function getConnection(db, provider) {
  ensureTables(db);
  const row = db.prepare('SELECT * FROM courier_connections WHERE provider=?').get(provider) || null;
  if (!row) return null;
  let extra = {};
  try { extra = JSON.parse(dec(row.extra_enc) || '{}'); } catch (_) { extra = {}; }
  return { provider, api_key: dec(row.api_key_enc), api_secret: dec(row.api_secret_enc),
    extra, status: row.status, last_tested_at: row.last_tested_at, last_error: row.last_error };
}
function listConnections(db) {
  ensureTables(db);
  return PROVIDER_IDS.map(id => {
    const c = getConnection(db, id);
    const p = PROVIDERS[id];
    if (!c) return { provider: id, name: p.name, status: 'not-connected', key_hint: '',
      last_tested_at: '', last_error: '', fields: p.fields, guidance: p.guidance, testNote: p.testNote, base_url: p.baseUrl };
    return { provider: id, name: p.name, status: c.status, key_hint: mask(c.api_key),
      last_tested_at: c.last_tested_at, last_error: c.last_error, fields: p.fields,
      guidance: p.guidance, testNote: p.testNote, base_url: baseFor(id, c.extra.base_url),
      has_store_id: !!c.extra.store_id, has_area_id: !!c.extra.delivery_area_id };
  });
}
function saveConnection(db, provider, creds) {
  if (!PROVIDERS[provider]) return { ok: false, error: 'Ochena courier provider.' };
  const p = PROVIDERS[provider];
  const missing = p.fields.filter(f => f.required && !String((creds && creds[f.key]) || '').trim()).map(f => f.label);
  if (missing.length) return { ok: false, error: 'Egulo lagbe: ' + missing.join(', ') };
  ensureTables(db);
  const extra = {};
  for (const f of p.fields) {
    if (f.key !== 'api_key' && f.key !== 'api_secret' && String((creds && creds[f.key]) || '').trim()) extra[f.key] = String(creds[f.key]).trim();
  }
  if (creds && String(creds.base_url || '').trim()) extra.base_url = String(creds.base_url).trim();
  const cur = getConnection(db, provider);
  const keep = (next, old) => (next != null && String(next).trim() !== '' ? String(next).trim() : (old || ''));
  db.prepare(`INSERT INTO courier_connections (provider,api_key_enc,api_secret_enc,extra_enc,status,updated_at)
    VALUES (?,?,?,?, 'saved', datetime('now','localtime'))
    ON CONFLICT(provider) DO UPDATE SET api_key_enc=excluded.api_key_enc, api_secret_enc=excluded.api_secret_enc,
    extra_enc=excluded.extra_enc, status='saved', updated_at=datetime('now','localtime')`)
    .run(provider, enc(keep(creds.api_key, cur && cur.api_key)), enc(keep(creds.api_secret, cur && cur.api_secret)), enc(JSON.stringify(extra)));
  return { ok: true, status: 'saved', key_hint: mask(keep(creds.api_key, cur && cur.api_key)) };
}
function deleteConnection(db, provider) {
  ensureTables(db);
  db.prepare('DELETE FROM courier_connections WHERE provider=?').run(provider);
  return { ok: true };
}
function setStatus(db, provider, status, lastError) {
  db.prepare(`UPDATE courier_connections SET status=?, last_tested_at=datetime('now','localtime'), last_error=?, updated_at=datetime('now','localtime') WHERE provider=?`)
    .run(status, lastError || '', provider);
}

// --- Provider HTTP (real API; 10s timeout; kokhono key log-e noy) ---
async function callJson(url, opts = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const r = await fetch(url, { ...opts, signal: ctrl.signal });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, json: j };
  } catch (e) {
    return { ok: false, status: 0, json: {}, error: String(e && e.message || e).slice(0, 120) };
  } finally { clearTimeout(timer); }
}
function errText(res) {
  const j = res.json || {};
  return String((j && (j.message || j.error || j.message_en)) || '') || `HTTP ${res.status}`;
}
async function testConnection(db, provider) {
  const c = getConnection(db, provider);
  if (!c || !c.api_key) return { ok: false, status: 'not-connected', error: `${PROVIDERS[provider].name}-er API key deoa hoy ni — age Connect korun. ${PROVIDERS[provider].guidance}` };
  const base = baseFor(provider, c.extra.base_url);
  let res, detail = '';
  if (provider === 'steadfast') {
    res = await callJson(`${base}/check-balance`, { headers: { 'Api-Key': c.api_key, 'Secret-Key': c.api_secret, 'Content-Type': 'application/json' } });
    if (res.ok) detail = 'Balance check pass — key + secret thik ache.';
  } else if (provider === 'pathao') {
    res = await callJson(`${base}/aladdin/api/v1/issue-token`, { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: c.api_key, client_secret: c.api_secret, grant_type: 'password', username: c.extra.username || '', password: c.extra.password || '' }) });
    if (res.ok && res.json.access_token) {
      detail = 'Access token paoa geche — credentials thik ache.';
      // Store list theke store_id auto-nin (na thakle): parcel pathate lagbe.
      if (!c.extra.store_id) {
        const st = await callJson(`${base}/aladdin/api/v1/stores`, { headers: { Authorization: `Bearer ${res.json.access_token}` } });
        const list = (st.json && (st.json.data || st.json.stores)) || [];
        if (Array.isArray(list) && list.length && list[0].store_id) {
          const extra = { ...c.extra, store_id: String(list[0].store_id) };
          db.prepare(`UPDATE courier_connections SET extra_enc=? WHERE provider=?`).run(enc(JSON.stringify(extra)), provider);
          detail += ` Store ID ${list[0].store_id} auto-save holo.`;
        }
      }
    } else if (res.ok) { res = { ok: false, status: res.status, json: res.json }; }
  } else if (provider === 'redx') {
    res = await callJson(`${base}/areas`, { headers: { 'API-ACCESS-TOKEN': `Bearer ${c.api_key}` } });
    if (res.ok) detail = 'Area list paoa geche — token thik ache.';
  }
  if (res && res.ok) {
    setStatus(db, provider, 'connected', '');
    return { ok: true, status: 'connected', message: detail };
  }
  const msg = res && res.error ? res.error : errText(res || {});
  setStatus(db, provider, 'error', msg.slice(0, 200));
  return { ok: false, status: 'error', error: `${PROVIDERS[provider].name} test fail: ${msg}` };
}

// --- Send an order to the connected courier (real consignment) ---
// Order + product DB theke; tracking link kokhono provider-er banano URL
// noy — amader /o/:short_code-i tracking link (dispatch-er eki niyom).
async function sendOrder(db, provider, order) {
  const c = getConnection(db, provider);
  if (!c || !c.api_key) return { ok: false, error: `${PROVIDERS[provider].name} connect kora nei — age API key diye Connect korun, tarpor Test connection pass korun.` };
  if (c.status !== 'connected') return { ok: false, error: `${PROVIDERS[provider].name} ekhono Connected noy (status: ${c.status}) — age Test connection pass korun.` };
  if (!order || !order.address || !order.phone) return { ok: false, error: 'Order-e thikana/phone nei — age order-ta complete korun.' };
  const product = order.product_id ? db.prepare('SELECT * FROM products WHERE id=?').get(order.product_id) : null;
  const itemName = product ? product.name : 'Product';
  const qty = Number(order.quantity || 1);
  const total = Number(order.total || 0);
  const base = baseFor(provider, c.extra.base_url);
  if (provider === 'steadfast') {
    const res = await callJson(`${base}/create_order`, { method: 'POST',
      headers: { 'Api-Key': c.api_key, 'Secret-Key': c.api_secret, 'Content-Type': 'application/json' },
      body: JSON.stringify({ invoice: order.order_number, recipient_name: order.customer_name || 'Customer',
        recipient_phone: order.phone, recipient_address: order.address, cod_amount: total,
        note: `${itemName} x${qty}`, item_description: itemName }) });
    if (!res.ok) return { ok: false, error: `Steadfast consignment fail: ${errText(res)}` };
    const cons = res.json.consignment || res.json.data || res.json;
    const cid = cons.consignment_id || cons.consignmentId;
    const tcode = cons.tracking_code || cons.trackingCode || '';
    if (!cid) return { ok: false, error: 'Steadfast uttor dilo kintu consignment_id pelam na.' };
    return { ok: true, consignment_id: String(cid), tracking_code: String(tcode) };
  }
  if (provider === 'pathao') {
    if (!c.extra.store_id) return { ok: false, error: 'Pathao Store ID nei — Test connection-e store auto-save hoy ni; Pathao panel theke Store ID niye Connect form-e bosan.' };
    const tok = await callJson(`${base}/aladdin/api/v1/issue-token`, { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: c.api_key, client_secret: c.api_secret, grant_type: 'password', username: c.extra.username || '', password: c.extra.password || '' }) });
    if (!tok.ok || !tok.json.access_token) return { ok: false, error: `Pathao token fail: ${errText(tok)}` };
    const res = await callJson(`${base}/aladdin/api/v1/orders`, { method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok.json.access_token}` },
      body: JSON.stringify({ store_id: Number(c.extra.store_id), merchant_order_id: order.order_number,
        recipient_name: order.customer_name || 'Customer', recipient_phone: order.phone,
        recipient_address: order.address, delivery_type: 48, item_type: 2,
        item_quantity: qty, item_weight: '0.5', amount_to_collect: total, item_description: itemName }) });
    if (!res.ok) return { ok: false, error: `Pathao order fail: ${errText(res)}` };
    const data = res.json.data || res.json;
    const cid = data.consignment_id || data.consignmentId;
    if (!cid) return { ok: false, error: 'Pathao uttor dilo kintu consignment_id pelam na.' };
    return { ok: true, consignment_id: String(cid), tracking_code: String(cid) };
  }
  if (provider === 'redx') {
    if (!c.extra.delivery_area_id) return { ok: false, error: 'RedX Delivery Area ID nei — Connect form-e Delivery Area ID bosan (RedX panel / GET /areas theke paben).' };
    const res = await callJson(`${base}/parcel`, { method: 'POST',
      headers: { 'API-ACCESS-TOKEN': `Bearer ${c.api_key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer_name: order.customer_name || 'Customer', customer_phone: order.phone,
        delivery_area: c.extra.delivery_area || 'Dhaka', delivery_area_id: Number(c.extra.delivery_area_id),
        customer_address: order.address, cash_collection_amount: total, parcel_weight: 1,
        value: total, product_description: itemName }) });
    if (!res.ok) return { ok: false, error: `RedX parcel fail: ${errText(res)}` };
    const data = res.json.data || res.json;
    const tid = data.tracking_id || data.trackingId || data.tracking_code;
    if (!tid) return { ok: false, error: 'RedX uttor dilo kintu tracking_id pelam na.' };
    return { ok: true, consignment_id: String(tid), tracking_code: String(tid) };
  }
  return { ok: false, error: 'Ochena courier provider.' };
}

module.exports = { PROVIDERS, PROVIDER_IDS, listConnections, getConnection, saveConnection, deleteConnection, testConnection, sendOrder, ensureTables, mask, enc, dec };
