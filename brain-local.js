// AI Inbox Flow — NIJER AI BRAIN (brain-local.js).
// Siam-er nirdesh (1 Dec 4:34 PM): DIRECT AI chai — not third-party, not
// Groq, not Gemini, not others. Amader nijer site-er jonno amader nijer AI.
// Tai ei brain puropuri amader server-er vitore chole: kono Google/Groq/
// baire-r API call nei, kono key lage na, kono 503/rate-limit nei —
// customer message ashle millisecond-e uttor dey, ar kokhono "brain down"
// hobe na (server chollei brain cholbe).
//
// Eta ki (sototar sathe): ekta self-contained ML/NLP brain —
//  - TF-IDF + cosine similarity intent classifier (udahoron theke shekhe,
//    notun vashao bujhe — kono keyword list noy),
//  - Bangla + Banglish + vul banan (fuzzy matching) bojhe,
//  - catalog thekei asol product/daam/stock bole (banano kichu noy),
//  - chat-er context mone rakhe (ki dekhano hoyeche, ki baki ache).
// Eta general LLM noy (Muse-er moto sob bisoye golpo korte parbe na) —
// dokan-er kaj (product, daam, color, budget, order, delivery, tracking,
// salam/small-talk) — ei domain-ei puro.
'use strict';

// ---------- normalize + synonyms ----------
const BN_DIGITS = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
// Roman Bangla / English → canonical concept token. 'panjabee' ar 'panjabi'
// eki kotha — banan jai hok, mane ektai.
const SYNONYMS = {
  panjabee: 'panjabi', punjabi: 'panjabi', panjabi: 'panjabi', 'পাঞ্জাবি': 'panjabi', 'পান্জাবি': 'panjabi',
  saree: 'saree', shari: 'saree', 'শাড়ি': 'saree', 'শাড়ি': 'saree',
  kurti: 'kurti', 'কুর্তি': 'kurti', kamiz: 'kurti', 'কামিজ': 'kurti',
  tshirt: 'tshirt', 't-shirt': 'tshirt', 'টি-শার্ট': 'tshirt', 'টিশার্ট': 'tshirt',
  shirt: 'shirt', 'শার্ট': 'shirt',
  dress: 'dress', 'ড্রেস': 'dress', jama: 'dress', 'জামা': 'dress',
  red: 'lal', lal: 'lal', 'লাল': 'lal',
  white: 'sada', sada: 'sada', 'সাদা': 'sada',
  black: 'kalo', kalo: 'kalo', 'কালো': 'kalo',
  blue: 'nil', nil: 'nil', 'নীল': 'nil',
  green: 'sobuj', sobuj: 'sobuj', 'সবুজ': 'sobuj',
  yellow: 'holud', holud: 'holud', 'হলুদ': 'holud',
  olive: 'olive', 'অলিভ': 'olive',
  brown: 'badami', badami: 'badami', 'বাদামি': 'badami',
  beige: 'beige', 'বেইজ': 'beige',
  maroon: 'maroon', 'মেরুন': 'maroon',
  pink: 'golapi', golapi: 'golapi', 'গোলাপি': 'golapi',
  price: 'daam', daam: 'daam', 'দাম': 'daam', 'প্রাইস': 'daam',
  dam: 'daam', koto: 'koto', 'কত': 'koto',
  chai: 'chai', 'চাই': 'chai', lagbe: 'chai', lagto: 'chai', 'লাগবে': 'chai', 'লাগতো': 'chai',
  dekhte: 'dekhan', dekhan: 'dekhan', 'দেখান': 'dekhan', dekhun: 'dekhan', 'দেখুন': 'dekhan',
  ache: 'ache', 'আছে': 'ache', nei: 'nei', 'নেই': 'nei', nai: 'nei', 'নাই': 'nei',
  order: 'order', 'অর্ডার': 'order', kinbo: 'order', kinte: 'order', 'কিনবো': 'order',
  delivery: 'delivery', 'ডেলিভারি': 'delivery',
  taka: 'taka', 'টাকা': 'taka', tk: 'taka',
  hello: 'hello', hi: 'hello', hey: 'hello', 'হ্যালো': 'hello',
  salam: 'salam', 'আসসালামু': 'salam', 'সালাম': 'salam',
  assalamu: 'salam', alaikum: 'salam', 'ওয়ালাইকুম': 'salam', walaikum: 'salam',
  // Ek shobdo salam (live bug 1 Dec 4:54 PM: 'Assalamualaikum keu achen?'
  // ke 'assalamualaikum' token chinte na pere stock_ask-e felechilo).
  assalamualaikum: 'salam', 'আসসালামুআলাইকুম': 'salam', salamualaikum: 'salam',
  kemon: 'kemon', 'কেমন': 'kemon', achen: 'achen', 'আছেন': 'achen',
  valo: 'valo', 'ভালো': 'valo', dhonnobad: 'thanks', thanks: 'thanks', 'ধন্যবাদ': 'thanks',
  bye: 'bye', 'বিদায়': 'bye',
};

