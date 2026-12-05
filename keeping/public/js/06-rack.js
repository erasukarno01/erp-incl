/* ── PU RACK native tab (merged from /keeping/; SIM kit only) ──
   Two roles: admin and operator may scan. */

// ============================================================
// CENTRALIZED RACK CONFIGURATION
// ============================================================
const RACK_CONFIG = {
  // Pagination
  LOG_PAGE_SIZE: 50,

  // Timing (milliseconds)
  POLL_INTERVAL: 4000,
  DASHBOARD_REFRESH_INTERVAL: 60000,

  // Animation thresholds
  ROTATION_SPEED_X: 0.4,
  ROTATION_SPEED_Y: 0.5,
  DRAG_THRESHOLD: 6, // pixels to count as drag vs click
  ZOOM_MIN: 0.4,
  ZOOM_MAX: 2.5,
  ZOOM_WHEEL_IN: 1.08,
  ZOOM_WHEEL_OUT: 0.93,

  // Status thresholds (percentage of standardHours)
  STATUS_READY: 1.0,        // 100% - ready
  STATUS_ALMOST: 0.75,      // 75% - almost ready
  STATUS_PROCESS: 0.25,      // 25% - in process
  STATUS_OVERDUE: 1.5,      // 150% - overdue multiplier

  // 3D View defaults
  DEFAULT_3D_RX: -22,
  DEFAULT_3D_RY: -145,
  DEFAULT_3D_ZOOM: 1,

  // i18n - consistent UI text
  I18N: {
    INFO_DRAG: 'Geser untuk memutar | klik sisi/pinggir kubus untuk sudut pandang | gulir memperbesar',
    INFO_LAYER: 'Lapisan',
    INFO_POSITION: 'Posisi',
    INFO_ROW: 'baris',
    INFO_COL: 'kolom',
    STATUS_EMPTY: 'Kosong',
    STATUS_PROCESS: 'Dalam Proses',
    STATUS_READY: 'Siap',
    LABEL_TAP_TO_FILL: 'Ketuk untuk mengisi',
    LABEL_NO_HISTORY: 'Belum ada riwayat',
  }
};

// ============================================================
// RACK STATE & HELPERS
// ============================================================
const canRackScan = () => userObj && ['admin', 'operator'].includes(userObj.role);
let rackState = { slots: {}, settings: { standardHours: 12, productPerJig: 42, slotRows: 2, slotCols: 3, layerCount: 7, maxJigs: 42, putMode: 'append', strictMapping: true }, layerCount: 7, putMode: 'append', strictMapping: true, loaded: false };
let rackSubCurrent = 'dashboard', rackPoll = null, rackDashT = null;
let rackResizeT = null;
window.addEventListener('resize', () => {
  clearTimeout(rackResizeT);
  rackResizeT = setTimeout(() => {
    if (rackSubCurrent === 'logs') {
      if (rackHistView === 'cycle') rackRenderCycles();
      else rackLogsLoad(true);
    }
  }, 180);
});
let rackFilterLayer = 0;
let rackRefreshPromise = null; // FIX: Race condition prevention
function rackSetFilter(r) {
  rackFilterLayer = r;
  rackRenderFilterBar();
  rackRenderDashboard();
}
function rackRenderFilterBar() {
  const el = document.getElementById('rack-filter-bar');
  if (!el) return;
  const count = rackState.layerCount || 7;
  let html = '<span style="font-size:11px;font-weight:800;color:var(--text-muted);display:flex;align-items:center;gap:4px">LAYER:</span>';
  html += `<button type="button" class="tbl-page-btn rack-filter-btn${rackFilterLayer === 0 ? ' active' : ''}" onclick="rackSetFilter(0)">Semua</button>`;
  for (let i = 1; i <= count; i++) {
    html += `<button type="button" class="tbl-page-btn rack-filter-btn${rackFilterLayer === i ? ' active' : ''}" onclick="rackSetFilter(${i})">L${i}</button>`;
  }
  el.innerHTML = html;
  el.querySelectorAll('.rack-filter-btn').forEach(b => {
    if (b.classList.contains('active')) {
    b.style.background = 'var(--accent-gradient)';
    b.style.color = '#fff';
      b.style.fontWeight = '800';
    } else {
      b.style.background = '';
      b.style.color = '';
      b.style.fontWeight = '';
    }
  });
}
let rackLogs = [], rackLogsTotal = 0, rackLogsOffset = 0;
const RACK_ROW_PREFIXES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X'];
function rackClampInt(v, def, min, max) { const n = parseInt(v, 10); return Number.isFinite(n) && n >= min && n <= max ? n : def; }
function rackRowLetters(n) {
  const count = rackClampInt(n, 2, 1, RACK_ROW_PREFIXES.length);
  return RACK_ROW_PREFIXES.slice(0, count);
}
function rackGrid() {
  const s = rackState.settings || {};
  const rows = rackClampInt(s.slotRows, 2, 1, RACK_ROW_PREFIXES.length);
  const cols = rackClampInt(s.slotCols, 3, 1, 12);
  return { rows, cols, perLayer: rows * cols, letters: rackRowLetters(rows) };
}
function normalizeJigIdJs(raw) {
  const t = String(raw || '').trim().toUpperCase();
  const m = t.match(/^JIG-0*(\d+)$/);
  if (m) return 'JIG-' + m[1].padStart(2, '0');
  return t;
}

// ============================================================
// SLOT NUMBERING (2D & 3D)
// ============================================================
// Returns slot number for the configured rows × cols grid (1-based within layer).
function slotTagNum(layerNum, col, rowLetter) {
  const g = rackGrid();
  const rowIndex = g.letters.indexOf(String(rowLetter || '').toUpperCase());
  const num = (layerNum - 1) * g.perLayer + Math.max(0, rowIndex) * g.cols + col;
  return String(num).padStart(2, '0');
}

// NOTE: 3D view uses the same slotTagNum numbering (Tag N <-> JIG-N).

// Usable slot capacity (admin setting "Max Jigs", default = full grid).
// Slots with a tag number above this are deactivated (grey, not fillable).
function rackMaxJigs() {
  const cap = (rackState.layerCount || 7) * rackGrid().perLayer;
  const n = parseInt(rackState.settings?.maxJigs, 10);
  return Number.isFinite(n) && n >= 1 && n <= cap ? n : cap;
}
// Inverse: tag number -> home slot {layer,row,col,tag} (null if out of range)
function slotHomeFromTagNum(num) {
  const n = parseInt(num, 10);
  const total = rackMaxJigs();
  if (!Number.isFinite(n) || n < 1 || n > total) return null;
  const g = rackGrid();
  const layer = Math.ceil(n / g.perLayer);
  const idx = (n - 1) % g.perLayer;
  const rowIndex = Math.floor(idx / g.cols);
  const row = g.letters[rowIndex], col = (idx % g.cols) + 1;
  return { key: `L${layer}-${row}${col}`, layer, row, rowIndex, col, tag: String(n).padStart(2, '0') };
}

// ============================================================
// STATUS & UTILITY FUNCTIONS
// ============================================================
function rackSlotStatus(e) {
  if (!e) return 'empty';
  const stdMs = (rackState.settings?.standardHours || 12) * 3600000;
  const elapsed = Date.now() - new Date(e.startTime).getTime();
  return elapsed >= stdMs ? 'ready' : 'process';
}

function rackGetProgressColor(pct) {
  // Continuous gradient red (0%) -> green (100%). Progress is capped 0-100:
  // only exactly 100% is green, anything below is a red-to-green mix.
  const p = Math.max(0, Math.min(100, pct));
  const h = Math.round((p / 100) * 120); // hue 0 (red) .. 120 (green)
  return {
    color: `hsl(${h}, 72%, 26%)`,
    bg: `linear-gradient(135deg, hsl(${h}, 85%, 92%) 0%, hsl(${h}, 80%, 78%) 100%)`,
    border: `hsl(${h}, 65%, 45%)`,
    face: `hsl(${h}, 70%, 42%)`,
    faceBorder: `hsl(${h}, 70%, 30%)`,
    faceText: h >= 25 ? '#0b0f19' : '#fff',
  };
}
function rackIsStrict() { return true; }
function rackTagOfKey(key) {
  const m = String(key || '').match(/^L(\d+)-([A-Z])(\d+)$/i);
  if (!m) return null;
  const g = rackGrid();
  const rowIndex = g.letters.indexOf(m[2].toUpperCase());
  const col = parseInt(m[3], 10);
  if (rowIndex < 0 || col < 1 || col > g.cols) return null;
  return (parseInt(m[1], 10) - 1) * g.perLayer + rowIndex * g.cols + col;
}
function rackFindNextToPick() {
  if (!rackState.loaded) return null;
  const tag = parseInt(rackState.nextOutTag, 10) || 1;
  const home = slotHomeFromTagNum(tag);
  if (!home) return null;
  const e = (rackState.slots || {})[home.key];
  if (!e || rackSlotStatus(e) !== 'ready') return null;
  return { ...e, tag: home.tag };
}
function rackFindNextToPut() {
  if (!rackState.loaded) return null;
  const tag = parseInt(rackState.nextInTag, 10) || 1;
  const home = slotHomeFromTagNum(tag);
  if (!home) return null;
  if ((rackState.slots || {})[home.key]) return null;
  return { key: home.key, layer: home.layer, row: home.row, col: home.col, tag: home.tag, jigId: 'JIG-' + home.tag.padStart(2, '0') };
}
function rackFmtDur(ms) {
  if (ms < 0) ms = 0;
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return `${h}h ${m < 10 ? '0' : ''}${m}m`;
}
function rackFmtDateTime(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' +
    d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}
