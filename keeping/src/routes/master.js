// PRODUCT MASTER (rack label → model mapping).
const express = require('express');
const db = require('../../db');
const { isHexColor } = require('../lib/util');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Rack-only reference data: active products for tray → model mapping.
router.get('/api/rack/products', authenticateToken, (req, res) => {
  res.json(db.prepare('SELECT * FROM products WHERE is_active = 1 ORDER BY model ASC').all());
});

router.get('/api/products', authenticateToken, requireAdmin, (req, res) => {
  const activeOnly = req.query.active === 'true';
  const query = activeOnly
    ? 'SELECT * FROM products WHERE is_active = 1 ORDER BY model ASC'
    : 'SELECT * FROM products ORDER BY model ASC';
  res.json(db.prepare(query).all());
});

router.post('/api/products', authenticateToken, requireAdmin, (req, res) => {
  const { model, part_name, part_number, qty_per_box, min_stock, max_stock, is_active, color } = req.body;
  try {
    const info = db.prepare('INSERT INTO products (model, part_name, part_number, qty_per_box, min_stock, max_stock, is_active, color) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(model, part_name, part_number, qty_per_box || 50, min_stock || 100, max_stock || 5000, is_active !== undefined ? is_active : 1, isHexColor(color) ? color : '#4facfe');
    res.json({ message: 'Product added successfully', id: info.lastInsertRowid });
  } catch (err) {
    res.status(400).json({ error: 'Failed to add product. Model may already exist.' });
  }
});

router.put('/api/products/:id', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  const { model, part_name, part_number, qty_per_box, min_stock, max_stock, is_active, color } = req.body;
  try {
    const prod = db.prepare('SELECT model FROM products WHERE id = ?').get(id);
    if (!prod) return res.status(404).json({ error: 'Product not found.' });
    db.prepare('UPDATE products SET model = ?, part_name = ?, part_number = ?, qty_per_box = ?, min_stock = ?, max_stock = ?, is_active = ?, color = ? WHERE id = ?').run(model, part_name, part_number, qty_per_box, min_stock || 100, max_stock || 5000, is_active !== undefined ? is_active : 1, isHexColor(color) ? color : '#4facfe', id);
    res.json({ message: 'Product updated successfully' });
  } catch (err) {
    res.status(400).json({ error: 'Failed to update product.' });
  }
});

router.patch('/api/products/:id/toggle-status', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  try {
    const prod = db.prepare('SELECT is_active FROM products WHERE id = ?').get(id);
    if (!prod) return res.status(404).json({ error: 'Product not found.' });
    const newStatus = prod.is_active === 1 ? 0 : 1;
    db.prepare('UPDATE products SET is_active = ? WHERE id = ?').run(newStatus, id);
    res.json({ message: `Product status successfully changed to ${newStatus === 1 ? 'Active' : 'Inactive'}`, is_active: newStatus });
  } catch (err) {
    res.status(400).json({ error: 'Failed to change product status.' });
  }
});

router.delete('/api/products/:id', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  try {
    const prod = db.prepare('SELECT model FROM products WHERE id = ?').get(id);
    if (!prod) return res.status(404).json({ error: 'Product not found.' });
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    res.json({ message: 'Product deleted successfully' });
  } catch (err) {
    res.status(400).json({ error: 'Failed to delete product.' });
  }
});

module.exports = router;
