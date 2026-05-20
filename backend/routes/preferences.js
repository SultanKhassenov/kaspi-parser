/**
 * Роуты сохранения и получения пользовательских настроек.
 */
const express = require('express');
const router = express.Router();
const { pool } = require('../db/postgres');

/**
 * Маршрут сохранения выбранного города пользователя.
 * POST /api/preferences/city
 * Сохранить выбранный город пользователя
 */
router.post('/preferences/city', async (req, res) => {
  try {
    const { city, cityCode } = req.body;
    
    if (!city) {
      return res.status(400).json({ error: 'City is required' });
    }
    
    // В реальном приложении здесь был бы user_id из сессии/токена
    // Сейчас используем дефолтного пользователя
    const userId = 'default';
    
    const query = `
      INSERT INTO user_preferences (user_id, selected_city, city_code)
      VALUES ($1, $2, $3)
      ON CONFLICT (user_id)
      DO UPDATE SET 
        selected_city = EXCLUDED.selected_city,
        city_code = EXCLUDED.city_code,
        updated_at = NOW()
      RETURNING *
    `;
    
    const result = await pool.query(query, [userId, city, cityCode]);
    
    res.json({
      message: 'City saved successfully',
      preference: result.rows[0]
    });
    
  } catch (err) {
    console.error('[Preferences] Error saving city:', err);
    res.status(500).json({ error: 'Failed to save city preference' });
  }
});

/**
 * Маршрут получения сохраненного города пользователя.
 * GET /api/preferences/city
 * Получить сохраненный город пользователя
 */
router.get('/preferences/city', async (req, res) => {
  try {
    const userId = 'default';
    
    const query = `
      SELECT selected_city, city_code, updated_at
      FROM user_preferences
      WHERE user_id = $1
    `;
    
    const result = await pool.query(query, [userId]);
    
    if (result.rows.length === 0) {
      return res.json({ city: null });
    }
    
    res.json({
      city: result.rows[0].selected_city,
      cityCode: result.rows[0].city_code,
      updatedAt: result.rows[0].updated_at
    });
    
  } catch (err) {
    console.error('[Preferences] Error getting city:', err);
    res.status(500).json({ error: 'Failed to get city preference' });
  }
});

module.exports = router;
