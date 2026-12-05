// PU Drying Rack Keeping API tests — strict ascending Jig sequence.
// Run with: npm test (built-in node:test, no extra dependencies).
// Uses its own temp DB via STOCK_FG_DB_PATH + SKIP_BACKUP.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const tmpDb = path.join(os.tmpdir(), 'sim-keeping-test-' + process.pid + '-' + Date.now() + '-' + Math.random().toString(36).slice(2,6) + '.db');
process.env.STOCK_FG_DB_PATH = tmpDb;
process.env.SKIP_BACKUP = '1';
process.env.JWT_SECRET = 'test-secret-keeping-that-is-long-enough-32';
process.env.PORT = '0';

const { server } = require('../server');
const db = require('../db');

const code = (n) => 'JIG-' + String(n).padStart(2, '0');
function ageJig(n, hours) {
  db.prepare('UPDATE rack_slots SET start_time = ? WHERE jig_id = ?')
    .run(new Date(Date.now() - hours * 3600000).toISOString(), code(n));
}
function baseUrl() {
  return 'http://127.0.0.1:' + server.address().port;
}
let adminToken = '', operatorToken = '';
async function login(username, password) {
  const res = await fetch(baseUrl() + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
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
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
const DEFAULTS = { slotRows: 2, slotCols: 3, standardHours: 12, productPerJig: 42, layerCount: 7, maxJigs: 42 };
async function resetSeq(inTag = 1, outTag = 1) {
  const res = await api('POST', '/api/keeping/sequence/reset', adminToken, { inTag, outTag, reason: 'test reset' });
  assert.equal(res.status, 200, JSON.stringify(res.data));
}
async function setRack(overrides) {
  db.prepare('DELETE FROM rack_slots').run();
  const res = await api('PUT', '/api/keeping/settings', adminToken, { ...DEFAULTS, ...(overrides || {}) });
  assert.equal(res.status, 200, JSON.stringify(res.data));
  await resetSeq();
  return res.data.settings;
}
const TEST_WO = 'WFG-2610-001-0002';
async function scanIn(n, extra = {}) {
  return api('POST', '/api/keeping/scan', adminToken, { jigId: code(n), operator: 'Budi', wo_full: TEST_WO, ...extra });
}
async function scanOut(n, extra = {}) {
  return api('POST', '/api/keeping/scan', adminToken, { jigId: code(n), operator: 'Budi', ...extra });
}

test.before(async () => {
  if (!server.listening) await new Promise((r) => server.once('listening', r));
  adminToken = await login('admin', 'admin123');
  operatorToken = await login('operator', 'operator123');
  await api('PUT', '/api/sys-config', adminToken, { configs: { 'ratelimit.scan_max': '500' } });
});

test.after(() => {
  server.close();
  for (const suffix of ['', '-wal', '-shm']) {
    try { fs.unlinkSync(tmpDb + suffix); } catch (e) {}
  }
});

test('GET /api/keeping/state requires login and exposes sequence counters', async () => {
  assert.equal((await api('GET', '/api/keeping/state', null)).status, 401);
  const { status, data } = await api('GET', '/api/keeping/state', adminToken);
  assert.equal(status, 200);
  assert.equal(data.layerCount, 7);
  assert.equal(data.maxJigs, 42);
  assert.equal(data.nextInTag, 1);
  assert.equal(data.nextOutTag, 1);
  assert.equal(data.settings.slotRows, 2);
  assert.equal(data.settings.slotCols, 3);
  assert.equal(data.settings.productPerJig, 42);
  assert.equal(data.rrActive, undefined);
});

test('IN must follow ascending Jig order; skipped number is rejected', async () => {
  await setRack();
  const first = await scanIn(1);
  assert.equal(first.data.ok, true);
  assert.equal(first.data.key, 'L1-A1');
  assert.equal(first.data.nextInTag, 2);
  const skip = await scanIn(3);
  assert.equal(skip.status, 400);
  assert.equal(skip.data.ok, false);
  assert.equal(skip.data.type, 'in_sequence');
  assert.match(skip.data.message, /JIG-02/);
  const second = await scanIn(2);
  assert.equal(second.data.ok, true);
  assert.equal(second.data.key, 'L1-A2');
});

test('OUT must follow ascending Jig order; wrong turn is rejected', async () => {
  await setRack();
  await scanIn(1);
  await scanIn(2);
  ageJig(1, 13); ageJig(2, 13);
  const wrong = await scanOut(2);
  assert.equal(wrong.data.ok, false);
  assert.equal(wrong.data.type, 'out_sequence');
  assert.match(wrong.data.message, /JIG-01/);
  const first = await scanOut(1);
  assert.equal(first.data.ok, true);
  assert.equal(first.data.type, 'OUT');
  assert.equal(first.data.nextOutTag, 2);
  const second = await scanOut(2);
  assert.equal(second.data.ok, true);
});

test('OUT before the curing standard is rejected (not_ready)', async () => {
  await setRack();
  await scanIn(1);
  const res = await scanOut(1);
  assert.equal(res.data.ok, false);
  assert.equal(res.data.type, 'not_ready');
  assert.match(res.data.message, /Remaining \d+h \d+m/);
});

test('OUT with wrong key is rejected; correct key succeeds', async () => {
  await setRack();
  await scanIn(1);
  ageJig(1, 13);
  const wrong = await scanOut(1, { key: 'L1-A2' });
  assert.equal(wrong.data.type, 'jig_mismatch');
  const ok = await scanOut(1, { key: 'L1-A1' });
  assert.equal(ok.data.ok, true);
  assert.equal(ok.data.slot, 'A1');
});

test('IN with an invalid layer is rejected (need_layer)', async () => {
  await setRack();
  const res = await scanIn(1, { layer: 99 });
  assert.equal(res.status, 400);
  assert.equal(res.data.type, 'need_layer');
});

test('scan without operator uses the login user name', async () => {
  await setRack();
  const res = await api('POST', '/api/keeping/scan', adminToken, { jigId: 'JIG-01', wo_full: TEST_WO });
  assert.equal(res.data.ok, true);
  const st = await api('GET', '/api/keeping/state', adminToken);
  assert.match(st.data.slots['L1-A1'].operator || '', /Administrator WFG/);
});

test('force-out requires an emergency reason and only the current OUT turn', async () => {
  await setRack();
  await scanIn(1);
  await scanIn(2);
  const noReason = await api('POST', '/api/keeping/force-out', adminToken, { key: 'L1-A1' });
  assert.equal(noReason.status, 400);
  assert.equal(noReason.data.type, 'reason_required');
  const wrongTurn = await api('POST', '/api/keeping/force-out', adminToken, { key: 'L1-A2', reason: 'Jig rusak' });
  assert.equal(wrongTurn.data.type, 'out_sequence');
  const ok = await api('POST', '/api/keeping/force-out', adminToken, { key: 'L1-A1', reason: 'Jig rusak saat curing' });
  assert.equal(ok.data.ok, true);
  assert.equal(ok.data.nextOutTag, 2);
  const logs = await api('GET', '/api/keeping/logs?action=FORCE_OUT', adminToken);
  assert.equal(logs.data.logs[0].reason, 'Jig rusak saat curing');
});

test('admin override force-out skips turns, requires reason, and advances sequence', async () => {
  await setRack();
  await scanIn(1);
  await scanIn(2);
  const blocked = await api('POST', '/api/keeping/force-out', adminToken, { key: 'L1-A2', reason: 'Jig rusak' });
  assert.equal(blocked.data.type, 'out_sequence');
  const ok = await api('POST', '/api/keeping/force-out', adminToken, { key: 'L1-A2', reason: 'Jig rusak parah', override: true });
  assert.equal(ok.data.ok, true);
  assert.equal(ok.data.override, true);
  assert.equal(ok.data.nextOutTag, 3);
  const logs = await api('GET', '/api/keeping/logs?action=FORCE_OUT', adminToken);
  assert.match(logs.data.logs[0].reason, /KOREKSI \(skip giliran\)/);
  const st = await api('GET', '/api/keeping/state', adminToken);
  assert.equal(st.data.nextOutTag, 3);
});

test('force-out is admin-only', async () => {
  await setRack();
  await scanIn(1);
  const res = await api('POST', '/api/keeping/force-out', operatorToken, { key: 'L1-A1', reason: 'tes operator' });
  assert.equal(res.status, 403);
});

test('PUT settings validates grid and rejects turning strictness off', async () => {
  await setRack();
  for (const grid of [{ slotRows: 0, slotCols: 3 }, { slotRows: 25, slotCols: 3 }, { slotRows: 2, slotCols: 13 }]) {
    const res = await api('PUT', '/api/keeping/settings', adminToken, { ...grid, standardHours: 12, productPerJig: 42 });
    assert.equal(res.status, 400);
  }
  const off = await api('PUT', '/api/keeping/settings', adminToken, { ...DEFAULTS, strictMapping: false });
  assert.equal(off.status, 400);
  assert.match(off.data.error, /mandatory/);
  const pm = await api('PUT', '/api/keeping/settings', adminToken, { ...DEFAULTS, putMode: 'first_empty' });
  assert.equal(pm.status, 400);
  await setRack();
});

test('legacy body aliases still map to Jig settings', async () => {
  db.prepare('DELETE FROM rack_slots').run();
  const res = await api('PUT', '/api/keeping/settings', adminToken, {
    slotRows: 2, slotCols: 3, standardHours: 12, productPerTray: 36, rackCount: 7, maxTrays: 42
  });
  assert.equal(res.status, 200);
  assert.equal(res.data.settings.productPerJig, 36);
  assert.equal(res.data.settings.layerCount, 7);
  assert.equal(res.data.settings.maxJigs, 42);
  await setRack();
});

test('grid shrink clamps effective max but preserves stored max', async () => {
  db.prepare('DELETE FROM rack_slots').run();
  const wide = await api('PUT', '/api/keeping/settings', adminToken, { ...DEFAULTS, slotRows: 2, slotCols: 4, maxJigs: 50 });
  assert.equal(wide.status, 200);
  const over = await api('PUT', '/api/keeping/settings', adminToken, { ...DEFAULTS, slotRows: 2, slotCols: 3, maxJigs: 50 });
  assert.equal(over.status, 400);
  const shrunk = await api('PUT', '/api/keeping/settings', adminToken, { ...DEFAULTS, slotRows: 2, slotCols: 3, maxJigs: undefined });
  assert.equal(shrunk.data.settings.maxJigs, 42);
  const restored = await api('PUT', '/api/keeping/settings', adminToken, { ...DEFAULTS, slotRows: 2, slotCols: 4, maxJigs: undefined });
  assert.equal(restored.data.settings.maxJigs, 50);
  await setRack();
});

test('custom 3x4 grid maps tags to layer/row/column and blocks remapping', async () => {
  await setRack({ slotRows: 3, slotCols: 4 });
  const cases = [[1, 'L1-A1'], [2, 'L1-A2'], [3, 'L1-A3'], [4, 'L1-A4'], [5, 'L1-B1']];
  for (const [n, key] of cases) {
    const r = await scanIn(n);
    assert.equal(r.data.key, key, code(n));
  }
  const blocked = await api('PUT', '/api/keeping/settings', adminToken, { ...DEFAULTS, slotRows: 3, slotCols: 3 });
  assert.equal(blocked.status, 409);
  await setRack();
});

test('productPerJig changes reflect in state and stamp IN rows', async () => {
  await setRack({ productPerJig: 30 });
  const inRes = await scanIn(1);
  assert.equal(inRes.data.ok, true);
  const st = await api('GET', '/api/keeping/state', adminToken);
  assert.equal(st.data.slots['L1-A1'].productCount, 30);
  await setRack();
});

test('GET logs records IN/OUT and filters by Jig', async () => {
  await setRack();
  await scanIn(1);
  ageJig(1, 13);
  await scanOut(1);
  const { data } = await api('GET', '/api/keeping/logs?jig=JIG-01', adminToken);
  assert.ok(data.total >= 2);
  assert.ok(data.logs.map(l => l.action).includes('IN'));
  assert.ok(data.logs.map(l => l.action).includes('OUT'));
});

test('role matrix: operator may scan but not settings or master data', async () => {
  await setRack();
  const opScan = await api('POST', '/api/keeping/scan', operatorToken, { jigId: 'JIG-01', operator: 'Op', wo_full: TEST_WO });
  assert.equal(opScan.data.ok, true);
  ageJig(1, 13);
  const opOut = await api('POST', '/api/keeping/scan', operatorToken, { jigId: 'JIG-01', operator: 'Op' });
  assert.equal(opOut.data.ok, true);
  const anon = await api('POST', '/api/keeping/scan', null, { jigId: 'JIG-01' });
  assert.equal(anon.status, 401);
  const opSet = await api('PUT', '/api/keeping/settings', operatorToken, { ...DEFAULTS });
  assert.equal(opSet.status, 403);
  for (const p of ['/api/products', '/api/wo-orders', '/api/warehouse-flows']) {
    assert.equal((await api('GET', p, operatorToken)).status, 403);
  }
  for (const p of ['/api/rack/products', '/api/rack/wo-orders']) {
    assert.equal((await api('GET', p, operatorToken)).status, 200);
  }
});

test('POST /api/users accepts only admin and operator roles', async () => {
  for (const role of ['supervisor', 'production', 'oqc', 'manager']) {
    const res = await api('POST', '/api/users', adminToken, { username: 'role_' + role, password: 'role12345', name: 'Role Test', role });
    assert.equal(res.status, 400);
  }
  const ok = await api('POST', '/api/users', adminToken, { username: 'role_operator', password: 'role12345', name: 'Role Operator', role: 'operator' });
  assert.equal(ok.status, 200);
});

test('valid unregistered WO format is accepted; invalid format is rejected', async () => {
  await setRack();
  const ok = await scanIn(1, { wo_full: 'WFG-2610-001-0002' });
  assert.equal(ok.data.ok, true);
  const st = await api('GET', '/api/keeping/state', adminToken);
  assert.equal(st.data.slots['L1-A1'].wo_full, 'WFG-2610-001-0002');
  await setRack();
  const bad = await scanIn(1, { wo_full: 'ABC' });
  assert.equal(bad.data.ok, false);
  assert.match(bad.data.message, /invalid format/);
});

test('IN without Work Order is rejected by the API', async () => {
  await setRack();
  const res = await api('POST', '/api/keeping/scan', adminToken, { jigId: 'JIG-01', operator: 'Budi', wo_full: undefined });
  assert.equal(res.status, 400);
  assert.equal(res.data.ok, false);
  assert.equal(res.data.type, 'wo_required');
  const st = await api('GET', '/api/keeping/state', adminToken);
  assert.equal(st.data.slots['L1-A1'], undefined);
});

test('non-numeric Jig codes are rejected', async () => {
  await setRack();
  const res = await api('POST', '/api/keeping/scan', adminToken, { jigId: 'JIG-ALLOW-1', operator: 'Budi' });
  assert.equal(res.status, 400);
  assert.equal(res.data.type, 'need_numeric_jig');
});

test('JIG-1 normalizes to JIG-01; rescan targets the same Jig for OUT', async () => {
  await setRack();
  const in1 = await scanIn(1, { jigId: 'JIG-1' });
  assert.equal(in1.data.jigId, 'JIG-01');
  const again = await api('POST', '/api/keeping/scan', adminToken, { jigId: 'JIG-1', operator: 'Budi' });
  assert.equal(again.data.type, 'not_ready');
});

test('explicit slot parameter must match the Jig home slot', async () => {
  await setRack();
  await resetSeq(2, 1);
  const mismatch = await scanIn(2, { slot: 'A1' });
  assert.equal(mismatch.data.type, 'slot_mismatch');
  const ok = await scanIn(2, { slot: 'A2' });
  assert.equal(ok.data.key, 'L1-A2');
});

test('lowering max below an occupied tag is rejected', async () => {
  await setRack();
  await resetSeq(42, 42);
  const occupied = await scanIn(42);
  assert.equal(occupied.data.key, 'L7-B3');
  const res = await api('PUT', '/api/keeping/settings', adminToken, { ...DEFAULTS, maxJigs: 40 });
  assert.equal(res.status, 409);
  assert.match(res.data.error, /Tag 42/);
  await setRack();
});

test('sequence wraps JIG-42 → JIG-01 after both IN and OUT', async () => {
  await setRack();
  await resetSeq(42, 42);
  const inRes = await scanIn(42);
  assert.equal(inRes.data.nextInTag, 1);
  ageJig(42, 13);
  const outRes = await scanOut(42);
  assert.equal(outRes.data.nextOutTag, 1);
});

test('defaults expose strict sequence (append/no toggle removed)', async () => {
  await setRack();
  const st = await api('GET', '/api/keeping/state', adminToken);
  assert.equal(st.data.settings.putMode, 'append');
  assert.equal(st.data.settings.strictMapping, true);
  assert.equal(st.data.nextInTag, 1);
});

test('admin correction edits WO, time, operator, and product with audit log', async () => {
  await setRack();
  await scanIn(1);
  const newTime = new Date(Date.now() - 5 * 3600000).toISOString();
  const cases = [
    { action: 'ubah_wo', value: 'WFG-2610-001-0009' },
    { action: 'ubah_waktu', value: newTime },
    { action: 'ubah_operator', value: 'Admin Koreksi' },
    { action: 'ubah_produk', value: '40' }
  ];
  for (const c of cases) {
    const res = await api('POST', '/api/keeping/correction', adminToken, { key: 'L1-A1', ...c, reason: 'Data scan salah' });
    assert.equal(res.data.ok, true, c.action);
  }
  const st = await api('GET', '/api/keeping/state', adminToken);
  const slot = st.data.slots['L1-A1'];
  assert.equal(slot.wo_full, 'WFG-2610-001-0009');
  assert.equal(slot.startTime, newTime);
  assert.equal(slot.operator, 'Admin Koreksi');
  assert.equal(slot.productCount, 40);
  const logs = await api('GET', '/api/keeping/logs?action=CORRECTION', adminToken);
  assert.equal(logs.data.total, 4);
  assert.match(logs.data.logs[0].reason, /KOREKSI \(ubah_produk\)/);
  const inLogs = await api('GET', '/api/keeping/logs?action=IN&jig=JIG-01', adminToken);
  const changedIn = inLogs.data.logs.find(l => l.timestamp === newTime);
  assert.ok(changedIn, 'originating IN log must be updated');
  assert.equal(changedIn.wo_full, 'WFG-2610-001-0009');
  assert.equal(changedIn.productCount, 40);
  assert.equal(changedIn.operator, 'Admin Koreksi');
});

test('admin correction can rescan the correct Jig on a slot', async () => {
  await setRack();
  await scanIn(1);
  const res = await api('POST', '/api/keeping/correction', adminToken, { key: 'L1-A1', action: 'scan_ulang', value: 'JIG-2', reason: 'QR terpindai salah' });
  assert.equal(res.data.ok, true);
  const st = await api('GET', '/api/keeping/state', adminToken);
  assert.equal(st.data.slots['L1-A1'].jigId, 'JIG-02');
  const inLogs = await api('GET', '/api/keeping/logs?action=IN&jig=JIG-02', adminToken);
  assert.ok(inLogs.data.total >= 1);
});

test('admin correction hapus logs Manual and advances OUT sequence', async () => {
  await setRack();
  await scanIn(1);
  const res = await api('POST', '/api/keeping/correction', adminToken, { key: 'L1-A1', action: 'hapus', reason: 'Jig rusak saat curing' });
  assert.equal(res.data.ok, true);
  assert.equal(res.data.nextOutTag, 2);
  const st = await api('GET', '/api/keeping/state', adminToken);
  assert.equal(st.data.slots['L1-A1'], undefined);
  assert.equal(st.data.nextOutTag, 2);
  const logs = await api('GET', '/api/keeping/logs?action=FORCE_OUT', adminToken);
  assert.match(logs.data.logs[0].reason, /KOREKSI \(Hapus\)/);
});

test('sequence reset requires a reason', async () => {
  const res = await api('POST', '/api/keeping/sequence/reset', adminToken, { inTag: 1, outTag: 1 });
  assert.equal(res.status, 400);
  assert.match(res.data.error, /reason/);
});
