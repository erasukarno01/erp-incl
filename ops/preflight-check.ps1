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
    # schtasks lebih tahan terhadap konteks user Task Scheduler saat tidak login
    $line = @(schtasks.exe /query /tn $task /fo csv /v /nh 2>$null)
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

if (-not (Test-Path -LiteralPath 'G:\My Drive\ERP-Backups')) { Fail 'folder offsite Google Drive tidak tersedia' }

if ($failures.Count -eq 0) {
    Log "PASS - semua pemeriksaan hijau"
    exit 0
}
Log "FAIL count=$($failures.Count)"
Alert "ERPNext preflight gagal: $($failures -join ' | ')"
exit 1
