const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

// STOCK_FG_DB_PATH lets the test suite use its own temp DB file, separate
// from the production stock_fg.db (see test/keeping.test.js).
const dbPath = process.env.STOCK_FG_DB_PATH || path.join(__dirname, 'stock_fg.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'operator',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    model TEXT UNIQUE NOT NULL,
    part_name TEXT NOT NULL,
    part_number TEXT NOT NULL,
    qty_per_box INTEGER NOT NULL DEFAULT 50,
    min_stock INTEGER DEFAULT 100,
    max_stock INTEGER DEFAULT 5000,
    is_active INTEGER DEFAULT 1,
    color TEXT DEFAULT '#4facfe',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

`);

// ── Keeping: PU Drying Rack Control ──
// One physical rack with layer_count layers. Slots per layer = slot_rows x
// slot_cols. One jig occupies one slot until it meets the holding-time
// standard (standard_hours). Tables keep the rack_ prefix because they belong
// to the physical rack; all tray-facing columns/API fields are now jig.
db.exec(`
  CREATE TABLE IF NOT EXISTS rack_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    standard_hours REAL NOT NULL DEFAULT 12,
    product_per_jig INTEGER NOT NULL DEFAULT 42,
    slot_rows INTEGER NOT NULL DEFAULT 2,
    slot_cols INTEGER NOT NULL DEFAULT 3,
    layer_count INTEGER NOT NULL DEFAULT 7,
    max_jigs INTEGER NOT NULL DEFAULT 42
  );
  CREATE TABLE IF NOT EXISTS rack_slots (
    key TEXT PRIMARY KEY,
    layer INTEGER NOT NULL,
    row_letter TEXT NOT NULL,
    col INTEGER NOT NULL,
    jig_id TEXT NOT NULL,
    start_time TEXT NOT NULL,
    operator TEXT,
    product_count INTEGER,
    wo_full TEXT,
    model TEXT,
    in_log_id TEXT
  );
  CREATE TABLE IF NOT EXISTS rack_logs (
    id TEXT PRIMARY KEY,
    action TEXT NOT NULL,
    layer INTEGER,
    slot TEXT,
    jig_id TEXT,
    operator TEXT,
    timestamp TEXT NOT NULL,
    elapsed_ms INTEGER,
    met_standard INTEGER,
    product_count INTEGER,
    wo_full TEXT,
    model TEXT,
    reason TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_rack_logs_timestamp ON rack_logs(timestamp);
`);
const JIG_ROW_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X'];
const LEGACY_ROW_LETTERS = ['FR', 'RR', 'CR', 'DR', 'ER', 'GR', 'HR', 'IR', 'JR', 'KR', 'LR', 'MR', 'NR', 'OR', 'PR', 'QR', 'SR', 'TR', 'UR', 'VR', 'WR', 'XR', 'YR', 'ZR'];
function rackColumns(table) {
  try { return new Set(db.prepare('PRAGMA table_info(' + table + ')').all().map(r => r.name)); }
  catch (e) { return new Set(); }
}
function addRackColumn(table, col, def) {
  if (!rackColumns(table).has(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
}
function normalizeJigIdDb(raw) {
  const t = String(raw || '').trim().toUpperCase();
  if (!t) return '';
  const m = t.match(/^(?:TRAY|JIG)-0*(\d+)$/);
  if (m) return 'JIG-' + m[1].padStart(2, '0');
  return t.replace(/^TRAY-/, 'JIG-');
}
function migrateLegacyPosition(oldLetter, oldCol) {
  const s = String(oldLetter || '').trim().toUpperCase();
  const c = parseInt(oldCol, 10);
  if (!Number.isFinite(c) || c < 1) throw new Error('Invalid legacy column: ' + oldCol);
  // Very old grid used A/B (2x5): A1-A5 front, A6-A10 and B rear.
  if (s === 'A') return c > 5 ? { row: 'B', col: c - 5 } : { row: 'A', col: c };
  if (s === 'B') return { row: 'B', col: c };
  const legacyIdx = LEGACY_ROW_LETTERS.indexOf(s);
  if (legacyIdx >= 0) return { row: JIG_ROW_LETTERS[legacyIdx], col: c };
  const newIdx = JIG_ROW_LETTERS.indexOf(s);
  if (newIdx >= 0) return { row: JIG_ROW_LETTERS[newIdx], col: c };
  throw new Error('Unsupported legacy row letter: ' + oldLetter);
}
function migrateLegacySlotLabel(raw) {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return raw;
  const m = s.match(/^(?:R\d+-)?([A-Z]{1,2})(\d+)$/);
  if (!m) return s;
  const pos = migrateLegacyPosition(m[1], m[2]);
  return pos.row + pos.col;
}
function migrateRackToJig() {
  const slotCols = rackColumns('rack_slots');
  const logCols = rackColumns('rack_logs');
  const setCols = rackColumns('rack_settings');
  const legacy = ['tray_id', 'rack'].some(c => slotCols.has(c) || logCols.has(c)) ||
    ['rack_count', 'max_trays', 'product_per_tray'].some(c => setCols.has(c));

  if (legacy) {
    db.transaction(() => {
      for (const idx of [
        'idx_rack_slots_tray', 'idx_rack_slots_rack', 'idx_rack_slots_jig', 'idx_rack_slots_layer',
        'ux_rack_slots_tray', 'ux_rack_slots_jig',
        'idx_rack_logs_rack', 'idx_rack_logs_tray', 'idx_rack_logs_layer', 'idx_rack_logs_jig'
      ]) db.exec('DROP INDEX IF EXISTS ' + idx);

      if (slotCols.has('tray_id')) db.exec('ALTER TABLE rack_slots RENAME COLUMN tray_id TO jig_id');
      if (slotCols.has('rack')) db.exec('ALTER TABLE rack_slots RENAME COLUMN rack TO layer');
      if (logCols.has('tray_id')) db.exec('ALTER TABLE rack_logs RENAME COLUMN tray_id TO jig_id');
      if (logCols.has('rack')) db.exec('ALTER TABLE rack_logs RENAME COLUMN rack TO layer');
      if (setCols.has('product_per_tray')) db.exec('ALTER TABLE rack_settings RENAME COLUMN product_per_tray TO product_per_jig');
      if (setCols.has('rack_count')) db.exec('ALTER TABLE rack_settings RENAME COLUMN rack_count TO layer_count');
      if (setCols.has('max_trays')) db.exec('ALTER TABLE rack_settings RENAME COLUMN max_trays TO max_jigs');

      addRackColumn('rack_slots', 'layer', 'INTEGER');
      addRackColumn('rack_slots', 'jig_id', 'TEXT');
      addRackColumn('rack_logs', 'layer', 'INTEGER');
      addRackColumn('rack_logs', 'jig_id', 'TEXT');
      addRackColumn('rack_settings', 'product_per_jig', 'INTEGER DEFAULT 42');
      addRackColumn('rack_settings', 'layer_count', 'INTEGER DEFAULT 7');
      addRackColumn('rack_settings', 'max_jigs', 'INTEGER DEFAULT 42');

      const usedKeys = new Set();
      const usedJigs = new Set();
      const updSlot = db.prepare('UPDATE rack_slots SET key=?, layer=?, row_letter=?, col=?, jig_id=? WHERE key=?');
      for (const r of db.prepare('SELECT key, layer, row_letter, col, jig_id FROM rack_slots').all()) {
        const layer = parseInt(r.layer, 10);
        if (!Number.isFinite(layer) || layer < 1) throw new Error('Invalid legacy layer for slot ' + r.key);
        const pos = migrateLegacyPosition(r.row_letter, r.col);
        const key = 'L' + layer + '-' + pos.row + pos.col;
        const jigId = normalizeJigIdDb(r.jig_id);
        if (!jigId) throw new Error('Empty jig id for slot ' + r.key);
        if (usedKeys.has(key)) throw new Error('Slot collision during migration: ' + key);
        if (usedJigs.has(jigId)) throw new Error('Duplicate jig id during migration: ' + jigId);
        usedKeys.add(key); usedJigs.add(jigId);
        updSlot.run(key, layer, pos.row, pos.col, jigId, r.key);
      }

      const updLog = db.prepare('UPDATE rack_logs SET layer=?, slot=?, jig_id=? WHERE id=?');
      for (const l of db.prepare('SELECT id, layer, slot, jig_id FROM rack_logs').all()) {
        const layer = l.layer == null || l.layer === '' ? null : parseInt(l.layer, 10);
        updLog.run(Number.isFinite(layer) ? layer : null, migrateLegacySlotLabel(l.slot), normalizeJigIdDb(l.jig_id), l.id);
      }

      db.exec("UPDATE rack_settings SET product_per_jig = 42 WHERE product_per_jig IS NULL OR product_per_jig <= 0");
      db.exec("UPDATE rack_settings SET layer_count = 7 WHERE layer_count IS NULL OR layer_count < 1");
      db.exec("UPDATE rack_settings SET max_jigs = 42 WHERE max_jigs IS NULL OR max_jigs < 1");
    })();
  }

  addRackColumn('rack_slots', 'layer', 'INTEGER');
  addRackColumn('rack_slots', 'jig_id', 'TEXT');
  addRackColumn('rack_slots', 'wo_full', 'TEXT');
  addRackColumn('rack_slots', 'model', 'TEXT');
  addRackColumn('rack_slots', 'in_log_id', 'TEXT');
  addRackColumn('rack_logs', 'layer', 'INTEGER');
  addRackColumn('rack_logs', 'jig_id', 'TEXT');
  addRackColumn('rack_logs', 'wo_full', 'TEXT');
  addRackColumn('rack_logs', 'model', 'TEXT');
  addRackColumn('rack_settings', 'product_per_jig', 'INTEGER DEFAULT 42');
  addRackColumn('rack_settings', 'layer_count', 'INTEGER DEFAULT 7');
  addRackColumn('rack_settings', 'max_jigs', 'INTEGER DEFAULT 42');

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_rack_slots_jig ON rack_slots(jig_id);
    CREATE INDEX IF NOT EXISTS idx_rack_slots_layer ON rack_slots(layer);
    CREATE UNIQUE INDEX IF NOT EXISTS ux_rack_slots_jig ON rack_slots(jig_id);
    CREATE INDEX IF NOT EXISTS idx_rack_logs_layer ON rack_logs(layer);
    CREATE INDEX IF NOT EXISTS idx_rack_logs_jig ON rack_logs(jig_id);
  `);
}
migrateRackToJig();
try { db.exec(`ALTER TABLE rack_logs ADD COLUMN reason TEXT`); } catch (e) {}
db.prepare(`
  INSERT OR IGNORE INTO rack_settings (id, standard_hours, product_per_jig, slot_rows, slot_cols, layer_count, max_jigs)
  VALUES (1, 12, 42, 2, 3, 7, 42)
`).run();

