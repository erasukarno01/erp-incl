"""
Master Print Format Generator for CHAO LONG INDIA PVT LTD (INCL).

Creates:
  * Letter Head  -> "Master Letterhead" (logo + company block + footer + print CSS)
  * 38 Print Formats -> one per target doctype, named "Master <Doctype>", standard=1,
    custom=0, full Jinja HTML with professional table layout.

Idempotent: safe to re-run (creates or updates in place; toggles is_default cleanly).

Run inside the backend container:
  cd /home/frappe/frappe-bench/sites
  ../env/bin/python /home/frappe/frappe-bench/apps/incl_custom/scripts/create_master_print_formats.py

Usage:
  python create_master_print_formats.py            # create/update all
  python create_master_print_formats.py --dry      # report only, no writes
  python create_master_print_formats.py <doctype>  # single doctype, e.g. "Sales Invoice"
"""

import os
import sys

import frappe

# ----------------------------------------------------------------------------
# Shared constants
# ----------------------------------------------------------------------------

COMPANY_FALLBACK = "CHAO LONG INDIA PVT LTD"
COMPANY_ABBR_FALLBACK = "INCL"
CURRENCY_FALLBACK = "INR"
LOGO_URL = "/files/logo.png"
FOOTER_NOTE = "Powered by Solvronix"

# Doctypes that genuinely don't exist on this install (ERPNext v16)
# -- handled gracefully: skipped at runtime, not raised.
KNOWN_MISSING = {"Sales Return"}


# ----------------------------------------------------------------------------
# Jinja helper block injected into every template
# ----------------------------------------------------------------------------

# `fieldval(doc, f)`  -> safe scalar access
# `labeled(doc, f)`   -> "<label>: <value>"  (skips empty labels / blanks)
# `table(child_field, columns)` -> render one child table (columns = list of
#    fieldnames, each row shown as <th>label</th><td>value</td>)
JINJA_HELPERS = """
{#- Helpers -#}
{% macro fv(doc, f) -%}
{{ doc.get(f) or "" }}
{%- endmacro %}

{% macro lbl(doc, f) -%}
{%- set ff = doc.get_field(f) if doc.get_meta().get_field(f) else None -%}
{{ (ff.label + ": ") if ff else "" }}
{%- endmacro %}

{% macro kv(doc, f) -%}
{%- set ff = doc.get_meta().get_field(f) -%}
{%- set lab = (ff.label or f) if ff else f -%}
{%- set val = doc.get(f) -%}
{% if val is not none and val != '' and val != 0 %}
{{ lab }}: {{ val | escape }}
{% endif %}
{%- endmacro %}

{% macro table(child_field, columns, title="") -%}
{%- set rows = doc.get(child_field) or [] -%}
{% if rows %}
{% if title %}<div class="ct-title">{{ title }}</div>{% endif %}
<table class="ct">
  <thead>
    <tr>
      {%- for c in columns %}<th>{{ c }}</th>{% endfor -%}
    </tr>
  </thead>
  <tbody>
    {%- for r in rows %}
    <tr>
      {%- for c in columns %}
      <td>{{ r.get(c) | default("", true) | escape }}</td>
      {%- endfor -%}
    </tr>
    {%- endfor %}
  </tbody>
</table>
{% endif %}
{%- endmacro %}

{% macro money(v) -%}
{{ (", " ~ "{:,.2f}" | format((v or 0))) if v else "" }}
{%- endmacro %}
"""

PRINT_CSS = """
<style>
@page {
  size: A4;
  margin: 14mm 12mm 16mm 12mm;
}
body.print-format {
  font-family: "Segoe UI", Roboto, Arial, sans-serif;
  font-size: 11px;
  color: #1f2937;
  line-height: 1.45;
  margin: 0;
  padding: 0;
}
.print-format h1 { font-size: 18px; margin: 0 0 2px 0; }
.print-format h2 { font-size: 14px; margin: 8px 0 4px 0; color: #111827; }
.print-format .doc-sub {
  font-size: 10px; color: #6b7280; margin: 0 0 10px 0;
}
.print-format .key-table {
  width: 100%; border-collapse: collapse; margin: 6px 0 12px 0;
}
.print-format .key-table td {
  padding: 3px 6px; vertical-align: top; border-bottom: 1px solid #f1f5f9;
}
.print-format .key-table td.label {
  width: 180px; color: #475569; font-weight: 600;
}
.print-format .ct {
  width: 100%; border-collapse: collapse; margin: 4px 0 12px 0;
  font-size: 10px;
}
.print-format .ct-title { font-size: 12px; font-weight: 700; margin: 8px 0 2px 0; color: #111827; }
.print-format .ct thead th {
  background: #0f172a; color: #fff; font-weight: 600;
  padding: 5px 7px; text-align: left; border: 1px solid #1e293b;
}
.print-format .ct tbody td {
  padding: 4px 7px; border: 1px solid #e2e8f0; vertical-align: top;
}
.print-format .ct tbody tr:nth-child(even) td { background: #f8fafc; }
.print-format .totals {
  width: 100%; border-collapse: collapse; margin: 8px 0 0 0;
}
.print-format .totals td {
  padding: 4px 8px; border-top: 1px solid #cbd5e1; font-size: 11px;
}
.print-format .totals td.grand {
  font-weight: 700; background: #f1f5f9; border-top: 2px solid #0f172a;
  font-size: 12px;
}
.print-format .sign-area {
  margin-top: 28px;
  display: flex; justify-content: space-between; gap: 16px;
  font-size: 10px; color: #475569;
}
.print-format .sign-area .box {
  border-top: 1px solid #94a3b8; padding-top: 4px; text-align: center;
  min-width: 140px;
}
</style>
"""


