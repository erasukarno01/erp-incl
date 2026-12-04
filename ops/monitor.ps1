# ERPNext auto-heal + login-page patch applier. Non-destructive.
$ErrorActionPreference = 'Continue'
$log = 'C:\erp\frappe_docker\monitor.log'
function Write-Log([string]$msg) {
    Add-Content -LiteralPath $log -Value ("{0} {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $msg) -Encoding UTF8
}
function Restore-File([string]$container, [string]$path, [string]$source, [string]$marker) {
    $tmp = Join-Path $env:TEMP ('chk-' + [guid]::NewGuid().ToString('N') + '.txt')
    docker cp "$container`:$path" $tmp 2>$null | Out-Null
    $ok = (Test-Path $tmp) -and (Select-String -LiteralPath $tmp -Pattern $marker -SimpleMatch -Quiet)
    if (-not $ok) {
        Write-Log ("Patch hilang di {0}:{1} - memulihkan" -f $container, $path)
        docker cp $source "$container`:$path" 2>&1 | ForEach-Object { Write-Log "  cp: $_" }
        docker exec -u root $container chown frappe:root $path 2>&1 | ForEach-Object { Write-Log "  chown: $_" }
    }
    if (Test-Path $tmp) { Remove-Item -LiteralPath $tmp -Force }
}

$required = @(
    'frappe_docker-db-1',
    'frappe_docker-redis-queue-1',
    'frappe_docker-redis-cache-1',
    'frappe_docker-backend-1',
    'frappe_docker-websocket-1',
    'frappe_docker-queue-short-1',
    'frappe_docker-queue-long-1',
    'frappe_docker-scheduler-1',
    'frappe_docker-frontend-1'
)

try {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'docker CLI tidak ditemukan' }

    $ps = @(docker ps --format '{{.Names}}' 2>$null)
    if ($LASTEXITCODE -ne 0) {
        Write-Log 'Docker engine tidak reachable - mencoba menjalankan Docker Desktop'
        Start-Process 'C:\Program Files\Docker\Docker\Docker Desktop.exe'
        for ($i = 0; $i -lt 36; $i++) {
            Start-Sleep -Seconds 5
            $ps = @(docker ps --format '{{.Names}}' 2>$null)
            if ($LASTEXITCODE -eq 0) { break }
        }
    }

    foreach ($c in $required) {
        if ($c -notin $ps) {
            Write-Log "Container $c tidak jalan - docker start"
            docker start $c 2>&1 | ForEach-Object { Write-Log "  $_" }
        }
    }

    # Modul patch resmi incl_custom: dipulihkan bila hilang (container dibuat ulang).
    $base = '/home/frappe/frappe-bench/apps/incl_custom/incl_custom'
    docker exec frappe_docker-backend-1 mkdir -p "$base/patches/v1_0" 2>$null | Out-Null
    $patchBase = 'C:\erp\frappe_docker\incl_custom_patch'
    Restore-File 'frappe_docker-backend-1' "$base/login_customizations.py" (Join-Path $patchBase 'login_customizations.py') 'apply_all'
    Restore-File 'frappe_docker-backend-1' "$base/hooks.py"               (Join-Path $patchBase 'hooks.py')               'after_migrate'
    Restore-File 'frappe_docker-backend-1' "$base/patches.txt"            (Join-Path $patchBase 'patches.txt')            'login_customizations'
    Restore-File 'frappe_docker-backend-1' "$base/patches/v1_0/login_customizations.py" (Join-Path $patchBase 'patch_login_customizations.py') 'apply_all'
    Restore-File 'frappe_docker-backend-1' "$base/migration_fixes.py" (Join-Path $patchBase 'migration_fixes.py') 'derived_requirements'
    Restore-File 'frappe_docker-backend-1' "$base/patches/v1_0/migration_fixes.py" (Join-Path $patchBase 'patch_migration_fixes.py') 'fix_all'
    Restore-File 'frappe_docker-backend-1' "$base/manufacturing_controls.py" (Join-Path $patchBase 'manufacturing_controls.py') 'DEFAULT_POSITIONS'

    # Frontend punya salinan CSS sendiri - jaga agar aturan hide tetap ada.
    $cssFe = @(
        '/home/frappe/frappe-bench/apps/solvronix_desk/solvronix_desk/public/css/login_split.css',
        '/home/frappe/frappe-bench/sites/assets/solvronix_desk/css/login_split.css'
    )
    foreach ($p in $cssFe) {
        Restore-File 'frappe_docker-frontend-1' $p 'C:\erp\frappe_docker\login_split.css.custom' 'sembunyikan opsi'
    }

    # Aset sidebar header (logo + label CHAO LONG) di frontend
    docker exec frappe_docker-frontend-1 mkdir -p /home/frappe/frappe-bench/apps/incl_custom/incl_custom/public/js /home/frappe/frappe-bench/apps/incl_custom/incl_custom/public/css /home/frappe/frappe-bench/sites/assets/incl_custom/js /home/frappe/frappe-bench/sites/assets/incl_custom/css 2>$null | Out-Null
    foreach ($p in @('/home/frappe/frappe-bench/apps/incl_custom/incl_custom/public/js/cl_sidebar_header.js','/home/frappe/frappe-bench/sites/assets/incl_custom/js/cl_sidebar_header.js')) {
        Restore-File 'frappe_docker-frontend-1' $p (Join-Path $patchBase 'cl_sidebar_header.js') 'cl-sidebar-header-v1'
    }
    foreach ($p in @('/home/frappe/frappe-bench/apps/incl_custom/incl_custom/public/css/cl_sidebar_header.css','/home/frappe/frappe-bench/sites/assets/incl_custom/css/cl_sidebar_header.css')) {
        Restore-File 'frappe_docker-frontend-1' $p (Join-Path $patchBase 'cl_sidebar_header.css') 'cl-sidebar-header-v1'
    }

    # Aset header toolbar baru (cl_header.js/css) di frontend
    foreach ($p in @('/home/frappe/frappe-bench/apps/incl_custom/incl_custom/public/js/cl_header.js','/home/frappe/frappe-bench/sites/assets/incl_custom/js/cl_header.js')) {
        Restore-File 'frappe_docker-frontend-1' $p (Join-Path $patchBase 'cl_header.js') 'cl-header-v1'
    }
    foreach ($p in @('/home/frappe/frappe-bench/apps/incl_custom/incl_custom/public/css/cl_header.css','/home/frappe/frappe-bench/sites/assets/incl_custom/css/cl_header.css')) {
        Restore-File 'frappe_docker-frontend-1' $p (Join-Path $patchBase 'cl_header.css') 'cl-header-v1'
    }

    # Jalankan patch idempoten di dalam site Frappe (sama seperti after_migrate).
    $apply = 'import frappe,sys; sys.path.insert(0,''/home/frappe/frappe-bench/apps''); frappe.init(site=''frontend'', sites_path=''.''); frappe.connect(); from incl_custom.login_customizations import apply_all; apply_all()'
    docker exec -w /home/frappe/frappe-bench/sites frappe_docker-backend-1 /home/frappe/frappe-bench/env/bin/python -c $apply 2>&1 |
        Where-Object { $_ -match 'login_customizations|Error|Permission' } |
        ForEach-Object { Write-Log "  apply: $_" }

    # Aset hasil bench build tidak ikut ke frontend (symlink sites/assets per-container)
    $beAsset = @(docker exec frappe_docker-backend-1 sh -c 'ls -1 /home/frappe/frappe-bench/apps/frappe/frappe/public/dist/css/login.bundle.*.css 2>/dev/null | sort | tail -1' 2>$null)
    if ($beAsset.Count -gt 0 -and $beAsset[0]) {
        $name = Split-Path $beAsset[0] -Leaf
        $feHas = @(docker exec frappe_docker-frontend-1 sh -c "test -f /home/frappe/frappe-bench/apps/frappe/frappe/public/dist/css/$name && echo yes || echo no" 2>$null)
        if ("$($feHas[0])" -ne 'yes') {
            Write-Log "Aset frontend ketinggalan ($name) - sinkronisasi"
            powershell.exe -NoProfile -ExecutionPolicy Bypass -File 'C:\erp\frappe_docker\sync-assets.ps1' 2>&1 | ForEach-Object { Write-Log "  $_" }
        }
    }

    # Pastikan nginx selalu meneruskan Host asli ke realtime (Origin match)
    $origin = @(docker exec frappe_docker-frontend-1 grep -c 'proxy_set_header Origin \$proxy_x_forwarded_proto://\$host' /etc/nginx/conf.d/frappe.conf 2>$null)
    if ("$($origin[0])" -ne '1') {
        Write-Log 'nginx Origin fix hilang - pulihkan dari template host'
        docker cp 'C:\erp\frappe_docker\nginx-template\frappe.conf.template' 'frappe_docker-frontend-1:/templates/nginx/frappe.conf.template' 2>&1 | Out-Null
        docker cp 'C:\erp\frappe_docker\fix-nginx-origin.sh' 'frappe_docker-frontend-1:/tmp/fix-nginx-origin.sh' 2>&1 | Out-Null
        docker exec frappe_docker-frontend-1 sh /tmp/fix-nginx-origin.sh 2>&1 | ForEach-Object { Write-Log "  nginx: $_" }
    }

    $code = 0
    try {
        $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8090/' -TimeoutSec 20 -UseBasicParsing
        $code = [int]$r.StatusCode
    } catch {
        if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode } else { $code = -1 }
    }
    Write-Log "origin HTTP=$code"
    exit 0
} catch {
    Write-Log "ERROR: $($_.Exception.Message)"
    exit 1
}