function normalizeText(s) {
  let t = String(s || '').toLowerCase();
  t = t.replace(/[০-৯]/g, d => BN_DIGITS[d]);
  return t.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}
function tokenize(s) {
  return normalizeText(s).split(' ').filter(Boolean).map(w => SYNONYMS[w] || w);
}
// Choto edit-distance (vul banan: panjabee, suggesst, kichu → kisu).
function editDistance(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}
// Ochena token porichito concept-er kachakachi hole setai dhoro (distance ≤ 2,
// lomba shobdo hole) — 'panjabee' → panjabi, 'suggesst' → suggest.
const CONCEPT_WORDS = ['panjabi', 'saree', 'kurti', 'tshirt', 'shirt', 'dress', 'lal', 'sada', 'kalo', 'nil', 'sobuj', 'holud', 'olive', 'badami', 'beige', 'maroon', 'golapi', 'daam', 'delivery', 'order', 'suggest', 'kichu', 'onno', 'pochondo', 'valo', 'kemon', 'achen', 'hello', 'salam', 'thanks', 'bye', 'taka', 'budget', 'stock', 'size', 'color', 'cod', 'parcel', 'tracking', 'manush', 'team'];
// Asol catalog/English shobdo — egulo kokhono fuzzy-map kora jabe na.
// (Bug chilo: 'dark' → 'daam' (distance 2), 'slim' → 'salam' hoye jacchilo,
// tai 'iphone-er daam koto?' Dark Brown panjabi-r sathe mile jacchilo.)
const KNOWN_WORDS = new Set([...CONCEPT_WORDS, 'dark', 'light', 'slim', 'fit', 'cotton', 'embroidered', 'printed', 'handloom', 'taaga', 'multicolour', 'multicolor', 'plain', 'checked', 'striped', 'floral', 'premium', 'classic', 'regular', 'casual', 'formal', 'full', 'half', 'long', 'short', 'men', 'women', 'boy', 'girl', 'kids', 'baby', 'red', 'white', 'black', 'blue', 'green', 'yellow', 'pink', 'purple', 'orange', 'grey', 'gray', 'cream', 'gold', 'silver', 'navy']);
function fuzzyToken(w) {
  if (CONCEPT_WORDS.includes(w) || KNOWN_WORDS.has(w)) return w;
  if (w.length < 4) return w;
  let best = null, bestD = 3;
  for (const c of CONCEPT_WORDS) {
    const d = editDistance(w, c);
    if (d < bestD) { bestD = d; best = c; }
  }
  return bestD <= 2 ? best : w;
}
function conceptTokens(text) {
  return tokenize(text).map(fuzzyToken);
}

