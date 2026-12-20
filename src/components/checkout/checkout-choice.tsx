"use client";

import { guestBag } from "@/lib/guest-client";
import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { useCartStore, cartSubtotal } from "@/lib/cart-store";
import { formatPaise } from "@/lib/money";
import { buildWhatsappUrl } from "@/lib/whatsapp";

export function CheckoutChoice({
  number,
  currency,
  children,
}: {
  number: string;
  currency: string;
  children: React.ReactNode;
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
  const subtotal = formatPaise(cartSubtotal(lines), currency);
  const message = [
    "Hi Brand Bucket! I’d like to order these items:",
    ...items,
    "Bag subtotal: " + subtotal,
    "Could you confirm availability and the total with delivery?",
  ].join("\n");

  return (
    <>
      <section className="boutique-panel mx-auto mb-6 grid max-w-xl gap-4 p-5 sm:p-7">
        <h2 className="font-display text-2xl">Your bag</h2>
        <ul className="grid gap-2 text-sm">
          {items.map((item, i) => (
            <li key={lines[i]!.variantId}>{item}</li>
          ))}
        </ul>
        <p className="flex justify-between border-t border-cocoa/15 pt-3">
          Subtotal <strong>{subtotal}</strong>
        </p>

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