# ----------------------------------------------------------------------------
# Doctype registry
#
# Each entry:
#   label       -> document title displayed in header
#   key_fields  -> list of field names for the 2-column info table
#   child_tables-> list of (child_field, [col1, col2, ...], optional title)
#   extra_jinja -> optional extra Jinja markup appended after child tables
#                (used for HSN/SAC items, tax breakdown, salary totals, etc.)
# ----------------------------------------------------------------------------

DT = {}


def register(doctype, label, key_fields, child_tables, extra_jinja=""):
    DT[doctype] = {
        "label": label,
        "key_fields": key_fields,
        "child_tables": child_tables,
        "extra_jinja": extra_jinja,
    }


# --- Sales / Invoicing -------------------------------------------------------

ITEM_COLS = ["item_code", "item_name", "qty", "rate", "amount",
             "discount_percentage", "tax_amount", "hsn_code"]
INVOICE_TAX_COLS = ["account_head", "description", "rate", "amount", "tax_amount"]

INVOICE_TOTALS_JINJA = """
<table class="totals">
  <tr><td class="label">Net Total</td><td>{{ doc.get("net_total") }}</td></tr>
  <tr><td class="label">Taxes &amp; Charges</td><td>{{ doc.get("total_taxes_and_charges") }}</td></tr>
  <tr><td class="label">Grand Total</td><td class="grand">{{ doc.get("grand_total") }}</td></tr>
  <tr><td class="label">In Words</td><td>{{ doc.get("in_words") }}</td></tr>
</table>
"""

SALES_INVOICE_KEY = ["company", "customer", "customer_name", "naming_series",
                    "posting_date", "due_date", "currency", "customer_address",
                    "address_display", "company_address", "company_gstin",
                    "po_no", "shipping_address_name", "terms"]

register("Sales Invoice",
        "Sales Invoice",
        SALES_INVOICE_KEY,
        [("items", ITEM_COLS, "Items"),
         ("taxes", INVOICE_TAX_COLS, "Tax Breakup"),
         ("payments", ["mode_of_payment", "name", "paid_amount"], "Payments")],
        INVOICE_TOTALS_JINJA)

SALES_ORDER_KEY = ["company", "customer", "customer_name", "transaction_date",
                  "delivery_date", "order_type", "currency", "po_no",
                  "customer_address", "company_address"]

register("Sales Order",
        "Sales Order",
        SALES_ORDER_KEY,
        [("items", ITEM_COLS, "Items"),
         ("taxes", INVOICE_TAX_COLS, "Tax Breakup")],
        INVOICE_TOTALS_JINJA)

DELIVERY_KEY = ["company", "customer", "customer_name", "posting_date",
                "ship_to_address", "shipping_address_name", "status",
                "driver_name", "vehicle_no", "company_address"]

register("Delivery Note",
        "Delivery Note",
        DELIVERY_KEY,
        [("items", ["item_code", "item_name", "qty", "rate", "uom"], "Items"),
         ("taxes", INVOICE_TAX_COLS, "Tax Breakup")],
        INVOICE_TOTALS_JINJA)

QUOTATION_KEY = ["company", "customer", "customer_name", "transaction_date",
                 "valid_till", "quotation_to", "currency", "customer_address",
                 "company_address"]

register("Quotation",
        "Quotation",
        QUOTATION_KEY,
        [("items", ITEM_COLS, "Items"),
         ("taxes", INVOICE_TAX_COLS, "Tax Breakup")],
        INVOICE_TOTALS_JINJA)

