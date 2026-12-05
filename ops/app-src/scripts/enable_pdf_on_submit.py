"""Aktifkan rule "PDF on Submit" untuk semua doctype yang bisa disubmit.

Topik: PDF on Submit (native).

Cakupan:
- Hanya doctype dengan `is_submittable = 1` (dan bukan child table) yang bisa
  memicu event `on_submit`. Doctype lain (1.062 sisanya) tidak akan pernah
  menyala, jadi tidak/rules-nya tidak berguna.
- Satu rule per doctype: lampirkan PDF ke dokumen, tanpa kirim email.
-(print_format dikosongkan -> memakai print format default doctype.)

Idempoten: dijalankan ulang tidak mengubah apa yang sudah aktif.

  cd /home/frappe/frappe-bench/sites
  ../env/bin/python ../apps/incl_custom/scripts/enable_pdf_on_submit.py [--disable] [--only "Sales Invoice,Bill of Materials"]
"""

import os
import sys

import frappe

sites_path = "/home/frappe/frappe-bench/sites"
frappe.init(site="frontend", sites_path=sites_path)
os.chdir(sites_path)
frappe.connect()
frappe.set_user("Administrator")

from incl_custom.tools import pdf_on_submit

SETTINGS = "INCL PDF On Submit"


def submittable_doctypes():
	rows = frappe.db.sql(
		"""SELECT name, module FROM `tabDocType`
		   WHERE istable = 0 AND is_submittable = 1
		   ORDER BY module, name"""
	)
	return [{"name": r[0], "module": r[1] or "-"} for r in rows]


def main():
	args = [a for a in sys.argv[1:] if not a.startswith("--")]
	disable = "--disable" in sys.argv
	only = None
	if "--only" in sys.argv:
		idx = sys.argv.index("--only")
		only = {x.strip() for x in sys.argv[idx + 1].split(",") if x.strip()}

	targets = submittable_doctypes()
	if only:
		targets = [t for t in targets if t["name"] in only]
	print(f"doctype yang bisa disubmit: {len(targets)}")

	settings = frappe.get_single(SETTINGS)
	existing = {r.get("target_doctype"): r for r in (settings.get("rules") or [])}

	added = 0
	updated = 0
	for target in targets:
		name = target["name"]
		row = existing.get(name)
		if row:
			row.enabled = 0 if disable else 1
			row.attach_to_document = 1
			updated += 1
		else:
			settings.append(
				"rules",
				{
					"target_doctype": name,
					"print_format": "",
					"attach_to_document": 1,
					"email_recipients": "",
					"enabled": 0 if disable else 1,
				},
			)
			added += 1

	settings.save(ignore_permissions=True)
	frappe.db.commit()
	pdf_on_submit.clear_cache()

	action = "dinonaktifkan" if disable else "diaktifkan"
	print(f"rule {action}: {added} baru, {updated} diperbarui")
	active = pdf_on_submit.get_rules()
	print(f"rule aktif total: {len(active)}")

	by_module = {}
	for rule in active:
		module = next((t["module"] for t in targets if t["name"] == rule["doctype"]), "?")
		by_module[module] = by_module.get(module, 0) + 1
	for module, count in sorted(by_module.items(), key=lambda x: -x[1]):
		print(f"   {module}: {count}")

	print("\nCatatan: setiap submit akan menjalankan wkhtmltopdf di background (~2-5 dtk).")
	print("Nonaktifkan per doctype: centang 'Aktif' kosong di INCL PDF On Submit.")


if __name__ == "__main__":
	main()
