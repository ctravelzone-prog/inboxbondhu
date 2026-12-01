// Multiple photos per product test — add with 3 photos (cover = first),
// append/remove/reorder, old single-photo products still render.
// Usage: node tests/product-photos.js
process.env.IB_TEST_MODE = '1';
process.env.PORT = '3464';
process.env.FACEBOOK_APP_SECRET = 'testsecret';
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const DB_PATH = require('path').join(__dirname, '..', 'data', 'inboxbondhu.db');
const BACKUP = '/tmp/ib-photos-live-backup.db';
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
const BASE = 'http://127.0.0.1:3464';
let token = '';
const api = async (method, path, body) => {
  const r = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', 'x-demo-token': token },
    body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};
const U = ['https://example.com/p1.jpg', 'https://example.com/p2.jpg', 'https://example.com/p3.jpg', 'https://example.com/p4.jpg'];

(async () => {
  require('../server');
  for (let i = 0; i < 30; i++) {
    try { const r = await fetch(BASE + '/api/config'); if (r.ok) break; } catch (_) {}
    await sleep(500);
  }
  const login = await (await fetch(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@inboxbondhu.local', password: 'demo1234' }) })).json();
  token = login.token || '';
  check('login ok', !!token);

  // Fresh DB-te catalog thake na — sheet theke sync koro (smoke test-er moto).
  const sync = (await api('POST', '/api/products/sync-catalog', { feedUrl: 'https://docs.google.com/spreadsheets/d/1R0ZPLuUv87KIAf4qUu5cRddLC6Z_z7CEi_q417kLT2w/export?format=csv' })).json;
  check('sync-catalog returns synced 7', sync.ok === true && sync.synced === 7, JSON.stringify(sync).slice(0, 160));

  // 1. Add with 3 photos -> cover is the first.
  const created = (await api('POST', '/api/products', { name: 'Photo Test Panjabi', price: 1200, category: 'Panjabi', stock: 5, photos: [U[0], U[1], U[2]] })).json;
  check('product created with 3 photos', !!created && created.id, JSON.stringify(created).slice(0, 160));
  const photosOf = (p) => { try { const a = JSON.parse(p.photos || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; } };
  check('cover is the first photo', created && created.photo === U[0], 'photo=' + (created && created.photo));
  check('photos JSON holds all 3', created && photosOf(created).length === 3 && photosOf(created)[2] === U[2], JSON.stringify(created && created.photos));

  // 2. Landing page gallery lists all 3, main = cover.
  let r = await fetch(BASE + '/product/' + created.code);
  let html = await r.text();
  check('gallery page shows all 3 photos', html.includes(U[0]) && html.includes(U[1]) && html.includes(U[2]), html.slice(0, 200));
  check('gallery has thumbnails', html.includes('thumb'), html.slice(0, 200));

  // 3. Append a 4th photo -> cover stays the first.
  const ap = (await api('POST', `/api/products/${created.id}/photos`, { url: U[3] })).json;
  check('append photo -> 4, cover still first', ap && photosOf(ap).length === 4 && ap.photo === U[0], JSON.stringify(ap && ap.photos));

  // 4. Remove the 2nd photo -> gallery updates.
  const del = (await api('DELETE', `/api/products/${created.id}/photos`, { photo: U[1] })).json;
  check('remove photo -> 3 left', del && photosOf(del).length === 3 && !photosOf(del).includes(U[1]), JSON.stringify(del && del.photos));
  check('cover unchanged after remove', del && del.photo === U[0], 'photo=' + (del && del.photo));

  // 5. Reorder -> new first photo becomes the cover.
  const re = (await api('POST', `/api/products/${created.id}/photos/reorder`, { photos: [U[3], U[0], U[2]] })).json;
  check('reorder ok', re && photosOf(re).length === 3, JSON.stringify(re && re.photos));
  check('cover is the new first photo after reorder', re && re.photo === U[3] && photosOf(re)[0] === U[3], 'photo=' + (re && re.photo));
  const PP = require('../public/product-photos');
  check('coverPhoto helper returns the cover', PP.coverPhoto(re) === U[3], 'cover=' + PP.coverPhoto(re));
  check('helper falls back to single photo for old products', PP.coverPhoto({ photo: 'https://example.com/old.jpg', photos: '' }) === 'https://example.com/old.jpg');
  check('helper photosOf falls back to [photo]', PP.photosOf({ photo: 'https://example.com/old.jpg', photos: '' }).length === 1);

  // 6. Old single-photo catalog product still renders.
  r = await fetch(BASE + '/product/15R270360056');
  html = await r.text();
  check('old single-photo product still renders', r.status === 200 && html.includes('media.aarong.com') && html.includes('Red Handloom'), 'status=' + r.status);

  console.log(`\nproduct-photos: ${pass} passed, ${fail} failed`);
  restoreLiveDb();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('CRASH:', e); restoreLiveDb(); process.exit(1); });
