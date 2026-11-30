/* Frontend — vanilla JS, no build step.
   Brand name comes ONLY from GET /api/config (never hardcoded here).
   All times 12-hour AM/PM. All amounts in ৳. */
'use strict';

/* ================= Helpers ================= */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function fmtTime(ts) {
  if (!ts) return '';
  const d = new Date(String(ts).replace(' ', 'T'));
  if (isNaN(d)) return esc(String(ts));
  let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0');
  const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
  return h + ':' + m + ' ' + ap;
}
function fmtDate(ts) {
  if (!ts) return '';
  const d = new Date(String(ts).replace(' ', 'T'));
  if (isNaN(d)) return esc(String(ts));
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + fmtTime(ts);
}
function fmtMoney(n) {
  if (n == null || n === '' || isNaN(Number(n))) return '[bracket]';
  return '৳' + Number(n).toLocaleString('en-US');
}
function daysOpen(createdAt) {
  if (!createdAt) return 0;
  const d = new Date(String(createdAt).replace(' ', 'T'));
  if (isNaN(d)) return 0;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
}
function emptyState(icon, title, text, btnHtml) {
  return '<div class="empty"><div class="empty-icon">' + icon + '</div><h3>' + esc(title) + '</h3>' +
    '<p>' + esc(text) + '</p>' + (btnHtml || '') + '</div>';
}
function asList(data) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    for (const k of ['data', 'items', 'rows', 'results', 'list']) {
      if (Array.isArray(data[k])) return data[k];
    }
    for (const k of ['conversations', 'orders', 'products', 'leads', 'tickets', 'bookings', 'coupons', 'saved_replies', 'savedReplies', 'followups', 'members', 'users', 'rules', 'training', 'customers']) {
      if (Array.isArray(data[k])) return data[k];
    }
  }
  return [];
}
function pick(obj, keys, fallback) {
  if (!obj) return fallback;
  for (const k of keys) if (obj[k] !== undefined && obj[k] !== null) return obj[k];
  return fallback;
}

/* ================= State ================= */
const state = {
  token: localStorage.getItem('ib_token') || '',
  brand: null,           // from /api/config only
  user: null,
  view: 'inbox',
  conversations: [],
  convFilter: 'all',
  convSearch: '',
  activeConvId: null,
  activeConv: null,
  activeCustomer: null,
  activeMessages: [],
  products: [],
  savedReplies: [],
  settings: {},
  orders: [],
  orderStatus: 'all',
  typingTimer: null,
};

const ORDER_STATUSES = ['Pending', 'On Hold', 'Approved', 'Processing', 'Ready to Ship', 'In Transit', 'Delivered'];
const CHANNEL_ICONS = { Messenger: '💬', Instagram: '📸', WhatsApp: '🟢', Website: '🌐' };
const VIEW_TITLES = {
  inbox: 'Inbox', team: 'Team', assistant: 'Assistant', leads: 'Lead',
  orders: 'Orders', followups: 'Follow-ups', bookings: 'Bookings',
  aiagent: 'AI Agent', savereply: 'Save Reply', products: 'Products',
  coupons: 'Coupons', tickets: 'Tickets', settings: 'Settings',
};

/* ================= Toast & modal ================= */
let toastTimer = null;
function toast(msg, kind) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast' + (kind ? ' ' + kind : '');
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3500);
}
function openModal(title, html) {
  $('#modalTitle').textContent = title;
  $('#modalBody').innerHTML = html;
  $('#modalBackdrop').hidden = false;
}
function closeModal() { $('#modalBackdrop').hidden = true; }
$('#modalClose').addEventListener('click', closeModal);
$('#modalBackdrop').addEventListener('click', (e) => { if (e.target === $('#modalBackdrop')) closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

/* ================= API ================= */
function apiHeaders() {
  const h = { 'Content-Type': 'application/json' };
  if (state.token) h['x-demo-token'] = state.token;
  return h;
}
async function api(path, opts) {
  const o = opts || {};
  let res;
  try {
    res = await fetch(path, {
      method: o.method || 'GET',
      headers: apiHeaders(),
      body: o.body ? JSON.stringify(o.body) : undefined,
    });
  } catch (e) {
    setApiPill(false);
    if (!o.quiet) toast('Backend-er sathe connect kora jacche na — server cholche kina check korun.');
    return null;
  }
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  if (!res.ok) {
    const msg = (data && (data.error || data.message)) || ('Request fail hoyeche (' + res.status + ')');
    if (!o.quiet) toast(msg, 'err');
    return null;
  }
  setApiPill(true);
  return data;
}
function setApiPill(ok) {
  const p = $('#apiPill');
  if (!p) return;
  p.classList.toggle('ok', !!ok);
  p.classList.toggle('bad', !ok);
  p.textContent = ok ? '● API OK' : '● API offline';
}

/* ================= Brand / config ================= */
async function loadConfig() {
  const data = await api('/api/config', { quiet: true });
  if (data) {
    state.brand = data;
    const name = data.brandName || data.name || '';
    const tag = data.tagline || '';
    if (name) {
      document.title = name + (tag ? ' — ' + tag : '');
      const lb = $('#loginBrand'); if (lb) lb.textContent = name;
      const bn = $('#brandName'); if (bn) bn.textContent = name;
    }
    if (tag) {
      const lt = $('#loginTagline'); if (lt) lt.textContent = tag;
      const bt = $('#brandTagline'); if (bt) bt.textContent = tag;
    }
  }
  return state.brand;
}

/* ================= Auth ================= */
function showLogin() {
  $('#loginScreen').hidden = false;
  $('#appShell').hidden = true;
}
function showApp() {
  $('#loginScreen').hidden = true;
  $('#appShell').hidden = false;
  switchView(state.view || 'inbox');
}
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('#loginEmail').value.trim();
  const password = $('#loginPassword').value;
  const err = $('#loginError');
  err.hidden = true;
  const btn = $('#loginBtn');
  btn.disabled = true; btn.textContent = 'Login hocche…';
  const data = await api('/api/login', { method: 'POST', body: { email, password }, quiet: true });
  btn.disabled = false; btn.textContent = 'Login korun';
  if (!data || (!data.token && !data.ok && !data.user)) {
    err.textContent = (data && (data.error || data.message)) ||
      'Login kora gelo na — backend cholche kina check korun, email/password thik ache kina dekhun.';
    err.hidden = false;
    setApiPill(false);
    return;
  }
  state.token = data.token || data.session || '';
  if (state.token) localStorage.setItem('ib_token', state.token);
  state.user = data.user || { name: 'Admin', role: 'Owner', email };
  const me = $('#meName'); if (me && state.user.name) me.textContent = state.user.name;
  const mr = $('#meRole'); if (mr && state.user.role) mr.textContent = state.user.role;
  toast('Welcome! Login hoyeche.', 'ok');
  showApp();
});
$('#logoutBtn').addEventListener('click', () => {
  state.token = '';
  localStorage.removeItem('ib_token');
  state.user = null;
  state.activeConvId = null;
  showLogin();
  toast('Logout hoyeche.');
});

/* ================= Nav ================= */
const VIEW_RENDERERS = {
  inbox: renderInbox, team: renderTeam, assistant: renderAssistant, leads: renderLeads,
  orders: renderOrders, followups: renderFollowups, bookings: renderBookings,
  aiagent: renderAiAgent, savereply: renderSaveReply, products: renderProducts,
  coupons: renderCoupons, tickets: renderTickets, settings: renderSettings,
};
function switchView(view) {
  state.view = view;
  $$('#mainNav .nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  $('#viewTitle').textContent = VIEW_TITLES[view] || view;
  $('#sidebar').classList.remove('open');
  const bd = $('.sidebar-backdrop'); if (bd) bd.remove();
  const fn = VIEW_RENDERERS[view];
  if (fn) fn();
}
$$('#mainNav .nav-item').forEach(b => b.addEventListener('click', () => switchView(b.dataset.view)));
$('#hamburger').addEventListener('click', () => {
  const sb = $('#sidebar');
  const open = sb.classList.toggle('open');
  if (open) {
    const bd = document.createElement('div');
    bd.className = 'sidebar-backdrop';
    bd.addEventListener('click', () => { sb.classList.remove('open'); bd.remove(); });
    document.body.appendChild(bd);
  } else {
    const bd = $('.sidebar-backdrop'); if (bd) bd.remove();
  }
});

/* ================= Broadcast ================= */
$('#broadcastBtn').addEventListener('click', () => {
  openModal('📣 Broadcast — 12-ghontar free delivery offer', `
    <p class="muted">Goto 24 ghontay jara message koreche, sobaike ekshathe ei offer pathano hobe. Jara reply dibe, agent nijei bojhe offer-ta kar jonno, kotokkhon-er jonno.</p>
    <form id="broadcastForm">
      <label>Offer message</label>
      <textarea id="bcOffer" required>12 ghontar jonno FREE delivery! Aaj order korlei delivery charge ekdom free. Offer sesh hobe 12 ghonta por.</textarea>
      <label>Offer kotokkhon cholbe (ghonta)</label>
      <input type="number" id="bcHours" value="12" min="1" max="24">
      <div class="btn-row"><button class="btn" type="submit">Sobaike pathan</button>
      <button class="btn btn-outline" type="button" id="bcCancel">Cancel</button></div>
    </form>`);
  $('#bcCancel').addEventListener('click', closeModal);
  $('#broadcastForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = await api('/api/broadcasts', { method: 'POST', body: {
      offer: $('#bcOffer').value.trim(), hours: Number($('#bcHours').value) || 12, audience: 'last-24h',
    }});
    if (data === null) return;
    closeModal();
    toast('Broadcast pathano hoyeche' + (data.sent_count != null ? ' — ' + data.sent_count + ' jon-ke.' : '.'), 'ok');
  });
});

/* ================= Shared loaders ================= */
async function loadProducts() {
  if (state.products.length) return state.products;
  const data = await api('/api/products', { quiet: true });
  state.products = asList(data);
  return state.products;
}
async function loadSavedReplies() {
  if (state.savedReplies.length) return state.savedReplies;
  const data = await api('/api/saved-replies', { quiet: true });
  state.savedReplies = asList(data);
  return state.savedReplies;
}
function statusBadge(status) {
  const s = String(status || '');
  const map = {
    'AI': 'badge-purple', 'Human': 'badge-blue', 'Paused': 'badge-grey',
    'Pending': 'badge-amber', 'On Hold': 'badge-grey', 'Approved': 'badge-blue',
    'Processing': 'badge-blue', 'Ready to Ship': 'badge-purple',
    'In Transit': 'badge-amber', 'Delivered': 'badge-green',
    'open': 'badge-red', 'closed': 'badge-green', 'booked': 'badge-blue',
    'new': 'badge-blue', 'contacted': 'badge-amber', 'lost': 'badge-red', 'won': 'badge-green',
  };
  return '<span class="badge ' + (map[s] || 'badge-grey') + '">' + esc(s) + '</span>';
}
function productById(id) { return state.products.find(p => Number(p.id) === Number(id)); }

/* ================= Boot ================= */
(async function boot() {
  await loadConfig();
  if (state.token) {
    // Token thakle API check kore session thik ache kina dekhi
    const me = await api('/api/me', { quiet: true });
    if (me !== null) {
      state.user = me.user || me || { name: 'Admin', role: 'Owner' };
      if (state.user.name) $('#meName').textContent = state.user.name;
      if (state.user.role) $('#meRole').textContent = state.user.role;
      showApp();
      return;
    }
    state.token = '';
    localStorage.removeItem('ib_token');
  }
  showLogin();
})();

