# Changelog Fixes

<!-- ENTRI BARU DI BAWAH BARIS INI -->

### Fix #35 — rack-reset.js mode per-tanggal error `placeholders is not defined`

| Field | Detail |
|---|---|
| Date | 2026-11-23 |
| File | `scripts/rack-reset.js` |
| Problem | Tool cleanup transaksi bisa dijalankan dengan `--all` (dry-run sukses), tetapi mode default/per-tanggal langsung crash: `ReferenceError: placeholders is not defined` di baris 45. Akibatnya opsi hapus berdasarkan tanggal tidak pernah bisa dipakai. |
| Root cause | Variabel `placeholders` dipakai di template `filter = \`WHERE substr(%COL%,1,10) IN (${placeholders})\`` tetapi tidak pernah didefinisikan. Cabang `ALL ? '' : ...` hanya dievaluasi saat tidak memakai `--all`, sehingga bug tersembunyi saat pemakaian normal. |
| Fix | Tambah `const placeholders = dates.map(() => '?').join(',')` sebelum pembentukan `filter`, sehingga jumlah placeholder selalu cocok dengan jumlah tanggal pada `--dates`. |
| Verification | `node --check scripts/rack-reset.js` bersih. `node scripts/rack-reset.js --all` → dry-run `4 slot(s), 12 log row(s)`. `node scripts/rack-reset.js` → dry-run `2 slot(s), 4 log row(s)` untuk UTC 2026-11-23 (tanggal 2026-11-22 kosong). Keduanya **DRY-RUN, tidak ada baris yang dihapus**. `npm test` **60/60**. |
| Lesson | Jangan menganggap dry-run tool destruktif itu aman hanya karena ada flag `--yes`; jalankan dua-dua cabang (`--all` dan per-tanggal) saat verifikasi, karena bug di cabang yang jarang dipakai bisa baru muncul saat data sudah mau dihapus. |
| Log keyword | rack-reset placeholders is not defined, dry-run transaksi Jig, --dates, --all --yes |
| Deploy | ✅ LIVE 2026-11-23 — CLI script, langsung terpakai tanpa restart service. |

### Fix #34 — Auto-backup bentrok di menit yang sama + cleanup aset tak terpakai

| Field | Detail |
|---|---|
| Date | 2026-11-23 |
| File | `src/lib/backup.js`, `src/config.js`, `public/js/06-rack.js`, `public/css/app.css`, `public/index.html`, `.gitignore`, `public/vendor/fontawesome/**` |
| Problem | Berkali-kali restart dalam satu menit membuat backup gagal: `[backup] failed: output file already exists` (dominan di `logs/server.err.log`). Selain itu ada 3 fungsi client mati, 1 duplikat CSS, blok `<style>` inline WO, font FontAwesome tak terpakai, dan artifact audit UI yang menumpuk di `git status`. |
| Root cause | Stamp backup hanya resolusi menit (`YYYYMMDD-HHMM`), sehingga dua `VACUUM INTO` dalam menit sama menimpa nama file. Loop pemangkasan juga menghitung `files` hasil `readdirSync` sebelum file baru ikut terhitung, jadi `backup.keep` bisa terlampaui satu file. Port default di `src/config.js` masih `3007` padahal README/DEPLOYMENT menetapkan `3207`. Font `fa-brands` dan `fa-v4compatibility` tidak pernah dipakai (hanya `fa-solid`/`fa-regular` yang muncul di HTML/JS). |
| Fix | Stamp kini `YYYYMMDD-HHMMSS-<pid>` dan daftar backup dihitung setelah `VACUUM INTO` agar `keep` tepat. Port default → `3207`. Hapus `rackPutMode()`, `rackSyncState()`, `rackForceOut()` (endpoint backend force-out sengaja dipertahankan & tetap teruji), duplikat aturan `.rack-dash-left` di `app.css`, dan komentar format WO yang usang. Pindahkan ~19 aturan inline `#tab-wo`/`#wo-table` ke `app.css` (blok anti-flicker sengaja tetap di `<head>` karena harus memuat sebelum CSS). Tambah `/artifacts/` dan `.claude/` ke `.gitignore`. Hapus 11 berkas `artifacts/ui-audit/` (1,67 MiB), 4 font tak terpakai (302 KiB) beserta 4 `@font-face` di `all.min.css`, dan 4 log smoke/trial. |
| Verification | `node --check` bersih pada 4 file JS yang diubah; `npm test` **60/60**. Bukti transplant fix aktif: `backups/stock_fg_backup_20261123-182523-38568.db` (detik + PID) muncul setelah perubahan, menggantikan pola lama `...-1823.db`. `grep` memastikan tidak ada sisa referensi `fa-brands-400`/`fa-v4compatibility` maupun ketiga fungsi mati. `backups/*.db`, `stock_fg.db`, `-wal`, dan `-shm` **tidak disentuh**. Catatan: `logs/server.err.log` dan `logs/server.out.log` masih terkunci oleh service yang berjalan sehingga tidak terhapus; keduanya akan ditimpa saat service restart. |
| Lesson | Stamp backup wajib menyertakan detik/PID atau keunikan lain — resolusi menit tidak cukup untuk restart cepat. Sebelum menghapus aset vendor, buktikan kelas CSS-nya benar-benar tidak dipakai; dan jangan pernah menyamakan folder `backups/` dengan sampah meski ia di-ignore git. |
| Log keyword | backup failed output file already exists, VACUUM INTO, backup.keep, port 3007, fa-brands, artifact ui-audit, cleanup project |
| Deploy | ✅ LIVE 2026-11-23 — aset statis langsung terlayani; perubahan server (`backup.js`, `config.js`) efektif setelah service `keeping-server` restart (bukti file backup format baru sudah terbentuk). |

### Fix #33 — Hapus item sidebar Produk & Work Order

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/index.html` |
| Problem | User meminta item sidebar halaman **Produk** dan **Work Order** dihapus. |
| Root cause | Keduanya sebelumnya berada di submenu Data Master dan masih terlihat sebagai navigasi, meski alur Rak tidak memerlukannya (WO diterima dari aplikasi eksternal, produk dibaca lewat API saat scan). |
| Fix | Hapus dua anchor sidebar `data-tab="products"` dan `data-tab="wo"`. Konten halaman dan API sengaja dipertahankan agar integrasi/scan tidak rusak; hanya tautan navigasinya yang dihapus. `restoreLastTab()` sudah mengabaikan tab tanpa nav item sehingga localStorage lama tidak menyebabkan halaman kosong. |
| Verification | `npm test` **60/60**; aset :3207 tidak lagi memuat nav `data-tab="products"`/`data-tab="wo"`, tetapi tab content tetap ada. |
| Lesson | Menghapus tautan navigasi aman selama API dan halaman tetap ada; jangan menghapus endpoint/master data yang masih dipakai proses scan. |
| Log keyword | sidebar produk dihapus, sidebar work order dihapus, data master menu |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). |

### Fix #32 — Error OUT hanya menampilkan “Kesalahan”

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/js/06-rack.js`, `test/rack-highlight.test.js` |
| Problem | Saat konfirmasi KELUAR JIG-02, modal hanya menampilkan “Kesalahan” tanpa alasan. Reproduksi OUT pada salinan DB live (port 3208) dengan payload `{jigId:'JIG-02', key:'L1-A2'}` berhasil, sehingga aturan OUT tidak bermasalah. |
| Root cause | Frontend hanya membaca `d.message`. Middleware auth/role mengembalikan `{ error: '...' }` (mis. token tidak valid / akses peran), sehingga pesan asli hilang dan jatuh ke fallback “Kesalahan”. |
| Fix | Tambah `rackApiErrorMessage(d,res)` yang menggabungkan `type`, `message`, `error`, dan status HTTP; dipakai pada error OUT maupun IN. Pesan kini misalnya `[error] Invalid token — 403`, bukan “Kesalahan”. |
| Verification | `node --check` lulus; `npm test` **60/60** dengan test helper error; aset :3207 memuat `rackApiErrorMessage`; reproduksi DB clone membuktikan constraint sequence/key/maturity OUT valid. |
| Lesson | Jangan pernah membuang field `error` dari response middleware; fallback generik menyembunyikan akar masalah dan memperlambat diagnosis. |
| Log keyword | Kesalahan, Konfirmasi KELUAR, rackApiErrorMessage, Invalid token, error field |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). Jika masih muncul pesan, kirimkan teks lengkap yang sekarang lebih spesifik. |

