// AI Inbox Flow website chat widget — kono dependency chara, jekono site-e bosano jay.
// Snippet: <script src="https://<host>/widget.js" data-shop="ShopName"></script>
// Visitor-er message POST /api/public/chat-e jay — eki AI, eki inbox.
(function () {
  var script = document.currentScript || (function () { var s = document.getElementsByTagName('script'); return s[s.length - 1]; })();
  var origin = '';
  try { origin = new URL(script.src).origin; } catch (e) { origin = location.origin; }
  var shop = (script.getAttribute && script.getAttribute('data-shop')) || 'Shop';
  var vid = null;
  try { vid = localStorage.getItem('ib_visitor'); if (!vid) { vid = 'v' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem('ib_visitor', vid); } } catch (e) { vid = 'v' + Math.random().toString(36).slice(2, 10); }
  var brand = shop;

  var host = document.createElement('div');
  host.id = 'ib-widget';
  host.innerHTML = '<style>'
    + '#ib-widget *{box-sizing:border-box;font-family:system-ui,-apple-system,"Hind Siliguri",sans-serif}'
    + '#ib-btn{position:fixed;right:16px;bottom:16px;z-index:99999;width:56px;height:56px;border-radius:50%;border:none;background:#C3F53C;color:#0B0C0A;font-size:24px;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.25)}'
    + '#ib-panel{position:fixed;right:16px;bottom:84px;z-index:99999;width:min(360px,calc(100vw - 32px));height:480px;max-height:calc(100vh - 110px);background:#fff;border:1px solid #E4E2D8;border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,.2);display:none;flex-direction:column;overflow:hidden}'
    + '#ib-panel.open{display:flex}'
    + '#ib-head{background:#0B0C0A;color:#fff;padding:12px 14px;font-weight:800;display:flex;justify-content:space-between;align-items:center}'
    + '#ib-head small{display:block;color:#9AA0A6;font-weight:400;font-size:12px}'
    + '#ib-close{background:none;border:none;color:#fff;font-size:18px;cursor:pointer}'
    + '#ib-msgs{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;background:#F7F5EF}'
    + '.ib-m{max-width:85%;padding:9px 12px;border-radius:12px;font-size:14px;line-height:1.45;white-space:pre-wrap;word-break:break-word}'
    + '.ib-m.cust{align-self:flex-end;background:#C3F53C;color:#0B0C0A;border-bottom-right-radius:4px}'
    + '.ib-m.agent{align-self:flex-start;background:#fff;border:1px solid #E4E2D8;border-bottom-left-radius:4px}'
    + '.ib-card{align-self:flex-start;background:#fff;border:1px solid #E4E2D8;border-radius:12px;padding:12px;width:85%}'
    + '.ib-card b{display:block;font-size:15px}.ib-card .pr{color:#15803D;font-weight:800;margin:4px 0}'
    + '.ib-card button{margin:4px 4px 0 0;padding:7px 12px;border-radius:8px;border:1px solid #D8D5C8;background:#fff;cursor:pointer;font-weight:700}'
    + '.ib-card button.pri{background:#C3F53C;border-color:#C3F53C}'
    + '.ib-bill{align-self:flex-start;background:#fff;border:1px solid #E4E2D8;border-radius:12px;padding:12px;width:85%;font-size:13px}'
    + '.ib-bill b{font-size:14px}.ib-bill .tot{background:#F0F9D8;border-radius:8px;padding:8px;margin-top:8px;font-weight:800}'
    + '.ib-stars button{border:none;background:none;font-size:22px;cursor:pointer;padding:2px}'
    + '#ib-form{display:flex;gap:8px;padding:10px;border-top:1px solid #E4E2D8;background:#fff}'
    + '#ib-input{flex:1;border:1px solid #D8D5C8;border-radius:10px;padding:10px;font-size:14px}'
    + '#ib-send{border:none;background:#C3F53C;color:#0B0C0A;font-weight:800;border-radius:10px;padding:0 16px;cursor:pointer}'
    + '</style>'
    + '<button id="ib-btn" aria-label="Chat">💬</button>'
    + '<div id="ib-panel"><div id="ib-head"><span><span id="ib-shop"></span><small>AI assistant — ekhoni uttor dey</small></span><button id="ib-close">✕</button></div>'
    + '<div id="ib-msgs"></div>'
    + '<form id="ib-form"><input id="ib-input" placeholder="Likhun…" autocomplete="off"><button id="ib-send" type="submit">➤</button></form></div>';
  document.body.appendChild(host);
  var panel = host.querySelector('#ib-panel');
  var msgs = host.querySelector('#ib-msgs');
  var input = host.querySelector('#ib-input');
  host.querySelector('#ib-shop').textContent = shop;
  host.querySelector('#ib-btn').addEventListener('click', function () { panel.classList.toggle('open'); if (panel.classList.contains('open')) input.focus(); });
  host.querySelector('#ib-close').addEventListener('click', function () { panel.classList.remove('open'); });

  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstChild; }
  function addText(text, who) { var m = el('<div class="ib-m ' + who + '"></div>'); m.textContent = text; msgs.appendChild(m); msgs.scrollTop = msgs.scrollHeight; }
  function addCard(card) {
    var c = el('<div class="ib-card"><b></b><div class="pr"></div><div class="cd"></div><button class="pri">এটি নিতে চাই</button><button>বিস্তারিত</button></div>');
    c.querySelector('b').textContent = card.name + (card.name_bn ? ' (' + card.name_bn + ')' : '');
    c.querySelector('.pr').textContent = 'দাম ৳' + card.price;
    c.querySelector('.cd').textContent = 'কোড ' + (card.code || '') + (card.size ? ' · Size: ' + card.size : '');
    c.querySelector('.pri').addEventListener('click', function () { send('এটি নিতে চাই — ' + (card.code || card.id) + ' · ' + card.name + ' · ' + (card.category || '')); });
    c.querySelectorAll('button')[1].addEventListener('click', function () { window.open(origin + '/product/' + encodeURIComponent(card.code || card.id), '_blank'); });
    msgs.appendChild(c); msgs.scrollTop = msgs.scrollHeight;
  }
  function addBill(bill) {
    var b = el('<div class="ib-bill"><b>🧾 Order ' + bill.order_number + '</b><div>' + bill.items.map(function (i) { return i.name + ' ×' + i.qty + ' — ৳' + (i.price * i.qty); }).join('<br>') + '</div><div>Subtotal ৳' + bill.subtotal + ' · Delivery ' + (bill.deliveryFree ? 'Free' : '৳' + bill.delivery) + '</div><div class="tot">Total ৳' + bill.total + ' (Cash on delivery)</div><div style="margin-top:6px"><a href="' + origin + '/order/' + encodeURIComponent(bill.order_number) + '" target="_blank">Order page dekhun →</a></div></div>');
    msgs.appendChild(b); msgs.scrollTop = msgs.scrollHeight;
  }
  function addRating(order) {
    var r = el('<div class="ib-card"><b>আমাদের সেবা কেমন লেগেছে?</b><div class="ib-stars"></div></div>');
    var stars = r.querySelector('.ib-stars');
    [1, 2, 3, 4, 5].forEach(function (n) {
      var s = el('<button>⭐</button>');
      s.addEventListener('click', function () {
        fetch(origin + '/api/public/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order_id: order.id, stars: n }) })
          .then(function () { addText('Dhonnobad! ⭐' + n + ' rating-ta save holo.', 'agent'); })
          .catch(function () { addText('Dhonnobad! ⭐' + n + ' rating-ta pelam.', 'agent'); });
        r.querySelector('.ib-stars').innerHTML = '⭐'.repeat(n) + ' — Dhonnobad!';
      });
      stars.appendChild(s);
    });
    msgs.appendChild(r); msgs.scrollTop = msgs.scrollHeight;
  }
  function handleResult(d) {
    if (!d) { addText('Server-er sathe connect kora jacche na — pore abar chesta korun.', 'agent'); return; }
    if (d.blocked) { addText(d.reply || 'Website chat ekhono live noy.', 'agent'); return; }
    if (d.card) addCard(d.card);
    if (d.bill) addBill(d.bill);
    if (d.reply) addText(d.reply, 'agent');
    if (d.followUp) addText(d.followUp, 'agent');
    if (d.rating && d.rating.order_id) addRating(d.rating);
  }
  function send(text) {
    text = String(text || '').trim();
    if (!text) return;
    addText(text, 'cust');
    input.value = '';
    fetch(origin + '/api/public/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ visitor_id: vid, text: text }) })
      .then(function (r) { return r.json(); })
      .then(handleResult)
      .catch(function () { addText('Server-er sathe connect kora jacche na — pore abar chesta korun.', 'agent'); });
  }
  host.querySelector('#ib-form').addEventListener('submit', function (e) { e.preventDefault(); send(input.value); });
  // Shop-er naam config theke (na pele snippet-er data-shop-i thakbe)
  fetch(origin + '/api/config').then(function (r) { return r.json(); }).then(function (c) {
    if (c && c.shopName) { brand = c.shopName; host.querySelector('#ib-shop').textContent = brand; }
  }).catch(function () {});
})();
