# MASTER PROMPT — InboxBondhu (Temporary Name)
## AiPraktor-Style AI Unified Inbox + Order Management / CRM System for Bangladeshi Online Shops

> **Status:** Siam-er 36 ta Facebook video cover kore banano full prompt. Video 1-2 puro dekha hoyeche (verified). Video 3-36-r video choleni — caption theke feature neoa hoyeche (playback diye verify hoy ni). Tai caption theke asha feature-gulo build korte hobe jemon lekha ache, nijer moto extra feature banano jabe na.
> **Siam pore naam thik korbe.** Naam ekmatro `config.js`-e thakbe, ar kothao hardcode kora jabe na.

---

## 1. PROJECT KI — EKBAR-E PORAR MOTO

**InboxBondhu** — "Sob inbox ek jaygay" — Bangladeshi online / Facebook shop-der jonno ekta AI-powered unified inbox + order management / CRM system.

Ekta shop Facebook / Instagram / WhatsApp / website chat diye sell kore. Ekhon tader sob chat, sob customer, sob order, sob parcel, sob follow-up, sob team — sob ek jayga theke cholbe.

**Eita ki NOY:** POS na, general inventory system na, school system na, shudhu chatbot na.

**Target user:**
- Shop owner (Siam-er customer — je pay kore system-ta use korbe)
- Moderator / team member (je chat-e reply dey, order ney)
- Customer (je inbox-e daam jante chay, order kore, parcel track kore)

**Bhasha:** Bangla + English + Banglish — customer Bangla likhle Bangla uttor, English likhle English uttor. Shop owner-er dashboard Bangla + English mix.

**Time:** Sob clock time 12-hour AM/PM-e (6:30 PM, kokhono 18:30 na).

---

## 2. BUSINESS MODEL — FREE-COST (ETA SOBCHEYE GURUTTOPURNO RULE)

- **User-ra Siam-ke pay korbe.**
- **Siam-er khoroch hobe na bollei chলে — sudhu domain + hosting.**
- Kono paid API, paid database, paid AI service, paid hosting service use kora jabe na.
- AI hobe **FREE local rule-based AI** — kono paid AI API call na.
- **Save Reply-i free-cost core:** ekbar likhe save korle, tarpor theke exact match-e kono AI, kono credit khoroch na — reply ekdom free.
- AiPraktor-er nijer pricing (proti AI reply-te 5-20 poisa, gore proti customer-e ৳1-2, ৳50 free credit, masik fee nei) — eta SUDHU reference, amader system-e copy korte hobe na. Amader system-e AI reply-r kono khoroch thakbe na, dashboard-e billing view-te ৳0 / Free dekhate hobe.
- Demo / trial hisebe "free credit" concept thakte pare, kintu asol taka-r kono hisab thakbe na — karon amader AI-te kono khoroch nei.

---

## 3. STACK + TECHNICAL RULES

- **Backend:** Node.js + Express
- **Database:** SQLite file database (`data/` folder-e) — kono paid DB na
- **Frontend:** Vanilla HTML / CSS / JS — kono paid library na, kono build step na
- **Dependency:** Shudhu free, open-source package. `package.json`-e kono paid service thakbe na.
- **Brand name:** Shudhu `config.js`-e — temporary naam **"InboxBondhu"**, tagline **"Sob inbox ek jaygay"**
- **Demo login:** `admin@inboxbondhu.local` / `demo1234`
- **Deploy:** GitHub push + Render deploy + preview link-e check, tarpor **EKBAR-E FINAL zip**. Siam-er approval chara kokhono live deploy / publish kora jabe na.
- **Nexora VPS / domain (201.18.220.156, nexorafx.us, DNS, Hostinger) — kokhono haat dewa jabe na.**
- **Brand / price / offer / business claim kokhono banano jabe na** — Siam ja dibe tai, na dile `[bracket]` placeholder.
- **"Tested" bola jabe na, test na kore.** Prottek main flow nije chaliye test korte hobe.

---

## 4. DESIGN SYSTEM

