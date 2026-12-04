"""Kontrol manufaktur Chaolong:
1. Validasi QR 24-char Hex -> generate & verifikasi Serial Number 14-char (formula edge-app).
2. Anti-duplikat QR Code Label & Serial Number pada Serial No, Stock Entry, dan Delivery Note.
3. Validasi Curing PU minimal 12 jam (dari waktu masuk ke WIP Curing PU - INCL).
"""

import json
import re

import frappe
from frappe import _
from frappe.utils import flt, get_datetime, now_datetime

DEFAULT_QR_LENGTH = 24
DEFAULT_SN_LENGTH = 14
DEFAULT_PREFIX_LENGTH = 4
DEFAULT_POSITIONS = [8, 15, 21, 1, 13, 18, 7, 23, 3, 14, 11, 2, 17, 20]
CURING_WAREHOUSE = "WIP Curing PU - INCL"
DEFAULT_CURING_HOURS = 12.0


def _parse_positions(positions_raw):
    if not positions_raw:
        return list(DEFAULT_POSITIONS)
    if isinstance(positions_raw, (list, tuple)):
        return [int(x) for x in positions_raw]
    try:
        parsed = json.loads(positions_raw)
        if isinstance(parsed, list) and all(isinstance(n, int) for n in parsed) and parsed:
            return parsed
    except Exception:
        pass
    return list(DEFAULT_POSITIONS)


def _get_item_qr_config(item_code=None):
    cfg = {
        "enable": False,
        "qr_length": DEFAULT_QR_LENGTH,
        "sn_positions": list(DEFAULT_POSITIONS),
        "sn_length": DEFAULT_SN_LENGTH,
        "prefix_length": DEFAULT_PREFIX_LENGTH,
        "qr_prefix": "",
        "curing_hours": DEFAULT_CURING_HOURS,
    }
    if not item_code or not frappe.db.exists("Item", item_code):
        return cfg
    row = frappe.db.get_value(
        "Item",
        item_code,
        [
            "custom_enable_qr_sn",
            "custom_qr_length",
            "custom_sn_positions",
            "custom_qr_prefix",
            "custom_curing_hours",
        ],
        as_dict=True,
    )
    if not row:
        return cfg
    cfg["enable"] = bool(row.get("custom_enable_qr_sn"))
    if row.get("custom_qr_length"):
        cfg["qr_length"] = int(row.get("custom_qr_length"))
    cfg["sn_positions"] = _parse_positions(row.get("custom_sn_positions"))
    cfg["sn_length"] = len(cfg["sn_positions"]) or DEFAULT_SN_LENGTH
    if row.get("custom_qr_prefix"):
        cfg["qr_prefix"] = str(row.get("custom_qr_prefix")).strip().upper()
    if flt(row.get("custom_curing_hours")) > 0:
        cfg["curing_hours"] = flt(row.get("custom_curing_hours"))
    return cfg


def validate_qr_format(qr_code, qr_length=DEFAULT_QR_LENGTH):
    if not isinstance(qr_code, str):
        frappe.throw(_("QR Code tidak valid."))
    trimmed = qr_code.strip().upper()
    if len(trimmed) != qr_length:
        frappe.throw(
            _("QR Code harus {0} karakter Hex (diterima: {1} karakter).").format(
                qr_length, len(trimmed)
            )
        )
    if not re.fullmatch(rf"[0-9A-F]{{{qr_length}}}", trimmed):
        frappe.throw(_("QR Code harus berupa karakter hexadecimal (0-9, A-F)."))
    return trimmed


def generate_sn_from_qr(qr_code, positions=None):
    data = validate_qr_format(qr_code, len(qr_code.strip()))
    pos_list = positions or DEFAULT_POSITIONS
    sn_chars = []
    for pos in pos_list:
        idx = int(pos) - 1
        if 0 <= idx < len(data):
            sn_chars.append(data[idx])
    return "".join(sn_chars)


