// Reset PU Rack transactions by date (one-off cleanup tool).
// Deletes active slots (rack_slots) + history (rack_logs) whose UTC date
// prefix matches --dates. DRY-RUN by default; pass --yes to actually delete.
// Always writes a full DB backup first.
//
// Usage on the server:
//   node scripts/rack-reset.js --dates 2026-10-02,2026-10-03   (preview only)
//   node scripts/rack-reset.js --dates 2026-10-02,2026-10-03 --yes   (execute)
//   node scripts/rack-reset.js --db C:\path\to\stock_fg.db --dates ... [--yes]
//   node scripts/rack-reset.js --all          (preview full wipe)
//   node scripts/rack-reset.js --all --yes    (wipe ALL slots + logs)
//
// NOTE: timestamps are stored in UTC ISO format. "Today/yesterday" here
// means UTC dates unless you pass --dates explicitly.
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

function arg(name, def) {
  const i = process.argv.indexOf('--' + name);
  if (i === -1 || i + 1 >= process.argv.length) return def;
  return process.argv[i + 1];
}
const YES = process.argv.includes('--yes');
const ALL = process.argv.includes('--all'); // wipe ALL rack slots + logs (no date filter)

function utcDay(offset) {
  const d = new Date(Date.now() - offset * 86400000);
  return d.toISOString().slice(0, 10);
}

const dbPath = path.resolve(arg('db', process.env.STOCK_FG_DB_PATH || path.join(__dirname, '..', 'stock_fg.db')));
const dates = String(arg('dates', utcDay(0) + ',' + utcDay(1))).split(',').map((s) => s.trim()).filter(Boolean);
if (!dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) {
  console.error('Invalid --dates. Expected YYYY-MM-DD,YYYY-MM-DD, got: ' + dates.join(','));
  process.exit(2);
}
if (!fs.existsSync(dbPath)) {
  console.error('DB file not found: ' + dbPath);
  process.exit(2);
}

const db = new Database(dbPath);
db.pragma('busy_timeout = 5000'); // wait up to 5s if the running server holds a write lock
const placeholders = dates.map(() => '?').join(',');
const filter = ALL ? '' : `WHERE substr(%COL%,1,10) IN (${placeholders})`;
const q = (table, col) => filter.replace('%COL%', col);
const args = ALL ? [] : dates;

function count(table, col) {
  return db.prepare(`SELECT COUNT(*) AS n FROM ${table} ${q(table, col)}`).get(...args).n;
}
function sample(table, col) {
  if (ALL) return [];
  return db.prepare(`SELECT substr(${col},1,10) AS d, COUNT(*) AS n FROM ${table} ${q(table, col)} GROUP BY d ORDER BY d`).all(...args);
}

const slotCount = count('rack_slots', 'start_time');
const logCount = count('rack_logs', 'timestamp');

console.log('DB: ' + dbPath);
console.log(ALL ? 'Scope: ALL rack data (no date filter)' : 'Dates (UTC): ' + dates.join(', '));
console.log('Would delete: ' + slotCount + ' active slot(s), ' + logCount + ' log row(s)');
for (const r of sample('rack_slots', 'start_time')) console.log('  slots ' + r.d + ': ' + r.n);
for (const r of sample('rack_logs', 'timestamp')) console.log('  logs  ' + r.d + ': ' + r.n);

if (!YES) {
  console.log('DRY-RUN: nothing deleted. Re-run with --yes to execute (a backup is written first).');
  db.close();
  process.exit(0);
}

// Full backup before touching anything.
const backupDir = path.join(__dirname, '..', 'backups');
fs.mkdirSync(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const scopeTag = ALL ? 'ALL' : dates.join('_');
const backupPath = path.join(backupDir, `rack-reset-${scopeTag}-${stamp}.db`);
console.log('Writing backup to ' + backupPath + ' ...');
db.backup(backupPath).then(() => {
  const tx = db.transaction(() => {
    const delSlots = db.prepare(`DELETE FROM rack_slots ${q('rack_slots', 'start_time')}`).run(...args);
    const delLogs = db.prepare(`DELETE FROM rack_logs ${q('rack_logs', 'timestamp')}`).run(...args);
    return { delSlots: delSlots.changes, delLogs: delLogs.changes };
  });
  const res = tx();
  console.log(`DONE: deleted ${res.delSlots} active slot(s) and ${res.delLogs} log row(s). Backup: ${backupPath}`);
  db.close();
}).catch((err) => {
  console.error('BACKUP FAILED, aborting (nothing deleted): ' + err.message);
  db.close();
  process.exit(1);
});
