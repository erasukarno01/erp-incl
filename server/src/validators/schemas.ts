import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  role: z.enum(['SUPERADMIN', 'ADMIN', 'MANAGER', 'STAFF']).optional().default('STAFF'),
});

export const loginSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

export const createProductSchema = z.object({
  sku: z.string().min(2, 'SKU minimal 2 karakter').max(50),
  name: z.string().min(2, 'Nama produk minimal 2 karakter'),
  itemTypeId: z.string().uuid().optional().nullable(),
  description: z.string().optional().nullable(),
  price: z.coerce.number().min(0, 'Harga jual tidak boleh negatif').optional().default(0),
  cost: z.coerce.number().min(0, 'Biaya pokok tidak boleh negatif').optional().default(0),
  stock: z.coerce.number().int().min(0, 'Stok awal tidak boleh negatif').optional().default(0),
  minStock: z.coerce.number().int().min(0).optional().default(5),
  reorderLevel: z.coerce.number().int().min(0).optional().default(10),
  categoryId: z.string().uuid().optional().nullable(),
  unitId: z.string().uuid().optional().nullable(),
  warehouseId: z.string().uuid().optional().nullable(), // Optional initial warehouse assignment
});

export const updateProductSchema = createProductSchema.partial();

export const stockMovementSchema = z.object({
  productId: z.string().uuid('ID Produk harus berupa UUID yang valid'),
  warehouseId: z.string().uuid().optional().nullable(),
  targetWarehouseId: z.string().uuid().optional().nullable(),
  type: z.enum([
    'IN',
    'OUT',
    'ISSUE_TO_PRODUCTION',
    'PRODUCTION_OUTPUT',
    'SCRAP',
    'ADJUSTMENT',
    'TRANSFER',
  ]),
  quantity: z.coerce.number().int().positive('Kuantitas harus berupa angka bulat positif lebih dari 0'),
  batchNo: z.string().optional().nullable(),
  workOrderNo: z.string().optional().nullable(),
  reference: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const stockAdjustmentSchema = z.object({
  productId: z.string().uuid('ID Produk harus berupa UUID yang valid'),
  warehouseId: z.string().uuid().optional().nullable(),
  newStock: z.coerce.number().int().min(0, 'Stok baru tidak boleh negatif'),
  reason: z.string().min(3, 'Alasan penyesuaian minimal 3 karakter'),
});

export const createWarehouseSchema = z.object({
  code: z.string().min(2, 'Kode gudang minimal 2 karakter').max(30),
  name: z.string().min(2, 'Nama gudang minimal 2 karakter'),
  type: z.enum(['RAW_MATERIAL', 'FLOOR_WIP', 'FINISHED_GOODS', 'SCRAP_YARD']).optional().default('RAW_MATERIAL'),
  location: z.string().optional().nullable(),
});

export const createCategorySchema = z.object({
  name: z.string().min(2, 'Nama kategori minimal 2 karakter'),
  description: z.string().optional().nullable(),
});

export const createUnitSchema = z.object({
  name: z.string().min(1, 'Nama satuan wajib diisi'),
  symbol: z.string().min(1, 'Simbol satuan wajib diisi'),
});

export const createItemTypeSchema = z.object({
  code: z.string().min(2, 'Kode tipe material minimal 2 karakter'),
  name: z.string().min(2, 'Nama tipe material minimal 2 karakter'),
  description: z.string().optional().nullable(),
});
