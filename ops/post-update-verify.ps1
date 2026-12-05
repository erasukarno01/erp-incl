# Jalankan SETELAH bench update / migrate. Mengembalikan 0 hanya bila semua hijau.
$ErrorActionPreference = 'Continue'
$fail = @()
function Bad([string]$m) { $script:fail += $m; Write-Output "FAIL: $m" }
function Ok([string]$m) { Write-Output "OK: $m" }

$c = curl.exe --noproxy '*' -s -o NUL -w '%{http_code}' --max-time 30 'https://erp.chaolong-india.com/'
if ($c -ne '200') { Bad "HTTPS=$c" } else { Ok "HTTPS=200" }
$c = curl.exe --noproxy '*' -s -o NUL -w '%{http_code}' --max-time 30 'https://erp.chaolong-india.com/login'
if ($c -ne '200') { Bad "HTTPS_LOGIN=$c" } else { Ok "HTTPS_LOGIN=200" }

$ps = @(docker exec frappe_docker-backend-1 /home/frappe/frappe-bench/env/bin/python -m pip check 2>&1)
if (($ps -join ' ') -notmatch 'No broken requirements found') { Bad "pip check: $($ps -join ' | ')" } else { Ok 'pip check bersih' }

$checks = @{
  'login_guard'        = 'login.js'
  'flow_guard'         = 'launcher.py'
  'insights_shim'      = 'utils.py'
  'ui_assets'          = 'cl_header.js'
}
$markers = @{
  'login.js'      = 'cl_jquery_guard'
  'launcher.py'   = 'cl_flow_launcher_guard'
  'utils.py'      = 'incl_custom compatibility shims v2'
  'cl_header.js'  = 'cl-header-v'
}
$paths = @{
  'login.js'      = '/home/frappe/frappe-bench/apps/frappe/frappe/templates/includes/login/login.js'
  'launcher.py'   = '/home/frappe/frappe-bench/apps/frappe/frappe/flow/launcher.py'
  'utils.py'      = '/home/frappe/frappe-bench/apps/insights/insights/utils.py'
  'cl_header.js'  = '/home/frappe/frappe-bench/apps/incl_custom/incl_custom/public/js/cl_header.js'
}
foreach ($k in $markers.Keys) {
  $out = docker exec frappe_docker-backend-1 sh -c "grep -c '$($markers[$k])' $($paths[$k]) 2>/dev/null" 2>$null
  if ("$out" -eq '0' -or [string]::IsNullOrWhiteSpace("$out")) { Bad "patch marker hilang: $k" } else { Ok "patch marker $k = $out" }
}

$guard = docker exec frappe_docker-backend-1 cat /home/frappe/frappe-bench/sites/private/incl_custom_assets/guard_status.json 2>$null
if ($guard) {
  try {
    $st = ($guard -join "`n") | ConvertFrom-Json
    foreach ($i in $st.issues) { Bad "PATCH WARNING: $i" }
  } catch { Bad 'guard_status.json rusak' }
}

$unhealthy = @(docker ps --filter 'health=unhealthy' --format '{{.Names}}' 2>$null)
if ($unhealthy.Count -gt 0) { Bad "container unhealthy: $($unhealthy -join ',')" } else { Ok 'semua container healthy' }

$nginx = docker exec frappe_docker-frontend-1 grep -c 'proxy_set_header Origin \$proxy_x_forwarded_proto://\$host' /etc/nginx/conf.d/frappe.conf 2>$null
if ("$nginx" -ne '1') { Bad 'nginx Origin fix hilang' } else { Ok 'nginx Origin fix aktif' }

# ── Konsistensi kode patch di SEMUA container (Fix #31) ────────────────────
# Sebelumnya verifikasi hanya melihat backend, sehingga 5 container bisa
# kehilangan file patch sementara hasil tetap PASS (alarm hijau palsu).
$codeBase = '/home/frappe/frappe-bench/apps/incl_custom/incl_custom'
$codeContainers = @(
  'frappe_docker-backend-1','frappe_docker-scheduler-1','frappe_docker-queue-short-1',
  'frappe_docker-queue-long-1','frappe_docker-websocket-1','frappe_docker-frontend-1'
)
$codeFiles = @(
  'hooks.py','login_customizations.py','migration_fixes.py','manufacturing_controls.py',
  'print_helpers.py','tasks.py','patches.txt','patches/v1_0/login_customizations.py',
  'patches/v1_0/migration_fixes.py','tools/pdf_on_submit.py','monitoring/slow_query.py',
  'incl_custom/page/pu_curing_rack/pu_curing_rack.js',
  'incl_custom/page/pu_curing_rack/pu_curing_rack.json',
  'public/css/cl_header.css','public/css/cl_layout.css','public/css/cl_sidebar_header.css',
  'public/js/cl_sidebar_header.js','public/js/cl_smart_home.js','public/js/cl_pages.js',
  'public/js/cl_charts.js','public/js/cl_dates.js','public/js/cl_reports.js',
  'public/js/cl_header.js','public/js/html5-qrcode.min.js'
)
$codeDrift = @()
foreach ($rel in $codeFiles) {
  $hashes = @()
  foreach ($cn in $codeContainers) {
    $h = @(docker exec $cn md5sum "$codeBase/$rel" 2>$null)
    if ($h.Count -eq 0) { $hashes += 'MISSING' } else { $hashes += ($h[0] -split ' ')[0] }
  }
  $uniq = @($hashes | Select-Object -Unique)
  if ($uniq.Count -gt 1) {
    $codeDrift += "$rel -> " + (($hashes | ForEach-Object { $_.Substring(0,[Math]::Min(7,$_.Length)) }) -join ',')
  }
}
if ($codeDrift.Count -gt 0) {
  foreach ($d in $codeDrift) { Bad "KODE BEDA ANTAR CONTAINER: $d" }
  Bad "Jalankan: powershell -File C:\erp\frappe_docker\sync-app-code.ps1"
} else { Ok "kode patch identik di $($codeContainers.Count) container ($($codeFiles.Count) berkas)" }

