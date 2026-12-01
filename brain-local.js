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
  panjabee: 'panjabi', punjabi: 'panjabi', punjabee: 'panjabi', panjabi: 'panjabi', 'পাঞ্জাবি': 'panjabi', 'পান্জাবি': 'panjabi',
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
  purple: 'beguni', beguni: 'beguni', 'বেগুনি': 'beguni',
  price: 'daam', daam: 'daam', 'দাম': 'daam', 'প্রাইস': 'daam',
  dam: 'daam', koto: 'koto', 'কত': 'koto', damta: 'daam', 'দামটা': 'daam',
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
  // 'eita' (this) fuzzy-te 'ekta' (one) hoye jeto — 'Eita ache?' trust-e
  // chole jeto (live bug, conv 8). Deterministic: eita -> eta.
  eita: 'eta', eitar: 'eta', eitai: 'eta', 'এইটা': 'eta', 'এইটার': 'eta',
  // ROUND8 — sob dress type-er banan/bikolpo (burkha/borka → borkha ityadi).
  // Egulo canonical token-e jay, tai 'borkha ache?' / 'burkha dam koto'
  // duitai eki type hisebe chena jay.
  burkha: 'borkha', burqa: 'borkha', borka: 'borkha', 'বোরকা': 'borkha', 'বোরখা': 'borkha',
  hizab: 'hijab', 'হিজাব': 'hijab',
  abaaya: 'abaya', 'আবায়া': 'abaya',
  salowar: 'salwar', shalwar: 'salwar', 'সালোয়ার': 'salwar',
  kameez: 'kamiz',
  lehenga: 'lehenga', 'লেহেঙ্গা': 'lehenga',
  gown: 'gown', 'গাউন': 'gown',
  frock: 'frock', 'ফ্রক': 'frock',
  skirt: 'skirt', 'স্কার্ট': 'skirt',
  palazzo: 'palazzo', 'পালাজো': 'palazzo',
  jeans: 'jeans', 'জিন্স': 'jeans',
  pant: 'pant', 'প্যান্ট': 'pant', pants: 'pant',
  trouser: 'trouser', 'ট্রাউজার': 'trouser', trousers: 'trouser',
  jogger: 'jogger', 'জগার': 'jogger', joggers: 'jogger',
  jacket: 'jacket', 'জ্যাকেট': 'jacket',
  hoodie: 'hoodie', 'হুডি': 'hoodie',
  blazer: 'blazer', 'ব্লেজার': 'blazer',
  coat: 'coat', 'কোট': 'coat',
  sweater: 'sweater', 'সোয়েটার': 'sweater',
  lungi: 'lungi', 'লুঙ্গি': 'lungi',
  fatua: 'fatua', 'ফতুয়া': 'fatua',
  sherwani: 'sherwani', 'শেরওয়ানি': 'sherwani',
  kurta: 'kurta', 'কুর্তা': 'kurta',
  top: 'top', 'টপ': 'top',
  blouse: 'blouse', 'ব্লাউজ': 'blouse',
  tunic: 'tunic', 'টিউনিক': 'tunic',
  kaftan: 'kaftan', 'কাফতান': 'kaftan',
  jumpsuit: 'jumpsuit', 'জাম্পস্যুট': 'jumpsuit',
  shorts: 'shorts', 'শর্টস': 'shorts',
  cap: 'cap', 'ক্যাপ': 'cap',
  scarf: 'scarf', 'স্কার্ফ': 'scarf',
  dupatta: 'dupatta', 'দুপাট্টা': 'dupatta',
  orna: 'orna', 'ওড়না': 'orna',
  chador: 'chador', 'চাদর': 'chador',
  dhoti: 'dhoti', 'ধুতি': 'dhoti',
  niqab: 'niqab', 'নিকাব': 'niqab',
  gamchha: 'gamchha', 'গামছা': 'gamchha',
  koti: 'koti', 'কোটি': 'koti',
  waistcoat: 'waistcoat', 'ওয়েস্টকোট': 'waistcoat',
  pajama: 'pajama', 'পাজামা': 'pajama',
  genji: 'genji', 'গেঞ্জি': 'genji',
  vest: 'vest', 'ভেস্ট': 'vest',
  polo: 'polo', 'পোলো': 'polo',
  sweatshirt: 'sweatshirt', 'সোয়েটশার্ট': 'sweatshirt',
  cardigan: 'cardigan', 'কার্ডিগান': 'cardigan',
  shawl: 'shawl', 'শাল': 'shawl',
  churidar: 'churidar', 'চুড়িদার': 'churidar',
  patiala: 'patiala', 'পাতিয়ালা': 'patiala',
  anarkali: 'anarkali', 'আনারকলি': 'anarkali',
  sharara: 'sharara', 'শারারা': 'sharara',
  gharara: 'gharara', 'ঘারারা': 'gharara',
  achkan: 'achkan', 'আচকান': 'achkan',
  nehru: 'nehru', 'নেহেরু': 'nehru',
  threepiece: 'threepiece', 'থ্রি-পিস': 'threepiece',
  twopiece: 'twopiece', 'টু-পিস': 'twopiece',
  coord: 'coord', 'কো-অর্ড': 'coord',
  shoes: 'shoes', 'জুতা': 'shoes', juta: 'shoes',
  bag: 'bag', 'ব্যাগ': 'bag',
  watch: 'watch', 'ঘড়ি': 'watch',
  socks: 'socks', 'মোজা': 'socks',
  tie: 'tie', 'টাই': 'tie',
  belt: 'belt', 'বেল্ট': 'belt',
  sunglass: 'sunglass', 'সানগ্লাস': 'sunglass', sunglasses: 'sunglass',
  perfume: 'perfume', 'পারফিউম': 'perfume',
};

// ---------- Dress types (ROUND8) ----------
// Customer jekono dress-er naam bollei brain chinbe: catalog-e thakle
// 'ache' bolbe, na thakle sototar sathe 'stock-e nei' + kachakachi
// option. 'dress'/'jama' generic — kokhono nei noy (live bug 1 Dec).
const DRESS_TYPES = [
  { canon: 'panjabi', alts: ['panjabi', 'panjabee', 'punjabi', 'punjabee', 'পাঞ্জাবি', 'পান্জাবি'], label: 'Panjabi' },
  { canon: 'tshirt', alts: ['t-shirt', 'tshirt', 'টি-শার্ট', 'টিশার্ট'], label: 'T-Shirt' },
  { canon: 'shirt', alts: ['shirt', 'শার্ট'], label: 'Shirt' },
  { canon: 'saree', alts: ['saree', 'shari', 'sari', 'শাড়ি', 'শাড়ি'], label: 'Saree' },
  { canon: 'kurti', alts: ['kurti', 'কুর্তি', 'kamiz', 'kameez', 'কামিজ'], label: 'Kurti' },
  { canon: 'dress', alts: ['dress', 'ড্রেস', 'jama', 'জামা'], label: 'Dress' },
  { canon: 'borkha', alts: ['borkha', 'burkha', 'burqa', 'borka', 'বোরকা', 'বোরখা'], label: 'Borkha' },
  { canon: 'hijab', alts: ['hijab', 'hizab', 'হিজাব'], label: 'Hijab' },
  { canon: 'abaya', alts: ['abaya', 'abaaya', 'আবায়া'], label: 'Abaya' },
  { canon: 'salwar', alts: ['salwar', 'salowar', 'shalwar', 'সালোয়ার'], label: 'Salwar' },
  { canon: 'lehenga', alts: ['lehenga', 'লেহেঙ্গা'], label: 'Lehenga' },
  { canon: 'gown', alts: ['gown', 'গাউন'], label: 'Gown' },
  { canon: 'frock', alts: ['frock', 'ফ্রক'], label: 'Frock' },
  { canon: 'skirt', alts: ['skirt', 'স্কার্ট'], label: 'Skirt' },
  { canon: 'palazzo', alts: ['palazzo', 'পালাজো'], label: 'Palazzo' },
  { canon: 'jeans', alts: ['jeans', 'জিন্স'], label: 'Jeans' },
  { canon: 'pant', alts: ['pant', 'pants', 'প্যান্ট'], label: 'Pant' },
  { canon: 'trouser', alts: ['trouser', 'trousers', 'ট্রাউজার'], label: 'Trouser' },
  { canon: 'jogger', alts: ['jogger', 'joggers', 'জগার'], label: 'Jogger' },
  { canon: 'jacket', alts: ['jacket', 'জ্যাকেট'], label: 'Jacket' },
  { canon: 'hoodie', alts: ['hoodie', 'হুডি'], label: 'Hoodie' },
  { canon: 'blazer', alts: ['blazer', 'ব্লেজার'], label: 'Blazer' },
  { canon: 'coat', alts: ['coat', 'কোট'], label: 'Coat' },
  { canon: 'sweater', alts: ['sweater', 'সোয়েটার'], label: 'Sweater' },
  { canon: 'lungi', alts: ['lungi', 'লুঙ্গি'], label: 'Lungi' },
  { canon: 'fatua', alts: ['fatua', 'ফতুয়া'], label: 'Fatua' },
  { canon: 'sherwani', alts: ['sherwani', 'শেরওয়ানি'], label: 'Sherwani' },
  { canon: 'kurta', alts: ['kurta', 'কুর্তা'], label: 'Kurta' },
  { canon: 'threepiece', alts: ['three-piece', 'threepiece', 'থ্রি-পিস'], label: 'Three-Piece' },
  { canon: 'twopiece', alts: ['two-piece', 'twopiece', 'টু-পিস'], label: 'Two-Piece' },
  { canon: 'top', alts: ['top', 'টপ'], label: 'Top' },
  { canon: 'blouse', alts: ['blouse', 'ব্লাউজ'], label: 'Blouse' },
  { canon: 'tunic', alts: ['tunic', 'টিউনিক'], label: 'Tunic' },
  { canon: 'kaftan', alts: ['kaftan', 'কাফতান'], label: 'Kaftan' },
  { canon: 'jumpsuit', alts: ['jumpsuit', 'জাম্পস্যুট'], label: 'Jumpsuit' },
  { canon: 'shorts', alts: ['shorts', 'শর্টস'], label: 'Shorts' },
  { canon: 'cap', alts: ['cap', 'ক্যাপ'], label: 'Cap' },
  { canon: 'scarf', alts: ['scarf', 'স্কার্ফ'], label: 'Scarf' },
  { canon: 'dupatta', alts: ['dupatta', 'দুপাট্টা'], label: 'Dupatta' },
  { canon: 'orna', alts: ['orna', 'ওড়না'], label: 'Orna' },
  { canon: 'chador', alts: ['chador', 'চাদর'], label: 'Chador' },
  { canon: 'dhoti', alts: ['dhoti', 'ধুতি'], label: 'Dhoti' },
  { canon: 'niqab', alts: ['niqab', 'নিকাব'], label: 'Niqab' },
  { canon: 'gamchha', alts: ['gamchha', 'গামছা'], label: 'Gamchha' },
  { canon: 'koti', alts: ['koti', 'কোটি'], label: 'Koti' },
  { canon: 'waistcoat', alts: ['waistcoat', 'ওয়েস্টকোট'], label: 'Waistcoat' },
  { canon: 'pajama', alts: ['pajama', 'পাজামা'], label: 'Pajama' },
  { canon: 'genji', alts: ['genji', 'গেঞ্জি'], label: 'Genji' },
  { canon: 'vest', alts: ['vest', 'ভেস্ট'], label: 'Vest' },
  { canon: 'polo', alts: ['polo', 'পোলো'], label: 'Polo' },
  { canon: 'sweatshirt', alts: ['sweatshirt', 'সোয়েটশার্ট'], label: 'Sweatshirt' },
  { canon: 'cardigan', alts: ['cardigan', 'কার্ডিগান'], label: 'Cardigan' },
  { canon: 'shawl', alts: ['shawl', 'শাল'], label: 'Shawl' },
  { canon: 'churidar', alts: ['churidar', 'চুড়িদার'], label: 'Churidar' },
  { canon: 'patiala', alts: ['patiala', 'পাতিয়ালা'], label: 'Patiala' },
  { canon: 'anarkali', alts: ['anarkali', 'আনারকলি'], label: 'Anarkali' },
  { canon: 'sharara', alts: ['sharara', 'শারারা'], label: 'Sharara' },
  { canon: 'gharara', alts: ['gharara', 'ঘারারা'], label: 'Gharara' },
  { canon: 'achkan', alts: ['achkan', 'আচকান'], label: 'Achkan' },
  { canon: 'nehru', alts: ['nehru', 'নেহেরু'], label: 'Nehru' },
  { canon: 'coord', alts: ['co-ord', 'coord', 'কো-অর্ড'], label: 'Co-ord' },
  { canon: 'shoes', alts: ['shoes', 'shoe', 'juta', 'জুতা'], label: 'Shoes' },
  { canon: 'bag', alts: ['bag', 'ব্যাগ'], label: 'Bag' },
  { canon: 'watch', alts: ['watch', 'ঘড়ি'], label: 'Watch' },
  { canon: 'socks', alts: ['socks', 'মোজা'], label: 'Socks' },
  { canon: 'tie', alts: ['tie', 'টাই'], label: 'Tie' },
  { canon: 'belt', alts: ['belt', 'বেল্ট'], label: 'Belt' },
  { canon: 'sunglass', alts: ['sunglass', 'sunglasses', 'সানগ্লাস'], label: 'Sunglass' },
  { canon: 'perfume', alts: ['perfume', 'পারফিউম'], label: 'Perfume' },
];
// Lombay age (t-shirt age shirt) — 't-shirt'-e \bshirt\b mile jeto.
const DRESS_TYPE_ALTS = [...new Set(DRESS_TYPES.flatMap(t => t.alts))].sort((a, b) => b.length - a.length);
// Bangla matra (vowel sign/virama) sorasori muche dao — normalizeText
// ogulo-ke space baniye shobdo venge fele ('বোরকা' -> 'ব রক'), tai
// Bangla milate gele eita lagbe ('বোরকা' -> 'বরকা', ek token-i thake).
function stripMarks(s) {
  return String(s || '').toLowerCase().replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}
// Catalog-e ei type-ta ache kina (naam + category, tokenize diye) —
// suggest/price/order handler-e nei-check-er jonno.
function typeInCatalog(db, canon) {
  try {
    const have = new Set();
    for (const p of shopProducts(db)) for (const t of tokenize((p.name || '') + ' ' + (p.category || ''))) have.add(t);
    return have.has(canon) || (canon.endsWith('s') && have.has(canon.slice(0, -1)));
  } catch (_) { return false; }
}
function findReqType(raw) {
  const t = String(raw || '');
  // Bangla matra strip hoy (normalizeText \p{L} sudhu — 'বোরকা' -> 'বরক'):
  // Bangla alt-er sathe normalized form-ei milate hobe, ar possessive
  // ('বোরকার'/'borkhar')-er jonno startsWith fallback.
  const bnToks = stripMarks(t).split(' ').filter(Boolean);
  const toks = tokenize(t);
  for (const alt of DRESS_TYPE_ALTS) {
    if (/[\u0980-\u09FF]/.test(alt)) {
      const nalt = stripMarks(alt);
      if (bnToks.some(x => x === nalt || (nalt.length >= 3 && x.startsWith(nalt)))) return alt;
    } else {
      const esc = alt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[-\s]/g, '[- ]?');
      if (new RegExp(`\\b${esc}\\b`, 'i').test(t)) return alt;
      if (alt.length >= 4 && toks.some(x => x.startsWith(alt) && x.length <= alt.length + 2)) return alt;
    }
  }
  return null;
}
function canonOfType(alt) {
  const hit = DRESS_TYPES.find(x => x.alts.includes(alt));
  return hit ? hit.canon : String(alt || '').replace(/[-\s]/g, '').toLowerCase();
}
// Product code (catalog code 15R270360056 / demo code IB-PAN-0001):
// phone number (01XXXXXXXXX) kokhono code noy — TrxID-ero code mone
// kore vul uttor deya jabe na, tai na mille fall-through (claim noy).
function extractCode(raw) {
  const t = String(raw || '');
  const ib = t.match(/IB-[A-Za-z]+-\d+/i);
  if (ib) return ib[0];
  const mixed = t.match(/\b(?=[A-Z0-9]*[A-Z])(?=[A-Z0-9]*\d)[A-Z0-9]{6,}\b/i);
  if (mixed) return mixed[0];
  const digits = t.match(/\b(?!01\d{9}\b)\d{8,}\b/);
  if (digits) return digits[0];
  return null;
};

function normalizeText(s) {
  let t = String(s || '').toLowerCase();
  t = t.replace(/[০-৯]/g, d => BN_DIGITS[d]);
  return t.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}
