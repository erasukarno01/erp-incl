"""Perbaikan pasca-update yang tahan versi (idempoten, version-agnostic).

Prinsip:
* Tidak pernah mengunci nomor versi aplikasi / dependency secara hardcoded.
* Semua patch dicek penandanya; bila struktur upstream berubah, patch
  dicoba dengan regex, lalu **dicatat sebagai WARNING** (tidak diam-diam).
* Aset UI disalin dari volume ``sites`` yang persisten.
"""

import glob
import hashlib
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import sysconfig
from importlib.metadata import PackageNotFoundError, version

import frappe
from packaging.requirements import Requirement
from packaging.specifiers import InvalidSpecifier, SpecifierSet

BENCH_APPS = "/home/frappe/frappe-bench/apps"
SITES_PRIVATE = "/home/frappe/frappe-bench/sites/private"
STATUS_FILE = os.path.join(SITES_PRIVATE, "incl_custom_assets", "guard_status.json")
ISSUES = []

# ── Insight compatibility shim (self-contained, tidak bergantung DoctypeBase) ──
INSIGHTS_UTILS = os.path.join(BENCH_APPS, "insights/insights/utils.py")
INSIGHTS_DS = os.path.join(BENCH_APPS, "insights/insights/api/data_sources.py")
SHIM_MARK = "incl_custom compatibility shims v2"
DS_SHIM_MARK = "incl_custom data_sources shims"

SHIM_BODY = '''
# --- incl_custom compatibility shims v2 (self-contained) ------------------
class _CLCompatDoctype:
    doctype = ""

    @classmethod
    def get_name(cls, *args, **kwargs):
        return frappe.db.exists(cls.doctype, args[0] if args else kwargs)

    @classmethod
    def exists(cls, *args, **kwargs):
        return cls.get_name(*args, **kwargs) is not None

    @classmethod
    def get_doc(cls, *args, **kwargs):
        return frappe.get_doc(cls.doctype, args[0] if args else kwargs)

    @classmethod
    def get_cached_doc(cls, *args, **kwargs):
        return frappe.get_cached_doc(cls.doctype, args[0] if args else kwargs)

    @classmethod
    def new_doc(cls, **kwargs):
        return frappe.new_doc(cls.doctype)

    @classmethod
    def get_or_create_doc(cls, *args, **kwargs):
        name = cls.get_name(*args, **kwargs)
        return cls.get_doc(name) if name else cls.new_doc(**kwargs)

    @classmethod
    def get_value(cls, *args, **kwargs):
        return frappe.db.get_value(cls.doctype, *args, **kwargs)

    @classmethod
    def delete_doc(cls, name):
        return frappe.delete_doc(cls.doctype, name)


class InsightsChart(_CLCompatDoctype):
    doctype = "Insights Chart"


class InsightsQueryResult(_CLCompatDoctype):
    doctype = "Insights Query Result"


class InsightsTable(_CLCompatDoctype):
    doctype = "Insights Table"


class InsightsDataSource(_CLCompatDoctype):
    doctype = "Insights Data Source"


class InsightsQuery(_CLCompatDoctype):
    doctype = "Insights Query"


class ResultColumn:
    """Stand-in untuk helper lama ResultColumn."""

    def __init__(self, label, type=None):
        self.label, self.type = label, type or "String"

    @classmethod
    def from_args(cls, label, type=None):
        return cls(label, type)

    @classmethod
    def from_dict(cls, value):
        return cls(value.get("label"), value.get("type"))

    @classmethod
    def from_dicts(cls, values):
        return [cls.from_dict(v) for v in values or []]

    def __getitem__(self, key):
        return getattr(self, key)

    def get(self, key, default=None):
        return getattr(self, key, default)

    def to_dict(self):
        return {"label": self.label, "type": self.type}
'''

DS_SHIM = '''
# --- incl_custom data_sources shims ---------------------------------------
def fetch_column_values(data_source=None, table=None, column=None, search_text=None):
    """Stand-in untuk helper yang dihapus pada insights 3.x."""
    return []


def get_tables(*args, **kwargs):
    """Alias lama ke get_data_source_tables."""
    return get_data_source_tables(*args, **kwargs)
'''


def warn(message):
    ISSUES.append(message)
    print("migration_fixes: WARNING:", message)


