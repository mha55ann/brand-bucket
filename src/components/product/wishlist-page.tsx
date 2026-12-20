"use client";

import { BoutiqueLoading } from "@/components/ui/boutique-loading";

import { useEffect, useState } from "react";
import { useWishlistStore } from "@/lib/wishlist-store";
import { ProductCard, type ProductCardData } from "@/components/product/product-card";
import { Heart } from "lucide-react";

import type { MarketCode } from "@/lib/market-types";
export function WishlistPage({ market }: { market: MarketCode }) {
  const { productIds } = useWishlistStore();
  const [products, setProducts] = useState<ProductCardData[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (productIds.length === 0) {
      setProducts([]);
      setLoaded(true);
      return;
    }
    const controller = new AbortController();
    setLoaded(false);
    const batches = Array.from({ length: Math.ceil(productIds.length / 50) }, (_, i) =>
      productIds.slice(i * 50, i * 50 + 50),
    );
    Promise.all(
      batches.map((ids) =>
        fetch("/api/products/by-ids", {
          signal: controller.signal,
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        })
          .then((r) => r.json())
          .then((d) => d.products ?? []),
      ),
    )
      .then((groups) => {
        if (!controller.signal.aborted) setProducts(groups.flat());
      })
      .catch(() => {
        if (!controller.signal.aborted) setProducts([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoaded(true);
      });
    return () => controller.abort();
  }, [productIds, market]);

  return (
    <div className="container-luxe py-10 sm:py-14">
      <p className="eyebrow text-center">Saved</p>
      <h1 className="script mt-2 mb-8 text-center">Your Wishlist</h1>

      {!loaded && <BoutiqueLoading label="Loading your wishlist" />}
      {loaded && products.length === 0 && (
        <div className="flex flex-col items-center boutique-panel gap-3 py-20 text-center text-espresso">
          <Heart size={36} strokeWidth={1} />
          <p>You haven&apos;t saved anything yet.</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
        {products.map((p, i) => (
          <ProductCard key={p.id} product={p} index={i} />
        ))}
      </div>
    </div>
  );
}