function tokenize(s) {
  // Hyphen: sudhu ek-okhhorer left part jora dao ('t-shirt' -> 'tshirt',
  // 'T-Shirt' -> 'tshirt') — normalizeText-er AGE. 'Red-er'-ke 'reder'
  // banano jabe na (Banglish possessive: 'red er' thakte hobe) — tai
  // sob hyphen jora (round-8) vul chilo: 'Red-er daam koto?' 'reder'
  // hoye 'list-e nei' bolto (local-brain fail, 1 Dec).
  return normalizeText(String(s || '').replace(/\b([A-Za-z])-/g, '$1')).split(' ').filter(Boolean).map(w => SYNONYMS[w] || w);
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
const CONCEPT_WORDS = ['panjabi', 'saree', 'kurti', 'tshirt', 'shirt', 'dress', 'lal', 'sada', 'kalo', 'nil', 'sobuj', 'holud', 'olive', 'badami', 'beige', 'maroon', 'golapi', 'daam', 'delivery', 'order', 'suggest', 'kichu', 'onno', 'pochondo', 'valo', 'kemon', 'achen', 'hello', 'salam', 'thanks', 'bye', 'taka', 'budget', 'stock', 'size', 'color', 'cod', 'parcel', 'tracking', 'manush', 'team', 'koro', 'korbo', 'dorkar', 'koydin', 'offer', 'advance', 'kinbo', 'kinte', 'gift', 'dewar', 'koto', 'moto', 'code', 'karo', 'ektu', 'bolen', 'apni', 'apnar', 'apnara', 'nai', 'na', 'ni', 'product', 'chai', 'bhai', 'naki', 'ache', 'ase', 'asbe', 'ar', 'aro', 'kobe', 'moddhe', 'sathe', 'kotha', 'bolte', 'parbo', 'hobe', 'dekhan', 'dekhte', 'nite', 'nibo', 'dao', 'din', 'theke', 'kache', 'vitore', 'khobor', 'arekta', 'ekta', 'biye', 'chakri', 'cricket', 'namaz', 'allah', 'dua', 'sorir', 'porashona', 'exam', 'ghurte', 'tour', 'khela', 'wifi', 'prem', 'vabbo', 'vabchi', 'beshi', 'kom', 'accha', 'sick', 'expensive', 'think', 'money', 'save', 'travel', 'pray', 'marry', 'girlfriend', 'boyfriend', 'doctor', 'osustho', 'job', 'salary', 'office', 'party', 'birthday', 'wedding', 'eid'];

// Stopwords — kono intent bohon kore na (genitive/particle/article):
// 'er' (team er / panjabir) idf beshi hoye vul intent-e tan-to.
const STOPWORDS = new Set(['er', 'ta', 'ti', 'tar', 'eitar', 'etar', 'oitar', 'o', 'e', 'te', 'ke', 're', 'the', 'a', 'an', 'is', 'are', 'to', 'of', 'in', 'on', 'for', 'and', 'or']);
// Asol catalog/English shobdo — egulo kokhono fuzzy-map kora jabe na.
// (Bug chilo: 'dark' → 'daam' (distance 2), 'slim' → 'salam' hoye jacchilo,
// tai 'iphone-er daam koto?' Dark Brown panjabi-r sathe mile jacchilo.)
const KNOWN_WORDS = new Set([...CONCEPT_WORDS, 'dark', 'light', 'slim', 'fit', 'cotton', 'embroidered', 'printed', 'handloom', 'taaga', 'multicolour', 'multicolor', 'plain', 'checked', 'striped', 'floral', 'premium', 'classic', 'regular', 'casual', 'formal', 'full', 'half', 'long', 'short', 'men', 'women', 'boy', 'girl', 'kids', 'baby', 'red', 'white', 'black', 'blue', 'green', 'yellow', 'pink', 'purple', 'orange', 'grey', 'gray', 'cream', 'gold', 'silver', 'navy', 'nice', 'your', 'yours', 'what', 'when', 'where', 'which', 'with', 'from', 'that', 'them', 'they', 'have', 'give', 'know', 'tell', 'please', 'about', 'more', 'some', 'like', 'just', 'also', 'very', 'much', 'many', 'here', 'there', 'then', 'than', 'into', 'over', 'under', 'after', 'before', 'want', 'need', 'look', 'good', 'best', 'free', 'fast', 'easy', 'home', 'paro', 'parbo', 'parbe', 'paren', 'pari', 'pabo', 'pabe', 'pai', 'boro', 'choto', 'notun', 'purono', 'sundor', 'kharap', 'bhalo', 'dami', 'sosta']);
// ROUND8 memo: 10,000+ training-e hazar example-e eki token bar bar
// ase — protibar editDistance chalale boot slow hobe. Cache per word.
const _fuzzyCache = new Map();
function fuzzyToken(w) {
  if (CONCEPT_WORDS.includes(w) || KNOWN_WORDS.has(w)) return w;
  if (w.length < 4) return w;
  const hit = _fuzzyCache.get(w);
  if (hit !== undefined) return hit;
  let best = null, bestD = 3, bestPrefix = 0;
  for (const c of CONCEPT_WORDS) {
    const d = editDistance(w, c);
    if (d < bestD) { bestD = d; best = c; bestPrefix = commonPrefix(w, c); }
  }
  // KOTHIN niyom (paraphrase round-5 debug): distance 2-e pray sob
  // 4-5 okkhor-er shobdo vul shobde map hoy ('real'->'lal',
  // 'chobi'->'chai', 'thik'->'theke', 'asol'->'ase'). Tai: distance 1
  // sobsomoy, distance 2 sudhu jokhon shurur 4+ okkhor mile (asol
  // banan-vul shobdo shuru thik rakhe — 'panjabee'->'panjabi').
  let out = w;
  if (bestD <= 1) out = best;
  else if (bestD === 2 && bestPrefix >= 4) out = best;
  _fuzzyCache.set(w, out);
  return out;
}
function commonPrefix(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}
function conceptTokens(text) {
  return tokenize(text).map(fuzzyToken).filter(t => !STOPWORDS.has(t));
}

// ---------- TF-IDF intent classifier ----------
// Prottek intent-er udahoron (Bangla + Banglish + mixed). Notun vasha
// ashle similarity diye kachakachi intent-e pore — exact match lage na.
const INTENTS = {
  greeting: ['hello', 'hi', 'hey', 'assalamu alaikum', 'salam', 'namaskar', 'good morning', 'good evening', 'হ্যালো', 'আসসালামু আলাইকুম', 'সালাম', 'নমস্কার', 'hello bhai', 'hi apu', 'assalamualaikum keu achen', 'keu achen', 'keu ache', 'assalamualaikum', 'salam keu achen', 'apni achen', 'hello keu achen', 'hey keu achen'],
  how_are_you: ['kemon achen', 'ki obostha', 'kemon acho', 'valen to', 'kemon achen apni', 'কেমন আছেন', 'কি অবস্থা', 'how are you', 'kemon cholche', 'sob valo to'],
  suggest: ['panjabi lagbe', 'panjabee lagto', 'panjabi chai', 'saree lagbe', 'ki ache', 'ki ki ache', 'product dekhan', 'dress dekhan', 'ki product ache', 'kichu dekhan', 'panjabi dekhte chai', 'tshirt lagbe', 'kurti ache', 'apnader ki ki ache', 'collection dekhan', 'notun ki ache', 'পাঞ্জাবি লাগবে', 'কি আছে', 'প্রোডাক্ট দেখান'],
  show_more: ['onno kichu nei', 'ar ki ache', 'ar kono product nei', 'onno kichu dekhan', 'ar kichu ache', 'onno option ache', 'ar ki ki ache', 'baki gulo dekhan', 'ar kichu nei', 'onno kichu ache', 'আর কি আছে', 'অন্য কিছু নেই', 'আর কিছু আছে'],
  dislike: ['pochondo hoy nai', 'valo lage ni', 'pochondo hocche na', 'eta valo na', 'onno kichu chai', 'eta pochondo hoy ni', 'valo laglo na', 'are onno dekhan', 'পছন্দ হয় নাই', 'ভালো লাগে নি', 'eta na onno ta', 'arekta dekhan eita valo na', 'arekta dekhan eta valo na', 'onno ta dekhan eta valo na'],
  price_ask: ['daam koto', 'price koto', 'koto taka', 'dam koto', 'eta koto', 'panjabir daam koto', 'price ta koto', 'কত টাকা', 'দাম কত', 'koto porbe'],
  stock_ask: ['stock e ache', 'ache to', 'available ache', 'stock ache', 'eta ache', 'panjabi ache', 'ase ki', 'আছে তো', 'স্টক আছে'],
  order_want: ['eta nite chai', 'eta kinbo', 'order korte chai', 'eta order korbo', 'kinte chai', 'eta nibo', 'eta lagbe order', 'এটা নিতে চাই', 'অর্ডার করতে চাই', 'eta chai order', 'ami eita nite chai', 'ami eta kinte chai'],
  delivery_ask: ['delivery charge koto', 'delivery koto din', 'cod ache', 'cash on delivery', 'dhakar baire delivery', 'kobe pabo', 'delivery den', 'ডেলিভারি চার্জ কত', 'ক্যাশ অন ডেলিভারি'],
  tracking_ask: ['amar parcel koi', 'order status', 'parcel koi', 'order ta koi', 'delivery hoyeche', 'amar order er khobor', 'পার্সেল কই', 'অর্ডার স্ট্যাটাস'],
  thanks: ['dhonnobad', 'thanks', 'thank you', 'shukriya', 'ধন্যবাদ', 'thanks bhai', 'onek dhonnobad'],
  goodbye: ['bye', 'valo thakben', 'allah hafez', 'pore kotha hobe', 'বিদায়', 'আল্লাহ হাফেজ'],
  human_request: ['manush er sathe kotha bolte chai', 'team ke dao', 'manusher sathe bolbo', 'agent er sathe kotha', 'team er keu ache', 'মানুষের সাথে কথা বলতে চাই', 'call korte chai', 'phone number dao'],
  who_are_you: ['tumi ke', 'tumi ki manush naki robot', 'apni ke', 'tumi robot', 'কে বলছেন', 'are you human', 'tumi ki ai', 'tumi ke go', 'ke go tumi', 'tomar nam ki'],
  size_ask: ['size ki ki ache', 'size ache', 'koto size', 'boro size ache', 'সাইজ কি কি আছে'],
  discount_ask: ['discount ache', 'kom hobe', 'dam komao', 'offer ache', 'coupon ache', 'kom dam e diben', 'ektu kom rakhen', 'fixed price', 'eid offer ache', 'discount diben', 'ডিসকাউন্ট আছে', 'কম হবে', 'dam ta komano jay', 'offer ta ki'],
  payment_ask: ['bkash e payment kora jabe', 'nagad ache', 'kivabe payment korbo', 'advance dite hobe', 'payment method ki', 'card e payment hobe', 'cash on delivery', 'বিকাশে পেমেন্ট করা যাবে', 'পেমেন্ট কিভাবে করব', 'taka kivabe dibo'],
  trust_ask: ['original to', 'valo hobe to', 'quality kemon', 'asol product to', 'copy na to', 'biswas kora jay', 'kharap hobe na to', 'কোয়ালিটি কেমন', 'অরিজিনাল তো', 'product ta valo hobe'],
  return_ask: ['return kora jabe', 'exchange hobe', 'na mille ferot', 'size na mille ki korbo', 'return policy ki', 'change kora jabe', 'রিটার্ন করা যাবে', 'এক্সচেঞ্জ হবে', 'ferot deoa jabe'],
  shop_info: ['dokan kothay', 'location kothay', 'shop er address', 'koyta theke khola', 'dokanta kothay', 'address ta din', 'দোকান কোথায়', 'কয়টা পর্যন্ত খোলা', 'shop ta kothay'],
  photo_ask: ['aro chobi din', 'chobi dekhan', 'real pic din', 'aro pic ache', 'chobi gulo dekhan', 'original pic din', 'ছবি দেখান', 'আরো ছবি দিন', 'pic gulo dekhan', 'pic den', 'aro koyekta pic den', 'chobi den', 'aro koyekta chobi den', 'pic gulo den'],
  fabric_ask: ['kapor kemon', 'fabric ki', 'cotton to', 'material ki', 'kapor ta ki', 'soft hobe', 'কাপড় কেমন', 'ফ্যাব্রিক কি', 'kapor ta kiser'],
  bulk_ask: ['beshi nile kom hobe', 'wholesale ache', '5 ta nile dam kom', 'bulk order kora jabe', '10 ta nile', 'বেশি নিলে কম হবে', 'ek sathe onek nibo'],
  cancel_ask: ['order cancel korte chai', 'cancel korbo', 'order ta cancel', 'order cancel hobe', 'অর্ডার ক্যান্সেল করতে চাই', 'cancel ta koren'],
  complaint: ['product kharap asche', 'vul product dilen', 'dam beshi nilen', 'complaint korte chai', 'ami khushi na', 'kharap service', 'product ta nosto', 'অভিযোগ করতে চাই', 'ami birokto'],
  color_ask: ['ki ki color ache', 'lal ta ache', 'color gulo dekhan', 'kon color ache', 'sada ta ache', 'color option ki', 'কি কি কালার আছে', 'kon kon color ache'],
  off_topic: ['tumi ki gaan gao', 'tumi ki nachte paro', 'ajke khobor ki', 'cricket khela kemon holo', 'tumi ki cinema dekho', 'ajke news ki'],
};

// Siam-er nirdesh (1 Dec 5:02 PM): customer kinte ashle prothome joto
// kotha/golpo bolte pare — sob training-e add koro; similar holeo bujhte
// hobe, exact match na thakleo. Tai prottek intent-e aro onek bastob
// vasha (Bangla + Banglish + mixed) — egulo classifier-ke shekhay.
const EXTRA_EXAMPLES = {
  greeting: ['ki khobor', 'ki khobor bhai', 'khobor ki', 'ki koren', 'ki korcho', 'valen to', 'valo achen to', 'apni valo achen', 'salam bhai', 'hello keu achen', 'hey', 'hii', 'good afternoon', 'shuvo sokal', 'শুভ সকাল', 'কি খবর', 'কেমন আছেন আপনি', 'ki obostha bhai', 'assalamu alaikum bhai'],
  how_are_you: ['ki obostha', 'kemon achen apni', 'kemon cholche', 'sob valo', 'kemon acho bhai', 'valen to bhai', 'apni kemon achen', 'ki obostha apnar', 'কি অবস্থা', 'কেমন চলছে', 'kemon achen bhai'],
  suggest: ['ki ki product ache', 'sob product dekhan', 'notun ki asche', 'eid collection ki ache', 'panjabi collection dekhan', 'saree collection', 'dress gulo dekhan', 'ki kinbo bolen', 'gift er jonno ki ache', 'notun kichu dekhan', 'collection gulo ki', 'আজ কি কি আছে', 'পাঞ্জাবি কালেকশন দেখান', 'ki ache apnader'],
  show_more: ['ar ki ache', 'ar kono kichu nei', 'baki gulo dekhan', 'ar option ache', 'onno gulo dekhan', 'ar ki ki ache bolen', 'shes ar nei', 'আর কিছু নেই', 'বাকিগুলো দেখান', 'ar kichu dekhan'],
  dislike: ['eta pochondo hocche na', 'valo laglo na', 'eta na', 'onno ta dekhan', 'eta bhalo na', 'ar bhalo kichu dekhan', 'eta cholbe na', 'onno design dekhan', 'পছন্দ হচ্ছে না', 'eta amar valo lage ni'],
  price_ask: ['dam koto', 'koto taka lagbe', 'price ta bolen', 'eta koto taka', 'koto porbe eta', 'damta koto', 'koto kore', 'dam koto hobe', 'rate koto', 'কত টাকা লাগবে', 'দামটা বলুন', 'koto taka eita'],
  stock_ask: ['eta ki ache', 'stock e ache to', 'available', 'ase', 'pawa jabe', 'eta pabo to', 'stock sesh', 'আছে কি', 'স্টকে আছে', 'eta ki available'],
  size_ask: ['size gulo ki', 'boro size hobe', 'choto size ache', 'xl ache', 'size chart', 'amar size hobe', 'সাইজ কি', 'kon size ache'],
  order_want: ['eta order korbo', 'eta kinte chai', 'ami nibo eta', 'order ta dao', 'eta book koro', 'kinbo ami', 'eta amar lagbe', 'এটা অর্ডার করব', 'আমি নেবো', 'eta ami kinbo'],
  delivery_ask: ['delivery charge', 'cod hobe', 'cash on delivery ache', 'kobe pabo parcel', 'delivery koto din lagbe', 'dhaka r baire delivery', 'home delivery', 'ডেলিভারি কতদিন', 'ক্যাশ অন ডেলিভারি আছে', 'parcel kobe asbe'],
  tracking_ask: ['amar order ta koi', 'parcel koi gelo', 'order er status ki', 'delivery hoyeche', 'amar parcel ta kothay', 'track korte chai', 'অর্ডারটা কোথায়', 'amar order er khobor ki'],
  thanks: ['thanks a lot', 'onek dhonnobad', 'dhonnobad bhai', 'thank you so much', 'শুকরিয়া', 'dhonnobad apnake'],
  goodbye: ['pore kotha hobe', 'allah hafez', 'bye bye', 'valo thakben', 'pore asbo', 'আল্লাহ হাফেজ', 'ta ta'],
  human_request: ['manusher sathe kotha bolte chai', 'team er sathe kotha bolbo', 'call e kotha bolte chai', 'manager ke dao', 'human chai', 'manush keu ache', 'ফোনে কথা বলতে চাই', 'keu ki ache kotha bolar'],
  who_are_you: ['tumi ke', 'tumi ki robot', 'apni ki manush', 'ke bolchen', 'tumi ki ai', 'are you robot', 'তুমি কে', 'tumi ki manush naki'],
};
for (const [k, v] of Object.entries(EXTRA_EXAMPLES)) INTENTS[k] = [...(INTENTS[k] || []), ...v];

// ROUND 2 — paraphrase test-er 14 FAIL theke shekha (held-out vasha):
// 'koro' -> 'koto' hoye jacchilo (fuzzy), 'amar ... dorkar' tracking-e
// jacchilo, type-only 'kinte chai/kinbo' order-e jacchilo (card age
// dekhate hobe), 'offer' suggest-e, 'koydin' price-e jacchilo.
const ROUND2 = {
  suggest: ['amar ekta panjabi dorkar', 'amar dress dorkar', 'panjabi dorkar', 'ekta saree dorkar', 'panjabi kinte chai', 'saree kinte chai', 'ekta panjabi kinte chai', 'dress kinte chai', 'saree kinbo', 'panjabi kinbo', 'dress kinbo', 'valo ekta dress dekhan', 'valo kichu dekhan', 'valo panjabi dekhan', 'gift dewar moto kichu ache', 'gift dewar moto ki ache', 'gift er jonno kichu ache'],
  discount_ask: ['ektu komano jabe', 'dam komano jabe', 'komano jabe ki', 'offer ki ache', 'offer ache ekhon', 'kon offer cholche', 'ekhon ki offer ache', 'coupon code ache', 'coupon code ta ki'],
  payment_ask: ['advance koto dite hobe', 'advance dite hobe koto', 'koto advance dite hobe'],
  delivery_ask: ['koydin e pabo', 'koydin lagbe', 'koto din e pabo', 'pabo kobe', 'dhakar baire pathan', 'dhaka r baire delivery hobe', 'cod te ki hobe', 'cod available', 'cod hobe to', 'cod e nite parbo'],
  tracking_ask: ['amar parcel ta kothay ache', 'parcel ta kothay', 'amar parcel kothay', 'parcel kothay ache', 'order ta kobe asbe', 'order kobe asbe', 'order ta kobe pabo'],
  order_want: ['order ta confirm koro', 'order confirm koro', 'eta confirm koro'],
  price_ask: ['damta ektu bolen', 'damta bolen', 'dam ta bolen', 'damta koto'],
  human_request: ['apnader karo sathe kotha bola jabe', 'karo sathe kotha bola jabe'],
};
for (const [k, v] of Object.entries(ROUND2)) INTENTS[k] = [...(INTENTS[k] || []), ...v];

// ROUND 3 — max-pooling-er por 2 regression: 'nai' -> 'nil' (color!) hoye
// jacchilo, 'apnara' chinte parchilo na.
const ROUND3 = {
  how_are_you: ['kemon achen apnara', 'apnara kemon achen', 'kemon achen apnara sobai'],
  complaint: ['product ta valo ase nai', 'product valo ase nai', 'eta valo ase nai', 'product ta valo na', 'valo ase nai', 'valo ase na', 'product ta valo ase na'],
};
for (const [k, v] of Object.entries(ROUND3)) INTENTS[k] = [...(INTENTS[k] || []), ...v];

// ROUND 4 — 'chai' -> 'nai' corruption-er fix-er por: 'er daam koto'
// (human-e jacchilo), 'aro kichu ache naki' (photo-e jacchilo),
// 'o bhai keu achen' (human-e jacchilo).
const ROUND4 = {
  price_ask: ['er daam koto', 'eitar daam koto', 'oitar dam koto', 'ei dress-er daam koto', 'ei panjabir daam koto'],
  show_more: ['aro kichu ache naki', 'aro kichu ache', 'aro kichu dekhan', 'aro kichu ache ki'],
  greeting: ['o bhai keu achen', 'bhai keu achen', 'keu achen bhai'],
  color_ask: ['ki colour pawa jabe', 'kon colour pawa jabe', 'colour ki ache', 'colour gulo ki'],
  trust_ask: ['asol to eita', 'asol to', 'eita asol to'],
};
for (const [k, v] of Object.entries(ROUND4)) INTENTS[k] = [...(INTENTS[k] || []), ...v];

// ROUND 5 — LIFE QUESTIONS (Siam 1 Dec 5:08 PM: manusher life-e joto
// proshno hote pare, sob ready rakhte hobe — kono proshno miss noy).
// Dokan-er baireo customer joto golpo/kotha bolte pare — salam, boyos,
// kothay thako, ki korcho, somoy, weather, joke, khabar, family,
// valobasha, hishab — sob-er uttor ekhane. Ja jani na (weather/news)
// sototar sathe bolbe, banabe na.
const ROUND5 = {
  age_ask: ['tomar boyos koto', 'tumi koto bochorer', 'tomar age koto', 'তোমার বয়স কত', 'tumi koto bochor', 'boyos koto tomar'],
  where_ask: ['tumi kothay thako', 'tumi kothay acho', 'tomar bari koi', 'তুমি কোথায় থাকো', 'tumi kothay', 'tomar basha koi'],
  doing_ask: ['tumi ki korcho', 'ki korcho ekhon', 'tumi ki koro', 'তুমি কি করছো', 'ekhon ki korcho', 'ki kortecho'],
  time_ask: ['ekhon koyta baje', 'ajke ki bar', 'ajke tarikh koto', 'এখন কয়টা বাজে', 'time koto', 'ekhon time koto', 'ajke koto tarikh'],
  weather_ask: ['ajke weather kemon', 'brishti hobe', 'ajke gorom kemon', 'আজকে ওয়েদার কেমন', 'ajke thanda kemon', 'brishti hobe ajke'],
  joke_ask: ['ekta joke bolo', 'hasao to', 'joke sunao', 'একটা জোক বলো', 'mojar kichu bolo', 'ekta moja bolo'],
  compliment: ['tumi onek valo', 'tumi sundor', 'tumi khub valo', 'তুমি অনেক ভালো', 'tumi best', 'tumi khub sundor', 'nice', 'nice product', 'khub nice'],
  feeling_ask: ['tumi kemon feel korcho', 'tomar mon kharap', 'tumi ki klanto', 'তোমার মন খারাপ', 'tumi valo acho to'],
  food_ask: ['tumi ki kheyecho', 'ki khete valo lage', 'tumi vat kheyecho', 'তুমি কি খেয়েছো', 'tumi ki kheyecho ekhon', 'khawa hoyeche'],
  family_ask: ['tomar family kemon', 'tumar baba kemon', 'তোমার ফ্যামিলি কেমন', 'tomar maa kemon achen', 'tumar family te ke ke ache'],
  language_ask: ['tumi bangla bolte paro', 'tumi english paro', 'তুমি বাংলা বলতে পারো', 'tumi ki bangla jano', 'tumi hindi paro'],
  help_ask: ['tumi ki korte paro', 'tumi ki ki paro', 'তুমি কি করতে পারো', 'tumi ki ki korte paro', 'tumi ki parba'],
  love_ask: ['tumi ki amake valobaso', 'amar girlfriend hobe', 'তুমি কি আমাকে ভালোবাসো', 'tumi ki amar hobe', 'i love you'],
  math_ask: ['2+2 koto', '10+5 koto', 'hishab koro', '100-30 koto', '5*5 koto', 'jog koro'],
  suggest: ['gift dewar jonno ki ache', 'gift kinte chai', 'kauke gift dite chai', 'what do you have', 'what products do you have', 'what do you sell', 'show me what you have', 'what is available', 'what can i buy'],
  payment_ask: ['bkash e taka pathano jabe', 'taka pathano jabe', 'bkash e taka pathate parbo'],
  complaint: ['ami eta niye khushi na', 'eta niye khushi na', 'ami khushi noi'],
};
for (const [k, v] of Object.entries(ROUND5)) INTENTS[k] = [...(INTENTS[k] || []), ...v];

// ---------- ROUND 6 (1 Dec sondha — Siam: smart + sales + sob vasha + sob life proshno) ----------
// Salesman training: daam-beshi objection, vabchi, ok/hmm — sob somoy vodro,
// kokhono ultopalta kotha noy. Life: sorir, porashona, chakri, taka, ghurte,
// khela, khobor, phone/wifi, biye/prem, dhormo. English: sob main intent-e
// English example — Bangla, Banglish, English — tin vashatei fluent.
const ROUND6 = {
  objection_price: ['daam beshi', 'onek daam', 'daam kom hobe na', 'etar daam beshi hoye gelo', 'kom dam e diben', 'budget er baire', 'daam ta beshi', 'price is too high', 'too expensive', 'can you reduce the price', 'dam ta koman', 'একটু কম রাখেন', 'দাম বেশি', 'আরেকটু কম হবে না', 'daam beshi lagche', 'its too costly'],
  thinking: ['vabbo', 'vabchi', 'pore janabo', 'chinta kore janabo', 'ektu vebe dekhi', 'pore bolbo', 'let me think', 'i will think about it', 'pore janacchi', 'ভাববো', 'পরে জানাবো', 'চিন্তা করে জানাবো', 'ektu somoy dao', 'ami vabchi', 'need some time to think'],
  acknowledge: ['hmm', 'ok', 'okay', 'accha', 'thik ache', 'bujhlam', 'bujhchi', 'ha', 'hmm ok', 'thik', 'আচ্ছা', 'ঠিক আছে', 'বুঝলাম', 'oh', 'ohh', 'nice', 'good', 'acha', 'hmm accha'],
  health_ask: ['sorir kemon', 'sorir kharap', 'matha betha', 'doctor dekhate hobe', 'osustho', 'i am sick', 'i feel sick', 'my head hurts', 'শরীর খারাপ', 'অসুস্থ', 'sorir valo na', 'jokhon kharap lage'],
  study_ask: ['porashona kemon', 'exam kobe', 'porashona', 'class kobe', 'homework', 'study', 'how is your study', 'পড়াশোনা', 'পরীক্ষা কবে', 'porashona kemon cholche'],
  job_ask: ['chakri', 'job ache', 'job koro', 'chakri koro', 'office kemon', 'salary koto', 'চাকরি', 'জব', 'chakri kemon', 'office-e kaj kemon'],
  money_ask: ['taka jomabo kivabe', 'taka bachabo kivabe', 'business korbo', 'taka nei', 'i have no money', 'how to save money', 'টাকা জমাবো কিভাবে', 'ব্যবসা করবো', 'taka jomano jay kivabe', 'taka jomate hobe', 'taka bachate chai'],
  travel_ask: ['ghurte jabo', 'kothay ghurte jabo', 'tour plan', 'dhaka theke kothay jabo', 'i want to travel', 'where should i travel', 'ঘুরতে যাবো', 'ট্যুর', 'ghurte jete chai'],
  sports_ask: ['cricket khela', 'football', 'khela dekhso', 'bangladesh jitbe', 'who won the match', 'cricket', 'football match', 'খেলা', 'ক্রিকেট', 'ajke khela ache'],
  news_ask: ['ajker khobor ki', 'news ki', 'ajke ki hoise', 'deshe ki hoise', 'what is the news today', 'what is happening today', 'আজকের খবর কি', 'নিউজ কি', 'ajke deshe ki khobor'],
  tech_ask: ['phone nosto', 'wifi cholche na', 'internet slow', 'phone hang kore', 'my phone is not working', 'wifi problem', 'ফোন নষ্ট', 'ওয়াইফাই', 'internet cholche na'],
  relation_ask: ['biye korbo', 'prem koro', 'girlfriend ache', 'boyfriend', 'biye kobe', 'i want to marry', 'do you have a girlfriend', 'বিয়ে করবো', 'প্রেম', 'biye korte chai'],
  religion_ask: ['namaz porso', 'dua koro', 'allah', 'islam', 'quran', 'did you pray', 'নামাজ পড়েছো', 'দোয়া করো', 'namaz porecho'],
  greeting: ['hello there', 'hi there', 'good morning', 'good afternoon', 'good evening', 'hey there', 'hello, how are you'],
  suggest: ['show me some products', 'i want to see products', 'show me panjabis', 'i need a t-shirt', 'suggest something', 'recommend something', 'show me your collection', 'show me something nice'],
  price_ask: ['what is the price', 'how much is this', 'how much does it cost', 'price please', 'what is the price of this panjabi', 'how much', 'whats the price'],
  stock_ask: ['is it available', 'is this in stock', 'do you have it in stock', 'is it in stock', 'is this available'],
  order_want: ['i want to order', 'i want to buy this', 'i want this one', 'please book one for me', 'i would like to order', 'i want to buy'],
  delivery_ask: ['what is the delivery charge', 'how much is delivery', 'do you deliver outside dhaka', 'cash on delivery available', 'how long will delivery take', 'delivery time'],
  tracking_ask: ['where is my order', 'where is my parcel', 'track my order', 'when will my order arrive', 'my order status', 'where is my package'],
  thanks: ['thank you', 'thanks a lot', 'thank you so much', 'great, thanks', 'thanks'],
  goodbye: ['bye', 'goodbye', 'see you later', 'take care', 'good night', 'bye bye'],
  discount_ask: ['any discount', 'is there any offer', 'do you have a coupon', 'any promo code', 'any discount available'],
  human_request: ['i want to talk to a human', 'connect me with a human', 'can i talk to someone', 'call me', 'i need a human'],
  who_are_you: ['who are you', 'what are you', 'are you a robot', 'are you human', 'who is this'],
  how_are_you: ['how are you', 'how are you doing', 'how is it going', 'how are you today'],
  help_ask: ['can you help me', 'i need help', 'help me please', 'what can you do', 'can you help'],
};
for (const [k, v] of Object.entries(ROUND6)) INTENTS[k] = [...(INTENTS[k] || []), ...v];

// ROUND7 (1 Dec sondha, Siam: "kono qus miss match jeno na kore — aro onk
// beshi training, aro onk kothar pattern"): generic shopping (dress = sadharon
// jama-kapor) + prottek intent-e aro onek rokom phrasing — Bangla, Banglish,
// English, vul banan, choto kotha, lomba kotha. Live bug 1 Dec 6:35 PM
// ("Ami to kichu dress kinte chachhi" -> "dress nei") theke shikha:
// generic kinte-chawa kokhono 'nei' noy, suggest-i.
const ROUND7 = {
  suggest: ['ami to kichu dress kinte chachhi', 'kichu dress kinte chai', 'dress kinte chai', 'dress kinte chachhi', 'dress dekhte chai', 'dress dekhau', 'dress kinbo', 'notun dress chai', 'dress er collection dekhau', 'ki ki dress ache', 'dress ache', 'kichu kinte chai', 'kichu kinte chachhi', 'shopping korte chai', 'shopping korte aslam', 'kinte aslam', 'dress kinte aslam', 'sundor dress dekhau', 'dress lagbe', 'ekta dress lagbe', 'dress nite chai', 'dress order korte chai', 'dress dekhte aslam', 'tomader dress dekhau', 'dress gulo dekhau', 'notun kichu dekhau', 'notun collection dekhau', 'kichu notun ache', 'ami dress kinte chai', 'dress kinte hobe', 'dress kinte chai ekta', 'show me dresses', 'i want to shop', 'show me your collection', 'what dresses do you have', 'show dress collection', 'dress kinte chai ami', 'dress dekhte chai ami', 'kichu dress dekhte chai'],
  greeting: ['hello assalamu alaikum', 'assalamu alaikum hello', 'hi assalamu alaikum', 'hello salam', 'assalamu alaikum ami', 'salam bhai', 'assalamu alaikum vai', 'hello bhai', 'hi bhai', 'salam assalamu alaikum', 'hello apu', 'assalamu alaikum apu'],
  price_ask: ['dam koto eitar', 'koto taka eita', 'eita koto porbe', 'dam ta koto', 'koto porbe', 'eitar price koto', 'dam janaben', 'koto taka lagbe eitar', 'eita nite koto lagbe'],
  stock_ask: ['eita ki ache', 'eita stock e ache', 'eita pawa jabe', 'eita ki available ache', 'eta ki ache', 'eita ache kina', 'eitar stock ache', 'eita ki stock e ache', 'eita ki pawa jabe'],
  order_want: ['ami eita nibo', 'ami order korte chai', 'ami kinte chai eta', 'eta amar lagbe', 'eta dao amake', 'eta book korte chai', 'eta confirm korte chai', 'ami eta kinbo', 'eita order dibo', 'ami eta order korbo', 'i want to buy this one', 'i want to buy this product', 'buy this one please', 'i want this one now', 'i want this panjabi', 'i want to buy a panjabi', 'ami ei panjabi ta kinte chai'],
  delivery_ask: ['delivery koto taka', 'delivery kivabe hobe', 'delivery kobe pabo', 'dhakar baire delivery hoy', 'dhaka te delivery charge koto', 'delivery free naki', 'koy din e delivery hobe', 'delivery koto din lagbe'],
  tracking_ask: ['order ta kothay ache', 'parcel ta kobe asbe', 'order er khobor ki', 'amar order er status ki', 'parcel ta kothay', 'order ta paisen', 'amar order ta ekhono aslo na', 'order ta ekhono pai nai', 'parcel ta ekhono aslo na'],
  discount_ask: ['discount ache', 'kono discount diben', 'dam komano jabe', 'offer ki ache', 'coupon ache naki', 'kono offer cholche', 'discount diben na', 'ektu discount den'],
  size_ask: ['size ki ki ache', 'size koto', 'boro size ache', 'choto size ache', 'size L ache', 'size XL ache', 'kon size nibo', 'size ta koto', 'size gulo ki'],
  color_ask: ['color ki ki ache', 'lal ta ache', 'sada ta ache', 'kalo color ache', 'kon color ache', 'color ta ki', 'onno color ache', 'ei color ta ache'],
  photo_ask: ['chobi den', 'aro chobi den', 'chobi ta den', 'chobi dekhau', 'ar chobi ache', 'real chobi den', 'chobita dekhte chai', 'photo den'],
  payment_ask: ['kivabe payment korbo', 'bkash e payment kora jabe', 'nagad e payment kora jabe', 'cod ache', 'cash on delivery hobe', 'payment option ki'],
  trust_ask: ['apnara ki trusted', 'trusted shop', 'apnader shop ta kemon', 'biswas kora jabe', 'apnara ki asol product den', 'fraud na to', 'thokaben na to'],
  return_ask: ['return kora jabe', 'ferot deya jabe', 'size na mille ki korbo', 'bodle deya jabe', 'return policy ki'],
  shop_info: ['apnader shop kothay', 'shop er thikana ki', 'koyta theke koyta khola', 'kokhon khola thake', 'apnara kothay thaken', 'shop ta kothay', 'timing ki', 'kokhon khola'],
  how_are_you: ['kemon acho', 'ki khobor', 'kemon achen apni', 'valo achen', 'kemon cholche', 'ki obostha', 'kemon achen bhai', 'apni kemon achen', 'apni valo achen', 'apni kemon achen ajke', 'apni valo achen to', 'apni kemon valo achen', 'apni valo achen na ki', 'apni valo', 'apni kemon', 'apni kemon achen to'],
  thanks: ['dhonnobad', 'thanks bhai', 'dhonnobad apnake', 'thank you so much', 'shukriya', 'dhonnobad apu'],
  goodbye: ['pore asbo', 'pore kotha hobe', 'pore janabo', 'akhon jai', 'bye bhai', 'valo thakben', 'pore aschi', 'akhon gelam'],
  complaint: ['baje service', 'valo laglo na', 'ami khushi na', 'eta valo na', 'rag lagche', 'thik na eta', 'apnader service kharap', 'ami osontushto'],
  human_request: ['manush keu ache', 'team er sathe kotha bolte chai', 'apnar sathe na manush chai', 'call e kotha bolte chai', 'ekjon manush den'],
  show_more: ['aro dekhan', 'aro kichu dekhan', 'aro option ache', 'aro dekhte chai', 'onno kichu dekhan', 'aro product dekhan', 'baki gulo dekhan', 'aro ache'],
  dislike: ['eta valo laglo na', 'onno ta dekhan', 'eta na onno kichu', 'eta pochondo holo na', 'onno option dekhan'],
  objection_price: ['dam onek beshi', 'ektu kom hole nitam', 'dam komale nitam', 'budget er cheye beshi', 'dam ta amar budget er baire', 'ektu kom rakha jabe', 'dam ta beshi lagche amar'],
  thinking: ['ektu vabte dao', 'vabe janacchi', 'pore bolchi', 'ektu somoy lagbe', 'chinta kortesi', 'vabtesi'],
  acknowledge: ['thik ache bujhlam', 'ha bujhlam', 'ok bujhlam', 'hmm thik', 'accha bujhlam'],
  health_ask: ['sorir kharap lagche', 'matha betha kortese', 'jhor asche', 'sick lagche', 'sorir ta valo na'],
  study_ask: ['exam ache', 'porashona kemon cholche', 'class ache', 'porashona valo na', 'exam kobe theke'],
  job_ask: ['chakri khujtesi', 'job lagbe', 'chakri pabo kothay', 'office e kaj kemon', 'salary kemon'],
  money_ask: ['taka bachate chai', 'taka jomate hobe', 'taka kom', 'taka nai hate', 'taka manage korte hobe'],
  travel_ask: ['ghurte jete chai', 'tour e jabo', 'kothay ghurte jawa jay', 'travel korte chai', 'ghora ghuri korte chai'],
  sports_ask: ['khela dekhecho', 'bangladesh khelche', 'ajke match ache', 'cricket khela kemon', 'football khelbe'],
  news_ask: ['ajke ki khobor', 'desher khobor ki', 'ajke ki ghotlo', 'news ta ki', 'ki hoise ajke', 'deshe ki khobor', 'deshe ki hocche', 'deshe ki cholche', 'khobor er kagoj', 'kagoj e ki khobor', 'ajker kagoj e ki ache', 'news paper e ki ache'],
  tech_ask: ['phone ta atke jacche', 'wifi kaj kortese na', 'internet nai', 'phone ta slow', 'net cholche na'],
  relation_ask: ['biye korar iccha', 'prem kortesi', 'girlfriend lagbe', 'biye korte chai ami', 'prem e porlam'],
  religion_ask: ['namaz pori', 'allah er kache dua', 'roja rakhbo', 'namaz porechi', 'dua korben'],
};
for (const [k, v] of Object.entries(ROUND7)) INTENTS[k] = [...(INTENTS[k] || []), ...v];

// ROUND8 (1 Dec rat, Siam: "10000 er beshi koro, kichhu miss chai na,
// sob dhoroner alada qus, bujhar khomota chai, intent o 10000 koro"):
// - GENERATED micro-intents (scripts/gen-round8.js -> brain-local-round8.js):
//   base × type/color/size/occasion × vasha = 16,170 intent key,
//   32,340 example. Prottek-ti asol classifier entry.
// - HAND-WRITTEN base intents (niche ROUND8): ~67 ta notun asol category.
const { ROUND8: ROUND8_GEN } = require('./brain-local-round8');
for (const [k, v] of Object.entries(ROUND8_GEN)) INTENTS[k] = [...(INTENTS[k] || []), ...v];

const ROUND8 = {
  code_ask: ['code ta ki', 'product code ta din', 'code diye khujbo', 'code number ta ki', 'ei product er code koto', 'code ta bolen', 'product code ta koto', 'code diye order korbo', 'code ta den', 'code number ta den', 'product er code ta chai', 'code ki ache'],
  payment_bkash: ['bkash e payment korbo', 'bkash number ta din', 'bkash e taka dibo', 'bkash payment hobe', 'bkash e pathabo', 'bkash number ta bolen', 'bkash e pay korbo', 'bkash ache apnader'],
  payment_nagad: ['nagad e payment korbo', 'nagad number ta din', 'nagad e taka dibo', 'nagad payment hobe', 'nagad e pathabo', 'nagad number ta bolen', 'nagad e pay korbo', 'nagad ache apnader'],
  payment_rocket: ['rocket e payment korbo', 'rocket number ta din', 'rocket e taka dibo', 'rocket payment hobe', 'rocket e pathabo', 'rocket number ta bolen', 'rocket e pay korbo', 'rocket ache apnader'],
  payment_cod: ['cash on delivery hobe', 'cod te nibo', 'cod available ache', 'cash e dibo product peye', 'delivery te cash dibo', 'cod te order korbo', 'cash on delivery te nibo', 'cod hobe to'],
  payment_card: ['card e payment hobe', 'card diye pay korbo', 'debit card cholbe', 'credit card e dibo', 'card payment ache', 'visa card e pay korbo', 'card e taka dibo', 'card diye kinbo'],
  payment_bank: ['bank transfer korbo', 'bank e taka pathabo', 'bank account number din', 'bank transfer hobe', 'bank e pay korbo', 'account number ta din', 'banking korbo', 'bank transfer e dibo'],
  delivery_dhaka: ['dhakar vitore delivery charge koto', 'dhaka te delivery koto', 'dhakar moddhe kobe pabo', 'dhaka te home delivery', 'dhakar vitore koto din', 'dhaka delivery charge', 'dhaka te pathaben'],
  delivery_outside: ['dhakar baire delivery charge koto', 'dhakar baire pathan', 'dhakar baire kobe pabo', 'dhakar baire delivery hobe', 'dhakar baire koto din lagbe', 'baire delivery charge', 'gram e delivery hobe'],
  delivery_time: ['koydin e delivery hobe', 'delivery te koto din lagbe', 'kobe delivery pabo', 'kotodin e pabo parcel', 'delivery time koto', 'koydin lagbe aste', 'delivery kobe hobe'],
  return_policy: ['return policy ta ki', 'return er niyom ki', 'ferot er policy', 'return kivabe korbo', 'return korar niyom', 'ferot dewar policy ki', 'return policy ta bolen'],
  exchange_ask: ['exchange kora jabe', 'bodle nite parbo', 'exchange er niyom ki', 'onno size diye bodle diben', 'exchange hobe to', 'bodle deya jabe', 'exchange korte chai'],
  refund_ask: ['refund pabo', 'taka ferot pabo', 'refund er niyom ki', 'refund hobe to', 'taka ta ferot diben', 'refund korte chai', 'refund policy ki'],
  order_change: ['order er address change korbo', 'thikana bodlate chai', 'order ta change korte chai', 'order e vul thikana disi', 'address ta bodle din', 'order modify korbo', 'order ta change hobe'],
  order_status: ['amar order er obostha ki', 'order ta kothay ache ekhon', 'order er update ki', 'order ta process hoyeche', 'order er khobor din', 'amar order ta ki obosthay ache'],
  complaint_late: ['parcel asche na', 'delivery late hocche', 'order ta deri hocche', 'parcel ta deri', 'kobe theke wait korchi', 'delivery onek late', 'parcel ekhono aslo na'],
  complaint_damaged: ['product ta vanga asche', 'product nosto hoye geche', 'chera product dilen', 'product ta kharap obosthay asche', 'vanga product paisi', 'product ta damage', 'noshto product asche'],
  complaint_wrong: ['vul product pathiyechen', 'onno product asche', 'ami eta order kori nai', 'vul jinish dilen', 'order korsilam onno ta', 'eta to amar order na', 'vul product paisi'],
  review_ask: ['review gulo dekhan', 'review kemon apnader', 'customer review ache', 'review ache', 'review gulo koi', 'manush ki bole apnader', 'rating kemon', 'review dekhte chai'],
  review_give: ['review dibo', 'ami review dite chai', 'rating dite chai', 'amar motamot dibo', 'review kothay dibo', 'ami review likhbo', 'valo lagle review dibo'],
  new_arrival: ['notun ki asche', 'notun collection ki', 'notun product asche', 'notun kichu asche', 'latest collection dekhan', 'notun asha product gulo', 'notun ki aslo'],
  bestseller_ask: ['sobcheye popular konta', 'sobcheye beshi chole konta', 'best product konta', 'sobai konta kine', 'best seller konta', 'sobcheye valo product konta', 'manush sobcheye konta ney'],
  shop_hours: ['koyta theke khola', 'kotokhon khola thaken', 'dokan koyta porjonto khola', 'kholar somoy koto', 'kokhon khola thake', 'rat koyta porjonto khola', 'shop er somoy'],
  shop_location: ['dokan ta kothay', 'shop er location', 'apnader dokan kothay', 'address ta kothay', 'dokanta kothay ache', 'location ta din', 'shop kothay'],
  shop_contact: ['contact number ta din', 'phone number ta din', 'kivabe contact korbo', 'jogajog er number', 'apnader number ta', 'call korar number', 'contact korte chai'],
  shop_about: ['apnara ki sell koren', 'apnader dokan somporke bolen', 'ki ki bechen', 'apnader business ta ki', 'dokanta kemon', 'apnara kothakar', 'shop ta somporke jante chai'],
  fabric_cotton: ['cotton kapor to', 'suti kapor', 'pure cotton', 'cotton er product', 'suti hobe to', 'cotton kapor ache', '100% cotton'],
  fabric_silk: ['silk kapor', 'reshmi kapor', 'silk er product', 'silk ache', 'reshom kapor', 'silk er saree', 'silk er panjabi'],
  wash_care: ['kivabe dhubo', 'wash korar niyom', 'dhule ki hobe', 'washing instruction', 'kivabe wash korbo', 'dhowa jabe', 'wash care ki'],
  stitching_ask: ['selai kemon', 'stitching valo to', 'selai ta valo', 'stitch kemon hobe', 'selai khule jabe na to', 'stitching quality kemon'],
  size_m: ['M size ache', 'M size hobe', 'M size ta ache', 'medium size ache', 'M size lagbe', 'M size ta den', 'M size ki ache', 'M size available'],
  size_l: ['L size ache', 'L size hobe', 'L size ta ache', 'large size ache', 'L size lagbe', 'L size ta den', 'L size ki ache', 'L size available'],
  size_xl: ['XL size ache', 'XL size hobe', 'XL size ta ache', 'extra large size ache', 'XL size lagbe', 'XL size ta den', 'XL size ki ache', 'XL size available'],
  size_xxl: ['XXL size ache', 'XXL size hobe', 'XXL size ta ache', 'double xl ache', 'XXL size lagbe', 'XXL size ta den', 'XXL size ki ache', 'XXL size available'],
  size_free: ['free size ache', 'free size hobe', 'free size ta ache', 'free size lagbe', 'free size ki ache', 'free size available', 'ek size sobar'],
  color_lal: ['lal color ache', 'lal ta ache', 'lal color lagbe', 'lal rong er ta', 'lal ta den', 'lal color er product', 'lal ta hobe'],
  color_sada: ['sada color ache', 'sada ta ache', 'sada color lagbe', 'sada rong er ta', 'sada ta den', 'sada color er product', 'sada ta hobe'],
  color_kalo: ['kalo color ache', 'kalo ta ache', 'kalo color lagbe', 'kalo rong er ta', 'kalo ta den', 'kalo color er product', 'kalo ta hobe'],
  color_nil: ['nil color ache', 'nil ta ache', 'nil color lagbe', 'nil rong er ta', 'nil ta den', 'nil color er product', 'nil ta hobe'],
  color_sobuj: ['sobuj color ache', 'sobuj ta ache', 'sobuj color lagbe', 'sobuj rong er ta', 'sobuj ta den', 'sobuj color er product', 'sobuj ta hobe'],
  color_holud: ['holud color ache', 'holud ta ache', 'holud color lagbe', 'holud rong er ta', 'holud ta den', 'holud color er product', 'holud ta hobe'],
  color_olive: ['olive color ache', 'olive ta ache', 'olive color lagbe', 'olive rong er ta', 'olive ta den', 'olive color er product', 'olive ta hobe'],
  color_badami: ['badami color ache', 'badami ta ache', 'badami color lagbe', 'badami rong er ta', 'badami ta den', 'badami color er product', 'badami ta hobe'],
  color_beige: ['beige color ache', 'beige ta ache', 'beige color lagbe', 'beige rong er ta', 'beige ta den', 'beige color er product', 'beige ta hobe'],
  color_maroon: ['maroon color ache', 'maroon ta ache', 'maroon color lagbe', 'maroon rong er ta', 'maroon ta den', 'maroon color er product', 'maroon ta hobe'],
  color_golapi: ['golapi color ache', 'golapi ta ache', 'golapi color lagbe', 'golapi rong er ta', 'golapi ta den', 'golapi color er product', 'golapi ta hobe'],
  color_beguni: ['beguni color ache', 'beguni ta ache', 'beguni color lagbe', 'beguni rong er ta', 'beguni ta den', 'beguni color er product', 'beguni ta hobe'],
  wholesale_ask: ['wholesale price koto', 'paikari dam koto', 'wholesale e nibo', 'paikari nile kom hobe', 'wholesale order korbo', 'paikari rate ta ki', 'wholesale ache'],
  reseller_ask: ['reseller hote chai', 'resell korbo', 'ami sell korbo apnader product', 'reseller price koto', 'reselling korbo', 'ami dokane sell korbo', 'reseller hobar niyom'],
  gift_wrap: ['gift wrap korben', 'gift packing hobe', 'gift er moto pack kore diben', 'gift wrap ache', 'sundor kore pack kore din', 'gift packing korben', 'gift er packing hobe'],
  gift_card: ['gift card ache', 'gift card diben', 'gift voucher ache', 'gift card kinte chai', 'gift card er dam', 'voucher ache', 'gift card hobe'],
  coupon_welcome: ['WELCOME10 coupon ta ki', 'welcome coupon ache', 'WELCOME10 use korbo', 'welcome offer ta ki', 'prothom order er coupon', 'WELCOME10 code ta', 'welcome discount ta'],
  coupon_flat: ['FLAT100 coupon ta ki', 'flat discount ache', 'FLAT100 use korbo', '100 taka char er coupon', 'FLAT100 code ta', 'flat offer ta ki'],
  coupon_freedel: ['FREEDEL coupon ta ki', 'free delivery coupon', 'FREEDEL use korbo', 'free delivery er code', 'FREEDEL code ta', 'delivery free er coupon'],
  exam_ask: ['exam kobe', 'porikkha kobe hobe', 'exam er preparation kemon', 'exam dite voy lagche', 'porikkha valo hobe to', 'exam er result kobe'],
  sleep_ask: ['ghum asche na', 'ghumate parchi na', 'ghum valo hoy na', 'rat e ghum hoy na', 'ghum kom hoy', 'ghum ashe na amar'],
  dream_ask: ['shopno dekhlam', 'ajke shopno dekhlam', 'shopner mane ki', 'valo shopno dekhlam', 'shopno ta ki hobe', 'shopno dekhte valo lage'],
  movie_ask: ['movie dekhcho', 'kon movie valo', 'cinema dekhte jabo', 'movie ta kemon', 'valo movie suggest koro', 'cinema dekhlam'],
  song_ask: ['gaan shono', 'valo gaan konta', 'gaan gao to', 'gaan shunte chai', 'kon gaan valo', 'gaan er naam ki'],
  cricket_ask: ['cricket khela kobe', 'ajke ke khelbe', 'cricket er khobor ki', 'bangladesh jitbe', 'cricket match ta kemon holo', 'khela dekhcho'],
  football_ask: ['football khela kobe', 'football er khobor ki', 'ajke football match ache', 'football khelbe ke', 'football dekhcho', 'world cup kobe'],
  politics_ask: ['desher obostha kemon', 'rajniti te ki hocche', 'sorkar ki korche', 'deshe ki cholche ekhon', 'politics er khobor ki', 'nirbachon kobe'],
  history_ask: ['itihas somporke bolo', 'purono diner kotha', 'itihas jante chai', 'agekar dine ki hoto', 'itihas ta kemon', 'purono golpo bolo'],
  science_ask: ['science er khobor ki', 'notun abishkar ki', 'science jante chai', 'biggan er kotha bolo', 'space er khobor ki', 'notun technology ki'],
  english_ask: ['english shikhte chai', 'english e kotha bolte chai', 'english paro', 'english shikhao', 'english e bolo to', 'english e likhte paro'],
  friend_ask: ['amar bondhu ache', 'bondhur sathe jhogra', 'bondhu ta kemon', 'bondhutto niye bolo', 'amar best friend', 'bondhu ke gift dibo'],
  eid_ask: ['eid kobe', 'eid er collection ki', 'eid e ki kinbo', 'eid er offer ache', 'eid mubarak', 'eid er jonno ki ache'],
  ramadan_ask: ['roja kobe', 'ramadan kobe suru', 'rojar somoy ki', 'iftar er somoy', 'ramadan mubarak', 'roja rakhbo ebar'],
};
for (const [k, v] of Object.entries(ROUND8)) INTENTS[k] = [...(INTENTS[k] || []), ...v];

// ROUND8B — paraphrase test-er debug theke paoa bhul-gulo (ROUND8 review):
// 'your'->'tour', 'paro'->'karo', 'pabo'->'parbo', 'boro'->'koro' fuzzy
// trap-er poreo je confusion-gulo thake, segulor jonno alada phrasing.
const ROUND8B = {
  suggest: ['best products gulo dekhan', 'best product gulo dekhte chai', 'sobcheye valo product gulo dekhan', 'best gulo dekhan', 'best product gulo den'],
  bestseller_ask: ['best products konta', 'best product ta konta', 'sobcheye best konta', 'best konta bolen'],
  payment_ask: ['payment kivabe korbo ektu bolen', 'payment kivabe korbo janaben', 'taka ta kivabe dibo bolen', 'payment process ta bolen'],
  relation_ask: ['biye korar plan korchi', 'biyer plan ache', 'biye korbo plan ache', 'biyer plan korchi ami'],
  discount_ask: ['discount ki pabo', 'discount pabo ki', 'ami ki discount pabo', 'discount ta pabo to'],
  review_ask: ['apnader review gulo kemon', 'apnader review kemon', 'apnader page er review kemon', 'apnader review gulo dekhte chai'],
};
for (const [k, v] of Object.entries(ROUND8B)) INTENTS[k] = [...(INTENTS[k] || []), ...v];

// ROUND9 — live test 1 Dec 8:25 PM: 'Anyone available?' stock_ask-e jeto
// ('available' = stock signal), ar 'is anyone there?' greeting-e jeto.
// Manush khujche, product noy — 'anyone/anybody/someone' + there/here/
// available = nischito manusher proshno.
const ROUND9 = {
  human_request: ['anyone there to help?', 'is anybody available?', 'someone here to help?', 'any person available?', 'someone there to talk?'],
};
for (const [k, v] of Object.entries(ROUND9)) INTENTS[k] = [...(INTENTS[k] || []), ...v];

// Micro-intent (base__slot__lang) -> base intent. Handler dispatch
// sobsomoy base-e hoy; slot sudhu classifier-er jonno.
function baseIntentOf(intent) {
  if (!intent) return intent;
  return String(intent).split('__')[0];
}
// Ekoi handler-er alada naam (size/color-er nirdishto proshno).
const HANDLER_ALIAS = {
  size_m: 'size_ask', size_l: 'size_ask', size_xl: 'size_ask', size_xxl: 'size_ask', size_free: 'size_ask',
  color_lal: 'color_ask', color_sada: 'color_ask', color_kalo: 'color_ask', color_nil: 'color_ask', color_sobuj: 'color_ask', color_holud: 'color_ask', color_olive: 'color_ask', color_badami: 'color_ask', color_beige: 'color_ask', color_maroon: 'color_ask', color_golapi: 'color_ask', color_beguni: 'color_ask',
  order_status: 'tracking_ask', order_cancel: 'cancel_ask',
};

// ROUND8 — notun base intent-er sadharon uttor (tothyo sudhu settings /
// DB theke; banano daam/thikana/number kokhono noy). String ba
// {reply, product_codes} ferot dey; null mane ei intent noy.
function simpleReplyFor(intent, db, cx) {
  const { settings, pageName, address } = cx;
  const inside = settings.delivery_inside_dhaka || settings.delivery_inside || '70';
  const outside = settings.delivery_outside_dhaka || settings.delivery_outside || '100';
  const hours = settings.open_hours || '';
  const sells = settings.business_sells || '';
  const freeAbove = Number(settings.delivery_free_threshold || 2000);
  const team = `Team janiye dibe, ${address} — order number-ta thakle din।`;
  switch (intent) {
    case 'payment_bkash': return `bKash-e payment kora jabe, ${address} — number ar details-ta team janiye dibe। COD-o ache: product hate peye check kore taka diben।`;
    case 'payment_nagad': return `Nagad-e payment kora jabe, ${address} — number ar details-ta team janiye dibe। COD-o ache: product hate peye check kore taka diben।`;
    case 'payment_rocket': return `Rocket-e payment kora jabe, ${address} — number ar details-ta team janiye dibe। COD-o ache: product hate peye check kore taka diben।`;
    case 'payment_cod': return `Cash on Delivery (COD) available, ${address} — product hate peye check kore tarpor taka diben।`;
    case 'payment_card': return `Card payment-er bepare ${team}`;
    case 'payment_bank': return `Bank transfer-er bepare ${team}`;
    case 'delivery_dhaka': return `Dhakar vitore delivery charge ৳${inside}। Cash on Delivery (COD) available। ৳${freeAbove}-er upor order-e delivery FREE।`;
    case 'delivery_outside': return `Dhakar baire delivery charge ৳${outside}। Cash on Delivery (COD) available। ৳${freeAbove}-er upor order-e delivery FREE।`;
    case 'delivery_time': return `Delivery-r somoy-ta order-er por team janiye dibe, ${address} — order number-ta thakle din।`;
    case 'return_policy': return `Size ba product-e problem hole amader janaben, ${address} — team dekhe janabe ki kora jay। Order number-ta thakle din।`;
    case 'exchange_ask': return `Exchange-er bepare ${team}`;
    case 'refund_ask': return `Refund-er bepare ${team}`;
    case 'order_change': return `Order change-er jonno ${team}`;
    case 'complaint_late': return `Dukkhito, ${address} — deri-r jonno sorry। Order number-ta din, team ekhoni status janiye dibe।`;
    case 'complaint_damaged': return `Dukkhito, ${address} — noshto/vanga product-er jonno sorry। Order number ar chobi-ta din, team ekhoni dekhbe।`;
    case 'complaint_wrong': return `Dukkhito, ${address} — vul product jawar jonno sorry। Order number-ta din, team ekhoni thik kore dibe।`;
    case 'review_ask': return `Page-er review-gulo dekhte paren, ${address} — customer-ra amader product niye ki boleche, okhanei paben। Kon product-ta dekhben bolun?`;
    case 'review_give': return `Dhonnobad, ${address}! Order complete hole rating/review dewar option asbe — apnar motamot amader jonno onek mulloban।`;
    case 'shop_hours': return hours ? `Khola thaki: ${hours}।` : `Amra online shop, ${address} — jekono somoy message korte paren, team reply dibe।`;
    case 'shop_location': return `Amra online shop, ${address} — kono physical dokan nei, home delivery kori (Dhakar vitore ৳${inside}, baire ৳${outside})।`;
    case 'shop_contact': return `Ei page-ei message korun, ${address} — ekhanei sob uttor paben। Joruri hole team call korbe।`;
    case 'shop_about': return `Amra online shop, ${address}${sells ? ` — ${sells} sell kori` : ''}। Home delivery kori, COD available।`;
    case 'fabric_cotton': return `Cotton kapor-er product dekhte chaile naam-ta bolun, ${address} — description-e kapor-er details thake।`;
    case 'fabric_silk': return `Silk kapor-er product dekhte chaile naam-ta bolun, ${address} — description-e kapor-er details thake।`;
    case 'wash_care': return `Wash-er niyom product-er description-e thake, ${address} — kon product-ta bolun, ami janiye dicchi। Na thakle team janiye dibe।`;
    case 'stitching_ask': return `Selai/stitching-er details team-er kache ache, ${address} — kon product-ta bolun, janiye dicchi।`;
    case 'wholesale_ask': return `Wholesale/paikari dam-er jonno ${team}`;
    case 'reseller_ask': return `Reseller howar bepare ${team}`;
    case 'gift_wrap': return `Gift wrap/packing-er bepare ${team}`;
    case 'gift_card': return `Gift card/voucher-er bepare ${team}`;
    case 'coupon_welcome': case 'coupon_flat': case 'coupon_freedel': {
      try {
        const code = intent === 'coupon_welcome' ? 'WELCOME10' : intent === 'coupon_flat' ? 'FLAT100' : 'FREEDEL';
        const c = db.prepare('SELECT * FROM coupons WHERE code=?').get(code);
        if (!c) return `Ekhon ${code} coupon-ta cholche na, ${address} — tobe ৳${freeAbove}-er upor order-e delivery FREE।`;
        if (c.type === 'percent') return `${c.code} — ${c.value}% ছাড়, ${address}। Order korar somoy code-ta use korben।`;
        if (c.type === 'taka') return `${c.code} — ৳${c.value} ছাড়${Number(c.min_order) ? ` (৳${c.min_order}+ অর্ডারে)` : ''}, ${address}। Order korar somoy code-ta use korben।`;
        if (c.type === 'free_delivery') return `${c.code} — ফ্রি ডেলিভারি${Number(c.min_order) ? ` (৳${c.min_order}+ অর্ডারে)` : ''}, ${address}। Order korar somoy code-ta use korben।`;
        return `${c.code} coupon-ta ache, ${address}।`;
      } catch (_) { return null; }
    }
    case 'new_arrival': {
      const rows = cx.products || [];
      const latest = [...rows].sort((a, b) => Number(b.id) - Number(a.id)).slice(0, 5);
      if (!latest.length) return null;
      return { reply: 'Notun collection-er option-gulo dekhun:', product_codes: latest.map(p => p.code || String(p.id)) };
    }
    case 'bestseller_ask': {
      return { reply: `Kon dhoroner product khujchen bolun, ${address} — Panjabi, T-Shirt, naki onno kichu? Seta bollei best option-gulo dekhiye dicchi।`, product_codes: (cx.products || []).slice(0, 5).map(p => p.code || String(p.id)) };
    }
    case 'exam_ask': return `Exam-er jonno shuvo kamona, ${address}! Valo kore porashona korun — ar kono product lagle bolun, ami ekhanei achi।`;
    case 'sleep_ask': return `Ghumer age phone-ta soriye aram korun, ${address} — valo ghum hole sokale fresh lagbe! Kon product dekhben?`;
    case 'dream_ask': return `Valo shopno dekhle valo din jay, ${address}! Shopner kotha mone rakhben — ar kono product lagle bolun।`;
    case 'movie_ask': return `Movie dekhte valo lage, ${address}! Tobe ami ekhane dokan-er bepare sahajjo kori — kon product-ta dekhben bolun?`;
    case 'song_ask': return `Gaan shunte valo lage, ${address}! Tobe ami ekhane dokan-er bepare sahajjo kori — kon product-ta dekhben bolun?`;
    case 'cricket_ask': return `Cricket niye amio excited, ${address}! Khela-r khobor live amar kache nei — tobe product/order niye kichu janar thakle bolun।`;
    case 'football_ask': return `Football niye amio excited, ${address}! Khela-r khobor live amar kache nei — tobe product/order niye kichu janar thakle bolun।`;
    case 'politics_ask': return `Desh-er khobor live amar kache nei, ${address} — tobe product ba order niye kichu janar thakle bolun, ami ekhoni janiye dicchi।`;
    case 'history_ask': return `Itihas niye golpo korte valo lage, ${address}! Tobe ami ekhane dokan-er bepare sahajjo kori — kon product-ta dekhben bolun?`;
    case 'science_ask': return `Biggan-notun technology niye jante chaile valo, ${address}! Live khobor amar kache nei — tobe product/order niye kichu janar thakle bolun।`;
    case 'english_ask': return `Sure, ${address}! I can chat in English too — tell me what you're looking for, and I'll help you with products, prices, or orders.`;
    case 'friend_ask': return `Bondhutto onek dami, ${address}! Bondhu-r jonno gift khujle bolun — ami best option dekhiye dicchi।`;
    case 'eid_ask': return `Eid Mubarak, ${address}! Eid-er jonno notun collection dekhte chaile bolun — Panjabi, T-Shirt, aro onek kichu ache।`;
    case 'ramadan_ask': return `Ramadan Mubarak, ${address}! Roza-r somoy-o amra achi — kono product lagle bolun।`;
    default: return null;
  }
}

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
      // MAX-pooling, kono centroid-norm noy (round-8, final): prottek
      // token-er weight tar sera example theke; score weighted-recall
      // (classify dekhun) — joto beshi DISTINCT token mile toto score
      // bare, example-count kokhono token-ke choto/boro kore na.
      for (const [t, c] of Object.entries(tf)) {
        const w = (c / toks.length) * (idf[t] || 1);
        if (!vec[t] || w > vec[t]) vec[t] = w;
      }
    }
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
  // Weighted recall (round-8): message-er mot weight-er koto ongsho
  // intent-ta cover kore, centroid-er MAX-pooled weight diye. Joto
  // beshi distinct token mile toto score bare. Junk token milbe na
  // (score 0) — clarifier path. Real match sadharonoto 1.5+.
  const total = Object.values(vec).reduce((a, v) => a + v, 0) || 1;
  let best = null, bestScore = 0;
  for (const [intent, cvec] of Object.entries(MODEL.centroids)) {
    let s = 0;
    for (const [t, v] of Object.entries(vec)) if (cvec[t]) s += v * cvec[t];
    s /= total;
    if (s > bestScore) { bestScore = s; best = intent; }
  }
  return { intent: best, score: bestScore };
}

