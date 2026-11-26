import React, { useState } from 'react';
import type { Product, Warehouse } from '../types';
import { fetchApi } from '../services/api';

interface StockAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  products: Product[];
  warehouses: Warehouse[];
}

export const StockAdjustmentModal: React.FC<StockAdjustmentModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  products,
  warehouses,
}) => {
  const [selectedProductId, setSelectedProductId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [newStock, setNewStock] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const selectedProduct = products.find((p) => p.id === selectedProductId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || newStock === '' || !reason) {
      setError('Harap isi semua field wajib (Produk, Stok Baru, dan Alasan)');
      return;
    }

    setError(null);
    setLoading(true);

    try {
      await fetchApi('/stock/adjustments', {
        method: 'POST',
        body: JSON.stringify({
          productId: selectedProductId,
          warehouseId: warehouseId || null,
          newStock: Number(newStock),
          reason,
        }),
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b flex justify-between items-center bg-slate-50">
          <h2 className="text-lg font-semibold text-slate-800">Stock Opname / Penyesuaian Fisik</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 font-bold">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg border border-red-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Pilih Produk *</label>
            <select
              value={selectedProductId}
              onChange={(e) => {
                setSelectedProductId(e.target.value);
                const prod = products.find((p) => p.id === e.target.value);
                if (prod) setNewStock(String(prod.stock));
              }}
              required
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500 bg-white"
            >
              <option value="">-- Pilih Produk --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} - {p.name} (Stok Saat Ini: {p.stock})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Gudang Spesifik (Opsional)</label>
            <select
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500 bg-white"
            >
              <option value="">-- Semua Gudang / Agregat Global --</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.code} - {w.name}
                </option>
              ))}
            </select>
          </div>

          {selectedProduct && (
            <div className="bg-slate-50 p-3 rounded-lg border flex justify-between text-sm">
              <span className="text-slate-600">Stok Saat Ini (Sistem):</span>
              <span className="font-semibold text-slate-800">{selectedProduct.stock}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Hasil Hitung Fisik Baru (Stok Opname) *
            </label>
            <input
              type="number"
              min="0"
              required
              value={newStock}
              onChange={(e) => setNewStock(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500 font-bold"
              placeholder="0"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Alasan Penyesuaian / Audit Trail *
            </label>
            <textarea
              rows={2}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500"
              placeholder="Contoh: Stok opname berkala akhir bulan, barang rusak di gudang..."
            />
          </div>

          <div className="pt-4 border-t flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border rounded-lg text-sm text-slate-600 hover:bg-slate-50 font-medium"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-sm font-semibold transition shadow-sm disabled:opacity-50"
            >
              {loading ? 'Menyimpan...' : 'Perbarui Stok'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
