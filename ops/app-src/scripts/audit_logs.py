"""Jalankan audit log error dan cetak ringkasannya (dapat dibaca manusia).

  cd /home/frappe/frappe-bench/sites
  ../env/bin/python ../apps/incl_custom/scripts/audit_logs.py
"""

import os
import sys

import frappe

sites_path = os.path.join(os.environ.get("BENCH_PATH", "/home/frappe/frappe-bench"), "sites")
frappe.init(site="frontend", sites_path=sites_path)
os.chdir(sites_path)
frappe.connect()
frappe.set_user("Administrator")

from incl_custom.tools import audit_logs

hours = int(sys.argv[1]) if len(sys.argv) > 1 else 24
report = audit_logs.run(since_hours=hours)

summary = report["summary"]
print("=" * 70)
print(f"AUDIT LOG ERROR - {report['site']} - {report['generated_at']} (window {hours} jam)")
print("=" * 70)
print(f"  Error Log (doctype)  : {summary['error_log_last_24h']} entri 24 jam, {summary['error_log_unseen']} belum dilihat")
print(f"  Log file - NYATA     : {summary['log_errors_real']}")
print(f"  Log file - TRANSIEN  : {summary['log_errors_transient']} (restart DB / koneksi putus)")
print(f"  Log file - BEBAN     : {summary.get('log_load_queue', 0)} (antrean job penuh, mis. saat migrate)")
print(f"  Log file - NOISE     : {summary['log_noise_ignored']} (diabaikan: 'Skipped queueing' dll)")
print(f"  Slow query 24 jam    : {summary['slow_queries_24h']}")
print(f"  Scheduled job stop   : {summary['stopped_jobs']}")
print(f"  VERDICT              : {report['verdict']}")

for entry in report["log_files"]:
	print("-" * 70)
	print(f"{entry['path']}: nyata={entry['real']} transien={entry['transient']} noise={entry['noise']}")
	for line in entry["real_samples"]:
		print(f"   [NYATA] {line}")
	for line in entry["transient_samples"]:
		print(f"   [transien] {line}")
	for line in entry.get("load_samples", []):
		print(f"   [beban] {line}")

if report["slow_queries"].get("items"):
	print("-" * 70)
	print("SLOW QUERY:")
	for item in report["slow_queries"]["items"]:
		print(f"   {item['occurrences']}x {item['max_duration_seconds']}s | {item['fingerprint'][:100]}")

if report["error_log"]["rows"]:
	print("-" * 70)
	print("ERROR LOG:")
	for row in report["error_log"]["rows"]:
		print(f"   {row['creation']} {row['method']}: {str(row['error'])[:120]}")

if report["jobs"]["recent_jobs"]:
	print("-" * 70)
	print("INCL JOB LOG (10 terakhir):")
	for row in report["jobs"]["recent_jobs"]:
		print(
			f"   {row['started_at']} {row['job']}: {row['status']} "
			f"({row['duration_seconds']}s, error={row['error_count']})"
		)
