import { notFound } from "next/navigation";
import { getProductBySlug, getRelatedProducts } from "@/server/catalog";
import { photoColors } from "@/server/photo-colors";
import { ProductPurchasePanel } from "@/components/product/product-purchase-panel";
import { ProductCard } from "@/components/product/product-card";
import { ReviewsSection } from "@/components/product/reviews-section";
import { effectivePrice } from "@/lib/money";
import type { Metadata } from "next";
import { getCurrentMarket } from "@/lib/market";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return {};
  return {
    title: product.seoTitle || product.name,
    description: product.seoDesc || product.shortDescription || undefined,
    alternates:{canonical:"/product/"+encodeURIComponent(slug)},
    openGraph: { images: product.images[0]?.url ? [product.images[0].url] : [] },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const market = await getCurrentMarket();
  const product = await getProductBySlug(slug, market);
  if (!product) notFound();

  const category = product.category.slug === "bages" ? "Handbags" : product.category.name;
  const [related, colors] = await Promise.all([
    getRelatedProducts(product.id, product.categoryId, 4, market),
    photoColors(product.images.map(image => image.id)),
  ]);
  const avgRating =
    product.reviews.length > 0
      ? product.reviews.reduce((s, r) => s + r.rating, 0) / product.reviews.length
      : null;

  const eff = effectivePrice(product.price, product.salePrice);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.shortDescription || product.description,
    image: product.images.map((i) => i.url),
    sku: product.sku,
    offers: {
      "@type": "Offer",
      priceCurrency: product.currency,
      price: (eff / 100).toFixed(2),
      availability: product.variants.some((v) => v.stock > 0)
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
    ...(avgRating != null
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: avgRating.toFixed(1),
            reviewCount: product.reviews.length,
          },
        }
      : {}),
  };

  return (
    <div className="container-luxe pb-14 pt-5 sm:pt-7">
      {/* Breadcrumb */}
      <nav className="mb-5 flex items-center gap-2 text-xs text-espresso" aria-label="Breadcrumb">
        <a href="/" className="hover:text-lagoon">Home</a> / <a href="/shop" className="hover:text-lagoon">Shop</a> /{" "}
        <a href={`/shop?category=${product.category.slug}`} className="hover:text-lagoon">{category}</a> /{" "}
        <span aria-current="page" className="min-w-0 truncate text-cocoa">{product.name}</span>
      </nav>

      <div className="mx-auto grid max-w-[1180px] grid-cols-1 items-start gap-6 md:grid-cols-2 md:gap-8 lg:gap-14">
        <ProductPurchasePanel key={product.id} category={category}
          product={{
            id: product.id,
            slug: product.slug,
            name: product.name,
            brand: product.brand,
            price: product.price,
            salePrice: product.salePrice,
            currency: product.currency,
            description: product.description,
            fabric: product.fabric,
            careInstructions: product.careInstructions,
            variants: product.variants,
            images: product.images.map(({ id, url, altText }) => ({ id, url, altText, color: colors.get(id) })),
            avgRating,
            reviewCount: product.reviews.length,
          }}
        />
      </div>

      <ReviewsSection reviews={product.reviews} avgRating={avgRating} />

      {related.length > 0 && (
        <section className="mt-16 boutique-panel px-5 py-8 sm:px-8">
          <h2 className="script mb-8 text-center">You May Also Like</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4">
            {related.map((p, i) => (
              <ProductCard key={p.id} product={{ ...p }} index={i} />
            ))}
          </div>
        </section>
      )}

      {/* eslint-disable-next-line react/no-danger */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </div>
  );
}

