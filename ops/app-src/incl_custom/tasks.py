"""Scheduled job untuk app incl_custom.

Topik: "Scheduled jobs".

Semua task di sini:
- idempoten (aman dijalankan berkali-kali),
- tidak mengubah data bisnis,
- menulis hasil ke DocType 'INCL Job Log' (bila tersedia),
- memakai lock sederhana agar tidak tumpang-tindih.

Daftarkan di hooks.py:
    scheduler_events = {
        "daily":  ["incl_custom.tasks.daily_integrity_check"],
        "hourly": ["incl_custom.tasks.capture_slow_queries"],
    }
"""

from __future__ import annotations

import time

import frappe
from frappe.utils import add_days, now, nowdate

LOCK_TTL = 900  # detik
INTEGRITY_TITLE = "INCL daily integrity check"


def _acquire_lock(key):
	"""Kunci atomik agar task yang sama tidak jalan paralel (SET NX)."""
	cache = frappe.cache()
	lock_key = cache.make_key(f"incl:lock:{key}")
	if not cache.set(lock_key, "1", ex=LOCK_TTL, nx=True):
		return None
	return lock_key


def _release_lock(lock_key):
	if lock_key:
		frappe.cache().delete(lock_key)


def _log_job(job, status, summary, started, errors=0):
	duration = round(time.perf_counter() - started, 3)
	if frappe.db.exists("DocType", "INCL Job Log"):
		doc = frappe.get_doc(
			{
				"doctype": "INCL Job Log",
				"job": job,
				"status": status,
				"started_at": now(),
				"duration_seconds": duration,
				"error_count": errors,
				"summary": frappe.as_json(summary, indent=1) if not isinstance(summary, str) else summary,
			}
		)
		doc.insert(ignore_permissions=True)
		frappe.db.commit()
	return duration


def daily_integrity_check():
	"""Cek kesehatan data & sistem, tanpa mengubah data bisnis."""
	started = time.perf_counter()
	lock = _acquire_lock("daily_integrity_check")
	if not lock:
		return {"skipped": "sedang berjalan"}

	summary = {}
	problems = []
	try:
		from incl_custom.monitoring import slow_query

		summary["error_log_24h"] = frappe.db.count(
			"Error Log",
			{
				"creation": [">", add_days(nowdate(), -1)],
				# Jangan hitung error yang dibuat oleh check ini sendiri (memicu lingkaran).
				"method": ["!=", INTEGRITY_TITLE],
			},
		)
		summary["error_log_unseen"] = frappe.db.count("Error Log", {"seen": 0})
		if summary["error_log_24h"]:
			problems.append(f"{summary['error_log_24h']} Error Log dalam 24 jam terakhir")

		summary["stopped_scheduled_jobs"] = frappe.db.count("Scheduled Job Type", {"stopped": 1})
		if summary["stopped_scheduled_jobs"]:
			problems.append(f"{summary['stopped_scheduled_jobs']} scheduled job dalam keadaan stopped")

		summary["orphan_custom_fields"] = frappe.db.sql(
			"""
			SELECT COUNT(*) AS c FROM `tabCustom Field` cf
			LEFT JOIN `tabDocType` dt ON dt.name = cf.dt
			WHERE dt.name IS NULL
			"""
		)[0][0]
		if summary["orphan_custom_fields"]:
			problems.append(f"{summary['orphan_custom_fields']} custom field tanpa DocType")

		summary["custom_doctypes_without_table"] = [
			row[0]
			for row in frappe.db.sql(
				"""
				SELECT dt.name FROM `tabDocType` dt
				LEFT JOIN information_schema.tables t
					ON t.table_name = CONCAT('tab', dt.name)
					AND t.table_schema = DATABASE()
				WHERE dt.istable = 0 AND dt.custom = 1 AND t.table_name IS NULL
				LIMIT 20
				"""
			)
		]

		if slow_query.slow_log_available():
			slow = slow_query.fetch_slow_queries(since_minutes=1440, limit=200)
			summary["slow_queries_24h"] = len(slow)
			summary["slow_queries_note"] = "informasi saja, bukan error"
		else:
			summary["slow_queries_24h"] = None
			summary["slow_log_note"] = "mysql.slow_log tidak bisa dibaca user database site"

		status = "Warning" if problems else "Success"
		if problems:
			# Laporan ini BUKAN kegagalan sistem: jangan tulis ke Error Log, karena
			# (a) isinya ikut terhitung sebagai error oleh check ini sendiri pada run
			# berikutnya, dan (b) menutupi error asli di Error Log (Fix #32).
			# Ringkasan sudah tersimpan di "INCL Job Log" via _log_job().
			frappe.publish_realtime(
				event="incl_integrity_warning",
				message={"problems": problems, "count": len(problems)},
				after_commit=True,
			)
			print("daily_integrity_check: WARNING:", "; ".join(problems))
		duration = _log_job("daily_integrity_check", status, summary, started, errors=len(problems))
		return {"status": status, "problems": problems, "summary": summary, "duration": duration}
	except Exception:
		frappe.log_error(title="INCL daily integrity check gagal", message=frappe.get_traceback())
		raise
	finally:
		_release_lock(lock)


