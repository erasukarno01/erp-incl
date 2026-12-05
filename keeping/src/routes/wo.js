// WORK ORDER REGISTRY (read-only; WO records are provisioned by an external app).
const express = require('express');
const db = require('../../db');
const { getWo } = require('../lib/wo');
const { sendWoSheetPdf } = require('../lib/woSheetPdf');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Rack-only reference data: open WOs for scan validation and WO summary.
router.get('/api/rack/wo-orders', authenticateToken, (req, res) => {
  const rows = db.prepare(`SELECT no, model, status, qty_plan FROM wo_orders WHERE status = 'OPEN' ORDER BY created_at DESC`).all();
  res.json(rows);
});

router.get('/api/wo-orders', authenticateToken, requireAdmin, (req, res) => {
  const { status } = req.query;
  const whereSql = status ? ' WHERE status = ?' : '';
  const whereParams = status ? [String(status).toUpperCase()] : [];
  const total = db.prepare(`SELECT COUNT(*) AS c FROM wo_orders${whereSql}`).get(...whereParams).c;

  const limitRaw = req.query.limit;
  const limit = limitRaw ? Math.min(Math.max(parseInt(limitRaw, 10) || 0, 1), 5000) : null;
  const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
  let sql = `SELECT * FROM wo_orders${whereSql} ORDER BY created_at DESC`;
  const params = [...whereParams];
  if (limit) { sql += ' LIMIT ? OFFSET ?'; params.push(limit, offset); }

  const rows = db.prepare(sql).all(...params);
  res.set('X-Total-Count', String(total));
  res.json(rows);
});

router.get('/api/wo-orders/:no', authenticateToken, requireAdmin, (req, res) => {
  const row = getWo(req.params.no);
  if (!row) return res.status(404).json({ error: 'WO not found.' });
  res.json(row);
});

// WO master document (3-label A4 Work Order Sheet, matching Work_Order_Generator.html).
router.get('/api/wo-orders/:no/pdf', authenticateToken, requireAdmin, (req, res) => {
  const woNo = String(req.params.no || '').trim();
  const order = getWo(woNo);
  if (!order) return res.status(404).json({ error: 'WO not found.' });
  return sendWoSheetPdf(res, order, req.query);
});

module.exports = router;
