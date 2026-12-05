"""Buat workbook Insights "KPI Produksi & Inventory INCL" (idempotent).

Topik: Frappe Insights - dashboard KPI produksi dan inventory.

Cara kerja:
1. Susun definisi workbook (query -> chart -> dashboard) memakai format yang
   sama dengan template resmi app Insights (workbook_templates/*.json).
2. Simpan salinan JSON ke `specs/insights_kpi_workbook.json` (bisa di-review/di-commit).
3. Impor lewat API resmi app: `insights...insights_workbook.import_workbook`.
4. Jalankan tiap query sebagai verifikasi (query rusak harus ketahuan di sini).

Jalankan:
  cd /home/frappe/frappe-bench/sites
  ../env/bin/python ../apps/incl_custom/scripts/setup_insights_kpi.py
"""

import json
import os

import frappe

DATA_SOURCE = "Site DB"
WORKBOOK_TITLE = "KPI Produksi & Inventory INCL"
SPEC_PATH = "/home/frappe/frappe-bench/apps/incl_custom/specs/insights_kpi_workbook.json"

# ---------------------------------------------------------------- helpers ---


def col(name):
	return {"type": "column", "column_name": name}


def table(name):
	return {"type": "table", "data_source": DATA_SOURCE, "table_name": name}


def source(name):
	return {"type": "source", "table": table(name)}


def join(name, left, right, select_columns=None, join_type="left"):
	op = {
		"type": "join",
		"join_type": join_type,
		"table": table(name),
		"join_condition": {"left_column": col(left), "right_column": col(right)},
	}
	if select_columns:
		op["select_columns"] = [col(c) for c in select_columns]
	return op


def select(*names):
	return {"type": "select", "column_names": list(names)}


def filter_group(*filters, operator="And"):
	"""filters: tuple (column_name, operator, value)"""
	return {
		"type": "filter_group",
		"logical_operator": operator,
		"filters": [
			{"column": col(name), "operator": op, "value": value} for name, op, value in filters
		],
	}


def summarize(measures, dimensions):
	return {
		"type": "summarize",
		"measures": measures,
		"dimensions": dimensions,
	}


def mutate(new_name, data_type, expression):
	return {
		"type": "mutate",
		"new_name": new_name,
		"data_type": data_type,
		"expression": {"type": "expression", "expression": expression},
	}


def join_query(query_name, left, right, select_columns=None, join_type="left"):
	"""Join ke query lain dalam workbook yang sama."""
	op = {
		"type": "join",
		"join_type": join_type,
		"table": {
			"type": "query",
			"workbook": "incl-kpi-produksi-inventory",
			"query_name": query_name,
		},
		"join_condition": {"left_column": col(left), "right_column": col(right)},
	}
	if select_columns:
		op["select_columns"] = [col(c) for c in select_columns]
	return op


def query(name, title, sort_order, operations):
	return {
		"name": name,
		"title": title,
		"workbook": "incl-kpi-produksi-inventory",
		"folder": None,
		"sort_order": sort_order,
		"use_live_connection": 1,
		"is_script_query": 0,
		"is_builder_query": 1,
		"is_native_query": 0,
		"operations": operations,
	}


def dimension(name, column, data_type="String", granularity=None):
	d = {"dimension_name": name, "column_name": column, "data_type": data_type}
	if granularity:
		d["granularity"] = granularity
	return d


def measure(name, column, data_type="Decimal", aggregation="sum", **extra):
	m = {
		"measure_name": name,
		"column_name": column,
		"data_type": data_type,
		"aggregation": aggregation,
	}
	m.update(extra)
	return m


def order_by(column, direction="desc"):
	return {"column": col(column), "direction": direction}


def _chart(name, title, sort_order, query_name, chart_type, config):
	return {
		"name": name,
		"title": title,
		"workbook": "incl-kpi-produksi-inventory",
		"folder": None,
		"sort_order": sort_order,
		"query": query_name,
		"chart_type": chart_type,
		"config": config,
	}


def number_chart(name, title, sort_order, query_name, measures, **extra):
	config = {
		"number_columns": measures,
		"number_column_options": [{}],
		"comparison": False,
		"sparkline": False,
		"shorten_numbers": True,
		"decimal": 2,
		"order_by": [],
	}
	config.update(extra)
	return _chart(name, title, sort_order, query_name, "Number", config)