// Log timestamps are stored as UTC ISO. Format to device-local time like every
// other rack time display (raw slicing would show UTC, off from GMT+5:30).
function rackFmtLogTime(iso) {
  const d = new Date(iso || '');
  if (!iso || isNaN(d.getTime())) return '-';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function rackSubTab(name) {
  rackSubCurrent = name;
  ['dashboard', 'logs', 'print', 'settings'].forEach(n => {
    const p = document.getElementById('rack-panel-' + n);
    if (p) p.style.display = n === name ? '' : 'none';
  });
  if (name === 'dashboard') {
    rackRenderFilterBar();
    rackRenderDashboard();
    // 3D embedded in dashboard — init after panel visible so stage has size
    requestAnimationFrame(() => { rack3dInit(); });
  }
  if (name === 'logs') { if (rackHistView === 'log') rackLogsLoad(true); else rackCyclesLoad(); }
  if (name === 'print') rackSyncPrintQr();
  if (name === 'settings') rackFillSettings();

  // FIX: Update 3D info text for consistency
  const infoEl = document.getElementById('rak3d-info');
  if (infoEl) {
    infoEl.textContent = RACK_CONFIG.I18N.INFO_DRAG;
  }
}
async function rackRefreshState(showLoading = false) {
  if (rackRefreshPromise) return rackRefreshPromise;
  rackRefreshPromise = (async () => {
    try {
      if (showLoading) rackShowLoading(true);
      const res = await fetch('/api/keeping/state', { headers: { 'Authorization': `Bearer ${authToken}` } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = await res.json();
      rackState.slots = d.slots || {};
      rackState.settings = d.settings || rackState.settings;
      rackState.layerCount = d.layerCount || 7;
      rackState.nextInTag = d.nextInTag || (d.settings && d.settings.nextInTag) || 1;
      rackState.nextOutTag = d.nextOutTag || (d.settings && d.settings.nextOutTag) || 1;
      rackState.loaded = true;
      if (d.putMode) rackState.putMode = d.putMode;
      else if (d.settings && d.settings.putMode) rackState.putMode = d.settings.putMode;
      if (d.strictMapping !== undefined) rackState.strictMapping = !!d.strictMapping;
      else if (d.settings && d.settings.strictMapping !== undefined) rackState.strictMapping = !!d.settings.strictMapping;
      return d;
    } catch (err) {
      console.error('rackRefreshState error:', err);
      return rackState;
    } finally {
      if (showLoading) rackShowLoading(false);
    }
  })();
  try { return await rackRefreshPromise; }
  finally { rackRefreshPromise = null; }
}

// FIX: Loading indicator
let rackLoadingEl = null;
function rackShowLoading(show) {
  if (!rackLoadingEl) {
    rackLoadingEl = document.createElement('div');
    rackLoadingEl.id = 'rack-loading';
    rackLoadingEl.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:rgba(0,0,0,0.8);color:#fff;padding:16px 24px;border-radius:12px;font-size:14px;z-index:9999;display:flex;align-items:center;gap:10px;box-shadow:0 4px 20px rgba(0,0,0,0.3)';
    rackLoadingEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="font-size:20px"></i> Memuat...';
    document.body.appendChild(rackLoadingEl);
  }
  rackLoadingEl.style.display = show ? 'flex' : 'none';
}
function rackRenderDashboard() {
  const s = rackState.settings, slots = rackState.slots;
  const rows = s.slotRows || 2, cols = s.slotCols || 3, letters = rackRowLetters(rows);
  let empty = 0, process = 0, ready = 0;
  const cap = rackMaxJigs();
  let html = '';
  // Next to Pick + Next to Put banners (side by side when both exist)
  const nextToPick = rackFindNextToPick();
  const nextToPut = rackFindNextToPut();
  let pickHtml = '', putHtml = '';
  if (nextToPick) {
    const elapsed = Date.now() - new Date(nextToPick.startTime).getTime();
    const stdMs = (s.standardHours || 12) * 3600000;
    const remainMs = stdMs - elapsed;
    const statusPill = remainMs > 0 ? `${rackFmtDur(remainMs)} tersisa` : 'SIAP ✓';
    const pct = Math.min(100, Math.max(0, (elapsed / stdMs) * 100));
    const slotParts = nextToPick.key.split('-');
    pickHtml = `<div class="rack-next-pick-banner" onclick="rackScrollToSlot('${nextToPick.key}')" style="cursor:pointer" title="Klik untuk menggulir ke slot" role="button" aria-label="Jig berikutnya untuk Pengambilan: ${escHtml(nextToPick.jigId)}">
      <div class="np-ring" style="--pct:${pct.toFixed(0)}%" title="Proses curing ${pct.toFixed(0)}%">${pct.toFixed(0)}%</div>
      <div class="np-info">
        <div class="np-label">Jig Keluar Selanjutnya · URUTAN NO JIG</div>
        <div class="np-location">${escHtml(nextToPick.jigId)} — Layer ${slotParts[0].replace('L','')} · Slot ${slotParts[1]}</div>
        <div class="np-meta">
          <span><i class="fa-regular fa-clock" aria-hidden="true"></i> MASUK: ${new Date(nextToPick.startTime).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'})}</span>
          ${nextToPick.wo_full ? `<span><i class="fa-solid fa-list-check" aria-hidden="true"></i> ${escHtml(nextToPick.wo_full)}</span>` : ''}
          <span><i class="fa-solid fa-box" aria-hidden="true"></i> ${nextToPick.productCount ?? '-'}/${s.productPerJig} pcs</span>
          <span class="np-overdue">${statusPill}</span>
        </div>
      </div>
      <div class="np-qr" id="rack-next-pick-qr" title="QR ${escHtml(nextToPick.jigId)}"></div>
    </div>`;
  }
  // Next to Put banner (nomor Jig berikutnya sesuai urutan wajib)
  if (nextToPut) {
    const putLoc = `${escHtml(nextToPut.jigId)} — Layer ${nextToPut.layer} · Slot ${nextToPut.row}${nextToPut.col} (Tag ${nextToPut.tag})`;
    putHtml = `<div class="rack-next-put-banner" onclick="rackScrollToSlot('${nextToPut.key}')" style="cursor:pointer" title="Klik untuk menggulir ke slot" role="button" aria-label="Jig berikutnya untuk Penempatan: ${escHtml(nextToPut.jigId)}">
      <div class="np-icon" aria-hidden="true">⬆</div>
      <div class="np-info">
        <div class="np-label">Jig Masuk Selanjutnya · URUTAN NO JIG</div>
        <div class="np-location">${putLoc}</div>
        <div class="np-meta">
          <span><i class="fa-solid fa-box-open" aria-hidden="true"></i> Slot kosong siap untuk MASUK (check-in)</span>
        </div>
      </div>
      <div class="np-qr" id="rack-next-put-qr" title="QR ${escHtml(nextToPut.jigId)}"></div>
    </div>`;
  }
  // Relocated below legend-filter (left column): Put first, then Pick
  const nextSlot = document.getElementById('rack-next-slot');
  const pairHtml = putHtml + pickHtml;
  if (nextSlot) nextSlot.innerHTML = pairHtml;
  else if (pairHtml) html += pairHtml;
  if (typeof QRCode !== 'undefined' && QRCode.CorrectLevel) {
    const putQr = document.getElementById('rack-next-put-qr');
    if (putQr && nextToPut) { try { new QRCode(putQr, { text: nextToPut.jigId, width: 56, height: 56, correctLevel: QRCode.CorrectLevel.M }); } catch (e) {} }
    const pickQr = document.getElementById('rack-next-pick-qr');
    if (pickQr && nextToPick) { try { new QRCode(pickQr, { text: nextToPick.jigId, width: 56, height: 56, correctLevel: QRCode.CorrectLevel.M }); } catch (e) {} }
  }
  if (rackState.loaded && Object.keys(slots).length === 0) {
    html += `<div class="rack-empty-guide">
      <b>Rak masih kosong — mulai dengan 3 langkah:</b>
      <span><i class="fa-solid fa-1"></i> Pindai/ketik WO aktif di modal Jig</span>
      <span><i class="fa-solid fa-2"></i> Ketuk kartu <b>JIG-01</b> yang berkedip</span>
      <span><i class="fa-solid fa-3"></i> Pindai QR JIG-01 untuk MASUK</span>
    </div>`;
  }
  for (let r = 1; r <= (rackState.layerCount || 7); r++) {
    if (rackFilterLayer !== 0 && r !== rackFilterLayer) continue;
    let occ = 0, rowsHtml = '';
    letters.forEach(rL => {
      let cards = '';
      for (let c = 1; c <= cols; c++) {
        const key = `L${r}-${rL}${c}`, e = slots[key], st = rackSlotStatus(e);
        const tagN = Number(slotTagNum(r, c, rL));
        const maxN = rackMaxJigs();
        const inactive = tagN > maxN;
        if (!inactive) {
          if (st === 'empty') empty++; else if (st === 'ready') ready++; else process++;
        }
        if (e) occ++;
        if (inactive) {
          // Deactivated slot (above Max Jigs): grey, not clickable, not counted
          cards += `<div class="rack-slot state-disabled" tabindex="-1" data-key="${key}" aria-disabled="true" title="${escHtml(key)} — tidak beroperasi (di atas Maks ${maxN} Jig)" style="opacity:0.45;cursor:not-allowed;background:rgba(100,100,100,0.08);border-color:rgba(100,100,100,0.15)">
            <div class="rack-slot-top"><span class="rack-slot-title" style="color:#666">Tidak beroperasi</span><span class="rack-slot-tag" style="color:#888">${slotTagNum(r,c,rL)}</span></div>
            <div class="rack-slot-meta" style="margin-top:8px;color:#888">Maks ${maxN} Jig</div>
            <div class="rack-progress" style="opacity:0.2"><div class="rack-progress-fill" style="width:0%"></div></div>
            <div class="rack-slot-meta" style="text-align:center;color:#888">—</div>
          </div>`;
        } else if (e) {
          const elapsed = Date.now() - new Date(e.startTime).getTime();
          const stdMs = (rackState.settings.standardHours || 12) * 3600000;
          const pct = Math.max(0, (elapsed / stdMs) * 100);
          const pctDisp = Math.min(100, pct); // displayed % capped; color scale uses raw pct
          const remaining = Math.max(0, stdMs - elapsed);
          const C = rackGetProgressColor(pct);
          const stateLabel = st === 'ready' ? 'Siap' : 'Proses';
          const timeLabel = pct >= 100 ? 'Siap ✓' : rackFmtDur(remaining) + ' tersisa';
          const isNextPick = nextToPick && nextToPick.key === key;
          const tagNum = slotTagNum(r, c, rL);
          const expectJig = 'JIG-' + tagNum.padStart(2, '0');
          const jigMismatch = normalizeJigIdJs(e.jigId) !== expectJig;
          const expectedOutCode = 'JIG-' + String(rackState.nextOutTag || 1).padStart(2, '0');
          const slotClass = `rack-slot${isNextPick ? ' next-to-pick' : ' state-disabled'}`;
          const slotAttrs = isNextPick
            ? `tabindex="0" role="button" onclick="rackSlotClick('${key}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();rackSlotClick('${key}');}"`
            : `tabindex="-1" aria-disabled="true"`;
          const adminFix = !isNextPick && canMaster()
            ? `<button type="button" class="rack-admin-fix" title="Koreksi darurat admin" onclick="rackAdminCorrection('${key}')">KOREKSI</button>` : '';
          const slotTitle = isNextPick
            ? `${key} · Tag ${tagNum} · Jig ${e.jigId} — ${pctDisp.toFixed(0)}%`
            : `${key} · menunggu giliran ${expectedOutCode}`;
          cards += `<div class="${slotClass}" ${slotAttrs} data-key="${key}" title="${escHtml(slotTitle)}" aria-label="Slot Layer ${key}: ${e.jigId || 'kosong'}, ${pctDisp.toFixed(0)}% selesai" style="background:${C.bg};border-color:${C.border}">
            ${adminFix}
            ${isNextPick ? `<div class="rack-next-pick-badge" aria-label="Jig Keluar Selanjutnya">⬇ Jig Keluar Selanjutnya</div>` : ''}
            <div class="rack-slot-top"><span class="rack-slot-title" style="color:${C.color}">${stateLabel} · ${pctDisp.toFixed(0)}%</span><span class="rack-slot-tag">${tagNum}</span></div>
            <div class="rack-slot-jig" title="Slot ${escHtml(key)} · Tag ${tagNum}">${escHtml(expectJig)}</div>
            ${jigMismatch ? `<div class="rack-slot-meta" style="font-weight:700;color:var(--warning)">⚠ isi: ${escHtml(e.jigId)}</div>` : ''}
            ${e.wo_full ? `<div class="rack-slot-meta" style="font-weight:700;color:var(--accent-blue)">${escHtml(e.wo_full)}</div>` : ''}
            <div class="rack-slot-meta">${escHtml(e.operator || '—')} · ${e.productCount ?? '-'}/${rackState.settings.productPerJig} pcs</div>
            ${e.model ? `<div class="rack-slot-meta" style="font-size:11px;color:#334155">${escHtml(e.model)}</div>` : ''}
            <div class="rack-progress"><div class="rack-progress-fill" style="width:${pctDisp.toFixed(1)}%;background:${C.color}"></div></div>
            <div class="rack-progress-label"><span>${pctDisp.toFixed(0)}%</span><span style="color:${C.color};font-weight:800">${timeLabel}</span></div>
            <div class="rack-slot-timer"><span>${rackFmtDur(elapsed)}</span><span style="font-size:11px;color:#334155">${new Date(e.startTime).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'})}</span></div>
          </div>`;
        } else {
          const isNextPut = nextToPut && nextToPut.key === key;
          const expectedInCode = 'JIG-' + String(rackState.nextInTag || 1).padStart(2, '0');
          const slotClass = `rack-slot state-empty${isNextPut ? ' next-to-put' : ' state-disabled'}`;
          const slotAttrs = isNextPut
            ? `tabindex="0" role="button" onclick="rackSlotClick('${key}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();rackSlotClick('${key}');}"`
            : `tabindex="-1" aria-disabled="true"`;
          const slotTitle = isNextPut ? `${key} · giliran ${expectedInCode}` : `${key} · menunggu ${expectedInCode}`;
          cards += `<div class="${slotClass}" ${slotAttrs} data-key="${key}" title="${escHtml(slotTitle)}" aria-label="Slot kosong ${key}, ${isNextPut ? 'klik untuk mengisi' : 'bukan giliran'}">
            ${isNextPut ? `<div class="rack-next-put-badge" aria-label="Jig Masuk Selanjutnya">⬆ Jig Masuk Selanjutnya</div>` : ''}
            <div class="rack-slot-top"><span class="rack-slot-title">Kosong</span><span class="rack-slot-tag">${slotTagNum(r,c,rL)}</span></div>
            <div class="rack-slot-meta" style="margin-top:8px">${isNextPut ? 'Ketuk untuk mengisi' : `Menunggu ${expectedInCode}`}</div>
            <div class="rack-progress" style="opacity:0.35"><div class="rack-progress-fill" style="width:0%"></div></div>
            <div class="rack-slot-meta" style="text-align:center">—</div>
          </div>`;
        }
      }
      rowsHtml += `<div class="rack-row-line" style="grid-template-columns:repeat(${cols},minmax(132px,1fr))">${cards}</div>`;
    });
    html += `<div class="rack-block"><div class="rack-block-head"><b>Layer ${r}</b><span>${occ}/${rows * cols} Jig</span></div>${rowsHtml}</div>`;
  }
  document.getElementById('rack-grid').innerHTML = html;
  document.getElementById('rack-st-empty').textContent = empty;
  document.getElementById('rack-st-process').textContent = process;
  document.getElementById('rack-st-ready').textContent = ready;
  document.getElementById('rack-st-total').textContent = cap;
  rackRenderWoSummary();
  // Keep 3D pick/put highlights + colors realtime on every 2D render
  // (fire-and-forget; guarded, no recursion: 3D refresh never calls back here)
  try { if (!document.hidden && window.rack3dState && window.rack3dState.initialized && typeof rack3dRefresh === 'function') rack3dRefresh(); } catch (e) {}
}
function rackScrollToSlot(key) {
  const el = document.querySelector(`[data-key="${key}"]`);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.style.outline = '3px solid #047857';
    el.style.outlineOffset = '4px';
    setTimeout(() => { el.style.outline = ''; }, 2000);
  }
}
function rackRenderWoSummary() {
  const slots = (rackState && rackState.slots) || {};
  const openWoList = rackOpenWos || [];
  const woMap = {};
  for (const [key, s] of Object.entries(slots)) {
    if (!s) continue;
    const wo = s.wo_full || '__NOWO__';
    if (!woMap[wo]) woMap[wo] = { wo, model: s.model || '', jigs: 0, actual: 0 };
    woMap[wo].jigs++;
    woMap[wo].actual += s.productCount || 0;
  }
  const rows = Object.values(woMap);
  const el = document.getElementById('rack-wo-summary');
  const body = document.getElementById('rack-wo-summary-body');
  const titleEl = document.getElementById('rack-wo-summary-title');
  if (!rows.length) { el.style.display = 'none'; return; }
  el.style.display = '';
  titleEl.textContent = `WO di Rak — ${rows.length} WO aktif`;
  const fmt = n => Number(n || 0).toLocaleString('id-ID');
  body.innerHTML = rows.map(r => {
    const isOpen = r.wo !== '__NOWO__';
    const openWo = isOpen ? openWoList.find(w => w.no === r.wo) : null;
    const plan = openWo ? openWo.qty_plan : null;
    const model = r.model || (openWo && openWo.model) || '—';
    const pct = plan ? Math.min(100, (r.actual / plan) * 100) : null;
    const barColor = pct !== null ? (pct >= 100 ? '#047857' : pct >= 75 ? '#0f766e' : pct >= 50 ? '#f59e0b' : '#c2410c') : '#999';
    const barHtml = pct !== null ? `<div class="wo-prog"><div class="wo-prog-track"><div class="wo-prog-fill" style="width:${pct.toFixed(1)}%;background:${barColor}"></div></div><span class="wo-prog-pct" style="color:${barColor}">${pct.toFixed(0)}%</span></div>` : '<span class="wo-na">—</span>';
    return `<tr>
      <td class="wo-no" title="${isOpen ? escHtml(r.wo) : 'Tanpa WO'}">${isOpen ? escHtml(r.wo) : '<i>Tanpa WO</i>'}</td>
      <td class="wo-model">${escHtml(model)}</td>
      <td class="num">${r.jigs}</td>
      <td class="num wo-actual">${fmt(r.actual)}</td>
      <td class="num">${plan != null ? fmt(plan) : '—'}</td>
      <td class="wo-progress">${barHtml}</td>
    </tr>`;
  }).join('');
}

// ============================================================
// POLLING & LIFECYCLE
// ============================================================
function rackStartPoll() {
  rackStopPoll();
  rackPoll = setInterval(async () => {
    try {
      await rackRefreshState();
      if (rackSubCurrent === 'dashboard') rackRenderDashboard(); // this also refreshes 3D below
    } catch (e) { /* silent fail */ }
  }, RACK_CONFIG.POLL_INTERVAL);
}
function rackStopPoll() { if (rackPoll) { clearInterval(rackPoll); rackPoll = null; } }
function rackStopDash() {
  if (rackDashT) { clearInterval(rackDashT); rackDashT = null; }
}
async function rackEnterTab(sub = 'dashboard') {
  rackRestoreProduct();
  // Await the first server state BEFORE rendering — otherwise the dashboard
  // paints from stale/empty slots (Next to Put flashes Tag 01, then jumps
  // to the real slot a poll tick later).
  try { await rackRefreshState(true); } catch (e) {}
  rackQrOptions();
  try { await rackFillWoOptions(); } catch (e) {}
  rackRestoreActiveWo();
  const focusTag = rackState.nextOutTag || rackState.nextInTag || 1;
  const focusHome = slotHomeFromTagNum(focusTag);
  rackFilterLayer = focusHome ? focusHome.layer : 0;
  rackRenderFilterBar();
  rackSubTab(sub || 'dashboard');
  rackCapPreview();
  rackStartPoll();
  rackStopDash();
  rackDashT = setInterval(() => { if (rackSubCurrent === 'dashboard') rackRenderDashboard(); }, RACK_CONFIG.DASHBOARD_REFRESH_INTERVAL);
}

// ============================================================
// WO PARSING & PRODUCT HELPERS
// ============================================================
let rackOpenWos = [];
let rackLockedWo = '';
let rackLockedWoInfo = null;
let rackLockedVirtualWo = false;
const RACK_ACTIVE_WO_KEY = 'wfg_rack_active_wo';
const RACK_RECENT_WO_KEY = 'wfg_rack_recent_wos';
let rackWoEditing = false;
let rackWoBackup = null;
let rackSelectedProduct = '';
const RACK_PRODUCT_KEY = 'wfg_rack_product';
function rackPersistProduct() {
  try {
    if (typeof localStorage === 'undefined') return;
    if (rackSelectedProduct) localStorage.setItem(RACK_PRODUCT_KEY, rackSelectedProduct);
    else localStorage.removeItem(RACK_PRODUCT_KEY);
  } catch (e) {}
}
function rackRestoreProduct() {
  try {
    if (typeof localStorage === 'undefined') return;
    rackSelectedProduct = localStorage.getItem(RACK_PRODUCT_KEY) || '';
  } catch (e) { rackSelectedProduct = ''; }
}
function rackRenderProductEntry() {
  const entry = document.getElementById('rack-modal-product-entry');
  const pill = document.getElementById('rack-modal-product-pill');
  const active = _rackModalMode !== 'out';
  if (entry) entry.style.display = (active && !rackSelectedProduct) ? 'block' : 'none';
  if (pill) {
    pill.style.display = (active && rackSelectedProduct) ? 'block' : 'none';
    const txt = document.getElementById('rack-modal-product-pill-text');
    if (txt) txt.innerHTML = `<i class="fa-solid fa-lock"></i> Product No: <b>${escHtml(rackSelectedProduct)}</b>`;
  }
  if (active && !rackSelectedProduct) rackFillProductOptions();
}
async function rackFillProductOptions() {
  const sel = document.getElementById('rack-modal-product-select');
  if (!sel) return;
  await rackGetProducts();
  const prods = Array.isArray(allProductsList) ? allProductsList : [];
  const keep = rackSelectedProduct;
  sel.innerHTML = '<option value="">-- Pilih Product No --</option>' + prods
    .filter(p => p.is_active === 1 || p.is_active === undefined)
    .map(p => `<option value="${escHtml(p.model)}">${escHtml(p.model)} — ${escHtml(p.part_name || '')}</option>`)
    .join('');
  if (keep) sel.value = keep;
}
function rackProductSelected() {
  const sel = document.getElementById('rack-modal-product-select');
  rackSelectedProduct = sel ? String(sel.value || '').trim() : '';
  rackPersistProduct();
  rackRenderProductEntry();
  if (rackSelectedProduct) {
    const jigInput = document.getElementById('rack-modal-jig-input');
    if (jigInput) setTimeout(() => jigInput.focus(), 60);
  }
}
function rackProductChange() {
  const pill = document.getElementById('rack-modal-product-pill');
  if (pill) pill.style.display = 'none';
  const entry = document.getElementById('rack-modal-product-entry');
  if (entry) entry.style.display = 'block';
  rackFillProductOptions();
  const sel = document.getElementById('rack-modal-product-select');
  if (sel) setTimeout(() => sel.focus(), 50);
}
function rackProductRelease() {
  rackSelectedProduct = '';
  rackPersistProduct();
  const sel = document.getElementById('rack-modal-product-select');
  if (sel) sel.value = '';
  rackRenderProductEntry();
  const entry = document.getElementById('rack-modal-product-entry');
  if (entry) entry.style.display = 'block';
  rackFillProductOptions();
  const target = document.getElementById('rack-modal-product-select');
  if (target) setTimeout(() => target.focus(), 50);
}
function rackPersistActiveWo() {
  if (!rackLockedWo) { rackClearPersistedWo(); return; }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(RACK_ACTIVE_WO_KEY, JSON.stringify({
        no: rackLockedWo, info: rackLockedWoInfo, virtual: rackLockedVirtualWo, savedAt: new Date().toISOString()
      }));
    }
  } catch (e) {}
}
function rackRestoreActiveWo() {
  try {
    if (typeof localStorage === 'undefined') return false;
    const raw = localStorage.getItem(RACK_ACTIVE_WO_KEY);
    if (!raw) return false;
    const o = JSON.parse(raw);
    if (!o || !o.no) return false;
    rackLockedWo = String(o.no).trim().toUpperCase();
    rackLockedWoInfo = o.info || null;
    rackLockedVirtualWo = !!o.virtual;
    return true;
  } catch (e) { return false; }
}
function rackClearPersistedWo() {
  try { if (typeof localStorage !== 'undefined') localStorage.removeItem(RACK_ACTIVE_WO_KEY); } catch (e) {}
}
function rackGetRecentWos() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(RACK_RECENT_WO_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.slice(0, 6) : [];
  } catch (e) { return []; }
}
function rackAddRecentWo(no) {
  if (!no) return;
  const list = rackGetRecentWos().filter(x => x !== no);
  list.unshift(no);
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(RACK_RECENT_WO_KEY, JSON.stringify(list.slice(0, 6))); } catch (e) {}
}
function rackRenderRecentWos() {
  const box = document.getElementById('rack-wo-recent');
  if (!box) return;
  const list = rackGetRecentWos();
  box.innerHTML = list.length
    ? list.map(no => `<button type="button" class="tbl-page-btn" style="min-height:32px;font-size:11px" onclick="rackWoUseRecent('${escHtml(no)}')">${escHtml(no)}</button>`).join('')
    : '';
}
function rackWoUseRecent(no) {
  const input = document.getElementById('rack-modal-wo-input');
  if (input) input.value = no;
  rackModalWoSubmit();
}

