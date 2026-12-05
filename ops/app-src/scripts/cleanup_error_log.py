"""Bersihkan Error Log (hanya untuk artefak uji yang dibuat skrip INCL).

  cd /home/frappe/frappe-bench/sites
  ../env/bin/python ../apps/incl_custom/scripts/cleanup_error_log.py [judul_pola]
"""

import os
import sys

import frappe

sites_path = os.path.join(os.environ.get("BENCH_PATH", "/home/frappe/frappe-bench"), "sites")
frappe.init(site="frontend", sites_path=sites_path)
os.chdir(sites_path)
frappe.connect()
frappe.set_user("Administrator")

pattern = sys.argv[1] if len(sys.argv) > 1 else "INCL %"
names = frappe.get_all("Error Log", filters={"method": ["like", pattern]}, pluck="name")
for name in names:
	frappe.delete_doc("Error Log", name, force=True, ignore_permissions=True)
	print(f"hapus Error Log {name}")
frappe.db.commit()
print("SISA Error Log:", frappe.db.count("Error Log"))
