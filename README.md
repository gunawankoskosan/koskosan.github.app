# 🏠 Aplikasi Kos Gunawan — Panduan Setup

Aplikasi manajemen kos-kosan berbasis HTML murni dengan penyimpanan di Google Sheets.

---

## 📁 Struktur File

```
koskosan-app/
├── index.html     ← Halaman Login
├── app.html       ← Halaman Aplikasi Utama
├── style.css      ← Semua styling (mobile-first)
├── auth.js        ← Login Google OAuth2
├── sheets.js      ← Koneksi Google Sheets API
└── app.js         ← Logika aplikasi utama
```

---

## ⚙️ LANGKAH SETUP (Wajib Dilakukan Sebelum Digunakan)

### STEP 1 — Buat Google Cloud Project & Client ID

1. Buka: https://console.cloud.google.com/
2. Klik **"New Project"** → beri nama misal "KosGunawan"
3. Di menu kiri: **APIs & Services → Library**
4. Cari & aktifkan: **"Google Sheets API"**
5. Di menu kiri: **APIs & Services → Credentials**
6. Klik **"+ Create Credentials" → "OAuth 2.0 Client IDs"**
7. Application type: **"Web application"**
8. Authorized JavaScript origins: tambahkan URL tempat file di-hosting
   - Jika local: `http://localhost` atau `http://127.0.0.1`
   - Jika hosting: misal `https://namadomain.com`
9. Klik **Create** → Salin **Client ID** yang muncul

### STEP 2 — Masukkan Client ID ke auth.js

Buka `auth.js`, cari baris:
```js
const CLIENT_ID = 'GANTI_DENGAN_CLIENT_ID_GOOGLE_ANDA.apps.googleusercontent.com';
```
Ganti dengan Client ID milik Anda.

---

### STEP 3 — Buat Google Spreadsheet Database

1. Buka: https://sheets.google.com
2. Login dengan **koskosangunawan@gmail.com**
3. Klik **"+ Blank spreadsheet"**
4. Beri nama: **"Database Kos Gunawan"**
5. Buat 3 sheet tab:
   - Sheet1 → rename jadi: **Kamar**
   - Sheet2 → rename jadi: **Pemasukan**
   - Sheet3 → rename jadi: **Pengeluaran**
6. Salin **Spreadsheet ID** dari URL:
   ```
   https://docs.google.com/spreadsheets/d/SPREADSHEET_ID_INI/edit
   ```

### STEP 4 — Masukkan Spreadsheet ID ke sheets.js

Buka `sheets.js`, cari baris:
```js
const SPREADSHEET_ID = 'GANTI_DENGAN_SPREADSHEET_ID_ANDA';
```
Ganti dengan ID spreadsheet Anda.

---

### STEP 5 — Hosting File

Aplikasi ini adalah file HTML statis. Bisa dihosting di:

**Opsi A — GitHub Pages (Gratis)**
1. Buat repository di GitHub
2. Upload semua file ke repository
3. Settings → Pages → Source: main branch
4. Akses via: `https://username.github.io/nama-repo/`

**Opsi B — Netlify (Gratis, mudah)**
1. Buka netlify.com
2. Drag & drop folder ke Netlify
3. Dapatkan URL otomatis

**Opsi C — Local Server**
```bash
# Python
python -m http.server 8080

# Node.js
npx serve .
```
Akses: `http://localhost:8080`

> ⚠️ **PENTING**: File harus dibuka via HTTP server (bukan langsung buka file di browser)
> karena Google OAuth tidak bisa bekerja dengan `file://` protocol.

---

## 🔒 Keamanan

- Hanya **koskosangunawan@gmail.com** yang bisa login
- Token disimpan di sessionStorage (hilang saat tab ditutup)
- Spreadsheet hanya bisa diakses dengan akun Google yang terotorisasi

---

## 📱 Fitur Aplikasi

| Fitur | Keterangan |
|-------|-----------|
| 13 Kamar | Tampil semua kamar dengan status terisi/kosong |
| Status Penghuni | Toggle mudah terisi ↔ kosong |
| Data Penghuni | Nama, HP, tanggal masuk, harga sewa |
| Listrik | Input meter, hitung otomatis Rp 2.000/kWh |
| Input Listrik Massal | Input semua kamar sekaligus |
| Pemasukan | Tambah & lihat per bulan |
| Pengeluaran | Tambah & kategorikan per bulan |
| Laporan Bulanan | Rekap lengkap + saldo |
| Laporan Keseluruhan | Total semua transaksi |
| Tanggal | Semua input memiliki tanggal |
| Multi-device | Bisa diakses dari HP manapun |
| Simpan Otomatis | Semua data tersimpan di Google Sheets |

---

## ❓ FAQ

**Q: Apakah bisa diakses dari beberapa HP sekaligus?**
A: Ya! Semua data tersimpan di Google Sheets, bisa diakses dari mana saja.

**Q: Apakah data aman jika HP hilang?**
A: Ya, data tersimpan di Google Sheets, bukan di HP.

**Q: Bagaimana jika token expired?**
A: Aplikasi otomatis redirect ke halaman login untuk login ulang.

**Q: Apakah bisa digunakan offline?**
A: Tidak, karena data tersimpan di Google Sheets yang membutuhkan internet.