/* WO format: AAA-YYMM-NNN-NNNN; full QR adds -P{Part}-Q{Qty}-S{Shift}. Bare WO number also accepted. */
function parseWoQr(raw) {
  const t = String(raw || '').trim().toUpperCase();
  // 1) Full QR with part/qty/shift
  const mFull = t.match(/^([A-Z]{3}\d{4}-\d+)-(.+)-Q(\d+)-S([A-Z0-9]+)$/);
  if (mFull) {
    let part = mFull[2];
    if (part.charAt(0) === 'P') part = part.slice(1);
    return { wo: mFull[1], part, qty: parseInt(mFull[3], 10), shift: 'S' + mFull[4], qr: t };
  }
  // 2) Extract WO pattern from any surrounding text
  const mWo = t.match(/([A-Z]{3}\d{4}-\d+)/);
  if (mWo) return { wo: mWo[1], qr: t };
  // 3) Fallback — entire string as WO (lookup will decide)
  return { wo: t };
}
function woNumberFromTextJs(raw) {
  const m = String(raw || '').trim().toUpperCase().match(/[A-Z]{3}-?\d{4}-?\d{2,5}-?\d{3,6}/);
  return m ? m[0] : null;
}
async function rackGetProducts() {
  if (allProductsList && allProductsList.length) return allProductsList;
  try {
    const res = await fetch('/api/rack/products', { headers: { 'Authorization': `Bearer ${authToken}` } });
    allProductsList = await res.json();
  } catch (e) {}
  return allProductsList || [];
}
function rackFindProduct(parsed) {
  if (!parsed.qr || !parsed.part) return null;
  const target = (parsed.part + '-00-80').toUpperCase();
  const prods = allProductsList || [];
  return prods.find(p => String(p.part_number || '').toUpperCase() === target) || null;
}
function rackBuildWoLabel(found, parsed, prod) {
  const model = prod ? prod.model : (found.model || '');
  let label = found.no;
  if (model) label += ' · ' + model;
  if (parsed.qr) label += ` · ${parsed.part} · ${parsed.qty} Nos · Shift ${parsed.shift}`;
  return { label, model, prod };
}
function rackSetWoPill(label, tooltip, mainSel, modalSel) {
  const mainPill = document.getElementById(mainSel);
  const mainLocked = document.getElementById(mainSel.replace('-locked-text', '-locked'));
  const modalPill = modalSel ? document.getElementById(modalSel) : null;
  const textEl = modalPill ? modalPill.querySelector('#rack-modal-wo-pill-text') : null;
  const tip = escHtml(tooltip);
  if (mainPill) { mainPill.textContent = label; }
  if (mainLocked) mainLocked.style.display = 'flex';
  if (mainLocked) mainLocked.title = tip;
  if (textEl) textEl.innerHTML = `<i class="fa-solid fa-lock"></i> WO: ${escHtml(label)}`;
  else if (modalPill) modalPill.innerHTML = `<div id="rack-modal-wo-pill-text"><i class="fa-solid fa-lock"></i> WO: ${escHtml(label)}</div>`;
  if (modalPill) { modalPill.style.display = 'block'; modalPill.title = tip; }
}
function rackWoClear() {
  rackLockedWo = '';
  rackLockedWoInfo = null;
  rackLockedVirtualWo = false;
  rackWoEditing = false;
  rackWoBackup = null;
  rackClearPersistedWo();
}
function rackRenderWoPill() {
  const woPill = document.getElementById('rack-modal-wo-pill');
  const woEntry = document.getElementById('rack-modal-wo-entry');
  if (!woPill) return;
  if (!rackLockedWo) {
    woPill.style.display = 'none';
    if (woEntry) woEntry.style.display = 'block';
    return;
  }
  rackSetWoPill(rackLockedWo, rackLockedWo, 'rack-wo-locked-text', 'rack-modal-wo-pill');
  if (woEntry) woEntry.style.display = 'none';
  rackRenderProductEntry();
}
function rackWoChange() {
  if (!rackLockedWo) return;
  rackWoBackup = { no: rackLockedWo, info: rackLockedWoInfo, virtual: rackLockedVirtualWo };
  rackWoEditing = true;
  const woPill = document.getElementById('rack-modal-wo-pill');
  const woEntry = document.getElementById('rack-modal-wo-entry');
  const woInput = document.getElementById('rack-modal-wo-input');
  if (woPill) woPill.style.display = 'none';
  if (woEntry) woEntry.style.display = 'block';
  const pEntry = document.getElementById('rack-modal-product-entry');
  if (pEntry) pEntry.style.display = 'none';
  const pPill = document.getElementById('rack-modal-product-pill');
  if (pPill) pPill.style.display = 'none';
  rackRenderRecentWos();
  if (woInput) { woInput.value = rackLockedWo; setTimeout(() => { woInput.focus(); woInput.select(); }, 50); }
}
function rackWoRelease() {
  rackWoClear();
  rackRenderWoPill();
  rackRenderRecentWos();
  const woInput = document.getElementById('rack-modal-wo-input');
  if (woInput) { woInput.value = ''; setTimeout(() => woInput.focus(), 50); }
}
async function rackFillWoOptions() {
  try {
    const res = await fetch('/api/rack/wo-orders', { headers: { 'Authorization': `Bearer ${authToken}` } });
    const rows = await res.json();
    rackOpenWos = Array.isArray(rows) ? rows : [];
    if (rackLockedWo && !rackLockedVirtualWo && !rackOpenWos.some(w => String(w.no || '').toUpperCase() === String(rackLockedWo).toUpperCase())) rackWoClear();
    const fsel = document.getElementById('racklog-wo');
    if (fsel && fsel.options.length <= 1) {
      rows.forEach(w => { const o = document.createElement('option'); o.value = w.no; o.textContent = w.no; fsel.appendChild(o); });
    }
  } catch (e) { /* optional */ }
}
async function rackFillSettings() {
  const s = rackState.settings;
  const g = rackGrid();
  document.getElementById('rack-set-rows').value = g.rows;
  document.getElementById('rack-set-cols').value = g.cols;
  document.getElementById('rack-set-hours').value = s.standardHours;
  document.getElementById('rack-set-perjig').value = s.productPerJig;
  document.getElementById('rack-set-layers').value = rackState.layerCount || 7;
  document.getElementById('rack-set-max').value = rackMaxJigs();
  rackCapPreview();
  const admin = canMaster();
  ['rack-set-rows', 'rack-set-cols', 'rack-set-hours', 'rack-set-perjig', 'rack-set-layers', 'rack-set-max'].forEach(id => { const el = document.getElementById(id); if (el) el.disabled = !admin; });
}
function rackCapPreview() {
  const g = rackGrid();
  const readInt = (id, def, min, max) => {
    const el = document.getElementById(id);
    if (!el) return def;
    const v = parseInt(el.value, 10);
    if (!Number.isFinite(v)) return def;
    return Math.max(min, Math.min(max, v));
  };
  const r = readInt('rack-set-rows', g.rows, 1, RACK_ROW_PREFIXES.length);
  const c = readInt('rack-set-cols', g.cols, 1, 12);
  const n = readInt('rack-set-layers', rackState.layerCount || 7, 1, 50);
  const p = readInt('rack-set-perjig', (rackState.settings && rackState.settings.productPerJig) || 36, 1, 1000000);
  const perLayer = r * c;
  const capacity = perLayer * n;
  const maxEl = document.getElementById('rack-set-max');
  let max = parseInt(maxEl && maxEl.value, 10);
  if (!Number.isFinite(max) || max < 1) max = capacity;
  if (max > capacity) {
    max = capacity;
    if (maxEl && document.activeElement !== maxEl) maxEl.value = capacity;
  }
  const totalPcs = max * p;
  const rowTxt = rackRowLetters(r).join(' + ');
  document.getElementById('rack-cap-preview').textContent = `Kapasitas per layer: ${r} baris (${rowTxt}) × ${c} kolom = ${perLayer} Jig · Total ${n} layer: ${capacity} Jig, ${max} slot aktif (~${totalPcs.toLocaleString('id-ID')} pcs @ ${p}/Jig). Urutan MASUK: JIG-${String(rackState.nextInTag || 1).padStart(2, '0')} · urutan KELUAR: JIG-${String(rackState.nextOutTag || 1).padStart(2, '0')}.`;
}
async function rackSaveSettings() {
  if (!canMaster()) { showNotifModal({ title: 'AKSES DITOLAK', message: 'Pengaturan Rak hanya untuk Administrator.', type: 'error', buttonText: 'OK' }); return; }
  try {
    const rowsVal = parseInt(document.getElementById('rack-set-rows').value, 10);
    const colsVal = parseInt(document.getElementById('rack-set-cols').value, 10);
    const countVal = parseInt(document.getElementById('rack-set-layers').value, 10);
    const perJigVal = parseInt(document.getElementById('rack-set-perjig').value, 10);
    const maxEl = document.getElementById('rack-set-max');
    let maxVal = parseInt(maxEl.value, 10);
    if (rowsVal > 0 && colsVal > 0 && countVal > 0) {
      const capacity = rowsVal * colsVal * countVal;
      if (!Number.isFinite(maxVal) || maxVal < 1 || maxVal > capacity) maxVal = capacity;
      maxEl.value = maxVal;
    }
    const res = await fetch('/api/keeping/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
      body: JSON.stringify({ slotRows: rowsVal, slotCols: colsVal, standardHours: parseFloat(document.getElementById('rack-set-hours').value), productPerJig: perJigVal, layerCount: countVal, maxJigs: maxVal }) });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || 'Gagal menyimpan pengaturan.');
    rackState.settings = d.settings;
    if (d.settings && d.settings.layerCount) rackState.layerCount = d.settings.layerCount;
    if (d.settings && d.settings.nextInTag) rackState.nextInTag = d.settings.nextInTag;
    if (d.settings && d.settings.nextOutTag) rackState.nextOutTag = d.settings.nextOutTag;
    showNotifModal({ title: 'PENGATURAN TERSIMPAN', message: 'Pengaturan Rak tersimpan.', type: 'success', buttonText: 'OK' });
    rackCapPreview(); rackRenderDashboard(); rackSyncPrintQr(true);
    if (window.rack3dInit) { try { await window.rack3dInit(); } catch (e) {} }
  } catch (err) {
    showNotifModal({ title: 'GAGAL', message: err.message, type: 'error', buttonText: 'OK' });
  }
}
// ============================================================
// RESTORED: slot/modal/QR/log + showApp (were deleted with 07 cleanup)
// ============================================================
function rackSlotClick(key) {
  // Deactivated slots (tag above Max Jigs) are not clickable
  const tag = rackTagOfKey(key);
  if (tag !== null) {
    if (tag > rackMaxJigs()) {
      showNotifModal({ title: 'SLOT TIDAK BEROPERASI', message: `Slot ${String(key || '').split('-')[1] || key} (Tag ${String(tag).padStart(2, '0')}) berada di atas Maks Jig (${rackMaxJigs()}).`, type: 'warning', buttonText: 'OK' });
      return;
    }
  }
  const e = rackState.slots[key];
  const expectedTurn = e ? (parseInt(rackState.nextOutTag, 10) || 1) : (parseInt(rackState.nextInTag, 10) || 1);
  if (tag !== null && tag !== expectedTurn) {
    showNotifModal({ title: 'BUKAN GILIRAN', message: `Giliran ${e ? 'pengambilan' : 'penempatan'} adalah JIG-${String(expectedTurn).padStart(2, '0')}.`, type: 'warning', buttonText: 'OK' });
    return;
  }
  if (!e) {
    const m = String(key || '').match(/^L(\d+)-/);
    const n = m ? parseInt(m[1], 10) : null;
    if (!n || n < 1 || n > (rackState.layerCount || 7)) return;
    rackModalOpen(key, n);
    return;
  }
  const elapsed = Date.now() - new Date(e.startTime).getTime();
  const ready = elapsed >= (rackState.settings.standardHours || 12) * 3600000;
  const actions = [];
  if (ready && canRackScan()) actions.push({ label: 'KELUAR (check-out)', icon: 'fa-right-from-bracket', fn: () => rackModalOpenOut(key) });
  if (canMaster()) actions.push({ label: 'KOREKSI JIG', icon: 'fa-wrench', fn: () => rackAdminCorrection(key) });
  showNotifModal({
    title: `Layer ${e.layer || ''} · Slot ${key.split('-')[1] || ''}`,
    message: `Jig ${e.jigId}`,
    detail: `Operator: ${e.operator || '-'}\nMulai tahan: ${rackFmtDateTime(e.startTime)}\nBerlalu: ${rackFmtDur(elapsed)} / ${rackState.settings.standardHours}h\nProduk: ${e.productCount ?? '-'} / ${rackState.settings.productPerJig}`,
    type: ready ? 'success' : 'warning', buttonText: 'TUTUP', actions
  });
}
let _rackCorrKey = null;
function rackCorrLocalInput(iso) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function closeRackCorrectionModal() {
  const modal = document.getElementById('modal-rack-correction');
  if (modal) modal.style.display = 'none';
  _rackCorrKey = null;
}
function rackCorrActionChanged() {
  const action = (document.getElementById('rack-corr-action') || {}).value || 'hapus';
  const fields = { scan_ulang: 'jig', ubah_waktu: 'time', ubah_wo: 'wo', ubah_operator: 'operator', ubah_produk: 'product' };
  document.querySelectorAll('.rack-corr-field').forEach(el => { el.style.display = 'none'; });
  const field = fields[action];
  if (field) {
    const el = document.getElementById('rack-corr-field-' + field);
    if (el) el.style.display = 'block';
  }
  const warning = document.getElementById('rack-corr-warning');
  if (warning) {
    if (action === 'hapus') {
      const tag = rackTagOfKey(_rackCorrKey || '');
      const next = tag === null ? 1 : (tag % rackMaxJigs()) + 1;
      warning.style.display = 'block';
      warning.textContent = `Jig akan dihapus. Giliran OUT lompat ke JIG-${String(next).padStart(2, '0')}; nomor di bawahnya dilewati.`;
    } else {
      warning.style.display = 'none';
      warning.textContent = '';
    }
  }
  rackCorrUpdatePreview();
}
function rackCorrUpdatePreview() {
  const box = document.getElementById('rack-corr-preview');
  if (!box) return;
  const e = (rackState.slots || {})[_rackCorrKey];
  if (!e) { box.style.display = 'none'; return; }
  const action = (document.getElementById('rack-corr-action') || {}).value || 'hapus';
  const val = (id) => { const el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
  const pairs = {
    hapus: [e.jigId || '-', 'DIHAPUS'],
    scan_ulang: [e.jigId || '-', val('rack-corr-jig') || '-'],
    ubah_waktu: [rackFmtDateTime(e.startTime), val('rack-corr-time') || '-'],
    ubah_wo: [e.wo_full || '-', val('rack-corr-wo') || '-'],
    ubah_operator: [e.operator || '-', val('rack-corr-operator') || '-'],
    ubah_produk: [e.productCount ?? '-', val('rack-corr-product') || '-']
  };
  const [oldValue, newValue] = pairs[action] || ['-', '-'];
  box.style.display = 'block';
  box.innerHTML = `<b>Preview:</b> <span style="color:var(--text-muted)">${escHtml(oldValue)}</span> <i class="fa-solid fa-arrow-right" style="color:#1d4ed8;margin:0 6px"></i> <b>${escHtml(newValue)}</b>`;
}
function rackAdminCorrection(key) {
  if (!canMaster()) return;
  const e = (rackState.slots || {})[key];
  if (!e) return;
  _rackCorrKey = key;
  const slotLabel = document.getElementById('rack-corr-slot');
  if (slotLabel) slotLabel.textContent = `Slot ${key} · ${e.jigId || '-'} · WO ${e.wo_full || '-'}`;
  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val == null ? '' : val; };
  setVal('rack-corr-jig', e.jigId || '');
  setVal('rack-corr-time', rackCorrLocalInput(e.startTime));
  setVal('rack-corr-wo', e.wo_full || '');
  setVal('rack-corr-operator', e.operator || '');
  setVal('rack-corr-product', e.productCount ?? 0);
  setVal('rack-corr-reason', '');
  const modal = document.getElementById('modal-rack-correction');
  if (modal) modal.style.display = 'flex';
  rackCorrActionChanged();
}
async function rackCorrApply() {
  if (!canMaster() || !_rackCorrKey) return;
  const actionEl = document.getElementById('rack-corr-action');
  const reasonEl = document.getElementById('rack-corr-reason');
  const action = actionEl ? actionEl.value : 'hapus';
  const reason = reasonEl ? String(reasonEl.value || '').trim() : '';
  if (reason.length < 5) {
    showNotifModal({ title: 'ALASAN DIBUTUHKAN', message: 'Koreksi wajib mencantumkan alasan minimal 5 karakter.', type: 'warning', buttonText: 'OK' });
    return;
  }
  const val = (id) => { const el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
  const values = { scan_ulang: val('rack-corr-jig'), ubah_waktu: val('rack-corr-time'), ubah_wo: val('rack-corr-wo'), ubah_operator: val('rack-corr-operator'), ubah_produk: val('rack-corr-product') };
  const value = action === 'hapus' ? '' : values[action];
  if (action !== 'hapus' && !value) {
    showNotifModal({ title: 'NILAI KOSONG', message: 'Isi nilai baru untuk tindakan koreksi ini.', type: 'warning', buttonText: 'OK' });
    return;
  }
  try {
    const res = await fetch('/api/keeping/correction', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` }, body: JSON.stringify({ key: _rackCorrKey, action, value, reason }) });
    const d = await res.json();
    if (!res.ok) throw new Error(d.message || d.error || 'Gagal');
    closeRackCorrectionModal();
    const msg = action === 'hapus' ? `Jig dihapus. Giliran OUT: JIG-${String(d.nextOutTag || 1).padStart(2, '0')}.` : (d.detail || 'Koreksi tersimpan.');
    showUiToast(msg);
    showNotifModal({ title: 'KOREKSI TERSIMPAN', message: msg, type: 'success', buttonText: 'OK' });
    await rackRefreshState(); rackRenderDashboard();
  } catch (err) {
    showNotifModal({ title: 'GAGAL', message: err.message, type: 'error', buttonText: 'OK' });
  }
}
let _rackModalKey = null, _rackModalLayer = null, _rackModalSlot = null;
let _rackModalMode = null, _rackModalExpectedJig = null;
function rackModalOpen(key, layerNum) {
  _rackModalKey = key; _rackModalLayer = layerNum;
  _rackModalMode = null; _rackModalExpectedJig = null;
  const slotMatch = String(key || '').match(/-(.+)$/);
  _rackModalSlot = slotMatch ? slotMatch[1] : null;
  const modal = document.getElementById('modal-rack-scan');
  const titleEl = document.getElementById('rack-modal-title');
  const slotLabel = document.getElementById('rack-modal-slot-label');
  const woEntry = document.getElementById('rack-modal-wo-entry');
  const woPill = document.getElementById('rack-modal-wo-pill');
  const woInput = document.getElementById('rack-modal-wo-input');
  const jigInput = document.getElementById('rack-modal-jig-input');
  const jigResult = document.getElementById('rack-modal-jig-result');
  const woResult = document.getElementById('rack-modal-wo-result');
  const saveBtn = document.getElementById('rack-modal-save-btn');
  titleEl.innerHTML = `<i class="fa-solid fa-layer-group" style="color:var(--accent-cyan)"></i> Pindai QR Jig`;
  slotLabel.innerHTML = `<b>Layer ${layerNum}</b> · Slot <b>${escHtml(slotMatch ? slotMatch[1] : '')}</b>`;
  if (saveBtn) saveBtn.innerHTML = `<i class="fa-solid fa-check"></i> SIMPAN`;
  jigResult.innerHTML = ''; woResult.innerHTML = '';
  rackRenderWoPill();
  rackRenderRecentWos();
  jigInput.value = '';
  modal.style.display = 'flex';
  if (!rackLockedWo) {
    woInput.value = '';
    setTimeout(() => woInput.focus(), 100);
  } else if (!rackSelectedProduct) {
    setTimeout(() => { const s = document.getElementById('rack-modal-product-select'); if (s) s.focus(); }, 120);
  } else {
    setTimeout(() => jigInput.focus(), 100);
  }
}
function rackModalOpenOut(key) {
  const e = rackState.slots[key];
  if (!e) {
    // Slot sudah kosong di database (kemungkinan FORCE_OUT / refresh basi).
    // Auto-refresh dulu, tampilkan info, jangan error.
    const rackMatch = String(key || '').match(/^L(\d+)-/);
    const slotMatch = String(key || '').match(/-(.+)$/);
    const slotName = slotMatch ? slotMatch[1] : key;
    const modal = document.getElementById('modal-rack-scan');
    if (modal) {
      const titleEl = document.getElementById('rack-modal-title');
      const slotLabel = document.getElementById('rack-modal-slot-label');
      const woEntry = document.getElementById('rack-modal-wo-entry');
      const woPill = document.getElementById('rack-modal-wo-pill');
      const woResult = document.getElementById('rack-modal-wo-result');
      const jigInput = document.getElementById('rack-modal-jig-input');
      const jigResult = document.getElementById('rack-modal-jig-result');
      const saveBtn = document.getElementById('rack-modal-save-btn');
      if (titleEl) titleEl.innerHTML = `<i class="fa-solid fa-circle-info" style="color:#1d4ed8"></i> Slot Kosong`;
      if (slotLabel) slotLabel.innerHTML = `<b>Layer ${rackMatch ? parseInt(rackMatch[1], 10) : ''}</b> · Slot <b>${escHtml(slotName)}</b>`;
      if (woEntry) woEntry.style.display = 'none';
      if (woPill) woPill.style.display = 'none';
      const pEntry = document.getElementById('rack-modal-product-entry');
      if (pEntry) pEntry.style.display = 'none';
      const pPill = document.getElementById('rack-modal-product-pill');
      if (pPill) pPill.style.display = 'none';
      if (woResult) woResult.innerHTML = '';
      if (jigInput) jigInput.disabled = true;
      if (jigResult) jigResult.innerHTML = `<div style="color:#1d4ed8;font-size:13px"><i class="fa-solid fa-circle-info"></i> Slot ini sudah kosong di sistem.<br><span style="font-size:11px;color:var(--text-muted)">FORCE_OUT mungkin baru saja terjadi. Segarkan dasbor untuk menyinkronkan.</span></div>`;
      if (saveBtn) saveBtn.disabled = true;
      modal.style.display = 'flex';
      // Auto-refresh state, lalu tampilkan ulang
      rackRefreshState().then(() => {
        const e2 = rackState.slots[key];
        if (!e2) {
          // Masih kosong setelah refresh — tampilkan pesan tetap
          return;
        }
        // Slot terisi lagi — buka ulang modal OUT normal
        rackModalOpenOut(key);
      }).catch(() => {});
    }
    return;
  }
  const rackMatch = String(key || '').match(/^L(\d+)-/);
  _rackModalKey = key;
  _rackModalLayer = e.layer || (rackMatch ? parseInt(rackMatch[1], 10) : null);
  const slotMatch = String(key || '').match(/-(.+)$/);
  _rackModalSlot = slotMatch ? slotMatch[1] : null;
  _rackModalMode = 'out';
  _rackModalExpectedJig = e.jigId;
  const modal = document.getElementById('modal-rack-scan');
  const titleEl = document.getElementById('rack-modal-title');
  const slotLabel = document.getElementById('rack-modal-slot-label');
  const woEntry = document.getElementById('rack-modal-wo-entry');
  const woPill = document.getElementById('rack-modal-wo-pill');
  const woResult = document.getElementById('rack-modal-wo-result');
  const jigInput = document.getElementById('rack-modal-jig-input');
  const jigResult = document.getElementById('rack-modal-jig-result');
  const saveBtn = document.getElementById('rack-modal-save-btn');
  titleEl.innerHTML = `<i class="fa-solid fa-right-from-bracket" style="color:#f59e0b"></i> Konfirmasi KELUAR`;
  slotLabel.innerHTML = `<b>Layer ${_rackModalLayer}</b> · Slot <b>${escHtml(slotMatch ? slotMatch[1] : '')}</b> &nbsp;→&nbsp; <span style="background:rgba(16,185,129,.15);border:1px solid rgba(16,185,129,.35);border-radius:6px;padding:2px 8px;font-weight:800;color:#0f766e">${escHtml(e.jigId)}</span>`;
  woEntry.style.display = 'none';
  woPill.style.display = 'none';
  const productEntry = document.getElementById('rack-modal-product-entry');
  if (productEntry) productEntry.style.display = 'none';
  const productPill = document.getElementById('rack-modal-product-pill');
  if (productPill) productPill.style.display = 'none';
  woResult.innerHTML = '';
  jigResult.innerHTML = `<div style="font-size:12px;color:var(--text-muted)"><i class="fa-solid fa-barcode"></i> Pindai QR Jig yang secara fisik diambil dari slot ini</div>`;
  if (saveBtn) saveBtn.innerHTML = `<i class="fa-solid fa-right-from-bracket"></i> KONFIRMASI KELUAR`;
  jigInput.value = '';
  jigInput.disabled = false;
  if (saveBtn) saveBtn.disabled = false;
  modal.style.display = 'flex';
  setTimeout(() => jigInput.focus(), 100);
}
function closeRackScanModal() {
  if (rackWoEditing && rackWoBackup) {
    rackLockedWo = rackWoBackup.no;
    rackLockedWoInfo = rackWoBackup.info;
    rackLockedVirtualWo = rackWoBackup.virtual;
    rackWoEditing = false;
    rackWoBackup = null;
    rackRenderWoPill();
  }
  document.getElementById('modal-rack-scan').style.display = 'none';
  const jigInput = document.getElementById('rack-modal-jig-input');
  const saveBtn = document.getElementById('rack-modal-save-btn');
  if (jigInput) jigInput.disabled = false;
  if (saveBtn) saveBtn.disabled = false;
  _rackModalKey = null; _rackModalLayer = null;
  _rackModalMode = null; _rackModalExpectedJig = null;
}
function rackHighlightSlot(key) {
  requestAnimationFrame(() => {
    const el = document.querySelector(`.rack-slot[data-key="${key}"]`);
    if (!el) return;
    el.style.transition = 'box-shadow .3s, border-color .3s';
    el.style.boxShadow = '0 0 0 3px rgba(16,185,129,.7), 0 0 20px rgba(16,185,129,.35)';
    el.style.borderColor = '#0f766e';
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.focus();
    setTimeout(() => { el.style.boxShadow = ''; el.style.borderColor = ''; }, 3000);
  });
}
async function rackModalWoSubmit() {
  const input = document.getElementById('rack-modal-wo-input');
  const text = (input.value || '').trim();
  if (!text) return;
  const parsed = parseWoQr(text);
  const extracted = woNumberFromTextJs(text) || woNumberFromTextJs(parsed.wo);
  const v = extracted || parsed.wo;
  if (!v) {
    document.getElementById('rack-modal-wo-result').innerHTML = `<div style="color:var(--danger)"><i class="fa-solid fa-circle-xmark"></i> Format WO tidak valid.</div>`;
    input.focus(); return;
  }
  // auto-reload WO list if empty (token refresh / race condition)
  if (!rackOpenWos.length) {
    try { await rackFillWoOptions(); } catch (e) {}
  }
  let found = rackOpenWos.find(w => String(w.no || '').toUpperCase() === v);
  let virtualWo = false;
  if (!found && extracted) {
    found = { no: v, model: '', status: 'OPEN', virtual: true };
    virtualWo = true;
  }
  if (!found) {
    const woList = rackOpenWos.map(w => w.no).join(', ');
    const hint = woList ? `WO AKTIF: ${woList}` : 'Format WO tidak dikenali. Contoh: WFG-2610-001-0002.';
    document.getElementById('rack-modal-wo-result').innerHTML = `<div style="color:var(--warning);font-size:12px"><i class="fa-solid fa-triangle-exclamation"></i> WO "<b>${escHtml(v)}</b>" tidak valid. ${escHtml(hint)}</div>`;
    input.focus(); input.select(); return;
  }
  rackLockedWo = found.no;
  rackLockedWoInfo = parsed.qr ? parsed : null;
  rackLockedVirtualWo = virtualWo;
  rackAddRecentWo(found.no);
  rackWoEditing = false;
  rackWoBackup = null;
  rackPersistActiveWo();
  document.getElementById('rack-modal-wo-entry').style.display = 'none';
  const prods = await rackGetProducts();
  const prod = rackFindProduct(parsed);
  if (parsed.qr && parsed.part && !prod) {
    document.getElementById('rack-modal-wo-result').innerHTML = `<div style="color:var(--warning);font-size:12px;margin-top:6px"><i class="fa-solid fa-triangle-exclamation"></i> Bagian <b>${escHtml(parsed.part)}</b> tidak terdaftar dalam data master produk. WO tetap terkunci.</div>`;
  }
  const { label } = rackBuildWoLabel(found, parsed, prod);
  if (parsed.qr) rackLockedWoInfo = { ...parsed, productId: prod ? prod.id : null, productModel: prod ? prod.model : null, productName: prod ? prod.part_name : null };
  rackSetWoPill(label, prod ? `Bagian: ${prod.part_name} (ID: ${prod.id})` : label, 'rack-wo-locked-text', 'rack-modal-wo-pill');
  woResult.innerHTML = '';
  rackRenderProductEntry();
  if (rackSelectedProduct) document.getElementById('rack-modal-jig-input').focus();
}
function rackApiErrorMessage(d, res) {
  const parts = [];
  if (d && d.type) parts.push(`[${d.type}]`);
  if (d && d.message) parts.push(d.message);
  if (d && d.error) parts.push(d.error);
  if (!parts.length) parts.push(`HTTP ${res && res.status ? res.status : '?'}`);
  return parts.join(' — ');
}
async function rackModalJigSubmit() {
  if (!canRackScan()) { showNotifModal({ title: 'AKSES DITOLAK', message: 'Pemindaian Rak hanya untuk peran yang berwenang.', type: 'error', buttonText: 'OK' }); return; }
  if (!_rackModalKey || !_rackModalLayer) return;
  const jigInput = document.getElementById('rack-modal-jig-input');
  const text = (jigInput.value || '').trim();
  if (!text) { jigInput.focus(); return; }
  const jigId = normalizeJigIdJs(text);
  let inRackJig = false;
  try {
    const slots = (typeof rackState !== 'undefined' && rackState.slots) || {};
    inRackJig = Object.values(slots).some(s => s && normalizeJigIdJs(s.jigId) === jigId);
  } catch (e) {}
  // OUT mode: verify scan matches expected Jig (normalized: JIG-1 == JIG-01)
  if (_rackModalMode === 'out') {
    // Guard: slot kosong (FORCE_OUT / data basi) — jangan error, informasikan
    if (!_rackModalKey || !_rackModalLayer) {
      document.getElementById('rack-modal-jig-result').innerHTML = `<div style="color:#1d4ed8;font-size:13px"><i class="fa-solid fa-circle-info"></i> Slot sudah kosong. Segarkan dasbor untuk menyinkronkan.</div>`;
      jigInput.select(); jigInput.focus();
      return;
    }
    const expected = _rackModalExpectedJig ? normalizeJigIdJs(_rackModalExpectedJig) : null;
    if (!expected) {
      // Slot terisi tapi expected Jig tidak ada — kemungkinan data basi
      rackRefreshState().then(() => {
        const e2 = rackState.slots[_rackModalKey];
        if (e2) {
          _rackModalExpectedJig = e2.jigId;
          _rackModalMode = 'out';
          rackModalOpenOut(_rackModalKey);
        } else {
          document.getElementById('rack-modal-jig-result').innerHTML = `<div style="color:#1d4ed8;font-size:13px"><i class="fa-solid fa-circle-info"></i> Slot ini sudah kosong. Segarkan dasbor untuk menyinkronkan.</div>`;
        }
      }).catch(() => {});
      return;
    }
    if (jigId !== expected) {
      document.getElementById('rack-modal-jig-result').innerHTML = `<div style="color:var(--danger);font-size:13px"><i class="fa-solid fa-circle-xmark"></i> Jig tidak sesuai — diharapkan <b>${escHtml(_rackModalExpectedJig)}</b></div>`;
      jigInput.select(); jigInput.focus();
      return;
    }
    try {
      const res = await fetch('/api/keeping/scan', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` }, body: JSON.stringify({ jigId, key: _rackModalKey }) });
      const d = await res.json();
      if (!res.ok || !d.ok) {
        document.getElementById('rack-modal-jig-result').innerHTML = `<div style="color:var(--danger);font-size:13px"><i class="fa-solid fa-circle-xmark"></i> ${escHtml(rackApiErrorMessage(d, res))}</div>`;
        jigInput.select(); jigInput.focus();
        return;
      }
      document.getElementById('rack-modal-jig-result').innerHTML = `<div style="color:var(--success);font-size:13px"><i class="fa-solid fa-circle-check"></i> Jig <b>${escHtml(jigId)}</b> dikeluarkan — ${rackFmtDur(d.elapsedMs)}.</div>`;
      showUiToast(`${jigId} dikeluarkan. Giliran OUT: JIG-${String(d.nextOutTag || 1).padStart(2, '0')}.`);
      setTimeout(() => { closeRackScanModal(); rackRefreshState().then(() => rackRenderDashboard()); }, 600);
    } catch (err) {
      document.getElementById('rack-modal-jig-result').innerHTML = `<div style="color:var(--danger);font-size:13px"><i class="fa-solid fa-circle-xmark"></i> ${escHtml(err.message)}</div>`;
    }
    return;
  }
  // IN mode: urutan naik dan Jig-N <-> Slot tag-N selalu ketat.
  const jigNumM = String(jigId).match(/^JIG-(\d+)$/);
  if (jigNumM && !inRackJig) {
    const n = parseInt(jigNumM[1], 10);
    const expectedIn = parseInt(rackState.nextInTag, 10) || 1;
    if (n !== expectedIn) {
      document.getElementById('rack-modal-jig-result').innerHTML = `<div style="color:var(--danger);font-size:13px"><i class="fa-solid fa-circle-xmark"></i> Bukan giliran. Jig masuk berikutnya adalah <b>JIG-${String(expectedIn).padStart(2, '0')}</b>.</div>`;
      jigInput.select(); jigInput.focus();
      return;
    }
  }
  if (rackIsStrict() && jigNumM) {
    const home = slotHomeFromTagNum(parseInt(jigNumM[1], 10));
    const wantSlot = String(_rackModalSlot || '').toUpperCase();
    if (!home || home.layer !== _rackModalLayer || (home.row + home.col) !== wantSlot) {
      const max = rackMaxJigs();
      const nJig = parseInt(jigNumM[1], 10);
      const want = home ? `Layer ${home.layer} · Slot ${home.row}${home.col} (Tag ${home.tag})` : (nJig > max ? `slot aktif (Maks Tag ${String(max).padStart(2, '0')})` : 'kapasitas rak (di luar jangkauan)');
      document.getElementById('rack-modal-jig-result').innerHTML = `<div style="color:var(--danger);font-size:13px"><i class="fa-solid fa-circle-xmark"></i> Jig <b>${escHtml(jigId)}</b> harus pergi ke <b>${escHtml(want)}</b> — bukan slot ini.</div>`;
      jigInput.select(); jigInput.focus();
      return;
    }
  }
  // IN mode: WO wajib. Jika kolom WO berisi WO baru, validasi ulang walau ada WO lama yang tersimpan.
  const woInput = document.getElementById('rack-modal-wo-input');
  const woEntry = document.getElementById('rack-modal-wo-entry');
  const pendingWo = woInput ? String(woInput.value || '').trim() : '';
  const pendingNo = pendingWo ? woNumberFromTextJs(pendingWo) : null;
  if (woEntry && woEntry.style.display !== 'none' && pendingWo) {
    if (pendingNo && (!rackLockedWo || pendingNo !== rackLockedWo)) {
      const restore = rackLockedWo ? { no: rackLockedWo, info: rackLockedWoInfo, virtual: rackLockedVirtualWo } : null;
      rackLockedWo = ''; rackLockedWoInfo = null; rackLockedVirtualWo = false;
      await rackModalWoSubmit();
      if (!rackLockedWo && restore && restore.no) {
        rackLockedWo = restore.no; rackLockedWoInfo = restore.info; rackLockedVirtualWo = restore.virtual;
        rackPersistActiveWo();
      }
    } else if (!rackLockedWo) {
      await rackModalWoSubmit();
    }
  }
  const woVal = rackLockedWo || '';
  if (!inRackJig && !woVal) {
    document.getElementById('rack-modal-jig-result').innerHTML = `<div style="color:var(--warning);font-size:13px"><i class="fa-solid fa-triangle-exclamation"></i> WO belum terkunci. Tekan <b>Enter</b> pada kolom WO atau pindai ulang QR WO (1x di awal sesi).</div>`;
    if (woEntry && woEntry.style.display !== 'none') { woInput.focus(); woInput.select(); }
    else jigInput.focus();
    return;
  }
  if (!inRackJig && !rackSelectedProduct) {
    document.getElementById('rack-modal-jig-result').innerHTML = `<div style="color:var(--warning);font-size:13px"><i class="fa-solid fa-triangle-exclamation"></i> Pilih <b>Product No</b> terlebih dahulu sebelum memindai Jig.</div>`;
    const pEntry = document.getElementById('rack-modal-product-entry');
    if (pEntry) pEntry.style.display = 'block';
    const pSel = document.getElementById('rack-modal-product-select');
    if (pSel) pSel.focus();
    return;
  }
  try {
    const res = await fetch('/api/keeping/scan', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` }, body: JSON.stringify({ layer: _rackModalLayer, jigId, wo_full: woVal || undefined, model: rackSelectedProduct || undefined, slot: _rackModalSlot || undefined }) });
    const d = await res.json();
    if (!res.ok || !d.ok) {
      document.getElementById('rack-modal-jig-result').innerHTML = `<div style="color:var(--danger);font-size:13px"><i class="fa-solid fa-circle-xmark"></i> ${escHtml(rackApiErrorMessage(d, res))}</div>`;
      jigInput.select(); jigInput.focus();
      return;
    }
    if (d.type === 'OUT') {
      document.getElementById('rack-modal-jig-result').innerHTML = `<div style="color:var(--success);font-size:13px"><i class="fa-solid fa-circle-check"></i> Jig <b>${escHtml(jigId)}</b> dikeluarkan — ${rackFmtDur(d.elapsedMs)}.</div>`;
      showUiToast(`${jigId} dikeluarkan. Giliran OUT: JIG-${String(d.nextOutTag || 1).padStart(2, '0')}.`);
    } else {
      const slotKey = d.key || ('L' + d.layer + '-' + d.slot);
      showUiToast(`${jigId} masuk. Giliran IN: JIG-${String(d.nextInTag || 1).padStart(2, '0')}.`);
      closeRackScanModal();
      await rackRefreshState(); rackRenderDashboard();
      setTimeout(() => rackHighlightSlot(slotKey), 600);
      return;
    }
    jigInput.value = ''; jigInput.focus();
    await rackRefreshState(); rackRenderDashboard();
  } catch (err) {
    document.getElementById('rack-modal-jig-result').innerHTML = `<div style="color:var(--danger);font-size:13px"><i class="fa-solid fa-circle-xmark"></i> ${escHtml(err.message)}</div>`;
  }
}
function rackRenderMobileList(cards) {
  const box = document.getElementById('racklog-mobile');
  const wrap = document.getElementById('racklog-table')?.parentElement;
  if (!box) return;
  if (window.innerWidth > 640) {
    box.style.display = 'none';
    if (wrap) wrap.style.display = '';
    return;
  }
  box.style.display = 'grid';
  if (wrap) wrap.style.display = 'none';
  box.innerHTML = cards.length ? cards.join('') : '<div class="rack-mobile-empty">Belum ada data.</div>';
}
async function rackLogsLoad(reset) {
  if (reset) { rackLogsOffset = 0; rackLogs = []; }
  const qs = new URLSearchParams();
  const rk = document.getElementById('racklog-layer').value, ac = document.getElementById('racklog-action').value, tr = document.getElementById('racklog-search').value.trim();
  const rwo = document.getElementById('racklog-wo').value;
  if (rk) qs.set('layer', rk);
  if (ac) qs.set('action', ac);
  if (tr) qs.set('jig', tr);
  if (rwo) qs.set('wo', rwo);
  qs.set('limit', RACK_CONFIG.LOG_PAGE_SIZE); qs.set('offset', rackLogsOffset);
  try {
    const res = await fetch('/api/keeping/logs?' + qs.toString(), { headers: { 'Authorization': `Bearer ${authToken}` } });
    const d = await res.json();
    rackLogsTotal = d.total || 0;
    rackLogs = reset ? (d.logs || []) : rackLogs.concat(d.logs || []);
    rackLogsOffset = rackLogs.length;
    const thead = document.querySelector('#racklog-table thead');
    if (thead) thead.innerHTML = RACKLOG_HEAD_LOG;
    const tag = a => a === 'IN' ? 'Masuk' : (a === 'OUT' ? 'Keluar' : 'Manual');
    const cls = a => a === 'IN' ? 'badge-success' : (a === 'OUT' ? 'badge-warning' : 'badge-info');
    document.getElementById('racklog-body').innerHTML = rackLogs.length ? rackLogs.map(e => `<tr>
      <td style="white-space:nowrap">${escHtml(rackFmtLogTime(e.timestamp))}</td>
      <td><span class="badge ${cls(e.action)}">${tag(e.action)}</span></td>
      <td>${escHtml(e.layer || '-')}</td><td>${escHtml(e.slot || '-')}</td>
      <td><code style="font-size:11px">${escHtml(e.jigId || '-')}</code></td><td>${escHtml(e.operator || '-')}</td>
      <td>${e.wo_full ? `<b>${escHtml(e.wo_full)}</b>` : '-'}</td>
      <td>${e.elapsedMs != null ? rackFmtDur(e.elapsedMs) : '-'}</td>
      <td>${e.action === 'IN' ? '-' : (e.metStandard ? 'Memenuhi standar' : 'Di bawah standar')}</td></tr>`).join('')
      : '<tr><td colspan="9" style="text-align:center;color:var(--text-muted)">Belum ada riwayat.</td></tr>';
    rackRenderMobileList(rackLogs.map(e => `<div class="rack-mobile-card">
      <div class="rm-top"><span class="badge ${cls(e.action)}">${tag(e.action)}</span><b>${escHtml(e.jigId || '-')}</b><span class="rm-slot">L${escHtml(e.layer || '-')} · ${escHtml(e.slot || '-')}</span></div>
      <div class="rm-row"><span>WO</span><b>${escHtml(e.wo_full || '-')}</b></div>
      <div class="rm-row"><span>Operator</span><b>${escHtml(e.operator || '-')}</b></div>
      <div class="rm-row"><span>Durasi</span><b>${e.elapsedMs != null ? rackFmtDur(e.elapsedMs) : '-'}</b></div>
      <div class="rm-row"><span>Waktu</span><b>${escHtml(rackFmtLogTime(e.timestamp))}</b></div>
    </div>`));
    document.getElementById('racklog-info').textContent = `${rackLogs.length} dari ${rackLogsTotal} catatan`;
    document.getElementById('racklog-more').style.display = rackLogs.length < rackLogsTotal ? '' : 'none';
    const pager = document.getElementById('racklog-pager');
    if (pager) pager.style.display = 'none';
  } catch (e) { /* optional */ }
}
function rackLogsMore() { rackLogsLoad(false); }
// History views: cycle (one row per Jig+WO curing lifeline) or raw log
let rackHistView = 'cycle';
const RACKLOG_HEAD_LOG = '<tr><th>Waktu</th><th>Aksi</th><th>Layer</th><th>Slot</th><th>Jig</th><th>Operator</th><th>WO</th><th>Durasi</th><th>Status</th></tr>';
function rackSetHistView(v) {
  rackHistView = v === 'log' ? 'log' : 'cycle';
  const bc = document.getElementById('rack-view-cycle'), bl = document.getElementById('rack-view-log');
  if (bc) bc.classList.toggle('active', rackHistView === 'cycle');
  if (bl) bl.classList.toggle('active', rackHistView === 'log');
  const st = document.getElementById('racklog-status');
  if (st) st.style.display = rackHistView === 'cycle' ? '' : 'none';
  const stats = document.getElementById('rack-cycle-stats');
  if (stats) stats.style.display = rackHistView === 'cycle' ? '' : 'none';
  if (rackHistView === 'cycle') rackCyclesLoad(); else rackLogsLoad(true);
}
// Rich cycle-table UI state (sort / filter / search / paging / expand)
let rackCycleUI = { rows: [], summary: null, standardHours: 12, period: '', sortKey: 'inTime', sortDir: 'asc', status: '', search: '', page: 1, perPage: 20, expanded: new Set(), pageRows: [] };
const CYC_SORT_FN = {
  jigId: c => c.jigId || '', slot: c => c.slot || '', wo: c => c.wo || '',
  inTime: c => c.inTime || '', outTime: c => c.outTime || '',
  durationMs: c => c.durationMs, status: c => c.status || '',
};
function rackCycleStatus(v) {
  rackCycleUI.status = v || '';
  rackCycleUI.page = 1;
  rackRenderCycles();
}
function rackCycleSort(key) {
  if (rackCycleUI.sortKey === key) rackCycleUI.sortDir = rackCycleUI.sortDir === 'asc' ? 'desc' : 'asc';
  else { rackCycleUI.sortKey = key; rackCycleUI.sortDir = 'asc'; }
  rackRenderCycles();
}
function rackCycleKey(c) { return `${c.jigId || ''}||${c.wo || ''}||${c.inTime || ''}||${c.outTime || ''}`; }
function rackCycleToggle(idx) {
  const c = rackCycleUI.pageRows[idx];
  if (!c) return;
  const k = rackCycleKey(c);
  if (rackCycleUI.expanded.has(k)) rackCycleUI.expanded.delete(k);
  else rackCycleUI.expanded.add(k);
  rackRenderCycles();
}
function rackCycleFiltered() {
  const q = rackCycleUI.search, st = rackCycleUI.status;
  let rows = rackCycleUI.rows;
  if (st) rows = rows.filter(c => c.status === st);
  if (q) rows = rows.filter(c => [c.jigId, c.slot, c.wo, c.model, c.inBy, c.outBy].some(x => String(x || '').toUpperCase().includes(q)));
  const fn = CYC_SORT_FN[rackCycleUI.sortKey] || CYC_SORT_FN.inTime;
  const dir = rackCycleUI.sortDir;
  return rows.slice().sort((a, b) => {
    const x = fn(a), y = fn(b);
    const xn = x == null || x === '', yn = y == null || y === '';
    if (xn && yn) return 0;
    if (xn) return 1;
    if (yn) return -1;
    const r = x < y ? -1 : (x > y ? 1 : 0);
    return dir === 'asc' ? r : -r;
  });
}
function rackCycleStatusCls(s) {
  return s === 'Meets standard' ? 'badge-success' : (s === 'Below standard' ? 'badge-warning' : (s === 'Still curing' ? 'badge-info' : (s === 'Manual' ? 'badge-danger' : 'badge-info')));
}
function rackCycleDurColor(s) {
  return s === 'Meets standard' ? '#047857' : (s === 'Below standard' ? '#f59e0b' : (s === 'Still curing' ? '#0369a1' : '#9ca3af'));
}
function rackRenderCycleStats() {
  const el = document.getElementById('rack-cycle-stats');
  if (!el) return;
  el.style.display = '';
  const s = rackCycleUI.summary || {};
  const avg = s.avgDurationMs != null && s.completed ? rackFmtDur(s.avgDurationMs) : '-';
  const card = (icon, cls, val, label, sub, filter, tip) => `
    <div class="rack-stat-card" ${filter !== undefined ? `onclick="rackCycleStatus('${filter}')" title="${escHtml(tip || label)} — klik untuk memfilter" style="cursor:pointer"` : ''}>
      <div class="stat-icon ${cls}"><i class="fa-solid ${icon}"></i></div>
      <div class="stat-value">${val}</div>
      <div class="stat-label">${label}</div>
      ${sub ? `<div class="stat-sub">${sub}</div>` : ''}
    </div>`;
  el.innerHTML =
    card('fa-layer-group', 'total', s.total || 0, 'Siklus', escHtml(rackCycleUI.period), '', 'Semua siklus') +
    card('fa-circle-check', 'ready', s.completed || 0, 'Selesai', `rata-rata ${escHtml(avg)}`) +
    card('fa-spinner', 'process', s.stillCuring || 0, 'Masih dalam proses', '', 'Still curing') +
    card('fa-triangle-exclamation', 'empty', s.belowStandard || 0, 'Di bawah standar', '', 'Below standard');
}
function rackRenderCycles() {
  const ui = rackCycleUI;
  const rows = rackCycleFiltered();
  const totalPages = Math.max(1, Math.ceil(rows.length / ui.perPage));
  if (ui.page > totalPages) ui.page = totalPages;
  const start = (ui.page - 1) * ui.perPage;
  ui.pageRows = rows.slice(start, start + ui.perPage);
  const stdMs = (ui.standardHours || 12) * 3600000;
  const thead = document.querySelector('#racklog-table thead');
  const th = (label, key) => key
    ? `<th class="cyc-sort" onclick="rackCycleSort('${key}')" title="Urutkan berdasarkan ${label}">${label}<span class="sort-ind">${ui.sortKey === key ? (ui.sortDir === 'asc' ? ' ▲' : ' ▼') : ''}</span></th>`
    : `<th>${label}</th>`;
  if (thead) thead.innerHTML = `<tr>${th('Jig', 'jigId')}${th('Slot', 'slot')}${th('WO', 'wo')}${th('Model')}${th('MASUK', 'inTime')}<th>Oleh (MASUK)</th>${th('KELUAR', 'outTime')}<th>Oleh (KELUAR)</th>${th('Durasi', 'durationMs')}${th('Status', 'status')}</tr>`;
  const body = document.getElementById('racklog-body');
  body.innerHTML = ui.pageRows.length ? ui.pageRows.map((c, i) => {
    const pct = c.durationMs != null ? Math.min(100, (c.durationMs / stdMs) * 100) : 0;
    const col = rackCycleDurColor(c.status);
    const open = ui.expanded.has(rackCycleKey(c));
    const detail = open ? `<tr class="cyc-detail"><td colspan="10">
      <span><b>MASUK:</b> ${c.inTime ? escHtml(rackFmtLogTime(c.inTime)) : '—'} oleh ${escHtml(c.inBy || '—')}</span>
      <span style="margin-left:14px"><b>KELUAR:</b> ${c.outTime ? escHtml(rackFmtLogTime(c.outTime)) : '—'} oleh ${escHtml(c.outBy || '—')}</span>
      <span style="margin-left:14px"><b>Produk:</b> ${c.productCount != null ? c.productCount : '—'} pcs</span>
      <span style="margin-left:14px"><b>Standar:</b> ${ui.standardHours}h</span>
    </td></tr>` : '';
    return `<tr class="cyc-row" onclick="rackCycleToggle(${i})" title="Klik untuk melihat detail" style="cursor:pointer">
      <td><code style="font-size:11px">${escHtml(c.jigId || '-')}</code></td>
      <td style="white-space:nowrap">${escHtml(c.slot || '-')}</td>
      <td>${c.wo ? `<b>${escHtml(c.wo)}</b>` : '-'}</td>
      <td>${escHtml(c.model || '-')}</td>
      <td style="white-space:nowrap">${c.inTime ? escHtml(rackFmtLogTime(c.inTime).slice(5)) : '-'}</td>
      <td>${escHtml(c.inBy || '-')}</td>
      <td style="white-space:nowrap">${c.outTime ? escHtml(rackFmtLogTime(c.outTime).slice(5)) : '-'}</td>
      <td>${escHtml(c.outBy || '-')}</td>
      <td style="white-space:nowrap"><span class="cyc-dur"><span class="cyc-dur-track"><span class="cyc-dur-fill" style="width:${pct.toFixed(0)}%;background:${col}"></span></span><span class="cyc-dur-txt">${c.durationMs != null ? rackFmtDur(c.durationMs) : '-'}</span></span></td>
      <td><span class="badge ${rackCycleStatusCls(c.status)}">${escHtml({ 'Meets standard': 'Memenuhi standar', 'Below standard': 'Di bawah standar', 'Still curing': 'Masih dalam proses', 'Manual': 'Manual' }[c.status] || c.status)}</span></td></tr>${detail}`;
  }).join('')
    : '<tr><td colspan="10" style="text-align:center;color:var(--text-muted)">Tidak ada siklus yang cocok.</td></tr>';
  rackRenderMobileList(ui.pageRows.map(c => `<div class="rack-mobile-card">
    <div class="rm-top"><b>${escHtml(c.jigId || '-')}</b><span class="rm-slot">${escHtml(c.slot || '-')}</span><span class="badge ${rackCycleStatusCls(c.status)}">${escHtml({ 'Meets standard': 'Memenuhi standar', 'Below standard': 'Di bawah standar', 'Still curing': 'Masih proses', 'Manual': 'Manual' }[c.status] || c.status)}</span></div>
    <div class="rm-row"><span>WO</span><b>${escHtml(c.wo || '-')}</b></div>
    <div class="rm-row"><span>MASUK</span><b>${c.inTime ? escHtml(rackFmtLogTime(c.inTime)) : '-'} · ${escHtml(c.inBy || '-')}</b></div>
    <div class="rm-row"><span>KELUAR</span><b>${c.outTime ? escHtml(rackFmtLogTime(c.outTime)) : '-'} · ${escHtml(c.outBy || '-')}</b></div>
    <div class="rm-row"><span>Durasi</span><b>${c.durationMs != null ? rackFmtDur(c.durationMs) : '-'}</b></div>
  </div>`));
  rackRenderCycleStats();
  const info = document.getElementById('racklog-info');
  if (info) info.textContent = `${escHtml(ui.period)} • ${rows.length} siklus • halaman ${ui.page}/${totalPages}`;
  const pager = document.getElementById('racklog-pager');
  if (pager) {
    pager.style.display = totalPages > 1 ? 'flex' : 'none';
    pager.innerHTML = totalPages > 1
      ? `<button class="tbl-page-btn" onclick="rackCyclePage(-1)" ${ui.page <= 1 ? 'disabled' : ''}>‹ Sebelumnya</button><span style="font-size:12px;color:var(--text-muted)">${ui.page}/${totalPages}</span><button class="tbl-page-btn" onclick="rackCyclePage(1)" ${ui.page >= totalPages ? 'disabled' : ''}>Berikutnya ›</button>`
      : '';
  }
  const more = document.getElementById('racklog-more');
  if (more) more.style.display = 'none';
}
function rackCyclePage(d) {
  rackCycleUI.page = Math.max(1, rackCycleUI.page + d);
  rackRenderCycles();
}
function rackCsvCell(v) { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }
function rackDownloadCsv(filename, headers, rows) {
  const lines = [headers.map(rackCsvCell).join(','), ...rows.map(r => r.map(rackCsvCell).join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function rackExportCsv() {
  if (rackHistView === 'cycle') {
    const rows = rackCycleFiltered();
    rackDownloadCsv(`RPT-RACK-CYCLES-${rackCycleUI.period || 'all'}.csv`,
      ['Jig', 'Slot', 'WO', 'Model', 'IN', 'IN By', 'OUT', 'OUT By', 'DurationMin', 'Status', 'ProductPcs'],
      rows.map(c => [c.jigId || '', c.slot || '', c.wo || '', c.model || '', c.inTime || '', c.inBy || '', c.outTime || '', c.outBy || '',
        c.durationMs != null ? Math.round(c.durationMs / 60000) : '', c.status || '', c.productCount != null ? c.productCount : '']));
  } else {
    rackDownloadCsv('RPT-RACK-LOG.csv',
      ['Time', 'Action', 'Layer', 'Slot', 'Jig', 'Operator', 'WO', 'ElapsedMin', 'MetStandard'],
      rackLogs.map(e => [e.timestamp || '', e.action || '', e.layer || '', e.slot || '', e.jigId || '', e.operator || '', e.wo_full || '',
        e.elapsedMs != null ? Math.round(e.elapsedMs / 60000) : '', e.metStandard == null ? '' : (e.metStandard ? '1' : '0')]));
  }
}
function rackCycleRange() {
  const t = new Date(), p = (n) => String(n).padStart(2, '0');
  const today = `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`;
  const f = document.getElementById('rack-from'), e = document.getElementById('rack-to');
  let from = (f && /^\d{4}-\d{2}-\d{2}$/.test(f.value)) ? f.value : today;
  let to = (e && /^\d{4}-\d{2}-\d{2}$/.test(e.value)) ? e.value : from;
  if (f && !f.value) f.value = from;
  if (e && !e.value) e.value = to;
  if (to < from) { const tmp = from; from = to; to = tmp; if (f) f.value = from; if (e) e.value = to; }
  return { from, to };
}
async function rackCyclesLoad() {
  const range = (typeof rackCycleRange === 'function') ? rackCycleRange() : { from: '', to: '' };
  const body = document.getElementById('racklog-body');
  const info = document.getElementById('racklog-info');
  try {
    const qs = new URLSearchParams({ from: range.from, to: range.to });
    const res = await fetch('/api/keeping/cycles?' + qs.toString(), { headers: { 'Authorization': `Bearer ${authToken}` } });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || 'Gagal memuat siklus.');
    const period = range.from === range.to ? range.from : `${range.from} → ${range.to}`;
    rackCycleUI.rows = Array.isArray(d.cycles) ? d.cycles : [];
    rackCycleUI.summary = d.summary || null;
    rackCycleUI.standardHours = d.standardHours || 12;
    rackCycleUI.period = period;
    rackCycleUI.page = 1;
    rackCycleUI.expanded = new Set();
    rackRenderCycles();
  } catch (e) {
    rackCycleUI.rows = [];
    body.innerHTML = `<tr><td colspan="10" style="text-align:center;color:var(--danger);padding:20px">Gagal memuat data: ${escHtml(e.message)}</td></tr>`;
    if (info) info.textContent = 'Gagal memuat data.';
  }
}
function rackQrOptions() {
  const sel = document.getElementById('racklog-layer');
  if (sel && sel.options.length <= 1) {
    for (let r = 1; r <= (rackState.layerCount || 7); r++) {
      const o = document.createElement('option'); o.value = String(r); o.textContent = 'Layer ' + r; sel.appendChild(o);
    }
  }
}
function rackQrCard(label, sub, text) {
  const box = document.createElement('div');
  box.className = 'rack-qr-card';
  const cap = document.createElement('div'); cap.className = 'qlbl'; cap.textContent = label;
  const s = document.createElement('div'); s.className = 'qsub'; s.textContent = sub;
  const holder = document.createElement('div');
  holder.style.position = 'relative';
  holder.style.display = 'inline-block';
  box.appendChild(cap); box.appendChild(holder); box.appendChild(s);
  try { new QRCode(holder, { text, width: 110, height: 110, correctLevel: QRCode.CorrectLevel.H }); }
  catch (e) { holder.textContent = text; }
  const num = document.createElement('div');
  num.className = 'qnum';
  num.textContent = String(text).replace(/^JIG-/, '');
  holder.appendChild(num);
  return box;
}
let rackJigRangeTouched = false;
function rackJigRangeEdit() { rackJigRangeTouched = true; }
function rackSyncPrintQr(force) {
  const grid = rackGrid();
  const layers = rackState.layerCount || 7;
  const active = rackMaxJigs();
  const capacity = layers * grid.perLayer;
  const batchMax = Math.min(active, 300);
  const JigHint = document.getElementById('rack-qr-jigs-hint');
  if (JigHint) {
    const inactive = active < capacity ? ` Tag di atas ${active} nonaktif.` : '';
    const batch = capacity > 300 ? ' Maksimal 300 QR per pembuatan.' : '';
    JigHint.textContent = `Jig aktif: 1–${active} dari ${capacity} slot (${grid.rows} baris × ${grid.cols} kolom × ${layers} layer). QR JIG-N selalu cocok dengan Tag N.${inactive}${batch}`;
  }
  if (force) {
    rackJigRangeTouched = false;
    const JigGrid = document.getElementById('rack-qr-jigs');
    if (JigGrid) JigGrid.innerHTML = '';
  }
  const fromEl = document.getElementById('rack-jig-from');
  const toEl = document.getElementById('rack-jig-to');
  let from = 1;
  if (fromEl) {
    fromEl.max = String(active);
    from = parseInt(fromEl.value, 10);
    if (force || !rackJigRangeTouched || !Number.isFinite(from) || from < 1 || from > active) from = 1;
    fromEl.value = String(from);
  }
  if (toEl) {
    toEl.max = String(active);
    let to = parseInt(toEl.value, 10);
    if (force || !rackJigRangeTouched || !Number.isFinite(to) || to < 1) to = batchMax;
    if (to > active) to = active;
    if (to < from) to = from;
    toEl.value = String(to);
  }
}
function rackGenJigQr() {
  const active = rackMaxJigs();
  const fromEl = document.getElementById('rack-jig-from');
  const toEl = document.getElementById('rack-jig-to');
  let from = parseInt(fromEl.value, 10) || 1;
  let to = parseInt(toEl.value, 10) || from;
  from = Math.min(Math.max(from, 1), active);
  to = Math.min(Math.max(to, from), active, from + 299);
  fromEl.value = String(from);
  toEl.value = String(to);
  const g = document.getElementById('rack-qr-jigs');
  g.innerHTML = '';
  for (let n = from; n <= to; n++) {
    const code = 'JIG-' + String(n).padStart(2, '0');
    const home = slotHomeFromTagNum(n);
    const sub = home ? `L${home.layer} · ${home.row}${home.col}` : `JIG-${String(n).padStart(2, '0')}`;
    g.appendChild(rackQrCard(code, sub, code));
  }
}
/* Print ONLY the QR cards in a clean window (no app chrome) → Save as PDF.
   Immune to app print-CSS: the popup carries its own minimal stylesheet. */
function rackPrintQr(gridId, title) {
  const grid = document.getElementById(gridId);
  const cards = grid ? Array.from(grid.querySelectorAll('.rack-qr-card')) : [];
  if (!cards.length) { showNotifModal({ title: 'TIDAK ADA YANG DICETAK', message: 'Klik Buat QR terlebih dahulu sebelum mencetak.', type: 'warning', buttonText: 'OK' }); return; }
  const items = cards.map(c => {
    const lbl = c.querySelector('.qlbl'), sub = c.querySelector('.qsub');
    const img = c.querySelector('img'), cv = c.querySelector('canvas');
    let src = (img && img.src) ? img.src : '';
    if (!src && cv) { try { src = cv.toDataURL('image/png'); } catch (e) { src = ''; } }
    return { label: lbl ? lbl.textContent : '', sub: sub ? sub.textContent : '', num: lbl ? String(lbl.textContent).replace(/^JIG-/, '') : '', src };
  }).filter(x => x.src);
  if (!items.length) { showNotifModal({ title: 'QR BELUM SIAP', message: 'QR belum selesai dirender. Tunggu sebentar lalu coba lagi.', type: 'warning', buttonText: 'OK' }); return; }
  const w = window.open('', '_blank', 'width=1000,height=750');
  if (!w) { showNotifModal({ title: 'POPUP DIBLOKIR', message: 'Browser memblokir jendela cetak. Izinkan popup untuk situs ini lalu coba lagi.', type: 'error', buttonText: 'OK' }); return; }
  const cardHtml = items.map(x => `<div class="pq-card"><div class="pq-lbl">${escHtml(x.label)}</div><div class="pq-qr"><img src="${x.src}"><div class="pq-num">${escHtml(x.num)}</div></div><div class="pq-sub">${escHtml(x.sub)}</div></div>`).join('');
  w.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${escHtml(title)} — Cetak QR</title><style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:Arial,Helvetica,sans-serif;background:#fff;color:#000;padding:10mm}h1{font-size:15px;margin-bottom:1mm}.pq-sub-h{font-size:10px;color:#555;margin-bottom:4mm}.pq-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:4mm}.pq-card{border:1px dashed #888;border-radius:2mm;padding:3mm;display:flex;flex-direction:column;align-items:center;gap:1.5mm;break-inside:avoid}.pq-lbl{font-weight:800;font-size:12px}.pq-qr{position:relative;width:32mm;height:32mm}.pq-qr img{width:100%;height:100%;display:block}.pq-num{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#fff;padding:0 1mm;border-radius:1.5mm;font:800 10mm/1 Arial,sans-serif;color:#000}.pq-sub{font-size:10px;color:#555}</style></head><body><h1>${escHtml(title)}</h1><div class="pq-sub-h">${items.length} kode QR</div><div class="pq-grid">${cardHtml}</div><script>window.onload=function(){setTimeout(function(){window.print()},350)}<\/script></body></html>`);
  w.document.close();
}

function showApp() {
  document.getElementById('login-container').style.display = 'none';
  document.getElementById('app-layout').style.display = 'flex';
  document.getElementById('user-display-name').textContent = userObj.name || userObj.username;
  document.getElementById('user-display-role').textContent = userObj.role ? userObj.role.toUpperCase() : 'PENGGUNA';
  document.getElementById('user-avatar-text').textContent = (userObj.name || userObj.username)[0].toUpperCase();

  // Master Data menu for Admin only (server enforces too)
  document.getElementById('nav-master-group').style.display = canMaster() ? '' : 'none';

  loadProductsDropdown();
  restoreLastTab();
  const anyVisible = Array.from(document.querySelectorAll('.tab-content')).some(el => el.style.display !== 'none');
  if (!anyVisible) switchTab('rack');
}
