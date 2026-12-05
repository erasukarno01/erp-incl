// SYSTEM CONFIG (anti-hardcode runtime tunables, cached in memory).
// Moved verbatim from server.js — behavior unchanged.
const db = require('../../db');

const sysCfgCache = new Map();
function getCfg(key, def) {
  if (sysCfgCache.has(key)) return sysCfgCache.get(key);
  try {
    const row = db.prepare('SELECT value FROM sys_config WHERE key = ?').get(key);
    const v = row ? row.value : def;
    sysCfgCache.set(key, v);
    return v;
  } catch (e) { return def; }
}
function getCfgInt(key, def) {
  const n = parseInt(getCfg(key, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : def;
}
function setCfg(key, value, by) {
  db.prepare(`INSERT INTO sys_config (key, value, updated_by, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = CURRENT_TIMESTAMP`).run(key, String(value), by || null);
  sysCfgCache.set(key, String(value));
}
function flowAllowed(from, to, role) {
  const row = db.prepare('SELECT roles_csv FROM warehouse_flows WHERE from_code = ? AND to_code = ?').get(from, to);
  if (!row) return false;
  return String(row.roles_csv).split(',').map(s => s.trim().toLowerCase()).includes(String(role || '').toLowerCase());
}
module.exports = { getCfg, getCfgInt, setCfg, flowAllowed };