// Seed default users ONCE only (never overwrite, so password changes survive restarts)
for (const [username, pass, name, role] of [
  ['admin', 'admin123', 'Administrator WFG', 'admin'],
  ['operator', 'operator123', 'Operator Gudang', 'operator']
]) {
  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (!exists) {
    db.prepare('INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)')
      .run(username, bcrypt.hashSync(pass, 10), name, role);
  }
}
// Two-role system: normalize any legacy role to operator (accounts are kept).
try { db.exec(`UPDATE users SET role = 'operator' WHERE role NOT IN ('admin', 'operator')`); } catch (e) {}

// Migrasi kolom warna garis chart + backfill palet (khusus DB lama)
try { db.exec(`ALTER TABLE products ADD COLUMN color TEXT;`); } catch (e) {}
try {
  const PALETTE_FILL = ['#00f2fe', '#4facfe', '#10b981', '#f59e0b', '#ef4444', '#a78bfa', '#f472b6', '#34d399'];
  const noColor = db.prepare(`SELECT id FROM products WHERE color IS NULL OR color = '' ORDER BY id`).all();
  const upd = db.prepare(`UPDATE products SET color = ? WHERE id = ?`);
  noColor.forEach((r, i) => upd.run(PALETTE_FILL[i % PALETTE_FILL.length], r.id));
} catch (e) {}

