// AI Inbox Flow — AI BRAIN (free tier LLM: Google Gemini API).
// Siam-er nirdesh (1:07 AM, 1:10 AM voice call): automation noy, ASOL AI
// brain chai — jekono kotha, jekono vasha-mishron, voice, chobi — Muse-er
// moto kore bujhbe. Paid API NISIDDHO — tai brain chole Gemini Developer
// API-r FREE tier-e (Google AI Studio key, kono credit card lage na, kono
// trial/expiry nei). Free tier-er sima (2026-11-30-e verify kora):
//   Gemini 3.0 Flash (default): free-tier limits aistudio.google.com/
//   rate-limit-e dekhay (thik songkha okhanei). Gemini 2.5 Flash notun
//   key-r jonno AR NEI (1 Dec 2026: API 404 "no longer available to
//   new users") — tai default ekhon 3.0 Flash.
//   Gemini 2.0 Flash: ~15 RPM, 1M TPM, aro boro daily allowance
//   Gemini 2.5 Flash-Lite: ~30 RPM, 1,500 req/day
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
// (Render env var-e bosate hobe). Key na thakle brain chup — rule branches-i
// cholbe (fallback). 429/quota/down holeo brain null fire — rule fallback.
// Model env var GEMINI_MODEL (default gemini-3.0-flash), base URL env var
// GEMINI_API_BASE (default Google; test-e local mock server-e point kora jay).
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.0-flash';
const API_BASE = (process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
const API_KEY = process.env.GEMINI_API_KEY || '';

function brainConfigured() {
  if (!API_KEY) return false;
  // Test mode-e asol Google-e call jabe na — sudhu mock base thakle cholbe.
  if (process.env.IB_TEST_MODE === '1' && !process.env.GEMINI_API_BASE) return false;
  return true;
}

// --- Catalog + dokan-er niyom diye system prompt ---
function catalogText(db) {
  const rows = db.prepare('SELECT * FROM products ORDER BY CASE WHEN source=\'catalog\' THEN 0 ELSE 1 END, id').all();
  return rows.map(p => `- ${p.code || ('ID' + p.id)} | ${p.name}${p.name_bn ? ' (' + p.name_bn + ')' : ''} | ৳${p.price} | size: ${p.size || '—'} | stock: ${p.stock > 0 ? p.stock + ' ta' : 'sesh'} | ${p.category || ''}`).join('\n');
}
function buildSystemPrompt(db, settings, customer, honorific) {
  const inside = Number(settings.delivery_inside_charge || 70);
  const outside = Number(settings.delivery_outside_charge || 100);
  const threshold = Number(settings.delivery_free_threshold || 2000);
  const shop = settings.shop_name || 'AI Inbox Flow';
  const firstName = customer ? String(customer.name || '').split(' ')[0] : 'Customer';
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
  return `You are the AI sales assistant for "${shop}", a Facebook shop in Bangladesh. The customer is ${firstName} (${honorific}). Reply in the customer's own language: Bangla if they write Bangla, Banglish (Roman Bangla) if they write Roman, English if English. Be warm, natural and human — short replies, no robotic lists unless asked. Greet with salam only if they greeted first.${extra}

CATALOG — only these products exist. Price, stock, size come ONLY from here. Never invent a product, price, stock or discount:
${catalogText(db)}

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
async function callGemini(systemPrompt, parts) {
  const url = `${API_BASE}/v1beta/models/${encodeURIComponent(MODEL)}:generateContent?key=${encodeURIComponent(API_KEY)}`;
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

// LLM-er uttor theke JSON ber koro (code fence thakleo). Parse na hole
// puro text-tai reply hisebe nao — kokhono crash noy.
function parseBrainJson(text) {
  const t = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  const m = t.match(/\{[\s\S]*\}/);
  if (!m) return { reply: t || null };
  try { return JSON.parse(m[0]); } catch (_) { return { reply: t }; }
}

// Chat history (sesh 10 ta message) — brain jeno context dhore kotha bole.
function historyParts(db, conversationId) {
  const rows = db.prepare('SELECT sender, text FROM messages WHERE conversation_id=? ORDER BY id DESC LIMIT 10').all(conversationId).reverse();
  return rows.map(m => `${m.sender === 'customer' ? 'Customer' : 'You'}: ${String(m.text || '').slice(0, 300)}`).join('\n');
}

// --- Text: jekono proshno/suggestion/multi-question ---
async function askText(db, conversation, userText, ctx) {
  if (!brainConfigured()) return null;
  const system = buildSystemPrompt(db, ctx.settings, ctx.customer, ctx.honorific);
  const history = historyParts(db, conversation.id);
  const parts = [{ text: (history ? 'Chat history:\n' + history + '\n\n' : '') + 'Customer now: ' + String(userText || '') }];
  const out = await callGemini(system, parts);
  if (!out.ok) return null;
  return parseBrainJson(out.text);
}

// --- Vision: chobi dekhe catalog-er kon product? ---
async function askVision(db, conversation, imageBuffer, mimeType, ctx) {
  if (!brainConfigured()) return null;
  const system = buildSystemPrompt(db, ctx.settings, ctx.customer, ctx.honorific)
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
// Mime: Messenger voice note sadharonoto audio/mp4 (m4a/aac).
async function askAudio(db, conversation, audioBuffer, mimeType, ctx) {
  if (!brainConfigured()) return null;
  const system = buildSystemPrompt(db, ctx.settings, ctx.customer, ctx.honorific)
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
function isCompleteAddress(addr) {
  const segs = String(addr || '').split(',').map(s => s.trim()).filter(Boolean);
  if (segs.length < 2) return false;
  const low = String(addr || '').toLowerCase();
  return /\d/.test(low) || ADDR_DETAIL_WORDS.some(w => low.includes(w.toLowerCase()));
}

module.exports = { brainConfigured, buildSystemPrompt, askText, askVision, askAudio, parseBrainJson, isCompleteAddress, MODEL };
