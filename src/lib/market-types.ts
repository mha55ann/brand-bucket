export const MARKETS = {
  PK: { code: "PK", name: "Pakistan", currency: "PKR", locale: "en-PK" },
  UK: { code: "UK", name: "United Kingdom", currency: "GBP", locale: "en-GB" },
  US: { code: "US", name: "United States", currency: "USD", locale: "en-US" },
} as const;
export type MarketCode = keyof typeof MARKETS;

export const MARKET_COOKIE = "brand_bucket_market";
export function isMarketCode(value: unknown): value is MarketCode {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(MARKETS, value);
}
