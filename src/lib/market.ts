import { cookies } from "next/headers";
import { MARKET_COOKIE, isMarketCode, type MarketCode } from "@/lib/market-types";
export { productIsAvailableInMarket } from "@/lib/market-visibility";
export { MARKETS, MARKET_COOKIE, isMarketCode } from "@/lib/market-types";
export type { MarketCode } from "@/lib/market-types";

export async function getCurrentMarket(): Promise<MarketCode> {
  const jar = await cookies();
  const value = jar.get(MARKET_COOKIE)?.value;
  return isMarketCode(value) ? value : "PK";
}
