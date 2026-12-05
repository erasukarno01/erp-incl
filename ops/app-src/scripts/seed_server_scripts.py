"""Seed Server Script untuk app incl_custom (idempotent).

Topik: "Server scripts".

Server Script hidup di database (bukan di app), jadi seeder ini dijalankan
kapan saja script-nya perlu dibuat/diperbarui.

Catatan penting soal Server Script:
- `import` TIDAK boleh dipakai (RestrictedPython) -> pakai `frappe.*` saja.
- `frappe.db.sql` tidak tersedia di safe_exec; pakai frappe.get_all /
  frappe.db.get_value / frappe.db.set_value.
- Output API ditulis lewat `frappe.flags`.
"""

import os

import frappe

MODULE = "incl_custom"

SERVER_SCRIPTS = [
	{
		"name": "incl_health_api",
		"script_type": "API",
		"api_method": "incl_custom_health",
		"allow_guest": 0,
		"script": """# INCL: health check API (read-only, tanpa mengubah data).
errors = frappe.get_all("Error Log", fields=["name", "seen", "creation"], limit_page_length=0)
unseen = [e for e in errors if not e.get("seen")]
jobs = frappe.get_all("Scheduled Job Type", fields=["name", "method", "stopped"], limit_page_length=0)
stopped = [j for j in jobs if j.get("stopped")]
custom_fields = frappe.get_all("Custom Field", fields=["name"], limit_page_length=0)

frappe.flags.message = {
	"status": "warning" if (unseen or stopped) else "ok",
	"error_log_total": len(errors),
	"error_log_unseen": len(unseen),
	"stopped_scheduled_jobs": len(stopped),
	"custom_fields": len(custom_fields),
}
""",
	},
]


def seed():
	for spec in SERVER_SCRIPTS:
		if frappe.db.exists("Server Script", spec["name"]):
			doc = frappe.get_doc("Server Script", spec["name"])
			changed = False
			for key in ("script", "script_type", "api_method", "allow_guest"):
				if doc.get(key) != spec.get(key):
					doc.set(key, spec.get(key))
					changed = True
			if changed:
				doc.save(ignore_permissions=True)
				print(f"OK   {spec['name']} diperbarui")
			else:
				print(f"SKIP {spec['name']} (sama)")
		else:
			doc = frappe.get_doc(
				{
					"doctype": "Server Script",
					"name": spec["name"],
					"module": MODULE,
					"script_type": spec["script_type"],
					"api_method": spec.get("api_method"),
					"allow_guest": spec.get("allow_guest", 0),
					"disabled": 0,
					"script": spec["script"],
				}
			)
			doc.insert(ignore_permissions=True)
			print(f"OK   {spec['name']} dibuat")

	frappe.db.commit()


def main():
	bench_path = os.environ.get("BENCH_PATH", "/home/frappe/frappe-bench")
	sites_path = os.path.join(bench_path, "sites")
	frappe.init(site="frontend", sites_path=sites_path)
	# Frappe menulis site log relatif ke CWD ("<site>/logs/.."), jadi CWD harus sites/
	os.chdir(sites_path)
	frappe.connect()
	frappe.set_user("Administrator")
	seed()
	print("DONE server scripts")
	frappe.destroy()


if __name__ == "__main__":
	main()
