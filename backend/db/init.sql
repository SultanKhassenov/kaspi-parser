-- Инициализация базы данных для Kaspi Parser

-- Таблица товаров
CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  url TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  image_url TEXT,
  images JSONB DEFAULT '[]'::jsonb,
  sellers JSONB DEFAULT '[]'::jsonb,
  characteristics JSONB DEFAULT '[]'::jsonb,
  selected_options JSONB DEFAULT '[]'::jsonb,
  description TEXT,
  is_tracking BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Индекс для быстрого поиска по URL
CREATE INDEX IF NOT EXISTS idx_products_url ON products(url);
CREATE INDEX IF NOT EXISTS idx_products_tracking ON products(is_tracking) WHERE is_tracking = true;

-- Таблица снимков состояния товара
CREATE TABLE IF NOT EXISTS product_snapshots (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  price INTEGER,
  rating DECIMAL(3,1),
  sellers_count INTEGER,
  top_seller_name TEXT,
  top_seller_price INTEGER,
  scraped_at TIMESTAMP DEFAULT NOW()
);

-- Индексы для быстрых запросов по времени
CREATE INDEX IF NOT EXISTS idx_snapshots_product_time ON product_snapshots(product_id, scraped_at DESC);
CREATE INDEX IF NOT EXISTS idx_snapshots_scraped_at ON product_snapshots(scraped_at);

-- Таблица настроек пользователя (регион)
CREATE TABLE IF NOT EXISTS user_preferences (
  id SERIAL PRIMARY KEY,
  user_id TEXT UNIQUE DEFAULT 'default',
  selected_city TEXT,
  city_code TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Вставляем дефолтную настройку
INSERT INTO user_preferences (user_id, selected_city, city_code) 
VALUES ('default', 'Алматы', '750000000') 
ON CONFLICT (user_id) DO NOTHING;

-- Функция для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Триггеры для автообновления updated_at
CREATE TRIGGER update_products_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_preferences_updated_at
  BEFORE UPDATE ON user_preferences
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Таблица отзывов для системы ReviewScan
CREATE TABLE IF NOT EXISTS product_reviews (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  rating INTEGER NOT NULL,
  text TEXT,
  date TEXT,
  sentiment TEXT DEFAULT 'neutral', -- 'positive', 'neutral', 'negative'
  flags JSONB DEFAULT '[]'::jsonb, -- ['duplicate_text', 'rating_mismatch', 'too_short']
  created_at TIMESTAMP DEFAULT NOW()
);

-- Индекс для быстрой выборки отзывов по ID товара
CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON product_reviews(product_id);
