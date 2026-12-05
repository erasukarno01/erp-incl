"""Uji importer Excel: buat file uji, dry-run, import, verifikasi, bersihkan.

Dijalankan di dalam container backend:
  cd /home/frappe/frappe-bench/sites && ../env/bin/python ../apps/incl_custom/scripts/test_excel_import.py
"""

import os

import frappe

sites_path = os.path.join(os.environ.get("BENCH_PATH", "/home/frappe/frappe-bench"), "sites")
frappe.init(site="frontend", sites_path=sites_path)
os.chdir(sites_path)
frappe.connect()
frappe.set_user("Administrator")

import pandas as pd

from incl_custom.tools import excel_import

TEST_DOCTYPE = "ToDo"
ROWS = 2000
FILE = "/tmp/incl_import_test.xlsx"

print("=" * 70)
print("1) BUAT FILE UJI")
frame = pd.DataFrame(
	{
		"description": [f"INCL import test {i:05d}" for i in range(ROWS)],
		"status": ["Open"] * ROWS,
		"date": ["2026-10-21"] * ROWS,
		"priority": ["Low"] * ROWS,
	}
)
frame.to_excel(FILE, index=False)
print(f"   file={FILE} rows={len(frame)}")

print("=" * 70)
print("2) PRATINJAU (preview)")
preview = excel_import.preview(FILE, TEST_DOCTYPE)
print(f"   rows={preview['rows']} mapped={preview['mapped']}")
print(f"   unmapped={preview['unmapped_columns']} missing_required={preview['missing_required_fields']}")

print("=" * 70)
print("3) DRY RUN")
dry = excel_import.import_excel(FILE, TEST_DOCTYPE, dry_run=True)
print(f"   {dry}")

print("=" * 70)
print("4) IMPORT BENAR")
result = excel_import.import_excel(FILE, TEST_DOCTYPE, dry_run=False, batch_size=500)
print(
	f"   inserted={result['inserted']} failed={result['failed']} "
	f"durasi={result['duration_seconds']}s errors={result['errors'][:3]}"
)

print("=" * 70)
print("5) VERIFIKASI JUMLAH DI DATABASE")
count = frappe.db.count(TEST_DOCTYPE, {"description": ["like", "INCL import test%"]})
print(f"   baris di DB: {count}")

print("=" * 70)
print("6) CATAT KE INCL IMPORT LOG")
log_name = excel_import.log_import(result)
print(f"   INCL Import Log: {log_name}")

print("=" * 70)
print("7) BERSIHKAN (hanya dokumen yang dibuat skrip ini)")
created = frappe.get_all(TEST_DOCTYPE, filters={"description": ["like", "INCL import test%"]}, pluck="name")
for name in created:
	frappe.delete_doc(TEST_DOCTYPE, name, force=True, ignore_permissions=True)
frappe.db.commit()
print(f"   dihapus {len(created)} dokumen uji; sisa={frappe.db.count(TEST_DOCTYPE, {'description': ['like', 'INCL import test%']})}")
