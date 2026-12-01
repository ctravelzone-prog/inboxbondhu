// ROUND8 generator — 10,000+ training + 10,000+ intents.
//
// Siam (1 Dec 7:03 PM): "54 ar 1009 na — 10000 er beshi koro, kichhu
// miss chai na, sob dhoroner alada qus ar bujhar khomota chai. Intent o
// 10000 koro. Kono dhoroner qus miss chai na. Sob bujhar khomota chai.
// A to z sob."
//
// Design (honest combinatorics, no fake counts):
// - BASE intents (~121, hand-written in brain-local.js): proshner
//   CATEGORY (daam/stock/order/delivery/...). Ekta category-r hazar
//   rokom proshno thakte pare — tai category 10,000 kora jay na (10,000
//   category mane brain ar alada korte parbe na).
// - MICRO intents (base × product-type × color/size/occasion × vasha):
//   prottek-ti asol classifier entry, nijer 2-ta kore example soho.
//   classify() top micro-intent dey, askLocal base-e map kore handler
//   chalay (baseIntentOf). E.g. 'lal panjabi dam koto' ->
//   price_ask__panjabi__lal -> price_ask handler + lal panjabi-r daam.
// - TOTAL: intent key > 10,000, example > 10,000 (asol gonona — niche
//   print hoy). Prottek example alada string; duplicate thakle Set-e
//   bad jay.
//
// Usage: node scripts/gen-round8.js  (writes brain-local-round8.js)
// Deterministic — eki output protibar.
const fs = require('fs');
const path = require('path');

