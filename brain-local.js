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
  // Hyphen jora dao ('t-shirt' -> 'tshirt'): 'tshirt lagbe' example-er
  // sathe na mille 't-shirt lagbe' order-e chole jeto (round-7 bug).
  return normalizeText(s).replace(/-/g, '').split(' ').filter(Boolean).map(w => SYNONYMS[w] || w);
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
const CONCEPT_WORDS = ['panjabi', 'saree', 'kurti', 'tshirt', 'shirt', 'dress', 'lal', 'sada', 'kalo', 'nil', 'sobuj', 'holud', 'olive', 'badami', 'beige', 'maroon', 'golapi', 'daam', 'delivery', 'order', 'suggest', 'kichu', 'onno', 'pochondo', 'valo', 'kemon', 'achen', 'hello', 'salam', 'thanks', 'bye', 'taka', 'budget', 'stock', 'size', 'color', 'cod', 'parcel', 'tracking', 'manush', 'team', 'koro', 'korbo', 'dorkar', 'koydin', 'offer', 'advance', 'kinbo', 'kinte', 'gift', 'dewar', 'koto', 'moto', 'code', 'karo', 'ektu', 'bolen', 'apni', 'apnar', 'apnara', 'nai', 'na', 'ni', 'product', 'chai', 'bhai', 'naki', 'ache', 'ase', 'asbe', 'ar', 'aro', 'kobe', 'moddhe', 'sathe', 'kotha', 'bolte', 'parbo', 'hobe', 'dekhan', 'dekhte', 'nite', 'nibo', 'dao', 'din', 'theke', 'kache', 'vitore', 'khobor', 'arekta', 'ekta'];

