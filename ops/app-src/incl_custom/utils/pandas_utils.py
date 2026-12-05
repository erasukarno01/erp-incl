"""Utilitas pandas untuk mengganti loop per-baris.

Topik: "Replace loops with pandas".

Aturan main:
- Ambil data SEKALI dengan satu query, bukan query di dalam loop.
- Operasi himpunan (merge, groupby, filter) dikerjakan di pandas.
- Validasi per-dokumen yang butuh hook/ORM Frappe tetap memakai ORM.
- Tulis balik per batch, bukan per baris; satu commit per batch.
"""

from __future__ import annotations

import frappe

DEFAULT_CHUNK = 500


def to_frame(rows, columns=None):
	"""Ubah list of dicts menjadi DataFrame (kosong tapi tetap punya kolom).

	Baris dari frappe adalah `frappe._dict`; puppykan ke dict biasa supaya
	pandas tidak tersesat oleh __getattr__ numpy (error '__array_struct__').
	"""
	import pandas as pd

	if not rows:
		return pd.DataFrame(columns=list(columns or []))
	plain = [dict(row) for row in rows]
	return pd.DataFrame(plain, columns=columns)


def fetch(doctype, filters=None, fields=None, order_by=None, limit=None):
	"""Ambil banyak baris dengan SATU query.

	Mengembalikan list of dicts (bukan DataFrame) supaya pemanggil bebas
	memilih repr-nya.
	"""
	fields = list(fields or ["name"])
	query = frappe.db.get_all(
		doctype,
		filters=filters or {},
		fields=fields,
		order_by=order_by,
		limit_page_length=0 if limit is None else int(limit),
	)
	return query


def fetch_frame(doctype, filters=None, fields=None, order_by=None, limit=None):
	"""Versi DataFrame dari fetch()."""
	fields = list(fields or ["name"])
	rows = fetch(doctype, filters=filters, fields=fields, order_by=order_by, limit=limit)
	return to_frame(rows, columns=fields)


def chunked(iterable, size=DEFAULT_CHUNK):
	"""Pemecah iterable menjadi potongan berukuran `size`."""
	if size < 1:
		raise ValueError("size harus >= 1")
	batch = []
	for item in iterable:
		batch.append(item)
		if len(batch) >= size:
			yield batch
			batch = []
	if batch:
		yield batch


def _affected_rows(result):
	"""frappe.db.sql untuk UPDATE biasanya kosong; jumlah baris dari cursor.rowcount."""
	if result:
		first = result[0]
		if isinstance(first, (list, tuple)) and first and isinstance(first[0], int):
			return int(first[0])
		return len(result)
	cursor = getattr(frappe.db, "_cursor", None)
	rowcount = getattr(cursor, "rowcount", None) if cursor else None
	return int(rowcount) if isinstance(rowcount, int) and rowcount > 0 else 0


def bulk_set_value(doctype, names, values_by_name, update_modified=True):
	"""Update banyak baris dengan SATU query per field (bukan satu query per baris).

	values_by_name: dict {name: {field: value}}
	Mengembalikan jumlah baris yang terpengaruh.
	"""
	names = list(names)
	if not names or not values_by_name:
		return 0

	fields = []
	for name in names:
		for field in values_by_name.get(name, {}):
			if field not in fields:
				fields.append(field)
	if not fields:
		return 0

	table = f"`tab{doctype}`"
	affected = 0
	for field in fields:
		cases = []
		params = []
		for name in names:
			row = values_by_name.get(name) or {}
			if field not in row:
				continue
			cases.append("WHEN %s THEN %s")
			params.extend([name, row[field]])
		if not cases:
			continue
		placeholders = ", ".join(["%s"] * len(names))
		sql = (
			f"UPDATE {table} SET {field} = CASE name {' '.join(cases)} ELSE {field} END "
			f"WHERE name IN ({placeholders})"
		)
		affected += _affected_rows(frappe.db.sql(sql, tuple(params + names)))

	if update_modified and affected:
		frappe.db.sql(
			f"UPDATE {table} SET modified = NOW(), modified_by = %s WHERE name IN ({', '.join(['%s'] * len(names))})",
			tuple([frappe.session.user] + names),
		)
	return affected


def bulk_insert(doctype, fields, rows, ignore_duplicates=False, chunk_size=1000):
	"""Insert banyak baris sekaligus (tanpa hook/validasi ORM).

	rows: list of tuple/list, urutan sama dengan `fields`.
	"""
	if not rows:
		return 0
	total = 0
	for batch in chunked(rows, chunk_size):
		frappe.db.bulk_insert(
			doctype, list(fields), batch, ignore_duplicates=ignore_duplicates
		)
		total += len(batch)
	return total


def benchmark_fetch(doctype, filters=None, fields=None, value_field=None):
	"""Bandingkan anti-pola "query di dalam loop" vs "satu query + pandas".

	- loop   : N kali frappe.db.get_value (satu query per baris)
	- pandas : satu frappe.db.get_all, lalu operasi himpunan di DataFrame

	Digunakan sebagai bukti angka (angka nyata untuk changelog), bukan untuk produksi.
	"""
	import time

	loop_seconds = pandas_seconds = None
	rows = 0

	if value_field:
		names = [r["name"] for r in fetch(doctype, filters=filters, fields=["name"])]
		rows = len(names)
		start = time.perf_counter()
		loop_values = [frappe.db.get_value(doctype, n, value_field) for n in names]
		loop_seconds = round(time.perf_counter() - start, 4)

		start = time.perf_counter()
		frame = fetch_frame(doctype, filters=filters, fields=["name", value_field])
		pandas_values = frame[value_field].tolist()
		pandas_seconds = round(time.perf_counter() - start, 4)
	else:
		start = time.perf_counter()
		rows = len(fetch(doctype, filters=filters, fields=fields))
		loop_seconds = round(time.perf_counter() - start, 4)
		pandas_seconds = loop_seconds

	return {
		"rows": rows,
		"loop_seconds": loop_seconds,
		"pandas_seconds": pandas_seconds,
		"speedup": round(loop_seconds / pandas_seconds, 2) if pandas_seconds else None,
	}
