// Courier connect test (Pathao / Steadfast / RedX) — mocked provider APIs.
// Prottek provider-er connect flow + test-connection + order send-to-courier
// asol HTTP path diye check kora hoy; kono asol key/account noy.
// Usage: IB_TEST_MODE=1 node tests/courier-connect.js
process.env.IB_TEST_MODE = '1';
process.env.PORT = '3457';
process.env.COURIER_STEADFAST_BASE = 'http://127.0.0.1:3458/steadfast';
process.env.COURIER_PATHAO_BASE = 'http://127.0.0.1:3458/pathao';
process.env.COURIER_REDX_BASE = 'http://127.0.0.1:3458/redx';
const fs = require('fs');
const http = require('http');
const { DatabaseSync } = require('node:sqlite');
const DB_PATH = require('path').join(__dirname, '..', 'data', 'inboxbondhu.db');

// Fresh DB (live DB backup-e rekhe). NOTE: ei test data/inboxbondhu.db
// delete/restore kore — onno kono test/server-er sathe EK SATHE chalaben
// na (DB lock / khali-backup race hoy; 1 Dec-e eita ekbar hoyeche).
const BACKUP = '/tmp/ib-courier-live-backup.db';
if (fs.existsSync(DB_PATH)) fs.copyFileSync(DB_PATH, BACKUP);
try { fs.unlinkSync(DB_PATH); } catch (_) {}
try { fs.unlinkSync(DB_PATH + '-journal'); } catch (_) {}
const restoreLiveDb = () => {
  try { if (fs.existsSync(BACKUP)) fs.copyFileSync(BACKUP, DB_PATH); } catch (_) {}
  try { fs.unlinkSync(DB_PATH + '-journal'); } catch (_) {}
};

let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// --- Mock provider server (flags toggle pass/fail) ---
const flags = { steadfastFail: false, pathaoBadCreds: false, redxFail: false };
const seen = { steadfastHeaders: null, pathaoTokenBody: null };
const mock = http.createServer((req, res) => {
  let body = '';
  req.on('data', c => body += c);
  req.on('end', () => {
    const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    const url = req.url || '';
    if (url === '/steadfast/check-balance') {
      seen.steadfastHeaders = req.headers;
      if (flags.steadfastFail) return send(401, { status: 'error', message: 'Unauthorized' });
      return send(200, { status: 'success', data: { balance: 1250 } });
    }
    if (url === '/steadfast/create_order') {
      const b = JSON.parse(body || '{}');
      if (!b.invoice || !b.recipient_phone) return send(400, { status: 'error', message: 'invoice + phone lagbe' });
      return send(200, { status: 'success', message: 'Consignment has been created successfully.',
        consignment: { consignment_id: 1424107, tracking_code: 'ST100200' } });
    }
    if (url === '/pathao/aladdin/api/v1/issue-token') {
      const b = JSON.parse(body || '{}');
      seen.pathaoTokenBody = b;
      if (flags.pathaoBadCreds || b.client_id === 'BADCLIENT') return send(401, { message: 'Invalid client credentials' });
      return send(200, { token_type: 'Bearer', expires_in: 432000, access_token: 'MOCKPATHAO', refresh_token: 'MOCKREFRESH' });
    }
    if (url === '/pathao/aladdin/api/v1/stores') return send(200, { data: [{ store_id: 55876, store_name: 'Test Store' }] });
    if (url === '/pathao/aladdin/api/v1/orders') {
      const b = JSON.parse(body || '{}');
      if (!b.store_id) return send(400, { message: 'store_id missing' });
      return send(200, { message: 'Order Created Successfully', type: 'success', code: 200,
        data: { consignment_id: 'DZ010523G674QD', merchant_order_id: b.merchant_order_id, order_status: 'Pending', delivery_fee: 80 } });
    }
    if (url === '/redx/areas') {
      if (flags.redxFail) return send(401, { message: 'Invalid token' });
      return send(200, { areas: [{ id: 1, name: 'Dhaka' }, { id: 2, name: 'Chattogram' }] });
    }
    if (url === '/redx/parcel') {
      const b = JSON.parse(body || '{}');
      if (!b.delivery_area_id) return send(400, { message: 'delivery_area_id required' });
      return send(200, { tracking_id: '25A223SU17V6CH', message: 'Package is created successfully' });
    }
    return send(404, { message: 'mock: no route ' + url });
  });
});

const BASE = 'http://127.0.0.1:3457';
let token = '';
const api = async (method, path, body) => {
  const r = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', 'x-demo-token': token },
    body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};