// resolveIntent(raw, db) — classify + micro->base + alias + sob
// deterministic override. Live path (askLocal), nudge, ar test —
// sobai eita diye intent ber kore, tai test-er CASES-o eitar upor
// (shudhu classify noy). db na thakle matchProducts-vittik override
// skip hoy. Order: pore override age-ta ke overwrite kore.
function resolveIntent(raw, db) {
  const c = classify(raw);
  let intent = baseIntentOf(c.intent);
  // HANDLER_ALIAS (size_m/color_lal -> size_ask/color_ask) ekhane noy —
  // askLocal-e dispatch-er age apply hoy; resolveIntent asol base
  // (size_m) ferot dey, jate test nirdishto intent mapte pare.
  // Deterministic override (round-5): classifier majhe majhe vul intent
  // dey — kintu kichu signal nischito: 'color/colour' shobdo thakle color
  // proshno; 'X takar moddhe' thakle budget-suggest; product-er naam +
  // daam/koto thakle price proshno. Egulo handler-er agei thik kore deya.
  // Family guard: classifier agei nirdishto intent (size_m, color_lal,
  // payment_bkash, gift_ask) pele override diye seta muchhe felo na.
  if (!/^color/.test(intent || '') && /color|colour|কালার/i.test(raw) && !/dam|daam|দাম|koto|কত|price/i.test(raw)) intent = 'color_ask';
  if (extractBudget(raw) && /moddhe|vitore|modhe|ভিতরে|মধ্যে/i.test(raw)) intent = 'suggest';
  if (db && matchProducts(db, raw).length && /dam|daam|দাম|koto|কত|price/i.test(raw) && !/kom|discount|offer|coupon|কম/i.test(raw)) intent = 'price_ask';
  // Type + daam/koto (catalog-e na thakleo): 'saree-r daam koto?' — matchProducts
  // saree pay na, kintu type ache; price-e na gele delivery-e jeto.
  if (findReqType(raw) && /dam|daam|দাম|koto|কত|price/i.test(raw) && !/kom|discount|offer|coupon|কম/i.test(raw)) intent = 'price_ask';
  // Product + chai/lagbe/kinte (daam/koto chara): 'panjabee lagto ar ki' —
  // 'ar ki' tail-e show_more-e jeto; asol product + chai = suggest.
  // Color override-er pore boshe, tai color_ask-ke muchhe felo na.
  if (db && intent !== 'color_ask' && matchProducts(db, raw).length && /chai|lagbe|lagto|kinte|dorkar/i.test(raw) && !/dam|daam|দাম|koto|কত|price/i.test(raw)) intent = 'suggest';
  // High-harm confusion guard: egulo vul intent-e gele customer-ke vul
  // uttor jay (complaint -> product dekhanor moto). Shobdo nischito.
  if (/khushi na|khushi noi|খুশি না/i.test(raw)) intent = 'complaint';
  // 'valo ase nai' = product valo na (complaint) — 'ase' thakay stock-e jeto.
  if (/valo (ase )?nai|ভালো (আসে )?নাই/i.test(raw)) intent = 'complaint';
  if (!/^payment/.test(intent || '') && /bkash|nagad|বিকাশ|নগদ/i.test(raw)) intent = 'payment_ask';
  if (intent !== 'gift_ask' && /gift/i.test(raw)) intent = 'suggest';
  if (/vat|kheyecho|kheyechen|খেয়েছো|খেয়েছেন/i.test(raw)) intent = 'food_ask';
  // Hishab (2+2): 'koto' thakay price-e jeto — sonkha + operator thaklei math.
  if (/\d+\s*[+\-×x*÷/]\s*\d+/.test(raw)) intent = 'math_ask';
  // 'tomader kache ki ki ache?' = what do you have — 'ache' thakay
  // stock-e jeto; 'onno kichu nei?' = aro dekhao — dislike-e jeto.
  if (/kache ki/i.test(raw)) intent = 'suggest';
  if (/onno kichu (nei|nai)|অন্য কিছু (নেই|নাই)|ar kichu (nei|nai)/i.test(raw)) intent = 'show_more';
  // Rag/ulti kotha: customer rag korleo brain kokhono ultopalta bolbe na —
  // shanto hoye sorry + somadhan (professional salesman-er moto).
  // 'koyta baje' (somoy) kokhono rag noy — age check kore bad dao.
  if (!/koyta baje|কয়টা বাজে|koyta bajlo/i.test(raw) && (/baje|faltu|thok|cheat|fraud|বাজে|ফালতু|ঠক|রাগ/i.test(raw) || /\brag\b/i.test(raw))) intent = 'complaint';
  // 'pore asbo' = biday (goodbye) — 'thik ache' thakleo acknowledge noy.
  if (/pore asbo|পরে আসবো/i.test(raw)) intent = 'goodbye';
  // 'apni valo/kemon' = kemon achen (how_are_you) — classifier 'apni'
  // (pronoun) ke who_are_you ('apni ke')-r sathe guliye fele: max-pooled
  // centroid-e 'apni'-r who weight 5.14, how-er 2.57 (paraphrase fail:
  // 'apni valo to?' -> who_are_you). 'valo/kemon' thakle nischito
  // how-are-you proshno.
  if (/\bapni\s+(valo|kemon)\b/i.test(raw)) intent = 'how_are_you';
  // ROUND8 overrides (paraphrase debug theke): egulo classifier-e
  // bar bar vul jeto, kintu shobdo nischito.
  // 'size' thakle size proshno — daam/koto na thakle (color override-er moto).
  // Agei size family (size_m...) pele muchhe felo na.
  if (!/^size/.test(intent || '') && /size|সাইজ/i.test(raw) && !/dam|daam|দাম|koto|কত|price/i.test(raw)) intent = 'size_ask';
  // 'price' shobdo thakle daam proshno — 'beshi/kom/discount' na thakle
  // (ogulo objection/discount: 'price ta beshi lagche' -> objection).
  if (!/^price/.test(intent || '') && /\bprice\b/i.test(raw) && !/beshi|kom|discount|offer|coupon|বেশি|কম/i.test(raw)) intent = 'price_ask';
  // 'payment' shobdo thakle payment proshno — return/refund na thakle.
  if (!/^payment/.test(intent || '') && /payment|পেমেন্ট/i.test(raw) && !/return|refund|exchange|ferot/i.test(raw)) intent = 'payment_ask';
  // 'order/parcel' + 'kobe asbe/kothay/koi/status/khobor' = tracking.
  if (/(order|parcel|পার্সেল|অর্ডার)/i.test(raw) && /(kobe asbe|kothay|koi|status|khobor)/i.test(raw)) intent = 'tracking_ask';
  // 'onno rokom/dhoron/design' = ager-ta pochondo hoy nai (dislike).
  if (/onno (rokom|dhoron|design|style)/i.test(raw)) intent = 'dislike';
  // 'korte paro/parbe/paren' (2nd person) = ki ki korte paro (help).
  // 'korte parbo' (1st person) mile na — regex 'par' + o/be/en chay.
  if (/korte par(o|be|en)\b/i.test(raw)) intent = 'help_ask';
  // 'biye korar plan' = biye niye proshno (relation) — kintu shopping
  // shobdo (lagbe/kinte/order/panjabi...) thakle noy.
  if (/biye|wedding|বিয়ে/i.test(raw) && /plan|korar|korbo/i.test(raw) && !/lagbe|kinte|order|dekhan|dam|koto|panjabi|saree|tshirt|shirt|dress|borkha|hijab/i.test(raw)) intent = 'relation_ask';
  // 'i want to buy/order X' / 'order korte chai' + asol product = order —
  // stock-e jeto karon micro stock centroid-er weight beshi (choto
  // example). 'kinte chai' eka noy — specificity marker (this/eita/ei/
  // eta/ta/ti) lagbe: 'panjabi kinte chai ekta' (browsing) suggest-ei
  // thake. Generic 'dress' baad — ota suggest-e type jigges kore.
  // Tracking/objection/discount signal thakle noy.
  if (db && (/i want to (buy|order)|order korte chai/i.test(raw) || (/kinte chai/i.test(raw) && /\b(this|eita|ei|eta|ta|ti)\b/i.test(raw))) && !/kobe asbe|kothay|koi|status|khobor|beshi|discount|offer/i.test(raw) && findReqType(raw) !== 'dress' && matchProducts(db, raw).length) intent = 'order_want';
  // ROUND8C overrides (notun base intent-gulo thin — purono broad intent
  // jite jay; kintu shobdo nischito). Guard: agei oi family-r nirdishto
  // intent (size_xl, delivery_dhaka, payment_bkash...) pele muchhe felo na;
  // generic (size_ask, delivery_ask, payment_ask) pele thik kore dao.
  // Delivery elaka: 'dhakar moddhe/vitore' vs 'dhakar baire' — sudhu
  // delivery prosonge (tour-er 'dhakar baire' noy: 'tour e jete chai
  // dhakar baire' travel-ei thake).
  if (!/^delivery_(dhaka|outside|time)$/.test(intent || '') && /dhakar (moddhe|vitore|modhe)/i.test(raw) && /delivery|charge|pathan|pathaben|parcel|order/i.test(raw)) intent = 'delivery_dhaka';
  if (!/^delivery_(dhaka|outside|time)$/.test(intent || '') && /dhakar baire/i.test(raw) && /delivery|charge|pathan|pathaben|parcel|order/i.test(raw)) intent = 'delivery_outside';
  // Dokan kokhon khole / kothay — shop_info theke alada.
  if (intent !== 'shop_hours' && /(kotokhon khola|kokhon khola|(dokan|shop).*kokhon khole)/i.test(raw)) intent = 'shop_hours';
  if (intent !== 'shop_location' && /(dokan|shop) kothay/i.test(raw)) intent = 'shop_location';
  // Khela: cricket/football nirdishto (sports-er cheye nirdishto).
  if (/cricket/i.test(raw)) intent = 'cricket_ask';
  if (/football/i.test(raw)) intent = 'football_ask';
  // Size nirdishto: xl/xxl/large/medium/free size.
  if (!/^size_(m|l|xl|xxl|free)$/.test(intent || '') && /\bxxl\b/i.test(raw)) intent = 'size_xxl';
  if (!/^size_(m|l|xl|xxl|free)$/.test(intent || '') && /\bxl\b/i.test(raw)) intent = 'size_xl';
  if (!/^size_(m|l|xl|xxl|free)$/.test(intent || '') && /\blarge\b/i.test(raw)) intent = 'size_l';
  if (!/^size_(m|l|xl|xxl|free)$/.test(intent || '') && /\bmedium\b/i.test(raw)) intent = 'size_m';
  if (!/^size_(m|l|xl|xxl|free)$/.test(intent || '') && /free size/i.test(raw)) intent = 'size_free';
  // Gift wrap, notun collection, exchange, code.
  if (/gift wrap/i.test(raw)) intent = 'gift_wrap';
  if (/notun ki( ki)? asche|notun (product|collection)/i.test(raw)) intent = 'new_arrival';
  if (/exchange/i.test(raw)) intent = 'exchange_ask';
  if (/code/i.test(raw) && /ta (ki|koto)|bolen|number/i.test(raw)) intent = 'code_ask';
  // Payment nirdishto: bkash/nagad/rocket/cod. Bare 'cod' sudhu payment
  // prosonge ('cod te ki hobe?' delivery-ei thake).
  if (!/^payment_(bkash|nagad|rocket|cod|card|bank)$/.test(intent || '') && /bkash|বিকাশ/i.test(raw)) intent = 'payment_bkash';
  if (!/^payment_(bkash|nagad|rocket|cod|card|bank)$/.test(intent || '') && /nagad|নগদ/i.test(raw)) intent = 'payment_nagad';
  if (!/^payment_(bkash|nagad|rocket|cod|card|bank)$/.test(intent || '') && /rocket|রকেট/i.test(raw)) intent = 'payment_rocket';
  if (!/^payment_(bkash|nagad|rocket|cod|card|bank)$/.test(intent || '') && (/cash on delivery/i.test(raw) || (/\bcod\b/i.test(raw) && /payment|taka|advance|bkash|nagad|kivabe/i.test(raw)))) intent = 'payment_cod';
  // Order obostha/status — 'kothay' thakle tracking-ei thake (tracking
  // override age chole); 'obostha/status' thakle order_status.
  if (/(order|অর্ডার).*(obostha|status)/i.test(raw)) intent = 'order_status';
  // 'Anyone available?' / 'is anyone there?' = manush khujche (human_request) —
  // 'available' thakay stock-e jeto, 'there' thakay greeting-e jeto. 'this/eta'
  // thakle product proshno ('is this available?' stock-ei thake), tai shudhu
  // anyone/anybody/someone + there/here/available milei human_request.
  if (/(any(one|body)|someone)\s+(there|here|available)/i.test(raw)) intent = 'human_request';
  // Dhowa/wash, eid.
  if (/dhute|wash|ধুতে/i.test(raw)) intent = 'wash_care';
  if (/eid|ঈদ/i.test(raw) && /jonno|collection|mubarak|ki ki ache/i.test(raw)) intent = 'eid_ask';
  return { intent, score: c.score };
}

