"use client";
import { finishGuestSync } from "@/lib/guest-client";
import { useState } from "react";
import { CheckoutChoice } from "./checkout-choice";
import { useCartStore, cartSubtotal } from "@/lib/cart-store";
import { formatPaise } from "@/lib/money";
export function CardCheckout({
  currency,
  shipping,
  whatsappNumber,
}: {
  whatsappNumber: string;
  currency: string;
  shipping: number;
}) {
  const lines = useCartStore((s) => s.lines);
  const [code, setCode] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function pay() {
    setBusy(true);
    setError("");
    try {
      const items = lines.map(({ productId, variantId, quantity }) => ({ productId, variantId, quantity }));
      const signature = JSON.stringify([items, currency, code.trim().toUpperCase()]);
      const old = JSON.parse(sessionStorage.getItem("card-attempt") || "null");
      const key =
        old?.signature === signature && Date.now() - old.time < 3600000 ? old.key : crypto.randomUUID();
      sessionStorage.setItem(
        "card-attempt",
        JSON.stringify({ key, signature, time: old?.key === key ? old.time : Date.now() }),
      );
      await finishGuestSync();
      const res = await fetch("/api/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, items, couponCode: code.trim().toUpperCase() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      sessionStorage.setItem("bb-hosted-bag", JSON.stringify({ number: data.number, items }));
      window.location.assign(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout unavailable.");
      setBusy(false);
    }
  }
  return (
    <CheckoutChoice
      pricing={{ deliveryFee: shipping, freeDeliveryAbove: null, codAdvancePercent: 0 }}
      international
      number={whatsappNumber}
      currency={currency}
    >
      <section className="my-6 grid gap-3 rounded-xl border p-5">
        <h2 className="text-xl">Pay by card</h2>
        <p>
          Bag {formatPaise(cartSubtotal(lines), currency)} · Delivery {formatPaise(shipping, currency)}.
          Confirm the shipping address, coupon-adjusted total and tax on the payment page.
        </p>
        <label>
          Coupon (optional){" "}
          <input className="border p-2" value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        <button
          type="button"
          className="boutique-action p-3"
          disabled={busy || !lines.length || lines.some((l) => (l.currency ?? "PKR") !== currency)}
          onClick={pay}
        >
          Continue to secure payment
        </button>
        <p role="status">{error}</p>
      </section>
    </CheckoutChoice>
  );
}
