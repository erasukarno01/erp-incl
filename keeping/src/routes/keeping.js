// KEEPING: PU Drying Rack Control + 3D visualization API.
const express = require('express');
const db = require('../../db');
const { setCfg, flowAllowed } = require('../lib/sysconfig');
const { validDay } = require('../lib/util');
const { resolveWo } = require('../lib/wo');
const {
  layerCount, maxJigs, rackRowLetters, gridOf,
  normalizeJigId, jigNumber,
  slotKeyFromGlobal, getRackSettings,
  getNextInTag, getNextOutTag, wrapTag, tagOfKey,
  getRackCycles, MAX_CYCLE_RANGE_DAYS,
  rackSlotToEntry, newRackLogId, insertRackLog,
} = require('../lib/rack');
const { authenticateToken, requireAdmin, requireShopFloor } = require('../middleware/auth');
const { rackScanRateLimit } = require('../middleware/rateLimit');

const router = express.Router();

function parseSlotInput(raw) {
  const s = String(raw || '').trim().toUpperCase();
  let m = s.match(/^L(\d+)-([A-Z])(\d+)$/);
  if (m) return { layer: parseInt(m[1], 10), row: m[2], col: parseInt(m[3], 10) };
  m = s.match(/^([A-Z])(\d+)$/);
  if (m) return { layer: null, row: m[1], col: parseInt(m[2], 10) };
  return null;
}
function slotKeyOf(layer, row, col) {
  return 'L' + layer + '-' + row + col;
}
function jigCode(tag) {
  return 'JIG-' + String(tag).padStart(2, '0');
}
function slotLabelOfSlot(row, col) {
  return row + col;
}

// ── KEEPING: PU Drying Rack Control (native PU Rack tab) ──
// Frontend: data-tab="rack" in public/index.html. JWT auth, no PIN.
// 1 physical rack, N layers, M rows × K columns of Jigs per layer.
// (rack helpers + SSE broadcast live in src/lib/rack.js)

router.get('/api/keeping/state', authenticateToken, (req, res) => {
  const settings = getRackSettings();
  const rows = db.prepare('SELECT * FROM rack_slots').all();
  const slots = {};
  rows.forEach(r => { slots[r.key] = { key: r.key, ...rackSlotToEntry(r) }; });
  res.json({ slots, settings, layerCount: layerCount(), maxJigs: maxJigs(), nextInTag: getNextInTag(), nextOutTag: getNextOutTag(), pinRequired: false, putMode: settings.putMode, strictMapping: settings.strictMapping });
});

// Product and WO lookup data for the rack scan modal.
router.get('/api/rack/products', authenticateToken, (req, res) => {
  res.json(db.prepare('SELECT * FROM products WHERE is_active = 1 ORDER BY model ASC').all());
});

router.get('/api/rack/wo-orders', authenticateToken, (req, res) => {
  res.json(db.prepare("SELECT no, model, customer, qty_plan, status FROM wo_orders WHERE status = 'OPEN' ORDER BY created_at DESC").all());
});

