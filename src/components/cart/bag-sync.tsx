"use client";
import { effectivePrice } from "@/lib/money";
import { guestRequest, guestBag } from "@/lib/guest-client";
import { useEffect } from "react";
import { useCartStore, type CartLine } from "@/lib/cart-store";
export function BagSync({ currency }: { currency: string }) {
  useEffect(() => {
    let active = true,
      signed = false,
      checked = false,
      changed = false,
      timer: ReturnType<typeof setTimeout> | undefined;
    let queue = Promise.resolve();
    function save(lines: CartLine[]) {
      if (!checked || lines.some((l) => (l.currency ?? "PKR") !== currency)) return;
      clearTimeout(timer);
      if (!signed && !lines.length) {
        void guestBag("bag", [], currency);
        return;
      }
      timer = setTimeout(() => {
        queue = queue
          .then(async () => {
            if (active && !signed) await guestBag("bag", lines, currency);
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
        signed = (await res.json()).authenticated;
        if (!active) return;
        checked = true;
        if (!signed) {
          const current = useCartStore.getState().lines;
          if (current.length || changed) save(current);
          else {
            const saved = await guestRequest("restore");
            if (active && !signed && !changed && saved.bag?.length && !useCartStore.getState().lines.length) {
              useCartStore.setState({ lines: saved.bag });
            }
          }
          return;
        }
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
    // Refresh persisted prices without restoring removed lines or overwriting quantity edits.
    const savedLines = useCartStore.getState().lines;
    const ids = [...new Set(savedLines.map(line => line.productId))];
    if (ids.length) {
      void fetch("/api/products/by-ids", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ids}),
      }).then(async response => {
        if (!response.ok) return;
        const {products}: {products: {id:string;currency:string;price:number;salePrice:number|null}[]} = await response.json();
        if (!active) return;
        const current = useCartStore.getState().lines;
        const lines = current.map(line => {
          const product = products.find(p => p.id === line.productId && p.currency === (line.currency ?? "PKR"));
          if (!product || !savedLines.some(old => old.variantId === line.variantId && old.unitPrice === line.unitPrice)) return line;
          const unitPrice = effectivePrice(product.price, product.salePrice);
          if (line.originalPrice === product.price && line.unitPrice === unitPrice) return line;
          return {...line, originalPrice: product.price, unitPrice};
        });
        if (lines.some((line,i) => line !== current[i])) useCartStore.setState({lines});
      }).catch(() => { /* Keep the saved snapshot when offline. */ });
    }
    void check();
    window.addEventListener("bb-account-login", check);
    window.addEventListener("bb-account-logout", logout);
    const stop = useCartStore.subscribe((state, old) => {
      if (state.lines !== old.lines) {
        changed = true;
        save(state.lines);
      }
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
