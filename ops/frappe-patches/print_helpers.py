"""Jinja print helpers for Chaolong ERPNext Print Formats (Work Order & FG Label)."""

import base64
import io
import os
import re

import barcode
from barcode.writer import ImageWriter
import frappe
from PIL import Image, ImageDraw, ImageFont
import pyqrcode


LOGO_PATH = "/home/frappe/frappe-bench/sites/frontend/public/files/logo.png"

FG_MODEL_MAP = {
    "BKJ-H5810-00-00-80": "BKJ-00",
    "BKJ-H5810-01": "BKJ-00",
    "78000-BKJ0-001-00": "BKJ-00",
    "D52-H5810-02-00-80": "D52-02",
    "D52-H5810-03-00-80": "D52-03",
    "D52-H5810-04-00-80": "D52-04",
    "D52-H5810-04": "D52-04",
    "78000-D520-005-00": "D52-04",
    "DH7-H5810-00-00-80": "DH7-00",
    "DH7-H5810-01": "DH7-00",
    "78700-DH70-002-00": "DH7-00",
}


def _resolve_fg_model_and_name(part_number, item_code, fallback_name):
    pn = str(part_number or "").strip().upper()
    ic = str(item_code or "").strip().upper()
    model = FG_MODEL_MAP.get(pn) or FG_MODEL_MAP.get(ic)
    if not model:
        m = re.match(r"^([A-Z0-9]{3})-H5810-([0-9]{2})", pn)
        if m:
            model = f"{m.group(1)}-{m.group(2)}"
    if model or "H5810" in pn or ic in FG_MODEL_MAP:
        return (model or pn.split("-")[0]), "COMMUNICATION CONTROL UNIT ASSY"
    return (pn.split("-")[0] if "-" in pn else pn), (fallback_name or ic)


def _clean_qr_part_no(part_no):
    s = str(part_no or "").strip()
    if s.endswith("-00-80"):
        return s[:-6]
    if len(s) > 10 and re.search(r"-[0-9A-Za-z]{2}-[0-9A-Za-z]{2}$", s):
        return s[:-6]
    return s


def _format_qr_qty(qty):
    if qty is None or qty == "":
        return "0001"
    digits = re.sub(r"[^0-9]", "", str(int(float(qty)) if isinstance(qty, (int, float)) else str(qty)))
    return (digits or "1").zfill(4)


def cl_wo_qr_text(wo_no, part_no, plan, shift="0"):
    """Build Work Order QR payload matching C:\\app-stock woSheetPdf.js."""
    clean_part = _clean_qr_part_no(part_no)
    qr_plan = _format_qr_qty(plan)
    sh = str(shift if shift is not None else "0").strip() or "0"
    return f"{str(wo_no or '').strip()}-P{clean_part}-Q{qr_plan}-S{sh}"


