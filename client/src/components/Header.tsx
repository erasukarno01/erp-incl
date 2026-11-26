import React from 'react';
import type { User } from '../types';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenMovement: () => void;
  onOpenAdjustment: () => void;
  onOpenProduct: () => void;
  currentUser: User | null;
  onOpenAuth: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  onOpenMovement,
  onOpenAdjustment,
  onOpenProduct,
  currentUser,
  onOpenAuth,
}) => {
  const getBreadcrumbs = () => {
    switch (activeTab) {
      case 'desk':
        return [
          { label: 'Modular ERP', tab: 'desk' },
          { label: 'App Launchpad (Desk)', tab: 'desk' },
        ];
      case 'products':
        return [
          { label: 'App Launchpad', tab: 'desk' },
          { label: 'Inventory Manufaktur', tab: 'products' },
          { label: 'Katalog & Stok Material', tab: 'products' },
        ];
      case 'master':
        return [
          { label: 'App Launchpad', tab: 'desk' },
          { label: 'Data Master', tab: 'master' },
          { label: 'Multi-Gudang & Tipe Material', tab: 'master' },
        ];
      case 'movements':
        return [
          { label: 'App Launchpad', tab: 'desk' },
          { label: 'Inventory Manufaktur', tab: 'products' },
          { label: 'Riwayat Mutasi Stok', tab: 'movements' },
        ];
      case 'adjustments':
        return [
          { label: 'App Launchpad', tab: 'desk' },
          { label: 'Inventory Manufaktur', tab: 'products' },
          { label: 'Stock Opname', tab: 'adjustments' },
        ];
      default:
        return [{ label: 'App Launchpad', tab: 'desk' }];
    }
  };

  const breadcrumbs = getBreadcrumbs();

  return (
    <header className="sticky top-0 shrink-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-8 py-4 shadow-sm flex flex-wrap gap-4 justify-between items-center">
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">
          {activeTab === 'desk' && 'App Launchpad (Modul ERP)'}
          {activeTab === 'products' && 'Manajemen Stok & Material Manufaktur'}
          {activeTab === 'master' && 'Kelola Data Master & Multi-Gudang'}
          {activeTab === 'movements' && 'Riwayat Mutasi & Transfer Stok'}
          {activeTab === 'adjustments' && 'Riwayat Stock Opname (Penyesuaian)'}
        </h1>

        <nav className="flex items-center gap-2 text-xs font-medium text-slate-500 mt-1">
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <span className="text-slate-300">/</span>}
              <button
                onClick={() => setActiveTab(crumb.tab)}
                className={`hover:text-blue-600 transition-colors ${
                  idx === breadcrumbs.length - 1 ? 'font-semibold text-blue-600' : 'text-slate-500'
                }`}
              >
                {crumb.label}
              </button>
            </React.Fragment>
          ))}
        </nav>
      </div>

      <div className="flex flex-wrap gap-2.5 items-center">
        <button
          onClick={onOpenMovement}
          className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-medium text-xs rounded-lg shadow-sm transition flex items-center gap-1.5"
        >
          <span>🔄</span> + Mutasi Stok
        </button>
        <button
          onClick={onOpenAdjustment}
          className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-medium text-xs rounded-lg shadow-sm transition flex items-center gap-1.5"
        >
          <span>📋</span> + Stock Opname
        </button>
        <button
          onClick={onOpenProduct}
          className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs rounded-lg shadow-sm transition flex items-center gap-1.5"
        >
          <span>📦</span> + Tambah Produk
        </button>

        <div className="h-6 w-px bg-slate-200 mx-1"></div>

        <button
          onClick={onOpenAuth}
          className="px-3 py-1.5 border border-slate-200 hover:border-slate-300 bg-slate-50 hover:bg-slate-100 rounded-lg text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          <span>{currentUser ? currentUser.name : 'Masuk / Sesi'}</span>
        </button>
      </div>
    </header>
  );
};
