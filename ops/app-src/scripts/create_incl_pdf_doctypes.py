"""Buat DocType konfigurasi "PDF on Submit" (idempotent).

  Single : INCL PDF On Submit  -> child "INCL PDF Rule"
  Child  : INCL PDF Rule (doctype, print_format, attach_to_document,
                          email_recipients, enabled)

Dijalankan:
  cd /home/frappe/frappe-bench/sites
  ../env/bin/python ../apps/incl_custom/scripts/create_incl_pdf_doctypes.py
"""

import os

import frappe

MODULE = "incl_custom"

RULE_CHILD = {
	"name": "INCL PDF Rule",
	"is_submittable": 0,
	"istable": 1,
	"fields": [
		{"fieldname": "target_doctype", "fieldtype": "Link", "label": "DocType", "options": "DocType", "reqd": 1, "in_list_view": 1},
		{"fieldname": "print_format", "fieldtype": "Data", "label": "Print Format", "description": "Kosongkan untuk memakai print format default doctype"},
		{"fieldname": "attach_to_document", "fieldtype": "Check", "label": "Lampirkan ke Dokumen", "default": "1", "in_list_view": 1},
		{"fieldname": "email_recipients", "fieldtype": "Small Text", "label": "Kirim Email ke (pisahkan koma)"},
		{"fieldname": "enabled", "fieldtype": "Check", "label": "Aktif", "default": "1", "in_list_view": 1},
	],
	"permissions": [{"role": "System Manager", "read": 1, "write": 1, "create": 1}],
}

SETTINGS_SINGLE = {
	"name": "INCL PDF On Submit",
	"is_submittable": 0,
	"istable": 0,
	"issingle": 1,
	"fields": [
		{
			"fieldname": "rules",
			"fieldtype": "Table",
			"label": "Rules",
			"options": "INCL PDF Rule",
		},
	],
	"permissions": [{"role": "System Manager", "read": 1, "write": 1, "create": 1}],
}


def ensure_module():
	if not frappe.db.exists("Module Def", MODULE):
		frappe.get_doc(
			{
				"doctype": "Module Def",
				"module_name": MODULE,
				"app_name": "incl_custom",
				"custom": 1,
			}
		).insert(ignore_permissions=True)
		print(f"Module Def {MODULE} dibuat")


def ensure_doctype(spec):
	name = spec["name"]
	if frappe.db.exists("DocType", name):
		print(f"SKIP {name} (sudah ada)")
		return False
	doc = frappe.get_doc(
		{
			"doctype": "DocType",
			"name": name,
			"module": MODULE,
			"custom": 1,
			"autoname": "hash",
			"istable": spec.get("istable", 0),
			"issingle": spec.get("issingle", 0),
			"is_submittable": spec.get("is_submittable", 0),
			"fields": spec["fields"],
			"permissions": spec["permissions"],
		}
	)
	doc.insert(ignore_permissions=True)
	print(f"OK   {name} dibuat")
	return True


def main():
	sites_path = "/home/frappe/frappe-bench/sites"
	frappe.init(site="frontend", sites_path=sites_path)
	os.chdir(sites_path)
	frappe.connect()
	frappe.set_user("Administrator")

	ensure_module()
	ensure_doctype(RULE_CHILD)
	ensure_doctype(SETTINGS_SINGLE)

	# Catatan: db.exists("INCL PDF On Submit", "INCL PDF On Submit") SELALU truthy
	# untuk doctype Single (special case), jadi pakai count().
	if frappe.db.count("INCL PDF On Submit") == 0:
		single = frappe.get_doc({"doctype": "INCL PDF On Submit"})
		single.insert(ignore_permissions=True)
		print("Single INCL PDF On Submit dibuat")
	else:
		single = frappe.get_single("INCL PDF On Submit")
		print("Single INCL PDF On Submit sudah ada")

	# Contoh rule (NONAKTIF) supaya jelas cara memakainya di Desk:
	# aktifkan centang "Aktif" untuk doctype yang mau dibuatkan PDF-nya.
	if not (single.get("rules") or []):
		single.append(
			"rules",
			{
				"target_doctype": "Sales Invoice",
				"print_format": "",
				"attach_to_document": 1,
				"email_recipients": "",
				"enabled": 0,
			},
		)
		single.save(ignore_permissions=True)
		print("  contoh rule (nonaktif): Sales Invoice -> lampirkan PDF saat submit")

	frappe.db.commit()
	print("DONE - isi rules di Desk: INCL PDF On Submit")


if __name__ == "__main__":
	main()
