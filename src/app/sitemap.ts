import type { MetadataRoute } from "next";
// keep your existing db & products imports

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://your-domain.com"; // keep your existing base URL

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: new Date() },
    // keep any other static routes you already have
  ];

  try {
    const allProducts = await db.select().from(products); // keep your existing query
    const productRoutes: MetadataRoute.Sitemap = allProducts.map((product) => ({
      url: `${baseUrl}/products/${product.slug}`, // keep your existing URL structure
      lastModified: new Date(),
    }));

    return [...staticRoutes, ...productRoutes];
  } catch (error) {
    console.warn("Sitemap fallback: products table unavailable during build", error);
    return staticRoutes;
  }
}
