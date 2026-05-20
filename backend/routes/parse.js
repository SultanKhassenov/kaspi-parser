/**
 * Роут парсинга товара с Kaspi и сохранения результата.
 */
const express = require("express");
const axios = require("axios");
const { pool } = require("../db/postgres");
const { parseKaspiProduct } = require("../services/parsers");
const { uploadImagesFromUrls } = require("../services/imageStore");
const { createOrGetProduct, saveSnapshot } = require("../services/productService");
const { getCached, setCached } = require("../db/redis");

const router = express.Router();

// ─── Вспомогательная функция сохранения отзывов в БД ──────────────────────────
async function saveReviewsToDB(productId, aiAnalysis) {
  if (!aiAnalysis?.reviews?.length) return;
  await pool.query("DELETE FROM product_reviews WHERE product_id = $1", [productId]);
  for (const r of aiAnalysis.reviews) {
    await pool.query(
      `INSERT INTO product_reviews (product_id, author, rating, text, date, sentiment, flags)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [productId, r.author, r.rating, r.text, r.date, r.sentiment, JSON.stringify(r.flags || [])]
    );
  }
  console.log(`[parse] Saved ${aiAnalysis.reviews.length} reviews to PostgreSQL`);
}

// ─── Вспомогательная функция вызова AI-сервиса ─────────────────────────────────
async function callAiService(url, maxReviews = 300) {
  try {
    console.log(`[parse] Calling AI-service for URL: ${url} (max_reviews=${maxReviews})`);
    const response = await axios.post(
      "http://ai-service:8000/analyze",
      { url, max_reviews: maxReviews },
      { timeout: 900000 } // 15 min — scraping 1000 reviews takes ~5-10 min
    );
    const data = response.data;
    console.log(`[parse] AI analysis done. Reviews: ${data?.reviews?.length || 0}`);
    return data;
  } catch (err) {
    console.error("[parse] AI-service call failed:", err.message);
    return null;
  }
}

// ─── MOCK URL route — полностью обходит Puppeteer парсинг ──────────────────────
router.post("/parse", async (req, res, next) => {
  try {
    const { url, max_reviews } = req.body || {};
    const maxReviews = parseInt(max_reviews) || 300;
    const debug = process.env.DEBUG === "true";
    if (debug) console.log("[parse] request url:", url);

    // 1. Базовая валидация
    if (!url || typeof url !== "string") {
      const err = new Error("Field 'url' is required");
      err.status = 400;
      throw err;
    }

    const isMockUrl = url.trim().toLowerCase().startsWith("mock-");

    // ═══════════════════════════════════════════════════════
    // ПУТЬ А: MOCK URL — быстрое тестирование NLP/ML моделей
    // ═══════════════════════════════════════════════════════
    if (isMockUrl) {
      const cacheKey = `parse:${url}`;
      const cached = await getCached(cacheKey);
      if (cached?.productId && cached?.aiAnalysis?.reviews?.length) {
        if (debug) console.log("[parse] mock cache hit:", cacheKey);
        return res.json(cached);
      }

      // Вызываем AI-сервис (он сам вернёт mock данные)
      const aiAnalysis = await callAiService(url, maxReviews);

      if (!aiAnalysis) {
        const err = new Error("AI-service недоступен или вернул пустой ответ для mock URL");
        err.status = 503;
        throw err;
      }

      // Сохраняем mock товар в БД
      let productId = null;
      try {
        const mockTitle = aiAnalysis.product_title || url;
        const product = await createOrGetProduct(url, mockTitle, null, {
          images: [],
          sellers: [],
          characteristics: [],
          selectedOptions: [],
          description: `Тестовый товар для NLP-анализа (${url})`
        });
        productId = product.id;

        await saveSnapshot(product.id, {
          price: null,
          rating: null,
          sellers_count: 0,
          top_seller_name: null,
          top_seller_price: null
        });

        await saveReviewsToDB(productId, aiAnalysis);

        const responseData = {
          productId,
          product: {
            title: mockTitle,
            url,
            price: null,
            rating: null,
            description: `Тестовый товар для демонстрации NLP-анализа отзывов`,
            characteristics: [],
            productCode: null,
            selectedOptions: []
          },
          sellers: [],
          images: [],
          aiAnalysis
        };
        await setCached(cacheKey, responseData, 3600);
        return res.json(responseData);
      } catch (dbErr) {
        console.error("[parse] mock DB save failed:", dbErr.message);
        return res.json({
          productId: null,
          product: {
            title: aiAnalysis.product_title || url,
            url,
            price: null,
            rating: null,
            description: "Тестовый товар",
            characteristics: [],
            productCode: null,
            selectedOptions: []
          },
          sellers: [],
          images: [],
          aiAnalysis
        });
      }
    }

    // ═══════════════════════════════════════════════════════
    // ПУТЬ Б: РЕАЛЬНЫЙ KASPI URL — полный парсинг
    // ═══════════════════════════════════════════════════════

    // 2. Парсим URL через стандартный конструктор URL
    let parsedUrl;
    try {
      parsedUrl = new URL(url);
    } catch {
      const err = new Error("Invalid URL format");
      err.status = 422;
      throw err;
    }

    // 3. Проверяем домен kaspi.kz
    const host = parsedUrl.hostname.toLowerCase();
    if (!host.endsWith("kaspi.kz")) {
      const err = new Error("URL must be a kaspi.kz product link");
      err.status = 422;
      throw err;
    }

    // 4. Кэш (самовосстанавливающийся: если в кэше нет отзывов, делаем повторный запрос к AI-сервису)
    const cacheKey = `parse:${url}`;
    const cached = await getCached(cacheKey);
    if (cached?.product && cached?.aiAnalysis?.reviews?.length > 0) {
      if (debug) console.log("[parse] cache hit with reviews:", cacheKey);
      return res.json({
        productId: cached.productId || null,
        product: {
          title: cached.product.title,
          url: cached.product.url,
          price: cached.product.price,
          rating: cached.product.rating,
          description: cached.product.description,
          characteristics: cached.product.characteristics || [],
          productCode: cached.product.productCode || null,
          selectedOptions: cached.product.selectedOptions || []
        },
        sellers: (cached.sellers || cached.product.sellers || []).slice(0, 10),
        images: cached.images || [],
        aiAnalysis: cached.aiAnalysis
      });
    }

    // 5. Парсим страницу товара (Puppeteer) или загружаем существующий, если он есть
    let parsed = null;
    let images = [];
    let productId = null;
    
    if (cached?.product) {
      parsed = cached.product;
      images = cached.images || [];
      productId = cached.productId || null;
      if (debug) console.log("[parse] reusing cached product data to retry reviews scrape");
    } else {
      parsed = await parseKaspiProduct(url);
      if (debug) {
        console.log("[parse] title parsed:", parsed.title);
      }
      images = await uploadImagesFromUrls(parsed.images, parsed.title);
    }

    // 6. Сохраняем/обновляем в БД
    try {
      const imageUrl = images.length > 0 ? images[0].url : null;
      const imageUrls = images.map((img) => img.url);
      const product = await createOrGetProduct(url, parsed.title, imageUrl, {
        images: imageUrls,
        sellers: parsed.sellers || [],
        characteristics: parsed.characteristics || [],
        selectedOptions: parsed.selectedOptions || [],
        description: parsed.description || null
      });
      productId = product.id;

      await saveSnapshot(product.id, {
        price: parsed.price,
        rating: parsed.rating ? parseFloat(parsed.rating) : null,
        sellers_count: parsed.sellers?.length || 0,
        top_seller_name: parsed.sellers?.[0]?.name || null,
        top_seller_price: parsed.sellers?.[0]?.price || null
      });
    } catch (dbErr) {
      console.error("[parse] DB save/update failed:", dbErr.message);
    }

    // 7. Повторно вызываем AI-сервис для сбора отзывов
    let aiAnalysis = null;
    aiAnalysis = await callAiService(url, maxReviews);
    
    if (aiAnalysis && productId) {
      await saveReviewsToDB(productId, aiAnalysis);
    }

    // Обновляем кэш
    await setCached(cacheKey, {
      product: parsed,
      sellers: parsed.sellers.slice(0, 10),
      images,
      productId,
      aiAnalysis
    }, 3600);

    // 8. Ответ
    res.json({
      productId,
      product: {
        title: parsed.title,
        url: parsed.url,
        price: parsed.price,
        rating: parsed.rating,
        description: parsed.description,
        characteristics: parsed.characteristics || [],
        productCode: parsed.productCode || null,
        selectedOptions: parsed.selectedOptions || []
      },
      sellers: parsed.sellers.slice(0, 10),
      images,
      aiAnalysis
    });

  } catch (err) {
    if (process.env.DEBUG === "true") {
      console.error("[parse] error:", err);
    }
    next(err);
  }
});

module.exports = router;
