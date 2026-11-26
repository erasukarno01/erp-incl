import React from 'react';
import type { Product, ItemType } from '../types';

interface CatalogViewProps {
  products: Product[];
  itemTypes: ItemType[];
  search: string;
  setSearch: (s: string) => void;
  itemTypeFilter: string;
  setItemTypeFilter: (f: string) => void;
  loading: boolean;
  onRefresh: () => void;
  onEdit: (product: Product) => void;
  onDelete: (id: string) => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  products,
  itemTypes,
  search,
  setSearch,
  itemTypeFilter,
  setItemTypeFilter,
  loading,
  onRefresh,
  onEdit,
  onDelete,
}) => {
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase());
    const matchesType = itemTypeFilter === 'ALL' || p.itemTypeId === itemTypeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex flex-wrap gap-4 justify-between items-center bg-slate-50/50">
        <div className="flex gap-3 items-center">
          <input
            type="text"
            placeholder="Cari SKU atau Nama Material..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-72 px-4 py-2 border rounded-lg text-sm bg-white focus:outline-blue-500"
          />
          <select
            value={itemTypeFilter}
            onChange={(e) => setItemTypeFilter(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm bg-white text-slate-700 font-medium focus:outline-blue-500"
          >
            <option value="ALL">Semua Tipe Material</option>
            {itemTypes.map((it) => (
              <option key={it.id} value={it.id}>
                {it.name}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={onRefresh}
          className="text-sm text-blue-600 font-medium hover:underline flex items-center gap-1"
        >
          <span>↻</span> Refresh Data
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <th className="p-4">SKU</th>
              <th className="p-4">Tipe Material</th>
              <th className="p-4">Nama Material / Barang</th>
              <th className="p-4">Standard Cost</th>
              <th className="p-4">Harga Jual</th>
              <th className="p-4">Total Stok</th>
              <th className="p-4">Stok per Gudang</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {loading ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-slate-400">
                  Memuat katalog inventory manufaktur...
                </td>
              </tr>
            ) : filteredProducts.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-slate-400">
                  Belum ada data material manufaktur yang cocok.
                </td>
              </tr>
            ) : (
              filteredProducts.map((p) => {
                let statusBadge = (
                  <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-700">
                    Aman
                  </span>
                );
                if (p.stock <= p.minStock) {
                  statusBadge = (
                    <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-700">
                      Kritis (&le; {p.minStock})
                    </span>
                  );
                } else if (p.stock <= p.reorderLevel) {
                  statusBadge = (
                    <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-100 text-amber-700">
                      Reorder (&le; {p.reorderLevel})
                    </span>
                  );
                }

                return (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-4 font-mono font-medium text-slate-700">{p.sku}</td>
                    <td className="p-4">
                      <span className="px-2 py-0.5 text-xs font-semibold rounded bg-slate-100 text-slate-700">
                        {p.itemType?.name || 'Unassigned'}
                      </span>
                    </td>
                    <td className="p-4">
                      <p className="font-semibold text-slate-800">{p.name}</p>
                      {p.description && <p className="text-xs text-slate-400">{p.description}</p>}
                    </td>
                    <td className="p-4 text-slate-600">Rp {Number(p.cost).toLocaleString('id-ID')}</td>
                    <td className="p-4 font-medium text-slate-800">
                      Rp {Number(p.price).toLocaleString('id-ID')}
                    </td>
                    <td className="p-4 font-bold text-slate-800">{p.stock}</td>
                    <td className="p-4">
                      {p.warehouseStocks && p.warehouseStocks.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {p.warehouseStocks.map((ws) => (
                            <span
                              key={ws.id}
                              className="text-[11px] px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded border font-mono"
                            >
                              {ws.warehouse?.code || 'WH'}: {ws.stock}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
                    <td className="p-4">{statusBadge}</td>
                    <td className="p-4 text-right space-x-2">
                      <button
                        onClick={() => onEdit(p)}
                        className="px-3 py-1 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => onDelete(p.id)}
                        className="px-3 py-1 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded"
                      >
                        Arsipkan
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