@frappe.whitelist()
def parse_qr_to_sn(qr_code, item_code=None):
    """Parse QR 24-char Hex menjadi Serial Number 14-char sesuai formula edge-app."""
    cfg = _get_item_qr_config(item_code)
    normalized_qr = validate_qr_format(qr_code, cfg["qr_length"])
    sn = generate_sn_from_qr(normalized_qr, cfg["sn_positions"])

    if cfg["qr_prefix"] and not sn.startswith(cfg["qr_prefix"]):
        frappe.throw(
            _("Prefix Serial Number '{0}' tidak sesuai dengan prefix Item '{1}'.").format(
                sn[: len(cfg["qr_prefix"])], cfg["qr_prefix"]
            )
        )

    dup_qr = frappe.db.get_value("Serial No", {"custom_qr_code": normalized_qr}, "name")
    dup_sn = frappe.db.exists("Serial No", sn)
    return {
        "qr_code": normalized_qr,
        "serial_no": sn,
        "duplicate_qr": dup_qr,
        "duplicate_sn": sn if dup_sn else None,
    }


def validate_serial_no(doc, method=None):
    """Validasi Barcode PCB Assy, format QR 24-Hex, kecocokan SN 14-char, dan anti-duplikat."""
    pcb_bc = (doc.get("custom_pcb_barcode") or "").strip().upper()
    if pcb_bc:
        if not re.fullmatch(r"[A-Z0-9]{10,32}", pcb_bc):
            frappe.throw(
                _("PCB Assy Barcode '{0}' harus berupa alfanumerik 10-32 karakter (contoh: BWP0T12404160029).").format(
                    pcb_bc
                )
            )
        doc.custom_pcb_barcode = pcb_bc
        dup_pcb = frappe.db.get_value(
            "Serial No",
            {"custom_pcb_barcode": pcb_bc, "name": ["!=", doc.name or ""]},
            "name",
        )
        if dup_pcb:
            frappe.throw(
                _("Duplikat PCB Assy Barcode! Barcode '{0}' sudah terdaftar pada Serial Number '{1}'.").format(
                    pcb_bc, dup_pcb
                )
            )

    if not doc.get("custom_qr_code"):
        return

    cfg = _get_item_qr_config(doc.item_code)
    normalized_qr = validate_qr_format(doc.custom_qr_code, cfg["qr_length"])
    doc.custom_qr_code = normalized_qr

    # Anti-duplikat QR Code across all Serial No
    existing_sn = frappe.db.get_value(
        "Serial No",
        {"custom_qr_code": normalized_qr, "name": ["!=", doc.name]},
        "name",
    )
    if existing_sn:
        frappe.throw(
            _("Duplikat QR Code! QR '{0}' sudah terdaftar pada Serial Number '{1}'.").format(
                normalized_qr, existing_sn
            )
        )

    expected_sn = generate_sn_from_qr(normalized_qr, cfg["sn_positions"])
    if cfg["enable"] or len(str(doc.name or "")) == len(expected_sn):
        if str(doc.name).strip().upper() != expected_sn:
            frappe.throw(
                _(
                    "Serial Number '{0}' tidak cocok dengan hasil parsing QR '{1}' (seharusnya '{2}')."
                ).format(doc.name, normalized_qr, expected_sn)
            )
    if cfg["qr_prefix"] and not str(doc.name).upper().startswith(cfg["qr_prefix"]):
        frappe.throw(
            _("Serial Number '{0}' harus diawali prefix '{1}'.").format(
                doc.name, cfg["qr_prefix"]
            )
        )


def _extract_row_serial_nos(row):
    serials = []
    if row.get("serial_no"):
        for s in re.split(r"[\n,]+", str(row.serial_no)):
            s = s.strip()
            if s:
                serials.append(s)
    bundle = row.get("serial_and_batch_bundle")
    if bundle and frappe.db.exists("Serial and Batch Bundle", bundle):
        bundle_sns = frappe.get_all(
            "Serial and Batch Entry",
            filters={"parent": bundle, "serial_no": ["is", "set"]},
            pluck="serial_no",
        )
        for s in bundle_sns:
            if s and s not in serials:
                serials.append(s)
    return serials


