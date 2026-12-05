# AGENTS.md — aturan untuk agent/AI di repo ini

Bahasa komunikasi dan dokumentasi: **Bahasa Indonesia**.

Repo ini adalah **pendamping operasional** site ERPNext live:
`https://erp.chaolong-india.com` (Frappe/ERPNext v16, Docker Desktop, tunnel Cloudflare).
Kode di sini bukan aplikasi utama — aplikasi utama ada di container `frappe_docker-*`.

## WAJIB dibaca sebelum bekerja
0. `docs/AGENT_RULES.md` — **aturan kanonik untuk SEMUA agent** (tahan update + patuh docs).
1. `docs/RULES.md` — apa yang boleh dan tidak boleh dilakukan.
2. `docs/PATCH_ARCHITECTURE.md` — di mana perubahan "tinggal" dan bagaimana pulih setelah update.
3. `docs/UPDATE_RUNBOOK.md` — prosedur update & rollback.
4. `CHANGELOG_FIXES.md` — **cari berdasarkan gejala** (`grep`), jangan baca seluruhnya.

## Ringkasan aturan keras
- **WAJIB:** setiap aktivitas tahan terhadap update ERPNext/Frappe **dan** patuh
  pada dokumentasi resmi <https://docs.frappe.io/framework> /
  <https://docs.frappe.io/erpnext>. Cek versi terpasang sebelum memakai API.
  Rincian, prosedur 7 langkah, dan gate "selesai" ada di `docs/AGENT_RULES.md`.
- **Jangan** jalankan perintah destruktif tanpa izin eksplisit di pesan yang sama:
  `migrate:fresh`, `migrate:reset`, `db:wipe`, `DROP TABLE`, `TRUNCATE`,
  `rm -rf` pada folder data/backup, `git reset --hard`, `git clean -fd`, force-push.
- **Jangan** mengubah file vendor (Frappe/ERPNext/Insights/Solvronix) sebagai "perbaikan permanen".
  File itu akan ditimpa update. Taruh patch di `incl_custom` + `ops/frappe-patches/`.
- **Jangan** hardcode nomor versi dependency. Versi harus diturunkan dari `pyproject.toml` app.
- **Jangan** commit `.env`, password, token, atau kredensial lain.
- **Jangan** menulis `CHANGELOG_FIXES.md` sebelum perubahan terverifikasi.
- **Wajib** ambil backup segar sebelum perubahan yang menyentuh data atau skema.
- **Wajib** jalankan verifikasi setelah perubahan:
  `powershell -File C:\erp\frappe_docker\preflight-check.ps1`
  `powershell -File C:\erp\frappe_docker\post-update-verify.ps1`
- **Wajib** pakai tool edit untuk mengubah file teks, bukan skrip shell/PowerShell pengubah encoding.

## Lokasi penting
| Kebutuhan | Lokasi |
|---|---|
| Script operasional (host) | `C:\erp\frappe_docker\` dan salinan Git di `ops/` |
| Sumber aset UI permanen | volume `sites/private/incl_custom_assets/` |
| Patch Python idempoten | `incl_custom/migration_fixes.py`, `incl_custom/login_customizations.py` |
| Riwayat perubahan terverifikasi | `C:\erp\frappe_docker\CHANGELOG_FIXES.md` |
| Backup DB + offsite | `C:\backup\erpnext\` → `G:\My Drive\ERP-Backups\` |

## Cara kerja yang diharapkan
1. Pahami masalah → kumpulkan bukti (`curl`, `docker logs`, Playwright, query DB).
2. Perbaiki di **layer yang tahan update** (lihat `docs/PATCH_ARCHITECTURE.md`).
3. Uji dengan Playwright/preflight, bukan hanya "terlihat benar".
4. Tulis entri changelog **setelah** terverifikasi, dengan angka nyata.
5. Salin script/aset ke `ops/`, commit, push, dan sync offsite.

Agent baru tidak boleh mengasumsikan sesuatu "sudah ada" hanya karena terlihat di UI —
selalu cek marker/patch status melalui `post-update-verify.ps1`.
