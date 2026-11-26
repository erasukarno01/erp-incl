/* Custom ERP compat shim (Frappe v16).
 *
 * Upstream SidebarHeader.add_app_item renders `<img src="undefined">`
 * for dropdown items that carry neither `icon` nor `icon_url`
 * (e.g. sibling workspaces without SVG desktop icons). The request
 * 404s in the console with zero visual or functional impact, but it
 * pollutes diagnostics. Give such items a neutral fallback glyph so
 * the menu renders a proper icon and no broken request is made.
 *
 * Contained, documented and reversible: remove this file + the
 * hooks.py entry once upstream handles icon-less items.
 */
(function () {
	var FALLBACK_ICON = "layout-grid";
	var TRIES_LEFT = 50; // ~15s max, then give up silently

	function patch() {
		try {
			var proto =
				window.frappe &&
				window.frappe.ui &&
				window.frappe.ui.SidebarHeader &&
				window.frappe.ui.SidebarHeader.prototype;
			if (!proto || proto.__customErpIconGuard) return true;
			if (typeof proto.add_app_item !== "function") return false;
			var original = proto.add_app_item;
			proto.add_app_item = function (item) {
				try {
					// Divider entries ({is_divider: true}) carry no
					// name/label/icon at all; the upstream template would
					// render them as `<img src="undefined">`. Render a
					// proper divider instead.
					if (item && item.is_divider) {
						try {
							this.dropdown_menu.append(
							 '<div class="dropdown-menu-item"><div class="dropdown-divider documentation-links"></div></div>'
							);
						} catch (e2) {}
						return;
					}
					var hasUsableIcon =
						item &&
						(item.icon ||
							(typeof item.icon_url === "string" &&
								item.icon_url &&
								item.icon_url.indexOf("undefined") === -1));
					if (item && !hasUsableIcon) {
						item = Object.assign({}, item, { icon: FALLBACK_ICON });
					}
				} catch (e) {
					/* fall through with the original item */
				}
				return original.call(this, item);
			};
			proto.__customErpIconGuard = true;
			return true;
		} catch (e) {
			return true; // never break desk boot
		}
	}

	function attempt() {
		if (patch()) return;
		if (TRIES_LEFT-- > 0) setTimeout(attempt, 300);
	}

	// Run synchronously at parse time: this script executes right after
	// desk.bundle.js (same synchronous order), so the class already
	// exists while no menu has been constructed yet. The poll below is
	// only a backup for exotic load orders.
	attempt();
	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", attempt, { once: true });
	}
})();
