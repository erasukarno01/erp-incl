// Work-order lookup + format validation.
// WO numbers are created in the external application; this app only receives
// them. A local registry row, when present, enriches model/customer data.
const db = require('../../db');

const WO_NUMBER_PATTERN = /[A-Z]{3}-?\d{4}-?\d{2,5}-?\d{3,6}/;

function normalizeWoNo(raw) {
  return String(raw || '').trim().toUpperCase();
}
function extractWoNo(raw) {
  const t = normalizeWoNo(raw);
  const m = t.match(WO_NUMBER_PATTERN);
  return m ? m[0] : null;
}
function isValidWoNo(raw) {
  return extractWoNo(raw) !== null;
}
function getWo(no) {
  return db.prepare('SELECT * FROM wo_orders WHERE no = ?').get(normalizeWoNo(no));
}
function resolveWo(no) {
  const normalized = normalizeWoNo(no);
  const found = getWo(normalized);
  if (found) return found;
  const extracted = extractWoNo(normalized);
  if (extracted) return { no: extracted, model: '', status: 'OPEN', virtual: true };
  return null;
}

module.exports = { getWo, normalizeWoNo, extractWoNo, isValidWoNo, resolveWo, WO_NUMBER_PATTERN };
