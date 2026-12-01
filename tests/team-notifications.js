// Team / "Needs attention" test (1 Dec 2026, 11:15 AM live screenshot).
// Run: IB_TEST_MODE=1 node tests/team-notifications.js
// Part A (in-process): the real defer path creates the "panjabee lagto ar ki"
// handover (Siam) with context_json; the real handoverNotification() creates
// the angry-customer handover (Mizanur) with context_json.
// Part B (live server on port 3102, same DB): GET /api/notifications must
// return both handovers with channel + context (old rows without
// context_json get it synthesised from the conversation messages).
// Part C (render): the SHIPPED row renderer (public/notif-row.js, the exact
// function drawNtList calls) renders both rows — assert name, full last
// message, handover context, channel + status chips, working Open chat +
// Done buttons.
// Part D (layout): the shipped CSS must wrap the row so the text column is
// full-width at 390px (the live bug: ~100px strip, one word per line).
// No live deploy, no Facebook/Messenger calls. No headless browser is
// available in this VM, so the 390px check is structural (CSS rules +
// width budget computed from the shipped values) — the visual check on a
// real phone is still Siam's verdict.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};

(async () => {
  process.env.IB_TEST_MODE = '1';
  delete process.env.GEMINI_API_KEY; delete process.env.GEMINI_API_BASE;
  delete process.env.GROQ_API_KEY; delete process.env.GROQ_API_BASE;

  const DB_FILE = path.join(ROOT, 'data', 'inboxbondhu.db');
  const BACKUP = '/tmp/ib-team-notif-db-backup.db';
  let hadDb = false;
  try { if (fs.existsSync(DB_FILE)) { fs.copyFileSync(DB_FILE, BACKUP); hadDb = true; } } catch (_) {}
  try { fs.unlinkSync(DB_FILE); } catch (_) {}
  let db = null, child = null, childOut = '';
  try {
    const { initDb } = require('../db');
    db = initDb();
    const ai = require('../ai');
    const mkConv = (custId, channel) => {
      const r = db.prepare(`INSERT INTO conversations (customer_id,channel,status,unread,last_message,is_test) VALUES (?,'Messenger','AI',0,'',1)`).run(custId);
      return db.prepare('SELECT * FROM conversations WHERE id=?').get(Number(r.lastInsertRowid));
    };
    const recordCustomer = (conv, text) => db.prepare(`INSERT INTO messages (conversation_id,sender,type,text) VALUES (?,'customer','text',?)`).run(conv.id, text);
    const recordAgent = (conv, out) => {
      if (out.reply) db.prepare(`INSERT INTO messages (conversation_id,sender,type,text) VALUES (?,'agent','text',?)`).run(conv.id, out.reply);
      if (out.followUp) db.prepare(`INSERT INTO messages (conversation_id,sender,type,text) VALUES (?,'agent','text',?)`).run(conv.id, out.followUp);
    };

    // --- Part A1: the live failing thread, replayed (brain off) ---
    const c1 = mkConv(1, 'Messenger');
    for (const msg of ['hello', 'ki obostha kemon achen?', 'panjabee lagto ar ki']) {
      recordCustomer(c1, msg);
      const out = await ai.agentReply(db, c1, msg, { isTest: true });
      recordAgent(c1, out);
      if (msg === 'panjabee lagto ar ki') {
        check('A1: "panjabee lagto ar ki" defers to Team (brain off)', out.source === 'clarify-defer', 'source=' + out.source);
      }
    }
    const h1 = db.prepare(`SELECT * FROM notifications WHERE kind='handover' AND quote=? ORDER BY id DESC`).get('panjabee lagto ar ki');
    check('A1: handover row created for the panjabee message', !!h1, h1 ? '' : 'no row');
    let ctx1 = null;
    try { ctx1 = h1 && h1.context_json ? JSON.parse(h1.context_json) : null; } catch (_) {}
    check('A1: handover carries context_json', !!ctx1 && Array.isArray(ctx1.customer_messages), h1 ? String(h1.context_json || '') : '');
    check('A1: context has all 3 customer messages', !!ctx1 && ctx1.customer_messages.length === 3 && ctx1.customer_messages[2] === 'panjabee lagto ar ki', JSON.stringify(ctx1 && ctx1.customer_messages));
    check('A1: context has the AI reply it already gave', !!ctx1 && /Alhamdulillah/.test(ctx1.ai_reply || ''), ctx1 ? ctx1.ai_reply : '');
    check('A1: context has a need label', !!ctx1 && typeof ctx1.need === 'string' && ctx1.need.length > 0, ctx1 ? ctx1.need : '');
    check('A1: handover is unread (Needs attention)', h1 && Number(h1.read) === 0);

    // --- Part A2: angry-customer handover via the real function ---
    const cust2 = { id: 2, name: 'Mizanur Rahman' };
    const c2 = mkConv(2, 'Messenger');
    recordCustomer(c2, 'Apnara ki manush naki robot? Baje service!');
    db.prepare(`INSERT INTO messages (conversation_id,sender,type,text) VALUES (?,'agent','text',?)`).run(c2.id, 'Dukkhito, apnar kotha-ta bujhte perechi — bisoy-ta team-ke janacchi.');
    ai.handoverNotification(db, c2, cust2, 'Mizanur Rahman', 'Apnara ki manush naki robot? Baje service!',
      'রাগী কাস্টমার — রাত ২টায় পার্সেল না পেয়ে রেগে গেছেন',
      'Reply calmly, do not argue — hand to the team', { need: 'Complaint' });
    const h2 = db.prepare(`SELECT * FROM notifications WHERE kind='handover' AND quote=? ORDER BY id DESC`).get('Apnara ki manush naki robot? Baje service!');
    check('A2: angry-customer handover row created', !!h2);
    let ctx2 = null;
    try { ctx2 = h2 && h2.context_json ? JSON.parse(h2.context_json) : null; } catch (_) {}
    check('A2: context has the angry message + AI reply + need=Complaint', !!ctx2 && ctx2.customer_messages.includes('Apnara ki manush naki robot? Baje service!') && /Dukkhito/.test(ctx2.ai_reply || '') && ctx2.need === 'Complaint', h2 ? String(h2.context_json || '') : '');

    // --- Part B: live server, same DB ---
    db.close(); db = null;
    child = spawn('node', ['server.js'], {
      cwd: ROOT,
      env: { ...process.env, IB_TEST_MODE: '1', FACEBOOK_APP_SECRET: 'testsecret', PORT: '3102' },
      stdio: 'pipe',
    });
    child.stdout.on('data', d => { childOut += d; });
    child.stderr.on('data', d => { childOut += d; });
    const BASE = 'http://127.0.0.1:3102';
    let up = false;
    for (let i = 0; i < 30 && !up; i++) {
      try { const r = await fetch(BASE + '/api/config'); if (r.ok) up = true; } catch (_) {}
      if (!up) await sleep(500);
    }
    check('B: test server is up', up, childOut.slice(-500));
    if (!up) throw new Error('server did not start:\n' + childOut.slice(-2000));
    const login0 = await (await fetch(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@inboxbondhu.local', password: 'demo1234' }) })).json();
    const authed = (path, opts = {}) => fetch(BASE + path, { ...opts, headers: { ...(opts.headers || {}), 'Content-Type': 'application/json', 'x-demo-token': login0.token } });
    const notes = await (await authed('/api/notifications')).json();
    const apiH1 = notes.find(n => n.quote === 'panjabee lagto ar ki');
    const apiH2 = notes.find(n => n.quote === 'Apnara ki manush naki robot? Baje service!' && Number(n.read) === 0);
    check('B: API returns the panjabee handover', !!apiH1);
    check('B: API returns channel=Messenger on the handover', !!apiH1 && apiH1.channel === 'Messenger', apiH1 ? 'channel=' + apiH1.channel : '');
    check('B: API returns context_json on the handover', !!apiH1 && !!apiH1.context_json && JSON.parse(apiH1.context_json).customer_messages.length === 3, apiH1 ? String(apiH1.context_json || '') : '');
    check('B: API returns the angry-customer handover', !!apiH2);
    // Old seeded handover (read=1, Done tab, no context_json at seed time)
    // must ALSO get context synthesised from its conversation.
    const seeded = notes.find(n => n.kind === 'handover' && n.customer_name === 'Mizanur Rahman' && Number(n.read) === 1);
    check('B: old seeded handover also gets context via the API', !!seeded && !!seeded.context_json && JSON.parse(seeded.context_json).customer_messages.length >= 1, seeded ? String(seeded.context_json || '') : '');
    // Done button path: POST /read marks it done.
    if (apiH2) {
      const rr = await authed('/api/notifications/' + apiH2.id + '/read', { method: 'POST', body: '{}' });
      check('B: Done button API (POST /read) works', rr.ok, 'status=' + rr.status);
      const after = await (await authed('/api/notifications')).json();
      const done = after.find(n => n.id === apiH2.id);
      check('B: handover is read after Done', !!done && Number(done.read) === 1);
    }

    // --- Part C: render the shipped row template for both handovers ---
    const { notifRowHtml } = require('../public/notif-row.js');
    const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const helpers = { esc, brandName: 'AI Inbox Flow', fmtRelative: () => '2h ago', waitedStr: () => '2h dhore opekkha korche', selected: new Set() };
    for (const [label, row] of [['panjabee', apiH1], ['angry', apiH2]]) {
      if (!row) { check('C: row present for ' + label, false); continue; }
      const html = notifRowHtml(row, helpers);
      check(`C: ${label} row shows the customer name`, html.includes(esc(row.customer_name)));
      check(`C: ${label} row shows the FULL last message`, html.includes(esc(row.quote)));
      const ctx = JSON.parse(row.context_json);
      check(`C: ${label} row shows handover context (customer messages)`, ctx.customer_messages.every(m => html.includes(esc(m))), html.slice(0, 400));
      check(`C: ${label} row shows handover context (AI reply)`, !ctx.ai_reply || html.includes(esc(ctx.ai_reply)));
      check(`C: ${label} row shows the need chip`, html.includes(esc(ctx.need)));
      check(`C: ${label} row shows the channel chip`, html.includes('Messenger'));
      check(`C: ${label} row shows the Needs attention status chip`, html.includes('Needs attention'));
      check(`C: ${label} row has a working Open chat button`, html.includes(`data-nt-open="${row.conversation_id}"`));
      check(`C: ${label} row has a working Done button`, html.includes(`data-nt-done="${row.id}"`));
      check(`C: ${label} row is full-width (class notif-row, no fixed narrow width)`, /class="notif-row unread"/.test(html) && !/width:\s*\d+px/.test(html));
    }
    // Done-state row (seeded Mizanur, read=1): Done badge, no Done button.
    if (seeded) {
      const doneHtml = notifRowHtml(seeded, helpers);
      check('C: Done row shows the Done badge', doneHtml.includes('>Done</span>'));
      check('C: Done row has no Done button', !doneHtml.includes('data-nt-done='));
    }

    // --- Part D: CSS layout — the 390px squeeze fix ---
    const css = fs.readFileSync(path.join(ROOT, 'public', 'styles.css'), 'utf8');
    const appJs = fs.readFileSync(path.join(ROOT, 'public', 'app.js'), 'utf8');
    const notifRowRule = (css.match(/\.notif-row\{[^}]*\}/) || [''])[0];
    check('D: .notif-row wraps (flex-wrap:wrap)', /flex-wrap:\s*wrap/.test(notifRowRule), notifRowRule);
    const mainRule = (css.match(/\.notif-main\{[^}]*\}/) || [''])[0];
    check('D: .notif-main has a min flex-basis so it cannot collapse', css.includes('.notif-main{flex:1 1 220px;min-width:0}'), mainRule);
    const phoneBlock = css.split('@media (max-width:760px)')[1] || '';
    check('D: phone media query drops actions to their own line', /\.notif-actions\{[^}]*flex:\s*1\s+1\s+100%/.test(phoneBlock));
    check('D: phone media query gives .notif-main its own full-width line', /\.notif-main\{[^}]*flex:\s*1\s+1\s+100%/.test(phoneBlock));
    check('D: long quotes wrap instead of overflowing', /\.notif-main p\{[^}]*overflow-wrap:\s*break-word/.test(css));
    check('D: shipped view uses the tested renderer', appJs.includes('notifRowHtml(n, {'));
    // Width budget at 390px, from the shipped values: view padding 14px
    // (760px query), card padding 0 (inline, app.js), row padding 14px.
    const viewPad = Number((phoneBlock.match(/\.view\{padding:(\d+)px/) || [])[1] || 0);
    const rowPad = Number((notifRowRule.match(/padding:(\d+)px/) || [])[1] || 0);
    const cardPad = /<div class="card" style="padding:0">/.test(appJs) ? 0 : 18;
    const textWidth = 390 - 2 * viewPad - 2 * cardPad - 2 * rowPad;
    check('D: 390px phone text column is full-width (>= 200px)', textWidth >= 200, `390 - 2*${viewPad} - 2*${cardPad} - 2*${rowPad} = ${textWidth}px`);
  } catch (e) {
    fail++;
    console.log('FAIL: test crashed', e && e.stack || e);
  } finally {
    try { if (child) child.kill('SIGTERM'); } catch (_) {}
    try { if (db) db.close(); } catch (_) {}
    await sleep(300);
    try { if (hadDb) fs.copyFileSync(BACKUP, DB_FILE); else fs.unlinkSync(DB_FILE); } catch (_) {}
    console.log(`\nteam-notifications: ${pass} PASS, ${fail} FAIL`);
    process.exit(fail ? 1 : 0);
  }
})();
