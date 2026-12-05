// PU Drying Rack helpers + 3D broadcast. Moved verbatim from server.js.
const db = require('../../db');
const { getCfg, setCfg } = require('./sysconfig');

function layerCount() {
  const row = db.prepare('SELECT layer_count FROM rack_settings WHERE id = 1').get();
  const n = row ? parseInt(row.layer_count, 10) : NaN;
  return Number.isFinite(n) && n >= 1 && n <= 50 ? n : 7;
}

const ROW_PREFIXES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X'];
function clampInt(v, def, min, max) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n >= min && n <= max ? n : def;
}
function rackRowLetters(rows) {
  const n = clampInt(rows, 2, 1, ROW_PREFIXES.length);
  return ROW_PREFIXES.slice(0, n);
}
function gridOf(settings) {
  const s = settings || getRackSettings();
  const rows = clampInt(s.slotRows, 2, 1, ROW_PREFIXES.length);
  const cols = clampInt(s.slotCols, 3, 1, 12);
  return { rows, cols, perLayer: rows * cols, letters: rackRowLetters(rows) };
}
function rowIndexOf(letter, settings) {
  return gridOf(settings).letters.indexOf(String(letter || '').toUpperCase());
}
function slotsPerLayer(settings) {
  return gridOf(settings).perLayer;
}

// Max usable jigs (admin setting, 1..layerCount*rows*cols). Slots with a tag
// number above this are deactivated (not fillable, skipped by Next to Put).
function maxJigs() {
  const cfgRow = db.prepare('SELECT slot_rows, slot_cols FROM rack_settings WHERE id = 1').get();
  const cap = layerCount() * (clampInt(cfgRow && cfgRow.slot_rows, 2, 1, ROW_PREFIXES.length) * clampInt(cfgRow && cfgRow.slot_cols, 3, 1, 12));
  let n = NaN;
  try {
    const maxRow = db.prepare('SELECT max_jigs FROM rack_settings WHERE id = 1').get();
    n = maxRow ? parseInt(maxRow.max_jigs, 10) : NaN;
  } catch (e) { /* column missing on very old DBs -> full capacity */ }
  return Number.isFinite(n) && n >= 1 && n <= cap ? n : cap;
}

