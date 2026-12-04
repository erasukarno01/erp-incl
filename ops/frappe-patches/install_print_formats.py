"""Installer idempoten untuk seluruh Custom Print Format A4 Chaolong India.
Mencakup: Material Request, Work Order, Sales Order, Delivery Note, Sales Invoice.
"""

import base64
import os
import sys

import frappe

COMMON_CSS = """<style>
  @page {
    size: a4 portrait;
    margin: 20pt 40pt 24pt 68pt;
  }
  .print-format .letter-head,
  .letter-head {
    display: none !important;
  }
  .print-format {
    padding: 0 !important;
    margin: 0 !important;
    font-family: "Calibri", "Carlito", "Liberation Sans", Arial, sans-serif;
    color: #000;
    font-size: 8pt;
    line-height: 1.3;
  }
  .cl-doc-wrap { width: 100%; color: #000; }
  .cl-doc-header { width: 100%; border-collapse: collapse; margin-bottom: 8pt; }
  .cl-doc-header td { vertical-align: top; padding: 0; }
  .cl-doc-logo { width: 50pt; height: 50pt; object-fit: contain; display: block; }
  .cl-co-name { font-size: 12.3pt; font-weight: 700; letter-spacing: 0.1pt; line-height: 1.25; }
  .cl-co-addr { font-size: 9.2pt; line-height: 1.38; }
  .cl-doc-title { font-size: 13.8pt; font-weight: 700; text-align: right; letter-spacing: 0.2pt; padding-top: 2pt; }

  .cl-info-grid { width: 100%; border-collapse: collapse; margin-bottom: 10pt; }
  .cl-info-grid > tbody > tr > td { vertical-align: top; padding: 0; }
  .cl-box { width: 100%; border-collapse: collapse; border: 0.8pt solid #000; font-size: 7.7pt; }
  .cl-box-hdr { border-bottom: 0.8pt solid #000; text-align: center; font-weight: 700; padding: 1.5pt 4pt; font-size: 7.7pt; }
  .cl-box-body { padding: 3pt 5pt; line-height: 1.38; height: 55pt; vertical-align: top; }

  .cl-meta-box { width: 100%; border-collapse: collapse; border: 0.8pt solid #000; font-size: 7.5pt; }
  .cl-meta-box td { border-bottom: 0.8pt solid #000; padding: 1.5pt 3pt; vertical-align: middle; }
  .cl-meta-box tr:last-child td { border-bottom: none; }
  .cl-meta-lbl { font-weight: 700; white-space: nowrap; }
  .cl-meta-col { width: 6pt; text-align: center; font-weight: 700; }
  .cl-meta-val { text-align: right; font-size: 7.3pt; white-space: nowrap; }

  .cl-items-tbl { width: 100%; border-collapse: collapse; border-top: 0.8pt solid #000; }
  .cl-items-tbl thead th {
    border-bottom: 0.8pt solid #000; padding: 3.5pt 3pt; font-size: 8.2pt;
    font-weight: 700; color: #000; white-space: nowrap;
  }
  .cl-items-tbl tbody td { padding: 3.5pt 4pt; font-size: 7.7pt; vertical-align: top; border: none; }
  .cl-spacer-row td { padding: 0; }

  .cl-sum-tbl { width: 100%; border-collapse: collapse; border-top: 0.8pt solid #000; font-size: 8.4pt; }
  .cl-sum-tbl td { border-bottom: 0.8pt solid #000; padding: 2.8pt 4pt; font-style: italic; font-weight: 700; }
  .cl-sum-tbl tr.cl-double-bottom td { border-bottom: 2.4pt double #000; }
  .cl-sum-tbl tr.cl-total-row td { border-bottom: none; padding-top: 3.5pt; }
  .cl-sum-lbl { font-style: italic; font-weight: 400; white-space: nowrap; text-align: left; border-left: 0.8pt solid #000; padding-left: 4pt !important; }
  .cl-sum-sub { font-style: italic; font-weight: 700; white-space: nowrap; text-align: left; border-left: 0.8pt solid #000; padding-left: 4pt !important; }
  .cl-sum-total-lbl { font-style: italic; font-weight: 700; white-space: nowrap; text-align: left; padding-left: 4pt !important; }

  .cl-terms-tbl { width: 100%; border-collapse: collapse; margin-top: 12pt; font-size: 7.7pt; }
  .cl-terms-tbl td { padding: 2.2pt 0; vertical-align: top; }
  .cl-term-lbl { width: 98pt; font-weight: 700; }
  .cl-term-col { width: 8pt; text-align: center; }
  .cl-remark { margin-top: 10pt; font-size: 7.7pt; }
  .cl-for-co { margin-top: 10pt; text-align: right; font-size: 8.4pt; font-weight: 700; }
  .cl-sign-tbl { width: 100%; border-collapse: collapse; margin-top: 64pt; font-size: 8.4pt; }
  .cl-sign-tbl td { width: 50%; text-align: center; }
</style>"""

HEADER_BLOCK = """
  {% set company_doc = frappe.get_doc("Company", doc.company) %}
  <table class="cl-doc-header">
    <tr>
      <td style="width: 58pt;"><img src="__LOGO_SRC__" class="cl-doc-logo" alt="Logo"></td>
      <td>
        <div class="cl-co-name">{{ doc.company }}</div>
        <div class="cl-co-addr">
          Plot No.6, 8th Avenue, 1st Cross road,<br>
          Mahindra World City, Chengalpattu, Tamil Nadu 603004, India<br>
          GSTIN: {{ company_doc.gstin or "33AAKCC9972A1ZM" }}
        </div>
      </td>
      <td style="width: 125pt; white-space: nowrap;"><div class="cl-doc-title">__DOC_TITLE__</div></td>
    </tr>
  </table>
"""