- **Style:** Modern SaaS dashboard — clean, professional, fast. Shop owner saradin use korbe, tai chokhe aram hote hobe.
- **Layout:** Left dark sidebar + topbar + main content area. Desktop-e permanent sidebar, phone-e 3-dot menu + bottom nav. Full responsive.
- **Sidebar (13 ta item, ei order-e):** Inbox, Team, Assistant, Lead, Orders, Follow-ups, Bookings, AI Agent, Save Reply, Products, Coupons, Tickets, Settings
- **Color:** Light content area (white / halka grey background), dark sidebar, ekta accent color (button, link, active state) — sob jaygay eki accent.
- **Typography:** Boro, poriskar Bangla + English font — Bangla lekha jeno sundor kore pore.
- **Chat UI:** Manusher moto — left-e customer message, right-e owner/agent reply, seen tick, typing indicator (3 dot), product card, bill image, button (jemon "Eti nite chai", "Bistarito", "Buy Now").
- **Component:** Card, table, modal, toast, badge (status color), search box, filter, pagination — sob jaygay eki style.
- **Empty state:** Kono inbox/order khali thakle sundor kore bujhiye dite hobe, faka page na.

---

## 5. FULL FEATURE LIST — VIDEO 1-2 (VERIFIED, 70 FEATURE)

### A. Channels + Inbox
1. Unified inbox — Messenger, Instagram, WhatsApp, website live chat — sob ek jaygay.
2. AI inbox agent — sob channel-er chat-ei agent kaj kore.
3. Comment reply — post-er comment-eo reply.
4. In-chat search — naam / phone / order number / jekono word diye khuje pawa.
5. Chat reminder — nirdisto somoye chat abar samne ana.
6. End-of-day empty inbox — din sesh-e inbox khali korar target dekhano.
7. Customer history chat-er pashe — oi customer-er order, follow-up, booking, team note — sob.
8. Cross-channel recognition — ekjon customer-ke 5 jaygay chinbe, puro history soho.

### B. AI Reply
9. Human-like first reply — age seen, tarpor typing, tarpor uttor, customer-er naam dhore salam.
10. Persuasive reply — prottek message-er jonno sundor, bikri-barano reply.
11. Voice message bujha — customer voice pathale agent bujhbe.
12. Multi-message bujha — ekshathe asa koyekta message ekshathe pore bujhbe.
13. Missed message-er reply — je message-er uttor deoa hoy ni, setar reply.
14. AI notun / unmatched / dynamic proshno-r uttor dey (jemon stock ache kina).
15. Moderator-er jonno AI assistant — conversation summary, jekono proshno kora, one-click reply.

### C. Save Reply (ZERO-COST CORE — SOBCHEYE GURUTTOPURNO)
16. Ekbar likhe save korle, tarpor theke auto reply — kono AI na, kono credit na.
17. "Answer Automatically" toggle — prottek Save Reply-te on/off.
18. Exact automatic reply — Save Reply-r uttor hubhu jabe.
19. Fuzzy matching — salam / emoji / extra word ignore kore milbe; Bangla / English / spelling variant / Banglish — sob milbe.
20. Ek message-e onek proshno thakle, ek message-ei onek uttor jabe.
21. Save Reply-te thakte pare: photo, voice note, product, size chart, notun collection.
22. Stock-aware hiding — stock sesh hole oi Save Reply lukiye jabe.
23. Price-change propagation — daam bodle gele sob Save Reply-te daam bodle jabe.
24. Slash `/` command — reply box-e `/` likhle Save Reply-r list asbe, suggested reply dekhabe.
25. One-click send — ek click-e pathano.
26. bKash digit-missing warning — bKash number-e digit kom thakle warning.
27. Last-14-days reply statistics — kon Save Reply koto bar use holo.
28. Example (Video 2 theke): delivery charge Dhaka-r vitore ৳70, Dhakar baire ৳120; COD available.

### D. Products + Catalogue
29. Catalogue search — text / voice diye khuje pawa.
30. Advanced image recognition — photo / live photo / video screenshot / mobile photo theke product chena, kono product code lage na.
31. Closest / similar product dekhano.
32. Product card — photo, naam, daam.
33. One-page product view — photo, daam, size, delivery time.
34. Product suggestion / matching.
35. Product carousel in posts.

