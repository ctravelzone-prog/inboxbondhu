// AI Inbox Flow — FREE local rule-based AI engine (MASTER_PROMPT.md section 17).
// No paid API, no per-reply cost. Save Reply is the zero-cost core.
// HARD RULES: never invent price/stock/discount — price comes only from the
// seller's own product list. Unknown -> "jene janacchi" + notify team.
// AI BRAIN (ai-brain.js, Gemini free tier): rule branches-er pore brain
// jekono notun vashay uttor dey; brain na thakle (key nei / down / rate
// limit) niche rule branches-i fallback — kichu vangbe na.
const brain = require('./ai-brain');
// NIJER BRAIN (1 Dec 4:34 PM, Siam-er nirdesh): direct AI — kono third-party
// (Gemini/Groq) noy. brain-local.js server-er vitorei chole, kono baire-r
// API call nei. tryBrainReply ekhon sudhu etai dake; ai-brain.js-er
// Gemini/Groq code file-e ache kintu ar bebohar hoy na.
const localBrain = require('./brain-local');
// Asol salam shudhu egulo — 'hi'/'hello'/'hey' salam NOY, sadharon greeting.
// SALAM_WORDS (union) normalize/isGreetingOnly-er jonno thakbe — 'hi' ekhono
// greeting-only hisebe gonno hobe, kintu salam reply debe na.
const TRUE_SALAM_WORDS = ['assalamu alaikum','assalamualaikum','assalamu','alaikum','salam','adaab','আসসালামু আলাইকুম','আসসালামু','আলাইকুম','সালাম'];
const GREETING_WORDS = ['hello','hi','hey'];
const SALAM_WORDS = [...TRUE_SALAM_WORDS, ...GREETING_WORDS];
const FILLER_WORDS = ['please','plz','bhai','bhaiya','apu','sir','maam','madam','ta','ti','na','ki','ekta','ektu'];

