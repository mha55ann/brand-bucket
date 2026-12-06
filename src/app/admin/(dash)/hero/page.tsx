import { asc } from "drizzle-orm";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { heroBanners } from "@/db/schema";
import { HeroBannerManager } from "@/components/admin/hero-banner-manager";
export default async function AdminHeroPage() {
 const session = await auth();
 if (!session?.user || (session.user as { role?: string }).role !== "SUPER_ADMIN") redirect("/admin");
 const banners=await db.query.heroBanners.findMany({orderBy:[asc(heroBanners.displayOrder)]});
 return <div><p className="eyebrow">Storefront merchandising</p><h1 className="mb-2 mt-1 font-display text-3xl">Homepage Hero</h1><p className="mb-7 max-w-2xl text-sm text-charcoal/60">Create promotional banners, upload desktop and mobile artwork, and choose which banner appears at the top of your storefront.</p><HeroBannerManager initialBanners={banners}/></div>;
}
