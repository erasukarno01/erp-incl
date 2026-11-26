import React, { useState } from 'react';
import type { Warehouse, ItemType, Category, UnitOfMeasure } from '../types';
import { fetchApi } from '../services/api';

interface MasterDataViewProps {
  warehouses: Warehouse[];
  itemTypes: ItemType[];
  categories: Category[];
  units: UnitOfMeasure[];
  onRefresh: () => void;
}

export const MasterDataView: React.FC<MasterDataViewProps> = ({
  warehouses,
  itemTypes,
  categories,
  units,
  onRefresh,
}) => {
  // Form States
  const [newWhCode, setNewWhCode] = useState('');
  const [newWhName, setNewWhName] = useState('');
  const [newWhType, setNewWhType] = useState('RAW_MATERIAL');
  const [newWhLoc, setNewWhLoc] = useState('');

  const [newItemTypeCode, setNewItemTypeCode] = useState('');
  const [newItemTypeName, setNewItemTypeName] = useState('');
  const [newItemTypeDesc, setNewItemTypeDesc] = useState('');

  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitSymbol, setNewUnitSymbol] = useState('');

  const handleCreateWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWhCode || !newWhName) return;
    try {
      await fetchApi('/warehouses', {
        method: 'POST',
        body: JSON.stringify({ code: newWhCode, name: newWhName, type: newWhType, location: newWhLoc }),
      });
      setNewWhCode('');
      setNewWhName('');
      setNewWhLoc('');
      onRefresh();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteWarehouse = async (id: string) => {
    if (confirm('Arsipkan gudang ini?')) {
      try {
        await fetchApi(`/warehouses/${id}`, { method: 'DELETE' });
        onRefresh();
      } catch (err: any) {
        alert(err.message);
      }
    }
  };

  const handleCreateItemType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemTypeCode || !newItemTypeName) return;
    try {
      await fetchApi('/item-types', {
        method: 'POST',
        body: JSON.stringify({ code: newItemTypeCode, name: newItemTypeName, description: newItemTypeDesc }),
      });
      setNewItemTypeCode('');
      setNewItemTypeName('');
      setNewItemTypeDesc('');
      onRefresh();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteItemType = async (id: string) => {
    if (confirm('Arsipkan tipe material ini?')) {
      try {
        await fetchApi(`/item-types/${id}`, { method: 'DELETE' });
        onRefresh();
      } catch (err: any) {
        alert(err.message);
      }
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName) return;
    try {
      await fetchApi('/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCatName, description: newCatDesc }),
      });
      setNewCatName('');
      setNewCatDesc('');
      onRefresh();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (confirm('Arsipkan kategori ini?')) {
      try {
        await fetchApi(`/categories/${id}`, { method: 'DELETE' });
        onRefresh();
      } catch (err: any) {
        alert(err.message);
      }
    }
  };

  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUnitName || !newUnitSymbol) return;
    try {
      await fetchApi('/units', {
        method: 'POST',
        body: JSON.stringify({ name: newUnitName, symbol: newUnitSymbol }),
      });
      setNewUnitName('');
      setNewUnitSymbol('');
      onRefresh();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteUnit = async (id: string) => {
    if (confirm('Arsipkan satuan ini?')) {
      try {
        await fetchApi(`/units/${id}`, { method: 'DELETE' });
        onRefresh();
      } catch (err: any) {
        alert(err.message);
      }
    }
  };

  return (
    <div className="space-y-8">
      {/* WAREHOUSE MANAGEMENT */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          🏢 Manajemen Multi-Gudang & Area Produksi
        </h2>
        <form
          onSubmit={handleCreateWarehouse}
          className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6 bg-slate-50 p-4 rounded-lg border"
        >
          <input
            type="text"
            required
            placeholder="Kode Gudang (e.g. WH-RAW-01)"
            value={newWhCode}
            onChange={(e) => setNewWhCode(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm bg-white"
          />
          <input
            type="text"
            required
            placeholder="Nama Gudang (e.g. Gudang Bahan Utama)"
            value={newWhName}
            onChange={(e) => setNewWhName(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm bg-white"
          />
          <select
            value={newWhType}
            onChange={(e) => setNewWhType(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm bg-white"
          >
            <option value="RAW_MATERIAL">🧱 Gudang Bahan Baku</option>
            <option value="FLOOR_WIP">⚙️ Area Produksi (WIP)</option>
            <option value="FINISHED_GOODS">📦 Gudang Barang Jadi</option>
            <option value="SCRAP_YARD">🗑️ Area Scrap / Limbah</option>
          </select>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Lokasi / Alamat (opsional)"
              value={newWhLoc}
              onChange={(e) => setNewWhLoc(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold whitespace-nowrap"
            >
              + Tambah
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {warehouses.length === 0 ? (
            <p className="text-sm text-slate-400 col-span-3">Belum ada gudang terdaftar.</p>
          ) : (
            warehouses.map((w) => (
              <div key={w.id} className="p-4 border rounded-xl bg-white flex justify-between items-start shadow-sm">
                <div>
                  <span className="font-mono text-xs text-blue-600 font-bold px-2 py-0.5 bg-blue-50 rounded border border-blue-200">
                    {w.code}
                  </span>
                  <h3 className="font-bold text-slate-800 mt-2">{w.name}</h3>
                  <p className="text-xs text-slate-500 mt-1">Tipe: {w.type}</p>
                  {w.location && <p className="text-xs text-slate-400 mt-1">📍 {w.location}</p>}
                </div>
                <button
                  onClick={() => handleDeleteWarehouse(w.id)}
                  className="text-xs text-red-600 hover:underline"
                >
                  Arsipkan
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ITEM TYPES MANAGEMENT */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          🏷️ Custom Tipe Material / Item Manufaktur
        </h2>
        <form
          onSubmit={handleCreateItemType}
          className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6 bg-slate-50 p-4 rounded-lg border"
        >
          <input
            type="text"
            required
            placeholder="Kode Tipe (e.g. CHEMICAL)"
            value={newItemTypeCode}
            onChange={(e) => setNewItemTypeCode(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm bg-white"
          />
          <input
            type="text"
            required
            placeholder="Nama Tipe Material (e.g. Bahan Kimia)"
            value={newItemTypeName}
            onChange={(e) => setNewItemTypeName(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm bg-white"
          />
          <input
            type="text"
            placeholder="Deskripsi Material (opsional)"
            value={newItemTypeDesc}
            onChange={(e) => setNewItemTypeDesc(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm bg-white"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold whitespace-nowrap"
          >
            + Tambah Tipe
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {itemTypes.length === 0 ? (
            <p className="text-sm text-slate-400 col-span-3">Belum ada tipe material.</p>
          ) : (
            itemTypes.map((it) => (
              <div key={it.id} className="p-4 border rounded-xl bg-white flex justify-between items-start shadow-sm">
                <div>
                  <span className="font-mono text-xs text-indigo-600 font-bold px-2 py-0.5 bg-indigo-50 rounded border border-indigo-200">
                    {it.code}
                  </span>
                  <h3 className="font-bold text-slate-800 mt-2">{it.name}</h3>
                  {it.description && <p className="text-xs text-slate-400 mt-1">{it.description}</p>}
                </div>
                <button
                  onClick={() => handleDeleteItemType(it.id)}
                  className="text-xs text-red-600 hover:underline"
                >
                  Arsipkan
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* CATEGORIES & UNITS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* CATEGORIES */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <h2 className="text-lg font-bold text-slate-800 mb-4">🏷️ Kategori Material</h2>
          <form onSubmit={handleCreateCategory} className="flex gap-2 mb-4">
            <input
              type="text"
              required
              placeholder="Nama Kategori (e.g. Logam, Plastik)"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              className="flex-1 px-3 py-2 border rounded-lg text-sm"
            />
            <input
              type="text"
              placeholder="Deskripsi"
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              className="flex-1 px-3 py-2 border rounded-lg text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold"
            >
              + Tambah
            </button>
          </form>

          <ul className="divide-y text-sm">
            {categories.map((c) => (
              <li key={c.id} className="py-2.5 flex justify-between items-center">
                <div>
                  <span className="font-medium text-slate-800">{c.name}</span>
                  {c.description && <p className="text-xs text-slate-400">{c.description}</p>}
                </div>
                <button onClick={() => handleDeleteCategory(c.id)} className="text-xs text-red-600 hover:underline">
                  Arsipkan
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* UNITS OF MEASURE */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <h2 className="text-lg font-bold text-slate-800 mb-4">📏 Satuan Ukuran (UOM)</h2>
          <form onSubmit={handleCreateUnit} className="flex gap-2 mb-4">
            <input
              type="text"
              required
              placeholder="Nama Satuan (e.g. Kilogram)"
              value={newUnitName}
              onChange={(e) => setNewUnitName(e.target.value)}
              className="flex-1 px-3 py-2 border rounded-lg text-sm"
            />
            <input
              type="text"
              required
              placeholder="Simbol (e.g. kg, pcs)"
              value={newUnitSymbol}
              onChange={(e) => setNewUnitSymbol(e.target.value)}
              className="w-28 px-3 py-2 border rounded-lg text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold"
            >
              + Tambah
            </button>
          </form>

          <ul className="divide-y text-sm">
            {units.map((u) => (
              <li key={u.id} className="py-2.5 flex justify-between items-center">
                <div>
                  <span className="font-medium text-slate-800">{u.name}</span>
                  <span className="ml-2 font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                    {u.symbol}
                  </span>
                </div>
                <button onClick={() => handleDeleteUnit(u.id)} className="text-xs text-red-600 hover:underline">
                  Arsipkan
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