TAX_SUMMARY_BLOCK = """
  {% set ns = namespace(cgst_rate="", cgst_amt=0.0, sgst_rate="", sgst_amt=0.0, igst_rate="", igst_amt=0.0, total_qty=0.0, primary_uom="") %}
  {% for row in doc.items %}
    {% set ns.total_qty = ns.total_qty + (row.qty or 0) %}
    {% if not ns.primary_uom %}{% set ns.primary_uom = (row.uom or row.stock_uom or "") | upper %}{% endif %}
  {% endfor %}
  {% for t in (doc.taxes or []) %}
    {% set desc_u = (t.description or t.account_head or "") | upper %}
    {% if "CGST" in desc_u %}{% set ns.cgst_rate = t.rate %}{% set ns.cgst_amt = ns.cgst_amt + (t.tax_amount or 0) %}
    {% elif "SGST" in desc_u %}{% set ns.sgst_rate = t.rate %}{% set ns.sgst_amt = ns.sgst_amt + (t.tax_amount or 0) %}
    {% elif "IGST" in desc_u %}{% set ns.igst_rate = t.rate %}{% set ns.igst_amt = ns.igst_amt + (t.tax_amount or 0) %}{% endif %}
  {% endfor %}
  <table class="cl-sum-tbl">
    <tr>
      <td style="width: 22pt;"></td><td style="width: 68pt;"></td><td></td><td style="width: 48pt;"></td>
      <td style="width: 34pt; text-align: right;">{{ (ns.total_qty | int) if (ns.total_qty % 1 == 0) else "{:,.2f}".format(ns.total_qty) }}</td>
      <td style="width: 30pt; text-align: center;">{{ ns.primary_uom }}</td>
      <td style="width: 72pt;" class="cl-sum-sub">SUB &nbsp; TOTAL:</td>
      <td style="width: 66pt; text-align: right;">{{ "{:,.2f}".format(doc.total or 0) }}</td>
    </tr>
    <tr><td colspan="6"></td><td class="cl-sum-lbl">CGST &nbsp; @{{ (ns.cgst_rate | int) if ns.cgst_rate else 9 }}% &nbsp; :</td><td style="text-align: right;">{{ "{:,.2f}".format(ns.cgst_amt) if ns.cgst_amt else "-" }}</td></tr>
    <tr><td colspan="6"></td><td class="cl-sum-lbl">SGST &nbsp; @{{ (ns.sgst_rate | int) if ns.sgst_rate else 9 }}% &nbsp; :</td><td style="text-align: right;">{{ "{:,.2f}".format(ns.sgst_amt) if ns.sgst_amt else "-" }}</td></tr>
    <tr class="cl-double-bottom"><td colspan="6"></td><td class="cl-sum-lbl">IGST &nbsp; @{{ (ns.igst_rate | int) if ns.igst_rate else 18 }}% &nbsp; :</td><td style="text-align: right;">{{ "{:,.2f}".format(ns.igst_amt) if ns.igst_amt else "-" }}</td></tr>
    <tr class="cl-total-row"><td colspan="6"></td><td class="cl-sum-total-lbl">TOTAL &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; :</td><td style="text-align: right;">{{ "{:,.2f}".format(doc.grand_total or 0) }}</td></tr>
  </table>
"""

SALES_CUSTOMER_GRID = """
  {% set ship_addr = frappe.get_doc("Address", doc.shipping_address_name) if doc.shipping_address_name else (frappe.get_doc("Address", doc.customer_address) if doc.customer_address else None) %}
  {% set bill_addr = frappe.get_doc("Address", doc.customer_address) if doc.customer_address else ship_addr %}
  <table class="cl-info-grid">
    <tr>
      <td style="width: 34%;">
        <table class="cl-box">
          <tr><td class="cl-box-hdr">BILL TO (CUSTOMER)</td></tr>
          <tr><td class="cl-box-body">
            <strong>{{ doc.customer_name or doc.customer }}</strong><br>
            <span style="font-style: italic;">
              {% if bill_addr %}
                {% if bill_addr.address_line1 %}{{ bill_addr.address_line1 }}<br>{% endif %}
                {% if bill_addr.address_line2 %}{{ bill_addr.address_line2 }}<br>{% endif %}
                {{ bill_addr.city or "" }}{% if bill_addr.pincode %}-{{ bill_addr.pincode }}{% endif %}{% if bill_addr.state %}, {{ bill_addr.state }}{% endif %}<br>
                GSTIN: {{ doc.billing_address_gstin or bill_addr.gstin or "-" }}
              {% else %}{{ doc.address_display or "" }}{% endif %}
            </span>
          </td></tr>
        </table>
      </td>
      <td style="width: 1%;"></td>
      <td style="width: 34%;">
        <table class="cl-box">
          <tr><td class="cl-box-hdr">SHIP TO (DESTINATION)</td></tr>
          <tr><td class="cl-box-body">
            <strong>{{ doc.customer_name or doc.customer }}</strong><br>
            <span style="font-style: italic;">
              {% if ship_addr %}
                {% if ship_addr.address_title %}{{ ship_addr.address_title }}<br>{% endif %}
                {% if ship_addr.address_line1 %}{{ ship_addr.address_line1 }}<br>{% endif %}
                {{ ship_addr.city or "" }}{% if ship_addr.pincode %}-{{ ship_addr.pincode }}{% endif %}{% if ship_addr.state %}, {{ ship_addr.state }}{% endif %}
              {% else %}{{ doc.shipping_address or "" }}{% endif %}
            </span>
          </td></tr>
        </table>
      </td>
      <td style="width: 1%;"></td>
      <td style="width: 30%;">
        <table class="cl-meta-box">
          __META_ROWS__
        </table>
      </td>
    </tr>
  </table>
"""

