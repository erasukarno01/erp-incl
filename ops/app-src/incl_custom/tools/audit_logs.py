"""Audit log error menyeluruh (Frappe + scheduler + slow query).

Topik: reading log error yang praktis, bukan "lihat-lihat".

Fokus: mana yang **kronis** vs **transien**. Aturan pengelompokan:
- `unhandledrejection`/traceback di `frappe.log` = error aplikasi.
- `Skipped queueing` = noise bawaan Frappe (job masih di antrean) -> dihitung
  terpisah, bukan dianggap error.
- `Can't connect to server on 'db'` = biasanya container DB sedang restart ->
  transien, tapi wajib dilaporkan kalau muncul.
- Error Log (doctype) = error yang tertangkap Frappe.

Jalankan:
  bench --site frontend execute incl_custom.tools.audit_logs.run
"""

from __future__ import annotations

import os
import re
from collections import Counter
from datetime import datetime, timedelta

import frappe

SITE_LOGS = "/home/frappe/frappe-bench/sites/frontend/logs"
BENCH_LOGS = "/home/frappe/frappe-bench/logs"

NOISE_PATTERNS = [
	"Skipped queueing",
	"Unable to load translations",
	"No module named",
	# cssutils = parser CSS Python; modern CSS (var(--x)) tidak bisa di-parse ->
	# warning, bukan error aplikasi (mis. saat render preview/screenshot).
	"cssutils",
	# Penanda Frappe saat sebuah exception dicatat ke DocType "Error Log".
	# Entri aslinya sudah dihitung di audit "Error Log (doctype)", jadi di sini
	# hanya mengulang informasi yang sama.
	"New Exception collected in error log",
]

TRANSIENT_PATTERNS = [
	"Can't connect to server",
	"gone away",
	"server has gone away",
	"Connection refused",
	"Lock wait timeout",
]

# Beban operasi, bukan bug aplikasi: antrean job penuh (mis. setelah `bench migrate`
# + rebuild search index). Hilang sendiri saat worker menguras antrean.
LOAD_PATTERNS = [
	"QueueOverloaded",
	"Too many queued background jobs",
]

ERROR_PATTERN = re.compile(r"ERROR|CRITICAL")
STAMP_PATTERN = re.compile(r"^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})")


def _read(path):
	try:
		with open(path, "r", encoding="utf-8", errors="replace") as handle:
			return handle.readlines()
	except OSError:
		return []


def _classify(text):
	"""Nilai satu entri log: noise / transient / load / real."""
	if any(pattern in text for pattern in NOISE_PATTERNS):
		return "noise"
	if any(pattern in text for pattern in TRANSIENT_PATTERNS):
		return "transient"
	if any(pattern in text for pattern in LOAD_PATTERNS):
		return "load"
	return "real"


def _entries(lines):
	"""Kelompokkan baris log menjadi entri: satu entri = 1 baris bertimestamp
	beserta baris-baris lanjutan (traceback) sampai baris bertimestamp berikutnya.

	WAJIB: tanpa pengelompokan ini, tiap baris "Traceback ..." dihitung sebagai
	error terpisah dan entri transien (restart DB) jadi terhitung "nyata".
	"""
	current = None
	for line in lines:
		match = STAMP_PATTERN.match(line)
		if match:
			if current:
				yield current
			current = [line]
		elif current:
			current.append(line)
	if current:
		yield current


def _entry_stamp(entry):
	match = STAMP_PATTERN.match(entry[0])
	if not match:
		return None
	try:
		return datetime.strptime(match.group(1), "%Y-%m-%d %H:%M:%S")
	except ValueError:
		return None


