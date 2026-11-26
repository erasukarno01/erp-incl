import React, { useState } from 'react';
import type { Product, Warehouse, MovementType } from '../types';
import { fetchApi } from '../services/api';

interface StockMovementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  products: Product[];
  warehouses: Warehouse[];
}

export const StockMovementModal: React.FC<StockMovementModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  products,
  warehouses,
}) => {
  const [productId, setProductId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [targetWarehouseId, setTargetWarehouseId] = useState('');
  const [type, setType] = useState<MovementType>('IN');
  const [quantity, setQuantity] = useState('');
  const [batchNo, setBatchNo] = useState('');
  const [workOrderNo, setWorkOrderNo] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId || !quantity || Number(quantity) <= 0) {
      setError('Harap pilih produk dan masukkan kuantitas valid (> 0)');
      return;
    }

    if (type === 'TRANSFER') {
      if (!warehouseId || !targetWarehouseId) {
        setError('Transfer antar gudang memerlukan Gudang Asal dan Gudang Tujuan');
        return;
      }
      if (warehouseId === targetWarehouseId) {
        setError('Gudang Asal dan Gudang Tujuan tidak boleh sama');
        return;
      }
    }

    setError(null);
    setLoading(true);

    try {
      await fetchApi('/stock/movements', {
        method: 'POST',
        body: JSON.stringify({
          productId,
          warehouseId: warehouseId || null,
          targetWarehouseId: type === 'TRANSFER' ? targetWarehouseId : null,
          type,
          quantity: Number(quantity),
          batchNo: batchNo || null,
          workOrderNo: workOrderNo || null,
          reference: reference || null,
          notes: notes || null,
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
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b flex justify-between items-center bg-slate-50 shrink-0">
          <h2 className="text-lg font-semibold text-slate-800">Input Mutasi Stok Manufaktur</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 font-bold">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg border border-red-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Jenis Transaksi Mutasi *
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as MovementType)}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500 bg-white"
            >
              <option value="IN">📥 Goods Receipt (Penerimaan dari Supplier)</option>
              <option value="TRANSFER">🔄 Transfer Antar Gudang (Gudang Asal &rarr; Gudang Tujuan)</option>
              <option value="ISSUE_TO_PRODUCTION">🏭 Issue to Production (Bahan Baku ke Lantai Produksi)</option>
              <option value="PRODUCTION_OUTPUT">📦 Production Output (Hasil Produksi Barang Jadi / WIP)</option>
              <option value="SCRAP">🗑️ Scrap / Afval (Barang Rusak / Buangan Produksi)</option>
              <option value="OUT">🚚 Outgoing / Dispatch (Pengiriman Barang ke Customer)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Pilih Produk / Material *</label>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              required
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500 bg-white"
            >
              <option value="">-- Pilih Material / Barang --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.itemType?.code || 'SKU'}] {p.sku} - {p.name} (Total Stok: {p.stock})
                </option>
              ))}
            </select>
          </div>

          {/* Pemilihan Gudang */}
          {type === 'TRANSFER' ? (
            <div className="grid grid-cols-2 gap-4 bg-blue-50/50 p-3 rounded-lg border border-blue-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Gudang Asal *</label>
                <select
                  value={warehouseId}
                  onChange={(e) => setWarehouseId(e.target.value)}
                  required
                  className="w-full border rounded-lg px-3 py-2 text-sm bg-white focus:outline-blue-500"
                >
                  <option value="">-- Pilih Gudang Asal --</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code} - {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Gudang Tujuan *</label>
                <select
                  value={targetWarehouseId}
                  onChange={(e) => setTargetWarehouseId(e.target.value)}
                  required
                  className="w-full border rounded-lg px-3 py-2 text-sm bg-white focus:outline-blue-500"
                >
                  <option value="">-- Pilih Gudang Tujuan --</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code} - {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Lokasi Gudang / Area (Opsional)
              </label>
              <select
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500 bg-white"
              >
                <option value="">-- Semua Gudang / Default --</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} - {w.name} ({w.type})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Jumlah (Qty) *</label>
              <input
                type="number"
                min="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500"
                placeholder="Jumlah kuantitas"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">No. Batch / Lot</label>
              <input
                type="text"
                value={batchNo}
                onChange={(e) => setBatchNo(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500"
                placeholder="LOT-2026-001"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">No. Work Order (WO)</label>
              <input
                type="text"
                value={workOrderNo}
                onChange={(e) => setWorkOrderNo(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500"
                placeholder="WO-PRD-8821"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">No. Surat / Referensi</label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500"
                placeholder="PO-001 / SJ-002"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Catatan</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500"
              placeholder="Catatan tambahan mutasi..."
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
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition shadow-sm disabled:opacity-50"
            >
              {loading ? 'Memproses...' : 'Simpan Mutasi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
