"""Bukti angka: query-per-baris (loop) vs satu query + pandas.

Topik: "Replace loops with pandas".

Dijalankan di dalam container backend:
  cd /home/frappe/frappe-bench/sites && ../env/bin/python ../apps/incl_custom/scripts/benchmark_pandas.py
"""

import os

import frappe

sites_path = os.path.join(os.environ.get("BENCH_PATH", "/home/frappe/frappe-bench"), "sites")
frappe.init(site="frontend", sites_path=sites_path)
os.chdir(sites_path)
frappe.connect()
frappe.set_user("Administrator")

from incl_custom.utils import pandas_utils

# Tabel besar yang realistis di site ini: tabDocField (puluhan ribu baris).
SAMPLE = 500

print("=" * 70)
print("A) ANTI-POLA: query di dalam loop (N x get_value)")
result = pandas_utils.benchmark_fetch("DocField", fields=["name", "label"], value_field="label")
print(f"   {result}")

print("=" * 70)
print("B) POLA PANDAS: satu query + operasi himpunan")
frame = pandas_utils.fetch_frame("DocField", fields=["name", "fieldtype", "label"])
print(f"   baris={len(frame)}")
grouped = frame.groupby("fieldtype").size().sort_values(ascending=False)
print("   top 5 fieldtype:")
for fieldtype, count in grouped.head(5).items():
	print(f"     - {fieldtype}: {count}")
label_counts = frame["label"].value_counts()
print(f"   label duplikat teratas: {label_counts.head(3).to_dict()}")

print("=" * 70)
print("C) TULIS BALIK: bulk_set_value (satu query per field, bukan per baris)")
names = [r["name"] for r in frappe.get_all("DocField", fields=["name"], limit_page_length=0)][:SAMPLE]
values = {name: {"description": "bulk_set_value uji INCL"} for name in names}
import time

start = time.perf_counter()
affected = pandas_utils.bulk_set_value("DocField", names, values)
bulk_seconds = round(time.perf_counter() - start, 3)
verified = frappe.db.count("DocField", {"description": "bulk_set_value uji INCL"})
print(f"   bulk_set_value : {affected} baris dilaporkan, {verified} terverifikasi di DB, {bulk_seconds}s")

start = time.perf_counter()
for name in names:
	frappe.db.set_value("DocField", name, "description", "bulk_set_value uji INCL")
loop_seconds = round(time.perf_counter() - start, 3)
frappe.db.rollback()

print(f"   set_value loop : {len(names)} baris dalam {loop_seconds}s")
print(f"   speedup        : {round(loop_seconds / bulk_seconds, 2)}x")
