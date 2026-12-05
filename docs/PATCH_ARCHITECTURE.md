# PATCH_ARCHITECTURE.md — di mana perubahan "tinggal"

Tujuan dokumen ini: agent baru bisa melanjutkan tanpa tahu riwayat obrolan.

## 1. Prinsip utama
File di dalam container (`apps/frappe`, `apps/insights`, `apps/solvronix_desk`, dll)
**milik upstream** dan akan ditimpa oleh `bench update`.
Karena itu, semua patch dirancang **bisa dipasang ulang (idempoten)**.

Sumber kebenaran bukan file hasil patch, melainkan:
- `ops/frappe-patches/*` (Git), dan
- `sites/private/incl_custom_assets/*` (volume, dipakai monitor tiap 15 menit).

## 2. Daftar patch & penanda (marker)

| Patch | Marker | Sumber permanen | Dipulihkan oleh |
|---|---|---|---|
| Guard jQuery `login.js` | `cl_jquery_guard` | `ops/frappe-patches/login_customizations.py` | `after_migrate` + `monitor.ps1` |
| Guard Flow launcher | `cl_flow_launcher_guard` | `ops/frappe-patches/migration_fixes.py` | `after_migrate` + `monitor.ps1` |
| Shim `insights.utils` | `incl_custom compatibility shims v2` | ops/frappe-patches/migration_fixes.py | `after_migrate` + `monitor.ps1` |
| Shim `insights.api.data_sources` | `incl_custom data_sources shims` | ops/frappe-patches/migration_fixes.py | `after_migrate` + `monitor.ps1` |
| Toolbar header | `cl-header-v` | `ops/frappe-patches/cl_header.js/.css` | `monitor.ps1` |
| Sidebar header | `cl-sidebar-header-v1` | `ops/frappe-patches/cl_sidebar_header.js/.css` | `monitor.ps1` |
| Chart cleanup | `cl-charts-v4` | `ops/frappe-patches/cl_charts.js` | `monitor.ps1` |
| nginx `Origin $host` | baris `proxy_set_header Origin $proxy_x_forwarded_proto://$host;` | `ops/nginx-template_frappe.conf.template` + `ops/fix-nginx-origin.sh` | `monitor.ps1` |
| Aset hasil build | nama file `login.bundle.*.css` terbaru | `ops/sync-assets.ps1` | `monitor.ps1` |
| Session / email-link / GST job | nilai di DB | — | `migration_fixes.py` |

Status terakhir semua patch ditulis ke:
`/home/frappe/frappe-bench/sites/private/incl_custom_assets/guard_status.json`

`preflight-check.ps1` membaca file itu; bila `issues` tidak kosong → preflight **FAIL**.

## 3. Alur pemulihan otomatis

```
Task Windows "ERPNext-Monitoring" (tiap 15 menit)
  └─ monitor.ps1
       ├─ start container yang mati
       ├─ pulihkan file patch Python di incl_custom dari sites/private/incl_custom_assets
       ├─ pulihkan aset UI ke backend & frontend
       ├─ cek/sync aset build (sync-assets.ps1)
       ├─ cek nginx Origin (fix-nginx-origin.sh)
       └─ jalankan incl_custom.login_customizations.apply_all()
            ├─ set_hero_logo()
            ├─ patch_login_js()          <- regex, bukan teks tetap
            ├─ patch_template()
            ├─ patch_css()
            └─ migration_fixes.fix_all()
                 ├─ ensure_insights_shims()
                 ├─ align_app_pins()       <- versi dari pyproject, bukan hardcode
                 ├─ ensure_python_deps()
                 ├─ ensure_gst_job()
                 ├─ ensure_ui_assets()      <- public/ = sumber, volume = cadangan
                 ├─ ensure_asset_versions() <- ?v= = hash isi berkas (8 hex)
                 └─ patch_flow_launcher()
                 └─ check_asset_drift()     <- lapor ke guard_status.json
```

## 4. Dependency: aturan dinamis
`migration_fixes.py` hanya membaca `[project].dependencies` dari `pyproject.toml`.
App inti (`frappe`, `erpnext`, `hrms`) jadi sumber versi; app lain diselaraskan.
Jangan pernah menambah kamus `REQUIRED = {"paket": "==x.y.z"}` baru.

## 4b. Aset UI: satu registry, versi otomatis

