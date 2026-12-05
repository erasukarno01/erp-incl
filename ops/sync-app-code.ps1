# Sinkronkan paket kustom incl_custom ke SEMUA container yang menjalankan Frappe.
#
# Masalah yang ditutup (audit 2026-12-05): file patch hanya ada di container
# backend. Scheduler/queue/websocket/frontend punya salinan lama atau tidak
# punya file sama sekali -> ModuleNotFoundError saat job berjalan.
#
# Prinsip:
# * Satu sumber kanonik di host: C:\erp\frappe_docker\incl_custom_patch\
# * hooks.py dikecualikan karena versi ?v=<hash> dihitung ulang di backend oleh
#   migration_fixes.ensure_asset_versions(). Setelah itu hooks.py BACKEND yang
#   disalin ke host + container lain (urutan penting).
# * Idempoten: bandingkan md5, salin hanya bila beda.
# * Setelah docker cp, SELALU chown frappe:root.
# * Script ini dipanggil monitor.ps1 tiap 15 menit.

$ErrorActionPreference = 'Continue'
$patch = 'C:\erp\frappe_docker\incl_custom_patch'
$log = 'C:\erp\frappe_docker\monitor.log'
$base = '/home/frappe/frappe-bench/apps/incl_custom/incl_custom'
$scripts = '/home/frappe/frappe-bench/apps/incl_custom/scripts'
$containers = @(
    'frappe_docker-backend-1',
    'frappe_docker-scheduler-1',
    'frappe_docker-queue-short-1',
    'frappe_docker-queue-long-1',
    'frappe_docker-websocket-1',
    'frappe_docker-frontend-1'
)