// Default products seed ONLY when the table is still empty (fresh install).
const products = [
  { model: 'D52-01', name: 'COMMUNICATION CONTROL UNIT ASSY', partNo: 'D52-H5810-01-00-80', qty: 50 },
  { model: 'D52-02', name: 'COMMUNICATION CONTROL UNIT ASSY', partNo: 'D52-H5810-02-00-80', qty: 50 },
  { model: 'D52-03', name: 'COMMUNICATION CONTROL UNIT ASSY', partNo: 'D52-H5810-03-00-80', qty: 50 },
  { model: 'DH7-00', name: 'COMMUNICATION CONTROL UNIT ASSY', partNo: 'DH7-H5810-00-00-80', qty: 50 },
  { model: 'BKJ-00', name: 'COMMUNICATION CONTROL UNIT ASSY', partNo: 'BKJ-H5810-00-00-80', qty: 50 }
];
const PALETTE = ['#00f2fe', '#4facfe', '#10b981', '#f59e0b', '#ef4444'];
if (db.prepare('SELECT COUNT(*) AS c FROM products').get().c === 0) {
  const insertProd = db.prepare(`
    INSERT INTO products (model, part_name, part_number, qty_per_box, min_stock, max_stock, is_active, color)
    VALUES (?, ?, ?, ?, 100, 5000, 1, ?)
  `);
  products.forEach((p, idx) => {
    try { insertProd.run(p.model, p.name, p.partNo, p.qty, PALETTE[idx % PALETTE.length]); } catch (e) {}
  });
}

