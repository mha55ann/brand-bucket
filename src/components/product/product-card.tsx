"use client";

import Link from "next/link";
import Image from "next/image";
import { Heart, Plus, Star } from "lucide-react";
import { formatPaise, effectivePrice, discountPercent } from "@/lib/money";
import { useCartStore } from "@/lib/cart-store";
import { useWishlistStore } from "@/lib/wishlist-store";
import { toast } from "@/components/ui/toaster";

export interface ProductCardData {
  id: string;
  slug: string;
  name: string;
  price: number;
  salePrice: number | null;
  currency?: string;
  thumbnail: string;
  inStock: boolean;
  isTrending?: boolean;
  isNewArrival?: boolean;
  isBestseller?: boolean;
  isFeatured?: boolean;
  rating?: number;
  reviewCount?: number;
  quickVariant?: {id:string;stock:number;size:string|null;color:string|null};
}

function badgeFor(p: ProductCardData): { label: string; className: string } | null {
  if (p.isBestseller) return { label: "Bestseller", className: "bg-espresso text-white" };
  if (p.isTrending) return { label: "Trending", className: "bg-lagoon text-parchment" };
  if (p.isNewArrival) return { label: "New", className: "bg-sand text-cocoa" };
  if (p.isFeatured) return { label: "Editor’s Pick", className: "bg-espresso text-white" };
  return null;
}

export function ProductCard({ product, index = 0, sizes }: { product: ProductCardData; index?: number; sizes?: string }) {
  const addLine = useCartStore((s) => s.addLine);
  const { has, toggle } = useWishlistStore();
  const badge = badgeFor(product);
  const eff = effectivePrice(product.price, product.salePrice);
  const discount = discountPercent(product.price, product.salePrice);
  const wished = has(product.id);

  function quickAdd(e: React.MouseEvent) {
    e.preventDefault();
    if (!product.quickVariant) return;
    addLine({
      productId: product.id,
      variantId: product.quickVariant.id,
      slug: product.slug,
      name: product.name,
      size: product.quickVariant.size,
      color: product.quickVariant.color,
      unitPrice: eff,
      currency: product.currency ?? "PKR",
      image: product.thumbnail,
      quantity: 1,
      maxStock: Math.min(20,product.quickVariant.stock),
    });
    toast("Added to your bag", "success");
  }

  // NOTE: previously used framer-motion's whileInView pattern
  // (initial opacity:0, animated on scroll-into-view). That depends on
  // React hydrating and an IntersectionObserver firing — if either is
  // delayed or interrupted, the card is stuck invisible forever, which is
  // exactly what was happening. Pure CSS animation (globals.css
  // `animate-fade-up`, with a `forwards` fill-mode) runs the instant the
  // browser paints the element, needs no JS, and always ends at opacity:1.
  return (
    <div
      className="animate-fade-up group relative"
      style={{ animationDelay: `${Math.min(index, 6) * 0.05}s` }}
    >
      <div>
        <div className="product-media relative aspect-[3/4] overflow-hidden rounded-sm bg-parchment">
          <Link href={`/product/${product.slug}`} aria-label={product.name}><Image
            src={product.thumbnail}
            alt={product.name}
            fill
            sizes={sizes ?? "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"}
            className="object-cover transition duration-500 ease-out group-hover:scale-105"
          /></Link>
          {badge && (
            <span className={`absolute left-3 top-3 rounded-sm px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest ${badge.className}`}>
              {badge.label}
            </span>
          )}
          {discount > 0 && (
            <span className="absolute right-3 top-3 rounded-sm bg-sand px-2.5 py-1 text-[10px] font-semibold text-cocoa">
              -{discount}%
            </span>
          )}
          <button
            onClick={(e) => {
              e.preventDefault();
              toggle(product.id);
              toast(wished ? "Removed from wishlist" : "Added to wishlist", "success");
            }}
            aria-label={wished ? "Remove from wishlist" : "Save to wishlist"} aria-pressed={wished}
            className="absolute right-3 top-12 grid h-10 w-10 place-items-center rounded-full bg-sand/95 shadow-sm transition duration-200 hover:bg-white focus-visible:opacity-100"
          >
            <Heart size={15} className={wished ? "fill-lagoon text-lagoon" : "text-cocoa"} />
          </button>

          {product.inStock && !product.quickVariant ? <Link href={`/product/${product.slug}`} className="absolute bottom-3 inset-x-3 bg-white rounded-full p-2 text-center text-xs text-cocoa">Choose options</Link> : product.inStock ? (
            <button
              onClick={quickAdd}
              className="absolute inset-x-3 bottom-3 flex min-h-11 items-center justify-center gap-1.5 rounded-sm bg-cocoa/95 py-2.5 text-xs font-medium tracking-wide text-white opacity-100 transition-colors duration-200 hover:bg-espresso"
            >
              <Plus size={13} /> Quick Add
            </button>
          ) : (
            <span className="absolute inset-x-3 bottom-3 rounded-full bg-cocoa/70 py-2.5 text-center text-xs text-parchment">
              Out of Stock
            </span>
          )}
        </div>

        <div className="mt-3 space-y-1.5">
          <h3 className="line-clamp-2 font-display text-lg leading-tight text-cocoa sm:text-xl"><Link href={`/product/${product.slug}`}>{product.name}</Link></h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-bold text-cocoa">{formatPaise(eff, product.currency ?? "PKR")}</span>
            {discount > 0 && (
              <span className="text-xs text-espresso line-through">{formatPaise(product.price, product.currency ?? "PKR")}</span>
            )}
          </div>
          {product.rating != null && product.reviewCount != null && product.reviewCount > 0 && (
            <div className="flex items-center gap-1 text-xs text-espresso">
              <Star size={11} className="fill-lagoon text-lagoon" />
              <span>{product.rating.toFixed(1)}</span>
              <span>({product.reviewCount})</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
