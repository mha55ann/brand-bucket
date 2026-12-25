CREATE TABLE IF NOT EXISTS product_image_colors (
  image_id TEXT PRIMARY KEY NOT NULL REFERENCES product_images(id) ON DELETE CASCADE,
  color TEXT NOT NULL
);