const readRow = () => {
  const db = new DatabaseSync(DB_PATH);
  const row = db.prepare('SELECT * FROM courier_connections WHERE provider=?').get('steadfast');
  db.close();
  return row;
};
const orderRow = (num) => {
  const db = new DatabaseSync(DB_PATH);
  const row = db.prepare('SELECT * FROM orders WHERE order_number=?').get(num);
  db.close();
  return row;
};

(async () => {
  await new Promise(r => mock.listen(3458, r));
  require('../server'); // app.listen(PORT=3457) — test-mode server
  for (let i = 0; i < 30; i++) {
    try { const r = await fetch(BASE + '/api/config'); if (r.ok) break; } catch (_) {}
    await sleep(500);
  }
  const login = await (await fetch(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@inboxbondhu.local', password: 'demo1234' }) })).json();
  token = login.token || '';
  check('login ok', !!token);

  // 1. List: 3 provider, sobai not-connected, prottek-er connect field + guidance ache (kono dead entry noy).
  let list = (await api('GET', '/api/couriers')).json;
  check('list-e 3 provider', Array.isArray(list) && list.length === 3, JSON.stringify(list).slice(0, 200));
  for (const p of ['steadfast', 'pathao', 'redx']) {
    const row = (list || []).find(x => x.provider === p);
    check(`${p}: status not-connected`, row && row.status === 'not-connected');
    check(`${p}: connect field + guidance ache`, row && Array.isArray(row.fields) && row.fields.length > 0 && !!row.guidance);
  }

  // 2. Send korar age: connected na thakle honest 400.
  const send0 = await api('POST', '/api/orders/1/send-to-courier', { provider: 'steadfast' });
  check('send without connect -> 400 + connect bola', send0.status === 400 && /connect/i.test(send0.json.error || ''), JSON.stringify(send0.json));

  // 3. Steadfast connect: missing secret -> 400; tarpor save -> saved + masked hint.
  const miss = await api('POST', '/api/couriers/steadfast/connect', { api_key: 'ST_KEY_1234' });
  check('steadfast connect missing secret -> 400', miss.status === 400 && /Secret Key/i.test(miss.json.error || ''), JSON.stringify(miss.json));
  const save = await api('POST', '/api/couriers/steadfast/connect', { api_key: 'ST_KEY_1234', api_secret: 'ST_SECRET_5678' });
  check('steadfast connect save ok', save.status === 200 && save.json.ok === true && save.json.status === 'saved', JSON.stringify(save.json));
  check('steadfast key hint masked (••••1234)', save.json.key_hint === '••••1234', save.json.key_hint || '');
  const raw = readRow();
  check('steadfast key DB-te plaintext noy (encrypted)', raw && !String(raw.api_key_enc || '').includes('ST_KEY_1234') && !String(raw.api_secret_enc || '').includes('ST_SECRET_5678'));
  list = (await api('GET', '/api/couriers')).json;
  const stList = (list || []).find(x => x.provider === 'steadfast');
  check('GET list-e full key kothao nei', !JSON.stringify(list).includes('ST_KEY_1234') && !JSON.stringify(list).includes('ST_SECRET_5678'));

  // 4. Steadfast test: fail -> error status; pass -> connected.
  flags.steadfastFail = true;
  const tf = await api('POST', '/api/couriers/steadfast/test', {});
  check('steadfast test 401 -> ok:false + status error', tf.json.ok === false && tf.json.status === 'error', JSON.stringify(tf.json));
  check('steadfast test fail-e last_error ache', (await api('GET', '/api/couriers')).json.find(x => x.provider === 'steadfast').last_error.length > 0);
  flags.steadfastFail = false;
  const tp = await api('POST', '/api/couriers/steadfast/test', {});
  check('steadfast test pass -> connected', tp.json.ok === true && tp.json.status === 'connected', JSON.stringify(tp.json));
  check('steadfast test-e asol header gese (Api-Key)', (seen.steadfastHeaders || {})['api-key'] === 'ST_KEY_1234');

  // 5. Steadfast send: seed order IB-1001 -> In Transit + consignment id.
  const o1 = orderRow('IB-1001');
  const send1 = await api('POST', `/api/orders/${o1.id}/send-to-courier`, { provider: 'steadfast' });
  check('steadfast send ok + consignment 1424107', send1.json.ok === true && String(send1.json.consignment_id) === '1424107', JSON.stringify(send1.json));
  const o1b = orderRow('IB-1001');
  check('order In Transit + courier_ref save', o1b.status === 'In Transit' && o1b.courier_ref === '1424107' && o1b.courier === 'Steadfast', JSON.stringify({ status: o1b.status, courier_ref: o1b.courier_ref, courier: o1b.courier }));
  check('tracking link amader /o/ link (fake provider URL noy)', String(o1b.tracking_link || '').includes('/o/') && !String(o1b.tracking_link).includes('track.example'));

  // 6. RedX: connect + test pass; area id na thakle send 400 (exact missing); area id dile send ok.
  const rxSave = await api('POST', '/api/couriers/redx/connect', { api_key: 'REDX_TOKEN_9999' });
  check('redx connect save ok', rxSave.json.ok === true, JSON.stringify(rxSave.json));
  const rxTest = await api('POST', '/api/couriers/redx/test', {});
  check('redx test pass -> connected', rxTest.json.ok === true && rxTest.json.status === 'connected', JSON.stringify(rxTest.json));
  const o2 = orderRow('IB-1002');
  const rxSend0 = await api('POST', `/api/orders/${o2.id}/send-to-courier`, { provider: 'redx' });
  check('redx send without area id -> 400 + Delivery Area ID bola', rxSend0.status === 400 && /Delivery Area ID/i.test(rxSend0.json.error || ''), JSON.stringify(rxSend0.json));
  await api('POST', '/api/couriers/redx/connect', { api_key: 'REDX_TOKEN_9999', delivery_area_id: '1', delivery_area: 'Dhaka' });
  const rxTest2 = await api('POST', '/api/couriers/redx/test', {});
  check('redx re-test after area id -> connected', rxTest2.json.ok === true && rxTest2.json.status === 'connected', JSON.stringify(rxTest2.json));
  const rxSend = await api('POST', `/api/orders/${o2.id}/send-to-courier`, { provider: 'redx' });
  check('redx send ok + tracking 25A223SU17V6CH', rxSend.json.ok === true && rxSend.json.consignment_id === '25A223SU17V6CH', JSON.stringify(rxSend.json));

  // 7. Pathao: bad creds -> error; good creds -> connected + store auto-save; send ok.
  await api('POST', '/api/couriers/pathao/connect', { api_key: 'BADCLIENT', api_secret: 'PA_SECRET_2222', username: 'merchant@test.com', password: 'pass' });
  const paBad = await api('POST', '/api/couriers/pathao/test', {});
  check('pathao test bad creds -> error', paBad.json.ok === false && paBad.json.status === 'error', JSON.stringify(paBad.json));
  await api('POST', '/api/couriers/pathao/connect', { api_key: 'PA_CLIENT_1111', api_secret: 'PA_SECRET_2222', username: 'merchant@test.com', password: 'pass' });
  const paTest = await api('POST', '/api/couriers/pathao/test', {});
  check('pathao test pass -> connected', paTest.json.ok === true && paTest.json.status === 'connected', JSON.stringify(paTest.json));
  check('pathao token grant-e password grant + username gese', (seen.pathaoTokenBody || {}).grant_type === 'password' && (seen.pathaoTokenBody || {}).username === 'merchant@test.com');
  const paList = (await api('GET', '/api/couriers')).json.find(x => x.provider === 'pathao');
  check('pathao store_id auto-save (55876)', paList.has_store_id === true, JSON.stringify(paList));
  const o3 = orderRow('IB-1003');
  const paSend = await api('POST', `/api/orders/${o3.id}/send-to-courier`, { provider: 'pathao' });
  check('pathao send ok + consignment DZ010523G674QD', paSend.json.ok === true && paSend.json.consignment_id === 'DZ010523G674QD', JSON.stringify(paSend.json));

  // 8. Disconnect -> not-connected + send abar 400.
  await api('DELETE', '/api/couriers/steadfast', null);
  const afterDel = (await api('GET', '/api/couriers')).json.find(x => x.provider === 'steadfast');
  check('steadfast disconnect -> not-connected', afterDel.status === 'not-connected');
  const sendDel = await api('POST', `/api/orders/${o1.id}/send-to-courier`, { provider: 'steadfast' });
  check('disconnect-er por send -> 400', sendDel.status === 400);

  // 9. Ochena provider -> 400 (kokhono fake connected noy).
  const unk = await api('POST', '/api/couriers/fakecourier/test', {});
  check('ochena provider test -> 400', unk.status === 400);

  console.log(`\n${pass} PASS, ${fail} FAIL`);
  mock.close();
  restoreLiveDb();
  process.exit(fail ? 1 : 0);
})().catch(e => {
  console.error('TEST CRASH:', e);
  mock.close();
  restoreLiveDb();
  process.exit(1);
});