// ---------- TF-IDF intent classifier ----------
// Prottek intent-er udahoron (Bangla + Banglish + mixed). Notun vasha
// ashle similarity diye kachakachi intent-e pore — exact match lage na.
const INTENTS = {
  greeting: ['hello', 'hi', 'hey', 'assalamu alaikum', 'salam', 'namaskar', 'good morning', 'good evening', 'হ্যালো', 'আসসালামু আলাইকুম', 'সালাম', 'নমস্কার', 'hello bhai', 'hi apu', 'assalamualaikum keu achen', 'keu achen', 'keu ache', 'assalamualaikum', 'salam keu achen', 'apni achen', 'hello keu achen', 'hey keu achen'],
  how_are_you: ['kemon achen', 'ki obostha', 'kemon acho', 'valen to', 'kemon achen apni', 'কেমন আছেন', 'কি অবস্থা', 'how are you', 'kemon cholche', 'sob valo to'],
  suggest: ['panjabi lagbe', 'panjabee lagto', 'panjabi chai', 'saree lagbe', 'ki ache', 'ki ki ache', 'product dekhan', 'dress dekhan', 'ki product ache', 'kichu dekhan', 'panjabi dekhte chai', 'tshirt lagbe', 'kurti ache', 'apnader ki ki ache', 'collection dekhan', 'notun ki ache', 'পাঞ্জাবি লাগবে', 'কি আছে', 'প্রোডাক্ট দেখান'],
  show_more: ['onno kichu nei', 'ar ki ache', 'ar kono product nei', 'onno kichu dekhan', 'ar kichu ache', 'onno option ache', 'ar ki ki ache', 'baki gulo dekhan', 'ar kichu nei', 'onno kichu ache', 'আর কি আছে', 'অন্য কিছু নেই', 'আর কিছু আছে'],
  dislike: ['pochondo hoy nai', 'valo lage ni', 'pochondo hocche na', 'eta valo na', 'onno kichu chai', 'eta pochondo hoy ni', 'valo laglo na', 'are onno dekhan', 'পছন্দ হয় নাই', 'ভালো লাগে নি', 'eta na onno ta'],
  price_ask: ['daam koto', 'price koto', 'koto taka', 'dam koto', 'eta koto', 'panjabir daam koto', 'price ta koto', 'কত টাকা', 'দাম কত', 'koto porbe'],
  stock_ask: ['stock e ache', 'ache to', 'available ache', 'stock ache', 'eta ache', 'panjabi ache', 'ase ki', 'আছে তো', 'স্টক আছে'],
  order_want: ['eta nite chai', 'eta kinbo', 'order korte chai', 'eta order korbo', 'kinte chai', 'eta nibo', 'eta lagbe order', 'এটা নিতে চাই', 'অর্ডার করতে চাই', 'eta chai order'],
  delivery_ask: ['delivery charge koto', 'delivery koto din', 'cod ache', 'cash on delivery', 'dhakar baire delivery', 'kobe pabo', 'delivery den', 'ডেলিভারি চার্জ কত', 'ক্যাশ অন ডেলিভারি'],
  tracking_ask: ['amar parcel koi', 'order status', 'parcel koi', 'order ta koi', 'delivery hoyeche', 'amar order er khobor', 'পার্সেল কই', 'অর্ডার স্ট্যাটাস'],
  thanks: ['dhonnobad', 'thanks', 'thank you', 'shukriya', 'ধন্যবাদ', 'thanks bhai', 'onek dhonnobad'],
  goodbye: ['bye', 'valo thakben', 'allah hafez', 'pore kotha hobe', 'বিদায়', 'আল্লাহ হাফেজ'],
  human_request: ['manush er sathe kotha bolte chai', 'team ke dao', 'manusher sathe bolbo', 'agent er sathe kotha', 'team er keu ache', 'মানুষের সাথে কথা বলতে চাই', 'call korte chai', 'phone number dao'],
  who_are_you: ['tumi ke', 'tumi ki manush naki robot', 'apni ke', 'tumi robot', 'কে বলছেন', 'are you human', 'tumi ki ai'],
  size_ask: ['size ki ki ache', 'size ache', 'koto size', 'boro size ache', 'সাইজ কি কি আছে'],
};

function buildVocab() {
  const docs = [];
  for (const [intent, examples] of Object.entries(INTENTS)) {
    for (const ex of examples) docs.push({ intent, tokens: conceptTokens(ex) });
  }
  const df = {};
  for (const d of docs) for (const t of new Set(d.tokens)) df[t] = (df[t] || 0) + 1;
  const N = docs.length;
  const idf = {};
  for (const [t, c] of Object.entries(df)) idf[t] = Math.log((N + 1) / (c + 1)) + 1;
  const centroids = {};
  for (const [intent, examples] of Object.entries(INTENTS)) {
    const vec = {};
    for (const ex of examples) {
      const toks = conceptTokens(ex);
      const tf = {};
      for (const t of toks) tf[t] = (tf[t] || 0) + 1;
      for (const [t, c] of Object.entries(tf)) vec[t] = (vec[t] || 0) + (c / toks.length) * (idf[t] || 1);
    }
    const norm = Math.sqrt(Object.values(vec).reduce((a, v) => a + v * v, 0)) || 1;
    for (const t of Object.keys(vec)) vec[t] /= norm;
    centroids[intent] = vec;
  }
  return { idf, centroids };
}
const MODEL = buildVocab();

