# Dokumentasi operasional ERPNext — Chaolong India

Daftar isi:

1. [`../AGENTS.md`](../AGENTS.md) — aturan untuk agent AI / siapa pun yang memegang repo.
2. [`RULES.md`](RULES.md) — apa yang BOLEH dan TIDAK BOLEH dilakukan.
3. [`PATCH_ARCHITECTURE.md`](PATCH_ARCHITECTURE.md) — di mana patch tinggal & bagaimana pulih setelah update.
4. [`UPDATE_RUNBOOK.md`](UPDATE_RUNBOOK.md) — prosedur update & rollback.
5. [`CHANGELOG_INDEX.md`](CHANGELOG_INDEX.md) — ringkasan Fix #1–#24.

## Fakta singkat
- Site live: `https://erp.chaolong-india.com`
- Aplikasi utama: container `frappe_docker-*` (bukan repo ini).
- Tunnel: `CloudflaredIncl`, config `C:\ProgramData\cloudflared-incl\config.yml`.
- Script operasional: `C:\erp\frappe_docker\` (salinan di `ops/`).
- Backup: `C:\backup\erpnext\` → `G:\My Drive\ERP-Backups\`.
- Riwayat lengkap: `C:\erp\frappe_docker\CHANGELOG_FIXES.md`.

## Kalau hanya ingin cek kesehatan
```powershell
powershell -ExecutionPolicy Bypass -File C:\erp\frappe_docker\preflight-check.ps1
powershell -ExecutionPolicy Bypass -File C:\erp\frappe_docker\post-update-verify.ps1
curl.exe -I https://erp.chaolong-india.com/login
```
Keduanya harus hijau dan HTTPS harus 200.
