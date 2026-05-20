/**
 * Инициализация пула PostgreSQL и проверка соединения.
 */
const { Pool } = require('pg');

// Конфигурация PostgreSQL из переменных окружения
const pool = new Pool({
  host: process.env.POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.POSTGRES_PORT || '5432'),
  database: process.env.POSTGRES_DB || 'kaspi_parser',
  user: process.env.POSTGRES_USER || 'admin',
  password: process.env.POSTGRES_PASSWORD || 'password',
  max: 20, // Максимум соединений в пуле
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Обработчик ошибок пула
pool.on('error', (err) => {
  console.error('[PostgreSQL] Unexpected error on idle client', err);
});

// Проверка подключения
async function testConnection() {
  try {
    const client = await pool.connect();
    const result = await client.query('SELECT NOW()');
    console.log('[PostgreSQL] Connected successfully at', result.rows[0].now);
    client.release();
    return true;
  } catch (err) {
    console.error('[PostgreSQL] Connection failed:', err.message);
    return false;
  }
}

// Корректное завершение
process.on('SIGINT', async () => {
  await pool.end();
  console.log('[PostgreSQL] Pool closed');
});

module.exports = { pool, testConnection };
