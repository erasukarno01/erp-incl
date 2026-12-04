# CHANGELOG_INDEX.md — ringkasan Fix #1–#24

Versi lengkap (dengan tabel bukti) ada di `C:\erp\frappe_docker\CHANGELOG_FIXES.md`.
**Cari berdasarkan gejala**, jangan baca seluruhnya.

| # | Judul singkat | Area |
|---:|---|---|
| 1 | Site 500: bind mount `.cnf` adalah folder, DB exit 127 | Infrastruktur |
| 2 | `$ is not defined` di `login.reset_sections` | Login |
| 3 | Logo hero Chaolong, footer Era Digital Solution, email-link disembunyikan | Login |
| 4 | Patch login tahan update via hook/patch `incl_custom` | Update-resistance |
| 5 | `bench migrate` error import Insights & `python-multipart` | Dependency |
| 6 | `pip check`: 13 conflict dependency | Dependency |
| 7 | Firewall inbound MySQL/Redis dibatasi | Keamanan |
| 8 | Offsite Google Drive + restore drill | Backup |
| 9 | E2E login dengan akun uji | Pengujian |
| 10 | Hardening: session 48 jam, GST, healthcheck, secret, mobile | Produksi |
| 11 | Remote git & CI GitHub hijau | DevOps |
| 12 | Konfirmasi user: backup tersync di Google Drive web | Backup |
| 13 | Sidebar header logo + CHAO LONG / India Pvt Ltd, klik toggle | UI |
| 14 | Console: deprecation chart, Invalid origin, Flow island kosong | UI/Console |
| 15 | Sembunyikan `standard-items-band`, tinggi header 40px | UI |
| 16 | Collapsed/expanded sidebar konsisten | UI |
| 17 | Garis vertikal `.sidebar-edge` hilang saat collapsed | UI |
| 18 | Redesign total toolbar desk | UI |
| 19 | Playwright: hilangkan overlap toolbar vs sidebar | UI/Pengujian |
| 20 | Options ikon-saja, Home dipindah ke brand | UI |
| 21 | Hapus seluruh Item & transaksi ( atas permintaan ) | Data |
| 22 | Hardening permanen: dependency dinamis, patch regex, warning | Update-resistance |
| 23 | Eksekusi update ke 16.61 / 3.51 / 1.40 / 3.6 / 16.11.2 | Update |
| 24 | Docker restart: auto-recover container & asset sync | Infrastruktur |
| 25 | Dokumentasi agent-agnostik & aturan operasional | Dokumentasi |
| 26 | Audit `/login`: 404 `/undefined`, idempotensi CSS bump, scheduler aktif | Login/Audit |
| 27 | Kontrol manufaktur: QR 24-Hex → SN 14-Char, anti-duplikat, Curing PU 12 jam | Manufaktur |

## Cara menambah entri baru
1. Pastikan perubahan **terverifikasi**.
2. Nomor = nomor tertinggi + 1.
3. Sisipkan tepat di bawah penanda `<!-- ENTRI BARU DI BAWAH BARIS INI -->`.
4. Gunakan tool edit (bukan skrip shell) agar encoding tidak rusak.
5. Sertakan: tanggal, file, masalah, akar, fix, verifikasi (angka nyata), pelajaran, keyword, status deploy.
6. Perbarui tabel ringkasan ini.
