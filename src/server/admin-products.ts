import { preparePhotoColors } from "./photo-colors";
import { db } from "@/db/client";
import { auditLogs, orderItems, products, productImages, productImageColors, productVariants } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createId } from "@/lib/id";
import type { ProductInput } from "@/lib/validation/product";

/**
 * Creates or fully replaces a product's images and variants inside a
 * transaction. Variant SKUs must stay globally unique (enforced by the DB
 * unique index) — callers see a clear error if they collide.
 */
export async function upsertProduct(input: ProductInput, existingId?: string, actorId?: string | null) {
  if (input.images.some(image => image.color)) await preparePhotoColors();
  return db.transaction(async (tx) => {
    const values = {
      name: input.name,
      brand: input.brand || null,
      slug: input.slug,
      description: input.description,
      shortDescription: input.shortDescription || null,
      sku: input.sku || `BB-P-${createId().toUpperCase()}`,
      gender: input.gender,
      collection: input.collection || null,
      markets: JSON.stringify(input.markets),
      fabric: input.fabric || null,
      careInstructions: input.careInstructions || null,
      price: input.price,
      salePrice: input.salePrice || null,
      regionalPrices: JSON.stringify(input.regionalPrices),
      categoryId: input.categoryId,
      tags: input.tags || null,
      seoTitle: input.seoTitle || null,
      seoDesc: input.seoDesc || null,
      isFeatured: input.isFeatured,
      isTrending: input.isTrending,
      isBestseller: input.isBestseller,
      isNewArrival: input.isNewArrival,
      isPublished: input.isPublished,
    };

    let productId = existingId;
    if (existingId) {
      const updated = await tx.update(products).set(values).where(eq(products.id, existingId));
      if (!updated.rowsAffected) throw new Error("Product no longer exists");
    } else {
      const [created] = await tx.insert(products).values(values).returning();
      productId = created!.id;
    }

    // Batch writes so a large gallery does not require a remote round trip per photo.
    if (existingId) await tx.delete(productImages).where(eq(productImages.productId, existingId));
    const photos = input.images.map((img, sortOrder) => ({
      id: createId(), productId: productId!, url: img.url, altText: img.altText || "",
      sortOrder, isThumbnail: sortOrder === 0,
    }));
    if (photos.length) await tx.insert(productImages).values(photos);
    const assignments = input.images.flatMap((img, index) =>
      img.color ? [{ imageId: photos[index]!.id, color: img.color }] : []
    );
    if (assignments.length) await tx.insert(productImageColors).values(assignments);

    const existingVariants = existingId
      ? await tx.select().from(productVariants).where(eq(productVariants.productId, productId!))
      : [];
    const submittedVariantIds = new Set(input.variants.map((variant) => variant.id).filter(Boolean));

    for (const variant of existingVariants) {
      if (!variant.archived && !submittedVariantIds.has(variant.id)) {
        const referenced = await tx.select({ id: orderItems.id }).from(orderItems)
          .where(eq(orderItems.variantId, variant.id)).limit(1);
        if (referenced.length) await tx.update(productVariants).set({archived:true}).where(eq(productVariants.id,variant.id));
        if (referenced.length === 0) {
          await tx.delete(productVariants).where(eq(productVariants.id, variant.id));
        }
      }
    }

    const additions: (typeof productVariants.$inferInsert)[] = [];
    for (const v of input.variants) {
      const values = {
        productId: productId!, size: v.size || null, color: v.color || null,
        sku: v.sku || `BB-V-${createId().toUpperCase()}`, stock: v.stock, lowStockThreshold: v.lowStockThreshold,
      };
      if (v.id && existingVariants.some((variant) => variant.id === v.id)) {
        const current = existingVariants.find(row=>row.id===v.id)!;
        if (v.originalStock !== current.stock) throw new Error("Inventory changed. Reload before saving.");
        await tx.update(productVariants).set(values).where(eq(productVariants.id, v.id));
      } else {
        additions.push(values);
      }
    }

    for (let i = 0; i < additions.length; i += 50) {
      await tx.insert(productVariants).values(additions.slice(i, i + 50));
    }
    if (actorId !== undefined) {
      await tx.insert(auditLogs).values({
        actorId, action: existingId ? "PRODUCT_UPDATED" : "PRODUCT_CREATED",
        entity: "Product", entityId: productId!,
      });
    }
    return productId!;
  });
}
