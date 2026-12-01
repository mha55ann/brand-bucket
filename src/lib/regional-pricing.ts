import type { MarketCode } from "@/lib/market-types";

export interface RegionalPrice { price: number; salePrice?: number }
export interface RegionalPrices { UK?: RegionalPrice; US?: RegionalPrice }

export function getMarketPricing<T extends { price: number; salePrice: number | null; regionalPrices?: string | null }>(product: T, market: MarketCode) {
  if (market === "PK") return { price: product.price, salePrice: product.salePrice, currency: "PKR" as const };
  try {
    const prices = JSON.parse(product.regionalPrices || "{}") as RegionalPrices;
    const regional = prices[market];
    if (!regional || !Number.isInteger(regional.price) || regional.price <= 0) return null;
    return { price: regional.price, salePrice: regional.salePrice ?? null, currency: market === "UK" ? "GBP" as const : "USD" as const };
  } catch { return null; }
}