def cl_wo_qr_data_uri(text):
    """Render Work Order QR (ECC H) with centered white box & red Chaolong logo as PNG data URI."""
    qr = pyqrcode.create(str(text or ""), error="H")
    matrix = qr.code
    n = len(matrix)
    quiet = 1
    total_mods = n + quiet * 2
    scale = max(6, 420 // total_mods)
    img_size = total_mods * scale

    img = Image.new("RGB", (img_size, img_size), "#FFFFFF")
    draw = ImageDraw.Draw(img)
    for r, row in enumerate(matrix):
        for c, val in enumerate(row):
            if val:
                x0 = (c + quiet) * scale
                y0 = (r + quiet) * scale
                draw.rectangle([x0, y0, x0 + scale - 1, y0 + scale - 1], fill="#000000")

    # Center white box (26%) + red logo (82% of box)
    box_size = int(round(img_size * 0.26))
    bx0 = (img_size - box_size) // 2
    draw.rectangle([bx0, bx0, bx0 + box_size, bx0 + box_size], fill="#FFFFFF")

    if os.path.exists(LOGO_PATH):
        logo = Image.open(LOGO_PATH).convert("RGBA")
        logo_size = int(round(box_size * 0.82))
        logo = logo.resize((logo_size, logo_size), Image.Resampling.LANCZOS)
        lx0 = (img_size - logo_size) // 2
        img.paste(logo, (lx0, lx0), logo)

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def cl_fg_barcode_text(prod_date, qty, box_no, part_number, wo_no):
    """Build FG Label Code128 payload matching C:\\app-fg stock-box-tools.js."""
    s_date = str(prod_date or "")[:10]
    parts = s_date.split("-")
    if len(parts) == 3 and len(parts[0]) == 4:
        dd = f"{parts[2]}{parts[1]}{parts[0][2:]}"
    else:
        dd = "000000"
    qty_s = str(int(float(qty or 0))).zfill(2)
    box_s = str(int(box_no or 1)).zfill(3)
    part_s = str(part_number or "").replace("-", "").upper()
    seq_s = str(wo_no or "").split("-")[-1].zfill(3)
    return f"{dd}|{qty_s}|{box_s}|{part_s}|{seq_s}"


def cl_fg_barcode_data_uri(text):
    """Render Code128 barcode + centered human-readable text as crisp PNG data URI."""
    code128 = barcode.get("code128", str(text or ""), writer=ImageWriter())
    raw_buf = io.BytesIO()
    code128.write(
        raw_buf,
        options={
            "write_text": False,
            "module_width": 0.36,
            "module_height": 22.0,
            "quiet_zone": 1.5,
            "dpi": 200,
        },
    )
    raw_buf.seek(0)
    bar_img = Image.open(raw_buf).convert("RGB")
    # Crop top/bottom whitespace from python-barcode ImageWriter so bars fill space cleanly
    gray = bar_img.convert("L")
    inv = gray.point(lambda p: 255 if p < 200 else 0)
    bbox_bars = inv.getbbox()
    if bbox_bars:
        bar_img = bar_img.crop((0, max(0, bbox_bars[1] - 2), bar_img.width, min(bar_img.height, bbox_bars[3] + 2)))
    bw, bh = bar_img.size

    # Add crisp human-readable text strip tight below bars
    font = None
    for fpath in [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]:
        if os.path.exists(fpath):
            font = ImageFont.truetype(fpath, 22)
            break
    if font is None:
        font = ImageFont.load_default()

    txt_h = 26
    out = Image.new("RGB", (bw, bh + txt_h), "#FFFFFF")
    out.paste(bar_img, (0, 0))
    draw = ImageDraw.Draw(out)
    bbox = draw.textbbox((0, 0), str(text), font=font)
    tw = bbox[2] - bbox[0]
    tx = max(0, (bw - tw) // 2)
    draw.text((tx, bh + 1), str(text), fill="#000000", font=font)

    final_buf = io.BytesIO()
    out.save(final_buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(final_buf.getvalue()).decode("ascii")


def cl_fg_labels_for_doc(doc):
    """Build list of FG label dicts for Stock Entry or Work Order."""
    labels = []
    doctype = getattr(doc, "doctype", "")
    inspector = frappe.utils.get_fullname(doc.owner) if getattr(doc, "owner", None) else "Production"

    if doctype == "Work Order":
        rows = [
            {
                "item_code": doc.production_item,
                "item_name": doc.item_name,
                "qty": doc.qty,
                "wo_no": doc.name,
                "prod_date": str(doc.planned_start_date or doc.creation)[:10],
            }
        ]
    elif doctype == "Stock Entry":
        fg_rows = [r for r in (doc.items or []) if getattr(r, "is_finished_item", 0)]
        if not fg_rows:
            fg_rows = [r for r in (doc.items or []) if getattr(r, "t_warehouse", None)]
        rows = [
            {
                "item_code": r.item_code,
                "item_name": r.item_name,
                "qty": r.qty,
                "wo_no": doc.work_order or doc.name,
                "prod_date": str(doc.posting_date or doc.creation)[:10],
            }
            for r in fg_rows
        ]
    else:
        rows = []

    for r in rows:
        item_doc = frappe.get_cached_doc("Item", r["item_code"]) if frappe.db.exists("Item", r["item_code"]) else None
        cust_name = "INDIA YAMAHA MOTOR"
        part_number = r["item_code"]
        if item_doc and getattr(item_doc, "customer_items", None):
            c0 = item_doc.customer_items[0]
            if c0.customer_name and c0.customer_name != "IYM":
                cust_name = c0.customer_name
            if c0.ref_code:
                part_number = c0.ref_code

        model, part_name = _resolve_fg_model_and_name(part_number, r["item_code"], r["item_name"])
        if item_doc and getattr(item_doc, "custom_model_code", None):
            model = item_doc.custom_model_code

        total_qty = int(round(float(r["qty"] or 0))) or 1
        box_cap = 50
        num_boxes = max(1, (total_qty + box_cap - 1) // box_cap)
        rem = total_qty
        for b_idx in range(1, num_boxes + 1):
            b_qty = min(box_cap, rem) if b_idx < num_boxes else max(1, rem)
            rem -= b_qty
            b_text = cl_fg_barcode_text(r["prod_date"], b_qty, b_idx, part_number, r["wo_no"])
            p_parts = r["prod_date"].split("-")
            prod_disp = f"{p_parts[2]}/{p_parts[1]}/{p_parts[0]}" if len(p_parts) == 3 else r["prod_date"]
            labels.append(
                {
                    "cust_name": cust_name,
                    "model": model,
                    "part_name": part_name,
                    "part_number": part_number,
                    "qty_pcs": b_qty,
                    "prod_date": prod_disp,
                    "inspector": "",
                    "box_no": b_idx,
                    "total_boxes": num_boxes,
                    "barcode_text": b_text,
                    "barcode_uri": cl_fg_barcode_data_uri(b_text),
                }
            )
    return labels
