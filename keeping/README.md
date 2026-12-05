# PU Curing Control (Archived)

> **ARCHIVED (2026-12-04):** This project has been archived and is no longer actively running.
> The `keeping-server` Windows service has been stopped and disabled.

Warehouse app for PU drying rack control (WFG warehouse, CHAO LONG INDIA PVT LTD).
Runs at **http://localhost:3207**.

## Features

- **PU Rack** — one physical rack with 1-50 layers, each with 1-24 rows × 1-12
  columns (default 7 layers × 2×3 = 42 Jigs). Jig in/out, holding-time standard,
  strict ascending Jig order, rack logs/cycles, embedded 3D view, and History
  with CSV export. Rack settings (rows/columns, layer count, max Jigs) are edited
  in the rack panel's **Settings** section. Changing the grid while Jigs are
  active is rejected: empty those Jigs first. Row names are `A`, `B`, `C`, …
  (no FR/RR gate concept).

  Slot keys are `L{layer}-{row}{col}` (for example `L1-A1`) and tag numbers are
  `(layer-1) × rows × columns + rowIndex × columns + column`. Jig codes use
  `JIG-01`…`JIG-42` (minimum two digits); old `TRAY-*`/4-digit labels are not
  used. **Placement and removal must follow the number order** `JIG-01 → 02 → …
  → 42 → 01`; a skipped number is rejected. OUT waits until the Jig in turn is
  present and mature. Only the Jig in turn is highlighted and clickable; other
  cards are disabled. Admins get a **KOREKSI** modal on any occupied Jig card.
  It offers: delete the Jig, rescan/replace the Jig QR, change the IN date/time,
  change the Work Order, change the operator, or change the product count. Every
  action requires a reason and is audit-logged as a Manual correction. Edits also
  sync the originating IN log so cycle history stays paired; deleting a Jig
  outside the OUT turn also warns that lower turns will be skipped. The
  **Print QR**
  page follows these settings: each Jig QR shows the code, the 2-digit number
  overlaid at the center of the QR, and a short home slot such as `L1 · A1`.
- **Master Data** (minimal, rack-support only):
  - **Product** — maps scanned QR part numbers to model labels.
  - **Work Orders** — WO numbers are created in the external application; this
    project only receives them. The local registry is optional enrichment for
    model/customer data and is read-only (filter, detail, A4 print sheet) via
    `GET /api/wo-orders`. The accepted number format is `AAA-YYMM-NNN-NNNN`
    (for example `WFG-2610-001-0002`). A valid number is accepted for rack IN
    even without a local registry row; model stays empty in that case. WO
    remains mandatory for IN. In the Scan QR Jig modal the active WO is saved in
    browser storage and restored after reload; **GANTI WO** switches it and
    **LEPAS** clears it.
  - **Users** — admin-only page to create/edit users, change role, reset
    password, and delete accounts (only `admin` and `operator` roles).
- **Warehouse flow matrix** — API-only configuration (`GET/PUT /api/sys-config`,
  `GET/POST /api/warehouse-flows`, `DELETE /api/warehouse-flows/:id`); no sidebar
  UI. PU Rack opens the dashboard by default and uses **Settings**, **History**,
  and **Print QR** panels inside the rack page.
- **Role model** — admin and operator only. Master-data reads are admin-only;
  PU Rack uses rack-scoped reference reads (`/api/rack/products`,
  `/api/rack/wo-orders`) so operators never need Master Data access.

Customer, Bin Management, User Management, Warehouses, and the System Config
UI are not part of this app. Login and user roles still exist for rack access
control.

## Getting started

```powershell
cd C:\keeping
npm install
Copy-Item .env.example .env    # then set a random JWT_SECRET (min 32 chars)
npm start
```

Open `http://localhost:3207`. First run creates `stock_fg.db` (WAL) and seeds
users, products, WO settings, and system config.

Two roles only: **admin** (full access, including Master Data) and **operator**
(PU Rack only). Additional users are created from **Master Data › Users** or via
`POST /api/users` with `role: "admin"` or `role: "operator"`.

Default logins (change passwords after signing in):

| Username | Password | Role |
|---|---|---|
| `admin` | `admin123` | full access |
| `operator` | `operator123` | PU Rack |

## Configuration (.env)

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3207` | HTTP port (do not use 3007 — reserved for production FG) |
| `JWT_SECRET` | *(required)* | Random secret, min 32 characters |
| `CORS_ORIGINS` | `http://localhost:3207` | Comma-separated allowed origins |

## Tables

`users`, `products`, `rack_settings`, `rack_slots`, `rack_logs`, `wo_orders`,
`sys_config`, `warehouse_flows`.

## Testing

`npm test` — built-in `node:test`, temp DB per suite.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `WO has an invalid format` on scan | Use `AAA-YYMM-NNN-NNNN` (e.g. `WFG-2610-001-0002`); a valid external WO is accepted even without a local registry row |
| OUT scan `forbidden` | Verify `CURING_AREA → PRODUCTION` in the flow matrix via `GET /api/warehouse-flows` |
| Port in use | `Get-NetTCPConnection -LocalPort 3207` → stop conflicting process |
| Login fails after `JWT_SECRET` change | Log in again |
