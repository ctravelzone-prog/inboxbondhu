// Brain-routing fix test (1 Dec 2026, 4:22 AM live-test failures).
// Run: IB_TEST_MODE=1 node tests/brain-routing-fix.js [gemini|groq|none]
//   gemini — only GEMINI_API_KEY + mock Gemini base (mock answers).
//   groq   — only GROQ_API_KEY + mock Groq base (Gemini absent: brain must
//            still answer via the Groq backup).
//   none   — no key at all (brain off: friendly small-talk fallback, and
//            rule branches must still budget-filter).
// Uses a FRESH DB (data/inboxbondhu.db is backed up to /tmp and restored
// after the run) + the 7 real StyleNest catalog products. No live deploy,
// no Render, no Facebook/Messenger calls.
const fs = require('fs');
const http = require('http');
const path = require('path');

const MODE = process.argv[2] || 'gemini';
if (!['gemini', 'groq', 'none'].includes(MODE)) {
  console.log('usage: node tests/brain-routing-fix.js [gemini|groq|none]');
  process.exit(2);
}

let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};

// --- Mock LLM server (Gemini generateContent + Groq chat/completions) ---
let geminiHits = 0, groqHits = 0, groqModelHits = 0;
function brainReplyFor(userText) {
  const t = String(userText || '');
  if (/kemon achen|obostha/i.test(t)) {
    return { reply: 'Alhamdulillah valo achi! Apni kemon achen? Kon product lagbe bolun — Panjabi, Saree, Kurti soho onek kichu ache.', product_codes: [], card_code: null, order: null, needs_team: false };
  }
  if (/\b500\b/.test(t)) {
    return { reply: '500 takar moddhe panjabi nei — sobcheye kom daam ৳1,332-er Beige Printed Cotton Panjabi.', product_codes: ['15R260360474'], card_code: null, order: null, needs_team: false };
  }
  return { reply: 'Brain uttor (mock): apnar proshno-ta bujhechi, ektu details bolle aro valo kore sajiye dicchi.', product_codes: [], card_code: null, order: null, needs_team: false };
}
const mock = http.createServer((req, res) => {
  let body = '';
  req.on('data', c => { body += c; });
  req.on('end', () => {
    const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.url.startsWith('/gemini/v1beta/models/') && req.url.includes(':generateContent')) {
      geminiHits++;
      let userText = '';
      try { userText = JSON.parse(body).contents[0].parts[0].text || ''; } catch (_) {}
      return send(200, { candidates: [{ content: { parts: [{ text: JSON.stringify(brainReplyFor(userText)) }] } }] });
    }
    if (req.url === '/gemini/v1beta/models') {
      return send(200, { models: [{ name: 'models/gemini-flash-latest', supportedGenerationMethods: ['generateContent'] }] });
    }
    if (req.url === '/groq/openai/v1/models') {
      groqModelHits++;
      return send(200, { data: [{ id: 'llama-3.3-70b-versatile' }] });
    }
    if (req.url === '/groq/openai/v1/chat/completions') {
      groqHits++;
      let userText = '';
      try { userText = (JSON.parse(body).messages || []).map(m => m.content).join('\n'); } catch (_) {}
      return send(200, { choices: [{ message: { content: JSON.stringify(brainReplyFor(userText)) } }] });
    }
    return send(404, { error: 'mock: unknown route ' + req.url });
  });
});

