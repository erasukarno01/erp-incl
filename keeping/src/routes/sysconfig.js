// SYS CONFIG + FLOW MATRIX (rack settings are edited in the PU Rack panel).
const express = require('express');
const db = require('../../db');
const { setCfg } = require('../lib/sysconfig');
const { rearmBackupTimer } = require('../lib/backup');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/api/sys-config', authenticateToken, requireAdmin, (req, res) => {
  res.json(db.prepare('SELECT key, value, updated_by, updated_at FROM sys_config ORDER BY key ASC').all());
});

router.put('/api/sys-config', authenticateToken, requireAdmin, (req, res) => {
  const { configs } = req.body || {};
  if (!configs || typeof configs !== 'object') return res.status(400).json({ error: 'configs object is required.' });
  const allowed = new Set(db.prepare('SELECT key FROM sys_config').all().map(r => r.key));
  const updated = [];
  for (const [k, v] of Object.entries(configs)) {
    if (!allowed.has(k)) return res.status(400).json({ error: `Unknown config key: ${k}.` });
    setCfg(k, String(v ?? ''), req.user.name);
    updated.push(k);
  }
  if (updated.includes('backup.interval_hours')) rearmBackupTimer();
  res.json({ message: `Updated ${updated.length} setting(s).`, updated });
});

router.get('/api/warehouse-flows', authenticateToken, requireAdmin, (req, res) => {
  res.json(db.prepare('SELECT * FROM warehouse_flows ORDER BY id ASC').all());
});

router.post('/api/warehouse-flows', authenticateToken, requireAdmin, (req, res) => {
  const { from_code, to_code, action_label, roles_csv } = req.body || {};
  const f = String(from_code || '').trim().toUpperCase(), t = String(to_code || '').trim().toUpperCase();
  if (!f || !t) return res.status(400).json({ error: 'from_code and to_code are required.' });
  if (f === t) return res.status(400).json({ error: 'from_code and to_code must differ.' });
  try {
    const info = db.prepare('INSERT INTO warehouse_flows (from_code, to_code, action_label, roles_csv) VALUES (?, ?, ?, ?)')
      .run(f, t, String(action_label || `${f} → ${t}`), String(roles_csv || 'admin'));
    res.json({ message: `Flow ${f} → ${t} added.`, id: info.lastInsertRowid });
  } catch (err) {
    return res.status(400).json({ error: 'Flow already exists.' });
  }
});

router.delete('/api/warehouse-flows/:id', authenticateToken, requireAdmin, (req, res) => {
  const r = db.prepare('DELETE FROM warehouse_flows WHERE id = ?').run(req.params.id);
  if (!r.changes) return res.status(404).json({ error: 'Flow not found.' });
  res.json({ message: 'Flow deleted.' });
});

module.exports = router;
