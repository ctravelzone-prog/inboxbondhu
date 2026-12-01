// Product categories test — side filter helpers, add category, move product,
// user choice wins over later sync (category_manual).
// Usage: node tests/product-categories.js
process.env.IB_TEST_MODE = '1';
process.env.PORT = '3462';
process.env.FACEBOOK_APP_SECRET = 'testsecret';
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const DB_PATH = require('path').join(__dirname, '..', 'data', 'inboxbondhu.db');
const BACKUP = '/tmp/ib-cats-live-backup.db';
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
const BASE = 'http://127.0.0.1:3462';
let token = '';
const api = async (method, path, body) => {
  const r = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', 'x-demo-token': token },
    body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};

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

  const catsOf = async () => (await api('GET', '/api/categories')).json;
  const countOf = (cats, name) => { const c = (Array.isArray(cats) ? cats : []).find(x => x.name === name); return c ? Number(c.count) : 0; };

  const before = await catsOf();
  const panjabiBefore = countOf(before, 'Panjabi');
  check('categories endpoint works', Array.isArray(before), 'got ' + typeof before);

  // 1. Add a product in Panjabi -> count goes up.
  const created = (await api('POST', '/api/products', { name: 'Winter Test Panjabi', price: 1000, category: 'Panjabi', stock: 5 })).json;
  check('product created in Panjabi', !!created && created.id, JSON.stringify(created).slice(0, 160));
  const afterAdd = await catsOf();
  check('Panjabi count +1 after add', countOf(afterAdd, 'Panjabi') === panjabiBefore + 1,
    'before=' + panjabiBefore + ' after=' + countOf(afterAdd, 'Panjabi'));

  // 2. Move it to a NEW category -> Winter (1), Panjabi drops back.
  const moved = (await api('POST', `/api/products/${created.id}/move`, { category: 'Winter' })).json;
  check('move sets category + manual flag', moved && moved.category === 'Winter' && Number(moved.category_manual) === 1, JSON.stringify(moved).slice(0, 160));
  const afterMove = await catsOf();
  check('sidebar shows Winter (1)', countOf(afterMove, 'Winter') === 1, JSON.stringify(afterMove).slice(0, 200));
  check('Panjabi count drops after move', countOf(afterMove, 'Panjabi') === panjabiBefore, 'got ' + countOf(afterMove, 'Panjabi'));

  // 3. Add a brand-new category from the Products page.
  const added = (await api('POST', '/api/categories', { name: 'Festive' })).json;
  check('add category ok', added && added.ok === true, JSON.stringify(added));
  const afterCat = await catsOf();
  check('Festive appears in the list (0)', afterCat.some(c => c.name === 'Festive'), JSON.stringify(afterCat).slice(0, 200));

  // 4. User choice wins: move a CATALOG product to Winter, then re-sync the
  // feed — the sync must NOT move it back to the feed category.
  const sync0 = (await api('POST', '/api/products/sync-catalog', { feedUrl: 'https://docs.google.com/spreadsheets/d/1R0ZPLuUv87KIAf4qUu5cRddLC6Z_z7CEi_q417kLT2w/export?format=csv' })).json;
  check('catalog synced before move test', sync0.ok === true && sync0.synced === 7, JSON.stringify(sync0).slice(0, 160));
  const all = (await api('GET', '/api/products')).json;
  const list = Array.isArray(all) ? all : (all.products || []);
  const rh = list.find(p => p.code === '15R270360056');
  check('catalog Red Handloom present', !!rh, 'catalog=' + list.filter(p => p.source === 'catalog').length);
  if (rh) {
    await api('POST', `/api/products/${rh.id}/move`, { category: 'Winter' });
    const sync = (await api('POST', '/api/products/sync-catalog', { feedUrl: 'https://docs.google.com/spreadsheets/d/1R0ZPLuUv87KIAf4qUu5cRddLC6Z_z7CEi_q417kLT2w/export?format=csv' })).json;
    check('sync-catalog still works', sync.ok === true && sync.synced === 7, JSON.stringify(sync).slice(0, 160));
    const all2 = (await api('GET', '/api/products')).json;
    const list2 = Array.isArray(all2) ? all2 : (all2.products || []);
    const rh2 = list2.find(p => p.code === '15R270360056');
    check('re-sync does NOT move it back to feed category', !!rh2 && rh2.category === 'Winter', JSON.stringify(rh2 || null).slice(0, 160));
    // Cleanup: move it back so the seeded catalog stays as found.
    await api('POST', `/api/products/${rh.id}/move`, { category: rh.category || 'Men' });
  }

  // 5. Side-list helpers (in-process, mocked products in 3 categories).
  const PC = require('../public/product-categories');
  const mockProducts = [
    { id: 1, name: 'A Panjabi', category: 'Panjabi' },
    { id: 2, name: 'B Panjabi', category: 'Panjabi' },
    { id: 3, name: 'C Saree', category: 'Saree' },
    { id: 4, name: 'D Shoes', category: 'Shoes' },
  ];
  const counts = PC.categoryCounts(mockProducts);
  check('helper counts correct', counts.Panjabi === 2 && counts.Saree === 1 && counts.Shoes === 1, JSON.stringify(counts));
  check('helper filter Panjabi -> 2 only', PC.filterByCategory(mockProducts, 'Panjabi').length === 2);
  check('helper filter All -> all 4', PC.filterByCategory(mockProducts, 'all').length === 4);
  check('helper filter Saree -> 1', PC.filterByCategory(mockProducts, 'Saree').length === 1);
  const html = PC.categoryListHtml(mockProducts, 'Panjabi');
  check('side list shows All + counts', html.includes('All products') && html.includes('Panjabi') && html.includes('cat-count">2<') && html.includes('cat-count">1<'), html.slice(0, 200));
  const html2 = PC.categoryListHtml([...mockProducts, { id: 5, name: 'E Winter', category: 'Winter' }], 'all');
  check('brand-new category appears in side list', html2.includes('Winter') && html2.includes('cat-count">1<'), html2.slice(0, 200));

  console.log(`\nproduct-categories: ${pass} passed, ${fail} failed`);
  restoreLiveDb();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('CRASH:', e); restoreLiveDb(); process.exit(1); });
