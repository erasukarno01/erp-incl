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


RACK_ROW_LETTERS = tuple("ABCDEFGHIJKLMNOPQRSTUVWX")


def _get_rack_config():
    def _int(key, default, lo, hi):
        try:
            v = int(frappe.db.get_default(key) or default)
            return max(lo, min(hi, v))
        except Exception:
            return default

    def _flt(key, default, lo):
        try:
            v = float(frappe.db.get_default(key) or default)
            return v if v >= lo else default
        except Exception:
            return default

    layers = _int("incl_rack_layers", 7, 1, 50)
    rows_n = _int("incl_rack_rows", 2, 1, len(RACK_ROW_LETTERS))
    cols = _int("incl_rack_cols", 3, 1, 12)
    cap = layers * rows_n * cols
    max_jigs = _int("incl_rack_max_jigs", cap, 1, cap)
    std_hours = _flt("incl_rack_std_hours", DEFAULT_CURING_HOURS, 0.1)
    qty_per_jig = _int("incl_rack_qty_per_jig", 42, 1, 1000)

    def _json_list(key):
        raw = frappe.db.get_default(key)
        if not raw:
            return []
        try:
            v = frappe.parse_json(raw)
            return v if isinstance(v, list) else []
        except Exception:
            return []

    disabled_layers = sorted({int(x) for x in _json_list("incl_rack_disabled_layers") if str(x).isdigit() and 1 <= int(x) <= layers})
    disabled_jigs = sorted({normalize_jig_id(x) for x in _json_list("incl_rack_disabled_jigs") if normalize_jig_id(x)})
    return {
        "layers": layers,
        "rows_n": rows_n,
        "rows": list(RACK_ROW_LETTERS[:rows_n]),
        "cols": cols,
        "per_layer": rows_n * cols,
        "cap": cap,
        "max_jigs": max_jigs,
        "standard_hours": std_hours,
        "qty_per_jig": qty_per_jig,
        "disabled_layers": disabled_layers,
        "disabled_jigs": disabled_jigs,
    }


