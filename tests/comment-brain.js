// Comment-reply brain test (1 Dec 2026 — Siam: Facebook comments AI ON
// thakle brain nijei comment-er uttor debe, catalog theke asol daam diye).
// Run: IB_TEST_MODE=1 node tests/comment-brain.js [gemini|groq|none]
//   gemini — only GEMINI_API_KEY + mock Gemini base (mock answers).
//   groq   — only GROQ_API_KEY + mock Groq base (Gemini absent).
//   none   — no key (brain down: rule fallback still answers from the
//            catalog — kokhono banano daam noy).
// The mock below SIMULATES a competent brain: it reads the CATALOG + the
// POST the comment is on out of the system prompt it receives, then
// answers like a real LLM would. Its matching lives ONLY in this test
// file — production code has no product lists.
// Uses a FRESH DB + the 7 real StyleNest catalog products. No live deploy,
// no Facebook (commentReply is called in-process; the Graph post itself
// is handleFeedChange-er unchanged code).
const fs = require('fs');
const http = require('http');
const path = require('path');

const MODE = process.argv[2] || 'gemini';
if (!['gemini', 'groq', 'none'].includes(MODE)) {
  console.log('usage: node tests/comment-brain.js [gemini|groq|none]');
  process.exit(2);
}

let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};

