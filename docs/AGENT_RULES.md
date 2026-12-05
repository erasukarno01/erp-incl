# AGENT_RULES.md — aturan wajib untuk SEMUA agent di project ini

Berlaku untuk **setiap agent/AI/manusia** yang mengerjakan repo ini, apa pun
tool-nya (Claude Code, OpenCode, Antigravity, Cursor, script otomatis, atau
sesi chat lain). Tidak ada pengecualian karena "perubahan kecil" atau
"cuma coba-coba".

Dokumen ini adalah **aturan kanonik**. `AGENTS.md`, `CLAUDE.md`, dan
`docs/RULES.md` menunjuk ke sini. Bila aturan di dokumen lain bertentangan,
**dokumen ini yang menang**.

---

## 1. Dua sumpah

Setiap aktivitas — membaca, menulis, mengubah data, deploy, migrate, membuat
script, mendesain UI, sampai menulis dokumentasi — wajib memenuhi dua syarat:

1. **Tahan update:** perubahan tetap benar setelah `bench update`, `bench
   migrate`, rebuild image, atau container dibuat ulang. Bila tidak, perubahan
   itu **belum selesai** dan tidak boleh dinyatakan beres.
2. **Patuh dokumentasi:** setiap API, field, perintah, hook, atau pola yang
   dipakai harus sesuai dengan dokumentasi resmi Frappe/ERPNext **yang relevan
   dengan versi yang terpasang**, bukan tebakan, bukan ingatan sesi lama, dan
   bukan contoh dari proyek lain.

> **Bila salah satu syarat tidak terpenuhi, agent wajib berhenti dan memperbaiki
> pendekatannya sebelum melanjutkan.** "Sudah jalan di UI" bukan bukti.

---

## 2. Rujukan dokumentasi resmi (sumber kebenaran)

| Topik | Rujukan |
|---|---|
| Frappe Framework | <https://docs.frappe.io/framework> |
| ERPNext | <https://docs.frappe.io/erpnext> |
| Source & rilis | <https://github.com/frappe/frappe>, <https://github.com/frappe/erpnext> |
| Diskusi resmi | <https://discuss.frappe.io> |

Aturan pemakaian:

1. **Cek dulu dokumentasinya** sebelum memakai API/perintah/hook yang tidak
   hafal. Gunakan `webfetch` ke URL resmi di atas, bukan blog atau forum
   sebagai rujukan utama.
2. **Cek versi yang terpasang** — jangan mengasumsikan docs terbaru sama dengan
   instalasi:
   ```bash
   docker exec frappe_docker-backend-1 bash -lc \
     "cd /home/frappe/frappe-bench && bench --version && \
      bench --site frontend version"
   ```
3. **Bedakan versi:** docs v16 tidak otomatis berlaku untuk v15/v14, dan
   sebaliknya. Bila rujukan dan runtime berbeda, pakai **bukti dari container**
   dan catat sebagai `PENDING verifikasi` di changelog.
4. **Catat rujukan** di entri changelog: URL doc + nomor versi yang dipakai.
5. **Dilarang** mengarang argumen/kwargs, `frappe.get_doc` field, endpoint API,
   atau hook yang tidak ada di docs maupun di source yang terpasang.

---

## 3. Aturan keras tahan update

### 3.1 Lapisan penempatan (urutan prioritas)