// ── Jig canonical form: JIG-01, JIG-02, … (minimum 2 digits) ──
// JIG-1 / JIG-01 / jig-001 → JIG-01. Format lama tidak dipakai.
// Non-numeric allowlist (JIG-RK-1, JIG-LN-JIG, …) only trim+upper, still
// duplicate-checked.
function normalizeJigId(raw) {
  const t = String(raw || '').trim().toUpperCase();
  if (!t) return '';
  const m = t.match(/^JIG-0*(\d+)$/);
  if (m) return 'JIG-' + m[1].padStart(2, '0');
  return t;
}
function jigNumber(normalized) {
  const m = String(normalized || '').match(/^JIG-(\d{2,})$/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) ? n : null;
}
function slotKeyFromGlobal(n, settings) {
  const g = parseInt(n, 10);
  if (!Number.isFinite(g) || g < 1) return null;
  if (g > maxJigs()) return null;
  const gGrid = gridOf(settings);
  const layer = Math.ceil(g / gGrid.perLayer);
  const idx = (g - 1) % gGrid.perLayer;
  const rowIndex = Math.floor(idx / gGrid.cols);
  const col = (idx % gGrid.cols) + 1;
  const row = gGrid.letters[rowIndex];
  return { layer, row, rowIndex, col, key: 'L' + layer + '-' + row + col, global: g };
}
// ── Wajib urut naik: JIG-01 → … → max → JIG-01 ──
function wrapTag(n, total) {
  const cap = Math.max(1, parseInt(total, 10) || 1);
  const v = parseInt(n, 10);
  if (!Number.isFinite(v) || v < 1) return 1;
  return ((v - 1) % cap) + 1;
}
function readSeq(key) {
  return wrapTag(getCfg(key, 1), maxJigs());
}
function getNextInTag() {
  return readSeq('rack.next_in_tag');
}
function getNextOutTag() {
  return readSeq('rack.next_out_tag');
}
function advanceSeq(key, usedTag) {
  const next = wrapTag(usedTag + 1, maxJigs());
  setCfg(key, next, 'rack-sequence');
  return next;
}
function advanceInTag(usedTag) {
  return advanceSeq('rack.next_in_tag', usedTag);
}
function advanceOutTag(usedTag) {
  return advanceSeq('rack.next_out_tag', usedTag);
}
function getPutMode() {
  return 'append';
}
function isStrictMapping() {
  return true;
}
// Tag number 1..cap for a slot key like 'L4-B2' (null if unparseable).
function tagOfKey(key, settings) {
  const m = String(key || '').match(/^L(\d+)-([A-Z])(\d+)$/i);
  if (!m) return null;
  const gGrid = gridOf(settings);
  const rowLetter = m[2].toUpperCase();
  const rowIndex = gGrid.letters.indexOf(rowLetter);
  const col = parseInt(m[3], 10);
  if (rowIndex < 0 || col < 1 || col > gGrid.cols) return null;
  return (parseInt(m[1], 10) - 1) * gGrid.perLayer + rowIndex * gGrid.cols + col;
}
// Next put tag given occupied slot keys. append = smallest empty tag above the
// high-water mark (max occupied); falls back to first-empty when the top is
// full so shop floor is never deadlocked by holes below.
function findNextPutTag(occupiedKeys, opts) {
  const o = opts || {};
  const total = o.total || maxJigs();
  const mode = o.mode === 'append' ? 'append' : 'first_empty';
  const occ = new Set(Array.isArray(occupiedKeys) ? occupiedKeys : []);
  const keyOf = (n) => {
    const home = slotKeyFromGlobal(n);
    return home ? home.key : null;
  };
  const usable = (n) => {
    if (n < 1 || n > total) return false;
    return !occ.has(keyOf(n));
  };
  if (mode === 'append') {
    let high = 0;
    for (const k of occ) {
      const t = tagOfKey(k);
      if (Number.isFinite(t) && t > high && t <= total) high = t;
    }
    for (let n = high + 1; n <= total; n++) {
      if (usable(n)) return n;
    }
    // Top full: fall back to holes below.
  }
  for (let n = 1; n <= total; n++) {
    if (usable(n)) return n;
  }
  return null;
}
function getRackSettings() {
  const row = db.prepare('SELECT * FROM rack_settings WHERE id = 1').get();
  return {
    standardHours: row.standard_hours,
    productPerJig: row.product_per_jig,
    slotRows: row.slot_rows,
    slotCols: row.slot_cols,
    layerCount: row.layer_count != null ? row.layer_count : 7,
    maxJigs: maxJigs(),
    nextInTag: getNextInTag(),
    nextOutTag: getNextOutTag(),
    putMode: getPutMode(),
    strictMapping: isStrictMapping()
  };
}
function rackSlotToEntry(row) {
  return { jigId: row.jig_id, layer: row.layer, startTime: row.start_time, operator: row.operator, productCount: row.product_count, wo_full: row.wo_full || null, model: row.model || null };
}
function newRackLogId() {
  return Date.now() + '-' + Math.random().toString(36).slice(2, 8);
}
function insertRackLog(entry) {
  db.prepare(`
    INSERT INTO rack_logs (id, action, layer, slot, jig_id, operator, timestamp, elapsed_ms, met_standard, product_count, wo_full, model, reason)
    VALUES (@id, @action, @layer, @slot, @jigId, @operator, @timestamp, @elapsedMs, @metStandard, @productCount, @woFull, @model, @reason)
  `).run({
    id: entry.id || newRackLogId(), action: entry.action, layer: entry.layer != null ? parseInt(entry.layer, 10) : null, slot: entry.slot,
    jigId: entry.jigId, operator: entry.operator || null, timestamp: entry.timestamp,
    elapsedMs: entry.elapsedMs != null ? entry.elapsedMs : null,
    metStandard: entry.metStandard != null ? (entry.metStandard ? 1 : 0) : null,
    productCount: entry.productCount != null ? entry.productCount : null,
    woFull: entry.wo_full || null, model: entry.model || null, reason: entry.reason || null
  });
}

