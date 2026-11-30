// Bill image — Messenger-e pathano designed bill (AiPraktor-er bill image-er moto):
// page-er logo + naam, ORDER #, status progress, deliver-to, item, totals,
// "Thank you for shopping", "Powered by AI Inbox Flow". SVG -> sharp -> PNG.
// Best-effort: sharp na thakle ba kichu fail korle null fire (tokhon text bill jabe).
const fs = require('fs');
const path = require('path');

// Bengali font (repo-te bundle): Render-er moto host-e system-e Bangla font
// nao thakte pare — tai Noto Sans Bengali fonts/ -e rakha, fontconfig-ke
// oi dir-ta dekhiye deoa hoy (system font-o sathe thakbe).
const FONTS_DIR = path.join(__dirname, 'fonts');
try {
  const conf = `<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "fonts.dtd">\n<fontconfig>\n  <dir>${FONTS_DIR}</dir>\n  <dir>/usr/share/fonts</dir>\n  <dir>/usr/local/share/fonts</dir>\n  <cachedir>/tmp/fontconfig-cache</cachedir>\n</fontconfig>\n`;
  const confPath = path.join(FONTS_DIR, 'fonts.conf');
  if (!fs.existsSync(confPath) || fs.readFileSync(confPath, 'utf8') !== conf) fs.writeFileSync(confPath, conf);
  if (!process.env.FONTCONFIG_FILE) process.env.FONTCONFIG_FILE = confPath;
} catch (_) { /* system font-ei cholbe */ }

const BILL_DIR = path.join(__dirname, 'public', 'bills');
const FONT = 'Noto Sans Bengali, sans-serif';

function escXml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function wrapText(text, max) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (cur && (cur + ' ' + w).length > max) { lines.push(cur); cur = w; }
    else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}
