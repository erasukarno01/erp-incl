# Audit bug & todos — ERPNext live (pasca update 2026-12-05)

Status: BERJALAN — next action selesai, sisa todos di bawah · Service: frappe_docker / ops · Diperbarui: 2026-12-05 17:30

## Sedang dikerjakan
Next action audit selesai: scheduler diaktifkan dan guard verifikasi ditambahkan
(Fix #34 terverifikasi). Todos lain belum dieksekusi.

## Status terakhir (terbukti)
- Versi: Frappe 16.63.1, ERPNext 16.62.0, HRMS 16.60.2, Solvronix Desk 3.4.0 (tag),
  India Payroll 16.3.0, India Compliance 16.11.3, Insights 3.51.0, Builder 1.40.1,
  Print Designer 1.6.7, Wiki 3.6.0, Incl Custom 1.0.0.
- `post-update-verify.ps1` → `RESULT=PASS` (vendor v16.63.1 + pip bersih + marker
  lengkap di 6 container; kode patch identik 24 berkas).
- `preflight-check.ps1` → PASS; HTTPS 200; aset UI selaras 10/10.
- Backup segar 20261205_153552 (26,3 MB) + offsite `DONE`.
- Git: commit terakhir `de3d83f`, **ahead 9** dari `origin/master` (belum push).
- `guard_status.json` → `issues: []`.
- Error Log: 51/24 jam, **semua historis** (terbaru 10:48, sebelum perbaikan).
- Tidak ada Scheduled Job Type yang `stopped=1`.
- Scheduler Fix #34: `pause_scheduler=0`, `maintenance_mode=0` di common + frontend
  site config; `bench doctor` → `Workers online: 2` tanpa paused/inactive;
  container scheduler di-restart; RQ job selesai 17:22 & 17:26.
- Guard baru di `preflight-check.ps1` & `post-update-verify.ps1`: FAIL bila
  `pause_scheduler=1`, `maintenance_mode=1`, atau `bench doctor` melaporkan
  paused/inactive. Negative test `pause_scheduler=1` → kedua script FAIL count=2;
  dipulihkan ke 0 → `RESULT=PASS` & preflight PASS.

## Bug ditemukan (berurutan prioritas)
1. **[BLOCKER] Scheduler paused/inactive.** `bench --site frontend doctor` →
   `Scheduler paused for frontend`, `Scheduler inactive for frontend`.
   `common_site_config.json`: `pause_scheduler: 1`, `maintenance_mode: 1`
   (site override `maintenance_mode: 0`, tapi pause tetap 1). Job `apply_all`
   terakhir jalan 14:02, padahal sekarang ~17:00. Dulu pernah diperbaiki di Fix #26,
   tapi kembali setelah update.
2. **[HIGH] Verifikasi tidak menangkap scheduler pause.** `preflight-check.ps1`
   hanya cek `Scheduled Job Type.stopped` dan `LastTaskResult`; tidak cek
   `pause_scheduler` / `bench doctor`. Alarm tetap hijau meski scheduler mati.
3. **[MEDIUM] Error Log 65 unseen** (51 dalam 24 jam) menutupi error baru.
   Semua historis ≤10:48 — perlu dibersihkan setelah dipastikan tidak ada regresi.
4. **[MEDIUM] Print format preview timeout** (`Chromium took too long to start`,
   "Chaolong Work Order", 10:48) belum diperbaiki; bisa berulang.
5. **[MEDIUM] 9 commit belum di-push** ke `origin/master` — risiko hilang bila disk C: gagal.
6. **[MEDIUM] Kode untracked**: `edge-app/` (287 file non-node), `keeping/` (55),
   `docs/bom/` (4), plus 7 file gambar/xlsx/pdf di `docs/`. Belum ada keputusan
   apakah di-commit, dipisah repo, atau diarsipkan. `.env`/`install-credentials.txt`
   sudah ter-ignore.
7. **[LOW] Dokumen usang**: `docs/RULES.md:81` & `docs/UPDATE_RUNBOOK.md:91`
   menyebut folder `pw/` yang tidak ada di repo.
8. **[LOW] Tidak ada E2E/CI test**: `.github/workflows/build.yml` hanya build;
   tidak ada Playwright spec.
9. **[INFO] Solvronix Desk**: tag git `v3.4.0`, tapi `app_version` di DB = 3.3.0
   (pyproject upstream). Bukan bug lokal — perlu konfirmasi ke vendor bila versi UI penting.

## Langkah berikutnya
- [x] Aktifkan scheduler: `bench set-config -g pause_scheduler 0`,
      `bench set-config -g maintenance_mode 0`, restart `frappe_docker-scheduler-1`,
      verifikasi `bench --site frontend doctor` bersih + job jam berikutnya `Complete`.
- [x] Tambah guard di `preflight-check.ps1` / `post-update-verify.ps1`: FAIL bila
      `pause_scheduler=1`, `maintenance_mode=1`, atau `bench doctor` melaporkan paused.
- [ ] Bersihkan Error Log historis setelah verifikasi tidak ada error baru; tambah
      rotasi log harian.
- [ ] Perbaiki/validasi print preview Chromium untuk "Chaolong Work Order".
- [ ] `git push` 9 commit ke `origin/master`.
- [ ] Putuskan + eksekusi nasib `edge-app/`, `keeping/`, `docs/bom/`, aset docs.
- [ ] Perbarui/buang referensi `pw/` di RULES.md & UPDATE_RUNBOOK.md.
- [ ] Tambah minimal E2E (login + `/desk/pu-curing-rack`) ke CI.

## Jangan lakukan
- Jangan hapus `C:\backup\erpnext\app-bundles\`, `vendor-archives/`, atau
  `login.bundle.*.css` — masih dipakai/rollback.
- Jangan jalankan `migrate:fresh`, `migrate:reset`, `db:wipe`, `git reset --hard`,
  `git clean -fd`, atau force-push tanpa izin eksplisit di pesan yang sama.
- Jangan mengubah file vendor sebagai solusi permanen — selalu lewat `incl_custom`
  + `ops/frappe-patches/`.
