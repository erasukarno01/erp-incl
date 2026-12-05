function closeNotifModal() {
  document.getElementById('modal-notif').style.display = 'none';
}

function togglePassword() {
  const pwdInput = document.getElementById('login-password');
  const pwdIcon = document.getElementById('toggle-pwd-icon');
  if (pwdInput.type === 'password') {
    pwdInput.type = 'text';
    pwdIcon.classList.replace('fa-eye', 'fa-eye-slash');
  } else {
    pwdInput.type = 'password';
    pwdIcon.classList.replace('fa-eye-slash', 'fa-eye');
  }
}

document.getElementById('form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('login-username').value;
  const password = document.getElementById('login-password').value;
  const remember = document.getElementById('remember-me').checked;

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal masuk');

    authToken = data.token;
    userObj = data.user;

    if (remember) {
      localStorage.setItem('wfg_token', authToken);
      localStorage.setItem('wfg_user', JSON.stringify(userObj));
    } else {
      sessionStorage.setItem('wfg_token', authToken);
      sessionStorage.setItem('wfg_user', JSON.stringify(userObj));
    }

    document.documentElement.classList.add('has-auth-session');
    showApp();
  } catch (err) {
    showNotifModal({ title: 'GAGAL MASUK', message: err.message || 'Nama pengguna atau kata sandi tidak valid.', type: 'error', buttonText: 'COBA LAGI' });
  }
});

