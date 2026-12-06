CREATE TABLE IF NOT EXISTS hero_banners (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  cta_text TEXT NOT NULL DEFAULT 'Shop Now',
  cta_link TEXT NOT NULL DEFAULT '/shop',
  badge_text TEXT,
  desktop_image_url TEXT NOT NULL,
  mobile_image_url TEXT,
  is_active INTEGER NOT NULL DEFAULT 0,
  display_order INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS hero_banners_active_idx ON hero_banners (is_active);
CREATE INDEX IF NOT EXISTS hero_banners_order_idx ON hero_banners (display_order);
