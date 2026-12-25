import { lineKey } from "@/lib/product-colors";
import { bagPricing } from "./bag-pricing";
import { MARKETS, STOREFRONT_MARKETS } from "./market-types";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CartLine {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  size: string | null;
  color: string | null;
  originalPrice?: number; // Absent on bags saved before offer pricing.
  unitPrice: number; // minor currency units, snapshot at add-time — re-verified server-side at checkout
  currency?: string;
  image: string;
  quantity: number;
  maxStock: number;
}

export function availableFor(line: CartLine, lines: CartLine[]) {
  return lines.reduce((left, other) =>
    other.variantId === line.variantId && lineKey(other) !== lineKey(line) ? left - other.quantity : left,
    line.maxStock);
}

interface CartState {
  lines: CartLine[];
  isDrawerOpen: boolean;
  addLine: (line: CartLine) => void;
  removeLine: (key: string) => void;
  setQuantity: (key: string, quantity: number) => void;
  clear: () => void;
  openDrawer: () => void;
  closeDrawer: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      isDrawerOpen: false,
      addLine: (line) => {
        const existing = get().lines.find((l) => lineKey(l) === lineKey(line));
        if (existing) {
          set({
            lines: get().lines.map((l) =>
              lineKey(l) === lineKey(line)
                ? { ...line, quantity: Math.min(l.quantity + line.quantity, line.maxStock) }
                : l
            ),
          });
        } else {
          set({ lines: [...get().lines, line] });
        }
        set({ isDrawerOpen: true });
      },
      removeLine: (key) => set({ lines: get().lines.filter((l) => lineKey(l) !== key) }),
      setQuantity: (key, quantity) =>
        set({
          lines: get().lines.map((l) =>
            lineKey(l) === key ? { ...l, quantity: Math.max(1, Math.min(quantity, availableFor(l, get().lines))) } : l
          ),
        }),
      clear: () => set({ lines: [] }),
      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),
    }),
    {
      name: "pakeeza-cart",
      merge: (saved, current) => {
        const lines = (saved as Partial<CartState> | undefined)?.lines;
        if (!Array.isArray(lines)) return current;
        // Never display a previous market's prices as rupees.
        return { ...current, lines: lines.filter(line => line && STOREFRONT_MARKETS.some(
          code => MARKETS[code].currency === (line.currency ?? "PKR")
        )) };
      },
    }
  )
);

export function cartSubtotal(lines: CartLine[]): number {
  return bagPricing(lines).subtotal;
}
export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.quantity, 0);
}

