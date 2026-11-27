---
name: frappe-framework
description: >-
  Provides comprehensive patterns, commands, and best practices for developing,
  configuring, debugging, and administering applications on the Frappe Framework and ERPNext.
  Use when creating DocTypes, writing server/client scripts, running bench CLI commands,
  managing database migrations, troubleshooting asset builds, or interacting with the Frappe ORM and APIs.
---

# Frappe Framework Skill

Comprehensive runbook and developer reference for building, debugging, and managing apps on Frappe Framework and ERPNext (v14, v15, and v16).

---

## 1. Core Architecture & Bench Structure

A Frappe deployment revolves around the **Bench** directory structure:
```text
frappe-bench/
├── apps/               # Git repositories of installed applications
│   ├── frappe/         # Core framework
│   ├── erpnext/        # Core ERP application
│   └── custom_app/     # Custom apps
├── env/                # Python virtual environment (venv)
├── config/             # Bench-level configuration (redis, pids, procfile)
├── sites/              # Tenant sites directory
│   ├── apps.txt        # Apps installed in the bench
│   ├── common_site_config.json
│   ├── assets/         # Symlinked or compiled static assets (served by webserver)
│   └── [site_name]/    # Specific site directory
│       ├── site_config.json
│       ├── public/files/
│       └── private/backups/
```

---

## 2. Essential Bench Commands

Execute inside the bench directory (or via `docker exec -u frappe [container] bench ...` in Docker environments):

### Database & Site Management
```bash
# Run database schema updates, DocType syncing, and run migration patches
bench --site [site_name] migrate

# Clear Redis cache and in-memory DocType schema cache
bench --site [site_name] clear-cache

# Run interactive Python console with Frappe context loaded
bench --site [site_name] console

# Execute a specific Python function or expression
bench --site [site_name] execute [module.path.function_name] --args "['arg1', 'arg2']"

# Execute arbitrary SQL queries via MariaDB
bench --site [site_name] mariadb -e "SELECT name, creation FROM \`tabUser\` LIMIT 5;"

# Backup database, files, and config
bench --site [site_name] backup --with-files
```

### Asset Building & Frontend
```bash
# Compile JavaScript and CSS assets for all installed apps
bench build

# Build assets for specific apps only
bench build --app frappe,erpnext,custom_app

# Build assets in production mode (minified)
bench build --production

# Watch mode for live asset rebuilding during frontend development
bench watch
```

---

## 3. Server-Side Development (Python / ORM)

### Document CRUD & ORM Methods
```python
import frappe

# Retrieve a single document
doc = frappe.get_doc("Customer", "CUST-0001")
doc.customer_name = "Updated Customer Name"
doc.save(ignore_permissions=True)
frappe.db.commit()

# Create a new document
new_item = frappe.get_doc({
    "doctype": "Item",
    "item_code": "SKU-9999",
    "item_name": "Premium Widget",
    "item_group": "Products",
    "stock_uom": "Nos",
    "is_stock_item": 1
})
new_item.insert(ignore_permissions=True)

# Lightweight single field lookup (avoids loading entire document)
status = frappe.db.get_value("Sales Order", "SO-2026-0001", "status")

# Set single value directly in DB without triggering full doc events
frappe.db.set_value("Sales Order", "SO-2026-0001", "status", "Completed", update_modified=False)

# Get list of records with filters and selected fields
customers = frappe.get_all(
    "Customer",
    filters={"customer_group": "Commercial", "disabled": 0},
    fields=["name", "customer_name", "territory"],
    order_by="creation desc",
    limit=50
)

# Safe Parameterized Raw SQL Query
records = frappe.db.sql("""
    SELECT name, grand_total, customer
    FROM `tabSales Invoice`
    WHERE docstatus = 1 AND grand_total > %(min_amount)s
    ORDER BY posting_date DESC
""", {"min_amount": 50000}, as_dict=True)
```

