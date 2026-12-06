import Link from "next/link";
import Image from "next/image";
import { getFeaturedSections, getActiveHeroBanner, listCategories, listFeaturedReviews } from "@/server/catalog";
import { HeroSection } from "@/components/home/hero-section";
import { ProductSection } from "@/components/home/product-section";
import { Reveal } from "@/components/ui/reveal";
import { getSettings } from "@/lib/settings";
import { getCurrentMarket } from "@/lib/market";
import { Star, Sparkles, ShieldCheck, MessageCircle, Truck, Gem } from "lucide-react";
export const revalidate = 60;
export default async function HomePage({searchParams}:{searchParams:Promise<{subscribed?:string}>}) {
 const {subscribed}=await searchParams;const market=await getCurrentMarket();
 const [sections,categories,reviews,settings,banner]=await Promise.all([getFeaturedSections(market),listCategories(),listFeaturedReviews(),getSettings().catch(()=>null),getActiveHeroBanner().catch(()=>null)]);
 const fallback=sections.fallbackProduct??[...sections.bestsellers,...sections.newArrivals,...sections.featured,...sections.trending][0];
 return <div className="bg-[#FEFAF5]">
  {subscribed==="1"&&<div className="bg-[#2B2323] py-2.5 text-center text-xs text-white">Thanks for subscribing. You&apos;ll hear from us about new collections soon.</div>}
  {subscribed==="0"&&<div className="bg-[#AC8887] py-2.5 text-center text-xs text-white">Please enter a valid email address to subscribe.</div>}
  <HeroSection banner={banner??null} fallbackImage={fallback?.thumbnail??"/placeholder-product.svg"} fallbackAlt={fallback?.name??"The Brand Bucket collection"} storeName={settings?.storeName??"The Brand Bucket"}/>
  <section className="container-luxe py-14 sm:py-20">
   <Reveal><div className="mb-8 flex items-end justify-between"><div><p className="eyebrow">The edit</p><h2 className="section-heading mt-2">Shop by Category</h2></div><Link href="/shop" className="text-xs font-semibold uppercase tracking-wider text-[#E07A5F] hover:text-[#2B2323]">All collections ↗</Link></div></Reveal>
   <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-5">{categories.slice(0,10).map((c,i)=><Reveal key={c.id} delay={i*.04}><Link href={`/shop?category=${c.slug}`} className="group block"><div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-white"><Image src={c.imageUrl||"/placeholder-product.svg"} alt={c.name} fill sizes="(max-width:640px) 50vw,20vw" className="object-cover transition duration-700 group-hover:scale-105"/><div className="absolute inset-0 bg-gradient-to-t from-[#2B2323]/60 to-transparent"/><span className="absolute bottom-4 left-4 right-4 text-sm font-medium tracking-wide text-white">{c.name}</span></div></Link></Reveal>)}</div>
  </section>
  <ProductSection title="Bestsellers" eyebrow="The most loved" viewAllHref="/shop?merchandising=bestsellers&sort=popular" products={sections.bestsellers} badge="Bestseller"/>
  <ProductSection title="New Arrivals" eyebrow="Just landed" viewAllHref="/shop?merchandising=new-arrivals&sort=newest" products={sections.newArrivals} badge="New"/>
  <ProductSection title="Trending" eyebrow="In the spotlight" viewAllHref="/shop?merchandising=trending&sort=trending" products={sections.trending} badge="Trending"/>
  <ProductSection title="Featured" eyebrow="The editor’s selection" viewAllHref="/shop?merchandising=featured" products={sections.featured} badge="Featured"/>
  <section className="border-y border-[#AC8887]/20 bg-white py-14 sm:py-16"><div className="container-luxe"><Reveal><div className="mb-10 text-center"><p className="eyebrow">The Brand Bucket promise</p><h2 className="section-heading mt-2">A considered finish to every look</h2></div></Reveal><div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-6">{[{icon:Gem,label:"Curated Style"},{icon:Sparkles,label:"New Season Finds"},{icon:ShieldCheck,label:"Quality Checked"},{icon:ShieldCheck,label:"Secure Ordering"},{icon:MessageCircle,label:"WhatsApp Support"},{icon:Truck,label:"Delivery Available"}].map(({icon:Icon,label},i)=><Reveal key={label} delay={i*.04}><div className="flex flex-col items-center gap-3 text-center"><Icon size={25} className="text-[#AC8887]" strokeWidth={1.4}/><span className="text-[11px] uppercase tracking-[.14em] text-[#2B2323]/75">{label}</span></div></Reveal>)}</div></div></section>
  {reviews.length>0&&<section className="container-luxe py-14 sm:py-20"><Reveal><div className="mb-10 text-center"><p className="eyebrow">Customer notes</p><h2 className="section-heading mt-2">Loved by our customers</h2></div></Reveal><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{reviews.map((r,i)=><Reveal key={r.id} delay={i*.04}><div className="h-full rounded-sm border border-[#AC8887]/20 bg-white p-6"><div className="mb-3 flex gap-0.5">{Array.from({length:5}).map((_,n)=><Star key={n} size={13} className={n<r.rating?"fill-[#E07A5F] text-[#E07A5F]":"text-[#AC8887]/30"}/>)}</div>{r.title&&<p className="mb-1 font-medium">{r.title}</p>}<p className="text-sm leading-relaxed text-[#2B2323]/70">{r.body}</p><p className="mt-4 text-xs text-[#AC8887]">{r.customerName}{r.isVerifiedPurchase&&" · Verified Purchase"}</p></div></Reveal>)}</div></section>}
  <section className="border-t border-[#AC8887]/20 bg-[#AC8887]/10 py-14"><div className="container-luxe max-w-xl text-center"><h2 className="section-heading">Stay in style</h2><p className="mt-2 text-sm text-[#2B2323]/65">Be first to hear about new collections and seasonal drops.</p><form className="mt-6 flex flex-col gap-3 sm:flex-row" action="/api/newsletter" method="post"><input type="email" name="email" required placeholder="Your email address" className="min-w-0 flex-1 rounded-full border border-[#AC8887]/40 bg-white px-5 py-3 text-sm outline-none focus:border-[#E07A5F]"/><button className="rounded-full bg-[#2B2323] px-6 py-3 text-sm text-white transition hover:-translate-y-0.5 hover:bg-[#E07A5F]">Subscribe</button></form></div></section>
 </div>;
}
