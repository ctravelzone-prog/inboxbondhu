// AI Inbox Flow — Team "Needs attention" row renderer.
// Pure function (no DOM access) so the Node test suite can render the exact
// row the dashboard shows and assert on it. Loaded in the browser before
// app.js (index.html); app.js drawNtList calls notifRowHtml().
// 1 Dec 11:15 AM: rows rendered as a ~100px narrow strip on the phone —
// the row is flex without wrap and .notif-actions (flex:none, two buttons)
// hogged the width, so .notif-main collapsed to one word per line. The fix
// lives in styles.css (.notif-row wraps; actions drop below on narrow
// screens); this file makes sure every row carries the full handover
// context the team needs: channel, need, customer messages, AI's reply,
// waiting time, status chip, and working Open chat + Done buttons.
// Inline SVG icons (same paths as public/icons.svg — minimal line set,
// 24x24, stroke 1.8, currentColor). Kept local: this file loads before
// app.js and is required directly by the Node test suite.
const NIC = {
  chat: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
  pin: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
  robot: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="16" height="12" rx="2"/><circle cx="12" cy="4" r="1.6"/><line x1="12" y1="5.6" x2="12" y2="8"/><line x1="9" y1="13" x2="9.01" y2="13"/><line x1="15" y1="13" x2="15.01" y2="13"/><line x1="9" y1="17" x2="15" y2="17"/></svg>',
  check: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
};
function notifRowHtml(n, h) {
  const esc = h.esc;
  const name = n.customer_name || n.target || 'Owner';
  const reason = n.reason || n.text || '';
  const quote = n.quote || '';
  const action = n.ai_action || '';
  const when = h.fmtRelative(n.created_at);
  const channel = n.channel || '';
  let ctx = null;
  try { ctx = n.context_json ? JSON.parse(n.context_json) : null; } catch (_) { ctx = null; }
  const need = (ctx && ctx.need) || '';
  const custMsgs = (ctx && Array.isArray(ctx.customer_messages)) ? ctx.customer_messages.filter(Boolean) : [];
  const aiReply = (ctx && ctx.ai_reply) || '';
  const statusChip = n.read
    ? '<span class="badge badge-green">Done</span>'
    : '<span class="badge badge-amber">Needs attention</span>';
  const chips = [
    channel ? `<span class="badge badge-blue">${esc(channel)}</span>` : '',
    need ? `<span class="badge badge-purple">${esc(need)}</span>` : '',
    statusChip,
  ].filter(Boolean).join('');
  const contextBlock = ctx ? `<div class="notif-context">
      ${custMsgs.length ? `<p><strong>Customer bollo:</strong></p>${custMsgs.map(m => `<p class="notif-quote">${NIC.chat} “${esc(m)}”</p>`).join('')}` : ''}
      ${aiReply ? `<p><strong>AI bolechilo:</strong> ${esc(aiReply)}</p>` : '<p class="muted">AI ekhono kichu bole ni.</p>'}
      ${n.conversation_id ? `<p class="small muted">Chat #${n.conversation_id} — khulte “Open chat” chap din.</p>` : ''}
    </div>` : '';
  return `
      <div class="notif-row ${n.read ? '' : 'unread'}">
        <input type="checkbox" class="notif-check" data-id="${n.id}" ${h.selected && h.selected.has(Number(n.id)) ? 'checked' : ''}>
        <span class="avatar">${esc((name || '?').charAt(0))}</span>
        <div class="notif-main">
          <div class="notif-title"><strong>${esc(name)}</strong> <span class="muted">${n.kind === 'handover' ? 'NEEDS A LOOK' : esc((n.kind || 'ai-alert').toUpperCase().replace(/-/g, ' '))} · ${esc(h.brandName)}</span></div>
          ${chips ? `<div class="notif-chips">${chips}</div>` : ''}
          ${reason ? `<p class="notif-reason">${NIC.pin} ${esc(reason)}</p>` : ''}
          ${quote ? `<p class="notif-quote">${NIC.chat} “${esc(quote)}”</p>` : ''}
          ${action ? `<p class="notif-action">${NIC.robot} ${esc(action)}</p>` : ''}
          ${contextBlock}
          <p class="small muted">${when}${when ? ' · ' : ''}${h.waitedStr(n.created_at)}</p>
        </div>
        <div class="notif-actions">
          ${n.conversation_id ? `<button class="btn btn-outline btn-sm" data-nt-open="${n.conversation_id}">${NIC.chat} Open chat</button>` : ''}
          ${n.read ? '<span class="badge badge-green">Done</span>' : `<button class="btn btn-outline btn-sm" data-nt-done="${n.id}">${NIC.check} Done</button>`}
        </div>
      </div>`;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { notifRowHtml };