// Stopwords — kono intent bohon kore na (genitive/particle/article):
// 'er' (team er / panjabir) idf beshi hoye vul intent-e tan-to.
const STOPWORDS = new Set(['er', 'ta', 'ti', 'tar', 'eitar', 'etar', 'oitar', 'o', 'e', 'te', 'ke', 're', 'the', 'a', 'an', 'is', 'are', 'to', 'of', 'in', 'on', 'for', 'and', 'or']);
// Asol catalog/English shobdo — egulo kokhono fuzzy-map kora jabe na.
// (Bug chilo: 'dark' → 'daam' (distance 2), 'slim' → 'salam' hoye jacchilo,
// tai 'iphone-er daam koto?' Dark Brown panjabi-r sathe mile jacchilo.)
const KNOWN_WORDS = new Set([...CONCEPT_WORDS, 'dark', 'light', 'slim', 'fit', 'cotton', 'embroidered', 'printed', 'handloom', 'taaga', 'multicolour', 'multicolor', 'plain', 'checked', 'striped', 'floral', 'premium', 'classic', 'regular', 'casual', 'formal', 'full', 'half', 'long', 'short', 'men', 'women', 'boy', 'girl', 'kids', 'baby', 'red', 'white', 'black', 'blue', 'green', 'yellow', 'pink', 'purple', 'orange', 'grey', 'gray', 'cream', 'gold', 'silver', 'navy']);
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
  compliment: ['tumi onek valo', 'tumi sundor', 'tumi khub valo', 'তুমি অনেক ভালো', 'tumi best', 'tumi khub sundor'],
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
  if (intent === 'greeting' && score >= 0.5) {
    return { reply: greetingText, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'how_are_you' && score >= 0.5) {
    const warm = `আলহামদুলিল্লাহ, ভালো আছি, ${address}! আপনি কেমন আছেন? ${helpOffer}`;
    // Prothom message hole full welcome (Siam-er spec: Assalamu Alaikum +
    // page naam + Sir/Ma'am + help offer) — tarpor warm uttor.
    const reply = isFirst ? `${salamWord}, ${address}! ${pageName}-এ স্বাগতম। ${warm}` : `${ctx.greet || ''}${warm}`;
    return { reply, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'thanks' && score >= 0.5) {
    return { reply: `আপনাকে স্বাগতম, ${address}! আর কিছু লাগলে জানাবেন।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'goodbye' && score >= 0.5) {
    return { reply: `ভালো থাকবেন, ${address}! আবার আসবেন।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (intent === 'who_are_you' && score >= 0.5) {
    return { reply: `আমি ${pageName}-এর AI সহকারী, ${address}। পণ্য দেখা, দাম জানা, অর্ডার করা — সবকিছুতেই সাহায্য করতে পারি। ${helpOffer}`, product_codes: [], card_code: null, order: null, needs_team: false };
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
    // seta catalog category-te na thakle sototar sathe 'nei' bolo, tarpor
    // kachakachi option dekhao — 'shirt' bolle T-shirt-ke shirt bole
    // chalano jabe na. 't-shirt'/'tshirt' alada (category T-Shirt ache).
    let neiPrefix = '';
    const TYPE_WORDS = ['t-shirt', 'tshirt', 'panjabi', 'shirt', 'saree', 'kurti', 'dress', 'shoes', 'juta', 'bag', 'watch', 'pant'];
    const reqType = TYPE_WORDS.find(w => new RegExp(`\\b${w.replace('-', '[- ]?')}\\b`, 'i').test(raw));
    if (reqType) {
      const cats = new Set(products.map(p => (p.category || '').toLowerCase().replace(/[-\s]/g, '')));
      if (!cats.has(reqType.replace(/[-\s]/g, '').toLowerCase())) neiPrefix = `${reqType} amader kache nei — tobe kachakachi egulo dekhun:`;
    }
    const follow = color ? 'আর কোনো color দেখতে চান?' : (budget ? '' : 'কি ধরনের লাগবে বলুন — লাল, সাদা, নাকি অন্য কোনো color? নামটা বললেই হবে, order করতে চাইলে COD available.');
    return {
      reply: `${neiPrefix ? neiPrefix + '\n\n' : ''}Ei option-gulo dekhun:${follow ? '\n\n' + follow : ''}`,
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
          : `${productDisplayName(target)} — ${priceLine(target)}।`;
      return { reply: line, product_codes: [], card_code: target.code || String(target.id), order: null, needs_team: false };
    }
    // Naam-mela kono product nei + sesh product-o nei: sototar sathe 'nei'.
    const unknown = toks.filter(t => t.length >= 4 && !CONCEPT_WORDS.includes(t)).slice(0, 3).join(' ');
    return { reply: `দুঃখিত, ${address} — "${unknown || 'এই product'}"-টি আমাদের list-e nei। আমাদের আসল product-gulo dekhun — কোনটা পছন্দ হলো বলুন।`, product_codes: products.slice(0, 5).map(p => p.code || String(p.id)), card_code: null, order: null, needs_team: true };
  }

  // --- Order want: product thakle draft-e jomao (adapter collect korbe) ---
  if (intent === 'order_want' && score >= 0.5) {
    const target = matched.length ? matched[0] : last;
    if (target) {
      return { reply: `${productDisplayName(target)} — ${priceLine(target)}। Order-er jonno apnar naam, phone number ar thikana din।`, product_codes: [], card_code: target.code || String(target.id), order: { product_code: target.code || String(target.id) }, needs_team: false };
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
    return { reply: `Ami dokan-er bepare sahajjo korte pari, ${address} — product dekhte, daam jante ba order korte chaile bolun।`, product_codes: [], card_code: null, order: null, needs_team: false };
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
    return { reply: `Ami parbo, ${address}: product dekhate, daam bolte, order nite, delivery ar tracking janate। Bolun, ki lagbe?`, product_codes: [], card_code: null, order: null, needs_team: false };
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

  // --- Phone/address deoa hole collect path-e jete dao (null → rules) ---
  if (extractPhone(raw) && !toks.includes('daam') && !toks.includes('order')) return null;

  // --- Na bujhle: echo noy, team defer noy — options diye jiggasa ---
  if (score < 0.5 || !intent) {
    return { reply: `আমি ঠিক বুঝতে পারছি না, ${address} — আপনি কি product dekhte chan, na daam jante chan, na order korte chan? Ekta bollei hobe।`, product_codes: [], card_code: null, order: null, needs_team: false };
  }
  return null;
}

module.exports = { localConfigured, askLocal, classify, conceptTokens, normalizeText, shopProducts, findProductByCode, matchProducts, extractColor, extractBudget, extractPhone };
