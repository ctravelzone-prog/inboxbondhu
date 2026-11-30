// AI Inbox Flow — FREE photo matching: average-hash (pHash) with sharp.
// No paid API. A photo's 16x16 grayscale average-hash survives Facebook's
// recompression + resize (screenshot/forward of a catalog photo), where the
// old SHA-256 exact match failed on a single changed byte. A user-taken photo
// (different angle/lighting) will NOT match here — that goes to the AI brain
// (Gemini vision). This module is only the fast free pre-pass.
//
// WHY 16x16, not 8x8: measured on the 7 real StyleNest photos (1 Dec 2026)
// — 8x8 gave same-photo d=0-1 but a DIFFERENT product at d=2-3, and a 90%
// center-crop even MISIDENTIFIED (wrong product d=2 vs true d=3). 16x16
// separates cleanly: same photo recompressed/resized/bordered d=0-1,
// nearest other product d=9-10. A 90% crop lands at d=14 — candidate, not
// strong (safe: shown + asked, never confidently wrong).
//
// Hash format: 64 hex chars (256 bits). Hamming distance 0-256.
//   <= 8  : strong match (same photo, recompressed/resized)
//   9-20  : candidate (close — show up to 3, ask which one)
//   > 20  : no match
const sharp = require('sharp');
const HASH_HEX_LEN = 64;

// 16x16 grayscale average hash — 256-bit hex string.
async function computePhash(buf) {
  const raw = await sharp(buf).greyscale().resize(16, 16, { fit: 'fill' }).raw().toBuffer();
  if (!raw || raw.length < 256) return null;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += raw[i];
  const avg = sum / 256;
  let bits = '';
  for (let i = 0; i < 256; i++) bits += raw[i] >= avg ? '1' : '0';
  let hex = '';
  for (let i = 0; i < 256; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;
}

function hamming(a, b) {
  if (!a || !b || a.length !== b.length) return 256;
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) { d += x & 1; x >>= 1; }
  }
  return d;
}

// Download a product photo (remote URL or local /uploads path) -> buffer.
async function fetchPhotoBuffer(photo, baseDir) {
  const ph = String(photo || '');
  if (!ph) return null;
  try {
    if (/^https?:\/\//i.test(ph)) {
      const r = await fetch(ph, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) return null;
      return Buffer.from(await r.arrayBuffer());
    }
    if (ph.startsWith('/uploads/')) {
      const fs = require('fs');
      const path = require('path');
      return fs.readFileSync(path.join(baseDir, 'public', ph));
    }
  } catch (_) { return null; }
  return null;
}

// Hash for one product (DB cache in products.phash; lazy compute + store).
// Stale hash (purono 64-bit format) thakle abar compute koro.
async function productHash(db, p, baseDir) {
  if (p.phash && String(p.phash).length === HASH_HEX_LEN) return p.phash;
  const buf = await fetchPhotoBuffer(p.photo, baseDir);
  if (!buf) return null;
  let h = null;
  try { h = await computePhash(buf); } catch (_) { h = null; }
  if (h) {
    try { db.prepare('UPDATE products SET phash=? WHERE id=?').run(h, p.id); } catch (_) {}
    p.phash = h;
  }
  return h;
}

// Match an incoming photo buffer against all products with real photos
// (emoji demo photos have no file — skipped). Returns sorted
// [{product, distance}] — caller decides strong/candidate/no-match.
async function matchPhoto(db, buf, baseDir) {
  const target = await computePhash(buf);
  if (!target) return [];
  const rows = db.prepare("SELECT * FROM products WHERE photo LIKE 'http%' OR photo LIKE '/uploads/%'").all();
  const out = [];
  await Promise.all(rows.map(async (p) => {
    const h = await productHash(db, p, baseDir);
    if (!h) return;
    out.push({ product: p, distance: hamming(target, h) });
  }));
  out.sort((a, b) => a.distance - b.distance);
  return out;
}

// Background refresh: compute + store hashes for all catalog photos
// (best-effort — never throws, never blocks boot/sync).
async function refreshPhotoHashes(db, baseDir) {
  try {
    const rows = db.prepare("SELECT * FROM products WHERE (photo LIKE 'http%' OR photo LIKE '/uploads/%') AND (phash IS NULL OR phash='' OR LENGTH(phash)!=64)").all();
    if (!rows.length) return { done: 0 };
    let done = 0;
    for (const p of rows) {
      const h = await productHash(db, p, baseDir);
      if (h) done++;
    }
    if (done) console.log('[phash] product photo hash toiri holo:', done, 'ta');
    return { done };
  } catch (e) {
    console.log('[phash] refresh fail:', String(e && e.message || e).slice(0, 120));
    return { done: 0 };
  }
}

module.exports = { computePhash, hamming, matchPhoto, refreshPhotoHashes, productHash };
