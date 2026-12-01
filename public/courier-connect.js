// AI Inbox Flow — Courier connect UI (Pathao / Steadfast / RedX).
// Delivery > Courier tab-er provider card. Age ekhane sudhu demo toast chilo
// ("Demo-te courier connect kora jay na") — ekhon REAL connect flow:
// Connect form (API credentials) -> Save (encrypted) -> Test connection
// (asol API) -> Connected / Error status. Kono asol key kokhono puro
// dekhano hoy na (sudhu sesh 4 digit hint), ar "Connected" bola hoy sudhu
// asol API check pass korle. Emoji nei — inline SVG line icon sudhu.
// Browser global `CourierConnect` + Node export (notif-row.js-er eki pattern).
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.CourierConnect = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // Courier jader REAL connect ache — Paperfly/CarryBee/eCourier ekhane nei:
  // oder connect flow ekhono banano hoy ni, tai fake tab dekhano hobe na.
  const CONNECTABLE_PROVIDERS = ['steadfast', 'pathao', 'redx'];
  const STATUS_TEXT = { 'not-connected': 'Not connected', saved: 'Saved — test baki', connected: 'Connected', error: 'Error' };
  const ICONS = {
    truck: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13" rx="1"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>',
    check: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
    alert: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
    refresh: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
    shield: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    eye: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
  };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }
  function statusChip(status) {
    const cls = status === 'connected' ? 'chip-ok' : status === 'error' ? 'chip-err' : status === 'saved' ? 'chip-warn' : 'chip-muted';
    const icon = status === 'connected' ? ICONS.check : status === 'error' ? ICONS.alert : ICONS.truck;
    return `<span class="chip ${cls}">${icon} ${esc(STATUS_TEXT[status] || status)}</span>`;
  }
  function fieldInput(c, f) {
    const id = `cc-${c.provider}-${f.key}`;
    const isSecret = /secret|password|token|key/i.test(f.key);
    const inputType = isSecret ? 'password' : 'text';
    return `<label class="field"><span>${esc(f.label)}${f.required ? ' *' : ''}</span>
      <input type="${inputType}" id="${id}" data-field="${esc(f.key)}" placeholder="${esc(f.hint || '')}" autocomplete="off">
      ${f.hint ? `<small class="muted">${esc(f.hint)}</small>` : ''}</label>`;
  }
  // c = GET /api/couriers-er ekta provider object.
  function courierConnectHtml(c) {
    const connected = c.status === 'connected';
    const hasCreds = c.status === 'saved' || connected || c.status === 'error';
    const form = `<div class="courier-form" data-provider="${esc(c.provider)}">
      ${(c.fields || []).map(f => fieldInput(c, f)).join('')}
      <div class="btn-row">
        <button class="btn" data-cc-save="${esc(c.provider)}">${ICONS.shield} Save credentials</button>
        <button class="btn btn-outline" data-cc-test="${esc(c.provider)}">${ICONS.refresh} Test connection</button>
        ${hasCreds ? `<button class="btn btn-outline btn-danger" data-cc-disconnect="${esc(c.provider)}">Disconnect</button>` : ''}
      </div>
      <p class="small muted">${esc(c.testNote || '')} API key kokhono puro dekhano hoy na — sudhu sesh 4 digit hint thake.</p>
    </div>`;
    return `<div class="card courier-card" data-provider="${esc(c.provider)}">
      <div class="courier-head"><h3>${ICONS.truck} ${esc(c.name)}</h3>${statusChip(c.status)}</div>
      ${c.status === 'not-connected'
        ? `<p class="muted">API key deoa hoy ni — ${esc(c.guidance || '')}</p>`
        : `<p class="muted small">${c.key_hint ? `Saved key: <strong>${esc(c.key_hint)}</strong>` : ''}${c.last_tested_at ? ` • Last tested: ${esc(c.last_tested_at)}` : ''}</p>`}
      ${c.status === 'error' && c.last_error ? `<p class="courier-error">${ICONS.alert} ${esc(c.last_error)}</p>` : ''}
      ${form}
    </div>`;
  }
  // Browser wiring: api = app.js-er api() (x-demo-token soho), toast, onChange = re-fetch + re-render.
  function courierConnectWire(rootEl, deps) {
    const api = deps.api, toast = deps.toast, onChange = deps.onChange;
    rootEl.querySelectorAll('[data-cc-save]').forEach(btn => btn.addEventListener('click', async () => {
      const provider = btn.dataset.ccSave;
      const form = rootEl.querySelector(`.courier-form[data-provider="${provider}"]`);
      const body = {};
      form.querySelectorAll('[data-field]').forEach(inp => { if (String(inp.value).trim()) body[inp.dataset.field] = inp.value.trim(); });
      const r = await api(`/api/couriers/${provider}/connect`, { method: 'POST', body });
      if (r === null) return;
      if (r.ok) { toast('Credentials save hoyeche — ekhon Test connection korun.', 'ok'); onChange && onChange(); }
      else toast((r && r.error) || 'Save hoy ni.', 'err');
    }));
    rootEl.querySelectorAll('[data-cc-test]').forEach(btn => btn.addEventListener('click', async () => {
      const provider = btn.dataset.ccTest;
      btn.disabled = true; btn.textContent = 'Testing…';
      const r = await api(`/api/couriers/${provider}/test`, { method: 'POST', body: {} });
      btn.disabled = false;
      if (r === null) { onChange && onChange(); return; }
      if (r.ok) toast(`${provider}: Connected — ${r.message || 'API check pass.'}`, 'ok');
      else toast(`${provider}: ${r.error || 'Test fail.'}`, 'err');
      onChange && onChange();
    }));
    rootEl.querySelectorAll('[data-cc-disconnect]').forEach(btn => btn.addEventListener('click', async () => {
      const provider = btn.dataset.ccDisconnect;
      const r = await api(`/api/couriers/${provider}`, { method: 'DELETE' });
      if (r === null) return;
      toast('Courier disconnect kora hoyeche.', 'ok');
      onChange && onChange();
    }));
  }
  return { CONNECTABLE_PROVIDERS, STATUS_TEXT, courierConnectHtml, courierConnectWire, statusChip };
});