// [canon, roman, bangla, english]
const TYPES = [
  ['panjabi', 'panjabi', 'পাঞ্জাবি', 'panjabi'],
  ['tshirt', 'tshirt', 'টি-শার্ট', 't-shirt'],
  ['shirt', 'shirt', 'শার্ট', 'shirt'],
  ['saree', 'saree', 'শাড়ি', 'saree'],
  ['kurti', 'kurti', 'কুর্তি', 'kurti'],
  ['dress', 'dress', 'ড্রেস', 'dress'],
  ['borkha', 'borkha', 'বোরকা', 'burkha'],
  ['hijab', 'hijab', 'হিজাব', 'hijab'],
  ['abaya', 'abaya', 'আবায়া', 'abaya'],
  ['salwar', 'salwar', 'সালোয়ার', 'salwar'],
  ['kamiz', 'kamiz', 'কামিজ', 'kamiz'],
  ['lehenga', 'lehenga', 'লেহেঙ্গা', 'lehenga'],
  ['gown', 'gown', 'গাউন', 'gown'],
  ['frock', 'frock', 'ফ্রক', 'frock'],
  ['skirt', 'skirt', 'স্কার্ট', 'skirt'],
  ['palazzo', 'palazzo', 'পালাজো', 'palazzo'],
  ['jeans', 'jeans', 'জিন্স', 'jeans'],
  ['pant', 'pant', 'প্যান্ট', 'pants'],
  ['trouser', 'trouser', 'ট্রাউজার', 'trousers'],
  ['jogger', 'jogger', 'জগার', 'joggers'],
  ['jacket', 'jacket', 'জ্যাকেট', 'jacket'],
  ['hoodie', 'hoodie', 'হুডি', 'hoodie'],
  ['blazer', 'blazer', 'ব্লেজার', 'blazer'],
  ['coat', 'coat', 'কোট', 'coat'],
  ['sweater', 'sweater', 'সোয়েটার', 'sweater'],
  ['lungi', 'lungi', 'লুঙ্গি', 'lungi'],
  ['fatua', 'fatua', 'ফতুয়া', 'fatua'],
  ['sherwani', 'sherwani', 'শেরওয়ানি', 'sherwani'],
  ['kurta', 'kurta', 'কুর্তা', 'kurta'],
  ['threepiece', 'threepiece', 'থ্রি-পিস', 'three-piece'],
  ['twopiece', 'twopiece', 'টু-পিস', 'two-piece'],
  ['top', 'top', 'টপ', 'top'],
  ['blouse', 'blouse', 'ব্লাউজ', 'blouse'],
  ['tunic', 'tunic', 'টিউনিক', 'tunic'],
  ['kaftan', 'kaftan', 'কাফতান', 'kaftan'],
  ['jumpsuit', 'jumpsuit', 'জাম্পস্যুট', 'jumpsuit'],
  ['shorts', 'shorts', 'শর্টস', 'shorts'],
  ['cap', 'cap', 'ক্যাপ', 'cap'],
  ['scarf', 'scarf', 'স্কার্ফ', 'scarf'],
  ['dupatta', 'dupatta', 'দুপাট্টা', 'dupatta'],
  ['orna', 'orna', 'ওড়না', 'orna'],
  ['chador', 'chador', 'চাদর', 'shawl'],
  ['dhoti', 'dhoti', 'ধুতি', 'dhoti'],
  ['niqab', 'niqab', 'নিকাব', 'niqab'],
  ['gamchha', 'gamchha', 'গামছা', 'towel'],
  ['koti', 'koti', 'কোটি', 'waistcoat'],
  ['waistcoat', 'waistcoat', 'ওয়েস্টকোট', 'waistcoat'],
  ['pajama', 'pajama', 'পাজামা', 'pajama'],
  ['genji', 'genji', 'গেঞ্জি', 'vest'],
  ['vest', 'vest', 'ভেস্ট', 'vest'],
  ['polo', 'polo', 'পোলো', 'polo'],
  ['sweatshirt', 'sweatshirt', 'সোয়েটশার্ট', 'sweatshirt'],
  ['cardigan', 'cardigan', 'কার্ডিগান', 'cardigan'],
  ['shawl', 'shawl', 'শাল', 'shawl'],
  ['churidar', 'churidar', 'চুড়িদার', 'churidar'],
  ['patiala', 'patiala', 'পাতিয়ালা', 'patiala'],
  ['anarkali', 'anarkali', 'আনারকলি', 'anarkali'],
  ['sharara', 'sharara', 'শারারা', 'sharara'],
  ['gharara', 'gharara', 'ঘারারা', 'gharara'],
  ['achkan', 'achkan', 'আচকান', 'achkan'],
  ['nehru', 'nehru', 'নেহেরু', 'nehru jacket'],
  ['coord', 'coord', 'কো-অর্ড', 'co-ord'],
  ['shoes', 'shoes', 'জুতা', 'shoes'],
  ['bag', 'bag', 'ব্যাগ', 'bag'],
  ['watch', 'watch', 'ঘড়ি', 'watch'],
  ['socks', 'socks', 'মোজা', 'socks'],
  ['tie', 'tie', 'টাই', 'tie'],
  ['belt', 'belt', 'বেল্ট', 'belt'],
  ['sunglass', 'sunglass', 'সানগ্লাস', 'sunglasses'],
  ['perfume', 'perfume', 'পারফিউম', 'perfume'],
];
// [canon, roman, bangla, english]
const COLORS = [
  ['lal', 'lal', 'লাল', 'red'],
  ['sada', 'sada', 'সাদা', 'white'],
  ['kalo', 'kalo', 'কালো', 'black'],
  ['nil', 'nil', 'নীল', 'blue'],
  ['sobuj', 'sobuj', 'সবুজ', 'green'],
  ['holud', 'holud', 'হলুদ', 'yellow'],
  ['olive', 'olive', 'অলিভ', 'olive'],
  ['badami', 'badami', 'বাদামি', 'brown'],
  ['beige', 'beige', 'বেইজ', 'beige'],
  ['maroon', 'maroon', 'মেরুন', 'maroon'],
  ['golapi', 'golapi', 'গোলাপি', 'pink'],
  ['beguni', 'beguni', 'বেগুনি', 'purple'],
];
// [canon, roman, bangla, english]
const SIZES = [
  ['m', 'M', 'M', 'M'],
  ['l', 'L', 'L', 'L'],
  ['xl', 'XL', 'XL', 'XL'],
  ['xxl', 'XXL', 'XXL', 'XXL'],
  ['free', 'free size', 'ফ্রি সাইজ', 'free size'],
];
// [canon, roman, bangla, english]
const OCCASIONS = [
  ['biye', 'biye', 'বিয়ে', 'wedding'],
  ['eid', 'eid', 'ঈদ', 'eid'],
  ['party', 'party', 'পার্টি', 'party'],
  ['office', 'office', 'অফিস', 'office'],
  ['birthday', 'birthday', 'জন্মদিন', 'birthday'],
  ['daily', 'daily', 'প্রতিদিন', 'daily'],
];