def axis_chart(chart_type, name, title, sort_order, query_name, x_dim, y_measures, **extra):
	config = {
		"x_axis": {"dimension": x_dim},
		"y_axis": {"series": [{"measure": m} for m in y_measures]},
		"order_by": [],
		"limit": 100,
		"filters": {"logical_operator": "And", "filters": []},
	}
	config.update(extra)
	return _chart(name, title, sort_order, query_name, chart_type, config)


def donut_chart(name, title, sort_order, query_name, label_dim, value_measure):
	return _chart(
		name,
		title,
		sort_order,
		query_name,
		"Donut",
		{
			"label_column": label_dim,
			"value_column": value_measure,
			"legend_position": "bottom",
			"order_by": [],
			"limit": 100,
			"filters": {"logical_operator": "And", "filters": []},
		},
	)


def table_chart(name, title, sort_order, query_name, rows, values, order=None, limit=20, filters=None):
	config = {
		"rows": rows,
		"columns": [],
		"values": values,
		"order_by": order or [],
		"limit": limit,
		"filters": filters or {"logical_operator": "And", "filters": []},
	}
	return _chart(name, title, sort_order, query_name, "Table", config)


# ---------------------------------------------------------------- queries ---

Q_WO = "incl-kpi-wo"
Q_JC = "incl-kpi-job-card"
Q_BIN = "incl-kpi-bin"
Q_SLE = "incl-kpi-sle"
Q_LAST_MOV = "incl-kpi-last-movement"
Q_AGEING = "incl-kpi-ageing"

QUERIES = {
	Q_WO: query(
		Q_WO,
		"Work Order",
		0,
		[
			source("tabWork Order"),
			select(
				"name",
				"company",
				"status",
				"production_item",
				"produced_qty",
				"qty",
				"planned_start_date",
				"actual_start_date",
				"actual_end_date",
			),
		],
	),
	Q_JC: query(
		Q_JC,
		"Job Card",
		1,
		[
			source("tabJob Card"),
			select(
				"name",
				"company",
				"status",
				"workstation",
				"production_item",
				"manufactured_qty",
				"for_quantity",
				"posting_date",
				"actual_start_date",
				"actual_end_date",
			),
		],
	),
	Q_BIN: query(
		Q_BIN,
		"Stock Balances",
		2,
		[
			source("tabBin"),
			join(
				"tabItem",
				"item_code",
				"item_code",
				select_columns=["item_name", "item_group"],
				join_type="left",
			),
			join(
				"tabCompany",
				"company",
				"name",
				select_columns=["default_currency"],
				join_type="left",
			),
			select(
				"item_code",
				"item_name",
				"item_group",
				"warehouse",
				"company",
				"actual_qty",
				"stock_value",
				"default_currency",
			),
		],
	),
	Q_SLE: query(
		Q_SLE,
		"Stock Ledger Entry",
		3,
		[
			source("tabStock Ledger Entry"),
			select(
				"name",
				"company",
				"item_code",
				"warehouse",
				"posting_date",
				"actual_qty",
				"stock_value",
				"voucher_type",
				"is_cancelled",
			),
		],
	),
	Q_LAST_MOV: query(
		Q_LAST_MOV,
		"Gerakan Terakhir per Item",
		4,
		[
			source("tabStock Ledger Entry"),
			filter_group(("is_cancelled", "=", 0)),
			summarize(
				[measure("last_movement_date", "posting_date", "Date", "max")],
				[dimension("item_code", "item_code", "String")],
			),
		],
	),
	Q_AGEING: query(
		Q_AGEING,
		"Umur Stok (Ageing)",
		5,
		[
			source("tabBin"),
			join(
				"tabCompany",
				"company",
				"name",
				select_columns=["default_currency"],
				join_type="left",
			),
			join_query(Q_LAST_MOV, "item_code", "item_code", select_columns=["last_movement_date"]),
			# Item yang tidak pernah bergerak ->treat 9999 hari (paling mati)
			mutate(
				"days_since_movement",
				"Integer",
				'cases((last_movement_date.isnull(), 9999), else_=date_diff(today(), last_movement_date, "day"))',
			),
			mutate(
				"ageing_bucket",
				"String",
				'cases((days_since_movement <= 30, "1. 0-30 hari"), '
				'(days_since_movement <= 90, "2. 31-90 hari"), '
				'(days_since_movement <= 180, "3. 91-180 hari"), else_="4. 180+ hari")',
			),
			select(
				"item_code",
				"warehouse",
				"company",
				"actual_qty",
				"stock_value",
				"last_movement_date",
				"days_since_movement",
				"ageing_bucket",
				"default_currency",
			),
		],
	),
}

