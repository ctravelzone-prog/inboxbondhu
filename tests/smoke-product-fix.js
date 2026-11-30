// Smoke test for the product-page fix (code/id lookup, 404 layout, catalog
// auto-restore, sync endpoint, webhook order flow). Run against a TEST-MODE
// server (IB_TEST_MODE=1, FACEBOOK_APP_SECRET=testsecret) on localhost:3000
// with a FRESH DB (12 demo orders, catalog synced or auto-restored) + a
// connected_pages row for StyleNest (page_id 61596836051362).
// Usage: node tests/smoke-product-fix.js
const crypto = require('crypto');
const fs = require('fs');

const BASE = 'http://localhost:3000';
const SECRET = 'testsecret';
const PSID = 'test-psid-3';
const PAGE_ID = '61596836051362';

let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function sign(body) {
  return 'sha256=' + crypto.createHmac('sha256', SECRET).update(body).digest('hex');
}
async function sendWebhook(text) {
  const payload = JSON.stringify({ object: 'page', entry: [{ id: PAGE_ID, messaging: [{
    sender: { id: PSID }, recipient: { id: PAGE_ID }, timestamp: Date.now(),
    message: { mid: 'm' + Date.now() + Math.random(), text },
  }] }] });
  const r = await fetch(BASE + '/webhook/facebook', { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sign(payload) }, body: payload });
  return r.status;
}
async function sendPostback(payload) {
  const body = JSON.stringify({ object: 'page', entry: [{ id: PAGE_ID, messaging: [{
    sender: { id: PSID }, recipient: { id: PAGE_ID }, timestamp: Date.now(),
    postback: { payload, title: 'এটি নিতে চাই' },
  }] }] });
  const r = await fetch(BASE + '/webhook/facebook', { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sign(body) }, body });
  return r.status;
}
const outbox = () => {
  try { return fs.readFileSync('/tmp/ib-outbox.log', 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); }
  catch (_) { return []; }
};