/* ================= INBOX ================= */
async function renderInbox() {
  const view = $('#view');
  view.innerHTML = `
    <div class="inbox-layout">
      <div class="chat-list">
        <div class="chat-list-head">
          <input type="text" id="convSearch" placeholder="🔍 Naam / phone / order / word…" value="${esc(state.convSearch)}">
          <div class="pill-tabs" id="convFilters">
            <button class="filter-chip ${state.convFilter === 'all' ? 'active' : ''}" data-f="all">Sob</button>
            <button class="filter-chip ${state.convFilter === 'unread' ? 'active' : ''}" data-f="unread">Unread</button>
            <button class="filter-chip ${state.convFilter === 'AI' ? 'active' : ''}" data-f="AI">AI</button>
            <button class="filter-chip ${state.convFilter === 'Human' ? 'active' : ''}" data-f="Human">Human</button>
            <button class="filter-chip ${state.convFilter === 'Messenger' ? 'active' : ''}" data-f="Messenger">Messenger</button>
            <button class="filter-chip ${state.convFilter === 'Instagram' ? 'active' : ''}" data-f="Instagram">Instagram</button>
            <button class="filter-chip ${state.convFilter === 'WhatsApp' ? 'active' : ''}" data-f="WhatsApp">WhatsApp</button>
            <button class="filter-chip ${state.convFilter === 'Website' ? 'active' : ''}" data-f="Website">Website</button>
          </div>
        </div>
        <div id="chatListItems"></div>
      </div>
      <div class="chat-panel" id="chatPanel">
        <div class="empty"><div class="empty-icon">💬</div><h3>Chat khulun</h3><p>Baam dik theke ekta chat beche nin — ekhane kothopokothon dekhabe.</p></div>
      </div>
      <aside class="history-panel" id="historyPanel">
        <h3>👤 Customer history</h3>
        <p class="muted small">Chat khulle ekhane oi customer-er order, return record, courier record ar team note dekhabe.</p>
      </aside>
    </div>`;
  $('#convSearch').addEventListener('input', (e) => { state.convSearch = e.target.value; renderChatList(); });
  $$('#convFilters .filter-chip').forEach(c => c.addEventListener('click', () => {
    state.convFilter = c.dataset.f;
    $$('#convFilters .filter-chip').forEach(x => x.classList.toggle('active', x === c));
    renderChatList();
  }));
  await loadConversations();
  renderChatList();
  if (state.activeConvId) openChat(state.activeConvId);
}

async function loadConversations() {
  const data = await api('/api/conversations', { quiet: true });
  state.conversations = asList(data);
  const totalUnread = state.conversations.reduce((a, c) => a + (Number(c.unread) || 0), 0);
  const nav = $('#navUnread');
  if (nav) { nav.hidden = totalUnread === 0; nav.textContent = totalUnread > 99 ? '99+' : String(totalUnread); }
  return state.conversations;
}

function convCustomer(c) {
  return c.customer || c.customer_name ? (c.customer || { name: c.customer_name, phone: c.phone }) : null;
}
function convName(c) {
  const cust = convCustomer(c);
  return pick(c, ['customer_name', 'name']) || (cust && cust.name) || '[bracket — naam nei]';
}
function filteredConvs() {
  const q = state.convSearch.trim().toLowerCase();
  return state.conversations.filter(c => {
    if (state.convFilter === 'unread' && !(Number(c.unread) > 0)) return false;
    if (state.convFilter === 'AI' && c.status !== 'AI') return false;
    if (state.convFilter === 'Human' && c.status !== 'Human') return false;
    if (['Messenger', 'Instagram', 'WhatsApp', 'Website'].includes(state.convFilter) && c.channel !== state.convFilter) return false;
    if (q) {
      const hay = [convName(c), pick(c, ['phone', 'customer_phone'], ''), pick(c, ['last_message'], ''), String(c.id)].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
function renderChatList() {
  const box = $('#chatListItems');
  if (!box) return;
  const list = filteredConvs();
  if (!list.length) {
    box.innerHTML = emptyState('📭', 'Kono chat pelam na', state.conversations.length ? 'Search/filter bodle abar dekhun.' : 'Ekhono kono chat ashe ni. Customer message korlei ekhane dekhabe.');
    return;
  }
  box.innerHTML = list.map(c => `
    <div class="chat-item ${Number(c.id) === Number(state.activeConvId) ? 'active' : ''}" data-id="${c.id}">
      <span class="avatar">${esc(convName(c).charAt(0) || '?')}</span>
      <div class="chat-item-main">
        <div class="chat-item-top"><strong>${esc(convName(c))}</strong><span class="chat-time">${fmtTime(c.updated_at || c.last_message_at)}</span></div>
        <p class="chat-last">${esc(c.last_message || '')}</p>
        <div class="chat-meta">
          <span class="channel-icon" title="${esc(c.channel || '')}">${CHANNEL_ICONS[c.channel] || '💬'} ${esc(c.channel || '')}</span>
          ${statusBadge(c.status || 'AI')}
          ${Number(c.unread) > 0 ? '<span class="unread-badge">' + Number(c.unread) + '</span>' : ''}
        </div>
      </div>
    </div>`).join('');
  $$('.chat-item', box).forEach(el => el.addEventListener('click', () => openChat(Number(el.dataset.id))));
}

async function openChat(id) {
  state.activeConvId = id;
  const conv = state.conversations.find(c => Number(c.id) === Number(id));
  state.activeConv = conv || { id };
  renderChatList();
  const panel = $('#chatPanel');
  panel.innerHTML = '<div class="empty"><div class="empty-icon">⏳</div><p>Chat khulche…</p></div>';
  const data = await api('/api/conversations/' + id, { quiet: true });
  const msgs = asList(data && (data.messages || data));
  const detail = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  const customer = detail.customer || convCustomer(conv) || {};
  state.activeCustomer = customer;
  state.activeConv = Object.assign({}, conv, detail.conversation || detail, { id });
  state.activeMessages = msgs;
  renderChatPanel(msgs);
  renderHistoryPanel(customer, id);
  // unread clear
  if (conv && Number(conv.unread) > 0) {
    conv.unread = 0;
    api('/api/conversations/' + id + '/read', { method: 'POST', quiet: true });
    renderChatList();
  }
}

function renderChatPanel(msgs) {
  const c = state.activeConv;
  const cust = state.activeCustomer || {};
  const panel = $('#chatPanel');
  const aiOff = cust.ai_off === 1 || cust.ai_off === true;
  panel.innerHTML = `
    <div class="chat-head">
      <span class="avatar">${esc(convName(c).charAt(0) || '?')}</span>
      <div class="chat-head-main">
        <strong>${esc(convName(c))}</strong><br>
        <span class="small muted">${CHANNEL_ICONS[c.channel] || '💬'} ${esc(c.channel || '')} ${cust.phone ? '• ' + esc(cust.phone) : ''} • ${statusBadge(c.status || 'AI')}</span>
      </div>
      <div class="chat-head-actions">
        <button class="icon-btn" id="remindBtn" title="Reminder din">⏰ Reminder</button>
        <button class="icon-btn" id="dotBtn" title='"." likhe AI-ke chup koran / abar chalu korun'>• Dot takeover</button>
        <label class="toggle-row" style="border:none;padding:0" title="Ei customer-er jonno AI on/off">
          <span class="small">AI ${aiOff ? 'off' : 'on'}</span>
          <span class="toggle"><input type="checkbox" id="custAiToggle" ${aiOff ? '' : 'checked'}><span class="slider"></span></span>
        </label>
      </div>
    </div>
    <div class="chat-body" id="chatBody"></div>
    <div class="reply-box">
      <div class="slash-list" id="slashList" hidden></div>
      <div class="suggested" id="suggestedBox" hidden></div>
      <textarea id="replyInput" placeholder="Reply likhun… Save Reply-r jonno / likhun"></textarea>
      <div class="reply-actions">
        <button class="btn" id="sendBtn">Send ➤</button>
        <button class="btn btn-outline" id="agentReplyBtn">🤖 Agent reply</button>
        <button class="btn btn-outline" id="simulateBtn">💬 Customer message (simulate)</button>
        <button class="icon-btn" id="attachBtn" title="Photo attach">📎</button>
        <span class="small muted">“.” likhle AI chup thake, arekta “.”-te abar agent.</span>
      </div>
    </div>`;
  const body = $('#chatBody');
  if (!msgs.length) {
    body.innerHTML = emptyState('💬', 'Ekhono kono message nei', 'Customer message korlei ekhane dekhabe. Niche theke reply pathate parben.');
  } else {
    body.innerHTML = msgs.map(renderMessage).join('');
  }
  body.scrollTop = body.scrollHeight;

  $('#custAiToggle').addEventListener('change', async (e) => {
    const on = e.target.checked;
    const custId = cust.id || c.customer_id;
    if (!custId) { toast('Customer id paoa jay ni.', 'err'); return; }
    const r = await api('/api/customers/' + custId, { method: 'PATCH', body: { ai_off: on ? 0 : 1 } });
    if (r === null) { e.target.checked = !on; return; }
    state.activeCustomer.ai_off = on ? 0 : 1;
    toast(on ? 'AI ei customer-er jonno chalu holo.' : 'AI sudhu ei customer-er jonno off holo — baki sobar jonno cholbe.', 'ok');
    renderChatPanel(state.activeMessages || []);
  });
  $('#remindBtn').addEventListener('click', () => {
    openModal('⏰ Chat reminder', `
      <form id="remindForm">
        <label>Kokhon mone korate hobe?</label>
        <input type="datetime-local" id="remindAt" required>
        <label>Note (optional)</label>
        <input type="text" id="remindNote" placeholder="jemon: Delivery-r por follow-up">
        <div class="btn-row"><button class="btn" type="submit">Reminder bosan</button></div>
      </form>`);
    $('#remindForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/conversations/' + c.id + '/reminder', { method: 'POST', body: { at: $('#remindAt').value, note: $('#remindNote').value } });
      if (r === null) return;
      closeModal(); toast('Reminder bosano hoyeche.', 'ok');
    });
  });
  $('#dotBtn').addEventListener('click', () => toggleDotTakeover());
  $('#sendBtn').addEventListener('click', () => sendHumanReply());
  $('#replyInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendHumanReply(); }
  });
  $('#replyInput').addEventListener('input', onReplyInput);
  $('#agentReplyBtn').addEventListener('click', () => triggerAgentReply());
  $('#simulateBtn').addEventListener('click', simulateCustomerMessage);
  loadProducts(); // attach modal-er product card-er jonno age theke load
  $('#attachBtn').addEventListener('click', () => {
    openModal('📎 Photo attach', '<p class="muted">Photo attach korte product-er chobi beche nin, ba pore upload korun.</p>' +
      '<div class="product-grid">' + state.products.map(p => `<div class="product-card-grid" data-pid="${p.id}"><div class="pc-photo">${esc(p.photo || '🛍️')}</div><div class="pc-body"><div class="pc-name">${esc(p.name)}</div><div class="pc-price">${fmtMoney(p.price)}</div></div></div>`).join('') + '</div>');
    $$('#modalBody .product-card-grid').forEach(el => el.addEventListener('click', () => {
      closeModal();
      appendMessage({ sender: 'human', type: 'product-card', text: '', product_id: Number(el.dataset.pid) });
      toast('Product card chat-e deoa hoyeche.', 'ok');
    }));
  });
  loadSavedReplies();
}
function renderMessage(m) {
  const sender = m.sender || m.from || 'customer';
  const type = m.type || 'text';
  const text = m.text || m.message || '';
  const cls = sender === 'customer' ? 'msg-customer' : (sender === 'human' ? 'msg-human' : 'msg-agent');
  const seen = sender !== 'customer' ? '<span class="msg-seen">✓✓ Seen ' + fmtTime(m.created_at) + '</span>' : '';
  if (type === 'product-card') {
    const p = productById(m.product_id) || state.products.find(x => x.name === text) || null;
    if (p) {
      return `<div class="product-card"><div class="pc-photo">${esc(p.photo || '🛍️')}</div><div class="pc-body">
        <div class="pc-name">${esc(p.name)} ${p.name_bn ? '(' + esc(p.name_bn) + ')' : ''}</div>
        <div class="pc-price">${fmtMoney(p.price)}</div>
        <div class="small muted">Size: ${esc(p.size || '[bracket]')} • Stock: ${p.stock != null ? p.stock : '[bracket]'}</div>
        <div class="btn-row"><button class="btn btn-sm" onclick="window.__ibWant(${p.id})">Eti nite chai</button>
        <button class="btn btn-outline btn-sm" onclick="window.__ibDetails(${p.id})">Bistarito</button></div></div></div>`;
    }
  }
  if (type === 'bill') {
    return `<div class="bill-block"><h4>🧾 Bill</h4>${text}</div>`;
  }
  const tag = type !== 'text' ? '<span class="msg-type-tag">' + esc(type === 'voice' ? '🎤 Voice note' : type === 'photo' ? '🖼️ Photo' : type) + '</span>' : '';
  return `<div class="msg ${cls}" data-sender="${esc(sender)}" data-type="${esc(type)}" data-text="${esc(text)}" data-at="${esc(m.created_at || '')}">${tag}${esc(text)}<span class="msg-time">${fmtTime(m.created_at)} ${seen}</span></div>`;
}
function appendMessage(m) {
  const body = $('#chatBody');
  if (!body) return;
  state.activeMessages.push(m);
  const empty = $('.empty', body);
  if (empty) body.innerHTML = '';
  body.insertAdjacentHTML('beforeend', renderMessage(m));
  body.scrollTop = body.scrollHeight;
}
function showTyping() {
  const body = $('#chatBody');
  if (!body || $('#typingInd')) return;
  body.insertAdjacentHTML('beforeend', '<div class="typing" id="typingInd"><span></span><span></span><span></span></div>');
  body.scrollTop = body.scrollHeight;
}
function hideTyping() { const t = $('#typingInd'); if (t) t.remove(); }

async function sendHumanReply() {
  const input = $('#replyInput');
  const text = input.value.trim();
  if (!text) return;
  if (text === '.') { input.value = ''; toggleDotTakeover(); return; }
  const id = state.activeConvId;
  const r = await api('/api/conversations/' + id + '/messages', { method: 'POST', body: { sender: 'human', type: 'text', text } });
  if (r === null) return;
  appendMessage({ sender: 'human', type: 'text', text, created_at: new Date().toISOString() });
  input.value = '';
  $('#slashList').hidden = true; $('#suggestedBox').hidden = true;
}
async function toggleDotTakeover() {
  const c = state.activeConv;
  if (!c) return;
  const toHuman = c.status !== 'Human';
  const r = await api('/api/conversations/' + c.id, { method: 'PATCH', body: { status: toHuman ? 'Human' : 'AI' } });
  if (r === null) return;
  c.status = toHuman ? 'Human' : 'AI';
  state.activeConv.status = c.status;
  toast(toHuman ? '"." — AI chup thakbe, apni nije uttor dicchen.' : '"." — chat abar agent-er hate gelo.', 'ok');
  openChat(c.id);
}
async function triggerAgentReply(lastText) {
  const id = state.activeConvId;
  if (!id) return;
  showTyping();
  const data = await api('/api/conversations/' + id + '/agent-reply', { method: 'POST', body: lastText ? { text: lastText } : {}, quiet: true });
  hideTyping();
  if (data === null) { toast('Agent reply ante parlam na — backend check korun.', 'err'); return; }
  const reply = pick(data, ['reply', 'text', 'message'], '');
  if (data.blocked) { toast(data.blocked); return; }
  if (!reply) { toast('Agent eibar kono reply dilo na (practice mode / AI off / human takeover hote pare).'); return; }
  appendMessage({ sender: 'agent', type: 'text', text: reply, created_at: new Date().toISOString() });
  if (data.source) toast('Agent reply: ' + data.source + (data.cost === 0 ? ' • khoroch ৳0' : ''), 'ok');
}
function simulateCustomerMessage() {
  openModal('💬 Customer message (simulate)', `
    <p class="muted">Test korar jonno customer hisebe ekta message likhun — tarpor agent seen → typing → reply dibe.</p>
    <form id="simForm">
      <label>Customer message</label>
      <input type="text" id="simText" required placeholder="jemon: Daam koto?">
      <div class="btn-row"><button class="btn" type="submit">Pathan + Agent reply</button></div>
    </form>`);
  $('#simForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = $('#simText').value.trim();
    closeModal();
    const id = state.activeConvId;
    const r = await api('/api/conversations/' + id + '/messages', { method: 'POST', body: { sender: 'customer', type: 'text', text }, quiet: true });
    if (r === null) { toast('Customer message pathano gelo na.', 'err'); return; }
    appendMessage({ sender: 'customer', type: 'text', text, created_at: new Date().toISOString() });
    // seen → typing → reply (manusher moto)
    await new Promise(res => setTimeout(res, 600));
    await triggerAgentReply(text);
  });
}
async function onReplyInput(e) {
  const v = e.target.value;
  const list = $('#slashList');
  const sug = $('#suggestedBox');
  if (!v.startsWith('/')) { list.hidden = true; sug.hidden = true; return; }
  const q = v.slice(1).toLowerCase();
  const replies = await loadSavedReplies();
  const matches = replies.filter(r => (r.trigger_text || '').toLowerCase().includes(q) || (r.reply_text || '').toLowerCase().includes(q));
  if (!matches.length) { list.hidden = true; sug.hidden = true; return; }
  list.hidden = false;
  list.innerHTML = matches.slice(0, 8).map(r => `<div class="slash-item" data-id="${r.id}"><strong>/${esc((r.trigger_text || '').split('|')[0])}</strong><small>${esc(r.reply_text || '')}</small></div>`).join('');
  $$('.slash-item', list).forEach(el => el.addEventListener('click', () => {
    const r = replies.find(x => Number(x.id) === Number(el.dataset.id));
    if (!r) return;
    $('#replyInput').value = r.reply_text || '';
    list.hidden = true;
    sug.hidden = false;
    sug.innerHTML = '<strong>Suggested reply:</strong><br>' + esc(r.reply_text || '') + '<br><button class="btn btn-sm" id="useSug">Use kore pathan</button>';
    $('#useSug').addEventListener('click', () => sendHumanReply());
  }));
  const top = matches[0];
  sug.hidden = false;
  sug.innerHTML = '<strong>Suggested reply:</strong> ' + esc(top.reply_text || '');
}

