/* ===== CL-CHARTS v4 — 2026-11-27 =====
   Perbaikan konsol chart tanpa memanggil frappe.Chart yang deprecated.

   1) Nilai null/undefined/NaN/hole pada dataset chart -> 0, label dirapatkan.
      v3 membuat probe `new frappe.Chart(...)` yang memicu warning deprecation.
      v4 tidak pernah menginstansiasi frappe.Chart: patch prototype Chart lewat
      `Object.getPrototypeOf(frappe.Chart).prototype` dan membungkus
      `frappe.ui.chart` (entry point resmi Frappe v16).

   2) docstatus boleh jadi filter chart (df sintetis sebelum set_field). */

(function () {
	"use strict";

	function number_or_zero(v) {
		if (v === null || v === undefined) return 0;
		if (typeof v === "number") return isFinite(v) ? v : 0;
		var n = Number(v);
		return isFinite(n) ? n : 0;
	}

	function clean_values(values, label_count) {
		if (!Array.isArray(values)) return values;
		var out = [];
		for (var i = 0; i < values.length; i++) out.push(number_or_zero(values[i]));
		if (typeof label_count === "number" && label_count >= 0) {
			if (out.length > label_count) out = out.slice(0, label_count);
			while (out.length < label_count) out.push(0);
		}
		return out;
	}

	function clean_labels(labels) {
		if (!Array.isArray(labels)) return labels;
		var out = [];
		for (var i = 0; i < labels.length; i++) {
			var label = labels[i];
			out.push(label === null || label === undefined ? "" : String(label));
		}
		return out;
	}

	function clean_data(data) {
		if (!data || !Array.isArray(data.datasets)) return data;
		if (Array.isArray(data.labels)) data.labels = clean_labels(data.labels);
		var label_count = Array.isArray(data.labels) ? data.labels.length : null;
		data.datasets.forEach(function (ds) {
			if (ds && Array.isArray(ds.values)) {
				ds.values = clean_values(ds.values, label_count);
			}
		});
		return data;
	}

	function clean_any(obj) {
		if (!obj || typeof obj !== "object") return;
		if (Array.isArray(obj.datasets)) {
			clean_data(obj);
		} else if (obj.data) {
			clean_data(obj.data);
		}
	}

	var UPDATE_METHODS = [
		"update",
		"updateDatasets",
		"updateDataset",
		"addDataPoint",
		"removeDataPoint",
	];

	function patch_method_on_chain(proto, name) {
		var owner = proto;
		while (owner && typeof owner[name] !== "function") {
			owner = Object.getPrototypeOf(owner);
		}
		if (!owner) return;
		var original = owner[name];
		if (original.__cl_patched) return;
		var wrapped = function () {
			try {
				if (arguments.length) clean_any(arguments[0]);
				else clean_any(this.data);
			} catch (e) {}
			return original.apply(this, arguments);
		};
		wrapped.__cl_patched = true;
		owner[name] = wrapped;
	}

	function chart_prototype() {
		try {
			var parent = Object.getPrototypeOf(frappe.Chart);
			if (parent && parent.prototype) return parent.prototype;
		} catch (e) {}
		try {
			return frappe.Chart.prototype || null;
		} catch (e) {
			return null;
		}
	}

	function patch_chart_class() {
		if (!window.frappe || typeof frappe.Chart !== "function") return false;
		if (frappe.Chart.__cl_patched && frappe.ui?.chart?.__cl_patched) return true;

		var proto = chart_prototype();
		if (proto) {
			UPDATE_METHODS.forEach(function (name) {
				patch_method_on_chain(proto, name);
			});
		}

		/* Entry point resmi: bersihkan config sebelum frappe.ui.chart memutuskan
		   jalur classic / island. Tidak ada `new frappe.Chart()` di sini. */
		var ui = frappe.ui;
		if (ui && typeof ui.chart === "function" && !ui.chart.__cl_patched) {
			var originalChart = ui.chart;
			var wrappedChart = function (el, config) {
				try { clean_any(config); } catch (e) {}
				return originalChart.call(this, el, config);
			};
			wrappedChart.__cl_patched = true;
			if (typeof Object.assign === "function") Object.assign(wrappedChart, originalChart);
			ui.chart = wrappedChart;
		}

		if (!frappe.Chart.__cl_patched) {
			var Original = frappe.Chart;
			var Wrapped = function (parent, options) {
				try { clean_any(options); } catch (e) {}
				return new Original(parent, options);
			};
			Wrapped.prototype = Original.prototype;
			Wrapped.__cl_patched = true;
			frappe.Chart = Wrapped;
		}
		return true;
	}

	function patch_filter_set_field() {
		if (!window.frappe || !frappe.ui || !frappe.ui.Filter || !frappe.ui.Filter.prototype) return false;
		var proto = frappe.ui.Filter.prototype;
		if (proto.set_field.__cl_patched) return true;
		var original = proto.set_field;
		proto.set_field = function (doctype, fieldname, fieldtype, condition) {
			try {
				if (fieldname === "docstatus" && this.fieldselect) {
					var by_name = (this.fieldselect.fields_by_name = this.fieldselect.fields_by_name || {});
					var per_doctype = (by_name[doctype] = by_name[doctype] || {});
					if (!per_doctype.docstatus) {
						per_doctype.docstatus = {
							fieldname: "docstatus",
							label: __("Docstatus"),
							fieldtype: "Select",
							parent: doctype,
							name: "docstatus",
						};
					}
				}
			} catch (e) {}
			return original.apply(this, arguments);
		};
		proto.set_field.__cl_patched = true;
		return true;
	}

	function apply() {
		var a = false;
		var b = false;
		try { a = patch_chart_class(); } catch (e) {}
		try { b = patch_filter_set_field(); } catch (e) {}
		return a && b;
	}

	if (!apply()) {
		var tries = 0;
		var retry = function () {
			if (apply() || ++tries > 40) return;
			setTimeout(retry, 500);
		};
		$(function () { retry(); });
	}
}());
