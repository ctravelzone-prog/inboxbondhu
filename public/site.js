/* AI Inbox Flow public site JS — vanilla, no build step.
   Brand name comes ONLY from /api/config (never hardcoded in logic).
   BN/EN toggle: EN strings live here; BN is the original HTML (restored on toggle back). */
'use strict';

function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

/* ---------- Brand from config ---------- */
function splitWordmark(name) {
  // "InboxBondhu" -> ["Inbox","Bondhu"]; "AI Inbox Flow" -> ["AI","Inbox Flow"]; fallback: whole name
  const m = String(name || '').match(/^([A-Z][a-z]+)([A-Z][a-zA-Z]*)$/);
  if (m) return [m[1], m[2]];
  const sp = String(name || '').indexOf(' ');
  if (sp > 0) return [name.slice(0, sp), name.slice(sp + 1)];
  return [name, ''];
}
async function loadBrand() {
  let name = 'AI Inbox Flow', tagline = 'Sob inbox ek jaygay';
  try {
    const r = await fetch('/api/config');
    if (r.ok) {
      const d = await r.json();
      if (d.brandName) name = d.brandName;
      if (d.tagline) tagline = d.tagline;
    }
  } catch (e) { /* offline — fallback name */ }
  const [a, b] = splitWordmark(name);
  const mark = b ? '<span class="lime-part">' + esc(a) + '</span>' + esc(b) : esc(name);
  ['siteWordmark', 'footerWordmark', 'authWordmark'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = mark;
  });
  $$('.foot-brand').forEach(el => { el.textContent = name; });
  const tag = $('#siteTagline'); if (tag) tag.textContent = tagline;
  return name;
}

/* ---------- BN / EN toggle (landing) ---------- */
const I18N_EN = {
  navHow: 'How it works', navFeatures: 'Features', navPricing: 'Pricing', navFaq: 'FAQ',
  navLogin: 'Log In', navStart: 'Start free',
  heroEyebrow: 'AI AGENT FOR FACEBOOK, INSTAGRAM &amp; WHATSAPP',
  heroH1: 'You run the business.<br>The AI handles the <span class="lime">hassle.</span>',
  heroSub: 'It talks to your customers on Facebook Messenger, Instagram, your website and WhatsApp — takes orders and gets them ready for the courier.',
  heroBtn1: 'Start free', heroBtn2: 'Ask us in live chat',
  heroFine: 'No monthly fee · No card needed · <b>৳50 free credit</b>',
  chip1: '98% answered in under 5 seconds', chip2: '24/7, even at 3 a.m.', chip3: 'Order sync, 0 mistakes',
  stat1v: '24/7', stat1l: 'the AI is always online',
  stat2v: '2 sec', stat2l: 'what a customer waits',
  stat3v: '40–60%', stat3l: 'fewer orders cancelled',
  stat4v: '2×', stat4l: 'monthly review in 2 seconds',
  chEyebrow: 'CHANNELS · ONE AI', chTitle: 'The same AI, everywhere',
  ch1: 'Messages, comments, photos, voice notes — it understands all',
  ch2: 'Replies in DMs and comments, shows products with tags',
  ch3: 'Put chat on your site — it takes orders too',
  ch4: 'Sends orders, reminders and offers',
  jTitle: 'How one order travels',
  j1t: 'Customer sends a product', j1d: 'Asks the price — the AI answers, in text, photo or voice note.',
  j2t: 'The AI takes the order', j2d: 'Ordered before? The AI remembers. Confirms it, then waits for your approval.',
  j3t: 'You approve it', j3d: 'One click to approve. Stop it if you want — the AI goes no further.',
  j4t: 'Sent to courier', j4d: 'Booking number, tracking link, delivery charge and return policy — all in one place. Your team only packs.',
  j5t: 'Order confirmed from a voice note', j5d: 'No typing — the customer says name, number and address in a voice note. The AI understands, confirms the order and sends a receipt at your catalogue price. It understands Bangla written in English letters, and replies in Bangla.',
  j6t: 'Delivery updates on their own', j6d: 'No more phone calls — ask "where is my parcel?" and the AI tells you.',
  j7t: 'Done? Order again', j7d: 'Asks for a review, sends reminders, orders again — 40–60% fewer cancellations.',
  dbTitle: 'Your dashboard, inside the chat',
  dbMore: 'What else it can do besides talking',
  db1t: 'Your catalogue', db1d: 'The AI knows your product photos, prices, sizes and stock — never a wrong price',
  db2t: 'Order book', db2d: 'Every order in one place — approval, courier, payment, delivery',
  db3t: 'AI assistant', db3d: 'Sits beside the chat and helps your team',
  db4t: 'Reports', db4d: 'How many messages today, how many orders, what sold — monthly review in 2 seconds',
  db5t: 'Leads, your way', db5d: 'See new customers separately, send them offers',
  ftTitle: 'Everything it can do',
  f1t: 'Replies on every channel', f1d: 'Messenger, Instagram, WhatsApp, Website — one AI',
  f2t: 'Recognises products from photos', f2d: 'Photos, live screenshots, videos — matches from your catalogue',
  f3t: 'Takes orders', f3d: 'Takes name, phone and address, confirms the order, sends the bill',
  f4t: 'Understands voice notes', f4d: 'Takes orders from voice notes — name, phone, address',
  f5t: 'Bangla, English, Banglish', f5d: 'Speaks all three, replies in Bangla',
  f6t: 'Hands over to a human', f6d: 'One click and the chat goes to your team',
  f7t: 'Sends reminders', f7d: 'Politely, once only — never to those who should not be messaged',
  f8t: 'Call Desk (phone team)', f8d: 'Call list, call records — the phone team in one place',
  f9t: 'Learns your rules', f9d: 'Write a rule in your own words — the AI learns it',
  f10t: 'With your team', f10d: 'Unlimited teammates, assign, notes, tickets',
  f11t: 'Your data stays yours', f11d: 'Customer data is never sold; deleted when you delete it',
  f12t: 'No monthly fee', f12d: 'Costs ৳1–2 per customer you talk to',
  adTitle: 'Agent Desk — your AI team', adSub: 'Your team and the AI work together.',
  ad1t: 'See how your agent works', ad1d: 'Thumbs-down a wrong reply and the AI finds the mistake itself and fixes only that spot. Thumbs-up teaches it. Write a rule in your own words — the agent writes it, tests it, and goes live only when you say yes.',
  ad2t: 'Call Desk — your phone team', ad2d: 'Call list, caller number hidden, the day\u2019s work, call records — all in one place.',
  svTitle: 'Not just shops — service businesses too',
  sv1t: 'Appointment booking', sv1d: 'Customers book a time themselves — the AI confirms it',
  sv2t: 'Told in advance', sv2d: 'Sends a reminder before the booking, so nobody forgets',
  sv3t: 'Coaching, clinic, salon, travel agency, lawyer', sv3d: 'Works for any service business',
  cpTitle: 'Moderator or AI?',
  cpMod: 'Moderator',
  cp1: 'Cost', cp2: 'Night messages', cp3: 'How many at once', cp4: 'Wrong price', cp5: 'Holidays',
  cpVerdict: 'AI is not a replacement for a moderator — <span class="lime">it makes the moderator stronger.</span>',
  prTitle: 'How much does it cost? Simple math.',
  prSub: 'Cheaper than a moderator, and does 10× more work.',
  prOne: 'One simple number',
  prBig: 'Cost of talking to<br>one customer',
  prNote: 'No monthly fee, no contract, no hidden charges.',
  prInc: 'Included: <b>Unlimited products · Unlimited teammates · Every channel · Every feature</b>',
  prTop: '৳50 free credit (on signup), first top-up from ৳1,000, later top-ups ৳2,000.',
  prCta: 'Start today — ৳50 free credit, no card',
  zrTitle: 'Zero risk',
  zr1: 'Never a wrong price — price comes from the catalogue',
  zr2: 'Never sends an order without your approval',
  zr3: 'A human takes over in one click',
  zr4: 'Your data is yours, never sold',
  dtTitle: 'Your data, your rules',
  dt1: 'Your customer data is yours',
  dt2: 'Never shared with Meta',
  dt3: 'Deleted when you delete it',
  dt4: 'Servers encrypted — kept safe',
  stTitle: 'How long to start? 30 minutes',
  st1t: 'Sign up', st2t: 'Connect your Facebook page', st3t: 'Add products', st4t: 'Teach the AI', st5t: 'Live (switch on)',
  stNote: 'Need help with setup? Our team will do it for you — free.',
  fqTitle: 'Want to know more?',
  ctaTitle: 'Start today — <span class="lime">৳50 free credit</span>, no card needed.',
  ctaSub: 'Your AI agent will be live in 30 minutes.',
  ctaBtn1: 'Start free', ctaBtn2: 'Ask us in live chat',
  footNote: 'Sob inbox ek jaygay — your business\u2019s AI agent.',
  footProduct: 'Product', footCompany: 'Company', footLegal: 'Legal',
  hpTitle: 'Help & contact',
  hpBody: 'The Help page answers 149 questions, and our AI agent in live chat usually answers within a minute.',
  hpBtn: 'Open Help page',
};
let currentLang = 'bn';
function applyLang(lang) {
  currentLang = lang;
  $$('#langToggle button').forEach(b => b.classList.toggle('active', b.dataset.lang === lang));
  $$('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    if (!el.dataset.orig) el.dataset.orig = el.innerHTML;
    if (lang === 'en' && I18N_EN[key] !== undefined) el.innerHTML = I18N_EN[key];
    else el.innerHTML = el.dataset.orig;
  });
  // FAQ answers follow the language too
  if (window.__renderFaq) window.__renderFaq(lang);
  document.documentElement.lang = lang === 'en' ? 'en' : 'bn';
}

