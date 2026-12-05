"""Seed Wiki: space "SOP & Instruksi Kerja" + halaman-halaman SOP INCL.

Idempoten: kalau space sudah ada, tidak dibuat ulang.

Isi sengaja berupa KERANGKA + TEMPLATE yang siap diisi tim (tidak mengarang
fakta proses INCL - semua yang spesifik diisi tanda `[isi ...]`).

  cd /home/frappe/frappe-bench/sites
  ../env/bin/python ../apps/incl_custom/scripts/seed_wiki_sop.py
"""

import os

import frappe

SPACE_NAME = "SOP & Instruksi Kerja"
SPACE_ROUTE = "sop"

PAGES = [
	{
		"title": "Daftar SOP",
		"route": "daftar-sop",
		"content": """## Daftar SOP & Instruksi Kerja

Selamat datang di pusat SOP INCL. Halaman ini adalah **indeks** - daftar resmi
semua SOP yang berlaku beserta statusnya. Setiap SOP punya satu pemilik
(penanggung jawab isi) dan satu reviewer.

> **Aturan main:** SOP yang tidak terdaftar di halaman ini **belum berlaku**.
> Perubahan isi SOP harus lewat alur persetujuan (lihat halaman *Alur Persetujuan & Revisi*).

### Struktur isi

| Bagian | Isi |
|---|---|
| 1. Alur Persetujuan & Revisi | siapa menulis, siapa menyetujui, kapan ditinjau ulang |
| 2. Panduan Pengisian SOP | cara membuat & menata SOP baru, aturan penamaan |
| 3. Template SOP Workstation | templat baku untuk SOP di titik kerja |
| 4. Ceklis Awal Shift | templat ceklis sebelum mulai shift |

### Daftar SOP (isi dengan status)

| Kode | Judul | Workstation/Line | Revisi | Berlaku sejak | Pemilik | Status |
|---|---|---|---|---|---|---|
| SOP-001 | [judul SOP] | [workstation] | 00 | [tanggal] | [nama] | Draft |
| SOP-002 | [judul SOP] | [workstation] | 00 | [tanggal] | [nama] | Draft |

> Nomor SOP diisi berurutan (`SOP-001`, `SOP-002`, ...). Gunakan awalan `SOP-`
> supaya mudah dicari dan tidak bentrok dengan dokumen lain.

### Cara memakai dokumen ini

1. **Cari** lewat kolom pencarian (Ctrl+K) - cari judul, kode SOP, atau nama workstation.
2. **Baca** versi yang berlaku; jangan rely pada salinan/print lama.
3. **Ajukan perubahan** lewat *Change Requests* bila menemukan bagian yang tidak sesuai
   dengan lapangan - jangan menyunting langsung, supaya ada jejak siapa mengubah apa.
4. **Cetak** versi PDF bila operationális memang butuh cetakan (tombol unduh PDF di
   pojok halaman, bisa dimatikan per space).
""",
	},
	{
		"title": "Alur Persetujuan & Revisi",
		"route": "alur-persetujuan-dan-revisi",
		"content": """## Alur Persetujuan & Revisi SOP

### Peran

| Peran | Tugas | Batas |
|---|---|---|
| **Pemilik SOP** (penulis) | mengisi & memperbarui isi, menjawab *change request* | tidak boleh mempublikasi sendiri |
| **Reviewer** (QA / Process Owner) | memverifikasi isi, memberi persetujuan | memberi persetujuan atas perubahan |
| **Pengguna** (operator, supervisor) | memakai SOP, mengajukan *change request* | tidak boleh menyunting isi |

### Alur perubahan

1. **Usulan** - pemilik SOP menyunting isi, atau pengguna mengajukan *change request*
   dari halaman detail SOP.
2. **Review** - reviewer memeriksa isi: apakah langkahnya masih mungkin di lapangan,
   apakah alat/bahan/tools yang disebut ada, apakah poin QA terukur.
3. **Publikasi** - setelah disetujui, versi baru tayang dan versi lama tersimpan di
   riwayat revisi (siapa, kapan, apa yang berubah).
4. **Pelatihan** - perubahan yang mengubah langkah kerja wajib Diorientasikan ke
   operator terkait sebelum versi baru dianggap berlaku.

### Kapan ditinjau ulang

| Pemicu | Tindakan |
|---|---|
| Rutin | tinjauan minimal **setiap 12 bulan** (tandai di tabel Daftar SOP) |
| Perubahan proses / alat / layout | tinjau **secepatnya** (maks 30 hari) |
| Insiden, near-miss, atau QA gagal | tinjau **secepatnya** setelah kejadian |
| Perubahan regulasi / standar | tinjau oleh reviewer + pemilik |

### Aturan evidence

- Setiap revisi diisi **alasan perubahan** singkat (baris "Catatan Revisi" di bawah
  isi SOP).
- Koreksi typo ringan boleh tanpa persetujuan formal, **tetapi** tetap dicatat di
  riwayat revisi.
- SOP yang sudah diarsipkan (tidak berlaku lagi) **tidak dihapus** dari wiki -
  dipindahkan ke status *Arsip* di tabel Daftar SOP supaya jejak historis aman.
""",
	},
	{
		"title": "Panduan Pengisian SOP",
		"route": "panduan-mengisi-sop",
		"content": """## Panduan Pengisian SOP

### Penamaan

| Jenis | Pola | Contoh |
|---|---|---|
| Halaman SOP | `SOP-<3 digit> - <judul>` | `SOP-001 - Persiapan Mesin Assembler` |
| Halaman pendukung | `Panduan - <topik>` | `Panduan - Penanganan NSPK` |
| Formulir | `Form - <nama>` | `Form - Ceklis Awal Shift` |

Nomor SOPGiveaways berurutan dan **tidak dipakai ulang** walau SOP diarsipkan.

### Anatomy halaman SOP

1. **Judul** - pakai format di atas.
2. **Blok identitas** - isi semua kolom di bawah (isi apa adanya, jangan dikosongkan).
3. **Isi SOP** - pakai *Template SOP Workstation* sebagai kerangka.
4. **Foto** - lampirkan foto workstation/alat yang relevan. Letakkan foto **di dekat
   langkah** yang memakainya, bukan dikumpulkan di akhir.
5. **Status** - `Draft` -> `Aktif` setelah disetujui.

### Tips menulis yang bisa dipakai lapangan

- **Perintah kerja**写成 imperative dan berurutan: "Buka katup udara", bukan
  "Katup udara dibuka".
- **Angka harus terukur**: "Putaran 1200 rpm", bukan "putaran sesuai standar".
- **Sebut alat/bahan dengan nama yang dipakai di floor** (nama Eternal, kode item).
- **Satu langkah = satu tindakan**. Kalau butuh dua tindakan, pisahkan.
- **Sertakan kondisi abnormal**: apa yang dilakukan kalau step gagal / mesin alarm.
- Hindari kata seperti "sesuai standar", "seperti biasa", "otomatis" - tidak bisa
  dijalankan orang baru.

### Foto

- Ambil foto sendiri (bukan screenshot) supaya jelas kondisi sebenarnya.
- Beri nama file yang deskriptif: `SOP-001-mesin-sebelum-start.jpg`.
- Kompres foto (di bawah ~500 kB per foto) supaya halaman tetap ringan di tablet lantai.
""",
	},
	{
		"title": "Template SOP Workstation",
		"route": "template-sop-workstation",
		"content": """## [Kode SOP] - [Judul Singkat Workstation / Proses]

> **Cara pakai:** salin halaman ini (New > Page) untuk membuat SOP baru, ganti
> semua bagian `[isi ...]`, lalu ajukan persetujuan.

### 1. Identitas SOP

| Kolom | Isi |
|---|---|
| Kode SOP | SOP-000 |
| Workstation / Line | [nama workstation] |
| Proses yang dicakup | [uraian singkat] |
| Item / Produk | [kode item + nama] |
| Revisi | 00 |
| Berlaku sejak | [tanggal] |
| Pemilik SOP | [nama, jabatan] |
| Reviewer | [nama, jabatan] |
| Tanggal tinjau berikutnya | [tanggal] |

### 2. Tujuan

[1-2 kalimat: hasil akhir yang harus tercapai setelah SOP ini dijalankan.]

### 3. Ruang lingkup

- **Termasuk:** [apa saja yang dicakup]
- **Tidak termasuk:** [apa yang di luar lingkup, dan SOP mana yang mengaturnya]

### 4. Referensi

- [SOP / form / standar lain yang terkait]

### 5. Alat, bahan, dan mesin

| Nama | Kode/Spesifikasi | Keterangan |
|---|---|---|
| [alat] | [kode] | [jumlah/kondisi] |
| [bahan] | [kode item] | [jumlah per batch] |

### 6. Persiapan / alat-alat keselamatan

- [APK yang wajib dipakai]
- [syaratAPH ambience: area, penerangan, mesin dalam keadaan aman]

### 7. Langkah kerja

| # | Langkah | Kriteria/terraform Penuhi | Catatan |
|---|---|---|---|
| 1 | [Perintah kerja] | [cara memastikan selesai] | [referensi foto] |
| 2 | [Perintah kerja] | [cara memastikan selesai] | |
| 3 | [Perintah kerja] | [cara memastikan selesai] | |

### 8. Titik kontrol kualitas

| # | Yang diperiksa | Kriteria terima | [_] |
|---|---|---|---|
| 1 | [item/parameter] | [nilai] | [ ] |
| 2 | [item/parameter] | [nilai] | [ ] |

### 9. Penanganan kondisi abnormal

| Kondisi | Tindakan langsung | Eskalasi ke |
|---|---|---|
| [alarm / reject /NSPK] | [tindakan] | [nama] |

### 10. Rekam & retensi

- Yang direkam: [mis. Job Card, checklist tanda tangan]
- Disimpan selama: [retensi]
- Penyimpanan: [lokasi]

### 11. Tanda tangan

| Peran | Nama | Tanggal |
|---|---|---|
| Disusun | | |
| Disetujui | | |

### Catatan Revisi

| Rev | Tanggal | Perubahan | Oleh |
|---|---|---|---|
| 00 | [tanggal] | Versi awal | [nama] |
""",
	},
	{
		"title": "Ceklis Awal Shift",
		"route": "ceklis-awal-shift",
		"content": """## Ceklis Awal Shift - [Workstation]

> Gunakan halaman ini sebagai cetakan / checklist fisik di titik kerja. Salin ke
> Form (atau ke Word/Excel) bila perlu cetak per shift.

**Tanggal:** [tanggal] **Shift:** [pagi/siang/malam] **Operator:** [nama]
**Mesin:** [kode] **Line:** [nama]

### A. Kondisi mesin (sebelum start)

- [ ] Infrared aman - tidak ada benda/orang di area moving
- [ ] Pneumatik/vakum normal (tidak ada MASTER bocor)
- [ ] Doesn't punya alarm aktif dari shift sebelumnya
- [ ] APD/alat keselamatan lengkap & sesuai

### B. Bahan & dokumen

- [ ] Material tersedia sesuai Batch/Job Card
- [ ] Resep/fixture sesuai dengan Work Order
- [ ] Label & dokumen (..JO) sesuai dengan WO yang dikerjakan

### C. Target & parameter (isi sebelum jalan)

| Parameter | Setelan standar | Setelan aktual |_OK |
|---|---|---|---|
| Putaran | [rpm] | [rpm] | [ ] |
| Suhu | [C] | [C] | [ ] |
| Waktu siklus | [detik] | [detik] | [ ] |
| Tekanan | [bar] | [bar] | [ ] |

### D. Serah terima shift

- [ ] Catatan shift sebelumnya sudah diterima
- [ ]yon Anomali / IPC yang belum tuntas: [catatan]
- [ ] Jumlah output shift sebelumnya: [jumlah] pcs

### E. Konfirmasi

| Peran | Nama | Tanda tangan | Jam |
|---|---|---|---|
| Operator shift | | | |
| Supervisor | | | |
""",
	},
]


