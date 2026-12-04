"""Set purchase_uom, UOM Conversion Factor (SPQ), and min_order_qty on ERPNext Items."""

import sys
import openpyxl
import frappe


EXCEL_PATH = "/tmp/lt_spq.xlsx"

LABEL_ITEMS = ["11215-DH70-T00", "00000-9108-161", "11215-D800-T00"]

CHEMICAL_SPQ_KG = {
    "T1A01-03C3-010": 3.0,
    "T1A01-03C3-011": 1.0,
    "T1A01-03C3-012": 15.0,
}

MECH_BOX_SPQ = {
    "40006-F106-061": 560.0,
    "78001-D800-001": 1000.0,
}

PCB_RAW_MAP = {
    "63045-BWP0-001": "63045-BWP0-001",
    "63045-D800-000": "63045-D800-000-002",
}


def ensure_uom(name):
    if not frappe.db.exists("UOM", name):
        doc = frappe.get_doc({"doctype": "UOM", "uom_name": name, "enabled": 1})
        doc.insert(ignore_permissions=True)
        print("CREATED UOM:", name)


def set_item_uom_conversion(item, target_uom, factor):
    found = False
    for row in item.uoms:
        if row.uom == target_uom:
            row.conversion_factor = factor
            found = True
            break
    if not found:
        item.append("uoms", {"uom": target_uom, "conversion_factor": factor})


def run():
    ensure_uom("Cassette")
    ensure_uom("Reel")
    ensure_uom("Box")
    ensure_uom("Kg")

    wb = openpyxl.load_workbook(EXCEL_PATH, data_only=True)
    ws = wb["Sheet1"]

    updated = 0
    for r in range(2, ws.max_row + 1):
        pn = ws.cell(r, 2).value
        spq = ws.cell(r, 4).value
        if not pn:
            continue
        raw_code = str(pn).strip()
        item_code = PCB_RAW_MAP.get(raw_code, raw_code)
        if not frappe.db.exists("Item", item_code):
            continue

        item = frappe.get_doc("Item", item_code)
        if item.item_group == "E-Parts" and isinstance(spq, (int, float)) and spq > 0:
            item.purchase_uom = "Reel"
            set_item_uom_conversion(item, "Reel", float(spq))
            item.save(ignore_permissions=True)
            updated += 1
        elif item_code in MECH_BOX_SPQ:
            item.purchase_uom = "Box"
            set_item_uom_conversion(item, "Box", MECH_BOX_SPQ[item_code])
            item.save(ignore_permissions=True)
            updated += 1
        elif item_code in CHEMICAL_SPQ_KG:
            item.purchase_uom = "Kg"
            set_item_uom_conversion(item, "Kg", 1000.0)
            item.min_order_qty = CHEMICAL_SPQ_KG[item_code] * 1000.0  # in stock_uom (Gram)
            item.save(ignore_permissions=True)
            updated += 1
        elif item.item_group == "Panel PCB Raw" and isinstance(spq, (int, float)) and spq > 0:
            item.purchase_uom = "Panel"
            item.min_order_qty = float(spq) / 16.0  # 2400 Pcs = 150 Panel
            item.save(ignore_permissions=True)
            updated += 1

    # 3 Label Brother items: 1 Cassette = 97 Pcs
    for lbl_code in LABEL_ITEMS:
        if frappe.db.exists("Item", lbl_code):
            item = frappe.get_doc("Item", lbl_code)
            item.purchase_uom = "Cassette"
            set_item_uom_conversion(item, "Cassette", 97.0)
            item.save(ignore_permissions=True)
            updated += 1
            print("UPDATED LABEL:", lbl_code, "-> 1 Cassette = 97 Pcs")

    # 2 Subcontracted PCB Assy Panel items for TSMT: Purchase UOM = Pcs (16 Pcs = 1 Panel -> 0.0625)
    for panel_code in ["62045-BWP0-001-PANEL", "62045-D800-002-PANEL"]:
        if frappe.db.exists("Item", panel_code):
            item = frappe.get_doc("Item", panel_code)
            item.purchase_uom = "Pcs"
            set_item_uom_conversion(item, "Pcs", 0.0625)
            item.save(ignore_permissions=True)
            updated += 1
            print("UPDATED TSMT PANEL:", panel_code, "-> Purchase UOM = Pcs (16 Pcs = 1 Panel)")

    frappe.db.commit()
    frappe.clear_cache()
    print("TOTAL ITEMS UPDATED WITH PURCHASE UOM / SPQ:", updated)


if __name__ == "__main__":
    sys.path.insert(0, "/home/frappe/frappe-bench/apps/frappe")
    frappe.init(site="frontend")
    frappe.connect()
    frappe.set_user("Administrator")
    run()
    frappe.destroy()
