"""Trigger task terjadwal lewat antrean (uji bahwa hook scheduler_events jalan).

  cd /home/frappe/frappe-bench/sites
  ../env/bin/python ../apps/incl_custom/scripts/trigger_jobs.py [task ...]
"""

import os
import sys

import frappe

sites_path = os.path.join(os.environ.get("BENCH_PATH", "/home/frappe/frappe-bench"), "sites")
frappe.init(site="frontend", sites_path=sites_path)
os.chdir(sites_path)
frappe.connect()
frappe.set_user("Administrator")

tasks = sys.argv[1:] or [
	"incl_custom.tasks.capture_slow_queries",
	"incl_custom.tasks.daily_integrity_check",
	"incl_custom.tasks.hourly_link_count_refresh",
]

for task in tasks:
	job = frappe.enqueue(task, queue="long")
	print(f"enqueued {task} -> {getattr(job, 'id', '?')}")

frappe.db.commit()
