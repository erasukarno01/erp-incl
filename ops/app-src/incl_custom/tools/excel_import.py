"""Impor Excel/CSV dengan pandas.

Topik: "Excel data import".

Aturan:
- Selalu baca sebagai string (`dtype=str`) supaya kode dengan nol di depan tidak berubah.
- Validasi dulu (dry-run) sebelum menulis apa pun.
- Satu query untuk cek duplikat, bukan query per baris.
- Commit per batch, bukan per baris.
- Semua dokumen yang dibuat dicatat (nama) supaya bisa di-rollback.
- Tidak ada submit/cancel/delete otomatis tanpa instruksi eksplisit.
"""

from __future__ import annotations

import os
import time

import frappe

from incl_custom.utils import pandas_utils

DEFAULT_BATCH_SIZE = 200


def _read_sheet(file_path, sheet_name=0):
	"""Baca Excel/CSV menjadi DataFrame (semua kolom string)."""
	import pandas as pd

	extension = os.path.splitext(file_path)[1].lower()
	if extension in (".xlsx", ".xlsm", ".xls"):
		frame = pd.read_excel(file_path, sheet_name=sheet_name, dtype=str)
	elif extension == ".csv":
		frame = pd.read_csv(file_path, dtype=str, keep_default_na=False)
	else:
		raise ValueError(f"Format file tidak didukung: {extension}")

	frame = frame.fillna("")
	frame.columns = [str(col).strip().lower().replace(" ", "_") for col in frame.columns]
	return frame


def _resolve_mapping(frame, doctype, field_map=None):
	"""Petakan kolom Excel -> field DocType (yang ada di meta)."""
	meta = frappe.get_meta(doctype)
	valid = {df.fieldname for df in meta.fields}
	mapping = {}

	if field_map:
		for source, target in field_map.items():
			if source not in frame.columns:
				raise ValueError(f"Kolom Excel '{source}' tidak ada di file")
			if target not in valid:
				raise ValueError(f"Field '{target}' tidak ada di DocType '{doctype}'")
			mapping[source] = target
		return mapping

	for column in frame.columns:
		if column in valid:
			mapping[column] = column
	return mapping


def preview(file_path, doctype, field_map=None, sheet_name=0, limit=20):
	"""Pratinjau file + hasil pemetaan kolom (tidak menulis apa pun)."""
	frame = _read_sheet(file_path, sheet_name=sheet_name)
	mapping = _resolve_mapping(frame, doctype, field_map)
	meta = frappe.get_meta(doctype)
	required = [df.fieldname for df in meta.fields if df.reqd and df.fieldtype not in ("Table",)]

	headers = list(frame.columns)
	mapped = {src: dst for src, dst in mapping.items()}
	missing_required = [f for f in required if f not in mapping.values()]

	return {
		"file": file_path,
		"doctype": doctype,
		"rows": len(frame),
		"columns": headers,
		"mapped": mapped,
		"unmapped_columns": [c for c in headers if c not in mapping],
		"missing_required_fields": missing_required,
		"sample": frame.head(limit).to_dict(orient="records"),
	}


def _existing_keys(doctype, key_field, keys):
	"""Ambil key yang sudah ada dengan SATU query."""
	found = set()
	keys = [k for k in keys if k]
	if not keys:
		return found
	for batch in pandas_utils.chunked(sorted(set(keys)), 1000):
		values = frappe.get_all(doctype, filters={key_field: ["in", batch]}, pluck=key_field)
		found.update(values)
	return found


def import_excel(
	file_path,
	doctype,
	field_map=None,
	dry_run=True,
	submit=False,
	key_field=None,
	required_fields=None,
	batch_size=DEFAULT_BATCH_SIZE,
	sheet_name=0,
):
	"""Impor file Excel ke DocType.

	dry_run=True (default) -> hanya validasi, tidak menulis.
	key_field             -> kolom yang dipakai sebagai kunci anti-duplikat.
	submit                -> submit dokumen (hanya jika diminta eksplisit).
	return               -> dict ringkasan + daftar error per baris.
	"""
	started = time.perf_counter()
	result = {
		"file": os.path.basename(file_path),
		"doctype": doctype,
		"dry_run": bool(dry_run),
		"total_rows": 0,
		"inserted": 0,
		"skipped_duplicates": 0,
		"failed": 0,
		"errors": [],
		"created": [],
	}

	frame = _read_sheet(file_path, sheet_name=sheet_name)
	mapping = _resolve_mapping(frame, doctype, field_map)
	result["total_rows"] = len(frame)

	if not mapping:
		result["errors"].append("Tidak ada kolom yang cocok dengan field DocType")
		return result

	meta = frappe.get_meta(doctype)
	required = list(required_fields or [df.fieldname for df in meta.fields if df.reqd and df.fieldtype != "Table"])
	missing_required = [f for f in required if f not in mapping.values()]
	if missing_required:
		result["errors"].append(f"Field wajib belum dipetakan: {', '.join(missing_required)}")
		return result

	records = frame[list(mapping.keys())].rename(columns=mapping).to_dict(orient="records")

	if key_field:
		keys = [str(r.get(key_field) or "").strip() for r in records]
		existing = _existing_keys(doctype, key_field, keys)
		to_create = []
		for record, key in zip(records, keys):
			if not key:
				result["failed"] += 1
				result["errors"].append(f"Kunci '{key_field}' kosong")
				continue
			if key in existing:
				result["skipped_duplicates"] += 1
				continue
			to_create.append(record)
	else:
		to_create = records

	if dry_run:
		result["duration_seconds"] = round(time.perf_counter() - started, 3)
		result["would_insert"] = len(to_create)
		return result

	for batch in pandas_utils.chunked(to_create, batch_size):
		for record in batch:
			try:
				doc = frappe.new_doc(doctype)
				doc.update({k: v for k, v in record.items() if v not in ("", None)})
				doc.insert(ignore_permissions=True)
				if submit:
					doc.submit()
				result["created"].append(doc.name)
				result["inserted"] += 1
			except Exception as exc:  # noqa: BLE001 - laporkan per-baris, jangan batalkan batch
				result["failed"] += 1
				result["errors"].append(f"{record.get(key_field) or '?'}: {exc}")
		frappe.db.commit()

	frappe.clear_cache(doctype=doctype)
	result["duration_seconds"] = round(time.perf_counter() - started, 3)
	return result


def log_import(result, user=None):
	"""Catat hasil impor ke DocType 'INCL Import Log' (bila tersedia)."""
	if not frappe.db.exists("DocType", "INCL Import Log"):
		return None

	status = "Draft"
	if result.get("failed"):
		status = "Partial" if result.get("inserted") else "Failed"
	elif result.get("inserted"):
		status = "Success"

	doc = frappe.get_doc(
		{
			"doctype": "INCL Import Log",
			"reference_doctype": result.get("doctype"),
			"file_name": result.get("file"),
			"total_rows": result.get("total_rows"),
			"inserted_rows": result.get("inserted"),
			"failed_rows": result.get("failed"),
			"skipped_rows": result.get("skipped_duplicates"),
			"status": status,
			"dry_run": int(bool(result.get("dry_run"))),
			"duration_seconds": result.get("duration_seconds"),
			"error_summary": "\n".join(result.get("errors", [])[:50]),
			"user": user or frappe.session.user,
		}
	)
	doc.insert(ignore_permissions=True)
	frappe.db.commit()
	return doc.name
