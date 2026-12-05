// AUTH ROUTES. Moved verbatim from server.js — behavior unchanged.
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../../db');
const { JWT_SECRET } = require('../config');
const { getCfgInt } = require('../lib/sysconfig');
const { authenticateToken } = require('../middleware/auth');
const { loginRateLimit } = require('../middleware/rateLimit');

const router = express.Router();

router.post('/api/auth/login', loginRateLimit, async (req, res) => {
  // Set CORS headers explicitly
  res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.header('Access-Control-Allow-Credentials', 'true');

  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username & password are required.' });

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user) return res.status(400).json({ error: 'Invalid username or password.' });

  const validPassword = await bcrypt.compare(password, user.password);
  if (!validPassword) return res.status(400).json({ error: 'Invalid username or password.' });

  const token = jwt.sign({ id: user.id, username: user.username, name: user.name, role: user.role }, JWT_SECRET, { expiresIn: `${getCfgInt('auth.jwt_ttl_hours', 24)}h` });
  res.json({ message: 'Login successful', token, user: { username: user.username, name: user.name, role: user.role } });
});

// Validate stored token (used at app startup)
router.get('/api/auth/me', authenticateToken, (req, res) => {
  res.json({ user: { id: req.user.id, username: req.user.username, name: req.user.name, role: req.user.role } });
});

module.exports = router;
