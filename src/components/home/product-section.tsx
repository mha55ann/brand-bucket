import Link from "next/link";
import { ProductCard, type ProductCardData } from "@/components/product/product-card";
import { Reveal } from "@/components/ui/reveal";

type ProductSectionProps = {
  title: string;
  eyebrow: string;
  viewAllHref: string;
  products: ProductCardData[];
  badge: "Bestseller" | "New" | "Trending" | "Featured" | "Latest";
};

export function ProductSection({ title, eyebrow, viewAllHref, products, badge }: ProductSectionProps) {
  if (!products.length) return null;
  const featured = badge === "Featured" || badge === "Latest";
  const spotlight = featured && products.length === 1;

  return (
    <section className={featured ? "bg-parchment text-cocoa" : undefined}>
      <div className={`container-luxe ${featured ? "" : "border-t border-espresso/15"} py-14 sm:py-20 ${spotlight ? "grid items-center gap-8 md:grid-cols-2" : ""}`}>
        <Reveal>
          <div className={spotlight ? "flex flex-col items-center gap-6 text-center" : "mb-8 flex flex-wrap items-end justify-between gap-4"}>
            <div>
              <p className={featured ? "text-xs font-semibold uppercase tracking-[0.2em] text-espresso" : "eyebrow"}>
                {eyebrow}
              </p>
              <h2 className={spotlight ? "mt-3 font-display text-5xl font-semibold tracking-tight text-cocoa lg:text-7xl" : "section-heading mt-2"}>
                {title}
              </h2>
            </div>
            <Link
              href={viewAllHref}
              className={featured
                ? "inline-flex min-h-11 items-center gap-3 rounded-full bg-cocoa px-6 text-sm font-semibold text-ivory transition-colors hover:bg-espresso"
                : "shrink-0 pb-1 text-xs font-semibold uppercase tracking-wider text-lagoon transition hover:text-cocoa"}
            >
              View all <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </Reveal>
        <div className={spotlight ? "mx-auto w-full max-w-sm" : "grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4"}>
          {products.slice(0, 8).map((p, i) => (
            <Reveal key={p.id} delay={i * 0.045}>
              <ProductCard
                product={{
                  ...p,
                  isBestseller: badge === "Bestseller" || p.isBestseller,
                  isNewArrival: badge === "New" || p.isNewArrival,
                  isTrending: badge === "Trending" || p.isTrending,
                  isFeatured: badge === "Featured" || p.isFeatured,
                  reviewCount: 0,
                  rating: 5,
                }}
                index={i}
                sizes={spotlight ? "(max-width: 424px) calc(100vw - 40px), 384px" : undefined}
              />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
