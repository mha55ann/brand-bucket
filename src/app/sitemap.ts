import type { MetadataRoute } from "next";
import { db } from "@/db"; // match the exact path in src/server/catalog.ts
import { products } from "@/db/schema"; // match the exact path in src/server/catalog.ts

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://brand-bucket-git-main-muhammad-hassans-projects-02dc3fa0.vercel.app";

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: new Date() },
  ];

  try {
    const allProducts = await db.select().from(products);
    const productRoutes: MetadataRoute.Sitemap = allProducts.map((product) => ({
      url: `${baseUrl}/products/${product.slug}`,
      lastModified: new Date(),
    }));

    return [...staticRoutes, ...productRoutes];
  } catch (error) {
    console.warn("Sitemap fallback: products table unavailable during build", error);
    return staticRoutes;
  }
}