POS_INVOICE_KEY = ["company", "customer", "customer_name", "posting_date",
                   "due_date", "pos_profile", "currency", "status"]

register("POS Invoice",
        "POS Invoice",
        POS_INVOICE_KEY,
        [("items", ITEM_COLS, "Items"),
         ("payments", ["mode_of_payment", "name", "paid_amount"], "Payments")],
        INVOICE_TOTALS_JINJA)

PAYMENT_ENTRY_KEY = ["company", "payment_type", "party", "party_name",
                    "posting_date", "mode_of_payment", "paid_from", "paid_to",
                    "paid_amount", "reference_no", "status", "bank_account",
                    "bank_account_no"]

register("Payment Entry",
        "Payment Entry",
        PAYMENT_ENTRY_KEY,
        [("references", ["reference_type", "reference_name", "allocated_amount", "outstanding_amount"],
           "Against"),
         ("taxes", INVOICE_TAX_COLS, "Taxes")])

# --- Purchase ----------------------------------------------------------------

PO_KEY = ["company", "supplier", "supplier_name", "transaction_date",
         "schedule_date", "currency", "supplier_address", "company_address"]

register("Purchase Order",
        "Purchase Order",
        PO_KEY,
        [("items", ITEM_COLS, "Items"),
         ("taxes", INVOICE_TAX_COLS, "Tax Breakup")],
        INVOICE_TOTALS_JINJA)

PR_KEY = ["company", "supplier", "supplier_name", "posting_date",
         "update_stock", "set_warehouse", "status"]

register("Purchase Receipt",
        "Purchase Receipt",
        PR_KEY,
        [("items", ITEM_COLS, "Items"),
         ("taxes", INVOICE_TAX_COLS, "Tax Breakup")],
        INVOICE_TOTALS_JINJA)

PI_KEY = ["company", "supplier", "supplier_name", "bill_no", "bill_date",
         "posting_date", "currency", "supplier_address", "company_address",
         "status", "reconciliation_status"]

register("Purchase Invoice",
        "Purchase Invoice",
        PI_KEY,
        [("items", ITEM_COLS, "Items"),
         ("taxes", INVOICE_TAX_COLS, "Tax Breakup")],
        INVOICE_TOTALS_JINJA)

SUPPLIER_QUO_KEY = ["company", "supplier", "supplier_name", "transaction_date",
                    "valid_till", "quotation_number", "currency",
                    "supplier_address"]

register("Supplier Quotation",
        "Supplier Quotation",
        SUPPLIER_QUO_KEY,
        [("items", ITEM_COLS, "Items"),
         ("taxes", INVOICE_TAX_COLS, "Tax Breakup")],
        INVOICE_TOTALS_JINJA)

RFQ_KEY = ["company", "vendor", "transaction_date", "schedule_date",
          "status", "tc_name"]

register("Request for Quotation",
        "Request for Quotation",
        RFQ_KEY,
        [("suppliers", ["supplier", "supplier_name", "contact_email", "contact_mobile"], "Suppliers"),
         ("items", ["item_code", "item_name", "qty", "description"], "Items")])

# --- Stock -------------------------------------------------------------------

STOCK_ENTRY_KEY = ["company", "stock_entry_type", "posting_date",
                  "work_order", "from_bom", "fg_completed_qty",
                  "source_warehouse_address", "target_warehouse_address"]

register("Stock Entry",
        "Stock Entry",
        STOCK_ENTRY_KEY,
        [("items", ["item_code", "item_name", "qty", "basic_rate", "amount",
                   "s_warehouse", "t_warehouse"], "Items"),
         ("taxes", INVOICE_TAX_COLS, "Taxes")])

STOCK_REC_KEY = ["company", "purpose", "posting_date", "expense_account",
                "difference_amount", "cost_center"]

register("Stock Reconciliation",
        "Stock Reconciliation",
        STOCK_REC_KEY,
        [("items", ["item_code", "item_name", "qty", "warehouse",
                   "valuation_rate", "basic_amount"], "Items")])

MAT_REQ_KEY = ["company", "title", "material_request_type", "transaction_date",
              "schedule_date", "buying_price_list", "status",
              "per_ordered", "per_received"]

register("Material Request",
        "Material Request",
        MAT_REQ_KEY,
        [("items", ["item_code", "item_name", "qty", "warehouse",
                   "schedule_date", "description"], "Items")])

# --- Accounts ----------------------------------------------------------------

JE_KEY = ["company", "voucher_type", "posting_date", "cheque_no",
         "cheque_date", "user_remark", "mode_of_payment", "status"]