SALES_ITEMS_TABLE = """
  {% set row_count = doc.items | length %}
  {% set spacer_px = [220 - (row_count * 20), 25] | max %}
  <table class="cl-items-tbl">
    <thead>
      <tr>
        <th style="width: 22pt; text-align: center;">NO</th>
        <th style="width: 68pt; text-align: left;">ITEM NO</th>
        <th style="text-align: left;">DESCRIPTION</th>
        <th style="width: 48pt; text-align: center;">HSN</th>
        <th style="width: 34pt; text-align: right;">QTY</th>
        <th style="width: 30pt; text-align: center;">UNIT</th>
        <th style="width: 72pt; text-align: right;">BASIC RATE</th>
        <th style="width: 66pt; text-align: right;">AMOUNT</th>
      </tr>
    </thead>
    <tbody>
      {% for row in doc.items %}
      <tr>
        <td style="text-align: center;">{{ row.idx }}</td>
        <td>{{ row.item_code }}</td>
        <td>{{ row.item_name }}</td>
        <td style="text-align: center;">{{ row.gst_hsn_code or "" }}</td>
        <td style="text-align: right;">{{ (row.qty | int) if (row.qty % 1 == 0) else "{:,.2f}".format(row.qty) }}</td>
        <td style="text-align: center;">{{ (row.uom or row.stock_uom or "") | upper }}</td>
        <td style="text-align: right;">{{ "{:,.2f}".format(row.rate or 0) }}</td>
        <td style="text-align: right;">{{ "{:,.2f}".format(row.amount or 0) }}</td>
      </tr>
      {% endfor %}
      <tr class="cl-spacer-row"><td colspan="8" style="height: {{ spacer_px }}px;"></td></tr>
    </tbody>
  </table>
"""


def build_sales_order_html():
    meta = """
      <tr><td class="cl-meta-lbl">SO NO</td><td class="cl-meta-col">:</td><td class="cl-meta-val"><strong>{{ doc.name }}</strong></td></tr>
      <tr><td class="cl-meta-lbl">SO DATE</td><td class="cl-meta-col">:</td><td class="cl-meta-val">{{ frappe.utils.formatdate(doc.transaction_date, "dd-MMM-yy") }}</td></tr>
      <tr><td class="cl-meta-lbl">DELIVERY</td><td class="cl-meta-col">:</td><td class="cl-meta-val"><strong>{{ frappe.utils.formatdate(doc.delivery_date, "dd-MMM-yy") if doc.delivery_date else "" }}</strong></td></tr>
      <tr><td class="cl-meta-lbl">TYPE</td><td class="cl-meta-col">:</td><td class="cl-meta-val">{{ doc.custom_delivery_type or doc.order_type or "" }}</td></tr>
      <tr><td class="cl-meta-lbl">CUST PO</td><td class="cl-meta-col">:</td><td class="cl-meta-val">{{ doc.po_no or "" }}</td></tr>
    """
    return (
        COMMON_CSS
        + '<div class="cl-doc-wrap">'
        + HEADER_BLOCK.replace("__DOC_TITLE__", "SALES ORDER")
        + SALES_CUSTOMER_GRID.replace("__META_ROWS__", meta)
        + SALES_ITEMS_TABLE
        + TAX_SUMMARY_BLOCK
        + """
        <table class="cl-terms-tbl">
          <tr><td class="cl-term-lbl">PAYMENT TERM</td><td class="cl-term-col">:</td><td>{{ doc.payment_terms_template or "" }}</td></tr>
          <tr><td class="cl-term-lbl">DELIVERY TYPE</td><td class="cl-term-col">:</td><td>{{ doc.custom_delivery_type or "" }}</td></tr>
        </table>
        <div class="cl-remark">REMARK : {{ doc.terms or "" }}</div>
        <div class="cl-for-co">For {{ doc.company }}</div>
        <table class="cl-sign-tbl"><tr><td>CUSTOMER</td><td>AUTHORISED SIGNATORY</td></tr></table>
        </div>"""
    )


def build_sales_invoice_html():
    meta = """
      <tr><td class="cl-meta-lbl">INV NO</td><td class="cl-meta-col">:</td><td class="cl-meta-val"><strong>{{ doc.name }}</strong></td></tr>
      <tr><td class="cl-meta-lbl">INV DATE</td><td class="cl-meta-col">:</td><td class="cl-meta-val">{{ frappe.utils.formatdate(doc.posting_date, "dd-MMM-yy") }}</td></tr>
      <tr><td class="cl-meta-lbl">DUE DATE</td><td class="cl-meta-col">:</td><td class="cl-meta-val"><strong>{{ frappe.utils.formatdate(doc.due_date, "dd-MMM-yy") if doc.due_date else "" }}</strong></td></tr>
      <tr><td class="cl-meta-lbl">IRN / ACK</td><td class="cl-meta-col">:</td><td class="cl-meta-val">{{ (doc.irn[:14] + "...") if doc.irn else "-" }}</td></tr>
      <tr><td class="cl-meta-lbl">CUST PO</td><td class="cl-meta-col">:</td><td class="cl-meta-val">{{ doc.po_no or "" }}</td></tr>
    """
    return (
        COMMON_CSS
        + '<div class="cl-doc-wrap">'
        + HEADER_BLOCK.replace("__DOC_TITLE__", "TAX INVOICE")
        + SALES_CUSTOMER_GRID.replace("__META_ROWS__", meta)
        + SALES_ITEMS_TABLE
        + TAX_SUMMARY_BLOCK
        + """
        <table class="cl-terms-tbl">
          <tr><td class="cl-term-lbl">PAYMENT TERM</td><td class="cl-term-col">:</td><td>{{ doc.payment_terms_template or "" }}</td></tr>
          <tr><td class="cl-term-lbl">E-WAYBILL NO</td><td class="cl-term-col">:</td><td>{{ doc.ewaybill or "-" }}</td></tr>
        </table>
        <div class="cl-remark">REMARK : {{ doc.terms or "" }}</div>
        <div class="cl-for-co">For {{ doc.company }}</div>
        <table class="cl-sign-tbl"><tr><td>CUSTOMER</td><td>AUTHORISED SIGNATORY</td></tr></table>
        </div>"""
    )


