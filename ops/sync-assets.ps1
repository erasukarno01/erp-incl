# Sinkronkan public/dist dari backend ke frontend.
# Perlu karena sites/assets adalah symlink ke folder per-container, bukan volume bersama.
$apps = @('frappe','erpnext','hrms','wiki','insights','builder','print_designer','india_payroll','india_compliance','solvronix_desk','incl_custom','studio')
$tmp = 'C:\Users\Dell\AppData\Local\Temp\opencode\asset-sync'
foreach ($app in $apps) {
  $src = "/home/frappe/frappe-bench/apps/$app/$app/public/dist"
  $exists = docker exec frappe_docker-backend-1 sh -c "[ -d '$src' ] && echo yes || echo no" 2>$null
  if ("$exists" -ne 'yes') { continue }
  $local = Join-Path $tmp $app
  Remove-Item -LiteralPath $local -Recurse -Force -ErrorAction SilentlyContinue
  New-Item -ItemType Directory -Path $local -Force | Out-Null
  docker cp "frappe_docker-backend-1:$src/." $local 2>$null | Out-Null
  docker exec frappe_docker-frontend-1 mkdir -p $src 2>$null | Out-Null
  docker cp "$local/." "frappe_docker-frontend-1:$src" 2>$null | Out-Null
  docker exec -u root frappe_docker-frontend-1 chown -R frappe:root $src 2>$null | Out-Null
}
Write-Output 'ASSETS_SYNCED'
