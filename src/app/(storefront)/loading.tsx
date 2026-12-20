"use client";

import { usePathname } from "next/navigation";
import { BoutiqueHero } from "@/components/home/boutique-hero";
import { BoutiqueLoading } from "@/components/ui/boutique-loading";

export default function StorefrontLoading() {
  const path = usePathname();
  if (path === "/") {
    return (
      <>
        <BoutiqueHero />
        <div className="boutique-loading-strip" role="status">Loading collections…</div>
      </>
    );
  }

  const label = path === "/shop" ? "Loading the collection"
    : path?.startsWith("/product/") ? "Loading product details"
    : path === "/checkout" ? "Preparing checkout"
    : path === "/wishlist" ? "Loading your wishlist"
    : path === "/account" ? "Loading your account"
    : "Loading Brand Bucket";
  return <BoutiqueLoading label={label} />;
}
