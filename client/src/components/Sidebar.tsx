import React from 'react';
import type { User } from '../types';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  collapsed: boolean;
  setCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  currentUser: User | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  collapsed,
  setCollapsed,
  currentUser,
  onOpenAuth,
  onLogout,
}) => {
  const menuItems = [
    { id: 'desk', label: 'App Launchpad (Desk)', icon: '🖥️' },
    { id: 'products', label: 'Stok & Katalog Produk', icon: '📦' },
    { id: 'master', label: 'Data Master & Gudang', icon: '🏢' },
    { id: 'movements', label: 'Riwayat Mutasi Stok', icon: '🔄' },
    { id: 'adjustments', label: 'Stock Opname / Adjustment', icon: '📋' },
    { id: 'procurement', label: 'Procurement (Fase 2)', icon: '🛒', disabled: true },
    { id: 'sales', label: 'Sales & CRM (Fase 3)', icon: '💼', disabled: true },
    { id: 'manufacturing', label: 'Manufacturing (Fase 4)', icon: '🏭', disabled: true },
    { id: 'hrm', label: 'HRM & Payroll (Fase 5)', icon: '👥', disabled: true },
    { id: 'accounting', label: 'Accounting & Finance (Fase 6)', icon: '📊', disabled: true },
  ];

  return (
    <aside
      className={`h-full shrink-0 bg-slate-900 text-white flex flex-col justify-between transition-all duration-300 z-30 shadow-xl border-r border-slate-800 ${
        collapsed ? 'w-20 p-3' : 'w-64 p-4'
      }`}
    >
      <div>
        {/* Header / Brand Clickable Trigger */}
        <div
          onClick={() => setCollapsed(!collapsed)}
          className="flex items-center gap-3 overflow-hidden cursor-pointer px-2 py-3 border-b border-slate-800 mb-6 hover:bg-slate-800/50 rounded-xl transition-colors select-none"
          title={collapsed ? 'Klik untuk memperluas sidebar' : 'Klik untuk menciutkan sidebar'}
        >
          <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center font-bold text-lg text-white shrink-0 shadow-md">
            E
          </div>
          {!collapsed && (
            <div className="truncate">
              <h1 className="font-bold text-base leading-tight tracking-wide">Modular ERP</h1>
              <p className="text-[11px] text-slate-400">Manufacturing Suite</p>
            </div>
          )}
        </div>

        {/* Navigation Menu */}
        <nav className="space-y-1">
          {menuItems.map((item) => (
            <button
              key={item.id}
              disabled={item.disabled}
              onClick={() => !item.disabled && setActiveTab(item.id)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                activeTab === item.id
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-950/50'
                  : item.disabled
                  ? 'text-slate-600 cursor-not-allowed opacity-60'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span className="text-lg shrink-0">{item.icon}</span>
              {!collapsed && <span className="truncate text-left">{item.label}</span>}
            </button>
          ))}
        </nav>
      </div>

      {/* User Info / Profile */}
      <div className="border-t border-slate-800 pt-4 px-2">
        <div className="flex items-center justify-between gap-2 overflow-hidden">
          <div
            onClick={onOpenAuth}
            className="flex items-center gap-3 overflow-hidden cursor-pointer hover:opacity-80 transition"
            title="Klik untuk melihat profil atau ganti akun"
          >
            <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-blue-400 shrink-0">
              {currentUser ? currentUser.name.slice(0, 2).toUpperCase() : 'AD'}
            </div>
            {!collapsed && (
              <div className="truncate text-left">
                <p className="text-xs font-semibold text-slate-200 truncate">
                  {currentUser ? currentUser.name : 'System Admin'}
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  {currentUser ? `${currentUser.role} • ${currentUser.email}` : 'admin@erp.local'}
                </p>
              </div>
            )}
          </div>
          {!collapsed && currentUser && (
            <button
              onClick={onLogout}
              className="text-[11px] text-slate-400 hover:text-red-400 p-1"
              title="Keluar / Logout"
            >
              🚪
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
