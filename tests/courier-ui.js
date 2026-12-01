// Courier connect UI test — renderer (courier-connect.js) in Node.
// Usage: node tests/courier-ui.js
const { courierConnectHtml, courierConnectWire, statusChip, CONNECTABLE_PROVIDERS } = require('../public/courier-connect');
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{FE0F}]/u;
let pass = 0, fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label, extra); }
};

const steadfastNC = { provider: 'steadfast', name: 'Steadfast', status: 'not-connected', key_hint: '',
  last_tested_at: '', last_error: '', fields: [
    { key: 'api_key', label: 'API Key', required: true, hint: 'Steadfast merchant panel-er API section theke nin' },
    { key: 'api_secret', label: 'Secret Key', required: true, hint: 'Steadfast merchant panel-er API section theke nin' }],
  guidance: 'API key nei? Steadfast merchant panel-er API section theke key + secret nin, tarpor ekhane bosan.',
  testNote: 'Test-e sudhu balance check (read-only) — kono parcel book hoy na.' };
const pathaoOK = { provider: 'pathao', name: 'Pathao', status: 'connected', key_hint: '••••1111',
  last_tested_at: '2026-12-01 06:00:00', last_error: '', fields: [
    { key: 'api_key', label: 'Client ID', required: true, hint: '' },
    { key: 'api_secret', label: 'Client Secret', required: true, hint: '' },
    { key: 'username', label: 'Merchant email', required: true, hint: '' },
    { key: 'password', label: 'Merchant password', required: true, hint: '' },
    { key: 'store_id', label: 'Store ID (optional)', required: false, hint: '' }],
  guidance: 'API key nei? Pathao merchant panel-er Merchant API credentials theke Client ID + Client Secret nin.',
  testNote: 'Test-e sudhu access token neoa hoy (read-only) — kono order toiri hoy na.' };
const redxErr = { provider: 'redx', name: 'RedX', status: 'error', key_hint: '••••9999',
  last_tested_at: '2026-12-01 06:00:00', last_error: 'HTTP 401', fields: [
    { key: 'api_key', label: 'API Access Token', required: true, hint: '' }],
  guidance: 'API token nei? RedX merchant panel-er OpenAPI section theke access token nin.',
  testNote: 'Test-e sudhu delivery area list pora hoy (read-only) — kono parcel toiri hoy na.' };

check('connectable providers sudhu 3 (Pathao/Steadfast/RedX)', JSON.stringify(CONNECTABLE_PROVIDERS) === JSON.stringify(['steadfast', 'pathao', 'redx']));
check('statusChip: connected', statusChip('connected').includes('Connected'));
check('statusChip: not-connected', statusChip('not-connected').includes('Not connected'));
check('statusChip: error', statusChip('error').includes('Error'));
check('statusChip: saved', statusChip('saved').includes('Saved'));

const nc = courierConnectHtml(steadfastNC);
check('not-connected: API key nei bola + guidance', nc.includes('API key deoa hoy ni') && nc.includes('Steadfast merchant panel'));
check('not-connected: Connect form-e API Key + Secret Key field', nc.includes('API Key') && nc.includes('Secret Key') && nc.includes('data-cc-save="steadfast"'));
check('not-connected: Test connection button ache', nc.includes('data-cc-test="steadfast"'));
check('not-connected: Disconnect button nei', !nc.includes('data-cc-disconnect'));
check('not-connected: kono emoji nei', !EMOJI_RE.test(nc));
check('not-connected: inline SVG icon ache', nc.includes('<svg'));

const ok = courierConnectHtml(pathaoOK);
check('connected: Connected chip + key hint', ok.includes('Connected') && ok.includes('••••1111'));
check('connected: Test + Disconnect button ache', ok.includes('data-cc-test="pathao"') && ok.includes('data-cc-disconnect="pathao"'));
check('connected: Client ID / Merchant email field ache', ok.includes('Client ID') && ok.includes('Merchant email'));
check('connected: kono emoji nei', !EMOJI_RE.test(ok));

const err = courierConnectHtml(redxErr);
check('error: Error chip + last_error dekhay', err.includes('Error') && err.includes('HTTP 401'));
check('error: kono emoji nei', !EMOJI_RE.test(err));
check('wire function export ache', typeof courierConnectWire === 'function');

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
