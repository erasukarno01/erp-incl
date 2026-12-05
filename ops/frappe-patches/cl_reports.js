/* ===== CL-REPORTS v2 — 2026-10-21 =====
   Frappe melempar STRING mentah "Filter missing" (query_report.js:1571 →
   get_filter_values) saat ada filter wajib (reqd) yang masih kosong. Pesan
   "Please set filters" tetap muncul di UI — itu memang perilaku benar.

   Yang mengganggu hanya jejak konsol. Bentuknya BERBEDA-BEDA tergantung
   jalannya pemicu:
     (1) saat laporan dimuat lewat promise  → "Uncaught (in promise) Filter missing"
         (event: unhandledrejection)
     (2) saat tombol "Reload Report" diklik  → "Uncaught Filter missing"
         (event: error / uncaught exception) — lemparan terjadi sinkron di
         dalam callback jQuery yang di-debounce (query_report.js:98 →
         refresh → get_filter_values).

   Fix #27 (v1) HANYA memasang listener `unhandledrejection`, jadi kasus (2)
   tetap bocor ke konsol. v1 juga salah menyebut error itu selalu terjadi
   "di dalam rantai promise".

   Perbaikan v2: diredam DI KEDUA Events (unhandledrejection + error),
   dengan penyaring yang sangat ketat: hanya nilai yang persis sama dengan
   string "Filter missing" (nilai lemparan Frappe, bukan Error), atau pesan
   yang sama dari file query_report.js. Error lain tetap dicetak apa adanya.

   Alur aplikasi TIDAK diubah: lemparan tetap menggagalkan refresh seperti
   aslinya (laporan tidak dijalankan, tombol aksi tidak ditambah). Kita hanya
   mencegah browser mencetak jejak konsol untuk lemma yang sudah di_handled
   UI ("Please set filters"). Sengaja TIDAK mem-patch get_filter_values/
   refresh_report: menelan error di sana membuat rantai lanjut ke langkah
   berikutnya sehingga tombol "Set Chart"/"Create Card" ikut ditambahkan
   padahal laporan gagal dimuat. */
(function () {
	"use strict";

	if (window.__clFilterMissingQuiet) return;
	window.__clFilterMissingQuiet = true;

	const MARKER = "Filter missing";

	function is_filter_missing(value) {
		return value === MARKER;
	}

	/* Kasus (1): promise yang ditolak. */
	window.addEventListener("unhandledrejection", function (e) {
		if (e && is_filter_missing(e.reason)) {
			e.preventDefault();
		}
	});

	/* Kasus (2): exception lepas dari handler jQuery (tombol refresh). */
	window.addEventListener("error", function (e) {
		if (!e) return;
		/* Nilai yang dilempar persis string marker. */
		if (is_filter_missing(e.error)) {
			e.preventDefault();
			return;
		}
		/* Fallback: pesan sama dan sumbernya query_report.js. */
		if (
			typeof e.message === "string" &&
			e.message.indexOf(MARKER) !== -1 &&
			typeof e.filename === "string" &&
			e.filename.indexOf("query_report") !== -1
		) {
			e.preventDefault();
		}
	});
})();