def _check_no_duplicate_serials_and_qrs(items, context_label):
    seen_sn = set()
    all_sns = []
    for row in items or []:
        for sn in _extract_row_serial_nos(row):
            if sn in seen_sn:
                frappe.throw(
                    _("Duplikat Serial Number '{0}' ditemukan di dalam {1}.").format(
                        sn, context_label
                    )
                )
            seen_sn.add(sn)
            all_sns.append(sn)

    if all_sns:
        rows = frappe.get_all(
            "Serial No",
            filters={"name": ["in", all_sns], "custom_qr_code": ["is", "set"]},
            fields=["name", "custom_qr_code"],
        )
        seen_qr = {}
        for r in rows:
            qr = str(r.custom_qr_code).strip().upper()
            if qr in seen_qr and seen_qr[qr] != r.name:
                frappe.throw(
                    _("Duplikat QR Code '{0}' antara Serial No '{1}' dan '{2}'.").format(
                        qr, seen_qr[qr], r.name
                    )
                )
            seen_qr[qr] = r.name


RACK_LAYERS = 7
RACK_ROWS = ("A", "B")
RACK_COLS = 3
RACK_PER_LAYER = len(RACK_ROWS) * RACK_COLS
RACK_MAX_JIGS = RACK_LAYERS * RACK_PER_LAYER  # 42 slots: L1-A1 .. L7-B3


def normalize_jig_id(raw):
    t = str(raw or "").strip().upper()
    if not t:
        return ""
    m = re.match(r"^JIG-0*(\d+)$", t)
    if m:
        return f"JIG-{int(m.group(1)):02d}"
    return t


def jig_number(normalized):
    m = re.match(r"^JIG-(\d{2,})$", str(normalized or ""))
    if not m:
        return None
    n = int(m.group(1))
    return n if 1 <= n <= RACK_MAX_JIGS else None