def build_delivery_note_html():
    meta = """
      <tr><td class="cl-meta-lbl">DN NO</td><td class="cl-meta-col">:</td><td class="cl-meta-val"><strong>{{ doc.name }}</strong></td></tr>
      <tr><td class="cl-meta-lbl">DN DATE</td><td class="cl-meta-col">:</td><td class="cl-meta-val">{{ frappe.utils.formatdate(doc.posting_date, "dd-MMM-yy") }}</td></tr>
      <tr><td class="cl-meta-lbl">TYPE</td><td class="cl-meta-col">:</td><td class="cl-meta-val"><strong>{{ doc.custom_delivery_type or "" }}</strong></td></tr>
      <tr><td class="cl-meta-lbl">VEHICLE NO</td><td class="cl-meta-col">:</td><td class="cl-meta-val">{{ doc.vehicle_no or "-" }}</td></tr>
      <tr><td class="cl-meta-lbl">LR / EWB</td><td class="cl-meta-col">:</td><td class="cl-meta-val">{{ doc.ewaybill or doc.lr_no or "-" }}</td></tr>
    """
    return (
        COMMON_CSS
        + '<div class="cl-doc-wrap">'
        + HEADER_BLOCK.replace("__DOC_TITLE__", "DELIVERY NOTE")
        + SALES_CUSTOMER_GRID.replace("__META_ROWS__", meta)
        + """
        {% set row_count = doc.items | length %}
        {% set spacer_px = [235 - (row_count * 22), 25] | max %}
        {% set ns = namespace(total_qty=0.0, primary_uom="") %}
        {% for row in doc.items %}
          {% set ns.total_qty = ns.total_qty + (row.qty or 0) %}
          {% if not ns.primary_uom %}{% set ns.primary_uom = (row.uom or row.stock_uom or "") | upper %}{% endif %}
        {% endfor %}
        <table class="cl-items-tbl">
          <thead>
            <tr>
              <th style="width: 22pt; text-align: center;">NO</th>
              <th style="width: 72pt; text-align: left;">ITEM NO</th>
              <th style="text-align: left;">DESCRIPTION &amp; SERIAL NO</th>
              <th style="width: 48pt; text-align: center;">HSN</th>
              <th style="width: 36pt; text-align: right;">QTY</th>
              <th style="width: 34pt; text-align: center;">UNIT</th>
            </tr>
          </thead>
          <tbody>
            {% for row in doc.items %}
            <tr>
              <td style="text-align: center;">{{ row.idx }}</td>
              <td>{{ row.item_code }}</td>
              <td>
                {{ row.item_name }}
                {% if row.serial_no %}<br><span style="font-size: 7pt; color: #333;">SN: {{ row.serial_no | replace("\n", ", ") }}</span>{% endif %}
              </td>
              <td style="text-align: center;">{{ row.gst_hsn_code or "" }}</td>
              <td style="text-align: right;">{{ (row.qty | int) if (row.qty % 1 == 0) else "{:,.2f}".format(row.qty) }}</td>
              <td style="text-align: center;">{{ (row.uom or row.stock_uom or "") | upper }}</td>
            </tr>
            {% endfor %}
            <tr class="cl-spacer-row"><td colspan="6" style="height: {{ spacer_px }}px;"></td></tr>
          </tbody>
        </table>
        <table class="cl-sum-tbl">
          <tr class="cl-total-row">
            <td style="width: 22pt;"></td><td style="width: 72pt;"></td>
            <td style="text-align: right;" class="cl-sum-total-lbl">TOTAL QTY :</td>
            <td style="width: 48pt;"></td>
            <td style="width: 36pt; text-align: right;">{{ (ns.total_qty | int) if (ns.total_qty % 1 == 0) else "{:,.2f}".format(ns.total_qty) }}</td>
            <td style="width: 34pt; text-align: center;">{{ ns.primary_uom }}</td>
          </tr>
        </table>
        <table class="cl-terms-tbl">
          <tr><td class="cl-term-lbl">TRANSPORTER</td><td class="cl-term-col">:</td><td>{{ doc.transporter_name or "" }}</td></tr>
          <tr><td class="cl-term-lbl">DELIVERY TYPE</td><td class="cl-term-col">:</td><td>{{ doc.custom_delivery_type or "" }}</td></tr>
        </table>
        <div class="cl-remark">REMARK : {{ doc.instructions or doc.terms or "" }}</div>
        <div class="cl-for-co">For {{ doc.company }}</div>
        <table class="cl-sign-tbl"><tr><td>RECEIVED BY (CUSTOMER)</td><td>AUTHORISED SIGNATORY</td></tr></table>
        </div>"""
    )