/* ---- Customer history (right panel) ---- */
async function renderHistoryPanel(customer, convId) {
  const panel = $('#historyPanel');
  if (!panel) return;
  const cust = customer || {};
  const custId = cust.id || (state.activeConv && state.activeConv.customer_id);
  let detail = {};
  if (custId) {
    const d = await api('/api/customers/' + custId, { quiet: true });
    if (d && typeof d === 'object') detail = d.customer || d;
  }
  const c = Object.assign({}, cust, detail);
  const orders = asList(detail.orders) || [];
  let orderHtml = '';
  if (orders.length) {
    orderHtml = '<ul>' + orders.map(o => `<li><strong>${esc(o.order_number || '')}</strong> — ${esc(o.status || '')} • ${fmtMoney(o.total)}</li>`).join('') + '</ul>';
  } else if (custId) {
    const all = await api('/api/orders?customer_id=' + custId, { quiet: true });
    const mine = asList(all).filter(o => Number(o.customer_id) === Number(custId));
    orderHtml = mine.length ? '<ul>' + mine.map(o => `<li><strong>${esc(o.order_number || '')}</strong> — ${esc(o.status || '')} • ${fmtMoney(o.total)}</li>`).join('') + '</ul>' : '<p class="muted small">Ekhono kono order nei.</p>';
  } else orderHtml = '<p class="muted small">Ekhono kono order nei.</p>';
  const hiddenNote = c.hidden_note || c.hiddenNote || '';
  const note = c.note || '';
  const returnRisk = /return|ferot/i.test(hiddenNote + ' ' + note);
  panel.innerHTML = `
    <h3>👤 ${esc(c.name || convName(state.activeConv))}</h3>
    <p class="small muted">${c.phone ? esc(c.phone) + ' • ' : ''}${esc(c.channel || '')}${c.first_seen ? ' • Prothom: ' + fmtDate(c.first_seen) : ''}</p>
    ${returnRisk ? '<div class="risk-box">⚠️ <strong>Return risk:</strong> ager parcel ferot-er record ache — pathanor age phone record check korun.</div>' : ''}
    <h4>Order</h4>${orderHtml}
    <h4>Return / courier record</h4>
    <p class="small">${esc(detail.return_record || detail.courier_record || '') || 'Ager order-er record upore dekhun; courier record order detail-e ache.'}</p>
    <h4>Team note</h4>
    <p class="small">${esc(note) || 'Kono note nei.'}</p>
    ${hiddenNote ? '<h4>Hidden team note (customer dekhbe na)</h4><div class="note-box">' + esc(hiddenNote) + '</div>' : ''}
    <h4>Follow-up / booking</h4>
    <p class="small muted">Follow-up ar booking Follow-ups / Bookings page-e dekhun.</p>
    <div class="btn-row"><button class="btn btn-outline btn-sm" id="editNoteBtn">Note bodlan</button></div>`;
  $('#editNoteBtn').addEventListener('click', () => {
    openModal('📝 Team note', `
      <form id="noteForm">
        <label>Team note (customer dekhbe na)</label>
        <textarea id="noteText">${esc(c.note || '')}</textarea>
        <label>Hidden note</label>
        <textarea id="hiddenNoteText">${esc(hiddenNote)}</textarea>
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`);
    $('#noteForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/customers/' + custId, { method: 'PATCH', body: { note: $('#noteText').value, hidden_note: $('#hiddenNoteText').value } });
      if (r === null) return;
      closeModal(); toast('Note save hoyeche.', 'ok');
      renderHistoryPanel(Object.assign({}, c, { note: $('#noteText').value, hidden_note: $('#hiddenNoteText').value }), convId);
    });
  });
}

/* Product card buttons inside chat (global, chat thekeo kaj kore) */
window.__ibWant = function (pid) {
  const p = productById(pid);
  if (!p) return;
  appendMessage({ sender: 'customer', type: 'text', text: 'Eti nite chai — ' + p.name, created_at: new Date().toISOString() });
  setTimeout(() => triggerAgentReply('Eti nite chai — ' + p.name), 500);
};
window.__ibDetails = function (pid) { openProductPage(pid); };

/* ================= TEAM ================= */
async function renderTeam() {
  const view = $('#view');
  view.innerHTML = `
    <div class="toolbar"><button class="btn" id="addMemberBtn">+ Member jog korun</button></div>
    <div class="card"><h3>👥 Team member</h3><div id="teamList"><p class="muted">Load hocche…</p></div></div>
    <div class="card"><h3>📝 Team note</h3><p class="muted small">Prottek customer-er team note Inbox-er dan diker history panel-e thake — customer kokhono dekhte pay na.</p></div>`;
  $('#addMemberBtn').addEventListener('click', () => {
    openModal('👥 Notun member', `
      <form id="memberForm">
        <label>Naam</label><input id="mName" required>
        <label>Email</label><input id="mEmail" type="email" required>
        <label>Role</label><select id="mRole"><option value="moderator">Moderator</option><option value="owner">Owner</option><option value="support">Support</option></select>
        <label>Password (demo)</label><input id="mPass" type="password" value="demo1234" required>
        <div class="btn-row"><button class="btn" type="submit">Add korun</button></div>
      </form>`);
    $('#memberForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/team', { method: 'POST', body: { name: $('#mName').value.trim(), email: $('#mEmail').value.trim(), role: $('#mRole').value, password: $('#mPass').value } });
      if (r === null) return;
      closeModal(); toast('Member jog hoyeche.', 'ok'); renderTeam();
    });
  });
  const data = await api('/api/team', { quiet: true });
  const members = asList(data);
  const box = $('#teamList');
  if (!box) return;
  if (!members.length) { box.innerHTML = emptyState('👥', 'Kono member nei', 'Uporer button diye prothom member jog korun.'); return; }
  box.innerHTML = members.map(m => `
    <div class="list-row">
      <span class="avatar">${esc((m.name || '?').charAt(0))}</span>
      <div class="list-row-main"><strong>${esc(m.name || '[bracket]')}</strong> ${statusBadge(m.role || 'moderator')}
        <p>${esc(m.email || '')}</p>
        <p class="small muted">Assignment: ${esc(m.assignment || 'Inbox — sob chat')} • Notification: ${m.notify === 0 ? 'off' : 'on'}</p>
      </div>
      <button class="btn btn-outline btn-sm" data-assign="${m.id}">Assign korun</button>
    </div>`).join('');
  $$('[data-assign]', box).forEach(b => b.addEventListener('click', () => {
    const m = members.find(x => Number(x.id) === Number(b.dataset.assign));
    openModal('📌 Assign — ' + (m && m.name), `
      <form id="assignForm">
        <label>Kake assign korben?</label>
        <select id="assignTarget"><option value="inbox">Inbox — sob chat</option><option value="orders">Orders</option><option value="tickets">Tickets</option><option value="leads">Leads</option></select>
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`);
    $('#assignForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/team/' + m.id, { method: 'PATCH', body: { assignment: $('#assignTarget').value } });
      if (r === null) return;
      closeModal(); toast('Assign hoyeche.', 'ok'); renderTeam();
    });
  }));
}