Arah kebenaran: **`public/` di dalam image app** adalah sumber. Volume
`sites/private/incl_custom_assets/` hanya **cadangan** untuk pemulihan bila container
dibuat ulang. `sites/assets/incl_custom` adalah symlink ke `public/`, jadi tidak perlu
disalin terpisah. `monitor.ps1` menyalin `public/` backend → `public/` frontend
(folder app **tidak** dibagi antar-container).

**Menambah aset UI baru = satu tempat saja:**

1. Taruh berkas di `ops/frappe-patches/` dan `incl_custom_patch/`.
2. Tambahkan namanya ke `ASSET_REGISTRY` di `migration_fixes.py`
   (dan ke `GLOBAL_ASSETS` bila dimuat global lewat `app_include_*`).
3. Daftarkan di `hooks.py` dengan `?v=HASH` sebagai placeholder.

Jangan pernah menghitung `?v=` manual. `ensure_asset_versions()` mengisinya dengan
8 hex MD5 isi berkas saat `migrate` dan setiap kali `monitor.ps1` jalan; idempoten
(tidak menulis bila hash sama). `preflight-check.ps1` akan **FAIL** bila ada aset
yang hilang, cadangannya beda isi, atau `?v=` basi — jadi kegagalan tidak lagi diam.

## 5. Kalau agent baru ingin menambah kustomisasi
1. Buat aset di `ops/frappe-patches/`.
2. Salin ke `C:\erp\frappe_docker\incl_custom_patch\`.
3. Daftarkan di:
   - `hooks.py` (`app_include_js` / `app_include_css`, pakai `?v=HASH`),
   - `ASSET_REGISTRY` (+ `GLOBAL_ASSETS`) di `migration_fixes.py`.
   `monitor.ps1` **tidak lagi** menyimpan daftar aset sendiri — ia mengikuti
   daftar `$assetRel`; tambahkan di sana bila aset perlu ikut ke frontend.
4. Jangan hitung `?v=` manual — biarkan `ensure_asset_versions()` mengisi.
5. Uji: `bench clear-cache` → Playwright → preflight → post-update verify.
6. Commit `ops/`, tulis changelog, jalankan `offsite-backup.ps1`.

## 6. Kesalahan yang sudah pernah terjadi (jangan diulang)
- Parser dependency membaca dev-dependency → menginstal 8 paket test. Sudah diperbaiki.
- Edit `monitor.ps1` dengan `$proxy_...` di string PowerShell → parse error. Sekarang pakai `fix-nginx-origin.sh`.
- `sites/assets` adalah symlink per-container; aset build tidak otomatis ke frontend. Sudah ada `sync-assets.ps1`.
- **Folder `apps/` juga per-container** — patch Python yang disalin hanya ke backend membuat scheduler/queue/websocket/frontend kehilangan modul (`ModuleNotFoundError`, Fix #31). Sekarang `sync-app-code.ps1` menyamakan 28 berkas ke 6 container tiap 15 menit, dan `post-update-verify.ps1` FAIL bila hash antar-container beda.
- **Versi vendor bisa berbeda antar-container** walau image tag sama (Fix #32): backend `v16.61.0`, lima container lain sempat `v16.60.2` + pip check FAIL + marker vendor = 0. `sync-vendor-apps.ps1` menyamakan kode dari `git archive <tag>` backend, lalu memasang ulang patch & dependency. `post-update-verify.ps1` FAIL bila versi/pip/marker tidak seragam.
- **Verifikasi yang hanya melihat backend memberi alarm hijau palsu** — selalu cek semua container yang menjalankan kode.
- **`ensure_ui_assets` menyalin volume → app.** Aset baru yang hanya ditaruh di `sites/assets`
  akan **ditimpa balik versi lama** pada migrate berikutnya, dan aset yang tidak ada di
  volume tidak pernah dipulihkan (Fix #28/#29). Sekarang arahnya `public/` → volume.
- **`?v=N` manual** dengan aset yang isinya sudah berubah → browser memakai cache lama
  meski berkas di server baru. Sekarang `?v=` = hash isi berkas.
- Aset berganti pemilik `root:root` → `Permission denied` saat `ensure_ui_assets`
  berjalan sebagai `frappe`. Setelah `docker cp`, selalu `chown frappe:root`.
- `bench setup requirements` gagal pada app `studio` yang bukan git repo. Gunakan `pip check` sebagai pengganti.
- Docker Desktop restart membuat container `Exited(255)`; jalankan `docker compose up -d`.
