# ERPNext Custom (Chaolong)

First-party UI customizations for Chaolong ERPNext. Holds desk CSS
overrides in isolation so third-party app updates (solvronix, frappe,
erpnext) never touch them.

## Contents

- `erpnext_custom/public/css/cl_layout.css` — hide rules for desk chrome
  (icon rail, expanded sidebar container, all-apps page head). Loaded on
  every desk page via `app_include_css` in `hooks.py`.

## Rollback

Uninstall the app (`bench --site frontend uninstall-app erpnext_custom`)
or delete individual rules from `cl_layout.css`. No other app is modified.
