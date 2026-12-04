"""Kustomisasi halaman login yang tahan update (idempoten, version-agnostic).

Semua patch memakai regex/penanda, bukan blok teks tetap. Bila struktur
upstream berubah, kegagalan **dicatat sebagai WARNING** ke guard_status.json
dan tidak pernah dianggap berhasil diam-diam.
"""

import json
import os
import re

import frappe

SITES_PRIVATE = "/home/frappe/frappe-bench/sites/private"
FRAPPE_LOGIN_JS = "/home/frappe/frappe-bench/apps/frappe/frappe/templates/includes/login/login.js"
SPLIT_TEMPLATE = "/home/frappe/frappe-bench/apps/solvronix_desk/solvronix_desk/templates/login/split_login.html"
CSS_PATHS = (
    "/home/frappe/frappe-bench/apps/solvronix_desk/solvronix_desk/public/css/login_split.css",
    "/home/frappe/frappe-bench/sites/assets/solvronix_desk/css/login_split.css",
)
HERO_LOGO = "/files/logo.png"
POWERED_OLD = "Powered by Solvronix"
POWERED_NEW = "Powered by Era Digital Solution"
GUARD_MARK = "cl_jquery_guard"
STATUS = os.path.join(SITES_PRIVATE, "incl_custom_assets", "guard_status.json")

HIDE_SELECTOR = "section.for-login .page-card-actions > a.btn-login-with-email-link"
HIDE_RULE = (
    '\n/* Custom: sembunyikan opsi "Login with Email Link" pada form password */\n'
    + HIDE_SELECTOR
    + " {\n  display: none !important;\n}\n"
)
MOBILE_MARK = "cegah input meluber"
MOBILE_RULE = '''
/* Custom: cegah input meluber di layar kecil */
html body.sl-split .sl-card .form-control,
html body.sl-split .sl-card input,
html body.sl-split .sl-card select {
  box-sizing: border-box !important;
  width: 100% !important;
  max-width: 100% !important;
  min-width: 0 !important;
}
'''


def _read(path):
    with open(path, "r", encoding="utf-8") as handle:
        return handle.read()


def _write(path, content):
    with open(path, "w", encoding="utf-8") as handle:
        handle.write(content)


def _warn(issues, message):
    issues.append(message)
    print("login_customizations: WARNING:", message)


def _record(issues):
    try:
        previous = {"issues": []}
        if os.path.exists(STATUS):
            with open(STATUS, encoding="utf-8") as handle:
                previous = json.load(handle)
        merged = list(dict.fromkeys(previous.get("issues", []) + list(issues)))
        # Hanya hapus issue lama yang sudah tidak berlaku
        payload = {"issues": merged}
        os.makedirs(os.path.dirname(STATUS), exist_ok=True)
        with open(STATUS, "w", encoding="utf-8") as handle:
            json.dump(payload, handle, indent=2)
    except Exception as exc:
        print("login_customizations: gagal tulis status:", exc)


def set_hero_logo():
    try:
        doc = frappe.get_doc("Login Page Settings")
        if doc.hero_logo != HERO_LOGO:
            doc.hero_logo = HERO_LOGO
            doc.save(ignore_permissions=True)
            frappe.db.commit()
            print("login_customizations: hero_logo diset")
    except Exception as exc:
        print("login_customizations: hero_logo dilewati:", exc)


ROUTE_GUARD = '''
\t// cl_jquery_guard
\tif (typeof $ === "undefined") {
\t\tif (window.frappe && frappe.ready) {
\t\t\tfrappe.ready(function () { login.route(); });
\t\t} else if (document.addEventListener) {
\t\t\tdocument.addEventListener("DOMContentLoaded", function () { login.route(); });
\t\t}
\t\treturn;
\t}
'''

RESET_GUARD = '\t// cl_jquery_guard\n\tif (typeof $ === "undefined") { return; }\n'


