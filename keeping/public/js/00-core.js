let authToken = localStorage.getItem('wfg_token') || sessionStorage.getItem('wfg_token');
let userObj = JSON.parse(localStorage.getItem('wfg_user') || sessionStorage.getItem('wfg_user') || '{}');

function clearStoredAuth() {
  document.documentElement.classList.remove('has-auth-session');
  localStorage.removeItem('wfg_token');
  localStorage.removeItem('wfg_user');
  sessionStorage.removeItem('wfg_token');
  sessionStorage.removeItem('wfg_user');
  authToken = null;
  userObj = {};
}

// Global guard: 401 = dead session → back to login. 403 = denied role (show error, do NOT log out)
// so role-gated actions do not kick the user out of the session.
const _nativeFetch = window.fetch.bind(window);
window.fetch = async (...args) => {
  const url = String(args[0] || '');
  const res = await _nativeFetch(...args);
  if (res.status === 401 && !url.includes('/api/auth/login') && !url.includes('/api/auth/me')) {
    sessionStorage.setItem('wfg_expired', '1');
    clearStoredAuth();
    location.reload();
    // Hang the caller: page is navigating away
    await new Promise(() => {});
  }
  return res;
};

document.addEventListener('DOMContentLoaded', () => {
  // Verify any stored token before entering the app
  (async () => {
    if (authToken && userObj.username) {
      // Optimistic instant render: don't wait for network roundtrip to paint app
      document.documentElement.classList.add('has-auth-session');
      showApp();
      try {
        const res = await _nativeFetch('/api/auth/me', {
          headers: { 'Authorization': `Bearer ${authToken}` }
        });
        if (!res.ok) throw new Error('invalid session');
        const me = await res.json();
        userObj = { ...userObj, ...(me.user || {}) };
        const nameEl = document.getElementById('user-display-name');
        if (nameEl) nameEl.textContent = userObj.name || userObj.username;
        const roleEl = document.getElementById('user-display-role');
        if (roleEl) roleEl.textContent = userObj.role ? userObj.role.toUpperCase() : 'PENGGUNA';
        const avEl = document.getElementById('user-avatar-text');
        if (avEl) avEl.textContent = (userObj.name || userObj.username)[0].toUpperCase();
      } catch (e) {
        clearStoredAuth();
        const appLayout = document.getElementById('app-layout');
        if (appLayout) appLayout.style.display = 'none';
        const loginCont = document.getElementById('login-container');
        if (loginCont) loginCont.style.display = 'flex';
        showNotifModal({ title: 'SESI BERAKHIR', message: 'Sesi Anda telah berakhir. Silakan masuk lagi.', type: 'warning', buttonText: 'MASUK' });
      }
      return;
    }
    if (sessionStorage.getItem('wfg_expired') === '1') {
      sessionStorage.removeItem('wfg_expired');
      showNotifModal({ title: 'SESI BERAKHIR', message: 'Sesi Anda telah berakhir. Silakan masuk lagi.', type: 'warning', buttonText: 'MASUK' });
    }
  })();

  // Sidebar toggle events
  const sidebar = document.getElementById('sidebar');
  const logoToggle = document.getElementById('logo-icon-toggle');
  const headerToggle = document.getElementById('sidebar-header-toggle');

  logoToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    sidebar.classList.toggle('collapsed');
  });

  headerToggle.addEventListener('click', () => {
    sidebar.classList.toggle('collapsed');
  });
});

function escHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

let notifActions = [];
function runNotifAction(i) {
  const a = notifActions[i];
  closeNotifModal();
  if (a && typeof a.fn === 'function') { try { a.fn(); } catch (e) { console.error(e); } }
}

let uiToastTimer = null;
function showUiToast(message, type = 'success') {
  const el = document.getElementById('ui-toast');
  if (!el) return;
  el.textContent = message;
  el.style.background = type === 'error' ? '#b91c1c' : (type === 'warning' ? '#92400e' : '#0b0f19');
  el.style.display = 'block';
  el.style.animation = 'toastIn .2s ease-out';
  clearTimeout(uiToastTimer);
  uiToastTimer = setTimeout(() => { el.style.display = 'none'; }, 3200);
}

function showNotifModal({ title, message, detail = '', type = 'error', buttonText = 'TUTUP', actions = [] }) {
  const modal = document.getElementById('modal-notif');
  const icon = document.getElementById('modal-notif-icon');
  const titleEl = document.getElementById('modal-notif-title');
  const msgEl = document.getElementById('modal-notif-message');
  const detailEl = document.getElementById('modal-notif-detail');
  const actEl = document.getElementById('modal-notif-actions');
  const card = document.getElementById('modal-notif-card');
  // Target the close button by id: action buttons are also .btn-primary and
  // appear earlier in the DOM, so a plain querySelector would relabel the wrong
  // button (e.g. a destructive action rendered as "CANCEL").
  const btn = document.getElementById('modal-notif-close');
  if (!modal) return alert(`${title}\n${message}\n${detail}`);
  notifActions = Array.isArray(actions) ? actions : [];
  if (actEl) {
    if (notifActions.length) {
      actEl.style.display = 'flex';
      actEl.innerHTML = notifActions.map((a, i) =>
        `<button class="btn-primary" style="flex:1${a.danger ? ';background:linear-gradient(135deg,#ef4444,#dc2626);border-color:#dc2626' : ''}" onclick="runNotifAction(${i})"><i class="fa-solid ${a.icon || 'fa-file-pdf'}"></i> ${a.label}</button>`
      ).join('');
    } else { actEl.style.display = 'none'; actEl.innerHTML = ''; }
  }

  const conf = {
    success:   { icon: 'fa-circle-check',        color: 'var(--success)', border: 'rgba(16,185,129,.5)',  glow: '0 20px 60px rgba(16,185,129,.25)' },
    error:     { icon: 'fa-circle-exclamation',  color: 'var(--danger)',  border: 'rgba(239,68,68,.5)',   glow: '0 20px 60px rgba(239,68,68,.25)' },
    duplicate: { icon: 'fa-clone',               color: 'var(--danger)',  border: 'rgba(239,68,68,.5)',   glow: '0 20px 60px rgba(239,68,68,.25)' },
    warning:   { icon: 'fa-triangle-exclamation',color: 'var(--warning)', border: 'rgba(245,158,11,.5)',  glow: '0 20px 60px rgba(245,158,11,.25)' },
    info:      { icon: 'fa-circle-info',         color: 'var(--accent-cyan)', border: 'rgba(0,242,254,.4)', glow: '0 20px 60px rgba(0,242,254,.2)' }
  }[type] || { icon: 'fa-circle-exclamation', color: 'var(--danger)', border: 'rgba(239,68,68,.5)', glow: '0 20px 60px rgba(239,68,68,.25)' };

  icon.innerHTML = `<i class="fa-solid ${conf.icon}" style="color:${conf.color}"></i>`;
  titleEl.textContent = title;
  msgEl.textContent = message;
  if (detail) { detailEl.style.display = 'block'; detailEl.textContent = detail; }
  else { detailEl.style.display = 'none'; detailEl.textContent = ''; }
  card.style.borderColor = conf.border;
  card.style.boxShadow = conf.glow;
  if (btn) btn.innerHTML = `<i class="fa-solid ${type === 'success' ? 'fa-check' : (buttonText === 'CANCEL' ? 'fa-xmark' : 'fa-barcode')}"></i> ${buttonText}`;
  modal.style.display = 'flex';
}