def status_file():
    """Backend menulis guard_status.json (dibaca preflight/verify).

    Container lain menulis guard_status-<name>.json agar pip check/WARNING
    mereka tidak mencemari status produksi di volume bersama (Fix #31).
    """
    hostname = socket.gethostname()
    role_file = os.path.join(os.path.dirname(__file__), ".container_role")
    try:
        with open(role_file, encoding="utf-8") as handle:
            role = handle.read().strip()
    except OSError:
        role = ""
    if role == "backend" or hostname == "frappe_docker-backend-1":
        return STATUS_FILE
    label = role or re.sub(r"[^a-z0-9_-]", "-", hostname)
    base, ext = os.path.splitext(STATUS_FILE)
    return "%s-%s%s" % (base, label, ext)


def save_status():
    """Tulis status patch supaya preflight bisa membacanya dari host."""
    target = status_file()
    try:
        os.makedirs(os.path.dirname(target), exist_ok=True)
        payload = {
            "checked": frappe.utils.now_datetime().isoformat() if hasattr(frappe.utils, "now_datetime") else str(frappe.utils.now()),
            "issues": ISSUES,
        }
        with open(target, "w", encoding="utf-8") as handle:
            json.dump(payload, handle, indent=2)
    except Exception as exc:
        print("migration_fixes: gagal menulis status:", exc)


# ── Compatibility shim ────────────────────────────────────────────────────
def ensure_insights_shims():
    for path, marker, body, label in (
        (INSIGHTS_UTILS, SHIM_MARK, SHIM_BODY, "insights.utils"),
        (INSIGHTS_DS, DS_SHIM_MARK, DS_SHIM, "insights.api.data_sources"),
    ):
        if not os.path.exists(path):
            continue
        try:
            with open(path, encoding="utf-8") as handle:
                content = handle.read()
            if marker in content:
                continue
            legacy = content.find("# --- incl_custom compatibility shims")
            if legacy >= 0:             # ganti shim lama yang bergantung DoctypeBase
                content = content[:legacy].rstrip() + "\n" + body
            else:
                content = content.rstrip() + "\n" + body
            with open(path, "w", encoding="utf-8") as handle:
                handle.write(content)
            print("migration_fixes: shim", label, "diperbarui")
        except Exception as exc:
            warn("shim %s gagal: %s" % (label, str(exc)[:120]))


# ── Dependency: turun dari pyproject app, TANPA hardcode versi ────────────
CORE_APPS = {"frappe", "erpnext", "hrms"}


def _iter_pyprojects():
    return sorted(glob.glob(os.path.join(BENCH_APPS, "*", "pyproject.toml")))


def _app_name(path):
    return os.path.basename(os.path.dirname(path))


def _parse_requirements(path):
    """Hanya [project].dependencies — BUKAN dev/test dependency."""
    try:
        with open(path, encoding="utf-8") as handle:
            lines = handle.readlines()
    except OSError:
        return []
    out = []
    section = ""
    in_deps = False
    for raw in lines:
        line = raw.strip()
        if line.startswith("[") and line.endswith("]"):
            section = line
            in_deps = False
            continue
        if section != "[project]":
            continue
        if line.startswith("dependencies"):
            in_deps = True
            line = line.split("=", 1)[1].strip().lstrip("[").strip() if "=" in line else ""
        if in_deps and line.startswith("]"):
            in_deps = False
            continue
        if not line or line.startswith("#") or line.startswith("-"):
            continue
        if not in_deps:
            continue
        candidate = line.strip('"\' ,')
        # tolak bentuk TOML `nama = "versi"`
        if re.search(r"\s=\s*[\"']", candidate):
            continue
        try:
            out.append(Requirement(candidate))
        except Exception:
            continue
    return out


def _spec_for(name, app_specs):
    """Core app menang; app lain hanya dipakai bila core tidak menyebut."""
    core = [s for app, s in app_specs.get(name, {}).items() if app in CORE_APPS]
    chosen = core or list(app_specs.get(name, {}).values())
    if not chosen:
        return ""
    return ",".join(dict.fromkeys(s for s in chosen if s))


def collect_requirements():
    app_specs = {}
    for path in _iter_pyprojects():
        app = _app_name(path)
        for req in _parse_requirements(path):
            try:
                if req.marker and not req.marker.evaluate():
                    continue
            except Exception:
                continue
            if not req.specifier:
                continue
            key = re.sub(r"[-_.]+", "-", req.name).lower()
            app_specs.setdefault(key, {})[app] = str(req.specifier)
    return app_specs


