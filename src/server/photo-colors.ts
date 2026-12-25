import { inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { productImageColors } from "@/db/schema";

// Support existing stores before the first admin save applies migration 0004.
export async function preparePhotoColors() {
  await db.run(sql`CREATE TABLE IF NOT EXISTS product_image_colors (
    image_id TEXT PRIMARY KEY NOT NULL REFERENCES product_images(id) ON DELETE CASCADE,
    color TEXT NOT NULL
  )`);
}

export async function photoColors(ids: string[]) {
  const colors = new Map<string, string>();
  if (!ids.length) return colors;
  try {
    const rows = await db.select().from(productImageColors).where(inArray(productImageColors.imageId, ids));
    for (const row of rows) colors.set(row.imageId, row.color);
  } catch (error) {
    if (!/no such table: (main\.)?product_image_colors/i.test(String(error) + String((error as Error)?.cause))) throw error;
  }
  return colors;
}