/* ---------- Landing FAQ (10 questions) ---------- */
const FAQ = [
  { q: 'মাসিক ফি আছে?', qe: 'Is there a monthly fee?',
    a: 'না, মাসিক ফি নেই। প্রতি গ্রাহকের সাথে কথা বলার খরচ ৳১–২। সাইন আপে ৳৫০ ফ্রি ক্রেডিট — কার্ড লাগে না।',
    ae: 'No, there is no monthly fee. It costs ৳1–2 per customer you talk to. ৳50 free credit on signup — no card needed.' },
  { q: 'WhatsApp-এর জন্য আলাদা খরচ আছে?', qe: 'Is there a separate cost for WhatsApp?',
    a: 'WhatsApp-এর জন্য Billing স্ক্রিনে আলাদা করে টাকা দিতে হয়।',
    ae: 'WhatsApp is charged separately on the Billing screen.' },
  { q: 'AI কি ভুল দাম বলবে?', qe: 'Will the AI give a wrong price?',
    a: 'না। দাম আসে শুধু আপনার নিজের ক্যাটালগ থেকে — দাম বানিয়ে বলা নিষেধ। যা জানে না, সেটা "জেনে জানাচ্ছি" বলে টিমকে জানায়।',
    ae: 'No. Prices come only from your own catalogue — inventing a price is forbidden. What it does not know, it says "let me check" and tells the team.' },
  { q: 'আমার Facebook পাসওয়ার্ড দিতে হবে?', qe: 'Do I have to give my Facebook password?',
    a: 'না। অফিসিয়াল Meta API দিয়ে কানেক্ট হয় — Facebook পাসওয়ার্ড কখনো চাওয়া হয় না, স্টোরও করা হয় না।',
    ae: 'No. It connects through the official Meta API — your Facebook password is never asked for or stored.' },
  { q: 'গ্রাহক জানবে যে AI কথা বলছে?', qe: 'Will the customer know it is AI talking?',
    a: 'AI মানুষের মতো কথা বলে — সালাম দেয়, নাম ধরে ডাকে, Sir/Ma\u2019am ঠিক মতো বলে। দরকার হলে চ্যাট এক ক্লিকে টিমের হাতে চলে যায়।',
    ae: 'The AI talks like a person — greets, uses the name, says Sir/Ma\u2019am correctly. When needed, the chat goes to your team in one click.' },
  { q: 'রাতে বা ছুটির দিনে চলবে?', qe: 'Does it work at night or on holidays?',
    a: 'হ্যাঁ — ২৪/৭। রাত ৩টাতেও উত্তর দেয়, ছুটির দিনেও।',
    ae: 'Yes — 24/7. It answers even at 3 a.m., and on holidays too.' },
  { q: 'একসাথে অনেক গ্রাহক সামলাতে পারে?', qe: 'Can it handle many customers at once?',
    a: 'হ্যাঁ — একসাথে শত শত গ্রাহকের সাথে কথা বলতে পারে।',
    ae: 'Yes — it can talk to hundreds of customers at the same time.' },
  { q: 'মডারেটর রাখব, নাকি AI?', qe: 'Should I keep a moderator, or use AI?',
    a: 'AI মডারেটরের বদলি নয় — মডারেটরকে শক্তিশালী করে। মডারেটর ৳১৫,০০০/মাসে ১ জনকে সামলায়, AI ৳১–২/গ্রাহকে শত শত জনকে।',
    ae: 'AI is not a replacement for a moderator — it makes the moderator stronger. A moderator handles 1 person at ৳15,000/month; the AI handles hundreds at ৳1–2 per customer.' },
  { q: 'ডেটা কোথায় থাকে?', qe: 'Where does the data live?',
    a: 'আপনার গ্রাহকের তথ্য আপনারই — Meta-র সাথে শেয়ার হয় না, ডিলিট করলে মুছে যায়, সার্ভার এনক্রিপ্টেড।',
    ae: 'Your customer data is yours — never shared with Meta, deleted when you delete it, servers encrypted.' },
  { q: 'থামাতে বা বন্ধ করতে চাইলে?', qe: 'What if I want to pause or stop?',
    a: 'যেকোনো সময় থামাতে পারবেন। অ্যাকাউন্ট বন্ধ করলে ডেটা ডিলিটের অনুরোধে ৩০ দিনের মধ্যে মুছে যায়।',
    ae: 'You can pause any time. If you close the account, your data is deleted within 30 days of your request.' },
];
function renderFaq(lang) {
  const box = $('#faqList');
  if (!box) return;
  const en = lang === 'en';
  box.innerHTML = FAQ.map((f, i) => `
    <div class="faq-item">
      <button class="faq-q" type="button" data-faq="${i}"><span>${esc(en ? f.qe : f.q)}</span><span class="faq-sign">+</span></button>
      <div class="faq-a" hidden><p>${esc(en ? f.ae : f.a)}</p></div>
    </div>`).join('');
  $$('.faq-q', box).forEach(btn => btn.addEventListener('click', () => {
    const item = btn.closest('.faq-item');
    const ans = $('.faq-a', item);
    const open = ans.hidden;
    $$('.faq-a', box).forEach(a => { a.hidden = true; });
    $$('.faq-sign', box).forEach(s => { s.textContent = '+'; });
    ans.hidden = !open;
    $('.faq-sign', btn).textContent = open ? '−' : '+';
  }));
}
window.__renderFaq = renderFaq;