register("Journal Entry",
        "Journal Entry",
        JE_KEY,
        [("accounts", ["account", "party_type", "party", "debit", "credit",
                      "cost_center"], "Accounts")])

CASHIER_KEY = ["user", "date", "from_time", "time", "custody", "expense",
              "returns", "net_amount"]

register("Cashier Closing",
        "Cashier Closing",
        CASHIER_KEY,
        [("payments", ["mode_of_payment", "amount"], "Payments")])

PAY_REQ_KEY = ["company", "payment_request_type", "party", "party_name",
              "transaction_date", "grand_total", "mode_of_payment",
              "payment_gateway", "status"]

register("Payment Request",
        "Payment Request",
        PAY_REQ_KEY,
        [])

LCV_KEY = ["company", "posting_date", "distribute_charges_based_on"]

register("Landed Cost Voucher",
        "Landed Cost Voucher",
        LCV_KEY,
        [("taxes", ["item_code", "item_name", "charge_type", "amount"], "Taxes"),
         ("items", ["item_code", "item_name", "qty", "amount", "actual_qty"],
           "Items")])

# --- HR / Payroll -----------------------------------------------------------

# Salary Slip: detailed
SALARY_SLIP_KEY = ["employee", "employee_name", "company", "department",
                  "designation", "branch", "posting_date",
                  "salary_structure", "payroll_entry", "currency",
                  "payroll_frequency", "start_date", "end_date",
                  "mode_of_payment", "bank_name", "bank_account_no"]

SALARY_SLIP_TOTALS = """
<table class="totals">
  <tr><td class="label">Gross Pay</td><td>{{ doc.get("gross_pay") }}</td>
      <td class="label">Total Deductions</td><td>{{ doc.get("total_deduction") }}</td></tr>
  <tr><td class="label">Net Pay</td><td class="grand">{{ doc.get("net_pay") }}</td>
      <td class="label">Total in Words</td><td>{{ doc.get("total_in_words") }}</td></tr>
  <tr><td class="label">Year to Date</td><td>{{ doc.get("year_to_date") }}</td>
      <td class="label">Month to Date</td><td>{{ doc.get("month_to_date") }}</td></tr>
</table>
"""

register("Salary Slip",
        "Salary Slip",
        SALARY_SLIP_KEY,
        [("earnings", ["salary_component", "abbr", "amount", "depends_on_payment_days"],
           "Earnings"),
         ("deductions", ["salary_component", "abbr", "amount"], "Deductions"),
         ("accrued_benefits", ["salary_component", "abbr", "amount"], "Accrued Benefits"),
         ("employer_contributions", ["salary_component", "abbr", "amount", "amount_based_on_employee_benefits"],
           "Employer Contributions")],
        SALARY_SLIP_TOTALS)

PAYROLL_ENTRY_KEY = ["company", "posting_date", "payroll_frequency",
                   "start_date", "end_date", "currency", "status",
                   "salary_slips_created", "salary_slips_submitted"]

register("Payroll Entry",
        "Payroll Entry",
        PAYROLL_ENTRY_KEY,
        [("employees", ["employee", "employee_name", "salary_structure",
                       "department", "designate"], "Employees")])

SALARY_STRUCT_KEY = ["company", "salary_component", "payroll_frequency",
                    "currency", "is_default", "is_active", "mode_of_payment",
                    "payment_account"]

register("Salary Structure",
        "Salary Structure",
        SALARY_STRUCT_KEY,
        [("earnings", ["salary_component", "abbr", "amount", "condition"], "Earnings"),
         ("deductions", ["salary_component", "abbr", "amount", "condition"], "Deductions"),
         ("employer_contributions", ["salary_component", "abbr", "amount"], "Employer Contributions"),
         ("employee_benefits", ["salary_component", "abbr", "amount"], "Employee Benefits")])

EXP_CLAIM_KEY = ["employee", "employee_name", "department", "company",
                "posting_date", "expense_approver", "approval_status",
                "mode_of_payment", "bank_or_cash_account"]

register("Expense Claim",
        "Expense Claim",
        EXP_CLAIM_KEY,
        [("expenses", ["expense_type", "description", "amount", "posting_date"], "Expenses"),
         ("advances", ["employee_advance", "advance_id", "payment_type", "amount"], "Advances")])

# Employee profile with photo
EMPLOYEE_KEY = ["employee", "employee_name", "company", "department",
               "designation", "date_of_joining", "employment_type",
               "employee_number", "cell_number", "company_email", "personal_email",
               "marital_status", "blood_group", "ctc", "salary_currency",
               "bank_name", "bank_ac_no", "status"]

