/**
 * Операции с товарами и их историей в PostgreSQL.
 */
const { pool } = require('../db/postgres');

/**
 * Создать или получить существующий товар
 * @param {string} url - URL товара
 * @param {string} title - Название товара
 * @param {string} imageUrl - URL изображения
 * @returns {Promise<Object>} - Объект товара с id
 */
async function createOrGetProduct(url, title, imageUrl, extras = {}) {
  const client = await pool.connect();
  const {
    images,
    sellers,
    characteristics,
    selectedOptions,
    description
  } = extras || {};

  const imagesJson = images !== undefined ? JSON.stringify(images) : null;
  const sellersJson = sellers !== undefined ? JSON.stringify(sellers) : null;
  const characteristicsJson = characteristics !== undefined ? JSON.stringify(characteristics) : null;
  const selectedOptionsJson = selectedOptions !== undefined ? JSON.stringify(selectedOptions) : null;
  
  try {
    // Проверяем существует ли товар
    const existingProduct = await client.query(
      'SELECT id, url, title, image_url, created_at FROM products WHERE url = $1',
      [url]
    );
    
    if (existingProduct.rows.length > 0) {
      // Товар уже существует - обновляем title и image если изменились
      const product = existingProduct.rows[0];
      await client.query(
        `UPDATE products SET 
          title = $1, 
          image_url = $2, 
          images = COALESCE($3::jsonb, images),
          sellers = COALESCE($4::jsonb, sellers),
          characteristics = COALESCE($5::jsonb, characteristics),
          selected_options = COALESCE($6::jsonb, selected_options),
          description = COALESCE($7, description),
          updated_at = NOW() 
        WHERE id = $8`,
        [
          title,
          imageUrl,
          imagesJson,
          sellersJson,
          characteristicsJson,
          selectedOptionsJson,
          description || null,
          product.id
        ]
      );
      return product;
    }
    
    // Создаем новый товар
    const result = await client.query(
      `INSERT INTO products (url, title, image_url, images, sellers, characteristics, selected_options, description) 
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7::jsonb, $8) 
       RETURNING id, url, title, image_url, created_at`,
      [
        url,
        title,
        imageUrl,
        imagesJson,
        sellersJson,
        characteristicsJson,
        selectedOptionsJson,
        description || null
      ]
    );
    
    return result.rows[0];
  } finally {
    client.release();
  }
}

/**
 * Сохранить снимок состояния товара
 * Всегда сохраняет снимок для полной истории парсинга
 * @param {number} productId - ID товара
 * @param {Object} snapshot - Данные снимка
 * @returns {Promise<Object>} - Созданный снимок
 */
async function saveSnapshot(productId, snapshot) {
  const { price, rating, sellers_count, top_seller_name, top_seller_price } = snapshot;
  
  // Всегда сохраняем снимок (даже если данные не изменились)
  // Это важно для отслеживания времени парсинга и построения графиков
  const result = await pool.query(
    `INSERT INTO product_snapshots 
     (product_id, price, rating, sellers_count, top_seller_name, top_seller_price) 
     VALUES ($1, $2, $3, $4, $5, $6) 
     RETURNING *`,
    [productId, price, rating, sellers_count, top_seller_name, top_seller_price]
  );
  
  return result.rows[0];
}

/**
 * Получить последний снимок товара
 * @param {number} productId - ID товара
 * @returns {Promise<Object|null>}
 */
async function getLatestSnapshot(productId) {
  const result = await pool.query(
    'SELECT * FROM product_snapshots WHERE product_id = $1 ORDER BY scraped_at DESC LIMIT 1',
    [productId]
  );
  
  return result.rows[0] || null;
}

/**
 * Получить все товары с последним снимком
 * @returns {Promise<Array>}
 */
async function getAllProducts() {
  const result = await pool.query(`
    SELECT 
      p.id,
      p.url,
      p.title,
      p.image_url,
      p.created_at,
      p.is_tracking,
      ps.price,
      ps.rating,
      ps.sellers_count,
      ps.scraped_at as last_scraped_at
    FROM products p
    LEFT JOIN LATERAL (
      SELECT price, rating, sellers_count, scraped_at
      FROM product_snapshots
      WHERE product_id = p.id
      ORDER BY scraped_at DESC
      LIMIT 1
    ) ps ON true
    ORDER BY p.created_at DESC
  `);
  
  // Группируем данные
  return result.rows.map(row => ({
    id: row.id,
    url: row.url,
    title: row.title,
    image_url: row.image_url,
    created_at: row.created_at,
    is_tracking: row.is_tracking || false,
    lastSnapshot: row.price ? {
      price: row.price,
      rating: row.rating,
      sellers_count: row.sellers_count,
      scraped_at: row.last_scraped_at
    } : null
  }));
}

/**
 * Получить товар с историей снимков
 * @param {number} productId - ID товара
 * @returns {Promise<Object>}
 */
async function getProductWithHistory(productId) {
  const client = await pool.connect();
  
  try {
    // Получаем товар
    const productResult = await client.query(
      'SELECT * FROM products WHERE id = $1',
      [productId]
    );
    
    if (productResult.rows.length === 0) {
      throw new Error('Товар не найден');
    }
    
    const product = productResult.rows[0];
    
    // Получаем все снимки
    const snapshotsResult = await client.query(
      'SELECT * FROM product_snapshots WHERE product_id = $1 ORDER BY scraped_at DESC LIMIT 100',
      [productId]
    );
    
    return {
      product,
      snapshots: snapshotsResult.rows
    };
  } finally {
    client.release();
  }
}

/**
 * Получить снимки за период
 * @param {number} productId - ID товара
 * @param {Date} startDate - Начало периода
 * @param {Date} endDate - Конец периода
 * @returns {Promise<Array>}
 */
async function getSnapshotsByPeriod(productId, startDate, endDate) {
  const result = await pool.query(
    `SELECT * FROM product_snapshots 
     WHERE product_id = $1 
     AND scraped_at BETWEEN $2 AND $3 
     ORDER BY scraped_at ASC`,
    [productId, startDate, endDate]
  );
  
  return result.rows;
}

module.exports = {
  createOrGetProduct,
  saveSnapshot,
  getAllProducts,
  getProductWithHistory,
  getSnapshotsByPeriod
};