def derived_requirements():
    specs = collect_requirements()
    result = {name: _spec_for(name, specs) for name in specs}
    # Dependensi runtime yang sering hilang walau tak ada di pyproject
    for name in ("python-multipart", "textual", "python-docx"):
        result.setdefault(name, "")
    return result


def ensure_python_deps():
    site_packages = sysconfig.get_paths()["purelib"]
    for stale in glob.glob(os.path.join(site_packages, "~*")):
        try:
            shutil.rmtree(stale) if os.path.isdir(stale) else os.remove(stale)
        except OSError:
            pass

    required = derived_requirements()
    missing = []
    for name, spec in required.items():
        try:
            installed = version(name)
        except PackageNotFoundError:
            missing.append(name + spec)
            continue
        if spec:
            try:
                if not SpecifierSet(spec).contains(installed):
                    missing.append(name + spec)
            except InvalidSpecifier:
                warn("specifier tidak valid untuk %s: %s" % (name, spec))

    if missing:
        print("migration_fixes: memasang", ", ".join(missing))
        try:
            subprocess.check_call(
                [sys.executable, "-m", "pip", "install", "--quiet", *missing]
            )
        except Exception as exc:
            warn("pip install gagal: %s" % str(exc)[:160])

    # validasi akhir — jangan diam-diam
    try:
        out = subprocess.check_output(
            [sys.executable, "-m", "pip", "check"], text=True, stderr=subprocess.STDOUT
        )
        if "No broken requirements" not in out:
            warn("pip check: " + out.strip().replace("\n", " | ")[:400])
    except Exception as exc:
        if getattr(exc, "output", None):
            warn("pip check: " + str(exc.output).strip().replace("\n", " | ")[:400])
        else:
            warn("pip check gagal dijalankan: %s" % str(exc)[:120])


def align_app_pins():
    """Samakan pin app NON-core dengan versi yang diminta core (bukan hardcode)."""
    specs = collect_requirements()
    for path in _iter_pyprojects():
        app = _app_name(path)
        if app in CORE_APPS:
            continue
        try:
            with open(path, encoding="utf-8") as handle:
                content = handle.read()
        except OSError:
            continue
        updated = content
        for name, app_map in specs.items():
            core = [s for a, s in app_map.items() if a in CORE_APPS]
            if not core or app not in app_map:
                continue
            wanted = core[0]
            m = re.search(r"(" + re.escape(name) + r"\s*(==|~=|>=|<=|>|<)\s*)([0-9][^\s\"',]*)", updated, re.I)
            if not m:
                continue
            current = (m.group(2) + m.group(3)).strip()
            try:
                if SpecifierSet(wanted).contains(version(name)) and SpecifierSet(current).contains(version(name)):
                    continue
            except Exception:
                pass
            updated = updated[:m.start()] + name + wanted + updated[m.end():]
            print("migration_fixes: pin %s di %s -> %s" % (name, app, wanted))
        if updated != content:
            with open(path, "w", encoding="utf-8") as handle:
                handle.write(updated)


# ── Flow launcher guard (regex, bukan string tetap) ───────────────────────
FLOW_LAUNCHER = os.path.join(BENCH_APPS, "frappe/frappe/flow/launcher.py")
FLOW_MARK = "cl_flow_launcher_guard"


def patch_flow_launcher():
    if not os.path.exists(FLOW_LAUNCHER):
        return
    try:
        with open(FLOW_LAUNCHER, encoding="utf-8") as handle:
            content = handle.read()
        if FLOW_MARK in content:
            return
        pattern = re.compile(r"(?m)^(?P<i>\s*)assets\s*=\s*get_assets_json\(\)\s*$")
        match = pattern.search(content)
        if not match:
            warn("flow launcher: pola get_assets_json tidak ditemukan (guard dilewati)")
            return
        indent = match.group("i")
        guard = (
            match.group(0)
            + "\n"
            + indent
            + "# cl_flow_launcher_guard: lewati bila aset island belum dibangun\n"
            + indent
            + 'if not assets.get(f"{ISLAND}.island.js"):\n'
            + indent
            + "\treturn"
        )
        content = content[:match.start()] + guard + content[match.end():]
        with open(FLOW_LAUNCHER, "w", encoding="utf-8") as handle:
            handle.write(content)
        print("migration_fixes: flow launcher guard ditambahkan")
    except Exception as exc:
        warn("flow launcher gagal: %s" % str(exc)[:120])