// ── RACK SETTINGS ──
router.put('/api/keeping/settings', authenticateToken, requireAdmin, (req, res) => {
  const body = req.body || {};
  const { slotRows, slotCols, standardHours } = body;
  if (body.putMode !== undefined || body.strictMapping !== undefined) {
    return res.status(400).json({ error: 'Strict Jig order is mandatory; put mode and strict mapping cannot be changed.' });
  }
  const productIn = body.productPerJig !== undefined ? body.productPerJig : body.productPerTray;
  const layerIn = body.layerCount !== undefined ? body.layerCount : body.rackCount;
  const maxIn = body.maxJigs !== undefined ? body.maxJigs : body.maxTrays;
  const rows = parseInt(slotRows, 10);
  const cols = parseInt(slotCols, 10);
  const hours = parseFloat(standardHours);
  const perJig = parseInt(productIn, 10);
  const nLayers = layerIn === undefined ? layerCount() : parseInt(layerIn, 10);
  const oldSettings = getRackSettings();
  const newSettings = { ...oldSettings, slotRows: rows, slotCols: cols, layerCount: nLayers };
  const nMax = maxIn === undefined ? null : parseInt(maxIn, 10);
  if (!Number.isInteger(rows) || rows < 1 || rows > 24 || !Number.isInteger(cols) || cols < 1 || cols > 12) {
    return res.status(400).json({ error: 'Rows must be 1-24 and columns must be 1-12.' });
  }
  const perLayer = rows * cols;
  if (!hours || hours <= 0) return res.status(400).json({ error: 'Standard hours must be greater than 0.' });
  if (!perJig || perJig <= 0) return res.status(400).json({ error: 'Products per Jig must be greater than 0.' });
  if (!nLayers || nLayers < 1 || nLayers > 50) return res.status(400).json({ error: 'Layer count must be between 1-50.' });
  if (maxIn !== undefined && (!nMax || nMax < 1 || nMax > nLayers * perLayer)) return res.status(400).json({ error: 'Max Jigs must be between 1-' + (nLayers * perLayer) + '.' });
  const validRows = rackRowLetters(rows);
  const occupied = db.prepare('SELECT key, layer, row_letter, col FROM rack_slots').all();
  const orphans = occupied.filter(s => validRows.indexOf(String(s.row_letter).toUpperCase()) === -1 || s.col > cols || s.layer > nLayers)
    .map(s => 'Layer ' + s.layer + '-' + s.row_letter + s.col);
  if (orphans.length) {
    return res.status(409).json({
      error: 'Cannot change grid: there are still active Jigs at ' + orphans.join(', ') +
        '. Remove those Jigs first via manual correction in Dashboard.'
    });
  }
  const newGrid = gridOf(newSettings);
  const newKeyOf = (tag) => {
    if (!Number.isFinite(tag) || tag < 1) return null;
    const layer = Math.ceil(tag / newGrid.perLayer);
    const idx = (tag - 1) % newGrid.perLayer;
    const rowIndex = Math.floor(idx / newGrid.cols);
    return slotKeyOf(layer, newGrid.letters[rowIndex], (idx % newGrid.cols) + 1);
  };
  const tagged = occupied.map(s => ({
    key: s.key,
    oldTag: tagOfKey(s.key, oldSettings),
    newTag: tagOfKey(s.key, newSettings)
  }));
  const remapped = tagged.filter(s => s.oldTag != null && newKeyOf(s.oldTag) !== s.key)
    .map(s => s.key + ' → ' + newKeyOf(s.oldTag));
  if (remapped.length) {
    return res.status(409).json({
      error: 'Cannot change grid: active Jigs would move slots (' + remapped.join(', ') +
        '). Remove those Jigs first via manual correction in Dashboard.'
    });
  }
  const guardMax = nMax === null ? nLayers * perLayer : nMax;
  const aboveMax = tagged.filter(s => s.newTag != null && s.newTag > guardMax).map(s => s.key + ' (Tag ' + s.newTag + ')');
  if (aboveMax.length) {
    return res.status(409).json({
      error: 'Cannot lower max Jigs: active Jigs above Tag ' + guardMax + ' at ' + aboveMax.join(', ') +
        '. Remove those Jigs first via manual correction in Dashboard.'
    });
  }
  const storedMaxRow = db.prepare('SELECT max_jigs AS m FROM rack_settings WHERE id = 1').get();
  const keepMax = nMax === null ? (storedMaxRow && storedMaxRow.m != null ? storedMaxRow.m : nLayers * perLayer) : nMax;
  db.prepare(`UPDATE rack_settings SET slot_rows=?, slot_cols=?, standard_hours=?, product_per_jig=?, layer_count=?, max_jigs=? WHERE id=1`)
    .run(rows, cols, hours, perJig, nLayers, keepMax);
  const effectiveMax = keepMax >= 1 && keepMax <= nLayers * perLayer ? keepMax : nLayers * perLayer;
  setCfg('rack.next_in_tag', wrapTag(getNextInTag(), effectiveMax), req.user.name);
  setCfg('rack.next_out_tag', wrapTag(getNextOutTag(), effectiveMax), req.user.name);
  res.json({ ok: true, settings: getRackSettings() });
});