function stripEmojis(s) {
  return s.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/gu, ' ');
}
function normalize(s) {
  let t = stripEmojis(String(s || '')).toLowerCase();
  t = t.replace(/[?!।.,;:()"']/g, ' ');
  t = t.replace(/\s+/g, ' ').trim();
  // drop salam + filler words for fuzzy matching
  const words = t.split(' ').filter(w => w && !SALAM_WORDS.includes(w) && !FILLER_WORDS.includes(w));
  return words.join(' ');
}
// Shobdo-sima (word boundary) diye milao — substring NOY: 'hi' jeno
// 'shirt'/'this'/'which'-er vitore na mele, 'salam' jeno 'salamander'-e na mele.
function wordPadded(s) {
  let t = stripEmojis(String(s || '')).toLowerCase();
  t = t.replace(/[?!।.,;:()"']/g, ' ').replace(/\s+/g, ' ').trim();
  return ' ' + t + ' ';
}
function hasSalam(s) {
  const t = wordPadded(s);
  return TRUE_SALAM_WORDS.some(w => t.includes(' ' + w + ' '));
}
function hasPlainGreeting(s) {
  const t = wordPadded(s);
  return GREETING_WORDS.some(w => t.includes(' ' + w + ' '));
}
function isGreetingOnly(s) {
  return normalize(s) === '';
}

// Split a burst of messages into question segments (for multi-question handling).
function splitQuestions(text) {
  return String(text || '').split(/[?।\n]+/).map(x => x.trim()).filter(Boolean);
}

// --- Save Reply matching (exact + fuzzy). Returns matched replies. ---
function findSaveReplies(db, text) {
  const norm = normalize(text);
  const rows = db.prepare('SELECT * FROM saved_replies').all();
  const matched = [];
  for (const r of rows) {
    const variants = String(r.trigger_text || '').split('|').filter(Boolean);
    for (const rawTrig of variants) {
      const origWords = rawTrig.trim().split(/\s+/).filter(Boolean).length;
      const trig = normalize(rawTrig);
      if (!trig) continue;
      // Multi-word trigger normalize-e 1 shobde neme gele ("size ki" -> "size",
      // "ki" filler bole muche jay) — seta diye jekono message milto ("size L"
      // thaklei size-chart reply jite jeto). Emon variant sudhu puro message
      // oi ek shobdo holei milbe.
      const trigWords = trig.split(' ').filter(Boolean);
      if (origWords > 1 && trigWords.length < 2) {
        if (norm === trig) { matched.push(r); break; }
        continue;
      }
      // exact trigger phrase OR all trigger words present
      const allWords = trigWords.length > 0 && trigWords.every(w => norm.includes(w));
      if (norm === trig || norm.includes(trig) || allWords) { matched.push(r); break; }
    }
  }
  return matched;
}

// Banglish banan-er variant (sharee/saree/shari, punjabi/panjabi...) —
// customer jevabei likhuk, catalogue-er sathe milte hobe. Bangla color
// (Roman + Bangla script) -> English, jate "lal panjabi" bolle Red product-i mile.
const SPELL_VARIANTS = { sharee: 'saree', shari: 'saree', sari: 'saree', punjabi: 'panjabi', kurtee: 'kurti', tshirt: 'tshirt', tee: 'tshirt',
  lal: 'red', sada: 'white', kalo: 'black', nil: 'blue', holud: 'yellow', sobuj: 'green', komola: 'orange', golapi: 'pink', beguni: 'purple', badami: 'brown', merun: 'maroon',
  'লাল': 'red', 'সাদা': 'white', 'কালো': 'black', 'নীল': 'blue', 'হলুদ': 'yellow', 'সবুজ': 'green', 'কমলা': 'orange', 'গোলাপি': 'pink', 'বেগুনি': 'purple', 'বাদামি': 'brown' };
function canonicalize(s) {
  return String(s || '').toLowerCase().replace(/-/g, '')
    .split(/[^a-z\u0980-\u09FF0-9]+/).map(w => SPELL_VARIANTS[w] || w).join(' ');
}

// --- Product lookup from the seller's own list (never invented). ---
// Score kore sajano: message-er shobdo joto beshi product-er naam-e mile,
// toto upore (\"Red Panjabi\" -> Red Panjabi-i pabe, sob Panjabi noy); soman
// score-e page catalog-er product age (page-er asol product-i asol), tarpor id.
function findProducts(db, text) {
  const norm = canonicalize(normalize(text));
  const words = norm.split(' ').filter(w => w.length > 2);
  // Sudhu dokan-er ASOL product (catalog/page/facebook) — demo seed kokhono
  // customer-ke quote kora jabe na (1 Dec live: Saree/Kurti demo thekei esechilo).
  const rows = brain.shopProducts(db);
  return rows.filter(p => {
    const hay = canonicalize(normalize(p.name + ' ' + p.name_bn + ' ' + p.category + ' ' + (p.code || '')));
    return words.some(w => hay.includes(w)) ||
      hay.split(' ').some(w => w.length > 2 && norm.includes(w));
  }).map(p => {
    const hay = canonicalize(normalize(p.name + ' ' + p.name_bn + ' ' + p.category + ' ' + (p.code || '')));
    // Score: puro shobdo milte hobe — substring noy ("red" diye "embroidered"
    // milto, tai Dark Brown-o Red Panjabi-r sathe tie korto).
    const hayWords = hay.split(' ').filter(Boolean);
    p._score = words.filter(w => hayWords.includes(w)).length;
    return p;
  }).sort((a, b) => (b._score - a._score)
    || (((a.source || 'demo') === 'catalog' ? 0 : 1) - ((b.source || 'demo') === 'catalog' ? 0 : 1))
    || (a.id - b.id));
}
function findProductByCode(db, code) {
  if (!code) return null;
  return db.prepare('SELECT * FROM products WHERE UPPER(code)=?').get(String(code).trim().toUpperCase()) || null;
}

// --- Chat order draft: postback theke confirm porjonto naam/thikana/phone. ---
// Draft 24 ghonta por expire hoy (audit P1-5): purono draft jeno ferot-asa
// customer-ke abandoned product-er order-e na tane.
const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;
function getDraft(db, conversationId) {
  const d = db.prepare('SELECT * FROM order_drafts WHERE conversation_id=?').get(conversationId) || null;
  if (d && d.created_at) {
    const age = Date.now() - new Date(String(d.created_at).replace(' ', 'T')).getTime();
    if (Number.isFinite(age) && age > DRAFT_TTL_MS) {
      db.prepare('DELETE FROM order_drafts WHERE conversation_id=?').run(conversationId);
      return null;
    }
  }
  return d;
}
function saveDraft(db, conversationId, fields) {
  const cur = getDraft(db, conversationId) || {};
  // Khali string ('') mane "notun tottho nei" — ager jana naam/phone/
  // thikana MUCHE fela noy. 1 Dec live bug: brain-er ek call-e phone
  // khali thakay saveDraft draft-er naam + phone '' diye overwrite kore
  // diyechilo, porer message-e AI abar phone chaite thake.
  const keep = (v, old) => (v != null && String(v).trim() !== '' ? v : (old || ''));
  const resolvedProduct = fields.product_id != null && fields.product_id !== 0 ? fields.product_id : (cur.product_id || 0);
  // created_at = ei order attempt-er shuru. Eki product-er draft-e
  // naam/phone/thikana jomle created_at bodlay na — nahole card-dedupe
  // (server.js) purono card-gulo ar chinte parto na. Product bodle
  // gele (notun attempt) created_at ekhon-e refresh hobe.
  const sameAttempt = cur.product_id && resolvedProduct === cur.product_id;
  const upsert = sameAttempt
    ? db.prepare(`INSERT INTO order_drafts (conversation_id,product_id,customer_name,address,phone,size,stage,coupon_code)
    VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(conversation_id) DO UPDATE SET
    product_id=excluded.product_id, customer_name=excluded.customer_name,
    address=excluded.address, phone=excluded.phone, size=excluded.size, stage=excluded.stage,
    coupon_code=excluded.coupon_code`)
    : db.prepare(`INSERT INTO order_drafts (conversation_id,product_id,customer_name,address,phone,size,stage,coupon_code)
    VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(conversation_id) DO UPDATE SET
    product_id=excluded.product_id, customer_name=excluded.customer_name,
    address=excluded.address, phone=excluded.phone, size=excluded.size, stage=excluded.stage,
    coupon_code=excluded.coupon_code,
    created_at=datetime('now','localtime')`);
  upsert.run(conversationId,
    resolvedProduct,
    keep(fields.customer_name, cur.customer_name),
    keep(fields.address, cur.address),
    keep(fields.phone, cur.phone),
    keep(fields.size, cur.size),
    fields.stage || cur.stage || 'awaiting-details',
    keep(fields.coupon_code, cur.coupon_code));
  return getDraft(db, conversationId);
}
function deleteDraft(db, conversationId) {
  db.prepare('DELETE FROM order_drafts WHERE conversation_id=?').run(conversationId);
}
// Customer-er deoa text theke naam / thikana / phone ber koro.
// Real message-er rokom: ek message-ei naam+phone+thikana thakte pare — label
// soho ("নাম: Nusrat Jahan, ঠিকানা: House 12, ..., ফোন: 01..." / "Name: ...,
// Address: ...") ba label chara ("Nusrat Jahan, House 12, Road 5, Dhanmondi,
// Dhaka"), abar burst ("MD Siam | middle badda, ... dhaka 1212" — prothom-ta
// naam, porer-ta thikana). Ager code sudhu '|' diye vag korto — comma diye
// jora message-e naam kokhono ber hoto na, tai order-collect loop-e atke jeto.
const AREA_WORDS = ['dhaka', 'badda', 'mirpur', 'uttara', 'banani', 'dhanmondi', 'chittagong', 'sylhet', 'khulna', 'rajshahi', 'barisal', 'rangpur', 'mymensingh', 'cumilla', 'gazipur', 'narayanganj', 'basa', 'basha', 'road', 'house', 'flat', 'sector', 'nagar', 'bazar', 'thana', 'zilla', 'goli', 'lane', 'block'];
const ACK_WORDS = new Set(['ok', 'okay', 'accha', 'achha', 'thik', 'thik ache', 'ha', 'haan', 'haa', 'yes', 'ji', 'hmm', 'dhonnobad', 'thanks', 'thank you', 'shukriya']);
const NAME_LABEL = 'আমার\\s+নাম|amar\\s+naam|my\\s+name\\s+is|নাম|name';
const ADDR_LABEL = 'আমার\\s+ঠিকানা|amar\\s+thikana|my\\s+address\\s+is|ঠিকানা|thikana|address';
const PHONE_LABEL = 'ফোন(?:\\s+নম্বর)?|phone(?:\\s+number)?|মোবাইল|mobile';
// Greeting / chhoto kotha-r tukro — naam/thikana kokhono hobe na (live bug
// 1 Dec 6:37 PM: "Hello Assalamu alaikum" order-er naam hoye gechilo;
// "kemon achen"-o naam hoye jeto).
const GREETING_LIKE = /hello|hi\b|hey|salam|assalamu|alaikum|namaskar|নমস্কার|আসসালামু|সালাম|kemon|kemom|kmn|khobor|valo|bhalo|dhonnobad|thanks|thank you|achen|achhen/i;
// Order-er naam hisebe greeting/small-talk kokhono cholbe na — purono
// draft-e thakle bad dao.
function sanitizeOrderName(v) {
  const s = String(v || '').trim();
  if (!s || s.toLowerCase() === 'customer') return '';
  if (isGreetingOnly(s) || GREETING_LIKE.test(s.toLowerCase())) return '';
  return s;
}
function parseOrderDetails(text) {
  const joined = String(text || '');
  const phone = (joined.match(/01[3-9]\d{8}/) || [null])[0];
  // size: "size L" / "Size: XL" / "L size" — order-er size (draft + order-e jabe).
  const sizeM = joined.match(/size\s*[:：]?\s*(xxl|xl|free size|\d{2}(?:\s*[,/]\s*\d{2})*|[sml])\b/i)
    || joined.match(/\b(xxl|xl|free size|[sml]|\d{2})\s+size\b/i);
  const size = sizeM ? sizeM[1].replace(/\s+/g, ' ').trim().toUpperCase() : '';
  // Ack-only message ("ok", "accha") — naam/thikana noy.
  if (ACK_WORDS.has(normalize(joined))) return { name: '', address: '', phone, size };
  // Puro message-tai greeting/chhoto kotha ("Hello Assalamu alaikum",
  // "Hi", "kemon achen") — naam/thikana noy, phone/size thakle tai dao.
  if (isGreetingOnly(joined)) return { name: '', address: '', phone, size };
  let name = '', address = '';
  let rest = joined;
  // Size phrase-ta soriye dao — na hole pass 2-e "size L" naam hoye jeto.
  rest = rest.replace(/size\s*[:：]?\s*(xxl|xl|free size|\d{2}(?:\s*[,/]\s*\d{2})*|[sml])\b/i, ' ')
    .replace(/\b(xxl|xl|free size|[sml]|\d{2})\s+size\b/i, ' ');

  // --- Pass 1: label diye lekha value (Bangla + English, colon thakuk ba na) ---
  // naam: "নাম: X" / "Name: X" / "আমার নাম X" — porer label/comma/pipe-e thambe.
  const nm = rest.match(new RegExp(`(?:^|[,\\s|])(?:${NAME_LABEL})\\s*[:：]?\\s*([A-Za-z\\u0980-\\u09FF.]+(?:\\s+[A-Za-z\\u0980-\\u09FF.]+){0,3}?)(?=\\s*(?:,|\\||ঠিকানা|thikana|address|ফোন|phone|মোবাইল|mobile|$))`, 'i'));
  if (nm) { name = nm[1].replace(/[.,\s]+$/g, '').trim(); rest = rest.replace(nm[0], ' '); }
  // thikana: "ঠিকানা: X" / "Address: X" — vitore comma thakte pare, porer label porjonto.
  // (JS-er \b ASCII-only — Bangla label-er pore kaj kore na, tai label-er pore
  // whitespace/colon/comma/end diye thamte hoy.)
  const am = rest.match(new RegExp(`(?:^|[,\\s|])(?:${ADDR_LABEL})\\s*[:：]?\\s*(.+?)(?=\\s*(?:${PHONE_LABEL}|নাম|name)(?:\\s|[:：,|]|$)|$)`, 'is'));
  if (am) { address = am[1].replace(/[\s,.|]+$/g, '').trim(); rest = rest.replace(am[0], ' '); }

  // --- Pass 2: baki tukro (',' ba '|' diye vag) — purono heuristic ---
  rest = rest.replace(/01[3-9]\d{8}/g, ' ');
  rest.split(/[|,]/).map(s => s.trim()).filter(Boolean).forEach(seg => {
    const clean = seg.replace(/\s+/g, ' ').trim();
    if (!clean) return;
    const low = clean.toLowerCase();
    if (ACK_WORDS.has(low)) return;
    // Greeting/chhoto kotha-r tukro naam/thikana noy — bad dao.
    if (GREETING_LIKE.test(low)) return;
    // Order/proshno-r tukro ("Panjabi order korte chai", "size L", "Delivery")
    // naam/thikana noy — bad dao, na hole egulo naam hoye jeto.
    if (/(order|lagbe|chai|kinte|kinbo|size|delivery|daam|price|stock|ache|koto|dite|parben|nibo|dekhte|kobe|pathao)\b/.test(low)) return;
    // Tukro-r surute label thakle (pass 1-e dhora pore ni) — label sorao.
    const nl = clean.match(new RegExp(`^(?:${NAME_LABEL})\\s*[:：]?\\s*(.+)$`, 'i'));
    if (nl) {
      const v = nl[1].trim(), vLow = v.toLowerCase();
      if (!/\d/.test(v) && !AREA_WORDS.some(w => vLow.includes(w)) && v.split(' ').length <= 4 && !name) { name = v; return; }
      if (!address) address = v; else if (!address.includes(v)) address += ', ' + v;
      return;
    }
    const al = clean.match(new RegExp(`^(?:${ADDR_LABEL})\\s*[:：]?\\s*(.+)$`, 'i'));
    if (al) { const v = al[1].trim(); if (!address) address = v; else if (!address.includes(v)) address += ', ' + v; return; }
    if (new RegExp(`^(?:${PHONE_LABEL})\\s*[:：]?\\s*$`, 'i').test(clean)) return;
    const hasDigit = /\d/.test(clean);
    const hasArea = AREA_WORDS.some(w => low.includes(w));
    if (!hasDigit && !hasArea && clean.split(' ').length <= 4 && !name) name = clean;
    else if (!address) address = clean;
    else if (!address.includes(clean)) address += ', ' + clean;
  });
  return { name, address, phone, size };
}
function wantKeywords(text) {
  return /lagbe|chai|nibo|kinte|kinbo|need|want|dekhte|order korte|dite parben/.test(normalize(text));
}
// Daam/stock jigges kina — PURO SHOBDO diye milao, substring NOY.
// Age /ache/ substring diye milto — "kemon achen"-er vitore "ache" mile
// greeting-tao daam/stock proshno hoye jeto, ar no-invention defer-e porto
// (1 Dec 4:22 AM live test). Inflected form ("takar", "daamer") alada
// shobdo hisebe list-e ache; "achen"/"achhen" kokhono "ache" noy.
const PRICE_WORDS = ['daam', 'daamer', 'dam', 'price', 'koto', 'taka', 'takar', 'takata', 'rate', 'দাম', 'টাকা'];
const STOCK_WORDS = ['stock', 'ache', 'achhe', 'available', 'ase', 'আছে'];
function priceAsked(text) {
  const words = new Set(normalize(text).split(' ').filter(Boolean));
  return PRICE_WORDS.some(w => words.has(w));
}
function stockAsked(text) {
  const words = new Set(normalize(text).split(' ').filter(Boolean));
  return STOCK_WORDS.some(w => words.has(w));
}

// Budget ber koro ("1500 takar moddhe", "৳1500", "1500 taka budget") —
// phone number (01XXXXXXXXX) budget noy, age soriye dao. Na pele null.
function parseBudget(text) {
  const t = String(text || '').replace(/01[3-9]\d{8}/g, ' ');
  const num = (s) => {
    const n = Number(String(s).replace(/,/g, ''));
    return Number.isFinite(n) && n >= 100 && n <= 200000 ? n : null;
  };
  let m = t.match(/৳\s*([\d,]{3,6})\b/);
  if (m && num(m[1]) != null) return num(m[1]);
  m = t.match(/([\d,]{3,6})\s*(?:taka|tk)\w*/i);
  if (m && num(m[1]) != null) return num(m[1]);
  m = t.match(/([\d,]{3,6})\s*(?:moddhe|budget|bhitore|vitore)/i);
  if (m && num(m[1]) != null) return num(m[1]);
  m = t.match(/budget[^0-9]{0,10}([\d,]{3,6})/i);
  if (m && num(m[1]) != null) return num(m[1]);
  return null;
}
// Budget-er moddhe thaka product-i rakho (daam DB thekei — kokhono banano noy).
function filterByBudget(list, budget) {
  if (budget == null) return list;
  return (list || []).filter(p => Number(p.price || 0) <= budget);
}
// Card-er pasapasi text-eo naam+daam likhe dao — kono channel-e card na
// dekhaleo customer option dekhte pay ("Ei option-gulo dekhun:"-er pore
// kichu na thakar bug ar hobe na).
function optionLines(list) {
  return (list || []).map(p => `${p.name} — ৳${p.price}`).join('\n');
}

// Greeting / chhoto kotha ("hi", "ki obostha kemon achen?", "kemon achen",
// "valo achen?") — product/daam/order-er kotha thakle eta NOY.
const SMALL_TALK_MARKERS = ['obostha', 'kemon', 'kemom', 'kmn', 'khobor', 'valo', 'bhalo', 'cholche', 'cholchhe', 'kemonachen'];
function isSmallTalk(db, text) {
  const words = normalize(text).split(' ').filter(Boolean);
  if (!words.length) return false;
  if (!words.some(w => SMALL_TALK_MARKERS.includes(w))) return false;
  if (priceAsked(text) || stockAsked(text)) return false;
  if (findProducts(db, text).length) return false;
  if (/order\s+(korte|korbo|dite|chai|confirm)/.test(normalize(text))) return false;
  return true;
}

// --- Unknown product mention: price/stock asked for something NOT in the
// seller's own list (and not a Save Reply trigger word) -> no-invention. ---
function unknownProductMention(db, text) {
  const stop = new Set([...SALAM_WORDS, ...FILLER_WORDS, 'daam', 'daamer', 'dam', 'price', 'koto', 'taka', 'takar', 'rate', 'stock', 'ache', 'available', 'ase', 'ki', 'er', 'r', 'ta', 'te', 'e',
    // Greeting / chhoto kothar shobdo kokhono "unknown product" noy.
    'obostha', 'kemon', 'kemom', 'kmn', 'achen', 'achhen', 'acho', 'khobor', 'valo', 'bhalo', 'cholche', 'moddhe', 'valo']);
  const trigWords = new Set();
  db.prepare('SELECT trigger_text FROM saved_replies').all().forEach(r => {
    r.trigger_text.split('|').forEach(t => normalize(t).split(' ').forEach(w => trigWords.add(w)));
  });
  const prodWords = new Set();
  // Shop-er asol product-er shobdo-i "chena" — demo seed-er shobdo (Saree,
  // Kurti...) ekhane thakle segulo chena bole dhora hoto, ar branch 0
  // defer korto na (1 Dec live: demo Saree-r daam ৳2,850 uttor esechilo).
  brain.shopProducts(db).forEach(p => {
    normalize(p.name + ' ' + p.name_bn + ' ' + p.category).split(' ').forEach(w => prodWords.add(w));
  });
  return normalize(text).split(' ')
    .filter(w => w.length >= 3 && !stop.has(w) && !trigWords.has(w) && !prodWords.has(w) && !/^\d+$/.test(w));
}

// --- Handover notification (rich row: reason + quote + AI action, Notifications
// page-er populated layout-er jonno). Uttor na janle AI team-ke pathay.
// Handover-e sudhu "team confirm korbe" line noy — team-ke ja ja lage sob
// context_json-e jomano thake: customer-er sesh message-gulo, AI ja boleche /
// chesta koreche, ar customer-er asol dorkar-ta (need) — nahole team
// andaje bujhte pare na (1 Dec 11:15 AM: Team view-e handover chilo kintu
// context chilo na)।
function handoverNotification(db, conversation, customer, name, text, reason, action, opts = {}) {
  const need = (opts && opts.need) || 'General question';
  let ctx = { need, customer_messages: [], ai_reply: '' };
  try {
    const custMsgs = db.prepare(`SELECT text FROM messages WHERE conversation_id=? AND sender='customer' AND type='text' ORDER BY id DESC LIMIT 3`).all(conversation.id).map(m => String(m.text || '')).filter(Boolean).reverse();
    const aiReply = db.prepare(`SELECT text FROM messages WHERE conversation_id=? AND sender='agent' AND type='text' ORDER BY id DESC LIMIT 1`).get(conversation.id);
    ctx.customer_messages = custMsgs.length ? custMsgs : [String(text || '')].filter(Boolean);
    ctx.ai_reply = aiReply ? String(aiReply.text || '') : '';
  } catch (_) { ctx.customer_messages = [String(text || '')].filter(Boolean); }
  const cols = ['target', 'text', 'kind', 'customer_name', 'reason', 'quote', 'ai_action', 'conversation_id', 'context_json'];
  db.prepare(`INSERT INTO notifications (${cols.join(',')}) VALUES (?,?,?,?,?,?,?,?,?)`).run(
    'Team',
    `${name}-er proshno-r uttor jana nei ("${text}") — team-ke janano hoyeche.`,
    'handover', customer ? customer.name : name,
    reason || `“${text}” — এই বিষয়ে জানতে চেয়েছেন`,
    text,
    action || 'Confirm the answer with the team and reply in this chat',
    conversation.id, JSON.stringify(ctx));
}
// Proshno kina — '?' ba proshno-shobdo (কি/কেন/কবে/…/ki/keno/…/what/why/…) thakle.
// Bangla script + Roman (Banglish) — customer jevabei likhuk.
function isQuestionLike(text) {
  const t = String(text || '');
  if (t.includes('?')) return true;
  const words = t.toLowerCase().split(/[\s,।!?]+/).filter(Boolean);
  return ['কি', 'কী', 'কেন', 'কবে', 'কোথায়', 'কিভাবে', 'কেমন', 'কখন', 'কার', 'কত',
    'ki', 'kee', 'keno', 'kobe', 'kothay', 'kivabe', 'kemon', 'kokhon', 'kar', 'koto',
    'what', 'why', 'when', 'where', 'how', 'which'].some(w => words.includes(w));
}
// Clarify-then-defer (real inbox-er multi-turn behaviour): uttor na janle AI
// age customer-er proshno-ta firiye jiggesh kore, tarpor team-er kache pathay —
// kokhono uttor banay na. Dui bubble hisebe jay (reply + followUp).
function clarifyAndDefer(db, conversation, customer, greet, text) {
  const name = customer ? customer.name.split(' ')[0] : 'Customer';
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  handoverNotification(db, conversation, customer, name, clean);
  return {
    reply: `${greet}আপনি কি জানতে চাইছেন — “${clean}”?`,
    followUp: 'এই বিষয়টি টিমের কাছে কনফার্ম করে আপনাকে এখানেই জানাচ্ছি।',
    source: 'clarify-defer', steps: ['seen', 'typing'], cost: 0, notifyTeam: true,
  };
}

// --- bKash digit check: 11 digits starting 01 ---
function bkashCheck(text) {
  const m = String(text || '').match(/01[3-9]\d*/g) || [];
  for (const num of m) {
    if (num.length !== 11) return { ok: false, warning: `bKash number ${num}-e digit kom/beshi ache — 11 digit hote hobe. Doya kore thik number-ta din.` };
  }
  return { ok: true };
}

// Draft / order-collect: ekta product context + naam/phone/thikana-r
// tukro theke deterministic uttor — brain-e noy. Tottho draft +
// ager customer message + ei message — tin jayga theke miliye nao.
// Returns result, ba null (null = ei message order-collect noy,
// normal handling-e jao). Card kokhono pathay na — collect-er somoy
// card abar pathalei duplicate card-er bonna hoy (live thread-e 4 bar).
function draftCollectResult(db, conversation, prod, text) {
  // Proshno (daam/charge/stock/jante chaoa) naam-thikana noy — draft-e na
  // dhukiye normal uttor-e pathao; draft porer message-er jonno khola thakbe.
  const det = parseOrderDetails(text);
  const looksLikeQuestion = !det.phone && (isQuestionLike(text) || priceAsked(text) || stockAsked(text) || findSaveReplies(db, text).length > 0);
  if (looksLikeQuestion) return null;
  const hasProductRequest = findProducts(db, text).length > 0 && wantKeywords(text) &&
    !findProducts(db, text).some(x => x.id === prod.id);
  // Customer onno product chaile purono draft MUCHE dao — nahole draft
  // porer message-eo hijack korbe (audit P1-5)।
  if (hasProductRequest) { deleteDraft(db, conversation.id); return null; }
  const merged = collectOrderDetails(db, conversation.id, text);
  const addressOk = isCompleteAddress(merged.address);
  const onlyPhoneMissing = merged.customer_name && merged.address && addressOk && !merged.phone;
  saveDraft(db, conversation.id, { product_id: prod.id, ...merged, stage: onlyPhoneMissing ? 'awaiting-phone' : 'awaiting-details' });
  if (merged.customer_name && merged.address && merged.phone && addressOk) {
    return { confirmOrder: { product_id: prod.id, customer_name: merged.customer_name, phone: merged.phone, address: merged.address, size: merged.size },
      source: 'order-confirm', steps: ['seen', 'typing'], cost: 0 };
  }
  // Thikana ache kintu osompurno (sudhu "Dhaka" / "Dhanmondi, Dhaka") —
  // order confirm noy, age puro thikana chao (bari/flat + road soho).
  if (merged.customer_name && merged.phone && merged.address && !addressOk) {
    return { reply: 'ঠিকানাটা আরেকটু বিস্তারিত দিন — বাড়ি/ফ্ল্যাট নম্বর আর রোডের নাম সহ (যেমন: House 12, Road 5, Dhanmondi, Dhaka)। তাহলেই অর্ডারটা কনফার্ম করছি।', source: 'order-collect', steps: ['seen', 'typing'], cost: 0 };
  }
  // Sudhu ja missing tai chao — ja ache ta abar chaile loop-e atke jay.
  if (!merged.phone && merged.customer_name && merged.address && addressOk) {
    return { reply: 'ফোন নম্বরটা দিলে অর্ডারটা এখনই কনফার্ম করছি।', source: 'order-collect', steps: ['seen', 'typing'], cost: 0 };
  }
  const askText = missingDetailsText(merged);
  if (askText) return { reply: askText, source: 'order-collect', steps: ['seen', 'typing'], cost: 0 };
  return null;
}

// --- Main agent reply. Returns {reply, source, steps, cost:0, notifyTeam} ---
// Chobi theke product chena gele (hubhu chobi mil ba naam mil) — card +
// bornona/daam/shipping + phone/thikana chao (4b-r eki format).
function photoCardReply(db, conversation, p) {
  const desc = p.description || `${p.name_bn || p.name} — ${p.category || ''}`.trim();
  return { card: p,
    reply: `${desc} 💰 দাম: ৳${p.price} 🚚 কনফার্ম করলে আজকেই শিপ করার চেষ্টা করছি। শিপিংয়ের সময়টাও নিশ্চিত করে জানাচ্ছি। অর্ডার কনফার্ম করতে ফোন নম্বর আর সম্পূর্ণ ঠিকানাটা দিন।`,
    source: 'photo-match', steps: ['seen', 'typing'], cost: 0 };
}

// --- Conversation context: ei chat-e sesh kon product niye kotha hoyeche.
// (1) agent-er product-card message (product_id thake), (2) jekono message-e
// catalogue-er product-er naam — notun kore na jigges kore oi product-ei uttor.
function lastProductInConversation(db, conversationId) {  const msgs = db.prepare('SELECT * FROM messages WHERE conversation_id=? ORDER BY id DESC LIMIT 15').all(conversationId);
  // Carousel: pasapasi card-gulo ektana ase — group-er prothom (top-scored)
  // product-tai context dhore; ekok card hole setai. (DESC order-e group-er
  // sesh element-i prothom card.) Timestamp-e group kora jay na — card-gulo
  // second-er ghor par hoye gele vag hoye jeto.
  for (let i = 0; i < msgs.length; i++) {
    if (msgs[i].type === 'product-card' && msgs[i].product_id) {
      let j = i;
      while (j + 1 < msgs.length && msgs[j + 1].type === 'product-card' && msgs[j + 1].product_id) j++;
      const p = db.prepare('SELECT * FROM products WHERE id=?').get(msgs[j].product_id);
      if (p) return p;
      i = j;
    }
  }
  for (const m of msgs) {
    const found = findProducts(db, m.text || '');
    if (found.length) return found[0];
  }
  return null;
}

// Sesh agent turn-e koyta card dekhano hoyeche (carousel na ekok card)?
// Browsing/choosing cholle customer ekhono beche nicche — tar follow-up
// ("pochondo hoy nai", "lal chai") order details noy, brain-e jete hobe.
// Ekok card (chobi/postback/ek product-er daam) hole order flow cholche —
// naam/phone/thikana deterministic collect-e jabe (A4 order-flow test).
// Group: sesh dik theke ektana product-card message (majhe agent-er text
// reply / customer-er ekhonkar message thakte pare — segulo skip koro).
function lastCardGroupSize(db, conversationId) {
  const msgs = db.prepare('SELECT type FROM messages WHERE conversation_id=? ORDER BY id DESC LIMIT 15').all(conversationId);
  let n = 0, seenCard = false;
  for (const m of msgs) {
    if (m.type === 'product-card') { n++; seenCard = true; }
    else if (seenCard) break;
  }
  return n;
}

// --- Order cart preview: product + size + daam + delivery + total — confirm-er
// age customer jeno dekhte pay ki kinche. calcTotal-er niyom-i (server.js):
// Dhaka hole inside charge, na hole outside; subtotal threshold-er upor hole Free.
function cartPreview(settings, product, size, address) {
  const inside = Number(settings.delivery_inside_charge || 70);
  const outside = Number(settings.delivery_outside_charge || 100);
  const threshold = Number(settings.delivery_free_threshold || 2000);
  const subtotal = Number(product.price || 0);
  let delivery = null;
  if (address) {
    // "Dhakar baire" thakle "dhaka" shobdo thakleo baire-r charge — vitore-r noy
    // (calcTotal-er eki niyom; audit P1-3)।
    const isOutside = /baire|outside|chittagong|khulna|sylhet|rajshahi|barisal|rangpur|mymensingh|comilla/i.test(address);
    delivery = isOutside ? outside : inside;
    if (threshold > 0 && subtotal >= threshold) delivery = 0;
  }
  const total = delivery == null ? null : subtotal + delivery;
  const sizePart = size ? ` (size ${size})` : '';
  const delPart = delivery == null
    ? `Dhaka-r vitore ৳${inside}, baire ৳${outside}`
    : (delivery === 0 ? 'Free' : `৳${delivery}`);
  const totalPart = total == null ? `৳${subtotal} + delivery charge` : `৳${total}`;
  return { delivery, total,
    text: `🛒 Order summary:\n• ${product.name}${sizePart} — ৳${subtotal}\n🚚 Delivery${address ? ' (' + address + ')' : ''}: ${delPart}${delivery === 0 && threshold > 0 ? ` (৳${threshold}+ order-e Free)` : ''}\n💰 Total: ${totalPart} (Cash on delivery)` };
}

// Thikana sompurno kina — courier-e pathate hole shudhu sohor/er naam
// jothesto noy: bari/flat/road-er ullekh thakte hobe. "Dhaka" ba
// "Dhanmondi, Dhaka" dile order confirm hobe na — AI age puro thikana chaibe.
const ADDR_DETAIL_WORDS = ['house', 'basha', 'basa', 'bari', 'road', 'rasta', 'lane', 'goli', 'sector', 'block', 'flat', 'apartment', 'holding', 'হাউস', 'বাসা', 'বাড়ি', 'রোড', 'রাস্তা', 'লেন', 'গলি', 'সেক্টর', 'ব্লক', 'ফ্ল্যাট', 'হোল্ডিং'];
function isCompleteAddress(addr) {
  const low = String(addr || '').toLowerCase();
  const hasDigit = /\d/.test(low);
  const hasDetail = ADDR_DETAIL_WORDS.some(w => low.includes(w.toLowerCase()));
  const hasArea = AREA_WORDS.some(w => low.includes(w));
  // Comma charao sampurno thikana hote pare: "Middle Badda link road
  // Adharsha nagar Badda dhaka 1212" — kono comma nei, tobuo digit +
  // road + elaka ache (1 Dec live bug: comma na thakay ei thikana-ke
  // osampurno dhore order confirm hoy ni). Kintu sudhu "Dhaka" ba
  // "Dhanmondi, Dhaka" (digit/detail nei) ekhono osampurno.
  if (hasDigit && (hasDetail || hasArea)) return true;
  const segs = String(addr || '').split(',').map(s => s.trim()).filter(Boolean);
  if (segs.length < 2) return false;
  return hasDigit || hasDetail;
}

// Brain-er uttor jeno kokhono order hoyeche bole mithya na bole: order
// confirm hoy ni (kono order row toiri hoy ni) othocho uttor-e "order
// successfully neya hoyeche" / "order confirm hoyeche" thakle seta
// customer-er kache jete parbe na — server/agent-reply duijaygatei
// ei regex diye dhora hoy.
const ORDER_SUCCESS_RE = /(order\s*(ti|ta)?\s*(successfully\s*)?(neya|niyechi|neoa|confirm|complete|hoyeche|holo|kora hoyeche|korechi))|(successfully\s*neya\s*hoyeche)|(order\s*confirm\s*hoyeche)|(অর্ডার\s*(টি)?\s*(কনফার্ম|সফলভাবে|নেওয়া|হয়ে))/i;
function claimsOrderSuccess(text) {
  return ORDER_SUCCESS_RE.test(String(text || ''));
}

// --- Order details: draft + ei chat-er ager customer message + notun
// message — tin jayga theke ek kore nao. Naam/phone/thikana alada alada
// message-e ashle (live thread: naam, tarpor phone, tarpor thikana) prottek
// message-er reply shudhu oi ek message diye bichar korle cholbe na —
// ager message-gulo thekeo jana tottho dhorte hobe, nahole AI barbar
// eki jinish chaite thake.
function collectOrderDetails(db, conversationId, text) {
  const merged = { customer_name: '', address: '', phone: '', size: '' };
  // Profile naam (Facebook profile theke): customer jodi naam na-i bole
  // (order-e naam chawa hoy ni), tahole profile-er naam-i order-er naam
  // (live bug 1 Dec 6:37 PM: greeting "Hello Assalamu alaikum" naam hoye
  // gechilo — order-e profile naam (jemon "Md Siam") jawa uchit chilo)।
  // Explicit naam (message/draft theke) thakle setai jite.
  let profileName = '';
  try {
    const row = db.prepare('SELECT c.name FROM conversations cv JOIN customers c ON c.id = cv.customer_id WHERE cv.id = ?').get(conversationId);
    profileName = sanitizeOrderName(row && row.name);
  } catch (_) {}
  const d = getDraft(db, conversationId);
  if (d) {
    // Purono draft-e greeting-naam thakle (fix-er age save hoyeche) seta bad.
    merged.customer_name = sanitizeOrderName(d.customer_name || '');
    merged.address = d.address || '';
    merged.phone = d.phone || '';
    merged.size = d.size || '';
  }
  // Ager customer message-gulo (purno krome): prothom jana tottho-i rakho.
  const prev = db.prepare("SELECT text FROM messages WHERE conversation_id=? AND sender='customer' ORDER BY id ASC LIMIT 20").all(conversationId);
  for (const m of prev) {
    const det = parseOrderDetails(m.text || '');
    if (!merged.customer_name && det.name) merged.customer_name = det.name;
    if (!merged.address && det.address) merged.address = det.address;
    if (!merged.phone && det.phone) merged.phone = det.phone;
    if (!merged.size && det.size) merged.size = det.size;
  }
  const det = parseOrderDetails(text);
  if (det.name) merged.customer_name = det.name;
  if (det.address) merged.address = det.address;
  if (det.phone) merged.phone = det.phone;
  if (det.size) merged.size = det.size;
  // Explicit naam na pele profile naam bosao — naam chawa hoy ni bole
  // khali rekhe order atke rakha jabe na.
  if (!merged.customer_name && profileName) merged.customer_name = profileName;
  return merged;
}
// Sudhu ja missing tai chao — ja ache ta abar chaile loop-e atke jay.
// Missing kichu na thakle null (confirm-er somoy).
function missingDetailsText(merged) {
  const missing = [];
  if (!merged.customer_name) missing.push('নামটা');
  if (!merged.address || !isCompleteAddress(merged.address)) missing.push('সম্পূর্ণ ঠিকানাটা');
  if (!merged.phone) missing.push('ফোন নম্বরটা');
  if (!missing.length) return null;
  const ask = missing.length === 2 ? missing.join(' আর ') : missing.join(', ').replace(/, ([^,]*)$/, ' আর $1');
  const detailHint = merged.address && !isCompleteAddress(merged.address)
    ? ' ঠিকানাটা বিস্তারিত দিন — বাড়ি/ফ্ল্যাট নম্বর আর রোডের নাম সহ।' : '';
  return `অর্ডারটা কনফার্ম করতে আপনার ${ask} দিন।${detailHint}`;
}

// --- Brain-ke dako (ek jayga theke — small-talk + 2b, duitotei eki niyom) ---
// Brain-er uttor server nijei jachai kore: order hole product DB-te ache
// kina, naam + valid phone + puro thikana ache kina — jachai na hole
// confirm noy; daam/total kokhono LLM-er opor chere deoa hoy na
// (calcTotal DB theke). Card/code gulo DB-te miliye nao — ochena code bad.
// Brain na thakle (key nei / down / rate limit) null — caller rule
// fallback-e jabe, kokhono crash noy.
async function tryBrainReply(db, conversation, text, ctx) {
  const { settings, customer, greet, name, honorific } = ctx;
  // NIJER BRAIN-i ekmatro brain — kono Gemini/Groq call noy (Siam 1 Dec).
  // Local brain null dile niche rule fallback cholbe (agekar moto).
  if (!localBrain.localConfigured()) return null;
  const parsed = await localBrain.askLocal(db, conversation, text, { settings, customer, greet, name, honorific, pageName: ctx.pageName, isFirst: ctx.isFirst });
  if (!parsed || !parsed.reply) return null;
  // Kata / raw JSON uttor kokhono customer-er kache jabe na (1 Dec live
  // bug: majh-pothe kata JSON-i agent reply hisebe store hoyechilo).
  // Truncated hole puro uttor-ta fele dao — rule fallback (draft/history
  // theke deterministic collect) tokhon dayitto nebe.
  if (parsed.truncated) return null;
  const rawReply = String(parsed.reply || '').trim();
  if (!rawReply || rawReply.startsWith('{') || rawReply.includes('"reply"')) return null;
  if (parsed.order && parsed.order.product_code) {
    const op = findProductByCode(db, parsed.order.product_code) || null;
    // Brain sudhu EI message-ta dekhe order sajay — naam/phone/thikana
    // alada message-e ashle brain-er field khali thake. Tai draft + ager
    // customer message (history) thekeo tottho miliye nao; khali field diye
    // jana tottho kokhono muche fela jabe na (1 Dec live bug).
    const merged = collectOrderDetails(db, conversation.id, text);
    const oname = String(parsed.order.name || '').trim() || merged.customer_name;
    const ophone = (String(parsed.order.phone || '').replace(/[^0-9]/g, '') || merged.phone).replace(/[^0-9]/g, '');
    const oaddr = String(parsed.order.address || '').trim() || merged.address;
    const osize = String(parsed.order.size || '').trim() || merged.size;
    const phoneOk = /^01[3-9]\d{8}$/.test(ophone);
    const addrOk = brain.isCompleteAddress(oaddr);
    if (op && oname && phoneOk && addrOk) {
      return { confirmOrder: { product_id: op.id, customer_name: oname, phone: ophone, address: oaddr, size: osize },
        source: 'ai-brain-order', steps: ['seen', 'typing'], cost: 0 };
    }
    if (op) {
      // Kichu missing — draft-e jomao, sudhu missing-tai chao.
      saveDraft(db, conversation.id, { product_id: op.id, customer_name: oname, address: oaddr, phone: phoneOk ? ophone : '', size: osize, stage: 'awaiting-details' });
      const merged2 = { customer_name: oname, address: oaddr, phone: phoneOk ? ophone : '' };
      const askText = missingDetailsText(merged2);
      // Brain jodi order hoyeche bole fele (kintu order adou confirm hoy
      // ni — 1 Dec live bug), tahole brain-er kotha-ta fele diye
      // deterministic collect text pathao — mithya confirm kokhono jabe na.
      const reply = claimsOrderSuccess(rawReply)
        ? askText
        : `${rawReply}\n\n${askText}`;
      return { card: op, reply, source: 'ai-brain-collect', steps: ['seen', 'typing'], cost: 0 };
    }
    // Product-i nei — brain-er order ignore, niche fallback (kokhono banabe na).
  }
  // Brain order dey ni kintu uttor-e order hoyeche boleche — mithya confirm.
  // Emon uttor fele dao, rule fallback dayitto nebe.
  if (claimsOrderSuccess(rawReply)) return null;
  let cards = null, card = null;
  if (Array.isArray(parsed.product_codes) && parsed.product_codes.length) {
    const found = parsed.product_codes.map(c => findProductByCode(db, c)).filter(Boolean);
    if (found.length) cards = found.slice(0, 5);
  }
  if (parsed.card_code) card = findProductByCode(db, parsed.card_code) || null;
  if (parsed.needs_team) {
    handoverNotification(db, conversation, customer, name, text,
      'Brain uttor dite pare ni — team check korche',
      'Confirm the answer with the team and reply in this chat');
  }
  const out = { reply: parsed.reply, source: 'ai-brain', steps: ['seen', 'typing'], cost: 0 };
  if (card) out.card = card;
  if (cards) out.cards = cards;
  if (parsed.needs_team) out.notifyTeam = true;
  return out;
}

async function agentReply(db, conversation, text, opts = {}) {
  const settings = Object.fromEntries(db.prepare('SELECT key,value FROM settings').all().map(r => [r.key, r.value]));
  const customer = db.prepare('SELECT * FROM customers WHERE id=?').get(conversation.customer_id);
  // Sommodhon — Business Details "AI কীভাবে কথা বলবে" theke (default স্যার/ম্যাম)
  const aiAddress = settings.ai_address || 'sir';
  const honorific = aiAddress === 'bhai'
    ? (customer && customer.gender === 'female' ? 'apu' : 'bhai')
    : (customer && customer.gender === 'female' ? "Ma'am" : 'Sir');
  const name = customer ? customer.name.split(' ')[0] : 'Customer';

  // Page naam (greeting + brain prompt-er jonno): connected Facebook
  // page-er naam age, na thakle shop_name. Kokhono hardcode brand noy.
  let pageName = settings.shop_name || 'AI Inbox Flow';
  try {
    const pr = db.prepare("SELECT page_name FROM connected_pages WHERE channel='facebook' ORDER BY id DESC LIMIT 1").get();
    if (pr && pr.page_name) pageName = pr.page_name;
  } catch (_) {}
  // Prothom message kina (ei message-ta record hoye geche — count 1
  // mane prothom): sudhu prothom message-ei full welcome pabe.
  let isFirst = false;
  try {
    const n = db.prepare("SELECT COUNT(*) n FROM messages WHERE conversation_id=? AND sender='customer'").get(conversation.id);
    isFirst = Number(n && n.n || 0) <= 1;
  } catch (_) { isFirst = false; }

  // Practice mode: asol customer-er kache kichu jabe na (test conv chara)
  if (settings.practice_mode === '1' && !conversation.is_test && !opts.isTest) {
    return { reply: null, source: 'practice-mode', steps: [], cost: 0, blocked: 'Practice mode-e asol customer-er kache kichu jay na.' };
  }
  // AI off for this customer only
  if (customer && customer.ai_off) {
    return { reply: null, source: 'ai-off', steps: [], cost: 0, blocked: 'AI ei customer-er jonno off.' };
  }
  // Human takeover (status Human) — agent chup
  if (conversation.status === 'Human') {
    return { reply: null, source: 'human', steps: [], cost: 0, blocked: 'Chat human-er hate — agent chup.' };
  }

  // Sommodhon: naam AR sommodhon ekshathe noy — hoy naam, noy sommodhon.
  // Salam pele: bhai-style-e "Siam bhai", sir-style-e sudhu "Sir".
  // Sadharon greeting (hi/hello/hey): salam noy, sudhu "Hi!".
  const address = aiAddress === 'bhai' ? `${name} ${honorific}` : honorific;
  const greet = hasSalam(text) ? `Wa Alaikum Assalam, ${address}! `
    : (hasPlainGreeting(text) ? 'Hi! ' : '');

  // 0a) Postback "এটি নিতে চাই — CODE · name · category" (product card-er button):
  // card abar pathao + naam/phone/thikana chao. Draft kholo.
  const postback = String(text || '').match(/এটি নিতে চাই|eti nite chai/i);
  if (postback) {
    const codeM = String(text || '').match(/IB-[A-Z]+-\d+/i);
    let p = codeM ? findProductByCode(db, codeM[0]) : null;
    if (!p) { const found = findProducts(db, text); p = found.length ? found[0] : null; }
    if (p) {
      saveDraft(db, conversation.id, { product_id: p.id, stage: 'awaiting-details' });
      const bn = p.name_bn || p.name;
      return { card: p, reply: `${bn}টা অর্ডারে রাখছি। 🚚 এখন কনফার্ম করলে আজকেই শিপ করার চেষ্টা করছি। অর্ডারটা কনফার্ম করতে ফোন নম্বর আর সম্পূর্ণ ঠিকানাটা দিন।`,
        source: 'postback', steps: ['seen', 'typing'], cost: 0 };
    }
    // Code/name milche na — kokhono banano product dhoro na.
    return clarifyAndDefer(db, conversation, customer, greet, text);
  }

  // 0b) Draft cholche (postback-er por) BA chobi theke product chena
  // geche: naam + thikana -> phone chao; phone pele order confirm
  // (server order banay, card + bill + rating pathay). Draft na thakleo,
  // ei chat-e sesh je product niye kotha hoyeche seta + message-e
  // naam/phone/thikana-r tukro thakle eki deterministic path-e jao —
  // brain-e noy (1 Dec live bug: chobi-r por kono draft chilo na, tai
  // naam/phone brain-e giye hariye jeto, ar AI barbar phone chaito).
  const draft = getDraft(db, conversation.id);
  if (draft && draft.product_id) {
    const prod = db.prepare('SELECT * FROM products WHERE id=?').get(draft.product_id);
    if (prod) {
      const out = draftCollectResult(db, conversation, prod, text);
      if (out) return out;
    }
  } else {
    const det0 = parseOrderDetails(text);
    if ((det0.name || det0.address || det0.phone) && !findProducts(db, text).length) {
      const pending = lastProductInConversation(db, conversation.id);
      // Carousel (ekadhik card) cholle customer ekhono beche nicche —
      // naam-moto tukro ("pochondo hoy nai") order details noy, brain-e
      // jabe (1 Dec: ei fallback-i "pochondo hoy nai"-ke naam dhore draft
      // khule order-collect-e niye jeto, ar porer "lal chai"-o oi draft-e
      // atke jeto). Kintu phone ba puro thikana thakle seta order-i —
      // tokhon draft kholo, joto card-i dekhano hok.
      // EKOI trap ekta card-er khetreo: pinpoint-e ekta card dekhano
      // holeo "pochondo hoy nai" order noy — onno option dekhate hobe.
      // parseOrderDetails "pochondo hoy nai"-keo naam/thikana dhore fele,
      // tai opochondo-r kotha thakle ei fallback-ta bondho (brain-e jabe).
      const nn0 = normalize(text);
      const dislike = /pochondo (hoy nai|hoyni|hocche na|na|nai)|valo lag(e|lo)? (nai|na)|onno (kichu|ta|product|panjabi|rokom)|ar kichu (dekhan|dekhun|chai)|onno kichu/i.test(nn0);
      const choosing = lastCardGroupSize(db, conversation.id) > 1;
      const strong = !!(det0.phone || (det0.address && brain.isCompleteAddress(det0.address)));
      if (pending && (!choosing || strong) && !dislike) {
        const out = draftCollectResult(db, conversation, pending, text);
        if (out) return out;
      }
    }
  }

  // 0b1) Coupon code chat-e (audit P1-7): age ignore hoto. Code thakle
  // validate koro (meyad / min order / usage limit); valid hole draft-e
  // bosao (confirm-e calcTotal discount debe), na thakle kon product-e
  // apply korbe jigges koro. Kokhono banano discount noy.
  {
    const coupons = db.prepare('SELECT * FROM coupons').all();
    const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const mentioned = coupons.find(c => new RegExp('\\b' + escRe(String(c.code || '')) + '\\b', 'i').test(text || ''));
    if (mentioned) {
      const today = new Date().toISOString().slice(0, 10);
      const valid = (!mentioned.expiry || mentioned.expiry >= today)
        && (Number(mentioned.usage_limit || 0) === 0 || Number(mentioned.used_count || 0) < Number(mentioned.usage_limit || 0));
      const desc = mentioned.type === 'percent' ? `${mentioned.value}% char`
        : mentioned.type === 'taka' ? `৳${mentioned.value} char` : 'free delivery';
      if (!valid) {
        return { reply: `${greet}${mentioned.code} coupon-ta ekhon valid noy (meyad sesh ba limit sesh hoye geche). Onno kono offer thakle janiye dicchi.`, source: 'coupon', steps: ['seen', 'typing'], cost: 0 };
      }
      const d0 = getDraft(db, conversation.id);
      if (d0 && d0.product_id) {
        saveDraft(db, conversation.id, { coupon_code: mentioned.code });
        return { reply: `${greet}${mentioned.code} coupon apply holo — ${desc}! Order confirm korlei discount-ta bill-e dekhte parben.`, source: 'coupon', steps: ['seen', 'typing'], cost: 0 };
      }
      return { reply: `${greet}${mentioned.code} coupon-ta ache — ${desc}! Kon product-e apply korbo bolun, order-er somoy discount-ta bill-e chole asbe.`, source: 'coupon', steps: ['seen', 'typing'], cost: 0 };
    }
  }

  // 0b2) Notun order intent (mukhe bola: "Panjabi order korte chai, size L"):
  // postback charao order shuru hobe — product + size + thikana dhore draft
  // kholo, cart summary + card dekhiye baki naam/phone chao. Save Reply-er
  // agei cholbe, jate "size L"-er jonno size-chart reply na jite jay.
  const orderIntent = /order\s+(korte|korbo|dite|chai|confirm)/.test(normalize(text));
  if (orderIntent) {
    const named = findProducts(db, text);
    const p = named.length ? named[0] : lastProductInConversation(db, conversation.id);
    if (p) {
      const det = parseOrderDetails(text);
      const existing = getDraft(db, conversation.id);
      const merged = {
        product_id: p.id,
        customer_name: det.name || (existing && existing.customer_name) || '',
        address: det.address || (existing && existing.address) || '',
        phone: det.phone || (existing && existing.phone) || '',
        size: det.size || (existing && existing.size) || '',
      };
      const addressOk = isCompleteAddress(merged.address);
      const complete = merged.customer_name && merged.address && merged.phone && addressOk;
      saveDraft(db, conversation.id, { ...merged, stage: complete ? 'awaiting-confirm' : 'awaiting-details' });
      if (complete) {
        return { confirmOrder: { product_id: p.id, customer_name: merged.customer_name, phone: merged.phone, address: merged.address, size: merged.size },
          source: 'order-confirm', steps: ['seen', 'typing'], cost: 0 };
      }
      const cp = cartPreview(settings, p, merged.size, merged.address);
      const missing = [];
      if (!merged.customer_name) missing.push('নামটা');
      if (!merged.phone) missing.push('ফোন নম্বরটা');
      if (!merged.address || !addressOk) missing.push('সম্পূর্ণ ঠিকানাটা');
      const ask = `অর্ডারটা কনফার্ম করতে আপনার ${missing.length === 2 ? missing.join(' আর ') : missing.join(', ').replace(/, ([^,]*)$/, ' আর $1')} দিন।`;
      const detailHint = merged.address && !addressOk ? '\nঠিকানাটা বিস্তারিত দিন — বাড়ি/ফ্ল্যাট নম্বর আর রোডের নাম সহ (যেমন: House 12, Road 5, Dhanmondi, Dhaka)।' : '';
      return { card: p, reply: `${cp.text}\n\n${ask}${detailHint}`, source: 'order-intent', steps: ['seen', 'typing'], cost: 0 };
    }
    // Product-er naam milche na — kokhono banano product dhoro na.
    return clarifyAndDefer(db, conversation, customer, greet, text);
  }

  // 0c) Code diye khonja (demo code "IB-SAR-0002" + asol catalog code
  // "15R270360056" / "21072600002") — code mille oi product-er card
  // pathao; code pattern thakleo list-e na thakle kokhono banabe na.
  // IB- code nischito product code (na mille 'pelam na' bolo); catalog
  // code-er moto dekhte token (TrxID ityadi) na mille brain-e chere dao.
  const codeM = String(text || '').match(/IB-[A-Za-z]+-\d+/i);
  if (codeM) {
    const byCode = findProductByCode(db, codeM[0]);
    if (byCode) {
      const desc = byCode.description || `${byCode.name_bn || byCode.name} — ${byCode.category || ''}`.trim();
      return { card: byCode,
        reply: `${desc} 💰 দাম: ৳${byCode.price} 🚚 কনফার্ম করলে আজকেই শিপ করার চেষ্টা করছি। শিপিংয়ের সময়টাও নিশ্চিত করে জানাচ্ছি। অর্ডার কনফার্ম করতে ফোন নম্বর আর সম্পূর্ণ ঠিকানাটা দিন।`,
        source: 'product-card', steps: ['seen', 'typing'], cost: 0 };
    }
    return { reply: `${greet}Dukkhito — \"${codeM[0]}\" code-er kono product amader list-e pelam na. Code-ta abar check kore din, ba product-er naam-ta bolun.`, source: 'no-invention', steps: ['seen', 'typing'], cost: 0 };
  }
  const catCodeM = String(text || '').match(/\b(?=[A-Z0-9]*[A-Z])(?=[A-Z0-9]*\d)[A-Z0-9]{6,}\b/i)
    || String(text || '').match(/\b(?!01\d{9}\b)\d{8,}\b/);
  if (catCodeM) {
    const byCode = findProductByCode(db, catCodeM[0]);
    if (byCode) {
      const desc = byCode.description || `${byCode.name_bn || byCode.name} — ${byCode.category || ''}`.trim();
      return { card: byCode,
        reply: `${desc} 💰 দাম: ৳${byCode.price} 🚚 কনফার্ম করলে আজকেই শিপ করার চেষ্টা করছি। শিপিংয়ের সময়টাও নিশ্চিত করে জানাচ্ছি। অর্ডার কনফার্ম করতে ফোন নম্বর আর সম্পূর্ণ ঠিকানাটা দিন।`,
        source: 'product-card', steps: ['seen', 'typing'], cost: 0 };
    }
    // Na mille brain-e chere dao (phone/TrxID-er moto jinish hotey pare).
  }

  // 0s) Greeting / chhoto kotha ("ki obostha kemon achen?") — BRAIN FIRST.
  // Age ei message branch 0)-te porto: stockAsked()-er /ache/ substring
  // "achen"-e mile jeto, ar "Jene janacchi — ... daam/stock ... team check
  // kore janacche" defer asto, brain kokhono dak paeto na. Brain thakle
  // brain-i uttor debe; na thakle bondhutto-purno uttor — kokhono defer noy.
  if (isSmallTalk(db, text)) {
    const brainOut = await tryBrainReply(db, conversation, text, { settings, customer, greet, name, honorific, pageName, isFirst });
    if (brainOut) return brainOut;
    // Brain na thakle (key nei / down) bondhutto-purno uttor — kokhono
    // defer noy. Type/count catalog thekei: mukhosto "Panjabi, Saree,
    // Kurti, T-shirt" list ekhane ar nei (1 Dec 11:09 AM live-e oi
    // list-ta-i customer-ke geche, othocho catalog-e sudhu panjabi +
    // t-shirt)।
    const types = brain.catalogTypes(db);
    const typeText = types.length ? ` — ${types.join(', ')} ache` : '';
    return { reply: `${greet}Alhamdulillah, valo achi! Apni kemon achen? Kon product lagbe bolun${typeText}.`, source: 'small-talk', steps: ['seen', 'typing'], cost: 0 };
  }

  // 0) No-invention FIRST for a named product that is NOT in our own list:
  // never invent its price/stock — say "jene janacchi" + notify team.
  // Per question segment, so a burst ("daam koto? size ache? Dhakar baire
  // den? kobe pabo?") does not falsely trigger on delivery words.
  // Brain thakle ei defer ekhane NOY — nijer brain age uttor debe (2b):
  // catalog-e na thakle brain nijei sototar sathe "nei" bolbe + kachakachi
  // asol option dekhabe, team defer noy. Nijer brain sobsomoy on (local),
  // tai ei defer ar kokhono cholbe na.
  if (!localBrain.localConfigured()) for (const seg of splitQuestions(text)) {
    if ((priceAsked(seg) || stockAsked(seg)) && !findProducts(db, seg).length) {
      const unknown = unknownProductMention(db, seg);
      if (unknown.length) {
        handoverNotification(db, conversation, customer, name, text,
          `“${unknown.join(' ')}”-er daam/stock amader list-e nei — team check korche`,
          'Check the price/stock with the team and reply in this chat', { need: 'Product question' });
        return { reply: `${greet}Jene janacchi — "${unknown.join(' ')}"-er daam/stock amader list-e nei, amader টিম check kore janacche.`, source: 'no-invention', steps: ['seen', 'typing'], cost: 0, notifyTeam: true };
      }
    }
  }

  // 0d) Daam/stock proshno — context dhore: message-e product-er naam thakle
  // sei product, na thakle ei chat-e sesh je product niye kotha hoyeche seta.
  // Card soho uttor jabe. Save Reply-er generic daam-list (5 product) jeno
  // age jite na jay — tai Save Reply-er agei. Ekoi score-e koyta product
  // mille (jemon prothom bar "Panjabi ache?") option gulo dekhiye dao.
  if (priceAsked(text) || stockAsked(text)) {
    const named = findProducts(db, text);
    const budget = parseBudget(text);
    const p = named.length ? named[0] : lastProductInConversation(db, conversation.id);
    if (p) {
      if (named.length > 1 && named[0]._score === named[1]._score) {
        const tied = named.filter(x => x._score === named[0]._score);
        // Page catalog-er product thakle sudhu seguloi dekhabe (demo product
        // list-e dhukbe na) — page-er asol product-i asol.
        let show = tied.some(x => (x.source || 'demo') === 'catalog')
          ? tied.filter(x => (x.source || 'demo') === 'catalog') : tied;
        // Budget thakle sudhu budget-er moddhe thaka product — "1500 takar
        // moddhe" bole sob panjabi dekhano jabe na. Khali hole card chara
        // "Ei option-gulo dekhun:" bolbe na — brain / branch 3-e pore jabe.
        show = filterByBudget(show, budget);
        if (show.length) {
          return { cards: show.slice(0, 10),
            reply: `${greet}Ei option-gulo dekhun:${budget != null ? '\n' + optionLines(show.slice(0, 10)) : ''}`,
            followUp: 'Ki dhoroner lagbe bolun — lal, sada, naki onno kono color? Naam-ta bollei hobe, order korte chaile COD available.',
            source: 'product-context', steps: ['seen', 'typing'], cost: 0 };
        }
        // Budget-er moddhe kichu nei — niche brain (2b) / branch 3-e jao.
      } else if (budget == null) {
        const bn = p.name_bn ? ` (${p.name_bn})` : '';
        const sizePart = p.size ? `, size ${p.size}` : '';
        const stockPart = p.stock > 0 ? `, stock ${p.stock} ta ache` : ', stock sesh';
        return { card: p, reply: `${greet}${p.name}${bn} — ৳${p.price}${sizePart}${stockPart}\nOrder korte chaile bolun — COD available.`, source: 'product-context', steps: ['seen', 'typing'], cost: 0 };
      } else {
        // Budget deoa ache kintu top product budget-er baire — budget-er
        // moddhe thaka onno product thakle seguloi card hisebe dekhau.
        const within = filterByBudget(named, budget);
        if (within.length) {
          return { cards: within.slice(0, 5),
            reply: `${greet}Ei option-gulo dekhun:\n${optionLines(within.slice(0, 5))}`,
            followUp: 'Ki dhoroner lagbe bolun — lal, sada, naki onno kono color? Naam-ta bollei hobe, order korte chaile COD available.',
            source: 'product-context', steps: ['seen', 'typing'], cost: 0 };
        }
        // Budget-er moddhe kichu nei — niche brain (2b) / branch 3-e jao.
      }
    }
  }

  // 0e) "Ar kono product ache?" / "sob product dekhun" — customer sob/aro
  // product dekhte chaiche: lomba text list noy — sob product-er carousel
  // (catalog age, max 10). "Nei?" proshno-tao eki intent — kokhono defer
  // korbe na, product-i dekhabe. (normalize "ki" muche fele, tai "ar ki
  // ache" -> "ar ache" — seta sudhu puro message holei milbe, jate "size L
  // ar ache?"-er moto stock proshno hijack na hoy.)
  const nn = normalize(text);
  if (/ar kono product|aro product|onno product|sob product|sob gulo|product gulo|ar kichu ache|aro kichu|ar kono kichu|sob dekhun|sob dekhan|আর কোনো প্রোডাক্ট|আরও প্রোডাক্ট|অন্য প্রোডাক্ট|সব প্রোডাক্ট|সবগুলো|প্রোডাক্টগুলো|আর কিছু আছে/.test(nn)
    || /^(apnader |apnar )?ar ache$/.test(nn) || /^(আপনাদের |আপনার )?আর আছে$/.test(nn)
    || /^(product ache|product|প্রোডাক্ট আছে|প্রোডাক্ট)$/.test(nn)) {
    const all = db.prepare(`SELECT * FROM products ORDER BY CASE WHEN source='catalog' THEN 0 ELSE 1 END, id ASC LIMIT 10`).all();
    // Page catalog-er product thakle sudhu seguloi (demo product carousel-e
    // dhukbe na) — 0d tie branch-er eki niyom.
    const show = all.some(x => (x.source || 'demo') === 'catalog')
      ? all.filter(x => (x.source || 'demo') === 'catalog') : all;
    if (show.length) {
      return { cards: show,
        reply: `${greet}Amader sob product dekhun:`,
        followUp: 'Konta lagbe bolun — naam-ta bollei hobe, order korte chaile COD available.',
        source: 'product-list', steps: ['seen', 'typing'], cost: 0 };
    }
  }

  // 0f) "Suggest korun" / "konta valo hobe" / "panjabi dekhte chai" —
  // customer suggestion ba product dekhte chaiche: age product-i dekhiye
  // dao (carousel), ulte echo-proshno kore ba team-e pathiye somoy noshto
  // koro na। "suggesst" (bhul spelling), "suggest", "recommend",
  // "poramorsho" — sob dhore। Naam thakle sei dhoroner product, na thakle
  // sob catalog product। (30 Nov 12:37 AM: "amake ki panjabi suggesst
  // korte paren?" clarify-defer-e porechilo — echo + team-e pathano —
  // karon suggest-er kono branch-i chilo na।)
  if (/sugges|recommend|poramorsho|poramorsh|konta valo|konta nibo|konta kinbo|konta nebo|ki kinbo|ki nibo|dekhte chai|dekhte cacchi|dekhte cai|সাজেস্ট|সাজেশ|পরামর্শ|কোনটা ভালো|কোনটা নিবো|কোনটা কিনবো|দেখতে চাই/.test(nn)) {
    const named = findProducts(db, text);
    const budget = parseBudget(text);
    const pool = named.length ? named
      : db.prepare(`SELECT * FROM products ORDER BY CASE WHEN source='catalog' THEN 0 ELSE 1 END, id ASC LIMIT 10`).all();
    let show = pool.some(x => (x.source || 'demo') === 'catalog')
      ? pool.filter(x => (x.source || 'demo') === 'catalog') : pool;
    // Budget thakle sudhu budget-er moddhe thaka product — "1500 takar
    // moddhe valo panjabi" bole ৳2,250-er panjabi dekhano jabe na. Khali
    // hole "Ei option-gulo dekhun:" bole khali haat ferabe na — brain-e jao.
    show = filterByBudget(show, budget);
    if (show.length) {
      return { cards: show.slice(0, 10),
        reply: `${greet}Apnar jonno ei option-gulo dekhun:${budget != null ? '\n' + optionLines(show.slice(0, 10)) : ''}`,
        followUp: 'Ki dhoroner lagbe bolun — lal, sada, naki onno kono color? Budget-ta bolleo hobe, sei onujayi sajiye dicchi.',
        source: 'product-suggest', steps: ['seen', 'typing'], cost: 0 };
    }
    // Budget-er moddhe kichu nei — niche brain (2b) uttor debe.
  }

  // 1) Save Reply (zero-cost core) — exact/fuzzy, multi-question.
  // Kintu daam/stock proshno jodi catalog-e NEI emon product-er hoy
  // ("saree-r daam koto?") — generic Save Reply (seed-e demo daam-o
  // thakte pare) brain-er sototar sathe "nei" uttor-ta kheye felto.
  // Tai emon message-e Save Reply skip — brain (2b) uttor debe.
  const unknownAsked = (priceAsked(text) || stockAsked(text)) && unknownProductMention(db, text).length > 0;
  const sr = unknownAsked ? [] : findSaveReplies(db, text);
  if (sr.length) {
    const reply = sr.map(r => r.reply_text).join('\n');
    sr.forEach(r => db.prepare('UPDATE saved_replies SET use_count = use_count + 1 WHERE id=?').run(r.id));
    return { reply: greet + reply, source: 'save-reply', steps: ['seen', 'typing'], cost: 0 };
  }

  // 2) Greeting only — prothom message (Business Details "AI কীভাবে কথা বলবে")
  // BRAIN-I welcome banabe: salutation (naam theke) + page naam + welcome +
  // naam soho স্যার/ম্যাম + "স্যার/ম্যাম, আমি আপনাকে কিভাবে সাহায্য করতে
  // পারি?" — kono template/list/rules noy. Brain down hole SOTTO kotha:
  // kokhono fake pre-written greeting pathano jabe na (1 Dec: age template
  // pathiye "thik korchi" bola hoyechilo, asole fix hoy ni).
  if (isGreetingOnly(text)) {
    const brainOut = await tryBrainReply(db, conversation, text, { settings, customer, greet, name, honorific, pageName, isFirst });
    if (brainOut) return brainOut;
    handoverNotification(db, conversation, customer, name, text,
      'Brain down — customer greet koreche, warm welcome dite hobe',
      'Reply in this chat with a warm welcome (page name + Sir/Ma\'am + help offer)', { need: 'General question' });
    return { reply: 'Dukkhito — ekhon AI brain-er sathe jogajog hocche na, tai thik moto welcome janate parchi na. Ektu pore abar message korun, ar totokkhone team-ke janiye dicchi.', source: 'brain-down', steps: ['seen', 'typing'], cost: 0, notifyTeam: true };
  }

  // 2b) AI BRAIN (Gemini free tier + Groq backup): Save Reply + deterministic
  // order/product branches-er pore, baki sobkichu — jekono notun vashay
  // proshno, suggestion, multi-question — brain bujhe uttor dey. Brain na
  // thakle (key nei / down / rate limit) niche rule branches-i fallback —
  // kichu vangbe na. (tryBrainReply — upore, small-talk-er sathe eki niyom.)
  if (opts.allowBrain !== false) {
    const brainOut = await tryBrainReply(db, conversation, text, { settings, customer, greet, name, honorific, pageName, isFirst });
    if (brainOut) return brainOut;
  }

  // 3) Product price / stock — ONLY from own product list (no-invention rule)
  const prods = findProducts(db, text);
  if (priceAsked(text) || stockAsked(text)) {
    if (prods.length) {
      // Budget deoa thakle sudhu budget-er moddhe thaka product-i list koro.
      const budget3 = parseBudget(text);
      let list = filterByBudget(prods, budget3);
      if (budget3 != null && !list.length) {
        // Budget-er moddhe kichu nei — sototar sathe sobcheye kom daam-ta
        // janiye dao (DB theke), budget-er baire-r list kokhono sajio na.
        const cheapest = [...prods].sort((a, b) => Number(a.price || 0) - Number(b.price || 0))[0];
        return { reply: `${greet}৳${budget3}-er moddhe ei product-ta nei — sobcheye kom daam ${cheapest.name} ৳${cheapest.price}. Budget-ta ektu barale janaben, sei onujayi dekhiye dicchi.`, source: 'product', steps: ['seen', 'typing'], cost: 0 };
      }
      const lines = list.map(p => `${p.name} (${p.name_bn}) — ৳${p.price}, size ${p.size}, stock ${p.stock > 0 ? p.stock + ' ta ache' : 'sesh'}`).join('\n');
      return { reply: `${greet}${lines}\nOrder korte chaile bolun — COD available.`, source: 'product', steps: ['seen', 'typing'], cost: 0 };
    }
    // No product found -> never invent: "jene janacchi" + notify team
    handoverNotification(db, conversation, customer, name, text,
      `“${text}” — ei product-er daam/stock amader list-e nei`,
      'Check the price/stock with the team and reply in this chat', { need: 'Product question' });
    return { reply: `${greet}Jene janacchi — ektu somoy din, amader টিম check kore janacche.`, source: 'no-invention', steps: ['seen', 'typing'], cost: 0, notifyTeam: true };
  }

  // 4) "Eita ache?" / reply-to-photo — match catalogue by description keywords
  if (/eita|eta|ei ta|this|oita/.test(normalize(text)) && prods.length) {
    const p = prods[0];
    return { reply: `${greet}Ji! Chobi-r product-ta amader ${p.name} — daam ৳${p.price}, stock-e ache. Size ${p.size}. Order korte chaile bolun.`, source: 'product', steps: ['seen', 'typing'], cost: 0 };
  }

  // 4b) Generic category/want request ("sharee lagbe", "saree", "punjabi chai"):
  // catalogue theke CAROUSEL (3-5 ta card) pathao — beche neoar jonno
  // ekta card noy. Kintu customer jodi ekta product PINPOINT kore fele
  // (color + type: "lal panjabi" — sudhu Red Handloom-i score-e age) tahole
  // oi ekta card-i jabe — beche neoar moto tie na thakle carousel-er
  // onno card-gulo sudhu noise. Single-card sudhu ekhane (pinpoint) ar
  // order-confirm step-e; category browse-e (tie) sobsomoy carousel.
  if (prods.length && (wantKeywords(text) || canonicalize(normalize(text)).split(' ').filter(Boolean).length <= 2)) {
    const tied = prods.length > 1 && prods[0]._score === prods[1]._score;
    if (tied) {
      const show = prods.slice(0, 5);
      return { cards: show,
        reply: `${greet}Ei option-gulo dekhun:\n${optionLines(show)}`,
        followUp: 'Konta pochondo holo bolun — naam-ta bollei hobe, order korte chaile COD available.',
        source: 'product-card', steps: ['seen', 'typing'], cost: 0 };
    }
    const p = prods[0];
    const desc = p.description || `${p.name_bn || p.name} — ${p.category || ''}`.trim();
    return { card: p,
      reply: `${desc} 💰 দাম: ৳${p.price} 🚚 কনফার্ম করলে আজকেই শিপ করার চেষ্টা করছি। শিপিংয়ের সময়টাও নিশ্চিত করে জানাচ্ছি। অর্ডার কনফার্ম করতে ফোন নম্বর আর সম্পূর্ণ ঠিকানাটা দিন।`,
      source: 'product-card', steps: ['seen', 'typing'], cost: 0 };
  }

  // 5) Parcel where?
  if (/parcel koi|parcel kothay|delivery koi|order koi|order-er ki khobor/.test(normalize(text))) {
    const ord = db.prepare(`SELECT * FROM orders WHERE customer_id=? ORDER BY id DESC LIMIT 1`).get(conversation.customer_id);
    if (ord) {
      return { reply: `${greet}Apnar order ${ord.order_number} ekhon "${ord.status}" obosthay ache.${ord.tracking_link ? ' Tracking link: ' + ord.tracking_link : ''}`, source: 'order', steps: ['seen', 'typing'], cost: 0 };
    }
    return { reply: `${greet}Apnar kono order khuje pelam na — order number-ta dile check kore dicchi.`, source: 'order', steps: ['seen', 'typing'], cost: 0 };
  }

  // 6) More photos / video
  if (/aro chobi|ar chobi|more photo|video/.test(normalize(text)) && prods.length) {
    const p = prods[0];
    const v = p.video_link ? ` Video chaile link-tao dicchi: ${p.video_link}.` : '';
    return { reply: `${greet}${p.name}-er aro chobi pathiye dicchi.${v} Daam ৳${p.price}.`, source: 'product', steps: ['seen', 'typing'], cost: 0 };
  }

  // 7) Voice note (demo text) -> order intent
  if (/voice/.test(normalize(text))) {
    return { reply: `${greet}Voice note-ta pelam! Naam, phone ar thikana-ta likhe dilei order-ta confirm kore dicchi.`, source: 'template', steps: ['seen', 'typing'], cost: 0 };
  }

  // 8) Multi-message batching: caller passes the whole burst; answer once.
  // 9) Unknown QUESTION — never invent: ask it back, then defer to the team
  // (clarify-then-defer). A statement (not a question) gets the template.
  if (isQuestionLike(text)) {
    return clarifyAndDefer(db, conversation, customer, greet, text);
  }
  const types2 = brain.catalogTypes(db);
  const n2 = brain.catalogCount(db);
  const typeText2 = types2.length ? ` — amader ${types2.join(', ')} soho ${n2} ta product ache` : (n2 ? ` — amader ${n2} ta product ache` : '');
  return { reply: `${greet}Dhonnobad message korar jonno! Kon product lagbe bolun${typeText2}. Daam ar stock janate parbo.`, source: 'template', steps: ['seen', 'typing'], cost: 0 };
}

// --- Conversation summary (one click) ---
function summarizeChat(db, conversationId) {
  const msgs = db.prepare('SELECT * FROM messages WHERE conversation_id=? ORDER BY id').all(conversationId);
  const cust = db.prepare('SELECT * FROM customers WHERE id=(SELECT customer_id FROM conversations WHERE id=?)').get(conversationId);
  const topics = [];
  const all = msgs.map(m => m.text).join(' ');
  if (/daam|price/i.test(all)) topics.push('daam jigges koreche');
  if (/order/i.test(all)) topics.push('order niye kotha hoyeche');
  if (/delivery|parcel/i.test(all)) topics.push('delivery/parcel niye kotha hoyeche');
  if (/stock/i.test(all)) topics.push('stock jigges koreche');
  return {
    customer: cust ? cust.name : 'Unknown',
    totalMessages: msgs.length,
    lastMessage: msgs.length ? msgs[msgs.length - 1].text : '',
    topics: topics.length ? topics : ['sadharon kotha'],
    summary: `${msgs.length} ta message. ${topics.length ? 'Bisoy: ' + topics.join(', ') + '.' : ''} Sesh message: "${msgs.length ? msgs[msgs.length - 1].text : '-'}"`,
  };
}

// --- Voice order parsing (demo text transcript) ---
function parseVoiceOrder(transcript) {
  const t = String(transcript || '');
  const phone = (t.match(/01[3-9]\d{8}/) || [null])[0];
  const nameM = t.match(/naam\s+([A-Za-z\u0980-\u09FF ]+?)(,|phone|thikana|$)/i);
  const addrM = t.match(/thikana\s+(.+)$/i);
  return {
    name: nameM ? nameM[1].trim() : null,
    phone,
    address: addrM ? addrM[1].trim() : null,
    raw: t,
  };
}

// --- Follow-up engine: who/when/what, polite once, skip do-not-contact ---
function dueFollowups(db) {
  const rows = db.prepare(`
    SELECT f.*, l.want, l.status AS lead_status, c.name AS customer_name, c.phone, c.do_not_contact
    FROM followups f JOIN leads l ON l.id=f.lead_id JOIN customers c ON c.id=l.customer_id
    WHERE f.sent=0 AND c.do_not_contact=0 AND l.status != 'lost'
    ORDER BY f.due_at`).all();
  return rows;
}

// --- Facebook comment reply (public): brain age, rule fallback pore ---
// Brain thakle brain-i uttor dey — catalog theke asol daam, post-er
// context dhore "ei product-ta" chine. Brain down hole ager rule reply
// (product mil + Save Reply + generic thanks) — kokhono khali noy.
// Customer-er kono tottho (phone/thikana) public comment-e jay na.
async function commentReply(db, opts) {
  const commenterName = String((opts && opts.commenterName) || 'Customer');
  const text = String((opts && opts.text) || '');
  const pageName = (opts && opts.pageName) || '';
  // NIJER BRAIN (own brain — kono third-party noy): comment-er uttor
  // local brain-ei — catalog-er asol daam + post context + inbox invite.
  if (localBrain.localConfigured()) {
    const out = await localBrain.askCommentLocal(db, { commenterName, text, postText: (opts && opts.postText) || '', pageName });
    if (out && out.reply) {
      let product = null;
      if (Array.isArray(out.product_codes) && out.product_codes.length) {
        product = findProductByCode(db, out.product_codes[0]) || null;
      }
      if (!product && out.card_code) product = findProductByCode(db, out.card_code) || null;
      return { reply: String(out.reply), product, source: 'ai-brain-comment' };
    }
  }
  const prods = findProducts(db, text);
  if (prods.length) {
    const product = prods[0];
    return { reply: `${commenterName}, ${product.name} — দাম ৳${product.price}। Order korte chaile inbox-e message korun, details janiye dicchi 🙏`, product, source: 'comment-rule' };
  }
  // Catalog-e nei emon product-er naam thakle sototar sathe "nei" bolo —
  // generic thanks diye eriye jeo na, ar demo daam kokhono dio na.
  // (findProducts khali holei ei poth — 'lal panjabi' agei product-e mileche.)
  const unknown = unknownProductMention(db, text);
  if (unknown.length) {
    const types = brain.catalogTypes(db);
    return { reply: `Dukkhito ${commenterName}, ${unknown.join(' ')} amader catalog-e nei${types.length ? ' — amader ache: ' + types.join(', ') : ''}। Inbox-e message korun, details janiye dicchi 🙏`, product: null, source: 'comment-rule' };
  }
  const sr = findSaveReplies(db, text).filter(r => String(r.reply_text || '').length <= 200);
  if (sr.length) return { reply: `${commenterName}, ${sr[0].reply_text} Inbox-e message korle aro details janiye dicchi 🙏`, product: null, source: 'comment-rule' };
  return { reply: `Dhonnobad ${commenterName}! Inbox-e message korun, details janiye dicchi 🙏`, product: null, source: 'comment-rule' };
}

module.exports = { normalize, canonicalize, hasSalam, hasPlainGreeting, isGreetingOnly, splitQuestions, findSaveReplies, findProducts, findProductByCode, photoCardReply, priceAsked, stockAsked, parseBudget, filterByBudget, isSmallTalk, tryBrainReply, bkashCheck, agentReply, summarizeChat, parseVoiceOrder, dueFollowups, getDraft, saveDraft, deleteDraft, parseOrderDetails, wantKeywords, isCompleteAddress, collectOrderDetails, missingDetailsText, claimsOrderSuccess, draftCollectResult, lastProductInConversation, lastCardGroupSize, handoverNotification, commentReply };