async function fetchImageBase64(urlOrPath) {
  try {
    if (!urlOrPath || typeof urlOrPath !== 'string') return null;
    if (/^https?:\/\//i.test(urlOrPath)) {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 5000);
      const r = await fetch(urlOrPath, { signal: ctrl.signal });
      clearTimeout(t);
      if (!r.ok) return null;
      const buf = Buffer.from(await r.arrayBuffer());
      let ct = (r.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
      // SVG <image> (librsvg) WebP decode korte pare na — Aarong-er chobi
      // .jpg URL holeo asole WebP ashe; tai JPEG-e convert kore nao.
      if (ct === 'image/webp' || (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46)) {
        try {
          const sharp = require('sharp');
          const jpg = await sharp(buf).jpeg({ quality: 82 }).toBuffer();
          return `data:image/jpeg;base64,${jpg.toString('base64')}`;
        } catch (_) { /* convert na hole asol bytes-i jabe */ }
      }
      return `data:${ct};base64,${buf.toString('base64')}`;
    }
    const p = urlOrPath.startsWith('/') ? path.join(__dirname, 'public', urlOrPath) : path.join(__dirname, urlOrPath);
    if (!fs.existsSync(p) || !fs.statSync(p).isFile()) return null;
    const ext = path.extname(p).toLowerCase();
    const ct = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return `data:${ct};base64,${fs.readFileSync(p).toString('base64')}`;
  } catch (_) { return null; }
}
// Connected page-er profile picture (Graph API — redirect hoye CDN URL-e jay).
async function pageLogoBase64(page, fbVersion) {
  try {
    if (!page || !page.page_id || !page.page_token) return null;
    const u = `https://graph.facebook.com/${fbVersion || 'v21.0'}/${encodeURIComponent(page.page_id)}/picture?type=large&access_token=${encodeURIComponent(page.page_token)}`;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const r = await fetch(u, { signal: ctrl.signal, redirect: 'follow' });
    clearTimeout(t);
    if (!r.ok || !r.url || r.url === u) return null;
    return await fetchImageBase64(r.url);
  } catch (_) { return null; }
}

// Bill SVG banao — order page-er design-i (dark header, progress, deliver-to,
// item, lime Total box, thanks + Powered by). Height content onujayi bare.
function billSvg({ order, product, pageName, logo, photo, brandName }) {
  const W = 720;
  const steps = order.steps || {};
  const stepDefs = [
    ['Confirmed', !!steps.confirmed], ['Packed', !!steps.packed],
    ['On the way', !!steps.onway], ['Delivered', !!steps.delivered],
  ];
  const addrLines = wrapText(order.address || '', 46);
  const nameLines = wrapText(product.name || '', 38);
  const sizePart = order.size ? ` (size ${order.size})` : '';
  const codePart = product.code ? ` · ${product.code}` : '';
  // Body age banao, sheshe height ber koro (age theke height andaje milto na).
  const out = [];
  let y = 0;
  out.push(`<rect width="${W}" height="2000" fill="#F7F5EF"/>`);
  out.push(`<defs><clipPath id="logoClip"><circle cx="52" cy="46" r="28"/></clipPath></defs>`);
  // Header (dark) — page logo + naam, dan-e ORDER #.
  out.push(`<rect width="${W}" height="92" fill="#17181A"/>`);
  if (logo) out.push(`<image href="${logo}" x="24" y="18" width="56" height="56" clip-path="url(#logoClip)"/>`);
  else out.push(`<circle cx="52" cy="46" r="28" fill="#C3F53C"/><text x="52" y="55" font-family="${FONT}" font-size="26" font-weight="bold" fill="#17181A" text-anchor="middle">${escXml((pageName || 'S')[0].toUpperCase())}</text>`);
  out.push(`<text x="96" y="56" font-family="${FONT}" font-size="26" font-weight="bold" fill="#FFFFFF">${escXml(pageName || '')}</text>`);
  out.push(`<text x="${W - 24}" y="38" font-family="${FONT}" font-size="12" fill="#9AA0A6" text-anchor="end" letter-spacing="2">ORDER</text>`);
  out.push(`<text x="${W - 24}" y="68" font-family="${FONT}" font-size="24" font-weight="bold" fill="#C3F53C" text-anchor="end">#${escXml(order.order_number)}</text>`);
  y = 92;
  // Order status.
  y += 30;
  out.push(`<text x="24" y="${y}" font-family="${FONT}" font-size="11" fill="#9AA0A6" letter-spacing="2">ORDER STATUS</text>`);
  y += 16;
  const segW = 162, gap = 8;
  stepDefs.forEach(([label, done], i) => {
    const x = 24 + i * (segW + gap);
    out.push(`<rect x="${x}" y="${y}" width="${segW}" height="6" rx="3" fill="${done ? '#C3F53C' : '#E4E2D8'}"/>`);
    out.push(`<text x="${x}" y="${y + 24}" font-family="${FONT}" font-size="12" font-weight="${done ? 'bold' : 'normal'}" fill="${done ? '#17181A' : '#9AA0A6'}">${escXml(label)}</text>`);
  });
  y += 46;
  out.push(`<text x="24" y="${y}" font-family="${FONT}" font-size="13" fill="#6B7280">Placed ${escXml(order.placed || '')}</text>`);
  out.push(`<text x="${W - 24}" y="${y}" font-family="${FONT}" font-size="13" fill="#6B7280" text-anchor="end">${order.itemCount || 1} item</text>`);
  y += 16;
  out.push(`<line x1="24" y1="${y}" x2="${W - 24}" y2="${y}" stroke="#E4E2D8" stroke-width="1"/>`);
  // Deliver to.
  y += 30;
  out.push(`<text x="24" y="${y}" font-family="${FONT}" font-size="11" fill="#9AA0A6" letter-spacing="2">DELIVER TO</text>`);
  y += 26;
  out.push(`<text x="24" y="${y}" font-family="${FONT}" font-size="18" font-weight="bold" fill="#17181A">${escXml(order.customer_name || '')}</text>`);
  y += 24;
  out.push(`<text x="24" y="${y}" font-family="${FONT}" font-size="15" fill="#17181A">${escXml(order.phone || '')}</text>`);
  for (const ln of addrLines) {
    y += 24;
    out.push(`<text x="24" y="${y}" font-family="${FONT}" font-size="15" fill="#17181A">${escXml(ln)}</text>`);
  }
  y += 16;
  out.push(`<line x1="24" y1="${y}" x2="${W - 24}" y2="${y}" stroke="#E4E2D8" stroke-width="1"/>`);
  // Item.
  y += 30;
  out.push(`<text x="24" y="${y}" font-family="${FONT}" font-size="11" fill="#9AA0A6" letter-spacing="2">ITEM</text>`);
  y += 14;
  const itemTop = y;
  // Photo clip: clipPath-er rect item-er asol y-te hote hobe (defs-e y=0 dile
  // chobi kete jeto) — tai clip ekhanei define kora holo.
  out.push(`<clipPath id="photoClip"><rect x="24" y="${itemTop}" width="76" height="76" rx="10"/></clipPath>`);
  if (photo) out.push(`<g clip-path="url(#photoClip)"><image href="${photo}" x="24" y="${itemTop}" width="76" height="76" preserveAspectRatio="xMidYMid slice"/></g>`);
  else out.push(`<rect x="24" y="${itemTop}" width="76" height="76" rx="10" fill="#E4E2D8"/><text x="62" y="${itemTop + 48}" font-family="${FONT}" font-size="30" fill="#9AA0A6" text-anchor="middle">🛍️</text>`);
  let ty = itemTop + 26;
  for (const ln of nameLines) {
    out.push(`<text x="116" y="${ty}" font-family="${FONT}" font-size="17" font-weight="bold" fill="#17181A">${escXml(ln)}${ln === nameLines[nameLines.length - 1] ? escXml(sizePart) : ''}</text>`);
    ty += 26;
  }
  out.push(`<text x="116" y="${ty}" font-family="${FONT}" font-size="14" fill="#6B7280">${order.qty || 1} × ৳${product.price || 0}${escXml(codePart)}</text>`);
  out.push(`<text x="${W - 24}" y="${itemTop + 30}" font-family="${FONT}" font-size="17" font-weight="bold" fill="#17181A" text-anchor="end">৳${(product.price || 0) * (order.qty || 1)}</text>`);
  y = itemTop + 76 + 20;
  out.push(`<line x1="24" y1="${y}" x2="${W - 24}" y2="${y}" stroke="#E4E2D8" stroke-width="1"/>`);
  // Bill rows.
  y += 30;
  const row = (label, value, bold, green) => {
    out.push(`<text x="24" y="${y}" font-family="${FONT}" font-size="15" fill="#17181A">${escXml(label)}</text>`);
    out.push(`<text x="${W - 24}" y="${y}" font-family="${FONT}" font-size="15" font-weight="${bold ? 'bold' : 'normal'}" fill="${green ? '#15803D' : '#17181A'}" text-anchor="end">${escXml(value)}</text>`);
    y += 28;
  };
  row('Subtotal', `৳${order.subtotal || 0}`);
  if (order.discount) row('Discount', `− ৳${order.discount}`);
  row('Delivery', order.deliveryFree ? 'Free' : `৳${order.delivery || 0}`, false, !!order.deliveryFree);
  y += 6;
  out.push(`<rect x="24" y="${y}" width="${W - 48}" height="64" rx="12" fill="#F0F9D8"/>`);
  out.push(`<text x="44" y="${y + 26}" font-family="${FONT}" font-size="16" font-weight="bold" fill="#17181A">Total</text>`);
  out.push(`<text x="44" y="${y + 48}" font-family="${FONT}" font-size="12" fill="#6B7280">Cash on delivery</text>`);
  out.push(`<text x="${W - 44}" y="${y + 40}" font-family="${FONT}" font-size="24" font-weight="bold" fill="#17181A" text-anchor="end">৳${order.total || 0}</text>`);
  y += 64 + 34;
  // Thanks + Powered by.
  out.push(`<text x="${W / 2}" y="${y}" font-family="${FONT}" font-size="16" font-weight="bold" fill="#17181A" text-anchor="middle">Thank you for shopping with ${escXml(pageName || '')}</text>`);
  y += 24;
  out.push(`<text x="${W / 2}" y="${y}" font-family="${FONT}" font-size="13" fill="#6B7280" text-anchor="middle">Questions? Just reply in this chat.</text>`);
  y += 22;
  out.push(`<text x="${W / 2}" y="${y}" font-family="${FONT}" font-size="12" fill="#9AA0A6" text-anchor="middle">◆ Powered by ${escXml(brandName || 'AI Inbox Flow')}</text>`);
  const H = y + 28;
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">\n${out.join('\n')}\n</svg>`, height: H };
}

// Bill image banao + public/bills/-e save koro. Return: '/bills/IB-1013.png' ba null.
async function renderBillImage({ order, product, page, pageName, brandName, fbVersion }) {
  try {
    const sharp = require('sharp');
    fs.mkdirSync(BILL_DIR, { recursive: true });
    const [logo, photo] = await Promise.all([
      pageLogoBase64(page, fbVersion),
      fetchImageBase64(product ? product.photo : null),
    ]);
    const { svg } = billSvg({ order, product, pageName: pageName || (page && page.page_name) || '', logo, photo, brandName });
    const outPath = path.join(BILL_DIR, `${order.order_number}.png`);
    await sharp(Buffer.from(svg)).png().toFile(outPath);
    return `/bills/${order.order_number}.png`;
  } catch (e) {
    console.log('[bill] image banano jay ni:', String(e && e.message || e).slice(0, 120));
    return null;
  }
}

module.exports = { renderBillImage, billSvg, fetchImageBase64, pageLogoBase64, escXml, wrapText };