// {s} = slot string. Prottek base-er 2-ta kore template, 3 vasha.
const T = {
  price_ask: {
    roman: ['{s} dam koto', '{s} er dam koto'],
    bn: ['{s} এর দাম কত', '{s} দাম কত'],
    en: ['how much is {s}', 'what is the price of {s}'],
  },
  stock_ask: {
    roman: ['{s} ache ki', '{s} stock e ache?'],
    bn: ['{s} কি আছে?', '{s} স্টকে আছে?'],
    en: ['is {s} available in stock', 'do you have {s}'],
  },
  size_ask: {
    roman: ['{s} size ki ache', '{s} er size koto'],
    bn: ['{s} সাইজ কি আছে', '{s} এর সাইজ কত'],
    en: ['what sizes does {s} come in', 'do you have {s} in my size'],
  },
  color_ask: {
    roman: ['{s} ki color ache', '{s} color gulo ki'],
    bn: ['{s} কি কালার আছে', '{s} কালার গুলো কি'],
    en: ['what colors does {s} come in', 'is {s} available in other colors'],
  },
  photo_ask: {
    roman: ['{s} er chobi din', '{s} er pic din'],
    bn: ['{s} এর ছবি দিন', '{s} এর পিক দিন'],
    en: ['send more photos of {s}', 'show me pictures of {s}'],
  },
  order_want: {
    roman: ['{s} order korte chai', '{s} kinte chai ami'],
    bn: ['{s} অর্ডার করতে চাই', '{s} কিনতে চাই আমি'],
    en: ['i want to order {s}', 'i want to buy {s}'],
  },
  fabric_ask: {
    roman: ['{s} kapor kemon', '{s} fabric ki'],
    bn: ['{s} কাপড় কেমন', '{s} ফ্যাব্রিক কি'],
    en: ['what is {s} made of', 'is {s} made of cotton'],
  },
  discount_ask: {
    roman: ['{s} discount ache', '{s} e discount diben'],
    bn: ['{s} ডিসকাউন্ট আছে', '{s} এ ডিসকাউন্ট দিবেন'],
    en: ['is there a discount on {s}', 'any offer on {s}'],
  },
  suggest: {
    roman: ['{s} lagbe amar', '{s} gulo dekhan'],
    bn: ['{s} লাগবে আমার', '{s} গুলো দেখান'],
    en: ['i need {s}', 'show me {s}'],
  },
  trust_ask: {
    roman: ['{s} ki original', '{s} valo hobe to'],
    bn: ['{s} অরিজিনাল তো', '{s} ভালো হবে তো'],
    en: ['is {s} original or copy', 'is {s} good quality'],
  },
  return_ask: {
    roman: ['{s} return kora jabe', '{s} exchange hobe'],
    bn: ['{s} রিটার্ন করা যাবে', '{s} এক্সচেঞ্জ হবে'],
    en: ['can i return {s}', 'can i exchange {s}'],
  },
  gift_ask: {
    roman: ['{s} gift er jonno', '{s} gift dite chai'],
    bn: ['{s} গিফট এর জন্য', '{s} গিফট দিতে চাই'],
    en: ['i want {s} as a gift', 'i want {s} for gifting'],
  },
};
// size_ask-er size+type slot-er jonno alada template ({s}-te size-i ache).
const T_SIZE = {
  roman: ['{s} ache ki', '{s} hobe to'],
  bn: ['{s} কি আছে?', '{s} হবে তো'],
  en: ['do you have {s}', 'is {s} available in stock'],
};
// occasion+type slot-er jonno alada template ({t}=type, {o}=occasion).
const T_OCC = {
  suggest: {
    roman: ['{o} er jonno {t} lagbe', '{o} te {t} dekhan'],
    bn: ['{o} এর জন্য {t} লাগবে', '{o} তে {t} দেখান'],
    en: ['i need {t} for {o}', 'show me {t} for {o}'],
  },
  order_want: {
    roman: ['{o} er jonno {t} kinte chai', '{o} er jonno {t} order korte chai'],
    bn: ['{o} এর জন্য {t} কিনতে চাই', '{o} এর জন্য {t} অর্ডার করতে চাই'],
    en: ['i want to buy {t} for {o}', 'i want to order {t} for {o}'],
  },
};

