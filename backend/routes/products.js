/**
 * Роуты для получения и удаления товаров.
 */
const express = require('express');
const { getAllProducts, getProductWithHistory } = require('../services/productService');
const { pool } = require('../db/postgres');

const router = express.Router();

/**
 * Маршрут списка отслеживаемых товаров.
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
 * Маршрут карточки товара с историей.
 * GET /api/products/:id
 * Получить товар с историей снимков и анализом отзывов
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
    
    // Подгружаем отзывы из базы данных для формирования ИИ-аналитики
    try {
      const reviewsResult = await pool.query(
        "SELECT author, rating, text, date, sentiment, flags FROM product_reviews WHERE product_id = $1 ORDER BY id DESC",
        [productId]
      );
      
      const dbReviews = reviewsResult.rows;
      
      if (dbReviews.length > 0) {
        const sentiment_summary = { positive: 0, neutral: 0, negative: 0 };
        const aspects = {
          delivery: { positive: 0, neutral: 0, negative: 0 },
          quality: { positive: 0, neutral: 0, negative: 0 },
          price: { positive: 0, neutral: 0, negative: 0 },
          service: { positive: 0, neutral: 0, negative: 0 }
        };
        
        const anomalies = {
          duplicate_text: [],
          rating_mismatch: [],
          too_short: []
        };
        
        const aspects_dict = {
          delivery: ["доставка", "курьер", "привезли", "получил", "ждал", "опоздал", "быстро", "вовремя", "посылка", "срок"],
          quality: ["качество", "материал", "сломался", "брак", "прочный", "хрупкий", "износ", "долговечн", "звук", "экран", "пластик", "сборка"],
          price: ["цена", "стоимость", "дорого", "дёшево", "переплатил", "выгодно", "скидка", "акция", "бюджетн", "куплен", "рублей", "тенге"],
          service: ["продавец", "поддержка", "ответил", "хамство", "вежливо", "возврат", "претензия", "гарантия", "магазин", "консультант"]
        };
        
        const formattedReviews = dbReviews.map((r, idx) => {
          const sentiment = r.sentiment || 'neutral';
          const flags = Array.isArray(r.flags) ? r.flags : JSON.parse(r.flags || '[]');
          const textLower = (r.text || "").toLowerCase();
          
          sentiment_summary[sentiment] = (sentiment_summary[sentiment] || 0) + 1;
          
          Object.keys(aspects_dict).forEach(aspect => {
            const match = aspects_dict[aspect].some(keyword => textLower.includes(keyword));
            if (match) {
              aspects[aspect][sentiment] = (aspects[aspect][sentiment] || 0) + 1;
            }
          });
          
          if (flags.includes("duplicate_text")) anomalies.duplicate_text.push(idx);
          if (flags.includes("rating_mismatch")) anomalies.rating_mismatch.push(idx);
          if (flags.includes("too_short")) anomalies.too_short.push(idx);
          
          return {
            author: r.author,
            rating: r.rating,
            text: r.text,
            date: r.date,
            sentiment: sentiment,
            flags: flags
          };
        });
        
        data.aiAnalysis = {
          product_title: data.product.title,
          total_reviews: formattedReviews.length,
          sentiment_summary,
          aspects,
          anomalies,
          reviews: [] // Excluded full array to support backend pagination
        };
      } else {
        data.aiAnalysis = null;
      }
    } catch (reviewsErr) {
      console.error('[API /products/:id] Reviews DB fetch failed:', reviewsErr.message);
      data.aiAnalysis = null;
    }
    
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
 * Маршрут пагинации и фильтрации отзывов товара.
 * GET /api/products/:id/reviews
 * Параметры запроса:
 * - page (default 1)
 * - limit (default 10)
 * - search (string)
 * - sentiment ('all' | 'positive' | 'neutral' | 'negative')
 * - anomaly ('all' | 'duplicate' | 'mismatch' | 'short')
 * - tab ('all' | 'genuine' | 'anomalous')
 */
router.get('/products/:id/reviews', async (req, res, next) => {
  try {
    const productId = parseInt(req.params.id);
    if (isNaN(productId)) {
      const error = new Error('Invalid product ID');
      error.status = 400;
      throw error;
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';
    const sentiment = req.query.sentiment || 'all';
    const anomaly = req.query.anomaly || 'all';
    const tab = req.query.tab || 'all';

    let countQuery = "SELECT COUNT(*) FROM product_reviews WHERE product_id = $1";
    let selectQuery = "SELECT author, rating, text, date, sentiment, flags FROM product_reviews WHERE product_id = $1";
    const selectParams = [productId];
    const countParams = [productId];
    let paramIndex = 2;

    let filterSql = "";

    // 1. Text Search
    if (search.trim()) {
      filterSql += ` AND (text ILIKE $${paramIndex} OR author ILIKE $${paramIndex})`;
      selectParams.push(`%${search}%`);
      countParams.push(`%${search}%`);
      paramIndex++;
    }

    // 2. Sentiment Filter
    if (sentiment !== 'all') {
      filterSql += ` AND sentiment = $${paramIndex}`;
      selectParams.push(sentiment);
      countParams.push(sentiment);
      paramIndex++;
    }

    // 3. Tab & Anomaly Filters
    if (tab === 'genuine') {
      filterSql += " AND (flags IS NULL OR jsonb_array_length(flags) = 0)";
    } else if (tab === 'anomalous') {
      filterSql += " AND flags IS NOT NULL AND jsonb_array_length(flags) > 0";
      
      if (anomaly !== 'all') {
        if (anomaly === 'duplicate') {
          filterSql += " AND flags @> '[\"duplicate_text\"]'::jsonb";
        } else if (anomaly === 'mismatch') {
          filterSql += " AND flags @> '[\"rating_mismatch\"]'::jsonb";
        } else if (anomaly === 'short') {
          filterSql += " AND flags @> '[\"too_short\"]'::jsonb";
        }
      }
    }

    // Construct final count
    countQuery += filterSql;
    const countResult = await pool.query(countQuery, countParams);
    const totalCount = parseInt(countResult.rows[0].count);

    // Construct final select with sorting & pagination
    selectQuery += filterSql + ` ORDER BY id DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    const offset = (page - 1) * limit;
    selectParams.push(limit, offset);

    const reviewsResult = await pool.query(selectQuery, selectParams);
    const dbReviews = reviewsResult.rows;

    const reviews = dbReviews.map(r => {
      let flags = [];
      try {
        flags = Array.isArray(r.flags) ? r.flags : JSON.parse(r.flags || '[]');
      } catch (e) {
        flags = [];
      }
      return {
        author: r.author,
        rating: r.rating,
        text: r.text,
        date: r.date,
        sentiment: r.sentiment || 'neutral',
        flags: flags
      };
    });

    res.json({
      reviews,
      totalCount,
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit)
    });

  } catch (err) {
    console.error('[API /products/:id/reviews] Error:', err);
    next(err);
  }
});

/**
 * Маршрут удаления товара и истории.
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