def build_material_request_html():
    return (
        COMMON_CSS
        + '<div class="cl-doc-wrap">'
        + HEADER_BLOCK.replace("__DOC_TITLE__", "MATERIAL REQUEST")
        + """
        <table class="cl-info-grid">
          <tr>
            <td style="width: 68%;">
              <table class="cl-box">
                <tr><td class="cl-box-hdr">REQUEST DETAILS</td></tr>
                <tr><td class="cl-box-body">
                  <strong>Purpose:</strong> {{ doc.material_request_type }}<br>
                  <strong>Target Warehouse:</strong> {{ doc.set_warehouse or "-" }}<br>
                  <strong>Requested By:</strong> {{ frappe.db.get_value("User", doc.owner, "full_name") or doc.owner }}
                </td></tr>
              </table>
            </td>
            <td style="width: 2%;"></td>
            <td style="width: 30%;">
              <table class="cl-meta-box">
                <tr><td class="cl-meta-lbl">PR NO</td><td class="cl-meta-col">:</td><td class="cl-meta-val"><strong>{{ doc.name }}</strong></td></tr>
                <tr><td class="cl-meta-lbl">PR DATE</td><td class="cl-meta-col">:</td><td class="cl-meta-val">{{ frappe.utils.formatdate(doc.transaction_date, "dd-MMM-yy") }}</td></tr>
                <tr><td class="cl-meta-lbl">REQ BY</td><td class="cl-meta-col">:</td><td class="cl-meta-val"><strong>{{ frappe.utils.formatdate(doc.schedule_date, "dd-MMM-yy") if doc.schedule_date else "" }}</strong></td></tr>
                <tr><td class="cl-meta-lbl">STATUS</td><td class="cl-meta-col">:</td><td class="cl-meta-val">{{ doc.status }}</td></tr>
              </table>
            </td>
          </tr>
        </table>
        {% set row_count = doc.items | length %}
        {% set spacer_px = [260 - (row_count * 20), 25] | max %}
        <table class="cl-items-tbl">
          <thead>
            <tr>
              <th style="width: 22pt; text-align: center;">NO</th>
              <th style="width: 78pt; text-align: left;">ITEM NO</th>
              <th style="text-align: left;">DESCRIPTION</th>
              <th style="width: 82pt; text-align: left;">WAREHOUSE</th>
              <th style="width: 40pt; text-align: right;">QTY</th>
              <th style="width: 34pt; text-align: center;">UNIT</th>
              <th style="width: 56pt; text-align: center;">REQ DATE</th>
            </tr>
          </thead>
          <tbody>
            {% for row in doc.items %}
            <tr>
              <td style="text-align: center;">{{ row.idx }}</td>
              <td>{{ row.item_code }}</td>
              <td>{{ row.item_name }}</td>
              <td>{{ row.warehouse or "" }}</td>
              <td style="text-align: right;">{{ (row.qty | int) if (row.qty % 1 == 0) else "{:,.2f}".format(row.qty) }}</td>
              <td style="text-align: center;">{{ (row.uom or row.stock_uom or "") | upper }}</td>
              <td style="text-align: center;">{{ frappe.utils.formatdate(row.schedule_date, "dd-MMM-yy") if row.schedule_date else "" }}</td>
            </tr>
            {% endfor %}
            <tr class="cl-spacer-row"><td colspan="7" style="height: {{ spacer_px }}px;"></td></tr>
          </tbody>
        </table>
        <div class="cl-for-co">For {{ doc.company }}</div>
        <table class="cl-sign-tbl"><tr><td>REQUESTED BY</td><td>APPROVED BY</td></tr></table>
        </div>"""
    )


