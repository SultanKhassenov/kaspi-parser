/**
 * Роут включения/выключения отслеживания товара.
 */
const express = require('express');
const router = express.Router();
const { pool } = require('../db/postgres');

/**
 * Маршрут включения/выключения отслеживания товара.
 * PATCH /api/products/:id/tracking
 * Включить/выключить отслеживание товара
 */
router.patch('/products/:id/tracking', async (req, res) => {
  try {
    const { id } = req.params;
    const { is_tracking } = req.body;
    
    if (typeof is_tracking !== 'boolean') {
      return res.status(400).json({ error: 'is_tracking must be a boolean' });
    }
    
    const result = await pool.query(
      'UPDATE products SET is_tracking = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [is_tracking, id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }
    
    res.json({
      message: is_tracking ? 'Tracking enabled' : 'Tracking disabled',
      product: result.rows[0]
    });
    
  } catch (err) {
    console.error('[API] Error toggling tracking:', err);
    res.status(500).json({ error: 'Failed to update tracking status' });
  }
});

module.exports = router;
