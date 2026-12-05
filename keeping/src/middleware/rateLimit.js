// Rate limiters (tunable via sys_config). Moved verbatim from server.js.
const { getCfgInt } = require('../lib/sysconfig');

// Login rate limit (tunable via sys_config ratelimit.login_*)
const loginAttempts = new Map();
function loginRateLimit(req, res, next) {
  const max = getCfgInt('ratelimit.login_max', 20);
  const win = getCfgInt('ratelimit.login_window_ms', 300000);
  const ip = req.ip || req.connection?.remoteAddress || 'unknown';
  const now = Date.now();
  const arr = (loginAttempts.get(ip) || []).filter(t => now - t < win);
  if (arr.length >= max) return res.status(429).json({ error: 'Too many login attempts. Try again in a few minutes.' });
  arr.push(now);
  loginAttempts.set(ip, arr);
  next();
}
// Periodic sweep: remove IPs with no recent attempts (every 5 minutes)
setInterval(() => {
  const now = Date.now();
  for (const [ip, times] of loginAttempts) {
    const recent = times.filter(t => now - t < 300000);
    if (recent.length === 0) loginAttempts.delete(ip);
    else loginAttempts.set(ip, recent);
  }
}, 300000).unref();

// Rack-scan rate limit per IP (tunable via sys_config ratelimit.scan_*; absorbs camera misreads).
const rackScanRateMap = new Map();
function rackScanRateLimit(req, res, next) {
  const win = getCfgInt('ratelimit.scan_window_ms', 10000);
  const max = getCfgInt('ratelimit.scan_max', 20);
  const key = req.ip || 'unknown';
  const now = Date.now();
  let entry = rackScanRateMap.get(key);
  if (!entry || now - entry.windowStart > win) entry = { windowStart: now, count: 0 };
  entry.count++;
  rackScanRateMap.set(key, entry);
  if (entry.count > max) {
    return res.status(429).json({ ok: false, message: 'Too many scan attempts in a short time. Wait a few seconds then try again.' });
  }
  next();
}
setInterval(function () {
  const now = Date.now();
  const win = getCfgInt('ratelimit.scan_window_ms', 10000);
  for (const [key, entry] of rackScanRateMap.entries()) {
    if (now - entry.windowStart > win) rackScanRateMap.delete(key);
  }
}, 60000).unref();

module.exports = { loginRateLimit, rackScanRateLimit };