/* ================= ASSISTANT ================= */
async function renderAssistant() {
  const view = $('#view');
  await loadConversations();
  view.innerHTML = `
    <div class="banner banner-purple">🤖 Assistant nije theke kichu pathay na — apni pore, bodle, nije pathaben. Summary, proshno-r uttor ar draft — sob ekhane.</div>
    <div class="card">
      <h3>💬 Chat beche nin</h3>
      <select id="asstConv">${state.conversations.map(c => `<option value="${c.id}">${esc(convName(c))} — ${esc(c.channel || '')}</option>`).join('')}</select>
      <div class="btn-row"><button class="btn" id="summaryBtn">📋 Ek click-e summary</button></div>
      <div id="summaryOut" style="margin-top:12px"></div>
    </div>
    <div class="card">
      <h3>❓ Chat niye proshno korun</h3>
      <p class="muted small">jemon: "daam ki bola hoyechilo?" — assistant chat ghente uttor dibe.</p>
      <form id="askForm"><input id="askQ" placeholder="Proshno likhun…" required>
      <div class="btn-row"><button class="btn" type="submit">Jigges korun</button></div></form>
      <div id="askOut" style="margin-top:12px"></div>
    </div>
    <div class="card">
      <h3>✍️ Porer reply-r draft</h3>
      <p class="muted small">Assistant porer reply likhe dibe — apni edit kore pathaben, se nije pathabe na.</p>
      <div class="btn-row"><button class="btn" id="draftBtn">Draft banan</button></div>
      <div id="draftOut" style="margin-top:12px"></div>
    </div>`;
  const convId = () => $('#asstConv').value;
  $('#summaryBtn').addEventListener('click', async () => {
    const out = $('#summaryOut');
    out.innerHTML = '<p class="muted">Summary banano hocche…</p>';
    const data = await api('/api/ai/assistant/summary?conversation=' + encodeURIComponent(convId()));
    if (data === null) { out.innerHTML = ''; return; }
    const s = data.summary || data;
    out.innerHTML = `<div class="note-box"><strong>Summary — ${esc(pick(s, ['customer', 'customer_name'], ''))}</strong><br>
      ${esc(pick(s, ['summary', 'text'], typeof s === 'string' ? s : ''))}<br>
      <span class="small muted">Mot message: ${pick(s, ['totalMessages', 'total_messages'], '[bracket]')} • Bisoy: ${esc((s.topics || []).join(', '))} • Sesh: ${esc(pick(s, ['lastMessage', 'last_message'], ''))}</span></div>`;
  });
  $('#askForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = $('#askOut');
    out.innerHTML = '<p class="muted">Khujche…</p>';
    const data = await api('/api/ai/assistant/ask', { method: 'POST', body: { conversation: convId(), question: $('#askQ').value.trim() } });
    if (data === null) { out.innerHTML = ''; return; }
    out.innerHTML = '<div class="note-box"><strong>Uttor:</strong><br>' + esc(pick(data, ['answer', 'reply', 'text'], '')) + '</div>';
  });
  $('#draftBtn').addEventListener('click', async () => {
    const out = $('#draftOut');
    out.innerHTML = '<p class="muted">Draft likhche…</p>';
    const data = await api('/api/ai/assistant/draft', { method: 'POST', body: { conversation: convId() } });
    if (data === null) { out.innerHTML = ''; return; }
    const draft = pick(data, ['draft', 'reply', 'text'], '');
    out.innerHTML = `<label>Draft (edit kore pathan)</label>
      <textarea id="draftText">${esc(draft)}</textarea>
      <div class="btn-row"><button class="btn" id="sendDraftBtn">Inbox-e giye pathan</button>
      <span class="small muted">Draft ekhane theke auto pathano hoy na.</span></div>`;
    $('#sendDraftBtn').addEventListener('click', () => {
      const draftText = $('#draftText').value;
      state.activeConvId = Number(convId());
      state.pendingReply = draftText;
      switchView('inbox');
      setTimeout(() => { openChat(state.activeConvId); }, 50);
      setTimeout(() => {
        const ri = $('#replyInput');
        if (ri && state.pendingReply) { ri.value = state.pendingReply; state.pendingReply = ''; ri.focus(); }
      }, 400);
      toast('Inbox khuleche — draft-ta reply box-e bosano hoyeche, edit kore pathan.');
    });
  });
}

/* ================= LEADS ================= */
async function renderLeads() {
  const view = $('#view');
  view.innerHTML = `
    <div class="toolbar"><button class="btn" id="addLeadBtn">+ Lead jog korun</button></div>
    <div class="card"><h3>🎯 Lead</h3><div id="leadList"><p class="muted">Load hocche…</p></div></div>`;
  $('#addLeadBtn').addEventListener('click', () => {
    openModal('🎯 Notun lead', `
      <form id="leadForm">
        <label>Customer-er naam</label><input id="lName" required>
        <label>Phone</label><input id="lPhone" placeholder="01XXXXXXXXX" required>
        <label>Ki chay?</label><input id="lWant" required placeholder="jemon: Jacket kinte chay">
        <label>Follow-up date</label><input id="lDate" type="date">
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`);
    $('#leadForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/leads', { method: 'POST', body: { name: $('#lName').value.trim(), phone: $('#lPhone').value.trim(), want: $('#lWant').value.trim(), followup_date: $('#lDate').value } });
      if (r === null) return;
      closeModal(); toast('Lead jog hoyeche.', 'ok'); renderLeads();
    });
  });
  const data = await api('/api/leads', { quiet: true });
  const leads = asList(data);
  const box = $('#leadList');
  if (!box) return;
  if (!leads.length) { box.innerHTML = emptyState('🎯', 'Kono lead nei', 'Daam shune chup hoye gele sei customer-i lead hoye joma thake.'); return; }
  box.innerHTML = leads.map(l => {
    const cust = l.customer || {};
    const name = l.customer_name || cust.name || l.name || '[bracket]';
    return `<div class="list-row">
      <div class="list-row-main"><strong>${esc(name)}</strong> ${statusBadge(l.status || 'new')}
        <p>${esc(l.want || '')}</p>
        <p class="small muted">📞 ${esc(l.phone || cust.phone || '[bracket]')} • Follow-up: ${l.followup_date ? fmtDate(l.followup_date) : '[bracket]'}${l.lost_reason ? ' • Harano-r karon: ' + esc(l.lost_reason) : ''}</p>
      </div>
      <div class="btn-row" style="margin-top:0">
        <button class="btn btn-success btn-sm" data-followup="${l.id}">✅ Follow-up record</button>
        <button class="btn btn-outline btn-sm" data-lost="${l.id}">Lost-sale reason</button>
      </div>
    </div>`;
  }).join('');
  $$('[data-followup]', box).forEach(b => b.addEventListener('click', async () => {
    const r = await api('/api/leads/' + b.dataset.followup, { method: 'PATCH', body: { status: 'contacted' } });
    if (r === null) return;
    toast('Follow-up record hoyeche.', 'ok'); renderLeads();
  }));
  $$('[data-lost]', box).forEach(b => b.addEventListener('click', () => {
    openModal('Lost-sale reason', `
      <form id="lostForm">
        <label>Keno bikri holo na?</label>
        <select id="lostReason"><option>Daam beshi mone hoyeche</option><option>Size mileni</option><option>Onno jayga theke niyeche</option><option>Reply dite deri hoyeche</option><option>Onno karon</option></select>
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`);
    $('#lostForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/leads/' + b.dataset.lost, { method: 'PATCH', body: { status: 'lost', lost_reason: $('#lostReason').value } });
      if (r === null) return;
      closeModal(); toast('Lost-sale reason save hoyeche.', 'ok'); renderLeads();
    });
  }));
}

