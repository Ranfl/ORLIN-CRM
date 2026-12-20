# R8 — Pembaruan kontrak authentication

Semua endpoint private: gunakan cookie HttpOnly dari login dan header
X-ORLIN-SESSION dengan data.sessionKey dari login yang sama. Jangan kirim
Authorization: Bearer. Endpoint publik tidak membutuhkan cookie atau key.

## Postman

POST http://localhost:3000/api/auth/login
Headers: Content-Type: application/json, X-ORLIN-CSRF: 1
Body (raw JSON):

    {"username":"YOUR_USERNAME","password":"YOUR_PASSWORD"}

Status 200, bentuk response (ilustrasi, key asli acak 64 digit hex):

    {
      "success": true,
      "message": "Login berhasil",
      "data": {
        "user": {"id":"1","name":"Owner","username":"owner","role":"owner","isActive":true,"mustChangePassword":false},
        "sessionKey":"<64 hex characters dari respons aktual>"
      }
    }

Cookie jar Postman menyimpan cookie dari Set-Cookie. Salin sessionKey dari
respons aktual ke header request berikutnya:

    GET http://localhost:3000/api/auth/me
    X-ORLIN-SESSION: <sessionKey dari login>

Jangan menyalin token cookie ke Authorization. Untuk request POST/PATCH/
DELETE, tambah X-ORLIN-CSRF: 1. Setelah logout atau reset password,
login kembali dan pakai sessionKey baru. Cookie alone / key alone: 401.
Tes browser dari frontend memakai pengelolaan header otomatis.

## Swagger

Di localhost:3000/api-docs, jalankan POST /api/auth/login. Klik Authorize,
masukkan data.sessionKey (bukan JWT), lalu panggil /api/auth/me.
Swagger tidak menyimpan authorization saat reload. Cookie tetap dikelola
browser; interceptor menambahkan header CSRF untuk metode mutasi.
Pastikan docs hanya diaktifkan pada lingkungan yang memang diizinkan.
Logout lalu clear Authorize setelah pengujian.

## Smoke read-only

Script smoke-readonly memakai ORLIN_SMOKE_COOKIE (cookie name=value)
dan ORLIN_SMOKE_SESSION_KEY (key dari login yang sama). Tetap localhost
saja. Jangan commit nilainya ke Git; hapus env sementara setelah testing.
Alternatif: jalankan GET endpoints dengan Postman. Baseline run ID 4
dipertahankan; hasil validasi sesuai data yang ada di database.

## Offline

Dokumentasi OpenAPI aktif diperbarui oleh install-tab-auth.js.
File HTML offline lama yang sudah pernah dikirim ke client belum
diregenerasi; anggap halaman auth lama superseded oleh catatan R8 ini.
