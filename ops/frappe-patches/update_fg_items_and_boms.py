"""Idempotent script to set up the 5 standard CCU Finished Goods Items & BOMs in ERPNext."""

import sys
import frappe


FG_SPECS = [
    {
        "item_code": "BKJ-H5810-00-00-80",
        "model_code": "BKJ-00",
        "qr_prefix": "0000",
        "source_item": "78000-BKJ0-001-00",
        "source_bom": "BOM-78000-BKJ0-001-00-001",
    },
    {
        "item_code": "D52-H5810-02-00-80",
        "model_code": "D52-02",
        "qr_prefix": "0008",
        "source_item": "78000-D520-005-00",
        "source_bom": "BOM-78000-D520-005-00-001",
    },
    {
        "item_code": "D52-H5810-03-00-80",
        "model_code": "D52-03",
        "qr_prefix": "0008",
        "source_item": "78000-D520-005-00",
        "source_bom": "BOM-78000-D520-005-00-001",
    },
    {
        "item_code": "D52-H5810-04-00-80",
        "model_code": "D52-04",
        "qr_prefix": "0008",
        "source_item": "78000-D520-005-00",
        "source_bom": "BOM-78000-D520-005-00-001",
    },
    {
        "item_code": "DH7-H5810-00-00-80",
        "model_code": "DH7-00",
        "qr_prefix": "0020",
        "source_item": "78700-DH70-002-00",
        "source_bom": "BOM-78700-DH70-002-00-001",
    },
]

LEGACY_ITEMS = ["78000-BKJ0-001-00", "78000-D520-005-00", "78700-DH70-002-00"]


def ensure_model_custom_field():
    cf_name = "Item-custom_model_code"
    if not frappe.db.exists("Custom Field", cf_name):
        cf = frappe.get_doc({
            "doctype": "Custom Field",
            "dt": "Item",
            "fieldname": "custom_model_code",
            "label": "Model Code",
            "fieldtype": "Data",
            "insert_after": "item_name",
            "in_list_view": 1,
            "in_standard_filter": 1,
        })
        cf.insert(ignore_permissions=True)
        print("CREATED Custom Field:", cf_name)


def run():
    ensure_model_custom_field()

    for spec in FG_SPECS:
        code = spec["item_code"]
        src_item = frappe.get_doc("Item", spec["source_item"])

        if frappe.db.exists("Item", code):
            item = frappe.get_doc("Item", code)
        else:
            item = frappe.new_doc("Item")
            item.item_code = code

        item.item_name = "Communication Control Unit Assy"
        item.item_group = "CCU Finished Goods"
        item.stock_uom = src_item.stock_uom or "Pcs"
        item.is_stock_item = 1
        item.is_sales_item = 1
        item.is_purchase_item = 0
        item.include_item_in_manufacturing = 1
        item.has_serial_no = 1
        item.disabled = 0
        item.description = f"Communication Control Unit Assy ({spec['model_code']})"
        item.custom_model_code = spec["model_code"]
        item.custom_enable_qr_sn = 1
        item.custom_qr_length = src_item.get("custom_qr_length") or 24
        item.custom_sn_positions = src_item.get("custom_sn_positions") or "[8, 15, 21, 1, 13, 18, 7, 23, 3, 14, 11, 2, 17, 20]"
        item.custom_qr_prefix = spec["qr_prefix"]
        item.custom_curing_hours = src_item.get("custom_curing_hours") or 12.0
        if src_item.get("gst_hsn_code"):
            item.gst_hsn_code = src_item.gst_hsn_code
        if not item.taxes and src_item.get("taxes"):
            for tx in src_item.taxes:
                item.append("taxes", {
                    "item_tax_template": tx.item_tax_template,
                    "tax_category": tx.tax_category,
                    "valid_from": tx.valid_from,
                    "minimum_net_rate": tx.minimum_net_rate,
                    "maximum_net_rate": tx.maximum_net_rate,
                })

        # Customer Item Ref -> IYM
        item.set("customer_items", [])
        item.append("customer_items", {
            "customer_name": "IYM",
            "ref_code": code,
        })

        # Item Defaults
        if not item.item_defaults and src_item.item_defaults:
            for d in src_item.item_defaults:
                item.append("item_defaults", {
                    "company": d.company,
                    "default_warehouse": d.default_warehouse,
                })

        item.save(ignore_permissions=True)
        print("UPSERTED ITEM:", code, "| Model:", spec["model_code"], "| Prefix:", spec["qr_prefix"])

        # Create & submit default BOM if none active exists
        existing_bom = frappe.db.get_value(
            "BOM", {"item": code, "is_active": 1, "docstatus": 1}, "name"
        )
        if not existing_bom:
            src_bom = frappe.get_doc("BOM", spec["source_bom"])
            bom = frappe.new_doc("BOM")
            bom.item = code
            bom.company = src_bom.company
            bom.quantity = src_bom.quantity or 1
            bom.uom = item.stock_uom
            bom.is_active = 1
            bom.is_default = 1
            bom.with_operations = src_bom.with_operations
            bom.rm_cost_as_per = src_bom.rm_cost_as_per or "Valuation Rate"
            for row in src_bom.items:
                bom.append("items", {
                    "item_code": row.item_code,
                    "qty": row.qty,
                    "uom": row.uom,
                    "bom_no": row.bom_no,
                    "rate": row.rate,
                    "source_warehouse": row.source_warehouse,
                })
            if src_bom.with_operations and src_bom.operations:
                for op in src_bom.operations:
                    bom.append("operations", {
                        "operation": op.operation,
                        "workstation": op.workstation,
                        "time_in_mins": op.time_in_mins,
                        "hour_rate": op.hour_rate,
                    })
            bom.insert(ignore_permissions=True)
            bom.submit()
            frappe.db.set_value("Item", code, "default_bom", bom.name)
            print("CREATED & SUBMITTED BOM:", bom.name, "->", code)
        else:
            frappe.db.set_value("Item", code, "default_bom", existing_bom)
            print("BOM EXISTS:", existing_bom, "->", code)

    # Disable legacy FG items & deactivate their BOMs (non-destructive)
    for old_code in LEGACY_ITEMS:
        if frappe.db.exists("Item", old_code):
            frappe.db.set_value("Item", old_code, {"disabled": 1, "default_bom": None})
            old_boms = frappe.get_all("BOM", filters={"item": old_code, "is_active": 1}, pluck="name")
            for ob in old_boms:
                frappe.db.set_value("BOM", ob, {"is_active": 0, "is_default": 0})
            print("DISABLED LEGACY:", old_code, "BOMs deactivated:", old_boms)

    frappe.db.commit()
    frappe.clear_cache()


if __name__ == "__main__":
    sys.path.insert(0, "/home/frappe/frappe-bench/apps/frappe")
    frappe.init(site="frontend")
    frappe.connect()
    frappe.set_user("Administrator")
    run()
    frappe.destroy()