1. **`incl_custom/`** di app — logika bisnis, hooks, patch idempoten.
2. **`ops/frappe-patches/`** + `C:\erp\frappe_docker\incl_custom_patch\` —
   salinan host yang dipakai `monitor.ps1` untuk memulihkan.
3. **Volume `sites/private/incl_custom_assets/`** — cadangan aset UI.
4. **Database lewat Frappe API** — setting yang memang milik DB.

**Dilarang** menjadikan file vendor (`apps/frappe`, `apps/erpnext`, `apps/hrms`,
`apps/insights`, `apps/solvronix_desk`) sebagai satu-satunya tempat perubahan.
File itu disposable: harus ada patch idempoten yang memasangnya kembali lewat
`after_migrate` / scheduler / `monitor.ps1`.

### 3.2 Sifat wajib setiap patch

- **Idempoten:** dijalankan 2× hasilnya identik. Uji dengan jalankan dua kali.
- **Version-agnostic:** jangan hardcode nomor versi dependency. Turunkan dari
  `[project].dependencies` di `pyproject.toml` (pola `derived_requirements()`).
- **Regex + fallback + WARNING:** patch vendor memakai regex, bukan blok teks
  tetap. Bila pola tidak ditemukan, **catat WARNING**, jangan diam.
- **Marker + status:** setiap patch punya marker yang dicek
  `post-update-verify.ps1`, dan menulis ke `guard_status.json`.
- **Arah salin yang benar:** `public/` = sumber, volume = cadangan. Aset baru
  wajib masuk `ASSET_REGISTRY` **dan** `ops/frappe-patches/`, lalu `?v=` dihitung
  otomatis dari hash isi. Lihat `docs/PATCH_ARCHITECTURE.md` §4b.
- **Owner berkas:** setelah `docker cp`, wajib `chown frappe:root`. File
  `root:root` memicu `Permission denied` saat patch jalan sebagai `frappe`.

### 3.3 Dilarang keras

1. Perintah destruktif tanpa izin eksplisit **di pesan yang sama**:
   `migrate:fresh`, `migrate:reset`, `migrate:refresh`, `db:wipe`, `db:drop`,
   `DROP DATABASE`, `DROP TABLE`, `TRUNCATE`, `rm -rf` folder data/backup,
   `git reset --hard`, `git clean -fd`, force-push.
2. Mengubah skema/DB tanpa backup segar + offsite terlebih dahulu.
3. Menaruh kode hanya di container tanpa mirror di `ops/`.
4. Menulis `CHANGELOG_FIXES.md` sebelum terverifikasi.
5. Commit `.env`, password, token, cookie, atau secret.
6. Mengira "langsung jalan" = tahan update. Itu berbeda.

---

## 4. Prosedur wajib 7 langkah

Agent **tidak boleh melompat** langkah mana pun:

1. **Bukti** — kumpulkan gejala nyata (`curl`, `docker logs`, query DB,
   Playwright). Baca `CHANGELOG_FIXES.md` lewat `grep` gejala, jangan dibaca
   utuh.
2. **Dokumentasi** — buka docs resmi + cek versi terpasang. Simpan URL-nya.
3. **Layer** — tentukan di mana perubahan harus "tinggal" agar tahan update.
4. **Implementasi** — patch idempoten, version-agnostic, punya marker.
5. **uji update** — simulasikan patch hilang / file ditimpa / aset basi, lalu
   buktikan mekanisme pemulihannya jalan. Uji negative test, bukan hanya happy
   path.
6. **Verifikasi wajib:**
   ```powershell
   powershell -File C:\erp\frappe_docker\preflight-check.ps1
   powershell -File C:\erp\frappe_docker\post-update-verify.ps1
   ```
   Keduanya harus `PASS` / `RESULT=PASS`, HTTPS 200.
7. **Catat & salin** — `ops/` di-commit, `CHANGELOG_FIXES.md` ditulis dengan
   **angka nyata** (sebelum/sesudah), rujukan doc + versi, dan status deploy.

---

## 5. Gate "selesai" — semua centang harus terpenuhi

- [ ] Rujukan dokumentasi resmi dicantumkan, versi terpasang dicek.
- [ ] Perubahan ada di layer tahan update, bukan hanya file vendor.
- [ ] Patch idempoten (dibuktikan dengan 2× jalan) & punya marker.
- [ ] Tidak ada versi dependency yang di-hardcode.
- [ ] Negative test / uji pemulihan dilakukan dan hasilnya dicatat.
- [ ] `preflight-check.ps1` → `PASS`.
- [ ] `post-update-verify.ps1` → `RESULT=PASS`.
- [ ] HTTPS `https://erp.chaolong-india.com/` → `200`.
- [ ] Salinan di `ops/` sudah di-commit.
- [ ] Entri `CHANGELOG_FIXES.md` berisi angka nyata + rujukan doc.

**Bila satu saja tidak tercentang, pekerjaan dinyatakan BERJALAN, bukan selesai.**

---

## 6. Pengecualian

Pengecualian hanya diperbolehkan bila:

1. Dokumentasi resmi tidak mencakup kasusnya, **atau** docs bertentangan dengan
   runtime versi terpasang.
2. Agent mencatat bukti (output perintah / potongan source) di changelog.
3. Agent meminta izin eksplisit user **di pesan itu juga** sebelum melanggar
   aturan keras.
4. Pengecualian tetap wajib punya jalur pemulihan tahan update.

Tanpa keempatnya: **tidak ada pengecualian.**

---

## 7. Pelanggaran yang sudah pernah terjadi (jangan diulang)

| Gejala | Akar | Koreksi |
|---|---|---|
| Dependency pin membengkak | Parser membaca dev-dependency | Batasi `[project].dependencies` |
| Aset UI hilang setelah update | Aset hanya di `sites/assets`, tidak di `ASSET_REGISTRY`/volume | Registry tunggal + `?v=` hash |
| CSS balik ke versi lama | Arah salin volume → app | `public/` → volume (cadangan) |
| `?v=` basi | Bump manual | Hash isi berkas otomatis |
| `Permission denied` | File `root:root` setelah `docker cp` | `chown frappe:root` |
| 46 error PDF/hari | Doc hilang sebelum job latar jalan | Cek eksistensi + skip |
| Slow query gagal total | Field `Data` 140 diisi 500 char | Clamp ke batas field |
| Error Log dipenuhi laporan checker | Checker pakai Error Log sebagai kanal | Tulis ke Job Log/realtime |
| `bench update` gagal | Edit file vendor sebagai solusi akhir | Patch idempoten + `ops/` |

Bila gejala di atas muncul lagi, **cari entri changelognya dulu** — jangan
memperbaiki dari nol.