/* ---------- Help FAB ---------- */
function initHelpFab() {
  const fab = $('#helpFab'), panel = $('#helpPanel'), close = $('#helpPanelClose');
  if (!fab || !panel) return;
  fab.addEventListener('click', () => { panel.hidden = !panel.hidden; });
  if (close) close.addEventListener('click', () => { panel.hidden = true; });
}

/* ---------- Hamburger (mobile nav) ---------- */
function initHamburger() {
  const btn = $('#hamburger'), nav = $('#siteNav');
  if (!btn || !nav) return;
  btn.addEventListener('click', () => {
    const open = nav.style.display === 'flex';
    nav.style.display = open ? '' : 'flex';
    nav.style.cssText = open ? '' : 'display:flex;position:absolute;top:64px;left:0;right:0;background:#0E0F10;flex-direction:column;padding:16px 20px;gap:14px;border-bottom:1px solid #232527';
  });
  $$('a', nav).forEach(a => a.addEventListener('click', () => { nav.style.display = ''; nav.style.cssText = ''; }));
}

/* ---------- Recharge chips ---------- */
function initChips() {
  $$('.recharge-chips .chip').forEach(c => c.addEventListener('click', () => {
    $$('.recharge-chips .chip').forEach(x => x.classList.remove('sel'));
    c.classList.add('sel');
  }));
}

