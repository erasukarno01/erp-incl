# Samakan kode vendor (Frappe/ERPNext/HRMS/Insights) ke versi yang ada di
# backend, pasang ulang patch vendor, dan selaraskan dependency di container lain.
#
# Prinsip:
# * backend = sumber kebenaran. Versi target DIBACA dari backend, tidak di-hardcode.
# * Archive dihasilkan dari tag git backend (git archive), tanpa .git/node_modules.
# * EKSTRAKSI ke /apps/<nama-app> (BUKAN /apps) karena isi archive sudah
#   berawalan folder <nama-app>/. Kesalahan ini membuat versi tidak berubah.
# * Idempoten: lewati container yang versi + pip + marker sudah sesuai.
# * Wajib jalankan ulang setelah bench update / rebuild image.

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

New-Item -ItemType Directory -Path $archives -Force | Out-Null

# --- Versi target & archive diambil dari backend ---
$targets = @{}
foreach ($a in $apps) {
    $tag = ((Run-In $be "git -C $appsRoot/$a describe --tags --always 2>/dev/null") -join '').Trim()
    if (-not $tag) { Write-Output "VENDOR_TAG_MISSING $a"; exit 1 }
    $vlines = @(Run-In $be "grep -m1 __version__ $appsRoot/$a/$a/__init__.py 2>/dev/null")
    $expected = ''
    if ($vlines.Count -gt 0 -and $vlines[0] -match '([0-9]+\.[0-9]+\.[0-9]+)') { $expected = $Matches[1] }
    if (-not $expected) { $expected = $tag -replace '^v','' }
    $targets[$a] = @{ tag=$tag; version=$expected }
    $local = Join-Path $archives "$a.tar"
    $remote = "/tmp/$a-export.tar"
    Run-In $be "git -C $appsRoot/$a archive $tag > $remote" | Out-Null
    docker cp "${be}:$remote" $local 2>$null | Out-Null
    Run-In $be "rm -f $remote" | Out-Null
    Write-Output ("TARGET {0}: tag={1} version={2} bytes={3}" -f $a, $tag, $expected, (Get-Item $local).Length)
}
$expectedFrappe = $targets['frappe'].version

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
    $vline = ((Run-In $container "grep -m1 __version__ $appsRoot/frappe/frappe/__init__.py 2>/dev/null") -join '')
    if ($vline -match '([0-9]+\.[0-9]+\.[0-9]+)') { $v = $Matches[1] } else { $v = '?' }
    $pipClean = (((Run-In $container "$appsRoot/../env/bin/python -m pip check 2>&1") -join ' ') -match 'No broken requirements found')
    $m = @(Run-In $container "grep -c cl_jquery_guard $appsRoot/frappe/frappe/templates/includes/login/login.js 2>/dev/null; grep -c cl_flow_launcher_guard $appsRoot/frappe/frappe/flow/launcher.py 2>/dev/null; grep -c 'incl_custom compatibility shims v2' $appsRoot/insights/insights/utils.py 2>/dev/null")
    $markers = ($m | Where-Object { $_ -match '^\d+$' }) -join ','
    if ($v -eq $expectedFrappe -and $pipClean -and $markers -eq '2,1,1') {
        Write-Output ("OK {0}: v{1} pip=OK marker=OK" -f $container, $v)
        continue
    }
    Write-Log "VENDOR: $container -> v$expectedFrappe (dari v$v, pip=$pipClean, marker=$markers)"

    foreach ($a in $apps) {
        $local = Join-Path $archives "$a.tar"
        $remote = "/tmp/$a-vendor.tar"
        docker cp $local "${container}:$remote" 2>$null | Out-Null
        # EKSTRAKSI ke folder app itu sendiri (isi archive sudah berawalan nama app).
        docker exec $container tar -xf $remote -C "$appsRoot/$a" 2>&1 | Out-Null
        docker exec $container rm -f $remote 2>$null | Out-Null
    }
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
Write-Output ("VENDOR_APPS_SYNCED changed={0} containers={1} expected={2}" -f $changed, $containers.Count, $expectedFrappe)
exit 0
