import type { MetadataRoute } from "next";
import { db } from "@/db/client";
import { products } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ??
    "https://brand-bucket-git-main-muhammad-hassans-projects-02dc3fa0.vercel.app";

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: new Date() },
  ];

  try {
    const publishedProducts = await db
      .select({ slug: products.slug })
      .from(products)
      .where(eq(products.isPublished, true));

    const productRoutes: MetadataRoute.Sitemap = publishedProducts.map((product) => ({
      url: `${baseUrl}/products/${product.slug}`,
      lastModified: new Date(),
    }));

    return [...staticRoutes, ...productRoutes];
  } catch (error) {
    console.warn("Sitemap fallback: products table unavailable", error);
    return staticRoutes;
  }
}
