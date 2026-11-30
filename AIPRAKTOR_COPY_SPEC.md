# AIPRAKTOR COPY SPEC — aipraktor.com theke neoa (30 Nov 2026)
## Uddeshyo: InboxBondhu-r UI + puro site hubhu AiPraktor-er moto kore rebuild kora
## Siam-er nirdesh: "Aitar tar purota copy korba aipraktor.com" / "Ai puro system e copy hobe"

> SOTORKOTA: asol logged-in dashboard-ta login-er pore — seta public-e dekha jay ni, copy kora jay ni.
> Ja dekha geche: homepage, login/signup page, public mockup (phone + dashboard mock image), Help page theke dashboard-er structure.
> Dashboard rebuild korte hobe: public design language (dark + lime) + dashboard mockup layout (3-column: chat list | open chat | order/customer details)
> + Video 1 theke jana sidebar (Inbox, Team, Assistant, Lead, Orders, Follow-ups, Bookings, AI Agent).
> Siam-er kache jodi AiPraktor account thake ba dashboard-er screenshot thake, tahole aro exact copy kora jabe.

---

## 1. DESIGN SYSTEM (pixel-sampled, verified)

- **Page background:** #08090A (near-black)
- **Panel / card background:** #0E0F10 (khub dark)
- **Accent lime (ekmatro accent):** #C3F53C — CTA button, logo "Ai", highlight, badge, chat widget
- **Primary text:** #F3F6F2 (near-white)
- **Body grey:** #9AA0A6-range (approx)
- **Auth page right panel:** warm cream #F7F5F0; input white #FFFDFA, halka grey border; heading text #191820
- **Phone mockup chat area:** white #F0F0F0, Messenger-blue accent, grey bubble
- **Card:** dark panel + thin dark-grey border, rounded corner ~12-16px, lime khub kom jaygay (highlight, number, badge, CTA)
- **Eyebrow label:** choto uppercase, letter-spaced grey text — jemon "HOW IT WORKS · 7 STEPS", "PRICING · NO MONTHLY FEE", "FAQ · 10 QUESTIONS"
- **Button:** lime filled pill/rounded, black bold text ("ফ্রি শুরু করুন"); secondary = transparent + thin light-grey border + white text ("লগইন"); choto dark pill chip + lime dot (tag — jemon "Voice → text → order #22987")
- **Typography:** bold geometric sans-serif heading (khub heavy weight, tight tracking), regular sans body; exact font name verify kora jay ni — clean modern sans with full Bangla support use korte hobe. Size (desktop 1919px): hero headline ~64-80px (2 line), section H2 ~40-48px, card title ~20-24px, body ~17-18px, eyebrow ~12px letter-spaced.
- **Layout:** max content width ~1200px centred; hero 2-column (text left ~55%, phone mockup right); section 2-column text + visual, ba full-width centred heading + 3-4 column card grid; comparison + pricing = bordered table/card; FAQ = left topic-nav + right accordion.
- **Logo:** lime choto icon (3 ta horizontal bar/step, stylised "E"/signal-er moto) + wordmark "AiPraktor" — "Ai" lime, "Praktor" white, bold sans; halka background-e eki mark + black text.
- **Chat widget:** fixed bottom-right lime circle + black headset icon + thin lime ring.
- **Bhasha:** Bangla default + header toggle "বাংলা | EN" — homepage duita bhashay-i ache.

---

## 2. SITE MAP (sitemap.xml theke verified, lastmod 2026-11-18)

