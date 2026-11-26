import React from 'react';
import type { StockAdjustment } from '../types';

interface AdjustmentsViewProps {
  adjustments: StockAdjustment[];
}

export const AdjustmentsView: React.FC<AdjustmentsViewProps> = ({ adjustments }) => {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <th className="p-4">Tanggal Opname</th>
              <th className="p-4">Produk</th>
              <th className="p-4">Stok Lama</th>
              <th className="p-4">Stok Baru</th>
              <th className="p-4">Selisih</th>
              <th className="p-4">Petugas / Auditor</th>
              <th className="p-4">Alasan Penyesuaian</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {adjustments.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-400">
                  Belum ada riwayat stock opname.
                </td>
              </tr>
            ) : (
              adjustments.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/80">
                  <td className="p-4 text-xs text-slate-500 whitespace-nowrap">
                    {new Date(a.createdAt).toLocaleString('id-ID')}
                  </td>
                  <td className="p-4 font-medium text-slate-800">
                    {a.product?.sku} - {a.product?.name}
                  </td>
                  <td className="p-4 text-slate-600">{a.oldStock}</td>
                  <td className="p-4 font-bold text-slate-800">{a.newStock}</td>
                  <td className="p-4 font-bold">
                    <span
                      className={
                        a.difference > 0
                          ? 'text-green-600'
                          : a.difference < 0
                          ? 'text-red-600'
                          : 'text-slate-500'
                      }
                    >
                      {a.difference > 0 ? `+${a.difference}` : a.difference}
                    </span>
                  </td>
                  <td className="p-4 text-xs text-slate-700">{a.user?.name || 'Administrator'}</td>
                  <td className="p-4 text-slate-600 text-xs">{a.reason}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
