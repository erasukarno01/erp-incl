"""Uji end-to-end PDF on Submit (bukti, bukan asumsi).

Membuat DocType submittable sementara + aturan, submit dokumen, cek PDF menempel,
lalu MENGHAPUS semua jejak (doctype, dokumen, file, rule).

  cd /home/frappe/frappe-bench/sites
  ../env/bin/python ../apps/incl_custom/scripts/test_pdf_on_submit.py
"""

import os
import time

import frappe

TEST_DOCTYPE = "INCL PDF Test Doc"
MARKER = "INCL-PDF-TEST"


def init():
	sites_path = "/home/frappe/frappe-bench/sites"
	frappe.init(site="frontend", sites_path=sites_path)
	os.chdir(sites_path)
	frappe.connect()
	frappe.set_user("Administrator")


def ensure_test_doctype():
	if frappe.db.exists("DocType", TEST_DOCTYPE):
		return
	frappe.get_doc(
		{
			"doctype": "DocType",
			"name": TEST_DOCTYPE,
			"module": "incl_custom",
			"custom": 1,
			"autoname": "hash",
			"istable": 0,
			"is_submittable": 1,
			"fields": [
				{"fieldname": "nomor", "fieldtype": "Data", "label": "Nomor", "reqd": 1},
				{"fieldname": "pelanggan", "fieldtype": "Data", "label": "Pelanggan"},
				{"fieldname": "nilai", "fieldtype": "Currency", "label": "Nilai"},
			],
			"permissions": [{"role": "System Manager", "read": 1, "write": 1, "create": 1, "submit": 1}],
		}
	).insert(ignore_permissions=True)
	print(f"  doctype uji dibuat: {TEST_DOCTYPE}")


def ensure_rule():
	settings = frappe.get_single("INCL PDF On Submit")
	existing = [r for r in (settings.get("rules") or []) if r.get("target_doctype") == TEST_DOCTYPE]
	if existing:
		return
	settings.append("rules", {"target_doctype": TEST_DOCTYPE, "attach_to_document": 1, "enabled": 1})
	settings.save(ignore_permissions=True)
	frappe.db.commit()
	from incl_custom.tools import pdf_on_submit

	pdf_on_submit.clear_cache()
	print("  rule uji ditambahkan")


def run_test():
	print("1) siapkan doctype & rule uji")
	ensure_test_doctype()
	ensure_rule()

	print("2) buat & submit dokumen uji")
	doc = frappe.get_doc(
		{
			"doctype": TEST_DOCTYPE,
			"nomor": MARKER,
			"pelanggan": "Pelanggan Uji",
			"nilai": 1500000,
		}
	)
	doc.insert(ignore_permissions=True)
	doc.submit()
	frappe.db.commit()
	print(f"  dokumen disubmit: {doc.name}")

	print("3) tunggu worker membuat PDF (background)")
	from incl_custom.tools import pdf_on_submit

	deadline = time.time() + 120
	files = []
	while time.time() < deadline:
		# PENTING: commit dulu. Tanpa itu, transaksi ini memakai snapshot
		# REPEATABLE READ dan tidak pernah melihat baris yang di-commit worker.
		frappe.db.commit()
		files = frappe.get_all(
			"File",
			filters={"attached_to_doctype": TEST_DOCTYPE, "attached_to_name": doc.name},
			fields=["name", "file_name", "file_url", "file_size"],
		)
		if files:
			break
		time.sleep(3)
	print(f"  file terlampir: {files}")

	print("4) bersihkan SEMUA jejak uji")
	from incl_custom.tools import pdf_on_submit

	settings = frappe.get_single("INCL PDF On Submit")
	settings.set("rules", [r for r in (settings.get("rules") or []) if r.get("target_doctype") != TEST_DOCTYPE])
	settings.save(ignore_permissions=True)
	frappe.db.commit()
	pdf_on_submit.clear_cache()
	for name in frappe.get_all("File", filters={"attached_to_doctype": TEST_DOCTYPE}, pluck="name"):
		frappe.delete_doc("File", name, force=True, ignore_permissions=True)

	# dokumen uji sudah submitted -> cancel dulu sebelum dihapus
	for name in frappe.get_all(TEST_DOCTYPE, pluck="name"):
		doc = frappe.get_doc(TEST_DOCTYPE, name)
		if doc.docstatus == 1:
			doc.cancel()
			frappe.db.commit()
		frappe.delete_doc(TEST_DOCTYPE, name, force=True, ignore_permissions=True)
	frappe.delete_doc("DocType", TEST_DOCTYPE, force=True, ignore_permissions=True)
	frappe.db.commit()
	print("  jejak uji dihapus (doctype, dokumen, file, rule)")

	print("5) verifikasi sisa")
	print(f"  doctype uji      : {frappe.db.exists('DocType', TEST_DOCTYPE)}")
	print(f"  dokumen uji      : {frappe.db.count(TEST_DOCTYPE)}")
	print(f"  file uji         : {frappe.db.count('File', {'attached_to_doctype': TEST_DOCTYPE})}")
	print(f"  rules tersisa    : {len(pdf_on_submit.get_rules())}")
	print(f"  Error Log        : {frappe.db.count('Error Log')}")

	if files:
		print(f"HASIL: PDF on submit TERBUKTI (file: {files[0].get('file_name')})")
	else:
		print("HASIL: TIDAK ada file PDF - gagal")
		raise SystemExit(1)


if __name__ == "__main__":
	init()
	run_test()