def scan_log_file(path, since_hours=24):
	"""Pisahkan error file log jadi: nyata / transien / noise (per entri, bukan per baris)."""
	cutoff = datetime.now() - timedelta(hours=since_hours)
	counts = Counter()
	real = []
	transient = []
	load = []

	for entry in _entries(_read(path)):
		header = entry[0]
		if not ERROR_PATTERN.search(header):
			continue
		stamp = _entry_stamp(entry)
		if stamp and stamp < cutoff:
			continue

		text = " ".join(entry)
		kind = _classify(text)
		counts[kind] += 1
		summary = header.strip()[:200]
		if kind == "real":
			real.append(summary)
		elif kind == "transient":
			transient.append(summary)
		elif kind == "load":
			load.append(summary)

	return {
		"path": path,
		"real": counts.get("real", 0),
		"transient": counts.get("transient", 0),
		"load": counts.get("load", 0),
		"noise": counts.get("noise", 0),
		"real_samples": real[-5:],
		"transient_samples": transient[-3:],
		"load_samples": load[-2:],
	}


def scan_logs(since_hours=24):
	"""Scan semua log berkas yang relevan."""
	results = []
	for folder in (SITE_LOGS, BENCH_LOGS):
		if not os.path.isdir(folder):
			continue
		for name in sorted(os.listdir(folder)):
			if not name.endswith(".log"):
				continue
			path = os.path.join(folder, name)
			if os.path.getsize(path) == 0:
				continue
			entry = scan_log_file(path, since_hours=since_hours)
			if entry["real"] or entry["transient"]:
				results.append(entry)
	return results


def error_log_report(since_hours=24):
	"""Ringkasan DocType 'Error Log'."""
	since = frappe.utils.add_days(frappe.utils.nowdate(), -1)
	rows = frappe.get_all(
		"Error Log",
		filters={"creation": [">", since]},
		fields=["name", "method", "error", "creation", "seen"],
		order_by="creation desc",
		limit=50,
	)
	by_method = Counter(row.get("method") for row in rows)
	return {
		"total": frappe.db.count("Error Log"),
		"unseen": frappe.db.count("Error Log", {"seen": 0}),
		"last_24h": len(rows),
		"by_method": dict(by_method),
		"rows": rows[:10],
	}


def slow_query_report(since_minutes=1440):
	"""Query lambat 24 jam terakhir (kalau mysql.slow_log bisa dibaca)."""
	from incl_custom.monitoring import slow_query

	if not slow_query.slow_log_available():
		return {"readable": False, "rows": 0, "items": []}
	rows = slow_query.fetch_slow_queries(since_minutes=since_minutes, limit=200)
	return {
		"readable": True,
		"rows": len(rows),
		"items": slow_query.summarize(rows)[:5],
	}


def job_report():
	"""Kondisi scheduled job INCL + job Frappe yang berhenti."""
	rows = frappe.get_all(
		"INCL Job Log",
		fields=["job", "status", "started_at", "duration_seconds", "error_count"],
		order_by="creation desc",
		limit=10,
	)
	stopped = frappe.get_all(
		"Scheduled Job Type", filters={"stopped": 1}, fields=["name", "method"]
	)
	return {"recent_jobs": rows, "stopped_jobs": stopped}


def run(since_hours=24):
	"""Audit lengkap. Return dict ringkas + temuan per kategori."""
	report = {
		"generated_at": frappe.utils.now(),
		"site": frappe.local.site,
		"error_log": error_log_report(),
		"log_files": scan_logs(since_hours=since_hours),
		"slow_queries": slow_query_report(),
		"jobs": job_report(),
	}

	real_total = sum(entry["real"] for entry in report["log_files"])
	transient_total = sum(entry["transient"] for entry in report["log_files"])
	load_total = sum(entry.get("load", 0) for entry in report["log_files"])
	noise_total = sum(entry["noise"] for entry in report["log_files"])

	report["summary"] = {
		"error_log_unseen": report["error_log"]["unseen"],
		"error_log_last_24h": report["error_log"]["last_24h"],
		"log_errors_real": real_total,
		"log_errors_transient": transient_total,
		"log_load_queue": load_total,
		"log_noise_ignored": noise_total,
		"slow_queries_24h": report["slow_queries"]["rows"],
		"stopped_jobs": len(report["jobs"]["stopped_jobs"]),
	}
	report["verdict"] = (
		"bersih"
		if not report["error_log"]["unseen"] and not real_total
		else "perlu tindakan"
	)
	return report
