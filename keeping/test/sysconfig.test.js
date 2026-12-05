// System Config + flow matrix + rack settings tests.
// Run with: npm test (built-in node:test). Uses its own temp DB.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const tmpDb = path.join(os.tmpdir(), 'sim-syscfg-test-' + process.pid + '-' + Date.now() + '-' + Math.random().toString(36).slice(2,6) + '.db');
process.env.STOCK_FG_DB_PATH = tmpDb;
process.env.SKIP_BACKUP = '1';
process.env.JWT_SECRET = 'test-secret-sysconfig-long-enough32';
process.env.PORT = '0';

const { server } = require('../server');

function baseUrl() {
  const addr = server.address();
  return 'http://127.0.0.1:' + addr.port;
}

let adminToken = '';
let opToken = '';

async function login(username, password) {
  const res = await fetch(baseUrl() + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json();
  assert.equal(res.status, 200);
  return data.token;
}

async function api(method, urlPath, token, body) {
  const res = await fetch(baseUrl() + urlPath, {
    method,
    headers: token ? { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token } : { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test.before(async () => {
  if (!server.listening) await new Promise((r) => server.once('listening', r));
  adminToken = await login('admin', 'admin123');
  opToken = await login('operator', 'operator123');
});

test.after(() => {
  server.close();
  for (const suffix of ['', '-wal', '-shm']) {
    try { fs.unlinkSync(tmpDb + suffix); } catch (e) { /* ignore */ }
  }
});

test('sys-config list requires admin; unknown keys rejected', async () => {
  const anon = await api('GET', '/api/sys-config', opToken);
  assert.equal(anon.status, 403);
  const list = await api('GET', '/api/sys-config', adminToken);
  assert.equal(list.status, 200);
  assert.ok(list.data.some((r) => r.key === 'rack.strict_mapping'));
  const bad = await api('PUT', '/api/sys-config', adminToken, { configs: { 'nope.key': '1' } });
  assert.equal(bad.status, 400);
});

test('sys-config roundtrip persists and re-reads', async () => {
  const put = await api('PUT', '/api/sys-config', adminToken, { configs: { 'backup.keep': '9' } });
  assert.equal(put.status, 200);
  const list = await api('GET', '/api/sys-config', adminToken);
  assert.equal(list.data.find((r) => r.key === 'backup.keep').value, '9');
  await api('PUT', '/api/sys-config', adminToken, { configs: { 'backup.keep': '7' } });
});

test('flow matrix delete + re-add works', async () => {
  const flows = await api('GET', '/api/warehouse-flows', adminToken);
  const row = flows.data.find((f) => f.from_code === 'CURING_AREA' && f.to_code === 'PRODUCTION');
  assert.ok(row);
  const del = await api('DELETE', '/api/warehouse-flows/' + row.id, adminToken);
  assert.equal(del.status, 200);
  const add = await api('POST', '/api/warehouse-flows', adminToken, { from_code: 'CURING_AREA', to_code: 'PRODUCTION', action_label: 'Curing OUT', roles_csv: 'admin,operator' });
  assert.equal(add.status, 200);
  const opFlows = await api('GET', '/api/warehouse-flows', opToken);
  assert.equal(opFlows.status, 403);
});

test('rack settings roundtrip', async () => {
  const st = await api('GET', '/api/keeping/state', adminToken);
  assert.equal(st.status, 200);
  const set = await api('PUT', '/api/keeping/settings', adminToken, { slotRows: 2, slotCols: 3, standardHours: 12, productPerJig: 42, layerCount: 7 });
  assert.equal(set.status, 200);
  assert.equal(set.data.settings.layerCount, 7);
});
