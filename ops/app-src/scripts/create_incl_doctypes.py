"""Buat DocType logging untuk app incl_custom (idempotent).

Dipakai sekali: python scripts/create_incl_doctypes.py (di host, via container).
DocType ini dibuat sebagai Custom DocType (custom=1) sehingga tersimpan di
database dan tidak perlu file JSON di app.
"""

import os

import frappe

MODULE = "ERPNext Custom"

# Modul yang dipakai untuk doctype baru. Module Def dibuat otomatis bila belum ada.
MODULE_NAME = "incl_custom"

DOCTYPES = [
	{
		"name": "INCL Import Log",
		"fields": [
			{"fieldname": "reference_doctype", "fieldtype": "Link", "label": "DocType Target", "options": "DocType"},
			{"fieldname": "file_name", "fieldtype": "Data", "label": "Berkas"},
			{"fieldname": "status", "fieldtype": "Select", "label": "Status", "options": "Draft\nSuccess\nPartial\nFailed", "default": "Draft"},
			{"fieldname": "dry_run", "fieldtype": "Check", "label": "Dry Run", "default": "0"},
			{"fieldname": "total_rows", "fieldtype": "Int", "label": "Total Baris"},
			{"fieldname": "inserted_rows", "fieldtype": "Int", "label": "Berhasil"},
			{"fieldname": "failed_rows", "fieldtype": "Int", "label": "Gagal"},
			{"fieldname": "skipped_rows", "fieldtype": "Int", "label": "Dilewati (duplikat)"},
			{"fieldname": "duration_seconds", "fieldtype": "Float", "label": "Durasi (detik)"},
			{"fieldname": "user", "fieldtype": "Data", "label": "User", "default": "Administrator"},
			{"fieldname": "error_summary", "fieldtype": "Small Text", "label": "Ringkasan Error"},
		],
		"permissions": [{"role": "System Manager", "read": 1, "write": 1, "create": 1, "delete": 1}],
	},
	{
		"name": "INCL Job Log",
		"fields": [
			{"fieldname": "job", "fieldtype": "Data", "label": "Job", "reqd": 1},
			{"fieldname": "status", "fieldtype": "Select", "label": "Status", "options": "Success\nWarning\nFailed\nSkipped", "default": "Success"},
			{"fieldname": "started_at", "fieldtype": "Datetime", "label": "Mulai"},
			{"fieldname": "duration_seconds", "fieldtype": "Float", "label": "Durasi (detik)"},
			{"fieldname": "error_count", "fieldtype": "Int", "label": "Jumlah Masalah"},
			{"fieldname": "summary", "fieldtype": "Long Text", "label": "Ringkasan"},
		],
		"permissions": [{"role": "System Manager", "read": 1, "write": 1, "create": 1, "delete": 1}],
	},
	{
		"name": "INCL Slow Query",
		"fields": [
			{"fieldname": "fingerprint", "fieldtype": "Data", "label": "Fingerprint", "reqd": 1, "in_list_view": 1},
			{"fieldname": "occurrences", "fieldtype": "Int", "label": "Jumlah", "in_list_view": 1},
			{"fieldname": "max_duration_seconds", "fieldtype": "Float", "label": "Durasi Maks (dtk)", "in_list_view": 1},
			{"fieldname": "total_duration_seconds", "fieldtype": "Float", "label": "Total Durasi (dtk)"},
			{"fieldname": "max_rows_examined", "fieldtype": "Int", "label": "Rows Examined (maks)"},
			{"fieldname": "first_seen", "fieldtype": "Datetime", "label": "Pertama Diam"},
			{"fieldname": "last_seen", "fieldtype": "Datetime", "label": "Terakhir Diam", "in_list_view": 1},
			{"fieldname": "sample_sql", "fieldtype": "Long Text", "label": "Contoh SQL"},
		],
		"permissions": [{"role": "System Manager", "read": 1, "write": 1, "create": 1, "delete": 1}],
	},
]


def ensure_module():
	"""Pastikan Module Def untuk app incl_custom ada."""
	if frappe.db.exists("Module Def", MODULE_NAME):
		print(f"SKIP Module Def {MODULE_NAME} (sudah ada)")
		return
	frappe.get_doc(
		{
			"doctype": "Module Def",
			"module_name": MODULE_NAME,
			"app_name": "incl_custom",
			"custom": 1,
		}
	).insert(ignore_permissions=True)
	print(f"OK   Module Def {MODULE_NAME} dibuat")


def create_doctype(spec):
	name = spec["name"]
	if frappe.db.exists("DocType", name):
		print(f"SKIP {name} (sudah ada)")
		return False

	frappe.get_doc(
		{
			"doctype": "DocType",
			"name": name,
			"module": MODULE_NAME,
			"custom": 1,
			"naming_rule": "Expression",
			"autoname": "hash",
			"istable": 0,
			"is_submittable": 0,
			"fields": spec["fields"],
			"permissions": spec["permissions"],
		}
	).insert(ignore_permissions=True)
	print(f"OK   {name} dibuat")
	return True


def main():
	bench_path = os.environ.get("BENCH_PATH", "/home/frappe/frappe-bench")
	sites_path = os.path.join(bench_path, "sites")
	frappe.init(site="frontend", sites_path=sites_path)
	# Frappe menulis site log relatif ke CWD ("<site>/logs/.."), jadi CWD harus sites/
	os.chdir(sites_path)
	frappe.connect()
	frappe.set_user("Administrator")

	created = 0
	ensure_module()
	for spec in DOCTYPES:
		if create_doctype(spec):
			created += 1

	frappe.db.commit()
	print(f"DONE {created} doctype baru")
	frappe.destroy()


if __name__ == "__main__":
	main()
