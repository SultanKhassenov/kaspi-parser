const express = require('express');
const { getAllProducts, getProductWithHistory } = require('../services/productService');

const router = express.Router();

/**
 * GET /api/products
 * Получить список всех отслеживаемых товаров
 */
router.get('/products', async (req, res, next) => {
  try {
    const products = await getAllProducts();
    res.json(products);
  } catch (err) {
    console.error('[API /products] Error:', err);
    next(err);
  }
});

/**
 * GET /api/products/:id
 * Получить товар с историей снимков
 */
router.get('/products/:id', async (req, res, next) => {
  try {
    const productId = parseInt(req.params.id);
    
    if (isNaN(productId)) {
      const error = new Error('Invalid product ID');
      error.status = 400;
      throw error;
    }
    
    const data = await getProductWithHistory(productId);
    res.json(data);
  } catch (err) {
    console.error('[API /products/:id] Error:', err);
    if (err.message === 'Товар не найден') {
      err.status = 404;
    }
    next(err);
  }
});

/**
 * DELETE /api/products/:id
 * Удалить товар и всю его историю
 */
router.delete('/products/:id', async (req, res, next) => {
  try {
    const productId = parseInt(req.params.id);
    
    if (isNaN(productId)) {
      const error = new Error('Invalid product ID');
      error.status = 400;
      throw error;
    }
    
    const { pool } = require('../db/postgres');
    
    // Удаляем сначала снимки (каскадное удаление)
    await pool.query('DELETE FROM product_snapshots WHERE product_id = $1', [productId]);
    
    // Удаляем товар
    const result = await pool.query('DELETE FROM products WHERE id = $1 RETURNING *', [productId]);
    
    if (result.rows.length === 0) {
      const error = new Error('Product not found');
      error.status = 404;
      throw error;
    }
    
    res.json({ message: 'Product deleted successfully', product: result.rows[0] });
  } catch (err) {
    console.error('[API DELETE /products/:id] Error:', err);
    next(err);
  }
});

module.exports = router;
