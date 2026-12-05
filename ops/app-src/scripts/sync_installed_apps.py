"""Sinkronkan daftar "Installed Apps" (DocType Single "Installed Applications").

Kenapa perlu script ini:
- `bench install-app` menambah app ke `site_config.installed_apps` + `sites/apps.txt`,
  TETAPI child table "Installed Applications" (yang DIRENDER di halaman Installed Apps)
  tidak selalu ikut terisi/terurut.
- Halaman Installed Apps menampilkan tabel itu **berurutan hooks resolution order**;
  tombol "Update Hooks Resolution Order" memanggil `update_versions()`.

Script ini memanggil `update_versions()` (API resmi Frappe) supaya:
1. baris app ikut terisi (app_name, app_version, git_branch),
2. urutan hooks resolution order diperbarui,
3. daftar yang tampil di UI = daftar app yang benar-benar ter-install.

Jalankan setiap kali ada app baru:
  cd /home/frappe/frappe-bench/sites
  ../env/bin/python ../apps/incl_custom/scripts/sync_installed_apps.py
"""

import os
import subprocess

import frappe

sites_path = "/home/frappe/frappe-bench/sites"
frappe.init(site="frontend", sites_path=sites_path)
os.chdir(sites_path)
frappe.connect()
frappe.set_user("Administrator")


def app_version(app):
	try:
		import importlib

		mod = importlib.import_module(app)
		return getattr(mod, "__version__", "") or ""
	except Exception:
		return ""


def app_branch(app):
	try:
		return subprocess.check_output(
			["git", "-C", f"/home/frappe/frappe-bench/apps/{app}", "rev-parse", "--abbrev-ref", "HEAD"],
			text=True,
		).strip()
	except Exception:
		return ""


def main():
	installed = frappe.get_installed_apps()
	before = {r.get("app_name") for r in (frappe.get_single("Installed Applications").get("installed_applications") or [])}
	missing = [a for a in installed if a not in before]
	print(f"app ter-install : {len(installed)}")
	print(f"ada di tabel    : {len(before)}")
	print(f"hilang di tabel : {missing or '(tidak ada)'}")

	print("\nmemanggil update_versions() (isi tabel + urutan hooks resolution order)...")
	doc = frappe.get_single("Installed Applications")
	doc.update_versions()
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	print("\n=== daftar Installed Apps (yang dilihat user) ===")
	for row in frappe.get_single("Installed Applications").get("installed_applications") or []:
		print(f"   {row.get('app_name'):18} {str(row.get('app_version')):10} {row.get('git_branch')}")

	print("\nsanity check:")
	for app in installed:
		version = app_version(app)
		branch = app_branch(app)
		print(f"   {app:18} versi={version or '?':10} branch={branch or '?'}")


if __name__ == "__main__":
	main()
