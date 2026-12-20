"use client";
import { useEffect } from "react";
import { useCartStore } from "@/lib/cart-store";

export function PaidBag({ number }: { number: string }) {
  useEffect(() => {
    const saved = JSON.parse(sessionStorage.getItem("bb-hosted-bag") || "null");
    if (number !== saved?.number) return;
    const bag = useCartStore.getState();
    const items = bag.lines.map(({ productId, variantId, quantity }) => ({ productId, variantId, quantity }));
    if (JSON.stringify(items) === JSON.stringify(saved.items)) bag.clear();
    sessionStorage.removeItem("bb-hosted-bag");
    sessionStorage.removeItem("card-attempt");
  }, [number]);
  return null;
}