# ----------------------------------------------------------------- charts ---

C_OUTPUT = "incl-chart-output-terproduksi"
C_OUTPUT_HARIAN = "incl-chart-output-per-hari"
C_WO_STATUS = "incl-chart-wo-per-status"
C_OUTPUT_WS = "incl-chart-output-per-workstation"
C_JC_STATUS = "incl-chart-jc-per-status"
C_WO_TERAKHIR = "incl-chart-wo-terakhir"
C_STOK_NILAI = "incl-chart-nilai-stok"
C_STOK_WAREHOUSE = "incl-chart-stok-per-warehouse"
C_STOK_GROUP = "incl-chart-stok-per-item-group"
C_PERGERAKAN = "incl-chart-pergerakan-stok"
C_STOK_TERENDAH = "incl-chart-stok-terendah"
C_STOK_MATI = "incl-chart-stok-mati"
C_AGEING = "incl-chart-ageing"
C_SLOW_MOVING = "incl-chart-slow-moving"

CHARTS = {
	C_OUTPUT: number_chart(
		C_OUTPUT,
		"Output Terproduksi",
		0,
		Q_WO,
		[measure("Output Terproduksi", "produced_qty", "Decimal", "sum")],
	),
	C_OUTPUT_HARIAN: axis_chart(
		"Line",
		C_OUTPUT_HARIAN,
		"Output per Hari",
		1,
		Q_WO,
		dimension("Tanggal Selesai", "actual_end_date", "Date", "day"),
		[measure("Output", "produced_qty", "Decimal", "sum")],
		order_by=[order_by("actual_end_date", "asc")],
	),
	C_WO_STATUS: axis_chart(
		"Bar",
		C_WO_STATUS,
		"Work Order per Status",
		2,
		Q_WO,
		dimension("Status", "status", "String"),
		[measure("Jumlah Work Order", "count", "Integer", "count")],
	),
	C_OUTPUT_WS: axis_chart(
		"Bar",
		C_OUTPUT_WS,
		"Output per Workstation",
		3,
		Q_JC,
		dimension("Workstation", "workstation", "String"),
		[measure("Output", "manufactured_qty", "Decimal", "sum")],
	),
	C_JC_STATUS: donut_chart(
		C_JC_STATUS,
		"Job Card per Status",
		4,
		Q_JC,
		dimension("Status", "status", "String"),
		measure("Jumlah Job Card", "count", "Integer", "count"),
	),
	C_WO_TERAKHIR: table_chart(
		C_WO_TERAKHIR,
		"Work Order Terakhir",
		5,
		Q_WO,
		[
			dimension("Item Produksi", "production_item", "String"),
			dimension("Status", "status", "String"),
			dimension("Selesai", "actual_end_date", "Date"),
		],
		[measure("Output", "produced_qty", "Decimal", "sum")],
		order=[order_by("actual_end_date", "desc")],
	),
	C_STOK_NILAI: number_chart(
		C_STOK_NILAI,
		"Nilai Stok",
		6,
		Q_BIN,
		[
			measure(
				"Nilai Stok",
				"stock_value",
				"Decimal",
				"sum",
				format="currency",
				currency_column="default_currency",
			)
		],
	),
	C_STOK_WAREHOUSE: axis_chart(
		"Bar",
		C_STOK_WAREHOUSE,
		"Nilai Stok per Warehouse",
		7,
		Q_BIN,
		dimension("Warehouse", "warehouse", "String"),
		[measure("Nilai Stok", "stock_value", "Decimal", "sum")],
		order_by=[order_by("stock_value", "desc")],
	),
	C_STOK_GROUP: axis_chart(
		"Bar",
		C_STOK_GROUP,
		"Nilai Stok per Item Group",
		8,
		Q_BIN,
		dimension("Item Group", "item_group", "String"),
		[measure("Nilai Stok", "stock_value", "Decimal", "sum")],
		order_by=[order_by("stock_value", "desc")],
	),
	C_PERGERAKAN: axis_chart(
		"Line",
		C_PERGERAKAN,
		"Pergerakan Stok (Masuk - Keluar)",
		9,
		Q_SLE,
		dimension("Tanggal", "posting_date", "Date", "day"),
		[measure("Pergerakan", "actual_qty", "Decimal", "sum")],
		order_by=[order_by("posting_date", "asc")],
	),
	C_STOK_TERENDAH: table_chart(
		C_STOK_TERENDAH,
		"Item dengan Stok Terendah",
		10,
		Q_BIN,
		[
			dimension("Item", "item_code", "String"),
			dimension("Warehouse", "warehouse", "String"),
		],
		[measure("Stok Fisik", "actual_qty", "Decimal", "sum")],
		order=[order_by("actual_qty", "asc")],
	),
	C_STOK_MATI: number_chart(
		C_STOK_MATI,
		"Nilai Stok Mati (>90 hari)",
		11,
		Q_AGEING,
		[
			measure(
				"Nilai Stok Mati",
				"stock_value",
				"Decimal",
				"sum",
				format="currency",
				currency_column="default_currency",
			)
		],
		filters={
			"logical_operator": "And",
			"filters": [
				{"column": col("days_since_movement"), "operator": ">", "value": 90}
			],
		},
	),
	C_AGEING: axis_chart(
		"Bar",
		C_AGEING,
		"Umur Stok per Bucket (Nilai)",
		12,
		Q_AGEING,
		dimension("Bucket Umur", "ageing_bucket", "String"),
		[measure("Nilai Stok", "stock_value", "Decimal", "sum")],
		order_by=[order_by("ageing_bucket", "asc")],
	),
	C_SLOW_MOVING: table_chart(
		C_SLOW_MOVING,
		"Slow Moving (31-90 hari tanpamovement)",
		13,
		Q_AGEING,
		[
			dimension("Item", "item_code", "String"),
			dimension("Terakhir Bergerak", "last_movement_date", "Date"),
			dimension("Hari", "days_since_movement", "Integer"),
		],
		[
			measure(
				"Nilai Stok",
				"stock_value",
				"Decimal",
				"sum",
				format="currency",
				currency_column="default_currency",
			)
		],
		order=[order_by("days_since_movement", "desc")],
		limit=20,
		filters={
			"logical_operator": "And",
			"filters": [
				{"column": col("days_since_movement"), "operator": "between", "value": [31, 90]}
			],
		},
	),
}

