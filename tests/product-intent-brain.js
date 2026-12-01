// Product-intent brain test (1 Dec 2026, 11:09 AM live failures).
// Run: IB_TEST_MODE=1 node tests/product-intent-brain.js [gemini|groq|none]
//   gemini — only GEMINI_API_KEY + mock Gemini base (mock answers).
//   groq   — only GROQ_API_KEY + mock Groq base (Gemini absent).
//   none   — no key (brain off: only the catalog-grounded fallbacks are
//            asserted; product-intent understanding NEEDS a brain, so the
//            typo messages are expected to defer in this mode — see the
//            'none' checks below).
// NO old rules are used for intent: no SPELL_VARIANTS entry, no want-word
// keyword list. The brain reads the real catalog from the system prompt and
// decides. The mock below SIMULATES a competent brain: it parses the
// catalog out of the system prompt it receives and the chat history out of
// the user text, then answers like a real LLM would. Its Banglish fuzzy
// matching (panjabee -> panjabi, lal -> Red) lives ONLY in this test file —
// production code has no such lists.
// Uses a FRESH DB (data/inboxbondhu.db backed up to /tmp, restored after)
// + the 7 real StyleNest catalog products. No live deploy, no Facebook.
const fs = require('fs');
const http = require('http');
const path = require('path');

const MODE = process.argv[2] || 'gemini';
if (!['gemini', 'groq', 'none'].includes(MODE)) {
  console.log('usage: node tests/product-intent-brain.js [gemini|groq|none]');
  process.exit(2);
}

let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};

