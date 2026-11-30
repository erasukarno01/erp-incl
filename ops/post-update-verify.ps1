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

if ($fail.Count) { Write-Output "RESULT=FAIL count=$($fail.Count)"; exit 1 }
Write-Output 'RESULT=PASS'
exit 0