/* ================= ORDERS ================= */
async function renderOrders() {
  const view = $('#view');
  view.innerHTML = `
    <div class="toolbar">
      <select id="orderStatusFilter" style="max-width:220px">
        <option value="all">Sob status</option>
        ${ORDER_STATUSES.map(s => `<option value="${esc(s)}" ${state.orderStatus === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
      </select>
      <button class="btn" id="addOrderBtn">+ Order toiri korun</button>
    </div>
    <div class="card"><div class="table-wrap"><div id="orderList"><p class="muted">Load hocche…</p></div></div></div>`;
  $('#orderStatusFilter').addEventListener('change', (e) => { state.orderStatus = e.target.value; renderOrderList(); });
  $('#addOrderBtn').addEventListener('click', () => openOrderForm());
  await loadProducts();
  await loadOrders();
  renderOrderList();
}
async function loadOrders() {
  const data = await api('/api/orders', { quiet: true });
  state.orders = asList(data);
  return state.orders;
}
function renderOrderList() {
  const box = $('#orderList');
  if (!box) return;
  const list = state.orders.filter(o => state.orderStatus === 'all' || o.status === state.orderStatus);
  if (!list.length) { box.innerHTML = emptyState('📦', 'Kono order nei', state.orders.length ? 'Onno status filter diye dekhun.' : 'Ekhono kono order ashe ni.'); return; }
  box.innerHTML = `<table><thead><tr><th>Order</th><th>Customer</th><th>Product</th><th>Total</th><th>Status</th><th>Date</th><th></th></tr></thead><tbody>` +
    list.map(o => {
      const p = productById(o.product_id);
      return `<tr>
        <td><strong>${esc(o.order_number || ('#' + o.id))}</strong></td>
        <td>${esc(o.customer_name || '')}<br><span class="small muted">${esc(o.phone || '')}</span></td>
        <td>${p ? esc(p.name) : '[bracket]'} × ${o.quantity || 1}</td>
        <td class="money">${fmtMoney(o.total)}</td>
        <td>${statusBadge(o.status)}</td>
        <td class="small">${fmtDate(o.created_at)}</td>
        <td><button class="btn btn-outline btn-sm" data-order="${o.id}">Details</button></td>
      </tr>`;
    }).join('') + '</tbody></table>';
  $$('[data-order]', box).forEach(b => b.addEventListener('click', () => openOrderDetail(Number(b.dataset.order))));
}
function billHtml(o) {
  const p = productById(o.product_id);
  const subtotal = (p ? p.price : 0) * (o.quantity || 1);
  const discount = Number(o.discount) || 0;
  const delivery = Number(o.delivery_charge) || 0;
  return `
    <div class="bill-row"><span>${esc(p ? p.name : '[bracket]')} × ${o.quantity || 1}</span><span>${fmtMoney(subtotal)}</span></div>
    ${o.coupon_code ? `<div class="bill-row"><span>Coupon (${esc(o.coupon_code)})</span><span>− ${fmtMoney(discount)}</span></div>` : ''}
    <div class="bill-row"><span>Delivery charge</span><span>${delivery ? fmtMoney(delivery) : 'Free'}</span></div>
    <div class="bill-total"><span>Mot</span><span>${fmtMoney(o.total != null ? o.total : subtotal - discount + delivery)}</span></div>`;
}
function openOrderDetail(id) {
  const o = state.orders.find(x => Number(x.id) === Number(id));
  if (!o) return;
  const p = productById(o.product_id);
  openModal('📦 Order ' + (o.order_number || ('#' + o.id)), `
    <dl class="kv">
      <dt>Customer</dt><dd><strong>${esc(o.customer_name || '[bracket]')}</strong></dd>
      <dt>Phone</dt><dd>${esc(o.phone || '[bracket]')}</dd>
      <dt>Thikana</dt><dd>${esc(o.address || '[bracket]')}</dd>
      <dt>Status</dt><dd>${statusBadge(o.status)}</dd>
      <dt>Courier</dt><dd>${esc(o.courier || '[bracket]')}</dd>
      <dt>Tracking</dt><dd>${o.tracking_link ? '<a href="' + esc(o.tracking_link) + '" target="_blank" rel="noopener">Tracking link khulun ↗</a>' : '[bracket]'}</dd>
      <dt>Chat</dt><dd>${o.customer_id ? '<button class="btn btn-outline btn-sm" id="odChat">Chat khulun</button>' : '[bracket]'}</dd>
      ${o.note ? '<dt>Note</dt><dd>' + esc(o.note) + '</dd>' : ''}
    </dl>
    <div class="bill-block" style="max-width:100%;margin-top:14px"><h4>🧾 Bill</h4>${billHtml(o)}</div>
    <div class="btn-row">
      <button class="btn btn-outline" id="odEdit">✏️ Edit korun</button>
      <button class="btn" id="odDispatch">🚚 One-click courier dispatch</button>
      <button class="btn btn-outline" id="odReview">⭐ Review request</button>
    </div>
    <p class="small muted" style="margin-top:10px">Approve kora order agent nije bodlate pare na — onurodh likhe team-ke janate hoy.</p>`);
  const chatBtn = $('#odChat');
  if (chatBtn) chatBtn.addEventListener('click', async () => {
    closeModal();
    await loadConversations();
    const conv = state.conversations.find(c => Number(c.customer_id) === Number(o.customer_id));
    if (conv) { switchView('inbox'); openChat(conv.id); }
    else toast('Ei customer-er chat khuje pelam na.', 'err');
  });
  $('#odEdit').addEventListener('click', () => openOrderForm(o));
  $('#odDispatch').addEventListener('click', async () => {
    const missing = [];
    if (!o.address) missing.push('thikana');
    if (!o.phone) missing.push('phone number');
    if (!o.product_id) missing.push('product');
    if (missing.length) { toast('Dispatch kora jabe na — missing: ' + missing.join(', ') + '.', 'err'); return; }
    const data = await api('/api/orders/' + o.id + '/dispatch', { method: 'POST', body: {} });
    if (data === null) return;
    if (data.error || data.missing) { toast('Validation: ' + (data.error || (data.missing || []).join(', ')), 'err'); return; }
    toast('Courier-e pathano hoyeche — order ekhon In-Transit-e.', 'ok');
    await loadOrders(); closeModal(); renderOrderList();
  });
  $('#odReview').addEventListener('click', async () => {
    const data = await api('/api/orders/' + o.id + '/review-request', { method: 'POST', body: {} });
    if (data === null) return;
    toast('Review request pathano hoyeche — 1-5 star rating + review link.', 'ok');
  });
}
function openOrderForm(existing) {
  const o = existing || {};
  openModal(existing ? '✏️ Order edit — ' + (o.order_number || '') : '➕ Notun order', `
    <form id="orderForm">
      <div class="form-grid">
        <div><label>Customer-er naam</label><input id="ofName" required value="${esc(o.customer_name || '')}"></div>
        <div><label>Phone</label><input id="ofPhone" required value="${esc(o.phone || '')}" placeholder="01XXXXXXXXX"></div>
        <div class="full"><label>Thikana</label><input id="ofAddress" required value="${esc(o.address || '')}"></div>
        <div><label>Product</label><select id="ofProduct">${state.products.map(p => `<option value="${p.id}" ${Number(o.product_id) === Number(p.id) ? 'selected' : ''}>${esc(p.name)} — ${fmtMoney(p.price)}</option>`).join('')}</select></div>
        <div><label>Quantity</label><input id="ofQty" type="number" min="1" value="${o.quantity || 1}"></div>
        <div><label>Status</label><select id="ofStatus">${ORDER_STATUSES.map(s => `<option ${o.status === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
        <div><label>Coupon code (optional)</label><input id="ofCoupon" value="${esc(o.coupon_code || '')}" placeholder="jemon: WELCOME10"></div>
      </div>
      <label>Note</label><input id="ofNote" value="${esc(o.note || '')}">
      <div class="btn-row"><button class="btn" type="submit">${existing ? 'Save korun' : 'Order toiri korun'}</button></div>
    </form>`);
  $('#orderForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {
      customer_name: $('#ofName').value.trim(), phone: $('#ofPhone').value.trim(),
      address: $('#ofAddress').value.trim(), product_id: Number($('#ofProduct').value),
      quantity: Number($('#ofQty').value) || 1, status: $('#ofStatus').value,
      coupon_code: $('#ofCoupon').value.trim(), note: $('#ofNote').value.trim(),
    };
    let data;
    if (existing) data = await api('/api/orders/' + o.id, { method: 'PATCH', body });
    else data = await api('/api/orders', { method: 'POST', body });
    if (data === null) return;
    closeModal();
    toast(existing ? 'Order update hoyeche.' : 'Order toiri hoyeche.', 'ok');
    await loadOrders(); renderOrderList();
  });
}

/* ================= FOLLOW-UPS ================= */
async function renderFollowups() {
  const view = $('#view');
  view.innerHTML = `<div class="card"><h3>🔔 Follow-up engine</h3>
    <p class="muted small">Engine nijei thik kore kake, kokhon, ki bole mone korano valo — bhodro vabe, ekbar-i. Jader do-not-contact, tader kichu jabe na.</p>
    <div id="followupList"><p class="muted">Load hocche…</p></div></div>`;
  const data = await api('/api/followups', { quiet: true });
  const items = asList(data);
  const box = $('#followupList');
  if (!box) return;
  if (!items.length) { box.innerHTML = emptyState('🔔', 'Kono follow-up baki nei', 'Daam shune chup hoye gele engine ekhane follow-up sajiye dibe — ekbar-i, bhodro vabe.'); return; }
  box.innerHTML = items.map(f => {
    const name = f.customer_name || (f.lead && f.lead.customer_name) || (f.customer && f.customer.name) || '[bracket]';
    return `<div class="list-row">
      <div class="list-row-main"><strong>${esc(name)}</strong> ${f.sent ? statusBadge('sent') : statusBadge('Pending')}
        <p>${esc(f.message || f.want || '')}</p>
        <p class="small muted">Kokhon: ${f.due_at ? fmtDate(f.due_at) : '[bracket]'}${f.lead_status ? ' • Lead: ' + esc(f.lead_status) : ''}</p>
      </div>
      ${f.sent ? '' : `<button class="btn btn-sm" data-send-fu="${f.id}">📩 Ekbar pathan</button>`}
    </div>`;
  }).join('');
  $$('[data-send-fu]', box).forEach(b => b.addEventListener('click', async () => {
    const r = await api('/api/followups/' + b.dataset.sendFu + '/send', { method: 'POST', body: {} });
    if (r === null) return;
    toast('Follow-up pathano hoyeche (ekbar-i).', 'ok'); renderFollowups();
  }));
}

/* ================= BOOKINGS ================= */
async function renderBookings() {
  const view = $('#view');
  view.innerHTML = `
    <div class="toolbar"><button class="btn" id="addBookingBtn">+ Booking jog korun</button></div>
    <div class="card"><h3>📅 Bookings</h3><div id="bookingList"><p class="muted">Load hocche…</p></div></div>`;
  $('#addBookingBtn').addEventListener('click', () => {
    openModal('📅 Notun booking', `
      <form id="bookingForm">
        <label>Customer-er naam</label><input id="bkName" required>
        <label>Ki booking?</label><input id="bkItem" required placeholder="jemon: Saree booking — live theke">
        <label>Kokhon?</label><input id="bkWhen" required placeholder="jemon: 2026-12-02 08:00 PM">
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`);
    $('#bookingForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/bookings', { method: 'POST', body: { name: $('#bkName').value.trim(), item: $('#bkItem').value.trim(), when_text: $('#bkWhen').value.trim() } });
      if (r === null) return;
      closeModal(); toast('Booking jog hoyeche.', 'ok'); renderBookings();
    });
  });
  const data = await api('/api/bookings', { quiet: true });
  const items = asList(data);
  const box = $('#bookingList');
  if (!box) return;
  if (!items.length) { box.innerHTML = emptyState('📅', 'Kono booking nei', 'Live / chat theke booking ele ekhane dekhabe.'); return; }
  box.innerHTML = items.map(b => {
    const name = b.customer_name || (b.customer && b.customer.name) || b.name || '[bracket]';
    return `<div class="list-row">
      <div class="list-row-main"><strong>${esc(name)}</strong> ${statusBadge(b.status || 'booked')}
        <p>${esc(b.item || '')}</p><p class="small muted">Kokhon: ${esc(b.when_text || '[bracket]')}</p>
      </div>
      <div class="btn-row" style="margin-top:0">
        <button class="btn btn-outline btn-sm" data-bk-order="${b.id}">Order banan</button>
        <button class="btn btn-outline btn-sm" data-bk-fu="${b.id}">Follow-up</button>
      </div>
    </div>`;
  }).join('');
  $$('[data-bk-order]', box).forEach(btn => btn.addEventListener('click', async () => {
    await loadProducts();
    closeModal();
    openOrderForm();
    toast('Booking theke order — customer-er tottho bosiye nin.');
  }));
  $$('[data-bk-fu]', box).forEach(btn => btn.addEventListener('click', () => {
    switchView('followups');
    toast('Follow-up engine khuleche.');
  }));
}

