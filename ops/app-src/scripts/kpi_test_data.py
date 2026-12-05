"""Data uji sementara untuk membuktikan dashboard KPI benar-benar menampilkan angka.

Dibuat lalu DIHAPUS kembali (sudah termasuk data uji INCL, bukan data bisnis).
  python ../apps/incl_custom/scripts/kpi_test_data.py create|cleanup|status
"""

import os
import sys

import frappe

MARKER = "INCL-KPI-TEST"


def init():
	sites_path = "/home/frappe/frappe-bench/sites"
	frappe.init(site="frontend", sites_path=sites_path)
	os.chdir(sites_path)
	frappe.connect()
	frappe.set_user("Administrator")


def get_company():
	companies = frappe.get_all("Company", fields=["name", "default_currency", "abbr"])
	if not companies:
		raise SystemExit("Tidak ada Company")
	return companies[0]


def get_warehouse(company):
	warehouses = frappe.get_all(
		"Warehouse", filters={"company": company, "is_group": 0, "disabled": 0}, pluck="name"
	)
	return warehouses[0] if warehouses else f"{MARKER}-WH"


def _insert_bin(item_code, warehouse, company, qty, rate):
	frappe.db.sql(
		"""INSERT INTO `tabBin`
		   (name, item_code, warehouse, company, actual_qty, valuation_rate,
		    stock_value, stock_uom, creation, modified, owner, modified_by)
		   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, NOW(), NOW(), %s, %s)""",
		(
			frappe.generate_hash(length=10),
			item_code,
			warehouse,
			company,
			qty,
			rate,
			qty * rate,
			"Nos",
			"Administrator",
			"Administrator",
		),
	)


def _insert_sle(item_code, warehouse, company, qty, days_ago, rate):
	"""Stock Ledger Entry uji (agar ada 'terakhir bergerak' untuk chart umur stok)."""
	posting = frappe.utils.add_days(frappe.utils.nowdate(), -days_ago)
	frappe.db.sql(
		"""INSERT INTO `tabStock Ledger Entry`
		   (name, item_code, warehouse, company, posting_date, posting_time,
		    posting_datetime, actual_qty, qty_after_transaction, valuation_rate,
		    stock_value, stock_value_difference, is_cancelled, voucher_type,
		    voucher_no, creation, modified, owner, modified_by)
		   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 0, %s, %s,
		           NOW(), NOW(), %s, %s)""",
		(
			frappe.generate_hash(length=10),
			item_code,
			warehouse,
			company,
			posting,
			"10:00:00",
			f"{posting} 10:00:00",
			qty,
			qty,
			rate,
			qty * rate,
			0,
			"Material Receipt",
			f"TEST-SLE-{item_code}",
			"Administrator",
			"Administrator",
		),
	)