function classify(text) {
  const toks = conceptTokens(text);
  if (!toks.length) return { intent: null, score: 0 };
  const tf = {};
  for (const t of toks) tf[t] = (tf[t] || 0) + 1;
  const vec = {};
  for (const [t, c] of Object.entries(tf)) vec[t] = (c / toks.length) * (MODEL.idf[t] || 1.5);
  const norm = Math.sqrt(Object.values(vec).reduce((a, v) => a + v * v, 0)) || 1;
  for (const t of Object.keys(vec)) vec[t] /= norm;
  let best = null, bestScore = 0;
  for (const [intent, cvec] of Object.entries(MODEL.centroids)) {
    let s = 0;
    for (const [t, v] of Object.entries(vec)) if (cvec[t]) s += v * cvec[t];
    if (s > bestScore) { bestScore = s; best = intent; }
  }
  return { intent: best, score: bestScore };
}

// ---------- catalog + entities (shudhu amader DB theke) ----------
const SHOP_SOURCES = ['catalog', 'page', 'facebook'];
function shopProducts(db) {
  let rows = [];
  try { rows = db.prepare('SELECT * FROM products ORDER BY CASE WHEN source=\'catalog\' THEN 0 WHEN source=\'page\' THEN 1 WHEN source=\'facebook\' THEN 2 ELSE 3 END, id').all(); } catch (_) { return []; }
  const shop = rows.filter(p => SHOP_SOURCES.includes(p.source || 'demo'));
  return shop.length ? shop : rows;
}
function findProductByCode(db, code) {
  if (!code) return null;
  try {
    let p = db.prepare('SELECT * FROM products WHERE UPPER(code)=?').get(String(code).toUpperCase());
    if (!p && /^\d+$/.test(String(code))) p = db.prepare('SELECT * FROM products WHERE id=?').get(Number(code));
    return p || null;
  } catch (_) { return null; }
}
// Ei chat-e kon product-gulo already dekhano hoyeche (card message theke).
function shownProductIds(db, conversationId) {
  try {
    // product_id DEFAULT 0 (customer message) — 0 mane kono product noy,
    // tai > 0 filter lagbei (IS NOT NULL-i jothesto noy).
    const rows = db.prepare('SELECT product_id FROM messages WHERE conversation_id=? AND product_id IS NOT NULL AND product_id > 0 ORDER BY id').all(conversationId);
    return [...new Set(rows.map(r => r.product_id))];
  } catch (_) { return []; }
}
function lastProduct(db, conversationId) {
  const shown = shownProductIds(db, conversationId);
  if (!shown.length) return null;
  try { return db.prepare('SELECT * FROM products WHERE id=?').get(shown[shown.length - 1]) || null; } catch (_) { return null; }
}

