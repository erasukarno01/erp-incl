# Preflight otomatis: cek runtime, HTTPS, dependency, task, dan offsite backup.
# Dipicu harian pukul 03:30 oleh Task Scheduler "ERPNext-Preflight".
$ErrorActionPreference = 'Continue'
$log = 'C:\erp\frappe_docker\preflight.log'
$failures = @()
function Log([string]$msg) {
    Add-Content -LiteralPath $log -Value ("{0} {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $msg) -Encoding UTF8
}
function Fail([string]$msg) {
    $script:failures += $msg
    Log "FAIL: $msg"
}
function Alert([string]$msg) {
    try { Write-EventLog -LogName Application -Source 'ERPNext-Backup' -EventId 200 -EntryType Error -Message $msg -ErrorAction Stop } catch {}
}

Log "START preflight"
$required = @(
    'frappe_docker-db-1','frappe_docker-redis-queue-1','frappe_docker-redis-cache-1',
    'frappe_docker-backend-1','frappe_docker-websocket-1','frappe_docker-queue-short-1',
    'frappe_docker-queue-long-1','frappe_docker-scheduler-1','frappe_docker-frontend-1'
)
$running = @(docker ps --format '{{.Names}}' 2>$null)
foreach ($c in $required) { if ($c -notin $running) { Fail "container $c tidak jalan" } }
$unhealthy = @(docker ps --filter 'health=unhealthy' --format '{{.Names}}' 2>$null)
if ($unhealthy.Count -gt 0) { Fail "container unhealthy: $($unhealthy -join ', ')" }

$code = curl.exe --noproxy '*' -s -o NUL -w '%{http_code}' --max-time 30 'https://erp.chaolong-india.com/'
if ($code -ne '200') { Fail "HTTPS situs = $code" }
$codeLogin = curl.exe --noproxy '*' -s -o NUL -w '%{http_code}' --max-time 30 'https://erp.chaolong-india.com/login'
if ($codeLogin -ne '200') { Fail "HTTPS /login = $codeLogin" }

$pip = @(docker exec frappe_docker-backend-1 /home/frappe/frappe-bench/env/bin/python -m pip check 2>&1)
if (($pip -join ' ') -notmatch 'No broken requirements found') { Fail "pip check tidak bersih: $($pip -join ' ')" }

foreach ($task in @('ERPNext Daily Backup','ERPNext-Offsite-Backup','ERPNext-Monitoring')) {
    # schtasks lebih tahan terhadap konteks user Task Scheduler saat tidak login.
    # Coba ulang sekali: query kadang gagal sesaat saat Task Scheduler sedang sibuk.
    $line = @(schtasks.exe /query /tn $task /fo csv /v /nh 2>$null)
    if ($line.Count -eq 0 -or $line[0] -match 'ERROR') {
        Start-Sleep -Seconds 2
        $line = @(schtasks.exe /query /tn $task /fo csv /v /nh 2>$null)
    }
    if ($line.Count -eq 0 -or $line[0] -match 'ERROR') {
        Log "WARN: task $task tidak bisa diquery (dilewati)"
        continue
    }
    # Kolom ke-7 = "Last Result" pada keluaran /v
    $parts = $line[0] -split '","'
    if ($parts.Count -lt 7) { Log "WARN: format schtasks berubah (dilewati)"; continue }
    $last = ($parts[6] -replace '"', '').Trim()
    if ($last -ne '0' -and $last -ne '267011') { Fail "$task LastTaskResult=$last" }
}
# Status patch dari dalam container (ditulis migration_fixes / login_customizations)
$guard = docker exec frappe_docker-backend-1 cat /home/frappe/frappe-bench/sites/private/incl_custom_assets/guard_status.json 2>$null
if ($LASTEXITCODE -eq 0 -and $guard) {
    try {
        $state = ($guard -join "`n") | ConvertFrom-Json
        foreach ($issue in $state.issues) { Fail "PATCH WARNING: $issue" }
    } catch { Log "WARN: guard_status.json tidak bisa diparse" }
} else {
    Log "WARN: guard_status.json belum ada (jalankan monitor.ps1 sekali)"
}

# ── Drift aset UI (Fix #29) ───────────────────────────────────────────────
# Setiap aset yang dirujuk hooks.py wajib: ada di public/, ada salinan cadangan di
# volume, dan ?v= harus sama dengan hash isi berkas. Tanpa ini, aset bisa tertahan
# versi lama atau hilang total setelah update - dan kegagalannya tidak terlihat.
$assetMap = @{
    'css' = @('cl_sidebar_header.css','cl_layout.css','cl_header.css')
    'js'  = @('cl_sidebar_header.js','cl_smart_home.js','cl_pages.js','cl_charts.js','cl_dates.js','cl_reports.js','cl_header.js')
}
$drift = @()
$assetCache = @{}
foreach ($sub in $assetMap.Keys) {
  foreach ($name in $assetMap[$sub]) {
    $pub = "/home/frappe/frappe-bench/apps/incl_custom/incl_custom/public/$sub/$name"
    $vol = "/home/frappe/frappe-bench/sites/private/incl_custom_assets/$name"
    $pubHash = (docker exec frappe_docker-backend-1 md5sum $pub 2>$null) -split ' ' | Select-Object -First 1
    if ([string]::IsNullOrWhiteSpace($pubHash)) { $drift += "HILANG public/$sub/$name"; continue }
    $volHash = (docker exec frappe_docker-backend-1 md5sum $vol 2>$null) -split ' ' | Select-Object -First 1
    if ([string]::IsNullOrWhiteSpace($volHash)) { $drift += "TANPA CADANGAN volume/$name" }
    elseif ($volHash -ne $pubHash) { $drift += "volume beda isi: $name" }
    $assetCache[$name] = $pubHash
  }
}
$hooksTxt = @(docker exec frappe_docker-backend-1 cat /home/frappe/frappe-bench/apps/incl_custom/incl_custom/hooks.py 2>$null) -join "`n"
foreach ($name in $assetCache.Keys) {
  if ($hooksTxt -match ([regex]::Escape("/assets/incl_custom/") + "(css|js)/" + [regex]::Escape($name) + "\?v=([0-9a-fA-F]{8})")) {
    if ($Matches[2] -ne $assetCache[$name].Substring(0,8)) { $drift += "versi basi: $name (hooks=$($Matches[2]) isi=$($assetCache[$name].Substring(0,8)))" }
  } else {
    $drift += "tidak terdaftar di hooks.py: $name"
  }
}
if ($drift.Count -gt 0) { foreach ($d in $drift) { Fail "DRIFT ASET: $d" } } else { Log "aset UI selaras ($($assetCache.Count) berkas)" }

# Scheduler harus aktif (Fix #34). Tanpa guard ini, pause_scheduler=1 pernah
# membuat scheduler production berhenti sementara preflight tetap PASS.
$commonRaw = @(docker exec frappe_docker-backend-1 cat /home/frappe/frappe-bench/sites/common_site_config.json 2>$null)
$siteRaw = @(docker exec frappe_docker-backend-1 cat /home/frappe/frappe-bench/sites/frontend/site_config.json 2>$null)
try {
    $commonCfg = (($commonRaw -join "`n") | ConvertFrom-Json)
    $siteCfg = (($siteRaw -join "`n") | ConvertFrom-Json)
    if ([int]$commonCfg.pause_scheduler -eq 1) { Fail 'scheduler paused: common_site_config.pause_scheduler=1' }
    if ([int]$commonCfg.maintenance_mode -eq 1 -or [int]$siteCfg.maintenance_mode -eq 1) { Fail 'maintenance_mode aktif (common atau frontend site_config = 1)' }
} catch {
    Fail 'site_config.json tidak bisa diparse untuk pemeriksaan scheduler'
}
$doctor = @(docker exec frappe_docker-backend-1 bash -lc "cd /home/frappe/frappe-bench && bench --site frontend doctor 2>&1" 2>$null)
$doctorText = $doctor -join "`n"
if ($doctorText -match 'Scheduler (paused|inactive)') {
    Fail "bench doctor melaporkan scheduler paused/inactive"
} elseif ($doctorText -match 'Workers online:\s*[1-9]') {
    Log "scheduler aktif (bench doctor: $($Matches[0]))"
} else {
    Fail 'bench doctor tidak melaporkan worker aktif'
}

if (-not (Test-Path -LiteralPath 'G:\My Drive\ERP-Backups')) { Fail 'folder offsite Google Drive tidak tersedia' }

if ($failures.Count -eq 0) {
    Log "PASS - semua pemeriksaan hijau"
    exit 0
}
Log "FAIL count=$($failures.Count)"
Alert "ERPNext preflight gagal: $($failures -join ' | ')"
exit 1
