# InboxBondhu — Consolidated feature list, Videos 1–18 (30 Nov 2026, ~12:16 PM +06)

Research notes only — NOT code, NOT a build instruction. The build is PAUSED
while the remaining videos are reviewed (see status below). Prepared by the
proactivity researcher so the builder and Siam have one clean spec instead of
scattered batch reports.

## Status at time of writing

- Temporary name: **InboxBondhu** — *Sob inbox ek jaygay* (Siam will fix the name later).
- Workspace: `~/workspace/inboxbondhu/` — foundation only: `package.json`
  (Node + Express + SQLite, no paid dependency), `config.js` (brand name single
  source of truth), empty `data/`, `public/index.html` (frontend shell only:
  login screen with demo login admin@inboxbondhu.local / demo1234, dark sidebar
  with 13 nav items). NOT written yet: backend `server.js`, `styles.css`,
  `app.js` — no views, no Save Reply engine, no orders logic, no preview, no zip.
- Siam's order (30 Nov, ~12:02 PM): watch ALL videos first, then build clearly
  — "Sob dekhe banale valo hoto na?" / "Tahole sob clearly kaj korte parta".
  Build paused on that basis.
- Free-cost model (Siam's instruction): users pay Siam; Siam's only cost is
  domain + hosting. No paid API/service — build free AI where needed.
  Save Reply is the free-cost core: repeated questions answered from a saved
  reply = no AI credit cost; AI only for new/dynamic questions.
- Next step per Siam: build the CORE system first, then discuss the admin panel
  (all user accounts/records must be kept there).

## Evidence quality — read this first

- **Videos 1–2: VERIFIED by full playback** (Video 1 flagship overview ~7–8 min;
  Video 2 Save Reply deep-dive ~4.5 min). 70-feature master list from these two.
- **Videos 3–18: CAPTION-ONLY, NOT playback-verified.** The browser could not
  play them (Facebook player black / media CDN never loaded, 0:00/0:00,
  ip/rate-limit on recovery attempts; no sign-in done). Features below come
  from each video's published caption only. Treat every caption-only item as
  "to confirm" — do not present it to Siam as verified, and do not build
  pricing/claims from it without a flag.
- **Videos 19–36: not yet reviewed** at time of writing (batch 19–22 in progress
  in the Website Developer Pro side chat, chat `9aa34119-cb90-4252-a071-6cb3afeb47ac`).
- Open decision, asked in the side chat ~12:11 PM and still unanswered: Siam can
  open the videos in his own phone browser (Facebook signed in, media may play)
  for real playback verification, or the caption route continues. Do not re-ask
  from the main chat while the side-chat batches are still arriving.

## A. Verified (Videos 1–2, full playback)

AiPraktor-style system for Bangladeshi Facebook shops — AI inbox + order
management + CRM:

- One inbox for all: Messenger, Instagram, WhatsApp, website live chat.
- AI agent replies, finds products, recognises a product from a photo.
- Order from inside the chat: order form, confirm, 7 statuses
  (Pending → Delivered).
- Courier booking + tracking; auto-answer to "amar parcel koi?"
- Lead + smart follow-up, team assign, support ticket.
- **Save Reply (Video 2 deep-dive):** write the answer to a repeated question
  once, save it; the system reuses it with no AI credit cost. This is the
  free-cost core.

## B. Caption-only additions (Videos 3–6)

- **Video 3 — Teach the AI in ~1 min:** thumbs-down a wrong reply in the inbox,
  explain the reason by voice; agent finds where the mistake came from and
  fixes only that spot; test on the same customer question before going live;
  one-click activation; thumbs-up on good answers; taught answers re-check
  themselves later. Same thumbs up/down on Facebook + Instagram comments.
- **Video 4 — Voice-controlled dashboard agent:** say it and it is done — add
  product/price/sale/stock from a link, Facebook post or Excel; create an order
  from a customer's chat + courier book + bill + tracking link; assign/label/
  review chats; comment replies; word block; per-post AI notes; change AI
  instructions by voice, then test-then-live, with revert to the previous
  version; knowledge from PDF/link/image; coupons, saved replies, team/
  broadcast/leads/booking/stats/balance/setup; proactive morning advice card.
  Nothing customer-facing goes out without the owner's confirmation.
- **Video 5 — Price in the first message:** AI knows which ad a customer came
  from and gives the price in the first message; replies at night too; team
  takeover — if the owner replies first, the AI stays quiet.
- **Video 6 — Troublemakers:** random/off-topic messages are not engaged —
  chat is forwarded straight to the team; AI can be turned off for just that
  one person at zero further cost.

## C. Caption-only additions (Videos 7–10)

- **Video 7 — Chrome extension:** team stays in Meta Business Suite, no new app
  to learn. Extension sits inside Business Suite — beside an open chat: full
  customer-history summary, draft of the next reply, take the chat over by hand
  and hand it back to the agent, desktop notification when something new arrives.
- **Video 8 — AI assistant (summary, no auto-send):** one click summarises a
  whole conversation (no re-reading a 3-day chat); ask "daam ki bola hoyechilo?"
  and it searches the chat and answers; it also writes the next reply — Siam
  reads it, edits it, sends it himself; it never sends anything on its own.
- **Video 9 — Review auto:** right after order confirm, customer gets a 1–5 star
  rating request in one tap; 1 day after the courier marks "delivered", a review
  request goes out with Siam's own review-link button — nothing to remember.
- **Video 10 — Courier in one click:** an approved order goes to the courier in
  one click, where the real parcel is created — one or many at once. Before
  sending, the system cross-checks the order and shows anything missing; the
  order then moves to In-Transit by itself.

## D. Caption-only additions (Videos 11–14)

- **Video 11 — Bill as a picture:** the moment an order is confirmed, the bill
  goes to the chat as a picture — product photo, total amount, name, phone,
  address, all laid out. With it, a link to the order's own page, where the
  order's stage is always updated, so the customer does not have to keep asking.
- **Video 12 — Coupons, 3 kinds:** percentage off, fixed-taka off, free delivery.
  Expiry date, minimum order, usage count — all settable. If a customer says the
  code in chat, the agent applies it itself; the code also works on the product
  page; the discount shows on the order and the bill.
- **Video 13 — Order-edit rule:** while an order is Pending, the agent itself
  can change address/phone/note and add a product. Once the team approves it,
  the agent changes nothing itself — it writes the request down and informs
  the team.
- **Video 14 — More pictures:** "aro chobi din to" → the agent sends more photos
  of that same product, no searching needed. If a video is asked for, it sends
  the link to a video Siam added. Before taking an order, it reminds the
  customer once of an offer Siam wrote down — only once.

## E. Caption-only additions (Videos 15–18)

- **Video 15 — Button answers:** to "ki ki ache?" no long typing — the agent
  says it in one line and sends the options as buttons; the customer just taps.
  Then product cards side by side, each with an "Eti nite chai" button.
- **Video 16 — "Eita ache?" understood:** if a customer replies to an earlier
  photo with "eita ache?", the agent understands which product is meant — photo,
  voice or text, in the customer's message or on the page — without asking again.
- **Video 17 — Never invents a price:** the agent's rule — price, stock,
  discount are never made up; the price comes from Siam's own product list; it
  gives no discount on its own. What it does not know, it does not guess —
  it says "jene janacchi" and informs the team.
- **Video 18 — Human-like first reply:** first seen, then typing, then the
  reply — just like a person. Starts by answering the salam, keeps Sir/Ma'am
  right, every reply tidy and respectful.

## F. AiPraktor pricing — caption-only, NOT from Videos 1–2

Repeated in the captions of Videos 3, 4, 5: no monthly fee; average cost
৳1–2 per customer including the service; ৳50 free credit / free trial at the
start, no card needed; onboarding by commenting what you sell (AI replies
within ~1 minute and sends an invitation link to the inbox). Website
https://aipraktor.com appears in Video 6's caption. No AiPraktor price was
stated in Videos 1–2 themselves. Siam's own model is different and already
decided: users pay Siam; Siam's cost is domain + hosting only — do not copy
AiPraktor's per-customer pricing into InboxBondhu without Siam saying so.

## What is still missing

1. Videos 19–36 review (in progress in the side chat).
2. The phone-browser vs caption-only decision (pending Siam's answer in the
   side chat).
3. After the core system: the admin-panel discussion (Siam's queued next step —
   all user accounts/records kept there).
4. Siam's final name pick (temporary: InboxBondhu).
