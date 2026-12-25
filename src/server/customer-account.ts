import { photoColors } from "./photo-colors";
import { colorPhotoIndex } from "@/lib/product-colors";
import { productColors, lineKey } from "@/lib/product-colors";
import { and, eq, desc, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { customers, orders, savedBags, productVariants } from "@/db/schema";
import { productIsAvailableInMarket } from "@/lib/market-visibility";
import { getMarketPricing } from "@/lib/regional-pricing";
import { effectivePrice } from "@/lib/money";
import { cartItemSchema } from "@/lib/validation/checkout";
import type { MarketCode } from "@/lib/market-types";
export async function accountOrders(accountId: string) {
  return db
    .select({
      id: orders.id,
      number: orders.orderNumber,
      status: orders.status,
      payment: orders.paymentStatus,
      total: orders.total,
      currency: orders.currency,
      market: orders.market,
      placed: orders.createdAt,
      updated: orders.updatedAt,
    })
    .from(orders)
    .innerJoin(customers, eq(customers.id, orders.customerId))
    .where(eq(customers.accountId, accountId))
    .orderBy(desc(orders.createdAt));
}
export async function recoverBag(accountId: string, market: MarketCode) {
  const [bag] = await db
    .select()
    .from(savedBags)
    .where(and(eq(savedBags.accountId, accountId), eq(savedBags.market, market)));
  if (!bag) return [];
  return recoverItems(bag.items, market);
}
export async function recoverItems(raw: string, market: MarketCode) {
  const items = cartItemSchema.array().max(50).parse(JSON.parse(raw));
  if (!items.length) return [];
  const rows = await db.query.productVariants.findMany({
    where: inArray(
      productVariants.id,
      items.map((i) => i.variantId),
    ),
    with: { product: { with: { images: { orderBy: (i, { asc }) => [asc(i.sortOrder)] } } } },
  });
  const colors = await photoColors([...new Set(rows.flatMap(row => row.product.images.map(image => image.id)))]);
  return items.flatMap((i) => {
    const v = rows.find((v) => v.id === i.variantId && v.productId === i.productId);
    if (
      !v ||
      v.archived ||
      !v.stock ||
      !v.product.isPublished ||
      !productIsAvailableInMarket(v.product.markets, market)
    )
      return [];
    const options = productColors(v.color);
    const color = i.color ?? (options.length === 1 ? options[0] : null);
    if (color ? !options.includes(color) : options.length > 0) return [];
    const p = v.product,
      price = getMarketPricing(p, market);
    if (!price) return [];
    const images = p.images.map(image => ({ ...image, color: colors.get(image.id) }));
    return [
      {
        productId: p.id,
        variantId: v.id,
        slug: p.slug,
        name: p.name,
        size: v.size,
        color: color || null,
        originalPrice: price.price,
        unitPrice: effectivePrice(price.price, price.salePrice),
        currency: price.currency,
        image: images[colorPhotoIndex(images, color ?? null)]?.url ?? "/placeholder-product.svg",
        quantity: Math.min(i.quantity, v.stock, 20),
        maxStock: Math.min(20, v.stock),
      },
    ];
  });
}

type BagTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type PurchasedLine = { colorSnapshot?: string | null; variantId: string; quantity: number };
export async function clearPurchasedBag(
  tx: BagTransaction,
  accountId: string,
  market: string,
  lines: PurchasedLine[],
) {
  const filter = and(eq(savedBags.accountId, accountId), eq(savedBags.market, market));
  const [saved] = await tx.select().from(savedBags).where(filter);
  if (!saved) return;
  const bag = cartItemSchema.array().safeParse(JSON.parse(saved.items));
  if (!bag.success || bag.data.length !== lines.length) return;
  const quantities = new Map(lines.map((item) => [lineKey({ variantId: item.variantId, color: item.colorSnapshot }), item.quantity]));
  for (const item of bag.data) {
    if (quantities.get(lineKey(item)) !== item.quantity) return;
    quantities.delete(lineKey(item));
  }
  if (!quantities.size) await tx.delete(savedBags).where(filter);
}
