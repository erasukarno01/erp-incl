/* ── TV WALLBOARD (passive ?tv=1) + KEYBOARD/REMOTE NAV + PWA ── */
function isTvMode() {
  try { return new URLSearchParams(location.search).has('tv'); } catch (e) { return false; }
}
let tvTimer = null, tvIdx = 0;
function tvTickClock() {
  const el = document.getElementById('tv-clock');
  if (el) el.textContent = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}
function tvRotate() {
  // Pause rotation while a modal is open or user is typing.
  try {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
    const modalOpen = Array.from(document.querySelectorAll('[id^="modal-"]')).some(m => m.style.display === 'flex');
    if (typing || modalOpen) return;
  } catch (e) {}
  const tabs = ['rack'];
  switchTab(tabs[tvIdx % tabs.length]);
  tvIdx++;
}
function tvEnter() {
  if (document.body.classList.contains('tv')) return;
  document.body.classList.add('tv');
  tvTickClock();
  setInterval(tvTickClock, 1000);
  tvRotate();
  if (!tvTimer) tvTimer = setInterval(tvRotate, 30000);
}
function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      const p = document.exitFullscreen();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } else {
      const el = document.documentElement;
      let p = null;
      if (typeof el.requestFullscreen === 'function') p = el.requestFullscreen();
      else if (typeof el.webkitRequestFullscreen === 'function') el.webkitRequestFullscreen();
      if (p && typeof p.catch === 'function') p.catch(() => {
        showNotifModal({ title: 'LAYAR PENUH DIBLOKIR', message: 'Browser menolak layar penuh (biasanya karena iframe tanpa izin atau perangkat yang tidak didukung). Buka URL langsung, bukan di dalam frame.', type: 'warning', buttonText: 'OK' });
      });
    }
  } catch (e) {
    showNotifModal({ title: 'LAYAR PENUH TIDAK DIDUKUNG', message: 'Perangkat/browser ini tidak mendukung layar penuh.', type: 'warning', buttonText: 'OK' });
  }
}
function updateFullscreenIcon() {
  const on = !!document.fullscreenElement;
  document.querySelectorAll('.fullscreen-icon').forEach(icon => {
    icon.className = on ? 'fa-solid fa-compress fullscreen-icon' : 'fa-solid fa-expand fullscreen-icon';
  });
  const btn = document.getElementById('btn-fullscreen');
  if (btn) btn.title = on ? 'Keluar dari layar penuh' : 'Layar penuh';
}
document.addEventListener('fullscreenchange', updateFullscreenIcon);
document.addEventListener('webkitfullscreenchange', updateFullscreenIcon);
function dismissModal(m) {
  if (!m || m.style.display !== 'flex') return false;
  const fn = {
    'modal-camera': 'closeCameraScan', 'modal-notif': 'closeNotifModal',
    'modal-product': 'closeProductModal',
    'modal-rack-scan': 'closeRackScanModal'
  }[m.id];
  if (fn && typeof window[fn] === 'function') { try { window[fn](); } catch (e) { m.style.display = 'none'; } }
  else m.style.display = 'none';
  return true;
}
function closeTopModal() {
  let closed = false;
  document.querySelectorAll('[id^="modal-"]').forEach(m => { if (dismissModal(m)) closed = true; });
  return closed;
}
function toggleHighContrast() {
  const on = document.body.classList.toggle('hc');
  try { localStorage.setItem('wfg_high_contrast', on ? '1' : '0'); } catch (e) {}
  const btn = document.getElementById('btn-theme');
  if (btn) btn.title = on ? 'Kontras normal' : 'Kontras tinggi';
}
function initA11yNav() {
  try { if (localStorage.getItem('wfg_high_contrast') === '1') document.body.classList.add('hc'); } catch (e) {}
  document.querySelectorAll('.nav-item[data-tab]').forEach(a => {
    a.setAttribute('tabindex', '0');
    a.setAttribute('role', 'button');
    a.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); a.click(); }
    });
  });
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
    if (e.key === 'Escape') {
      if (!closeTopModal()) closeMobileSidebar();
      return;
    }
    if (typing) return;
    if (e.altKey && /^[1-9]$/.test(e.key) && typeof rackSetFilter === 'function') {
      e.preventDefault(); rackSetFilter(parseInt(e.key, 10)); return;
    }
    if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.altKey && typeof rackSlotClick === 'function') {
      const target = document.querySelector('.rack-slot.next-to-put, .rack-slot.next-to-pick');
      if (target && target.dataset.key) { e.preventDefault(); rackSlotClick(target.dataset.key); }
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const items = [...document.querySelectorAll('.nav-item[data-tab]')].filter(el => el.offsetParent !== null);
      if (!items.length) return;
      e.preventDefault();
      const i = items.indexOf(document.activeElement);
      const next = e.key === 'ArrowDown' ? items[(i + 1) % items.length] : items[(i - 1 + items.length) % items.length];
      next.focus();
    }
  });
  document.querySelectorAll('[id^="modal-"]').forEach(m => {
    m.addEventListener('click', (e) => { if (e.target === m) dismissModal(m); });
  });
  window.addEventListener('online', () => document.body.classList.remove('offline'));
  window.addEventListener('offline', () => document.body.classList.add('offline'));
  if (!navigator.onLine) document.body.classList.add('offline');
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
      if (window.caches) {
        caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).catch(() => {});
      }
    });
  }
  if (isTvMode()) {
    const iv = setInterval(() => {
      if (typeof userObj !== 'undefined' && userObj && userObj.username) { clearInterval(iv); tvEnter(); }
    }, 500);
    setTimeout(() => clearInterval(iv), 30000);
  }
}
document.addEventListener('DOMContentLoaded', initA11yNav);
function logout() {
  if (typeof clearStoredAuth === 'function') {
    clearStoredAuth();
  } else {
    document.documentElement.classList.remove('has-auth-session');
    localStorage.removeItem('wfg_token');
    localStorage.removeItem('wfg_user');
    sessionStorage.removeItem('wfg_token');
    sessionStorage.removeItem('wfg_user');
  }
  location.reload();
}

let allProductsList = [];

async function loadProductsDropdown() {
  try {
    const res = await fetch('/api/rack/products', {
      headers: { 'Authorization': `Bearer ${authToken}` }
    });
    const products = await res.json();
    if (!res.ok) return;
    allProductsList = products;
  } catch (err) {
    console.error(err);
  }
}

function toggleMasterMenu() {
  document.querySelector('.nav-group').classList.toggle('closed');
}

