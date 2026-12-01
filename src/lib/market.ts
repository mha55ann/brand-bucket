import { cookies } from "next/headers";

export const MARKET_COOKIE = "brand_bucket_market";
export const MARKETS = {
  PK: { code: "PK", name: "Pakistan", currency: "PKR", locale: "en-PK" },
  UK: { code: "UK", name: "United Kingdom", currency: "GBP", locale: "en-GB" },
  US: { code: "US", name: "United States", currency: "USD", locale: "en-US" },
} as const;
export type MarketCode = keyof typeof MARKETS;

export function isMarketCode(value: unknown): value is MarketCode {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(MARKETS, value);
}

export async function getCurrentMarket(): Promise<MarketCode> {
  const jar = await cookies();
  const value = jar.get(MARKET_COOKIE)?.value;
  return isMarketCode(value) ? value : "PK";
}

export function productIsAvailableInMarket(markets: string | null | undefined, market: MarketCode) {
  try {
    const parsed: unknown = JSON.parse(markets || '["PK"]');
    return Array.isArray(parsed) && parsed.includes(market);
  } catch {
    return market === "PK";
  }
}