(async () => {
  // 1. Product page by code (catalog product, real photo page)
  let r = await fetch(BASE + '/product/15R270360056');
  let html = await r.text();
  check('product page by code 200 + Red Handloom', r.status === 200 && html.includes('Red Handloom'));
  check('product page has real photo img', html.includes('media.aarong.com'));
  // 2. Product page by numeric id (card fallback when code is empty)
  const login0 = await (await fetch(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@inboxbondhu.local', password: 'demo1234' }) })).json();
  const products = await (await fetch(BASE + '/api/products', { headers: { 'x-demo-token': login0.token } })).json().catch(() => []);
  const list = Array.isArray(products) ? products : (products.products || []);
  const rh = list.find(p => p.code === '15R270360056');
  check('catalog has 7 products (auto-restore/sync)', list.filter(p => p.source === 'catalog').length === 7, 'catalog=' + list.filter(p => p.source === 'catalog').length);
  if (rh) {
    r = await fetch(BASE + '/product/' + rh.id);
    html = await r.text();
    check('product page by numeric id 200 + Red Handloom', r.status === 200 && html.includes('Red Handloom'));
  } else { check('product page by numeric id 200 + Red Handloom', false, 'Red Handloom not in list'); }
  // 3. Missing product -> 404 WITH layout (not a bare white page)
  r = await fetch(BASE + '/product/NOPE999');
  html = await r.text();
  check('missing product 404 + layout (Shop-e firun)', r.status === 404 && html.includes('Product pawa jay ni') && html.includes('Shop-e firun') && html.includes('Powered by'));
  // 4. Sync endpoint still works after refactor
  const login = login0;
  const sync = await (await fetch(BASE + '/api/products/sync-catalog', { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-demo-token': login.token },
    body: JSON.stringify({ feedUrl: 'https://docs.google.com/spreadsheets/d/1R0ZPLuUv87KIAf4qUu5cRddLC6Z_z7CEi_q417kLT2w/export?format=csv' }) })).json();
  check('sync-catalog returns synced 7', sync.ok === true && sync.synced === 7, JSON.stringify(sync));

  // 5. Webhook flow smoke (outbox log)
  try { fs.unlinkSync('/tmp/ib-outbox.log'); } catch (_) {}
  console.log('webhook statuses:', await sendWebhook('Assalamu alaikum, Panjabi ache?'));
  await sleep(1500);
  console.log('webhook statuses:', await sendWebhook('size ki'));
  await sleep(1500);
  console.log('webhook statuses:', await sendWebhook('lal panjabi'));
  await sleep(1500);
  console.log('webhook statuses:', await sendWebhook('Red Panjabi order korte chai, size L. Delivery address Dhaka.'));
  await sleep(2500);
  // Osompurno thikana ("Dhaka" sudhu) — order confirm hobe na, AI age puro
  // thikana chaibe; tarpor puro thikana dilei confirm hobe (stepwise merge).
  console.log('webhook statuses:', await sendWebhook('Amar naam Siam, phone 01712345678, thikana Dhaka'));
  await sleep(2500);
  console.log('webhook statuses:', await sendWebhook('House 12, Road 5, Dhanmondi, Dhaka'));
  await sleep(12000);
  // Postback tap ("এটি নিতে চাই" button on a carousel card) — 30 Nov 10:32 PM-e
  // ei tap-er reply dashboard-e toiri hoyeo Messenger-e jay ni. Tap Light
  // Olive card (2nd carousel card, code 21072600002).
  console.log('postback status:', await sendPostback('WANT_21072600002'));
  await sleep(3000);
  // "Ar kono product nei?" (30 Nov 11:56 PM) — age clarify-defer-e jeto
  // ("টিমের কাছে কনফার্ম করে..."), ekhon sob product-er carousel ashar kotha.
  console.log('webhook statuses:', await sendWebhook('apnader ar kono product nei?'));
  // Burst batching (audit P1-16): test mode-e 1.2s window — ditiyo webhook
  // 1.5s pore pathale alada reply pabe; nahole duita ek burst-e dhuke
  // ek reply hoye jeto ar suggesst check-ta fail korto।
  await sleep(1500);
  // Webhook route 200 age pathay, handler pore chole — sesh webhook-er
  // send-gulo (text + carousel + followUp) log-e aste ektu somoy lage,
  // tai 3s noy, 6s opekkha (nahole outbox pore 3 ta check-e fail dekhay,
  // jodio code thik-i kaaj koreche — 00:24-er run-e tai hoyechilo)।
  // "Suggest korun" (30 Nov 12:37 AM) — age clarify-defer-e porechilo
  // (echo + team-e pathano); ekhon carousel ashar kotha।
  console.log('webhook statuses:', await sendWebhook('amake ki panjabi suggesst korte paren?'));
  await sleep(6000);
  const box = outbox();
  console.log('outbox entries:', box.length);
  const bodies = box.map(e => { try { return JSON.parse(e.body); } catch (_) { return {}; } }).filter(b => b && typeof b === 'object');
  const texts = bodies.map(b => (b.message && b.message.text) || '').filter(Boolean);
  const templates = bodies.filter(b => b.message && b.message.attachment && b.message.attachment.type === 'template');
  const images = bodies.filter(b => b.message && b.message.attachment && b.message.attachment.type === 'image');
  const generic = templates.filter(t => t.message.attachment.payload.template_type === 'generic');
  // Coalescing (1:18 AM fix): ek reply-e ekta message — choto intro text
  // (jemon "Amader sob product dekhun") ar alada text hisebe jay na,
  // carousel-er subtitle-e dhuke jay. Tai intro check-gulo send-order-e
  // text + carousel subtitle duita miliye dekhte hobe।
  const ordered = [];
  for (const b of bodies) {
    if (b.message && b.message.text) ordered.push(b.message.text);
    else if (b.message && b.message.attachment && b.message.attachment.type === 'template'
      && b.message.attachment.payload && b.message.attachment.payload.template_type === 'generic') {
      (b.message.attachment.payload.elements || []).forEach(el => { if (el.subtitle) ordered.push(el.subtitle); });
    }
  }
  check('carousel: generic template with 6 elements', generic.some(t => (t.message.attachment.payload.elements || []).length === 6));
  check('carousel first card is Red Handloom', generic.some(t => JSON.stringify(t.message.attachment.payload.elements[0] || {}).includes('Red Handloom')));
  check('color question asked', texts.some(t => /lal, sada/.test(t)));
  check('size ki alone does NOT return size chart', !texts.some(t => /Size chart/.test(t)));
  check('lal panjabi -> single Red Handloom card (not full list)', templates.some(t => JSON.stringify(t).includes('Red Handloom')) && !texts.some(t => /Light Olive.*Beige.*Dark Brown/s.test(t)));
  check('order confirm IB-1013 sent', texts.some(t => /অর্ডার IB-1013 কনফার্ম হয়েছে/.test(t)));
  check('incomplete address "Dhaka" -> asks for full address (house/road)', texts.some(t => /ঠিকানাটা আরেকটু বিস্তারিত দিন/.test(t)));
  const askIdx = texts.findIndex(t => /ঠিকানাটা আরেকটু বিস্তারিত দিন/.test(t));
  const confirmIdx = texts.findIndex(t => /অর্ডার IB-1013 কনফার্ম হয়েছে/.test(t));
  check('order confirms ONLY after full address given', askIdx >= 0 && confirmIdx > askIdx, 'askIdx=' + askIdx + ' confirmIdx=' + confirmIdx);
  check('bill sent as IMAGE attachment', images.length >= 1, JSON.stringify(images.map(i => i.message.attachment.payload.url)));
  check('tracking text with /o/ short link', texts.some(t => /অর্ডারের বিস্তারিত ও বর্তমান অবস্থা দেখুন/.test(t) && /\/o\/[A-Z0-9]{7}/.test(t)));
  const ratingMsg = bodies.find(b => b.message && b.message.attachment && b.message.attachment.payload && b.message.attachment.payload.template_type === 'customer_feedback');
  check('rating is Meta customer_feedback template', !!ratingMsg);
  const fbp = ratingMsg && ratingMsg.message.attachment.payload;
  check('feedback title is short (<=80 bytes)', !!fbp && Buffer.byteLength(fbp.title || '', 'utf8') <= 80, JSON.stringify(fbp && fbp.title));
  check('feedback question is CSAT 5 stars + free-form', !!fbp && fbp.feedback_screens[0].questions[0].type === 'csat' && fbp.feedback_screens[0].questions[0].score_option === 'five_stars' && fbp.feedback_screens[0].questions[0].follow_up.type === 'free_form');
  check('postback tap: single Light Olive card sent', generic.some(t => (t.message.attachment.payload.elements || []).length === 1 && JSON.stringify(t.message.attachment.payload.elements[0] || {}).includes('Light Olive')));
  check('postback tap: order-hold reply text sent', texts.some(t => /Light Olive.*অর্ডারে রাখছি/.test(t)));
  check('"ar kono product nei?" -> full catalog carousel (7 elements)', generic.some(t => (t.message.attachment.payload.elements || []).length === 7));
  check('"ar kono product nei?" -> "Amader sob product dekhun"', ordered.some(t => /Amader sob product dekhun/.test(t)));
  const listIdx = ordered.findIndex(t => /Amader sob product dekhun/.test(t));
  check('"ar kono product nei?" does NOT defer to team', listIdx >= 0 && !ordered.slice(listIdx).some(t => /টিমের কাছে কনফার্ম/.test(t)));
  check('"suggesst korte paren?" -> "Apnar jonno ei option-gulo dekhun"', ordered.some(t => /Apnar jonno ei option-gulo dekhun/.test(t)));
  const suggIdx = ordered.findIndex(t => /Apnar jonno ei option-gulo dekhun/.test(t));
  check('"suggesst korte paren?" does NOT echo-clarify or defer to team', suggIdx >= 0 && !ordered.slice(suggIdx).some(t => /আপনি কি জানতে চাইছেন|টিমের কাছে কনফার্ম/.test(t)));

  // ---------- Outbox / cooldown acceptance (Siam-er #1 bar, 1:37 AM) ----------
  // "kajgulo jeno sob thikthak hoy, amar reply jeno konovabe na atkay" —
  // fail → queue, cooldown-e hard stop, retry-te delivered, kokhono drop noy।
  const authed = (path, opts = {}) => fetch(BASE + path, { ...opts, headers: { ...(opts.headers || {}), 'Content-Type': 'application/json', 'x-demo-token': login0.token } });
  const outboxStatus = async () => (await (await authed('/api/outbox/status')).json());
  const graphSends = () => outbox().filter(e => String(e.url || '').includes('/me/messages')).length;
  const st0 = await outboxStatus();
  check('outbox: baseline coolingDown false + queue empty', st0.coolingDown === false && st0.queued === 0, JSON.stringify(st0));
  const sends0 = graphSends();
  const sent0 = st0.sent;
  // Burst batcher (1.2s window, test mode) + event-loop stall-e fixed sleep
  // bharosa kora jay na — 00:4x-er full run-e 'hi'-r burst 2.5s-eo fire
  // hoy ni, 'hello' eki burst-e dhuke ek reply hoyeche, tai 6 ta check
  // ekshathe fail korechilo (code thik chilo, timing chilo na)। Tai ekhane
  // nirdishto state asha porjonto poll koro (15s timeout), sleep noy।
  const waitForStatus = async (ok, timeoutMs = 15000) => {
    const t0 = Date.now();
    let last = await outboxStatus();
    while (Date.now() - t0 < timeoutMs) {
      if (ok(last)) return last;
      await sleep(250);
      last = await outboxStatus();
    }
    return last;
  };
  // (a) fail-sends ON: greeting reply-r prothom send-e 1893063 → queue +
  // cooldown. Ektai Graph attempt hobe (prothom item); cooldown-er por
  // ar attempt noy।
  await authed('/api/test/fail-sends', { method: 'POST', body: JSON.stringify({ fail: true }) });
  console.log('webhook statuses:', await sendWebhook('hi'));
  const st1 = await waitForStatus(s => s.queued >= 1 && s.coolingDown === true);
  check('outbox: failed send queued (never dropped)', st1.queued >= 1, JSON.stringify(st1));
  check('outbox: 1893063 puts app in cooldown', st1.coolingDown === true, JSON.stringify(st1));
  const sends1 = graphSends();
  check('outbox: exactly 1 Graph attempt for the failed reply (no hammering)', sends1 - sends0 === 1, `sends0=${sends0} sends1=${sends1}`);
  // (b) cooldown cholakalin ditiyo message: kono Graph attempt-i hobe na —
  // reply shudhu queue-e jabe।
  console.log('webhook statuses:', await sendWebhook('hello'));
  const st2 = await waitForStatus(s => s.queued >= 2);
  check('outbox: 2nd message queued during cooldown', st2.queued >= 2, JSON.stringify(st2));
  check('outbox: NO Graph attempt during cooldown (hard stop)', graphSends() === sends1, `sends=${graphSends()} sends1=${sends1}`);
  // (c) fail-sends OFF + force process: queued reply gulo delivered hobe,
  // cooldown khulbe।
  await authed('/api/test/fail-sends', { method: 'POST', body: JSON.stringify({ fail: false }) });
  const proc = await (await authed('/api/test/outbox-process', { method: 'POST', body: JSON.stringify({ clearCooldown: true }) })).json();
  const st3 = await outboxStatus();
  check('outbox: queued rows delivered on retry', st3.queued === 0 && st3.sent >= sent0 + 2, JSON.stringify({ st3, proc }));
  check('outbox: cooldown cleared after successful retry', st3.coolingDown === false, JSON.stringify(st3));
  check('outbox: retry actually sent via Graph', graphSends() > sends1, `sends=${graphSends()} sends1=${sends1}`);

  // ---------- Disconnect hold (LAST — page disconnect kore dei) ----------
  // Connection na thakle dashboard-e boro warning (connected:false) +
  // inbound message hariye jabe na — inbox-e thakbe, AI reply outbox-e
  // queue-e jabe (re-connect hole outbox processor nije pathabe)।
  const disc = await (await authed('/api/channels/facebook/disconnect', { method: 'POST', body: JSON.stringify({}) })).json();
  const stD = await outboxStatus();
  check('disconnect: dashboard reports not connected', disc.ok === true && stD.connected === false, JSON.stringify({ disc, stD }));
  const qBefore = stD.queued;
  console.log('webhook statuses:', await sendWebhook('hi'));
  await sleep(3000);
  const stH = await outboxStatus();
  check('disconnect: inbound reply held in queue (not lost)', stH.queued >= qBefore + 1, JSON.stringify(stH));
  const convs = await (await authed('/api/conversations')).json();
  const mine = (Array.isArray(convs) ? convs : []).find(c => c.customer && String(c.customer.external_id || '') === PSID);
  check('disconnect: inbound message visible in inbox (unread)', !!mine && mine.unread > 0 && /hi/.test(String(mine.last_message || '')), JSON.stringify(mine && { unread: mine.unread, last: mine.last_message }));

  console.log(`\n${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})();