// --- Mock brain: reads the CATALOG from the system prompt it receives,
// the chat HISTORY + the last customer message from the user text, and
// answers the way a competent LLM would. ---
let geminiHits = 0, groqHits = 0;
let lastSystemPrompt = '';
function parseCatalog(sysText) {
  const out = [];
  for (const line of String(sysText || '').split('\n')) {
    const m = line.match(/^- (\S+) \| ([^|]+) \| ৳(\d+)/);
    // Naam-er sathe Bangla naam thake: "Name (বাংলা নাম)" — history-r
    // card text-er sathe milate suffix-ta soriye dao.
    if (m) out.push({ code: m[1].trim(), name: m[2].trim().replace(/\s*\([^)]*\)\s*$/, ''), price: Number(m[3]) });
  }
  return out;
}
function brainReplyFor(sysText, userText) {
  const catalog = parseCatalog(sysText);
  const panjabis = catalog.filter(p => /panjabi/i.test(p.name));
  const tshirts = catalog.filter(p => /t-shirt/i.test(p.name));
  const types = [...new Set(catalog.map(p => String(p.name).trim().split(/\s+/).pop()))];
  const lastMsg = (String(userText || '').split('Customer now:').pop() || '').trim();
  const shownNames = [];
  for (const line of String(userText || '').split('\n')) {
    const m = line.match(/^You: (.+)$/);
    if (m) shownNames.push(m[1].trim());
  }
  const shownCodes = new Set(catalog.filter(p => shownNames.includes(p.name)).map(p => p.code));
  const notShown = list => list.filter(p => !shownCodes.has(p.code));
  const base = { product_codes: [], card_code: null, order: null, needs_team: false };
  // Small-talk.
  if (/kemon achen|ki obostha|obostha/i.test(lastMsg)) {
    return { ...base, reply: `Alhamdulillah, valo achi! Apni kemon achen? Kon product lagbe bolun — ${types.join(', ')} ache.` };
  }
  // Dislike: show OTHER panjabis, never the ones already shown.
  if (/pochondo (hoy nai|hoyni|hoy ni)|valo lage nai|valo laglo na|eta pochondo/i.test(lastMsg)) {
    const rest = notShown(panjabis);
    if (!rest.length) {
      return { ...base, reply: 'Ami sob panjabi-i dekhiye felechi — ki dhoroner panjabi chachhen? Ki color chachhen?' };
    }
    return { ...base, reply: 'Thik ache, onno panjabi-gulo dekhun — konta pochondo holo bolun.', product_codes: rest.slice(0, 3).map(p => p.code) };
  }
  // Color: lal -> Red (mock-only mapping, test file-ei thakbe).
  // "Red" PURO SHOBDO hisebe milao — /red/i substring diye "Embroid-ered"
  // (Dark Brown)-o mile jeto.
  if (/lal/i.test(lastMsg)) {
    const reds = catalog.filter(p => /\bred\b/i.test(p.name));
    return { ...base, reply: 'Lal panjabi-ta dekhun.', product_codes: reds.map(p => p.code), card_code: reds[0] ? reds[0].code : null };
  }
  // Budget.
  const budget = (lastMsg.match(/(\d{3,})\s*(taka|tk|৳)?/i) || [])[1];
  if (budget) {
    const b = Number(budget);
    const within = panjabis.filter(p => p.price <= b);
    if (!within.length) return { ...base, reply: `৳${b}-er moddhe panjabi nei — sobcheye kom daam ৳${Math.min(...panjabis.map(p => p.price))}.` };
    return { ...base, reply: `৳${b}-er moddhe ei panjabi-gulo ache.`, product_codes: within.slice(0, 5).map(p => p.code) };
  }
  // Browse a type (any spelling — mock-only fuzzy match, test file-ei).
  if (/panjab/i.test(lastMsg)) {
    return { ...base, reply: 'Ei panjabi-gulo dekhun — konta pochondo holo bolun.', product_codes: notShown(panjabis).slice(0, 3).map(p => p.code) };
  }
  if (/t-?shirt|tshirt/i.test(lastMsg)) {
    return { ...base, reply: 'Ei t-shirt-gulo dekhun.', product_codes: notShown(tshirts).slice(0, 3).map(p => p.code) };
  }
  // Vague: ask kind/color (brain asks, not a rule).
  return { ...base, reply: 'Ki dhoroner panjabi chachhen? Ki color chachhen?' };
}
const mock = http.createServer((req, res) => {
  let body = '';
  req.on('data', c => { body += c; });
  req.on('end', () => {
    const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.url.startsWith('/gemini/v1beta/models/') && req.url.includes(':generateContent')) {
      geminiHits++;
      let sys = '', userText = '';
      try {
        const j = JSON.parse(body);
        sys = (((j.system_instruction || {}).parts || [])[0] || {}).text || '';
        userText = (((j.contents || [])[0] || {}).parts || []).map(p => p.text || '').join('\n');
      } catch (_) {}
      lastSystemPrompt = sys;
      return send(200, { candidates: [{ content: { parts: [{ text: JSON.stringify(brainReplyFor(sys, userText)) }] } }] });
    }
    if (req.url === '/gemini/v1beta/models') {
      return send(200, { models: [{ name: 'models/gemini-flash-latest', supportedGenerationMethods: ['generateContent'] }] });
    }
    if (req.url === '/groq/openai/v1/models') {
      return send(200, { data: [{ id: 'llama-3.3-70b-versatile' }] });
    }
    if (req.url === '/groq/openai/v1/chat/completions') {
      groqHits++;
      let sys = '', userText = '';
      try {
        const msgs = JSON.parse(body).messages || [];
        sys = (msgs.find(m => m.role === 'system') || {}).content || '';
        userText = (msgs.filter(m => m.role === 'user').map(m => m.content || '')).join('\n');
      } catch (_) {}
      lastSystemPrompt = sys;
      return send(200, { choices: [{ message: { content: JSON.stringify(brainReplyFor(sys, userText)) } }] });
    }
    return send(404, { error: 'mock: unknown route ' + req.url });
  });
});