### E. Orders + Payments
36. Order management — website-er order soho.
37. In-chat order form — ek tap-e order form.
38. Order confirmation in chat.
39. Order detail view — customer, chat, product photo, total, naam, thikana.
40. Status (7 ta): Pending, On Hold, Approved, Processing, Ready to Ship, In Transit, Delivered.
41. Address / delivery-time collection.
42. Coupon — takay char ba free delivery, auto-apply.
43. Bill + team confirmation.
44. Order edit — address / phone / product / quantity bodle notun bill.
45. Human team-ke handover — customer-ke abar jigges na kore.
46. COD.
47. bKash handling + digit check.
48. Customer nije nijer order number + takar hisab check korte parbe.
49. Return / damage / cancellation-reason record.

### F. Delivery / Courier
50. Automatic parcel booking.
51. Parcel tracking link + inbox-e sundor kore delivery update.
52. Delivery-fail-rate komano.
53. "Amar parcel koi?" — agent nije bortoman obostha bole dibe.
54. Pathanor age phone number diye customer check — ager order (nilo / ferot / cancel), courier record.
55. Stock-out notice.
56. Delivery-r por review request.

### G. Leads / Follow-up / Marketing
57. Smart follow-up engine — kake, ki bolte hobe, kokhon, ar kokhon thamte hobe.
58. Lead capture — naam, number, ki chay, follow-up date.
59. One-tap follow-up recording + lost-sale reason.
60. Re-engagement — product details + arekta offer diye abar jogajog.
61. One-time offer broadcast (jemon 1-ghontar free delivery) — jara message koreche sobaike, sudhu jara reply dey tarai pabe.
62. Comment auto-reply + price-in-comment → inbox.
63. Comment-e conversation dhore rakhar reply.

### H. Team + Admin (Video 1-2-te ja dekha geche)
64. Team assignment + notification + ownership.
65. Unlimited team member.
66. Team note.
67. Support ticket — owner, state, koy din khula, solve na howa porjonto khula.
68. Spam / irrelevant filtering.
69. Unanswered-questions list.
70. Dashboard sidebar: Inbox, Team, Assistant, Lead, Orders, Follow-ups, Bookings, AI Agent.
71. Chrome extension — Meta Business Suite-r bodle kaj kore.
72. Guide / how-to video-r jayga.

---

## 6. NEW FEATURES — VIDEO 3-6 (CAPTION THEKE)

73. **AI-ke 1 minute-e shekhano** — notun moderator shikhte 1 mash, AI-ke 1 min. Vul reply-te thumbs-down dile, mukhe karon bole bujhiye dile AI nije vul-er jayga khuje shudhu oi jayga thik kore, live-er age test kore, one-click-e chalu kora jay. Valo reply-te thumbs-up. Team member-er thik uttor-o ek click-e shekhano jay. Shekhano uttor nije nije abar check kore, vul firle customer-er agei shikhe ney. Facebook + Instagram comment-eo thumbs-up/down, free.
74. **Voice-controlled dashboard agent** — dashboard-er konay agent-ke mukhe bollei kaj hoy: link / Facebook post / Excel theke product, daam, sale, stock add; customer-er chat dekhe order toiri + courier book, parcel location, bill, tracking link; chat team-ke deoa, assign, label, chat review; comment reply, word block, post-er niche AI-er jonno alada note; AI-er instruction mukhe bodle test kore live, dorkar hole ager version-e fera; PDF / link / chobi theke knowledge; coupon; saved reply; team, broadcast, lead, booking, number/statistics, balance, setup — sob ek jaygay; sokale nije thekei ajker poramorsho dey ready card soho; customer-er kache kichu jabe na confirm chara.
75. **Ad-aware first reply** — AI agei jane customer kon ad dekhe asche, prothom message-ei daam dey. Raateo reply dey, chobi dekhe product chene, voice message bojhe, order ney. One-click AI-likha reply, mic-e bolle guchano lekha reply hoy. Product card, order, bill, ager order — sob inbox theke. Team-e kaj vag kora, chat nijer hate neoa — tumi age uttor dile AI chup thake.
76. **Troublemaker handling** — jhamela kora lok-er elomelo message-e agent joray na, chat soja team-er kache pathay, sudhu oi lok-er jonno AI off kore dile ar ek poisao khoroch hoy na, baki sobar jonno AI choltei thake.
77. **Pricing reference (AiPraktor-er, amader na):** masik fee nei, gore proti customer-e ৳1-2, shurute ৳50 free credit/trial, card lage na. Website: https://aipraktor.com