def build_work_order_html():
    return """
<style>
  @page { size: A4 portrait; margin: 5mm 10mm; }
  html, body, .print-format { margin: 0 !important; padding: 0 !important; background: #fff !important; width: 100% !important; max-width: 100% !important; }
  .cl-wo-sheet {
    width: 100%;
    padding: 0;
    font-family: Calibri, Arial, Helvetica, sans-serif;
    color: #000;
    box-sizing: border-box;
  }
  .cl-wo-block {
    width: 100%;
    height: auto;
    padding: 2mm 2.5mm;
    border: 1.4pt solid #000 !important;
    box-sizing: border-box;
  }
  .cl-wo-cut-tbl {
    width: 100%;
    border-collapse: collapse;
    margin: 1.8mm 0 2mm 0;
  }
  .cl-wo-cut-tbl td {
    border: none;
    border-top: 0.75pt dashed #888;
    height: 1pt;
    padding: 0;
    font-size: 1pt;
    line-height: 1pt;
  }
  .cl-wo-head-tbl {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 1.5mm;
  }
  .cl-wo-head-tbl td {
    border: none;
    padding: 0;
    vertical-align: middle;
  }
  .cl-wo-title {
    font-family: "Arial Rounded MT Bold", Arial, Helvetica, sans-serif;
    font-weight: 900;
    font-size: 25pt;
    line-height: 1;
    letter-spacing: 0.2mm;
    padding-left: 3mm;
    color: #000;
  }
  .cl-wo-hdr-no {
    text-align: right;
    vertical-align: middle !important;
    font-family: Arial, Helvetica, sans-serif;
    color: #000;
    white-space: nowrap;
  }
  .cl-wo-hdr-no-lbl {
    font-size: 7pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.4pt;
    color: #444;
    line-height: 1;
  }
  .cl-wo-hdr-no-val {
    font-size: 14pt;
    font-weight: 900;
    line-height: 1.15;
    color: #000;
  }
  .print-format table.cl-wt,
  table.cl-wt {
    width: 100%;
    border-collapse: collapse !important;
    table-layout: fixed;
    border: 1.4pt solid #000 !important;
  }
  .print-format table.cl-wt td,
  table.cl-wt td {
    border: 0.7pt solid #000 !important;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 8.2pt;
    padding: 0 1.2mm !important;
    height: 5.5mm;
    vertical-align: middle !important;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: #000;
  }
  table.cl-wt td.c { text-align: center; }
  table.cl-wt td.tl { text-align: left; vertical-align: top; padding-top: 0.8mm; }
  .cl-wo-colon-lbl { display: inline-block; width: 11.5mm; }
  .print-format table.cl-wo-lower,
  table.cl-wo-lower {
    width: 100%;
    border-collapse: collapse !important;
    table-layout: fixed;
    margin-top: 2mm;
    border: 0.9pt solid #000 !important;
  }
  .print-format table.cl-wo-lower > tbody > tr > td,
  table.cl-wo-lower > tbody > tr > td {
    border: 0.7pt solid #000 !important;
    padding: 0 !important;
    vertical-align: top !important;
  }
  .print-format table.cl-wo-sign-tbl,
  table.cl-wo-sign-tbl {
    width: 100%;
    border-collapse: collapse !important;
    table-layout: fixed;
  }
  .print-format table.cl-wo-sign-tbl td,
  table.cl-wo-sign-tbl td {
    border: none;
    border-right: 0.7pt solid #000 !important;
    padding: 1.5pt 3pt !important;
    vertical-align: top;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 8.5pt;
    color: #000;
  }
  .print-format table.cl-wo-sign-tbl td:last-child,
  table.cl-wo-sign-tbl td:last-child {
    border-right: none !important;
  }
  td.cl-wo-sign-hdr {
    border-bottom: 0.7pt solid #000 !important;
    background: #f5f5f5;
    font-weight: 700;
    text-align: center;
    height: 5mm;
    vertical-align: middle !important;
  }
  td.cl-wo-sign-space {
    height: 25mm;
  }
  td.cl-wo-sign-line {
    border-top: 0.7pt solid #000 !important;
    font-size: 8pt;
    height: 5mm;
    vertical-align: middle !important;
  }
  .cl-wo-qr-cell {
    text-align: center !important;
    vertical-align: middle !important;
    padding: 3.5pt 3pt !important;
  }
  .cl-wo-qr-code {
    font-family: "Arial Black", Arial, Helvetica, sans-serif;
    font-weight: 900;
    font-size: 5pt;
    letter-spacing: 0.05mm;
    text-align: center;
    white-space: nowrap;
    margin-bottom: 2.5pt;
    color: #000;
  }
  .cl-wo-qr-img {
    width: 27mm;
    height: 27mm;
    display: block;
    margin: 0 auto;
  }
  .cl-wo-doc-code {
    margin-top: 2.5pt;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 6.8pt;
    font-weight: 700;
    text-align: center;
    color: #000;
  }
</style>
{% set wo_no = doc.name %}
{% set line_name = "CCU" %}
{% set shift_val = "0" %}
{% set plan_num = (doc.qty | int) if (doc.qty % 1 == 0) else doc.qty %}
{% set plan_disp = "{:,}".format(plan_num) %}
{% set part_no = doc.production_item %}
{% set part_name = doc.item_name %}
{% set raw_dt = doc.planned_start_date or doc.creation %}
{% set start_disp = frappe.utils.formatdate(raw_dt, "dd/MM/yyyy") if raw_dt else "-" %}
{% set qr_text = cl_wo_qr_text(wo_no, part_no, plan_num, shift_val) %}
{% set qr_uri = cl_wo_qr_data_uri(qr_text) %}
<div class="cl-wo-sheet">
  {% for idx in [1, 2, 3] %}
  <div class="cl-wo-block">
    <table class="cl-wo-head-tbl">
      <tr>
        <td style="width: 12.5mm;"><img src="__LOGO_SRC__" style="width: 12.5mm; height: 12.5mm; display: block;"></td>
        <td class="cl-wo-title">Work Order</td>
        <td class="cl-wo-hdr-no">
          <div class="cl-wo-hdr-no-lbl">Work Order No.</div>
          <div class="cl-wo-hdr-no-val">{{ wo_no }}</div>
        </td>
      </tr>
    </table>
    <table class="cl-wt">
      <colgroup>
        <col style="width: 21%;">
        <col style="width: 12%;">
        <col style="width: 25%;">
        <col style="width: 14%;">
        <col style="width: 28%;">
      </colgroup>
      <tr>
        <td>Work Order No.</td>
        <td>Line</td>
        <td class="c">{{ line_name }}</td>
        <td class="c">Plan</td>
        <td><span class="cl-wo-colon-lbl">OK</span>:</td>
      </tr>
      <tr>
        <td>{{ wo_no }}</td>
        <td>Shift</td>
        <td class="c">{{ shift_val }}</td>
        <td class="c">{{ plan_disp }}</td>
        <td><span class="cl-wo-colon-lbl">NG</span>:</td>
      </tr>
      <tr>
        <td>Part Number</td>
        <td colspan="2" class="c">{{ part_no }}</td>
        <td>Start Date</td>
        <td rowspan="2" class="tl"><span class="cl-wo-colon-lbl">TOTAL</span>:</td>
      </tr>
      <tr>
        <td>Part Name</td>
        <td colspan="2" class="c" style="font-size: 7.5pt;">{{ part_name }}</td>
        <td class="c">{{ start_disp }}</td>
      </tr>
    </table>
    <table class="cl-wo-lower">
      <tr>
        <td style="width: 63%;">
          <table class="cl-wo-sign-tbl">
            <tr>
              <td class="cl-wo-sign-hdr">Estimated By</td>
              <td class="cl-wo-sign-hdr">Prepared By</td>
              <td class="cl-wo-sign-hdr">Approved By</td>
            </tr>
            <tr>
              <td class="cl-wo-sign-space">&nbsp;</td>
              <td class="cl-wo-sign-space">&nbsp;</td>
              <td class="cl-wo-sign-space">&nbsp;</td>
            </tr>
            <tr>
              <td class="cl-wo-sign-line">Dept:</td>
              <td class="cl-wo-sign-line">Dept:</td>
              <td class="cl-wo-sign-line">Dept:</td>
            </tr>
          </table>
        </td>
        <td style="width: 37%;" class="cl-wo-qr-cell">
          <div class="cl-wo-qr-code">{{ qr_text }}</div>
          <img class="cl-wo-qr-img" src="{{ qr_uri }}" alt="QR">
          <div class="cl-wo-doc-code">F-SYSTEM-25-01</div>
        </td>
      </tr>
    </table>
  </div>
  {% if idx < 3 %}
  <table class="cl-wo-cut-tbl"><tr><td>&nbsp;</td></tr></table>
  {% endif %}
  {% endfor %}
</div>
"""


