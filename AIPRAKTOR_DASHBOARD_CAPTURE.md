# AiPraktor Real Dashboard Capture — 30 Nov 2026, 1:03–1:21 PM

Source: live capture of a NEW AiPraktor account created for this project
(email ctravelzone@gmail.com, business "InboxBondhu", owner Siam Chowdhury,
mobile 01410414262, FB page link https://www.facebook.com/jerseygolpobd).
Step 3 (connect Facebook page) was SKIPPED via "পরে করব — এখন ড্যাশবোর্ডে যাই".
No Facebook page connected, no permissions granted, no credits bought (balance ৳0),
no messages/changes/spending inside the account. Read-only capture, screen by screen.
Account: BUSINESS OWNER, "On duty" switch on, Light theme, practice mode (not live).

## 1. Dashboard design system (REAL — differs from the public site!)

- The public homepage is DARK. The real dashboard is **LIGHT**: warm off-white/cream
  page background, **white cards** with thin light-grey borders, ~8–12px rounding,
  dark near-black text, **lime primary buttons with dark text**.
- Lime values observed: **#BEF264** (rgb 190 242 100) on AI-credit card + primary buttons,
  #A3E635 loading gradient, #84CC16 (lime-600) text.
- Content column centred, max-width ~1180px. Bold dark headings (~28px, e.g. "Your control room"),
  small ALL-CAPS letter-spaced section labels (e.g. "LEARN EACH SCREEN", "THIS DEVICE"),
  body text dark grey. UI mixes English headings with Bengali body/labels.
- Fixed left sidebar ~220px wide. Sidebar bottom: "SIGNED IN · BUSINESS OWNER /
  ctravelzone@gmail.com", "● On duty" toggle (green dot, checked), "This device" link,
  "Sign out" button.
- Topbar (every page): right side "দেখে নিন · N ভিডিও" video button, Light/Dark theme
  toggle (Light selected), lime "AiPraktor এজেন্ট" pill button bottom-right (opens in-app agent).
  In OUR app the pill reads "InboxBondhu এজেন্ট" (brand from config.js only).
- Below topbar, two dismissible green announcement lines on every page:
  "নতুন: Call Desk — যাঁরা লিখেছেন কিন্তু কেনেননি, তাঁদের কল লিস্ট নিজে থেকেই তৈরি হয়"
  and "এক বাটনে অটোমেটিক রিপ্লাই: Saved replies-এ "Build automatic replies" চাপুন",
  each with "পড়ুন" and "লাইনটি সরান" (×).
- First-visit popup bottom-right: "প্রথমবার এখানে? ১ মিনিটের ভিডিওতে দেখে নিন,
  এটা কীভাবে কাজ করে।" with "দেখুন" / "লাগবে না".

## 2. Real sidebar — exact order (fully loaded)

- WORK: সেটআপ গাইড ০/১, Overview, Inbox, Notifications, Comments, Saved Replies ⚡ Auto
  (tooltip: "Saved replies can answer customers automatically, free"), Analytics,
  Call Desk, Tickets, Bookings, Activity, Announcements (badge 2)
- GROW: Follow-ups, Broadcasts, Knowledge, Website Chat, Agent Desk
- SET UP: Channels, Business Details, Billing, Team, Video Guide
- HELP: Help, Feedback
- QUIRK: while a page loads, a SKELETON sidebar shows DIFFERENT items — WORK adds
  "Leads" and "Orders", GROW shows "Products", "Delivery", "Posts" instead of
  "Knowledge", and "Bookings" disappears. Once loaded, the real sidebar replaces it.
- Leads (/dashboard/leads), Orders (/dashboard/orders), Products (/dashboard/products)
  exist as real pages at direct URLs even though the loaded sidebar does not link them.
- OUR APP: product-selling demo, so the order book MUST be reachable. Insert
  Leads, Orders, Products into WORK (Leads after Inbox, Orders after Leads,
  Products after Orders — matching the skeleton placement) and add Delivery +
  Posts under GROW. This is the product-mode sidebar; the real account is
  services-mode (Siam picked "সেবা দিই"), which is why its loaded sidebar hides them.

## 3. Overview (/dashboard)

- Top card "আপনার AI চালু করুন — দুইভাবে করতে পারেন": left "নিজেই করুন — একদম ফ্রি"
  ("ভিডিও গাইড দেখুন" link), right "ব্যবসা নিয়ে সিরিয়াস হলে — আমাদের টিম পুরোটা
  করে দেবে" with lime "আমাদের টিম সেটআপ করে দিক" button and "এটা লুকান" hide button.
- Cream "সেটআপ শেষ করুন" checklist card: ১ Facebook পেজ কানেক্ট করুন →,
  ২ আপনার সেবা ও ফি লিখুন →, ৩ ব্যবসার তথ্য দিন →.
- "GOOD AFTERNOON · SIGNED IN AS CLIENT ADMIN", heading "Your control room",
  sub "1 page · 0 conversations · your AI is handling 0% of them", "updated just now",
  range buttons 7d / 14d (selected) / 30d.
- Three stat cards: CONVERSATIONS 0 ("0 with a person right now"), HANDLED BY AI 0%
  ("0 chats answered automatically"), WAITING ON A HUMAN 0 ("nobody kept waiting").
- "Your pages" card: one row "InboxBondhu — 0 chats · facebook · 0 open leads",
  badge "Never connected", "Connect this page →" link.
- "Live queue: Nobody is waiting", "Live activity: Quiet so far",
  "Your team: No teammates yet — Invite your team →".
- AI credit summary card: "Your AI credit — the AI only works when there is credit.
  When it runs out, it pauses." BALANCE ৳0, "Add credit →" link.
  (OUR billing stays ৳0 / Free per Siam's model — users pay Siam, his cost ~0.)

## 4. Inbox (/dashboard/inbox)

- Heading "Inbox", sub "Everything you need to answer customers, with the AI
  assistant beside you."
- Left: "ALL CHATS (0)", search "Search by name, number or keyword…", filter
  dropdown "Everyone" (Open / Open for you / Assigned to me / Not a customer /
  Unread / Closed), second dropdown "Newest first" (Oldest first / Longest waiting /
  Shortest reply / Most messages), tabs All (0) / Open for me (0) / Unread (0) /
  Waiting (0), "Load more chats" (disabled), "0 waiting", "No chats here yet."
- "New" button menu: "New chat" (send WhatsApp or Messenger — if you know the number,
  send WhatsApp; if not, send from your page), "New sale" (create an order),
  "Add booking" (book an appointment).
- Centre panel: "The AI can show you how this works — a real chat, replayed."
  with "▶ Watch an example" lime button.
- Right panel: "AI assistant" card, tabs Summary / Ask / Next reply, prompt "When a
  chat is open, its story, answers and next steps are all here.", and "Customer · AI"
  card (disabled, "Open a chat first."). Empty states: "No order yet", "No bookings
  yet", "No customer yet".
- Header: "Watch an example" and "How to use" (⋮) buttons.
- **UPDATE 30 Nov 1:44 PM — REAL INBOX OBSERVED via Siam's own screenshot**
  (file: workspace/user/media_library/image/image-0ae58cea.png — real AiPraktor
  inbox, signed in as ctravelzone@gmail.com, chat open with "Siam Chowdhury").
  The capture's gap is now FILLED — the real inbox works like this:
  - Top of inbox: two green announcement lines (Call Desk / Saved replies) + an
    "Install as an app" banner ("Full-screen, faster, opens from your home
    screen." with lime "Install" + "Don't show again" + ×).
  - Chat list: search "Search name, phone or message" with "/" shortcut; tabs
    Waiting / Unread / **Open 2** / Done; filter chips "Mine", "Unanswered",
    "Filters"; sort "newest first". Each row: avatar, name, last message preview,
    time ("just now", "4mo"), tag + check icons. Open chat row highlighted lime.
    Example rows: "Siam Chowdhury — AI: কি স্যার, কীভাবে সাহায্য করতে পারি?"
    (just now), "Md Mozammel — Hi" (4mo).
  - Open-chat header: name + verified tick + "MESSENGER" badge + "AI answering"
    badge; right side: lime "✓ Done" button, "Later…", "Next 1 left ›",
    "Take over" (dropdown), "Assign", search, pin, "…", ×.
  - Messages: customer bubble LEFT, grey, with avatar, "hi", "1:43 PM". AI replies
    RIGHT: first reply pale yellow/cream bubble — greeting + "আমাদের টিম খুব শীঘ্রই
    আপনার সাথে যোগাযোগ করবে। জরুরি তথ্যের জন্য যোগাযোগ করুন" + business phone
    numbers; second reply light-blue bubble — "কি স্যার, কীভাবে সাহায্য করতে
    পারি?" — each with time + read ticks (✓✓).
  - Composer (bottom): + button, AI sparkle button, image button, emoji button,
    "Type a reply…" input, send arrow, lime mic button.
  - Right panel: "No phone or email on record yet. First seen just now · active
    just now · male", "Add a label" button; "Team note" (add); "Assistant" card:
    SUMMARY section with "Summarize" button ("No summary yet — press Summarize."),
    REPLY section with "Suggest reply" button ("Drafts into the reply box below."),
    "Ask about this customer… e.g. did we qu…" textbox + "Ask" button;
    "Lead" (none), "Follow-ups" (none), "Bookings" (none — "No booking for this
    customer yet." + "+ Add booking"), "AI or person" (AI), "Block this person…".
  - Bottom-right first-visit popup: "প্রথমবার এখানে? ছোট ভিডিওতে দেখে নিন, এটা
    কীভাবে কাজ করে।" with "দেখুন" / "লাগবে না".
  - Inbox header also has an "Alerts" button next to the "Inbox" heading.
  - OUR inbox must match this layout exactly: same chat-list tabs/filters, same
    open-chat header buttons, same bubble colours (customer grey left, AI pale
    yellow + light blue right), same composer, same right-panel sections.
  - **UPDATE 30 Nov 1:46 PM — multi-turn continuation** (file:
    workspace/user/media_library/image/image-a94ba5fa.png): the same chat
    continued — customer follow-up "apnader tour ki koren na ekhon" (1:45 PM,
    grey left bubble); AI replies in light-blue right bubbles — first it asks a
    clarifying question back ("আপনাদের ট্যুর কি এখনো করা হচ্ছে?"), then it defers
    to the team ("এই বিষয়টি টিমের কাছে কনফার্ম করে আপনাকে এখানেই জানাচ্ছি") —
    i.e. when unsure the AI asks back and hands the question to the team instead
    of inventing an answer (no-invention behaviour). Chat-list preview updates to
    the latest AI message. A Notifications badge (1) appears in the sidebar when
    a handover/attention item exists.

## 5. Other sections (all at /dashboard/…)

- **Notifications** (/notifications): "Notifications", sub "Notifications — the one
  place for everything needing a person… Nothing is taken down until someone has
  dealt with it." Search + "New" menu. Tabs All / My notifications / Waiting (0).
  Filters "Everyone", "Newest first". Pills "Unanswered chat", "New message · 0".
  "Show old notifications" disabled toggle.
  **UPDATE 30 Nov 1:46 PM — POPULATED Notifications page observed via Siam's
  screenshot** (file: workspace/user/media_library/image/image-ef902702.png —
  1 real notification exists now). The populated page looks like this:
  - Heading "Notifications", sub (exact English): "The record of every handover,
    AI alert and handed-back follow-up — kept until a person clears it. A phone
    alert can be missed or silenced; this list cannot. If you have already dealt
    with something, mark it done anyway: that is how the queue stays honest."
  - Top-right period buttons: 7d / 30d / 60d (selected) / All time.
  - Four stat cards: WAITING FOR SOMEONE 1 ("nothing closes on its own"),
    PAST ITS TARGET 0 ("older than the page's response time"), NEVER ANSWERED 0
    ("the chat went back to the AI first"), DONE · 60D 0.
  - Tabs: "Needs attention 1" (selected) / Done / All 1. Filter chips: Everything
    (selected) / Handovers / AI alerts / Follow-ups / Calls / Bookings / Payments /
    Website leads / Requests / Given to me / Tickets.
  - "Select all 1" checkbox row, note "tick rows, or select all — nothing is deleted".
  - Notification row: avatar, "Siam Chowdhury NEEDS A LOOK · InboxBondhu",
    "📌 বর্তমানে ট্যুর করা হচ্ছে কি না জানতে চেয়েছেন" (reason line, Bengali),
    "💬 "apnader tour ki koren na ekhon"" (customer quote),
    "🤖 Confirm whether tours are currently available" (AI action line),
    "just now · waited 1m", buttons "Open chat" + "Done". Footer "Showing 1 of 1".
  - Sidebar: Notifications item shows a count badge (1) when items need attention.
  - Our Notifications view must render BOTH states: this populated layout when
    items exist, and the empty state from the first capture when none exist.
- **Comments** (/comments): "Comments", sub "Every comment on your posts — with a
  reply, a hide and a block, in one place." Same top search + New menu. Pills All /
  Unanswered / New comment / Waiting. Card "The AI can show you how this works —
  a real comment, replayed." with "▶ Watch an example".
- **Saved Replies** (/saved-replies): "Saved Replies", sub "Write an answer once,
  send it a hundred times… Each one you can send to one customer, send to everyone,
  or leave to be answered automatically." Top-right "New reply" (disabled until a
  channel is connected) and "⚡ Build automatic replies" lime button. Tabs All (0) /
  Manual (0) / Automatic (0). Search "Search by heading or answer…" + "Anyone"
  dropdown + Filters. "How to" link "দেখে নিন · ২টি ভিডিও".
- **Analytics** (/analytics): tabs Results / Conversations / People. Period 7d / 14d /
  30d / 90d, "All pages" dropdown, "PDF report" button. Four cards: CONVERSATIONS 0
  ("0 replies · 0 sent by the AI"), HANDLED BY AI 0% ("0% of replies were by the AI"),
  MEDIAN FIRST REPLY — ("No replies yet"), MEDIAN RESOLUTION — ("No chats were
  resolved yet"). "Daily conversations" bar chart (7 days). "What comes next":
  "When a page connects, the numbers start coming in." Links "Open billing" and
  "Open orders". "দেখে নিন · ২টি ভিডিও".
- **Call Desk** (/calls): "Call Desk", sub "Who wrote but did not buy — the AI turns
  it into a call list…" Warning card "The Call Desk is off — Set it up once, and the
  list builds itself every day…" Top-right "Add to the list" (disabled) and lime
  "Start the Call Desk" (setup action — do NOT auto-start). Tabs Results (0) /
  Numbers (0) / Settings. Stat cards "Numbers to call 0", "0 dialled · 0 answered",
  "Answered —" / "—", "Callers 0". Settings: "Add people this long after their last
  message" = 1 day (2 hours / 6 hours / 12 hours / 1 day / 2 days / 3 days);
  "Start with people who wrote in the last" = 30 days (7 / 30 / 90 / 365 days /
  Everyone ever); "Calling hours" 10:00 to 21:00; "This does not use credit…
  calling is charged separately." "দেখে নিন · ২টি ভিডিও".
- **Tickets** (/tickets): "Tickets", sub "Everything that must be answered — even
  when the conversation moves on." Top search + New menu. Tabs Tickets (0) / Report /
  Setup. Pills All / Open / Escalated / Overdue / Waiting for you / Waiting for
  customer / Closed. Search "Search ticket, name or number…", "Anyone" dropdown,
  Filters, "New ticket" lime button. SETUP tab: "Ticket kinds — Each kind gets its
  own reply time and its own way of handling… a ticket that does not fit any kind
  is not created." Four kinds, each with প্রথম উত্তর (first reply) + সমাধান
  (resolution) times and "Only pass it on" toggle: Complaint (অভিযোগ) 30 min /
  8 hours; Request (অনুরোধ) 60 min / 24 hours; Support (সহায়তা) 60 min / 24 hours;
  Enquiry (জিজ্ঞাসা) 120 min / 48 hours, pass-it-on-only ON. "Working hours":
  days Fri/Sat/Sun/Mon/Tue/Wed/Thu (all checked), hours 10:00–19:00. "Give each
  ticket to the person who has the fewest open tickets — If everyone has the same
  number, it goes to the person who has been free the longest." (checked.)
  "Switch on" lime button (setup action). "দেখে নিন · ১ মিনিট".
- **Bookings** (/bookings?view=requested): "Bookings", sub "Every request to come,
  call or sit — with the answer, the reminder and the record, all in one place."
  Tabs Requested / Upcoming / Completed / No-show / Cancelled; "Save this view".
  Buttons Excel (disabled), Print (disabled), "Closed days" (disabled),
  "Booking settings →", lime "+ Add booking". Search "Search by name, phone,
  service, serial, note…", Filters, "All pages", "Everyone", grid/list toggle.
  Ten tiles: ALL / TODAY / TOMORROW / THIS WEEK / REQUESTED / NO-SHOW / UPCOMING /
  PENDING / CANCELLED / COMPLETED. Add-booking dialog: radio "We tell them
  ourselves — nothing is sent; you get a reminder to call them" (checked; other
  option sends confirmation/reminders on WhatsApp), fields Customer's name ("What
  do we call them?"), mobile (placeholder "Mobile — 01712345678"), "What the
  booking is for" ("e.g. Italy consultation"), "Date and time (Dhaka)" (mm/dd/yyyy),
  "Price ৳" (optional), "Time in your words" ("e.g. serial 7, ask for Rafi"),
  "Note for the customer" ("bring…, where to come…"), "Speak to type" mic buttons,
  Cancel / "✓ Add booking".
- **Activity** (/activity): "Activity", sub "A full record — who took which chat,
  who answered, what the AI did…" "Export CSV" button, "STREAMING" green badge.
  Pills All / Sources / Dashboard / AI / Auto-Revert / Bulk / Answered. Dropdowns
  "All sources", "All actions", "All teammates".
- **Announcements** (/announcements): "Announcements", sub "Tell your customers
  something once — in their inbox, as a pop-up, or at the top of the dashboard…"
  Search + lime "+ New announcement". Tabs Announcements (0) / Pop-ups (0) /
  Top lines (0) / Settings. Pills All / Live / Scheduled / Draft / Finished /
  Top lines / Pop-ups / Dashboard / Chat. "দেখে নিন · ২টি ভিডিও".
- **Follow-ups** (/followups): "Follow-ups", sub "A friendly nudge, just when a
  customer might have forgotten…" Stat cards DUE TODAY 0, DUE THIS WEEK 0,
  DUE IN THE FUTURE 0, SENT LAST 30 DAYS 0. Tabs Hot / Warm / All; "All pages"
  dropdown; switch (on). "Follow-up is on — the AI sends one reminder, inside
  Meta's 24-hour window." / "Turn it off". "How it works — the exact order":
  ১ First message (right away) — thank-you/price/picture/delivery charge;
  ২ They did not answer — within an hour, name goes on today's follow-up list in
  the Inbox; ৩ In 12 hours — one more message, just one; ৪ Still no answer —
  notification to call them yourself; ৫ Did not buy? — AI writes why, in the
  follow-up's notes. Toggle cards: "Hot: those who almost bought — a 10%
  reminder within 24 hours" (off); "Warm: those who asked — a new offer or price
  within 48 hours" (off); "Follow-ups have a limit — at most one reminder per
  customer, in 24 hours." "দেখে নিন · ১ মিনিট".
- **Broadcasts** (/broadcasts): "Broadcasts", sub "A new offer, a price drop, a
  festival wish — to everyone who has written to you." "New" lime button,
  "Drafts & scheduled · 0", "Sent · 0", switch ON ("Send to all customers
  together"). Composer left, live phone preview right ("PREVIEW — THE CUSTOMER'S
  PHONE", phone mock "Messenger", "Clothing Brand", "Active now"). Steps:
  "1 WHO — Who gets it" (Everyone / Hot — those who almost bought / Warm — those
  who asked and never bought); "2 WHAT THEY SEE — write the message, or let the
  AI write it"; "3 THE OFFER — the deal to put on a card" ("No card" / "Offer card").
- **Knowledge** (/knowledge): eyebrow "WHAT THE AI CAN LOOK UP", heading
  "Knowledge", sub "Put here anything the customer needs to know — the fees, the
  requirements, the packages, the delivery and return rules. The AI takes its
  answers from here." Lime "+ Add" button. "Ask a test question — the same door
  the AI uses": textbox "e.g. Italy te bachelor korte IELTS lage?" with "Ask"
  button. "দেখে নিন · ১ মিনিট".
- **Website Chat** (/website): "Website Chat", sub "Put the AI on your own website
  too…" Amber warning "আগে লাইভ করুন — Your business is still in practice mode,
  so visitors to your website get no assistant answers until you are live. Press
  the button below to set the chat up, and it will go live at once." Lime
  "Set up website chat" button (setup action). "দেখে নিন · ১ মিনিট".
- **Agent Desk** (/agent-desk) — AI AGENT SETTINGS: Language toggle বাংলা / English
  (বাংলা selected). Amber card "Agent Desk isn't set up for this page yet — To test
  the agent in the chat on the right, first tell it about your business on this
  page." Fields "Business name" (InboxBondhu) + "Opening hours" (শনি–বৃহস্পতি,
  সকাল ১০টা–রাত ৮টা). "আপনার নির্দেশনা" (Your instructions) card, sub "Things the
  AI should do exactly as you say — write them in your own words, and switch each
  one on or off. The test chat uses the same text." Four instruction categories,
  all empty, each with "লিখুন" (Write): "About the shop", "Your voice",
  "Your exact words", "Anything else". Bottom "+ নতুন নির্দেশনা যোগ করুন".
  "অবস্থা" (Status) card: "শেষ পরীক্ষার উত্তর" —, "গত ২৪ ঘণ্টায় পরীক্ষা ০",
  "প্রকাশিত সংস্করণ" —, "শেষ প্রকাশ ফিরিয়ে নিন" (disabled). Right column
  "পরীক্ষা করে দেখুন" (Test it): test chat "নতুন চ্যাট" (disabled), textbox
  "গ্রাহক হিসেবে লিখুন…", image + voice buttons (disabled), "Images and voice
  notes you send are kept for 8 days, then deleted." "দেখে নিন · ৩টি ভিডিও".
- **Channels** (/dashboard/pages): "Channels", sub "The pages and numbers the AI
  answers from — connect one, and the AI answers there, too. A Facebook page also
  brings its Instagram." Page card "InboxBondhu — ফেসবুক পেজ", status "Messenger
  মেসেজ — এখনো কানেক্ট হয়নি", lime "কানেক্ট করুন" (setup action), "০টি AI-এর
  কাছে", "০টি আপনার টিমের কাছে", "মোট ০টি চ্যাট", "কেউ অপেক্ষায় নেই",
  "সেটিংস →". Switches: "AI বন্ধ থাকার সময় কথোপকথন মনে রাখা" ON; "উত্তর দেওয়ার
  আগে অপেক্ষা" slider 15 seconds (0–15, "স্বাভাবিক ১৫"); "লিড" switch OFF;
  "Meta-কে বিক্রির খবর" switch ON. "সংরক্ষণ করুন" (disabled).
  **UPDATE 30 Nov 1:51 PM — Channels page, CONNECTED state** (file:
  workspace/user/media_library/image/image-1a2c2758.png — the page is now
  connected; at capture time it was "Never connected"):
  - Top: heading "চ্যানেল", sub (Bengali, about where customers write from —
    Facebook page, Instagram, WhatsApp number, website chat), buttons
    "বাংলা / English" toggle, "ব্যবসার তথ্য", "+ চ্যানেল যোগ করুন". Below:
    a "+ চ্যানেল যোগ করুন" bar.
  - Page card "InboxBondhu", "ফেসবুক পেজ", "শেষ লগআউট ৩ মিনিট আগে",
    "মেসেঞ্জার মেসেজ" toggle ON, "ফেসবুক কমেন্ট" toggle ON,
    "কানেক্ট করা আছে। ফেসবুকের ঠিকানায় কাজ করছে।", buttons "সাইট করুন" /
    "ডিসকানেক্ট করুন", "এটি AI-এর কাছে", "এটি আপনার টিমের কাছে",
    "মোট ৩টি চ্যাট", "কেউ অপেক্ষায় নেই", "সেটিংস →".
  - "AI-এর উত্তর: চালু" card, toggle ON — "AI বন্ধ থাকার সময় কথোপকথন মনে রাখা:
    চালু" + explanation (AI off থাকলে কথা মনে রাখে, আবার চালু করলে মনে করে)।
  - "উত্তর দেওয়ার আগে অপেক্ষা" card — wait input "15", range "০–১৫",
    "স্বাভাবিক ১৫", "সংরক্ষণ করুন" button + explanation (15 second wait)।
  - "লিড: বন্ধ" card, toggle OFF + explanation.
  - "Meta-কে বিক্রির খবর: চালু" card, toggle ON + explanation.
  - Bottom: "আপনার একটি বার্তা চালান? সেটি ব্যবসার তথ্য থেকে যোগ করুন।" +
    "ব্যবসার তথ্য →" button.
  - Our Channels view must render BOTH states: unconnected (first capture) and
    connected (this update), with all four setting cards and their exact
    toggles/defaults (memory ON, wait 15s, lead OFF, Meta sales ON).
- **Business Details** (/dashboard/business): "Business Details", sub "Your
  business's details — what you sell, when you are open, what you charge, and
  what you want the AI to say. Changing anything here updates the AI the next
  time you save." Tabs ব্যবসা / AI কীভাবে কথা বলবে / বুকিং / আপনার সাথে যোগাযোগ /
  সাপোর্ট অ্যাক্সেস / ব্যবসা বন্ধ করুন. Fields: "ব্যবসার নাম" = InboxBondhu; radio
  "আপনি কী করেন?" প্রোডাক্ট বিক্রি করি / সেবা দিই (checked) / দুটোই; "কী সেবা
  দেন?" textarea (placeholder "বিদেশে পড়াশোনার পরামর্শ"); "খোলা থাকার সময়"
  (শনি–বৃহস্পতি, সকাল ১০টা–রাত ৮টা); "ফোন নম্বর" (01XXXXXXXXX); "ঠিকানা"
  (বাড়ি ১২, রোড ৪, ধানমন্ডি, ঢাকা); "আপনার সেবা ও ফি" textarea; "Speak to type"
  mic buttons; lime "সেভ করুন".
  **UPDATE 30 Nov 1:55 PM — ALL Business Details sub-tabs captured (gap filled,
  read-only, nothing changed):** Shared header on every sub-tab: "YOUR BUSINESS
  / Business Details" — "What your business is, what it sells, when it is open
  and how customers pay — set once; every channel answers from it." Banner:
  "আলাদা আরেকটি দোকান বা ব্র্যান্ড চালান? প্রতিটির নিজের নির্দেশনা, প্রোডাক্ট,
  ইনবক্স আর টিম — একই লগইনে।" with "আরেকটি ব্যবসা যোগ করুন" button. Note:
  "আপনার ব্যবসার সব চ্যানেলের AI এই তথ্য দিয়ে উত্তর দেয়: InboxBondhu (Facebook
  page)." Language toggle বাংলা / EN, buttons "নলেজ" and "চ্যানেল". Sub-tab list:
  ব্যবসা (নাম, কী বিক্রি করেন, সময়, ঠিকানা) · AI কীভাবে কথা বলবে (ভাষা, সুর,
  সম্বোধন, প্রথম মেসেজ) · বুকিং (বুকিংয়ের নিয়ম ও মেসেজ) · আপনার সাথে যোগাযোগ
  (আমরা যে নাম ও নম্বরে যোগাযোগ করি) · সাপোর্ট অ্যাক্সেস (আমরা আপনার ডেটা দেখতে
  পারব কি না) · ব্যবসা বন্ধ করুন (কিছু মুছে যায় না).
  - (a) "AI কীভাবে কথা বলবে" (?section=voice) — Heading + sub "ভাষা, সুর,
    সম্বোধন, প্রথম মেসেজ". Fields: "উত্তরের ভাষা" dropdown = "বাংলা" (options:
    বাংলা, ইংরেজি, "দুটোই — গ্রাহক যে ভাষায় লেখে"); "কথার ধরন" text field:
    "আন্তরিক, ছোট ছোট উত্তর", hint "সে কেমন সুরে কথা বলবে।"; "গ্রাহককে কী বলে
    ডাকবে" — radio "স্যার / ম্যাম" selected, "ভাইয়া / আপু" unselected, checkbox
    "নামসহ ডাকবে" unchecked; example "যেমন: জি স্যার · জি ম্যাম"; note "ইনবক্সে,
    কমেন্টের উত্তরে আর কমেন্টের পরের মেসেজে — সবখানে এভাবেই ডাকবে।"; "প্রথম
    মেসেজ" text field: "আসসালামু আলাইকুম! কীভাবে সাহায্য করতে পারি?", hint "কেউ
    প্রথমবার লিখলে অ্যাসিস্ট্যান্ট কী বলবে। খালি রাখলে সে নিজের মতো করে শুভেচ্ছা
    জানাবে।"; "সেভ করুন" button.
  - (b) "বুকিং" (?section=bookings) — Heading + sub "বুকিংয়ের নিয়ম ও মেসেজ".
    Fields: "কীসের বুকিং হয়" (অ্যাপয়েন্টমেন্ট, সার্ভিস, ভাড়া, সিট, রুম);
    "বুকিং শুরুর আগে কোন প্রশ্ন করবে?" (placeholder "নাম, ফোন নম্বর, তারিখ,
    সময়, কয়জন"); "বুকিং নেওয়ার পরে কী করতে হবে?" (placeholder "যেমন: অগ্রিম
    টাকা কত লাগবে, কীভাবে পাঠাবে, কোন নম্বরে"); "সব বুকিংয়ের আগে কী জিজ্ঞেস
    করবে?"; "আপনার প্রতিটা জায়গা"; "পেমেন্ট" (placeholder "বিকাশ:
    01XXXXXXXXX"); "কনফার্মেশনে যা যা থাকবে" — checkboxes "ঠিকানা",
    "পেমেন্টের নির্দেশনা", "লোকেশন", "বাতিলের নিয়ম"; footer "Added to every
    confirmation". No Save button visible on this tab.
  - (c) "আপনার সাথে যোগাযোগ" (?section=contact) — Heading + sub "আমরা যে নাম ও
    নম্বরে যোগাযোগ করি". Card heading "আমরা আপনার সাথে যেভাবে যোগাযোগ করব".
    Fields: "আপনার নাম" = "Siam Chowdhury"; "আপনার মোবাইল নম্বর" (Siam's own
    number, on file); "সেভ করুন" button.
  - (d) "সাপোর্ট অ্যাক্সেস" (?section=access) — Heading + sub (support team can
    see chats/leads/orders/bookings/calls/reports or not — owner's choice).
    Status: "বন্ধ — আমরা আপনার গ্রাহকের ডাটা দেখতে পারি না।" Buttons: "২৪
    ঘণ্টার জন্য দিন", "৭ দিন", "যতদিন আমি বন্ধ না করি". Lower section: "আমাদের
    দিক থেকে কে কখন কী দেখেছে বা চেঞ্জ করেছে" — "এখনো কিছু নেই।"
  - (e) "ব্যবসা বন্ধ করুন" (?section=close) — tab opens but its content panel
    is EMPTY (no heading, field or button, even after waiting/scrolling).
    Our version: show the tab with a simple "nothing here yet" placeholder.
  - OUR Business Details must have all six sub-tabs with these exact fields.
    The "AI কীভাবে কথা বলবে" (voice/tone/address/first message) fields also
    feed our AI Agent settings.
- **Billing** (/dashboard/billing): tabs Overview / Add credit / History. OVERVIEW:
  "Your AI credit — Your credit is what the AI spends. When it runs out, it
  pauses." AI-credit card "No credit yet", BALANCE ৳0, lime "Add credit" button.
  "Low balance warning — Warn me when the balance drops below ৳10 (standard)"
  with "Change". "Where your money went": Today / Yesterday / 7 days / 30 days /
  This month (pressed) / Last month / "Pick dates", "Adding up your spending…",
  link "See every AI request — what, when, for which customer, and its price".
  "Setup service" card: "Ask for the setup service — Would you rather have it
  done for you? Our team will set up your business, page and AI exactly as you
  want it — and test it." lime "Ask for the setup service" + "Video guide".
  ADD CREDIT: amounts ৳1,000 (selected) / ৳2,000 / ৳5,000 / ৳10,000; "You pay
  ৳1,000 / Credit added ৳1,000 — The full amount becomes credit." Min top-up
  ৳1,000. "Choose what you pay for": AI credit vs "WhatsApp · ৳1,000 a month".
  Lime "Pay ৳1,000" (disabled until terms checkbox: "I have read the terms,
  including the refunds section"). Payment logos: Bangla QR (RECOMMENDED), bKash,
  Nagad, Visa, Mastercard, Internet banking — via SSL Commerz. "AI credit does
  not expire. It is not refundable once used." "Send a payment link": AI CREDIT
  ৳1,000 / ৳2,000 / ৳5,000; WHATSAPP None / 1 / 3 / 6 / 12 months;
  "৳1,000/month per WhatsApp number"; "Make payment link" (disabled),
  "5 of 5 links left today".
  **UPDATE 30 Nov 1:55 PM — Billing HISTORY tab captured (gap filled, read-only,
  nothing changed):** Heading "Billing", sub "Your AI credit, how to add more,
  and everything it was spent on. No monthly fee — you only pay for what your
  assistant does." Tabs Overview / Add credit / History. Top card: "AI credit —
  ৳49", "Free trial · 7 days left", "Healthy", "AI replies are paid from your
  credit. It runs out only when customers write to you.", "Warn me at ৳10",
  "Updated 11m ago". Buttons "Add credit", "How credit works".
  (Note: the ৳50 free trial credit appeared once the page was connected — the
  first capture showed ৳0 because no page was connected yet. Balance ৳49 after
  ৳1.04 spent on real AI replies.)
  - "What AI has been doing — Nov 1 – 30, 2026" (period selector "Nov 2026").
    Chart "SPENT — ৳1.04 · Nov 1 - 30, 2026", daily bars (all ৳0 except Nov 30:
    ৳1.04). "Busiest day: 2026-11-30 · ৳1.04". "WHERE IT WENT: Customer reply —
    ৳1.04 · 100%".
  - "Your statement — 2 lines": "AI usage · 2 answers to 1 customer · 30 Nov ·
    whole day" −৳1 (expandable: "1 customer wrote, AI answered 1, team 0",
    "About 2 messages per customer", "Spent ৳1 · ৳1.04 per customer AI
    answered", "Chats — ৳1 — answering messages, looking up products and your
    knowledge"); "Free trial credit · 30 Nov, 1:42 pm" +৳50.
  - "Every request, newest first — Showing 3". Table columns WHEN | WHAT IT WAS
    FOR | CUSTOMER | COST. Rows: Nov 30, 1:45 PM | Customer reply | 091238 |
    ৳0.088; Nov 30, 1:45 PM | Customer reply | 091238 | ৳0.150; Nov 30,
    1:43 PM | Customer reply | 091238 | ৳0.801. (Statement rounds usage to −৳1;
    request table totals ৳1.04.)
  - OUR Billing History tab copies this LAYOUT (spent chart, statement lines,
    per-request table) but keeps Siam's model: ৳0 / Free (no real credit, no
    payment). Do NOT copy the ৳50 trial / ৳1.04 spend values.
- **Team** (/dashboard/submasters): "Team", sub "Teammates who answer customers
  and work the orders. Each is invited by email and chooses their own password;
  a group says what they can do." Lime "Invite teammate" button; "Groups" link
  ("A group says what its people can do — Inbox, Orders, Products, Accounts and
  your own."). "No teammates yet. Invite someone to share the workload."
  "Record of changes" collapsible. "দেখে নিন · ২টি ভিডিও".
- **Video Guide** (/dashboard/videos): "LEARN EACH SCREEN / Video Guide", sub
  "প্রতিটি স্ক্রিনের ছোট ভিডিও, সব এক জায়গায়। যেটা দরকার সেটায় চাপুন — ভিডিও
  কোণে চলবে, আপনি কাজ চালিয়ে যেতে পারবেন।" "০ / ৬৯ দেখা হয়েছে", search
  "ভিডিও খুঁজুন — যেমন অর্ডার, ইনবক্স". 69 videos in groups: SETUP (6 × 1 min),
  DELIVERY (1), OVERVIEW (9-min agent explainer + 1-min control room), INBOX (7),
  PRODUCTS (9), ORDERS (7), COMMENTS (2), SAVED REPLIES (2, incl. 19-min
  walkthrough), AGENT DESK (3), KNOWLEDGE, NOTIFICATIONS, LEADS (4 min), CALL
  DESK (2 × 23/20 min), PAGES (6), BILLING (2), TEAM (2), ACTIVITY, ANALYTICS (2),
  FOLLOWUPS, BROADCASTS, POSTS (3 min), WEBSITE CHAT, FEEDBACK, THIS DEVICE,
  BOOKINGS, GROUPS, ME ("My numbers"), HELP, ANNOUNCEMENTS.
  (Our Video Guide: same groups + titles + durations; videos themselves are
  placeholders — we have no video files. Do NOT invent video URLs.)
- **Help** (/dashboard/help): heading "AiPraktor এজেন্ট" (ours: "InboxBondhu এজেন্ট"),
  video "ভিডিও: এজেন্ট কী কী পারে, কী পারে না · ৯ মিনিট", Language বাংলা/English
  toggle, "আমরা এখন আছি — সাধারণত কয়েক ঘণ্টার মধ্যে উত্তর দিই।", "আপনার প্রশ্নের
  উত্তর দেবে AiPraktor-এর সাপোর্ট টিম" (ours: InboxBondhu support), "ফিচার চাইতে
  চান? মতামত দিন →", lime "নতুন প্রশ্ন" button, "এখনও কোনো প্রশ্ন নেই।"
  New-question form: topic chips AI উত্তর দিচ্ছে না / ভুল বলছে, Facebook / WhatsApp
  কানেক্ট করা, রিচার্জ ও ক্রেডিট, প্রোডাক্ট, অর্ডার, সেটআপ, অন্য কিছু; textbox
  "AiPraktor এজেন্ট-কে বলুন, কী দরকার — লিখুন, অথবা বাক্সের মাইকে বলুন — বা নিচে
  ভয়েস মেসেজ পাঠান…", "Speak to type" mic, "স্ক্রিনশট" button, "ভয়েস মেসেজ"
  (record up to 3 minutes), "পাঠান" (disabled), tip "স্ক্রিনশট পেস্ট করুন — ছবি
  কপি করে এখানে Ctrl+V চাপুন…".
- **Feedback** (/dashboard/feedback): "মতামত", sub "আপনার মতামতই AiPraktor-কে
  এগিয়ে নেয়…" (ours: InboxBondhu), type radio নতুন ফিচার (checked) / ব্যবহার করা
  কঠিন / কিছু কাজ করছে না; textbox "এখানে লিখুন, অথবা মাইকে চেপে বলুন…",
  "Speak to type" mic, "স্ক্রিনশট যোগ করুন" (max 4 images), "ভয়েস মেসেজ",
  "পাঠান" (disabled), "আপনার ব্যবসার পাঠানো মতামত — এখনও কিছু পাঠানো হয়নি".
- **This device** (/dashboard/device): "This device", sub "What this phone or
  computer does when a customer needs you. Change anything here, whatever you
  answered before — nothing on this page ever pops up by itself." Cards:
  Notifications OFF — "This device gets no notifications…" lime "Turn on";
  "Sound on the Inbox" OFF — "A short ping (and a buzz on a phone) when a new
  chat starts waiting, while the Inbox is open on this device." "Turn the sound
  on"; "The app" (IN THE BROWSER) — "Open your browser's menu and choose Install
  app (or Add to Home screen)."; "These settings are remembered on this device
  only — your other phone or computer keeps its own." "Two-step sign-in" — 6-digit
  code from an authenticator app after password, lime "Set up two-step sign-in";
  "Sign out of every device" — "Sign out everywhere".

## 6. Pages reached by direct URL (not in loaded sidebar)

- **Leads** (/dashboard/leads): "Leads — Every potential customer — captured by
  your AI, from chats, or added by hand." Stat cards OPEN LEADS 0, PIPELINE VALUE
  ৳0, DUE TODAY 0, WON (30D) 0. Tabs Today / Pipeline (pressed) / List / Results.
  Search "Search name, phone, need, notes…", "Anyone", Filters, Export,
  lime "+ Add lead". Keyboard hints "J / K move · Enter open · / search".
  "Leads are off" card, switch OFF — "The AI does not write down leads and you
  get no follow-up notifications…" (lead capture also OFF in Channels).
- **Orders** (/dashboard/orders): skeleton first shows tabs Orders / Customers /
  Scan / Courier / To chase / Report / Discounts, search "Search name, phone or
  order number…", "All sources" dropdown, "Show test orders" checkbox, Filters,
  Export dropdown, lime "+ New order", status pills All / Pending / On Hold /
  Exported / Approved / Processing / Ready to Ship / In-Transit / Delivered /
  Flagged / Cancelled / Store — then resolves to services-mode message: "This
  account sells services, so there is no order book here. Requests for a visit,
  a call or a seat are under Bookings. If you also sell products delivered to
  customers, change what your business sells to both on Setup — your business's
  details, and the order book opens here." The 7-status order flow could NOT be
  observed for this services account (statuses above are from the loading
  skeleton only). "দেখে নিন · ৬টি ভিডিও".
- **Products** (/dashboard/products): "This account sells services, so there is no
  product catalogue here. Your services, fees and rules live in the assistant's
  instructions and, once it is switched on, the knowledge base. If you also sell
  products delivered to customers, contact your account manager to switch the
  account to both." "দেখে নিন · ৯টি ভিডিও". No Coupons page was found —
  "Discounts" exists only as a tab in the Orders loading skeleton.
  (OUR app keeps the full product catalogue + coupons — our demo sells products.)

## 7. Differences from the public homepage

- Homepage: dark/black marketing site, English-first, hero "You run the business.
  AI handles the hassle.", animated Messenger demo, 7-step example order
  (voice-note order #22987, courier Steadfast/Pathao, review ask), handover flow,
  mock chat drawer (Rafi Ahmed, 2 orders, Summary/Ask/Next reply/Create lead),
  pricing pay-as-you-go (free ৳50 credit for 7 days when a page is connected;
  top-ups ৳1,000/2,000 via bKash/Nagad/bank; credit never expires), footer
  support@aipraktor.com, trade licence TRAD/DSCC/061672/2026.
- Dashboard: light cream, mostly Bengali UI, app-style sidebar, real state:
  0 conversations, 0 credit (the promised ৳50 free credit is NOT present — Billing
  shows "No credit yet / BALANCE ৳0" because no page is connected yet),
  "Never connected" page, practice mode not live.
- NEVER copy into our app: the AiPraktor name, logo, support@aipraktor.com,
  trade licence, or "AiPraktor" wordmark. Brand stays "InboxBondhu" from config.js.

## 8. Gaps — what could NOT be captured

- (a) No open chat: real message bubbles, composer, AI-assistant panel, customer/
  order panel in the Inbox could not be observed. (b) Orders list/detail, the
  7-status flow, product catalogue, coupons/discounts unavailable for this
  services-type account (only skeleton pills). (c) Billing History tab not opened.
  (d) Business Details sub-tabs beyond "ব্যবসা" listed but not opened.
- Everything else in the assignment was visited and read.

---

## UPDATE 30 Nov 2:05–2:06 PM — Siam's screenshots: real Products + Delivery pages

### Products page (screenshot image-1cc93086.png, 2:05 PM)
Real URL /dashboard/products. Sidebar (loaded) confirms: WORK = Overview, Inbox,
Notifications (badge 1), Comments, Saved Replies ⚡ Auto, Orders, Analytics, Call
Desk, Tickets, Activity, Announcements. GROW = Follow-ups, Broadcasts, **Products**,
Delivery, Posts, Knowledge, Website Chat, Agent Desk.
- Heading eyebrow "PRODUCTS", H1 "Products". Subtext (exact): "The catalog the AI
  sells from, uploaded here or read from your store. Every product is indexed once,
  on your account's AI credit, so the AI can tell which product is in a customer's
  photo and suggest the right one when they ask in words. A sync shows you what it
  would change before it changes anything."
- Tabs: **Catalog (0)** / Sync / Photos / Stock (on) / Offers / Numbers. Right side
  of tab row: "InboxBondhu".
- 6 stat cards: PRODUCTS 0 ("live on this page"), WITH A PHOTO 0 ("every product"),
  FEATURED 0, HIDDEN 0 ("the AI never off…"), EDITED IN PANEL 0 ("not in the sourc…"),
  DELETED 0 ("restore any time"). (0 because this account has no products — services
  mode. Our demo has 12 products, so our cards show real counts.)
- Search "Search by code, name or category" + "All products" dropdown + "nothing to
  show" + lime "+ Add product".
- Empty state: "No products yet" — "Add a product here, or upload a CSV of the whole
  catalogue on the Sync tab and approve its preview. The products land here." + lime
  "+ Add product".
- OUR Products view must match this layout (tabs + 6 cards + search + empty state),
  with our 12 demo products listed in the Catalog tab, plus our image-match search
  and add/edit/buy flows kept inside it.

### Delivery page (screenshot image-e1622c72.png, 2:06 PM)
Real URL /dashboard/delivery. Heading "ডেলিভারি" (Bengali) with বাংলা/EN toggle.
Subtext: "ডেলিভারি চার্জ, কত দিনে পৌঁছায়, আর আপনার কুরিয়ার। গ্রাহক জানতে চাইলে
AI এখন থেকেই বলে।"
- Left sub-nav ("ডেলিভারির সেকশন"): **ডেলিভারি চার্জ ও সময়** (selected; "চার্জ,
  কত দিনে পৌঁছায়, কয়েক দিন") · গ্রাহককে মেসেজ ("অর্ডার পৌঁছালে গ্রাহক কী জানবেন")
  · কুরিয়ার ("কোন কুরিয়ারে পার্সেল যাবে") · অর্ডার নাম্বার ("অর্ডার নাম্বার কোথা
  থেকে শুরু") · অর্ডার স্ট্যাটাস ("নিজের ধাপ, ধাপের নিজের নাম").
- "ডেলিভারি চার্জ ও সময়" panel: heading + sub "চার্জ, কত দিনে পৌঁছায়, কয়েক দিন".
  Paragraph: assistant tells customers the charge from the product page / order
  form / AI order; if no charge is set it asks instead of guessing. "কোথায় বিক্রি
  করেন" dropdown: "বাংলাদেশ (ঢাকার ভেতরে / বাইরে)". Note: the two charges are used
  by the order form, product page and AI orders — whichever courier, one inside
  Dhaka, one outside.
  - ঢাকার ভেতরে: চার্জ (টাকা) **৭০**, সবচেয়ে দ্রুত (দিন) **১**, সবচেয়ে দেরি (দিন) **২**.
  - ঢাকার বাইরে: চার্জ (টাকা) **১০০**, সবচেয়ে দ্রুত (দিন) **৩**, সবচেয়ে দেরি (দিন) **৫**.
  - "দিন গোনা হয় পার্সেল কুরিয়ারে দেওয়ার দিন থেকে।"
  - Free-delivery threshold note: set it in Orders → Discounts, with your price and
    the AI's discount.
  - Cut-off: "এই সময়ের আগে অর্ডার সেদিনই কুরিয়ারে যাবে (২৪ ঘণ্টার ঘড়ি, যেমন ১৭ =
    বিকেল ৫টা)" — input **১৭**.
  - "ঢাকায় থাকলে প্রতিটি অর্ডার যেদিন আসে সেদিন থেকেই গোনা হয়।"
  - Non-delivery days: weekday buttons রবি সোম মঙ্গল বুধ বৃহস্পতি শুক্র শনি
    (শুক্র + শনি appear selected as the non-delivery days).
  - Lime button "ডেলিভারি সেভ করুন" + "সেভ করা আছে।"
- NOTE: real default outside-Dhaka charge is ৳100, NOT the ৳120 from the Video 2
  example. Our config default changes to 70 inside / 100 outside, 1–2 days inside,
  3–5 days outside, cut-off 17, off-days Fri+Sat.
- OUR Delivery view must become this settings page (5 sub-sections). Our existing
  dispatch/tracking content moves under the "কুরিয়ার" sub-section (courier choice
  + dispatch + tracking), not as the page's main content.

### Sidebar order correction (from both screenshots)
Real loaded sidebar order is now confirmed by two screenshots:
- WORK: সেটআপ গাইড, Overview, Inbox, Notifications, Comments, Saved Replies,
  Orders, Analytics, Call Desk, Tickets, Bookings, Activity, Announcements.
  (No Leads item in the loaded sidebar; Leads exists at a direct URL and in the
  loading skeleton after Inbox — keep it in WORK after Inbox so the feature stays
  reachable.)
- GROW: Follow-ups, Broadcasts, **Products, Delivery, Posts**, Knowledge,
  Website Chat, Agent Desk.
- Our current sidebar is WRONG here: it has Leads/Orders/Products in WORK after
  Inbox, and Delivery/Posts at the end of GROW after Agent Desk. Fix to the order
  above. Keep our extra views (Assistant, Coupons) at the end of WORK after
  Announcements so they stay reachable.

### Business Details — "ব্যবসা" tab (screenshot image-e9f054ec.png, 2:08 PM)
Real URL /dashboard/business. Heading "Business Details", sub "What your business
is, what it sells, when it is open and how customers pay — set once; every channel
answers from it." Banner "আলাদা আরেকটি দোকান বা ব্র্যান্ড চালান?" + lime "+ আরেকটি
ব্যবসা যোগ করুন". Note: "আপনার ব্যবসার সব চ্যানেলের AI এই তথ্য দিয়ে উত্তর দেয়:
InboxBondhu (Facebook page)." with বাংলা/EN toggle. Quick-link buttons under the
note: **প্রোডাক্ট / ডেলিভারি / নলেজ / চ্যানেল**.
- Left sub-nav ("ব্যবসার তথ্য") — **CORRECTION to the 1:55 PM capture**: the 2nd
  item is "পেমেন্ট ও ফেরত" ("গ্রাহক কীভাবে টাকা দেন, ফেরতের নিয়ম"), NOT "বুকিং".
  Full list: ব্যবসা (selected; "নাম, কী বিক্রি করেন, সময়, ঠিকানা") · পেমেন্ট ও
  ফেরত · AI কীভাবে কথা বলবে ("ভাষা, সুর, সম্বোধন, প্রথম মেসেজ") · আপনার সাথে
  যোগাযোগ ("আমরা যে নাম ও নম্বরে যোগাযোগ করি") · সাপোর্ট অ্যাক্সেস ("আমরা আপনার
  ডেটা দেখতে পারব কি না") · ব্যবসা বন্ধ করুন ("কিছু মুছে যায় না"). (The 1:55 PM
  capture saw a "বুকিং" tab instead — that was when the account was services-type.
  See conditional rule below.)
- "ব্যবসা" panel fields: ব্যবসার নাম ("InboxBondhu"; hint "যে নামে গ্রাহকরা
  আপনাকে চেনে"); **"গ্রাহক আপনার কাছ থেকে কীভাবে কেনেন?"** radio — "প্রোডাক্ট,
  গ্রাহককে অর্ডার ডেলিভারি হয়" (SELECTED) / "সেবা, আপনার/টিমের বুকিং" /
  "দুটোই"; explainer: "প্রোডাক্ট অর্ডার হয়, তারপর ডেলিভারি যায়। সেবা বুক করা
  যায় — আপনার/টিমের, ভিডিও, কল, সিট বা অন্য ভাবেই — আর আপনার প্রোডাক্ট
  ডেলিভারি..."; কী বিক্রি করেন? (hint "কয়েকটি শব্দের মধ্যে — পোশাক, কসমেটিকস,
  ইলেকট্রনিকস।"); খোলা থাকার সময় (hint "যাতে সে কখনো মাঝরাতে ফোন করার কথা না
  দেয়।"); ফোন নম্বর (hint "কোনো গ্রাহক মানুষের সাথে কথা বলতে চাইলে
  অ্যাসিস্ট্যান্ট এই নম্বরটি দেবে।"); ঠিকানা (hint "গ্রাহক কখনো আপনার কাছে এলে
  কোথায় আসবে।"); lime "সেভ করুন".
- **CONDITIONAL RULE (Siam, 2:08 PM): the business-type radio drives what shows
  elsewhere.** প্রোডাক্ট selected → sidebar shows Products + Delivery (GROW).
  সেবা selected → sidebar shows Bookings + Business Details shows the "বুকিং" tab.
  দুটোই → both show. Evidence: 1:55 PM capture (services-type account) had a
  "বুকিং" Business Details tab; this 2:08 PM screenshot (product-type selected)
  has "পেমেন্ট ও ফেরত" instead and Products/Delivery in the sidebar. OUR build:
  implement this rule — Business Details "ব্যবসা" tab saves the type; sidebar and
  Business Details sub-tabs re-render from it; demo default = প্রোডাক্ট (matches
  our product-selling demo + the real account's current selection). Demo field
  values must be neutral demo data — NEVER hard-code Siam's real address/phone/
  business details from this screenshot into the demo seed.
- "পেমেন্ট ও ফেরত" tab content was NOT captured in detail (only its title +
  subtext). Build it with sensible demo fields: payment methods (bKash / Nagad /
  COD / bank), return window + return rules. Mark as demo content.

### A-to-Z sweep (2:12 PM) — Orders book, Products tabs, Delivery sub-sections, পেমেন্ট ও ফেরত
Read-only capture, nothing changed. Account now: "1 page · 2 conversations · AI
handling 100%". Orders book and catalog still 0 (empty states).

**ORDERS book** (/dashboard/orders): Heading "Orders". Subtext: "Every order that
came through the AI, the site or your team — one book, one truth. Counted orders
never disappear; cancelled and returned ones stay here as a record, and you can look
up any old order by its number." Top tabs: Orders, Customers, Scan, Courier, To
chase, Report, Discounts. Search "Search name, phone or order number...". Controls:
"All sources" dropdown, "Show test orders" checkbox (unchecked), "Filters" button,
"Export" dropdown, "New order" button. Status pills: All, Pending, Approved,
Processing, Ready to Ship, In-Transit, Delivered, Flagged, On Hold, Exported,
Cancelled, Returned. Empty state: "No orders yet" / "Orders taken by the AI, the
site or your team will appear here." Sidebar note: "Orders are counted in Reports
and Delivery. An order that is counted never disappears."
OUR Orders view must add: the 7 top tabs (Orders/Customers/Scan/Courier/To
chase/Report/Discounts — Discounts = our Coupons), the extra pills Flagged /
Exported / Cancelled / Returned (counts from data, 0 when none), "Show test orders"
toggle, Export, and the empty state text. Keep our 12 demo orders + 7-status flow.

**PRODUCTS tabs** (/dashboard/products; Catalog already known):
- Sync: "Where the products come from · InboxBondhu, last sync: never". "The
  catalog is read from here on every sync. A sync always shows a preview first;
  nothing changes until you approve it." Sources: "Uploaded here" (selected),
  "WooCommerce". Upload Excel (.xlsx) or CSV, one row per product; columns read by
  name ("Product Name", "Current Price", "Image Link", নাম …); preview before
  anything is sent. Radios: "Add new and update existing (keeps everything else)"
  (selected) / "Replace my whole list". Buttons: "Upload a file", "Download
  template (Excel)", "Export my products (Excel)". "Before you upload": 4 numbered
  rules (template + "How to fill" sheet, EXAMPLE- rows skipped, only first sheet
  read, .xls/Numbers/OpenDocument must be .xlsx/CSV first, no code column → code
  made from name, bulk edit via Export → change → upload). "The optional columns":
  regular_price (higher pre-discount price, crossed out on product page, said in
  chat as % off; price stays what customer pays); product_link (full https://);
  options (choices with |, e.g. S | M | L | XL; own price 1 litre=630 | 1.5
  litre=830; option_name Size/Volume/Colour; up to 5 options with /; "(out)"
  marks sold out); one row per colour/combination with same code/name = one
  product; details (Length: 54 inch; Material: Georgette); ask_customer (Body
  length; Name to print, *=must answer); photo_2 to photo_6. "A column you leave
  out — or leave empty on every row — changes nothing that is saved." "Photo links
  must open for anyone: a Google Drive photo needs Share → Anyone with the link →
  Viewer". CURRENCY "Shown next to every price" = "BDT" + Save (disabled). "Sync
  now — preview first" (disabled). "Every sync · the last 20 · click one to see its
  jobs" — "No sync yet." "Videos and product links, many at once": download list,
  paste video_link/product_link beside each product, upload, preview first.
  Buttons: "Download your product list (Excel)", "Upload the filled file".
- Photos: "Photos". Sub: "How the AI uses your photos — and how to check whether
  it can tell your products apart." Panel "Try it: show the AI a photo": pick a
  photo from the catalog or upload one from a customer; AI shows what it sees
  (which product, closest match); upload is not saved. "Upload a photo" / "Choose
  a product photo" / "or upload any photo". "Test on a photo from your catalog" —
  "Try with the example photos". Result area: "The answer below shows what the AI
  would decide." Empty: "Pick a photo from the catalog, or upload one — the AI's
  answer appears here."
- Stock: "Stock". Sub: "Stock counting is on. A counted product with nothing
  available is told to customers as unavailable; a product you have not counted is
  unlimited." Button "Switch off". Search "Search code, name or size...". Button
  "Low or out only" ("Only counted items with 5 or fewer available"). Stats: "0
  items · 0 counted · on hand 0 · reserved 0 · available 0 · with courier 0 ·
  coming back 0". Empty: "No products yet — Stock is counted per product. Add your
  products on the Catalog tab first."
- Offers: "SPECIAL OFFERS — none". Sub: "The AI presents these product codes as
  today's offers while their period runs, and answers 'any discount right now?'
  from this list. Set the price in your store or on the Products screen — this list
  never changes a price." Fields: "Product code" (placeholder "e.g. WB4485"),
  "Label the AI may use (optional)", "Starts on" ("empty = already running"),
  "Ends on" ("empty = until removed"), "One line for the AI (optional)"
  (placeholder "e.g. buy 2 → delivery free"). Button "+ Add offer".
- Numbers: "Numbers". Sub: "How your product pages are doing: how many times a
  customer opened one, tapped Buy Now, and ordered there. These are orders placed
  on the product page, not every order of the shop — an order taken in the chat or
  written by your team is not counted here." Period 7 days / 30 days (selected).
  Empty: "No customer has opened a product page in the last 30 days. A product
  page opens when a customer taps বিস্তারিত on a product card."
OUR Products tabs: build all five (Sync with upload/template/export + optional
columns help; Photos with try-it panel wired to our image-match; Stock with
counting toggle + stats from demo data; Offers with add-offer form; Numbers with
7/30-day selector + demo counts).

**DELIVERY sub-sections** (/dashboard/delivery; চার্জ ও সময় already known):
- গ্রাহককে মেসেজ (?section=messages): "গ্রাহককে মেসেজ". Sub: "অর্ডার এগোলে গ্রাহক
  কী জানবেন". Body: messages go to the customer's chat once per step, only while
  the chat is open (24h); orders with no chat get none. Sentences are AiPraktor's,
  same for every business — owner only picks which steps send. Toggles (defaults):
  অনুমোদিত (অর্ডার কনফার্ম) OFF ("সাধারণত বন্ধ"); প্রসেসিং ON ("সাধারণত চালু");
  পাঠানোর জন্য প্রস্তুত OFF; কুরিয়ারে দেওয়া হয়েছে ON (tracking link included);
  আজ ডেলিভারি হবে ON (rider on the way + amount to keep ready); ডেলিভারি করা
  যায়নি ON (ask when to resend); ডেলিভারি হয়েছে ON (thanks + review request after
  owner's set time); বাতিল ON (team-cancelled only — never duplicate/fake/test/
  wrong orders). Button "ডেলিভারি সেভ করুন" ("সেভ করা আছে।").
- কুরিয়ার (?section=courier): "কুরিয়ার". Sub: "কোন কুরিয়ারে পার্সেল যাবে".
  Courier tabs: "আমি নিজেই পার্সেল বুক করি" (selected — no courier connected),
  Pathao, Steadfast, RedX, Paperfly, CarryBee, eCourier. Body: fine without a
  courier; connect any time; when connected, customers get pickup/out-for-delivery
  updates automatically. (Individual courier tabs = connect flows, not opened.)
- অর্ডার নাম্বার (?section=numbers): "অর্ডার নাম্বার". Sub: "অর্ডার নাম্বার কোথা
  থেকে শুরু". Body: where new order numbers start + optional short letter prefix;
  both optional. Fields: "পরের অর্ডার নাম্বার" = 1001 (help: if a previous book/
  platform reached 2000, write 2001; numbers only go forward; a used number is
  never given again; minimum 1001); "প্রিফিক্স (ঐচ্ছিক)" empty (placeholder "SD",
  1–4 English letters; only new orders). Preview: "পরের অর্ডার দেখাবে: #1001".
  Button "সেভ করুন".
- অর্ডার স্ট্যাটাস (?section=statuses): "অর্ডার স্ট্যাটাস". Sub: "নিজের ধাপ, ধাপের
  নিজের নাম". Body: our steps (Pending, Approved, Processing…) stay fixed — AI,
  courier and reports read them; owner may add own statuses inside each step
  ("দর্জির কাছে", "অ্যাডভান্সের অপেক্ষায়") and rename steps. Six steps, each
  with "নাম বদলান" + "এখনো নিজের কোনো স্ট্যাটাস নেই।" + "+ স্ট্যাটাস যোগ করুন":
  Pending, Approved, Processing, Ready to Ship, In-Transit, Delivered. Collapsed
  "অন্য ধাপগুলোর নাম বদলান": "On Hold, Exported, Flagged আর Cancelled-এ নিজের
  স্ট্যাটাস হয় না — শুধু নাম বদলানো যায়।" (rename-only). Bottom note: each custom
  status shows as its own tab on the Orders screen right after its step, and as a
  button when an order is opened.
OUR Delivery sub-sections: build all four with these exact fields/defaults;
courier tabs show the 6 couriers + self-book (connect flows = demo placeholder);
order-number start/prefix persisted; custom statuses per step (stored, shown as
extra pills/buttons in Orders).

**পেমেন্ট ও ফেরত** (/dashboard/business?section=payment): "পেমেন্ট ও ফেরত". Sub:
"গ্রাহক কীভাবে টাকা দেন, ফেরতের নিয়ম". Link card: "ডেলিভারি চার্জ, সময় আর গ্রাহককে
মেসেজ — এগুলো এখন এক জায়গায় — ডেলিভারি মেনুতে। এখানে চাপলে সেখানে যাবেন।" Three
fields (each with "Speak to type"): 1. "ডেলিভারি নিয়ে আর কিছু বলার আছে? (না
লিখলেও চলে)" — help: what numbers can't say (free-delivery threshold, advance
outside Dhaka, weight-based charge); AI tells customers this with the numbers.
2. "গ্রাহক কীভাবে টাকা দেবে" — help: write it as you tell customers (COD or not,
bKash/Nagad number — personal or merchant — advance or not); AI says exactly
this. 3. "ফেরত ও বদলের নিয়ম (যদি থাকে)" — help: how many days + conditions;
leave empty if none — then such questions go to the team. Button "সেভ করুন".
NOTE: the real account's field VALUES (free delivery over ৳2000, COD + bKash,
3-day exchange) are Siam's own business data — our demo uses NEUTRAL demo values
only, never his.

**CHARGE NOTE:** the 2:06 PM Delivery screenshot showed outside-Dhaka charge ৳100;
this 2:12 PM sweep saw ৳130 while passing through. Siam is actively using the
account and likely changed it himself. The charge is an editable setting — our
demo default stays ৳100 (screenshot value) and the setting is editable. Do NOT
chase his live edits.

### LIVE AI FLOW — "sharee lagbe" → product card → Bistarito → product page (Siam's screenshots, 2:18 PM)
Siam showed the REAL account handling a live customer. Screenshots image-edf39baf
(dark theme), image-b82424d5 (light inbox), image-0c3f8f07 (phone product page).
Flow, exactly as observed:
1. Customer writes "sharee lagbe" (2:15 PM).
2. AI sends a PRODUCT CARD (2:16 PM): "আকুনরাঙা | Sharee | half silk, Peach…"
   — "দাম ৳৪,৯৯০ · কোড RB-W-SHR-E1-F4-26001" — with two buttons: "এটি নিতে চাই"
   and "বিস্তারিত".
3. AI follows up with a text message: description ("আকুনরাঙা শাড়িটা সুন্দর হাফ
   সিল্কের, পিচ কালারে।"), "💰 দাম: ৳৪,৯৯০", "🚚 কনফার্ম করলে আজকেই শিপ করার
   চেষ্টা করছি। শিপিংয়ের সময়টাও নিশ্চিত করে জানাচ্ছি।", "অর্ডার কনফার্ম করতে
   ফোন নম্বর আর সম্পূর্ণ ঠিকানাটা দিন।"
4. Customer taps/writes "বিস্তারিত" → a PUBLIC PRODUCT PAGE opens (phone
   screenshot): photo of the saree, "InboxBondhu — Official shop page",
   "আকুনরাঙা | Sharee | half silk, Peach, Screen-print Hand-work & Embroidery",
   "Code RB-W-SHR-E1-F4-26001", "৳4,990", "DETAILS", "Category: Sharee",
   "◆ Powered by AiPraktor", buttons "Ask in chat" and "Buy Now · ৳4,990".
   (A live browser check of this exact chat was started 2:19 PM to capture the
   thread + product-page URL exactly — add its result here when it returns.)
OUR GAPS (verified in our code 2:19 PM): (a) our AI answers a generic request
like "sharee lagbe" with a TEXT ask-back, it does NOT send a product card — the
AI must match catalogue by category/keyword and send the card + the follow-up
text (card first, then the descriptive message — use the existing followUp 2nd
message mechanism); (b) our "Bistarito" opens an in-dashboard modal — the real
flow opens a STANDALONE PUBLIC product page, so add a public route (e.g.
/product/:code) rendering the page above with "Powered by InboxBondhu", "Ask in
chat" (opens the chat) + "Buy Now · ৳X" (opens the short order form); (c) our
products table has NO code column — add one (seed codes in the same style,
e.g. IB-PNJ-0001 — do NOT copy the real product's code); (d) "এটি নিতে চাই" must
start the order flow in chat (ask name/phone/address). The product-page view
must count toward Products → Numbers (a page opens when a customer taps
বিস্তারিত on a product card).

### LIVE CHECK of the "sharee lagbe" chat (browser, 2:19–2:22 PM, read-only)
Full thread with Siam Chowdhury as the customer (Messenger, shop page InboxBondhu;
right panel: "1 order · ৳4,990 spent", first seen 38 min ago, "The assistant says
স্যার (Sir) — from Facebook"). The other open chat is Md Mozammel ("Hi", 4mo).
1. 1:43:18 PM Customer: "hi"
2. 1:43:20 PM Team (auto greeting): "Siam Chowdhury 🥰 / ধন্যবাদ আমাদের সাথে
   যোগাযোগ করার জন্য💖 / আমাদের টিম খুব শীঘ্রই আপনার সাথে যোগাযোগ করবে। /
   জরুরি তথ্যের জন্য যোগাযোগ করুন। / +880 …" (4 phone numbers)
3. 1:43:37 PM AI: "জ্বি স্যার, কীভাবে সাহায্য করতে পারি?"
4. 1:45:03 PM Customer: "apnader tour ki koren na ekhon"
5. 1:45:26 PM AI (clarify-then-defer): "আপনাদের ট্যুর কি এখনো করা হচ্ছে? / এই
   বিষয়টা টিমের কাছে কনফার্ম করে আপনাকে এখানেই জানাচ্ছি।"
6. 2:15:33 PM Customer: "sharee lagbe"
7. 2:16:00 PM AI: product card + "আরুনরাঙা শাড়িটা সুন্দর হাফ সিল্কের, পিচ
   কালারে। / 💰 দাম: ৳৪,৯৯০ / 🚚 কনফার্ম করলে আজকেই শিপ করার চেষ্টা করছি,
   ইনশাআল্লাহ। / আপনি চাইলে বিস্তারিত দেখে অর্ডার করতে পারেন।"
8. 2:18:20 PM Customer (POSTBACK tap, not typed): "এটি নিতে চাই — RB-W-SHR-E1-F4-26001
   · আরুনরাঙা · Sharee"
9. 2:18:44 PM AI: same product card again + "শাড়িটা অর্ডারে রাখছি। / 🚚 এখন
   কনফার্ম করলে আজকেই শিপ করার চেষ্টা করছি। / অর্ডারটা কনফার্ম করতে ফোন নম্বর
   আর সম্পূর্ণ ঠিকানাটা দিন।"
10. 2:20:07 PM Customer: "MD Siam" + "middle badda, adharsga nagar, dhaka 1212"
11. 2:20:08 PM AI: "ফোন নম্বর আর সম্পূর্ণ ঠিকানাটা দিলে অর্ডারটা এখনই কনফার্ম
    করছি স্যার।"
12. 2:20:17 PM Customer: "01740707570"
13. 2:20:52 PM AI: product card a 3rd time + order link
    https://www.aipraktor.com/o/7Q4YgSc2 + order-bill image (Order #1001) +
    "✅ অর্ডার 1001 কনফার্ম হয়েছে। মোট ৳৪,৯৯০। / 🚚 ডেলিভারি চার্জ টিম কনফার্ম
    করে জানাবে।" + rating request "[রেটিং চাওয়া হয়েছে — সেবা কেমন লাগল?]"
    (no further reply as of 2:21 PM).
- CORRECTION: the customer tapped "এটি নিতে চাই", NOT "বিস্তারিত" — no
  Bistarito tap is recorded in the thread. The product page was opened by the
  check itself, not by the customer.
- PRODUCT CARD (sent 3×): title "আরুনরাঙা | Sharee | half silk, Peach,
  Screen-print Hand-work & Embroidery" (truncated "…Peach…"), "দাম ৳৪৯৯০", code
  "RB-W-SHR-E1-F4-26001". 1st card buttons: "এটি নিতে চাই" (postback) +
  "বিস্তারিত" (short link https://www.aipraktor.com/l/MCsIY2YBU; 2nd/3rd cards
  have different short links). Later cards show only the "বিস্তারিত" link.
- PRODUCT PAGE (via /l/MCsIY2YBU → /p/<long token>): "InboxBondhu / Official
  shop page / আরুনরাঙা | Sharee | half silk, Peach, Screen-print Hand-work &
  Embroidery / Code RB-W-SHR-E1-F4-26001 / ৳4,990 / DETAILS / Category /
  Sharee / Powered by AiPraktor / Ask in chat / Buy Now · ৳4,990". NOTE: the
  photo shows a GREEN/teal saree while the title says Peach — a data mismatch
  in the real account; do NOT copy, just note that photo must match the title.
- ORDER #1001 (created 2:20 PM, during the check): internal status "Pending"
  ("#1001 · Pending · ৳4,990", "The AI took this order in a chat", "Inside
  Dhaka", Due ৳4,990, item "RB-W-SHR-E1-F4-26001 ×1") — the account's only
  order. CUSTOMER order page (/o/7Q4YgSc2) shows "Confirmed": "Your order is
  confirmed. The shop is getting it ready." Progress: Confirmed done; Packed /
  On the way / Delivered not done. 1 item × ৳4,990; Subtotal ৳4,990; Delivery
  ৳0; Total · Cash on delivery ৳4,990. Deliver to: name, phone, address.
  Buttons: "Ask the shop in chat", "Powered by AiPraktor". NOTE the small
  inconsistency: order page shows Delivery ৳0 while the AI said the team will
  confirm the delivery charge — our order page should show the real delivery
  charge from settings instead of ৳0.
- OUR build must reproduce this WHOLE flow (Siam, 2:22 PM: "aisob amr chai amr
  site e"): AI card + follow-ups, postback "এটি নিতে চাই" (sends the postback
  text as the customer's message), name/address/phone collection in that order,
  card re-send + bill image + order link + "✅ অর্ডার N কনফার্ম হয়েছে। মোট ৳X।"
  + delivery-charge line + rating request, internal Pending vs customer-facing
  Confirmed, and the public order page layout above (align our /order/:number
  page to it). "Ask in chat" on product/order pages opens the chat.

### BILL IMAGE + rating (customer-side Messenger screenshot, 2:22 PM)
Siam's own Messenger view of the same chat confirms the live check and adds the
BILL IMAGE layout (sent as an image in chat after confirmation):
- Header: "InboxBondhu" + "ORDER #1001". ORDER STATUS progress: Confirmed /
  Packed / On the way / Delivered (Confirmed done). "Placed 30 Nov 2026, 2:20 PM",
  "1 item".
- DELIVER TO: name, phone, address (3 lines).
- Item line: product name + "1 × ৳4,990" + code.
- "Subtotal ৳4,990" / "Delivery Free" / "Total — Cash on delivery ৳4,990".
- Footer: "Thank you for shopping with InboxBondhu" / "Questions? Just reply in
  this chat." / "Powered by AiPraktor".
- Then in chat: "✅ অর্ডার 1001 কনফার্ম হয়েছে। মোট ৳৪,৯৯০।" / "🚚 ডেলিভারি চার্জ
  টিম কনফার্ম করে জানাবে।" / "আমাদের সেবা কেমন লেগেছে? একটি রেটিং দিন 🙏" +
  "Rate us" button.
- WHY Delivery is Free here: the account's payment settings say free delivery over
  ৳2,000 and this order is ৳4,990 — so the free-delivery threshold from settings
  applies. OUR build: apply the free-delivery threshold from Delivery/Payment
  settings when computing the bill (total ≥ threshold → Delivery Free); the AI's
  delivery-charge line must match the bill (say Free when it is free, not "team
  will confirm"). Our bill must be a generated IMAGE with this exact layout (our
  v1 bill is text-only — upgrade it), plus the "Rate us" button after the rating
  request.

### BILL IMAGE — visual details (Siam's full bill image, 2:23 PM)
- Header band: BROWN/rust background; left: circular shop logo + shop name
  "InboxBondhu" (white, bold) + page link "facebook.com/bdtourseekers" (small);
  right: "ORDER" small + "#1001" big, white. NOTE: the logo/link shown belong to
  that shop's own Facebook page branding — OUR bill header uses OUR shop's
  logo/name/link from config (demo: InboxBondhu), and OUR accent (lime/dark) for
  the band, not the brown.
- ORDER STATUS: 4-segment progress bar (Confirmed filled, Packed / On the way /
  Delivered grey) + labels under each; "Placed 30 Nov 2026, 2:20 PM" left, "1
  item" right.
- DELIVER TO block, then item row: photo box (here a GREY PLACEHOLDER — the
  product photo did not render on the real bill; ours must show the real product
  photo), name (truncated with "…"), "1 × ৳4,990 · CODE", price right.
- Subtotal ৳4,990 / Delivery "Free" (green). Total box: light peach background,
  "Total" + "Cash on delivery" left, big ৳4,990 right.
- Dotted divider, then "Thank you for shopping with InboxBondhu" (bold),
  "Questions? Just reply in this chat." (grey), "Powered by AiPraktor" (small
  grey; ours: "Powered by InboxBondhu").

### RATING MODAL (Siam's screenshot, 2:26 PM)
Tapping "Rate us" in chat opens this modal (dark):
- Shop logo on top, heading "আমাদের সাথে অভিজ্ঞতা কেমন ছিল?" (How was your
  experience with us?)
- 5 stars, "Poor" (left) to "Great" (right).
- Comment box: "কিছু বলতে চান?" (Want to say something?), counter "0/400".
- "Submit" button (greyed until a star is picked).
- Footer: "Your response will be sent directly to [shop name] and Facebook.
  View [shop name]'s privacy policy."
- Behind the modal the chat shows the bill image + "✅ অর্ডার 1001 কনফার্ম
  হয়েছে। মোট ৳৪,৯৯০।" + "🚚 ডেলিভারি চার্জ টিম কনফার্ম করে জানাবে।" +
  "আমাদের সেবা কেমন লেগেছে? একটি রেটিং দিন 🙏" + "Rate us" button.
OUR rating modal must match this (stars + Poor/Great + 400-char comment + Submit
+ privacy line, shop name from config). The rating is stored as a review
(1–5 stars + comment) and shown in the Reviews/Analytics.
NOTE (identity): the real account's Facebook page is "Bangladesh Tour Seekers -
BTS" (logo + facebook.com/bdtourseekers on the bill, rating modal addressed to
BTS) while the AiPraktor business name is "InboxBondhu". Our demo keeps ONE
identity from config (InboxBondhu) for everything — do not copy the BTS name/logo.

### REVIEW GOES DIRECTLY TO THE PAGE (Siam, 2:27 PM)
"ai review to direct pager jonno nichhe" — the rating the AI collects goes DIRECTLY
to the shop's page: the modal footer says the response is sent directly to the shop
(Bangladesh Tour Seekers - BTS) and Facebook. It is a PAGE review, not an internal
note. OUR build: submitting a rating stores it AND publishes it as a page review —
it appears in the shop's public Reviews (landing page / product page) and in the
dashboard Reviews list, labeled as a page review. (Demo note: without a connected
Facebook page our demo cannot post to real Facebook — it records the review as a
page review and shows it publicly in our own pages; real Facebook posting needs a
connected page, which is a later step.)
