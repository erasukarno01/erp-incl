/* ── CAMERA SCAN (rear camera via html5-qrcode; QR + Code128/39/EAN/UPC) ── */
let camScanner = null;

function toggleMobileSidebar() {
  document.getElementById('sidebar').classList.toggle('mobile-open');
  document.getElementById('sidebar-backdrop').classList.toggle('show');
}
function closeMobileSidebar() {
  document.getElementById('sidebar').classList.remove('mobile-open');
  document.getElementById('sidebar-backdrop').classList.remove('show');
}

function camSetStatus(msg, isErr) {
  const el = document.getElementById('camera-status');
  if (el) {
    el.textContent = msg;
    el.style.color = isErr ? 'var(--danger)' : 'var(--text-muted)';
  }
}

const SCANNABLE_INPUT_IDS = [
  'racklog-search', 'wo-search-input',
  'prod-model', 'prod-name', 'prod-number',
  'wo-print-line', 'wo-print-shift', 'wo-print-partno',
  'wo-print-partname', 'wo-print-doc'
];
function detectScanKind(text) {
  const t = String(text || '').trim().toUpperCase();
  if (/^JIG-\d+$/.test(t)) return 'jig';
  if (/[A-Z]{3}-?\d{4}-\d+/.test(t)) return 'wo';
  return 'text';
}
function installScanButtons() {
  SCANNABLE_INPUT_IDS.forEach(id => {
    const input = document.getElementById(id);
    if (!input || input.dataset.scanReady) return;
    if (input.parentElement && input.parentElement.querySelector('[data-scan-button]')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'input-scan-btn';
    btn.dataset.scanButton = '1';
    btn.title = 'Ketik atau pindai QR/barcode';
    btn.setAttribute('aria-label', 'Pindai QR/barcode ke kolom ini');
    btn.innerHTML = '<i class="fa-solid fa-camera"></i>';
    btn.onclick = () => openCameraScan(id);
    input.insertAdjacentElement('afterend', btn);
    input.dataset.scanReady = '1';
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installScanButtons);
else installScanButtons();

async function openCameraScan(inputId) {
  await closeCameraScan();
  const modal = document.getElementById('modal-camera');
  modal.style.display = 'flex';
  camSetStatus('Memulai kamera…');
  try {
    if (typeof Html5Qrcode === 'undefined') {
      throw new Error('Gagal memuat pustaka pemindai. Periksa koneksi internet dan muat ulang.');
    }
    camScanner = new Html5Qrcode('camera-reader');
    let formats;
    if (typeof Html5QrcodeSupportedFormats !== 'undefined') {
      const F = Html5QrcodeSupportedFormats;
      formats = [F.QR_CODE, F.CODE_128, F.CODE_39, F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E];
    }
    const config = { fps: 10, qrbox: { width: 280, height: 180 } };
    if (formats) config.formatsToSupport = formats;
    // Prefer rear camera; fall back gracefully (some devices reject exact constraint)
    try {
      await camScanner.start({ facingMode: { exact: 'environment' } }, config, onCameraDecode, () => {});
    } catch (e1) {
      try {
        await camScanner.start({ facingMode: 'environment' }, config, onCameraDecode, () => {});
      } catch (e2) {
        await camScanner.start({}, config, onCameraDecode, () => {});
      }
    }
    camScanner._targetInputId = inputId;
    camSetStatus('Arahkan kamera belakang ke kode batang / kode QR…');
  } catch (err) {
    camSetStatus('Kamera tidak tersedia: ' + (err.message || err) + ' (memerlukan HTTPS + izin).', true);
  }
}

async function onCameraDecode(text) {
  const inputId = camScanner ? camScanner._targetInputId : null;
  const kind = detectScanKind(text);
  await closeCameraScan();
  const el = inputId ? document.getElementById(inputId) : null;
  if (el) {
    el.value = text;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  if (inputId === 'rack-modal-wo-input' && kind === 'jig') {
    const jigEl = document.getElementById('rack-modal-jig-input');
    if (el) el.value = '';
    if (jigEl) { jigEl.value = text; await rackModalJigSubmit(); }
    return;
  }
  if (inputId === 'rack-modal-jig-input' && kind === 'wo') {
    const woEl = document.getElementById('rack-modal-wo-input');
    if (el) el.value = '';
    if (woEl) { woEl.value = text; await rackModalWoSubmit(); }
    return;
  }
  if (inputId === 'rack-modal-wo-input') await rackModalWoSubmit();
  else if (inputId === 'rack-modal-jig-input') await rackModalJigSubmit();
}

async function closeCameraScan() {
  if (camScanner) {
    try { await camScanner.stop(); } catch (e) {}
    try { camScanner.clear(); } catch (e) {}
    camScanner = null;
  }
  const m = document.getElementById('modal-camera');
  if (m) m.style.display = 'none';
  const r = document.getElementById('camera-reader');
  if (r) r.innerHTML = '';
}

function switchTab(tabId, el, sub) {
  closeMobileSidebar();
  // Master Data tabs for Admin only (server enforces too)
  if (MASTER_TABS.includes(tabId) && !canMaster()) {
    showNotifModal({ title: 'AKSES DITOLAK', message: 'Menu Data Master hanya untuk Administrator.', type: 'error' });
    return;
  }
  document.querySelectorAll('.tab-content').forEach(x => x.style.display = 'none');
  document.querySelectorAll('.nav-item').forEach(x => x.classList.remove('active'));

  document.getElementById(`tab-${tabId}`).style.display = 'block';

  const activeEl = el || document.querySelector(`.nav-item[data-tab="${tabId}"]`);
  if (activeEl) activeEl.classList.add('active');
  // Highlight + expand Master Data group when a child tab is active
  const inMaster = MASTER_TABS.includes(tabId) || !!(el && el.classList.contains('nav-subitem'));
  document.getElementById('nav-master').classList.toggle('active', !!inMaster);
  if (inMaster) document.querySelector('.nav-group').classList.remove('closed');

  const titleMap = {
    'products': 'Data Master › Produk',
    'wo': 'Data Master › Work Order',
    'users': 'Data Master › Pengguna',
    'rack': 'Kontrol Rak Pengering PU'
  };

  document.getElementById('breadcrumb-title').textContent = (el && el.dataset.title) || titleMap[tabId] || 'Rak PU';

  if (tabId === 'products') loadMasterProductsTable();
  if (tabId === 'wo') loadWoOrders();
  if (tabId === 'users') loadMasterUsersTable();
  if (tabId !== 'rack') { rackStopPoll(); rackStopDash(); }
  if (tabId === 'rack') rackEnterTab(sub);
  // Remember last tab so a page refresh returns here (skipped in TV wallboard mode)
  try { if (typeof isTvMode !== 'function' || !isTvMode()) localStorage.setItem('wfg_last_tab', tabId); } catch (e) {}
  }
// Reopen the last visited tab after reload (validated against role access)
function restoreLastTab() {
  let tab = null;
  try { tab = localStorage.getItem('wfg_last_tab'); } catch (e) {}
  // Self-heal: older builds stored the literal string "undefined" (save call
  // lived in the camera-scan path where tabId does not exist) — discard it.
  if (!tab || tab === 'dashboard' || tab === 'undefined') {
    if (tab === 'undefined') { try { localStorage.removeItem('wfg_last_tab'); } catch (e) {} }
    return;
  }
  if (!document.getElementById('tab-' + tab)) return;
  const navEl = document.querySelector(`.nav-item[data-tab="${tab}"]`);
  if (!navEl || navEl.offsetParent === null) return; // hidden for this role
  if (typeof MASTER_TABS !== 'undefined' && MASTER_TABS.includes(tab) && typeof canMaster === 'function' && !canMaster()) return;
  switchTab(tab);
}