/* ================= AI AGENT ================= */
async function renderAiAgent() {
  const view = $('#view');
  view.innerHTML = `
    <div class="rule-banner">🚫 <strong>No-invention rule (hard rule, kokhono vanga jabe na):</strong> Daam / stock / discount kokhono banano jabe na — daam asbe sudhu apnar nijer product list theke. Ja jana nei, seta "jene janacchi" bole team-ke janate hobe. Nije theke kono char dewa jabe na.</div>
    <div class="card"><h3>⚙️ Agent settings</h3><div id="agentSettings"><p class="muted">Load hocche…</p></div></div>
    <div class="card"><h3>📜 Niyom (nijer bhashay likhun)</h3>
      <p class="muted small">jemon: "Shukrobar amra bondho" — agent niyom-ta lekhe, nijei test kore, apni ha bolle tobei live hoy. Pochondo na hole ek click-e ager obosthay fera jay.</p>
      <div class="btn-row"><button class="btn" id="addRuleBtn">+ Niyom jog korun</button></div>
      <div id="ruleList" style="margin-top:10px"><p class="muted">Load hocche…</p></div></div>
    <div class="card"><h3>👍👎 Thumbs-up / down training</h3>
      <p class="muted small">Vul reply-te thumbs-down + karon bolle AI nije vul-er jayga khuje shudhu oi jayga thik kore. Valo reply-te thumbs-up.</p>
      <div class="btn-row"><button class="btn btn-outline" id="addTrainingBtn">+ Training jog korun</button></div>
      <div id="trainingList" style="margin-top:10px"><p class="muted">Load hocche…</p></div></div>
    <div class="card"><h3>📚 Knowledge</h3>
      <p class="muted small">PDF / link / chobi theke knowledge jog korun — agent sekhan theke shikhe uttor dibe.</p>
      <form id="knowledgeForm"><input id="knText" placeholder="PDF link, website link ba ekta note likhun…" required>
      <div class="btn-row"><button class="btn" type="submit">Knowledge jog korun</button></div></form>
      <div id="knowledgeOut" style="margin-top:10px"></div></div>`;
  // settings
  const sData = await api('/api/settings', { quiet: true });
  const s = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
  state.settings = s;
  const practice = String(s.practice_mode) === '1' || s.practice_mode === true;
  $('#agentSettings').innerHTML = `
    <div class="toggle-row"><span>Practice mode<small>Shurute agent shudhu test message-er uttor dey, asol customer-er na.</small></span>
      <span class="toggle"><input type="checkbox" id="practiceToggle" ${practice ? 'checked' : ''}><span class="slider"></span></span></div>
    <div class="toggle-row"><span>Desktop notification<small>Notun message ele desktop-e janabe.</small></span>
      <span class="toggle"><input type="checkbox" id="notifyToggle" ${String(s.desktop_notify) !== '0' ? 'checked' : ''}><span class="slider"></span></span></div>
    <div class="btn-row"><button class="btn btn-success" id="goLiveBtn">🚀 One-click live</button>
    <span class="small muted">Sob thik mone hole ek click-e live korun — practice mode off hoye jabe.</span></div>`;
  $('#practiceToggle').addEventListener('change', async (e) => {
    const r = await api('/api/settings', { method: 'PATCH', body: { practice_mode: e.target.checked ? '1' : '0' } });
    if (r === null) { e.target.checked = !e.target.checked; return; }
    toast(e.target.checked ? 'Practice mode chalu — asol customer-er kache kichu jabe na.' : 'Practice mode off.', 'ok');
  });
  $('#notifyToggle').addEventListener('change', async (e) => {
    const r = await api('/api/settings', { method: 'PATCH', body: { desktop_notify: e.target.checked ? '1' : '0' } });
    if (r === null) { e.target.checked = !e.target.checked; return; }
    toast('Desktop notification ' + (e.target.checked ? 'chalu.' : 'off.'), 'ok');
  });
  $('#goLiveBtn').addEventListener('click', async () => {
    const r = await api('/api/settings', { method: 'PATCH', body: { practice_mode: '0' } });
    if (r === null) return;
    const t = $('#practiceToggle'); if (t) t.checked = false;
    toast('Agent ekhon LIVE — asol customer-der uttor dibe.', 'ok');
  });
  // rules
  const rData = await api('/api/ai/rules', { quiet: true });
  const rules = asList(rData);
  const rl = $('#ruleList');
  if (rl) {
    if (!rules.length) rl.innerHTML = emptyState('📜', 'Kono niyom nei', 'Nij er bhashay prothom niyom-ta likhun.');
    else rl.innerHTML = rules.map(r => `<div class="list-row"><div class="list-row-main"><strong>${esc(r.rule_text || '')}</strong>
      <p class="small muted">Version ${r.version || 1} • ${r.live ? '🟢 Live' : '⚪ Draft'}${r.test_result ? ' • Test: ' + esc(r.test_result) : ''}</p></div>
      <div class="btn-row" style="margin-top:0">
        <button class="btn btn-outline btn-sm" data-test-rule="${r.id}">Test</button>
        <button class="btn btn-success btn-sm" data-live-rule="${r.id}">Live korun</button>
        <button class="btn btn-outline btn-sm" data-rollback-rule="${r.id}">Rollback</button>
      </div></div>`).join('');
    $$('[data-test-rule]', rl).forEach(b => b.addEventListener('click', async () => {
      const d = await api('/api/ai/rules/' + b.dataset.testRule + '/test', { method: 'POST', body: {} });
      if (d === null) return;
      toast('Test: ' + (d.test_result || d.result || 'pass'), 'ok'); renderAiAgent();
    }));
    $$('[data-live-rule]', rl).forEach(b => b.addEventListener('click', async () => {
      const d = await api('/api/ai/rules/' + b.dataset.liveRule, { method: 'PATCH', body: { live: 1 } });
      if (d === null) return;
      toast('Niyom live hoyeche.', 'ok'); renderAiAgent();
    }));
    $$('[data-rollback-rule]', rl).forEach(b => b.addEventListener('click', async () => {
      const d = await api('/api/ai/rules/' + b.dataset.rollbackRule + '/rollback', { method: 'POST', body: {} });
      if (d === null) return;
      toast('Ager version-e fera hoyeche.', 'ok'); renderAiAgent();
    }));
  }
  $('#addRuleBtn').addEventListener('click', () => {
    openModal('📜 Notun niyom', `
      <form id="ruleForm">
        <label>Nij er bhashay niyom likhun</label>
        <textarea id="ruleText" required placeholder="jemon: Shukrobar amra bondho"></textarea>
        <div class="btn-row"><button class="btn" type="submit">Test kore save korun</button></div>
      </form>`);
    $('#ruleForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/ai/rules', { method: 'POST', body: { rule_text: $('#ruleText').value.trim() } });
      if (r === null) return;
      closeModal(); toast('Niyom save hoyeche — test kore ha bolle live korun.', 'ok'); renderAiAgent();
    });
  });
  // training
  const tData = await api('/api/ai/training', { quiet: true });
  const training = asList(tData);
  const tl = $('#trainingList');
  if (tl) {
    if (!training.length) tl.innerHTML = emptyState('👍', 'Kono training nei', 'Vul reply-te thumbs-down dile ekhane joma hobe.');
    else tl.innerHTML = training.map(t => `<div class="list-row">
      <span style="font-size:22px">${t.feedback === 'up' ? '👍' : '👎'}</span>
      <div class="list-row-main"><strong>Vul reply:</strong> ${esc(t.wrong_reply || '')}
        <p><strong>Karon:</strong> ${esc(t.reason || '[bracket]')}</p>
        <p><strong>Thik uttor:</strong> ${esc(t.correct_reply || '[bracket]')}</p>
        <p class="small muted">${fmtDate(t.created_at)}</p></div></div>`).join('');
  }
  $('#addTrainingBtn').addEventListener('click', () => {
    openModal('👍👎 Training jog korun', `
      <form id="trainingForm">
        <label>Vul reply-ta ki chilo?</label><input id="trWrong" required>
        <label>Karon ki? (mukhe bolle jevabe bolten)</label><input id="trReason" required>
        <label>Thik uttor ki hobe?</label><input id="trCorrect" required>
        <label>Feedback</label><select id="trFb"><option value="down">👎 Thumbs-down (vul)</option><option value="up">👍 Thumbs-up (valo)</option></select>
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`);
    $('#trainingForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/ai/training', { method: 'POST', body: { wrong_reply: $('#trWrong').value.trim(), reason: $('#trReason').value.trim(), correct_reply: $('#trCorrect').value.trim(), feedback: $('#trFb').value } });
      if (r === null) return;
      closeModal(); toast('Training save hoyeche — AI vul-er jayga-ta shikhe nilo.', 'ok'); renderAiAgent();
    });
  });
  $('#knowledgeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await api('/api/ai/knowledge', { method: 'POST', body: { text: $('#knText').value.trim() } });
    if (r === null) return;
    $('#knowledgeOut').innerHTML = '<div class="note-box">Knowledge jog hoyeche. Customer-er kache kichu jabe na confirm chara.</div>';
    $('#knText').value = '';
  });
}

/* ================= SAVE REPLY ================= */
async function renderSaveReply() {
  const view = $('#view');
  view.innerHTML = `
    <div class="card"><h3>📊 Last 14 din-er stats</h3><div id="srStats"><p class="muted">Load hocche…</p></div></div>
    <div class="card"><h3>💾 Save Reply</h3>
      <p class="muted small">Ekbar likhe save korle, tarpor theke auto reply — kono AI na, kono credit na. Reply box-e <strong>/</strong> likhle ei list asbe.</p>
      <div class="toolbar"><button class="btn" id="addSrBtn">+ Save Reply jog korun</button></div>
      <div id="srList"><p class="muted">Load hocche…</p></div></div>
    <div class="card"><h3>⌨️ Slash-command preview</h3>
      <p class="muted small">Reply box-e <code>/</code> likhle nicher moto list asbe, suggested reply soho.</p>
      <div class="slash-list" id="srPreview"></div></div>`;
  const sData = await api('/api/saved-replies/stats', { quiet: true });
  const st = $('#srStats');
  if (st) {
    const total = pick(sData, ['total_uses', 'total', 'uses'], null);
    const rows = asList(sData && sData.per_reply);
    if (sData && (total !== null || rows.length)) {
      st.innerHTML = `<div class="grid grid-3">
        <div class="stat-card"><div class="stat-num">${total != null ? esc(total) : '—'}</div><div class="stat-label">Mot use (14 din)</div></div>
        <div class="stat-card"><div class="stat-num">${rows.length || state.savedReplies.length || '—'}</div><div class="stat-label">Save Reply</div></div>
        <div class="stat-card"><div class="stat-num">৳0</div><div class="stat-label">Khoroch (Save Reply free)</div></div></div>` +
        (rows.length ? '<div style="margin-top:12px">' + rows.map(r => `<div class="list-row"><div class="list-row-main"><strong>${esc(r.trigger_text || r.name || '')}</strong><p class="small muted">${esc(r.reply_text || '')}</p></div><span class="badge badge-purple">${r.use_count || 0} bar</span></div>`).join('') + '</div>' : '');
    } else {
      st.innerHTML = '<p class="muted">Stats ekhono nei — Save Reply use hole ekhane 14 din-er hisab dekhabe.</p>';
    }
  }
  const data = await api('/api/saved-replies', { quiet: true });
  state.savedReplies = asList(data);
  const box = $('#srList');
  const prev = $('#srPreview');
  if (box) {
    if (!state.savedReplies.length) box.innerHTML = emptyState('💾', 'Kono Save Reply nei', 'Prothom-ta banan — jemon delivery charge, COD, size chart.');
    else box.innerHTML = state.savedReplies.map(r => `<div class="list-row">
      <div class="list-row-main"><strong>${esc(r.trigger_text || '')}</strong> ${r.auto_reply ? '<span class="badge badge-green">Auto on</span>' : '<span class="badge badge-grey">Auto off</span>'}
        <p>${esc(r.reply_text || '')}</p>
        <p class="small muted">Kind: ${esc(r.kind || 'text')} • Use: ${r.use_count || 0} bar</p></div>
      <div class="btn-row" style="margin-top:0">
        <button class="btn btn-outline btn-sm" data-sr-auto="${r.id}">${r.auto_reply ? 'Auto off' : 'Auto on'}</button>
        <button class="btn btn-outline btn-sm" data-sr-edit="${r.id}">Edit</button>
        <button class="btn btn-danger btn-sm" data-sr-del="${r.id}">Delete</button>
      </div></div>`).join('');
    $$('[data-sr-auto]', box).forEach(b => b.addEventListener('click', async () => {
      const r = state.savedReplies.find(x => Number(x.id) === Number(b.dataset.srAuto));
      const d = await api('/api/saved-replies/' + b.dataset.srAuto, { method: 'PATCH', body: { auto_reply: r && r.auto_reply ? 0 : 1 } });
      if (d === null) return;
      toast('Answer Automatically ' + (r && r.auto_reply ? 'off.' : 'on.'), 'ok'); renderSaveReply();
    }));
    $$('[data-sr-edit]', box).forEach(b => b.addEventListener('click', () => {
      const r = state.savedReplies.find(x => Number(x.id) === Number(b.dataset.srEdit));
      openSaveReplyForm(r);
    }));
    $$('[data-sr-del]', box).forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Ei Save Reply-ta delete korben?')) return;
      const d = await api('/api/saved-replies/' + b.dataset.srDel, { method: 'DELETE' });
      if (d === null) return;
      toast('Delete hoyeche.', 'ok'); renderSaveReply();
    }));
  }
  if (prev) {
    prev.innerHTML = state.savedReplies.slice(0, 8).map(r => `<div class="slash-item"><strong>/${esc((r.trigger_text || '').split('|')[0])}</strong><small>${esc(r.reply_text || '')}</small></div>`).join('') || '<div class="slash-item">Kono Save Reply nei.</div>';
  }
  $('#addSrBtn').addEventListener('click', () => openSaveReplyForm(null));
}
function openSaveReplyForm(existing) {
  const r = existing || {};
  openModal(existing ? '✏️ Save Reply edit' : '➕ Notun Save Reply', `
    <form id="srForm">
      <label>Trigger word ( | diye alada korun)</label>
      <input id="srTrigger" required value="${esc(r.trigger_text || '')}" placeholder="jemon: delivery charge|delivery koto">
      <label>Reply text</label>
      <textarea id="srReply" required>${esc(r.reply_text || '')}</textarea>
      <label>Kind</label>
      <select id="srKind"><option value="text" ${r.kind === 'text' ? 'selected' : ''}>Text</option><option value="photo" ${r.kind === 'photo' ? 'selected' : ''}>Photo</option><option value="voice" ${r.kind === 'voice' ? 'selected' : ''}>Voice note</option><option value="product" ${r.kind === 'product' ? 'selected' : ''}>Product</option></select>
      <div class="toggle-row"><span>Answer Automatically<small>On thakle exact match-e hubhu uttor jabe, kono AI khoroch chara.</small></span>
        <span class="toggle"><input type="checkbox" id="srAuto" ${r.auto_reply !== 0 ? 'checked' : ''}><span class="slider"></span></span></div>
      <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
    </form>`);
  $('#srForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = { trigger_text: $('#srTrigger').value.trim(), reply_text: $('#srReply').value.trim(), kind: $('#srKind').value, auto_reply: $('#srAuto').checked ? 1 : 0 };
    let d;
    if (existing) d = await api('/api/saved-replies/' + r.id, { method: 'PATCH', body });
    else d = await api('/api/saved-replies', { method: 'POST', body });
    if (d === null) return;
    closeModal(); toast('Save Reply save hoyeche.', 'ok'); renderSaveReply();
  });
}

