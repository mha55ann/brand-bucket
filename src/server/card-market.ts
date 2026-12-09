import type { MarketCode } from "@/lib/market-types";
export function cardShipping(market: MarketCode): number | null {
  const enabled = (process.env.STRIPE_CHECKOUT_MARKETS || "").split(",").map((x) => x.trim());
  const fee = process.env["SHIPPING_" + market + "_MINOR"];
  if (
    !enabled.includes(market) ||
    !process.env.STRIPE_SECRET_KEY ||
    !process.env.STRIPE_WEBHOOK_SECRET ||
    !process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") ||
    !fee ||
    !/^\d{1,8}$/.test(fee)
  )
    return null;
  return Number(fee);
}
