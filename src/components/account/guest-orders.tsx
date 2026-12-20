"use client";
import { useEffect, useState } from "react";
import { guestRequest } from "@/lib/guest-client";
import { formatPaise } from "@/lib/money";
import { useCartStore } from "@/lib/cart-store";

type Summary = { number: string; status: string; payment: string; total: number; currency: string };
export function GuestOrders() {
  const [orders, setOrders] = useState<Summary[]>([]);
  const [message, setMessage] = useState("");
  useEffect(() => {
    guestRequest("orders")
      .then((data) => setOrders(data.orders ?? []))
      .catch(() => setMessage("Unable to load guest orders. Refresh to try again."));
  }, []);
  return (
    <section className="boutique-panel mx-auto grid w-full max-w-md gap-3 p-6 sm:p-8">
      <h2 className="font-display text-2xl">Guest orders</h2>
      <p className="text-sm text-espresso">
        Website orders from this browser appear here for 30 days. Check WhatsApp for orders arranged in chat.
      </p>
      {orders.map((o) => (
        <div key={o.number} className="border-t border-cocoa/10 pt-3">
          <p className="flex justify-between gap-2">
            <span>{o.number}</span>
            <span>{formatPaise(o.total, o.currency)}</span>
          </p>
          <p className="mt-1 text-sm text-espresso">
            {o.status.replaceAll("_", " ")} · Payment {o.payment.replaceAll("_", " ")}
          </p>
        </div>
      ))}
      <button
        type="button"
        className="justify-self-start text-sm underline"
        onClick={async () => {
          if (
            !window.confirm(
              "Clear this bag, saved details and guest order access on this browser? Placed orders will remain with the store.",
            )
          )
            return;
          try {
            const response = await guestRequest("forget");
            if (response.signed) throw Error();
            useCartStore.getState().clear();
            setOrders([]);
            setMessage("Guest data cleared on this browser.");
          } catch {
            setMessage("Unable to clear guest data. Please retry.");
          }
        }}
      >
        Forget this browser
      </button>
      <p role="status" className="text-sm">
        {message}
      </p>
    </section>
  );
}