def ensure_space():
	space = frappe.db.get_value("Wiki Space", {"route": SPACE_ROUTE}, "name")
	if space:
		print(f"space sudah ada: {space} ({SPACE_NAME})")
		return frappe.get_doc("Wiki Space", space)

	space = frappe.get_doc(
		{
			"doctype": "Wiki Space",
			"space_name": SPACE_NAME,
			"route": SPACE_ROUTE,
			"space_icon": "book-open",
			"space_color": "blue",
			"is_published": 1,
			"show_in_switcher": 1,
			"allow_contributions": 0,
			"allow_pdf_download": 1,
			"enable_tabs": 0,
		}
	)
	space.insert(ignore_permissions=True)
	print(f"space dibuat: {space.name} (route /{SPACE_ROUTE})")
	return space


def ensure_group(space):
	"""Group root untuk space (v3: navigasi dari tree 'Wiki Document')."""
	if space.root_group:
		group = frappe.get_doc("Wiki Document", space.root_group)
		if not group.get("wiki_space"):
			group.wiki_space = space.name
			group.save(ignore_permissions=True)
			print(f"  group root: {group.name} ({group.route}) - wiki_space dilengkapi")
		else:
			print(f"group root: {group.name} ({group.route})")
		return group

	group = frappe.get_doc(
		{
			"doctype": "Wiki Document",
			"title": SPACE_NAME,
			"route": SPACE_ROUTE,
			"is_group": 1,
			"is_published": 1,
			"wiki_space": space.name,
			"sort_order": 0,
		}
	)
	group.insert(ignore_permissions=True)
	space.root_group = group.name
	space.save(ignore_permissions=True)
	print(f"group root dibuat: {group.name}")
	return group


