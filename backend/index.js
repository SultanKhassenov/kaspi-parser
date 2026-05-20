/**
 * Точка входа backend: инициализация сервисов, роутов и запуск сервера.
 */
const path = require("path");
const fs = require("fs");
const dotenv = require("dotenv");
const express = require("express");
const parseRoute = require("./routes/parse");
const productsRoute = require("./routes/products");
const aiRoute = require("./routes/ai");
const schedulerRoute = require("./routes/scheduler");
const preferencesRoute = require("./routes/preferences");
const trackingRoute = require("./routes/tracking");
const imageProxyRoute = require("./routes/imageProxy");
const { ensureBucket } = require("./services/minioClient");
const { pool, testConnection: testPostgres } = require("./db/postgres");
const { connectRedis } = require("./db/redis");
const { initScheduler } = require("./services/scheduler");

const envLocalPath = path.join(__dirname, "..", ".env.local");
const envPath = path.join(__dirname, "..", ".env");

if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath });
}
dotenv.config({ path: envPath });

const PORT = process.env.PORT || 3000;

async function main() {
  // Инициализация PostgreSQL
  console.log("[Startup] Connecting to PostgreSQL...");
  const pgConnected = await testPostgres();
  if (!pgConnected) {
    console.warn("[Startup] PostgreSQL connection failed, continuing anyway...");
  } else {
    try {
      await pool.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]'::jsonb");
      await pool.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS sellers JSONB DEFAULT '[]'::jsonb");
      await pool.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS characteristics JSONB DEFAULT '[]'::jsonb");
      await pool.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS selected_options JSONB DEFAULT '[]'::jsonb");
      await pool.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS description TEXT");
      
      // Создаем таблицу отзывов, если она отсутствует
      await pool.query(`
        CREATE TABLE IF NOT EXISTS product_reviews (
          id SERIAL PRIMARY KEY,
          product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
          author TEXT NOT NULL,
          rating INTEGER NOT NULL,
          text TEXT,
          date TEXT,
          sentiment TEXT DEFAULT 'neutral',
          flags JSONB DEFAULT '[]'::jsonb,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await pool.query("CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON product_reviews(product_id)");
      
      console.log("[Startup] Product extras columns and product_reviews table ensured");
    } catch (err) {
      console.warn("[Startup] Failed to ensure product columns:", err.message);
    }
  }

  // Инициализация Redis
  console.log("[Startup] Connecting to Redis...");
  const redisConnected = await connectRedis();
  if (!redisConnected) {
    console.warn("[Startup] Redis connection failed, continuing anyway...");
  }

  // Инициализация MinIO
  console.log("[Startup] Checking MinIO bucket...");
  try {
    await ensureBucket();
  } catch (err) {
    console.warn("[Startup] MinIO not available. Image upload will fail until MinIO is ready.");
    console.warn(err.message || err);
  }

  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // Request logger
  app.use((req, res, next) => {
    console.log(`[Express] ${req.method} ${req.url}`);
    next();
  });

  // CORS (для локальной разработки)
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }
    next();
  });
  
  app.get("/health", (req, res) => res.json({ ok: true }));
  app.use("/api", parseRoute);
  app.use("/api", productsRoute);
  app.use("/api", aiRoute);
  app.use("/api", schedulerRoute);
  app.use("/api", preferencesRoute);
  app.use("/api", trackingRoute);
  app.use("/images", imageProxyRoute);

  // Раздача frontend сборки в продакшене
  const frontendPath = path.join(__dirname, "..", "frontend", "dist");
  app.use(express.static(frontendPath));

  // SPA fallback - все неизвестные маршруты отдают index.html
  app.get("*", (req, res, next) => {
    // Пропускаем запросы к API и статическим файлам
    if (req.path.startsWith('/api') || req.path.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf)$/)) {
      return next();
    }
    res.sendFile(path.join(frontendPath, "index.html"));
  });

  app.use((err, req, res, next) => {
    const status = err.status || 500;
    console.error(`[Express Error] ${req.method} ${req.url} - ${status} - ${err.message}`, err.stack || err);
    res.status(status).json({ error: err.message || "Internal error" });
  });

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    
    // Запускаем планировщик
    initScheduler();
  });
}

main().catch((err) => {
  console.error("Failed to start:", err);
  process.exit(1);
});
