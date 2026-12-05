# UPDATE_RUNBOOK.md — prosedur update ERPNext

Ikuti urutan ini persis. Jangan lompat langkah.

## 0. Sebelum mulai
```powershell
powershell -ExecutionPolicy Bypass -File C:\erp\frappe_docker\update-baseline.ps1
```
Ini menyimpan: HTTPS, daftar versi app, `pip check`, status patch, container,
**backup DB segar**, dan salinan offsite ke Google Drive.
Catat nama file baseline yang muncul.

Pastikan tidak ada transaksi penting yang belum di-backup.

## 1. Periksa branch (paling sering bikin gagal)
`bench update` menolak branch `master`, dan gagal bila ada app ber-status detached HEAD.

```powershell
# Lihat branch tiap app
docker exec frappe_docker-backend-1 sh /tmp/list_app_branches.sh
```
Branch yang benar:
- `frappe`, `erpnext`, `hrms`, `india_compliance`, `india_payroll` → `version-16`
- `insights`, `wiki` → `version-3`
- `builder`, `solvronix_desk`, `incl_custom` → `master` (atau `main` sesuai remote)

Bila ada yang detached, arahkan ke branch remote yang sesuai.

## 2. Bersihkan modifikasi vendor
Patch kita sengaja memodifikasi file vendor; `git pull` akan menolak.
Kembalikan file vendor ke versi git **sebelum** update:
```
git checkout -- .    # di tiap app vendor, BUKAN di incl_custom
```
⚠️ Jangan `git clean -fd` sembarangan — banyak file untracked bawaan image.

**Jebakan yang sudah terjadi:**
- App ber-status **detached HEAD** (`git symbolic-ref ...` gagal) membuat `bench update`
  berhenti. Cek `git status -sb`; arahkan ke cabang remote:
  `git fetch upstream main:refs/remotes/upstream/main && git checkout -B main upstream/main`.
  `print_designer` dan `solvronix_desk` sering detached.
- Frappe ≥16.63 butuh **Node ≥24** (`package.json`). Image memakai node v20 di
  `/usr/bin`. Pakai NVM: `export PATH=/home/frappe/.nvm/versions/node/v24.21.0/bin:$PATH`,
  dan pasang yarn ke `/usr/local/bin` bila belum ada. Tanpa ini `yarn install` gagal
  dengan `The engine "node" is incompatible`.
- `bench 5.31.0` bisa gagal di `setup.requirements()` dengan
  `AttributeError: 'App' object has no attribute 'tag'` (karena app `studio` bukan git repo).
  **Lewati** — cek `pip check` manual, lalu lanjut `bench build` + `bench --site frontend migrate`.
  Ini sesuai aturan `docs/RULES.md` poin 3.7.

## 3. Jalankan update
```powershell
docker exec frappe_docker-backend-1 bench update --reset
```
`--reset` diperlukan karena ada file untracked bawaan image yang terhitung "local changes".

Kasus khusus yang sudah pernah terjadi:
- `pkg-config` belum ada → install di container (root): `apt-get update && apt-get install -y pkg-config`
- site-packages ada yang root-owned → `chown -R frappe:root .../site-packages`
- `bench setup requirements` gagal di app `studio` (bukan git repo) → **lewati**, cukup cek `pip check`.

## 4. Build & sinkron aset
```powershell
docker exec frappe_docker-backend-1 bench build
powershell -ExecutionPolicy Bypass -File C:\erp\frappe_docker\sync-assets.ps1
```
`sync-assets.ps1` **wajib** karena `sites/assets` adalah symlink ke folder di dalam image tiap container.
Tanpa ini, halaman login 404 dan login gagal.

## 5. Migrasi
```powershell
docker exec frappe_docker-backend-1 bench --site frontend migrate
```
Bila migrate pertama masih mencatat error import sebelum patch terpasang, jalankan **kali kedua**.
Patch dipasang oleh hook `after_migrate` dan `monitor.ps1`.

## 6. Pulihkan patch & verifikasi
```powershell
powershell -ExecutionPolicy Bypass -File C:\erp\frappe_docker\monitor.ps1
powershell -ExecutionPolicy Bypass -File C:\erp\frappe_docker\preflight-check.ps1
powershell -ExecutionPolicy Bypass -File C:\erp\frappe_docker\post-update-verify.ps1
```
Semua harus: preflight `PASS`, verify `RESULT=PASS`, HTTPS `200`.

## 7. Uji UI (minimal)
- Login dengan akun uji sementara via Playwright.
- Cek console: tidak ada `ReferenceError`, `deprecated`, `Invalid origin`.
- Cek overlap toolbar/sidebar di 6 viewport.
- Hapus akun uji setelah selesai.

Script smoke ada di `tests/e2e/` (Playwright): halaman login publik selalu
diuji; login terautentikasi + `/desk/pu-curing-rack` hanya bila
`E2E_USERNAME`/`E2E_PASSWORD` tersedia. Lihat `tests/e2e/README.md`.

## 8. Dokumentasi
- Tambah entri di `CHANGELOG_FIXES.md` (nomor tertinggi + 1).
- Salin script/aset baru ke `ops/`, commit, push.
- Jalankan `offsite-backup.ps1`.

## 9. Rollback
Jika verifikasi gagal dan tidak bisa diperbaiki cepat:
1. Jangan panik — backup ada di `C:\backup\erpnext\` dan Google Drive.
2. Lihat `docs/UPDATE_RUNBOOK.md` bagian restore drill di `CHANGELOG_FIXES.md` Fix #8.
3. Restore DB ke file `.sql.gz` sebelum update, lalu `bench migrate`.
4. Jalankan `monitor.ps1` + verifikasi ulang.

## 10. Setelah Docker Desktop restart
Container bisa berstatus `Exited(255)`. Jalankan:
```powershell
docker compose -f C:\erp\frappe_docker\compose.yaml up -d
powershell -ExecutionPolicy Bypass -File C:\erp\frappe_docker\monitor.ps1
```
Monitor sekarang juga otomatis mengecek dan menyalin aset build yang hilang.
