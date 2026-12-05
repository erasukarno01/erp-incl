/* ===== CL-PAGES v1 — 2026-10-17 =====
   Tweak UI per-rute (SPA Frappe). Saat ini satu hal: di halaman
   /desk/solvronix-desk/all-apps (alias /desk/all-apps) sidebar daftar-item
   disembunyikan — HANYA di halaman itu, lewat kelas pada <body>; aturannya
   ada di cl_layout.css (blok CL-ALLAPPS).

   Deteksi memakai pathname sehingga cocok untuk KEDUA bentuk URL, plus acara
   "page-change" Frappe agar tetap benar saat navigasi SPA. Aman bila rute lain
   dikunjungi: kelas langsung dilepas. */
(function () {
	"use strict";

	var BODY_CLASS = "cl-page-all-apps";

	function isAllApps() {
		/* Cocokkan .../all-apps sebagai segmen terakhir (mis. /desk/all-apps,
		   /desk/solvronix-desk/all-apps). */
		return /(^|\/)all-apps\/?$/.test(window.location.pathname);
	}

	function sync() {
		if (!document.body) return;
		document.body.classList.toggle(BODY_CLASS, isAllApps());
	}

	$(function () {
		sync();
		$(document).on("page-change", sync);
		window.addEventListener("popstate", sync);
		if (window.frappe && frappe.router && frappe.router.on) {
			frappe.router.on("change", function () {
				setTimeout(sync, 0);
			});
		}
	});
})();
