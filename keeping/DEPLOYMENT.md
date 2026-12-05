# Deployment Configuration

## This app

| Key | Value |
|-----|-------|
| **URL (trial)** | `http://localhost:3207` |
| **Port** | `3207` |
| **Directory** | `C:\keeping` |
| **Windows service** | `keeping-server` (nssm, Automatic) |
| **Database** | `C:\keeping\stock_fg.db` (SQLite, WAL, auto-created) |

> Do not use port 3007 — that port belongs to the separate production FG app.
> Never touch the production `WFG-StockFG-*` services.

## Environment Variables (.env)

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | no | HTTP port, default `3207` |
| `JWT_SECRET` | **yes** | Random secret, min 32 characters |
| `CORS_ORIGINS` | no | Comma-separated allowed origins |

## Service management

```powershell
Get-Service keeping-server
Restart-Service keeping-server
# STOP first before changing server.js / db.js / src/**
```

`RESTART-SERVER.bat` performs the same restart (run as Administrator).

## Backup

`src/lib/backup.js` writes a `stock_fg_backup_<stamp>.db` snapshot into
`backups/` on boot and on a daily interval (`backup.interval_hours`,
`backup.keep`). Snapshots are SQLite `VACUUM INTO` copies.

## WO data

Work orders are created in an external app from Excel and provisioned directly
into `wo_orders`. This app exposes only read endpoints
(`GET /api/wo-orders`, `/api/wo-orders/:no`, `/api/wo-orders/:no/pdf`).

## Flow matrix (API only)

The warehouse flow matrix is configured without a UI:
`GET/PUT /api/sys-config`, `GET /api/warehouse-flows`,
`POST /api/warehouse-flows`, and `DELETE /api/warehouse-flows/:id`.
OUT scans require a `CURING_AREA → PRODUCTION` flow. Operator is included in
`roles_csv` by default; legacy roles are normalized to `operator` on boot.

## Roles

Only `admin` and `operator` exist. Master-data reads (`/api/products`,
`/api/wo-orders`, `/api/warehouse-flows`) require admin. PU Rack uses
`/api/rack/products` and `/api/rack/wo-orders` for its reference data.
Create users from **Master Data › Users** or `POST /api/users`
(`role: "admin"` or `"operator"`).

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| App not reachable | `Get-Service keeping-server` / check listener on 3207 |
| `FATAL: JWT_SECRET is not set` | Add a random 32+ char secret to `.env` |
| OUT scan `forbidden` | Verify `CURING_AREA → PRODUCTION` via `GET /api/warehouse-flows` |
| WO not found on scan | Check `wo_orders` was populated by the external Excel path |
