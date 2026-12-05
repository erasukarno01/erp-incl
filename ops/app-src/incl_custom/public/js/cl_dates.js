/* ===== CL-DATES v1 — 2026-10-26 =====
   Meredam warning moment dari timestamp yang tidak valid.

   Gejala:
     datetime.js:21 Deprecation warning: value provided is not in a recognized
     RFC2822 or ISO format ... pretty_date.js:5 ...
     Arguments: [0] _isAMomentObject: true, _isUTC: true, _useUTC: true,
                _i: undefined ...

   Akar: `prettyDate()` memanggil `convert_to_user_tz()` untuk SEMUA string,
   termasuk string kosong/rusak yang datang dari data pihak ketiga. Moment lalu
   memakai fallback `new Date()` dan mencetak deprecation warning. Nilai yang
   tidak valid juga membuat `new Date(...)` menjadi Invalid Date dan
   `day_diff` NaN, walaupun hasil akhirnya kosong.

   Fix: validasi timestamp sebelum menyentuh moment. String yang tidak valid
   (kosong, "undefined", "null", "Invalid Date", atau format tanggal yang tidak
   dikenal) langsung menghasilkan string kosong. Timestamp valid diteruskan ke
   fungsi Frappe asli, jadi perilaku tanggal normal tidak berubah.

   Ini hanya guard di sisi klien; file Frappe tetap pristine. */

(function () {
	"use strict";

	var DATE_FORMATS = [
		"YYYY-MM-DD HH:mm:ss.SSSSSS",
		"YYYY-MM-DD HH:mm:ss.SSS",
		"YYYY-MM-DD HH:mm:ss",
		"YYYY-MM-DD HH:mm",
		"YYYY-MM-DD",
	];

	function is_valid_date(value) {
		if (value === null || value === undefined) return false;
		if (typeof value !== "string") return true;

		var text = value.trim();
		if (!text || /^(undefined|null|nan|invalid date)$/i.test(text)) return false;

		if (window.moment) {
			var parsed = moment(text, [moment.ISO_8601].concat(DATE_FORMATS), true);
			if (!parsed.isValid()) return false;
		}
		return true;
	}

	function apply() {
		if (
			!window.frappe ||
			!frappe.datetime ||
			typeof frappe.datetime.prettyDate !== "function" ||
			typeof frappe.datetime.comment_when !== "function"
		) {
			return false;
		}
		if (frappe.datetime.prettyDate.__cl_date_safe) return true;

		var original_pretty = frappe.datetime.prettyDate;
		var original_comment = frappe.datetime.comment_when;

		var safe_pretty = function (date, mini) {
			if (!is_valid_date(date)) return "";
			try {
				return original_pretty(date, mini);
			} catch (e) {
				return "";
			}
		};
		safe_pretty.__cl_date_safe = true;

		var safe_comment = function (datetime, mini) {
			if (!is_valid_date(datetime)) return "";
			try {
				return original_comment(datetime, mini);
			} catch (e) {
				return "";
			}
		};
		safe_comment.__cl_date_safe = true;

		frappe.datetime.prettyDate = safe_pretty;
		frappe.datetime.comment_when = safe_comment;
		window.prettyDate = safe_pretty;
		window.comment_when = safe_comment;
		return true;
	}

	if (!apply()) {
		var tries = 0;
		var retry = function () {
			if (apply() || ++tries > 40) return;
			setTimeout(retry, 500);
		};
		$(function () {
			retry();
		});
	}
})();
