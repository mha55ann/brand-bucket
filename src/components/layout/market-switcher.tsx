"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MARKETS, STOREFRONT_MARKETS, type MarketCode } from "@/lib/market-types";
import { useCartStore } from "@/lib/cart-store";

const options = STOREFRONT_MARKETS.map(code => ({
  code, label: `${MARKETS[code].name} · ${MARKETS[code].currency}`
}));

export function MarketSwitcher({ market }: { market: MarketCode }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const clearCart = useCartStore((state) => state.clear);
  if (options.length === 1) {
    return (
      <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs text-espresso">
        <span className="hidden xl:inline">Ship to</span>
        <span className="font-medium text-cocoa">{options[0]!.label}</span>
      </span>
    );
  }
  async function changeMarket(nextMarket: MarketCode) {
    if (nextMarket === market || busy) return;
    if (useCartStore.getState().lines.length && !window.confirm("Switching shopping country clears your current bag. Continue?")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/market", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ market: nextMarket }),
      });
      if (!response.ok) throw new Error("Market could not be changed");
      clearCart();
      router.refresh();
    } catch {
      window.alert("Could not change your shopping region. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <label className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-espresso">
      <span className="hidden sm:inline">Ship to</span>
      <select aria-label="Shopping country" value={market} disabled={busy} onChange={(e) => changeMarket(e.target.value as MarketCode)} className="max-w-[118px] rounded-sm border border-espresso/30 bg-transparent px-2 py-1.5 text-[10px] text-cocoa focus:border-espresso">
        {options.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
      </select>
    </label>
  );
}