# ── Aset UI ───────────────────────────────────────────────────────────────
# SATU sumber kebenaran: public/ di dalam image app (berkas nyata, bukan symlink).
# `sites/assets/incl_custom` hanya symlink ke folder yang sama, jadi tidak perlu
# disalin terpisah. Volume persisten hanya dipakai sebagai cadangan bila image
# dibuat ulang tanpa public/ (mis. `docker compose down` + image lama).
#
# ATURAN: menambah aset UI baru = tambahkan namanya DI SINI SAJA.
# Versi cache-bust (?v=) di hooks.py dihitung otomatis dari hash isi berkas,
# jadi tidak perlu (dan tidak boleh) diperbarui manual.
PUBLIC = os.path.join(BENCH_APPS, "incl_custom/incl_custom/public")
INCL_ASSETS = os.path.join(SITES_PRIVATE, "incl_custom_assets")
INCL_HOOKS = os.path.join(BENCH_APPS, "incl_custom/incl_custom/hooks.py")

# Peta ini menjadi kontrak tunggal. Kunci = subfolder public/, nilai = daftar berkas.
ASSET_REGISTRY = {
    "css": (
        "cl_sidebar_header.css",
        "cl_layout.css",
        "cl_header.css",
    ),
    "js": (
        "cl_sidebar_header.js",
        "cl_smart_home.js",
        "cl_pages.js",
        "cl_charts.js",
        "cl_dates.js",
        "cl_reports.js",
        "cl_header.js",
        "html5-qrcode.min.js",
    ),
}

# Aset yang dimuat global lewat app_include_* di hooks.py -> wajib punya ?v=<hash>.
# Sisanya (mis. html5-qrcode.min.js) dimuat on-demand oleh halaman tertentu dan
# sengaja TIDAK masuk app_include_, jadi tidak diperiksa versinya.
GLOBAL_ASSETS = frozenset({
    "cl_sidebar_header.css", "cl_layout.css", "cl_header.css",
    "cl_sidebar_header.js", "cl_smart_home.js", "cl_pages.js",
    "cl_charts.js", "cl_dates.js", "cl_reports.js", "cl_header.js",
})

# Berkas yang WAJIB ada di volume persisten sebagai cadangan (dipakai monitor.ps1
# milik host saat container dibuat ulang). Berkas lama di volume tidak dihapus.
BACKUP_TO_VOLUME = (
    "cl_sidebar_header.js", "cl_sidebar_header.css", "cl_layout.css",
    "cl_charts.js", "cl_header.js", "cl_header.css",
    "cl_smart_home.js", "cl_pages.js", "cl_dates.js", "cl_reports.js",
)

ASSET_NAMES = tuple(name for names in ASSET_REGISTRY.values() for name in names)


def _file_hash(path):
    digest = hashlib.md5()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def asset_version(path):
    """Versi cache-bust pendek yang berubah bila (dan hanya bila) isi berubah."""
    try:
        return _file_hash(path)[:8]
    except OSError:
        return None


def ensure_ui_assets():
    """Pastikan setiap aset terdaftar ada di public/ dan tersalin ke volume cadangan."""
    for sub, names in ASSET_REGISTRY.items():
        target_dir = os.path.join(PUBLIC, sub)
        for name in names:
            target = os.path.join(target_dir, name)
            backup = os.path.join(INCL_ASSETS, name)
            target_ok = os.path.isfile(target)
            backup_ok = os.path.isfile(backup)

            if not target_ok and not backup_ok:
                warn("aset %s/%s hilang di public/ dan volume (tidak bisa dipulihkan)" % (sub, name))
                continue

            # Arah pemulihan: public/ dulu (sumber kebenaran), volume hanya cadangan.
            try:
                if not target_ok:
                    os.makedirs(target_dir, exist_ok=True)
                    shutil.copyfile(backup, target)
                    print("migration_fixes: pulihkan %s dari volume" % target)
                if name in BACKUP_TO_VOLUME:
                    need_backup = not backup_ok
                    if not need_backup:
                        need_backup = _file_hash(target) != _file_hash(backup)
                    if need_backup:
                        os.makedirs(INCL_ASSETS, exist_ok=True)
                        shutil.copyfile(target, backup)
            except Exception as exc:
                warn("aset %s/%s gagal diselaraskan: %s" % (sub, name, str(exc)[:100]))


