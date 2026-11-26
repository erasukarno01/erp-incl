export interface ItemType {
  id: string;
  code: string;
  name: string;
  description?: string;
  isArchived?: boolean;
  _count?: { products: number };
}

export type WarehouseType = 'RAW_MATERIAL' | 'FLOOR_WIP' | 'FINISHED_GOODS' | 'SCRAP_YARD';

export interface Warehouse {
  id: string;
  name: string;
  code: string;
  type: WarehouseType;
  location?: string;
  isArchived?: boolean;
  _count?: { sourceMovements: number; warehouseStocks?: number };
}

export type MovementType =
  | 'IN'
  | 'OUT'
  | 'ISSUE_TO_PRODUCTION'
  | 'PRODUCTION_OUTPUT'
  | 'SCRAP'
  | 'ADJUSTMENT'
  | 'TRANSFER';

export interface Category {
  id: string;
  name: string;
  description?: string;
  isArchived?: boolean;
  _count?: { products: number };
}

export interface UnitOfMeasure {
  id: string;
  name: string;
  symbol: string;
  isArchived?: boolean;
}

export interface WarehouseStock {
  id: string;
  productId: string;
  warehouseId: string;
  stock: number;
  warehouse?: { id: string; name: string; code: string };
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  itemTypeId?: string;
  itemType?: ItemType;
  description?: string;
  price: number;
  cost: number;
  stock: number;
  minStock: number;
  reorderLevel: number;
  isArchived?: boolean;
  categoryId?: string;
  category?: Category;
  unitId?: string;
  unit?: UnitOfMeasure;
  warehouseStocks?: WarehouseStock[];
  createdAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  product?: { id: string; name: string; sku: string };
  warehouseId?: string;
  warehouse?: { id: string; name: string; code?: string };
  targetWarehouseId?: string;
  targetWarehouse?: { id: string; name: string; code?: string };
  type: MovementType;
  quantity: number;
  batchNo?: string;
  workOrderNo?: string;
  reference?: string;
  notes?: string;
  user?: { id: string; name: string; email: string };
  createdAt: string;
}

export interface StockAdjustment {
  id: string;
  productId: string;
  product?: { name: string; sku: string };
  user?: { name: string; email: string };
  oldStock: number;
  newStock: number;
  difference: number;
  reason: string;
  createdAt: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'SUPERADMIN' | 'ADMIN' | 'MANAGER' | 'STAFF';
}
