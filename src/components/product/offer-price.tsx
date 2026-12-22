import { effectivePrice, discountLabel, formatPaise } from "@/lib/money";

export function OfferPrice({
  price,
  salePrice,
  currency = "PKR",
  compact = false,
}: {
  price: number;
  salePrice: number | null;
  currency?: string;
  compact?: boolean;
}) {
  const current = effectivePrice(price, salePrice);
  const label = discountLabel(price, salePrice);
  if (!label)
    return (
      <span
        className={
          compact
            ? "text-sm font-bold text-cocoa"
            : "text-2xl font-semibold text-[#914155]"
        }
      >
        {formatPaise(price, currency)}
      </span>
    );
  return (
    <div
      className={
        compact
          ? ""
          : "rounded-xl border border-[#ecc9cc] bg-gradient-to-r from-[#fbe4e3] to-[#fff8f5] px-4 py-3"
      }
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
        <span
          className={
            compact
              ? "text-sm font-bold text-[#8a334c]"
              : "text-2xl font-bold text-[#8a334c]"
          }
        >
          <span className="sr-only">Discounted price </span>
          {formatPaise(current, currency)}
        </span>
        <s
          className={
            compact ? "text-xs text-[#72565a]" : "text-sm text-[#72565a]"
          }
        >
          <span className="sr-only">Original price </span>
          {formatPaise(price, currency)}
        </s>
        {!compact && (
          <span className="rounded-full bg-[#8a334c] px-3 py-1 text-xs font-bold uppercase tracking-wide text-white">
            {label} off
          </span>
        )}
      </div>
      {!compact && (
        <p className="mt-1 text-sm font-medium text-[#763448]">
          You save {formatPaise(price - current, currency)}
        </p>
      )}
    </div>
  );
}