# ── Versi vendor, dependency, marker di SEMUA container (Fix #32) ──────────
$vendorContainers = $codeContainers
$vendorDrift = @()
$expectedFrappe = ''
$ev = @(docker exec frappe_docker-backend-1 sh -c "grep -m1 __version__ /home/frappe/frappe-bench/apps/frappe/frappe/__init__.py 2>/dev/null" 2>$null)
if ($ev.Count -gt 0 -and $ev[0] -match '([0-9]+\.[0-9]+\.[0-9]+)') { $expectedFrappe = $Matches[1] }
if (-not $expectedFrappe) { Bad 'versi Frappe backend tidak bisa dibaca' }
foreach ($cn in $vendorContainers) {
  $vline = @(docker exec $cn sh -c "grep -m1 __version__ /home/frappe/frappe-bench/apps/frappe/frappe/__init__.py 2>/dev/null" 2>$null)
  $v = if ($vline.Count -gt 0 -and $vline[0] -match "([0-9]+\.[0-9]+\.[0-9]+)") { $Matches[1] } else { '?' }
  if ($v -ne $expectedFrappe) { $vendorDrift += "$cn frappe=$v (backend=$expectedFrappe)" }

  $pc = @(docker exec $cn /home/frappe/frappe-bench/env/bin/python -m pip check 2>&1)
  if ((($pc -join ' ') -notmatch 'No broken requirements found')) {
    $first = (($pc | Where-Object { $_ -match 'requires|requirement' } | Select-Object -First 1) -join '')
    if ($first.Length -gt 90) { $first = $first.Substring(0,90) }
    $vendorDrift += "$cn pip=$first"
  }

  $mark = @(docker exec $cn sh -c "grep -c cl_jquery_guard /home/frappe/frappe-bench/apps/frappe/frappe/templates/includes/login/login.js 2>/dev/null; grep -c cl_flow_launcher_guard /home/frappe/frappe-bench/apps/frappe/frappe/flow/launcher.py 2>/dev/null; grep -c 'incl_custom compatibility shims v2' /home/frappe/frappe-bench/apps/insights/insights/utils.py 2>/dev/null" 2>$null)
  $mk = ($mark | Where-Object { $_ -match '^\d+$' }) -join ','
  if ($mk -ne '2,1,1') { $vendorDrift += "$cn marker=$mk" }
}
if ($vendorDrift.Count -gt 0) {
  foreach ($d in $vendorDrift) { Bad "VENDOR BEDA: $d" }
  Bad "Jalankan: powershell -File C:\erp\frappe_docker\sync-vendor-apps.ps1"
} else { Ok "vendor v$expectedFrappe + pip bersih + marker lengkap di $($vendorContainers.Count) container" }

# ── Scheduler production harus aktif (Fix #34) ────────────────────────────
$commonRaw = @(docker exec frappe_docker-backend-1 cat /home/frappe/frappe-bench/sites/common_site_config.json 2>$null)
$siteRaw = @(docker exec frappe_docker-backend-1 cat /home/frappe/frappe-bench/sites/frontend/site_config.json 2>$null)
try {
  $commonCfg = (($commonRaw -join "`n") | ConvertFrom-Json)
  $siteCfg = (($siteRaw -join "`n") | ConvertFrom-Json)
  if ([int]$commonCfg.pause_scheduler -eq 1) { Bad 'scheduler paused: pause_scheduler=1' }
  if ([int]$commonCfg.maintenance_mode -eq 1 -or [int]$siteCfg.maintenance_mode -eq 1) { Bad 'maintenance_mode aktif' }
} catch { Bad 'site_config.json tidak bisa diparse untuk pemeriksaan scheduler' }

$doctor = @(docker exec frappe_docker-backend-1 bash -lc "cd /home/frappe/frappe-bench && bench --site frontend doctor 2>&1" 2>$null)
$doctorText = $doctor -join "`n"
if ($doctorText -match 'Scheduler (paused|inactive)') {
  Bad 'bench doctor melaporkan scheduler paused/inactive'
} elseif ($doctorText -match 'Workers online:\s*[1-9]') {
  Ok "scheduler aktif (bench doctor: $($Matches[0]))"
} else {
  Bad 'bench doctor tidak melaporkan worker aktif'
}

if ($fail.Count) { Write-Output "RESULT=FAIL count=$($fail.Count)"; exit 1 }
Write-Output 'RESULT=PASS'
exit 0