---

## 7. NEW FEATURES — VIDEO 7-10 (CAPTION THEKE)

78. **Chrome extension Business Suite-er vitore** — team saradin Business Suite-ei thake, notun app shikhte hoy na. Extension-ta Suite-er vitorei boshe — khola chat-er pashe customer-er puro history-r summary, porer reply-r draft, chat nijer hate neoa ar abar agent-ke firiye deoa, notun kichu ele desktop notification.
79. **AI assistant chat-er pashe** — 3 din dhore cholte thaka chat abar porte hobe na — ek click-e puro kothopokothon-er summary, "daam ki bola hoyechilo?" jigges korle chat ghente uttor dey, porer reply-tao likhe dey — tumi pore, bodle, nije pathabe, se nije theke kichu pathay na.
80. **Review auto** — order confirm howar por-i customer pay 1-5 star rating request, ek tap-e. Courier "delivered" jananor 1 din por review request jay, tomar nijer review link-er button soho — tomake mone rakhte hoy na, kauke bolteo hoy na.
81. **One-click courier dispatch** — approved order ek click-e courier-e jay, okhane asol parcel toiri hoy — ekta hok ba ekshathe onekgulo. Pathanor age system order miliye dekhe, kichu bad thakle dekhiye dey, ar order nije thekei In-Transit-e chole jay.

---

## 8. NEW FEATURES — VIDEO 11-14 (CAPTION THEKE)

82. **Bill chobi hisebe** — order confirm howar sathe sathe chat-e bill jay chobi hisebe — product-er chobi, mot taka, naam, phone, thikana, sob sajano. Sathe order-er nijer page-er link, okhane order kon dhap-e ache sob somoy update thake, tai bar bar jigges korte hoy na ("Amar order-er ki khobor?").
83. **Coupon 3 rokom** — percentage char, takay char, ar free delivery. Sesher tarikh, minimum order, koto bar use hobe — sob set kora jay. Customer chat-e code bolle agent nije bosiye dey, product page-eo code kaj kore, char-ta order ar bill-e uthe jay.
84. **Order edit-r niyom** — order Pending thaka porjonto agent nije thikana, phone, note bodle dite pare, ar ekta product-o jog korte pare. Kintu team approve kore felle agent nije kichu bodlay na — onurodh-ta likhe rakhe, team-ke janiye dey.
85. **Aro chobi + offer reminder** — "aro chobi din to" bolle agent oi product-er-i aro chobi pathiye dey, khujte hoy na. Video chaile tomar jog kora video-r link-tao dey. Ar order newar age tomar likhe rakha offer-ta ekbar mone koriye dey — ekbar-i.

---

## 9. NEW FEATURES — VIDEO 15-18 (CAPTION THEKE)

86. **Button diye uttor** — "ki ki ache?"-er uttore lomba type na — agent ek line-e bole dey, ar option gulo button kore pathay, customer shudhu tap kore. Tarpor product card ase pashapashi sajano, prottek-tay "Eti nite chai" button. Customer-er type korar jhamela kome.
87. **"Eita ache?" bujhe ney** — customer ager chobite reply diye "eita ache?" likhle agent bujhe kon product-er kotha hocche — chobi, voice ba lekha, customer-er message-e hok ba page-e, abar jigges kore na.
88. **Daam banano nishedh (NO-INVENTION RULE)** — agent-er niyom: daam, stock, discount kichu baniye bolbe na, daam ase tomar nijer product list theke, nije theke kono char dey na. Ja jane na, andaj kore na — "jene janacchi" bole, ar team-ke janay. **Eta AI-er jonno hard rule — kokhono vangte parbe na.**
89. **Manusher moto prothom reply** — age seen, tarpor typing, tarpor uttor — thik manusher moto. Salamer jobab diye shuru, Sir na Ma'am thik rekhe, prottek uttor guchiye, somman diye lekha.

---

## 10. NEW FEATURES — VIDEO 19-22 (CAPTION THEKE)

