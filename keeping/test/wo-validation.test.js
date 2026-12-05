// Work Order registry (read-only): WO rows are provisioned externally; this app
// only exposes GET list/detail/PDF. Uses its own temp DB. Run with: npm test.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const tmpDb = path.join(os.tmpdir(), 'sim-wo-validation-' + process.pid + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '.db');
process.env.STOCK_FG_DB_PATH = tmpDb;
process.env.SKIP_BACKUP = '1';
process.env.JWT_SECRET = 'test-secret-wo-validation-long-32';
process.env.PORT = '0';

const { server } = require('../server');
const db = require('../db');

function baseUrl() {
  const addr = server.address();
  return 'http://127.0.0.1:' + addr.port;
}

let adminToken = '';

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

const WO = 'WFG-VAL-001';

test.before(async () => {
  if (!server.listening) await new Promise((r) => server.once('listening', r));
  adminToken = await login('admin', 'admin123');
  db.prepare(`INSERT INTO wo_orders (no, customer, model, qty_plan, status, reason, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(WO, 'External', 'D52-01', 0, 'CLOSED', 'imported from Excel', 'external');
});

test.after(() => {
  server.close();
  for (const suffix of ['', '-wal', '-shm']) {
    try { fs.unlinkSync(tmpDb + suffix); } catch (e) { /* ignore */ }
  }
});

test('WO single-row lookup and optional list window', async () => {
  const one = await api('GET', '/api/wo-orders/' + WO, adminToken);
  assert.equal(one.status, 200);
  assert.equal(one.data.no, WO);

  const missing = await api('GET', '/api/wo-orders/NOPE-999', adminToken);
  assert.equal(missing.status, 404);

  const res = await fetch(baseUrl() + '/api/wo-orders?limit=1&offset=0', {
    headers: { 'Authorization': 'Bearer ' + adminToken }
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-total-count'), '1');
  const rows = await res.json();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].no, WO);
});

test('WO registry is read-only (no create/update/delete endpoints)', async () => {
  const created = await api('POST', '/api/wo-orders', adminToken, { no: 'WFG-NEW', reason: 'x' });
  assert.equal(created.status, 404);

  const updated = await api('PUT', '/api/wo-orders/' + WO, adminToken, { reason: 'changed' });
  assert.equal(updated.status, 404);

  const deleted = await api('DELETE', '/api/wo-orders/' + WO, adminToken);
  assert.equal(deleted.status, 404);
});
