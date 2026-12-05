"""Penerapan Custom Field yang idempoten.

Topik: "Custom field or doc type".

Aturan:
- Idempoten: installing ulang tidak membuat field duplikat.
- Fieldname selalu awalan `custom_`.
- Perubahan properti field yang sudah ada -> Property Setter (bukan hapus-buat).
- Gunakan `frappe.db.exists` sebelum insert.
"""

from __future__ import annotations

import json
import os

import frappe

ALLOWED_FIELD_TYPES = {
	"Check",
	"Currency",
	"Data",
	"Date",
	"Datetime",
	"Duration",
	"Float",
	"Int",
	"Link",
	"Long Text",
	"Select",
	"Small Text",
	"Text Editor",
	"Time",
}


def get_custom_field(dt, fieldname):
	if not frappe.db.exists("Custom Field", {"dt": dt, "fieldname": fieldname}):
		return None
	return frappe.get_cached_doc("Custom Field", {"dt": dt, "fieldname": fieldname})


def list_custom_fields(dt=None):
	"""Daftar custom field yang terpasang (untuk audit)."""
	filters = {"dt": dt} if dt else {}
	rows = frappe.get_all(
		"Custom Field",
		filters=filters,
		fields=["name", "dt", "fieldname", "label", "fieldtype", "modified"],
		order_by="dt asc, fieldname asc",
	)
	return rows


def validate_spec(spec):
	"""Validasi spesifikasi field sebelum menyentuh database."""
	errors = []
	if not isinstance(spec, list):
		return ["spesifikasi harus berupa list of dict"]

	for index, item in enumerate(spec):
		label = item.get("label") or item.get("fieldname") or f"index {index}"
		for required in ("dt", "fieldname"):
			if not item.get(required):
				errors.append(f"[{label}] field '{required}' wajib diisi")
		fieldname = item.get("fieldname")
		if fieldname and not fieldname.startswith("custom_"):
			errors.append(f"[{label}] fieldname harus diawali 'custom_'")
		fieldtype = item.get("fieldtype")
		if fieldtype and fieldtype not in ALLOWED_FIELD_TYPES:
			errors.append(f"[{label}] fieldtype '{fieldtype}' tidak didukung")
		if fieldtype == "Select" and not item.get("options"):
			errors.append(f"[{label}] fieldtype Select wajib punya 'options'")
		if fieldtype == "Link" and not item.get("options"):
			errors.append(f"[{label}] fieldtype Link wajib punya 'options' (DocType target)")
	return errors


def apply_custom_fields(spec, dry_run=False):
	"""Terapkan spesifikasi Custom Field.

	spec: list of dict, contoh:
		[{"dt": "Sales Order", "fieldname": "custom_incl_note",
		  "label": "Catatan INCL", "fieldtype": "Small Text", "insert_after": "customer"}]

	Return: ringkasan {created, skipped, errors, dry_run}
	"""
	summary = {"created": [], "skipped": [], "errors": [], "dry_run": bool(dry_run)}

	errors = validate_spec(spec)
	if errors:
		summary["errors"].extend(errors)
		return summary

	for item in spec:
		dt = item["dt"]
		fieldname = item["fieldname"]
		try:
			if not frappe.db.exists("DocType", dt):
				summary["errors"].append(f"DocType '{dt}' tidak ada")
				continue

			existing = get_custom_field(dt, fieldname)
			if existing:
				summary["skipped"].append(f"{dt}.{fieldname} (sudah ada)")
				continue

			if dry_run:
				summary["created"].append(f"{dt}.{fieldname} (dry-run)")
				continue

			doc = frappe.get_doc(
				{
					"doctype": "Custom Field",
					"dt": dt,
					"fieldname": fieldname,
					"label": item.get("label") or fieldname.replace("_", " ").title(),
					"fieldtype": item.get("fieldtype", "Data"),
					"insert_after": item.get("insert_after"),
					"options": item.get("options"),
					"reqd": int(bool(item.get("reqd"))),
					"in_list_view": int(bool(item.get("in_list_view"))),
					"in_standard_filter": int(bool(item.get("in_standard_filter"))),
					"default": item.get("default"),
					"description": item.get("description"),
					"hidden": int(bool(item.get("hidden"))),
					"read_only": int(bool(item.get("read_only"))),
				}
			)
			doc.insert(ignore_permissions=True)
			summary["created"].append(f"{dt}.{fieldname}")
		except Exception as exc:  # noqa: BLE001 - laporkan per-field, jangan batalkan semua
			summary["errors"].append(f"{dt}.{fieldname}: {exc}")

	if not dry_run and summary["created"]:
		frappe.db.commit()
		frappe.clear_cache(doctype="Custom Field")
	return summary


def apply_spec_file(path, dry_run=False):
	"""Terapkan spesifikasi dari berkas JSON."""
	if not os.path.exists(path):
		raise FileNotFoundError(path)
	with open(path, "r", encoding="utf-8") as handle:
		payload = json.load(handle)
	spec = payload.get("spec", payload) if isinstance(payload, dict) else payload
	return apply_custom_fields(spec, dry_run=dry_run)


@frappe.whitelist()
def audit_custom_fields():
	"""Ringkasan custom field +ORGE."""
	return {
		"custom_fields": len(list_custom_fields()),
		"by_doctype": frappe.db.sql(
			"""
			SELECT dt, COUNT(*) AS c
			FROM `tabCustom Field`
			GROUP BY dt
			ORDER BY c DESC, dt ASC
			""",
			as_dict=True,
		),
	}
