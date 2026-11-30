# Simpan keadaan SEBELUM update: backup segar + versi app + pip check + HTTP.
$ErrorActionPreference = 'Stop'
$dir = 'C:\erp\frappe_docker\update-baseline'
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$log = Join-Path $dir "baseline-$stamp.txt"
function L([string]$m) { Add-Content -LiteralPath $log -Value ("{0} {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $m) -Encoding UTF8 }

L "BASELINE $stamp"
L ("HTTPS=" + (curl.exe --noproxy '*' -s -o NUL -w '%{http_code}' --max-time 30 'https://erp.chaolong-india.com/'))
L ("HTTPS_LOGIN=" + (curl.exe --noproxy '*' -s -o NUL -w '%{http_code}' --max-time 30 'https://erp.chaolong-india.com/login'))
L "APPS:"
foreach ($line in @(docker exec frappe_docker-backend-1 bench --site frontend list-apps 2>&1)) { L "  $line" }
L "PIP_CHECK:"
foreach ($line in @(docker exec frappe_docker-backend-1 /home/frappe/frappe-bench/env/bin/python -m pip check 2>&1)) { L "  $line" }
L "PATCH_STATUS:"
foreach ($line in @(docker exec frappe_docker-backend-1 cat /home/frappe/frappe-bench/sites/private/incl_custom_assets/guard_status.json 2>&1)) { L "  $line" }
L "CONTAINERS:"
foreach ($line in @(docker ps --filter 'name=frappe_docker' --format '{{.Names}} {{.Status}}' 2>&1)) { L "  $line" }

# Backup segar + offsite
powershell.exe -NoProfile -ExecutionPolicy Bypass -File 'C:\erp\frappe_docker\backup-daily.ps1' | Out-Null
L "BACKUP_EXIT=$LASTEXITCODE"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File 'C:\erp\frappe_docker\offsite-backup.ps1' | Out-Null
L "OFFSITE_EXIT=$LASTEXITCODE"
Write-Output "BASELINE_FILE=$log"