let geminiHits = 0, groqHits = 0;
let lastSystemPrompt = '';
function parseCatalog(sysText) {
  const out = [];
  for (const line of String(sysText || '').split('\n')) {
    const m = line.match(/^- (\S+) \| ([^|]+) \| ৳(\d+)/);
    if (m) out.push({ code: m[1].trim(), name: m[2].trim().replace(/\s*\([^)]*\)\s*$/, ''), price: Number(m[3]) });
  }
  return out;
}
function commentReplyFor(sysText, userText) {
  const catalog = parseCatalog(sysText);
  const postM = String(sysText || '').match(/POST THE COMMENT IS ON:\n([\s\S]*?)\n\nReply ONLY/);
  const postText = postM ? postM[1] : '';
  const comment = String(userText || '').replace(/^Comment by [^:]+:\s*/, '').trim();
  const base = { reply: '', product_codes: [], card_code: null, needs_team: false };
  const postProd = catalog.find(p => postText && postText.includes(p.name));
  // Catalog-e nei emon product.
  if (/saree|sharee|shari/i.test(comment)) {
    return { ...base, reply: 'Dukkhito, Saree amader catalog-e nei — amader Panjabi ar T-Shirt ache. Inbox-e message korun, details janiye dicchi.' };
  }
  // "Ei product-tar daam koto?" — post theke kon product seta chine nao.
  if (/daam|dam|price|koto|দাম|টাকা/i.test(comment) && postProd) {
    return { ...base, reply: `${postProd.name}-er daam ৳${postProd.price}। Order korte chaile inbox-e message korun.`, product_codes: [postProd.code], card_code: postProd.code };
  }
  // Color + type: lal panjabi.
  if (/lal/i.test(comment)) {
    const reds = catalog.filter(p => /\bred\b/i.test(p.name));
    if (reds.length) return { ...base, reply: `${reds[0].name} ache — daam ৳${reds[0].price}। Inbox-e message korun.`, product_codes: reds.map(p => p.code), card_code: reds[0].code };
  }
  // Type mention + price: sei type-er prothom product-er daam.
  const types = [...new Set(catalog.map(p => String(p.name).trim().split(/\s+/).pop().toLowerCase()))];
  const hitType = types.find(t => new RegExp('\\b' + t.replace('-', '\\-?') + '\\b', 'i').test(comment));
  if (hitType && /daam|dam|price|koto|ache|আছে|দাম/i.test(comment)) {
    const first = catalog.find(p => String(p.name).trim().split(/\s+/).pop().toLowerCase() === hitType);
    if (first) return { ...base, reply: `${first.name} ache — daam ৳${first.price}। Inbox-e message korun.`, product_codes: [first.code], card_code: first.code };
  }
  return { ...base, reply: 'Dhonnobad! Inbox-e message korun, details janiye dicchi.' };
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
      return send(200, { candidates: [{ content: { parts: [{ text: JSON.stringify(commentReplyFor(sys, userText)) }] } }] });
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
      return send(200, { choices: [{ message: { content: JSON.stringify(commentReplyFor(sys, userText)) } }] });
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
  const BACKUP = '/tmp/ib-comment-brain-db-backup.db';
  let hadDb = false;
  try { if (fs.existsSync(DB_FILE)) { fs.copyFileSync(DB_FILE, BACKUP); hadDb = true; } } catch (_) {}
  try { fs.unlinkSync(DB_FILE); } catch (_) {}
  let db;
  try {
    const { initDb } = require('../db');
    db = initDb();
    const ins = db.prepare(`INSERT INTO products (name,name_bn,price,size,stock,photo,category,description,video_link,delivery_days,code,source)
      VALUES (?,?,?,?,?,?,?,?,?,?,?, 'catalog')`);
    [
      ['Red Handloom Embroidered Cotton Panjabi', 'লাল পাঞ্জাবি', 1873, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '15R270360056'],
      ['White Printed Cotton T-Shirt', 'সাদা টি-শার্ট', 655, 'M, L, XL', 10, '', 'T-Shirt', '', '', '2-3 din', '03Z261201021'],
      ['Light Olive Taaga Man Panjabi', 'হালকা জলপাই পাঞ্জাবি', 1459, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '21072600002'],
      ['Beige Printed Cotton Panjabi', 'বেইজ পাঞ্জাবি', 1332, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '15R260360474'],
      ['Dark Brown Embroidered Cotton Slim Fit Panjabi', 'গাঢ় বাদামি পাঞ্জাবি', 2250, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '15R260360402'],
      ['White Printed Cotton Slim Fit Panjabi', 'সাদা পাঞ্জাবি', 1477, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '15R250360395'],
      ['Multicolour Printed Cotton Panjabi', 'বহুরঙা পাঞ্জাবি', 1909, 'M, L, XL', 10, '', 'Panjabi', '', '', '2-3 din', '23102600006'],
    ].forEach(r => ins.run(...r));

    const ai = require('../ai');
    const RED_POST = 'Red Handloom Embroidered Cotton Panjabi\nPremium handloom — daam ৳1873';

    // --- 1. "Ei panjabi-tar daam koto?" on the Red Handloom post ---
    const r1 = await ai.commentReply(db, { commenterName: 'Karim', text: 'এই পাঞ্জাবিটার দাম কত?', postText: RED_POST, pageName: 'StyleNest' });
    check('comment: "এই পাঞ্জাবিটার দাম কত?" -> real price ৳1873', /1873/.test(String(r1.reply || '')), r1.reply);
    check('comment: price answer names the post product (Red Handloom)', /Red Handloom/.test(String(r1.reply || '')), r1.reply);
    check('comment: price answer is NOT the old generic line', !/^Dhonnobad .*Inbox-e message korun, details janiye dicchi/.test(String(r1.reply || '')), r1.reply);
    if (MODE !== 'none') {
      check('comment: price answer comes from the brain', r1.source === 'ai-brain-comment', 'source=' + r1.source);
      check('comment: brain linked the post product (card code)', r1.product && r1.product.code === '15R270360056', 'product=' + (r1.product && r1.product.code));
    } else {
      check('comment (none): rule fallback still answers with the real price', r1.source === 'comment-rule' && /1873/.test(String(r1.reply || '')), 'source=' + r1.source);
    }

    // --- 2. Color question ---
    const r2 = await ai.commentReply(db, { commenterName: 'Nusrat', text: 'lal panjabi ache?', postText: '', pageName: 'StyleNest' });
    check('comment: "lal panjabi ache?" -> Red Handloom ৳1873', /Red Handloom/.test(String(r2.reply || '')) && /1873/.test(String(r2.reply || '')), r2.reply);

    // --- 3. Not in catalog: honest "nei", never a demo price ---
    const r3 = await ai.commentReply(db, { commenterName: 'Tania', text: 'saree ache?', postText: '', pageName: 'StyleNest' });
    check('comment: "saree ache?" -> honest "nei", never demo price ৳2850', /nei/i.test(String(r3.reply || '')) && !/2850/.test(String(r3.reply || '')), r3.reply);
    check('comment: "saree ache?" never defers to Team in the reply', !/টিমের কাছে/.test(String(r3.reply || '')), r3.reply);

    // --- 4. Brain actually consulted (gemini/groq modes) ---
    if (MODE !== 'none') {
      check('comment: mock brain was actually called', (MODE === 'gemini' ? geminiHits : groqHits) > 0, 'gemini=' + geminiHits + ' groq=' + groqHits);
      check('comment: system prompt carries the catalog (no demo Saree/Kurti)', /Red Handloom/.test(lastSystemPrompt) && !/Saree|Kurti/.test(lastSystemPrompt), 'promptLen=' + lastSystemPrompt.length);
    } else {
      check('comment (none): no LLM called without a key', geminiHits === 0 && groqHits === 0, `gemini=${geminiHits} groq=${groqHits}`);
    }
  } catch (e) {
    fail++;
    console.log('FAIL: test crashed', e && e.stack || e);
  } finally {
    mock.close();
    try { if (hadDb) fs.copyFileSync(BACKUP, DB_FILE); else fs.unlinkSync(DB_FILE); } catch (_) {}
    console.log(`\ncomment-brain [${MODE}]: ${pass} PASS, ${fail} FAIL`);
    process.exit(fail ? 1 : 0);
  }
})();
