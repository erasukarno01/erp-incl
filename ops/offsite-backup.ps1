# Salin backup ERPNext terbaru ke Google Drive + verifikasi SHA-256.
# Non-destructive: tidak menghapus file lama di sumber maupun tujuan.
$ErrorActionPreference = 'Stop'
$src = 'C:\backup\erpnext'
$cfgSrc = 'C:\backup\erpnext-config'
$dstRoot = 'G:\My Drive\ERP-Backups'
$log = 'C:\erp\frappe_docker\offsite-backup.log'
function Log([string]$msg) {
    Add-Content -LiteralPath $log -Value ("{0} {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $msg) -Encoding UTF8
}
function Write-Alert([string]$msg) {
    try { Write-EventLog -LogName Application -Source 'ERPNext-Backup' -EventId 100 -EntryType Error -Message $msg -ErrorAction Stop } catch {}
}
function Copy-Verified([string]$from, [string]$to) {
    if (Test-Path -LiteralPath $to) {
        $h1 = (Get-FileHash -LiteralPath $from -Algorithm SHA256).Hash
        $h2 = (Get-FileHash -LiteralPath $to -Algorithm SHA256).Hash
        if ($h1 -eq $h2) { Log "  SKIP same hash: $(Split-Path $to -Leaf)"; return }
    }
    Copy-Item -LiteralPath $from -Destination $to -Force
    $h1 = (Get-FileHash -LiteralPath $from -Algorithm SHA256).Hash
    $h2 = (Get-FileHash -LiteralPath $to -Algorithm SHA256).Hash
    if ($h1 -ne $h2) { throw "Hash mismatch: $from -> $to" }
    Log ("  COPIED {0} ({1} bytes) sha256={2}" -f (Split-Path $to -Leaf), (Get-Item -LiteralPath $from).Length, $h1.Substring(0, 16))
}

try {
    if (-not (Test-Path -LiteralPath $dstRoot)) { New-Item -ItemType Directory -Path $dstRoot -Force | Out-Null }
    $files = @(Get-ChildItem -LiteralPath $src -File | Where-Object { $_.Name -match '^\d{8}_\d{6}_' })
    if ($files.Count -eq 0) { throw "Tidak ada file backup di $src" }

    $prefixes = @($files | ForEach-Object { $_.Name.Substring(0, 15) } | Sort-Object -Unique)
    $stamp = $prefixes[-1]
    $set = @($files | Where-Object { $_.Name.StartsWith($stamp) })
    Log "START stamp=$stamp files=$($set.Count)"

    $dst = Join-Path $dstRoot $stamp
    New-Item -ItemType Directory -Path $dst -Force | Out-Null
    foreach ($f in $set) { Copy-Verified $f.FullName (Join-Path $dst $f.Name) }

    if (Test-Path -LiteralPath $cfgSrc) {
        $cfgDst = Join-Path $dst 'config'
        New-Item -ItemType Directory -Path $cfgDst -Force | Out-Null
        foreach ($f in (Get-ChildItem -LiteralPath $cfgSrc -Recurse -File | Where-Object { $_.Name -ne '.env' })) {
            $rel = $f.FullName.Substring($cfgSrc.Length).TrimStart('\')
            $target = Join-Path $cfgDst $rel
            $parent = Split-Path $target -Parent
            if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
            Copy-Verified $f.FullName $target
        }
    }

    Log "DONE stamp=$stamp"
    exit 0
} catch {
    Log "ERROR: $($_.Exception.Message)"
    Write-Alert "ERPNext offsite backup gagal: $($_.Exception.Message)"
    exit 1
}
