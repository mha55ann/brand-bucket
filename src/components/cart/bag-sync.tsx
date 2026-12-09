"use client";
import { useEffect } from "react";
import { useCartStore, type CartLine } from "@/lib/cart-store";
export function BagSync({ currency }: { currency: string }) {
  useEffect(() => {
    let active = true,
      signed = false,
      timer: ReturnType<typeof setTimeout> | undefined;
    let queue = Promise.resolve();
    function save(lines: CartLine[]) {
      if (!signed || lines.some((l) => (l.currency ?? "PKR") !== currency)) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        queue = queue
          .then(async () => {
            if (active && signed)
              await fetch("/api/customer/account", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  currency,
                  items: lines.map(({ productId, variantId, quantity }) => ({
                    productId,
                    variantId,
                    quantity,
                  })),
                }),
              });
          })
          .catch(() => {});
      }, 300);
    }
    async function check() {
      try {
        const res = await fetch("/api/customer/session", { cache: "no-store" });
        signed = active && (await res.json()).authenticated;
        if (signed && useCartStore.getState().lines.length) {
          const result = await fetch("/api/customer/account", { cache: "no-store" });
          if (result.ok && !(await result.json()).bag.length) save(useCartStore.getState().lines);
        }
      } catch {
        signed = false;
      }
    }
    function logout() {
      signed = false;
      clearTimeout(timer);
    }
    void check();
    window.addEventListener("bb-account-login", check);
    window.addEventListener("bb-account-logout", logout);
    const stop = useCartStore.subscribe((state, old) => {
      if (state.lines !== old.lines) save(state.lines);
    });
    return () => {
      active = false;
      clearTimeout(timer);
      stop();
      window.removeEventListener("bb-account-login", check);
      window.removeEventListener("bb-account-logout", logout);
    };
  }, [currency]);
  return null;
}