# -------------------------------------------------------------- dashboard ---

COMPANY_LINKED = [
	C_OUTPUT,
	C_OUTPUT_HARIAN,
	C_WO_STATUS,
	C_OUTPUT_WS,
	C_JC_STATUS,
	C_WO_TERAKHIR,
	C_STOK_NILAI,
	C_STOK_WAREHOUSE,
	C_STOK_GROUP,
	C_PERGERAKAN,
	C_STOK_TERENDAH,
	C_STOK_MATI,
	C_AGEING,
	C_SLOW_MOVING,
]

DATE_LINKED = [C_OUTPUT_HARIAN, C_PERGERAKAN]


def build_dashboard():
	items = [
		{
			"type": "filter",
			"filter_name": "Company",
			"filter_type": "String",
			"icon": "building-2",
			"links": {name: f"`{Q_WO}`.`company`" for name in COMPANY_LINKED},
			"layout": {"i": "flt-company", "x": 0, "y": 0, "w": 6, "h": 1},
		},
		{
			"type": "filter",
			"filter_name": "Periode",
			"filter_type": "Date",
			"icon": "calendar",
			"default_operator": "within",
			"default_value": "Last 90 Days",
			"links": {name: f"`{Q_SLE}`.`posting_date`" for name in DATE_LINKED},
			"layout": {"i": "flt-periode", "x": 6, "y": 0, "w": 6, "h": 1},
		},
	]

	# grid 12 kolom, tiap chart 4 kolom x 3 baris
	layout = [
		(C_OUTPUT, 0, 1),
		(C_OUTPUT_HARIAN, 4, 1),
		(C_WO_STATUS, 8, 1),
		(C_OUTPUT_WS, 0, 4),
		(C_JC_STATUS, 4, 4),
		(C_STOK_NILAI, 8, 4),
		(C_STOK_WAREHOUSE, 0, 7),
		(C_STOK_GROUP, 4, 7),
		(C_PERGERAKAN, 8, 7),
		(C_WO_TERAKHIR, 0, 10),
		(C_STOK_TERENDAH, 4, 10),
		(C_STOK_MATI, 8, 10),
		(C_AGEING, 0, 13),
		(C_SLOW_MOVING, 4, 13),
	]
	for name, x, y in layout:
		items.append(
			{
				"type": "chart",
				"chart": name,
				"layout": {"i": f"c-{name}", "x": x, "y": y, "w": 4, "h": 3},
			}
		)

	return {
		"name": "incl-dashboard-kpi",
		"title": "KPI Produksi & Inventory",
		"workbook": "incl-kpi-produksi-inventory",
		"items": items,
		"is_public": 1,
	}


