/* ===== CL-SMART-HOME v2 — 2026-12-05 =====
   Memperluas widget "Your Apps" di Smart Home (/desk/solvronix-desk/smart-home)
   untuk menampilkan seluruh workspace + kartu langsung "Curing" (PU Curing Rack). */
(function () {
	"use strict";

	var CURING_CARD = {
		name: "pu-curing-rack",
		title: "Curing",
		icon: "grid",
	};

	function cards_api() {
		return window.solvronix_desk && window.solvronix_desk.workspaceCards;
	}

	function expand($row) {
		var api = cards_api();
		if (!api || !$row || !$row.length) return;
		if ($row.data("clShExpanded")) return;
		$row.data("clShExpanded", true);

		api.fetchWorkspaces(function (pages) {
			var items = (pages || []).slice();
			var hasCuring = items.some(function (p) {
				return (p.name || "").toLowerCase() === "pu-curing-rack" || (p.title || "").toLowerCase() === "curing";
			});
			if (!hasCuring) {
				items.push(CURING_CARD);
			}
			$row.html(
				'<div class="st-ws-cards">' +
					items
						.map(function (p, i) {
							return api.buildCard(p, i);
						})
						.join("") +
				"</div>"
			);
			$row.find(".st-ws-card[data-ws]").each(function () {
				this.addEventListener("click", function (e) {
					e.preventDefault();
					var slug = this.getAttribute("data-ws");
					if (slug) frappe.set_route(slug);
				});
			});
		});
	}

	function check() {
		var $row = $("#st-sh-apps");
		if (!$row.length) return;
		if ($row.find(".st-ws-card[data-ws]").length) expand($row);
	}

	function watch() {
		var target = document.getElementById("body") || document.body;
		if (!target || !window.MutationObserver) return;
		var pending = false;
		new MutationObserver(function () {
			if (pending) return;
			pending = true;
			window.requestAnimationFrame(function () {
				pending = false;
				check();
			});
		}).observe(target, { childList: true, subtree: true });
	}

	$(function () {
		watch();
		if (window.frappe && frappe.router && frappe.router.on) {
			frappe.router.on("change", function () {
				setTimeout(check, 60);
			});
		}
		check();
	});
})();
