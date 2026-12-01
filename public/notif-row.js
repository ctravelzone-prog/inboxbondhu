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
      ${custMsgs.length ? `<p><strong>Customer bollo:</strong></p>${custMsgs.map(m => `<p class="notif-quote">💬 “${esc(m)}”</p>`).join('')}` : ''}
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
          ${reason ? `<p class="notif-reason">📌 ${esc(reason)}</p>` : ''}
          ${quote ? `<p class="notif-quote">💬 “${esc(quote)}”</p>` : ''}
          ${action ? `<p class="notif-action">🤖 ${esc(action)}</p>` : ''}
          ${contextBlock}
          <p class="small muted">${when}${when ? ' · ' : ''}${h.waitedStr(n.created_at)}</p>
        </div>
        <div class="notif-actions">
          ${n.conversation_id ? `<button class="btn btn-outline btn-sm" data-nt-open="${n.conversation_id}">💬 Open chat</button>` : ''}
          ${n.read ? '<span class="badge badge-green">Done</span>' : `<button class="btn btn-outline btn-sm" data-nt-done="${n.id}">✓ Done</button>`}
        </div>
      </div>`;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { notifRowHtml };
