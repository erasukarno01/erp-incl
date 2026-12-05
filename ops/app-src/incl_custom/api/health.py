"""Endpoint kesehatan sistem (whitelisted).

Dipakai oleh monitoring host (monitor.ps1 / slow_queries.ps1) dan bisa
dipanggil manual: /api/method/incl_custom.api.health.health
"""

from __future__ import annotations

import frappe
from frappe.utils import add_days, now, nowdate


@frappe.whitelist()
def health():
	"""Ringkasan kesehatan site (tanpa mengubah data)."""
	out = {
		"site": frappe.local.site,
		"server_time": now(),
		"frappe_version": frappe.__version__,
	}
	try:
		out["error_log_24h"] = frappe.db.count(
			"Error Log", {"creation": [">", add_days(nowdate(), -1)]}
		)
		out["error_log_unseen"] = frappe.db.count("Error Log", {"seen": 0})
	except Exception:  # noqa: BLE001
		out["error_log_24h"] = None

	try:
		from incl_custom.monitoring import slow_query

		out["slow_log_readable"] = slow_query.slow_log_available()
		if out["slow_log_readable"]:
			out["slow_queries_24h"] = len(slow_query.fetch_slow_queries(since_minutes=1440, limit=500))
	except Exception:  # noqa: BLE001
		out["slow_log_readable"] = False

	try:
		out["stopped_scheduled_jobs"] = frappe.db.count("Scheduled Job Type", {"stopped": 1})
	except Exception:  # noqa: BLE001
		out["stopped_scheduled_jobs"] = None

	out["status"] = "ok" if (out.get("error_log_unseen") in (0, None)) else "warning"
	return out