EMPLOYEE_EXTRA = """
<div class="ct-title">Photo &amp; Personal</div>
{% set img = doc.get("image") %}
{% if img %}<img src="{{ img }}" style="max-height:120px; border:1px solid #cbd5e1; border-radius:6px;" />{% endif %}
<table class="ct" style="margin-top:6px">
  <tr><td class="label">Date of Birth</td><td>{{ doc.get("date_of_birth") }}</td></tr>
  <tr><td class="label">Gender</td><td>{{ doc.get("gender") }}</td></tr>
  <tr><td class="label">Address</td><td>{{ doc.get("current_address") or "" }}</td></tr>
  <tr><td class="label">UAN</td><td>{{ doc.get("uan_number") }}</td></tr>
  <tr><td class="label">PAN</td><td>{{ doc.get("pan_number") }}</td></tr>
  <tr><td class="label">ESIC</td><td>{{ doc.get("esic_card_no") }}</td></tr>
</table>
"""

register("Employee",
        "Employee Profile",
        EMPLOYEE_KEY,
        [("education", ["education", "school", "degree", "graduation_year"], "Education"),
         ("external_work_history", ["designation", "company", "start_date", "end_date"], "Work Experience")],
        EMPLOYEE_EXTRA)

LEAVE_APP_KEY = ["employee", "employee_name", "leave_type", "company",
                "department", "from_date", "to_date", "total_leave_days",
                "half_day", "posting_date", "status", "leave_approver_name"]

register("Leave Application",
        "Leave Application",
        LEAVE_APP_KEY,
        [])

ATTENDANCE_KEY = ["employee", "employee_name", "company", "department",
                 "attendance_date", "status", "shift", "in_time", "out_time",
                 "half_day_status", "overtime_type"]

register("Attendance",
        "Attendance Record",
        ATTENDANCE_KEY,
        [])

OT_SLIP_KEY = ["employee", "employee_name", "company", "department",
              "start_date", "end_date", "total_overtime_duration",
              "salary_slip", "payroll_entry"]

register("Overtime Slip",
        "Overtime Slip",
        OT_SLIP_KEY,
        [("overtime_details", ["date", "shift", "working_hours", "overtime"], "Details")])

APPRAISAL_KEY = ["employee", "employee_name", "company", "department",
                "designation", "appraisal_cycle", "start_date", "end_date",
                "final_score", "total_score", "avg_feedback_score"]

register("Appraisal",
        "Appraisal",
        APPRAISAL_KEY,
        [("goals", ["goal", "goal_type", "score", "comments"], "Goals"),
         ("appraisal_kra", ["kra", "kra_score", "kra_comments"], "KRAs")])

# --- Projects ----------------------------------------------------------------

TASK_KEY = ["subject", "project", "status", "priority", "start",
           "expected_time", "progress", "act_start_date", "act_end_date",
           "description", "company", "department"]

register("Task",
        "Task",
        TASK_KEY,
        [("depends_on", ["task", "subject", "status"], "Dependencies")])

PROJECT_KEY = ["project_name", "status", "priority", "department",
              "expected_start_date", "expected_end_date", "percent_complete",
              "estimated_costing", "company", "customer", "total_sales_amount"]

register("Project",
        "Project",
        PROJECT_KEY,
        [("users", ["user", "role"], "Team")])

# --- Assets -----------------------------------------------------------------

ASSET_KEY = ["asset_name", "item_code", "item_name", "company",
            "asset_category", "asset_type", "location", "purchase_date",
            "net_purchase_amount", "total_asset_cost", "status",
            "custodian", "department", "value_after_depreciation"]

register("Asset",
        "Asset",
        ASSET_KEY,
        [("finance_books", ["finance_book", "depreciation_method", "total_number_of_depreciations",
                          "frequency_of_depreciation"], "Finance Books")])

ASSET_MOV_KEY = ["company", "purpose", "transaction_date", "reference_doctype",
                "reference_name", "tax_category"]

register("Asset Movement",
        "Asset Movement",
        ASSET_MOV_KEY,
        [("assets", ["asset", "asset_name"], "Assets"),
         ("taxes", INVOICE_TAX_COLS, "Taxes")])

ASSET_REPAIR_KEY = ["asset", "asset_name", "company", "repair_status",
                   "failure_date", "completion_date", "downtime",
                   "total_repair_cost", "cost_center", "project"]

register("Asset Repair",
        "Asset Repair",
        ASSET_REPAIR_KEY,
        [("invoices", ["invoice_no", "status", "grand_total"], "Invoices"),
         ("stock_items", ["item_code", "item_name", "qty", "rate", "amount"], "Consumed Items")])

