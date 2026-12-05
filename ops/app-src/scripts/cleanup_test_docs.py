"""Bersihkan artefak uji pada DocType log (hanya dokumen yang dibuat skrip uji).

  cd /home/frappe/frappe-bench/sites
  ../env/bin/python ../apps/incl_custom/scripts/cleanup_test_docs.py
"""

import os

import frappe

sites_path = os.path.join(os.environ.get("BENCH_PATH", "/home/frappe/frappe-bench"), "sites")
frappe.init(site="frontend", sites_path=sites_path)
os.chdir(sites_path)
frappe.connect()
frappe.set_user("Administrator")

for name in frappe.get_all("INCL Slow Query", pluck="name"):
	frappe.delete_doc("INCL Slow Query", name, force=True, ignore_permissions=True)
	print(f"hapus INCL Slow Query {name}")

for name in frappe.get_all("INCL Import Log", filters={"file_name": ["like", "incl_import_test%"]}, pluck="name"):
	frappe.delete_doc("INCL Import Log", name, force=True, ignore_permissions=True)
	print(f"hapus INCL Import Log {name}")

frappe.db.commit()
print("SISA INCL Slow Query:", frappe.db.count("INCL Slow Query"))
print("SISA INCL Import Log:", frappe.db.count("INCL Import Log"))