### Whitelisted API Endpoints
```python
import frappe

@frappe.whitelist(allow_guest=False)
def get_custom_dashboard_metrics(start_date=None, end_date=None):
    """
    Callable via POST /api/method/custom_app.api.get_custom_dashboard_metrics
    """
    if not frappe.has_permission("Sales Order", "read"):
        frappe.throw("Access denied", frappe.PermissionError)

    total_orders = frappe.db.count("Sales Order", {"docstatus": 1})
    return {"status": "success", "total_orders": total_orders}
```

---

## 4. Client-Side Development (JavaScript)

### Form Scripts (`doctype_name.js`)
```javascript
frappe.ui.form.on('Sales Order', {
    setup(frm) {
        // Runs once before form layout renders
    },
    refresh(frm) {
        // Add custom action buttons
        if (frm.doc.docstatus === 1) {
            frm.add_custom_button(__('Generate QR Code'), () => {
                frm.trigger('generate_qr');
            }, __('Actions'));
        }
    },
    customer(frm) {
        // Triggered when 'customer' field value changes
        if (frm.doc.customer) {
            frappe.db.get_value('Customer', frm.doc.customer, 'territory')
                .then(r => {
                    if (r.message) {
                        frm.set_value('territory', r.message.territory);
                    }
                });
        }
    },
    generate_qr(frm) {
        frappe.call({
            method: 'custom_app.api.generate_qr',
            args: { order_id: frm.doc.name },
            freeze: true,
            freeze_message: __('Generating QR...'),
            callback(r) {
                if (r.message) {
                    frappe.show_alert({ message: __('QR Code Generated'), indicator: 'green' });
                    frm.reload_doc();
                }
            }
        });
    }
});
```

---

## 5. Hooks & System Extensions (`hooks.py`)

Every Frappe app uses `hooks.py` to register lifecycle triggers:

```python
app_name = "custom_app"
app_title = "Custom ERP Extensions"

# DocType Event Hooks (intercept before/after save/submit)
doc_events = {
    "Sales Invoice": {
        "before_submit": "custom_app.overrides.validate_invoice",
        "on_submit": "custom_app.overrides.notify_warehouse"
    }
}

# Override Python DocType Class
override_doctype_class = {
    "Stock Entry": "custom_app.overrides.CustomStockEntry"
}

# Scheduled Background Tasks
scheduler_events = {
    "daily": [
        "custom_app.tasks.daily_reconciliation"
    ],
    "hourly": [
        "custom_app.tasks.sync_external_inventory"
    ]
}

# Inject Custom JavaScript into Desk UI
app_include_js = "/assets/custom_app/js/custom_desk_extension.js"
app_include_css = "/assets/custom_app/css/custom_styles.css"
```

---

## 6. Common Pitfalls & Troubleshooting Runbook

1. **`Uncaught ReferenceError: $ is not defined` on Login/Desk**:
   - Cause: Web/desk asset bundles (`frappe-web.bundle.js` or `libs.bundle.js`) returned HTTP 404 from Nginx or failed to compile.
   - Fix: Check that `sites/assets` symlinks to `apps` public directories, rebuild with `bench build`, and ensure Nginx serves the updated bundle hashes from `assets.json`.
2. **UTF-8 Byte Order Mark (BOM) in Config / Nginx**:
   - Cause: PowerShell on Windows often saves files with UTF-8 BOM (`\uFEFF` / `0xEF 0xBB 0xBF`), which crashes Nginx (`unknown directive "\ufeffupstream"`).
   - Fix: Always write config templates as pure UTF-8 without BOM using binary bytes or `[System.Text.UTF8Encoding] $false`.
3. **`ModuleNotFoundError` during `bench migrate`**:
   - Cause: A new patch requires a Python package not installed in the virtualenv (`env/`).
   - Fix: Run `pip install [package]` inside the bench `env/` virtualenv before resuming `bench migrate`.
4. **Permission Denied during `bench build`**:
   - Cause: Mixed user permissions (e.g. running commands as root instead of `frappe`).
   - Fix: Ensure ownership is set to user `frappe` across `apps/` and `sites/assets/` (`chown -R frappe:root apps sites/assets`).
