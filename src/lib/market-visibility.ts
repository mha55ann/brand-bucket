import type { MarketCode } from "@/lib/market-types";

export function productIsAvailableInMarket(markets: string | null | undefined, market: MarketCode) {
  try {
    const parsed: unknown = JSON.parse(markets || '["PK"]');
    return Array.isArray(parsed) && parsed.includes(market);
  } catch {
    return market === "PK";
  }
}
