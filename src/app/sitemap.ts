import type { MetadataRoute } from "next";
import {db} from "@/db/client";
import {categories,products} from "@/db/schema";
import {eq} from "drizzle-orm";
import {siteUrl} from "@/lib/site-url";
export const dynamic="force-dynamic";
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const base=siteUrl();
 const [items,collections]=await Promise.all([
  db.select({slug:products.slug,updatedAt:products.updatedAt}).from(products).where(eq(products.isPublished,true)),
  db.select({slug:categories.slug}).from(categories).where(eq(categories.isEnabled,true))
 ]);
 return [...["","/shop","/faq","/shipping","/returns","/cod-policy"].map(path=>({url:base+path})),
 ...collections.map(c=>({url:base+"/shop?category="+encodeURIComponent(c.slug)})),
 ...items.map(p=>({url:base+"/product/"+encodeURIComponent(p.slug),lastModified:p.updatedAt}))];
}