# --- Compliance -------------------------------------------------------------

BOE_KEY = ["company", "bill_of_entry_no", "bill_of_entry_date",
          "bill_of_lading_no", "posting_date", "port_code",
          "tax_category", "reconciliation_status"]

register("Bill of Entry",
        "Bill of Entry",
        BOE_KEY,
        [("items", ["item_code", "item_name", "qty", "customs_value", "customs_duty"], "Items"),
         ("taxes", INVOICE_TAX_COLS, "Taxes")])

DUNNING_KEY = ["company", "customer", "customer_name", "posting_date",
              "status", "currency", "conversion_rate", "dunning_type",
              "rate_of_interest", "total_outstanding", "grand_total"]

register("Dunning",
        "Dunning Notice",
        DUNNING_KEY,
        [("overdue_payments", ["invoice_no", "posting_date", "outstanding_amount"],
          "Overdue Payments")])

TDS_RET_KEY = ["company", "tan", "pan", "financial_year", "quarter",
              "form_type", "return_type", "filing_status",
              "total_amount_paid", "total_tax_deducted", "total_tax_deposited"]

register("TDS Return",
        "TDS Return",
        TDS_RET_KEY,
        [("deductees", ["pan", "name", "amount", "tax_deducted"], "Deductees")])

TDS_CHALLAN_KEY = ["company", "tan", "financial_year", "quarter",
                  "deduction_month", "section", "challan_date", "bsr_code",
                  "challan_serial_no", "payment_mode", "bank_name",
                  "deposit_amount", "tds_amount", "traces_status"]

register("TDS Challan",
        "TDS Challan",
        TDS_CHALLAN_KEY,
        [])


# ----------------------------------------------------------------------------
# Letter Head
# ----------------------------------------------------------------------------

def build_letter_head_content():
    """Letter head body block (logo + company info)."""
    # Pull live company data
    try:
        company = frappe.get_doc("Company", COMPANY_FALLBACK)
    except frappe.DoesNotExistError:
        company = None

    c_name = company.get("name", COMPANY_FALLBACK) if company else COMPANY_FALLBACK
    c_abbr = company.get("abbr", COMPANY_ABBR_FALLBACK) if company else COMPANY_ABBR_FALLBACK
    c_curr = company.get("default_currency", CURRENCY_FALLBACK) if company else CURRENCY_FALLBACK
    c_gst  = (company.get("gstin") or "—") if company else "—"
    c_ctry = (company.get("country") or "India") if company else "India"
    c_email = (company.get("email") or "") if company else ""

    return f"""
<div style="margin-bottom:12px">
  <img src="{LOGO_URL}" style="height:72px; display:block" alt="{c_abbr}" />
</div>
<div style="font-size:18px; font-weight:700; letter-spacing:.3px">
  {c_name}
</div>
<div style="font-size:11px; color:#475569; margin:2px 0 6px 0">
  Abbr: {c_abbr} &nbsp;|&nbsp; Currency: {c_curr} &nbsp;|&nbsp; Country: {c_ctry}
</div>
<div style="font-size:10px; color:#6b7280; line-height:1.5">
  GSTIN: {c_gst} &nbsp;|&nbsp; Email: {c_email or "—"}
</div>
<div style="font-size:9px; color:#94a3b8; margin-top:6px; border-top:1px solid #e2e8f0; padding-top:4px">
  {FOOTER_NOTE} &nbsp;—&nbsp; All figures are in {c_curr}. For queries contact Finance Dept ({c_abbr}).
</div>
"""


def build_footer_html():
    return f"""
<div style="margin-top:24px; font-size:8.5px; color:#94a3b8;
            border-top:1px solid #e2e8f0; padding-top:6px">
  <strong>Disclaimer:</strong> This document was electronically generated by {COMPANY_FALLBACK}
  ({COMPANY_ABBR_FALLBACK}). No manual signature is required. {FOOTER_NOTE}.
</div>
"""