/* ---------- Info pages (pages.html router) ---------- */
const HELP_TOPICS = [
  { name: 'এই সিস্টেম কী', count: 7, qs: [
    ['এই সিস্টেম আসলে কী?', 'এই সিস্টেম আপনার ব্যবসাকে একজন AI এজেন্ট দেয়, যে দিন-রাত আপনার গ্রাহকদের উত্তর দেয় — Facebook Messenger, Instagram, আপনার Facebook পেজের পোস্টের কমেন্ট, আপনার নিজের ওয়েবসাইটের চ্যাট, আর WhatsApp-এ। সে প্রোডাক্ট দেখায়, বুকিংয়ের অনুরোধ নেয়, অর্ডারও নেয় — অর্ডার খাতায়, যেখান থেকে আপনার টিম অনুমোদন করে পাঠায়। খরচ হয় আগে থেকে কেনা ক্রেডিট থেকে; মাসিক ফি নেই।'],
    ['এটা কি মেনু আর কিওয়ার্ডের চ্যাটবট?', 'না। এটা কিওয়ার্ড মিলিয়ে উত্তর দেয় না — গ্রাহকের কথা বুঝে উত্তর দেয়, ছবি আর ভয়েস নোটও বোঝে, আর আপনার ক্যাটালগ থেকে দাম নেয়।'],
    ['কোন ধরনের ব্যবসার জন্য?', 'Facebook পেজের দোকান, ছোট ব্যবসা, কোচিং, ক্লিনিক, সেলুন, ট্রাভেল এজেন্সি, আইনজীবী — যারা প্রতিদিন গ্রাহকের মেসেজের উত্তর দিতে দিতে ক্লান্ত, তাদের জন্য।'],
    ['এই সিস্টেম কী কী করে না?', 'দাম বানিয়ে বলে না, আপনার অনুমোদন ছাড়া অর্ডার পাঠায় না, ডিসকাউন্ট নিজে থেকে দেয় না, আর আপনার ডেটা বিক্রি করে না।'],
  ]},
  { name: 'কোথায় কোথায় উত্তর দেয়', count: 11, qs: [
    ['Facebook পোস্টের কমেন্টের উত্তর দেয়?', 'হ্যাঁ — কমেন্টে নাম ধরে উত্তর দেয়, প্রোডাক্টের carousel ইনবক্সে পাঠায়। কেউ সাড়া না দিলে পরে ওই কমেন্টেই আরেকবার মনে করিয়ে দেয়।'],
    ['WhatsApp-এর জন্য কি নতুন নম্বর বা Business API লাগে?', 'WhatsApp চালু করতে Billing স্ক্রিনে আলাদা করে চালু করতে হয়। বিস্তারিত Help-এর WhatsApp অংশে আছে।'],
    ['মোবাইল অ্যাপ আছে?', 'ড্যাশবোর্ড মোবাইলে চলে — ফোন থেকেই ইনবক্স, অর্ডার আর টিম সামলানো যায়।'],
    ['Chrome এক্সটেনশনটা কী করে?', 'Meta Business Suite-এর ভেতরে বসে কাজ করে — চ্যাটের পাশে history summary, reply draft, manual takeover/handback, আর desktop notification দেয়।'],
  ]},
  { name: 'কীভাবে কথা বলে, কীভাবে শেখে', count: 15, qs: [
    ['দাম বা ডিসকাউন্ট নিজে থেকে বানিয়ে বলবে না তো?', 'না — দাম আসে শুধু আপনার ক্যাটালগ থেকে। ডিসকাউন্ট নিজে থেকে দেয় না। যা জানে না, সেটা "জেনে জানাচ্ছি" বলে টিমকে জানায়।'],
    ['AI আমার প্রোডাক্ট জানবে কীভাবে?', 'আপনি প্রোডাক্ট যোগ করবেন — লিংক, Facebook পোস্ট, Excel, বা ছবি থেকে। ছবি, দাম, সাইজ, স্টক — সব AI জানে।'],
    ['AI কখন চ্যাট মানুষের হাতে দেয়?', 'রাগী গ্রাহক, জটিল প্রশ্ন, বা আপনি "." লিখলে — AI চুপ হয়ে চ্যাট টিমের হাতে দেয়। আরেকটা "." লিখলে আবার এজেন্টের হাতে ফেরে।'],
    ['ভুল উত্তরে কী করব?', 'Thumbs-down দিন আর মুখে কারণটা বলুন — AI নিজে ভুলের জায়গা খুঁজে শুধু ওই জায়গা ঠিক করে। ভালো উত্তরে thumbs-up দিন।'],
  ]},
  { name: 'প্রোডাক্ট ও ক্যাটালগ', count: 11, qs: [
    ['ছবি দিয়ে প্রোডাক্ট চেনে কীভাবে?', 'গ্রাহকের পাঠানো ছবি, লাইভ স্ক্রিনশট, বা মোবাইলের ছবি থেকে ক্যাটালগ মিলিয়ে দেয়। নিশ্চিত না হলে কাছাকাছি কয়টা দেখিয়ে জিজ্ঞেস করে।'],
    ['প্রোডাক্টের দাম বদলালে কী হয়?', 'দাম বদলালে Save Reply-গুলোতে নোট আসে — যাতে পুরনো দাম কেউ না বলে।'],
    ['সাইজ চার্ট দেখাতে পারে?', 'হ্যাঁ — প্রোডাক্টের সাইজ চার্ট Save Reply-তে রেখে দিলে গ্রাহক চাইলেই দেখায়।'],
  ]},
  { name: 'অর্ডার, পেমেন্ট ও ডেলিভারি', count: 20, qs: [
    ['AI কি নিজে থেকেই অর্ডার নিতে পারে?', 'হ্যাঁ — নাম, ফোন, ঠিকানা নিয়ে অর্ডার নেয়, বিল পাঠায়। তবে আপনার অনুমোদন ছাড়া কুরিয়ারে পাঠায় না।'],
    ['কোন কুরিয়ারের সাথে কাজ করে? পার্সেল কে বুক করে?', 'কুরিয়ার বুকিং এক ক্লিকে হয় — বুকিং নম্বর, ট্র্যাকিং লিংক, ডেলিভারি চার্জ সব এক জায়গায় থাকে।'],
    ['"আমার পার্সেল কই?" — কে উত্তর দেবে?', 'AI নিজে বলে দেয় — ট্র্যাকিং লিংকসহ, ফোন করে জানতে হয় না।'],
    ['COD আর bKash কীভাবে হয়?', 'COD available। bKash-এ টাকা পাঠালে ১১ ডিজিট ঠিক আছে কিনা AI চেক করে — ডিজিট কম থাকলে সতর্ক করে দেয়।'],
    ['অর্ডার এডিট করা যায়?', 'Pending অর্ডার এজেন্ট নিজে বদলাতে পারে। Approve হয়ে গেলে এজেন্ট শুধু অনুরোধ লিখে টিমকে জানায়, নিজে বদলায় না।'],
  ]},
  { name: 'সার্ভিস ব্যবসা ও বুকিং', count: 6, qs: [
    ['AI কি নিজেই অ্যাপয়েন্টমেন্ট বুক করে দেয়?', 'হ্যাঁ — কোচিং, ক্লিনিক, সেলুন, ট্রাভেল এজেন্সি, আইনজীবী — গ্রাহক সময় বুক করলে AI কনফার্ম করে, আগে রিমাইন্ডারও পাঠায়।'],
    ['বুকিংয়ের আগে জানিয়ে দেয়?', 'হ্যাঁ — বুকিংয়ের আগে রিমাইন্ডার পাঠায়, যাতে কেউ ভুলে না যায়।'],
  ]},
  { name: 'আপনার টিম ও ড্যাশবোর্ড', count: 14, qs: [
    ['টিমমেট কতজন যোগ করা যায়?', 'সীমাহীন — যতজন খুশি। প্রত্যেকের রোল আর অ্যাসাইনমেন্ট আলাদা করে দেওয়া যায়।'],
    ['ড্যাশবোর্ডে কী কী আছে?', 'চ্যাট লিস্ট + খোলা চ্যাট + পাশে AI সহকারী প্যানেল, অর্ডার খাতা, প্রোডাক্ট/ক্যাটালগ, লিড, রিপোর্ট, বিলিং, টিম — সব এক জায়গায়।'],
    ['AI সহকারী কী করে?', 'চ্যাটের পাশে বসে টিমকে সাহায্য করে — এক ক্লিকে পুরো কথোপকথনের summary, চ্যাট ঘেঁটে প্রশ্নের উত্তর, আর পরের reply-র draft লিখে দেয়। নিজে থেকে কিছু পাঠায় না।'],
  ]},
  { name: 'Call Desk — আপনার কল টিম', count: 18, qs: [
    ['Call Desk কী, আর এটা কাদের জন্য?', 'ফোনের টিমের জন্য — কল তালিকা, কলারের নম্বর দেখে না, সারাদিনের কাজ, কল রেকর্ড — সব এক জায়গায়।'],
    ['কল রেকর্ড থাকে?', 'হ্যাঁ — প্রতিটা কলের রেকর্ড থাকে, কে কী বললো পরে দেখা যায়।'],
  ]},
  { name: 'খরচ', count: 14, qs: [
    ['মাসিক ফি বা চুক্তি আছে?', 'না — মাসিক ফি নেই, চুক্তি নেই, লুকানো চার্জ নেই।'],
    ['AI-এর একটা উত্তরে কত খরচ?', 'গড়ে প্রতি গ্রাহকের সাথে কথা বলার খরচ ৳১–২। Save Reply-তে উত্তর একদম ফ্রি — কোনো AI খরচ নেই।'],
    ['প্রথম রিচার্জ কত?', 'প্রথম রিচার্জ ৳১,০০০ থেকে শুরু, পরের রিচার্জ ৳২,০০০। রিচার্জ ৳৫০০ / ৳১,০০০ / ৳২,০০০ / ৳৫,০০০।'],
    ['ফ্রি ক্রেডিট কত?', 'সাইন আপে ৳৫০ ফ্রি ক্রেডিট — কার্ড লাগে না।'],
  ]},
  { name: 'শুরু করা', count: 12, qs: [
    ['শুরু করতে কী কী লাগবে?', 'সাইন আপ (৫ মিনিট), Facebook পেজ যুক্ত করা (১০ মিনিট), প্রোডাক্ট যোগ করা (১০ মিনিট), AI শেখানো (৫ মিনিট) — মোট ৩০ মিনিট।'],
    ['আমার Facebook পাসওয়ার্ড দিতে হবে?', 'না — অফিসিয়াল Meta API দিয়ে কানেক্ট হয়, পাসওয়ার্ড কখনো চাওয়া হয় না।'],
    ['আগে একটা ডেমো দেখা যায়?', 'হ্যাঁ — ডেমো লগইন দিয়ে ড্যাশবোর্ড ঘুরে দেখা যায়। লগইন পেজেই ডেমো তথ্য দেওয়া আছে।'],
    ['Meta-র ২৪ ঘণ্টার নিয়মটা কী?', 'Meta-র নিয়মে গ্রাহকের শেষ মেসেজের ২৪ ঘণ্টার মধ্যে উত্তর দিতে হয় — এর পর শুধু নির্দিষ্ট ধরনের মেসেজ পাঠানো যায়। AI এই নিয়ম মেনে চলে।'],
  ]},
  { name: 'আপনার ডেটা', count: 8, qs: [
    ['আমার ডেটা মুছে ফেলতে চাইলে?', 'সাপোর্টে "Delete my data" লিখে মেইল করুন, বা অ্যাপের ভেতর থেকে অনুরোধ করুন — ৩০ দিনের মধ্যে অ্যাকাউন্ট, প্রোডাক্ট, কথোপকথন, অর্ডার, বিলিং ইতিহাস মুছে যায়।'],
    ['আমার ডেটা বিক্রি হয়?', 'না — আপনার গ্রাহকের তথ্য আপনারই, বিক্রি হয় না।'],
  ]},
  { name: 'রিমাইন্ডার ও অফার পাঠানো', count: 4, qs: [
    ['ফলো-আপ কে ঠিক করে?', 'ফলো-আপ ইঞ্জিন নিজেই ঠিক করে কাকে, কখন, কী বলা ভালো — ভদ্রভাবে, একবারই। যাদের do-not-contact, তাদের কিছু যায় না।'],
    ['অফার ব্রডকাস্ট কীভাবে?', 'গত ২৪ ঘণ্টায় যারা মেসেজ করেছে, তাদের একসাথে অফার পাঠানো যায় — যেমন ১২ ঘণ্টার ফ্রি ডেলিভারি। উত্তর দিলে এজেন্ট নিজেই বোঝে অফারটা কার জন্য।'],
  ]},
  { name: 'সাহায্য', count: 9, qs: [
    ['উত্তর না পেলে কী করব?', 'লাইভ চ্যাটে জিজ্ঞেস করুন — আমাদের AI এজেন্ট সাধারণত এক মিনিটের মধ্যে উত্তর দেয়। মানুষ চাইলে বলুন, টিমের কেউ সাহায্য করবে।'],
    ['সেটআপে সাহায্য লাগলে?', 'আমাদের টিম সেটআপ করে দেবে — ফ্রি।'],
  ]},
];

