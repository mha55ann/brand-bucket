"use client";

import { lineKey } from "@/lib/product-colors";
import { BagPrices, UnitOffer, LineTotal } from "@/components/cart/bag-prices";
import { guestBag } from "@/lib/guest-client";
import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { useCartStore, cartSubtotal } from "@/lib/cart-store";
import { quoteOrder } from "@/lib/order-pricing";
import { buildWhatsappUrl, whatsappBagSummary } from "@/lib/whatsapp";

export function CheckoutChoice({
  number,
  currency,
  children,
  pricing,
  codEnabled = false,
  coupon,
  international = false,
}: {
  number: string;
  currency: string;
  children: React.ReactNode;
  pricing: Parameters<typeof quoteOrder>[2];
  codEnabled?: boolean;
  coupon?: { code: string; discount: number };
  international?: boolean;
}) {
  const lines = useCartStore((state) => state.lines);
  const [web, setWeb] = useState(false);
  useEffect(() => {
    if (lines.length) void guestBag("checkout", lines, currency);
  }, [lines, currency]);
  const phone = number.replace(/\D/g, "");
  if (!/^\d{7,15}$/.test(phone) || !lines.length) return <>{children}</>;
  if (web)
    return (
      <>
        <div className="mb-6 text-center text-sm">
          <p>Website checkout · No account required</p>
          <button
            className="mt-2 text-lagoon underline underline-offset-4"
            type="button"
            onClick={() => setWeb(false)}
          >
            Change checkout method
          </button>
        </div>
        {children}
      </>
    );
  const items = lines.map((line) =>
    [line.quantity + " × " + line.name, line.size, line.color].filter(Boolean).join(" · "),
  );
  const net = cartSubtotal(lines) - (coupon?.discount ?? 0);
  const { message, deliveryCharges } = whatsappBagSummary(
    lines,
    typeof window === "undefined" ? "https://brand-bucket-orcin.vercel.app" : window.location.origin,
    currency,
    quoteOrder(net, "STANDARD", pricing),
    codEnabled ? quoteOrder(net, "COD", pricing) : undefined,
    coupon,
    international,
  );

  return (
    <>
      <section className="boutique-panel mx-auto mb-6 grid max-w-xl gap-4 p-5 sm:p-7">
        <h2 className="font-display text-2xl">Your bag</h2>
        <ul className="grid gap-3 text-sm">
          {items.map((item, i) => (
            <li key={lineKey(lines[i]!)} className="flex flex-wrap items-baseline justify-between gap-1">
              <div>{item}<UnitOffer line={lines[i]!} currency={currency} /></div>
              <LineTotal line={lines[i]!} currency={currency} />
            </li>
          ))}
        </ul>
        <BagPrices lines={lines} currency={currency} coupon={coupon} />
        <dl className="grid gap-1.5 border-t border-cocoa/15 pt-3 text-sm">
          {deliveryCharges.map(([label, value]) => (
            <div
              key={label}
              className={`flex justify-between gap-3 ${/total/i.test(label) && label !== "Subtotal" ? "font-semibold text-cocoa" : "text-espresso"}`}
            >
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <a
          onClick={() => void guestBag("whatsapp", lines, currency)}
          href={buildWhatsappUrl(phone, message)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 rounded-sm bg-[#166744] px-4 py-3.5 text-sm font-semibold text-white hover:bg-[#105136]"
        >
          <MessageCircle size={18} /> Order on WhatsApp
        </a>
        <p className="text-center text-sm text-espresso">
          Tap Send in WhatsApp to request your order. We’ll confirm delivery and payment in chat.
        </p>
        <button
          type="button"
          onClick={() => {
            void guestBag("checkout", lines, currency);
            setWeb(true);
          }}
          className="boutique-action px-4 py-3.5 text-sm font-semibold"
        >
          Checkout on website
        </button>
        <p className="text-center text-sm text-espresso">No account needed.</p>
      </section>
    </>
  );
}
