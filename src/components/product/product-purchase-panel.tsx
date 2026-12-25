"use client";

import { ProductGallery, type GalleryImage } from "./product-gallery";
import { colorPhotoIndex, productColors } from "@/lib/product-colors";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Share2, Minus, Plus, Star, ShoppingBag, ShieldCheck, ChevronDown } from "lucide-react";
import { OfferPrice } from "@/components/product/offer-price";
import { effectivePrice } from "@/lib/money";
import { useCartStore } from "@/lib/cart-store";
import { useWishlistStore } from "@/lib/wishlist-store";
import { toast } from "@/components/ui/toaster";

interface Variant {
  id: string;
  size: string | null;
  color: string | null;
  stock: number;
}

interface ProductForPanel {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  price: number;
  salePrice: number | null;
  currency: string;
  description: string;
  fabric: string | null;
  careInstructions: string | null;
  variants: Variant[];
  images: GalleryImage[];
  avgRating: number | null;
  reviewCount: number;
}

export function ProductPurchasePanel({ product, category }: { product: ProductForPanel; category: string }) {
  const sizes = useMemo(
    () => [...new Set(product.variants.map((v) => v.size).filter(Boolean))] as string[],
    [product.variants],
  );
  const colors = useMemo(
    () => [...new Set(product.variants.flatMap((v) => productColors(v.color)))] as string[],
    [product.variants],
  );

  const first = product.variants.find((v) => v.stock > 0) ?? product.variants[0];
  const [size, setSize] = useState<string | null>(first?.size ?? null);
  const [color, setColor] = useState<string | null>(productColors(first?.color)[0] ?? null);
  const cover = colorPhotoIndex(product.images, color);
  const [active, setActive] = useState(cover);
  const [qty, setQty] = useState(1);
  const router = useRouter();

  const matches = product.variants.filter(v =>
    v.size === size && (color ? productColors(v.color).includes(color) : !productColors(v.color).length)
  );
  const selectedVariant = matches.find(v => v.stock > 0) ?? matches[0];

  const inStock = (selectedVariant?.stock ?? 0) > 0;
  const eff = effectivePrice(product.price, product.salePrice);

  const addLine = useCartStore((s) => s.addLine);
  const { has, toggle } = useWishlistStore();
  const wished = has(product.id);

  function handleAddToCart(goToCheckout = false) {
    if (!selectedVariant) {
      toast("Please select a size / color", "error");
      return;
    }
    const inBag = useCartStore.getState().lines
      .filter(line => line.variantId === selectedVariant.id)
      .reduce((total, line) => total + line.quantity, 0);
    if (inBag + qty > Math.min(20, selectedVariant.stock)) {
      toast("You can add " + Math.max(0, Math.min(20, selectedVariant.stock) - inBag) + " more with the current bag.", "error");
      return;
    }
    addLine({
      productId: product.id,
      variantId: selectedVariant.id,
      slug: product.slug,
      name: product.name,
      size: selectedVariant.size,
      color,
      originalPrice: product.price,
      unitPrice: eff,
      currency: product.currency,
      image: product.images[cover]?.url ?? "/placeholder-product.svg",
      quantity: qty,
      maxStock: Math.min(20, selectedVariant.stock),
    });
    if (goToCheckout) {
      useCartStore.getState().closeDrawer();
      router.push("/checkout");
    } else {
      toast("Added to your bag", "success");
    }
  }

  function value(text: string | null) {
    const clean = text?.trim();
    return clean && !/^(none|null|n\/a|undefined|-)$/i.test(clean) ? clean : "";
  }
  const description = product.description
    .replace(/(?:^|\s)(?:(?:product_type|pattern|number_of_pieces|package_includes|top_handle)\s*){2,}$/i, "")
    .trim();
  const material = value(product.fabric);
  const care = value(product.careInstructions);
  return (
    <>
    <ProductGallery images={product.images} productName={product.name} active={active} setActive={setActive} />
    <div className="boutique-purchase mx-auto w-full max-w-[560px]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="eyebrow">{[category, value(product.brand)].filter(Boolean).join(" · ")}</p>
        <div className="flex shrink-0 gap-2">
          {" "}
          <button
            onClick={() => {
              toggle(product.id);
              toast(wished ? "Removed from wishlist" : "Added to wishlist", "success");
            }}
            aria-label="Toggle wishlist"
            aria-pressed={wished}
            className="grid size-10 place-items-center rounded-full border border-cocoa/15 bg-white/70 hover:border-lagoon"
          >
            <Heart size={18} className={wished ? "fill-lagoon text-lagoon" : ""} />
          </button>
          <button
            onClick={async () => {
              const url = typeof window !== "undefined" ? window.location.href : "";
              if (navigator.share) {
                await navigator.share({ title: product.name, url }).catch(() => {});
              } else {
                await navigator.clipboard.writeText(url);
                toast("Link copied", "success");
              }
            }}
            aria-label="Share product"
            className="grid size-10 place-items-center rounded-full border border-cocoa/15 bg-white/70 hover:border-lagoon"
          >
            <Share2 size={18} />
          </button>
        </div>
      </div>
      <h1 className="font-display text-[clamp(1.8rem,3.1vw,2.65rem)] leading-[1.09] after:!hidden">
        {product.name}
      </h1>

      {product.avgRating != null && (
        <div className="mt-2 flex items-center gap-1.5 text-sm text-espresso">
          <div className="flex gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                size={14}
                className={i < Math.round(product.avgRating!) ? "fill-lagoon text-lagoon" : "text-cocoa/20"}
              />
            ))}
          </div>
          <span>
            {product.avgRating.toFixed(1)} ({product.reviewCount} reviews)
          </span>
        </div>
      )}

      <div className="mt-4">
        <OfferPrice price={product.price} salePrice={product.salePrice} currency={product.currency} />
      </div>

      <div className="mt-5 flex flex-wrap gap-x-8 gap-y-4 border-y border-cocoa/10 py-5">
        {sizes.length > 0 && (
          <div className="min-w-0">
            <p className="mb-2 text-sm font-semibold text-cocoa">Size</p>
            <div className="flex flex-wrap gap-2">
              {sizes.map((s) => (
                <button
                  key={s}
                  aria-pressed={s === size}
                  onClick={() => {
                    setSize(s);
                    setQty(1);
                  }}
                  className={`min-h-10 rounded-lg border px-4 py-2 text-sm capitalize transition ${
                    size === s
                      ? "border-lagoon bg-[#fae7e6] text-cocoa"
                      : "border-cocoa/20 bg-white/70 hover:border-cocoa"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {colors.length > 0 && (
          <div className="min-w-0">
            <p className="mb-2 text-sm font-semibold text-cocoa">Color</p>
            <div className="flex flex-wrap gap-2">
              {colors.map((c) => (
                <button
                  key={c}
                  aria-pressed={c === color}
                  onClick={() => {
                    setColor(c);
                    setActive(colorPhotoIndex(product.images, c));
                    setQty(1);
                  }}
                  className={`min-h-10 rounded-lg border px-4 py-2 text-sm capitalize transition ${
                    color === c
                      ? "border-lagoon bg-[#fae7e6] text-cocoa"
                      : "border-cocoa/20 bg-white/70 hover:border-cocoa"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <p className="mr-2 text-sm font-semibold text-cocoa">Quantity</p>
        <div className="flex items-center rounded-lg border border-cocoa/20 bg-white/70">
          <button
            className="grid size-10 place-items-center disabled:opacity-40"
            aria-label="Decrease quantity"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            disabled={qty <= 1}
          >
            <Minus size={14} />
          </button>
          <span className="w-5 text-center tabular-nums">{qty}</span>
          <button
            className="grid size-10 place-items-center disabled:opacity-40"
            aria-label="Increase quantity"
            onClick={() => setQty((q) => Math.min(20, q + 1, selectedVariant?.stock ?? 1))}
            disabled={!inStock || qty >= Math.min(20, selectedVariant?.stock ?? 1)}
          >
            <Plus size={14} />
          </button>
        </div>
        {selectedVariant && selectedVariant.stock > 5 && (
          <span className="ml-auto text-xs font-medium text-[#396149]">In stock</span>
        )}
        {selectedVariant && selectedVariant.stock <= 5 && selectedVariant.stock > 0 && (
          <span className="text-xs text-lagoon">Only {selectedVariant.stock} left</span>
        )}
        {!inStock && <span className="text-xs text-cocoa/50">Out of stock</span>}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          onClick={() => handleAddToCart(false)}
          disabled={!inStock}
          className="flex items-center justify-center gap-2 rounded-lg border border-lagoon bg-white py-3.5 text-sm font-medium text-cocoa transition hover:bg-[#713045] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ShoppingBag size={17} /> Add to Cart
        </button>
        <button
          onClick={() => handleAddToCart(true)}
          disabled={!inStock}
          className="rounded-lg bg-[#914155] py-3.5 text-sm font-medium text-white transition hover:bg-[#713045] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Buy Now
        </button>
      </div>
      <p className="mt-4 flex items-center justify-center gap-2 text-center text-xs text-espresso">
        <ShieldCheck size={16} />
        Guest checkout or order on WhatsApp
      </p>
      <div className="mt-6 border-t border-cocoa/15 text-sm">
        {[
          ["Product details", description],
          ["Care instructions", care],
        ].map(([title, body], i) =>
          body || (i === 0 && material) ? (
            <details key={title} open={i === 0} className="group border-b border-cocoa/15">
              <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-semibold [&::-webkit-details-marker]:hidden">
                {title}
                <ChevronDown size={17} className="transition group-open:rotate-180" />
              </summary>
              <div className="space-y-2 pb-4 leading-6 text-espresso">
                {i === 0 && material && (
                  <p>
                    Material: <span className="capitalize">{material}</span>
                  </p>
                )}
                {body && <p className="whitespace-pre-line">{body}</p>}
              </div>
            </details>
          ) : null,
        )}
      </div>
    </div>
    </>
  );
}
