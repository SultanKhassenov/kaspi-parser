const express = require("express");
const { parseKaspiProduct } = require("../services/parsers");
const { uploadImagesFromUrls } = require("../services/imageStore");
const { createOrGetProduct, saveSnapshot } = require("../services/productService");
const { setCached } = require("../db/redis");

const router = express.Router();

router.post("/parse", async (req, res, next) => {
  try {
    const { url } = req.body || {};
    const debug = process.env.DEBUG === "true";
    if (debug) {
      console.log("[parse] request url:", url);
    }

    // 1. Валидация: проверяем что URL передан и это строка
    if (!url || typeof url !== "string") {
      const err = new Error("Field 'url' is required");
      err.status = 400;
      throw err;
    }

    // 2. Парсим URL через стандартный конструктор URL
    let parsedUrl;
    try {
      parsedUrl = new URL(url);
    } catch {
      const err = new Error("Invalid URL format");
      err.status = 422;
      throw err;
    }

    // 3. Проверяем что это домен kaspi.kz (например: kaspi.kz или m.kaspi.kz)
    const host = parsedUrl.hostname.toLowerCase();
    if (!host.endsWith("kaspi.kz")) {
      const err = new Error("URL must be a kaspi.kz product link");
      err.status = 422;
      throw err;
    }

    // 4. Парсим страницу товара (Puppeteer + fallback стратегии)
    const parsed = await parseKaspiProduct(url);
    if (debug) {
      console.log("[parse] title:", parsed.title);
      console.log("[parse] sellers:", parsed.sellers?.length || 0);
      console.log("[parse] images:", parsed.images?.length || 0);
    }

    // 5. Скачиваем изображения и загружаем в MinIO
    // Возвращает proxy URLs вида /images/kaspi/xxx.jpg
    const images = await uploadImagesFromUrls(parsed.images, parsed.title);
    if (debug) {
      console.log("[parse] uploaded images:", images?.length || 0);
    }

    // 6. Сохраняем товар и снимок в БД
    let productId = null;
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
      
      // Сохраняем снимок состояния
      const snapshot = {
        price: parsed.price,
        rating: parsed.rating ? parseFloat(parsed.rating) : null,
        sellers_count: parsed.sellers?.length || 0,
        top_seller_name: parsed.sellers?.[0]?.name || null,
        top_seller_price: parsed.sellers?.[0]?.price || null
      };
      
      await saveSnapshot(product.id, snapshot);
      
      if (debug) {
        console.log("[parse] saved to DB, product_id:", product.id);
      }
      
      // Кэшируем результат на 1 час
      const cacheKey = `parse:${url}`;
      await setCached(cacheKey, { product: parsed, sellers: parsed.sellers.slice(0, 10), images, productId }, 3600);
      
    } catch (dbErr) {
      // Не падаем если БД недоступна, просто логируем
      console.error("[parse] DB save failed:", dbErr.message);
    }

    // 7. Формируем ответ: первые 10 продавцов + данные товара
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
      images
    });
  } catch (err) {
    if (process.env.DEBUG === "true") {
      console.error("[parse] error:", err);
    }
    next(err);
  }
});

module.exports = router;
