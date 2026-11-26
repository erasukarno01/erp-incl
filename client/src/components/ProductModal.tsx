import React, { useState, useEffect } from 'react';
import type { Product, Category, UnitOfMeasure, ItemType, Warehouse } from '../types';
import { fetchApi } from '../services/api';

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  product?: Product | null;
  warehouses: Warehouse[];
}

export const ProductModal: React.FC<ProductModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  product,
  warehouses,
}) => {
  const [formData, setFormData] = useState({
    sku: '',
    name: '',
    itemTypeId: '',
    description: '',
    price: '',
    cost: '',
    stock: '',
    minStock: '5',
    reorderLevel: '10',
    categoryId: '',
    unitId: '',
    warehouseId: '',
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [units, setUnits] = useState<UnitOfMeasure[]>([]);
  const [itemTypes, setItemTypes] = useState<ItemType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadOptions();
      if (product) {
        setFormData({
          sku: product.sku,
          name: product.name,
          itemTypeId: product.itemTypeId || '',
          description: product.description || '',
          price: String(product.price),
          cost: String(product.cost),
          stock: String(product.stock),
          minStock: String(product.minStock),
          reorderLevel: String(product.reorderLevel),
          categoryId: product.categoryId || '',
          unitId: product.unitId || '',
          warehouseId: '',
        });
      } else {
        setFormData({
          sku: '',
          name: '',
          itemTypeId: itemTypes.length > 0 ? itemTypes[0].id : '',
          description: '',
          price: '',
          cost: '',
          stock: '0',
          minStock: '5',
          reorderLevel: '10',
          categoryId: '',
          unitId: '',
          warehouseId: warehouses.length > 0 ? warehouses[0].id : '',
        });
      }
    }
  }, [isOpen, product]);

  const loadOptions = async () => {
    try {
      const [cats, uns, its] = await Promise.all([
        fetchApi<Category[]>('/categories'),
        fetchApi<UnitOfMeasure[]>('/units'),
        fetchApi<ItemType[]>('/item-types'),
      ]);
      setCategories(cats);
      setUnits(uns);
      setItemTypes(its);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (product) {
        await fetchApi(`/products/${product.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            sku: formData.sku,
            name: formData.name,
            itemTypeId: formData.itemTypeId || null,
            description: formData.description || null,
            price: Number(formData.price || 0),
            cost: Number(formData.cost || 0),
            minStock: Number(formData.minStock || 5),
            reorderLevel: Number(formData.reorderLevel || 10),
            categoryId: formData.categoryId || null,
            unitId: formData.unitId || null,
          }),
        });
      } else {
        await fetchApi('/products', {
          method: 'POST',
          body: JSON.stringify({
            sku: formData.sku,
            name: formData.name,
            itemTypeId: formData.itemTypeId || null,
            description: formData.description || null,
            price: Number(formData.price || 0),
            cost: Number(formData.cost || 0),
            stock: Number(formData.stock || 0),
            minStock: Number(formData.minStock || 5),
            reorderLevel: Number(formData.reorderLevel || 10),
            categoryId: formData.categoryId || null,
            unitId: formData.unitId || null,
            warehouseId: formData.warehouseId || null,
          }),
        });
      }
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
      <div className="bg-white rounded-xl shadow-xl w-full max-w-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b flex justify-between items-center bg-slate-50 shrink-0">
          <h2 className="text-lg font-semibold text-slate-800">
            {product ? 'Edit Material / Produk' : 'Tambah Material / Produk Baru'}
          </h2>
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">SKU / Kode Item *</label>
              <input
                type="text"
                required
                value={formData.sku}
                onChange={(e) => setFormData({ ...formData, sku: e.target.value.toUpperCase() })}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500 font-mono"
                placeholder="RAW-STL-001"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tipe Material</label>
              <select
                value={formData.itemTypeId}
                onChange={(e) => setFormData({ ...formData, itemTypeId: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500 bg-white"
              >
                <option value="">-- Pilih Tipe --</option>
                {itemTypes.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Material / Barang *</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500 font-medium"
              placeholder="Plat Besi Baja 5mm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Deskripsi & Spesifikasi</label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500"
              placeholder="Dimensi, toleransi, atau catatan teknis..."
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Kategori</label>
              <select
                value={formData.categoryId}
                onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500 bg-white"
              >
                <option value="">-- Pilih Kategori --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Satuan (UOM)</label>
              <select
                value={formData.unitId}
                onChange={(e) => setFormData({ ...formData, unitId: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500 bg-white"
              >
                <option value="">-- Pilih Satuan --</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Standard Cost (HPP)</label>
              <input
                type="number"
                min="0"
                value={formData.cost}
                onChange={(e) => setFormData({ ...formData, cost: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500"
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Harga Jual (Price)</label>
              <input
                type="number"
                min="0"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500"
                placeholder="0"
              />
            </div>
          </div>

          {!product && (
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Stok Awal</label>
                <input
                  type="number"
                  min="0"
                  value={formData.stock}
                  onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500 bg-white"
                  placeholder="0"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Gudang Penyimpanan</label>
                <select
                  value={formData.warehouseId}
                  onChange={(e) => setFormData({ ...formData, warehouseId: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500 bg-white"
                >
                  <option value="">-- Pilih Gudang --</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code} - {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Minimum Stok (Kritis)</label>
              <input
                type="number"
                min="0"
                value={formData.minStock}
                onChange={(e) => setFormData({ ...formData, minStock: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500"
                placeholder="5"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Titik Reorder (Pemesanan Ulang)</label>
              <input
                type="number"
                min="0"
                value={formData.reorderLevel}
                onChange={(e) => setFormData({ ...formData, reorderLevel: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500"
                placeholder="10"
              />
            </div>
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
              {loading ? 'Menyimpan...' : product ? 'Simpan Perubahan' : 'Tambah Produk'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