// ── Work Order master ──
db.exec(`
  CREATE TABLE IF NOT EXISTS wo_orders (
    no TEXT PRIMARY KEY,
    customer TEXT,
    model TEXT,
    qty_plan INTEGER,
    qty_actual_ok INTEGER DEFAULT 0,
    qty_ng INTEGER DEFAULT 0,
    ng_fail_function INTEGER DEFAULT 0,
    ng_over_current INTEGER DEFAULT 0,
    ng_pu_not_curing INTEGER DEFAULT 0,
    ng_others INTEGER DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'OPEN',
    reason TEXT NOT NULL DEFAULT '',
    created_by TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_wo_orders_status ON wo_orders(status);
`);
try { db.exec(`ALTER TABLE wo_orders ADD COLUMN qty_actual_ok INTEGER DEFAULT 0`); } catch (e) {}
try { db.exec(`ALTER TABLE wo_orders ADD COLUMN qty_ng INTEGER DEFAULT 0`); } catch (e) {}
try { db.exec(`ALTER TABLE wo_orders ADD COLUMN ng_fail_function INTEGER DEFAULT 0`); } catch (e) {}
try { db.exec(`ALTER TABLE wo_orders ADD COLUMN ng_over_current INTEGER DEFAULT 0`); } catch (e) {}
try { db.exec(`ALTER TABLE wo_orders ADD COLUMN ng_pu_not_curing INTEGER DEFAULT 0`); } catch (e) {}
try { db.exec(`ALTER TABLE wo_orders ADD COLUMN ng_others INTEGER DEFAULT 0`); } catch (e) {}

// ── System Config (anti-hardcode: runtime-tunable parameters) ──
db.exec(`
  CREATE TABLE IF NOT EXISTS sys_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT '',
    updated_by TEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS warehouse_flows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    from_code TEXT NOT NULL,
    to_code TEXT NOT NULL,
    action_label TEXT NOT NULL DEFAULT '',
    roles_csv TEXT NOT NULL DEFAULT '',
    UNIQUE(from_code, to_code)
  );
`);
const SYS_DEFAULTS = [
  ['auth.jwt_ttl_hours', '24'],
  ['auth.bcrypt_rounds', '10'],
  ['auth.password_min', '6'],
  ['ratelimit.login_max', '20'],
  ['ratelimit.login_window_ms', '300000'],
  ['ratelimit.scan_max', '20'],
  ['ratelimit.scan_window_ms', '10000'],
  ['backup.keep', '7'],
  ['backup.interval_hours', '24'],
  ['rack.put_mode', 'append'],
  ['rack.strict_mapping', '1'],
  ['rack.next_in_tag', '1'],
  ['rack.next_out_tag', '1'],
];
for (const [k, v] of SYS_DEFAULTS) {
  try { db.prepare(`INSERT OR IGNORE INTO sys_config (key, value) VALUES (?, ?)`).run(k, v); } catch (e) {}
}
try {
  const ids = db.prepare('SELECT jig_id FROM rack_slots').all()
    .map(r => parseInt(String(r.jig_id || '').replace(/^JIG-/, ''), 10))
    .filter(n => Number.isFinite(n) && n > 0);
  if (ids.length) {
    const s = db.prepare('SELECT slot_rows, slot_cols, layer_count, max_jigs FROM rack_settings WHERE id = 1').get();
    const cap = (s && s.max_jigs > 0 ? s.max_jigs : (s ? s.layer_count * s.slot_rows * s.slot_cols : 42)) || 42;
    const nextIn = Math.max(...ids) % cap + 1;
    const nextOut = Math.min(...ids);
    db.prepare("UPDATE sys_config SET value = ? WHERE key = 'rack.next_in_tag'").run(String(nextIn));
    db.prepare("UPDATE sys_config SET value = ? WHERE key = 'rack.next_out_tag'").run(String(nextOut));
  }
} catch (e) {}
try { db.exec(`DELETE FROM sys_config WHERE key = 'rack.rr_bypass'`); } catch (e) {}
const FLOW_SEED = [
  ['CURING_AREA', 'PRODUCTION', 'Curing OUT', 'admin,operator'],
];
try { db.exec(`UPDATE warehouse_flows SET action_label='Curing OUT' WHERE from_code='CURING_AREA' AND action_label='Rack Keeping OUT'`); } catch (e) {}
try { db.exec(`UPDATE warehouse_flows SET roles_csv='admin,operator' WHERE from_code='CURING_AREA' AND to_code='PRODUCTION'`); } catch (e) {}
for (const [f, t, label, roles] of FLOW_SEED) {
  try { db.prepare(`INSERT OR IGNORE INTO warehouse_flows (from_code, to_code, action_label, roles_csv) VALUES (?, ?, ?, ?)`).run(f, t, label, roles); } catch (e) {}
}

module.exports = db;