def cleanup_error_logs(retention_days=30):
	"""Rotasi Error Log: hapus entri berusia > retention_days hari.

	Idempoten dan hanya menyentuh log diagnostik, bukan data bisnis.
	Dijalankan harian lewat scheduler_events (hooks.py).
	"""
	started = time.perf_counter()
	lock = _acquire_lock("cleanup_error_logs")
	if not lock:
		return {"skipped": "sedang berjalan"}

	try:
		retention_days = int(retention_days)
		cutoff = add_days(nowdate(), -retention_days)
		deleted = 0
		while True:
			names = frappe.get_all(
				"Error Log",
				filters={"creation": ["<", cutoff]},
				pluck="name",
				limit=500,
			)
			if not names:
				break
			for name in names:
				frappe.delete_doc("Error Log", name, force=True, ignore_permissions=True)
				deleted += 1
			frappe.db.commit()

		summary = {"deleted": deleted, "retention_days": retention_days, "cutoff": str(cutoff)}
		duration = _log_job("cleanup_error_logs", "Success", summary, started)
		return {**summary, "duration": duration}
	except Exception:
		frappe.log_error(title="INCL cleanup_error_logs gagal", message=frappe.get_traceback())
		raise
	finally:
		_release_lock(lock)


def capture_slow_queries():
	"""Catat query lambat ke DocType 'INCL Slow Query'."""
	started = time.perf_counter()
	lock = _acquire_lock("capture_slow_queries")
	if not lock:
		return {"skipped": "sedang berjalan"}

	try:
		from incl_custom.monitoring import slow_query

		result = slow_query.record_slow_queries(since_minutes=60)
		status = "Success" if result.get("recorded") else "Skipped"
		duration = _log_job("capture_slow_queries", status, result, started)
		return {**result, "duration": duration}
	except Exception:
		frappe.log_error(title="INCL capture_slow_queries gagal", message=frappe.get_traceback())
		raise
	finally:
		_release_lock(lock)


def hourly_link_count_refresh():
	"""Placeholder refresh hitungan link (aman, idempoten)."""
	started = time.perf_counter()
	lock = _acquire_lock("hourly_link_count_refresh")
	if not lock:
		return {"skipped": "sedang berjalan"}
	try:
		from frappe.model.utils.link_count import update_link_count

		update_link_count()
		duration = _log_job("hourly_link_count_refresh", "Success", {"ok": True}, started)
		return {"status": "Success", "duration": duration}
	except Exception:
		frappe.log_error(title="INCL hourly_link_count_refresh gagal", message=frappe.get_traceback())
		raise
	finally:
		_release_lock(lock)
