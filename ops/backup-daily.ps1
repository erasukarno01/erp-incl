# ERPNext harian: bench backup (DB + files) lalu salin hasilnya ke C:\backup\erpnext
# Tidak menghapus backup lama - rotasi dilakukan manual.
$ErrorActionPreference = 'Stop'
$log = 'C:\erp\frappe_docker\backup-daily.log'
function Write-Log([string]$msg) {
    Add-Content -LiteralPath $log -Value ("{0} {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $msg) -Encoding UTF8
}
function Write-Alert([string]$msg) {
    try { Write-EventLog -LogName Application -Source 'ERPNext-Backup' -EventId 100 -EntryType Error -Message $msg -ErrorAction Stop } catch {}
}

try {
    $stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
    $dest = 'C:\backup\erpnext'
    New-Item -ItemType Directory -Path $dest -Force | Out-Null

    $envLines = @(docker inspect frappe_docker-frontend-1 --format '{{range .Config.Env}}{{println .}}{{end}}')
    $siteLine = @($envLines | Where-Object { $_ -like 'FRAPPE_SITE_NAME_HEADER=*' })[0]
    if (-not $siteLine) { throw 'FRAPPE_SITE_NAME_HEADER tidak ditemukan' }
    $site = $siteLine.Substring('FRAPPE_SITE_NAME_HEADER='.Length)
    Write-Log "Mulai backup site=$site stamp=$stamp"

    $benchOut = @(docker exec frappe_docker-backend-1 bench --site $site backup --with-files 2>&1)
    $benchOut | ForEach-Object { Write-Log "  $_" }
    if ($LASTEXITCODE -ne 0) { throw "bench backup gagal (exit $LASTEXITCODE)" }

    # Ambil semua path yang dicetak bench (Config, Database, Public, Private)
    $files = @($benchOut | ForEach-Object {
        if ($_ -match '^\s*(?:Config|Database|Public|Private)\s*:\s*(\S+)') { $Matches[1] }
    })
    if ($files.Count -eq 0) { throw 'Tidak ada path backup yang terdeteksi dari output bench' }

    foreach ($f in $files) {
        $f = $f.Trim()
        if (-not $f) { continue }
        $target = Join-Path $dest ("{0}_{1}" -f $stamp, (Split-Path $f -Leaf))
        docker cp "frappe_docker-backend-1:$f" $target 2>&1 | ForEach-Object { Write-Log "  cp: $_" }
        if ($LASTEXITCODE -eq 0) { Write-Log "Tersalin: $target" } else { Write-Log "Gagal menyalin: $f" }
    }
    Write-Log 'Backup selesai'
    exit 0
} catch {
    Write-Log "ERROR: $($_.Exception.Message)"
    Write-Alert "ERPNext backup harian gagal: $($_.Exception.Message)"
    exit 1
}
