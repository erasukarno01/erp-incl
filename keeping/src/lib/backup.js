// Daily auto-backup: VACUUM INTO backups/, keeps the newest files.
// Runs inside the service so no Task Scheduler/admin is needed.
// Moved verbatim from server.js — behavior unchanged.
const fs = require('fs');
const path = require('path');
const db = require('../../db');
const { BACKUP_DIR } = require('../config');
const { getCfgInt } = require('./sysconfig');

function backupKeep() { return getCfgInt('backup.keep', 7); }
function runAutoBackup(reason) {
  if (process.env.SKIP_BACKUP) return;
  const keep = backupKeep();
  try {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${process.pid}`;
    const dest = path.join(BACKUP_DIR, `stock_fg_backup_${stamp}.db`).replace(/'/g, '');
    db.exec(`VACUUM INTO '${dest.replace(/\\/g, '/')}'`);
    const all = fs.readdirSync(BACKUP_DIR).filter(f => /^stock_fg_backup_.*\.db$/.test(f)).sort();
    while (all.length > keep) {
      const old = all.shift();
      try { fs.unlinkSync(path.join(BACKUP_DIR, old)); } catch (e) {}
    }
    console.log(`[backup:${reason}] saved ${path.basename(dest)} (kept ${Math.min(files.length + 1, keep)})`);
  } catch (err) {
    console.error('[backup] failed:', err.message);
  }
}

let backupTimer = null;
function rearmBackupTimer() {
  if (backupTimer) { clearInterval(backupTimer); backupTimer = null; }
  backupTimer = setInterval(() => runAutoBackup('daily'), getCfgInt('backup.interval_hours', 24) * 3600 * 1000).unref();
}

module.exports = { runAutoBackup, rearmBackupTimer };
