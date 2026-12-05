// Rack curing-cycle pairing tests: pure function + /api/keeping/cycles.
// Uses its own temp DB (pattern copied from keeping.test.js).

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const tmpDb = path.join(os.tmpdir(), 'sim-cycles-test-' + process.pid + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '.db');
process.env.STOCK_FG_DB_PATH = tmpDb;
process.env.SKIP_BACKUP = '1';
process.env.JWT_SECRET = 'test-secret-cycles-that-is-long-enough-32';
process.env.PORT = '0';

const { pairRackCycles } = require('../src/lib/rack');

function log(id, action, jig, wo, ts, extra) {
  return { id, action, layer: 4, slot: 'A1', jig_id: jig, operator: 'Op', timestamp: ts,
    elapsed_ms: null, met_standard: null, product_count: 42, wo_full: wo, model: 'M1', ...(extra || {}) };
}

test('pairing groups by (Jig, WO): same Jig different WO = separate cycles', () => {
  const rows = [
    log('1', 'IN', 'JIG-37', 'WO-A', '2026-10-05T00:30:00.000Z'),
    log('2', 'OUT', 'JIG-37', 'WO-A', '2026-10-05T13:00:00.000Z', { elapsed_ms: 45000000, met_standard: 1 }),
    log('3', 'IN', 'JIG-37', 'WO-B', '2026-10-05T14:00:00.000Z'),
    log('4', 'FORCE_OUT', 'JIG-37', 'WO-B', '2026-10-05T15:00:00.000Z', { elapsed_ms: 3600000, met_standard: 0 }),
  ];
  const cs = pairRackCycles(rows, { now: Date.parse('2026-10-05T16:00:00.000Z'), standardHours: 12 });
  assert.equal(cs.length, 2);
  const a = cs.find((c) => c.wo === 'WO-A');
  const b = cs.find((c) => c.wo === 'WO-B');
  assert.ok(a && b);
  assert.equal(a.status, 'Meets standard');
  assert.equal(a.durationMs, 45000000);
  assert.equal(b.status, 'Manual');
});

test('open IN without OUT becomes Still curing; OUT without IN becomes Orphan', () => {
  const now = Date.parse('2026-10-05T16:00:00.000Z');
  const cs = pairRackCycles([
    log('1', 'IN', 'JIG-41', 'WO-C', '2026-10-05T08:00:00.000Z'),
    log('2', 'OUT', 'JIG-99', null, '2026-10-05T12:00:00.000Z', { elapsed_ms: 3600000, met_standard: 0 }),
  ], { now, standardHours: 12 });
  assert.equal(cs.length, 2);
  const open = cs.find((c) => c.jigId === 'JIG-41');
  assert.equal(open.status, 'Still curing');
  assert.equal(open.durationMs, now - Date.parse('2026-10-05T08:00:00.000Z'));
  assert.equal(open.outTime, null);
  const orphan = cs.find((c) => c.jigId === 'JIG-99');
  assert.equal(orphan.status, 'Orphan');
  assert.equal(orphan.inTime, null);
});

test('same Jig+WO reused twice pairs FIFO chronologically', () => {
  const rows = [
    log('1', 'IN', 'JIG-50', 'WO-D', '2026-10-05T01:00:00.000Z'),
    log('2', 'OUT', 'JIG-50', 'WO-D', '2026-10-05T14:00:00.000Z', { elapsed_ms: 46800000, met_standard: 1 }),
    log('3', 'IN', 'JIG-50', 'WO-D', '2026-10-05T15:00:00.000Z'),
    log('4', 'OUT', 'JIG-50', 'WO-D', '2026-10-05T16:00:00.000Z', { elapsed_ms: 3600000, met_standard: 0 }),
  ];
  const cs = pairRackCycles(rows, { now: Date.parse('2026-10-05T17:00:00.000Z'), standardHours: 12 });
  assert.equal(cs.length, 2);
  assert.equal(cs[0].status, 'Meets standard');
  assert.equal(cs[0].inTime, '2026-10-05T01:00:00.000Z');
  assert.equal(cs[1].status, 'Below standard');
  assert.equal(cs[1].inTime, '2026-10-05T15:00:00.000Z');
});

test('WO-less Jigs group per Jig', () => {
  const cs = pairRackCycles([
    log('1', 'IN', 'JIG-X1', null, '2026-10-05T08:00:00.000Z'),
    log('2', 'OUT', 'JIG-X1', null, '2026-10-05T21:00:00.000Z', { elapsed_ms: 46800000, met_standard: 1 }),
  ], { now: Date.parse('2026-10-05T22:00:00.000Z'), standardHours: 12 });
  assert.equal(cs.length, 1);
  assert.equal(cs[0].wo, null);
  assert.equal(cs[0].status, 'Meets standard');
});

// ── API ──
const { server } = require('../server');
const db = require('../db');

function baseUrl() {
  return 'http://127.0.0.1:' + server.address().port;
}