router.post('/api/keeping/scan', authenticateToken, requireShopFloor, rackScanRateLimit, (req, res) => {
  const body = req.body || {};
  const jig = normalizeJigId(body.jigId !== undefined ? body.jigId : body.trayId);
  const layerIn = body.layer !== undefined ? body.layer : body.rack;
  const op = (body.operator || '').trim() || req.user.name;
  const slotParam = body.slot !== undefined ? body.slot : null;
  const keyParam = body.key !== undefined ? body.key : null;
  if (!jig) return res.status(400).json({ ok: false, message: 'Jig code is empty.' });
  const jNum = jigNumber(jig);
  if (jNum === null) return res.status(400).json({ ok: false, type: 'need_numeric_jig', message: 'Only numeric JIG-XX codes are allowed.' });
  if (!op) return res.status(400).json({ ok: false, message: 'Operator name is required.' });
  const woIn = String(body.wo_full || '').trim();
  let woRef = null;
  if (woIn) {
    woRef = resolveWo(woIn);
    if (!woRef) return res.status(400).json({ ok: false, message: `WO ${woIn} has an invalid format and is not registered.` });
  }
  const modelIn = String(body.model || '').trim() || (woRef ? woRef.model : '') || '';

  const result = db.transaction(() => {
    const settings = getRackSettings();
    const now = new Date();
    const nowIso = now.toISOString();
    const existing = db.prepare('SELECT * FROM rack_slots WHERE jig_id = ?').get(jig);
    if (existing) {
      const expectedOut = getNextOutTag();
      if (jNum !== expectedOut) {
        return { ok: false, type: 'out_sequence', message: 'Expected ' + jigCode(expectedOut) + ' to come out next. ' + jig + ' is not in turn.' };
      }
      // CHECK-OUT: verify slot if key provided (frontend scan verification)
      if (keyParam && existing.key !== keyParam) {
        return {
          ok: false, type: 'jig_mismatch',
          message: 'Jig ' + jig + ' is not at slot ' + keyParam + '. Correct slot: ' + existing.key + '.'
        };
      }
      const reqLayer = layerIn === undefined ? null : parseInt(layerIn, 10);
      if (layerIn !== undefined && (!reqLayer || reqLayer < 1 || reqLayer > layerCount())) {
        return { ok: false, type: 'need_layer', message: 'Select a layer first (L1-L' + layerCount() + ') before scanning the incoming Jig.' };
      }
      if (layerIn !== undefined && reqLayer !== existing.layer) {
        return {
          ok: false, type: 'jig_duplicate',
          message: 'Jig ' + jig + ' is already at Layer ' + existing.layer + '-' + existing.row_letter + existing.col + '. OUT it there first.'
        };
      }
      if (slotParam && String(slotParam).trim().toUpperCase() !== String(existing.row_letter + existing.col).toUpperCase()) {
        return {
          ok: false, type: 'jig_duplicate',
          message: 'Jig ' + jig + ' is already at Layer ' + existing.layer + '-' + existing.row_letter + existing.col + '. OUT it there first.'
        };
      }
      if (!flowAllowed('CURING_AREA', 'PRODUCTION', req.user.role)) {
        return {
          ok: false, type: 'forbidden',
          message: 'Flow CURING_AREA → PRODUCTION is not allowed for your role (admin/operator only).'
        };
      }
      const elapsedMs = now.getTime() - new Date(existing.start_time).getTime();
      const standardMs = settings.standardHours * 3600000;
      if (elapsedMs < standardMs) {
        const remainMs = standardMs - elapsedMs;
        const rh = Math.floor(remainMs / 3600000);
        const rm = Math.floor((remainMs % 3600000) / 60000);
        return {
          ok: false, type: 'not_ready',
          message: 'Jig ' + jig + ' is not mature enough (Layer ' + existing.layer + '-' + existing.row_letter + existing.col +
            '). Remaining ' + rh + 'h ' + rm + 'm until the ' + settings.standardHours + '-hour standard. Force removal only via manual correction.'
        };
      }
      const slotLabel = slotLabelOfSlot(existing.row_letter, existing.col);
      const nextOutTag = wrapTag(jNum + 1, maxJigs());
      db.prepare('DELETE FROM rack_slots WHERE key = ?').run(existing.key);
      insertRackLog({
        action: 'OUT', layer: existing.layer, slot: slotLabel, jigId: jig, operator: op,
        timestamp: nowIso, elapsedMs, metStandard: true, productCount: existing.product_count,
        wo_full: existing.wo_full, model: existing.model
      });
      return { ok: true, type: 'OUT', layer: existing.layer, slot: slotLabel, key: existing.key, jigId: jig, elapsedMs, metStandard: true, standardHours: settings.standardHours, nextOutTag };
    } else {
      if (!woRef) {
        return { ok: false, type: 'wo_required', message: 'Work Order is required for IN.' };
      }
      const expectedIn = getNextInTag();
      if (jNum !== expectedIn) {
        return { ok: false, type: 'in_sequence', message: 'Expected ' + jigCode(expectedIn) + ' to go in next. ' + jig + ' is not in turn.' };
      }
      if (jNum < 1 || jNum > maxJigs()) {
        return { ok: false, type: 'jig_overflow', message: 'Jig ' + jig + ' is out of range (1-' + maxJigs() + ' active slots).' };
      }
      const exp = slotKeyFromGlobal(jNum, settings);
      const reqLayer = layerIn === undefined ? null : parseInt(layerIn, 10);
      if (layerIn !== undefined && (!reqLayer || reqLayer < 1 || reqLayer > layerCount())) {
        return { ok: false, type: 'need_layer', message: 'Select a layer first (L1-L' + layerCount() + ') before scanning the incoming Jig.' };
      }
      if (layerIn !== undefined && reqLayer !== exp.layer) {
        return { ok: false, type: 'slot_mismatch', message: 'Jig ' + jig + ' must go to Layer ' + exp.layer + '-' + exp.row + exp.col + ' (Slot ' + exp.global + ').' };
      }
      if (slotParam) {
        const sp = parseSlotInput(slotParam);
        if (!sp || sp.row !== exp.row || sp.col !== exp.col || (sp.layer != null && sp.layer !== exp.layer)) {
          return { ok: false, type: 'slot_mismatch', message: 'Jig ' + jig + ' must go to Layer ' + exp.layer + '-' + exp.row + exp.col + ' (Slot ' + exp.global + ').' };
        }
      }
      const occExp = db.prepare('SELECT jig_id FROM rack_slots WHERE key = ?').get(exp.key);
      if (occExp) {
        if (occExp.jig_id !== jig) return { ok: false, type: 'slot_taken', message: 'Slot ' + exp.row + exp.col + ' on Layer ' + exp.layer + ' is already occupied.' };
        return { ok: false, type: 'jig_duplicate', message: 'Jig ' + jig + ' is already at Layer ' + exp.layer + '-' + exp.row + exp.col + '.' };
      }
      const nextInTag = wrapTag(jNum + 1, maxJigs());
      const inLogId = newRackLogId();
      db.prepare(`INSERT INTO rack_slots (key, layer, row_letter, col, jig_id, start_time, operator, product_count, wo_full, model, in_log_id)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(exp.key, exp.layer, exp.row, exp.col, jig, nowIso, op, settings.productPerJig, woRef ? woRef.no : null, modelIn || null, inLogId);
      insertRackLog({ id: inLogId, action: 'IN', layer: exp.layer, slot: exp.row + exp.col, jigId: jig, operator: op, timestamp: nowIso, productCount: settings.productPerJig, wo_full: woRef ? woRef.no : null, model: modelIn || null });
      return { ok: true, type: 'IN', layer: exp.layer, slot: exp.row + exp.col, key: exp.key, jigId: jig, startTime: nowIso, standardHours: settings.standardHours, nextInTag };
    }
  })();
  if (result && result.ok === false) return res.status(400).json(result);
  if (result && result.type === 'IN') setCfg('rack.next_in_tag', result.nextInTag, req.user.name);
  if (result && result.type === 'OUT') setCfg('rack.next_out_tag', result.nextOutTag, req.user.name);
  res.json(result);
});

router.post('/api/keeping/force-out', authenticateToken, requireAdmin, (req, res) => {
  const { key, operator, reason, override } = req.body || {};
  const isOverride = override === true || override === 1 || override === '1' || String(override).toLowerCase() === 'true';
  if (!key) return res.status(400).json({ ok: false, message: 'Slot key is required.' });
  const reasonText = String(reason || '').trim();
  if (reasonText.length < 5) return res.status(400).json({ ok: false, type: 'reason_required', message: 'An emergency reason (min. 5 characters) is required.' });
  const result = db.transaction(() => {
    const existing = db.prepare('SELECT * FROM rack_slots WHERE key = ?').get(key);
    if (!existing) return { ok: false, type: 'slot_empty', message: 'Slot is already empty.' };
    const tag = jigNumber(normalizeJigId(existing.jig_id));
    if (tag === null) return { ok: false, type: 'need_numeric_jig', message: 'Only numeric JIG-XX codes are allowed.' };
    const expectedOut = getNextOutTag();
    if (!isOverride && tag !== expectedOut) {
      return { ok: false, type: 'out_sequence', message: 'Emergency removal is only allowed for ' + jigCode(expectedOut) + ' (current turn). Use admin correction to override.' };
    }
    const now = new Date();
    const elapsedMs = now.getTime() - new Date(existing.start_time).getTime();
    const settings = getRackSettings();
    const nextOutTag = wrapTag(tag + 1, maxJigs());
    db.prepare('DELETE FROM rack_slots WHERE key = ?').run(key);
    insertRackLog({
      action: 'FORCE_OUT', layer: existing.layer, slot: existing.row_letter + existing.col,
      jigId: existing.jig_id, operator: operator || req.user.name || '(not filled)', timestamp: now.toISOString(),
      elapsedMs, metStandard: elapsedMs >= settings.standardHours * 3600000, productCount: existing.product_count,
      wo_full: existing.wo_full, model: existing.model,
      reason: isOverride ? 'KOREKSI (skip giliran): ' + reasonText : reasonText
    });
    return { ok: true, type: 'FORCE_OUT', override: isOverride, nextOutTag };
  })();
  if (result && result.ok === false) return res.status(400).json(result);
  if (result && result.ok) setCfg('rack.next_out_tag', result.nextOutTag, req.user.name);
  res.json(result);
});

router.post('/api/keeping/correction', authenticateToken, requireAdmin, (req, res) => {
  const { key, action, value, reason } = req.body || {};
  const reasonText = String(reason || '').trim();
  if (!key) return res.status(400).json({ ok: false, message: 'Slot key is required.' });
  if (!action) return res.status(400).json({ ok: false, type: 'action_required', message: 'Correction action is required.' });
  if (reasonText.length < 5) return res.status(400).json({ ok: false, type: 'reason_required', message: 'A correction reason (min. 5 characters) is required.' });

  const result = db.transaction(() => {
    const existing = db.prepare('SELECT * FROM rack_slots WHERE key = ?').get(key);
    if (!existing) return { ok: false, type: 'slot_empty', message: 'Slot is already empty.' };
    const now = new Date();
    const settings = getRackSettings();
    const rawValue = String(value == null ? '' : value).trim();
    let detail = '';
    let nextOutTag = null;
    let current = { ...existing };
    const latestIn = existing.in_log_id
      ? db.prepare('SELECT id FROM rack_logs WHERE id = ?').get(existing.in_log_id)
      : db.prepare(`SELECT id FROM rack_logs WHERE action = 'IN' AND jig_id = ? ORDER BY timestamp DESC, id DESC LIMIT 1`).get(existing.jig_id);
    const syncInLog = (patch) => {
      if (!latestIn) return;
      const keys = Object.keys(patch);
      if (!keys.length) return;
      db.prepare(`UPDATE rack_logs SET ${keys.map(k => k + ' = ?').join(', ')} WHERE id = ?`)
        .run(...keys.map(k => patch[k]), latestIn.id);
    };

    if (action === 'hapus') {
      const tag = jigNumber(normalizeJigId(existing.jig_id));
      if (tag === null) return { ok: false, type: 'need_numeric_jig', message: 'Only numeric JIG-XX codes are allowed.' };
      nextOutTag = wrapTag(tag + 1, maxJigs());
      db.prepare('DELETE FROM rack_slots WHERE key = ?').run(key);
      insertRackLog({
        action: 'FORCE_OUT', layer: existing.layer, slot: existing.row_letter + existing.col,
        jigId: existing.jig_id, operator: req.user.name, timestamp: now.toISOString(),
        elapsedMs: now.getTime() - new Date(existing.start_time).getTime(),
        metStandard: now.getTime() - new Date(existing.start_time).getTime() >= settings.standardHours * 3600000,
        productCount: existing.product_count, wo_full: existing.wo_full, model: existing.model,
        reason: 'KOREKSI (Hapus): ' + reasonText
      });
      return { ok: true, action, nextOutTag };
    }

    if (action === 'scan_ulang') {
      const newJig = normalizeJigId(rawValue);
      if (jigNumber(newJig) === null) return { ok: false, type: 'need_numeric_jig', message: 'Scan a valid numeric JIG-XX code.' };
      const dup = db.prepare('SELECT key FROM rack_slots WHERE jig_id = ? AND key <> ?').get(newJig, key);
      if (dup) return { ok: false, type: 'jig_duplicate', message: 'Jig ' + newJig + ' is already at ' + dup.key + '.' };
      detail = 'Jig lama: ' + existing.jig_id + ' → baru: ' + newJig;
      db.prepare('UPDATE rack_slots SET jig_id = ? WHERE key = ?').run(newJig, key);
      current.jig_id = newJig;
      syncInLog({ jig_id: newJig });
    } else if (action === 'ubah_waktu') {
      const ms = Date.parse(rawValue);
      if (!Number.isFinite(ms)) return { ok: false, type: 'bad_datetime', message: 'Date/time is not valid.' };
      const iso = new Date(ms).toISOString();
      detail = 'Mulai: ' + existing.start_time + ' → ' + iso;
      db.prepare('UPDATE rack_slots SET start_time = ? WHERE key = ?').run(iso, key);
      current.start_time = iso;
      syncInLog({ timestamp: iso });
    } else if (action === 'ubah_wo') {
      const wo = resolveWo(rawValue);
      if (!wo) return { ok: false, type: 'bad_wo', message: 'WO format is not valid.' };
      detail = 'WO lama: ' + (existing.wo_full || '-') + ' → baru: ' + wo.no;
      const model = wo.model || existing.model || null;
      db.prepare('UPDATE rack_slots SET wo_full = ?, model = ? WHERE key = ?').run(wo.no, model, key);
      current.wo_full = wo.no; current.model = model;
      syncInLog({ wo_full: wo.no, model });
    } else if (action === 'ubah_operator') {
      if (!rawValue) return { ok: false, type: 'bad_value', message: 'Operator name is required.' };
      detail = 'Operator: ' + (existing.operator || '-') + ' → ' + rawValue;
      db.prepare('UPDATE rack_slots SET operator = ? WHERE key = ?').run(rawValue, key);
      current.operator = rawValue;
      syncInLog({ operator: rawValue });
    } else if (action === 'ubah_produk') {
      const n = Number(rawValue);
      if (!Number.isFinite(n) || n < 0) return { ok: false, type: 'bad_value', message: 'Product count must be 0 or more.' };
      detail = 'Produk: ' + (existing.product_count ?? '-') + ' → ' + n;
      db.prepare('UPDATE rack_slots SET product_count = ? WHERE key = ?').run(n, key);
      current.product_count = n;
      syncInLog({ product_count: n });
    } else {
      return { ok: false, type: 'bad_action', message: 'Unknown correction action.' };
    }

    insertRackLog({
      action: 'CORRECTION', layer: existing.layer, slot: existing.row_letter + existing.col,
      jigId: current.jig_id, operator: req.user.name, timestamp: now.toISOString(),
      elapsedMs: now.getTime() - new Date(current.start_time).getTime(),
      metStandard: null, productCount: current.product_count,
      wo_full: current.wo_full, model: current.model,
      reason: 'KOREKSI (' + action + '): ' + reasonText + ' | ' + detail
    });
    return { ok: true, action, detail };
  })();
  if (result && result.ok === false) return res.status(400).json(result);
  if (result && result.action === 'hapus') setCfg('rack.next_out_tag', result.nextOutTag, req.user.name);
  res.json(result);
});

// Curing cycles for a date range: one row per (Jig, WO) IN→OUT lifeline.
// Cycles whose IN or OUT falls in [from, to]. Legacy single date via ?date=.
router.get('/api/keeping/cycles', authenticateToken, (req, res) => {
  const from = String(req.query.from || req.query.date || '').trim();
  const to = String(req.query.to || req.query.from || req.query.date || '').trim();
  if (!validDay(from) || !validDay(to)) return res.status(400).json({ error: 'from/to (YYYY-MM-DD) are required.' });
  if (to < from) return res.status(400).json({ error: 'to must not be before from.' });
  const days = Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000) + 1;
  if (days > MAX_CYCLE_RANGE_DAYS) return res.status(400).json({ error: `Range too wide (max ${MAX_CYCLE_RANGE_DAYS} days).` });
  res.json(getRackCycles(from, to));
});

router.get('/api/keeping/logs', authenticateToken, (req, res) => {
  const { layer, action, jig, tray, wo, limit, offset } = req.query;
  const jigFilter = jig !== undefined ? jig : tray;
  let sql = 'SELECT * FROM rack_logs WHERE 1=1';
  const params = [];
  if (layer) { sql += ' AND layer = ?'; params.push(String(layer)); }
  if (action) { sql += ' AND action = ?'; params.push(String(action)); }
  if (jigFilter) { sql += ' AND (jig_id LIKE ? OR jig_id LIKE ?)'; params.push('%' + String(jigFilter).toUpperCase() + '%', '%' + normalizeJigId(jigFilter) + '%'); }
  if (wo) { sql += ' AND wo_full = ?'; params.push(String(wo).trim()); }
  sql += ' ORDER BY timestamp DESC LIMIT ? OFFSET ?';
  const lim = Math.min(parseInt(limit, 10) || 50, 200);
  const off = parseInt(offset, 10) || 0;
  params.push(lim, off);
  const rows = db.prepare(sql).all(...params);
  const totalRow = db.prepare(
    'SELECT COUNT(*) AS c FROM rack_logs WHERE 1=1' +
    (layer ? ' AND layer = ?' : '') + (action ? ' AND action = ?' : '') + (jigFilter ? ' AND (jig_id LIKE ? OR jig_id LIKE ?)' : '') + (wo ? ' AND wo_full = ?' : '')
  ).get(...params.slice(0, params.length - 2));
  res.json({
    total: totalRow.c,
    logs: rows.map(r => ({
      id: r.id, action: r.action, layer: r.layer, slot: r.slot, jigId: r.jig_id,
      operator: r.operator, timestamp: r.timestamp, elapsedMs: r.elapsed_ms,
      metStandard: r.met_standard === null ? null : !!r.met_standard, productCount: r.product_count,
      wo_full: r.wo_full || null, model: r.model || null, reason: r.reason || null
    }))
  });
});

router.post('/api/keeping/sequence/reset', authenticateToken, requireAdmin, (req, res) => {
  const { inTag, outTag, reason } = req.body || {};
  if (String(reason || '').trim().length < 5) {
    return res.status(400).json({ error: 'A reset reason (min. 5 characters) is required.' });
  }
  const cap = maxJigs();
  const nextIn = wrapTag(parseInt(inTag, 10) || 1, cap);
  const nextOut = wrapTag(parseInt(outTag, 10) || 1, cap);
  setCfg('rack.next_in_tag', nextIn, req.user.name);
  setCfg('rack.next_out_tag', nextOut, req.user.name);
  res.json({ ok: true, nextInTag: nextIn, nextOutTag: nextOut });
});

module.exports = router;
