// Photo-match test (ROUND8, 1 Dec 2026) — Siam: "product picture dileo
// ber kore dite pare". pHash (16x16 average-hash) end-to-end: asol
// Aarong chobi download kore matchPhoto — exact chobi d=0 + thik product;
// resize/recompress variant d<=8 (strong); onno product-er chobi te oi
// product strong hoy na. Network-dependent: chobi download na hole SKIP
// (Aarong-er availability, amader code noy).
// Run: node tests/photo-match.js
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const ROOT = path.join(__dirname, '..');
const DB_FILE = path.join(ROOT, 'data', 'inboxbondhu.db');
const BACKUP = '/tmp/ib-photo-match-db-backup.db';
let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};

const PHOTOS = {
  '15R270360056': 'https://media.aarong.com/media/catalog/product/2/3/2310260002015.jpg?optimize=high&bg-color=255%2C255%2C255&fit=bounds&height=&width=1920',
  '03Z261201021': 'https://media.aarong.com/media/catalog/product/0/1/0120000040782_a.jpg?optimize=high&bg-color=255%2C255%2C255&fit=bounds&height=&width=1920',
  '21072600002': 'https://media.aarong.com/media/catalog/product/2/1/2107260000223.jpg?optimize=high&bg-color=255%2C255%2C255&fit=bounds&height=&width=1920',
  '15R260360474': 'https://media.aarong.com/media/catalog/product/0/0/0030000142056.jpg?optimize=high&bg-color=255%2C255%2C255&fit=bounds&height=&width=1920',
  '15R260360402': 'https://media.aarong.com/media/catalog/product/0/0/0030000142666.jpg?optimize=high&bg-color=255%2C255%2C255&fit=bounds&height=&width=1920',
  '15R250360395': 'https://media.aarong.com/media/catalog/product/0/0/0030000142094.jpg?optimize=high&bg-color=255%2C255%2C255&fit=bounds&height=&width=1920',
  '23102600006': 'https://media.aarong.com/media/catalog/product/2/3/2310260000615.jpg?optimize=high&bg-color=255%2C255%2C255&fit=bounds&height=&width=1920',
};

(async () => {
  try { if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, BACKUP); } catch (_) {}
  try { fs.unlinkSync(DB_FILE); } catch (_) {}
  const { initDb } = require('../db');
  const db = initDb();
  const ins = db.prepare(`INSERT INTO products (name,name_bn,price,size,stock,photo,category,description,video_link,delivery_days,code,source) VALUES (?,?,?,?,?,?,?,?,?,?,?, 'catalog')`);
  [
    ['Red Handloom Embroidered Cotton Panjabi', 'লাল পাঞ্জাবি', 1873, 'M, L, XL', 10, PHOTOS['15R270360056'], 'Panjabi', '', '', '2-3 din', '15R270360056'],
    ['White Printed Cotton T-Shirt', 'সাদা টি-শার্ট', 655, 'M, L, XL', 10, PHOTOS['03Z261201021'], 'T-Shirt', '', '', '2-3 din', '03Z261201021'],
    ['Light Olive Taaga Man Panjabi', 'হালকা জলপাই পাঞ্জাবি', 1459, 'M, L, XL', 10, PHOTOS['21072600002'], 'Panjabi', '', '', '2-3 din', '21072600002'],
    ['Beige Printed Cotton Panjabi', 'বেইজ পাঞ্জাবি', 1332, 'M, L, XL', 10, PHOTOS['15R260360474'], 'Panjabi', '', '', '2-3 din', '15R260360474'],
    ['Dark Brown Embroidered Cotton Slim Fit Panjabi', 'গাঢ় বাদামি পাঞ্জাবি', 2250, 'M, L, XL', 10, PHOTOS['15R260360402'], 'Panjabi', '', '', '2-3 din', '15R260360402'],
    ['White Printed Cotton Slim Fit Panjabi', 'সাদা পাঞ্জাবি', 1477, 'M, L, XL', 10, PHOTOS['15R250360395'], 'Panjabi', '', '', '2-3 din', '15R250360395'],
    ['Multicolour Printed Cotton Panjabi', 'বহুরঙা পাঞ্জাবি', 1909, 'M, L, XL', 10, PHOTOS['23102600006'], 'Panjabi', '', '', '2-3 din', '23102600006'],
  ].forEach(r => ins.run(...r));
  const { matchPhoto } = require('../photoHash');

  async function download(url) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!r.ok) return null;
      return Buffer.from(await r.arrayBuffer());
    } catch (_) { return null; }
  }
  const redBuf = await download(PHOTOS['15R270360056']);
  const shirtBuf = await download(PHOTOS['03Z261201021']);
  if (!redBuf || !shirtBuf) {
    console.log('SKIP: Aarong photo download failed (network) — photo-match not run');
    try { db.close(); } catch (_) {}
    try { if (fs.existsSync(BACKUP)) fs.copyFileSync(BACKUP, DB_FILE); } catch (_) {}
    process.exit(0);
  }

  // 1. Exact chobi -> d=0, thik product.
  let res = await matchPhoto(db, redBuf, ROOT);
  check('exact Red Panjabi photo -> d=0, right product', res.length > 0 && res[0].product.code === '15R270360056' && res[0].distance === 0, JSON.stringify(res.slice(0, 2).map(x => [x.product.code, x.distance])));
  // 2. Resize + recompress (Facebook-er moto) -> strong (d<=8), thik product.
  const smallBuf = await sharp(redBuf).resize(400).jpeg({ quality: 70 }).toBuffer();
  res = await matchPhoto(db, smallBuf, ROOT);
  check('resized/recompressed Red photo -> strong d<=8, right product', res.length > 0 && res[0].product.code === '15R270360056' && res[0].distance <= 8, JSON.stringify(res.slice(0, 2).map(x => [x.product.code, x.distance])));
  // 3. Onno product-er chobi -> oi product-i top-e, Red strong noy.
  res = await matchPhoto(db, shirtBuf, ROOT);
  const redEntry = res.find(x => x.product.code === '15R270360056');
  check('T-Shirt photo -> T-Shirt top, Red NOT strong (d>8)', res.length > 0 && res[0].product.code === '03Z261201021' && res[0].distance === 0 && (!redEntry || redEntry.distance > 8), JSON.stringify(res.slice(0, 3).map(x => [x.product.code, x.distance])));

  try { db.close(); } catch (_) {}
  try { if (fs.existsSync(BACKUP)) fs.copyFileSync(BACKUP, DB_FILE); else if (fs.existsSync(DB_FILE)) fs.unlinkSync(DB_FILE); } catch (_) {}
  console.log(`\nphoto-match: ${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('TEST ERROR:', e); try { if (fs.existsSync(BACKUP)) fs.copyFileSync(BACKUP, DB_FILE); } catch (_) {} process.exit(2); });