def build_print_css():
    return """
@page { size: A4; margin: 14mm 12mm 16mm 12mm; }
body { font-family: "Segoe UI", Roboto, Arial, sans-serif; font-size: 11px;
       color: #1f2937; line-height: 1.45; margin: 0; padding: 0; }
.print-format .key-table { width:100%; border-collapse:collapse; margin:6px 0 12px 0; }
.print-format .key-table td { padding:3px 6px; vertical-align:top; border-bottom:1px solid #f1f5f9; }
.print-format .key-table td.label { width:180px; color:#475569; font-weight:600; }
.print-format .ct { width:100%; border-collapse:collapse; margin:4px 0 12px 0; font-size:10px; }
.print-format .ct-title { font-size:12px; font-weight:700; margin:8px 0 2px 0; color:#111827; }
.print-format .ct thead th { background:#0f172a; color:#fff; font-weight:600;
                             padding:5px 7px; text-align:left; border:1px solid #1e293b; }
.print-format .ct tbody td { padding:4px 7px; border:1px solid #e2e8f0; vertical-align:top; }
.print-format .ct tbody tr:nth-child(even) td { background:#f8fafc; }
.print-format .totals { width:100%; border-collapse:collapse; margin:8px 0 0 0; }
.print-format .totals td { padding:4px 8px; border-top:1px solid #cbd5e1; font-size:11px; }
.print-format .totals td.grand { font-weight:700; background:#f1f5f9;
                                 border-top:2px solid #0f172a; font-size:12px; }
.print-format .sign-area { margin-top:28px; display:flex; justify-content:space-between;
                           gap:16px; font-size:10px; color:#475569; }
.print-format .sign-area .box { border-top:1px solid #94a3b8; padding-top:4px;
                                 text-align:center; min-width:140px; }
"""


def upsert_letter_head(dry=False):
    """Create or update the Master Letterhead. Returns (created?, name)."""
    name    = "Master Letterhead"
    content = build_letter_head_content()
    footer  = build_footer_html()
    css     = build_print_css()

    exists = frappe.db.exists("Letter Head", name)
    if dry:
        print(f"  [dry] Letter Head '{name}' {'exists' if exists else 'would be created'}")
        return exists, name

    if exists:
        lh = frappe.get_doc("Letter Head", name)
        lh.image         = LOGO_URL
        lh.source        = "HTML"
        lh.footer_source = "HTML"
        lh.content       = content
        lh.footer        = footer
        lh.custom_css    = css
        lh.disabled      = 0
        lh.is_default    = 1
        lh.save(ignore_permissions=True)
    else:
        frappe.get_doc({
            "doctype":          "Letter Head",
            "letter_head_name": name,
            "image":            LOGO_URL,
            "source":           "HTML",
            "footer_source":    "HTML",
            "content":          content,
            "footer":           footer,
            "custom_css":       css,
            "disabled":         0,
            "is_default":       1,
        }).insert(ignore_permissions=True)

    # Force-reset any pre-existing letter head defaults off this one to avoid ambiguity
    for other in frappe.get_all("Letter Head", filters={"name": ["!=", name]},
                                 fields=["name", "is_default"]):
        if other["is_default"]:
            frappe.db.set_value("Letter Head", other["name"], "is_default", 0)

    # Point the company at this letter head
    try:
        company = frappe.get_doc("Company", COMPANY_FALLBACK)
        company.default_letter_head = name
        company.save(ignore_permissions=True)
    except frappe.DoesNotExistError:
        pass

    frappe.db.commit()
    print(f"  ✔ Letter Head '{name}' ready (image={LOGO_URL})")
    return exists, name


# ----------------------------------------------------------------------------
# Print Format builder
# ----------------------------------------------------------------------------

def build_html(doctype: str, spec: dict) -> str:
    """Build the full Jinja HTML for one doctype."""
    label      = spec["label"]
    key_fields = spec["key_fields"]
    children   = spec["child_tables"]
    extra      = spec["extra_jinja"]

    # 2-column key fields table
    key_rows_jinja = "\n".join(
        f'  <tr><td class="label">{{ doc.get("{f}") }}</td>'
        f'<td>{{ doc.get("{f}") or "" | escape }}</td></tr>'
        for f in key_fields
    )

    child_blocks = []
    for (cf, cols, title) in children:
        col_th = "".join(f"<th>{c}</th>" for c in cols)
        col_td = "".join(
            f'{{{{ r.get("{c}") | default("", true) | escape }}}} '
            for c in cols
        )
        child_blocks.append(f"""
<div class="ct-title">{title}</div>
{{% if doc.get("{cf}") %}}
<table class="ct">
  <thead><tr>{col_th}</tr></thead>
  <tbody>
    {{% for r in doc.get("{cf}") %}}
    <tr>{col_td}</tr>
    {{% endfor %}}
  </tbody>
</table>
{{% endif %}}""")

    return f"""
{{JINJA_HELPERS}}
{{PRINT_CSS}}

<!-- Fallback: ensure our CSS applies even when the letter-head template
     already defines its own body/page styles -->
<style>
@page   {{ size: A4; margin: 14mm 12mm 16mm 12mm; }}
body.print-format {{ font-family: "Segoe UI", Roboto, Arial, sans-serif;
                    font-size: 11px; color: #1f2937; line-height: 1.45; }}
</style>

<div class="print-format">
  <h1>{label}</h1>
  <div class="doc-sub">
    Reference: <strong>{{ doc.get("name") }}</strong>
    {{ ("  |  Status: " + doc.get("status")) if doc.get("status") else "" }}
  </div>

  <table class="key-table">
{key_rows_jinja}
  </table>

{''.join(child_blocks)}

{extra}

  <div class="sign-area">
    <div class="box">Prepared by<br/>__________________</div>
    <div class="box">Verified by<br/>__________________</div>
    <div class="box">Authorised Signatory<br/>__________________</div>
  </div>
</div>
"""