// ── Curing cycles: pair IN → OUT per (jig, WO) ──
// One cycle = one (jig_id, wo_full) pair lifeline. Same jig reused for a
// different WO is automatically a separate cycle; repeats of the same
// jig+WO pair FIFO chronologically. WO-less jigs group per jig.
function pairRackCycles(logRows, opts) {
  const o = opts || {};
  const now = o.now != null ? o.now : Date.now();
  const stdMs = (o.standardHours != null ? o.standardHours : 12) * 3600000;
  const rows = (Array.isArray(logRows) ? logRows : []).slice().sort((a, b) => {
    const t = String(a.timestamp || '').localeCompare(String(b.timestamp || ''));
    return t !== 0 ? t : String(a.id || '').localeCompare(String(b.id || ''));
  });
  const groups = new Map(); // key -> { open: [], cycles: [] }
  const grp = (r) => {
    const k = String(r.jig_id || '') + '' + String(r.wo_full || '');
    if (!groups.has(k)) groups.set(k, { open: [], cycles: [] });
    return groups.get(k);
  };
  for (const r of rows) {
    const g = grp(r);
    if (r.action === 'IN' || r.action === 'BACKDATE_IN') {
      g.open.push(r);
    } else if (r.action === 'OUT' || r.action === 'FORCE_OUT') {
      const inR = g.open.shift();
      if (inR) {
        g.cycles.push(makeCycle(inR, r, stdMs));
      } else {
        g.cycles.push(orphanCycle(r));
      }
    }
  }
  const cycles = [];
  for (const g of groups.values()) {
    for (const c of g.cycles) cycles.push(c);
    for (const inR of g.open) cycles.push(openCycle(inR, now, stdMs));
  }
  cycles.sort((a, b) => String(a.inTime || '').localeCompare(String(b.inTime || '')) ||
    String(a.jigId || '').localeCompare(String(b.jigId || '')));
  return cycles;
}
function slotLabelOf(r) {
  if (!r) return '-';
  return 'L' + (r.layer != null ? r.layer : '?') + '-' + (r.slot || '?');
}
function cycleDur(inR, outR, now, stdMs) {
  if (outR && outR.elapsed_ms != null) return parseInt(outR.elapsed_ms, 10);
  const end = outR ? new Date(outR.timestamp).getTime() : now;
  return end - new Date(inR.timestamp).getTime();
}
function makeCycle(inR, outR, stdMs) {
  const dur = cycleDur(inR, outR, null, stdMs);
  const met = outR.met_standard != null ? !!outR.met_standard : dur >= stdMs;
  return {
    jigId: inR.jig_id, slot: slotLabelOf(inR), wo: inR.wo_full || null, model: inR.model || outR.model || null,
    productCount: inR.product_count != null ? inR.product_count : (outR.product_count != null ? outR.product_count : null),
    inTime: inR.timestamp, inBy: inR.operator || null,
    outTime: outR.timestamp, outBy: outR.operator || null,
    durationMs: dur, status: outR.action === 'FORCE_OUT' ? 'Manual' : (met ? 'Meets standard' : 'Below standard'),
  };
}
function openCycle(inR, now, stdMs) {
  return {
    jigId: inR.jig_id, slot: slotLabelOf(inR), wo: inR.wo_full || null, model: inR.model || null,
    productCount: inR.product_count != null ? inR.product_count : null,
    inTime: inR.timestamp, inBy: inR.operator || null,
    outTime: null, outBy: null,
    durationMs: now - new Date(inR.timestamp).getTime(), status: 'Still curing',
  };
}
function orphanCycle(outR) {
  return {
    jigId: outR.jig_id, slot: slotLabelOf(outR), wo: outR.wo_full || null, model: outR.model || null,
    productCount: outR.product_count != null ? outR.product_count : null,
    inTime: null, inBy: null,
    outTime: outR.timestamp, outBy: outR.operator || null,
    durationMs: outR.elapsed_ms != null ? parseInt(outR.elapsed_ms, 10) : null,
    status: outR.action === 'FORCE_OUT' ? 'Manual' : 'Orphan',
  };
}
// Cycles touching a calendar range (IN or OUT on any date in [from, to],
// by UTC day part). Partners across the edges are found via a ±window
// lookup per involved jig. Single-date call: getRackCycles('2026-10-05').
const CYCLE_WINDOW_DAYS = 7;
const MAX_CYCLE_RANGE_DAYS = 31;
function getRackCycles(fromStr, toStr, opts) {
  const from = String(fromStr || '').slice(0, 10);
  const to = String(toStr || from || '').slice(0, 10);
  const o = opts || {};
  const now = o.now != null ? o.now : Date.now();
  const settings = getRackSettings();
  const stdMs = (settings.standardHours || 12) * 3600000;
  const dayRows = db.prepare(`SELECT * FROM rack_logs WHERE date(timestamp) BETWEEN ? AND ? ORDER BY timestamp ASC, id ASC`).all(from, to);
  const jigs = [...new Set(dayRows.map(r => r.jig_id).filter(Boolean))];
  let pool = dayRows.slice();
  if (jigs.length) {
    const ph = jigs.map(() => '?').join(',');
    const extra = db.prepare(
      `SELECT * FROM rack_logs WHERE jig_id IN (${ph}) AND substr(timestamp, 1, 10) BETWEEN date(?, '-${CYCLE_WINDOW_DAYS} days') AND date(?, '+${CYCLE_WINDOW_DAYS} days') ORDER BY timestamp ASC, id ASC`
    ).all(...jigs, from, to);
    const seen = new Set(dayRows.map(r => r.id));
    for (const r of extra) {
      if (!seen.has(r.id)) { pool.push(r); seen.add(r.id); }
    }
  }
  const cycles = pairRackCycles(pool, { now, standardHours: settings.standardHours });
  const inRange = (iso) => typeof iso === 'string' && iso.slice(0, 10) >= from && iso.slice(0, 10) <= to;
  const kept = cycles.filter(c => inRange(c.inTime) || inRange(c.outTime));
  const closed = kept.filter(c => c.outTime && c.status !== 'Orphan');
  const done = closed.length ? Math.round(closed.reduce((a, c) => a + (c.durationMs || 0), 0) / closed.length) : 0;
  const ops = [...new Set(kept.flatMap(c => [c.inBy, c.outBy]).filter(Boolean))];
  return {
    date: from, from, to,
    standardHours: settings.standardHours,
    cycles: kept,
    summary: {
      total: kept.length,
      completed: closed.length,
      avgDurationMs: done,
      belowStandard: kept.filter(c => c.status === 'Below standard').length,
      stillCuring: kept.filter(c => c.status === 'Still curing').length,
      manual: kept.filter(c => c.status === 'Manual').length,
      operators: ops,
    },
  };
}
module.exports = {
  layerCount, maxJigs, rackRowLetters, gridOf, rowIndexOf, slotsPerLayer,
  normalizeJigId, jigNumber,
  slotKeyFromGlobal, getRackSettings,
  wrapTag, getNextInTag, getNextOutTag, advanceInTag, advanceOutTag,
  getPutMode, isStrictMapping, tagOfKey, findNextPutTag,
  pairRackCycles, getRackCycles, CYCLE_WINDOW_DAYS, MAX_CYCLE_RANGE_DAYS,
  rackSlotToEntry, newRackLogId, insertRackLog,
};
