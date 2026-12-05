app_name = "incl_custom"
app_title = "INCL Custom"
app_publisher = "Chaolong India"
app_description = "First-party UI customizations for Chaolong ERPNext"
app_email = "admin@chaolong-india.com"
app_license = "MIT"
required_apps = ["frappe", "erpnext", "solvronix_desk"]

# Desk (all authenticated pages). Loads AFTER solvronix assets (alphabetical
# app order is not guaranteed; rules use !important so order is irrelevant).
#
# ATURAN CACHE-BUST: ?v= adalah hash isi berkas (8 hex), BUKAN nomor manual.
# migration_fixes.ensure_asset_versions() menyelaraskannya otomatis saat migrate
# dan preflight akan FAIL bila nilainya basi. Jangan pernah diedit dengan tangan
# kecuali sedang menambah aset baru (ikutkan juga di ASSET_REGISTRY).
app_include_css = [
    "/assets/incl_custom/css/cl_sidebar_header.css?v=75075fd7",
    "/assets/incl_custom/css/cl_layout.css?v=ce2e60b0",
    "/assets/incl_custom/css/cl_header.css?v=86d6fd2d",
]

# Desk JS overrides. They use public APIs / client-side monkey-patching only --
# the frappe, erpnext and solvronix_desk files stay pristine.
#   cl_smart_home.js -- Smart Home "Your Apps": show every workspace, not the first 8.
#   cl_pages.js      -- per-route UI tweaks via <body> classes (rules in cl_layout.css).
#   cl_charts.js     -- dashboard/report charts: null/sparse values -> 0 (kills NaN path errors)
#                       and docstatus made usable as a chart filter.
#   cl_dates.js      -- guard prettyDate/comment_when against invalid timestamps
#                       (stops moment deprecation warnings).
#   cl_reports.js    -- redam jejak konsol "Filter missing" pada report yang
#                       punya filter wajib kosong (UI "Please set filters" tetap).
app_include_js = [
    "/assets/incl_custom/js/cl_sidebar_header.js?v=43207554",
    "/assets/incl_custom/js/cl_smart_home.js?v=85ffcd2e",
    "/assets/incl_custom/js/cl_pages.js?v=b8f99b51",
    "/assets/incl_custom/js/cl_charts.js?v=99fcfcbc",
    "/assets/incl_custom/js/cl_dates.js?v=ad4ae030",
    "/assets/incl_custom/js/cl_reports.js?v=a9b6b986",
    "/assets/incl_custom/js/cl_header.js?v=79228460",
]

# Scheduled jobs (topic: "Scheduled jobs").
# Semua task harus idempoten dan tidak mengubah data bisnis.
#   daily_integrity_check  -- cek Error Log, scheduled job stopped, custom field yatim,
#                             query lambat; tulis ringkasan ke "INCL Job Log".
#   capture_slow_queries   -- rekam query lambat ke "INCL Slow Query".
#   cleanup_error_logs     -- rotasi Error Log >30 hari (harian, idempoten).
#   hourly_link_count_refresh -- refresh hitungan link (aman, idempoten).
scheduler_events = {
    "daily": [
        "incl_custom.tasks.daily_integrity_check",
        "incl_custom.tasks.cleanup_error_logs",
    ],
    "hourly": [
        "incl_custom.tasks.capture_slow_queries",
        "incl_custom.tasks.hourly_link_count_refresh",
        # Re-apply patch login page + perbaikan migrate (idempoten) walau file vendor tertimpa update.
        "incl_custom.login_customizations.apply_all",
    ],
}

# PDF on Submit: kalau ada rule di "INCL PDF On Submit" untuk doctype itu,
# PDF dibuat & dilampirkan (dan/atau dikirim email) setelah dokumen disubmit.
# Hook "*" hanya membaca cache rule; tanpa rule, hook ini tanpa beban berarti.
doc_events = {
    "*": {
        "on_submit": "incl_custom.tools.pdf_on_submit.on_submit",
    },
    "Serial No": {
        "validate": "incl_custom.manufacturing_controls.validate_serial_no",
    },
    "Stock Entry": {
        "validate": "incl_custom.manufacturing_controls.validate_stock_entry",
        "on_submit": "incl_custom.manufacturing_controls.on_submit_stock_entry",
    },
    "Sales Order": {
        "validate": "incl_custom.manufacturing_controls.validate_sales_order",
    },
    "Delivery Note": {
        "validate": "incl_custom.manufacturing_controls.validate_delivery_note",
    },
}

# Login-page customisations: diterapkan ulang otomatis setelah setiap migrate/update.
after_migrate = [
    "incl_custom.login_customizations.apply_all",
    "incl_custom.migration_fixes.fix_all",
    "incl_custom.manufacturing_controls.ensure_custom_fields",
]

# Jinja methods untuk Print Format (QR Work Order & Barcode FG Label)
jinja = {
    "methods": [
        "incl_custom.print_helpers.cl_wo_qr_text",
        "incl_custom.print_helpers.cl_wo_qr_data_uri",
        "incl_custom.print_helpers.cl_fg_barcode_text",
        "incl_custom.print_helpers.cl_fg_barcode_data_uri",
        "incl_custom.print_helpers.cl_fg_labels_for_doc",
    ],
}