const PAGES = {
  '/about': { title: 'About us', html: `
    <h1>আমরা এমন একটা টিম, যারা ছোট ব্যবসাকে বড় হতে দেখতে চায়।</h1>
    <p class="lead">বাংলাদেশের ছোট ব্যবসা, ফেসবুক পেজের দোকান, কোচিং, ক্লিনিক — যারা প্রতিদিন গ্রাহকের মেসেজের উত্তর দিতে দিতে ক্লান্ত, তাদের জন্য এই সিস্টেম বানানো হয়েছে।</p>
    <div class="stats-grid" style="margin:28px 0;text-align:left">
      <div class="stat"><b>২৪/৭</b><span>AI সবসময় অনলাইন</span></div>
      <div class="stat"><b>২ সেকেন্ড</b><span>গ্রাহকের অপেক্ষা</span></div>
      <div class="stat"><b>৪০–৬০%</b><span>অর্ডার বাতিল কমে</span></div>
      <div class="stat"><b>৳১–২</b><span>প্রতি গ্রাহকের খরচ</span></div>
    </div>
    <h2>আমরা কী বিশ্বাস করি</h2>
    <ul><li>ছোট ব্যবসারও বড় টিমের মতো সুবিধা পাওয়া উচিত</li><li>AI মানুষের বদলি নয়, মানুষের সাহায্যকারী</li><li>দাম সোজা হওয়া উচিত — লুকানো চার্জ নয়</li><li>আপনার ডেটা আপনারই</li><li>বাংলা ভাষা প্রথম</li></ul>
    <h2>আমরা কারা</h2>
    <p>আমরা ঢাকায় বসে কাজ করি — ছোট একটা টিম, যারা নিজেরাই ছোট ব্যবসা চালিয়েছে।</p>
    <h2>কথা বলতে চান?</h2>
    <p>যোগাযোগের জন্য <a href="/help">Help পেজ</a> দেখুন — আমরা সাধারণত এক দিনের মধ্যে উত্তর দিই।</p>
    <div class="btn-row" style="margin-top:20px"><a class="btn" href="/signup">ফ্রি শুরু করুন</a></div>` },
  '/help': { title: 'সব প্রশ্নের উত্তর', html: '__HELP__' },
  '/careers': { title: 'ক্যারিয়ার', html: `
    <p class="eyebrow">CAREERS · JOIN THE TEAM</p>
    <h1>আমাদের সাথে কাজ করুন</h1>
    <p class="lead">ছোট ব্যবসার জন্য কিছু বানানো — এই কাজটা আমাদের কাছে শুধু চাকরি নয়।</p>
    <h2>কেন আমাদের সাথে কাজ করবেন</h2>
    <ul><li>ছোট টিম, বড় প্রভাব</li><li>দূর থেকে কাজ</li><li>শেখার সুযোগ</li><li>ন্যায্য বেতন</li></ul>
    <h2>খোলা পদ</h2>
    <div class="card"><h3>Support Agent</h3><p class="muted">ফুল-টাইম, ঢাকা (হাইব্রিড) · বেতন: আলোচনা সাপেক্ষে</p>
    <p>গ্রাহকদের সাহায্য করা, লাইভ চ্যাটে উত্তর দেওয়া, সমস্যা সমাধান করা।</p>
    <p><strong>যা লাগবে:</strong> বাংলা ও ইংরেজিতে ভালো লেখা, Facebook Messenger ব্যবহারের অভিজ্ঞতা, ধৈর্য আর বন্ধুত্বপূর্ণ মনোভাব।</p>
    <div class="btn-row"><a class="btn" href="/help">আবেদন করুন</a></div></div>
    <p style="margin-top:20px">এই মুহূর্তে আপনার পদের বিজ্ঞাপন নেই? তবুও <a href="/help">Help পেজে</a> লিখুন।</p>` },
  '/partners': { title: 'Partner Program', html: `
    <p class="eyebrow">PARTNER PROGRAM</p>
    <h1>অন্যদের সাহায্য করুন, আর আয় করুন</h1>
    <p class="lead">আপনার পরিচিত ব্যবসাকে আমাদের কথা বলুন — তারা সাইন আপ করলে আপনি পাবেন তাদের খরচের ২%।</p>
    <h2>কীভাবে কাজ করে</h2>
    <div class="timeline" style="grid-template-columns:repeat(3,1fr)">
      <div class="t-step"><div class="t-num">১</div><h3 style="font-size:17px">আপনার লিংক শেয়ার করুন</h3></div>
      <div class="t-step"><div class="t-num">২</div><h3 style="font-size:17px">তারা সাইন আপ করে</h3></div>
      <div class="t-step"><div class="t-num">৩</div><h3 style="font-size:17px">আপনি ২% পান — যতদিন তারা ব্যবহার করে</h3></div>
    </div>
    <h2>কত পাবেন</h2>
    <p>তারা ৳১,০০০ খরচ করলে আপনি পাবেন ৳২০ · তারা ৳১০,০০০ খরচ করলে ৳২০০ · তারা ৳৫০,০০০ খরচ করলে ৳১,০০০</p>
    <h2>কাদের জন্য</h2>
    <p>যারা ব্যবসা চালান, যারা ব্যবসায়ীদের সাহায্য করেন, এজেন্সি, কোর্স বিক্রেতা।</p>
    <h2>নিয়ম</h2>
    <p>নিজের ব্যবসার জন্য নয় · ভুয়া সাইন আপ নয় · স্প্যাম নয়</p>
    <div class="btn-row" style="margin-top:20px"><a class="btn" href="/signup">পার্টনার হোন</a><a class="btn btn-outline" href="/partner">ইতিমধ্যে পার্টনার? সাইন ইন করুন</a></div>
    <p class="small muted" style="margin-top:14px"><a href="/partners/terms">শর্তাবলি পড়ুন →</a></p>` },
  '/partners/terms': { title: 'Partner Program terms', html: `
    <p class="eyebrow">PARTNER TERMS · LAST UPDATED: NOVEMBER 18, 2026</p>
    <h1>Partner Program terms</h1>
    <h2>1. The program</h2><p>আপনার রেফারেল লিংক দিয়ে কেউ সাইন আপ করলে আপনি কমিশন পাবেন।</p>
    <h2>2. Commission</h2><p>রেফার করা কাস্টমারের খরচের ২% — যতদিন তারা ব্যবহার করে। মাসে একবার পেমেন্ট, সর্বনিম্ন ৳৫০০, bKash/Nagad/ব্যাংকে।</p>
    <h2>3. Your link</h2><p>আপনার লিংক একটাই — ভুলভাবে উপস্থাপন করা যাবে না।</p>
    <h2>4. What's not allowed</h2><p>নিজেকে রেফার করা নয়, ভুয়া সাইন আপ নয়, স্প্যাম নয়, ভুল দাবি নয়, ব্র্যান্ড কিওয়ার্ডে বিড নয়।</p>
    <h2>5. Payment</h2><p>মাসে একবার, ১০ তারিখের মধ্যে; ৳৫০০ না হলে পরের মাসে জমা হয়।</p>
    <h2>6. Changes and termination</h2><p>যেকোনো পক্ষ বন্ধ করতে পারে; বড় পরিবর্তনে ৩০ দিনের নোটিশ।</p>
    <h2>7. Contact</h2><p>যোগাযোগের জন্য <a href="/help">Help পেজ</a> দেখুন। বাংলাদেশের আইন প্রযোজ্য; বিরোধ ঢাকার আদালতে।</p>` },
  '/privacy': { title: 'Privacy Policy', html: `
    <p class="eyebrow">PRIVACY · LAST UPDATED: NOVEMBER 18, 2026</p>
    <h1>Privacy Policy</h1>
    <h2>1. আমরা কী সংগ্রহ করি</h2><p>অ্যাকাউন্টের তথ্য; ব্যবসা/প্রোডাক্ট/ক্যাটালগের তথ্য; AI-এর সামলানো গ্রাহকের মেসেজ আর কথোপকথন; ব্যবহার আর বিলিংয়ের তথ্য; টেকনিক্যাল তথ্য (ডিভাইস, ব্রাউজার, IP)।</p>
    <h2>2. কীভাবে ব্যবহার করি</h2><p>সার্ভিস দেওয়া, গ্রাহককে উত্তর দেওয়া, AI ভালো করা, বিলিং আর সাপোর্ট — <strong>আমরা আপনার ডেটা বিক্রি করি না</strong>।</p>
    <h2>3. AI আর আপনার ডেটা</h2><p>কথোপকথন আপনার গ্রাহককে উত্তর দিতে ব্যবহার হয়; পাবলিক মডেল ট্রেইন করতে ব্যবহার হয় না।</p>
    <h2>4. কাদের সাথে শেয়ার করি</h2><p>Meta (Messenger/Instagram/WhatsApp), পেমেন্ট প্রোভাইডার, কুরিয়ার পার্টনার, ক্লাউড হোস্টিং — শুধু সার্ভিস চালাতে যতটুকু দরকার।</p>
    <h2>5. ডেটা কোথায় থাকে</h2><p>সার্ভার এনক্রিপ্টেড।</p>
    <h2>6. Retention</h2><p>অ্যাকাউন্ট চালু থাকা পর্যন্ত ডেটা থাকে; বন্ধ বা ডিলিটের অনুরোধে মুছে যায় (আইন/বিলিংয়ের রেকর্ড ছাড়া)।</p>
    <h2>7. আপনার অধিকার</h2><p>দেখা, ঠিক করা, এক্সপোর্ট/ডাউনলোড, ডিলিট — দেখুন /data-deletion।</p>
    <h2>8. Cookies</h2><p>শুধু জরুরি কুকি; তৃতীয় পক্ষের বিজ্ঞাপন কুকি নেই।</p>
    <h2>9. শিশু</h2><p>সার্ভিস ব্যবসার জন্য, ১৮ বছরের নিচের শিশুদের জন্য নয়।</p>
    <h2>10. পরিবর্তন</h2><p>পরিবর্তন হলে ইমেইল বা অ্যাপে জানানো হবে।</p>
    <h2>11. যোগাযোগ</h2><p>যোগাযোগের জন্য <a href="/help">Help পেজ</a> দেখুন।</p>` },
  '/security': { title: 'Security', html: `
    <p class="eyebrow">SECURITY · LAST UPDATED: NOVEMBER 18, 2026</p>
    <h1>Security</h1>
    <p class="lead">আপনার ডেটা আর আপনার গ্রাহকদের তথ্য রক্ষা করা আমাদের সবচেয়ে বড় দায়িত্ব।</p>
    <h2>1. Encryption</h2><p>যাতায়াতে আর সংরক্ষণে এনক্রিপশন (TLS 1.2+, AES-256)।</p>
    <h2>2. Access control</h2><p>Least privilege, স্টাফদের 2FA, শেয়ার করা ক্রেডেনশিয়াল নেই।</p>
    <h2>3. Data separation</h2><p>প্রতিটা ব্যবসার ডেটা আলাদা থাকে।</p>
    <h2>4. Meta connection</h2><p>শুধু অফিসিয়াল Meta API — Facebook পাসওয়ার্ড কখনো চাওয়া হয় না, স্টোরও করা হয় না। টোকেন এনক্রিপ্টেড, পারমিশন শুধু যতটুকু দরকার, যেকোনো সময় কানেকশন বন্ধ করা যায়।</p>
    <h2>5. Passwords</h2><p>bcrypt-hashed — প্লেইন টেক্সটে কখনো স্টোর হয় না।</p>
    <h2>6. Payments</h2><p>পেমেন্ট পেমেন্ট প্রোভাইডারের মাধ্যমে প্রসেস হয়; কার্ড নম্বর আমাদের সার্ভারে স্টোর হয় না।</p>
    <h2>7. Monitoring and backups</h2><p>২৪/৭ মনিটরিং, প্রতিদিন ব্যাকআপ, incident response plan।</p>
    <h2>8. আপনার করণীয়</h2><p>শক্ত পাসওয়ার্ড রাখুন, অ্যাক্সেস কি শেয়ার করবেন না, অপ্রয়োজনীয় কানেকশন বন্ধ করুন।</p>
    <h2>9. নিরাপত্তা সমস্যা জানান</h2><p>নিরাপত্তা সমস্যা জানাতে <a href="/help">Help পেজে</a> লিখুন — ৪৮ ঘণ্টার মধ্যে উত্তর দেওয়া হয়।</p>` },
  '/terms': { title: 'Terms of Service', html: `
    <p class="eyebrow">TERMS · LAST UPDATED: NOVEMBER 18, 2026</p>
    <h1>Terms of Service</h1>
    <h2>1. The service</h2><p>Facebook Messenger, Instagram, ওয়েবসাইট চ্যাট আর WhatsApp-এর জন্য AI এজেন্ট।</p>
    <h2>2. Your account</h2><p>আপনার অ্যাকাউন্ট আর পাসওয়ার্ডের দায়িত্ব আপনার; এক ব্যবসার জন্য এক অ্যাকাউন্ট (অন্যথা সম্মত না হলে)।</p>
    <h2>3. Acceptable use</h2><p>অবৈধ কনটেন্ট নয়, স্প্যাম নয়, গ্রাহককে ভুল তথ্য নয়, সার্ভিসের অপব্যবহার নয়।</p>
    <h2>4. AI and accuracy</h2><p>AI আপনার ক্যাটালগ আর নিয়ম থেকে উত্তর দেয়; ভুল হতে পারে; দাম, প্রোডাক্ট, পলিসির দায়িত্ব আপনার; নিখুঁত উত্তর বা নিরবচ্ছিন্ন সার্ভিসের গ্যারান্টি নেই।</p>
    <h2>5. Billing and credits</h2><p>Pay-as-you-go ক্রেডিট, সাইন আপে ৳৫০ ফ্রি, মাসিক ফি নেই, ক্রেডিটের মেয়াদ শেষ হয় না, ব্যবহৃত ক্রেডিটের রিফান্ড নেই — দেখুন Refund Policy।</p>
    <h2>6. Orders and couriers</h2><p>অর্ডার আপনি অনুমোদন করেন; কুরিয়ার বুকিং/ডেলিভারি পার্টনারদের মাধ্যমে; ডেলিভারির সময় অনুমান।</p>
    <h2>7. Your data</h2><p>আপনার গ্রাহকের ডেটার মালিক আপনি; আমরা শুধু সার্ভিস দিতে প্রসেস করি।</p>
    <h2>8. Suspension and termination</h2><p>অপব্যবহার, না দেওয়া, বা অবৈধ ব্যবহারে আমরা সাসপেন্ড করতে পারি; আপনি যেকোনো সময় বন্ধ করতে পারেন।</p>
    <h2>9. Liability</h2><p>সার্ভিস "যেমন আছে" তেমন দেওয়া হয়; দায় সর্বোচ্চ গত ৩ মাসে আপনার দেওয়া টাকা পর্যন্ত।</p>
    <h2>10. Changes</h2><p>শর্ত বদলালে নোটিশ দিয়ে জানানো হবে।</p>
    <h2>11. Governing law</h2><p>বাংলাদেশের আইন; ঢাকার আদালত।</p>
    <h2>12. Contact</h2><p>যোগাযোগের জন্য <a href="/help">Help পেজ</a> দেখুন।</p>` },
  '/refund-policy': { title: 'Refund & Cancellation Policy', html: `
    <p class="eyebrow">REFUND POLICY · LAST UPDATED: NOVEMBER 18, 2026</p>
    <h1>Refund &amp; Cancellation Policy</h1>
    <h2>1. Free credit</h2><p>সাইন আপে ৳৫০ ফ্রি ক্রেডিট, কার্ড লাগে না, রিফান্ডের দরকার নেই।</p>
    <h2>2. No monthly fee</h2><p>মাসিক ফি নেই — বাতিল করার মতো কিছু নেই।</p>
    <h2>3. Credits</h2><p>ব্যবহৃত ক্রেডিটের রিফান্ড নেই; অব্যবহৃত ক্রেডিট কেনার ৭ দিনের মধ্যে রিফান্ড করা যায় (ব্যবহার না করলে); ক্রেডিটের মেয়াদ শেষ হয় না।</p>
    <h2>4. How to request a refund</h2><p><a href="/help">Help পেজে</a> অ্যাকাউন্ট ইমেইল আর পেমেন্টের তথ্যসহ জানান; ৫ কর্মদিবসে রিভিউ, ৭–১০ কর্মদিবসে আগের পেমেন্ট মাধ্যমে ফেরত।</p>
    <h2>5. Cancellation</h2><p>যেকোনো সময় বন্ধ করা যায়; অনুরোধে অ্যাকাউন্ট আর ডেটা ডিলিট হয় — দেখুন /data-deletion।</p>
    <h2>6. Exceptions</h2><p>ব্যবহৃত ক্রেডিট, WhatsApp অ্যাক্টিভেশন ফি (যদি থাকে), আর ইতিমধ্যে হওয়া চার্জ — রিফান্ড হয় না।</p>` },
  '/data-deletion': { title: 'Deleting your data', html: `
    <p class="eyebrow">DATA DELETION</p>
    <h1>Deleting your data</h1>
    <p class="lead">আপনার ডেটা মুছে ফেলতে চাইলে, এই পাতায় যা যা করতে হবে তা লেখা আছে।</p>
    <h2>1. অনুরোধ করুন</h2><p>অ্যাপের ভেতরের অপশন ব্যবহার করুন, অথবা <a href="/help">Help পেজে</a> "Delete my data" লিখে জানান।</p>
    <h2>2. পরিচয় নিশ্চিত করা</h2><p>আমরা আপনার পরিচয় নিশ্চিত করব।</p>
    <h2>3. ৩০ দিনের মধ্যে ডিলিট</h2><p>অ্যাকাউন্ট, প্রোডাক্ট, কথোপকথন, অর্ডার, বিলিং ইতিহাস মুছে যায়; আইন অনুযায়ী যা রাখা লাগে (যেমন ইনভয়েস) শুধু সেটুকু থাকে।</p>
    <h2>4. যা মুছে না</h2><p>অ্যানোনিমাইজড ব্যবহারের পরিসংখ্যান; Meta/কুরিয়ারের কাছে ইতিমধ্যে শেয়ার করা ডেটা (তাদের নিজের পলিসি অনুযায়ী)।</p>
    <h2>5. Facebook ডেটা ডিলিট</h2><p>Facebook কানেক্ট করে থাকলে Facebook Settings → Business Integrations থেকে আমাদের সরাতে পারেন; Meta-র ডেটা-ডিলিটশন কলব্যাক সাপোর্ট করা হয়।</p>` },
  '/partner': { title: 'Partner sign-in', html: '__PARTNER__' },
};

