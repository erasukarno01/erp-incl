// Central application configuration (env-driven).
// Behavior identical to the former inline block in server.js.
const path = require('path');

const PORT = process.env.PORT || 3207;
const JWT_SECRET = process.env.JWT_SECRET || '';
if (!JWT_SECRET || JWT_SECRET.length < 32 || JWT_SECRET === 'ganti-dengan-string-acak-minimal-32-karakter') {
  console.error('FATAL: JWT_SECRET is not set (min 32 random characters in .env). Server not started.');
  process.exit(1);
}

// CORS — restrict to configured origins (env comma-separated, default localhost only)
const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || 'http://localhost:3207')
  .split(',').map(s => s.trim()).filter(Boolean);

// Local auto-backup directory (always next to the project root, not src/)
const BACKUP_DIR = path.join(__dirname, '..', 'backups');

module.exports = { PORT, JWT_SECRET, ALLOWED_ORIGINS, BACKUP_DIR };