def build_fg_label_html():
    return """
<style>
  @page { size: A4 portrait; margin: 1.5mm 1.5mm; }
  html, body, .print-format { margin: 0 !important; padding: 0 !important; background: #fff !important; width: 100% !important; max-width: 100% !important; }
  .cl-fg-page {
    width: 100%;
    padding: 0;
    margin: 0;
    box-sizing: border-box;
    font-family: Arial, Helvetica, sans-serif;
    color: #000;
    page-break-after: always;
  }
  .cl-fg-page:last-child { page-break-after: auto; }
  .cl-fg-grid {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse !important;
    margin: 0;
  }
  .cl-fg-grid > tbody > tr > td {
    width: 50%;
    padding: 3.75pt !important;
    vertical-align: top;
    border: none !important;
  }
  .cl-fg-lbl {
    width: 100%;
    height: auto;
    border: 1.1pt solid #000;
    background: #fff;
    box-sizing: border-box;
    overflow: hidden;
  }
  .print-format table.cl-fg-tbl,
  table.cl-fg-tbl {
    width: 100%;
    border-collapse: collapse !important;
    table-layout: fixed;
  }
  .print-format table.cl-fg-tbl td,
  table.cl-fg-tbl td {
    border: none;
    border-bottom: 0.75pt solid #000 !important;
    padding: 0 3pt !important;
    vertical-align: middle !important;
    line-height: 1.05;
    color: #000;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  tr.cl-fg-hdr-row { height: 23pt; }
  td.cl-fg-hdr-logo {
    padding: 0 !important;
    text-align: center;
    border-bottom: 1.1pt solid #000 !important;
  }
  td.cl-fg-hdr-title {
    border-left: 1.1pt solid #000 !important;
    border-bottom: 1.1pt solid #000 !important;
    text-align: center;
    line-height: 1.05;
    padding: 1pt 2pt !important;
  }
  .cl-fg-hdr-main {
    font-size: 9.2pt;
    font-weight: 900;
    letter-spacing: 0.1pt;
    text-transform: uppercase;
    white-space: nowrap;
    color: #000;
  }
  .cl-fg-hdr-sub {
    font-size: 6.8pt;
    font-weight: 700;
    letter-spacing: 0.15pt;
    color: #000;
  }
  td.cl-fg-hdr-right {
    border-left: 1pt solid #000 !important;
    border-bottom: 1.1pt solid #000 !important;
    text-align: center;
    line-height: 1.02;
    padding: 0 1pt !important;
  }
  .cl-fg-docno { font-size: 4.8pt; font-weight: 700; color: #000; }
  .cl-fg-boxval { font-size: 10pt; font-weight: 900; color: #000; padding: 0.5pt 0; }
  .cl-fg-boxlbl { font-size: 4.8pt; font-weight: 700; color: #000; }
  tr.cl-fg-data-row { height: 9.6pt; }
  td.cl-fg-k {
    font-size: 6.3pt;
    font-weight: 400;
  }
  td.cl-fg-v {
    border-left: 1.1pt solid #000 !important;
    font-weight: 700;
  }
  td.cl-fg-qa-hdr {
    border-left: 1.1pt solid #000 !important;
    text-align: center;
    font-size: 5.6pt;
    font-weight: 700;
    padding: 0 1pt !important;
  }
  td.cl-fg-qa-box {
    border-left: 1.1pt solid #000 !important;
  }
  tr.cl-fg-bcode-row { height: 48pt; }
  td.cl-fg-bcode-cell {
    border-top: 1.1pt solid #000 !important;
    border-bottom: none !important;
    text-align: center;
    padding: 2pt 3pt 2pt 3pt !important;
    vertical-align: middle !important;
  }
  td.cl-fg-bcode-cell img {
    width: 96%;
    max-height: 45pt;
    height: auto;
    display: inline-block;
    vertical-align: middle;
  }
</style>
{% set labels = cl_fg_labels_for_doc(doc) %}
{% for page_labels in labels | batch(10) %}
<div class="cl-fg-page">
  <table class="cl-fg-grid">
    {% for row_pair in page_labels | batch(2) %}
    <tr>
      {% for lbl in row_pair %}
      <td>
        <div class="cl-fg-lbl">
          <table class="cl-fg-tbl">
            <colgroup>
              <col style="width: 52pt;">
              <col>
              <col style="width: 64pt;">
            </colgroup>
            <tr class="cl-fg-hdr-row">
              <td class="cl-fg-hdr-logo"><img src="__LOGO_SRC__" style="width: 18pt; height: 18pt; display: inline-block; vertical-align: middle;"></td>
              <td class="cl-fg-hdr-title">
                <div class="cl-fg-hdr-main">LABEL FINISHED GOODS</div>
                <div class="cl-fg-hdr-sub">CHAO LONG INDIA PVT LTD</div>
              </td>
              <td class="cl-fg-hdr-right">
                <div class="cl-fg-docno">F-PROD-28-00</div>
                <div class="cl-fg-boxval">{{ lbl.box_no }}/{{ lbl.total_boxes }}</div>
                <div class="cl-fg-boxlbl">Box No.</div>
              </td>
            </tr>
            <tr class="cl-fg-data-row">
              <td class="cl-fg-k">Cust. Name</td>
              <td colspan="2" class="cl-fg-v" style="font-size: 8.2pt;">{{ lbl.cust_name }}</td>
            </tr>
            <tr class="cl-fg-data-row">
              <td class="cl-fg-k">Model</td>
              <td colspan="2" class="cl-fg-v" style="font-size: 7.5pt;">{{ lbl.model }}</td>
            </tr>
            <tr class="cl-fg-data-row">
              <td class="cl-fg-k">Part Name</td>
              <td colspan="2" class="cl-fg-v" style="font-size: 7pt;">{{ lbl.part_name }}</td>
            </tr>
            <tr class="cl-fg-data-row">
              <td class="cl-fg-k">Part Number</td>
              <td colspan="2" class="cl-fg-v" style="font-size: 8.2pt;">{{ lbl.part_number }}</td>
            </tr>
            <tr class="cl-fg-data-row">
              <td class="cl-fg-k">Qty</td>
              <td class="cl-fg-v" style="text-align: center; font-size: 8.5pt;">{{ lbl.qty_pcs }} <span style="font-weight: 400;">Nos</span></td>
              <td class="cl-fg-qa-hdr">QA JUDGEMENT</td>
            </tr>
            <tr class="cl-fg-data-row">
              <td class="cl-fg-k">Prod. Date</td>
              <td class="cl-fg-v" style="text-align: center; font-size: 7.2pt;">{{ lbl.prod_date }}</td>
              <td rowspan="2" class="cl-fg-qa-box"></td>
            </tr>
            <tr class="cl-fg-data-row">
              <td class="cl-fg-k">Inspector</td>
              <td class="cl-fg-v" style="text-align: center; font-size: 7.2pt;">{{ lbl.inspector }}</td>
            </tr>
            <tr class="cl-fg-bcode-row">
              <td colspan="3" class="cl-fg-bcode-cell">
                <img src="{{ lbl.barcode_uri }}" alt="{{ lbl.barcode_text }}">
              </td>
            </tr>
          </table>
        </div>
      </td>
      {% endfor %}
      {% if row_pair | length == 1 %}
      <td></td>
      {% endif %}
    </tr>
    {% endfor %}
  </table>
</div>
{% endfor %}
"""