function renderHelpPage() {
  return `
    <p class="eyebrow">HELP · EVERY QUESTION, ANSWERED</p>
    <h1>সব প্রশ্নের উত্তর, এক জায়গায়</h1>
    <p class="lead">সাইন আপ করার আগে যা যা জানতে চান — কী করে, কী করে না, কত খরচ, কীভাবে শুরু। কারো সাথে কথা না বলেই জেনে নিন।</p>
    <div class="help-search"><input type="text" id="helpSearch" placeholder="প্রশ্ন খুঁজুন — যেমন: WhatsApp, রিচার্জ, কুরিয়ার"></div>
    <p class="muted small">১৪৯টি প্রশ্ন · ১৩টি বিষয় — নিচে প্রতিটা বিষয়ের মূল প্রশ্নগুলো দেওয়া আছে।</p>
    <div class="help-layout" style="margin-top:20px">
      <nav class="help-topics" id="helpTopics">
        ${HELP_TOPICS.map((t, i) => `<button class="help-topic ${i === 0 ? 'active' : ''}" data-topic="${i}">${esc(t.name)}<span class="count">${t.count}</span></button>`).join('')}
      </nav>
      <div id="helpContent"></div>
    </div>
    <div class="card" style="margin-top:32px">
      <h3>উত্তর পাননি?</h3>
      <p class="muted">লাইভ চ্যাটে জিজ্ঞেস করুন — আমাদের AI এজেন্ট সাধারণত এক মিনিটের মধ্যে উত্তর দেয়। মানুষ চাইলে বলুন, টিমের কেউ সাহায্য করবে।</p>
      <div class="btn-row"><a class="btn" href="/help">লাইভ চ্যাটে জিজ্ঞেস করুন</a><a class="btn btn-outline" href="/signup">ফ্রি শুরু করুন</a></div>
    </div>`;
}
function renderHelpTopic(i, filter) {
  const box = $('#helpContent');
  if (!box) return;
  const topics = HELP_TOPICS.map((t, idx) => ({ t, idx })).filter(({ t }) => {
    if (!filter) return true;
    const f = filter.toLowerCase();
    return t.name.toLowerCase().includes(f) || t.qs.some(([q, a]) => (q + ' ' + a).toLowerCase().includes(f));
  });
  const show = filter ? topics : [topics.find(({ idx }) => idx === i) || topics[0]].filter(Boolean);
  box.innerHTML = show.map(({ t, idx }) => `
    <h2 style="font-size:22px;margin:0 0 12px">${esc(t.name)} <span class="muted small">(${t.count}টি প্রশ্ন)</span></h2>
    ${t.qs.filter(([q, a]) => !filter || (q + ' ' + a).toLowerCase().includes(filter.toLowerCase())).map(([q, a]) => `
      <div class="faq-item">
        <button class="faq-q" type="button"><span>${esc(q)}</span><span class="faq-sign">+</span></button>
        <div class="faq-a" hidden><p>${esc(a)}</p></div>
      </div>`).join('') || '<p class="muted">এই বিষয়ে কিছু পাওয়া যায়নি।</p>'}`).join('');
  $$('.faq-q', box).forEach(btn => btn.addEventListener('click', () => {
    const item = btn.closest('.faq-item');
    const ans = $('.faq-a', item);
    const open = ans.hidden;
    $$('.faq-a', box).forEach(a => { a.hidden = true; });
    $$('.faq-sign', box).forEach(s => { s.textContent = '+'; });
    ans.hidden = !open;
    $('.faq-sign', btn).textContent = open ? '−' : '+';
  }));
}
function initHelpPage() {
  let active = 0;
  renderHelpTopic(0);
  $$('#helpTopics .help-topic').forEach(btn => btn.addEventListener('click', () => {
    active = Number(btn.dataset.topic);
    $$('#helpTopics .help-topic').forEach(x => x.classList.toggle('active', x === btn));
    const s = $('#helpSearch'); if (s) s.value = '';
    renderHelpTopic(active);
  }));
  const s = $('#helpSearch');
  if (s) s.addEventListener('input', () => {
    const v = s.value.trim();
    if (v) { $$('#helpTopics .help-topic').forEach(x => x.classList.remove('active')); renderHelpTopic(active, v); }
    else { $$('#helpTopics .help-topic').forEach(x => x.classList.toggle('active', Number(x.dataset.topic) === active)); renderHelpTopic(active); }
  });
}
function renderPartnerPage() {
  return `
    <div class="auth-split" style="min-height:70vh;border:1px solid var(--border);border-radius:18px;overflow:hidden">
      <div class="auth-left" style="padding:32px">
        <h1 style="font-size:30px">Partner sign-in</h1>
        <p class="auth-sub">Sign in to your partner dashboard to track referrals and commission.</p>
        <ul class="auth-bullets"><li>রেফারেলের খরচের ২% — যতদিন তারা ব্যবহার করে</li><li>মাসে পেমেন্ট, সর্বনিম্ন ৳৫০০</li><li>bKash / Nagad / ব্যাংক</li></ul>
      </div>
      <div class="auth-right">
        <div class="auth-card">
          <h2>Partner sign-in</h2>
          <p class="auth-card-sub">Sign in to your partner dashboard to track referrals and commission.</p>
          <form id="partnerForm">
            <label>Email</label><input type="email" id="ptEmail" required>
            <label>Password</label><input type="password" id="ptPass" required>
            <div class="btn-row" style="margin-top:18px"><button class="btn" type="submit">Sign in</button></div>
            <p class="auth-error" id="ptError" hidden></p>
          </form>
          <p class="auth-foot"><a class="auth-link" href="/help">Forgot password?</a> · <a class="auth-link" href="/partners">Become a partner →</a></p>
        </div>
      </div>
    </div>`;
}
function initPartnerPage() {
  const f = $('#partnerForm');
  if (!f) return;
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#ptError'); err.hidden = true;
    const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: $('#ptEmail').value.trim(), password: $('#ptPass').value }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.token) { err.textContent = d.error || 'Login kora gelo na.'; err.hidden = false; return; }
    localStorage.setItem('ib_token', d.token);
    location.href = '/app';
  });
}

