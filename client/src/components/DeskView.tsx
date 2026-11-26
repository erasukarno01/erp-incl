import React from 'react';

interface DeskViewProps {
  setActiveTab: (tab: string) => void;
  productsCount: number;
  warehousesCount: number;
  lowStockCount: number;
}

export const DeskView: React.FC<DeskViewProps> = ({
  setActiveTab,
  productsCount,
  warehousesCount,
  lowStockCount,
}) => {
  const modules = [
    {
      id: 'products',
      title: 'Stok & Katalog Material',
      category: 'Inventory & Supply',
      icon: '📦',
      color: 'bg-blue-500',
      badge: `${productsCount} Item SKU`,
      description: 'Kelola stok bahan baku, barang setengah jadi (WIP), dan barang jadi manufaktur.',
      active: true,
    },
    {
      id: 'master',
      title: 'Data Master & Gudang',
      category: 'System Foundation',
      icon: '🏢',
      color: 'bg-indigo-500',
      badge: `${warehousesCount} Gudang`,
      description: 'Konfigurasi gudang, lokasi produksi, custom tipe material, kategori & satuan UOM.',
      active: true,
    },
    {
      id: 'movements',
      title: 'Riwayat Mutasi Stok',
      category: 'Material Tracking',
      icon: '🔄',
      color: 'bg-emerald-500',
      badge: 'Batch & WO Tracking',
      description: 'Pencatatan barang masuk supplier, pengeluaran bahan produksi, output WO & scrap.',
      active: true,
    },
    {
      id: 'adjustments',
      title: 'Stock Opname',
      category: 'Inventory Control',
      icon: '📋',
      color: 'bg-amber-500',
      badge: `${lowStockCount} Kritis`,
      description: 'Penyesuaian stok opname aktual, audit log selisih fisik & rekonsiliasi material.',
      active: true,
    },
    {
      id: 'procurement',
      title: 'Procurement & Vendor',
      category: 'Purchasing',
      icon: '🛒',
      color: 'bg-slate-400',
      badge: 'Fase 2',
      description: 'Purchase Request, Purchase Order (PO), Vendor management & Penerimaan barang.',
      active: false,
    },
    {
      id: 'sales',
      title: 'Sales & Customer CRM',
      category: 'Commercial',
      icon: '💼',
      color: 'bg-slate-400',
      badge: 'Fase 3',
      description: 'Quotation, Sales Order (SO), Penagihan pelanggan & Pengiriman barang.',
      active: false,
    },
    {
      id: 'manufacturing',
      title: 'Manufacturing & BOM',
      category: 'Production',
      icon: '🏭',
      color: 'bg-slate-400',
      badge: 'Fase 4',
      description: 'Bill of Materials (BOM), Work Order (WO), Routing mesin & Pelaporan hasil produksi.',
      active: false,
    },
    {
      id: 'hrm',
      title: 'HRM & Payroll',
      category: 'Human Resources',
      icon: '👥',
      color: 'bg-slate-400',
      badge: 'Fase 5',
      description: 'Data karyawan, presensi shift pabrik, komponen gaji & payroll otomatis.',
      active: false,
    },
    {
      id: 'accounting',
      title: 'Finance & Accounting',
      category: 'Financial Control',
      icon: '📊',
      color: 'bg-slate-400',
      badge: 'Fase 6',
      description: 'Chart of Accounts (CoA), Jurnal otomatis, Neraca, Laba Rugi & Laporan Keuangan.',
      active: false,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Banner / Hero */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 rounded-2xl p-8 text-white shadow-lg border border-slate-800 flex justify-between items-center">
        <div>
          <span className="text-xs font-semibold px-3 py-1 bg-blue-600/30 text-blue-300 rounded-full border border-blue-500/30">
            ERP Application Launchpad
          </span>
          <h2 className="text-2xl font-extrabold mt-3 tracking-tight">Selamat Datang di Modular ERP System</h2>
          <p className="text-sm text-slate-300 mt-1 max-w-xl">
            Pilih modul aplikasi manufaktur di bawah ini untuk memulai pengelolaan operasional pabrik, material, dan data produksi Anda.
          </p>
        </div>
        <div className="hidden lg:flex gap-6 text-center">
          <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/60">
            <p className="text-xs text-slate-400">Total Material</p>
            <p className="text-2xl font-bold text-white mt-0.5">{productsCount}</p>
          </div>
          <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/60">
            <p className="text-xs text-slate-400">Gudang Aktif</p>
            <p className="text-2xl font-bold text-blue-400 mt-0.5">{warehousesCount}</p>
          </div>
        </div>
      </div>

      {/* Module Grid */}
      <div>
        <h3 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
          <span>🖥️</span> Grid Modul Sistem ERP
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {modules.map((m) => (
            <div
              key={m.id}
              onClick={() => m.active && setActiveTab(m.id)}
              className={`p-6 rounded-2xl border transition-all duration-200 flex flex-col justify-between ${
                m.active
                  ? 'bg-white border-slate-200 shadow-sm hover:shadow-md hover:border-blue-300 cursor-pointer group'
                  : 'bg-slate-50/70 border-slate-200/60 cursor-not-allowed opacity-75'
              }`}
            >
              <div>
                <div className="flex justify-between items-start mb-4">
                  <div className={`w-12 h-12 rounded-xl ${m.color} flex items-center justify-center text-2xl shadow-md text-white group-hover:scale-105 transition-transform`}>
                    {m.icon}
                  </div>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${m.active ? 'bg-slate-100 text-slate-700' : 'bg-slate-200 text-slate-500'}`}>
                    {m.badge}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{m.category}</p>
                <h4 className="text-base font-bold text-slate-900 mt-1 group-hover:text-blue-600 transition-colors">
                  {m.title}
                </h4>
                <p className="text-xs text-slate-500 mt-2 leading-relaxed">{m.description}</p>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                <span className={`text-xs font-semibold ${m.active ? 'text-blue-600 group-hover:translate-x-1 transition-transform flex items-center gap-1' : 'text-slate-400'}`}>
                  {m.active ? 'Buka Modul ➔' : 'Belum Aktif'}
                </span>
                <span className="text-[10px] text-slate-400 font-mono">ID: {m.id}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