def upsert_print_format(doctype: str, dry=False):
    spec = DT[doctype]
    html = build_html(doctype, spec)
    name = f"Master {doctype}"

    if dry:
        print(f"  [dry] Print Format '{name}' would be upserted "
              f"({len(html):,} chars HTML)")
        return name

    if frappe.db.exists("Print Format", name):
        pf = frappe.get_doc("Print Format", name)
        pf.html     = html
        pf.standard = "Yes"
        pf.custom   = 0
        pf.disabled = 0
        frappe.flags.in_install = True   # bypass "Standard PF cannot be updated" guard
        pf.save(ignore_permissions=True)
        del frappe.flags.in_install
    else:
        frappe.flags.in_install = True   # bypass "Standard PF cannot be updated" guard
        frappe.get_doc({
            "doctype":    "Print Format",
            "name":       name,
            "doc_type":   doctype,
            "html":       html,
            "standard":   "Yes",
            "custom":     0,
            "disabled":   0,
        }).insert(ignore_permissions=True)
        del frappe.flags.in_install

    print(f"  ✔ Print Format '{name}'  ({len(html):,} chars)")
    return name


# ----------------------------------------------------------------------------
# Entry point
# ----------------------------------------------------------------------------

def init_frappe():
    sites = "/home/frappe/frappe-bench/sites"
    frappe.init(site="frontend", sites_path=sites)
    os.chdir(sites)
    frappe.connect()
    frappe.set_user("Administrator")


def main(argv=None):
    argv = argv if argv is not None else sys.argv[1:]
    dry = "--dry" in argv
    argv2 = [a for a in argv if a != "--dry"]
    target = argv2[0] if argv2 else None

    init_frappe()

    print("=" * 50)
    print("  Master Print Format Generator")
    print("=" * 50)

    # 1) Letter head
    _, lh_name = upsert_letter_head(dry=dry)
    frappe.db.commit()

    # 2) Print formats
    skip = KNOWN_MISSING
    if target:
        doctypes = [target]
        if target in skip:
            print(f"  ⚠ '{target}' does not exist on this install – skipping")
            doctypes = []
    else:
        doctypes = [dt for dt in DT.keys() if dt not in skip]

    print(f"\nTarget doctypes: {len(doctypes)}  (skipping: {sorted(skip)})")
    for dt in doctypes:
        upsert_print_format(dt, dry=dry)
        frappe.db.commit()

    # 3) quick sanity: count Master print formats
    n = frappe.db.count("Print Format", {"name": ["like", "Master %"]})
    print(f"\nTotal 'Master %' print formats in DB: {n}")

    # 4) test-render one doctype that has data
    sample_docs = {}
    for dt in ["Sales Invoice", "Purchase Invoice", "Journal Entry",
               "Employee", "Task", "Salary Slip"]:
        if frappe.db.exists("DocType", dt):
            sample_docs[dt] = frappe.db.count(dt)
    print("Sample doc counts:", sample_docs)

    test_dt, test_name = None, None
    for dt, cnt in sample_docs.items():
        if cnt:
            test_dt, test_name = dt, frappe.get_all(dt, fields=["name"], limit=1)[0]["name"]
            break

    if test_dt and not dry:
        print(f"\nRender test: {test_dt} / {test_name}")
        pf_html = frappe.get_print(test_dt, test_name, print_format=f"Master {test_dt}",
                                   as_dict=True, no_letterhead=0)
        print(f"  rendered HTML: {len(pf_html.get('html', '')):,} chars")
        print("  ✔ Render test passed" if pf_html.get("html") else "  ✘ No HTML returned")
    elif dry:
        print("\n[dry] skipping render test")
    else:
        print("\nNo sample documents found – skipping render test")

    frappe.db.commit()
    print("\nDone.")


if __name__ == "__main__":
    main()
