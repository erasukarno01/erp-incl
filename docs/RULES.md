# RULES.md — apa yang boleh dan tidak boleh dilakukan

Dokumen ini ditujukan untuk **siapa pun** yang memegang repo ini, termasuk agent AI baru.
Tidak diasumsikan pengetahuan sesi sebelumnya.

> **Aturan kanonik ada di `docs/AGENT_RULES.md`.** Dokumen itu mengikat semua
> agent tanpa kecuali: setiap aktivitas wajib **tahan update ERPNext/Frappe**
> dan **patuh pada dokumentasi resmi** <https://docs.frappe.io/framework> /
> <https://docs.frappe.io/erpnext>. Bila dokumen ini bertentangan dengan
> `docs/AGENT_RULES.md`, pakai `docs/AGENT_RULES.md`.

## 1. Peta sistem (baca dulu)

Ada tiga lapisan yang berbeda umur dan risikonya:

| Lapisan | Contoh | Tahan terhadap | Tidak tahan terhadap |
|---|---|---|---|
| **Host** | `C:\erp\frappe_docker\compose.yaml`, `.env`, `nginx-template\frappe.conf.template`, `monitor.ps1`, `preflight-check.ps1`, `backup-daily.ps1`, `offsite-backup.ps1`, `post-update-verify.ps1`, `sync-assets.ps1` | `bench update`, rebuild image | Kehilangan disk C: |
| **Volume `sites`** | `sites/private/incl_custom_assets/*` (sumber aset UI) | `bench update`, recreate container | Penghapusan volume Docker |
| **Database** | `Login Page Settings`, `System Settings`, `Scheduled Job Type` | `bench update`, restart container | Restore DB lama |
| **File vendor** | `apps/frappe/...`, `apps/insights/...`, `apps/solvronix_desk/...` | **Tidak ada** — selalu ditimpa update | `bench update`, `git pull`, checkout |

**Kesimpulan penting:** file vendor bersifat **buang-buang (disposable)**.
Jangan pernah menyimpan satu-satunya salinan perbaikan di sana.

## 2. BOLEH

1. **Menyimpan perbaikan permanen** di:
   - `incl_custom/migration_fixes.py` (logika repair idempoten),
   - `incl_custom/login_customizations.py` (patch halaman login),
   - `C:\erp\frappe_docker\incl_custom_patch\*` (sumber di host),
   - `ops/frappe-patches/*` (salinan di Git).
2. **Mengubah DB** lewat Frappe API (`frappe.get_doc(...).save()`), misalnya `session_expiry`, `hero_logo`, `login_with_email_link`.
3. **Menjalankan verifikasi** kapan saja:
   - `powershell -ExecutionPolicy Bypass -File C:\erp\frappe_docker\preflight-check.ps1`
   - `powershell -ExecutionPolicy Bypass -File C:\erp\frappe_docker\post-update-verify.ps1`
4. **Ambil backup segar** kapan saja:
   - `powershell -ExecutionPolicy Bypass -File C:\erp\frappe_docker\backup-daily.ps1`
   - `powershell -ExecutionPolicy Bypass -File C:\erp\frappe_docker\offsite-backup.ps1`
5. **Menambah aset UI baru**: taruh di `ops/frappe-patches/` **dan** `incl_custom_patch/`,
   daftarkan di `ASSET_REGISTRY` (+ `GLOBAL_ASSETS`) di `migration_fixes.py`,
   dan di `$assetRel` pada `monitor.ps1`. `?v=` dihitung otomatis dari hash —
   jangan di-bump manual. Lihat `docs/PATCH_ARCHITECTURE.md` §4b.
6. **Mencari riwayat**: `grep -n -i "<gejala>" CHANGELOG_FIXES.md`, baca hanya entri yang cocok.

## 3. TIDAK BOLEH

1. **Perintah destruktif tanpa izin eksplisit di pesan itu juga:**
   `migrate:fresh`, `migrate:reset`, `migrate:refresh`, `db:wipe`, `db:drop`,
   `DROP DATABASE`, `DROP TABLE`, `TRUNCATE`, `rm -rf` folder backup/data,
   `git reset --hard`, `git clean -fd`, force-push.
2. **Hardcode versi dependency** seperti `litellm==1.103.2` di skrip baru.
   Gunakan pola `derived_requirements()` dari `migration_fixes.py`.
3. **Mengedit file vendor sebagai solusi akhir.** Patch akan hilang pada update berikutnya.
4. **Commit `.env`, password, token, cookie browser, atau file secret uji.**
5. **Menulis entri changelog sebelum terverifikasi.** Jika belum pasti, tandai `PENDING verifikasi`.
6. **Menghapus file di `C:\backup`, `G:\My Drive\ERP-Backups`, atau `sites/private/incl_custom_assets/`** tanpa konfirmasi.
7. **Menjalankan `bench setup requirements` tanpa pemeriksaan** — app `studio` bukan git repo dan bisa menggagalkan. Cek dulu `pip check`.
8. **Mengganggu task Windows** `ERPNext-Monitoring`, `ERPNext-Preflight`, `ERPNext Daily Backup`, `ERPNext-Offsite-Backup` tanpa alasan.
9. **Beranggapan UI benar hanya dari screenshot.** Gunakan Playwright untuk mengukur overlap/console.

## 4. Checklist sebelum menutup pekerjaan

- [ ] Perubahan ada di layer yang tahan update (bukan hanya file vendor).
- [ ] Salinan ada di `ops/` dan sudah di-commit/push.
- [ ] `preflight-check.ps1` → `PASS`.
- [ ] `post-update-verify.ps1` → `RESULT=PASS` (termasuk **kode identik di 6 container**, dan **versi vendor/pip/marker seragam**).
- [ ] Bila ada file patch baru, daftarkan di `sync-app-code.ps1` **dan** `ops/frappe-patches/`.
- [ ] Setelah `bench update`, jalankan `sync-vendor-apps.ps1` untuk menyamakan versi vendor ke backend.
- [ ] HTTPS `https://erp.chaolong-india.com/` → `200`.
- [ ] Entri `CHANGELOG_FIXES.md` ditulis dengan bukti/angka nyata.
- [ ] `offsite-backup.ps1` dijalankan bila ada file baru.

## 5. Jika ragu

Jangan menebak. Kumpulkan bukti dulu:
- `curl -I https://erp.chaolong-india.com/login`
- `docker ps --filter name=frappe_docker`
- `docker logs <container> --tail 50`
- `post-update-verify.ps1`
- Playwright smoke test di `tests/e2e/` (login publik + PU Curing Rack bila kredensial uji tersedia).