- `/` homepage (anchor section: #how-it-works, #features, #pricing, #faq)
- `/about`, `/help`, `/signup`, `/careers`, `/partners`, `/partners/terms`, `/privacy`, `/security`, `/terms`, `/refund-policy`, `/data-deletion`
- Sitemap-e nei kintu live: `/login`, `/partner` (Partner sign-in)
- `/refunds` nei (404)
- app.aipraktor.com resolve hoy na (DNS error) — alada app/demo nei; product `/login` + `/signup` diye dhukte hoy
- Header nav: কীভাবে কাজ করে / ফিচার / খরচ / প্রশ্ন-উত্তর / ভাষা toggle / লগইন (outlined) / ফ্রি শুরু করুন (lime)
- Footer: About us, Help, Careers, Partners, Security, Privacy, Terms, Refunds, Data deletion; note "আইপ্রাক্টর · Praktor একটা গ্রিক শব্দ — মানে এজেন্ট, যে আপনার হয়ে কাজ করে।"; support@aipraktor.com; payment image: Visa, Mastercard, Amex, bKash, Nagad, Rocket, Upay, internet banking
- External: Facebook AiPraktor, Instagram @aipraktor, Chrome extension "AiPraktor Assistant", status.aipraktor.com
- Floating help button: prottek page-e bottom-right lime circle (headset icon, "সাহায্য ও যোগাযোগ")

---

## 3. HOMEPAGE — UPORT THEKE NICHE (full content)

### Hero
- Eyebrow: "AI AGENT FOR FACEBOOK, INSTAGRAM & WHATSAPP"
- H1: "ব্যবসা চালান আপনি, ঝামেলা সামলাবে AI" ("AI" lime, baki white)
- Sub: "Facebook Messenger, Instagram, আপনার ওয়েবসাইট আর WhatsApp-এ আপনার হয়ে কথা বলে, অর্ডার নেয়, আর কুরিয়ার পর্যন্ত সাজিয়ে দেয়।"
- Button: "ফ্রি শুরু করুন" (lime) + "লাইভ চ্যাটে প্রশ্ন করুন" (outlined)
- Choto lekha: "কোনো মাসিক ফি নেই · কার্ড লাগে না · ৳৫০ ফ্রি ক্রেডিট"
- Phone-er upor floating chip: "98% উত্তর ৫ সেকেন্ডের মধ্যে", "24/7, সকাল ৩টাতেও", "অর্ডার সিঙ্ক ০ ভুল"
- Right: iPhone-style Messenger phone mockup (niche §4)
- English hero: H1 "You run the business. The AI handles the hassle."; sub "It talks to your customers on Facebook Messenger, Instagram, your website and WhatsApp — takes orders and gets them ready for the courier."; button "Start free" / "Ask us in live chat"; small print "No monthly fee · No card needed · ৳50 free credit"

### Stats band
"কতটা কাজ করে: ২৪/৭ — AI সবসময় অনলাইন · ২ সেকেন্ড — গ্রাহকের অপেক্ষা · ৪০–৬০% — অর্ডার বাতিল কমে · ২x — মাসের রিভিউ ২ সেকেন্ডে তৈরি"

### Channels ("সব জায়গায় একই AI")
- Messenger — "মেসেজ, কমেন্ট, ছবি, ভয়েস নোট — সব বোঝে"
- Instagram — "DM আর কমেন্টে উত্তর, প্রোডাক্ট ট্যাগ করে দেখায়"
- Website chat — "আপনার সাইটে চ্যাট বসান, অর্ডারও নেয়"
- WhatsApp — "অর্ডার, রিমাইন্ডার আর অফার পাঠায়"

### Order journey ("একটা অর্ডার যেভাবে যায়", step 01-07)
1. "গ্রাহক প্রোডাক্ট পাঠাল" — "দাম জানতে চাইল, AI দাম বলল — লিখে, ছবি দিয়ে, বা ভয়েস নোটে।" tag "ছবি · ভয়েস · লেখা"
2. "AI অর্ডার নিল" — "আগে অর্ডার করেছিলেন? AI মনে রাখে। কনফার্ম করে, আর আপনার অনুমোদনের জন্য অপেক্ষা করে।" tag "অনুমোদন পেন্ডিং"
3. "আপনি অনুমোদন দিলেন" — "এক ক্লিকেই অনুমোদন। না চাইলে থামিয়ে দিন — AI আর এগোবে না।" tag "অনুমোদন — ১ ক্লিক"
4. "কুরিয়ারে পাঠানো" — "বুকিং নম্বর, ট্র্যাকিং লিংক, ডেলিভারি চার্জ, ফেরতের নীতিসহ সব তথ্য এক জায়গায়। আপনার টিমকে শুধু প্যাক করতে হয়।" tag "কুরিয়ার + ট্র্যাকিং + হিসাব"
5. "ভয়েস নোট থেকে অর্ডার কনফার্ম" — "টাইপ না করে, গ্রাহক ভয়েস নোটে নাম, নম্বর, ঠিকানা বললেন — AI বুঝে নিল, অর্ডার কনফার্ম করল, আর আপনার ক্যাটালগের দাম অনুযায়ী রসিদ পাঠাল। ইংরেজি অক্ষরে লেখা বাংলাও বোঝে, আর বাংলায় উত্তর দেয়।" tag "Voice → text → order #22987"
6. "ডেলিভারি আপডেট নিজে থেকেই" — "আর ফোন করে জানতে হবে না — 'পার্সেল কোথায়?' জিজ্ঞেস করলেই AI বলে দেয়।" tag "ডেলিভারি আপডেট — ০ কল"
7. "কাজ শেষ? আবার অর্ডার" — "রিভিউ চায়, রিমাইন্ডার পাঠায়, আবার অর্ডার করে — ৪০–৬০% অর্ডার বাতিল কমে।"

### Dashboard timeline ("আপনার ড্যাশবোর্ড, চ্যাটের ভেতরেই")
Wide dark dashboard mock image (3-column: chat list | open chat | order/customer details, dark + lime). Tarpor "কথা বলা ছাড়া আর কী কী করতে পারে" 01-05:
1. "আপনার ক্যাটালগ" — প্রোডাক্টের ছবি, দাম, সাইজ, স্টক AI জানে — ভুল দাম বলে না
2. "অর্ডার খাতা" — সব অর্ডার এক জায়গায় — অনুমোদন, কুরিয়ার, পেমেন্ট, ডেলিভারি
3. "AI সহকারী" — চ্যাটের পাশে বসে আপনার টিমকে সাহায্য করে
4. "রিপোর্ট" — আজ কত মেসেজ, কত অর্ডার, কী বিক্রি হলো — মাসের রিভিউ ২ সেকেন্ডে
5. "Lead, আপনার পছন্দের মতো" — নতুন গ্রাহককে আলাদা করে দেখুন, অফার পাঠান

### Features grid ("যা যা করতে পারে", 12 card)
সব চ্যানেলে উত্তর দেয় · প্রোডাক্টের ছবি দেখে চেনে · অর্ডার নেয় · ভয়েস নোট বোঝে · বাংলা, ইংরেজি, বাংলিশ · মানুষের হাতে দেয় · রিমাইন্ডার পাঠায় · Call Desk (ফোনের টিম) · আপনার নিয়ম শেখে · আপনার টিমের সাথে · আপনার ডেটা আপনারই · কোনো মাসিক ফি নেই

### Agent Desk ("এজেন্ট ডেস্ক — আপনার AI টিম")
2 ta mock screenshot: (a) "আপনার এজেন্ট কীভাবে কাজ করে — দেখুন", (b) "Call Desk — আপনার ফোনের টিম" — Call Desk bullet: কল তালিকা, কলারের নম্বর দেখে না, সারাদিনের কাজ, কল রেকর্ড। Caption: "আপনার টিম আর AI একসাথে কাজ করে।"

### Services ("শুধু শপ নয়, সার্ভিস ব্যবসাও")
অ্যাপয়েন্টমেন্ট বুকিং; আগে থেকে জানিয়ে দেওয়া; কোচিং, ক্লিনিক, সেলুন, ট্রাভেল এজেন্সি, আইনজীবী; রিমাইন্ডার আর অফার।

### Comparison table ("মডারেটর নাকি AI?")
Row: খরচ (মডারেটর ৳১৫,০০০/মাস vs AI ৳১–২/গ্রাহক); রাতের মেসেজ (ঘুমায় vs ২৪/৭); একসাথে কতজন (১ জন vs একসাথে শত শত); ভুল দাম (মাঝে মাঝে vs ক্যাটালগ থেকে); ছুটির দিন (ছুটি নেয় vs ছুটি নেই)। Verdict: "AI মডারেটরের বদলি নয় — মডারেটরকে শক্তিশালী করে।"

### Cost + Pricing (#pricing, "PRICING · NO MONTHLY FEE", "খরচ কত? সোজা হিসাব।")
- Kono tiered plan nei — ekta pay-as-you-go model: "একটাই হিসাব — প্রতি গ্রাহকের সাথে কথা বলার খরচ ৳১–২। মাসিক ফি নেই, চুক্তি নেই, লুকানো চার্জ নেই।"
- "কত খরচ হয়: ৳৫০ ফ্রি ক্রেডিট (সাইন আপে), প্রথম রিচার্জ ৳১,০০০ থেকে শুরু, পরের রিচার্জ ৳২,০০০।"
- Recharge chip: ৳৫০০ / ৳১,০০০ / ৳২,০০০ / ৳৫,০০০
- "যা যা আছে: সীমাহীন প্রোডাক্ট · সীমাহীন টিমমেট · সব চ্যানেল · সব ফিচার"
- Cost card: "আজই শুরু করুন — ৳৫০ ফ্রি ক্রেডিট, কার্ড ছাড়া" / "প্রতি গ্রাহকের খরচ ৳১–২" / "কোনো মাসিক ফি নেই"
- NOTE (Siam-er model-er sathe mile): user Siam-ke ৳১–২/গ্রাহক pay korbe — Siam-er khoroch sudhu domain+hosting. Tai pricing copy kora jabe as-is; Siam pore bodlate parbe.

### Zero-risk ("শূন্য ঝুঁকি")
"ভুল দাম বলে না — ক্যাটালগ থেকে দাম নেয় · আপনার অনুমোদন ছাড়া অর্ডার পাঠায় না · মানুষ চাইলে এক ক্লিকে হাতে নেয় · আপনার ডেটা আপনারই, বিক্রি হয় না"

### Data ("আপনার ডেটা, আপনার নিয়মে")
আপনার গ্রাহকের তথ্য আপনারই; Meta-r sathe share hoy na; delete korle muche jay; server Singapore-e, encrypted.

### Setup timeline ("শুরু করতে কতক্ষণ? ৩০ মিনিট")
1. সাইন আপ করুন (৫ মিনিট); 2. Facebook পেজ যুক্ত করুন (১০ মিনিট); 3. প্রোডাক্ট যোগ করুন (১০ মিনিট); 4. AI শেখান (৫ মিনিট); 5. লাইভ (চালু করুন)। Note: "সেটআপে সাহায্য লাগলে আমাদের টিম করে দেবে — ফ্রি।"

### FAQ (#faq, "FAQ · 10 QUESTIONS", "আরও জানতে চান?")
10 ta proshno (collapsed): মাসিক ফি আছে? / WhatsApp-er jonno alada khoroch ache? / AI ki vul daam bolbe? / Amar Facebook password dite hobe? / Grahok janbe je AI kotha bolche? / Raate ba chutir dine cholbe? / Eksathe onek grahok samlate pare? / Moderator rakhbo, naki AI? / Data kothay thake? / Thamate ba bondho korte chaile? (Answer collapsed chilo — Help page-er answer style use korte hobe.)

### Final CTA
"আজই শুরু করুন — ৳৫০ ফ্রি ক্রেডিট, কার্ড লাগে না।" button "ফ্রি শুরু করুন" + "লাইভ চ্যাটে প্রশ্ন করুন"

---

## 4. PHONE / CHAT MOCKUP (hero + step 05 — exact visual)

- Black iPhone frame, rounded, status bar "5:24" + signal/Wi-Fi/battery
- Messenger header: "Clothing Brand", avatar "CB" (black circle, gold letter) + green "Active now" dot, blue call/video icon
- White chat area, grey left bubble, product card
- Bottom Messenger composer: blue + / camera / image / mic icon, "Aa" field, smiley, blue thumbs-up
- Product card: "Ivory Embroidered Panjabi — ৳2,450, Code PJ2210, Size 42" + panjabi photo + "Order Now" lime button + choto green "AI" badge
- Receipt card (step 05): "Rafi Ahmed, Order #22987, Payment method · Cash on Delivery", product row (thumbnail) "Ivory Embroidered Panjabi, Code PJ2210 · Size 42 · Qty 1 — ৳2,450", "Subtotal ৳2,450 / Shipping ৳70 / Total ৳2,520", tarpor grey bubble "Thank you, sir 🙏" + CB avatar
- Login page left panel phone: eki mockup kintu mostly khali ("Empty Messenger — your customers will appear here")

---

## 5. LOGIN / SIGNUP (split-screen — exact)

### /login
- Split: LEFT ~50% black (#0E0F10) faint grid, logo top-left, headline "আবার স্বাগতম" + sub "আপনার গ্রাহকরা অপেক্ষা করছে — AI ইতিমধ্যে উত্তর দিচ্ছে।" + empty-Messenger phone mockup
- RIGHT ~50% cream #F7F5F0, centred card: heading "লগইন করুন", sub "আপনার অ্যাকাউন্টে ফিরে আসুন", field "ইমেইল" + "পাসওয়ার্ড" (show/hide eye), lime button "লগইন করুন", link "পাসওয়ার্ড ভুলে গেছেন?", divider "অথবা", outlined button "Access key দিয়ে লগইন", bottom "অ্যাকাউন্ট নেই? অ্যাকাউন্ট খুলুন →"

### /signup (Step 1/3)
- Left black panel: headline "আপনার ব্যবসার AI এজেন্ট, আজই শুরু করুন" + 3 bullet ("৩০ মিনিটে সেটআপ", "৳৫০ ফ্রি ক্রেডিট — কার্ড লাগে না", "কোনো মাসিক ফি নেই") + Messenger phone mockup
- Right cream panel: "ধাপ ১ / ৩" progress, heading "অ্যাকাউন্ট খুলুন", sub "৩০ মিনিটেই আপনার AI এজেন্ট চালু হবে", field: "আপনার নাম", "ব্যবসার নাম", "ইমেইল", "মোবাইল নম্বর", "পাসওয়ার্ড" (eye) + "পাসওয়ার্ড নিশ্চিত করুন"; checkbox "আমি শর্তাবলি ও গোপনীয়তা নীতিতে সম্মত"; lime button "অ্যাকাউন্ট খুলুন"; bottom "ইতিমধ্যে অ্যাকাউন্ট আছে? লগইন করুন →"
- Step 2-3 public-e dekha jay ni — setup timeline onujayi: Step 2 = Facebook page connect, Step 3 = product add + AI shekhano

### /partner (Partner sign-in)
- Dark page, centred dark card: "Partner sign-in", sub "Sign in to your partner dashboard to track referrals and commission.", field Email + Password (eye), lime button "Sign in", link "Forgot password?" + "Become a partner →"

---

## 6. DASHBOARD — HELP PAGE THEKE JANA STRUCTURE (public mockup + Help)

Real dashboard-e ache (Help page onujayi): chat list + open chat + chat-er pashe "AI সহকারী" panel, Orders book, Products/Catalogue, Leads, Analytics, Billing (credits), Team member with role, Chrome extension, mobile view.
Dashboard mock image: wide dark mockup — left chat list (customer naam/avatar + preview), centre open conversation, right order/customer details; dark theme + lime accent.
Video 1 theke sidebar (verified): Inbox, Team, Assistant, Lead, Orders, Follow-ups, Bookings, AI Agent.
Amader dashboard-e sidebar 13 ta (MASTER_PROMPT onujayi) thakbe, kintu design hobe AiPraktor-er dark + lime.

---

## 7. NOTUN FEATURE — SITE THEKE PAOA (MASTER_PROMPT-er baire)

- **Call Desk** — phone-er team: call talika, caller-er number dekhe na, saradiner kaj, call record. Dashboard-e alada Call Desk view.
- **Partner Program** — onnoder sahajjo korle income: referral-er khoroch-er 2% — jotodin tara use kore. Example: tara ৳১,০০০ khoroch korle tumi ৳২০; ৳১০,০০০-e ৳২০০; ৳৫০,০০০-e ৳১,০০০. Minimum payout ৳500, monthly (10 tarikher moddhe), bKash/Nagad/bank. Niyom: nijer business-er jonno noy, vua signup noy, spam noy.
- **Services / Appointment booking** — coaching, clinic, salon, travel agency, lawyer: appointment booking, age theke janiye deoa, reminder + offer. Bookings page-e appointment flow.
- **Help page** — 149 ta proshno, 13 ta topic: AiPraktor ki 7; Kothay kothay uttor dey 11; Kivabe kotha bole, kivabe shekhe 15; Product o catalogue 11; Order, payment o delivery 20; Service business o booking 6; Tomar team o dashboard 14; Call Desk 18; Khoroch 14; Shuru kora 12; Tomar data 8; Reminder o offer pathano 4; Sahajjo 9. Layout: left sticky topic nav + right accordion. Search box: "প্রশ্ন খুঁজুন — যেমন: WhatsApp, রিচার্জ, কুরিয়ার".
- **WhatsApp alada charge** — Help answer theke: WhatsApp-er jonno Billing screen-e alada kore taka dite hoy (note hisebe rakhte hobe).

---

## 8. ABOUT / LEGAL — SHORT COPY (rebuild-er jonno)

- **About:** Headline "আমরা এমন একটা টিম, যারা ছোট ব্যবসাকে বড় হতে দেখতে চায়।" Founded 2025 by Tanvir Ahmed (Dhaka). 5 belief: 1. choto business-ero boro team-er moto subidha pawa uchit; 2. AI manusher bodli noy, manusher sahajjokari; 3. daam soja howa uchit — lukano charge noy; 4. tomar data tomar-i; 5. Bangla bhasha prothom. Contact support@aipraktor.com.
- **Security:** TLS 1.2+, AES-256, least privilege + 2FA staff, data separation, official Meta API only (Facebook password kokhono chay na / store kore na), bcrypt password, payment SSLCommerz, 24/7 monitoring + daily backup, report: security@aipraktor.com (48h).
- **Privacy:** data bikri kore na; conversation public model train-e use hoy na; share: Meta / SSLCommerz / courier / cloud hosting (sudhu dorkar moto); server Singapore, encrypted; retention: account active thaka porjonto, delete request-e muche jay.
- **Terms:** AI catalogue + rule theke uttor dey, vul hote pare, daam/product/policy-r dayitto tomar; credit expire hoy na; liability last 3 month-er payment porjonto; Bangladesh law, Dhaka court.
- **Refund:** ৳50 free credit; monthly fee nei; used credit non-refundable; unused credit 7 din-er moddhe refund (na use korle); refund request support@aipraktor.com (5 working day review, 7-10 working day-e ferot).
- **Data deletion:** support@aipraktor.com-e "Delete my data" subject-e mail, 30 din-er moddhe delete; Facebook Settings → Business Integrations thekeo remove kora jay.
- **Careers:** 1 ta khola pod "Support Agent" (full-time, Dhaka hybrid, beton alochona sapekkhe).
- **Footer note (prottek page):** "আইপ্রাক্টর · Praktor একটা গ্রিক শব্দ — মানে এজেন্ট, যে আপনার হয়ে কাজ করে।"

---

## 9. REBUILD CHECKLIST (ager app + ei spec)

- [ ] Landing page `/` — homepage hubhu (hero, stats, channels, 7-step journey, dashboard timeline, features grid, Agent Desk, services, comparison, pricing, zero-risk, data, setup timeline, FAQ, final CTA, footer) — dark #08090A + lime #C3F53C
- [ ] Login `/login` + Signup `/signup` — split-screen (black left + cream right), 3-step signup
- [ ] Dashboard reskin — dark theme + lime accent (sidebar dark, lime active state + CTA), ager 13 ta view + Call Desk + Partner + Help
- [ ] Phone mockup (hero + receipt card) — CSS diye banano, asol product data diye (Ivory Embroidered Panjabi example-ta demo data hisebe rakha jabe)
- [ ] Call Desk view (call list, record)
- [ ] Partner Program view (2% commission, referral link, payout)
- [ ] Help page (13 topic, accordion, search)
- [ ] About / Careers / Partners / legal page (short version)
- [ ] Floating lime help button (bottom-right, headset icon)
- [ ] Bangla | EN toggle (homepage duita bhashay)
- [ ] Ager sob feature + API + free local AI thakbe — sudhu UI + site bodlabe, backend logic vangbe na
- [ ] Brand naam ekhono sudhu `config.js`-e ("InboxBondhu" — Siam pore bodlabe); AiPraktor naam/logo/copyright/trade licence/support email COPY KORA JABE NA — ogulo onner brand/contact. Amader site-e brand hobe InboxBondhu, contact hobe [bracket].
- [ ] [hidden] fix-ta thakte hobe (modal bug jeno na fire)
- [ ] Test: login, signup step 1, landing page, dashboard view, phone responsive
- [ ] Deploy: GitHub push + Render manual deploy (auto-deploy push pick kore ni — mone rakhte hobe), preview link verify

---

*Spec toiri: 30 Nov 2026, 12:58 PM — aipraktor.com live capture theke. Asol dashboard login-er pore — dekha jay ni.*
