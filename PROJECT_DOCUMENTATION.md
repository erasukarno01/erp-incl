# Dokumentasi Proyek Modular ERP System

## 1. Ikhtisar Proyek (Project Overview)
Sistem **Modular Enterprise Resource Planning (ERP)** yang fleksibel, scalable, dan terintegrasi untuk mengelola operasional bisnis dari manajemen stok hingga keuangan.

- **Lokasi Proyek**: `C:\ERP`
- **Arsitektur**: Client-Server (Decoupled Architecture)
- **Database**: PostgreSQL dengan Prisma ORM
- **Backend**: Node.js + Express + TypeScript
- **Frontend**: React + Vite + Tailwind CSS + TypeScript

---

## 2. Kebutuhan Keahlian (Required Skills)

### **Backend Development**
- **Node.js & TypeScript**: Pemrograman modular & type-safety.
- **Express.js**: Perancangan RESTful API & middleware authentication.
- **Prisma ORM & PostgreSQL**: Relational database modeling, indexing, transaksi database, & migrasi schema.
- **Authentication & Security**: JWT (JSON Web Tokens), Role-Based Access Control (RBAC), password hashing (bcrypt).

### **Frontend Development**
- **React.js & TypeScript**: Component-driven architecture, custom hooks, state management.
- **Tailwind CSS**: Utility-first CSS styling, responsive layout design.
- **State Management & Data Fetching**: TanStack Query (React Query) / Axios untuk konsumsi API.

### **System Architecture & DevOps**
- **Software Architecture**: Modular Monolith / Microservices architecture pattern.
- **Git & Version Control**: Branching model & commit standards.
- **Database Design**: Normalisasi data, relational integrity, audit logging.

---

## 3. Modul Sistem ERP (Urutan Implementasi)

| Urutan | Nama Modul | Deskripsi Singkat |
|---|---|---|
| **1** | **Stock / Inventory Management** | Kelola stok, varian produk, pergerakan barang, stok masuk/keluar, dan penyesuaian (adjustment). |
| **2** | **Procurement & Purchasing** | Manajemen Supplier/Vendor, Purchase Order (PO), penerimaan barang (Goods Receipt), dan penagihan vendor. |
| **3** | **Sales & CRM** | Manajemen Pelanggan (Customer), Penawaran (Quotation), Sales Order (SO), dan pengiriman barang (Delivery). |
| **4** | **Manufacturing / Production** | Bill of Materials (BOM), Work Order, konsumsi bahan baku, dan tracking proses produksi. |
| **5** | **HRM & Payroll** | Data karyawan, struktur jabatan, presensi, dan kalkulasi penggajian. |
| **6** | **Accounting & Finance (Terakhir)** | General Ledger (GL), Chart of Accounts (CoA), Invoicing, Pembayaran, Buku Besar, dan Laporan Keuangan (Laba Rugi, Neraca). |

---

## 4. Route Plan Implementasi (Roadmap)

### **Fase 1: Fondasi Core & Modul Stock Management (Saat Ini)**
- Setup skema database lengkap untuk modul produk, varian, kategori, unit (UOM), dan pergerakan stok.
- Pengembangan REST API Stock Management (CRUD Produk, Stok Adjustment, History Mutasi).
- Pengembangan UI Dashboard & Tabel Stock Management (Reorder level, stok minimum, pencarian produk).

### **Fase 2: Modul Procurement & Purchasing**
- Skema database Supplier, Purchase Request, dan Purchase Order.
- Fitur penerimaan barang yang otomatis menambah jumlah stok di Modul Inventory.

### **Fase 3: Modul Sales & Customer Management**
- Skema database Customer, Quotation, dan Sales Order.
- Fitur pemrosesan pesanan yang mengurangi jumlah stok secara otomatis.

### **Fase 4: Modul Manufacturing (BOM & Work Orders)**
- Formulasi Bill of Materials (BOM) per produk jadi.
- Eksekusi Work Order (pengurangan bahan baku & penambahan produk jadi).

### **Fase 5: Modul Human Resource Management (HRM)**
- Pengelolaan data pegawai, absensi, dan penggajian bulanan.

### **Fase 6: Modul Finance & Accounting (Fase Akhir)**
- Otomatisasi Jurnal Umum dari transaksi Sales, Purchasing, dan Payroll.
- Pembuatan Laporan Keuangan (Neraca, Laba Rugi, Cash Flow).

---

## 5. Checklist Implementasi Modul Stock Management (Fase 1)

### **Backend (API & Database)**
- [ ] Buat skema Prisma untuk `Category`, `UnitOfMeasure`, `Product`, `Warehouse`, `StockMovement`, `StockAdjustment`.
- [ ] Jalankan migrasi Prisma ke PostgreSQL.
- [ ] Buat Controller & Route: Category & Unit Management API.
- [ ] Buat Controller & Route: Product Catalog API (CRUD + Filter SKU/Kategori).
- [ ] Buat Controller & Route: Stock Movement & Adjustment API (In/Out/Transfer).
- [ ] Validasi stok tidak boleh minus & audit log pergerakan stok.

### **Frontend (UI & Interaksi)**
- [ ] Buat komponen Layout Navigasi & Sidebar ERP.
- [ ] Halaman Katalog Produk (Tabel Produk, Stok Saat Ini, Status Reorder).
- [ ] Form Tambah/Edit Produk & Variasi.
- [ ] Halaman Mutasi & History Pergerakan Stok.
- [ ] Form Input Stock Adjustment (Stok Opname).
