// USER MANAGEMENT (admin only). Two roles: admin, operator.
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../../db');
const { getCfgInt } = require('../lib/sysconfig');
const { VALID_USER_ROLES } = require('../lib/util');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/api/users', authenticateToken, requireAdmin, (req, res) => {
  const users = db.prepare('SELECT id, username, name, role, created_at FROM users ORDER BY username ASC').all();
  res.json(users);
});

router.post('/api/users', authenticateToken, requireAdmin, (req, res) => {
  let { username, password, name, role } = req.body || {};
  username = String(username || '').trim();
  name = String(name || '').trim();
  role = String(role || 'operator').trim().toLowerCase();
  if (!username || !password || !name) return res.status(400).json({ error: 'Username, password & name are required.' });
      if (!VALID_USER_ROLES.includes(role)) return res.status(400).json({ error: 'Role must be admin or operator.' });
  const pwdMin = getCfgInt('auth.password_min', 6);
  if (String(password).length < pwdMin) return res.status(400).json({ error: `Password must be at least ${pwdMin} characters.` });
  try {
    const hash = bcrypt.hashSync(String(password), getCfgInt('auth.bcrypt_rounds', 10));
    const info = db.prepare('INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)').run(username, hash, name, role);
    res.json({ message: `User ${username} created as ${role}.`, id: info.lastInsertRowid });
  } catch (err) {
    return res.status(400).json({ error: 'Username already exists.' });
  }
});

router.put('/api/users/:id', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  let { name, role, password } = req.body || {};
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    if (role !== undefined) {
      role = String(role).trim().toLowerCase();
  if (!VALID_USER_ROLES.includes(role)) return res.status(400).json({ error: 'Role must be admin or operator.' });
      if (String(user.id) === String(req.user.id) && role !== user.role) {
        return res.status(400).json({ error: 'You cannot change your own role.' });
      }
    }
    const newName = name !== undefined ? String(name).trim() : user.name;
    if (!newName) return res.status(400).json({ error: 'Name cannot be empty.' });
    if (password) {
      const pwdMin2 = getCfgInt('auth.password_min', 6);
      if (String(password).length < pwdMin2) return res.status(400).json({ error: `Password must be at least ${pwdMin2} characters.` });
      db.prepare('UPDATE users SET name = ?, role = ?, password = ? WHERE id = ?').run(newName, role || user.role, bcrypt.hashSync(String(password), getCfgInt('auth.bcrypt_rounds', 10)), id);
    } else {
      db.prepare('UPDATE users SET name = ?, role = ? WHERE id = ?').run(newName, role || user.role, id);
    }
    res.json({ message: 'User updated successfully.' });
  } catch (err) {
    res.status(400).json({ error: 'Failed to update user.' });
  }
});

router.delete('/api/users/:id', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  try {
    if (String(id) === String(req.user.id)) {
      return res.status(400).json({ error: 'You cannot delete your own account.' });
    }
    const r = db.prepare('DELETE FROM users WHERE id = ?').run(id);
    if (!r.changes) return res.status(404).json({ error: 'User not found.' });
    res.json({ message: 'User deleted.' });
  } catch (err) {
    res.status(400).json({ error: 'Failed to delete user.' });
  }
});

module.exports = router;