def create():
	company = get_company()
	warehouse = get_warehouse(company)
	print(f"company={company['name']} warehouse={warehouse}")

	item_code = f"{MARKER}-ITEM"
	if not frappe.db.exists("Item", item_code):
		item = frappe.get_doc(
			{
				"doctype": "Item",
				"item_code": item_code,
				"item_name": "INCL KPI Test Item",
				"item_group": frappe.db.get_value("Item Group", {"is_group": 0}, "name"),
				"stock_uom": "Nos",
				"is_stock_item": 1,
				"is_sales_item": 0,
				"is_purchase_item": 0,
				"description": "Data uji dashboard KPI - akan dihapus",
			}
		)
		item.insert(ignore_permissions=True)
		print(f"  dibuat Item {item_code}")

	# Bin: 125 unit, nilai 1.250.000
	# Disisipkan langsung ke tabel: site ini belum punya Warehouse sama sekali,
	# jadi membuat Warehouse bisnis (butuh chart of accounts) di luarcakupan uji.
	if not frappe.db.exists("Bin", {"item_code": item_code, "warehouse": warehouse}):
		_insert_bin(item_code, warehouse, company["name"], 125, 10000)
		print(f"  dibuat Bin {item_code} @ {warehouse}: 125 unit, nilai 1.250.000")

	# Item kedua: bergerak 10 hari lalu (bucket 0-30 hari) -> BUKAN stok mati
	live_item = f"{MARKER}-ITEM-LIVE"
	if not frappe.db.exists("Item", live_item):
		frappe.get_doc(
			{
				"doctype": "Item",
				"item_code": live_item,
				"item_name": "INCL KPI Test Item (aktif)",
				"item_group": frappe.db.get_value("Item Group", {"is_group": 0}, "name"),
				"stock_uom": "Nos",
				"is_stock_item": 1,
				"is_sales_item": 0,
				"is_purchase_item": 0,
				"description": "Data uji dashboard KPI - akan dihapus",
			}
		).insert(ignore_permissions=True)
		print(f"  dibuat Item {live_item}")

	if not frappe.db.exists("Bin", {"item_code": live_item, "warehouse": warehouse}):
		_insert_bin(live_item, warehouse, company["name"], 50, 2000)
		print(f"  dibuat Bin {live_item}: 50 unit, nilai 100.000")

	# Stock Ledger Entry uji -> memberi "terakhir bergerak" untuk chart umur stok:
	#   item lama  : 120 hari lalu  -> bucket "3. 91-180 hari"  (>90 = stok mati)
	#   item aktif : 10 hari lalu   -> bucket "1. 0-30 hari"     (bukan stok mati)
	if not frappe.db.sql(
		"SELECT name FROM `tabStock Ledger Entry` WHERE voucher_no LIKE %s",
		(f"TEST-SLE-{item_code}%",),
	):
		_insert_sle(item_code, warehouse, company["name"], 125, 120, 10000)
		print("  dibuat SLE uji (120 hari lalu) -> diharapkan masuk 'stok mati'")
	if not frappe.db.sql(
		"SELECT name FROM `tabStock Ledger Entry` WHERE voucher_no LIKE %s",
		(f"TEST-SLE-{live_item}%",),
	):
		_insert_sle(live_item, warehouse, company["name"], 50, 10, 2000)
		print("  dibuat SLE uji (10 hari lalu) -> diharapkan bucket 0-30 hari")

	# Work Order (jika bisa tanpa BOM)
	try:
		wo = frappe.get_doc(
			{
				"doctype": "Work Order",
				"company": company["name"],
				"production_item": item_code,
				"qty": 50,
				"produced_qty": 50,
				"status": "Completed",
				"fg_warehouse": warehouse,
				"wip_warehouse": warehouse,
				"planned_start_date": "2026-10-20",
				"actual_start_date": "2026-10-20 08:00:00",
				"actual_end_date": "2026-10-20 16:00:00",
				"description": "Data uji dashboard KPI - akan dihapus",
			}
		)
		wo.insert(ignore_permissions=True)
		print(f"  dibuat Work Order {wo.name} (output 50, selesai 2026-10-20)")
	except Exception as exc:
		print(f"  Work Order tidak bisa dibuat tanpa BOM: {exc}")

	frappe.db.commit()
	print("SIAP - buka dashboard KPI Produksi & Inventory di browser")


def cleanup():
	removed = []
	for doctype, filters in (
		("Work Order", {"production_item": ("like", f"{MARKER}%")}),
		("Item", {"item_code": ("like", f"{MARKER}%")}),
	):
		for name in frappe.get_all(doctype, filters=filters, pluck="name"):
			frappe.delete_doc(doctype, name, force=True, ignore_permissions=True)
			removed.append(f"{doctype} {name}")
	# Bin & SLE disisipkan langsung -> hapus lewat SQL
	frappe.db.sql("DELETE FROM `tabBin` WHERE item_code LIKE %s", (f"{MARKER}%",))
	frappe.db.sql("DELETE FROM `tabStock Ledger Entry` WHERE voucher_no LIKE %s", (f"TEST-SLE-{MARKER}%",))
	removed.append("Bin & SLE (baris uji)")
	frappe.db.commit()
	for line in removed:
		print(f"  dihapus {line}")
	print(f"total dihapus: {len(removed)}")

	for doctype, filters in (
		("Work Order", {"production_item": ("like", f"{MARKER}%")}),
		("Bin", {"item_code": ("like", f"{MARKER}%")}),
		("Item", {"item_code": ("like", f"{MARKER}%")}),
	):
		left = frappe.db.count(doctype, filters)
		print(f"  sisa {doctype}: {left}")
	sle_left = frappe.db.sql(
		"SELECT COUNT(*) FROM `tabStock Ledger Entry` WHERE voucher_no LIKE %s",
		(f"TEST-SLE-{MARKER}%",),
	)
	print(f"  sisa SLE uji: {sle_left[0][0]}")


def status():
	print(f"Item test   : {frappe.db.count('Item', {'item_code': ('like', f'{MARKER}%')})}")
	print(f"Bin test    : {frappe.db.count('Bin', {'item_code': ('like', f'{MARKER}%')})}")
	print(f"Work Order  : {frappe.db.count('Work Order', {'production_item': ('like', f'{MARKER}%')})}")


if __name__ == "__main__":
	init()
	action = sys.argv[1] if len(sys.argv) > 1 else "status"
	{"create": create, "cleanup": cleanup, "status": status}[action]()
