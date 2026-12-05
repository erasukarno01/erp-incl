"""Uji Server Script API (topic: Server scripts).

  cd /home/frappe/frappe-bench/sites
  ../env/bin/python ../apps/incl_custom/scripts/test_server_script.py
"""

import os

import frappe

sites_path = os.path.join(os.environ.get("BENCH_PATH", "/home/frappe/frappe-bench"), "sites")
frappe.init(site="frontend", sites_path=sites_path)
os.chdir(sites_path)
frappe.connect()
frappe.set_user("Administrator")

print("=" * 60)
print("1) Server Script yang terdaftar")
for row in frappe.get_all(
	"Server Script", fields=["name", "script_type", "api_method", "disabled", "module"], limit_page_length=0
):
	print(f"   {row}")

print("=" * 60)
print("2) Jalankan script API (seperti /api/method/incl_custom_health)")
result = frappe.get_doc("Server Script", "incl_health_api").execute_method()
print(f"   flags: {dict(result)}")

print("=" * 60)
print("3) Error Log setelah eksekusi")
print(f"   jumlah Error Log: {frappe.db.count('Error Log')}")
for row in frappe.get_all("Error Log", fields=["method", "error"], limit_page_length=3):
	print(f"   - {row.get('method')}: {str(row.get('error'))[:120]}")