function Write-Log([string]$msg) {
    Add-Content -LiteralPath $log -Value ("{0} {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $msg) -Encoding UTF8
}
function RemoteHash([string]$container, [string]$path) {
    $out = @(docker exec $container md5sum $path 2>$null)
    if ($out.Count -eq 0) { return '' }
    return (($out[0] -split ' ')[0]).Trim().ToLowerInvariant()
}
function HostHash([string]$path) {
    return (Get-FileHash -LiteralPath $path -Algorithm MD5).Hash.ToLowerInvariant()
}
function Put-File([string]$container, [string]$source, [string]$dest) {
    # PowerShell Split-Path mengembalikan separator Windows. Path container wajib POSIX.
    $posix = $dest.Replace('\','/')
    $dir = $posix.Substring(0, $posix.LastIndexOf('/'))
    docker exec -u root $container mkdir -p $dir 2>$null | Out-Null
    docker cp $source "${container}:$posix" 2>$null | Out-Null
    docker exec -u root $container chown frappe:root $posix 2>$null | Out-Null
}

# rel = path relatif di bawah $base (atau awalan "scripts/" untuk folder scripts)
$files = @(
    @{ src='login_customizations.py';        dest="$base/login_customizations.py" },
    @{ src='migration_fixes.py';             dest="$base/migration_fixes.py" },
    @{ src='manufacturing_controls.py';      dest="$base/manufacturing_controls.py" },
    @{ src='print_helpers.py';               dest="$base/print_helpers.py" },
    @{ src='tasks.py';                       dest="$base/tasks.py" },
    @{ src='patches.txt';                    dest="$base/patches.txt" },
    @{ src='patch_login_customizations.py';  dest="$base/patches/v1_0/login_customizations.py" },
    @{ src='patch_migration_fixes.py';       dest="$base/patches/v1_0/migration_fixes.py" },
    @{ src='pdf_on_submit.py';               dest="$base/tools/pdf_on_submit.py" },
    @{ src='slow_query.py';                  dest="$base/monitoring/slow_query.py" },
    @{ src='page_pu_curing_rack/__init__.py';        dest="$base/incl_custom/page/pu_curing_rack/__init__.py" },
    @{ src='page_pu_curing_rack/pu_curing_rack.js';  dest="$base/incl_custom/page/pu_curing_rack/pu_curing_rack.js" },
    @{ src='page_pu_curing_rack/pu_curing_rack.json';dest="$base/incl_custom/page/pu_curing_rack/pu_curing_rack.json" },
    @{ src='cl_sidebar_header.css'; dest="$base/public/css/cl_sidebar_header.css" },
    @{ src='cl_layout.css';         dest="$base/public/css/cl_layout.css" },
    @{ src='cl_header.css';         dest="$base/public/css/cl_header.css" },
    @{ src='cl_sidebar_header.js';  dest="$base/public/js/cl_sidebar_header.js" },
    @{ src='cl_smart_home.js';      dest="$base/public/js/cl_smart_home.js" },
    @{ src='cl_pages.js';           dest="$base/public/js/cl_pages.js" },
    @{ src='cl_charts.js';          dest="$base/public/js/cl_charts.js" },
    @{ src='cl_dates.js';           dest="$base/public/js/cl_dates.js" },
    @{ src='cl_reports.js';         dest="$base/public/js/cl_reports.js" },
    @{ src='cl_header.js';          dest="$base/public/js/cl_header.js" },
    @{ src='html5-qrcode.min.js';   dest="$base/public/js/html5-qrcode.min.js" },
    @{ src='import_opening_stock_20261204.py'; dest="$scripts/import_opening_stock_20261204.py" },
    @{ src='install_print_formats.py';         dest="$scripts/install_print_formats.py" },
    @{ src='update_fg_items_and_boms.py';      dest="$scripts/update_fg_items_and_boms.py" },
    @{ src='update_purchase_uoms_spq.py';      dest="$scripts/update_purchase_uoms_spq.py" }
)

$missing = @($files | Where-Object { -not (Test-Path -LiteralPath (Join-Path $patch $_.src)) })
if ($missing.Count -gt 0) {
    Write-Log ("SYNC-APP: sumber host hilang: " + (($missing | ForEach-Object { $_.src }) -join ', '))
    exit 1
}

$copied = 0
foreach ($container in $containers) {
    foreach ($f in $files) {
        $source = Join-Path $patch $f.src
        $want = HostHash $source
        $have = RemoteHash $container $f.dest
        if ($have -eq $want) { continue }
        Put-File $container $source $f.dest
        Write-Log ("SYNC-APP: {0} <- {1} ({2})" -f $container, $f.src, $f.dest)
        $copied++
    }
}

# hooks.py: backend adalah sumber setelah ensure_asset_versions() menghitung hash.
$backend = 'frappe_docker-backend-1'
$hostHooks = Join-Path $patch 'hooks.py'
# Penanda peran container: dipakai migration_fixes.status_file() agar WARNING
# dari scheduler/queue tidak menimpa guard_status.json milik backend.
foreach ($container in $containers) {
    $role = ($container -replace '^frappe_docker-','' -replace '-1$','')
    $marker = "/home/frappe/frappe-bench/apps/incl_custom/incl_custom/.container_role"
    docker exec -u root $container sh -c "printf '%s' '$role' > $marker && chmod 644 $marker" 2>$null | Out-Null
}
docker cp "${backend}:$base/hooks.py" $hostHooks 2>$null | Out-Null
if (Test-Path -LiteralPath $hostHooks) {
    $wantHooks = HostHash $hostHooks
    foreach ($container in $containers) {
        if ($container -eq $backend) { continue }
        $dest = "$base/hooks.py"
        if ((RemoteHash $container $dest) -eq $wantHooks) { continue }
        Put-File $container $hostHooks $dest
        Write-Log ("SYNC-APP: {0} <- hooks.py (hash {1})" -f $container, $wantHooks.Substring(0,8))
        $copied++
    }
}

Write-Output ("APP_CODE_SYNCED copied={0} files={1} containers={2}" -f $copied, $files.Count, $containers.Count)
exit 0
