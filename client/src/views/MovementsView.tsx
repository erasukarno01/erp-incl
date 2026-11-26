import React from 'react';
import type { StockMovement } from '../types';

interface MovementsViewProps {
  movements: StockMovement[];
}

export const MovementsView: React.FC<MovementsViewProps> = ({ movements }) => {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <th className="p-4">Waktu</th>
              <th className="p-4">Material / Produk</th>
              <th className="p-4">Tipe Mutasi</th>
              <th className="p-4">Gudang / Rute Transfer</th>
              <th className="p-4">Jumlah (Qty)</th>
              <th className="p-4">Lot / Batch</th>
              <th className="p-4">Work Order (WO)</th>
              <th className="p-4">Oleh User</th>
              <th className="p-4">Catatan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {movements.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-slate-400">
                  Belum ada riwayat mutasi stok manufaktur.
                </td>
              </tr>
            ) : (
              movements.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/80">
                  <td className="p-4 text-xs text-slate-500 whitespace-nowrap">
                    {new Date(m.createdAt).toLocaleString('id-ID')}
                  </td>
                  <td className="p-4 font-medium text-slate-800">
                    {m.product?.sku} - {m.product?.name}
                  </td>
                  <td className="p-4">
                    <span
                      className={`px-2 py-0.5 text-xs font-bold rounded ${
                        m.type === 'IN'
                          ? 'bg-green-100 text-green-800'
                          : m.type === 'TRANSFER'
                          ? 'bg-blue-100 text-blue-800'
                          : m.type === 'ISSUE_TO_PRODUCTION'
                          ? 'bg-amber-100 text-amber-800'
                          : m.type === 'PRODUCTION_OUTPUT'
                          ? 'bg-indigo-100 text-indigo-800'
                          : m.type === 'SCRAP'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {m.type}
                    </span>
                  </td>
                  <td className="p-4 text-xs font-medium text-slate-700">
                    {m.type === 'TRANSFER' ? (
                      <span className="font-semibold text-blue-700">
                        {m.warehouse?.code || m.warehouse?.name || 'Asal'} &rarr;{' '}
                        {m.targetWarehouse?.code || m.targetWarehouse?.name || 'Tujuan'}
                      </span>
                    ) : (
                      m.warehouse?.name || 'Gudang Utama'
                    )}
                  </td>
                  <td className="p-4 font-bold">{m.quantity}</td>
                  <td className="p-4 text-xs font-mono text-slate-700">{m.batchNo || '-'}</td>
                  <td className="p-4 text-xs font-mono text-slate-700">{m.workOrderNo || '-'}</td>
                  <td className="p-4 text-xs text-slate-600">{m.user?.name || 'System Admin'}</td>
                  <td className="p-4 text-slate-600 text-xs">{m.notes || '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