function renderPage() {
  const path = location.pathname;
  const page = PAGES[path];
  const content = $('#pageContent');
  if (!page || !content) return;
  document.title = page.title + ' — AI Inbox Flow';
  if (page.html === '__HELP__') {
    content.innerHTML = renderHelpPage();
    initHelpPage();
  } else if (page.html === '__PARTNER__') {
    content.innerHTML = renderPartnerPage();
    initPartnerPage();
  } else {
    content.innerHTML = '<div class="prose">' + page.html + '</div>';
  }
  window.scrollTo(0, 0);
}

/* ---------- Boot ---------- */
/* ---------- Page reviews (public — "Rate us" theke asa page review) ---------- */
async function loadPageReviews() {
  const box = document.getElementById('reviewList');
  if (!box) return;
  try {
    const r = await fetch('/api/public/reviews');
    if (!r.ok) throw new Error('fail');
    const rows = await r.json();
    if (!rows.length) { box.innerHTML = '<p class="muted">Ekono kono review nei.</p>'; return; }
    const avg = (rows.reduce((a, x) => a + (Number(x.stars) || 0), 0) / rows.length).toFixed(1);
    box.innerHTML = '<p><strong style="color:#C3F53C;font-size:20px">' + avg + ' ★</strong> <span class="muted">· ' + rows.length + ' ta page review</span></p>' +
      rows.map(x => '<div class="card" style="margin-top:14px;padding:16px"><div style="color:#EAB308;font-size:16px">' + '★'.repeat(Number(x.stars) || 0) + '☆'.repeat(5 - (Number(x.stars) || 0)) + '</div><strong>' + esc(x.reviewer || 'Customer') + '</strong> <span class="badge badge-lime">Page review</span><p style="margin:8px 0 0">' + esc(x.text || '') + '</p>' + (x.product ? '<p class="muted" style="margin:6px 0 0;font-size:13px">' + esc(x.product) + '</p>' : '') + '</div>').join('');
  } catch (e) { box.innerHTML = '<p class="muted">Review load kora gelo na.</p>'; }
}

document.addEventListener('DOMContentLoaded', () => {
  loadBrand();
  loadPageReviews();
  initHelpFab();
  initHamburger();
  initChips();
  const lt = $('#langToggle');
  if (lt) $$('button', lt).forEach(b => b.addEventListener('click', () => applyLang(b.dataset.lang)));
  renderFaq('bn');
  if ($('#pageContent')) renderPage();
});
