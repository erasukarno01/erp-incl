require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db');
const { PORT, ALLOWED_ORIGINS } = require('./src/config');
const { runAutoBackup, rearmBackupTimer } = require('./src/lib/backup');

const app = express();
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
    cb(null, false);
  },
  credentials: false
}));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ── AUTH ROUTES (src/routes/auth.js) ──
app.use(require('./src/routes/auth'));

// ── USERS (auth data + tests; no UI page) ──
app.use(require('./src/routes/users'));

// ── PRODUCT MASTER (src/routes/master.js) ──
app.use(require('./src/routes/master'));

// ── WORK ORDER REGISTRY (src/routes/wo.js) ──
app.use(require('./src/routes/wo'));

// ── SYS CONFIG / FLOWS (src/routes/sysconfig.js) ──
app.use(require('./src/routes/sysconfig'));

// ── KEEPING + 3D (src/routes/keeping.js) ──
app.use(require('./src/routes/keeping'));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

app.use((req, res, next) => {
  if (/\.[A-Za-z0-9]+$/.test(req.path)) return res.status(404).send('Not found');
  next();
});

// Fallback to SPA
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Daily auto-backup runs inside the service (src/lib/backup.js).
const server = app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  runAutoBackup('boot');
  rearmBackupTimer();
});

module.exports = { app, server, db };
