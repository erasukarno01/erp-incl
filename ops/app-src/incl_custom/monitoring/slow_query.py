"""Pemantauan query lambat MariaDB.

Topik: "Slow SQL queries".

Sumber data:
- `mysql.slow_log` (jika log_output=TABLE) -> dibaca langsung lewat frappe.db.sql
  (butuh GRANT SELECT pada mysql.slow_log untuk user database site).
- berkas slow log (`/var/log/mysql/slow.log`) -> hanya bila berkas-nya di-mount
  ke container yang menjalankan scheduler.

Yang dikerjakan modul ini:
- Ambil query lambat dalam rentang waktu tertentu.
- Fingerprint query (normalisasi angka/placeholder) supaya query yang sama
  digabung.
- Simpan ringkasannya ke DocType 'INCL Slow Query' supaya bisa dilihat di Desk.
"""

from __future__ import annotations

import re

import frappe

NUMBER_PATTERN = re.compile(r"\b\d+(\.\d+)?\b")
WHITESPACE_PATTERN = re.compile(r"\s+")
# `fingerprint` di DocType INCL Slow Query bertipe Data -> max 140 karakter.
# Dulu dipotong 500 sehingga _validate_length melempar CharacterLengthExceededError
# dan seluruh capture_slow_queries gagal (Fix #31). Batas diambil dari meta bila
# tersedia, dengan 140 sebagai jaring pengaman.
FINGERPRINT_MAX = 140


def fingerprint(sql):
	"""Normalisasi SQL agar query yang sama teragregasi.

	Selalu <= FINGERPRINT_MAX karakter: kolom tujuannya `Data` (140).
	"""
	if not sql:
		return ""
	sql = NUMBER_PATTERN.sub("?", sql)
	sql = WHITESPACE_PATTERN.sub(" ", sql.strip())
	return sql[:FINGERPRINT_MAX]


def fingerprint_max():
	"""Batas panjang field fingerprint dari metadata (fallback 140)."""
	try:
		df = frappe.get_meta("INCL Slow Query").get_field("fingerprint")
		length = int(getattr(df, "length", 0) or 0)
		return length if length > 0 else FINGERPRINT_MAX
	except Exception:  # noqa: BLE001
		return FINGERPRINT_MAX


def slow_log_available():
	"""Cek apakah tabel mysql.slow_log bisa dibaca oleh user database site."""
	try:
		frappe.db.sql("SELECT COUNT(*) FROM mysql.slow_log", as_dict=True)
		return True
	except Exception:  # noqa: BLE001 - ketiadaan hak akses = fitur nonaktif
		return False


def fetch_slow_queries(since_minutes=60, limit=200):
	"""Ambil query lambat dari mysql.slow_log."""
	if not slow_log_available():
		return []

	return frappe.db.sql(
		"""
		SELECT
			start_time,
			query_time,
			rows_examined,
			rows_sent,
			db,
			LEFT(sql_text, 2000) AS sql_text
		FROM mysql.slow_log
		WHERE start_time >= (NOW() - INTERVAL %s MINUTE)
		ORDER BY start_time DESC
		LIMIT %s
		""",
		(since_minutes, limit),
		as_dict=True,
	)


def _duration_seconds(value):
	"""query_time dari mysql.slow_log bisa timedelta atau angka (detik)."""
	if value is None:
		return 0.0
	if hasattr(value, "total_seconds"):
		return float(value.total_seconds())
	return float(value)


def summarize(rows):
	"""Kelompokkan query lambat berdasarkan fingerprint."""
	groups = {}
	for row in rows:
		key = fingerprint(row.get("sql_text"))
		group = groups.setdefault(
			key,
			{
				"fingerprint": key,
				"occurrences": 0,
				"max_duration_seconds": 0.0,
				"total_duration_seconds": 0.0,
				"max_rows_examined": 0,
				"sample_sql": row.get("sql_text"),
				"first_seen": row.get("start_time"),
				"last_seen": row.get("start_time"),
			},
		)
		duration = _duration_seconds(row.get("query_time"))
		group["occurrences"] += 1
		group["total_duration_seconds"] += duration
		group["max_duration_seconds"] = max(group["max_duration_seconds"], duration)
		group["max_rows_examined"] = max(group["max_rows_examined"], int(row.get("rows_examined") or 0))
		if row.get("start_time") and row.get("start_time") < group["first_seen"]:
			group["first_seen"] = row["start_time"]
		if row.get("start_time") and row.get("start_time") > group["last_seen"]:
			group["last_seen"] = row["start_time"]

	summaries = list(groups.values())
	for group in summaries:
		group["total_duration_seconds"] = round(group["total_duration_seconds"], 3)
		group["max_duration_seconds"] = round(group["max_duration_seconds"], 3)
	summaries.sort(key=lambda g: g["total_duration_seconds"], reverse=True)
	return summaries


def explain(sql):
	"""Jalankan EXPLAIN untuk satu query (read-only)."""
	try:
		return frappe.db.sql(f"EXPLAIN {sql}", as_dict=True)
	except Exception as exc:  # noqa: BLE001
		return [{"error": str(exc)}]


def record_slow_queries(since_minutes=60):
	"""Simpan ringkasan query lambat ke DocType 'INCL Slow Query'."""
	if not frappe.db.exists("DocType", "INCL Slow Query"):
		return {"recorded": 0, "reason": "DocType 'INCL Slow Query' belum ada"}

	rows = fetch_slow_queries(since_minutes=since_minutes)
	if not rows:
		return {"recorded": 0, "reason": "tidak ada query lambat"}

	summaries = summarize(rows)
	recorded = 0
	max_len = fingerprint_max()
	for group in summaries:
		# Jaring pengaman: apa pun yang masuk ke kolom `Data` wajib <= batasnya.
		group["fingerprint"] = (group["fingerprint"] or "")[:max_len]
		existing = frappe.db.exists(
			"INCL Slow Query", {"fingerprint": group["fingerprint"]}
		)
		if existing:
			doc = frappe.get_doc("INCL Slow Query", existing)
			doc.occurrences = group["occurrences"]
			doc.max_duration_seconds = group["max_duration_seconds"]
			doc.total_duration_seconds = group["total_duration_seconds"]
			doc.max_rows_examined = group["max_rows_examined"]
			doc.last_seen = group["last_seen"]
		else:
			doc = frappe.get_doc(
				{
					"doctype": "INCL Slow Query",
					"fingerprint": group["fingerprint"],
					"sample_sql": group["sample_sql"],
					"occurrences": group["occurrences"],
					"max_duration_seconds": group["max_duration_seconds"],
					"total_duration_seconds": group["total_duration_seconds"],
					"max_rows_examined": group["max_rows_examined"],
					"first_seen": group["first_seen"],
					"last_seen": group["last_seen"],
				}
			)
		doc.insert(ignore_permissions=True) if not existing else doc.save(ignore_permissions=True)
		recorded += 1

	frappe.db.commit()
	return {"recorded": recorded, "groups": len(summaries)}
