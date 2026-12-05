import os

import frappe

sites_path = os.path.join(os.environ.get("BENCH_PATH", "/home/frappe/frappe-bench"), "sites")
frappe.init(site="frontend", sites_path=sites_path)
os.chdir(sites_path)
frappe.connect()
frappe.set_user("Administrator")

from incl_custom.monitoring import slow_query

print("AVAILABLE:", slow_query.slow_log_available())
frappe.db.sql("SELECT SLEEP(2) AS slow_marker")
rows = slow_query.fetch_slow_queries(since_minutes=30, limit=50)
print("ROWS:", len(rows))
for row in rows:
	print("  -", repr(row.get("sql_text"))[:90], "| qtime:", row.get("query_time"))