def remove_misfiled_assets():
    """Hapus aset yang berada di subfolder salah (mis. CSS di public/js).

    Logika lama membandingkan nama yang sama di registry lain sehingga tidak pernah
    menyala. Sekarang: setiap berkas di public/<sub>/ yang nama kanoniknya milik
    <sub> lain -> dipindahkan/dihapus. Aman karena berkas kanonik tetap ada.
    """
    for sub, names in ASSET_REGISTRY.items():
        directory = os.path.join(PUBLIC, sub)
        if not os.path.isdir(directory):
            continue
        home = {name: owner for owner, items in ASSET_REGISTRY.items() for name in items}
        for entry in os.listdir(directory):
            owner = home.get(entry)
            if not owner or owner == sub:
                continue
            wrong = os.path.join(directory, entry)
            if not os.path.isfile(wrong):
                continue
            try:
                os.remove(wrong)
                print("migration_fixes: hapus aset salah subfolder", wrong)
            except OSError as exc:
                warn("aset salah subfolder %s tidak bisa dihapus: %s" % (wrong, exc))


def ensure_asset_versions():
    """Selaraskan ?v=<hash> di hooks.py dengan isi berkas. Idempoten.

    Inilah pengganti "ingat untuk bump ?v= manual" yang dulu jadi sumber cache basi.
    Aman dijalankan berkali-kali: bila hash sama, hooks.py tidak disentuh.
    """
    try:
        with open(INCL_HOOKS, encoding="utf-8") as handle:
            content = handle.read()
    except OSError as exc:
        warn("hooks.py tidak terbaca: %s" % exc)
        return

    original = content
    changed = []
    for sub, names in ASSET_REGISTRY.items():
        for name in names:
            if name not in GLOBAL_ASSETS:
                continue
            version = asset_version(os.path.join(PUBLIC, sub, name))
            if not version:
                continue
            pattern = re.compile(
                r"(/assets/incl_custom/%s/%s)\?v=[^\"'\s]*" % (re.escape(sub), re.escape(name))
            )
            replaced, count = pattern.subn(r"\1?v=%s" % version, content)
            if not count:
                # Entri belum ada di hooks.py: jangan diam-diam menambah.
                continue
            if replaced != content:
                changed.append(name)
            content = replaced

    if content != original:
        try:
            with open(INCL_HOOKS, "w", encoding="utf-8") as handle:
                handle.write(content)
            frappe.clear_cache()
            print("migration_fixes: versi aset diperbarui:", ", ".join(sorted(changed)))
        except OSError as exc:
            warn("hooks.py tidak bisa ditulis (versi aset basi): %s" % str(exc)[:100])


def check_asset_drift():
    """Laporkan aset yang dirujuk hooks.py tetapi tidak ada / versinya tidak cocok."""
    try:
        with open(INCL_HOOKS, encoding="utf-8") as handle:
            content = handle.read()
    except OSError:
        return
    for sub, names in ASSET_REGISTRY.items():
        for name in names:
            target = os.path.join(PUBLIC, sub, name)
            if not os.path.isfile(target):
                warn("aset %s/%s dirujuk tetapi tidak ada di public/" % (sub, name))
                continue
            if name not in GLOBAL_ASSETS:
                continue
            match = re.search(
                r"/assets/incl_custom/%s/%s\?v=([^\"'\s]*)" % (re.escape(sub), re.escape(name)),
                content,
            )
            if not match:
                warn("aset %s/%s tidak terdaftar di app_include_* hooks.py" % (sub, name))
                continue
            if match.group(1) != asset_version(target):
                warn("versi aset %s/%s basi (hooks v=%s != isi %s)"
                     % (sub, name, match.group(1), asset_version(target)))


# ── GST job ───────────────────────────────────────────────────────────────
GST_JOB = "india_compliance.gst_india.utils.gstr_utils.download_queued_request"


def ensure_gst_job():
    try:
        if frappe.db.get_value("Scheduled Job Type", {"method": GST_JOB}, "stopped"):
            job = frappe.get_doc("Scheduled Job Type", {"method": GST_JOB})
            job.stopped = 0
            job.save(ignore_permissions=True)
            frappe.db.commit()
            print("migration_fixes: job GST diaktifkan")
    except Exception as exc:
        warn("GST job dilewati: %s" % str(exc)[:120])


def fix_all():
    del ISSUES[:]
    ensure_insights_shims()
    align_app_pins()
    ensure_python_deps()
    ensure_gst_job()
    ensure_ui_assets()
    remove_misfiled_assets()
    ensure_asset_versions()
    patch_flow_launcher()
    from incl_custom.login_customizations import patch_login_js

    patch_login_js(issues=ISSUES)
    check_asset_drift()
    save_status()