const COLOR_WORDS = { lal: 'lal', sada: 'sada', kalo: 'kalo', nil: 'nil', sobuj: 'sobuj', holud: 'holud', olive: 'olive', badami: 'badami', beige: 'beige', maroon: 'maroon', golapi: 'golapi' };
// Catalog-er product naam/color-er sathe fuzzy mil (vul banan soho).
function matchProducts(db, text) {
  const toks = conceptTokens(text);
  const products = shopProducts(db);
  const scored = products.map(p => {
    const hay = conceptTokens((p.name || '') + ' ' + (p.category || '') + ' ' + (p.name_bn || '')).join(' ');
    let score = 0;
    for (const t of toks) {
      if (t.length < 3) continue;
      if (hay.includes(t)) score += 2;
      else if (hay.split(' ').some(h => editDistance(t, h) === 1)) score += 1;
    }
    return { p, score };
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score);
  return scored.map(x => { x.p._score = x.score; return x.p; });
}
function extractColor(text) {
  const toks = conceptTokens(text);
  for (const t of toks) if (COLOR_WORDS[t]) return COLOR_WORDS[t];
  return null;
}
function extractBudget(text) {
  const t = normalizeText(text);
  const m = t.match(/(\d[\d,]*)\s*(taka|tk|৳)?/);
  if (!m) return null;
  const n = Number(String(m[1]).replace(/,/g, ''));
  if (!Number.isFinite(n) || n < 100 || n > 100000) return null;
  return n;
}
function extractPhone(text) {
  const m = String(text || '').replace(/[\s-]/g, '').match(/01[3-9]\d{8}/);
  return m ? m[0] : null;
}
function productDisplayName(p) { return p.name || 'Product'; }
function priceLine(p) { return `দাম ৳${p.price} · কোড ${p.code || p.id}`; }

// ---------- dialogue: askLocal ----------
// ai.js-er tryBrainReply-er motoi shape ferot dey:
// { reply, product_codes?, card_code?, order?, needs_team? }
// order dile tryBrainReply-er adapter draft/collect/order-confirm kore.
function localConfigured() { return true; }

async function askLocal(db, conversation, text, ctx) {
  const settings = ctx.settings || {};
  const pageName = ctx.pageName || settings.shop_name || 'AI Inbox Flow';
  const name = (ctx.name || 'Customer').split(' ')[0];
  const honorific = ctx.honorific || 'Sir';
  const address = settings.ai_address === 'bhai' ? `${name} ${honorific}` : honorific;
  const isFirst = !!ctx.isFirst;
  const raw = String(text || '');
  const toks = conceptTokens(raw);
  const { intent, score } = classify(raw);
  const products = shopProducts(db);
  const shown = shownProductIds(db, conversation.id);
  const unshown = products.filter(p => !shown.includes(p.id));
  const color = extractColor(raw);
  const budget = extractBudget(raw);
  const matched = matchProducts(db, raw);
  const last = lastProduct(db, conversation.id);

  const helpOffer = `${honorific}, আমি আপনাকে কিভাবে সাহায্য করতে পারি?`;
  // Salam-er vasha customer-er vashay: Latin likhle Latin-e, Bangla
  // script likhle Bangla script-e (Siam-er spec: prothom message-e
  // 'Assalamu Alaikum' thaktei hobe).
  const salamWord = /আসসালামু|সালাম/.test(raw) ? 'আসসালামু আলাইকুম' : 'Assalamu Alaikum';
  const greetingText = (ctx.greet || '') + (isFirst
    ? `${salamWord}, ${address}! ${pageName}-এ স্বাগতম। ${helpOffer}`
    : `${salamWord}, ${address}! ${helpOffer}`);

  // --- DETERMINISTIC GREETING GUARD (live bug 1 Dec 4:54 PM) ---
  // Salam / 'keu achen?' / hi-hello jekono rokom holei eta greeting —
  // classifier jai boluk, kokhono product/daam proshno hisebe dhora jabe
  // na ('Assalamualaikum keu achen?' ke stock_ask-e fele 'list-e nei'
  // bolechilo — ar kokhono noy).
  const looksLikeGreeting = /assalamu|salam|namaskar|নমস্কার|আসসালামু|সালাম/i.test(raw)
    || /\b(apni|tumi|keu)\s+achen|কেউ\s+আছেন/i.test(raw)
    || /^\s*(hi|hello|hey|hii+|heyy+)\s*[?!.]*\s*$/i.test(raw);
  if (looksLikeGreeting) {
    return { reply: greetingText, product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- Greeting / small-talk ---
  if (intent === 'greeting' && score >= 0.12) {
    return { reply: greetingText, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'how_are_you' && score >= 0.12) {
    const warm = `আলহামদুলিল্লাহ, ভালো আছি, ${address}! আপনি কেমন আছেন? ${helpOffer}`;
    // Prothom message hole full welcome (Siam-er spec: Assalamu Alaikum +
    // page naam + Sir/Ma'am + help offer) — tarpor warm uttor.
    const reply = isFirst ? `${salamWord}, ${address}! ${pageName}-এ স্বাগতম। ${warm}` : `${ctx.greet || ''}${warm}`;
    return { reply, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'thanks' && score >= 0.12) {
    return { reply: `আপনাকে স্বাগতম, ${address}! আর কিছু লাগলে জানাবেন।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'goodbye' && score >= 0.12) {
    return { reply: `ভালো থাকবেন, ${address}! আবার আসবেন।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'who_are_you' && score >= 0.12) {
    return { reply: `আমি ${pageName}-এর AI সহকারী, ${address}। পণ্য দেখা, দাম জানা, অর্ডার করা — সবকিছুতেই সাহায্য করতে পারি। ${helpOffer}`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  // Human/team chai — kintu 'er' (jemon 'Red-er') jeno vul kore na dhore:
  // manush/team/agent/call shobdo thaktei hobe.
  if (intent === 'human_request' && score >= 0.12 && /manush|team|agent|call|মানুষ|টিম|এজেন্ট|ফোন/i.test(raw)) {
    return { reply: `ঠিক আছে, ${address} — টিমের একজনকে জানিয়ে দিচ্ছি, উনি এখানেই উত্তর দেবেন।`, product_codes: [], card_code: null, order: null, needs_team: true };
  }

  // --- Suggest / show products (type/color/budget diye filter) ---
  if (intent === 'suggest' && score >= 0.12) {
    let pool = products;
    const hadFilter = matched.length > 0 || !!color || !!budget;
    if (matched.length) {
      const top = matched[0]._score;
      pool = matched.filter(p => p._score === top);
    }
    if (color) pool = pool.filter(p => conceptTokens((p.name || '') + ' ' + (p.category || '')).includes(color) || String(p.name || '').toLowerCase().includes(color));
    if (budget) {
      const within = pool.filter(p => Number(p.price) <= budget);
      if (within.length) pool = within;
      else {
        // Budget-er moddhe kichu nei — over-budget-ke 'within budget' bole
        // chalano jabe na. Sostar dik theke kachakachi option, sposto kore.
        const sorted = [...pool].sort((a, b) => Number(a.price) - Number(b.price)).slice(0, 5);
        return {
          reply: `৳${budget}-er moddhe ei dhoroner kichu nei — kachakachi sostar option-gulo dekhun (egulo ${budget} takar upor):`,
          product_codes: sorted.map(p => p.code || String(p.id)),
          card_code: null, order: null, needs_team: false,
        };
      }
    }
    if (!pool.length && !hadFilter) pool = products.filter(p => !shown.includes(p.id));
    if (!pool.length) pool = products;
    const picks = pool.slice(0, 5);
    const follow = color ? 'আর কোনো color দেখতে চান?' : (budget ? '' : 'কি ধরনের লাগবে বলুন — লাল, সাদা, নাকি অন্য কোনো color? নামটা বললেই হবে, order করতে চাইলে COD available.');
    return {
      reply: `Ei option-gulo dekhun:${follow ? '\n\n' + follow : ''}`,
      product_codes: picks.map(p => p.code || String(p.id)),
      card_code: null, order: null, needs_team: false,
    };
  }

  // --- Show more / remaining options ---
  // Sesh dekhano group-er TYPE dhore rakho (panjabi dekhano hole aro
  // panjabi-i dekhao, hothat T-shirt ene diyo na); oi type-e ar na
  // thakle tobei onno type.
  if ((intent === 'show_more' || intent === 'dislike') && score >= 0.12) {
    let pool = unshown;
    const lastShown = last ? conceptTokens((last.name || '') + ' ' + (last.category || '')) : [];
    const typeTok = lastShown.find(t => ['panjabi', 'saree', 'kurti', 'tshirt', 'shirt', 'dress'].includes(t));
    if (typeTok) {
      const sameType = unshown.filter(p => conceptTokens((p.name || '') + ' ' + (p.category || '')).includes(typeTok));
      if (sameType.length) pool = sameType;
    }
    if (pool.length) {
      const picks = pool.slice(0, 5);
      const reply = intent === 'dislike'
        ? 'ঠিক আছে, অন্য option-gulo dekhun — কোনটা পছন্দ হলো বলুন।'
        : 'অবশ্যই, আরও option-gulo dekhun — কোনটা পছন্দ হলো বলুন।';
      return { reply, product_codes: picks.map(p => p.code || String(p.id)), card_code: null, order: null, needs_team: false };
    }
    return { reply: 'আপাতত এগুলোই আছে, আর নতুন কিছু নেই। তবে কি ধরনের চান বলুন — লাল, সাদা, নাকি অন্য কোনো color? সেভাবে খুঁজে দিচ্ছি।', product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- Price / stock (context: naam thakle sei product, na thakle sesh product) ---
  if (intent === 'price_ask' || intent === 'stock_ask' || intent === 'size_ask') {
    // Naam-mela product nei kintu message-e kono ochena product-naam ache
    // (jemon 'iphone') — sesh product-er daam bole chalano jabe na; sototar
    // sathe 'nei' bolte hobe. Bare 'daam koto?' holei shudhu sesh product.
    const INTENTS_WORDS = new Set(['daam', 'koto', 'taka', 'chai', 'dekhan', 'ache', 'nei', 'order', 'delivery', 'hello', 'salam', 'kemon', 'achen', 'valo', 'thanks', 'bye', 'panjabi', 'saree', 'kurti', 'tshirt', 'shirt', 'dress', 'lal', 'sada', 'kalo', 'nil', 'sobuj', 'holud', 'olive', 'badami', 'beige', 'maroon', 'golapi', 'stock', 'size', 'color', 'cod', 'budget', 'kichu', 'onno', 'pochondo', 'er', 'ta', 'ti', 'tar', 'eitar', 'etar']);
    const mention = toks.filter(t => t.length >= 4 && !INTENTS_WORDS.has(t) && !CONCEPT_WORDS.includes(t));
    if (!matched.length && mention.length) {
      return { reply: `দুঃখিত, ${address} — "${mention.slice(0, 3).join(' ')}" amader list-e nei। আমাদের আসল product-gulo dekhun — কোনটা পছন্দ হলো বলুন।`, product_codes: products.slice(0, 5).map(p => p.code || String(p.id)), card_code: null, order: null, needs_team: true };
    }
    const target = matched.length ? matched[0] : last;
    if (target) {
      const line = intent === 'stock_ask'
        ? (Number(target.stock) > 0 ? `${productDisplayName(target)} stock-e ache (${target.stock} ta). ${priceLine(target)}` : `${productDisplayName(target)} ekhon stock-e nei — onno kichu dekhben?`)
        : intent === 'size_ask'
          ? `${productDisplayName(target)}-এর size: ${target.size || 'Free size'}। ${priceLine(target)}`
          : `${productDisplayName(target)} — ${priceLine(target)}।`;
      return { reply: line, product_codes: [], card_code: target.code || String(target.id), order: null, needs_team: false };
    }
    // Naam-mela kono product nei + sesh product-o nei: sototar sathe 'nei'.
    const unknown = toks.filter(t => t.length >= 4 && !CONCEPT_WORDS.includes(t)).slice(0, 3).join(' ');
    return { reply: `দুঃখিত, ${address} — "${unknown || 'এই product'}"-টি আমাদের list-e nei। আমাদের আসল product-gulo dekhun — কোনটা পছন্দ হলো বলুন।`, product_codes: products.slice(0, 5).map(p => p.code || String(p.id)), card_code: null, order: null, needs_team: true };
  }

  // --- Order want: product thakle draft-e jomao (adapter collect korbe) ---
  if (intent === 'order_want' && score >= 0.12) {
    const target = matched.length ? matched[0] : last;
    if (target) {
      return { reply: `${productDisplayName(target)} — ${priceLine(target)}। Order-er jonno apnar naam, phone number ar thikana din।`, product_codes: [], card_code: target.code || String(target.id), order: { product_code: target.code || String(target.id) }, needs_team: false };
    }
    return { reply: `অবশ্যই, ${address}! কোন product-ta nite chan bolun — naam ba code-ta dilei hobe।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- Delivery / COD / tracking ---
  if (intent === 'delivery_ask' && score >= 0.12) {
    const inside = settings.delivery_inside_dhaka || settings.delivery_inside || '70';
    const outside = settings.delivery_outside_dhaka || settings.delivery_outside || '100';
    return { reply: `Delivery charge: Dhakar vitore ৳${inside}, Dhakar baire ৳${outside}। Cash on Delivery (COD) available। ৳2000-er upor order-e delivery FREE।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'tracking_ask' && score >= 0.12) {
    return { reply: `আপনার order number-ta (যেমন IB-1001) ba phone number-ta din, ${address} — ami ekhoni status janiye dicchi।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- Phone/address deoa hole collect path-e jete dao (null → rules) ---
  if (extractPhone(raw) && !toks.includes('daam') && !toks.includes('order')) return null;

  // --- Na bujhle: echo noy, team defer noy — options diye jiggasa ---
  if (score < 0.12 || !intent) {
    return { reply: `আমি ঠিক বুঝতে পারছি না, ${address} — আপনি কি product dekhte chan, na daam jante chan, na order korte chan? Ekta bollei hobe।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  return null;
}

module.exports = { localConfigured, askLocal, classify, conceptTokens, normalizeText, shopProducts, findProductByCode, matchProducts, extractColor, extractBudget, extractPhone };
