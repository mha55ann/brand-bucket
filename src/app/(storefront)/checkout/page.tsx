import { cardShipping } from "@/server/card-market";
import { CardCheckout } from "@/components/checkout/card-checkout";
import { MARKETS } from "@/lib/market-types";
import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { getCurrentMarket } from "@/lib/market";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const [settings, market] = await Promise.all([getSettings(), getCurrentMarket()]);

  const shipping = market === "PK" ? null : cardShipping(market);
  return (
    <div className="container-luxe boutique-checkout max-w-6xl py-10 sm:py-14">
      <p className="eyebrow text-center">Checkout</p>
      <h1 className="script text-center mt-2 mb-8">Complete Your Order</h1>
      {shipping !== null && (
        <CardCheckout
          whatsappNumber={settings.whatsappNumber}
          currency={MARKETS[market].currency}
          shipping={shipping}
        />
      )}
      {market !== "PK" ? (
        shipping !== null ? null : (
          <div className="rounded-2xl border border-cocoa/10 bg-sand/40 p-8 text-center">
            <h2 className="font-display text-2xl">International checkout is not open yet</h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-cocoa/65">
              You can browse products available in your selected market. We are still setting up delivery,
              taxes and payment options for this country. Please switch to Pakistan to place an order for now.
            </p>
            <Link
              href="/shop"
              className="mt-6 inline-flex boutique-action px-6 py-3 text-sm text-parchment hover:bg-lagoon"
            >
              Continue browsing
            </Link>
          </div>
        )
      ) : (
        <CheckoutForm
          whatsappNumber={settings.whatsappNumber}
          deliveryFee={settings.deliveryFee}
          freeDeliveryAbove={settings.freeDeliveryAbove}
          codEnabled={settings.codEnabled}
          codAdvancePercent={settings.codAdvancePercent}
          currency={MARKETS[market].currency}
        />
      )}
    </div>
  );
}