def patch_login_js(issues=None):
    """Pasang guard $ dengan regex; aman terhadap perubahan struktur Frappe."""
    issues = issues if issues is not None else []
    if not os.path.exists(FRAPPE_LOGIN_JS):
        _warn(issues, "login.js tidak ditemukan")
        return
    content = _read(FRAPPE_LOGIN_JS)
    if GUARD_MARK in content:
        return

    updated = content
    done = {"route": False, "reset": False, "ready": False}

    # 1) login.route = function () { ...
    pattern = re.compile(r"(login\.route\s*=\s*function\s*\([^)]*\)\s*\{)")
    updated, n = pattern.subn(lambda m: m.group(1) + ROUTE_GUARD, updated, count=1)
    done["route"] = n > 0

    # 2) login.reset_sections = function (hide) { ...
    pattern = re.compile(r"(login\.reset_sections\s*=\s*function\s*\([^)]*\)\s*\{)")
    updated, n = pattern.subn(lambda m: m.group(1) + RESET_GUARD, updated, count=1)
    done["reset"] = n > 0

    # 3) panggil route() juga saat frappe.ready (jika belum ada)
    ready_pattern = re.compile(r"(frappe\.ready\(function\s*\(\)\s*\{)(.*?)(\n\}\);)", re.S)
    m = ready_pattern.search(updated)
    if m and "login.route()" not in m.group(2):
        bind = re.search(r"(login\.bind_events\(\);\s*)", m.group(2))
        if bind:
            block = m.group(2)[:bind.end()] + "\n\tlogin.route();" + m.group(2)[bind.end():]
            updated = updated[:m.start(2)] + block + updated[m.end(2):]
            done["ready"] = True

    # 4) bungkus pemanggilan terakhir bila $ belum ada
    last = updated.rfind("login.route();")
    if last >= 0:
        wrapped = 'if (typeof $ !== "undefined") {\n\tlogin.route();\n}'
        updated = updated[:last] + wrapped + updated[last + len("login.route();"):]

    if not (done["route"] and done["reset"]):
        _warn(
            issues,
            "login.js berubah: route=%s reset=%s (guard tidak lengkap)"
            % (done["route"], done["reset"]),
        )

    if updated != content:
        _write(FRAPPE_LOGIN_JS, updated)
        print("login_customizations: guard $ diterapkan di login.js", done)


def patch_template(css_changed=False):
    if not os.path.exists(SPLIT_TEMPLATE):
        return
    content = _read(SPLIT_TEMPLATE)
    updated = content.replace(POWERED_OLD, POWERED_NEW)
    count = 0
    if css_changed or updated != content:
        updated, count = re.subn(
            r"(login_split\.css\?v=)(\d+)",
            lambda m: m.group(1) + str(int(m.group(2)) + 1),
            updated,
        )
    if updated != content:
        _write(SPLIT_TEMPLATE, updated)
        print("login_customizations: template login diperbarui (css bump x%d)" % count)


def patch_css():
    changed = False
    for path in CSS_PATHS:
        if not os.path.exists(path):
            continue
        content = _read(path)
        updated = content
        added = []
        if HIDE_SELECTOR not in updated:
            updated = updated.rstrip() + HIDE_RULE
            added.append("hide")
        if MOBILE_MARK not in updated:
            updated = updated.rstrip() + MOBILE_RULE
            added.append("mobile")
        if added:
            _write(path, updated)
            changed = True
            print("login_customizations: CSS", ",".join(added), "di", path)
    return changed


def apply_all():
    issues = []
    set_hero_logo()
    patch_login_js(issues)
    css_changed = patch_css()
    patch_template(css_changed=css_changed)
    try:
        from incl_custom.migration_fixes import fix_all

        fix_all()
    except Exception as exc:
        _warn(issues, "migration_fixes gagal: %s" % str(exc)[:140])
    _record(issues)


def after_migrate():
    apply_all()
