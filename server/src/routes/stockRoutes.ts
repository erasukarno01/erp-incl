import { Router } from 'express';
import { login, register, getMe } from '../controllers/authController';
import { authenticateToken, optionalAuth, requireRole } from '../middlewares/authMiddleware';
import { getCategories, createCategory, deleteCategory } from '../controllers/categoryController';
import { getUnits, createUnit, deleteUnit } from '../controllers/unitController';
import { getWarehouses, createWarehouse, updateWarehouse, deleteWarehouse } from '../controllers/warehouseController';
import { getItemTypes, createItemType, deleteItemType } from '../controllers/itemTypeController';
import { getProducts, getProductById, createProduct, updateProduct, deleteProduct } from '../controllers/productController';
import { getStockMovements, createStockMovement, createStockAdjustment, getStockAdjustments } from '../controllers/stockController';

const router = Router();

// ========================
// Authentication Routes
// ========================
router.post('/auth/login', login);
router.post('/auth/register', register);
router.get('/auth/me', authenticateToken, getMe);

// ========================
// Item Types Master Data
// ========================
router.get('/item-types', getItemTypes);
router.post('/item-types', optionalAuth, createItemType);
router.delete('/item-types/:id', optionalAuth, deleteItemType);

// ========================
// Categories Master Data
// ========================
router.get('/categories', getCategories);
router.post('/categories', optionalAuth, createCategory);
router.delete('/categories/:id', optionalAuth, deleteCategory);

// ========================
// Units of Measure Master Data
// ========================
router.get('/units', getUnits);
router.post('/units', optionalAuth, createUnit);
router.delete('/units/:id', optionalAuth, deleteUnit);

// ========================
// Warehouses Master Data
// ========================
router.get('/warehouses', getWarehouses);
router.post('/warehouses', optionalAuth, createWarehouse);
router.put('/warehouses/:id', optionalAuth, updateWarehouse);
router.delete('/warehouses/:id', optionalAuth, deleteWarehouse);

// ========================
// Products & Inventory Catalog
// ========================
router.get('/products', getProducts);
router.get('/products/:id', getProductById);
router.post('/products', optionalAuth, createProduct);
router.put('/products/:id', optionalAuth, updateProduct);
router.delete('/products/:id', optionalAuth, deleteProduct);

// ========================
// Stock Operations & Movements
// ========================
router.get('/stock/movements', getStockMovements);
router.post('/stock/movements', optionalAuth, createStockMovement);
router.get('/stock/adjustments', getStockAdjustments);
router.post('/stock/adjustments', optionalAuth, createStockAdjustment);

export default router;