def slot_key_from_jig(jig_num):
    if not jig_num or jig_num < 1 or jig_num > RACK_MAX_JIGS:
        return ""
    layer = ((jig_num - 1) // RACK_PER_LAYER) + 1
    idx = (jig_num - 1) % RACK_PER_LAYER
    row_letter = RACK_ROWS[idx // RACK_COLS]
    col = (idx % RACK_COLS) + 1
    return f"L{layer}-{row_letter}{col}"


def _wrap_tag(n):
    return ((int(n) - 1) % RACK_MAX_JIGS) + 1


def _get_rack_seq(key):
    val = frappe.db.get_default(key)
    try:
        return _wrap_tag(int(val or 1))
    except Exception:
        return 1


def _advance_rack_seq(key, used_tag):
    nxt = _wrap_tag(int(used_tag) + 1)
    frappe.db.set_default(key, str(nxt))
    return nxt


def _is_admin_override(doc):
    reason = str(doc.get("custom_curing_override_reason") or "").strip()
    if not reason:
        return False
    if "System Manager" not in frappe.get_roles(frappe.session.user):
        frappe.throw(_("Force Out / Override urutan Jig hanya diizinkan untuk Admin (System Manager)."))
    if len(reason) < 5:
        frappe.throw(_("Alasan Force Out / Override wajib diisi minimal 5 karakter."))
    return True


@frappe.whitelist()
def get_pu_rack_state():
    """Return status 42 slot Rak PU Curing (L1-A1..L7-B3) beserta sisa waktu curing 12 jam."""
    active_rows = frappe.db.sql(
        """
        SELECT custom_curing_jig, custom_curing_slot,
               MIN(custom_curing_start_time) AS start_time,
               COUNT(*) AS qty,
               MAX(item_code) AS item_code
        FROM `tabSerial No`
        WHERE IFNULL(custom_curing_jig, '') != ''
          AND custom_curing_start_time IS NOT NULL
          AND custom_curing_end_time IS NULL
        GROUP BY custom_curing_jig, custom_curing_slot
        """,
        as_dict=True,
    )
    by_slot = {}
    now = now_datetime()
    for r in active_rows:
        st = get_datetime(r.start_time)
        elapsed_h = round((now - st).total_seconds() / 3600.0, 2)
        by_slot[r.custom_curing_slot] = {
            "jig": r.custom_curing_jig,
            "slot": r.custom_curing_slot,
            "item_code": r.item_code,
            "qty": r.qty,
            "start_time": str(r.start_time),
            "elapsed_hours": elapsed_h,
            "ready": elapsed_h >= DEFAULT_CURING_HOURS,
        }
    recent_logs = frappe.db.sql(
        """
        SELECT DISTINCT se.name, se.posting_date, se.posting_time,
               se.custom_curing_jig, se.custom_curing_slot,
               se.work_order, se.owner,
               MAX(CASE WHEN sed.t_warehouse = %s THEN 'IN' ELSE 'OUT' END) AS action,
               SUM(sed.qty) AS qty
        FROM `tabStock Entry` se
        INNER JOIN `tabStock Entry Detail` sed ON sed.parent = se.name
        WHERE se.docstatus = 1
          AND (sed.t_warehouse = %s OR sed.s_warehouse = %s)
        GROUP BY se.name, se.posting_date, se.posting_time,
                 se.custom_curing_jig, se.custom_curing_slot, se.work_order, se.owner
        ORDER BY se.posting_date DESC, se.posting_time DESC, se.creation DESC
        LIMIT 20
        """,
        (CURING_WAREHOUSE, CURING_WAREHOUSE, CURING_WAREHOUSE),
        as_dict=True,
    )
    open_wos = frappe.get_all(
        "Work Order",
        filters={"status": ["in", ["Not Started", "In Process"]], "docstatus": 1},
        fields=["name", "production_item", "item_name", "qty"],
        order_by="creation desc",
        limit=30,
    )
    return {
        "next_in_jig": f"JIG-{_get_rack_seq('incl_rack_next_in'):02d}",
        "next_out_jig": f"JIG-{_get_rack_seq('incl_rack_next_out'):02d}",
        "standard_hours": DEFAULT_CURING_HOURS,
        "max_jigs": RACK_MAX_JIGS,
        "layers": RACK_LAYERS,
        "rows": list(RACK_ROWS),
        "cols": RACK_COLS,
        "is_admin": "System Manager" in frappe.get_roles(frappe.session.user),
        "server_now": str(now),
        "active_slots": by_slot,
        "recent_logs": recent_logs,
        "open_work_orders": open_wos,
    }


@frappe.whitelist()
def scan_pu_rack(jig_id, serial_nos="", work_order="", item_code="", override_reason=""):
    """Scan IN (Assembly -> WIP Curing PU) atau OUT (WIP Curing PU -> Final Inspection) via Stock Entry."""
    jig_norm = normalize_jig_id(jig_id)
    j_num = jig_number(jig_norm)
    if not jig_norm or j_num is None:
        frappe.throw(_("Jig Code '{0}' tidak valid. Gunakan JIG-01 s.d. JIG-{1:02d}.").format(jig_id, RACK_MAX_JIGS))
    slot_key = slot_key_from_jig(j_num)

    # Cek apakah Jig sedang aktif terisi di WIP Curing PU
    active_sns = frappe.get_all(
        "Serial No",
        filters={
            "custom_curing_jig": jig_norm,
            "custom_curing_start_time": ["is", "set"],
            "custom_curing_end_time": ["is", "not set"],
        },
        fields=["name", "item_code"],
    )

    company = frappe.defaults.get_user_default("Company") or "CHAO LONG INDIA PRIVATE LIMITED"
    assembly_wh = "WIP Assembly Line - INCL"
    final_wh = "WIP Final Inspection - INCL"

    se = frappe.new_doc("Stock Entry")
    se.company = company
    se.stock_entry_type = "Material Transfer"
    se.custom_curing_jig = jig_norm
    se.custom_curing_slot = slot_key
    if override_reason:
        se.custom_curing_override_reason = str(override_reason).strip()

    if active_sns:
        # OUT flow: WIP Curing PU -> WIP Final Inspection
        action = "OUT"
        by_item = {}
        for row in active_sns:
            by_item.setdefault(row.item_code, []).append(row.name)
        for ic, sns in by_item.items():
            se.append(
                "items",
                {
                    "item_code": ic,
                    "s_warehouse": CURING_WAREHOUSE,
                    "t_warehouse": final_wh,
                    "qty": len(sns),
                    "use_serial_batch_fields": 1,
                    "serial_no": "\n".join(sns),
                },
            )
    else:
        # IN flow: WIP Assembly Line -> WIP Curing PU
        action = "IN"
        wo_name = str(work_order or "").strip()
        ic = str(item_code or "").strip()
        if wo_name and not ic:
            ic = frappe.db.get_value("Work Order", wo_name, "production_item") or ""
        if not ic:
            frappe.throw(_("Item Code atau Work Order wajib diisi untuk Scan IN."))
        if wo_name:
            se.work_order = wo_name

        raw_tokens = [t.strip() for t in re.split(r"[\s,;]+", str(serial_nos or "")) if t.strip()]
        if not raw_tokens:
            frappe.throw(_("Masukkan minimal 1 Serial No atau QR Code 24-Hex untuk Scan IN."))

        cfg = _get_item_qr_config(ic)
        sn_list = []
        for tok in raw_tokens:
            if cfg["enabled"] and len(tok) == cfg["qr_length"]:
                norm_qr = validate_qr_format(tok, cfg["qr_length"])
                sn_val = extract_sn_from_qr(norm_qr, cfg["positions"])
                if not frappe.db.exists("Serial No", sn_val):
                    sn_doc = frappe.get_doc(
                        {
                            "doctype": "Serial No",
                            "serial_no": sn_val,
                            "item_code": ic,
                            "custom_qr_code": norm_qr,
                        }
                    )
                    sn_doc.insert(ignore_permissions=True)
                sn_list.append(sn_val)
            else:
                sn_list.append(tok)

        se.append(
            "items",
            {
                "item_code": ic,
                "s_warehouse": assembly_wh,
                "t_warehouse": CURING_WAREHOUSE,
                "qty": len(sn_list),
                "use_serial_batch_fields": 1,
                "serial_no": "\n".join(sn_list),
            },
        )

    se.insert(ignore_permissions=True)
    se.submit()
    frappe.db.commit()
    return {
        "ok": True,
        "action": action,
        "jig": jig_norm,
        "slot": slot_key,
        "stock_entry": se.name,
        "state": get_pu_rack_state(),
    }


def _get_curing_start_time(sn):
    start_dt = frappe.db.get_value("Serial No", sn, "custom_curing_start_time")
    if start_dt:
        return get_datetime(start_dt)

    # Fallback: cari Stock Entry terakhir yang memasukkan Serial No ke WIP Curing PU - INCL
    rows = frappe.db.sql(
        """
        SELECT se.posting_date, se.posting_time
        FROM `tabStock Entry` se
        INNER JOIN `tabStock Entry Detail` sed ON sed.parent = se.name
        LEFT JOIN `tabSerial and Batch Entry` sbe ON sbe.parent = sed.serial_and_batch_bundle
        WHERE se.docstatus = 1
          AND sed.t_warehouse = %s
          AND (
              FIND_IN_SET(%s, REPLACE(IFNULL(sed.serial_no, ''), '\n', ',')) > 0
              OR sbe.serial_no = %s
          )
        ORDER BY se.posting_date DESC, se.posting_time DESC, se.creation DESC
        LIMIT 1
        """,
        (CURING_WAREHOUSE, sn, sn),
        as_dict=True,
    )
    if rows:
        return get_datetime(f"{rows[0].posting_date} {rows[0].posting_time}")
    return None


def validate_stock_entry(doc, method=None):
    """Validasi anti-duplikat SN/QR, urutan Rak PU Curing (JIG-01..42 FIFO), dan minimal 12 jam."""
    _check_no_duplicate_serials_and_qrs(doc.get("items"), _("Stock Entry"))

    has_in = any(r.get("t_warehouse") == CURING_WAREHOUSE for r in (doc.get("items") or []))
    has_out = any(r.get("s_warehouse") == CURING_WAREHOUSE for r in (doc.get("items") or []))
    is_override = _is_admin_override(doc) if (has_in or has_out) else False

    jig_raw = doc.get("custom_curing_jig")
    jig_norm = normalize_jig_id(jig_raw)
    j_num = jig_number(jig_norm) if jig_norm else None

    if jig_norm:
        if j_num is None:
            frappe.throw(_("Jig Code '{0}' tidak valid. Gunakan format JIG-01 s.d. JIG-{1:02d}.").format(jig_raw, RACK_MAX_JIGS))
        doc.custom_curing_jig = jig_norm
        doc.custom_curing_slot = slot_key_from_jig(j_num)

    if has_in and jig_norm:
        expected_in = _get_rack_seq("incl_rack_next_in")
        if not is_override and j_num != expected_in:
            frappe.throw(
                _("Urutan Rak PU (IN) harus JIG-{0:02d} (Slot {1}). '{2}' belum gilirannya.").format(
                    expected_in, slot_key_from_jig(expected_in), jig_norm
                )
            )
        occupied = frappe.db.exists(
            "Serial No",
            {
                "custom_curing_jig": jig_norm,
                "custom_curing_start_time": ["is", "set"],
                "custom_curing_end_time": ["is", "not set"],
            },
        )
        if occupied:
            frappe.throw(
                _("Jig '{0}' (Slot {1}) sedang terisi oleh batch lain yang belum di-OUT.").format(
                    jig_norm, doc.custom_curing_slot
                )
            )

    if has_out and jig_norm:
        expected_out = _get_rack_seq("incl_rack_next_out")
        if not is_override and j_num != expected_out:
            frappe.throw(
                _("Urutan Rak PU (OUT) harus JIG-{0:02d} (Slot {1}). '{2}' belum gilirannya.").format(
                    expected_out, slot_key_from_jig(expected_out), jig_norm
                )
            )

    exit_dt = (
        get_datetime(f"{doc.posting_date} {doc.posting_time}")
        if doc.get("posting_date") and doc.get("posting_time")
        else now_datetime()
    )

    for row in doc.get("items") or []:
        if row.get("s_warehouse") != CURING_WAREHOUSE:
            continue
        serials = _extract_row_serial_nos(row)
        if not serials:
            continue

        cfg = _get_item_qr_config(row.item_code)
        min_hours = cfg["curing_hours"] or DEFAULT_CURING_HOURS

        for sn in serials:
            start_dt = _get_curing_start_time(sn)
            if not start_dt:
                frappe.throw(
                    _(
                        "Serial No '{0}' tidak memiliki catatan waktu masuk ke '{1}'."
                    ).format(sn, CURING_WAREHOUSE)
                )
            elapsed_seconds = (exit_dt - start_dt).total_seconds()
            required_seconds = min_hours * 3600.0
            if not is_override and elapsed_seconds < required_seconds:
                remain_sec = max(0, int(required_seconds - elapsed_seconds))
                rem_h = remain_sec // 3600
                rem_m = (remain_sec % 3600) // 60
                elapsed_h = int(max(0, elapsed_seconds) // 3600)
                elapsed_m = int((max(0, elapsed_seconds) % 3600) // 60)
                frappe.throw(
                    _(
                        "Curing PU belum selesai untuk Serial No '{0}': baru {1} jam {2} menit "
                        "(minimal {3:g} jam; sisa {4} jam {5} menit)."
                    ).format(sn, elapsed_h, elapsed_m, min_hours, rem_h, rem_m)
                )


def on_submit_stock_entry(doc, method=None):
    """Catat Jig, Slot Rak, dan waktu masuk/keluar WIP Curing PU pada Serial No serta update FIFO Rak."""
    posting_dt = (
        get_datetime(f"{doc.posting_date} {doc.posting_time}")
        if doc.get("posting_date") and doc.get("posting_time")
        else now_datetime()
    )
    jig_norm = normalize_jig_id(doc.get("custom_curing_jig"))
    j_num = jig_number(jig_norm) if jig_norm else None
    slot_key = slot_key_from_jig(j_num) if j_num else ""
    moved_in = False
    moved_out = False

    for row in doc.get("items") or []:
        serials = _extract_row_serial_nos(row)
        if not serials:
            continue
        if row.get("t_warehouse") == CURING_WAREHOUSE:
            moved_in = True
            for sn in serials:
                if frappe.db.exists("Serial No", sn):
                    vals = {
                        "custom_curing_start_time": posting_dt,
                        "custom_curing_end_time": None,
                    }
                    if jig_norm:
                        vals["custom_curing_jig"] = jig_norm
                        vals["custom_curing_slot"] = slot_key
                    frappe.db.set_value("Serial No", sn, vals, update_modified=False)
        if row.get("s_warehouse") == CURING_WAREHOUSE:
            moved_out = True
            for sn in serials:
                if frappe.db.exists("Serial No", sn):
                    frappe.db.set_value(
                        "Serial No",
                        sn,
                        "custom_curing_end_time",
                        posting_dt,
                        update_modified=False,
                    )

    if moved_in and j_num:
        _advance_rack_seq("incl_rack_next_in", j_num)
    if moved_out and j_num:
        _advance_rack_seq("incl_rack_next_out", j_num)


DESTINATION_CODES = {
    "Chennai": "2S853",
    "Surajpur": "23853",
}

DELIVERY_TYPE_CODES = {
    ("Chennai", "Regular"): "9962",
    ("Chennai", "Non Regular"): "1236",
    ("Chennai", "CKD"): "2S85",
    ("Surajpur", "Regular"): "9101",
    ("Surajpur", "Non Regular"): "2385",
    ("Surajpur", "CKD"): "9201",
}


def auto_fill_delivery_metadata(doc):
    """Isi otomatis Destination Code, Type Code, dan Shipping Address dari master C:\\app-do."""
    dest = (doc.get("custom_destination") or "").strip()
    ship_addr = (doc.get("shipping_address_name") or "").strip()
    if not dest and ship_addr:
        if "Chennai" in ship_addr:
            dest = "Chennai"
            doc.custom_destination = dest
        elif "Surajpur" in ship_addr:
            dest = "Surajpur"
            doc.custom_destination = dest

    if dest:
        doc.custom_destination_code = DESTINATION_CODES.get(dest, "")
        if doc.get("customer") == "IYM":
            candidate = f"IYM - {dest} ({DESTINATION_CODES.get(dest, '')})-Shipping"
            if frappe.db.exists("Address", candidate) and dest not in ship_addr:
                doc.shipping_address_name = candidate
    else:
        doc.custom_destination_code = ""

    dtype = (doc.get("custom_delivery_type") or "").strip()
    if dest and dtype:
        doc.custom_type_code = DELIVERY_TYPE_CODES.get((dest, dtype), "")
    else:
        doc.custom_type_code = ""


def validate_sales_order(doc, method=None):
    """Auto-fill Destination Code & Type Code pada Sales Order."""
    auto_fill_delivery_metadata(doc)


def validate_delivery_note(doc, method=None):
    """Auto-fill Destination/Type Code & validasi anti-duplikat Serial/QR pada Delivery Note."""
    auto_fill_delivery_metadata(doc)
    _check_no_duplicate_serials_and_qrs(doc.get("items"), _("Delivery Note"))


def ensure_custom_fields():
    """Buat Custom Field untuk QR/SN & Curing PU secara idempoten."""
    from frappe.custom.doctype.custom_field.custom_field import create_custom_fields

    custom_fields = {
        "Serial No": [
            {
                "fieldname": "custom_qr_code",
                "label": "QR Code (24-Hex)",
                "fieldtype": "Data",
                "unique": 1,
                "length": 64,
                "insert_after": "serial_no",
            },
            {
                "fieldname": "custom_pcb_barcode",
                "label": "PCB Assy Barcode (16-Char)",
                "fieldtype": "Data",
                "unique": 1,
                "length": 32,
                "insert_after": "custom_qr_code",
            },
            {
                "fieldname": "custom_curing_start_time",
                "label": "PU Curing Start Time",
                "fieldtype": "Datetime",
                "read_only": 1,
                "insert_after": "custom_qr_code",
            },
            {
                "fieldname": "custom_curing_end_time",
                "label": "PU Curing End Time",
                "fieldtype": "Datetime",
                "read_only": 1,
                "insert_after": "custom_curing_start_time",
            },
            {
                "fieldname": "custom_curing_jig",
                "label": "Curing Jig (e.g. JIG-01)",
                "fieldtype": "Data",
                "insert_after": "custom_curing_end_time",
            },
            {
                "fieldname": "custom_curing_slot",
                "label": "Curing Rack Slot (e.g. L1-A1)",
                "fieldtype": "Data",
                "read_only": 1,
                "insert_after": "custom_curing_jig",
            },
        ],
        "Stock Entry": [
            {
                "fieldname": "custom_curing_jig",
                "label": "PU Curing Jig (JIG-01..42)",
                "fieldtype": "Data",
                "insert_after": "work_order",
            },
            {
                "fieldname": "custom_curing_slot",
                "label": "PU Curing Slot",
                "fieldtype": "Data",
                "read_only": 1,
                "insert_after": "custom_curing_jig",
            },
            {
                "fieldname": "custom_curing_override_reason",
                "label": "Force Out Reason (Admin Only)",
                "fieldtype": "Small Text",
                "depends_on": "eval:doc.custom_curing_jig",
                "insert_after": "custom_curing_slot",
            },
        ],
        "Item": [
            {
                "fieldname": "custom_enable_qr_sn",
                "label": "Enable 24-Hex QR to 14-Char SN",
                "fieldtype": "Check",
                "insert_after": "has_serial_no",
            },
            {
                "fieldname": "custom_qr_length",
                "label": "QR Length",
                "fieldtype": "Int",
                "default": "24",
                "depends_on": "eval:doc.custom_enable_qr_sn",
                "insert_after": "custom_enable_qr_sn",
            },
            {
                "fieldname": "custom_sn_positions",
                "label": "SN Extraction Positions (1-based JSON)",
                "fieldtype": "Data",
                "default": "[8, 15, 21, 1, 13, 18, 7, 23, 3, 14, 11, 2, 17, 20]",
                "depends_on": "eval:doc.custom_enable_qr_sn",
                "insert_after": "custom_qr_length",
            },
            {
                "fieldname": "custom_qr_prefix",
                "label": "Expected SN Prefix",
                "fieldtype": "Data",
                "depends_on": "eval:doc.custom_enable_qr_sn",
                "insert_after": "custom_sn_positions",
            },
            {
                "fieldname": "custom_curing_hours",
                "label": "Min PU Curing Hours",
                "fieldtype": "Float",
                "default": "12",
                "insert_after": "custom_qr_prefix",
            },
        ],
        "Sales Order": [
            {
                "fieldname": "custom_delivery_type",
                "label": "Delivery Type",
                "fieldtype": "Select",
                "options": "\nRegular\nNon Regular\nCKD",
                "insert_after": "order_type",
            },
            {
                "fieldname": "custom_destination",
                "label": "Destination",
                "fieldtype": "Select",
                "options": "\nChennai\nSurajpur",
                "insert_after": "custom_delivery_type",
            },
            {
                "fieldname": "custom_destination_code",
                "label": "Destination Code",
                "fieldtype": "Data",
                "read_only": 1,
                "insert_after": "custom_destination",
            },
            {
                "fieldname": "custom_type_code",
                "label": "Type Code",
                "fieldtype": "Data",
                "read_only": 1,
                "insert_after": "custom_destination_code",
            },
            {
                "fieldname": "custom_bucket_no",
                "label": "Bucket No.",
                "fieldtype": "Data",
                "insert_after": "custom_type_code",
            },
        ],
        "Delivery Note": [
            {
                "fieldname": "custom_delivery_type",
                "label": "Delivery Type",
                "fieldtype": "Select",
                "options": "\nRegular\nNon Regular\nCKD",
                "insert_after": "customer_name",
            },
            {
                "fieldname": "custom_destination",
                "label": "Destination",
                "fieldtype": "Select",
                "options": "\nChennai\nSurajpur",
                "insert_after": "custom_delivery_type",
            },
            {
                "fieldname": "custom_destination_code",
                "label": "Destination Code",
                "fieldtype": "Data",
                "read_only": 1,
                "insert_after": "custom_destination",
            },
            {
                "fieldname": "custom_type_code",
                "label": "Type Code",
                "fieldtype": "Data",
                "read_only": 1,
                "insert_after": "custom_destination_code",
            },
            {
                "fieldname": "custom_bucket_no",
                "label": "Bucket No.",
                "fieldtype": "Data",
                "insert_after": "custom_type_code",
            },
        ],
    }
    create_custom_fields(custom_fields, update=True)
    frappe.db.commit()
