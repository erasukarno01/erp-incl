"""Import Opening Stock per 04-12-2026 from Inventory Form Excel into Material Warehouse - INCL."""

import sys
import openpyxl
import frappe


EXCEL_PATH = "/tmp/inv_04_12_2026.xlsx"
COMPANY = "CHAO LONG INDIA PRIVATE LIMITED"
WAREHOUSE = "Material Warehouse - INCL"
POSTING_DATE = "2026-12-04"

ITEM_CODE_MAP = {
    "63045-BWP0-001": "62045-BWP0-001",
    "63045-D800-000": "62045-D800-002",
}

KG_TO_GRAM_ITEMS = {
    "T1A01-03C3-010",
    "T1A01-03C3-011",
    "T1A01-03C3-012",
}


def run():
    existing = frappe.db.get_value(
        "Stock Reconciliation",
        {"posting_date": POSTING_DATE, "purpose": "Opening Stock", "docstatus": 1},
        "name",
    )
    if existing:
        print("ALREADY IMPORTED:", existing)
        return

    wb = openpyxl.load_workbook(EXCEL_PATH, data_only=True)
    ws = wb["Sheet1"]

    sr = frappe.new_doc("Stock Reconciliation")
    sr.company = COMPANY
    sr.purpose = "Opening Stock"
    sr.posting_date = POSTING_DATE
    sr.posting_time = "08:00:00"
    sr.set_posting_time = 1

    temp_opening = frappe.db.get_value(
        "Account",
        {"company": COMPANY, "account_type": "Temporary", "is_group": 0},
        "name",
    )
    if temp_opening:
        sr.expense_account = temp_opening

    count = 0
    for r in range(2, ws.max_row + 1):
        pn = ws.cell(r, 2).value
        stk = ws.cell(r, 7).value
        if not pn or stk is None:
            continue

        raw_code = str(pn).strip()
        item_code = ITEM_CODE_MAP.get(raw_code, raw_code)

        if raw_code in KG_TO_GRAM_ITEMS:
            # Excel value is like "4.38 Kg", "17 Kg", "78 Kg"
            num_str = str(stk).upper().replace("KG", "").strip()
            qty = float(num_str) * 1000.0
        else:
            qty = float(stk)

        sr.append(
            "items",
            {
                "item_code": item_code,
                "warehouse": WAREHOUSE,
                "qty": qty,
                "valuation_rate": 1.0,
            },
        )
        count += 1

    sr.insert(ignore_permissions=True)
    sr.submit()
    frappe.db.commit()
    print(f"SUBMITTED Stock Reconciliation: {sr.name} | Items: {count} | Total Amount: {sr.difference_amount}")


if __name__ == "__main__":
    sys.path.insert(0, "/home/frappe/frappe-bench/apps/frappe")
    frappe.init(site="frontend")
    frappe.connect()
    frappe.set_user("Administrator")
    run()
    frappe.destroy()
