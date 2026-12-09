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
  const collection = first(sp.collection);
  const gender = first(sp.gender) as "WOMEN" | "MEN" | "UNISEX" | undefined;
  const search = first(sp.q);
  const merchandising = first(sp.merchandising);
  const sort = (first(sp.sort) as "newest" | "price_asc" | "price_desc" | "popular" | "trending" | undefined) ?? "newest";
  const page = Number(first(sp.page) ?? "1") || 1;
  const minPrice = first(sp.min) ? Number(first(sp.min)) * 100 : undefined;
  const maxPrice = first(sp.max) ? Number(first(sp.max)) * 100 : undefined;

  const market = await getCurrentMarket();
  const [{ items, total, pageCount }, categories] = await Promise.all([
    listProducts({ categorySlug: category, collection, gender, search, sort, page, minPrice, maxPrice, pageSize: 12, market, isBestseller: merchandising === "bestsellers", isNewArrival: merchandising === "new-arrivals", isTrending: merchandising === "trending", isFeatured: merchandising === "featured" }),
    listCategories(),
  ]);

  return (
    <div className="container-luxe py-10 sm:py-14">
      <div className="relative mb-9 overflow-hidden border-y border-[#AC8887]/20 bg-[#F3EAE3] px-6 py-9 sm:px-10 sm:py-12">
        <div className="pointer-events-none absolute -right-8 -top-16 h-64 w-64 rounded-full border border-[#AC8887]/20" />
        <div className="pointer-events-none absolute -right-1 -top-9 h-48 w-48 rounded-full border border-[#AC8887]/20" />
        <p className="eyebrow">The collection</p>
        <h1 className="section-heading relative mt-3">
          {collection ? `${collection} Collection` : gender ? `${gender === "WOMEN" ? "Women's" : "Men's"} Collection` : "All Products"}
        </h1>
        <p className="relative mt-3 max-w-xl text-sm leading-7 text-[#766B68]">Considered pieces for everyday dressing. Find the bags and footwear that finish your look.</p>
      </div>

      <div className="flex flex-col gap-8 lg:flex-row">
        <ShopFilters categories={categories} />

        <div className="flex-1">
          <ShopSortAndCount total={total} sort={sort} />

          {items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-24 text-center text-charcoal/60">
              <p className="text-lg">No products match these filters.</p>
              <p className="text-sm">Try adjusting or clearing your filters.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-3 gap-y-9 sm:grid-cols-3 sm:gap-x-5 xl:grid-cols-4">
              {items.map((p, i) => (
                <ProductCard key={p.id} product={{ ...p, reviewCount: 0, rating: 5 }} index={i} />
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
                      p === page ? "bg-[#2B2323] text-[#FEFAF5]" : "border border-[#AC8887]/30 bg-white text-[#2B2323] hover:border-[#E07A5F]"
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
