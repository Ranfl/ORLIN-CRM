# ORLIN CRM Frontend — Checkpoint Step 1–3

React + JavaScript (JSX), Tailwind CSS, Vite. Menggunakan source desain yang disediakan user,
bukan redesign. Backend Node.js + ML Service Python + MySQL tidak diubah.

## Local development
Syarat: Node.js yang memenuhi engine dependency terkunci (disarankan Node 24 seperti project saat ini).
Jalankan backend biasa di http://localhost:3000 dan ML Service di port 8000.
Gunakan hostname localhost secara konsisten untuk browser development.
Pada backend/.env development, pastikan COOKIE_SECURE=false dan CORS_ALLOWED_ORIGINS memuat
http://localhost:5173, tanpa menghapus origin lain yang memang masih diperlukan.
Restart backend jika .env berubah. Jangan gunakan konfigurasi cookie development di production.

Dari folder frontend:
```powershell
npm ci
npm test
npm run build
npm run dev
```
Buka http://localhost:5173/#login. Vite proxy meneruskan /api ke backend. Browser tidak boleh
menghubungi database, FastAPI atau Groq secara langsung. Tidak ada API key di frontend.

## Cakupan checkpoint
- Step 1: folder frontend tunggal, port 5173 strict, same-origin proxy, API client dengan error,
  timeout, abort signal, dan query serializer. Package-lock original tetap digunakan.
- Step 2: login username/password, /auth/me untuk validasi cookie, logout backend, perubahan
  password dengan aturan 15 karakter/72 byte dan login ulang setelah pencabutan sesi.
- Step 3: guard session, force password change, Owner-only user management guard, profil aktual,
  navigasi role-aware, badge notifikasi aktual, expired session dan error state.
- Semua source halaman bisnis existing tetap ada untuk integrasi berikutnya, tidak dimount oleh App.
  Placeholder menandai modul belum terintegrasi; tidak memberikan aksi/mock keberhasilan.
  Search global baru mencari halaman. Quick actions tambah customer/transaksi masih disabled.
- Landing page masih preview desain; kontak fiktif dinonaktifkan, klaim booking/medis tidak digunakan.
  Harga/katalog dan foto harus dikonfirmasi Owner sebelum production. Aset eksternal masih ada.
- Tidak ada perubahan database, migrasi, atau provider WA/email dari paket ini.
  Penggunaan login dan change password tentu mengubah session/password sesuai perilaku backend.

## Visual reference
tokens.css, kelas Tailwind, sidebar, topbar, warna, font dan komposisi auth dipertahankan.
Foto profil dummy diganti inisial user aktual. Form signup dialihkan ke change-password.
Public signup tidak disediakan. Perbaikan kecil: focus visible, scrollbar tidak disembunyikan.

## Development versus production
Vite dev/preview hanya untuk development/testing lokal. Saat production, gunakan hasil npm run build
(folder dist) melalui hosting/static server HTTPS dan reverse proxy /api ke Express pada origin sama.
Setup production bukan cakupan checkpoint ini.

## Test status
npm test: 25/25 lulus (10 test utility existing, 15 test baru API dan route/policy).
Test API menggunakan mock fetch, tidak meneruskan request ke MySQL/Express aktual.
npm ci --offline tidak berhasil di lingkungan pembuat paket (ENOTCACHED Vite); build, browser login,
session cookie dan inspeksi visual perlu diverifikasi di mesin user. Jangan klaim lulus E2E sampai diuji.
Lihat panduan di root ZIP dan API_COVERAGE.md.
