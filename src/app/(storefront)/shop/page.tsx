import { redirect } from "next/navigation";
import { listProducts, listCategories } from "@/server/catalog";
import { ProductCard } from "@/components/product/product-card";
import { ShopFilters } from "@/components/shop/shop-filters";
import { ShopSortAndCount } from "@/components/shop/shop-sort";
import type { Metadata } from "next";
import { getCurrentMarket } from "@/lib/market";

export const metadata: Metadata = { title: "Shop" };

type SearchParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const category = first(sp.category);
  // Retire old collection links without losing the other shop filters.
  if (sp.collection !== undefined) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(sp)) {
      if (key === "collection" || key === "page" || value === undefined) continue;
      for (const entry of Array.isArray(value) ? value : [value]) params.append(key, entry);
    }
    redirect(params.size ? "/shop?" + params.toString() : "/shop");
  }
  const gender = first(sp.gender) as "WOMEN" | "MEN" | "UNISEX" | undefined;
  const search = first(sp.q);
  const merchandising = first(sp.merchandising);
  const sort = (first(sp.sort) as "newest" | "price_asc" | "price_desc" | "popular" | "trending" | undefined) ?? "newest";
  const page = Number(first(sp.page) ?? "1") || 1;
  const minPrice = first(sp.min) ? Number(first(sp.min)) * 100 : undefined;
  const maxPrice = first(sp.max) ? Number(first(sp.max)) * 100 : undefined;

  const market = await getCurrentMarket();
  const [{ items, total, pageCount }, categories] = await Promise.all([
    listProducts({ categorySlug: category, gender, search, sort, page, minPrice, maxPrice, pageSize: 12, market, isBestseller: merchandising === "bestsellers", isNewArrival: merchandising === "new-arrivals", isTrending: merchandising === "trending", isFeatured: merchandising === "featured" }),
    listCategories(),
  ]);

  return (
    <div className="container-luxe py-6 sm:py-9">
      <header className="boutique-shop-banner">
        <p className="script">The collection</p>
        <h1>
          {gender === "WOMEN" ? "Women’s Products" : gender === "MEN" ? "Men’s Products" : gender === "UNISEX" ? "Unisex Products" : "All Products"}
        </h1>
        <span className="boutique-heart" aria-hidden="true">♥</span>
      </header>

      <div className="flex flex-col gap-8 lg:flex-row">
        <ShopFilters categories={categories} />

        <div className="min-w-0 flex-1">
          <ShopSortAndCount total={total} sort={sort} />

          {items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-24 text-center text-cocoa/60">
              <p className="text-lg">No products match these filters.</p>
              <p className="text-sm">Try adjusting or clearing your filters.</p>
            </div>
          ) : (
            <div className={items.length === 1 ? "mx-auto w-full max-w-sm" : "grid grid-cols-2 gap-x-3 gap-y-9 sm:grid-cols-3 sm:gap-x-5 xl:grid-cols-4"}>
              {items.map((p, i) => (
                <ProductCard sizes={items.length === 1 ? "(max-width: 424px) calc(100vw - 40px), 384px" : undefined} key={p.id} product={{ ...p, reviewCount: 0, rating: 5 }} index={i} />
              ))}
            </div>
          )}

          {pageCount > 1 && (
            <nav className="mt-12 flex justify-center gap-2" aria-label="Pagination">
              {Array.from({ length: pageCount }).map((_, i) => {
                const p = i + 1;
                const params = new URLSearchParams(sp as Record<string, string>);
                params.set("page", String(p));
                return (
                  <a
                    key={p}
                    href={`/shop?${params.toString()}`}
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-sm ${
                      p === page ? "bg-lagoon text-white" : "border border-espresso/30 bg-white text-cocoa hover:border-espresso"
                    }`}
                  >
                    {p}
                  </a>
                );
              })}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