90. **Return risk check** — parcel pathanor age agent prottek phone number-er record dekhay — ager sob order, prottek-tar sheshe ki hoyechilo, sathe courier-er nijer record, ar team-er note (jeta customer kokhono dekhe na). Order khullei sob chokher samne.
91. **Website charai product page** — website nei tobu prottek product-er nijer page thake. Chat-e product card-er "Bistarito" button-e tap korle page khole — sob chobi, daam, size, kobe hate pabe, sob ek jaygay. Buy Now-te tap, choto form, order confirm, ar bill nije thekei customer-er chat-e chole ase.
92. **Ekshathe 4 ta proshno** — "daam koto? size ache? Dhakar baire den? kobe pabo?" — 4 ta message ek tana. Agent ektu thame, sobgulo pore, bujhe, tarpor ek message-e guchiye 4 tar-i uttor dey — thik valo salesman-er moto.
93. **Ekjon-kei chine (cross-post memory)** — aj inbox-e daam janlen, kal post-e comment, porshu arek post-e reaction — manush kintu ekjon-i. Agent seta bojhe — ager kotha, chobi, voice, order, emonki team ki uttor diyechilo, sob mone rekhe kotha bole, customer-ke eki kotha duibar bolte hoy na.

---

## 11. NEW FEATURES — VIDEO 23-26 (CAPTION THEKE)

94. **Setup 10 minute + Practice mode** — sign up, page connect, business-er tottho — 10 minute-er moto somoy-ei setup sesh. Shurute agent thake practice mode-e — shudhu tomar test message-er uttor dey, asol customer-er na. Sob thik mone hole ek click-e live. Free credit diye shuru, card lage na. Valo na lagle bondho kore dewa jay.
95. **Voice-e order (speech-to-text)** — customer type kore na, voice pathay — naam, phone number, puro thikana, sob mukhe bole dey. Agent voice-ta lekhay tule ney, type kora message-er motoi pore, ar sekhan thekei order-ta niye ney. Customer-ke abar likhte hoy na, tomakeo boshe shunte hoy na.
96. **Per-reply pricing (reference only)** — masik fee nei, khoroch shudhu tokhon jokhon AI uttor dey, sadharonoto 5-20 poisa proti reply. **Amader system-e eta ৳0 hobe (free local AI) — dashboard-e ৳0 dekhate hobe.**
97. **Niyom shekhano, code chara** — nijer bhashay likhun, "Shukrobar amra bondho" — agent niyom-ta lekhe, nijei test kore, customer-er phone-e kemon dekhabe dekhay. Tumi ha bolle tobei chalu, pochondo na hole ek click-e ager obosthay.

---

## 12. NEW FEATURES — VIDEO 27-30 (CAPTION THEKE)

98. **12-ghontar free delivery offer** — goto 24 ghontay jara message koreche, sobaike ekshathe offer pathano jay. Tara uttor dile agent nijei bojhe offer-ta kar jonno, kotokkhon-er jonno. Tomake hisab rakhte hoy na.
99. **Comment-e naam dhore uttor** — post-er niche ek-er por ek "price?" — agent prottek comment-e naam dhore uttor dey, sathe inbox-e product gulo pathay carousel kore. Keu sara na dile, pore oi comment-ei arekbar mone koriye dey.
100. **Raat 2 tay ragi customer** — tumi ghume, agent torko kore na. Chat-ta tomar team-ke dey, karon likhe rakhe, notification pathay, ar khole ekta support ticket. Sokale uthe ki dekhte hobe, sob ek jaygay.
101. **Dot takeover** — kono customer-ke nije uttor dite chaile chat-e shudhu ekta "." likhun — Messenger ba Business Suite thekei. Sesh hole arekta dot, chat abar agent-er hate, ar tumi ki bolecho setao tar mone thake.

---

## 13. NEW FEATURES — VIDEO 31-36 (CAPTION THEKE)