def _is_jig_disabled(j_num, cfg):
    if not j_num or j_num < 1 or j_num > cfg["max_jigs"]:
        return True
    layer = ((j_num - 1) // cfg["per_layer"]) + 1
    if layer in cfg.get("disabled_layers", []):
        return True
    if f"JIG-{j_num:02d}" in cfg.get("disabled_jigs", []):
        return True
    return False


def _next_enabled_tag(start_num, cfg):
    limit = max(1, cfg["max_jigs"])
    cur = _wrap_tag(start_num, limit)
    for _ in range(limit):
        if not _is_jig_disabled(cur, cfg):
            return cur
        cur = _wrap_tag(cur + 1, limit)
    return _wrap_tag(start_num, limit)


def normalize_jig_id(raw):
    t = str(raw or "").strip().upper()
    if not t:
        return ""
    m = re.match(r"^JIG-0*(\d+)$", t)
    if m:
        return f"JIG-{int(m.group(1)):02d}"
    return t


def jig_number(normalized, max_jigs=None):
    m = re.match(r"^JIG-(\d{2,})$", str(normalized or ""))
    if not m:
        return None
    n = int(m.group(1))
    limit = max_jigs or _get_rack_config()["max_jigs"]
    return n if 1 <= n <= limit else None


def slot_key_from_jig(jig_num, cfg=None):
    cfg = cfg or _get_rack_config()
    if not jig_num or jig_num < 1 or jig_num > cfg["max_jigs"]:
        return ""
    per_layer = cfg["per_layer"]
    cols = cfg["cols"]
    layer = ((jig_num - 1) // per_layer) + 1
    idx = (jig_num - 1) % per_layer
    row_letter = cfg["rows"][idx // cols]
    col = (idx % cols) + 1
    return f"L{layer}-{row_letter}{col}"


def _wrap_tag(n, max_jigs=None):
    limit = max_jigs or _get_rack_config()["max_jigs"]
    return ((int(n) - 1) % max(1, limit)) + 1


def _get_rack_seq(key):
    val = frappe.db.get_default(key)
    try:
        return _wrap_tag(int(val or 1))
    except Exception:
        return 1


def _advance_rack_seq(key, used_tag, cfg=None):
    cfg = cfg or _get_rack_config()
    nxt = _next_enabled_tag(int(used_tag) + 1, cfg) if key == "incl_rack_next_in" else _wrap_tag(int(used_tag) + 1, cfg["max_jigs"])
    frappe.db.set_default(key, str(nxt))
    return nxt


@frappe.whitelist()
def update_pu_rack_settings(layers=7, rows=2, cols=3, max_jigs=42, standard_hours=12, qty_per_jig=42, disabled_layers=None, disabled_jigs=None):
    """Simpan konfigurasi grid & layer Rak PU Curing (Admin / System Manager only)."""
    if "System Manager" not in frappe.get_roles(frappe.session.user):
        frappe.throw(_("Pengaturan Rak PU hanya dapat diubah oleh Admin (System Manager)."))

    _ensure_curing_rack_table()
    n_layers = int(layers)
    n_rows = int(rows)
    n_cols = int(cols)
    if not (1 <= n_layers <= 50):
        frappe.throw(_("Total Layer harus antara 1 s.d. 50."))
    if not (1 <= n_rows <= 24) or not (1 <= n_cols <= 12):
        frappe.throw(_("Jumlah Baris harus 1-24 dan Kolom harus 1-12."))

    cap = n_layers * n_rows * n_cols
    n_max = int(max_jigs or cap)
    if not (1 <= n_max <= cap):
        frappe.throw(_("Max Jigs harus antara 1 s.d. {0}.").format(cap))

    std_h = float(standard_hours)
    if std_h <= 0:
        frappe.throw(_("Standar jam curing harus lebih besar dari 0."))
    q_jig = int(qty_per_jig)
    if q_jig <= 0:
        frappe.throw(_("Qty unit per Jig harus lebih besar dari 0."))

    def _parse_list(val):
        if val is None:
            return None
        if isinstance(val, str):
            try:
                val = frappe.parse_json(val)
            except Exception:
                return []
        return val if isinstance(val, list) else []

    dl_in = _parse_list(disabled_layers)
    dj_in = _parse_list(disabled_jigs)
    if dl_in is None:
        dl_in = _get_rack_config()["disabled_layers"]
    if dj_in is None:
        dj_in = _get_rack_config()["disabled_jigs"]
    dl_clean = sorted({int(x) for x in dl_in if str(x).isdigit() and 1 <= int(x) <= n_layers})
    dj_clean = sorted({normalize_jig_id(x) for x in dj_in if jig_number(normalize_jig_id(x), n_max)})

    per_layer = n_rows * n_cols
    usable = 0
    for j in range(1, n_max + 1):
        lyr = ((j - 1) // per_layer) + 1
        if lyr not in dl_clean and f"JIG-{j:02d}" not in dj_clean:
            usable += 1
    if usable < 1:
        frappe.throw(_("Minimal harus ada 1 Jig aktif yang dapat digunakan."))

    # Cek jika ada Jig aktif yang berada di luar batas baru
    active_jigs = frappe.db.sql("SELECT jig_id, slot_key FROM `tabINCL Curing Rack Log` WHERE status = 'CURING'", as_dict=True)
    for row in active_jigs:
        m = re.match(r"^JIG-0*(\d+)$", str(row.jig_id or ""))
        jn = int(m.group(1)) if m else 9999
        if jn > n_max:
            frappe.throw(
                _("Tidak dapat mengecilkan rak: {0} ({1}) masih aktif curing.").format(row.jig_id, row.slot_key)
            )

    frappe.db.set_default("incl_rack_layers", str(n_layers))
    frappe.db.set_default("incl_rack_rows", str(n_rows))
    frappe.db.set_default("incl_rack_cols", str(n_cols))
    frappe.db.set_default("incl_rack_max_jigs", str(n_max))
    frappe.db.set_default("incl_rack_std_hours", str(std_h))
    frappe.db.set_default("incl_rack_qty_per_jig", str(q_jig))
    frappe.db.set_default("incl_rack_disabled_layers", frappe.as_json(dl_clean))
    frappe.db.set_default("incl_rack_disabled_jigs", frappe.as_json(dj_clean))

    new_cfg = _get_rack_config()
    cur_in = _get_rack_seq("incl_rack_next_in")
    if _is_jig_disabled(cur_in, new_cfg):
        frappe.db.set_default("incl_rack_next_in", str(_next_enabled_tag(cur_in, new_cfg)))
    frappe.db.commit()
    return get_pu_rack_state()


def _is_admin_override(doc):
    reason = str(doc.get("custom_curing_override_reason") or "").strip()
    if not reason:
        return False
    if "System Manager" not in frappe.get_roles(frappe.session.user):
        frappe.throw(_("Force Out / Override urutan Jig hanya diizinkan untuk Admin (System Manager)."))
    if len(reason) < 5:
        frappe.throw(_("Alasan Force Out / Override wajib diisi minimal 5 karakter."))
    return True


def _ensure_curing_rack_table():
    frappe.db.sql_ddl(
        """
        CREATE TABLE IF NOT EXISTS `tabINCL Curing Rack Log` (
            `name` VARCHAR(64) PRIMARY KEY,
            `jig_id` VARCHAR(16) NOT NULL,
            `slot_key` VARCHAR(16) NOT NULL,
            `work_order` VARCHAR(140) DEFAULT '',
            `item_code` VARCHAR(140) DEFAULT '',
            `qty` INT NOT NULL DEFAULT 42,
            `status` VARCHAR(16) NOT NULL DEFAULT 'CURING',
            `action` VARCHAR(16) NOT NULL DEFAULT 'IN',
            `start_time` DATETIME NOT NULL,
            `end_time` DATETIME NULL,
            `operator` VARCHAR(140) DEFAULT '',
            `force_out_reason` TEXT NULL,
            `creation` DATETIME NOT NULL,
            INDEX `idx_jig_status` (`jig_id`, `status`),
            INDEX `idx_slot_status` (`slot_key`, `status`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """
    )


def _resolve_wo_from_input(wo_input):
    raw = str(wo_input or "").strip()
    if not raw:
        return ""
    if frappe.db.exists("Work Order", raw):
        return raw
    # Extract WO No from QR format: <WO_NO>-P<PART>-Q<QTY>-S<SHIFT>
    m = re.match(r"^(.+?)-P.+?-Q\d+-S\d+$", raw)
    if m:
        candidate = m.group(1).strip()
        if frappe.db.exists("Work Order", candidate):
            return candidate
        return candidate
    return raw


@frappe.whitelist()
def resolve_work_order_qr(wo_input):
    """Parse QR Work Order atau nomor WO dan kembalikan detail WO untuk local cache UI."""
    wo_no = _resolve_wo_from_input(wo_input)
    if not wo_no:
        frappe.throw(_("Kode Work Order kosong."))
    wo = frappe.db.get_value(
        "Work Order",
        wo_no,
        ["name", "production_item", "item_name", "qty", "status"],
        as_dict=True,
    )
    if not wo:
        frappe.throw(_("Work Order '{0}' tidak ditemukan di ERPNext.").format(wo_no))
    return wo


@frappe.whitelist()
def get_pu_rack_state():
    """Return status 42 slot Rak PU Curing (L1-A1..L7-B3) beserta sisa waktu curing 12 jam."""
    _ensure_curing_rack_table()
    active_rows = frappe.db.sql(
        """
        SELECT name, jig_id, slot_key, work_order, item_code, qty, start_time, operator
        FROM `tabINCL Curing Rack Log`
        WHERE status = 'CURING'
        ORDER BY start_time ASC
        """,
        as_dict=True,
    )
    cfg = _get_rack_config()
    by_slot = {}
    now = now_datetime()
    for r in active_rows:
        st = get_datetime(r.start_time)
        elapsed_h = round((now - st).total_seconds() / 3600.0, 2)
        by_slot[r.slot_key] = {
            "log_id": r.name,
            "jig": r.jig_id,
            "slot": r.slot_key,
            "work_order": r.work_order,
            "item_code": r.item_code,
            "qty": r.qty,
            "start_time": str(r.start_time),
            "operator": r.operator,
            "elapsed_hours": elapsed_h,
            "ready": elapsed_h >= cfg["standard_hours"],
        }
    recent_logs = frappe.db.sql(
        """
        SELECT name, jig_id AS custom_curing_jig, slot_key AS custom_curing_slot,
               work_order, item_code, qty, action, status,
               start_time, end_time, operator, force_out_reason
        FROM `tabINCL Curing Rack Log`
        ORDER BY COALESCE(end_time, start_time) DESC, creation DESC
        LIMIT 20
        """,
        as_dict=True,
    )
    open_wos = frappe.get_all(
        "Work Order",
        filters={"status": ["in", ["Not Started", "In Process"]], "docstatus": 1},
        fields=["name", "production_item", "item_name", "qty"],
        order_by="creation desc",
        limit=30,
    )
    usable_jigs = sum(1 for j in range(1, cfg["max_jigs"] + 1) if not _is_jig_disabled(j, cfg))
    next_in_num = _next_enabled_tag(_get_rack_seq("incl_rack_next_in"), cfg)
    return {
        "next_in_jig": f"JIG-{next_in_num:02d}",
        "next_out_jig": f"JIG-{_get_rack_seq('incl_rack_next_out'):02d}",
        "standard_hours": cfg["standard_hours"],
        "default_qty_per_jig": cfg["qty_per_jig"],
        "max_jigs": cfg["max_jigs"],
        "usable_jigs": usable_jigs,
        "layers": cfg["layers"],
        "rows_n": cfg["rows_n"],
        "rows": cfg["rows"],
        "cols": cfg["cols"],
        "disabled_layers": cfg["disabled_layers"],
        "disabled_jigs": cfg["disabled_jigs"],
        "is_admin": "System Manager" in frappe.get_roles(frappe.session.user),
        "server_now": str(now),
        "active_slots": by_slot,
        "recent_logs": recent_logs,
        "open_work_orders": open_wos,
    }


@frappe.whitelist()
def scan_pu_rack(jig_id, work_order="", qty=None, override_reason=""):
    """Scan QR Jig Curing (1 Jig = 42 unit CCU, tanpa scan unit 1-per-1)."""
    _ensure_curing_rack_table()
    cfg = _get_rack_config()
    jig_norm = normalize_jig_id(jig_id)
    j_num = jig_number(jig_norm, cfg["max_jigs"])
    if not jig_norm or j_num is None:
        frappe.throw(_("Jig Code '{0}' tidak valid. Gunakan JIG-01 s.d. JIG-{1:02d}.").format(jig_id, cfg["max_jigs"]))
    slot_key = slot_key_from_jig(j_num, cfg)

    reason = str(override_reason or "").strip()
    is_override = False
    if reason:
        if "System Manager" not in frappe.get_roles(frappe.session.user):
            frappe.throw(_("Force Out / Override hanya diizinkan untuk Admin (System Manager)."))
        if len(reason) < 5:
            frappe.throw(_("Alasan Force Out / Override minimal 5 karakter."))
        is_override = True

    now = now_datetime()
    active = frappe.db.sql(
        """
        SELECT name, jig_id, slot_key, work_order, item_code, qty, start_time
        FROM `tabINCL Curing Rack Log`
        WHERE jig_id = %s AND status = 'CURING'
        LIMIT 1
        """,
        (jig_norm,),
        as_dict=True,
    )

    if active:
        rec = active[0]
        expected_out = _get_rack_seq("incl_rack_next_out")
        if not is_override and j_num != expected_out:
            frappe.throw(
                _("Urutan Rak PU (OUT) harus JIG-{0:02d} (Slot {1}). '{2}' belum gilirannya.").format(
                    expected_out, slot_key_from_jig(expected_out), jig_norm
                )
            )
        st = get_datetime(rec.start_time)
        elapsed_sec = (now - st).total_seconds()
        req_sec = cfg["standard_hours"] * 3600.0
        if not is_override and elapsed_sec < req_sec:
            remain_sec = max(0, int(req_sec - elapsed_sec))
            rem_h = remain_sec // 3600
            rem_m = (remain_sec % 3600) // 60
            el_h = int(max(0, elapsed_sec) // 3600)
            el_m = int((max(0, elapsed_sec) % 3600) // 60)
            frappe.throw(
                _("Jig {0} ({1}) belum selesai curing {6:g} jam: baru {2}j {3}m (sisa {4}j {5}m).").format(
                    jig_norm, slot_key, el_h, el_m, rem_h, rem_m, cfg["standard_hours"]
                )
            )
        action = "FORCE_OUT" if is_override else "OUT"
        frappe.db.sql(
            """
            UPDATE `tabINCL Curing Rack Log`
            SET status = 'DONE', action = %s, end_time = %s, force_out_reason = %s
            WHERE name = %s
            """,
            (action, now, reason or None, rec.name),
        )
        _advance_rack_seq("incl_rack_next_out", j_num)
        frappe.db.commit()
        return {
            "ok": True,
            "action": action,
            "jig": jig_norm,
            "slot": slot_key,
            "qty": rec.qty,
            "work_order": rec.work_order,
            "log_id": rec.name,
            "state": get_pu_rack_state(),
        }

    # IN flow: 1 Jig = 42 pcs (default), tanpa scan unit 1-per-1
    if _is_jig_disabled(j_num, cfg):
        frappe.throw(_("Jig {0} ({1}) sedang dinonaktifkan (Rusak / Maintenance).").format(jig_norm, slot_key))

    wo_no = _resolve_wo_from_input(work_order)
    if not wo_no:
        frappe.throw(_("Work Order aktif belum dipilih/scan untuk proses IN."))
    wo_doc = frappe.db.get_value("Work Order", wo_no, ["name", "production_item"], as_dict=True)
    if not wo_doc:
        frappe.throw(_("Work Order '{0}' tidak ditemukan di ERPNext.").format(wo_no))

    expected_in = _next_enabled_tag(_get_rack_seq("incl_rack_next_in"), cfg)
    if not is_override and j_num != expected_in:
        frappe.throw(
            _("Urutan Rak PU (IN) harus JIG-{0:02d} (Slot {1}). '{2}' belum gilirannya.").format(
                expected_in, slot_key_from_jig(expected_in, cfg), jig_norm
            )
        )

    qty_int = max(1, int(qty or cfg["qty_per_jig"]))
    log_id = f"CUR-{now.strftime('%Y%m%d%H%M%S')}-{j_num:02d}"
    frappe.db.sql(
        """
        INSERT INTO `tabINCL Curing Rack Log`
        (name, jig_id, slot_key, work_order, item_code, qty, status, action, start_time, operator, creation)
        VALUES (%s, %s, %s, %s, %s, %s, 'CURING', 'IN', %s, %s, %s)
        """,
        (log_id, jig_norm, slot_key, wo_doc.name, wo_doc.production_item, qty_int, now, frappe.session.user, now),
    )
    _advance_rack_seq("incl_rack_next_in", j_num, cfg)
    frappe.db.commit()
    return {
        "ok": True,
        "action": "IN",
        "jig": jig_norm,
        "slot": slot_key,
        "qty": qty_int,
        "work_order": wo_doc.name,
        "log_id": log_id,
        "state": get_pu_rack_state(),
    }


@frappe.whitelist()
def correct_pu_rack_entry(jig_id, start_time="", work_order="", qty=None, reason=""):
    """Koreksi data Jig aktif (Jam Masuk, Work Order, Qty) oleh Admin dengan audit trail."""
    if "System Manager" not in frappe.get_roles(frappe.session.user):
        frappe.throw(_("Koreksi data Jig hanya diizinkan untuk Admin (System Manager)."))
    _ensure_curing_rack_table()
    cfg = _get_rack_config()
    jig_norm = normalize_jig_id(jig_id)
    j_num = jig_number(jig_norm, cfg["max_jigs"])
    if not jig_norm or j_num is None:
        frappe.throw(_("Jig Code '{0}' tidak valid.").format(jig_id))

    reason_clean = str(reason or "").strip()
    if len(reason_clean) < 5:
        frappe.throw(_("Alasan koreksi wajib diisi minimal 5 karakter."))

    active = frappe.db.sql(
        """
        SELECT name, jig_id, slot_key, work_order, item_code, qty, start_time
        FROM `tabINCL Curing Rack Log`
        WHERE jig_id = %s AND status = 'CURING'
        LIMIT 1
        """,
        (jig_norm,),
        as_dict=True,
    )
    if not active:
        frappe.throw(_("Tidak ada proses curing aktif untuk {0}.").format(jig_norm))
    rec = active[0]

    new_wo = rec.work_order
    new_item = rec.item_code
    if str(work_order or "").strip():
        wo_no = _resolve_wo_from_input(work_order)
        wo_doc = frappe.db.get_value("Work Order", wo_no, ["name", "production_item"], as_dict=True)
        if not wo_doc:
            frappe.throw(_("Work Order '{0}' tidak ditemukan di ERPNext.").format(wo_no))
        new_wo = wo_doc.name
        new_item = wo_doc.production_item

    new_start = rec.start_time
    if str(start_time or "").strip():
        try:
            new_start = get_datetime(str(start_time).strip().replace("T", " "))
        except Exception:
            frappe.throw(_("Format Jam Masuk tidak valid: {0}").format(start_time))

    new_qty = rec.qty
    if qty is not None and str(qty).strip() != "":
        new_qty = max(1, int(qty))

    now = now_datetime()
    frappe.db.sql(
        """
        UPDATE `tabINCL Curing Rack Log`
        SET work_order = %s, item_code = %s, qty = %s, start_time = %s
        WHERE name = %s
        """,
        (new_wo, new_item, new_qty, new_start, rec.name),
    )
    audit_id = f"COR-{now.strftime('%Y%m%d%H%M%S')}-{j_num:02d}"
    frappe.db.sql(
        """
        INSERT INTO `tabINCL Curing Rack Log`
        (name, jig_id, slot_key, work_order, item_code, qty, status, action, start_time, end_time, operator, force_out_reason, creation)
        VALUES (%s, %s, %s, %s, %s, %s, 'AUDIT', 'CORRECTION', %s, %s, %s, %s, %s)
        """,
        (audit_id, jig_norm, rec.slot_key, new_wo, new_item, new_qty, new_start, now, frappe.session.user, reason_clean, now),
    )
    frappe.db.commit()
    return {"ok": True, "jig": jig_norm, "state": get_pu_rack_state()}


@frappe.whitelist()
def void_pu_rack_entry(jig_id, reason=""):
    """Batalkan / Force Close input Jig yang salah (status VOID_IN) agar slot kembali kosong."""
    if "System Manager" not in frappe.get_roles(frappe.session.user):
        frappe.throw(_("Batalkan / Force Close Jig hanya diizinkan untuk Admin (System Manager)."))
    _ensure_curing_rack_table()
    cfg = _get_rack_config()
    jig_norm = normalize_jig_id(jig_id)
    j_num = jig_number(jig_norm, cfg["max_jigs"])
    if not jig_norm or j_num is None:
        frappe.throw(_("Jig Code '{0}' tidak valid.").format(jig_id))

    reason_clean = str(reason or "").strip()
    if len(reason_clean) < 5:
        frappe.throw(_("Alasan pembatalan / Force Close wajib diisi minimal 5 karakter."))

    active = frappe.db.sql(
        """
        SELECT name, jig_id, slot_key, work_order, item_code, qty, start_time
        FROM `tabINCL Curing Rack Log`
        WHERE jig_id = %s AND status = 'CURING'
        LIMIT 1
        """,
        (jig_norm,),
        as_dict=True,
    )
    if not active:
        frappe.throw(_("Tidak ada proses curing aktif untuk {0}.").format(jig_norm))
    rec = active[0]

    now = now_datetime()
    frappe.db.sql(
        """
        UPDATE `tabINCL Curing Rack Log`
        SET status = 'VOID', action = 'VOID_IN', end_time = %s, force_out_reason = %s
        WHERE name = %s
        """,
        (now, reason_clean, rec.name),
    )
    if _next_enabled_tag(j_num + 1, cfg) == _get_rack_seq("incl_rack_next_in"):
        frappe.db.set_default("incl_rack_next_in", str(j_num))
    frappe.db.commit()
    return {"ok": True, "jig": jig_norm, "state": get_pu_rack_state()}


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
            frappe.throw(_("Jig Code '{0}' tidak valid. Gunakan format JIG-01 s.d. JIG-{1:02d}.").format(jig_raw, _get_rack_config()["max_jigs"]))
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
        "Work Order": [
            {
                "fieldname": "custom_shift",
                "label": "Shift",
                "fieldtype": "Select",
                "options": "0\n1\n2",
                "default": "0",
                "insert_after": "naming_series",
            },
        ],
    }
    create_custom_fields(custom_fields, update=True)
    frappe.make_property_setter({
        "doctype": "Work Order",
        "fieldname": "naming_series",
        "property": "options",
        "value": "WOM.YY..MM.-.###\nMFG-WO-.YYYY.-",
        "property_type": "Text",
    })
    frappe.make_property_setter({
        "doctype": "Work Order",
        "fieldname": "naming_series",
        "property": "default",
        "value": "WOM.YY..MM.-.###",
        "property_type": "Text",
    })
    frappe.db.commit()
