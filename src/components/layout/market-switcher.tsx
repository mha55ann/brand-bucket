"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { MarketCode } from "@/lib/market-types";
import { useCartStore } from "@/lib/cart-store";

const options: { code: MarketCode; label: string }[] = [
  { code: "PK", label: "Pakistan · PKR" },
  { code: "UK", label: "United Kingdom · GBP" },
  { code: "US", label: "United States · USD" },
];

export function MarketSwitcher({ market }: { market: MarketCode }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const clearCart = useCartStore((state) => state.clear);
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
    <label className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-white/75">
      <span className="hidden sm:inline">Ship to</span>
      <select aria-label="Shopping country" value={market} disabled={busy} onChange={(e) => changeMarket(e.target.value as MarketCode)} className="max-w-[118px] rounded-md border border-white/20 bg-[#171717] px-2 py-1.5 text-[10px] text-white outline-none focus:border-[#F7C767]">
        {options.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
      </select>
    </label>
  );
}