(async () => {
  await new Promise(r => mock.listen(0, '127.0.0.1', r));
  const PORT = mock.address().port;

  process.env.IB_TEST_MODE = '1';
  delete process.env.GEMINI_API_KEY; delete process.env.GEMINI_API_BASE;
  delete process.env.GROQ_API_KEY; delete process.env.GROQ_API_BASE;
  if (MODE === 'gemini') {
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    process.env.GEMINI_API_BASE = `http://127.0.0.1:${PORT}/gemini`;
  } else if (MODE === 'groq') {
    process.env.GROQ_API_KEY = 'test-groq-key';
    process.env.GROQ_API_BASE = `http://127.0.0.1:${PORT}/groq`;
  }

  const DB_FILE = path.join(__dirname, '..', 'data', 'inboxbondhu.db');
  const BACKUP = '/tmp/ib-product-intent-db-backup.db';
  let hadDb = false;
  try { if (fs.existsSync(DB_FILE)) { fs.copyFileSync(DB_FILE, BACKUP); hadDb = true; } } catch (_) {}
  try { fs.unlinkSync(DB_FILE); } catch (_) {}
  let db;
  try {
    const { initDb } = require('../db');
    db = initDb();
    const ins = db.prepare(`INSERT INTO products (name,name_bn,price,size,stock,photo,category,description,video_link,delivery_days,code,source)
      VALUES (?,?,?,?,?,?,?,?,?,?,?, 'catalog')`);
    const catalog = [
      ['Red Handloom Embroidered Cotton Panjabi', 'লাল পাঞ্জাবি', 1873, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '15R270360056'],
      ['White Printed Cotton T-Shirt', 'সাদা টি-শার্ট', 655, 'M, L, XL', 10, '', 'T-Shirt', '', '', '2-3 din', '03Z261201021'],
      ['Light Olive Taaga Man Panjabi', 'হালকা জলপাই পাঞ্জাবি', 1459, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '21072600002'],
      ['Beige Printed Cotton Panjabi', 'বেইজ পাঞ্জাবি', 1332, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '15R260360474'],
      ['Dark Brown Embroidered Cotton Slim Fit Panjabi', 'গাঢ় বাদামি পাঞ্জাবি', 2250, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '15R260360402'],
      ['White Printed Cotton Slim Fit Panjabi', 'সাদা পাঞ্জাবি', 1477, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '15R250360395'],
      ['Multicolour Printed Cotton Panjabi', 'বহুরঙা পাঞ্জাবি', 1909, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '23102600006'],
    ];
    catalog.forEach(r => ins.run(...r));
    check('catalog has 7 products', db.prepare("SELECT COUNT(*) n FROM products WHERE source='catalog'").get().n === 7);

    const ai = require('../ai');
    const brain = require('../ai-brain');
    const mkConv = () => {
      const r = db.prepare(`INSERT INTO conversations (customer_id,channel,status,unread,last_message,is_test) VALUES (1,'Messenger','AI',0,'',1)`).run();
      return db.prepare('SELECT * FROM conversations WHERE id=?').get(Number(r.lastInsertRowid));
    };
    const recordCustomer = (conv, text) => {
      db.prepare(`INSERT INTO messages (conversation_id,sender,type,text) VALUES (?,?, 'text', ?)`).run(conv.id, 'customer', text);
    };
    // server.js runAgentReply-er recording mirror koro: card message
    // alada (type product-card, text = product name), tarpor reply text.
    const recordAgent = (conv, out) => {
      if (out.card) db.prepare(`INSERT INTO messages (conversation_id,sender,type,text,product_id) VALUES (?,'agent','product-card',?,?)`).run(conv.id, out.card.name, out.card.id);
      (out.cards || []).forEach(c => db.prepare(`INSERT INTO messages (conversation_id,sender,type,text,product_id) VALUES (?,'agent','product-card',?,?)`).run(conv.id, c.name, c.id));
      if (out.reply) db.prepare(`INSERT INTO messages (conversation_id,sender,type,text) VALUES (?,'agent','text',?)`).run(conv.id, out.reply);
      if (out.followUp) db.prepare(`INSERT INTO messages (conversation_id,sender,type,text) VALUES (?,'agent','text',?)`).run(conv.id, out.followUp);
    };
    const ask = async (conv, text) => {
      recordCustomer(conv, text);
      const out = await ai.agentReply(db, conv, text, { isTest: true });
      recordAgent(conv, out);
      return out;
    };
    const codes = out => (out.cards || []).map(c => c.code);
    const hasEcho = out => /আপনি কি জানতে চাইছেন/.test(String(out.reply || '') + String(out.followUp || ''));
    const hasDefer = out => /টিমের কাছে কনফার্ম/.test(String(out.reply || '') + String(out.followUp || ''));

    // --- Unit: parseBrainJson plain-text salvage (1 Dec live bug) ---
    const plain = brain.parseBrainJson('Alhamdulillah valo achi! Apni kemon achen?');
    check('parseBrainJson: plain-text reply is kept (not dropped)', plain.reply === 'Alhamdulillah valo achi! Apni kemon achen?' && plain.truncated === false, JSON.stringify(plain));
    const valid = brain.parseBrainJson('{"reply": "Ji, ache.", "product_codes": []}');
    check('parseBrainJson: valid JSON parses', valid.reply === 'Ji, ache.' && Array.isArray(valid.product_codes));
    const cut = brain.parseBrainJson('{\n "reply": "Dhonnobad Siam sir! Apnar order ti successfully neya hoyeche. White Printed Cotton T');
    check('parseBrainJson: truncated JSON is flagged truncated', cut.truncated === true && /Dhonnobad/.test(String(cut.reply || '')), JSON.stringify(cut));

    // --- Unit: catalog grounding helpers (data-driven, no hardcoded list) ---
    check('catalogTypes = only Panjabi, T-Shirt', JSON.stringify(brain.catalogTypes(db)) === JSON.stringify(['Panjabi', 'T-Shirt']));
    check('catalogCount = 7', brain.catalogCount(db) === 7);

    // --- Unit: lastCardGroupSize (carousel vs single card) ---
    const cg = mkConv();
    check('lastCardGroupSize = 0 with no cards', ai.lastCardGroupSize(db, cg.id) === 0);
    const redId = db.prepare("SELECT id FROM products WHERE code='15R270360056'").get().id;
    const oliveId = db.prepare("SELECT id FROM products WHERE code='21072600002'").get().id;
    const beigeId = db.prepare("SELECT id FROM products WHERE code='15R260360474'").get().id;
    db.prepare(`INSERT INTO messages (conversation_id,sender,type,text,product_id) VALUES (?,'agent','product-card','Red Handloom Embroidered Cotton Panjabi',?)`).run(cg.id, redId);
    check('lastCardGroupSize = 1 after a single card', ai.lastCardGroupSize(db, cg.id) === 1);
    db.prepare(`INSERT INTO messages (conversation_id,sender,type,text,product_id) VALUES (?,'agent','product-card','Light Olive Taaga Man Panjabi',?)`).run(cg.id, oliveId);
    db.prepare(`INSERT INTO messages (conversation_id,sender,type,text,product_id) VALUES (?,'agent','product-card','Beige Printed Cotton Panjabi',?)`).run(cg.id, beigeId);
    db.prepare(`INSERT INTO messages (conversation_id,sender,type,text) VALUES (?,'agent','text','Ei panjabi-gulo dekhun.')`).run(cg.id);
    db.prepare(`INSERT INTO messages (conversation_id,sender,type,text) VALUES (?,'customer','text','pochondo hoy nai')`).run(cg.id);
    check('lastCardGroupSize = 3 after a carousel (text + customer msg skipped)', ai.lastCardGroupSize(db, cg.id) === 3);

    if (MODE === 'none') {
      // Brain off: fallback replies must still name ONLY catalog types.
      const c = mkConv();
      const st = await ask(c, 'ki obostha kemon achen?');
      check('none: small-talk fallback names only catalog types', /Panjabi/.test(st.reply) && /T-Shirt/.test(st.reply) && !/Saree|Kurti/.test(st.reply), st.reply);
      check('none: small-talk never defers', st.source === 'small-talk' && !hasDefer(st));
      const typo = await ask(c, 'panjabee lagto ar ki');
      check('none: typo without a brain defers (expected — no brain configured)', typo.source === 'clarify-defer', 'source=' + typo.source);
      const tmpl = await ask(mkConv(), 'thik ache');
      check('none: template fallback names only catalog types', !/Saree|Kurti/.test(tmpl.reply), tmpl.reply);
    } else {
      // --- A. The live failing thread, replayed ---
      const c1 = mkConv();
      const a1 = await ask(c1, 'panjabee lagto ar ki');
      check('brain: "panjabee lagto ar ki" -> 3 panjabi cards', (a1.cards || []).length === 3 && codes(a1).every(code => /^15R|210726|231026/.test(code)), 'cards=' + JSON.stringify(codes(a1)) + ' source=' + a1.source);
      check('brain: "panjabee lagto ar ki" source is ai-brain', a1.source === 'ai-brain', 'source=' + a1.source);
      check('brain: "panjabee lagto ar ki" has NO echo', !hasEcho(a1), a1.reply);
      check('brain: "panjabee lagto ar ki" has NO team defer', !hasDefer(a1) && !a1.notifyTeam, a1.reply);
      check('brain: "panjabee lagto ar ki" cards are all panjabi', (a1.cards || []).every(p => /Panjabi/.test(p.name)), JSON.stringify((a1.cards || []).map(p => p.name)));
      const a2 = await ask(c1, 'pochondo hoy nai');
      check('brain: "pochondo hoy nai" -> different panjabi cards (zero overlap)', (a2.cards || []).length >= 1 && codes(a2).every(code => !codes(a1).includes(code)), 'first=' + JSON.stringify(codes(a1)) + ' second=' + JSON.stringify(codes(a2)));
      check('brain: "pochondo hoy nai" answered by the brain (not order-collect)', a2.source === 'ai-brain', 'source=' + a2.source + ' reply=' + a2.reply);
      check('brain: "pochondo hoy nai" has NO echo/defer', !hasEcho(a2) && !hasDefer(a2), a2.reply);
      const a3 = await ask(c1, 'lal chai');
      check('brain: "lal chai" -> red panjabi only', codes(a3).length === 1 && codes(a3)[0] === '15R270360056', 'cards=' + JSON.stringify(codes(a3)));
      check('brain: "lal chai" answered by the brain (not order-collect)', a3.source === 'ai-brain', 'source=' + a3.source + ' reply=' + a3.reply);

      // --- B. Other phrasings of the same want ---
      const c2 = mkConv();
      const b1 = await ask(c2, 'panjabi lagbe');
      check('brain: "panjabi lagbe" -> 3 panjabi cards, no echo/defer', (b1.cards || []).length === 3 && !hasEcho(b1) && !hasDefer(b1), 'cards=' + JSON.stringify(codes(b1)));
      const c3 = mkConv();
      const b2 = await ask(c3, 'panjabee chai');
      check('brain: "panjabee chai" -> 3 panjabi cards, no echo/defer', (b2.cards || []).length === 3 && !hasEcho(b2) && !hasDefer(b2), 'cards=' + JSON.stringify(codes(b2)));

      // --- C. Small-talk via the brain, no invented categories ---
      const c4 = mkConv();
      const s1 = await ask(c4, 'ki obostha kemon achen?');
      check('brain: small-talk answered by brain (no defer)', s1.source === 'ai-brain' && !hasDefer(s1), 'source=' + s1.source + ' reply=' + s1.reply);
      check('brain: small-talk names only catalog types', !/Saree|Kurti/.test(String(s1.reply || '')), s1.reply);

      // --- D. Budget filter (deterministic 0d branch answers price/stock
      // questions before the brain — same 3 cards either way; the brain
      // path is proven by scenarios A–C, E). ---
      const c5 = mkConv();
      const d1 = await ask(c5, '1500 takar moddhe panjabi ache?');
      const dPrices = (d1.cards || []).map(p => p.price).sort((x, y) => x - y);
      check('budget 1500 -> exactly 1459/1332/1477 cards', JSON.stringify(dPrices) === JSON.stringify([1332, 1459, 1477]), 'prices=' + JSON.stringify(dPrices) + ' source=' + d1.source);

      // --- E. Vague request: brain asks kind/color ---
      const c6 = mkConv();
      const e1 = await ask(c6, 'amar ekta jinis lagbe');
      check('brain: vague request -> brain asks kind/color, no defer', /ki dhoroner|ki color/i.test(String(e1.reply || '')) && !hasDefer(e1) && !hasEcho(e1), e1.reply);

      // --- F. System-prompt grounding (captured from the mock) ---
      check('brain: system prompt lists all 7 catalog products', ['Red Handloom', 'White Printed Cotton T-Shirt', 'Light Olive', 'Beige Printed', 'Dark Brown', 'White Printed Cotton Slim', 'Multicolour'].every(n => lastSystemPrompt.includes(n)), 'promptLen=' + lastSystemPrompt.length);
      check('brain: system prompt TYPES line is only Panjabi, T-Shirt', /PRODUCT TYPES IN THIS CATALOG: Panjabi, T-Shirt/.test(lastSystemPrompt));
      check('brain: system prompt never mentions Saree/Kurti', !/Saree|Kurti/.test(lastSystemPrompt));
      check('brain: mock brain was actually called', (MODE === 'gemini' ? geminiHits : groqHits) > 0, 'gemini=' + geminiHits + ' groq=' + groqHits);
    }
  } catch (e) {
    fail++;
    console.log('FAIL: test crashed', e && e.stack || e);
  } finally {
    mock.close();
    try { if (hadDb) fs.copyFileSync(BACKUP, DB_FILE); else fs.unlinkSync(DB_FILE); } catch (_) {}
    console.log(`\nproduct-intent-brain [${MODE}]: ${pass} PASS, ${fail} FAIL`);
    process.exit(fail ? 1 : 0);
  }
})();
