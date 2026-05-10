/**
 * AUTH.JS
 * Login biasa menggunakan email + password.
 * Kredensial disimpan di sini (aplikasi laporan pribadi).
 *
 * Untuk mengubah email/password, edit bagian USERS di bawah.
 * Data tetap tersimpan di Google Sheets — login ini hanya
 * sebagai pintu masuk aplikasi.
 */

// ============================================================
// DAFTAR USER YANG DIIZINKAN
// Tambah atau ubah user di sini sesuai kebutuhan.
// ============================================================
const USERS = [
  {
    email:    'gunawankoskosan@gmail.com',
    password: 'gunawan1',        // ← ganti password sesuai keinginan
    nama:     'Admin Kos Gunawan',
  },
  // Tambah user lain di bawah jika perlu:
  // { email: 'user2@gmail.com', password: 'password2', nama: 'User Dua' },
];

// ============================================================
// CEK SESI — jika sudah login, langsung masuk ke app
// ============================================================
window.addEventListener('load', () => {
  const sesi = sessionStorage.getItem('kos_loggedin');
  if (sesi === 'true') {
    window.location.href = 'app.html';
    return;
  }
  initLoginForm();
});

// ============================================================
// INISIALISASI FORM LOGIN
// ============================================================
function initLoginForm() {
  const btnLogin    = document.getElementById('btnLogin');
  const togglePw    = document.getElementById('togglePw');
  const inputEmail  = document.getElementById('inputEmail');
  const inputPw     = document.getElementById('inputPassword');
  const errorEl     = document.getElementById('loginError');

  // Enter di field password langsung submit
  inputPw.addEventListener('keydown', e => {
    if (e.key === 'Enter') doLogin();
  });
  inputEmail.addEventListener('keydown', e => {
    if (e.key === 'Enter') inputPw.focus();
  });

  // Tombol masuk
  btnLogin.addEventListener('click', doLogin);

  // Toggle lihat/sembunyikan password
  if (togglePw) {
    togglePw.addEventListener('click', () => {
      const isText = inputPw.type === 'text';
      inputPw.type  = isText ? 'password' : 'text';
      togglePw.textContent = isText ? '👁️' : '🙈';
    });
  }

  // Sembunyikan error saat user mengetik ulang
  [inputEmail, inputPw].forEach(el => {
    el.addEventListener('input', () => errorEl.classList.add('hidden'));
  });
}

// ============================================================
// LOGIKA LOGIN
// ============================================================
function doLogin() {
  const email    = document.getElementById('inputEmail').value.trim().toLowerCase();
  const password = document.getElementById('inputPassword').value;
  const errorEl  = document.getElementById('loginError');
  const btnLogin = document.getElementById('btnLogin');

  if (!email || !password) {
    errorEl.textContent = '⚠️ Email dan password wajib diisi.';
    errorEl.classList.remove('hidden');
    return;
  }

  // Animasi tombol saat proses
  btnLogin.textContent = 'Memeriksa...';
  btnLogin.disabled    = true;

  setTimeout(() => {
    const user = USERS.find(
      u => u.email.toLowerCase() === email && u.password === password
    );

    if (user) {
      // Login berhasil — simpan sesi
      sessionStorage.setItem('kos_loggedin', 'true');
      sessionStorage.setItem('kos_nama',     user.nama);
      sessionStorage.setItem('kos_email',    user.email);
      // Access token Google Sheets diatur terpisah di sheets.js
      // (menggunakan API Key publik atau token yang sudah dikonfigurasi)
      window.location.href = 'app.html';
    } else {
      // Login gagal
      errorEl.textContent = '⚠️ Email atau password salah.';
      errorEl.classList.remove('hidden');
      btnLogin.textContent = 'Masuk';
      btnLogin.disabled    = false;
      document.getElementById('inputPassword').value = '';
      document.getElementById('inputPassword').focus();
    }
  }, 600); // sedikit delay agar terasa natural
}
