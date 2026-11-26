import { useState, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { DeskView } from './components/DeskView';
import { CatalogView } from './views/CatalogView';
import { MasterDataView } from './views/MasterDataView';
import { MovementsView } from './views/MovementsView';
import { AdjustmentsView } from './views/AdjustmentsView';
import { ProductModal } from './components/ProductModal';
import { StockAdjustmentModal } from './components/StockAdjustmentModal';
import { StockMovementModal } from './components/StockMovementModal';
import { AuthModal } from './components/AuthModal';
import type {
  Product,
  StockMovement,
  StockAdjustment,
  Category,
  UnitOfMeasure,
  Warehouse,
  ItemType,
  User,
} from './types';
import { fetchApi, getAuthToken, setAuthToken } from './services/api';

export function App() {
  const [activeTab, setActiveTab] = useState('desk');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Entity States
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [adjustments, setAdjustments] = useState<StockAdjustment[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [units, setUnits] = useState<UnitOfMeasure[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [itemTypes, setItemTypes] = useState<ItemType[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Search & Filter
  const [search, setSearch] = useState('');
  const [itemTypeFilter, setItemTypeFilter] = useState<string>('ALL');

  // Modals state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);
  const [isMovementModalOpen, setIsMovementModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  useEffect(() => {
    checkCurrentUser();
    loadData();
  }, []);

  const checkCurrentUser = async () => {
    const token = getAuthToken();
    if (token) {
      try {
        const user = await fetchApi<User>('/auth/me');
        setCurrentUser(user);
      } catch {
        setAuthToken(null);
        setCurrentUser(null);
      }
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [prods, movs, adjs, cats, uns, whs, its] = await Promise.all([
        fetchApi<Product[]>('/products'),
        fetchApi<StockMovement[]>('/stock/movements'),
        fetchApi<StockAdjustment[]>('/stock/adjustments'),
        fetchApi<Category[]>('/categories'),
        fetchApi<UnitOfMeasure[]>('/units'),
        fetchApi<Warehouse[]>('/warehouses'),
        fetchApi<ItemType[]>('/item-types'),
      ]);
      setProducts(prods);
      setMovements(movs);
      setAdjustments(adjs);
      setCategories(cats);
      setUnits(uns);
      setWarehouses(whs);
      setItemTypes(its);
    } catch (err) {
      console.error('Gagal memuat data ERP:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (window.confirm('Apakah Anda yakin ingin mengarsipkan produk ini?')) {
      try {
        await fetchApi(`/products/${id}`, { method: 'DELETE' });
        loadData();
      } catch (err: any) {
        alert(err.message || 'Gagal menghapus produk');
      }
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setCurrentUser(null);
  };

  const lowStockCount = products.filter((p) => p.stock <= p.minStock).length;
  const reorderCount = products.filter((p) => p.stock > p.minStock && p.stock <= p.reorderLevel).length;

  return (
    <div className="w-screen h-screen bg-slate-100 flex overflow-hidden font-sans text-slate-900">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
        currentUser={currentUser}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-slate-50/50">
        <Header
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onOpenMovement={() => setIsMovementModalOpen(true)}
          onOpenAdjustment={() => setIsAdjustmentModalOpen(true)}
          onOpenProduct={() => {
            setEditingProduct(null);
            setIsProductModalOpen(true);
          }}
          currentUser={currentUser}
          onOpenAuth={() => setIsAuthModalOpen(true)}
        />

        <main className="flex-1 p-8 overflow-y-auto min-h-0">
          {/* DESK LAUNCHPAD TAB */}
          {activeTab === 'desk' && (
            <DeskView
              setActiveTab={setActiveTab}
              productsCount={products.length}
              warehousesCount={warehouses.length}
              lowStockCount={lowStockCount}
            />
          )}

          {/* KPI Stats Cards for Sub-Views */}
          {activeTab !== 'desk' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Total Tipe Material
                </p>
                <p className="text-2xl font-bold text-slate-800 mt-1">{itemTypes.length} Tipe</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Total SKU Terdaftar
                </p>
                <p className="text-2xl font-bold text-indigo-600 mt-1">{products.length} Item</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-red-100 shadow-sm bg-red-50/20">
                <p className="text-xs font-semibold text-red-600 uppercase tracking-wider">
                  Stok Kritis (&le; Min)
                </p>
                <p className="text-2xl font-bold text-red-600 mt-1">{lowStockCount}</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-amber-100 shadow-sm bg-amber-50/20">
                <p className="text-xs font-semibold text-amber-600 uppercase tracking-wider">
                  Perlu Reorder
                </p>
                <p className="text-2xl font-bold text-amber-600 mt-1">{reorderCount}</p>
              </div>
            </div>
          )}

          {/* TAB 1: CATALOG VIEW */}
          {activeTab === 'products' && (
            <CatalogView
              products={products}
              itemTypes={itemTypes}
              search={search}
              setSearch={setSearch}
              itemTypeFilter={itemTypeFilter}
              setItemTypeFilter={setItemTypeFilter}
              loading={loading}
              onRefresh={loadData}
              onEdit={(prod) => {
                setEditingProduct(prod);
                setIsProductModalOpen(true);
              }}
              onDelete={handleDeleteProduct}
            />
          )}

          {/* TAB 2: MASTER DATA & WAREHOUSE VIEW */}
          {activeTab === 'master' && (
            <MasterDataView
              warehouses={warehouses}
              itemTypes={itemTypes}
              categories={categories}
              units={units}
              onRefresh={loadData}
            />
          )}

          {/* TAB 3: MOVEMENTS LOG VIEW */}
          {activeTab === 'movements' && <MovementsView movements={movements} />}

          {/* TAB 4: ADJUSTMENTS LOG VIEW */}
          {activeTab === 'adjustments' && <AdjustmentsView adjustments={adjustments} />}
        </main>
      </div>

      {/* Modals */}
      <ProductModal
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        onSuccess={loadData}
        product={editingProduct}
        warehouses={warehouses}
      />
      <StockAdjustmentModal
        isOpen={isAdjustmentModalOpen}
        onClose={() => setIsAdjustmentModalOpen(false)}
        onSuccess={loadData}
        products={products}
        warehouses={warehouses}
      />
      <StockMovementModal
        isOpen={isMovementModalOpen}
        onClose={() => setIsMovementModalOpen(false)}
        onSuccess={loadData}
        products={products}
        warehouses={warehouses}
      />
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          loadData();
        }}
        currentUser={currentUser}
      />
    </div>
  );
}

export default App;