102. **Follow-up engine (detail)** — daam shune chup hoye gele bikri ekhanei sesh na. Engine nijei thik kore kake, kokhon, ki bole mone korano valo — bhodro vabe, ekbar. Ar kake kichu bola uchit na, setao jane. Prottek agrohi customer lead hoye joma thake.
103. **Parcel tracking auto** — courier connect thakle parcel-er prottek update customer-er inbox-e nije thekei chole jay, tracking link soho. Keu jigges korle agent nije dekhe bole dey parcel ekhon kothay.
104. **Product card (detail)** — inbox-e ek gada chobi na — product card ase: chobi, naam, daam, ar "Eti nite chai" button. Customer click korlei agent bujhe jay konta, order egiye jay. Dekhteo professional.
105. **Live screenshot theke product** — live theke screenshot pathalo, kono code nei. Agent chobi dekhei catalogue theke thik product-ta khuje ber kore, button soho product card pathay. Nishchit na hole kachakachi koyta dekhiye jigges kore ney.
106. **Salam theke delivery porjonto (end-to-end recap)** — prothom salam theke delivery porjonto sob ek system-e: chobi dekhe product chena, button soho card, comment-e naam dhore uttor + inbox-e message, parcel update tracking link soho, daam shune chole gele bhodro follow-up, nije uttor dite chaile chat-e ekta dot.
107. **Raat 12 tay puro order, 0 message** — customer screenshot pathalo, tumi ghumaccho. Agent chobi dekhe product ber korlo, size ar stock janiye dilo, voice note shune thikana tule nilo, order confirm kore receipt pathalo, courier-er khobor nijei janiye dilo, delivery-r por review cheye nilo. Puro ekta order — tumi likhecho 0 ta message.
108. **Transparent billing + caching (reference)** — masik fee nei, jototuku kaj tototuku khoroch, advanced caching-e eki takay onek beshi uttor, prottek hisab khola, takar onke. Shuru korte ek takao lage na. **Amader system-e: khoroch ৳0, hisab khola dekhate hobe.**

---

## 14. PAGE-BY-PAGE — KI THAKBE PROTTEK PAGE-E

### 14.1 Login page
- Brand naam + tagline, email + password, demo login button (admin@inboxbondhu.local / demo1234), "10 minute-e setup" lekha, free credit / card lage na — lekha.

### 14.2 Inbox (main page)
- Left: chat list — customer-er naam, sesh message, somoy (12-hour), unread badge, channel icon (Messenger / Instagram / WhatsApp / Website), status (AI / Human / Paused).
- Middle: khola chat — message gulo, seen tick, typing indicator, product card, bill image, button, voice note, photo.
- Right: customer history panel — ager order, follow-up, booking, team note, return record, courier record, hidden team note.
- Top: search box (naam / phone / order / word), filter (unread / AI / human / channel), reminder button, takeover button ("." dot), AI on/off toggle (oi customer-er jonno alada).
- Reply box: text, `/` slash command-e Save Reply list, suggested reply, emoji, photo attach, voice, send button.

### 14.3 Team
- Team member list, add member, role, assignment, notification, ownership, team note, unlimited member.

### 14.4 Assistant (AI assistant)
- Chat summary (ek click-e), chat niye proshno kora ("daam ki bola hoyechilo?"), porer reply draft, nije pathay na — tumi pore pathabe.

### 14.5 Lead
- Lead list — naam, number, ki chay, follow-up date, status, one-tap follow-up record + lost-sale reason.

### 14.6 Orders
- Order list + filter by status (7 ta status), order detail — customer, chat, product photo, total, naam, thikana, bill image, order-status page link.
- Order create (in-chat form, product page Buy Now form), order edit (Pending-e agent edit, approve-er por log + team notify), order confirm, courier dispatch (one-click, bulk, validation), In-Transit auto.
- Return / damage / cancellation record.

### 14.7 Follow-ups
- Follow-up engine dashboard — kake, kokhon, ki bolte hobe, ekbar-i bhodro vabe, kake bolbe na.

### 14.8 Bookings
- Booking list, booking theke order / follow-up.

### 14.9 AI Agent
- Agent settings: instruction bodlano (mukhe / likhe), test kora, live kora, ager version-e fera, thumbs-up/down training list, rule list (nijer bhashay lekha niyom), practice mode toggle, one-click live, AI off kora (ekjon-er jonno alada).
- Knowledge: PDF / link / chobi theke knowledge add.
- No-invention rule dekhano (hard rule).

### 14.10 Save Reply
- Save Reply list, create/edit, "Answer Automatically" toggle, trigger word, reply (text / photo / voice / product / size chart), stock-aware, price-change, last-14-days statistics, slash command preview.

