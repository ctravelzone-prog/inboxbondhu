// AI Inbox Flow — AI BRAIN (free tier LLM: Google Gemini API + Groq backup).
// Siam-er nirdesh (1:07 AM, 1:10 AM voice call): automation noy, ASOL AI
// brain chai — jekono kotha, jekono vasha-mishron, voice, chobi — Muse-er
// moto kore bujhbe. Paid API NISIDDHO — tai brain chole Gemini Developer
// API-r FREE tier-e (Google AI Studio key, kono credit card lage na, kono
// trial/expiry nei). Free tier-er sima (2026-11-30-e verify kora):
//   Default model: 'gemini-flash-latest' alias — Google nijei etake
//   bortoman Flash model-e point kore. Model-er naam ghono ghono bodlay
//   (1 Dec 2026: 2.5 Flash notun key-te 404 "no longer available";
//   Google-er bola 3.0 Flash v1beta-te NEI — "not found for API
//   version v1beta"). Tai 404 hole brain nijei Google-er kachhe model-er
//   list cheye (ListModels) kaj kore emon Flash model beche niye abar
//   chesta kore — haat-e model-er naam guess korte hoy na. Free-tier
//   limit aistudio.google.com/rate-limit-e dekhay.
// Groq free tier (30 RPM / 1,000 req/day) sudhu TEXT — chobi/voice pare na.
// OpenRouter :free sudhu 50 req/day — shop-er jonno kom. Hugging Face
// Inference API-r free tier 2026-er sharot thekei NEI (free account-e
// HTTP 402 "Purchase pre-paid credits") — tai HF CLIP ekhane use kora hoy ni.
// Free tier-er data Google train korte pare — customer-er sensitive tottho
// (phone/thikana) prompt-e pathanor somoy seta mone rakhte hobe; order-er
// hisab (daam/total) kokhono LLM-er opor chere deoa hoy na — server
// DB thekei hisab kore (calcTotal), LLM sudhu kotha bole.
//
// Key kokhono code/chat/repo-te thakbe na — sudhu env var GEMINI_API_KEY
// ba GROQ_API_KEY (Render env var-e bosate hobe). Duitar ektao na thakle
// brain chup — rule branches-i cholbe (fallback). 429/quota/down holeo
// brain null fire — rule fallback.
// Model env var GEMINI_MODEL (default gemini-flash-latest), base URL env var
// GEMINI_API_BASE (default Google; test-e local mock server-e point kora jay).
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const API_BASE = (process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
const API_KEY = process.env.GEMINI_API_KEY || '';

function geminiConfigured() {
  if (!API_KEY) return false;
  // Test mode-e asol Google-e call jabe na — sudhu mock base thakle cholbe.
  if (process.env.IB_TEST_MODE === '1' && !process.env.GEMINI_API_BASE) return false;
  return true;
}

// Brain cholbe jodi Gemini BA Groq — jekono ekta key thaklei. Age sudhu
// Gemini key dekha hoto — Gemini down/missing hole ai.js brain-ke dakei
// ni, ar askText()-er vitore thaka Groq backup-e kokhono pouchoy ni
// (1 Dec 4:22 AM live test: Groq key set thaka sotteo brain chup chilo).
function brainConfigured() {
  return geminiConfigured() || groqConfigured();
}

// --- Catalog + dokan-er niyom diye system prompt ---
// Brain-er catalog sudhu DOKAN-ER ASOL product — shop-er asol product
// (source='catalog' — Google Sheet sync; 'page' — page-post sync;
// 'facebook' — Facebook one-click import) thakle sudhu seguloi; na thakle
// (notun dokan, ekhono kono asol product ashe ni) demo seed-i catalog.
// 1 Dec 11:09 AM live bug: prompt-e 12 ta demo product-o (Saree, Kurti,
// Shirt...) dhukechilo, tai brain small-talk-e "Panjabi, Saree, Kurti,
// T-shirt soho onek kichu ache" bole felechilo — othocho StyleNest-er
// asol catalog-e sudhu panjabi + t-shirt. Demo seed kokhono asol
// customer-ke quote kora jabe na — tai shopProducts-i ekmatro source.
const SHOP_SOURCES = ['catalog', 'page', 'facebook'];
function shopProducts(db) {
  let rows = [];
  try { rows = db.prepare(`SELECT * FROM products ORDER BY CASE WHEN source='catalog' THEN 0 WHEN source='page' THEN 1 WHEN source='facebook' THEN 2 ELSE 3 END, id`).all(); } catch (_) { return []; }
  const shop = rows.filter(p => SHOP_SOURCES.includes(p.source || 'demo'));
  return shop.length ? shop : rows;
}
function catalogRows(db) {
  return shopProducts(db);
}
function catalogText(db) {
  return catalogRows(db).map(p => `- ${p.code || ('ID' + p.id)} | ${p.name}${p.name_bn ? ' (' + p.name_bn + ')' : ''} | ৳${p.price} | size: ${p.size || '—'} | stock: ${p.stock > 0 ? p.stock + ' ta' : 'sesh'} | ${p.category || ''}`).join('\n');
}
// Catalog-er product TYPE (naam-er sesh shobdo: "Panjabi", "T-Shirt") —
// dokan ki beche seta brain + fallback reply-te ei list thekei bolte hobe,
// kokhono mukhosto list theke noy (Saree/Kurti invention-er mul karon).
function catalogTypes(db) {
  const types = [];
  for (const p of catalogRows(db)) {
    const last = String(p.name || '').trim().split(/\s+/).filter(Boolean).pop() || '';
    const t = last.replace(/[.,;:!?()"'`]+$/g, '');
    if (t && !types.includes(t)) types.push(t);
  }
  return types;
}
function catalogCount(db) { return catalogRows(db).length; }
function buildSystemPrompt(db, settings, customer, honorific, opts = {}) {
  const inside = Number(settings.delivery_inside_charge || 70);
  const outside = Number(settings.delivery_outside_charge || 100);
  const threshold = Number(settings.delivery_free_threshold || 2000);
  // Page naam: connected Facebook page-er naam age (per-shop branding),
  // na thakle settings-er shop_name. Kokhono hardcode brand noy.
  const shop = opts.pageName || settings.shop_name || 'AI Inbox Flow';
  // Puro naam — brain naam thekei salutation (আসসালামু আলাইকুম/নমস্কার)
  // ar স্যার/ম্যাম thik kore; prothom shobdo shudhu dile (Siam) surname-er
  // signal-ta harato.
  const custName = customer ? String(customer.name || '').trim() : 'Customer';
  // Sommodhon brain nijei naam theke thik korbe — gender field-e
  // beshirbhag somoy kichu thake na, ar age theke 'Sir' bosiye dile
  // mohila customer-keo Sir bola hoto. Brain-ke naam + niyom dao,
  // kono list ba mukhosto uttor noy.
  const addressRule = 'Decide yourself how to address the customer respectfully from their name: স্যার if the name sounds male, ম্যাম if it sounds female. If you cannot tell from the name, use a warm neutral address and never guess loudly.';
  // Prothom message-er welcome — brain nije banabe (konokichu template
  // noy): salutation + page naam + welcome + naam soho স্যার/ম্যাম +
  // sahajjo proshno. Sudhu prothom message-ei.
  const firstMsgRule = opts.isFirst ? `
FIRST MESSAGE IN THIS CONVERSATION: this is the customer's first message here, so open with a warm, respectful welcome of your own words — a salutation chosen from the customer's name (আসসালামু আলাইকুম, unless the name sounds Hindu, then নমস্কার; if the name gives no signal, a warm neutral welcome without guessing), the page name "${shop}", a welcome to the page, address them by name with স্যার/ম্যাম as fits their name, and ask "স্যার/ম্যাম, আমি আপনাকে কিভাবে সাহায্য করতে পারি?" — then answer what they actually asked. Only the first message gets this full welcome; later messages must NOT repeat it.` : '';
  // Live rules + taught corrections (audit P1-9): owner ja shikhiyeche /
  // je niyom live koreche, brain-er prompt-e dhukiye dao — nahole training
  // write-only thake (age tai chilo)।
  let extra = '';
  try {
    const rules = db.prepare('SELECT rule_text FROM ai_rules WHERE live=1 ORDER BY id DESC LIMIT 10').all();
    if (rules.length) extra += '\n\nSHOP RULES (owner-er lekha niyom — egulo mene cholte HOBE):\n' + rules.map(r => '- ' + String(r.rule_text || '').slice(0, 300)).join('\n');
    const taught = db.prepare("SELECT wrong_reply, reason, correct_reply FROM ai_training WHERE feedback='down' ORDER BY id DESC LIMIT 5").all();
    if (taught.length) extra += '\n\nTAUGHT CORRECTIONS (age vul uttor diyechile — ekhon thik uttor dite hobe):\n' + taught.map(t => `- Vul chilo: "${String(t.wrong_reply || '').slice(0, 200)}" (${String(t.reason || '').slice(0, 120)}) → Thik uttor: "${String(t.correct_reply || '').slice(0, 300)}"`).join('\n');
  } catch (_) { /* purono DB-te table na thakle skip */ }
  const types = catalogTypes(db);
  return `You are the AI sales assistant for "${shop}", a Facebook shop in Bangladesh. The customer is ${custName}. ${addressRule} Reply in the customer's own language: Bangla if they write Bangla, Banglish (Roman Bangla) if they write Roman, English if English. Be warm, natural and human — short replies, no robotic lists unless asked. Greet with salam only if they greeted first.${firstMsgRule}${extra}

CATALOG — only these products exist. Price, stock, size come ONLY from here. Never invent a product, price, stock or discount:
${catalogText(db)}
${types.length ? `\nPRODUCT TYPES IN THIS CATALOG: ${types.join(', ')}. The shop sells ONLY these types — never name any other type, category or product, and never say the shop has something that is not in the catalog above.` : ''}
CHOOSING: when the customer wants to browse or choose a type (any phrasing, any spelling — "lagbe", "lagto", "chai", "t-shart", "dekhte chai"), put 3–5 matching catalog product codes in product_codes so they can choose — never just one card for browsing. Use card_code only when they point at ONE specific product. When a budget is given, only include products within it in product_codes.
IF THEY DIDN'T LIKE THE OPTIONS: if the customer says they didn't like what was shown (any phrasing — "pochondo hoy nai", "valo lage nai"), show DIFFERENT products of the same type that were NOT shown yet in this chat (check the chat history for what you already showed). If none are left, ask what kind/color they want instead of repeating cards.
IF VAGUE: ask which kind/color they want (for example "ki dhoroner product chachhen? ki color chachhen?") instead of guessing.
NEVER repeat the customer's message back as a question, and NEVER say the team will confirm for a product question — answer from the catalog or ask a clarifying question about kind/color.

DELIVERY: inside Dhaka ৳${inside}, outside Dhaka ৳${outside}, FREE on orders of ৳${threshold} or more. Cash on Delivery (COD) available.
ORDER RULES: to confirm an order you MUST have all four — product, customer name, 11-digit phone (01XXXXXXXXX), and a COMPLETE address (house/flat number + road name + area — a bare "Dhaka" is NOT complete). If anything is missing, ask ONLY for the missing pieces, politely.
NEVER invent price, stock, discount or offers. If you do not know something, say so in the reply ("jene janacchi") and set needs_team=true.
ORDER STATUSES: Pending, On Hold, Approved, Processing, Ready to Ship, In Transit, Delivered.

Reply ONLY as JSON, no other text:
{"reply": "your message to the customer", "product_codes": ["CODE", ...], "card_code": "CODE or null", "order": {"product_code": "CODE", "name": "...", "phone": "...", "address": "...", "size": "..."} or null, "needs_team": false}
- reply: your message (Bangla/Banglish/English as the customer wrote).
- product_codes: products to show as cards (max 5) when suggesting or showing options.
- card_code: one product to show as a card, or null.
- order: ONLY when the customer clearly wants to buy AND gave name + phone + complete address. Otherwise null.`;
}

// --- Gemini generateContent call (text / vision / audio — eki endpoint) ---
// Model-er naam Google ghono ghono retire kore (2.5 Flash, tarpor 3.0 Flash
// — duitai notun key-te 404), ar free-tier model majhe majhe overload-o
// hoy (503). Tai 404/503/timeout hole brain ListModels-e Google-er kachhe
// jante chay kon model kaj kore, sekhan theke Flash model-gulo ek-ek kore
// chesta kore jotokkhon na ekta uttor dey, ar jetay kaj holo setai mone
// rakhe — porer call-e sarasari setai.
let ACTIVE_MODEL = MODEL;
async function discoverModels() {
  try {
    const r = await fetch(`${API_BASE}/v1beta/models?key=${encodeURIComponent(API_KEY)}&pageSize=100`, { signal: AbortSignal.timeout(10000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !Array.isArray(j.models)) return [];
    const usable = j.models
      .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map(m => String(m.name || '').replace(/^models\//, ''))
      .filter(n => /flash/i.test(n) && !/image|tts|audio|video|embed|preview/i.test(n));
    // Versioned stable flash (gemini-3.8-flash) age — version boro-ta age.
    const byVersion = (a, b) => {
      const pa = a.match(/(\d+)\.(\d+)/), pb = b.match(/(\d+)\.(\d+)/);
      return (+pb[1] - +pa[1]) || (+pb[2] - +pa[2]);
    };
    const versioned = usable.filter(n => /^gemini-\d+\.\d+-flash$/.test(n)).sort(byVersion);
    const lite = usable.filter(n => /^gemini-\d+\.\d+-flash-lite$/.test(n)).sort(byVersion);
    const rest = usable.filter(n => !versioned.includes(n) && !lite.includes(n));
    return [...new Set([...versioned, ...lite, ...rest])];
  } catch (_) { return []; }
}
async function callGeminiOnce(systemPrompt, parts, model) {
  const url = `${API_BASE}/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(API_KEY)}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 800 },
      }),
      signal: ctrl.signal,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const err = (j && j.error) || {};
      console.log('[brain] Gemini error:', r.status, String(err.message || err.status || 'unknown').slice(0, 200));
      return { ok: false, status: r.status, rateLimited: r.status === 429, error: err.message || '' };
    }
    const text = (((j.candidates || [])[0] || {}).content || {}).parts
      .map(p => p.text || '').join('').trim();
    if (!text) return { ok: false, status: 200, error: 'empty reply' };
    return { ok: true, text };
  } catch (e) {
    console.log('[brain] call fail:', String(e && e.message || e).slice(0, 120));
    return { ok: false, status: 0, error: String(e && e.message || e).slice(0, 120) };
  } finally {
    clearTimeout(timer);
  }
}
async function callGemini(systemPrompt, parts) {
  const first = await callGeminiOnce(systemPrompt, parts, ACTIVE_MODEL);
  if (first.ok) return first;
  // 404 = model-er naam nei; 503 = model overload; 0 = network/timeout
  // (Google 20s-e uttor dey ni) — tin khetrei onno kaj-kora model khujo,
  // ek-ek kore sorbochcho 3-ta chesta koro; 429 (rate limit) hole chup —
  // bar bar call korle aro kharap hobe.
  if (first.status !== 404 && first.status !== 503 && first.status !== 0) return first;
  const candidates = (await discoverModels()).filter(m => m !== ACTIVE_MODEL).slice(0, 3);
  for (const cand of candidates) {
    console.log('[brain] model', first.status, '— switching to discovered model:', cand);
    ACTIVE_MODEL = cand;
    const out = await callGeminiOnce(systemPrompt, parts, cand);
    if (out.ok) return out;
    if (out.status !== 404 && out.status !== 503 && out.status !== 0) return out;
    // Na hole porer candidate chesta koro.
  }
  return first;
}

// LLM-er uttor theke JSON ber koro (code fence thakleo). Parse na hole
// kokhono RAW JSON reply hisebe ferot dio na — 1 Dec live bug: brain-er
// majh-pothe kata JSON (`{"reply": "Dhonnobad ... White Printed Cotton T`)
// puro text hisebei customer-ke pathano hoyechilo, ar order-o hoy ni.
// Tai: parse fail hole "reply" value-ta sohoj regex-e tule nao (kata
// string holeo); setao na pele reply: null — caller rule fallback-e jabe.
// truncated=true mane JSON-ta kata chilo — caller (tryBrainReply) emon
// uttor bebohar korbe na, fole adha-kotha / mithya order-confirm kokhono
// customer-er kache jabe na.
function parseBrainJson(text) {
  const t = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  const m = t.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      const parsed = JSON.parse(m[0]);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch (_) { /* niche salvage koro */ }
  }
  const rm = t.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)/);
  if (rm) {
    const reply = rm[1].replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\\\/g, '\\').trim();
    return { reply: reply || null, truncated: true };
  }
  // Plain-text reply — kono JSON-i nei (free-tier model majhe majhe JSON
  // instruction mene chole na, shudhu kotha bole). Eta reply hisebei nao:
  // er moddhe '{' ba "reply" key nei, tai kata/raw JSON hote pare na.
  // de5f563-er strict version emon uttor-o fele dito (reply: null), fole
  // brain uttor deoar poreo customer echo+team-defer peto (1 Dec 11:09 AM
  // live: small-talk + "panjabee lagto ar ki" — duitai brain-null hoye
  // rule fallback-e porechilo)।
  if (t && !t.includes('{') && !t.includes('"reply"')) return { reply: t, truncated: false };
  return { reply: null, truncated: true };
}

// Chat history (sesh 10 ta message) — brain jeno context dhore kotha bole.
function historyParts(db, conversationId) {
  const rows = db.prepare('SELECT sender, text FROM messages WHERE conversation_id=? ORDER BY id DESC LIMIT 10').all(conversationId).reverse();
  return rows.map(m => `${m.sender === 'customer' ? 'Customer' : 'You'}: ${String(m.text || '').slice(0, 300)}`).join('\n');
}

// --- Groq (free tier, text-only) — Gemini sob model-e fail korle backup ---
// Groq-er OpenAI-compatible API: POST /openai/v1/chat/completions.
// Key sudhu env var GROQ_API_KEY (Render env var-e bosate hobe). Model-er
// naam guess kora hoy na — /openai/v1/models theke list niye chat model
// beche neoa hoy (llama versatile/instant age). Chobi/voice-e Groq chole
// na — sudhu text-e backup.
const GROQ_BASE = (process.env.GROQ_API_BASE || 'https://api.groq.com').replace(/\/$/, '');
const GROQ_API_KEY = process.env.GROQ_API_KEY || '';
let GROQ_MODEL = '';
function groqConfigured() {
  if (!GROQ_API_KEY) return false;
  if (process.env.IB_TEST_MODE === '1' && !process.env.GROQ_API_BASE) return false;
  return true;
}
async function discoverGroqModel() {
  try {
    const r = await fetch(`${GROQ_BASE}/openai/v1/models`, { headers: { Authorization: `Bearer ${GROQ_API_KEY}` }, signal: AbortSignal.timeout(10000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !Array.isArray(j.data)) { console.log('[brain] Groq models list fail:', r.status); return null; }
    const ids = j.data.map(m => String(m.id || '')).filter(Boolean);
    // CHAT model-i lagbe — TTS/audio model kokhono noy. 1 Dec 4:30 PM live
    // bug: filter-e 'orpheus' chilo na, tai list-er prothom model
    // canopylabs/orpheus-v1-english (TTS!) pick hoye prottek call-e 400
    // dicchilo ("requires terms acceptance") — Groq backup asole konodin-i
    // kaj kore ni, switch korleo reply ashto na. Tai whitelist: sudhu
    // porichito chat model family; ids[0] kokhono ondho-bhabe neoa jabe na.
    const isChat = (id) => /llama|qwen|gemma|mistral|deepseek|gpt-oss|kimi/i.test(id)
      && !/whisper|tts|audio|orpheus|embedding|guard|vision|image|canopylabs|playai/i.test(id);
    const chat = ids.filter(isChat);
    const picked = chat.find(id => /llama.*versatile/i.test(id))
      || chat.find(id => /llama.*instant/i.test(id))
      || chat.find(id => /llama/i.test(id))
      || chat[0] || null;
    if (picked) console.log('[brain] Groq model:', picked);
    else console.log('[brain] Groq: kono chat model pawa jay ni (models:', ids.length, ')');
    return picked;
  } catch (e) { console.log('[brain] Groq models fail:', String(e && e.message || e).slice(0, 100)); return null; }
}
async function askGroqText(system, userText) {
  if (!groqConfigured()) return null;
  if (!GROQ_MODEL) {
    GROQ_MODEL = (await discoverGroqModel()) || '';
    if (!GROQ_MODEL) return null;
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(`${GROQ_BASE}/openai/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GROQ_API_KEY}` },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userText },
        ],
        temperature: 0.7,
        max_tokens: 800,
      }),
      signal: ctrl.signal,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const err = (j && j.error) || {};
      console.log('[brain] Groq error:', r.status, String(err.message || err.code || 'unknown').slice(0, 200));
      return null;
    }
    const text = String((((j.choices || [])[0] || {}).message || {}).content || '').trim();
    if (!text) return null;
    return parseBrainJson(text);
  } catch (e) {
    console.log('[brain] Groq call fail:', String(e && e.message || e).slice(0, 120));
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// --- Text: jekono proshno/suggestion/multi-question ---
async function askText(db, conversation, userText, ctx) {
  const system = buildSystemPrompt(db, ctx.settings, ctx.customer, ctx.honorific,
    { pageName: ctx.pageName, isFirst: ctx.isFirst });
  const history = historyParts(db, conversation.id);
  const userMsg = (history ? 'Chat history:\n' + history + '\n\n' : '') + 'Customer now: ' + String(userText || '');
  if (geminiConfigured()) {
    const parts = [{ text: userMsg }];
    const out = await callGemini(system, parts);
    if (out.ok) return parseBrainJson(out.text);
  }
  // Gemini sob model-e fail (404/503/timeout) BA Gemini key-i nei —
  // Groq backup chesta koro.
  const groq = await askGroqText(system, userMsg);
  if (groq) return groq;
  return null;
}

// --- Facebook comment reply: page-er post-er comment-e brain-er uttor ---
// Messenger chat noy — public comment, tai choto (1-2 line), ushno,
// commenter-er vashay. "Ei product-ta" bolle POST-er text theke kon
// product seta bojho; daam/proshno thakle catalog theke asol daam dao.
// Catalog-e na thakle sototar sathe "nei" bolo + kachakachi asol option.
// Kokhono banano product/daam noy. Chat history nei — comment + post-i context.
async function askComment(db, opts) {
  const settings = opts.settings || {};
  const pageName = opts.pageName || settings.shop_name || 'AI Inbox Flow';
  const system = buildSystemPrompt(db, settings, { name: opts.commenterName || 'Customer' }, '', { pageName })
    + '\n\nYou are replying to a PUBLIC Facebook comment on a post of this page (not a private chat). Keep it short — 1-2 lines, warm, in the commenter\'s own language. If they ask about a product or a price, answer from the catalog with the real price. If they say "this product" / "ei product-ta", use the POST below to identify which catalog product it is. If the product they ask for is NOT in the catalog, say so honestly and offer the closest real alternatives — never invent a product or a price. Never ask for phone/address in a public comment — invite them to inbox instead.'
    + (opts.postText ? '\n\nPOST THE COMMENT IS ON:\n' + String(opts.postText).slice(0, 500) : '')
    + '\n\nReply ONLY as JSON, no other text:\n{"reply": "your public reply", "product_codes": ["CODE", ...], "card_code": "CODE or null", "needs_team": false}';
  const userMsg = 'Comment by ' + (opts.commenterName || 'Customer') + ': ' + String(opts.commentText || '');
  if (geminiConfigured()) {
    const out = await callGemini(system, [{ text: userMsg }]);
    if (out.ok) { const p = parseBrainJson(out.text); if (p && p.reply) return p; }
  }
  const groq = await askGroqText(system, userMsg);
  if (groq && groq.reply) return groq;
  return null;
}

// --- Vision: chobi dekhe catalog-er kon product? ---
// Groq text-only — vision-e kokhono backup hobe na, sudhu Gemini.
async function askVision(db, conversation, imageBuffer, mimeType, ctx) {
  if (!geminiConfigured()) return null;
  const system = buildSystemPrompt(db, ctx.settings, ctx.customer, ctx.honorific, { pageName: ctx.pageName })
    + '\nLook at the photo. Identify which catalog product it shows, if any. If you are not sure, set product_code to null and say so in the reply — never guess a product. Reply as JSON: {"reply": "...", "product_code": "CODE or null", "confidence": 0-1}';
  const parts = [
    { inline_data: { mime_type: mimeType || 'image/jpeg', data: Buffer.from(imageBuffer).toString('base64') } },
    { text: 'Ei chobi-te kon product-ta ache? Catalog theke miliye bolo.' },
  ];
  const out = await callGemini(system, parts);
  if (!out.ok) return null;
  return parseBrainJson(out.text);
}

// --- Audio: voice note shune bujho (Gemini audio input — alada STT lage na).
// Groq text-only — audio-te kokhono backup hobe na, sudhu Gemini.
async function askAudio(db, conversation, audioBuffer, mimeType, ctx) {
  if (!geminiConfigured()) return null;
  const system = buildSystemPrompt(db, ctx.settings, ctx.customer, ctx.honorific, { pageName: ctx.pageName })
    + '\nThe customer sent a VOICE message (audio attached). Listen to it, understand what they said in Bangla/Banglish, and reply to what they actually asked — as if you heard them. NEVER ask them to type it in text. Reply as JSON in the same format as text replies.';
  const parts = [
    { inline_data: { mime_type: mimeType || 'audio/mp4', data: Buffer.from(audioBuffer).toString('base64') } },
    { text: 'Voice message-ta shune bujhe uttor dao.' },
  ];
  const out = await callGemini(system, parts);
  if (!out.ok) return null;
  return parseBrainJson(out.text);
}

// Thikana sompurno kina (ai.js-er isCompleteAddress-er eki niyom —
// circular require erate ekhane alada rakha): bari/flat/road ullekh lagbe.
const ADDR_DETAIL_WORDS = ['house', 'basha', 'basa', 'bari', 'road', 'rasta', 'lane', 'goli', 'sector', 'block', 'flat', 'apartment', 'holding', 'হাউস', 'বাসা', 'বাড়ি', 'রোড', 'রাস্তা', 'লেন', 'গলি', 'সেক্টর', 'ব্লক', 'ফ্ল্যাট', 'হোল্ডিং'];
const AREA_WORDS = ['dhaka', 'badda', 'mirpur', 'uttara', 'banani', 'dhanmondi', 'chittagong', 'sylhet', 'khulna', 'rajshahi', 'barisal', 'rangpur', 'mymensingh', 'cumilla', 'gazipur', 'narayanganj', 'nagar', 'bazar', 'thana', 'zilla'];
function isCompleteAddress(addr) {
  const low = String(addr || '').toLowerCase();
  const hasDigit = /\d/.test(low);
  const hasDetail = ADDR_DETAIL_WORDS.some(w => low.includes(w.toLowerCase()));
  const hasArea = AREA_WORDS.some(w => low.includes(w));
  // Comma charao sampurno thikana hote pare: "Middle Badda link road
  // Adharsha nagar Badda dhaka 1212" — kono comma nei, tobuo digit +
  // road + elaka ache (1 Dec live bug: comma na thakay ei thikana-ke
  // osampurno dhore order confirm hoy ni). Kintu sudhu "Dhaka" ba
  // "Dhanmondi, Dhaka" (digit/detail nei) ekhono osampurno.
  if (hasDigit && (hasDetail || hasArea)) return true;
  const segs = String(addr || '').split(',').map(s => s.trim()).filter(Boolean);
  if (segs.length < 2) return false;
  return hasDigit || hasDetail;
}

// --- Facebook import: post-gulo product kina + category (brain, rule noy) ---
// "Facebook theke product ano"-te page-er post-gulo ase — brain thik kore
// konta PRODUCT post (product-er chobi + product-er moto lekha) ar konta
// noy (announcement, shuvechha...), ar prottek product-er category dey
// (naam/description theke — Panjabi, Saree, T-Shirt, Shoes, Dress... ba
// ja manay; bujhte na parle "General"). Kono rule-based catOf() noy —
// Siam-er no-old-rules order. Brain down hole null (caller fallback ney).
async function askCategorize(db, items, existingCategories) {
  const list = (Array.isArray(items) ? items : []).map((it, i) =>
    `${i + 1}. ${String(it.name || '').slice(0, 120)}\n   ${String(it.description || '').slice(0, 300)}`).join('\n');
  if (!list) return [];
  const cats = (Array.isArray(existingCategories) ? existingCategories : []).filter(Boolean).slice(0, 40);
  const system = 'You classify Facebook page posts for a Bangladeshi online shop, to import them as products. '
    + 'For EACH numbered post below, decide: is it a PRODUCT post (it shows/sells a product — a product photo and/or product-like text with a name, price or description) or NOT (announcement, greeting, offer notice without a product, general post)? '
    + 'For product posts, assign ONE category from its name/description — use one of these existing categories when it fits: ' + (cats.length ? cats.join(', ') : 'none yet')
    + ' — or a fitting new one (Panjabi, Saree, T-Shirt, Shirt, Pant, Dress, Shoes, Hijab, Kurti, Jacket, Bag, Watch, or whatever the product actually is). '
    + 'If you cannot tell the category, use "General". Never invent a product that is not in the post. '
    + 'Reply ONLY as JSON, no other text:\n{"items": [{"is_product": true, "category": "Panjabi", "name": "clean product name from the post"}, ...]} — one entry per numbered post, in the same order.';
  const userMsg = 'POSTS:\n' + list;
  if (geminiConfigured()) {
    const out = await callGemini(system, [{ text: userMsg }]);
    if (out.ok) {
      const p = parseBrainJson(out.text);
      if (p && Array.isArray(p.items)) return p.items;
    }
  }
  const groq = await askGroqText(system, userMsg);
  if (groq && Array.isArray(groq.items)) return groq.items;
  return null;
}

module.exports = { brainConfigured, geminiConfigured, groqConfigured, buildSystemPrompt, catalogRows, shopProducts, catalogTypes, catalogCount, askText, askVision, askAudio, askComment, askCategorize, parseBrainJson, isCompleteAddress, MODEL };