### Fix #31 — Review aturan Jig IN: WO wajib dipulihkan di backend

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `src/routes/keeping.js`, `public/js/06-rack.js`, `test/keeping.test.js`, `README.md` |
| Problem | User meminta review aturan Jig IN yang “dihapus”. Audit menemukan aturan **WO wajib untuk IN** hanya ada di UI; API menerima IN tanpa `wo_full` dan menyimpan `wo_full = NULL`. Aturan lain (urutan naik, Jig numerik, home-slot, non-numeric rejection) masih utuh. |
| Root cause | `scan` hanya memvalidasi WO jika `wo_full` dikirim; tidak ada penolakan ketika field kosong. Test helper juga tidak mengirim WO sehingga perilaku WO-less dianggap normal. |
| Fix | Tambah penolakan `wo_required` di cabang IN backend sebelum sequence check. Frontend: cek eksplisit `nextInTag` agar Jig di luar giliran ditolak lebih awal, validasi ulang WO baru walau ada WO lama tersimpan (dengan restore jika gagal), dan hapus komentar mode bebas yang sudah mati. Helper test kini mengirim WO default + test regresi no-WO ditolak. README troubleshooting disesuaikan. |
| Verification | `node --check` lulus; `npm test` **59/59** termasuk test `IN without Work Order is rejected by the API`; trial :3207 restart PID 83260, smoke POST tanpa WO → `400 wo_required`; state tetap konsisten. |
| Lesson | Aturan bisnis yang hanya dijaga UI bukan aturan — backend harus menjadi otoritas; test helper juga perlu mencerminkan aturan agar tidak mengunci perilaku yang salah. |
| Log keyword | aturan JIG IN, WO wajib, wo_required, nextInTag, stale WO, review IN |
| Deploy | ✅ LIVE 2026-11-19 — restart trial :3207 PID 83260; refresh browser (Ctrl+F5). |