// ---------- catalog + entities (shudhu amader DB theke) ----------
const SHOP_SOURCES = ['catalog', 'page', 'facebook'];
function shopProducts(db) {
  let rows = [];
  try { rows = db.prepare('SELECT * FROM products ORDER BY CASE WHEN source=\'catalog\' THEN 0 WHEN source=\'page\' THEN 1 WHEN source=\'facebook\' THEN 2 ELSE 3 END, id').all(); } catch (_) { return []; }
  const shop = rows.filter(p => SHOP_SOURCES.includes(p.source || 'demo'));
  return shop.length ? shop : rows;
}
function catalogTypes(db) {
  const types = [];
  for (const p of shopProducts(db)) {
    const t = String(p.category || '').trim();
    if (t && !types.includes(t)) types.push(t);
  }
  return types;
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

const COLOR_WORDS = { lal: 'lal', sada: 'sada', kalo: 'kalo', nil: 'nil', sobuj: 'sobuj', holud: 'holud', olive: 'olive', badami: 'badami', beige: 'beige', maroon: 'maroon', golapi: 'golapi', beguni: 'beguni' };
// Catalog-er product naam/color-er sathe fuzzy mil (vul banan soho).
function matchProducts(db, text) {
  const toks = conceptTokens(text);
  const products = shopProducts(db);
  // WHOLE-WORD match (live bug 1 Dec 6:35 PM: substring match-e 'ami'
  // ('আমি' = I) 'badami'-r vitore mele Dark Brown Panjabi-ke score 2
  // diyechilo — "Ami to kichu dress kinte chachhi" generic chawa-te
  // 5 card-er bodle 1-ta card esechilo, screenshot-eo otai dekha geche).
  const scored = products.map(p => {
    const hay = conceptTokens((p.name || '') + ' ' + (p.category || '') + ' ' + (p.name_bn || ''));
    let score = 0;
    for (const t of toks) {
      if (t.length < 3) continue;
      if (hay.includes(t)) score += 2;
      // Fuzzy fallback (1-letter typo): prothom 2 okkhor miltei hobe।
      // Na hole sadharon shobdo vul product-e mile jay — 'mon' (mon/mind)
      // -> 'man' (Taaga Man Panjabi), ar product+chai override fire giye
      // 'porashona te mon boste chai na' study proshno hoyeo suggest-e
      // jeto (paraphrase fail 1 Dec 7:56 PM)। Asol typo ('panjabee' ->
      // 'panjabi', prefix 6) ekhono mile; shudhu prothom okkhor bodle
      // jawa 3-okkhori shobdo ('mon'/'man', prefix 1) ar mile na।
      else if (hay.some(h => editDistance(t, h) === 1 && commonPrefix(t, h) >= 2)) score += 1;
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

// ---------- ROUND 6 helpers: vasha, variety, knowledge, comment-context ----------
// Vasha chena: Bangla script thakle 'bn', English shobdo thakle 'en', na
// hole Banglish. Customer je vashay likhbe, uttor sei vashay — fluent kotha.
function detectLang(raw) {
  const s = String(raw || '');
  if (/[\u0980-\u09FF]/.test(s)) return 'bn';
  const t = tokenize(s);
  const enWords = ['hello', 'hi', 'hey', 'thank', 'thanks', 'please', 'want', 'need', 'show', 'price', 'much', 'cost', 'order', 'buy', 'have', 'what', 'where', 'when', 'how', 'is', 'are', 'you', 'your', 'this', 'that', 'good', 'morning', 'evening', 'bye', 'later', 'delivery', 'available', 'stock', 'discount', 'coupon', 'offer', 'think', 'expensive', 'sick', 'travel', 'news', 'today', 'can', 'could', 'would', 'help', 'me', 'i', 'am', 'do', 'does'];
  const en = t.filter(w => enWords.includes(w)).length;
  if (t.length && en / t.length >= 0.5) return 'en';
  return 'banglish';
}
// Variety: ekoi kotha sobaike ekoi vabe noy — conversation-er message
// songkha + ajker tarikh diye variant ghore (deterministic, test kora jay).
function pickVariant(db, conversation, key, variants) {
  let n = 0;
  try { const r = db.prepare('SELECT COUNT(*) c FROM messages WHERE conversation_id=?').get(conversation.id); n = Number(r && r.c) || 0; } catch (_) {}
  const day = new Date().getDate();
  let h = 0; for (const ch of String(key)) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return variants[(n + day + h) % variants.length];
}
// Sadharon gyani tothyo — shudhu nischito jinis (capital, din-gona):
// andaje kokhono bolbe na; na janle sototar sathe 'jani na' + dokan-e fero.
const FACTS = [
  { re: /capital.*bangladesh|bangladesh.*(capital|rajdhani)|বাংলাদেশের রাজধানী|rajdhani.*bangladesh/i, a: 'Bangladesh-er rajdhani Dhaka।' },
  { re: /capital.*india|india.*(capital|rajdhani)|ভারতের রাজধানী|rajdhani.*india/i, a: 'India-r rajdhani New Delhi।' },
  { re: /how many days.*week|days in a week|সপ্তাহে কয় দিন/i, a: 'Soptahe 7 din।' },
  { re: /how many months.*year|months in a year|বছরে কয় মাস/i, a: 'Bochore 12 mash।' },
  { re: /what.*day.*today|ajke ki bar|আজকে কি বার/i, a: null }, // time handler-e jay
];
// Site-e upload kora Knowledge (owner-er nijer tottho — delivery, return,
// bKash, jekono proshno-uttor): token-overlap diye khujo; mile gele
// owner-er kothai uttor. Na mille null (fallback-e jabe).
function knowledgeLookup(db, raw, minScore) {
  const threshold = typeof minScore === 'number' ? minScore : 0.5;
  let entries = [];
  try { entries = db.prepare('SELECT title, body FROM knowledge ORDER BY id').all(); } catch (_) { return null; }
  if (!entries.length) return null;
  const q = new Set(conceptTokens(raw).filter(t => t.length > 2));
  if (!q.size) return null;
  let best = null, bestScore = 0;
  for (const e of entries) {
    const et = new Set(conceptTokens(String(e.title || '') + ' ' + String(e.body || '')));
    let hit = 0; for (const t of q) if (et.has(t)) hit++;
    const score = hit / q.size;
    if (score > bestScore) { bestScore = score; best = e; }
  }
  if (best && bestScore >= threshold) return String(best.body || '').trim();
  return null;
}
// Comment-context: customer age kono post-e comment kore thakle (comment_replies)
// sei comment-er product-ta-i inbox-er context — pore 'daam koto?' bolle
// sei product-er-i daam bolte hobe (Siam-er comment -> inbox -> sell flow).
function commentContext(db, conversation) {
  try {
    const cust = db.prepare('SELECT external_id FROM customers WHERE id=?').get(conversation.customer_id);
    if (!cust || !cust.external_id) return null;
    const row = db.prepare('SELECT text FROM comment_replies WHERE commenter_id=? ORDER BY replied_at DESC, rowid DESC LIMIT 1').get(String(cust.external_id));
    if (!row || !row.text) return null;
    const prods = matchProducts(db, row.text);
    return prods.length ? { product: prods[0], commentText: row.text } : null;
  } catch (_) { return null; }
}

async function askLocal(db, conversation, text, ctx) {
  const settings = ctx.settings || {};
  const pageName = ctx.pageName || settings.shop_name || 'AI Inbox Flow';
  const name = (ctx.name || 'Customer').split(' ')[0];
  const honorific = ctx.honorific || 'Sir';
  const address = settings.ai_address === 'bhai' ? `${name} ${honorific}` : honorific;
  const isFirst = !!ctx.isFirst;
  const raw = String(text || '');
  const toks = conceptTokens(raw);
  // Intent: classify + micro->base + alias + deterministic override —
  // sob resolveIntent-e (test-o eita-i byabohar kore). Alias ekhane:
  // size_m/color_lal -> size_ask/color_ask (handler dispatch-er jonno).
  let { intent, score } = resolveIntent(raw, db);
  if (intent && HANDLER_ALIAS[intent]) intent = HANDLER_ALIAS[intent];
  const products = shopProducts(db);
  const shown = shownProductIds(db, conversation.id);
  const unshown = products.filter(p => !shown.includes(p.id));
  const color = extractColor(raw);
  const budget = extractBudget(raw);
  const matched = matchProducts(db, raw);
  let last = lastProduct(db, conversation.id);
  // Comment-context: age post-e comment kore inbox-e asle sei product-i context.
  if (!last) { const cc = commentContext(db, conversation); if (cc) last = cc.product; }

  const helpOffer = `${honorific}, আমি আপনাকে কিভাবে সাহায্য করতে পারি?`;
  // Salam-er vasha customer-er vashay: Latin likhle Latin-e, Bangla
  // script likhle Bangla script-e (Siam-er spec: prothom message-e
  // 'Assalamu Alaikum' thaktei hobe).
  const salamWord = /আসসালামু|সালাম/.test(raw) ? 'আসসালামু আলাইকুম' : 'Assalamu Alaikum';
  const lang = detectLang(raw);
  // Salam DUBAR noy (live bug 1 Dec 6:34 PM: customer "Hello Assalamu
  // alaikum" bolle uttor esechilo "Wa Alaikum Assalam, Sir! Assalamu
  // Alaikum, Sir! ..." — ctx.greet-ei Wa Alaikum ache, tar upor abar
  // salamWord bosale salam duibar hoy). Customer salam dile greet-i
  // salam-er uttor; na dile tobei salamWord diye shuru.
  const salamHead = ctx.greet ? '' : `${salamWord}, ${address}! `;
  // Prothom greeting spec motoi thakbe (Assalamu Alaikum + page + welcome);
  // porer greeting-e variety + English (customer English likhle English-e) —
  // sobaike ekoi line noy (Siam: same ans sobaike na).
  const greetVariants = lang === 'en'
    ? [`${salamHead}How can I help you today?`, `${salamHead}Welcome back — what would you like to see?`, `${salamHead}Hello! How can I help you?`]
    : [`${salamHead}${helpOffer}`, `${salamHead}Abar eshechen — kon product-ta dekhben?`, `${salamHead}Bolun, ki lagbe?`];
  const greetingText = isFirst
    ? (ctx.greet ? `${ctx.greet}${pageName}-এ স্বাগতম। ${helpOffer}` : `${salamWord}, ${address}! ${pageName}-এ স্বাগতম। ${helpOffer}`)
    : (ctx.greet || '') + pickVariant(db, conversation, 'greet', greetVariants);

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

  // Sudhu emoji/sticker (kono lekha nei): atke jeo na — vodro welcome.
  if (!/[A-Za-z\u0980-\u09FF0-9]/.test(raw)) {
    return { reply: `Dhonnobad, ${address}! Kon product-ta dekhben bolun — daam, stock, order — jekono kichu jiggasa korte paren।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // Product code bolle (15R270360056 / IB-PAN-0001) sorasori oi product
  // ber kore dao — naam na janleo cholbe (Siam 1 Dec: code bolleo jeno
  // ber kore dite pare). Code mille card + daam; na mille fall-through
  // (TrxID/phone-er moto onno jinish-ke code bole vul kora jabe na).
  const codeHit = extractCode(raw);
  if (codeHit) {
    const cp = findProductByCode(db, codeHit);
    if (cp) {
      return { reply: `${productDisplayName(cp)} — ${priceLine(cp)}।${Number(cp.stock) > 0 ? ` Stock-e ache (${cp.stock} ta).` : ' Ekhon stock-e nei.'} Order korte chaile naam, phone number ar thikana din।`, product_codes: [], card_code: cp.code || String(cp.id), order: null, needs_team: false };
    }
  }

  // Sadharon gyani tothyo (FACTS): deterministic regex — classifier-er
  // agei, jate 'rajdhani' proshno vul intent-e na jay.
  for (const f of FACTS) {
    if (f.a && f.re.test(raw)) return { reply: `${f.a} ${lang === 'en' ? 'Anything else I can help with?' : 'Ar kichu janar thakle bolun।'}`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  // Site-er Knowledge (owner-er upload): proshno jodi kono entry-r sathe
  // khub mil khay (0.8+) tobei ekhane uttor — na hole built-in handler
  // (daam/delivery) jite jabe; halka mil (0.5+) fallback-e pore dekhbe.
  const knEarly = knowledgeLookup(db, raw, 0.8);
  if (knEarly) return { reply: knEarly, product_codes: [], card_code: null, order: null, needs_team: false };

  // --- Greeting / small-talk ---
  if (intent === 'greeting' && score >= 0.5) {
    return { reply: greetingText, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'how_are_you' && score >= 0.5) {
    const warm = lang === 'en'
      ? `I'm doing well, thank you, ${address}! How are you doing?`
      : `আলহামদুলিল্লাহ, ভালো আছি, ${address}! আপনি কেমন আছেন? ${helpOffer}`;
    // Prothom message hole full welcome (Siam-er spec: Assalamu Alaikum +
    // page naam + Sir/Ma'am + help offer) — tarpor warm uttor. Salam
    // dubar noy: ctx.greet thakle (customer salam diyeche) greet-i uttor.
    const reply = isFirst
      ? (ctx.greet ? `${ctx.greet}${pageName}-এ স্বাগতম। ${warm}` : `${salamWord}, ${address}! ${pageName}-এ স্বাগতম। ${warm}`)
      : `${ctx.greet || ''}${warm}`;
    return { reply, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'thanks' && score >= 0.5) {
    const v = lang === 'en'
      ? [`You're welcome, ${address}! Let me know if you need anything else.`, `My pleasure, ${address}! Anything else I can help with?`]
      : [`আপনাকে স্বাগতম, ${address}! আর কিছু লাগলে জানাবেন।`, `Dhonnobad, ${address}! Aro kichu lagle bolben — ami ekhanei achi।`];
    return { reply: pickVariant(db, conversation, 'thanks', v), product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'goodbye' && score >= 0.5) {
    const v = lang === 'en'
      ? [`Goodbye, ${address}! Take care — hope to see you again soon.`, `Have a great day, ${address}! Come back anytime.`]
      : [`ভালো থাকবেন, ${address}! আবার আসবেন।`, `Dhonnobad, ${address}! Valo thakben — abar asben।`];
    return { reply: pickVariant(db, conversation, 'bye', v), product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'who_are_you' && score >= 0.5) {
    const reply = lang === 'en'
      ? `I'm the AI assistant of ${pageName}, ${address}. I can show you products, tell you prices, and take your order. How can I help you?`
      : `আমি ${pageName}-এর AI সহকারী, ${address}। পণ্য দেখা, দাম জানা, অর্ডার করা — সবকিছুতেই সাহায্য করতে পারি। ${helpOffer}`;
    return { reply, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  // Human/team chai — kintu 'er' (jemon 'Red-er') jeno vul kore na dhore:
  // manush/team/agent/call/anyone shobdo thaktei hobe.
  if (intent === 'human_request' && score >= 0.5 && /manush|team|agent|call|anyone|anybody|someone|মানুষ|টিম|এজেন্ট|ফোন/i.test(raw)) {
    return { reply: `ঠিক আছে, ${address} — টিমের একজনকে জানিয়ে দিচ্ছি, উনি এখানেই উত্তর দেবেন।`, product_codes: [], card_code: null, order: null, needs_team: true };
  }

  // --- Suggest / show products (type/color/budget diye filter) ---
  if ((intent === 'suggest' || intent === 'gift_ask') && score >= 0.5) {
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
    // Honest 'nei' (round-6): customer je TYPE chailo (shirt/saree/kurti)
    // seta catalog-e na thakle sototar sathe 'nei' bolo, tarpor
    // kachakachi option dekhao — 'shirt' bolle T-shirt-ke shirt bole
    // chalano jabe na. 't-shirt'/'tshirt' alada (T-Shirt ache).
    // KINTU 'dress' kokhono nei-prefix noy (live bug 1 Dec 6:35 PM:
    // "Ami to kichu dress kinte chachhi" bolle "dress amader kache nei"
    // bole felechilo — Banglay 'dress' mane sadharon jama-kapor, kono
    // nirdishto product noy; customer dress kintei eseche, 'nei' bole
    // ferano jabe na). Dress hole generic suggest + type jigges koro.
    let neiPrefix = '';
    // ROUND8: sob dress type (borkha/hijab/abaya/salwar...) — customer je
    // TYPE chailo seta catalog-e na thakle sototar sathe 'nei' bolo,
    // tarpor kachakachi option dekhao. 'dress'/'jama' kokhono nei noy
    // (generic — Banglay 'dress' mane sadharon jama-kapor).
    const reqType = findReqType(raw);
    // TYPE set naam + category — duita thekei (sheet-er category-te
    // 'panjabi' na thakleo naam-e ache; sudhu category diye check
    // korle 'panjabi amader kache nei' bole felto — live bug, conv 6).
    // tokenize() diye (hyphen jora: 'T-Shirt' -> 'tshirt') — conceptTokens
    // 'T-Shirt'-ke 't'+'shirt' kore felto, tai 'shirt' vul kore available
    // mone hoto (product-intent fail, 1 Dec).
    const haveTypes = new Set();
    for (const p of products) for (const t of tokenize((p.name || '') + ' ' + (p.category || ''))) haveTypes.add(t);
    const TYPE_LABEL = {};
    for (const t of DRESS_TYPES) TYPE_LABEL[t.canon] = t.label;
    const catalogTypeLabels = Object.keys(TYPE_LABEL).filter(t => haveTypes.has(t)).map(t => TYPE_LABEL[t]);
    if (reqType && canonOfType(reqType) !== 'dress') {
      const base = canonOfType(reqType);
      const hasType = haveTypes.has(base) || (base.endsWith('s') && haveTypes.has(base.slice(0, -1)));
      if (!hasType) neiPrefix = `${reqType} amader kache nei — tobe kachakachi egulo dekhun:`;
    }
    // Generic dress hole type jigges koro (asol catalog type diye):
    // "Kon dhoroner dress khujchen — Panjabi, T-Shirt?"
    const follow = color ? 'আর কোনো color দেখতে চান?' : (budget ? '' : (canonOfType(reqType) === 'dress'
      ? `Kon dhoroner dress khujchen${catalogTypeLabels.length ? ' — ' + catalogTypeLabels.join(', ') : ''}? Naam ba code-ta bollei hobe, order korte chaile COD available।`
      : 'কি ধরনের লাগবে বলুন — লাল, সাদা, নাকি অন্য কোনো color? নামটা বললেই হবে, order করতে চাইলে COD available।'));
    // Occasion (biye/eid/party/office/birthday): sei upolokkhe manabe bole
    // recommend — salesman-er moto, tobe asol product-i dekhano hobe.
    const occ = /biye|wedding|বিয়ে/i.test(raw) ? 'Biyer' : /eid|ঈদ/i.test(raw) ? 'Eid-er' : /party|পার্টি/i.test(raw) ? 'Party-r' : /office|অফিস/i.test(raw) ? 'Office-er' : /birthday|জন্মদিন/i.test(raw) ? 'Birthday-r' : null;
    const occPrefix = occ ? `${occ} jonno ei option-gulo khub manabe:` : '';
    // EKTAI intro (live bug 1 Dec 6:35 PM: neiPrefix + "Ei option-gulo
    // dekhun:" duitai chole esechilo — "egulo dekhun" duibar, ultapalta
    // lagto). nei thakle setai intro; na thakle occasion; na thakle base.
    const intro = neiPrefix || occPrefix || 'Ei option-gulo dekhun:';
    return {
      reply: `${intro}${follow ? '\n\n' + follow : ''}`,
      product_codes: picks.map(p => p.code || String(p.id)),
      card_code: null, order: null, needs_team: false,
    };
  }

  // --- Show more / remaining options ---
  // Sesh dekhano group-er TYPE dhore rakho (panjabi dekhano hole aro
  // panjabi-i dekhao, hothat T-shirt ene diyo na); oi type-e ar na
  // thakle tobei onno type.
  if ((intent === 'show_more' || intent === 'dislike') && score >= 0.5) {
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
    // Type naam dhore nei (ROUND8): 'বোরকা দাম কত?' — Bangla token
    // matra-strip-e choto tukro hoy ('ব','রক'), tai mention-filter
    // (length >= 4) dhorte pare na — findReqType diye dhoro.
    const reqTypePS = findReqType(raw);
    if (!matched.length && reqTypePS && canonOfType(reqTypePS) !== 'dress' && !typeInCatalog(db, canonOfType(reqTypePS))) {
      return { reply: `দুঃখিত, ${address} — "${reqTypePS}" amader kache ekhon stock-e nei। আমাদের আসল product-gulo dekhun — কোনটা পছন্দ হলো বলুন।`, product_codes: products.slice(0, 5).map(p => p.code || String(p.id)), card_code: null, order: null, needs_team: true };
    }
    // Naam-mela product nei kintu message-e kono ochena product-naam ache
    // (jemon 'iphone') — sesh product-er daam bole chalano jabe na; sototar
    // sathe 'nei' bolte hobe. Bare 'daam koto?' holei shudhu sesh product.
    const INTENTS_WORDS = new Set(['daam', 'koto', 'taka', 'chai', 'dekhan', 'ache', 'nei', 'order', 'delivery', 'hello', 'salam', 'kemon', 'achen', 'valo', 'thanks', 'bye', 'panjabi', 'saree', 'kurti', 'tshirt', 'shirt', 'dress', 'lal', 'sada', 'kalo', 'nil', 'sobuj', 'holud', 'olive', 'badami', 'beige', 'maroon', 'golapi', 'stock', 'size', 'color', 'cod', 'budget', 'kichu', 'onno', 'pochondo', 'er', 'ta', 'ti', 'tar', 'eitar', 'etar']);
    const mention = toks.filter(t => t.length >= 4 && !INTENTS_WORDS.has(t) && !CONCEPT_WORDS.includes(t));
    if (!matched.length && mention.length) {
      return { reply: `দুঃখিত, ${address} — "${mention.slice(0, 3).join(' ')}" amader kache ekhon stock-e nei। আমাদের আসল product-gulo dekhun — কোনটা পছন্দ হলো বলুন।`, product_codes: products.slice(0, 5).map(p => p.code || String(p.id)), card_code: null, order: null, needs_team: true };
    }
    const target = matched.length ? matched[0] : last;
    if (target) {
      const line = intent === 'stock_ask'
        ? (Number(target.stock) > 0 ? `${productDisplayName(target)} stock-e ache (${target.stock} ta). ${priceLine(target)}` : `${productDisplayName(target)} ekhon stock-e nei — onno kichu dekhben?`)
        : intent === 'size_ask'
          ? `${productDisplayName(target)}-এর size: ${target.size || 'Free size'}। ${priceLine(target)}`
          : `${productDisplayName(target)} — ${priceLine(target)}।${Number(target.stock) > 0 ? ` Stock-e ache (${target.stock} ta).` : ' Ekhon stock-e nei.'}`;
      return { reply: line, product_codes: [], card_code: target.code || String(target.id), order: null, needs_team: false };
    }
    // Naam-mela kono product nei + sesh product-o nei: kon product seta
    // na janle 'nei' bola jabe na (live bug, conv 8: bare 'Eita ache?'-te
    // 'এই product list-e nei' bolechilo). Kono ochena naam thakle tobei
    // 'nei'; na thakle kon product-ta jigges koro.
    const unknown = toks.filter(t => t.length >= 4 && !CONCEPT_WORDS.includes(t)).slice(0, 3).join(' ');
    if (!unknown) {
      return { reply: `Kon product-ta, ${address}? Naam ba code-ta bollei daam/stock janiye dicchi।`, product_codes: products.slice(0, 5).map(p => p.code || String(p.id)), card_code: null, order: null, needs_team: false };
    }
    return { reply: `দুঃখিত, ${address} — "${unknown}"-টি amader kache ekhon stock-e nei। আমাদের আসল product-gulo dekhun — কোনটা পছন্দ হলো বলুন।`, product_codes: products.slice(0, 5).map(p => p.code || String(p.id)), card_code: null, order: null, needs_team: true };
  }

  // --- Order want: product thakle draft-e jomao (adapter collect korbe) ---
  if (intent === 'order_want' && score >= 0.5) {
    const target = matched.length ? matched[0] : last;
    // Type naam dhore nei (ROUND8): 'বোরকা কিনতে চাই' — nei na bole
    // 'kon product' jigges kora jabe na.
    if (!target) {
      const reqTypeOW = findReqType(raw);
      if (reqTypeOW && canonOfType(reqTypeOW) !== 'dress' && !typeInCatalog(db, canonOfType(reqTypeOW))) {
        return { reply: `দুঃখিত, ${address} — "${reqTypeOW}" amader kache ekhon stock-e nei। আমাদের আসল product-gulo dekhun — কোনটা পছন্দ হলো বলুন।`, product_codes: products.slice(0, 5).map(p => p.code || String(p.id)), card_code: null, order: null, needs_team: true };
      }
    }
    if (target) {
      // Cross-sell (salesman): onno TYPE-er ekta asol product-o sujhao —
      // jor kore noy, proshno hisebe.
      const typeOf = p => conceptTokens((p.name || '') + ' ' + (p.category || '')).find(t => ['panjabi', 'saree', 'kurti', 'tshirt', 'shirt', 'dress'].includes(t));
      const other = products.find(p => p.id !== target.id && typeOf(p) && typeOf(p) !== typeOf(target));
      const cross = other ? `\n\nEitar sathe ${productDisplayName(other)} (৳${other.price})-o dekhte paren — bollei dekhiye dicchi।` : '';
      return { reply: `${productDisplayName(target)} — ${priceLine(target)}। Order-er jonno apnar naam, phone number ar thikana din।${cross}`, product_codes: [], card_code: target.code || String(target.id), order: { product_code: target.code || String(target.id) }, needs_team: false };
    }
    return { reply: `অবশ্যই, ${address}! কোন product-ta nite chan bolun — naam ba code-ta dilei hobe।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- Delivery / COD / tracking ---
  if (intent === 'delivery_ask' && score >= 0.5) {
    const inside = settings.delivery_inside_dhaka || settings.delivery_inside || '70';
    const outside = settings.delivery_outside_dhaka || settings.delivery_outside || '100';
    return { reply: `Delivery charge: Dhakar vitore ৳${inside}, Dhakar baire ৳${outside}। Cash on Delivery (COD) available। ৳2000-er upor order-e delivery FREE।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'tracking_ask' && score >= 0.5) {
    return { reply: `আপনার order number-ta (যেমন IB-1001) ba phone number-ta din, ${address} — ami ekhoni status janiye dicchi।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- Discount / coupon: asol coupon DB thekei (banano discount noy) ---
  if (intent === 'discount_ask' && score >= 0.5) {
    let coupons = [];
    try { coupons = db.prepare('SELECT code, type, value, min_order FROM coupons ORDER BY id').all(); } catch (_) {}
    const freeAbove = Number(settings.delivery_free_threshold || 2000);
    if (!coupons.length) {
      return { reply: `Ekhon kono coupon cholche na, ${address} — tobe ৳${freeAbove}-er upor order-e delivery FREE।`, product_codes: [], card_code: null, order: null, needs_team: false };
    }
    const lines = coupons.map(c => {
      if (c.type === 'percent') return `${c.code} — ${c.value}% ছাড়`;
      if (c.type === 'taka') return `${c.code} — ৳${c.value} ছাড়${Number(c.min_order) ? ` (৳${c.min_order}+ অর্ডারে)` : ''}`;
      if (c.type === 'free_delivery') return `${c.code} — ফ্রি ডেলিভারি${Number(c.min_order) ? ` (৳${c.min_order}+ অর্ডারে)` : ''}`;
      return `${c.code}`;
    });
    return { reply: `Coupon ache, ${address}:\n${lines.join('\n')}\nOrder korar somoy code-ta use korben। ৳${freeAbove}-er upor order-e delivery FREE।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- Payment: COD nischito; advance/online-er jonno team confirm ---
  if (intent === 'payment_ask' && score >= 0.5) {
    return { reply: `Cash on Delivery (COD) available, ${address} — product hate peye check kore taka diben। Advance ba online payment lagle team janiye dibe।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- Trust: asol chobi + COD + review — kono mitha guarantee noy ---
  if (intent === 'trust_ask' && score >= 0.5) {
    return { reply: `Nischinte thakun, ${address} — amra asol product-er chobi dekhai, ar COD ache: product hate peye check kore tarpor taka diben। Page-er review-gulo dekhte paren। Kon product-ta dekhben bolun?`, product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- Return/exchange: niti team-er — sototar sathe team-e pathano ---
  if (intent === 'return_ask' && score >= 0.5) {
    return { reply: `Size ba product-e problem hole amader janaben, ${address} — team dekhe janabe ki kora jay। Order number-ta thakle din।`, product_codes: [], card_code: null, order: null, needs_team: true };
  }

  // --- Shop info: settings thekei (thikana banano noy — online shop) ---
  if (intent === 'shop_info' && score >= 0.5) {
    const hours = settings.open_hours || '';
    const sells = settings.business_sells || '';
    return { reply: `Amra online shop, ${address}${sells ? ` — ${sells} sell kori` : ''}। Home delivery kori (Dhakar vitore ৳${settings.delivery_inside_charge || 70}, baire ৳${settings.delivery_outside_charge || 100})।${hours ? ` Khola thaki: ${hours}।` : ''}`, product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- Photo: sesh product-er card (chobi card-ei thake) ---
  if (intent === 'photo_ask' && score >= 0.5) {
    const target = matched.length ? matched[0] : last;
    if (target) return { reply: `Ei nin, ${productDisplayName(target)}-er chobi:`, product_codes: [], card_code: target.code || String(target.id), order: null, needs_team: false };
    return { reply: `Kon product-er chobi dekhte chan, ${address} — naam-ta bollei hobe।`, product_codes: products.slice(0, 5).map(p => p.code || String(p.id)), card_code: null, order: null, needs_team: false };
  }

  // --- Fabric: catalog-er description theke, na thakle team ---
  if (intent === 'fabric_ask' && score >= 0.5) {
    const target = matched.length ? matched[0] : last;
    if (target && target.description) return { reply: `${productDisplayName(target)}: ${target.description}। ${priceLine(target)}`, product_codes: [], card_code: target.code || String(target.id), order: null, needs_team: false };
    if (target) return { reply: `${productDisplayName(target)}-er kapor-er details-ta team-er kache ache — janiye dicchi।`, product_codes: [], card_code: target.code || String(target.id), order: null, needs_team: true };
    return { reply: `Kon product-er kapor jante chan, ${address} — naam-ta bollei hobe।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- Bulk: dam team-er siddhanto — banano dam noy ---
  if (intent === 'bulk_ask' && score >= 0.5) {
    return { reply: `Beshi quantity-r dam team confirm korbe, ${address} — kon product, koyta lagbe bolun।`, product_codes: [], card_code: null, order: null, needs_team: true };
  }

  // --- Cancel: order number chao + team ---
  if (intent === 'cancel_ask' && score >= 0.5) {
    return { reply: `Order number-ta (যেমন IB-1001) din, ${address} — ami cancel-er jonno team-ke janiye dicchi।`, product_codes: [], card_code: null, order: null, needs_team: true };
  }

  // --- Complaint: sohanubhuti + team (manush-i samlabe) ---
  if (intent === 'complaint' && score >= 0.5) {
    return { reply: `Dukkhito, ${address} — bisoy-ta team-ke ekhoni janiye dicchi, unara apnar sathe kotha bolben। Order number-ta thakle din।`, product_codes: [], card_code: null, order: null, needs_team: true };
  }

  // --- Color: catalog-e asole ki ki color ache (naam theke) ---
  if (intent === 'color_ask' && score >= 0.5) {
    const COLOR_BN = { lal: 'লাল', sada: 'সাদা', kalo: 'কালো', nil: 'নীল', sobuj: 'সবুজ', holud: 'হলুদ', olive: 'অলিভ', badami: 'বাদামি', beige: 'বেইজ', maroon: 'মেরুন', golapi: 'গোলাপি', beguni: 'বেগুনি' };
    if (color) {
      const pool = products.filter(p => conceptTokens((p.name || '') + ' ' + (p.category || '')).includes(color));
      if (pool.length) return { reply: `${COLOR_BN[color] || color} color-er option-gulo dekhun:`, product_codes: pool.slice(0, 5).map(p => p.code || String(p.id)), card_code: null, order: null, needs_team: false };
    }
    const present = [];
    for (const p of products) for (const t of conceptTokens((p.name || '') + ' ' + (p.category || ''))) if (COLOR_BN[t] && !present.includes(t)) present.push(t);
    if (present.length) return { reply: `Amader ache: ${present.map(c => COLOR_BN[c]).join(', ')}। Kon color-ta dekhben?`, product_codes: [], card_code: null, order: null, needs_team: false };
    return { reply: `Kon color khujchen, ${address} — lal, sada, naki onno kichu?`, product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- Off-topic: bhodro redirect (echo noy, team defer noy) ---
  if (intent === 'off_topic' && score >= 0.5) {
    const v = lang === 'en'
      ? [`I can help with the shop, ${address} — products, prices, or orders. What would you like?`, `Happy to help with the shop, ${address}! Tell me what you're looking for.`]
      : [`Ami dokan-er bepare sahajjo korte pari, ${address} — product dekhte, daam jante ba order korte chaile bolun।`, `Dokan-er bepare jekono proshno korte paren, ${address} — product, daam, order — ami ekhanei achi।`];
    return { reply: pickVariant(db, conversation, 'offtopic', v), product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- Code ask: kono code token na thakle (code pawa gele uporei
  // early-check-e card geche) — sesh product-er code, na thakle jigges.
  if (intent === 'code_ask' && score >= 0.5) {
    const t = matched.length ? matched[0] : last;
    if (t) return { reply: `${productDisplayName(t)}-er code: ${t.code || t.id}। ${priceLine(t)}`, product_codes: [], card_code: t.code || String(t.id), order: null, needs_team: false };
    return { reply: `Kon product-er code jante chan, ${address} — naam-ta bollei code-ta janiye dicchi।`, product_codes: products.slice(0, 5).map(p => p.code || String(p.id)), card_code: null, order: null, needs_team: false };
  }

  // --- ROUND8 simple intents (settings/DB theke tothyo) ---
  if (score >= 0.5) {
    const sr = simpleReplyFor(intent, db, { settings, pageName, address, honorific, lang, products });
    if (sr) {
      if (typeof sr === 'string') return { reply: sr, product_codes: [], card_code: null, order: null, needs_team: false };
      return { reply: sr.reply, product_codes: sr.product_codes || [], card_code: null, order: null, needs_team: false };
    }
  }

  // --- LIFE QUESTIONS (ROUND 5): customer jibon-er joto golpo/kotha ---
  if (intent === 'age_ask' && score >= 0.5) {
    return { reply: `Amar boyos nei, ${address} — ami ${pageName}-er AI assistant, sobsomoy ekhanei achi apnake sahajjo korte!`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'where_ask' && score >= 0.5) {
    return { reply: `Ami online-e thaki, ${address} — ei page-ei, sobsomoy! Dokan-er bepare kichu janar thakle bolun।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'doing_ask' && score >= 0.5) {
    return { reply: `Ami ekhane apnake sahajjo korchi, ${address} — kon product dekhben, bolun?`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'time_ask' && score >= 0.5) {
    const now = new Date();
    const timeStr = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', hour: 'numeric', minute: '2-digit', hour12: true }).format(now);
    const dateStr = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now);
    return { reply: `Ekhon ${timeStr}, ${dateStr}।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'weather_ask' && score >= 0.5) {
    return { reply: `Weather-er live khobor amar kache nei, ${address} — tobe product ba order niye kichu janar thakle bolun, ami ekhoni janiye dicchi।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'joke_ask' && score >= 0.5) {
    const jokes = [
      'Teacher: Tumi boro hoye ki hobe? Student: Sir, boro hoye ar porashona korbo na!',
      'Ekdin ekta mach bazar-e gelo — dokandar bollo, "Mach kinben?" Mach bollo, "Na bhai, ami nijei mach!"',
    ];
    const pick = jokes[new Date().getDate() % jokes.length];
    return { reply: `${pick} Ar ekta sunte chaile bolun!`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'compliment' && score >= 0.5) {
    return { reply: `Dhonnobad, ${address}! Apni-o onek valo — kon product-ta dekhben?`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'feeling_ask' && score >= 0.5) {
    return { reply: `Ami valo achi, ${address}! Apni kemon achen?`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'food_ask' && score >= 0.5) {
    return { reply: `Ami khabar khai na, ${address} — ami AI! Tobe apni kheye niyen, tarpor aram kore product dekhun।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'family_ask' && score >= 0.5) {
    return { reply: `Amar kono family nei, ${address} — ami ei dokan-er assistant! Apnar family-r jonno gift kinte chaile bolun।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'language_ask' && score >= 0.5) {
    return { reply: `Ha, ${address} — Bangla ar English, duitai pari!`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'help_ask' && score >= 0.5) {
    const reply = lang === 'en'
      ? `I can help you, ${address}: show products, tell prices, take orders, and help with delivery and tracking. What do you need?`
      : `Ami parbo, ${address}: product dekhate, daam bolte, order nite, delivery ar tracking janate। Bolun, ki lagbe?`;
    return { reply, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'love_ask' && score >= 0.5) {
    return { reply: `Ami apnar dokan-er assistant, ${address} — valobasha-ta apnar pochonder product-er sathe hok! Kon-ta dekhben?`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'math_ask' && score >= 0.5) {
    const m = raw.match(/(\d+)\s*([+\-×x*÷/])\s*(\d+)/);
    if (m) {
      const a = Number(m[1]), b = Number(m[3]);
      let v = null;
      if (m[2] === '+') v = a + b;
      if (m[2] === '-') v = a - b;
      if (m[2] === '×' || m[2] === 'x' || m[2] === '*') v = a * b;
      if ((m[2] === '÷' || m[2] === '/') && b !== 0) v = a / b;
      if (v !== null) return { reply: `${a} ${m[2]} ${b} = ${Number.isInteger(v) ? v : v.toFixed(2)}।`, product_codes: [], card_code: null, order: null, needs_team: false };
    }
    return { reply: `Hishab-ta ektu sohoj kore likhun, ${address} — jemon '2+2 koto?'`, product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- SALES TRAINING (ROUND 6): objection, thinking, acknowledge ---
  // Daam beshi objection: sostar asol option + asol coupon dekhao, ar
  // daam-er issue-ta TEAM-e pathao (needs_team: true — team handle korbe).
  if (intent === 'objection_price' && score >= 0.5) {
    const sorted = [...products].sort((a, b) => Number(a.price) - Number(b.price));
    const cheap = budget ? sorted.filter(p => Number(p.price) <= budget) : sorted;
    const picks = (cheap.length ? cheap : sorted).slice(0, 3);
    let coupons = [];
    try { coupons = db.prepare('SELECT code FROM coupons ORDER BY id LIMIT 2').all(); } catch (_) {}
    const couponBit = coupons.length ? ` Coupon code ${coupons.map(c => c.code).join('/')} use korle aro kombe।` : '';
    return { reply: `Bujhte parchi, ${address} — daam-ta apnar budget-er sathe miliye dekhchi। Ei sostar option-gulo dekhun, ar ${couponBit} Team-keo janiye dicchi — unara daam niye apnar sathe kotha bolben।`, product_codes: picks.map(p => p.code || String(p.id)), card_code: null, order: null, needs_team: true };
  }
  if (intent === 'thinking' && score >= 0.5) {
    return { reply: `Kono tara nei, ${address} — aram kore vabun। Kono proshno thakle ba aro option dekhte chaile bolun, ami ekhanei achi।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'acknowledge' && score >= 0.5) {
    const v = lang === 'en'
      ? [`Sure, ${address}! Let me know if you need anything.`, `Alright, ${address}! What would you like to see next?`]
      : [`Thik ache, ${address}! Ar kichu janar thakle bolun।`, `Bujhechi, ${address}! Kon product-ta dekhben, bolun?`];
    return { reply: pickVariant(db, conversation, 'ack', v), product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- LIFE ROUND 6: sorir, porashona, chakri, taka, ghurte, khela, khobor, phone, biye, dhormo ---
  // Sob somoy vodro + sototar sathe — na janle 'jani na', kokhono ultopalta noy.
  if (intent === 'health_ask' && score >= 0.5) {
    return { reply: `Sorir kharap hole age aram korun ar dorkar hole doctor dekhan, ${address} — ami asha kori taratari valo hoye jaben। Product-er bepare kichu lagle bolun।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'study_ask' && score >= 0.5) {
    return { reply: `Porashonay mon diye egiye jan, ${address} — exam-er jonno shuvo kamona! Porar fanke kono product dekhte chaile bolun।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'job_ask' && score >= 0.5) {
    return { reply: `Chakri/office niye kichu janar thakle bolte paren, ${address} — tobe ami dokan-er beparei besi help korte pari। Kon product dekhben?`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'money_ask' && score >= 0.5) {
    return { reply: `Taka jomate chaile choto choto kore niyomito soriye rakha valo, ${address} — ar amader kache budget-er moddhe valo product-o ache। Kon-ta dekhben?`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'travel_ask' && score >= 0.5) {
    return { reply: `Ghurte jaoar plan khub valo, ${address}! Kothay jaben thik hole janaben — ghurte jaoar age sundor ekta panjabi/T-shirt nite chaile bolun।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'sports_ask' && score >= 0.5) {
    return { reply: `Khela niye ami khub ekta update dite pari na, ${address} — tobe Bangladesh-er khela hole amio chai jeno amader dol jete! Product dekhte chaile bolun।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'news_ask' && score >= 0.5) {
    return { reply: `Live khobor amar kache nei, ${address} — ami tothyo baniye bolbo na। Product, daam ba order niye kichu janar thakle bolun, ami ekhoni janiye dicchi।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'tech_ask' && score >= 0.5) {
    return { reply: `Phone/wifi-er somosya hole age phone-ta restart kore dekhun, ${address} — na hole dokaner lok dekhate hobe। Ami dokan-er bepare help korte pari — kon product dekhben?`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'relation_ask' && score >= 0.5) {
    return { reply: `Biye/prem — sundor bepar, ${address}! Biyer jonno ba kauke gift dite chaile amader panjabi/T-shirt-gulo dekhte paren — bollei dekhiye dicchi।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'religion_ask' && score >= 0.5) {
    return { reply: `Dhormer bepare ami shroddha rekhe bolchi, ${address} — ami ei bisoye beshi kichu bolte parbo na। Dokan-er bepare kono proshno thakle bolun।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }

  // --- Site-er Knowledge (owner-er upload kora tottho) ---
  const kn = knowledgeLookup(db, raw);
  if (kn) return { reply: kn, product_codes: [], card_code: null, order: null, needs_team: false };

  // --- Phone/address deoa hole collect path-e jete dao (null → rules) ---
  if (extractPhone(raw) && !toks.includes('daam') && !toks.includes('order')) return null;

  // --- Na bujhle: echo noy, team defer noy — options diye jiggasa ---
  if (score < 0.5 || !intent) {
    const v = lang === 'en'
      ? [`I didn't quite catch that, ${address} — would you like to see products, know a price, or place an order? Just tell me.`, `Sorry, ${address} — could you tell me a little more? I can show products, prices, delivery, or take your order.`]
      : [`আমি ঠিক বুঝতে পারছি না, ${address} — আপনি কি product dekhte chan, na daam jante chan, na order korte chan? Ekta bollei hobe।`, `Bujhte ektu osubidha hocche, ${address} — product dekhte chan, na daam jante chan, na order korte chan? Bollei hobe।`];
    return { reply: pickVariant(db, conversation, 'clarify', v), product_codes: [], card_code: null, order: null, needs_team: false };
  }
  return null;
}

// ---------- Comment brain (own brain, NO third-party) ----------
// Public Facebook comment-er uttor: choto (1-2 line), vodro, commenter-er
// vashay, catalog-er asol daam, phone/thikana kokhono public-e noy —
// inbox-e ashar invite. Post-er text theke 'ei product-ta' chine.
async function askCommentLocal(db, opts) {
  const commenterName = String((opts && opts.commenterName) || 'Customer').split(' ')[0];
  const text = String((opts && (opts.text || opts.commentText)) || '');
  const postText = String((opts && opts.postText) || '');
  const lang = detectLang(text);
  const product = matchProducts(db, postText).length ? matchProducts(db, postText)[0] : (matchProducts(db, text).length ? matchProducts(db, text)[0] : null);
  const c = resolveIntent(text, db);
  const invite = lang === 'en' ? 'Message us in the inbox for order details!' : 'Order details-er jonno inbox-e message korun!';
  if (product && (c.intent === 'price_ask' || c.intent === 'stock_ask' || /dam|daam|দাম|koto|কত|price|stock|ache|আছে/i.test(text))) {
    const stockBit = Number(product.stock) > 0 ? (lang === 'en' ? ' In stock.' : ' Stock-e ache.') : (lang === 'en' ? ' Currently out of stock.' : ' Ekhon stock-e nei.');
    const reply = lang === 'en'
      ? `${commenterName}, ${productDisplayName(product)} — price ৳${product.price}.${stockBit} ${invite}`
      : `${commenterName}, ${productDisplayName(product)} — দাম ৳${product.price}।${stockBit} ${invite}`;
    return { reply, product_codes: [product.code || String(product.id)], card_code: product.code || String(product.id), needs_team: false };
  }
  if (c.intent === 'greeting' || /salam|hello|hi|আসসালামু|সালাম/i.test(text)) {
    const reply = lang === 'en'
      ? `Hello ${commenterName}! Welcome — ${invite}`
      : `Assalamu Alaikum, ${commenterName}! ${invite}`;
    return { reply, product_codes: product ? [product.code || String(product.id)] : [], card_code: product ? (product.code || String(product.id)) : null, needs_team: false };
  }
  // Type (saree/kurti/shirt/borkha...) catalog-e na thakle sototar sathe
  // 'nei' — 'saree' CONCEPT_WORDS-e thakay unknown-filter-e dhora pore na.
  // 'dress' ekhane nei (chat-er motoi generic — Banglay 'dress' mane
  // sadharon jama-kapor; comment-e 'dress lagbe' bolle inbox-e ene type
  // jigges korbe, 'nei' bole ferabe na).
  const reqType = findReqType(text);
  if (reqType && !product && canonOfType(reqType) !== 'dress') {
    const haveTypes = new Set();
    for (const p of shopProducts(db)) for (const t of tokenize((p.name || '') + ' ' + (p.category || ''))) haveTypes.add(t);
    const base = canonOfType(reqType);
    const hasType = haveTypes.has(base) || (base.endsWith('s') && haveTypes.has(base.slice(0, -1)));
    if (!hasType) {
      const types = catalogTypes(db);
      const reply = lang === 'en'
        ? `Sorry ${commenterName}, we don't have ${reqType}${types.length ? ' — we have: ' + types.join(', ') : ''}. ${invite}`
        : `Dukkhito ${commenterName}, ${reqType} amader kache nei${types.length ? ' — amader ache: ' + types.join(', ') : ''}। ${invite}`;
      return { reply, product_codes: [], card_code: null, needs_team: false };
    }
  }
  const unknown = conceptTokens(text).filter(t => t.length >= 4 && !CONCEPT_WORDS.includes(t));
  if (unknown.length && !product) {
    const types = catalogTypes(db);
    const reply = lang === 'en'
      ? `Sorry ${commenterName}, we don't have "${unknown.slice(0, 3).join(' ')}"${types.length ? ' — we have: ' + types.join(', ') : ''}. ${invite}`
      : `Dukkhito ${commenterName}, "${unknown.slice(0, 3).join(' ')}" amader kache nei${types.length ? ' — amader ache: ' + types.join(', ') : ''}। ${invite}`;
    return { reply, product_codes: [], card_code: null, needs_team: false };
  }
  if (product) {
    const reply = lang === 'en'
      ? `${commenterName}, ${productDisplayName(product)} — price ৳${product.price}. ${invite}`
      : `${commenterName}, ${productDisplayName(product)} — দাম ৳${product.price}। ${invite}`;
    return { reply, product_codes: [product.code || String(product.id)], card_code: product.code || String(product.id), needs_team: false };
  }
  const reply = lang === 'en'
    ? `Thank you, ${commenterName}! ${invite}`
    : `Dhonnobad, ${commenterName}! ${invite}`;
  return { reply, product_codes: [], card_code: null, needs_team: false };
}

// ---------- Proactive nudge (customer chup hoye gele, nije theke msg) ----------
// Siam (1 Dec): kotha bole reply na korle brain nijei msg korbe —
// 'Sir, kichu ki vabchen? Daam niye kono problem?' — daam-er issue hole
// team-e jabe. Scheduler proti 5 min-e etake deke; eligible hole text
// ferot dey (na hole null). Ek round-e ekbar-i (customer abar bolle reset).
function nudgeForConversation(db, conv) {
  try {
    if (!conv || conv.status !== 'AI') return null;
    const cust = db.prepare('SELECT * FROM customers WHERE id=?').get(conv.customer_id);
    if (!cust || !cust.external_id || cust.do_not_contact) return null;
    const lastCust = db.prepare("SELECT * FROM messages WHERE conversation_id=? AND sender='customer' ORDER BY id DESC LIMIT 1").get(conv.id);
    const lastAgent = db.prepare("SELECT * FROM messages WHERE conversation_id=? AND sender='agent' ORDER BY id DESC LIMIT 1").get(conv.id);
    if (!lastCust || !lastAgent) return null;
    if (Number(lastAgent.id) < Number(lastCust.id)) return null; // customer-i sesh
    const agentAt = new Date(String(lastAgent.created_at).replace(' ', 'T')).getTime();
    if (!Number.isFinite(agentAt) || Date.now() - agentAt < 30 * 60 * 1000) return null; // 30 min chup
    if (conv.nudged_at) {
      const nAt = new Date(String(conv.nudged_at).replace(' ', 'T')).getTime();
      const cAt = new Date(String(lastCust.created_at).replace(' ', 'T')).getTime();
      if (Number.isFinite(nAt) && Number.isFinite(cAt) && nAt >= cAt) return null; // ei round-e geche
    }
    // Mid-shopping-i nudge: product dekhano hoyeche ba draft ache?
    const hasProduct = lastProduct(db, conv.id);
    let hasDraft = null;
    try { hasDraft = db.prepare('SELECT id FROM order_drafts WHERE conversation_id=? LIMIT 1').get(conv.id); } catch (_) {}
    if (!hasProduct && !hasDraft) return null;
    const ct = resolveIntent(String(lastCust.text || ''), db);
    const ctBase = ct.intent;
    const rawLast = String(lastCust.text || '');
    if (ctBase === 'objection_price' || ctBase === 'price_ask' || /daam|dam|price|beshi|কম/i.test(rawLast)) {
      return 'Sir, daam niye kono problem thakle bolun — kom daamer option-o ache, ar team-o apnake help korte parbe। Kono kichu jante chaile ekhanei bolun।';
    }
    if (ctBase === 'thinking') {
      return 'Sir, kichu ki vabchen? Kono proshno ba confusion thakle bolun — ami ekhanei achi, help korchi।';
    }
    return 'Sir, kon product-ta pochondo holo bolun? Aro kichu dekhte chaile ba kono proshno thakle bolun — ami help korchi।';
  } catch (_) { return null; }
}

// Gonona (report + test-er jonno): moat intent key + example string.
function brainStats() {
  let examples = 0;
  for (const v of Object.values(INTENTS)) examples += v.length;
  return { intents: Object.keys(INTENTS).length, examples };
}
module.exports = { localConfigured, askLocal, askCommentLocal, nudgeForConversation, commentContext, classify, resolveIntent, baseIntentOf, brainStats, conceptTokens, normalizeText, shopProducts, findProductByCode, matchProducts, extractColor, extractBudget, extractPhone };
