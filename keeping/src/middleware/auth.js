// Auth + role guards. Moved verbatim from server.js — behavior unchanged.
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config');

// Middleware Auth
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access denied. Token not found.' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token.' });
    req.user = user;
    next();
  });
}

// Role guard: only listed roles may proceed.
// Two roles only: admin (full access) and operator (PU Rack only).
function requireRole(...roles) {
  return (req, res, next) => {
    if (req.user && roles.includes(req.user.role)) return next();
    return res.status(403).json({ error: 'Access denied for your role.' });
  };
}
const requireAdmin = requireRole('admin');
// PU Rack: admin and operator may scan
const requireShopFloor = requireRole('admin', 'operator');

module.exports = { authenticateToken, requireRole, requireAdmin, requireShopFloor };