### Fix #30 — Highlight kartu IN/OUT masuk ke dalam kartu

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/css/app.css`, `public/js/06-rack.js`, `artifacts/ui-audit/*` |
| Problem | Highlight kartu giliran masih memakai ring dan glow di luar kartu (`0 0 0 4px`, `0 4px 20px`) serta animasi `rackNextPickPulse` yang keluar, sehingga efeknya terlihat melebar. |
| Root cause | Aturan lama memakai box-shadow eksternal dan JS menyisipkan inline animation eksternal pada kartu next-to-pick/next-to-put. |
| Fix | Ganti dengan `box-shadow:inset ...` + variabel `--pulse`, hapus inline animation eksternal, dan tambah `@keyframes rackCardPulseIn` yang hanya memakai inset shadow. Border, badge, dan kontras tetap dipertahankan. |
| Verification | `node --check` lulus; `npm test` **58/58**; aset :3207 memuat `inset 0 0 0 2px var(--pulse)` dan tidak memuat ring eksternal/animasi inline; Playwright audit ulang tetap 0 error/overflow/overlap/kontras/small target. |
| Lesson | Highlight fokus sebaiknya berada di dalam elemen agar grid tidak tampak “meledak” keluar; animasi memakai variabel warna per status. |
| Log keyword | highlight ke dalam, inset shadow, rackCardPulseIn, kartu next IN OUT |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). |

### Fix #29 — Hilangkan efek membesar pada kartu Next IN/OUT

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/css/app.css` |
| Problem | Kartu Jig giliran IN/OUT ikut `transform:scale(1.03)`, membuat ukuran kartu tampak membesar dan mengganggu kerapian grid. |
| Root cause | Aturan `.rack-slot.next-to-pick` dan `.rack-slot.next-to-put` mewarisi efek scale dari desain highlight awal. |
| Fix | Hapus `transform:scale(1.03)`; highlight tetap memakai border tebal, ring, dan floating badge agar giliran tetap jelas tanpa mengubah ukuran kartu. |
| Verification | `npm test` **58/58**; aset :3207 tidak lagi mengandung `transform:scale(1.03)` pada aturan next-to-pick/next-to-put. |
| Lesson | Highlight sebaiknya memakai warna/border/badge, bukan mengubah geometri elemen, agar grid tetap stabil. |
| Log keyword | kartu next membesar, scale 1.03, next-to-put, next-to-pick |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). |

### Fix #28 — Peningkatan UX: fokus layer, mobile cards, next action, theme & shortcut

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/index.html`, `public/js/06-rack.js`, `public/js/07-rack3d.js`, `public/js/08-shell.js`, `public/js/00-core.js`, `public/css/app.css`, `artifacts/ui-audit/*` |
| Problem | Setelah audit bersih, masih ada peluang UX: 42 kartu harus di-scroll, WO terpotong, tabel riwayat menyusahkan di HP, 3D selalu terbuka, next action kurang menonjol, koreksi tanpa preview, WO belum punya chip terakhir, tidak ada toast/theme/shortcut, dan rak kosong tanpa panduan. |
| Root cause | UI dibuat untuk desktop padat dan mengandalkan tabel + state session saja; tidak ada affordance khusus untuk prioritas giliran dan perangkat kecil. |
| Fix | Default filter mengikuti layer giliran; WO summary penuh + tooltip; riwayat/siklus jadi card list di ≤640px; 3D collapse default di HP + tombol Fokus/Sembunyikan; banner next action memakai nomor besar, mini QR, ring progres; modal koreksi punya preview sebelum→sesudah; chip WO terakhir di modal; toast `aria-live` untuk IN/OUT/koreksi; toggle kontras tinggi; shortcut `N` (next action), `Alt+1..7` (layer), `Esc`; empty-state 3 langkah. |
| Verification | `npm test` **58/58**; Playwright Chromium ulang: 0 error, 0 overflow, 0 card/badge overlap, 0 isu kontras, 0 small target di 6 viewport + 5 panel; mobile logs terverifikasi `racklog-mobile` grid dengan kartu dan tabel tersembunyi; laporan/screenshot diperbarui di `artifacts/ui-audit/`. |
| Lesson | Peningkatan UX paling efektif bukan menambah elemen, tapi mengurangi scroll, mengangkat giliran berikutnya, dan memberi jalur darurat yang jelas tanpa merusak aturan urutan. |
| Log keyword | UX improvement, fokus layer, mobile card list, mini QR next Jig, toast aria-live, kontras tinggi, shortcut N, empty state |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; laporan di `artifacts/ui-audit/report.json`; refresh browser (Ctrl+F5). |

### Fix #27 — Audit UI Playwright Chromium + perbaikan responsif/kontras

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/css/app.css`, `public/js/06-rack.js`, `public/index.html`, `artifacts/ui-audit/*`, `test/rack-highlight.test.js` |
| Problem | Audit UI manual tidak cukup membuktikan responsive/kontras; perlu verifikasi nyata di Chromium pada 6 viewport. Audit menemukan: badge overlap 9px² di 375px, target sentuh <36px (tombol layer 3D, logout, toolbar, input filter, tombol KOREKSI), dan kontras rendah pada legenda/banner/filter aktif/tombol primary/WO KPI. |
| Root cause | Badge floating memakai `max-width:calc(100% + 12px)`; beberapa kontrol memakai `height` inline kecil dan selector class tidak cocok dengan ID; warna teks menengah (#059669/#0ea5e9/#64748b) dipakai pada latar terang; dark text `#0b0f19` dipakai di atas gradient biru. |
| Fix | Batasi badge ke `max-width:100%` + font responsif; beri `min-width/min-height` 36–40px pada 3D controls, logout, tombol primary, input/select filter, dan tombol KOREKSI; gelapkan warna legenda, filter aktif, banner next-out, WO yield/KPI/sortable; teks tombol primary & filter aktif jadi putih. Audit script Playwright mengabaikan gradient sebagai background agar tidak false-positive. |
| Verification | Playwright Chromium (6 viewport: 320/375/768/1024/1440/1920 + 4 panel) → **0 console error, 0 page error, 0 horizontal overflow, 0 card overlap, 0 badge overlap, 0 contrast issue, 0 small target**; grid `minmax(132px,1fr)`, satu badge IN + satu badge OUT tanpa pseudo ganda; kartu kosong abu-abu, terisi gradient hijau. Screenshot + `report.json` di `artifacts/ui-audit/`. `npm test` **58/58**. |
| Lesson | Audit browser nyata menemukan masalah yang tidak terlihat dari CSS statis: gradient perlu dihitung sebagai background kontras, dan selector ID vs class sering membuat perbaikan touch-target tidak berefek. |
| Log keyword | playwright chromium, ui audit, responsive 320 1920, kontras WCAG, small target, badge overlap, artifacts/ui-audit |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; laporan di `artifacts/ui-audit/report.json`; refresh browser (Ctrl+F5). |

### Fix #26 — Kartu Jig terisi masih abu-abu

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/css/app.css`, `test/rack-highlight.test.js` |
| Problem | Setelah Jig diisi, kartu tetap tampak abu-abu walaupun kartu terisi seharusnya memakai gradient merah→kuning→hijau. |
| Root cause | Kartu terisi yang bukan giliran OUT diberi kelas `state-disabled` agar tidak bisa diklik, tetapi CSS `.rack-slot.state-disabled:not(...){background:rgba(100,116,139,.10)!important}` menimpa `background` gradient inline dari `rackGetProgressColor()`. |
| Fix | Hapus override `background`/`border-color` `!important` pada aturan disabled; kartu non-giliran kini hanya `cursor:not-allowed`, warna progres tetap tampil. |
| Verification | `node --check` lulus; `npm test` **58/58** dengan asersi HTML gradient pada kartu terisi non-giliran dan asersi CSS tidak ada override background pada `.state-disabled`; aset :3207 sudah memuat aturan cursor-only dan tidak memuat override abu-abu lama. |
| Lesson | Kelas untuk perilaku (disabled) jangan dipakai untuk mengganti warna status; color state harus tetap dikendalikan oleh nilai progres. |
| Log keyword | kartu terisi abu-abu, state-disabled background, progress gradient, warna card Jig |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). |

### Fix #25 — Grid Jig Card proper, badge ganda dihapus, label next diperjelas

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/css/app.css`, `public/js/06-rack.js`, `test/rack-highlight.test.js` |
| Problem | Badge Next In/Next Out tampil ganda (pseudo `::before` + elemen badge), teks pendek kurang jelas, kartu bisa bertabrakan/overlap, kartu kosong berwarna kuning, dan kartu terisi belum memakai gradasi merah→kuning→hijau yang eyecatching. |
| Root cause | CSS lama menyimpan pseudo-badge `::before` di `.next-to-pick`/`.next-to-put` sementara JS juga merender elemen badge; kolom grid memakai `minmax(104px,1fr)` tanpa ruang atas untuk badge; warna kosong dan warna proses memakai latar pucat statis. |
| Fix | Hapus dua pseudo-badge, samakan badge menjadi satu elemen dengan teks **Jig Masuk Selanjutnya** / **Jig Keluar Selanjutnya**. Beri `padding-top:24px` pada baris dan lebar minimum 132px agar badge tidak menimpa kartu lain. Kartu kosong jadi abu-abu gradient; kartu terisi memakai gradient dinamis berbasis progres merah→kuning→hijau dengan teks gelap. Badge dibuat pill gradient + bayangan. |
| Verification | `node --check` lulus; `npm test` **57/57** dengan asersi label baru, lebar `minmax(132px,1fr)`, dan tepat satu badge next-put; aset :3207 memuat label baru, gradient progress, dan CSS grid baru; tidak ada pseudo `::before{content:` tersisa di CSS. |
| Lesson | Badge melayang butuh ruang reservasi pada grid dan satu sumber render saja; warna status sebaiknya memakai gradient progres yang tetap menjaga kontras teks. |
| Log keyword | grid card proper, badge ganda, Jig Masuk Selanjutnya, Jig Keluar Selanjutnya, kartu abu-abu, gradient merah kuning hijau |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). |

### Fix #24 — WO permanen di modal Scan QR Jig + tombol GANTI/LEPAS

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/index.html`, `public/js/06-rack.js`, `test/rack-highlight.test.js`, `README.md` |
| Problem | WO hanya tersimpan di variabel session; setelah reload hilang, dan tidak ada cara langsung mengganti WO dari modal Scan QR Jig. |
| Root cause | `rackLockedWo` tidak pernah dipersisten, dan pill WO bersifat read-only tanpa kontrol ganti/hapus. |
| Fix | Simpan WO aktif ke `localStorage` (`wfg_rack_active_wo`) saat WO berhasil dikunci dan pulihkan saat masuk tab Rack. Pill WO kini punya tombol **GANTI WO** (judul input lama, konfirmasi baru) dan **LEPAS** (hapus WO aktif + storage). Jika modal ditutup saat sedang ganti, WO lama otomatis dipulihkan. `rackSetWoPill` tidak lagi menimpa struktur tombol. |
| Verification | `node --check` lulus; `npm test` **57/57** dengan test persist/restore, GANTI WO, dan LEPAS; aset :3207 memuat `rackWoChange`, `rackWoRelease`, dan `wfg_rack_active_wo`. |
| Lesson | State sesi yang dipakai berulang kali (seperti WO aktif) perlu dipersisten dengan jelas dan diberi kontrol ganti/hapus, bukan hanya disimpan di memori. |
| Log keyword | permanen WO, GANTI WO, LEPAS WO, wfg_rack_active_wo, rackWoChange, scan modal |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). |

### Fix #23 — Cara profesional ganti WO: sinkron log IN asal

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `db.js`, `src/lib/rack.js`, `src/routes/keeping.js`, `test/keeping.test.js`, `README.md` |
| Problem | Koreksi Ubah WO hanya mengubah `rack_slots`, sehingga log IN lama tetap memakai WO lama dan siklus curing menjadi orphan saat OUT memakai WO baru. |
| Root cause | Tidak ada tautan antara slot aktif dan log IN yang menjadi asal siklus; koreksi hanya menyentuh state aktif. |
| Fix | Tambah kolom `rack_slots.in_log_id`, isi saat IN dibuat, dan pakai untuk memperbarui log IN asal pada semua koreksi (Jig, waktu, WO, operator, produk). Koreksi juga menulis log `CORRECTION` dengan nilai baru. Legacy slot tanpa `in_log_id` masih memakai fallback log IN terbaru. |
| Verification | `node --check` lulus; `npm test` **55/55** dengan asersi log IN asal ikut berubah (WO/produk/operator) dan scan ulang memperbarui `jig_id` log; trial :3207 restart PID 84880, kolom `in_log_id` ada. |
| Lesson | Koreksi data transaksional harus menyentuh state aktif DAN record asalnya; jika tidak, riwayat siklus akan terputus walaupun UI terlihat benar. |
| Log keyword | ganti WO profesional, sinkron log IN, in_log_id, cycle pairing, ubah WO |
| Deploy | ✅ LIVE 2026-11-19 — restart trial :3207 PID 84880; refresh browser (Ctrl+F5). |

### Fix #22 — Modal koreksi Jig sesuai ekspektasi (Hapus/Scan ulang/Ubah data)

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/index.html`, `public/js/06-rack.js`, `src/routes/keeping.js`, `test/keeping.test.js`, `test/rack-highlight.test.js`, `README.md` |
| Problem | Tombol KOREKSI hanya memunculkan `prompt` alasan + konfirmasi hapus; tidak ada pilihan scan ulang, ubah waktu IN, ubah WO, dll. |
| Root cause | Implementasi koreksi masih memakai dialog bawaan browser dan endpoint `force-out`, bukan form koreksi terstruktur. |
| Fix | Tambah modal `#modal-rack-correction` dengan pilihan: Hapus, Scan ulang/ganti QR Jig, Ubah tanggal & waktu IN, Ubah Work Order, Ubah Operator, Ubah jumlah produk. Field tampil dinamis sesuai tindakan, data slot ter-prefill, alasan wajib, dan peringatan skip giliran muncul untuk Hapus. Endpoint baru `POST /api/keeping/correction` (admin-only) melakukan perubahan dalam transaksi + log audit `CORRECTION`/`FORCE_OUT`; hapus tetap melanjutkan `next_out_tag`. |
| Verification | `node --check` lulus; `npm test` **55/55** dengan test endpoint untuk ubah WO/waktu/operator/produk, scan ulang, hapus + skip, dan test modal (prefill + dynamic field + warning); trial :3207 restart PID 79980, HTML memuat modal + semua opsi, JS memuat `rackCorrApply` dan endpoint. |
| Lesson | Koreksi data bukan sekadar hapus: beri operator/admin pilihan tindakan yang jelas, prefill nilai lama, dan selalu audit setiap perubahan. |
| Log keyword | modal koreksi, scan ulang Jig, ubah waktu IN, ubah WO, ubah operator, ubah produk, /api/keeping/correction |
| Deploy | ✅ LIVE 2026-11-19 — restart trial :3207 PID 79980; refresh browser (Ctrl+F5). |

### Fix #21 — WO berasal dari aplikasi eksternal, bukan dibuat di sini

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/js/06-rack.js`, `src/lib/wo.js`, `README.md`, `CHANGELOG_FIXES.md` |
| Problem | Setelah Fix #20, UI masih menampilkan peringatan “belum di master”, seolah WO harus dibuat di aplikasi ini. User mengklarifikasi nomor WO dibuat di aplikasi project lain; project ini hanya menerima. |
| Root cause | Pesan WO virtual mewarisi asumsi registry lokal bersifat wajib. |
| Fix | Hilangkan peringatan “belum di master” dari pill dan hasil scan. Registry lokal tetap dipakai hanya untuk enrich model/customer bila tersedia; nomor WO format `AAA-YYMM-NNN-NNNN` diterima apa adanya. Komentar kode dan README disesuaikan. |
| Verification | `node --check` lulus; `npm test` **51/51**; aset :3207 memuat `woNumberFromTextJs` dan tidak lagi mengandung “belum di master”. |
| Lesson | Tentukan kepemilikan data antar sistem sebelum memberi peringatan: bila data berasal dari sistem eksternal, validasi format lebih tepat daripada validasi keberadaan di master lokal. |
| Log keyword | WO eksternal, hanya menerima WO, belum di master dihapus, AAA-YYMM-NNN-NNNN |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). |

### Fix #20 — WO format AAA-YYMM-NNN-NNNN diterima walau belum di master

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `src/lib/wo.js`, `src/routes/keeping.js`, `public/js/06-rack.js`, `test/keeping.test.js`, `test/rack-highlight.test.js`, `README.md` |
| Problem | WO `WFG-2610-001-0002` ditolak karena tabel `wo_orders` di trial kosong; operator tidak bisa melakukan IN sama sekali. |
| Root cause | Validasi WO hanya mencocokkan nomor dengan WO aktif di `rackOpenWos`/`wo_orders`; tidak ada validator format nomor WO. |
| Fix | Tambah `resolveWo()`/`isValidWoNo()` dengan pola `AAA-YYMM-NNN-NNNN` (hyphen opsional). WO terdaftar tetap dipakai untuk enrich data; jika tidak ada di lokal tetapi format valid, tetap diterima dengan model kosong. Backend scan memakai `resolveWo()`, frontend memakai `woNumberFromTextJs()`. WO tetap wajib untuk IN. |
| Verification | `node --check` lulus; `npm test` **51/51** dengan test WO format/format invalid dan test ekstraksi nomor WO; trial :3207 restart PID 75144, state `nextIn=1/nextOut=1`, `resolveWo('WFG-2610-001-0002')` menghasilkan nomor tervalidasi, aset JS memuat `woNumberFromTextJs`. |
| Lesson | Karena nomor WO berasal dari aplikasi eksternal, validasi format lebih tepat daripada keharusan exists di registry lokal; registry hanya memperkaya data. |
| Log keyword | WFG-2610-001-0002, WO belum terdaftar, AAA-YYMM-NNN-NNNN, resolveWo, virtual WO, woNumberFromTextJs |
| Deploy | ✅ LIVE 2026-11-19 — restart trial :3207 PID 75144; refresh browser (Ctrl+F5). |

### Fix #19 — Jig No 1 tidak highlight & kartu non-giliran masih bisa diklik

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/js/06-rack.js`, `public/css/app.css`, `src/routes/keeping.js`, `test/rack-highlight.test.js`, `test/keeping.test.js`, `README.md` |
| Problem | Saat rak kosong tidak ada highlight di JIG-01, dan kartu Jig selain giliran tetap terlihat bisa diklik. |
| Root cause | `slotHomeFromTagNum()` tidak mengembalikan `key`, sehingga `rackFindNextToPut()/Pick()` menghasilkan `key: undefined` dan `isNextPut/isNextPick` selalu false. Tidak ada CSS `.rack-slot.next-to-put`, dan kartu non-giliran tetap memakai `onclick`/`tabindex=0`/`cursor:pointer`; guard hanya bereaksi setelah klik. Ada juga race saat `rackRefreshState()` di-skips bila request lain in-flight. |
| Fix | Kembalikan `key` dari `slotHomeFromTagNum()` dan jangan timpa `e.key` di next-to-pick. Simpan in-flight promise agar tunggu state benar-benar selesai. Tambah highlight `.next-to-put` (border/ring/badge `⬆ NEXT IN`) dan render kartu non-giliran sebagai `state-disabled`, `tabindex=-1`, `aria-disabled=true`, tanpa `onclick`. Admin mendapat tombol `KOREKSI` khusus; backend force-out menerima `override:true` + alasan, mencatat `KOREKSI (skip giliran)`, dan melanjutkan `next_out_tag` ke tag+1. |
| Verification | `node --check` lulus; `npm test` **49/49** dengan test baru `rack-highlight.test.js` (key tag 1/7/42, highlight tepat satu kartu, 41 kartu disabled, highlight mengikuti `nextInTag`, tombol admin, next-to-pick menjaga key, guard defense) serta test override admin; trial :3207 restart PID 79016, state `nextIn=1/nextOut=1`, aset memuat key fix, CSS highlight/disabled, dan `rackAdminCorrection`. |
| Lesson | Highlight dan disabled state harus berasal dari satu sumber key yang sama; affordance perlu dicegah di markup, bukan hanya divalidasi setelah klik. Koreksi admin yang melewati giliran wajib punya alasan + konfirmasi + audit log. |
| Log keyword | JIG-01 highlight, next-to-put, state-disabled, aria-disabled, rackAdminCorrection, override skip giliran |
| Deploy | ✅ LIVE 2026-11-19 — restart trial :3207 PID 79016; refresh browser (Ctrl+F5). |

### Fix #18 — Input dinamis: semua kolom bisa diketik atau dipindai

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/js/09-camera-nav.js`, `public/css/app.css`, `test/scan-input.test.js` |
| Problem | User menginginkan input fleksibel: WO, Jig, dan filter bisa diketik maupun dipindai, dengan deteksi otomatis jenis QR. WO tetap wajib untuk IN. |
| Root cause | Tombol kamera hanya ada pada dua input modal rack; input filter dan form lain hanya menerima ketikan, dan hasil scan tidak terdeteksi jenisnya (Jig/WO/teks). |
| Fix | `installScanButtons()` menyuntik tombol kamera ke semua input relevan (filter rack/WO, field produk, field lembar WO). `detectScanKind()` mengenali `JIG-XX`, kode WO (`WFG-…`), atau teks bebas. Hasil scan mengisi input + dispatch event `input`/`change`; bila QR Jig masuk kolom WO (atau sebaliknya) di modal rack, hasil dialihkan ke kolom yang benar. WO tetap wajib untuk penempatan. |
| Verification | `node --check` lulus; `npm test` **42/42** dengan test baru `scan-input.test.js` (tombol terpasang di 10 input, deteksi Jig/WO/teks); aset :3207 memuat `SCANNABLE_INPUT_IDS`, `detectScanKind`, dan `.input-scan-btn`. |
| Lesson | Input fleksibel perlu tiga lapis: tombol scan generik, deteksi jenis payload, dan routing ke handler yang tepat; state wajib (WO lock) tetap dipertahankan meski inputnya dinamis. |
| Log keyword | input scan dinamis, input-scan-btn, detectScanKind, auto routing WO Jig, type or scan |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). |

### Fix #17 — WO sudah terisi tapi scan Jig tetap minta "Pindai QR WO terlebih dahulu"

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/js/06-rack.js`, `public/js/09-camera-nav.js` |
| Problem | Modal menampilkan nomor WO di kolom WO, tetapi setelah QR Jig dipindai tetap muncul pesan "Pindai QR WO terlebih dahulu (1x di awal sesi)" dan SIMPAN tidak jalan. |
| Root cause | Nilai WO hanya ada di `input.value`; `rackLockedWo` baru diisi setelah `rackModalWoSubmit()` dipanggil (Enter / kamera). Jika WO diketik atau hasil kamera belum selesai diproses, `rackModalJigSubmit()` membaca `rackLockedWo` masih kosong. `onCameraDecode()` juga tidak `await` submit WO, sehingga ada race. |
| Fix | `rackModalJigSubmit()` sekarang otomatis memanggil `await rackModalWoSubmit()` bila kolom WO berisi teks dan WO belum terkunci, lalu membaca ulang `rackLockedWo`. `onCameraDecode()` kini `await` submit WO/Jig. Pesan gagal diperjelas: "WO belum terkunci. Tekan Enter pada kolom WO atau pindai ulang QR WO". |
| Verification | `node --check` lulus; `npm test` **40/40**; aset :3207 memuat `await rackModalWoSubmit`, pesan baru, dan `await` pada kamera. |
| Lesson | Nilai pada input bukanlah state tersimpan; aksi lanjutan harus memastikan state (lock WO) benar-benar terbentuk, dan callback kamera async harus ditunggu agar tidak race. |
| Log keyword | Pindai QR WO terlebih dahulu, rackLockedWo, rackModalWoSubmit, onCameraDecode, WO belum terkunci |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). |

### Fix #16 — Highlight kartu filter Work Order tidak terlihat

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/index.html`, `public/css/app.css`, `public/js/13-master.js` |
| Problem | Kartu KPI Work Order (Total/Aktif/Ditutup) hanya bergeser 2px saat hover; tidak ada highlight permanen saat dipilih, sehingga terasa seperti highlight card tidak muncul. |
| Root cause | Efek hanya berupa inline `onmouseover` transform; CSS `.card-stat:hover` memakai border cyan transparan `rgba(0,242,254,0.3)` yang nyaris tak terlihat di tema terang, dan `woQuickFilterStatus()`/`resetWoFilters()` tidak pernah menandai kartu aktif. |
| Fix | Tambah `id` + `data-wo-card` pada 3 kartu, hapus inline hover, perkuat hover (border biru `#1d4ed8`, background `#dbeafe`), tambah `.card-stat.is-active` dengan border 2px, ring, gradient, dan badge `AKTIF`. `updateWoKpiHighlight()` dipanggil dari `renderWoTable()` sehingga kartu aktif mengikuti `woTbl.statusFilter`. |
| Verification | `node --check public/js/13-master.js` lulus; `npm test` **40/40**; aset :3207 memuat `wo-kpi-card-open`, `.card-stat.is-active`, dan `updateWoKpiHighlight`. Kontras badge putih di `#1d4ed8` = **6.70:1**. |
| Lesson | Highlight interaktif harus punya state terpilih yang persist, bukan hanya efek hover; warna aksen juga perlu diuji kontrasnya terhadap latar terang. |
| Log keyword | highlight card, card stat aktif, woQuickFilterStatus, is-active, AKTIF badge |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). |

### Fix #15 — Seragamkan label "Order Kerja" menjadi "Work Order"

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/index.html`, `public/js/09-camera-nav.js`, `public/js/13-master.js`, `CHANGELOG_FIXES.md` |
| Problem | Masih ada label campuran `Order Kerja`/`order kerja` di navigasi, kartu statistik, judul tabel, modal cetak, breadcrumb kamera, dan pesan master data. |
| Root cause | Terjemahan lama memakai istilah Indonesia, sedangkan dokumentasi dan kode teknis memakai `Work Order`/`WO`. |
| Fix | Seluruh teks yang ditampilkan browser disamakan ke `Work Order` (termasuk huruf kecil di pesan), tanpa mengubah identifier, endpoint, atau variabel. Entri lama yang menyebut istilah lama juga disesuaikan. |
| Verification | `node --check` lulus; `npm test` **40/40**; grep case-insensitive `order[ _-]?kerja` tidak menemukan hasil; aset :3207 `index.html`, `13-master.js`, `09-camera-nav.js` mengandung `Work Order` dan tidak mengandung `Order Kerja`. |
| Lesson | Perubahan terminology UI harus mencakup label statis, pesan runtime, tooltip/aria-label, dan breadcrumb sekaligus agar tidak tersisa istilah ganda. |
| Log keyword | Order Kerja, Work Order, rename label, WO terminology |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). |

### Fix #14 — Audit UI/UX: responsif + kontras teks

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/css/app.css`, `public/index.html`, `public/js/06-rack.js`, `public/js/07-rack3d.js` |
| Problem | Audit menemukan judul modal putih di kartu terang, token `--bg`/`--steel` tidak terdefinisi, teks muted/warning/success dan label 3D gagal kontras, sidebar tablet menyembunyikan submenu, grid rak menyusut sampai ~25px di ponsel, dan beberapa target sentuh <36px. |
| Root cause | Tema terang tetapi beberapa gaya inline mewarisi asumsi tema gelap; breakpoint 769–1100px mengubah sidebar jadi icon rail tanpa drawer; `grid-template-columns` rak ditulis inline dengan `minmax(0,1fr)` sehingga `overflow-x:auto` tidak pernah aktif; warna status memakai shades menengah yang kontrasnya rendah. |
| Fix | Definisikan `--bg`/`--steel`, gelapkan `--text-muted`, `--warning`, `--success`, `--accent-cyan/-blue`, tambah `.badge-info`; perbaiki judul/tombol modal menjadi teks gelap; sesuaikan warna info/bar/3D (teks gelap untuk progress hue ≥25). Tambah drawer sidebar tablet, header flex-wrap, grid rak `minmax(104px,1fr)`, badge NEXT dipendek, stage 3D 380px + label scale, target sentuh ≥40–44px, override modal WO, dan reset layout saat print. Hapus `</style>` liar di akhir `app.css`. |
| Verification | `node --check` JS lulus; `npm test` **40/40**; brace CSS seimbang, tidak ada `</style>`; kontras terukur: main/card **15.53**, muted/card **6.59**, warning/cream **4.84**, success/mint **5.21**, badge-info **7.15**, primary white **6.70**, 3D amber/green dengan teks gelap **7.15/7.09**; aset :3207 200 memuat token, drawer tablet, `faceText`, dan grid min 104px. |
| Lesson | Audit responsif harus memeriksa gaya inline yang mengalahkan CSS media query; audit kontras harus menghitung rasio nyata, bukan hanya mengubah variabel global. |
| Log keyword | responsive, kontras, modal putih, text muted, drawer tablet, minmax 104px, faceText, tap target |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). |

### Fix #13 — Urutan No Jig wajib naik untuk MASUK dan KELUAR

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `db.js`, `src/lib/rack.js`, `src/routes/keeping.js`, `public/index.html`, `public/js/06-rack.js`, `public/js/07-rack3d.js`, `test/keeping.test.js`, `README.md` |
| Problem | User menginginkan aturan peletakan dan pengambilan Jig ketat serta patuh urutan nomor. Sebelumnya strict mapping bisa dimatikan, Jig non-numeric lolos, `putMode` berlaku, dan OUT bisa dilakukan urutan bebas/FIFO. |
| Root cause | Tidak ada counter urutan; keputusan IN/OUT hanya berdasarkan kesesuaian Jig↔slot dan status matang, bukan giliran nomor. Force-out juga tanpa alasan dan bisa slot mana saja. |
| Fix | Tambah `rack.next_in_tag`/`rack.next_out_tag` (wrap `42→01`) dan helper di `rack.js`; scan IN/OUT wajib nomor giliran, non-numeric ditolak, mode bebas/putMode dihapus. Force-out admin-only wajib alasan, hanya Jig yang sedang jadi giliran OUT, dicatat di kolom baru `rack_logs.reason`. Banner 3D/2D, modal, dan Settings mengikuti counter; endpoint reset urutan admin dengan alasan ditambahkan. |
| Verification | `node --check` lulus; `npm test` **40/40** (urutan naik, loncat nomor ditolak, OUT salah giliran ditolak, giliran belum matang ditolak, wrap 42→01, force-out reason + only-turn, non-numeric rejected, strict tidak bisa dimatikan); trial :3207 restart PID 74064, state `nextIn=1/nextOut=1`, slot 0, HTML tanpa toggle lama, aset JS memuat guard giliran + prompt alasan, DB memuat key urutan dan kolom `reason`. |
| Lesson | Aturan urutan harus dipusatkan di state server counter, bukan dihiro dari slot kosong/waktu; force-out sebagai satu-satunya pengecualian perlu alasan dan batas giliran agar counter tidak desinkron. |
| Log keyword | urutan JIG naik, nextInTag, nextOutTag, in_sequence, out_sequence, force reason, urutan 42 ke 01 |
| Deploy | ✅ LIVE 2026-11-19 — restart trial :3207 PID 74064; refresh browser (Ctrl+F5). |

### Fix #12 — Angka tengah QR diperbesar maksimal aman

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/js/06-rack.js`, `public/css/app.css`, `test/print-qr.test.js` |
| Problem | Angka `XX` di tengah QR masih kecil (14px layar / 13px cetak) dan sulit dibaca cepat. |
| Root cause | Badge `.qnum`/`.pq-num` memakai ukuran font kecil dan QR memakai error correction `M` (25%), sehingga ruang penutupan aman terbatas. |
| Fix | Error correction dinaikkan ke `H` (30%) agar area tengah lebih toleran ditutup; badge layar membesar ke `34px` dan badge cetak ke `10mm`, dengan latar putih tetap menjaga kontras. Payload QR tidak berubah. |
| Verification | `node --check` lulus; `npm test` **45/45**; aset :3207 `06-rack.js` mengandung `CorrectLevel.H` dan `800 10mm/1`, `app.css` mengandung `800 34px/1`. |
| Lesson | "Maksimal" angka tengah QR bukan berarti menutup seluruh QR; batas aman ditentukan level koreksi error. Jika ingin lebih besar lagi, ukuran kanvas QR yang harus diperbesar, bukan area penutupnya. |
| Log keyword | angka tengah QR besar, CorrectLevel.H, qnum 34px, pq-num 10mm, overlay QR maksimal |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). |

### Fix #11 — No JIG (XX) ditampilkan di tengah kode QR

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/js/06-rack.js`, `public/css/app.css`, `test/print-qr.test.js`, `README.md` |
| Problem | Nomor Jig hanya muncul di atas QR sebagai `JIG-01`; operator ingin angka 2 digit (`01`) juga terlihat di tengah kode QR saat menempel/cetak. |
| Root cause | `rackQrCard()` hanya membuat label, holder QR, dan sub-label; `rackPrintQr()` mengekspor gambar QR tanpa overlay apa pun. |
| Fix | `rackQrCard()` menambahkan badge `.qnum` berisi `XX` (diambil dari payload `JIG-XX`) di tengah holder QR. `rackPrintQr()` kini membungkus gambar dengan `.pq-qr` dan badge `.pq-num` sehingga angka ikut tercetak. Payload/scan QR tidak berubah. |
| Verification | `node --check` lulus; `npm test` **45/45** dengan asersi baru `firstNum === '01'`; aset :3207 `06-rack.js` 200 mengandung `qnum`, `pq-qr`, `pq-num`, dan CSS `.rack-qr-card .qnum` 200. |
| Lesson | Overlay human-readable di tengah QR boleh dipakai selama area kecil dan latar putih; yang diekspor ke print harus berupa struktur HTML, bukan hanya `src` gambar, agar badge ikut tercetak. |
| Log keyword | No JIG tengah QR, qnum, pq-num, overlay angka QR, JIG-01 center |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). |

### Fix #10 — Kode Jig ringkas JIG-01…JIG-XX, label QR dipangkas

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `src/lib/rack.js`, `db.js`, `public/js/06-rack.js`, `test/keeping.test.js`, `test/keeping-cycles.test.js`, `test/print-qr.test.js`, `README.md` |
| Problem | Kode Jig dan label QR masih memakai 4 digit (`JIG-0001`) dengan sub-label panjang `Jig 1 · Layer 1 · A1`; user ingin format ringkas `JIG-XX` dan tidak memakai format lama. |
| Root cause | Normalizer backend/frontend mem-pad ke 4 digit, generator QR memakai `padStart(4)`, dan teks cetak mengulang nomor Jig serta menulis `Layer` panjang. |
| Fix | Kanonik Jig sekarang minimal 2 digit (`JIG-01`…`JIG-42`, tumbuh otomatis ke 3 digit bila kapasitas >99). Normalizer runtime tidak lagi menerima/emit `TRAY-*` atau `JIG-0001`. Sub-label cetak disederhanakan jadi `L1 · A1`; `README.md` dan seluruh test disesuaikan. Migrasi DB lama tetap mengonversi data tersimpan ke format baru. |
| Verification | `node --check` lulus untuk `src/lib/rack.js`, `db.js`, `public/js/06-rack.js`, dan file test; `npm test` **45/45** (test legacy `TRAY` dihapus sesuai instruksi); trial :3207 restart PID 72792, login/root/state 200, state `7/42/36`, aset statis memuat `padStart(2)` + `L1 · A1`, tidak ada `padStart(4)`. Live DB slot/log = 0, sehingga tidak ada data yang perlu dikonversi. |
| Lesson | Format tampilan dan kanonik harus diputuskan bersama: mengubah padding saja tanpa menyelaraskan normalizer, test, dan label cetak akan membuat strict mapping tidak konsisten. |
| Log keyword | JIG-XX, JIG-01, JIG-0001, padStart(2), label QR pendek, L1 · A1, format lama |
| Deploy | ✅ LIVE 2026-11-19 — restart trial :3207 PID 72792; refresh browser (Ctrl+F5) untuk aset statis. |

### Fix #9 — Label baris 3D: Baris A → Depan, Baris B → Belakang

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/js/07-rack3d.js` |
| Problem | Penanda baris pada tampilan 3D masih menampilkan `BARIS A` dan `BARIS B` setelah redesign Jig, padahal operator ingin sebutan `Depan` dan `Belakang`. |
| Root cause | `rack3dBuildRack()` memakai label generik `BARIS ${letter}` untuk semua penanda baris. |
| Fix | Pemetaan label baris A → `Depan`, B → `Belakang`, dan baris lain tetap `BARIS {huruf}` agar konfigurasi grid >2 baris tidak kehilangan identitas. |
| Verification | `node --check public/js/07-rack3d.js` lulus; `npm test` **46/46**; `GET :3207/js/07-rack3d.js` 200, mengandung `Depan`/`Belakang`, tidak ada `BARIS A`. |
| Lesson | Istilah operator (Depan/Belakang) lebih penting daripada huruf internal (A/B), tetapi fallback huruf tetap dipertahankan untuk baris tambahan. |
| Log keyword | Baris A Depan, Baris B Belakang, rack 3D row label, BARIS A |
| Deploy | ✅ LIVE 2026-11-19 — aset statis langsung terlayani; refresh browser (Ctrl+F5). |

### Fix #8 — Redesain Rak JIG: 1 rak, 7 layer, 2×3 Jig/layer, hapus FR/RR

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `db.js`, `src/lib/rack.js`, `src/routes/keeping.js`, `public/index.html`, `public/js/06-rack.js`, `public/js/07-rack3d.js`, `public/js/09-camera-nav.js`, `public/css/app.css`, `test/keeping.test.js`, `test/keeping-cycles.test.js`, `test/print-qr.test.js`, `test/sysconfig.test.js`, `README.md` |
| Problem | Model lama memakai banyak rak fisik dengan baris FR/RR/CR, istilah Tray di seluruh UI/API/DB, dan QR Rak + QR Tray. User menginginkan satu rak fisik dengan 7 layer, 2×3 Jig per layer (42 Jig), rename total ke Jig, hanya QR JIG, tanpa konsep FR/RR. |
| Root cause | Skema `rack_settings`/`rack_slots`/`rack_logs`, helper tag, API scan, dashboard, 3D, modal, log, dan cetak QR semuanya berasumsi `rack_count`, `tray_id`, `max_trays`, dan pasangan FR/RR; mengubah satu lapisan saja menyebabkan key slot, filter, dan cetak label tidak konsisten. |
| Fix | Migrasi `migrateRackToJig()` mengganti kolom lama ke `layer_count`, `max_jigs`, `product_per_jig`, `layer`, `jig_id`, memetakan FR/RR ke baris A/B, dan menormalisasi `TRAY-*` ke `JIG-*`; `rack.rr_bypass` dihapus dari seed + DB. Slot key baru `L{layer}-{baris}{kolom}`. Scan API, settings, siklus, log, 3D, modal kamera, CSS, dan cetak QR diselaraskan; alias lama tetap diterima. |
| Verification | `node --check` lulus untuk `db.js`, `src/lib/rack.js`, `src/routes/keeping.js`, `06-rack.js`, `07-rack3d.js`, `09-camera-nav.js`; `npm test` **46/46** (naik dari 50/50 lama yang sudah usang); migrasi DB legacy sintetis dengan slot aktif `R3-FR2`/`TRAY-0008` menghasilkan `L3-A2`/`JIG-0008`, log `A2`, dan mempertahankan `product_per_jig=36`; backup live `backups/manual-before-jig-rename-20261119-155138.db`. Trial :3207 smoke: login 200, state `layerCount=7/maxJigs=42/productPerJig=36`, root/API 200, endpoint/page lama 404, aset JIG terbaru termuat. |
| Lesson | Rename domain yang menyentuh DB + API + UI harus diverifikasi dengan migrasi data legacy non-kosong, bukan hanya tabel kosong; kunci slot, filter log, dan label cetak harus memakai satu sumber aturan tag yang sama. |
| Log keyword | JIG rename, layer rack, FR RR removed, migrateRackToJig, L1-A1, JIG-0001, QR Jig, rr_bypass, product_per_jig |
| Deploy | ✅ LIVE 2026-11-19 — restart trial :3207 PID 76332; migrasi live terverifikasi (kolom `layer_count/max_jigs/product_per_jig`, `rack.rr_bypass` null, `product_per_jig=36` dipertahankan). |

### Fix #7 — Cetak QR tidak mengikuti Rack Settings

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/index.html`, `public/js/06-rack.js`, `test/print-qr.test.js`, `README.md` |
| Problem | Halaman **Cetak QR** masih memakai teks "RACK-1 sampai RACK-7" dan rentang tray bawaan 1–20; label tray hanya "Tray N" tanpa slot, sehingga tidak menyesuaikan baris/kolom, jumlah rak, atau tray maksimum di Rack Settings. |
| Root cause | `rackRenderRackQr()` hanya membaca jumlah rak, tetapi hint ditulis statis; `rackGenTrayQr()` memakai input 1–20 tanpa batas `maxTrays` maupun pemetaan `TRAY-N → Tag N`; tidak ada sinkronisasi setelah pengaturan disimpan. |
| Fix | `rackSyncPrintQr()` menyetel hint rak/tray dari settings, membatasi input ke tray aktif (maksimal 300 QR per batch), dan mengisi rentang default `1..maxTrays`. Sub-label tiap tray memakai `slotHomeFromTagNum()` (`Rak`, baris, kolom). Simpan Rack Settings memanggil `rackSyncPrintQr(true)` untuk mengosongkan label lama dan memakai kapasitas baru. |
| Verification | `node --check public/js/06-rack.js` ✅; test baru `test/print-qr.test.js` memuat `06-rack.js` di sandbox DOM: grid 2×3/max 42 → 7 QR rak, 42 QR tray, `TRAY-0005 → Rak 1 RR2`, `TRAY-0042 → Rak 7 RR3`; grid 3×4/max 30 → rentang 1–30, hint "Tag di atas 30 nonaktif", `TRAY-0009 → CR1`, `TRAY-0030 → Rak 3 RR2` ✅; `npm test` **50/50** ✅; aset live :3207 memuat fungsi baru ✅. |
| Lesson | Halaman cetak harus membaca settings yang sama dengan dashboard (bukan nilai statis), dan label tray sebaiknya menyebut slot asalnya agar operator tidak salah tempel saat grid berubah. |
| Log keyword | Cetak QR, print QR rack settings, tray range maxTrays, TRAY-N home slot, rack qr count, QR label |
| Deploy | Hanya `public/index.html` + `public/js/06-rack.js`; tidak perlu restart service. Refresh browser (Ctrl+F5). |

### Fix #6 — Preview kapasitas basi & gagal simpan "Max trays must be between 1-42"

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `public/js/06-rack.js`, `test/keeping.test.js` |
| Problem | Setelah Kolom per rak diubah ke 3, teks kapasitas masih menulis "× 5 kolom = 10 tray / 70 tray", lalu Simpan gagal: `Max trays must be between 1-42` karena tray maksimum masih 60 sedangkan kapasitas 7×2×3 = 42. |
| Root cause | `rackCapPreview()` memakai `rackGrid()` yang membaca **pengaturan tersimpan**, bukan nilai form; `rackSaveSettings()` mengirim `maxTrays` lama apa adanya meski melebihi kapasitas grid baru. |
| Fix | Preview membaca Baris/Kolom/Jumlah rak/Produk per tray langsung dari input; `maxTrays` otomatis diturunkan ke kapasitas saat form berubah dan sekali lagi sebelum payload dikirim. Validasi backend tetap menolak `maxTrays` eksplisit di atas kapasitas (400), dan penyusutan sementara tanpa `maxTrays` tetap mempertahankan nilai tersimpan agar tidak hilang. |
| Verification | `node --check public/js/06-rack.js` ✅; `npm test` **48/48** (test baru: eksplisit 60 pada grid 2×3 → 400; tanpa `maxTrays` → efektif 42; kembali 2×5 → 60 utuh) ✅; live GET `:3207/js/06-rack.js` memuat clamp + preview form ✅; state live 2×5 / max 60 ✅. |
| Lesson | Preview form harus membaca nilai form, bukan state tersimpan; batas atas yang bergantung pada kapasitas harus dijaga di UI sebelum request dan tetap divalidasi di backend. |
| Log keyword | max trays between 1-42, kapasitas per rak basi, preview grid, rack settings save failed, auto clamp max trays |
| Deploy | Hanya aset statis `public/js/06-rack.js`; tidak perlu restart service. Pengguna cukup refresh browser. |

### Fix #5 — Grid rack terkunci 2×5: baris/kolom kini bisa diatur dari Rack Settings

| Field | Detail |
|---|---|
| Date | 2026-11-19 |
| File | `db.js`, `src/lib/rack.js`, `src/routes/keeping.js`, `public/index.html`, `public/js/06-rack.js`, `public/js/07-rack3d.js`, `test/keeping.test.js`, `README.md` |
| Problem | Grid rack hard-coded 2 baris × 5 kolom (10 slot/rak); backend menolak perubahan dan 3D selalu membangun 5×2. Jumlah layer sudah dinamis dari `rackCount`, tetapi grid tidak. |
| Root cause | Boot clamp di `db.js` memaksa `slot_rows=2, slot_cols=5`; validasi `PUT /api/keeping/settings` menolak grid lain; tag math memakai `*10`, `%10`, `?5` di backend dan frontend; 3D memakai `C=5, R=2`. |
| Fix | Helper grid terpusat (`gridOf`, `rackRowLetters`, `tagOfKey`, `slotKeyFromGlobal`) dengan skema baris `FR, RR, CR, DR…` dan tag `(rak-1)×baris×kolom + indexBaris×kolom + kolom`. Clamp boot dihapus; validasi menerima 1-24 baris × 1-12 kolom; input Baris/Kolom ditambahkan ke Settings; 2D & 3D memakai grid dari state; perubahan yang memetakan ulang tray aktif ditolak 409; 3D rebuild bila grid berubah. |
| Verification | `node --check` pada 5 file ✅; `npm test` 47/47 (test baru: grid 3×4 memetakan `TRAY-0001→FR1`, `0005→RR1`, `0009→CR1`, perubahan yang meremap ditolak 409, restore 2×5) ✅; live :3207 restart → state 2×5, roundtrip PUT 3×4 → 200 → restore 2×5 → 200, aset 3D ter-serve ✅. |
| Lesson | Satukan aturan grid di satu helper dan pakai di backend, 2D, dan 3D; selalu tolak perubahan grid yang memindahkan tray aktif. |
| Log keyword | grid rack configurable, rows columns settings, 3x4 grid, FR RR CR, tag mapping, 3D rebuild |
| Deploy | Backend + static assets berubah → `app-stock-server` direstart 2026-11-19 (listener PID 73712). |

### Fix #4 — Browser UI text was English: translated all visible text to Indonesian

| Field | Detail |
|---|---|
| Date | 2026-11-18 |
| File | `public/index.html`, `public/js/00-core.js`, `public/js/03-modals.js`, `public/js/04-roles.js`, `public/js/06-rack.js`, `public/js/07-rack3d.js`, `public/js/08-shell.js`, `public/js/09-camera-nav.js`, `public/js/13-master.js` |
| Problem | UI labels, buttons, notifications, chart legends, table headers, tooltips, and modal texts were in English despite the Indonesian-speaking operators. |
| Root cause | The app was originally built with English UI copy; no localization layer existed. |
| Fix | Translated all browser-visible text to Indonesian using consistent terms (`Data Master`, `Work Order`, `Rak PU`, `Pengguna`, `Masuk`/`Keluar`, `Simpan`/`Batal`/`Hapus`, `AKSES DITOLAK`). Kept technical codes/identifiers unchanged (WO, QR, CSV, FR/RR, slot keys, `OPEN`/`CLOSED` data values, API paths, storage keys) and translated only their displayed labels (`AKTIF`/`DITUTUP`). Backend API messages, README/DEPLOYMENT, and code comments remain English (agreed scope: browser UI only). |
| Verification | `node --check` on all 8 JS files ✅; element id/class/`data-*`/script `src` sets identical to before ✅; `npm test` 46/46 pass ✅; live :3207 static check found all new Indonesian strings served ✅. |
| Lesson | Translate display strings, never data codes; keep a single glossary so JS-generated and HTML static labels stay consistent. |
| Log keyword | bahasa Indonesia, UI text, terjemahan,labels Indonesia, status AKTIF DITUTUP |
| Deploy | Static assets only → no backend restart required. |

### Fix #3 — No UI to manage the two-role users: added Master Data › Users page

| Field | Detail |
|---|---|
| Date | 2026-11-18 |
| File | `public/index.html`, `public/js/13-master.js`, `public/js/04-roles.js`, `public/js/09-camera-nav.js`, `README.md`, `DEPLOYMENT.md`, `.opencode/` docs |
| Problem | After reducing to admin/operator roles, new users still had to be created via raw `POST /api/users`; there was no sub-page under Master Data. |
| Root cause | The earlier cleanup deliberately removed User Management UI, leaving only the API. |
| Fix | Added an admin-only **Users** sub-page with list, create, edit, role change, password reset, and delete; wired `MASTER_TABS`, breadcrumb/title, and tab loader; self-account shows "You" and role field is locked, backend still blocks self role change/delete. |
| Verification | `node --check` on `13-master.js` ✅; all new element IDs present in `index.html` ✅; `npm test` 46/46 pass ✅; live static check on :3207 — `data-tab="users"`, `#tab-users`, `#modal-user`, `#master-users-table-body`, and updated JS served ✅. |
| Lesson | Keep a UI for routine admin tasks even when the API is the source of truth; backend guards remain authoritative. |
| Log keyword | User Management sub-page, Master Data Users, create edit reset password delete user |
| Deploy | Static assets only → no backend restart required (served fresh on :3207). |

### Fix #2 — Two roles only: admin (Master Data) and operator (PU Rack)

| Field | Detail |
|---|---|
| Date | 2026-11-18 |
| File | `src/lib/util.js`, `src/middleware/auth.js`, `src/routes/users.js`, `src/routes/master.js`, `src/routes/wo.js`, `src/routes/sysconfig.js`, `src/routes/keeping.js`, `db.js`, `public/js/04-roles.js`, `public/js/06-rack.js`, `public/js/08-shell.js`, `public/js/09-camera-nav.js`, tests, docs |
| Problem | Five roles were accepted (`admin`, `operator`, `supervisor`, `production`, `oqc`); supervisor equaled admin, and operators could read Master Data APIs even when the menu was hidden. |
| Root cause | `VALID_USER_ROLES` listed 5 roles, `requireAdmin` included supervisor, master-data GETs used only `authenticateToken`, and frontend role lists duplicated the trial rules. |
| Fix | Restricted roles to `admin`/`operator`; removed supervisor from `requireAdmin`; added `requireAdmin` to all master-data GETs; added rack-scoped `/api/rack/products` + `/api/rack/wo-orders` so PU Rack still works for operators; updated UI gating/messages; normalized legacy roles to `operator` on boot and set flow `roles_csv='admin,operator'`. |
| Verification | `npm test` 46/46 pass ✅ (new tests: invalid roles 400, operator master reads 403, rack reads 200); live smoke :3207 — admin 200 / operator 403 on `/api/products`, `/api/wo-orders`, `/api/warehouse-flows`, `/api/sys-config`, `/api/users`; both 200 on `/api/rack/*`; `flowRoles=admin,operator`, `userRoles=admin,operator` ✅. |
| Lesson | Hiding a menu is not authorization; gate the API and give operators a scoped reference endpoint instead of weakening master-data guards. |
| Log keyword | two roles, operator master data 403, supervisor removed, rack-scoped reference API, legacy role normalized |
| Deploy | Backend + static assets changed → `app-stock-server` restarted on 2026-11-18 (listener PID 67644). Existing DB backup: `backups/manual-before-cleanup-20261118.db`. |

### Fix #1 — 3D rack ignored the 7th rack: hardcoded layer count and 6-rack fallbacks

| Field | Detail |
|---|---|
| Date | 2026-11-18 |
| File | `public/js/06-rack.js`, `public/js/07-rack3d.js`, `src/routes/keeping.js` |
| Problem | The embedded 3D rack view rendered 6 layers even though the app is configured for 7 racks; `rack3dReset()` and several `rackCount` fallbacks also used 6 as the default. The standalone `rak-3d.html` page and its SSE draft API were dead weight. |
| Root cause | `const L = 6; // Fixed 6 racks` in `rack3dBuildRack()` and `rackState.rackCount || 6` fallbacks predated the change to 7 racks. |
| Fix | Read layer count from `rackState.rackCount \|\| 7` in 3D build and sync; replaced all 5 `\|\| 6` fallbacks in `06-rack.js`; removed the hidden 3D sub-tab/panel and dead `rak-3d*.html`, `/api/rack3d/state`, `/api/rack3d/events`, and SSE broadcast plumbing; kept 3D embedded in the dashboard. |
| Verification | `node --check` on changed JS ✅; `npm test` 45/45 pass ✅; live smoke on :3207 — login 200, `/api/keeping/state` 200 with `rackCount=7`, `/api/sys-config` + `/api/warehouse-flows` + `/api/wo-orders` 200, removed endpoints/pages 404 ✅. |
| Lesson | Keep rack-count defaults consistent across API, 2D, and 3D; a hardcoded constant in one view silently hides later racks. |
| Log keyword | 3D rack 7th rack missing, hardcoded L=6, rackCount fallback 6, rak-3d SSE dead code |
| Deploy | Static assets + backend routes changed → restart `app-stock-server` (done on 2026-11-18; listener PID 63256). |
