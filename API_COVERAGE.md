# ORLIN CRM — API Coverage Matrix
Baseline kontrak: 82 operasi API (81 dari Step 12 + 1 katalog publik R1). Backend tetap menjadi sumber kebenaran;
verifikasi respons runtime di setiap tahap. Status **Terpasang** = source frontend telah memanggil
endpoint, bukan klaim browser E2E sudah lulus. Endpoint internal, webhook, dan monitoring tetap berfungsi
di lapisan yang tepat, bukan dipaksa menjadi tombol UI. ML Service dipanggil melalui backend.
WhatsApp/email provider ditunda tanpa menghapus mode test/live/simulation.

| Method | Endpoint | Frontend step | Status checkpoint 1–18 |
|---|---|---|---|
| DELETE | `/api/ai-advisor/sessions/{id}` | 13 | Terpasang; E2E menunggu |
| DELETE | `/api/customers/{id}` | 5 | Terpasang; E2E menunggu |
| DELETE | `/api/services/{id}` | 5 | Terpasang; E2E menunggu |
| DELETE | `/api/transactions/{id}` | 6 | Alias legacy dari PATCH cancel; tidak membuat tombol duplikat |
| GET | `/api/ai-advisor/sessions` | 13 | Terpasang; E2E menunggu |
| GET | `/api/ai-advisor/sessions/{id}` | 13 | Terpasang; E2E menunggu |
| GET | `/api/ai-advisor/sessions/{id}/messages` | 13 | Terpasang; E2E menunggu |
| GET | `/api/analysis` | 7–8 | Terpasang; E2E menunggu |
| GET | `/api/analysis/model-info` | 7–8 | Terpasang; E2E menunggu |
| GET | `/api/analysis/{id}` | 7–8 | Terpasang; E2E menunggu |
| GET | `/api/analysis/{id}/charts` | 8 | Terpasang; E2E menunggu |
| GET | `/api/analysis/{id}/customers` | 8 | Terpasang; E2E menunggu |
| GET | `/api/analysis/{id}/customers/{customerId}` | 8 | Terpasang pada modul analisis; E2E menunggu |
| GET | `/api/analysis/{id}/profiles` | 8 | Terpasang; E2E menunggu |
| GET | `/api/analysis/{id}/summary` | 7–8 | Terpasang; E2E menunggu |
| GET | `/api/auth/me` | 2–3 | Terpasang; login + CSRF dikonfirmasi user, operasi lain perlu regresi |
| GET | `/api/campaigns` | 11 | Terpasang; E2E menunggu |
| GET | `/api/campaigns/{id}` | 11 | Terpasang; E2E menunggu |
| GET | `/api/campaigns/{id}/delivery-logs` | 12 | Terpasang; E2E menunggu |
| GET | `/api/campaigns/{id}/delivery-readiness` | 12 | Terpasang; E2E menunggu |
| GET | `/api/campaigns/{id}/delivery-summary` | 12 | Terpasang; E2E menunggu |
| GET | `/api/campaigns/{id}/target-preview` | 12 | Terpasang; E2E menunggu |
| GET | `/api/campaigns/{id}/targets` | 12 | Terpasang; E2E menunggu |
| GET | `/api/crm-insights/{analysisRunId}` | 9 | Terpasang pada modul analisis; E2E menunggu |
| GET | `/api/customers` | 5 | Terpasang; E2E menunggu |
| GET | `/api/customers/{id}` | 5 | Terpasang; E2E menunggu |
| GET | `/api/dashboard/summary` | 4 | Terpasang; E2E menunggu |
| GET | `/api/db-health` | 18 / production | Monitoring/manual; tidak perlu tombol user |
| GET | `/api/email-test/verify` | Provider | Ditunda; developer/owner test sesuai kebijakan |
| GET | `/api/health` | 18 / production | Monitoring/manual; tidak perlu tombol user |
| GET | `/api/notifications` | 14 | Terpasang; E2E menunggu |
| GET | `/api/notifications/unread-count` | 3, 14 | Terpasang; E2E menunggu |
| GET | `/api/promotion-strategies` | 10 | Terpasang; E2E menunggu |
| GET | `/api/promotion-strategies/{id}` | 10 | Terpasang; E2E menunggu |
| GET | `/api/public/services` | R1–R2 | Katalog publik aktif; 4 tes backend mock/HTTP lulus; E2E MySQL menunggu |
| GET | `/api/reports/campaigns` | 15 | Terpasang; E2E menunggu |
| GET | `/api/reports/overview` | 15 | Terpasang; E2E menunggu |
| GET | `/api/reports/segmentation` | 15 | Terpasang; E2E menunggu |
| GET | `/api/reports/summary` | 15 | Terpasang; E2E menunggu |
| GET | `/api/reports/transactions` | 15 | Terpasang; E2E menunggu |
| GET | `/api/services` | 5 | Terpasang; E2E menunggu |
| GET | `/api/services/{id}` | 5 | Terpasang; E2E menunggu |
| GET | `/api/transactions` | 6 | Terpasang; E2E menunggu |
| GET | `/api/transactions/{id}` | 6 | Terpasang; E2E menunggu |
| GET | `/api/transactions/{id}/history` | 6 | Terpasang; E2E menunggu |
| GET | `/api/users` | 16 | Terpasang; E2E menunggu |
| GET | `/api/whatsapp/webhook` | Provider | Ditunda; webhook server-to-server |
| PATCH | `/api/ai-advisor/sessions/{id}` | 13 | Terpasang; E2E menunggu |
| PATCH | `/api/campaigns/{id}/cancel` | 12 | Terpasang; E2E menunggu |
| PATCH | `/api/campaigns/{id}/complete` | 12 | Terpasang; E2E menunggu |
| PATCH | `/api/campaigns/{id}/schedule` | 12 | Terpasang; E2E menunggu |
| PATCH | `/api/campaigns/{id}/start` | 12 | Terpasang; E2E menunggu |
| PATCH | `/api/customers/{id}/reactivate` | 5 | Terpasang; E2E menunggu |
| PATCH | `/api/notifications/read-all` | 14 | Terpasang; E2E menunggu |
| PATCH | `/api/notifications/{id}/read` | 14 | Terpasang; E2E menunggu |
| PATCH | `/api/services/{id}/reactivate` | 5 | Terpasang; E2E menunggu |
| PATCH | `/api/transactions/{id}/cancel` | 6 | Terpasang; E2E menunggu |
| PATCH | `/api/users/{id}` | 16 | Terpasang; E2E menunggu |
| PATCH | `/api/users/{id}/status` | 16 | Terpasang; E2E menunggu |
| POST | `/api/ai-advisor/ask` | 13 | Terpasang; Groq/kuota backend, E2E menunggu |
| POST | `/api/ai-advisor/sessions` | 13 | Terpasang; E2E menunggu |
| POST | `/api/analysis/run` | 7–8 | Terpasang; E2E menunggu |
| POST | `/api/auth/change-password` | 2–3 | Terpasang; login + CSRF dikonfirmasi user, operasi lain perlu regresi |
| POST | `/api/auth/login` | 2–3 | Terpasang; login + CSRF dikonfirmasi user, operasi lain perlu regresi |
| POST | `/api/auth/logout` | 2–3 | Terpasang; login + CSRF dikonfirmasi user, operasi lain perlu regresi |
| POST | `/api/campaigns` | 11 | Terpasang; E2E menunggu |
| POST | `/api/campaigns/{id}/generate-targets` | 12 | Terpasang; E2E menunggu |
| POST | `/api/campaigns/{id}/simulate` | 12 | Terpasang; E2E menunggu |
| POST | `/api/campaigns/{id}/test-delivery` | 12 | Terpasang; gated readiness, provider ditunda |
| POST | `/api/crm-insights/{analysisRunId}/generate-notifications` | 9 | Terpasang; E2E menunggu |
| POST | `/api/customers` | 5 | Terpasang; E2E menunggu |
| POST | `/api/email-test/send` | Provider | Ditunda; developer/owner test sesuai kebijakan |
| POST | `/api/notifications/generate-weekly-customers` | 14 | Terpasang; Owner only, E2E menunggu |
| POST | `/api/services` | 5 | Terpasang; E2E menunggu |
| POST | `/api/transactions` | 6 | Terpasang; E2E menunggu |
| POST | `/api/users` | 16 | Terpasang; E2E menunggu |
| POST | `/api/users/{id}/reset-password` | 16 | Terpasang; E2E menunggu |
| POST | `/api/whatsapp/webhook` | Provider | Ditunda; webhook server-to-server |
| PUT | `/api/campaigns/{id}` | 11 | Terpasang; E2E menunggu |
| PUT | `/api/customers/{id}` | 5 | Terpasang; E2E menunggu |
| PUT | `/api/services/{id}` | 5 | Terpasang; E2E menunggu |
| PUT | `/api/transactions/{id}` | 6 | Terpasang; E2E menunggu |

Perbarui status tiap tahap dan catat hasil E2E serta role yang diuji.

**Ringkasan:** 75 dari 82 operasi terintegrasi ke UI (74 sebelumnya + 1 katalog publik). 7 operasi lainnya: 1 alias pembatalan transaksi, 2 monitoring, 2 diagnostic email, dan 2 webhook WhatsApp. Endpoint monitoring tetap dipakai melalui prosedur deployment, bukan tombol pengguna. Test/live provider masih dinonaktifkan; simulasi tetap tersedia. Tidak ada klaim browser E2E sudah selesai.

**R4–R6:** kontrak tetap 82 operasi (75 terhubung UI). Referensi pemanggilan API dibandingkan melalui AST tanpa pemanggilan yang hilang. Tampilan internal disederhanakan tanpa menambah/mengganti endpoint; landing tidak diubah. E2E lokal masih menunggu.