let adminToken = '';
async function login() {
  const res = await fetch(baseUrl() + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  return (await res.json()).token;
}
async function api(method, urlPath, body) {
  const res = await fetch(baseUrl() + urlPath, {
    method, headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + adminToken },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

test.before(async () => {
  if (!server.listening) await new Promise((r) => server.once('listening', r));
  adminToken = await login();
  const ins = db.prepare(`INSERT INTO rack_logs (id, action, layer, slot, jig_id, operator, timestamp, elapsed_ms, met_standard, product_count, wo_full, model) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  // Closed Meets (Jig+WO pair)
  ins.run('cy1', 'IN', 4, 'A1', 'JIG-37', 'Budi', '2026-10-05T00:30:00.000Z', null, null, 42, 'WSA2610-001', 'D52-01');
  ins.run('cy2', 'OUT', 4, 'A1', 'JIG-37', 'Ani', '2026-10-05T13:00:00.000Z', 45000000, 1, 42, 'WSA2610-001', 'D52-01');
  // Same Jig, different WO → separate Manual cycle
  ins.run('cy3', 'IN', 4, 'A1', 'JIG-37', 'Budi', '2026-10-05T14:00:00.000Z', null, null, 42, 'WSA2610-002', 'D52-01');
  ins.run('cy4', 'FORCE_OUT', 4, 'A1', 'JIG-37', 'Admin', '2026-10-05T15:00:00.000Z', 3600000, 0, 42, 'WSA2610-002', 'D52-01');
  // Open cycle
  ins.run('cy5', 'IN', 5, 'A1', 'JIG-41', 'Cici', '2026-10-05T08:00:00.000Z', null, null, 42, 'WSA2610-003', 'D52-02');
  // Cross-midnight pair: IN on 10-04, OUT on 10-05
  ins.run('cy6', 'IN', 5, 'A2', 'JIG-60', 'Dodo', '2026-10-04T10:00:00.000Z', null, null, 42, 'WSA2610-010', 'D52-03');
  ins.run('cy7', 'OUT', 5, 'A2', 'JIG-60', 'Eka', '2026-10-05T02:00:00.000Z', 57600000, 1, 42, 'WSA2610-010', 'D52-03');
  // Fully on 10-04
  ins.run('cy8', 'IN', 5, 'A3', 'JIG-61', 'Dodo', '2026-10-04T09:00:00.000Z', null, null, 42, 'WSA2610-011', 'D52-03');
  ins.run('cy9', 'OUT', 5, 'A3', 'JIG-61', 'Eka', '2026-10-04T22:00:00.000Z', 46800000, 1, 42, 'WSA2610-011', 'D52-03');
});

test.after(() => {
  server.close();
  for (const suffix of ['', '-wal', '-shm']) {
    try { fs.unlinkSync(tmpDb + suffix); } catch (e) { /* ignore */ }
  }
});

test('GET /api/keeping/cycles pairs IN→OUT per (Jig, WO) with summary', async () => {
  const { status, data } = await api('GET', '/api/keeping/cycles?date=2026-10-05');
  assert.equal(status, 200);
  assert.equal(data.cycles.length, 4);
  const meets = data.cycles.find((c) => c.wo === 'WSA2610-001');
  assert.equal(meets.status, 'Meets standard');
  assert.equal(meets.slot, 'L4-A1');
  assert.equal(meets.inBy, 'Budi');
  assert.equal(meets.outBy, 'Ani');
  const manual = data.cycles.find((c) => c.wo === 'WSA2610-002');
  assert.equal(manual.status, 'Manual');
  const open = data.cycles.find((c) => c.jigId === 'JIG-41');
  assert.equal(open.status, 'Still curing');
  assert.equal(open.outTime, null);
  assert.equal(data.summary.total, 4);
  assert.equal(data.summary.completed, 3);
  assert.equal(data.summary.stillCuring, 1);
  assert.equal(data.summary.manual, 1);
  assert.equal(data.summary.belowStandard, 0);
});

test('GET /api/keeping/cycles rejects invalid date', async () => {
  const { status } = await api('GET', '/api/keeping/cycles?date=nope');
  assert.equal(status, 400);
});

test('range: cycles touching either edge day are included', async () => {
  const one = await api('GET', '/api/keeping/cycles?from=2026-10-05&to=2026-10-05');
  assert.equal(one.status, 200);
  assert.equal(one.data.cycles.length, 4);
  assert.ok(one.data.cycles.some((c) => c.jigId === 'JIG-60'));
  assert.ok(!one.data.cycles.some((c) => c.jigId === 'JIG-61'));
  const other = await api('GET', '/api/keeping/cycles?from=2026-10-04&to=2026-10-04');
  assert.equal(other.status, 200);
  assert.equal(other.data.cycles.length, 2);
  const both = await api('GET', '/api/keeping/cycles?from=2026-10-04&to=2026-10-05');
  assert.equal(both.status, 200);
  assert.equal(both.data.cycles.length, 5);
  assert.equal(both.data.summary.completed, 4);
});

test('range validation: reversed and over-wide ranges rejected', async () => {
  const rev = await api('GET', '/api/keeping/cycles?from=2026-10-05&to=2026-10-01');
  assert.equal(rev.status, 400);
  const wide = await api('GET', '/api/keeping/cycles?from=2026-01-01&to=2026-12-31');
  assert.equal(wide.status, 400);
});