(async () => {
  await new Promise(r => mock.listen(0, '127.0.0.1', r));
  const PORT = mock.address().port;

  // Env BEFORE requiring ai / ai-brain (they read env at load time).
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

  // Fresh DB: back up the live file, delete, re-seed, add catalog products.
  const DB_FILE = path.join(__dirname, '..', 'data', 'inboxbondhu.db');
  const BACKUP = '/tmp/ib-brain-fix-db-backup.db';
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

    // --- Unit: whole-word price/stock + budget parsing ---
    check('stockAsked("ki obostha kemon achen?") is false (achen != ache)', ai.stockAsked('ki obostha kemon achen?') === false);
    check('priceAsked("ki obostha kemon achen?") is false', ai.priceAsked('ki obostha kemon achen?') === false);
    check('stockAsked("Panjabi ache?") is true', ai.stockAsked('Panjabi ache?') === true);
    check('priceAsked("daam koto?") is true', ai.priceAsked('daam koto?') === true);
    check('priceAsked("1500 takar moddhe") is true (takar)', ai.priceAsked('1500 takar moddhe valo panjabi konta?') === true);
    check('parseBudget("1500 takar moddhe...") = 1500', ai.parseBudget('1500 takar moddhe valo panjabi konta?') === 1500);
    check('parseBudget("৳2000 budget") = 2000', ai.parseBudget('৳2000 budget') === 2000);
    check('parseBudget("phone 01712345678") is null (phone is not budget)', ai.parseBudget('amar phone 01712345678') === null);

    // --- Brain configured per mode ---
    check(`brainConfigured() is ${MODE !== 'none'} in ${MODE} mode`, brain.brainConfigured() === (MODE !== 'none'));

    // --- 1) Greeting / small talk: "ki obostha kemon achen?" ---
    const r1 = await ai.agentReply(db, mkConv(), 'ki obostha kemon achen?', { isTest: true });
    console.log('  [small-talk reply]', JSON.stringify(r1.reply), '| source:', r1.source);
    check('small-talk: NOT the no-invention defer', !/daam\/stock|টিম check kore/.test(String(r1.reply || '')) && r1.source !== 'no-invention', 'source=' + r1.source);
    check('small-talk: friendly conversational reply', /valo achi|kemon achen/i.test(String(r1.reply || '')), String(r1.reply || ''));
    if (MODE !== 'none') check('small-talk: answered by the brain', r1.source === 'ai-brain', 'source=' + r1.source);
    else check('small-talk (no key): friendly fallback, not defer', r1.source === 'small-talk', 'source=' + r1.source);

    // --- 2) Budget suggest: "1500 takar moddhe valo panjabi konta?" ---
    const r2 = await ai.agentReply(db, mkConv(), '1500 takar moddhe valo panjabi konta?', { isTest: true });
    const cards2 = r2.cards || (r2.card ? [r2.card] : []);
    console.log('  [budget reply]', JSON.stringify(r2.reply), '| cards:', cards2.map(c => `${c.name} ৳${c.price}`).join(' | '));
    check('budget: at least 1 card returned', cards2.length >= 1, 'cards=' + cards2.length);
    check('budget: every card <= 1500', cards2.length >= 1 && cards2.every(c => Number(c.price) <= 1500), cards2.map(c => c.price).join(','));
    check('budget: reply names a <=1500 panjabi with price', /1,?(332|459|477)/.test(String(r2.reply || '')) || cards2.some(c => String(r2.reply || '').includes(c.name)), String(r2.reply || ''));
    check('budget: no over-budget card (2250/1909/1873)', !cards2.some(c => Number(c.price) > 1500), cards2.map(c => c.price).join(','));
    check('budget: reply is not empty "Ei option-gulo dekhun:" alone', String(r2.reply || '').replace(/Ei option-gulo dekhun:?\s*/g, '').trim().length > 0 || cards2.length > 0, String(r2.reply || ''));

    // --- 3) Regression: "amake ki panjabi suggesst korte paren?" ---
    const r3 = await ai.agentReply(db, mkConv(), 'amake ki panjabi suggesst korte paren?', { isTest: true });
    check('suggest: "Apnar jonno ei option-gulo dekhun" + cards', /Apnar jonno ei option-gulo dekhun/.test(String(r3.reply || '')) && (r3.cards || []).length >= 1, 'source=' + r3.source + ' cards=' + (r3.cards || []).length);

    // --- 4) Regression: "Panjabi ache?" still shows options ---
    const r4 = await ai.agentReply(db, mkConv(), 'Panjabi ache?', { isTest: true });
    check('"Panjabi ache?" -> options, not defer', /Ei option-gulo dekhun/.test(String(r4.reply || '')) && (r4.cards || []).length >= 1, 'source=' + r4.source);

    // --- 5) Regression: "Red Panjabi-r daam koto?" -> single card 1873 ---
    const r5 = await ai.agentReply(db, mkConv(), 'Red Panjabi-r daam koto?', { isTest: true });
    check('"Red Panjabi-r daam koto?" -> ৳1873 card', !!r5.card && Number(r5.card.price) === 1873 && /1873/.test(String(r5.reply || '')), JSON.stringify(r5.reply) + ' card=' + (r5.card && r5.card.price));

    // --- 6) Budget too low: 500 takar moddhe panjabi ---
    const r6 = await ai.agentReply(db, mkConv(), '500 takar moddhe valo panjabi konta?', { isTest: true });
    const cards6 = r6.cards || (r6.card ? [r6.card] : []);
    console.log('  [500-budget reply]', JSON.stringify(r6.reply), '| source:', r6.source);
    check('500-budget: no over-budget card shown as "within budget"', !cards6.some(c => Number(c.price) > 500 && /Ei option-gulo dekhun/.test(String(r6.reply || '')) && r6.source === 'product-suggest'), JSON.stringify(r6.reply));
    check('500-budget: honest answer (brain or cheapest), never empty options', /500 takar moddhe panjabi nei|sobcheye kom daam/.test(String(r6.reply || '')), String(r6.reply || ''));

    // --- 7) Order protection: incomplete address must NOT confirm ---
    const r7 = await ai.agentReply(db, mkConv(), 'Red Panjabi order korte chai, size L. Delivery address Dhaka.', { isTest: true });
    check('order: incomplete address "Dhaka" does NOT confirm', !r7.confirmOrder && /ঠিকানা/.test(String(r7.reply || '')), JSON.stringify(r7.reply));

    // --- Provider actually used ---
    if (MODE === 'gemini') check('Gemini mock was actually called', geminiHits > 0 && groqHits === 0, `gemini=${geminiHits} groq=${groqHits}`);
    if (MODE === 'groq') check('Groq mock was actually called (Gemini absent)', groqHits > 0 && geminiHits === 0, `gemini=${geminiHits} groq=${groqHits}`);
    if (MODE === 'none') check('no LLM called without a key', geminiHits === 0 && groqHits === 0, `gemini=${geminiHits} groq=${groqHits}`);
  } catch (e) {
    fail++;
    console.log('FAIL: test crashed:', e && e.stack || e);
  } finally {
    try { if (db) db.close(); } catch (_) {}
    // Restore the original DB file.
    try { if (hadDb) fs.copyFileSync(BACKUP, DB_FILE); else if (fs.existsSync(DB_FILE)) fs.unlinkSync(DB_FILE); } catch (_) {}
    try { fs.unlinkSync(BACKUP); } catch (_) {}
    mock.close();
  }
  console.log(`\n[${MODE}] ${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})();
