/**
 * Роуты управления планировщиком парсинга.
 */
const express = require('express');
const router = express.Router();
const { runImmediateParsing, getSchedulerStatus } = require('../services/scheduler');

/**
 * Маршрут запуска парсинга вручную.
 * POST /api/scheduler/run
 * Запустить парсинг немедленно (для тестирования)
 */
router.post('/scheduler/run', async (req, res) => {
  try {
    // Запускаем парсинг в фоне
    runImmediateParsing().catch(err => {
      console.error('[API] Immediate parsing failed:', err);
    });
    
    res.json({
      message: 'Parsing started in background'
    });
  } catch (err) {
    console.error('[API] Failed to start parsing:', err);
    res.status(500).json({
      error: 'Failed to start parsing'
    });
  }
});

/**
 * Маршрут получения статуса планировщика.
 * GET /api/scheduler/status
 * Статус планировщика
 */
router.get('/scheduler/status', (req, res) => {
  res.json(getSchedulerStatus());
});

module.exports = router;