def ensure_page(space, group, title, route, content, sort_order):
	"""Halaman (v3: Wiki Document) dengan route <space_route>/<slug>."""
	full_route = f"{SPACE_ROUTE}/{route}"
	existing = frappe.db.get_value(
		"Wiki Document", {"route": full_route, "wiki_space": space.name}, "name"
	)
	if existing:
		print(f"  halaman sudah ada: {full_route}")
		return frappe.get_doc("Wiki Document", existing), False

	page = frappe.get_doc(
		{
			"doctype": "Wiki Document",
			"title": title,
			"route": full_route,
			"slug": route,
			"is_group": 0,
			"is_published": 1,
			"wiki_space": space.name,
			"parent_wiki_document": group.name,
			"content": content,
			"sort_order": sort_order,
		}
	)
	page.insert(ignore_permissions=True)
	print(f"  halaman dibuat: {full_route} -> {page.name}")
	return page, True


def main():
	sites_path = "/home/frappe/frappe-bench/sites"
	frappe.init(site="frontend", sites_path=sites_path)
	os.chdir(sites_path)
	frappe.connect()
	frappe.set_user("Administrator")

	space = ensure_space()
	group = ensure_group(space)

	for index, spec in enumerate(PAGES, start=1):
		ensure_page(space, group, spec["title"], spec["route"], spec["content"], index)

	frappe.db.commit()

	print()
	print("=== hasil ===")
	space = frappe.get_doc("Wiki Space", space.name)
	for row in frappe.get_all(
		"Wiki Document",
		filters={"wiki_space": space.name},
		fields=["name", "title", "route", "is_group", "is_published", "parent_wiki_document"],
		order_by="sort_order asc",
		limit_page_length=0,
	):
		kind = "GROUP" if row.get("is_group") else "halaman"
		url = (
			f"/wiki-app/spaces/{space.name}/page/{row.get('name')}"
			if not row.get("is_group")
			else f"/wiki-app/spaces/{space.name}"
		)
		print(f"  {kind:8} {url:56} {row.get('title')}")
	print()
	print("Catatan: URL halaman wiki v3 = /wiki-app/spaces/<id space>/page/<id dokumen>")
	print("Route dokumen (mis. 'sop/daftar-sop') tetap dipakai sebagai alamat internal/pretty URL.")

if __name__ == "__main__":
	main()