def build_workbook():
	return {
		"version": "1.0",
		"type": "Workbook",
		"name": "incl-kpi-produksi-inventory",
		"doc": {"name": "incl-kpi-produksi-inventory", "title": WORKBOOK_TITLE},
		"dependencies": {
			"folders": [],
			"queries": QUERIES,
			"charts": CHARTS,
			"dashboards": {"incl-dashboard-kpi": build_dashboard()},
		},
	}


# ------------------------------------------------------------------- main ---


def purge_existing():
	"""Hapus workbook lama (beserta query/chart/dashboard-nya) agar import idempoten."""
	existing = frappe.get_all("Insights Workbook", filters={"title": WORKBOOK_TITLE}, pluck="name")
	for name in existing:
		frappe.delete_doc("Insights Workbook", name, force=True, ignore_permissions=True)
		print(f"  hapus workbook lama: {name}")
	return len(existing)


def main():
	frappe.init(site="frontend", sites_path="/home/frappe/frappe-bench/sites")
	os.chdir("/home/frappe/frappe-bench/sites")
	frappe.connect()
	frappe.set_user("Administrator")

	workbook = build_workbook()

	os.makedirs(os.path.dirname(SPEC_PATH), exist_ok=True)
	with open(SPEC_PATH, "w", encoding="utf-8") as handle:
		json.dump(workbook, handle, indent=1, ensure_ascii=False)
	print(f"spec ditulis: {SPEC_PATH}")

	print("hapus workbook lama (jika ada)...")
	purge_existing()

	from insights.insights.doctype.insights_workbook.insights_workbook import import_workbook

	# Preview thumbnail dashboard butuh Chromium headless, dan Chromium TIDAK bisa
	# jalan di image ini (pustaka libatk-bridge hilang) -> tiap import akan
	# menyisakan Error Log. `frappe.flags.in_patch` adalah escape hatch resmi
	# app Insights untuk melewati pembuatan preview, jadi kita pakai itu.
	# Konsekuensi: kartu dashboard di daftar tidak punya thumbnail (kosong).
	frappe.flags.in_patch = True
	try:
		name = import_workbook(workbook)
	finally:
		frappe.flags.in_patch = False
	frappe.db.commit()
	print(f"workbook dibuat: {name}")

	print("verifikasi query...")
	failures = []
	workbook_name = frappe.db.get_value("Insights Workbook", {"title": WORKBOOK_TITLE}, "name")
	for query_name, query_def in QUERIES.items():
		# nama query di-autoname oleh app, jadi cari lewat workbook + title
		actual = frappe.db.get_value(
			"Insights Query v3", {"workbook": workbook_name, "title": query_def["title"]}, "name"
		)
		if not actual:
			failures.append((query_name, "query tidak dibuat"))
			print(f"  GAGAL {query_name}: query tidak dibuat")
			continue
		try:
			doc = frappe.get_doc("Insights Query v3", actual)
			result = doc.execute()
			rows = len(result.get("data") or result.get("rows") or [])
			print(f"  OK   {query_name} ({actual}): {rows} baris")
		except Exception as exc:  # noqa: BLE001
			failures.append((query_name, str(exc)))
			print(f"  GAGAL {query_name} ({actual}): {exc}")

	print("verifikasi chart & dashboard...")
	print(f"  chart   : {frappe.db.count('Insights Chart v3')}")
	print(f"  dashboard: {frappe.db.count('Insights Dashboard v3')}")
	for dash in frappe.get_all("Insights Dashboard v3", fields=["name", "title", "is_public"]):
		print(f"  - {dash}")

	if failures:
		raise SystemExit(f"{len(failures)} query gagal: {failures}")
	print("SELESAI: workbook KPI produksi + inventory siap")


if __name__ == "__main__":
	main()
