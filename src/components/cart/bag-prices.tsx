import {
  bagPricing,
  originalUnit,
  priceRows,
  type BagCoupon,
  type PricedLine,
} from "@/lib/bag-pricing";
import { formatPaise } from "@/lib/money";
import { OfferPrice } from "@/components/product/offer-price";

export function UnitOffer({
  line,
  currency,
}: {
  line: PricedLine;
  currency: string;
}) {
  const original = originalUnit(line);
  if (original === line.unitPrice) return null;
  return (
    <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
      <OfferPrice
        compact
        price={original}
        salePrice={line.unitPrice}
        currency={currency}
      />
      {line.quantity > 1 && (
        <span className="text-xs text-[#72565a]">each</span>
      )}
    </div>
  );
}

export function BagPrices({
  lines,
  currency,
  coupon,
}: {
  lines: PricedLine[];
  currency: string;
  coupon?: BagCoupon;
}) {
  return (
    <dl aria-live="polite" className="grid gap-1.5 text-sm tabular-nums">
      {priceRows(bagPricing(lines), currency, coupon).map(([label, value]) => (
        <div
          key={label}
          className={
            label === "Total savings"
              ? "my-1 flex justify-between gap-2 rounded-lg border border-[#ecc9cc] bg-gradient-to-r from-[#fbe4e3] to-[#fff8f5] px-3 py-2 font-semibold text-[#8a334c]"
              : "flex justify-between gap-2 text-espresso"
          }
        >
          <dt>{label}</dt>
          <dd
            className={
              label === "Original subtotal" ? "line-through" : "font-medium"
            }
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function LineTotal({
  line,
  currency,
}: {
  line: PricedLine;
  currency: string;
}) {
  if (line.quantity === 1 && originalUnit(line) > line.unitPrice) return null;
  return (
    <span className="text-sm font-medium tabular-nums">
      {formatPaise(line.unitPrice * line.quantity, currency)}
    </span>
  );
}
