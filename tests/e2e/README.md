# E2E smoke — ERPNext live

Smoke test minimal untuk `https://erp.chaolong-india.com`:

1. Halaman `/login` termuat tanpa error konsol berat.
2. Bila kredensial uji tersedia: login lalu buka `/desk/pu-curing-rack`.

## Menjalankan lokal

```powershell
cd tests\e2e
npm ci
npx playwright install chromium
$env:E2E_BASE_URL = 'https://erp.chaolong-india.com'
$env:E2E_USERNAME = 'akun-uji@domain'
$env:E2E_PASSWORD = 'rahasia-akun-uji'
npm test
```

Tanpa `E2E_USERNAME`/`E2E_PASSWORD`, test autentikasi dilewati (`skipped`) dan
hanya smoke publik yang jalan. Jangan pernah commit kredensial.

Akun uji harus punya salah satu role halaman PU Curing Rack
(System Manager / Manufacturing User / Manufacturing Manager / Stock User /
Quality Manager / Operator) dan wajib dihapus setelah uji, sesuai
`docs/UPDATE_RUNBOOK.md` bagian Uji UI.

## CI

Job `e2e` di `.github/workflows/build.yml` menjalankan smoke publik pada setiap
push/PR. Test autentikasi hanya berjalan bila repo secret
`E2E_USERNAME` dan `E2E_PASSWORD` dikonfigurasi.
