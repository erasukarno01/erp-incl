"""Terapkan spesifikasi Custom Field dari berkas JSON.

  cd /home/frappe/frappe-bench/sites
  ../env/bin/python ../apps/incl_custom/scripts/apply_custom_fields.py [--dry-run] [path]
"""

import os
import sys

import frappe

sites_path = os.path.join(os.environ.get("BENCH_PATH", "/home/frappe/frappe-bench"), "sites")
frappe.init(site="frontend", sites_path=sites_path)
os.chdir(sites_path)
frappe.connect()
frappe.set_user("Administrator")

from incl_custom.tools import custom_fields

args = [a for a in sys.argv[1:] if a != "--dry-run"]
dry_run = "--dry-run" in sys.argv
path = args[0] if args else "/home/frappe/frappe-bench/apps/incl_custom/specs/incl_custom_fields.json"

print(f"spec   : {path}")
print(f"dry_run: {dry_run}")
summary = custom_fields.apply_spec_file(path, dry_run=dry_run)
for key, values in summary.items():
	print(f"{key}: {values}")

print("=" * 60)
print("AUDIT custom field yang terpasang (jumlah per DocType, 10 teratas):")
audit = custom_fields.audit_custom_fields()
print(f"total custom field: {audit['custom_fields']}")
for row in audit["by_doctype"][:10]:
	print(f"  - {row['dt']}: {row['c']}")