def install_all():
    logo_path = "/home/frappe/frappe-bench/sites/frontend/public/files/logo.png"
    with open(logo_path, "rb") as lf:
        logo_src = "data:image/png;base64," + base64.b64encode(lf.read()).decode("ascii")

    specs = [
        ("Chaolong Sales Order", "Sales Order", "Selling", build_sales_order_html(), True, None),
        ("Chaolong Sales Invoice", "Sales Invoice", "Accounts", build_sales_invoice_html(), True, None),
        ("Chaolong Delivery Note", "Delivery Note", "Stock", build_delivery_note_html(), True, None),
        ("Chaolong Material Request", "Material Request", "Stock", build_material_request_html(), True, None),
        ("Chaolong Work Order", "Work Order", "Manufacturing", build_work_order_html(), True, (5, 5, 10, 10)),
        ("Chaolong FG Label", "Stock Entry", "Stock", build_fg_label_html(), False, (1, 1, 1, 1)),
        ("Chaolong Work Order FG Label", "Work Order", "Manufacturing", build_fg_label_html(), False, (1, 1, 1, 1)),
    ]
    for pf_name, doctype, module, raw_html, set_default, margins in specs:
        html = raw_html.replace("__LOGO_SRC__", logo_src)
        pf = frappe.get_doc("Print Format", pf_name) if frappe.db.exists("Print Format", pf_name) else frappe.new_doc("Print Format")
        pf.name = pf_name
        pf.doc_type = doctype
        pf.module = module
        pf.standard = "No"
        pf.custom_format = 1
        pf.print_format_type = "Jinja"
        pf.pdf_generator = "wkhtmltopdf"
        pf.page_number = "Hide"
        if margins:
            pf.margin_top, pf.margin_bottom, pf.margin_left, pf.margin_right = margins
        pf.html = html
        pf.disabled = 0
        pf.save(ignore_permissions=True)

        if set_default:
            frappe.make_property_setter({
                "doctype": doctype,
                "property": "default_print_format",
                "value": pf_name,
                "property_type": "Data",
                "doctype_or_field": "DocType",
            })
            print("INSTALLED & DEFAULT:", pf_name, "->", doctype)
        else:
            print("INSTALLED:", pf_name, "->", doctype)

    frappe.db.commit()
    frappe.clear_cache()


if __name__ == "__main__":
    sys.path.insert(0, "/home/frappe/frappe-bench/apps/frappe")
    frappe.init(site="frontend")
    frappe.connect()
    frappe.set_user("Administrator")
    install_all()
    frappe.destroy()
