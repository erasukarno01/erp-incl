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
                 ├─ ensure_ui_assets()
                 └─ patch_flow_launcher()
```

## 4. Dependency: aturan dinamis
`migration_fixes.py` hanya membaca `[project].dependencies` dari `pyproject.toml`.
App inti (`frappe`, `erpnext`, `hrms`) jadi sumber versi; app lain diselaraskan.
Jangan pernah menambah kamus `REQUIRED = {"paket": "==x.y.z"}` baru.

## 5. Kalau agent baru ingin menambah kustomisasi
1. Buat aset di `ops/frappe-patches/`.
2. Salin ke `C:\erp\frappe_docker\incl_custom_patch\`.
3. Daftarkan di:
   - `incl_custom/hooks.py` (`app_include_js` / `app_include_css`),
   - `SIDE_TARGETS` di `migration_fixes.py`,
   - blok Restore-File di `monitor.ps1`.
4. Bump query string (`?v=N`) di hooks.
5. Uji: `bench clear-cache` → Playwright → preflight → post-update verify.
6. Commit `ops/`, tulis changelog, jalankan `offsite-backup.ps1`.

## 6. Kesalahan yang sudah pernah terjadi (jangan diulang)
- Parser dependency membaca dev-dependency → menginstal 8 paket test. Sudah diperbaiki.
- Edit `monitor.ps1` dengan `$proxy_...` di string PowerShell → parse error. Sekarang pakai `fix-nginx-origin.sh`.
- `sites/assets` adalah symlink per-container; aset build tidak otomatis ke frontend. Sudah ada `sync-assets.ps1`.
- `bench setup requirements` gagal pada app `studio` yang bukan git repo. Gunakan `pip check` sebagai pengganti.
- Docker Desktop restart membuat container `Exited(255)`; jalankan `docker compose up -d`.