### 14.11 Products
- Product list — photo, naam, daam, size, stock, category; add product (link / Facebook post / Excel theke), product page (Details → sob chobi, daam, size, delivery date, Buy Now), image match (photo dile catalogue theke khuje ber kora, unsure hole kachakachi koyta dekhano).

### 14.12 Coupons
- Coupon list, create — 3 rokom (%, takay, free delivery), expiry, minimum order, usage limit; agent chat-e + product page-e apply kore; discount order + bill-e dekhay.

### 14.13 Tickets
- Support ticket list — owner, state, koy din khula, solve na howa porjonto khula, ragi customer / troublemaker theke auto ticket.

### 14.14 Settings
- Business info, page connect (Messenger / Instagram / WhatsApp / Website), team, notification (desktop), language, practice mode, billing view (৳0 / Free — kono khoroch nei), guide video.

---

## 15. DATA MODEL (SQLite tables — namgulo bojhar jonno)

- users (owner / team member — naam, email, password, role)
- customers (naam, phone, channel, first seen, note — hidden team note alada)
- conversations (customer, channel, status: AI / Human / Paused, last message, unread)
- messages (conversation, sender: customer / agent / human, type: text / photo / voice / product-card / bill / button, text, somoy)
- products (naam, daam, size, stock, photo, category, description, video link)
- orders (order number, customer, product, quantity, total, naam, phone, thikana, status 7 ta, courier, tracking link, bill, note)
- coupons (code, type, value, expiry, min order, usage limit, used count)
- saved_replies (trigger, reply text, photo/voice/product, auto toggle, use count, last 14 days stat)
- leads (customer, ki chay, follow-up date, status, lost reason)
- followups (lead, kake, kokhon, ki bolte hobe, sent?)
- tickets (owner, reason, state, koy din khula, chat)
- bookings (customer, ki, kokhon, status)
- ai_rules (niyom, ke likheche, test result, live?, version)
- ai_training (vul reply, karon, thik uttor, thumbs up/down, date)
- notifications (kake, ki, somoy, poreche?)
- broadcasts (offer, kake pathano holo, kotokkhon, eligibility)

---

## 16. DEMO DATA (Bangladeshi shop — asol naam/daam na, demo)

- Shop: [bracket — Siam pore dibe] — demo hisebe ekta fashion shop.
- Product (12 ta): Panjabi, Saree, Kurti, T-shirt, Shirt, Jeans, Jacket, Dress, Hijab, Shoe, Bag, Watch — prottek-tar Bangla + English naam, daam ৳500–৳3,000, size, stock, photo (placeholder).
- Customer (8 jon): Bangla naam + phone (017xxxxxxxx — demo), Dhaka + Dhakar baire thikana.
- Order (12 ta): 7 ta status-e vag kora — Pending, On Hold, Approved, Processing, Ready to Ship, In Transit, Delivered.
- Saved Reply (8 ta): delivery charge (Dhaka ৳70 / baire ৳120), COD, size chart, daam, stock, offer, bKash, return policy.
- Coupon (3 ta): WELCOME10 (10%), FLAT100 (৳100 char), FREEDEL (free delivery).
- Team (3 jon): owner + 2 moderator.
- Chat demo: ekta lomba chat (3 din dhore), ekta voice-order chat, ekta "eita ache?" chat, ekta ragi customer chat.

---

## 17. AI RULES — HARD RULES (KOKHONO VANGA JABE NA)

1. **Daam / stock / discount kokhono banano jabe na** — daam asbe sudhu seller-er product list theke. Na janle "jene janacchi" bolte hobe, ar team-ke janate hobe.
2. **Nije theke kono char dewa jabe na** — coupon / offer sudhu seller-er lekha niyom thekei.
3. **Customer-er samne kichu jabe na confirm chara** (voice agent-er khetre) — owner ha bolle tobei.
4. **Save Reply exact match-e kono AI khoroch na** — hubhu uttor jabe.
5. **Seen → typing → reply** — manusher moto, salam-er jobab diye shuru, Sir/Ma'am thik rekhe.
6. **Ekjon-er jonno AI off korle sudhu oi lok-er jonnoi off** — baki sobar jonno cholbe.
7. **"." likhle AI chup** — arekta "."-te abar agent, ar owner ki boleche seta mone rakhte hobe.
8. **Troublemaker / ragi customer-er sathe torko na** — team-e pathate hobe, karon likhe ticket khulte hobe.
9. **Approve kora order agent nije bodlate parbe na** — onurodh likhe team-ke janate hobe.
10. **Practice mode-e asol customer-er kache kichu jabe na** — shudhu test message-er uttor.