/* ================= PRODUCTS ================= */
async function renderProducts() {
  const view = $('#view');
  view.innerHTML = `
    <div class="toolbar"><button class="btn" id="addProductBtn">+ Product jog korun</button></div>
    <div class="card"><h3>🔍 Chobi diye product khujun (image match)</h3>
      <p class="muted small">Customer-er pathano chobi / live screenshot diye catalogue theke product khuje ber kora hoy — nishchit na hole kachakachi koyta dekhano hoy.</p>
      <form id="matchForm"><input id="matchText" placeholder="Chobi-r bornona likhun — jemon: laal kurti, haat-e kaj kora" required>
      <div class="btn-row"><button class="btn" type="submit">Match khujun</button></div></form>
      <div id="matchOut" style="margin-top:12px"></div></div>
    <div class="product-grid" id="productGrid"><p class="muted">Load hocche…</p></div>`;
  $('#addProductBtn').addEventListener('click', () => openProductForm(null));
  $('#matchForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = $('#matchOut');
    out.innerHTML = '<p class="muted">Khujche…</p>';
    const data = await api('/api/products/match', { method: 'POST', body: { description: $('#matchText').value.trim() } });
    if (data === null) { out.innerHTML = ''; return; }
    const matched = data.product || data.matched || null;
    const close = asList(data.close_matches || data.matches || data.similar);
    if (matched) {
      out.innerHTML = '<p><strong>✅ Match peyechi:</strong></p>' + productCardHtml(matched, true);
    } else if (close.length) {
      out.innerHTML = '<p><strong>Nishchit na — kachakachi koyta dekhun:</strong></p><div class="product-grid">' + close.map(p => productCardHtml(p, true)).join('') + '</div>';
    } else {
      out.innerHTML = emptyState('🔍', 'Kono match pelam na', 'Onno vabe bornona diye abar khujun, ba customer-ke jigges korun.');
    }
    bindProductCards(out);
  });
  await loadProducts(true);
  renderProductGrid();
}
function productCardHtml(p, withBtn) {
  return `<div class="product-card-grid" data-pid="${p.id}">
    <div class="pc-photo">${esc(p.photo || '🛍️')}</div>
    <div class="pc-body">
      <div class="pc-name">${esc(p.name)} ${p.name_bn ? '(' + esc(p.name_bn) + ')' : ''}</div>
      <div class="pc-price">${fmtMoney(p.price)}</div>
      <div class="small muted">Size: ${esc(p.size || '[bracket]')} • ${p.stock > 0 ? 'Stock: ' + p.stock + ' ta' : '<span class="stock-out">Stock sesh</span>'}</div>
      ${withBtn ? '<div class="btn-row"><button class="btn btn-sm" data-buy="' + p.id + '">Buy Now</button><button class="btn btn-outline btn-sm" data-details="' + p.id + '">Bistarito</button></div>' : ''}
    </div></div>`;
}
function renderProductGrid() {
  const grid = $('#productGrid');
  if (!grid) return;
  if (!state.products.length) { grid.innerHTML = emptyState('🛍️', 'Kono product nei', 'Prothom product-ta jog korun — link, Facebook post ba Excel thekeo jog kora jay.'); return; }
  grid.innerHTML = state.products.map(p => productCardHtml(p, true)).join('');
  bindProductCards(grid);
}
function bindProductCards(root) {
  $$('.product-card-grid', root).forEach(card => card.addEventListener('click', (e) => {
    if (e.target.closest('[data-buy],[data-details]')) return;
    openProductPage(Number(card.dataset.pid));
  }));
  $$('[data-details]', root).forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); openProductPage(Number(b.dataset.details)); }));
  $$('[data-buy]', root).forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); openProductPage(Number(b.dataset.buy), true); }));
}
function openProductForm(existing) {
  const p = existing || {};
  openModal(existing ? '✏️ Product edit' : '➕ Notun product', `
    <form id="productForm">
      <div class="form-grid">
        <div><label>Naam (English)</label><input id="pfName" required value="${esc(p.name || '')}"></div>
        <div><label>Naam (Bangla)</label><input id="pfNameBn" value="${esc(p.name_bn || '')}"></div>
        <div><label>Daam (৳)</label><input id="pfPrice" type="number" min="0" required value="${p.price != null ? p.price : ''}"></div>
        <div><label>Size</label><input id="pfSize" value="${esc(p.size || '')}" placeholder="jemon: M, L, XL"></div>
        <div><label>Stock</label><input id="pfStock" type="number" min="0" value="${p.stock != null ? p.stock : ''}"></div>
        <div><label>Category</label><input id="pfCat" value="${esc(p.category || '')}"></div>
        <div><label>Photo (emoji / link)</label><input id="pfPhoto" value="${esc(p.photo || '')}" placeholder="jemon: 👕"></div>
        <div><label>Delivery din</label><input id="pfDays" value="${esc(p.delivery_days || '2-3 din')}"></div>
      </div>
      <label>Description</label><textarea id="pfDesc">${esc(p.description || '')}</textarea>
      <label>Link / Facebook post / Excel note</label>
      <input id="pfSource" placeholder="jemon: Facebook post link, ba Excel file-er naam">
      <label>Video link (optional)</label><input id="pfVideo" value="${esc(p.video_link || '')}">
      <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
    </form>`);
  $('#productForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {
      name: $('#pfName').value.trim(), name_bn: $('#pfNameBn').value.trim(),
      price: Number($('#pfPrice').value), size: $('#pfSize').value.trim(),
      stock: Number($('#pfStock').value) || 0, category: $('#pfCat').value.trim(),
      photo: $('#pfPhoto').value.trim(), delivery_days: $('#pfDays').value.trim(),
      description: $('#pfDesc').value.trim(), video_link: $('#pfVideo').value.trim(),
      source_note: $('#pfSource').value.trim(),
    };
    let d;
    if (existing) d = await api('/api/products/' + p.id, { method: 'PATCH', body });
    else d = await api('/api/products', { method: 'POST', body });
    if (d === null) return;
    closeModal(); toast('Product save hoyeche.', 'ok');
    state.products = []; await loadProducts(); renderProductGrid();
  });
}
function openProductPage(id, goBuy) {
  const p = productById(id);
  if (!p) return;
  openModal('🛍️ ' + p.name + (p.name_bn ? ' (' + p.name_bn + ')' : ''), `
    <div class="pc-photo" style="font-size:72px;text-align:center;background:var(--accent-soft);border-radius:12px;padding:18px">${esc(p.photo || '🛍️')}</div>
    <dl class="kv" style="margin-top:14px">
      <dt>Daam</dt><dd class="money">${fmtMoney(p.price)}</dd>
      <dt>Size</dt><dd>${esc(p.size || '[bracket]')}</dd>
      <dt>Stock</dt><dd>${p.stock > 0 ? p.stock + ' ta ache' : '<span class="stock-out">Stock sesh</span>'}</dd>
      <dt>Delivery</dt><dd>${esc(p.delivery_days || '[bracket]')}</dd>
      <dt>Category</dt><dd>${esc(p.category || '[bracket]')}</dd>
      ${p.description ? '<dt>Bistarito</dt><dd>' + esc(p.description) + '</dd>' : ''}
      ${p.video_link ? '<dt>Video</dt><dd><a href="' + esc(p.video_link) + '" target="_blank" rel="noopener">Video dekhun ↗</a></dd>' : ''}
    </dl>
    <div class="btn-row">
      <button class="btn" id="ppBuy">Buy Now</button>
      <button class="btn btn-outline" id="ppEdit">Edit korun</button>
    </div>
    <div id="ppBuyForm" style="margin-top:14px" ${goBuy ? '' : 'hidden'}></div>`);
  $('#ppEdit').addEventListener('click', () => openProductForm(p));
  $('#ppBuy').addEventListener('click', () => showBuyForm(p));
  if (goBuy) showBuyForm(p);
}
function showBuyForm(p) {
  const box = $('#ppBuyForm');
  box.hidden = false;
  box.innerHTML = `
    <form id="buyForm">
      <label>Apnar naam</label><input id="buyName" required>
      <label>Phone</label><input id="buyPhone" required placeholder="01XXXXXXXXX">
      <label>Thikana</label><input id="buyAddress" required>
      <label>Coupon code (optional)</label><input id="buyCoupon" placeholder="jemon: WELCOME10">
      <div class="btn-row"><button class="btn" type="submit">Confirm korun</button></div>
      <div id="buyOut" style="margin-top:12px"></div>
    </form>`;
  $('#buyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = $('#buyOut');
    let discount = 0; let coupon = $('#buyCoupon').value.trim();
    if (coupon) {
      const c = await api('/api/coupons/apply', { method: 'POST', body: { code: coupon, amount: p.price }, quiet: true });
      if (c && c.discount != null) { discount = Number(c.discount) || 0; }
      else if (c === null) { coupon = ''; }
    }
    const delivery = /dhaka/i.test($('#buyAddress').value) ? 70 : 120; // Dhaka-r vitore 70, baire 120
    const total = p.price - discount + delivery;
    const r = await api('/api/orders', { method: 'POST', body: {
      customer_name: $('#buyName').value.trim(), phone: $('#buyPhone').value.trim(),
      address: $('#buyAddress').value.trim(), product_id: p.id, quantity: 1,
      total, coupon_code: coupon, discount, delivery_charge: delivery, status: 'Pending',
    }});
    if (r === null) return;
    const orderNo = (r && (r.order_number || (r.order && r.order.order_number))) || '[bracket]';
    out.innerHTML = `<div class="bill-block" style="max-width:100%"><h4>🧾 Bill — ${esc(orderNo)}</h4>
      <div class="bill-row"><span>${esc(p.name)} × 1</span><span>${fmtMoney(p.price)}</span></div>
      ${discount ? `<div class="bill-row"><span>Coupon (${esc(coupon)})</span><span>− ${fmtMoney(discount)}</span></div>` : ''}
      <div class="bill-row"><span>Delivery</span><span>${fmtMoney(delivery)}</span></div>
      <div class="bill-total"><span>Mot</span><span>${fmtMoney(total)}</span></div>
      <p class="small muted" style="margin-top:8px">Bill-ta customer-er chat-eo pathano hoyeche. Order status page-e sob somoy update thakbe.</p></div>`;
    state.orders = []; await loadOrders();
    toast('Order confirm hoyeche — bill chat-e gelo.', 'ok');
  });
}