const TYPE_BASES = Object.keys(T);
const LANGS = ['roman', 'bn', 'en'];
const SLOT_IDX = { roman: 1, bn: 2, en: 3 };

const ROUND8 = {};
const MICRO_BASE = {};
function add(base, key, examples) {
  const set = new Set(ROUND8[key] || []);
  for (const e of examples) set.add(e);
  ROUND8[key] = [...set];
  MICRO_BASE[key] = base;
}

for (const base of TYPE_BASES) {
  for (const ty of TYPES) {
    for (const lang of LANGS) {
      const s = ty[SLOT_IDX[lang]];
      const key = `${base}__${ty[0]}__${lang}`;
      add(base, key, T[base][lang].map(t => t.replaceAll('{s}', s)));
    }
  }
}
// color+type (daam/stock/suggest/order — sobcheye beshi jiggasa hoy).
for (const base of ['price_ask', 'stock_ask', 'suggest', 'order_want']) {
  for (const ty of TYPES) {
    for (const co of COLORS) {
      for (const lang of LANGS) {
        const s = `${co[SLOT_IDX[lang]]} ${ty[SLOT_IDX[lang]]}`;
        const key = `${base}__${ty[0]}__${co[0]}__${lang}`;
        add(base, key, T[base][lang].map(t => t.replaceAll('{s}', s)));
      }
    }
  }
}
// size+type.
for (const ty of TYPES) {
  for (const sz of SIZES) {
    for (const lang of LANGS) {
      const s = `${ty[SLOT_IDX[lang]]} ${sz[SLOT_IDX[lang]]}`;
      const key = `size_ask__${ty[0]}__${sz[0]}__${lang}`;
      add('size_ask', key, T_SIZE[lang].map(t => t.replaceAll('{s}', s)));
    }
  }
}
// occasion+type.
for (const base of ['suggest', 'order_want']) {
  for (const ty of TYPES) {
    for (const oc of OCCASIONS) {
      for (const lang of LANGS) {
        const key = `${base}__${ty[0]}__${oc[0]}__${lang}`;
        add(base, key, T_OCC[base][lang].map(t => t.replaceAll('{t}', ty[SLOT_IDX[lang]]).replaceAll('{o}', oc[SLOT_IDX[lang]])));
      }
    }
  }
}

const intentCount = Object.keys(ROUND8).length;
const exampleCount = Object.values(ROUND8).reduce((a, v) => a + v.length, 0);
console.log('micro intents:', intentCount);
console.log('micro examples:', exampleCount);
console.log('types:', TYPES.length, 'colors:', COLORS.length, 'sizes:', SIZES.length, 'occasions:', OCCASIONS.length);

const out = `// GENERATED — haat diye bodle na. Source: scripts/gen-round8.js
// ROUND8 micro-intents: base intent × type/color/size/occasion × vasha.
// Prottek-ti asol classifier entry (2-ta kore example). brain-local.js
// egulo-ke INTENTS-e merge kore; classify() top micro-intent dey,
// askLocal baseIntentOf() diye base-e map kore handler chalay.
module.exports = {
  ROUND8: ${JSON.stringify(ROUND8)},
  MICRO_BASE: ${JSON.stringify(MICRO_BASE)},
  ROUND8_STATS: { microIntents: ${intentCount}, microExamples: ${exampleCount} },
};
`;
fs.writeFileSync(path.join(__dirname, '..', 'brain-local-round8.js'), out);
console.log('wrote brain-local-round8.js,', (out.length / 1024).toFixed(0), 'KB');
