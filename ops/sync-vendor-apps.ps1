# Samakan kode vendor (Frappe/ERPNext/HRMS/Insights) ke versi backend,
# pasang ulang patch vendor, dan selaraskan dependency di SEMUA container.
#
# Latarbelakang: semua container pakai image tag sama, tetapi folder apps/
# per-container. Backend sudah v16.61.0; 5 container lain masih v16.60.2
# dengan pip check FAIL dan marker vendor = 0.
#
# Sumber: git archive <tag> dari backend (~369 MB total), disimpan di
# C:\erp\frappe_docker\vendor-archives\. TIDAK menyalin .git/node_modules.
#
# Idempoten: lewati container yang versi + pip + marker sudah benar.
# Dipanggil monitor.ps1 tiap 15 menit; aman jika dijalankan berulang.
# Wajib jalankan ulang setelah bench update / rebuild image.

$ErrorActionPreference = 'Continue'
$log = 'C:\erp\frappe_docker\monitor.log'
$archives = 'C:\erp\frappe_docker\vendor-archives'
$be = 'frappe_docker-backend-1'
$appsRoot = '/home/frappe/frappe-bench/apps'
$containers = @(
    'frappe_docker-scheduler-1',
    'frappe_docker-queue-short-1',
    'frappe_docker-queue-long-1',
    'frappe_docker-websocket-1',
    'frappe_docker-frontend-1'
)
$apps = @('frappe','erpnext','hrms','insights')

function Write-Log([string]$msg) {
    Add-Content -LiteralPath $log -Value ("{0} {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $msg) -Encoding UTF8
}
function Run-In([string]$container, [string]$command) {
    return @(docker exec $container bash -lc $command 2>&1)
}

foreach ($a in $apps) {
    if (-not (Test-Path -LiteralPath (Join-Path $archives "$a.tar"))) {
        Write-Output "VENDOR_ARCHIVE_MISSING $a"
        exit 1
    }
}

$applyScript = @'
import frappe, sys
sys.path.insert(0, "/home/frappe/frappe-bench/apps")
frappe.init(site="frontend", sites_path="/home/frappe/frappe-bench/sites")
frappe.connect()
from incl_custom.login_customizations import apply_all
apply_all()
print("VENDOR_PATCHED")
'@

$changed = 0
foreach ($container in $containers) {
    $ver = ((Run-In $container "cat $appsRoot/frappe/frappe/__init__.py | grep __version__ | head -1") -join '')
    if ($ver -match '__version__\s*=\s*"([0-9.]+)"') { $ver = $Matches[1] } else { $ver = $ver.Trim() }
    $pipClean = (((Run-In $container "$appsRoot/../env/bin/python -m pip check 2>&1") -join ' ') -match 'No broken requirements found')
    $m = @(Run-In $container "grep -c cl_jquery_guard $appsRoot/frappe/frappe/templates/includes/login/login.js 2>/dev/null; grep -c cl_flow_launcher_guard $appsRoot/frappe/frappe/flow/launcher.py 2>/dev/null; grep -c 'incl_custom compatibility shims v2' $appsRoot/insights/insights/utils.py 2>/dev/null")
    $markers = ($m | Where-Object { $_ -match '^\d+$' }) -join ','
    if ($ver -eq '16.61.0' -and $pipClean -and $markers -eq '2,1,1') {
        Write-Output ("OK {0}: v{1} pip=OK marker=OK" -f $container, $ver)
        continue
    }
    Write-Log "VENDOR: $container -> v16.61.0 (dari v$ver, pip=$pipClean, marker=$markers)"

    foreach ($a in $apps) {
        $local = Join-Path $archives "$a.tar"
        $remote = "/tmp/$a-vendor.tar"
        docker cp $local "${container}:$remote" 2>$null | Out-Null
        docker exec $container tar -xf $remote -C $appsRoot 2>&1 | Out-Null
        docker exec $container rm -f $remote 2>$null | Out-Null
    }
    # studio bukan git repo: pin dependency disamakan dari backend (derived via fix_all).
    docker cp "${be}:${appsRoot}/studio/pyproject.toml" "${container}:${appsRoot}/studio/pyproject.toml" 2>$null | Out-Null

    $tmp = Join-Path $env:TEMP ('vendor-apply-' + [guid]::NewGuid().ToString('N') + '.py')
    [IO.File]::WriteAllText($tmp, $applyScript)
    docker cp $tmp "${container}:/tmp/vendor_apply.py" 2>$null | Out-Null
    $out = Run-In $container "cd /home/frappe/frappe-bench/sites && ../env/bin/python /tmp/vendor_apply.py"
    if (($out -join ' ') -match 'VENDOR_PATCHED') {
        Write-Log "VENDOR: $container patch + dependency diterapkan ulang"
    } else {
        Write-Log "VENDOR: $container GAGAL: " + (($out | Select-Object -Last 4) -join ' | ')
    }
    Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
    $changed++
}
Write-Output ("VENDOR_APPS_SYNCED changed={0} containers={1}" -f $changed, $containers.Count)
exit 0
