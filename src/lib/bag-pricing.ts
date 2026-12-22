import { formatPaise } from "./money";

export type PricedLine = {
  originalPrice?: number;
  unitPrice: number;
  quantity: number;
};
export type BagCoupon = { code: string; discount: number };

export function originalUnit(line: PricedLine) {
  const price = line.originalPrice;
  return price != null && Number.isSafeInteger(price) && price > line.unitPrice
    ? price
    : line.unitPrice;
}

export function bagPricing(lines: PricedLine[]) {
  let subtotal = 0,
    savings = 0;
  for (const line of lines) {
    subtotal += line.unitPrice * line.quantity;
    savings += (originalUnit(line) - line.unitPrice) * line.quantity;
  }
  return { subtotal, savings };
}

// The subtotal already reflects sale prices. Savings are informational only.
export function priceRows(
  { subtotal, savings }: ReturnType<typeof bagPricing>,
  currency: string,
  coupon?: BagCoupon,
) {
  const money = (amount: number) => formatPaise(amount, currency);
  const rows: [string, string][] = [];
  if (savings) rows.push(["Original subtotal", money(subtotal + savings)]);
  rows.push([savings ? "Discounted subtotal" : "Subtotal", money(subtotal)]);
  if (coupon?.discount) {
    rows.push([
      coupon.code ? "Coupon (" + coupon.code + ")" : "Coupon",
      "-" + money(coupon.discount),
    ]);
    rows.push(["After coupon", money(subtotal - coupon.discount)]);
  }
  const totalSaved = savings + (coupon?.discount ?? 0);
  if (totalSaved > 0) rows.push(["Total savings", money(totalSaved)]);
  return rows;
}