---

## 18. CONSTRAINTS — JA KORA JABE NA

- Nexora VPS / domain-e haat dewa jabe na.
- Siam-er approval chara live deploy / publish kora jabe na.
- Brand / price / offer / business claim banano jabe na — na dile `[bracket]`.
- Kono paid API / paid DB / paid service use kora jabe na.
- Test na kore "tested" bola jabe na.
- Video 3-36-r caption theke asha feature-r baire nijer moto feature banano jabe na.
- Kono user / admin data delete kora jabe na Siam-er nirdesh chara.

---

## 19. ACCEPTANCE CHECKLIST — BUILD SESH HOLE JA JA CHECK KORTE HOBE

- [ ] Login kaj kore (demo login diye dhoka jay)
- [ ] Inbox khole — sob channel-er chat ek jaygay, search kaj kore
- [ ] Customer history chat-er pashe dekhay (order, return, team note)
- [ ] Save Reply exact match-e hubhu uttor jay, fuzzy match-e salam/emoji ignore kore
- [ ] Slash `/` command-e Save Reply list ase
- [ ] Product card + "Eti nite chai" button kaj kore
- [ ] Product page khole (Details → Buy Now → form → confirm → bill chat-e jay)
- [ ] Order create / edit / status change kaj kore (7 ta status)
- [ ] Coupon apply hoy (chat-e + product page-e), bill-e char dekhay
- [ ] One-click courier dispatch kaj kore, validation-e missing item dekhay, In-Transit-e jay
- [ ] Parcel tracking link + "amar parcel koi?"-te agent uttor dey
- [ ] Review request jay (order confirm-e rating, delivery-r 1 din por review link)
- [ ] Follow-up engine — kake/kokhon/ki dekhay, ekbar-i pathay
- [ ] Lead capture + follow-up record kaj kore
- [ ] Ticket khole (ragi customer / troublemaker theke), team-e jay
- [ ] Dot takeover kaj kore ("." → AI chup, "." → abar agent, owner-er kotha mone rakhe)
- [ ] AI off (ekjon-er jonno) kaj kore, baki sobar jonno chole
- [ ] Practice mode-e asol customer-er kache kichu jay na, one-click live kaj kore
- [ ] Thumbs-up/down training kaj kore, vul-er jayga thik hoy
- [ ] Rule teaching kaj kore (nijer bhashay → test → preview → ha bolle live → rollback)
- [ ] Voice note theke order neoa jay (demo text hisebe)
- [ ] No-invention rule — product list-er baire daam bolle "jene janacchi" + team notify
- [ ] Seen → typing → reply flow dekhay, salam + Sir/Ma'am thik
- [ ] Multi-message batching — ekshathe asa message-gulo ek uttor-e
- [ ] Comment reply naam dhore + carousel + na sarle mone korano
- [ ] 12-ghontar free delivery broadcast — goto 24 ghontar messenger-der
- [ ] Desktop notification + Chrome extension view (Business Suite-er vitore)
- [ ] Billing view-te ৳0 / Free dekhay (kono khoroch nei)
- [ ] Phone-eo thik moto chole (responsive, 3-dot menu)
- [ ] Naam shudhu `config.js`-e — ar kothao hardcode nei
- [ ] Sob page-e kono error nei, console clean

---

## 20. DELIVERY — KI KI DITE HOBE

1. **Preview link** — Siam check korbe (live publish na, preview matro).
2. **Siam check korar por, tarpor admin panel niye alochona** — user-der sob hiseb (account, payment) rakhar jonno alada kore.
3. **Ekbare FINAL zip** — seshe ekbar-i, bar bar zip na.

---

*Prompt toiri: 30 Nov 2026, 12:23 PM — Siam-er 36 ta video-r upor vitti kore. Naam temporary — Siam pore thik korbe.*
