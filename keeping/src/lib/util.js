// Small shared validators/constants. Moved verbatim from server.js.
const VALID_USER_ROLES = ['admin', 'operator'];

const isHexColor = (c) => /^#[0-9a-fA-F]{6}$/.test(String(c || ''));

function validDay(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
}

module.exports = { VALID_USER_ROLES, isHexColor, validDay };
