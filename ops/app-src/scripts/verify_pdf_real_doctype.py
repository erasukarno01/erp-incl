"""Verifikasi PDF on Submit pada doctype ERP nyata: Journal Entry (Accounts).

Dokumen uji dibuat lalu DIBATALKAN & DIHAPUS (tidak meninggalkan data).

  cd /home/frappe/frappe-bench/sites
  ../env/bin/python ../apps/incl_custom/scripts/verify_pdf_real_doctype.py
"""

import os
import time

import frappe

sites_path = "/home/frappe/frappe-bench/sites"
frappe.init(site="frontend", sites_path=sites_path)
os.chdir(sites_path)
frappe.connect()
frappe.set_user("Administrator")

from incl_custom.tools import pdf_on_submit

DOCTYPE = "Journal Entry"
COMPANY = "CHAO LONG INDIA PVT LTD"
MARKER = "INCL-PDF-VERIFY"

print("1) rule untuk", DOCTYPE, "->", pdf_on_submit.get_rules(DOCTYPE))

print("2) buat supplier + Journal Entry uji")
supplier = frappe.get_doc(
	{
		"doctype": "Supplier",
		"supplier_name": f"{MARKER} SUPPLIER",
		"supplier_group": "Local",
		"company": COMPANY,
		"default_currency": "INR",
	}
)
supplier.insert(ignore_permissions=True)
print("   supplier:", supplier.name)

doc = frappe.get_doc(
	{
		"doctype": DOCTYPE,
		"voucher_type": "Journal Entry",
		"company": COMPANY,
		"posting_date": "2026-10-21",
		"narration": f"{MARKER} - uji PDF on submit",
		"accounts": [
			{
				"doctype": "Journal Entry Account",
				"account": "Cash - INCL",
				"debit": 1000,
				"credit": 0,
				"debit_in_account_currency": 1000,
				"credit_in_account_currency": 0,
				"cost_center": "Main - INCL",
			},
			{
				"doctype": "Journal Entry Account",
				"account": "Creditors - INCL",
				"debit": 0,
				"credit": 1000,
				"debit_in_account_currency": 0,
				"credit_in_account_currency": 1000,
				"cost_center": "Main - INCL",
				"party_type": "Supplier",
				"party": supplier.name,
			},
		],
	}
)
doc.insert(ignore_permissions=True)
print("   dibuat:", doc.name)

print("3) submit (hook on_submit -> worker -> PDF)")
doc.submit()
frappe.db.commit()
print("   disubmit:", doc.name, "docstatus:", doc.docstatus)

print("4) tunggu file PDF")
files = []
deadline = time.time() + 180
while time.time() < deadline:
	frappe.db.commit()  # REPEATABLE READ: commit dulu supaya terlihat commit worker
	files = frappe.get_all(
		"File",
		filters={"attached_to_doctype": DOCTYPE, "attached_to_name": doc.name},
		fields=["name", "file_name", "file_url", "file_size"],
	)
	if files:
		break
	time.sleep(3)
print("   file:", files)

print("5) bersihkan (cancel + delete JE, hapus file)")
for row in files:
	frappe.delete_doc("File", row["name"], force=True, ignore_permissions=True)
doc = frappe.get_doc(DOCTYPE, doc.name)
if doc.docstatus == 1:
	doc.cancel()
	frappe.db.commit()
	doc = frappe.get_doc(DOCTYPE, doc.name)
frappe.delete_doc(DOCTYPE, doc.name, force=True, ignore_permissions=True)
frappe.db.commit()
try:
	frappe.delete_doc("Supplier", supplier.name, force=True, ignore_permissions=True)
	frappe.db.commit()
except Exception as exc:
	print("   supplier tidak bisa dihapus:", exc)
print("   sisa JE uji:", frappe.db.count(DOCTYPE, {"name": doc.name}))
print("   sisa supplier uji:", frappe.db.count("Supplier", {"name": supplier.name}))
print("   Error Log:", frappe.db.count("Error Log"))

if files:
	print(f"HASIL: PDF on submit TERBUKTI untuk doctype nyata ({DOCTYPE}), file {files[0]['file_size']} B")
else:
	print("HASIL: TIDAK ada PDF - gagal")
	raise SystemExit(1)