/* ================= COUPONS ================= */
async function renderCoupons() {
  const view = $('#view');
  view.innerHTML = `
    <div class="toolbar"><button class="btn" id="addCouponBtn">+ Coupon toiri korun</button></div>
    <div class="card"><h3>🎟️ Coupons</h3><div id="couponList"><p class="muted">Load hocche…</p></div></div>
    <div class="card"><h3>🧪 Coupon tester</h3>
      <p class="muted small">Code bosiye dekhun koto char hobe — char-ta order ar bill-e uthe jay.</p>
      <form id="couponTestForm">
        <div class="form-grid">
          <div><label>Coupon code</label><input id="ctCode" required placeholder="jemon: WELCOME10"></div>
          <div><label>Order amount (৳)</label><input id="ctAmount" type="number" min="0" value="2000" required></div>
        </div>
        <div class="btn-row"><button class="btn" type="submit">Apply kore dekhun</button></div>
      </form>
      <div id="couponTestOut" style="margin-top:12px"></div></div>`;
  $('#addCouponBtn').addEventListener('click', () => {
    openModal('🎟️ Notun coupon', `
      <form id="couponForm">
        <label>Code</label><input id="cpCode" required placeholder="jemon: WELCOME10">
        <label>Type</label><select id="cpType"><option value="percent">Percentage char (%)</option><option value="taka">Takay char (৳)</option><option value="free_delivery">Free delivery</option></select>
        <label>Value</label><input id="cpValue" type="number" min="0" value="10">
        <label>Expiry date</label><input id="cpExpiry" type="date">
        <label>Minimum order (৳)</label><input id="cpMin" type="number" min="0" value="0">
        <label>Usage limit (koto bar use hobe)</label><input id="cpLimit" type="number" min="0" value="100">
        <div class="btn-row"><button class="btn" type="submit">Toiri korun</button></div>
      </form>`);
    $('#couponForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/coupons', { method: 'POST', body: {
        code: $('#cpCode').value.trim().toUpperCase(), type: $('#cpType').value,
        value: Number($('#cpValue').value) || 0, expiry: $('#cpExpiry').value,
        min_order: Number($('#cpMin').value) || 0, usage_limit: Number($('#cpLimit').value) || 0,
      }});
      if (r === null) return;
      closeModal(); toast('Coupon toiri hoyeche.', 'ok'); renderCoupons();
    });
  });
  $('#couponTestForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = $('#couponTestOut');
    const amount = Number($('#ctAmount').value) || 0;
    const data = await api('/api/coupons/apply', { method: 'POST', body: { code: $('#ctCode').value.trim(), amount } });
    if (data === null) { out.innerHTML = ''; return; }
    const discount = Number(data.discount) || 0;
    out.innerHTML = `<div class="bill-block" style="max-width:100%"><h4>🧾 Coupon result</h4>
      <div class="bill-row"><span>Order amount</span><span>${fmtMoney(amount)}</span></div>
      <div class="bill-row"><span>Discount (${esc($('#ctCode').value.trim())})</span><span>− ${fmtMoney(discount)}</span></div>
      <div class="bill-total"><span>Pay korte hobe</span><span>${fmtMoney(amount - discount)}</span></div></div>`;
  });
  const data = await api('/api/coupons', { quiet: true });
  const items = asList(data);
  const box = $('#couponList');
  if (!box) return;
  if (!items.length) { box.innerHTML = emptyState('🎟️', 'Kono coupon nei', 'Prothom coupon-ta banan — %, takay, ba free delivery.'); return; }
  const typeLabel = { percent: '% char', taka: '৳ char', free_delivery: 'Free delivery' };
  box.innerHTML = items.map(c => `<div class="list-row">
    <div class="list-row-main"><strong>${esc(c.code)}</strong> ${statusBadge(c.type === 'free_delivery' ? 'Free delivery' : c.type)}
      <p>${c.type === 'percent' ? c.value + '% char' : c.type === 'taka' ? fmtMoney(c.value) + ' char' : 'Delivery charge free'} • Min order: ${fmtMoney(c.min_order || 0)}</p>
      <p class="small muted">Expiry: ${c.expiry ? fmtDate(c.expiry) : '[bracket]'} • Use: ${c.used_count || 0}/${c.usage_limit || '∞'}</p></div>
    <button class="btn btn-danger btn-sm" data-cp-del="${c.id}">Delete</button>
  </div>`).join('');
  $$('[data-cp-del]', box).forEach(b => b.addEventListener('click', async () => {
    if (!confirm('Ei coupon-ta delete korben?')) return;
    const d = await api('/api/coupons/' + b.dataset.cpDel, { method: 'DELETE' });
    if (d === null) return;
    toast('Coupon delete hoyeche.', 'ok'); renderCoupons();
  }));
}

/* ================= TICKETS ================= */
async function renderTickets() {
  const view = $('#view');
  view.innerHTML = `
    <div class="toolbar"><button class="btn" id="addTicketBtn">+ Ticket khulun</button></div>
    <div class="card"><h3>🎫 Support tickets</h3>
      <p class="muted small">Ragi customer / troublemaker theke auto ticket khole — solve na howa porjonto khula thake.</p>
      <div id="ticketList"><p class="muted">Load hocche…</p></div></div>`;
  $('#addTicketBtn').addEventListener('click', () => {
    openModal('🎫 Notun ticket', `
      <form id="ticketForm">
        <label>Customer-er naam</label><input id="tkName" required>
        <label>Karon</label><textarea id="tkReason" required placeholder="jemon: Parcel na peye rege geche"></textarea>
        <label>Owner</label><input id="tkOwner" value="Team">
        <div class="btn-row"><button class="btn" type="submit">Ticket khulun</button></div>
      </form>`);
    $('#ticketForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/tickets', { method: 'POST', body: { name: $('#tkName').value.trim(), reason: $('#tkReason').value.trim(), owner: $('#tkOwner').value.trim() } });
      if (r === null) return;
      closeModal(); toast('Ticket khula hoyeche.', 'ok'); renderTickets();
    });
  });
  const data = await api('/api/tickets', { quiet: true });
  const items = asList(data);
  const box = $('#ticketList');
  if (!box) return;
  if (!items.length) { box.innerHTML = emptyState('🎫', 'Kono ticket nei', 'Sob thik thakle ekhane faka thakbe — somossa ele ticket khule jabe.'); return; }
  box.innerHTML = items.map(t => {
    const name = t.customer_name || (t.customer && t.customer.name) || t.name || '[bracket]';
    const open = (t.state || 'open') === 'open';
    return `<div class="list-row">
      <div class="list-row-main"><strong>${esc(name)}</strong> ${statusBadge(t.state || 'open')}
        <p>${esc(t.reason || '')}</p>
        <p class="small muted">Owner: ${esc(t.owner || 'Team')} • Khula ache: ${daysOpen(t.created_at)} din • ${fmtDate(t.created_at)}</p></div>
      ${open ? `<button class="btn btn-success btn-sm" data-tk-close="${t.id}">Close korun</button>` : `<button class="btn btn-outline btn-sm" data-tk-reopen="${t.id}">Reopen</button>`}
    </div>`;
  }).join('');
  $$('[data-tk-close]', box).forEach(b => b.addEventListener('click', async () => {
    const r = await api('/api/tickets/' + b.dataset.tkClose, { method: 'PATCH', body: { state: 'closed' } });
    if (r === null) return;
    toast('Ticket close hoyeche.', 'ok'); renderTickets();
  }));
  $$('[data-tk-reopen]', box).forEach(b => b.addEventListener('click', async () => {
    const r = await api('/api/tickets/' + b.dataset.tkReopen, { method: 'PATCH', body: { state: 'open' } });
    if (r === null) return;
    toast('Ticket abar khula hoyeche.', 'ok'); renderTickets();
  }));
}

/* ================= SETTINGS ================= */
async function renderSettings() {
  const view = $('#view');
  view.innerHTML = `
    <div class="card"><h3>🏪 Business info</h3><div id="bizInfo"><p class="muted">Load hocche…</p></div></div>
    <div class="card"><h3>🔗 Page connect</h3><div id="pageConnect"><p class="muted">Load hocche…</p></div></div>
    <div class="card"><h3>💰 Billing</h3><div id="billingView"><p class="muted">Load hocche…</p></div></div>
    <div class="card"><h3>🎥 Guide video</h3>
      <div class="video-placeholder"><span>▶️</span>Guide video ekhane asbe.<br><span class="small" style="font-size:13px">Setup 10 minute-e — page connect, business tottho, ar agent live kora.</span></div></div>`;
  const sData = await api('/api/settings', { quiet: true });
  const s = (sData && typeof sData === 'object' && !Array.isArray(sData)) ? (sData.settings || sData) : {};
  state.settings = s;
  const biz = $('#bizInfo');
  if (biz) {
    biz.innerHTML = `
      <form id="bizForm">
        <label>Shop-er naam</label><input id="bizName" value="${esc(s.shop_name || '[bracket — Siam pore dibe]')}">
        <label>Phone</label><input id="bizPhone" value="${esc(s.shop_phone || '')}">
        <div class="toggle-row"><span>Practice mode<small>On thakle asol customer-er kache kichu jabe na.</small></span>
          <span class="toggle"><input type="checkbox" id="bizPractice" ${String(s.practice_mode) === '1' ? 'checked' : ''}><span class="slider"></span></span></div>
        <div class="toggle-row"><span>Desktop notification</span>
          <span class="toggle"><input type="checkbox" id="bizNotify" ${String(s.desktop_notify) !== '0' ? 'checked' : ''}><span class="slider"></span></span></div>
        <div class="btn-row"><button class="btn" type="submit">Save korun</button></div>
      </form>`;
    $('#bizForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/settings', { method: 'PATCH', body: {
        shop_name: $('#bizName').value.trim(), shop_phone: $('#bizPhone').value.trim(),
        practice_mode: $('#bizPractice').checked ? '1' : '0',
        desktop_notify: $('#bizNotify').checked ? '1' : '0',
      }});
      if (r === null) return;
      toast('Settings save hoyeche.', 'ok');
    });
  }
  const pc = $('#pageConnect');
  if (pc) {
    const channels = ['Messenger', 'Instagram', 'WhatsApp', 'Website'];
    pc.innerHTML = channels.map(ch => {
      const key = 'connect_' + ch.toLowerCase();
      const on = String(s[key]) !== '0';
      return `<div class="toggle-row"><span>${CHANNEL_ICONS[ch] || ''} ${esc(ch)}<small>${on ? 'Connected' : 'Connect kora hoy ni'}</small></span>
        <span class="toggle"><input type="checkbox" data-channel="${ch}" ${on ? 'checked' : ''}><span class="slider"></span></span></div>`;
    }).join('');
    $$('[data-channel]', pc).forEach(t => t.addEventListener('change', async (e) => {
      const key = 'connect_' + e.target.dataset.channel.toLowerCase();
      const body = {}; body[key] = e.target.checked ? '1' : '0';
      const r = await api('/api/settings', { method: 'PATCH', body });
      if (r === null) { e.target.checked = !e.target.checked; return; }
      toast(e.target.dataset.channel + (e.target.checked ? ' connect hoyeche.' : ' disconnect hoyeche.'), 'ok');
    }));
  }
  const bv = $('#billingView');
  if (bv) {
    const bData = await api('/api/billing', { quiet: true });
    const total = bData ? pick(bData, ['total', 'amount', 'cost'], 0) : 0;
    bv.innerHTML = `<div class="grid grid-3">
      <div class="stat-card"><div class="stat-num">৳${Number(total) || 0}</div><div class="stat-label">Mot khoroch</div></div>
      <div class="stat-card"><div class="stat-num">Free</div><div class="stat-label">Plan — kono masik fee nei</div></div>
      <div class="stat-card"><div class="stat-num">৳0</div><div class="stat-label">Proti AI reply-r khoroch</div></div></div>
      <p class="small muted" style="margin-top:10px">AI holo free local rule-based engine — kono paid API khoroch nei. Save Reply exact match-e ekdom free. ${bData && bData.note ? esc(bData.note) : ''}</p>`;
  }
}
