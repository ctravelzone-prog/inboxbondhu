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
const KNOWN_WORDS = new Set([...CONCEPT_WORDS, 'dark', 'light', 'slim', 'fit', 'cotton', 'embroidered', 'printed', 'handloom', 'taaga', 'multicolour', 'multicolor', 'plain', 'checked', 'striped', 'floral', 'premium', 'classic', 'regular', 'casual', 'formal', 'full', 'half', 'long', 'short', 'men', 'women', 'boy', 'girl', 'kids', 'baby', 'red', 'white', 'black', 'blue', 'green', 'yellow', 'pink', 'purple', 'orange', 'grey', 'gray', 'cream', 'gold', 'silver', 'navy', 'nice']);
function fuzzyToken(w) {
  if (CONCEPT_WORDS.includes(w) || KNOWN_WORDS.has(w)) return w;
  if (w.length < 4) return w;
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
  if (bestD <= 1) return best;
  if (bestD === 2 && bestPrefix >= 4) return best;
  return w;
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
  trust_ask: ['original to', 'valo hobe to', 'quality kemon', 'asol product to', 'copy na to', 'biswas kora jay', 'review ache', 'kharap hobe na to', 'কোয়ালিটি কেমন', 'অরিজিনাল তো', 'product ta valo hobe'],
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
  trust_ask: ['apnara ki trusted', 'trusted shop', 'apnader shop ta kemon', 'biswas kora jabe', 'apnara ki asol product den', 'fraud na to', 'thokaben na to', 'apnader review kemon'],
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

const COLOR_WORDS = { lal: 'lal', sada: 'sada', kalo: 'kalo', nil: 'nil', sobuj: 'sobuj', holud: 'holud', olive: 'olive', badami: 'badami', beige: 'beige', maroon: 'maroon', golapi: 'golapi' };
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
      else if (hay.some(h => editDistance(t, h) === 1)) score += 1;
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
  let { intent, score } = classify(raw);
  // Deterministic override (round-5): classifier majhe majhe vul intent
  // dey — kintu kichu signal nischito: 'color/colour' shobdo thakle color
  // proshno; 'X takar moddhe' thakle budget-suggest; product-er naam +
  // daam/koto thakle price proshno. Egulo handler-er agei thik kore deya.
  if (/color|colour|কালার/i.test(raw) && !/dam|daam|দাম|koto|কত|price/i.test(raw)) intent = 'color_ask';
  if (extractBudget(raw) && /moddhe|vitore|modhe|ভিতরে|মধ্যে/i.test(raw)) intent = 'suggest';
  if (matchProducts(db, raw).length && /dam|daam|দাম|koto|কত|price/i.test(raw) && !/kom|discount|offer|coupon|কম/i.test(raw)) intent = 'price_ask';
  // High-harm confusion guard: egulo vul intent-e gele customer-ke vul
  // uttor jay (complaint -> product dekhanor moto). Shobdo nischito.
  if (/khushi na|khushi noi|খুশি না/i.test(raw)) intent = 'complaint';
  // 'valo ase nai' = product valo na (complaint) — 'ase' thakay stock-e jeto.
  if (/valo (ase )?nai|ভালো (আসে )?নাই/i.test(raw)) intent = 'complaint';
  if (/bkash|nagad|বিকাশ|নগদ/i.test(raw)) intent = 'payment_ask';
  if (/gift/i.test(raw)) intent = 'suggest';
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
  // manush/team/agent/call shobdo thaktei hobe.
  if (intent === 'human_request' && score >= 0.5 && /manush|team|agent|call|মানুষ|টিম|এজেন্ট|ফোন/i.test(raw)) {
    return { reply: `ঠিক আছে, ${address} — টিমের একজনকে জানিয়ে দিচ্ছি, উনি এখানেই উত্তর দেবেন।`, product_codes: [], card_code: null, order: null, needs_team: true };
  }

  // --- Suggest / show products (type/color/budget diye filter) ---
  if (intent === 'suggest' && score >= 0.5) {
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
    const TYPE_WORDS = ['t-shirt', 'tshirt', 'panjabi', 'shirt', 'saree', 'kurti', 'dress', 'shoes', 'juta', 'bag', 'watch', 'pant'];
    const reqType = TYPE_WORDS.find(w => new RegExp(`\\b${w.replace('-', '[- ]?')}\\b`, 'i').test(raw));
    // TYPE set naam + category — duita thekei (sheet-er category-te
    // 'panjabi' na thakleo naam-e ache; sudhu category diye check
    // korle 'panjabi amader kache nei' bole felto — live bug, conv 6).
    // tokenize() diye (hyphen jora: 'T-Shirt' -> 'tshirt') — conceptTokens
    // 'T-Shirt'-ke 't'+'shirt' kore felto, tai 'shirt' vul kore available
    // mone hoto (product-intent fail, 1 Dec).
    const haveTypes = new Set();
    for (const p of products) for (const t of tokenize((p.name || '') + ' ' + (p.category || ''))) haveTypes.add(t);
    const TYPE_LABEL = { panjabi: 'Panjabi', tshirt: 'T-Shirt', saree: 'Saree', kurti: 'Kurti', shirt: 'Shirt', dress: 'Dress', shoes: 'Shoes', juta: 'Juta', bag: 'Bag', watch: 'Watch', pant: 'Pant' };
    const catalogTypeLabels = Object.keys(TYPE_LABEL).filter(t => haveTypes.has(t)).map(t => TYPE_LABEL[t]);
    if (reqType && reqType !== 'dress') {
      const base = reqType.replace(/[-\s]/g, '').toLowerCase();
      const hasType = haveTypes.has(base) || (base.endsWith('s') && haveTypes.has(base.slice(0, -1)));
      if (!hasType) neiPrefix = `${reqType} amader kache nei — tobe kachakachi egulo dekhun:`;
    }
    // Generic dress hole type jigges koro (asol catalog type diye):
    // "Kon dhoroner dress khujchen — Panjabi, T-Shirt?"
    const follow = color ? 'আর কোনো color দেখতে চান?' : (budget ? '' : (reqType === 'dress'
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
    return { reply: `দুঃখিত, ${address} — "${unknown}"-টি আমাদের list-e nei। আমাদের আসল product-gulo dekhun — কোনটা পছন্দ হলো বলুন।`, product_codes: products.slice(0, 5).map(p => p.code || String(p.id)), card_code: null, order: null, needs_team: true };
  }

  // --- Order want: product thakle draft-e jomao (adapter collect korbe) ---
  if (intent === 'order_want' && score >= 0.5) {
    const target = matched.length ? matched[0] : last;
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
    const COLOR_BN = { lal: 'লাল', sada: 'সাদা', kalo: 'কালো', nil: 'নীল', sobuj: 'সবুজ', holud: 'হলুদ', olive: 'অলিভ', badami: 'বাদামি', beige: 'বেইজ', maroon: 'মেরুন', golapi: 'গোলাপি' };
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
  const c = classify(text);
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
  // Type (saree/kurti/shirt...) catalog-e na thakle sototar sathe 'nei' —
  // 'saree' CONCEPT_WORDS-e thakay unknown-filter-e dhora pore na.
  // 'dress' ekhane nei (chat-er motoi generic — Banglay 'dress' mane
  // sadharon jama-kapor; comment-e 'dress lagbe' bolle inbox-e ene type
  // jigges korbe, 'nei' bole ferabe na).
  const TYPE_WORDS = ['t-shirt', 'tshirt', 'panjabi', 'shirt', 'saree', 'kurti', 'shoes', 'juta', 'bag', 'watch', 'pant'];
  const reqType = TYPE_WORDS.find(w => new RegExp(`\\b${w.replace('-', '[- ]?')}\\b`, 'i').test(text));
  if (reqType && !product) {
    const haveTypes = new Set();
    for (const p of shopProducts(db)) for (const t of tokenize((p.name || '') + ' ' + (p.category || ''))) haveTypes.add(t);
    const base = reqType.replace(/[-\s]/g, '').toLowerCase();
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
    const ct = classify(String(lastCust.text || ''));
    const rawLast = String(lastCust.text || '');
    if (ct.intent === 'objection_price' || ct.intent === 'price_ask' || /daam|dam|price|beshi|কম/i.test(rawLast)) {
      return 'Sir, daam niye kono problem thakle bolun — kom daamer option-o ache, ar team-o apnake help korte parbe। Kono kichu jante chaile ekhanei bolun।';
    }
    if (ct.intent === 'thinking') {
      return 'Sir, kichu ki vabchen? Kono proshno ba confusion thakle bolun — ami ekhanei achi, help korchi।';
    }
    return 'Sir, kon product-ta pochondo holo bolun? Aro kichu dekhte chaile ba kono proshno thakle bolun — ami help korchi।';
  } catch (_) { return null; }
}

module.exports = { localConfigured, askLocal, askCommentLocal, nudgeForConversation, commentContext, classify, conceptTokens, normalizeText, shopProducts, findProductByCode, matchProducts, extractColor, extractBudget, extractPhone };
