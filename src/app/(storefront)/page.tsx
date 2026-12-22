import Link from "next/link";
import Image from "next/image";
import { getFeaturedSections, getActiveHeroBanner, listCategories, listFeaturedReviews } from "@/server/catalog";
import { HeroSection } from "@/components/home/hero-section";
import { ProductSection } from "@/components/home/product-section";
import { Reveal } from "@/components/ui/reveal";
import { getCurrentMarket } from "@/lib/market";
import { Star, Heart, ShieldCheck, MessageCircle, Truck } from "lucide-react";
export const revalidate = 60;
export default async function HomePage({searchParams}:{searchParams:Promise<{subscribed?:string}>}) {
 const {subscribed}=await searchParams;const market=await getCurrentMarket();
 const [sections,categories,reviews,banner]=await Promise.all([getFeaturedSections(market),listCategories(),listFeaturedReviews(),getActiveHeroBanner().catch(()=>null)]);
 const showLatest = !sections.featured.length && !sections.trending.length &&
   !sections.newArrivals.length && !sections.bestsellers.length && sections.fallbackProduct != null;
 const edits = [
   { name: "Handbags", match: /bag|purse|clutch/i },
   { name: "Shoes", match: /shoe|footwear|heel|sandal/i },
   { name: "Jewelry", match: /jewel|earring|necklace|bracelet/i },
   { name: "Women's clothing", match: /cloth|dress|apparel|women|kurta/i },
   { name: "Home Decor", match: /home[\s_-]*d[eé]cor|\bd[eé]cor\b/i, photo: "/boutique/home-decor.webp" },
 ].map(({name, match, photo}) => ({ name, photo, category: categories.find(c => match.test(c.name + " " + c.slug)) }));
 const others = categories.filter(c => !edits.some(edit => edit.category?.id === c.id));
 return <div className="boutique-home">
  {subscribed==="1"&&<div className="bg-cocoa py-2.5 text-center text-xs text-white">Thanks for subscribing. You&apos;ll hear from us about new collections soon.</div>}
  {subscribed==="0"&&<div className="bg-espresso py-2.5 text-center text-xs text-white">Please enter a valid email address to subscribe.</div>}
  <HeroSection banner={banner??null}/>
  <div className="boutique-benefits">
    {[
      {icon:Truck, title:"Delivery", detail:"Straight to your door"},
      {icon:Heart, title:"Wishlist", detail:"Save the pieces you love"},
      {icon:ShieldCheck, title:"Secure checkout", detail:"Order with confidence"},
      {icon:MessageCircle, title:"Personal support", detail:"Chat on WhatsApp"},
    ].map(({icon:Icon,title,detail}) => (
      <div key={title}><Icon aria-hidden="true" size={32} strokeWidth={1.35}/>
        <div><strong>{title}</strong><span>{detail}</span></div>
      </div>
    ))}
  </div>
  <section className="container-luxe boutique-collections" id="collections">
    <h2 className="script">Shop by Category</h2>
    <span className="boutique-heart" aria-hidden="true">♥</span>
    <div className="boutique-category-grid">
      {edits.map(({name,category,photo},i) => {
        const tile = <>
          <span className="boutique-photo" style={photo
            ? { backgroundImage: `url("${photo}")`, backgroundSize: "cover", backgroundPosition: "center" }
            : { backgroundPosition: (i % 2 ? "right" : "left") + (i < 2 ? " top" : " bottom") }}/>
          <span className="boutique-label">{name}</span>
        </>;
        return category
          ? <Link className="boutique-tile" key={name} href={`/shop?category=${encodeURIComponent(category.slug)}`}>{tile}</Link>
          : <div className="boutique-tile" key={name}>{tile}<span className="boutique-soon">Coming soon</span></div>;
      })}
      {others.map(c => (
        <Link key={c.id} href={`/shop?category=${encodeURIComponent(c.slug)}`} className="boutique-tile">
          <Image src={c.imageUrl || "/placeholder-product.svg"} alt="" fill sizes="(max-width:899px) 44vw,20vw" className="object-cover"/>
          <span className="boutique-label">{c.name}</span>
        </Link>
      ))}
    </div>
  </section>
  <ProductSection title="Bestsellers" eyebrow="The most loved" viewAllHref="/shop?merchandising=bestsellers&sort=popular" products={sections.bestsellers} badge="Bestseller"/>
  <ProductSection title="New Arrivals" eyebrow="Just landed" viewAllHref="/shop?merchandising=new-arrivals&sort=newest" products={sections.newArrivals} badge="New"/>
  <ProductSection title="Trending" eyebrow="In the spotlight" viewAllHref="/shop?merchandising=trending&sort=trending" products={sections.trending} badge="Trending"/>
  <ProductSection
    title="Featured Products"
    eyebrow={showLatest ? "Latest in store" : "The editor’s selection"}
    viewAllHref={showLatest ? "/shop" : "/shop?merchandising=featured"}
    products={showLatest && sections.fallbackProduct ? [sections.fallbackProduct] : sections.featured}
    badge={showLatest ? "Latest" : "Featured"}
  />
  {reviews.length>0&&<section className="container-luxe py-14 sm:py-20"><Reveal><div className="mb-10 text-center"><p className="eyebrow">Customer notes</p><h2 className="section-heading mt-2">Loved by our customers</h2></div></Reveal><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{reviews.map((r,i)=><Reveal key={r.id} delay={i*.04}><div className="h-full rounded-sm border border-espresso/20 bg-white p-6"><div className="mb-3 flex gap-0.5">{Array.from({length:5}).map((_,n)=><Star key={n} size={13} className={n<r.rating?"fill-lagoon text-lagoon":"text-lagoon/30"}/>)}</div>{r.title&&<p className="mb-1 font-medium">{r.title}</p>}<p className="text-sm leading-relaxed text-cocoa/70">{r.body}</p><p className="mt-4 text-xs text-lagoon">{r.customerName}{r.isVerifiedPurchase&&" · Verified Purchase"}</p></div></Reveal>)}</div></section>}
  <section className="boutique-news py-14"><div className="container-luxe max-w-xl text-center"><h2 className="section-heading">Let’s Stay in Touch</h2><p className="mt-2 text-sm text-cocoa/65">Be first to hear about new collections and seasonal drops.</p><form className="mt-6 flex flex-col gap-3 sm:flex-row" action="/api/newsletter" method="post"><input type="email" name="email" required placeholder="Your email address" className="min-w-0 flex-1 rounded-sm border border-espresso/40 bg-white px-5 py-3 text-sm outline-none focus:border-lagoon"/><button className="boutique-cta">Subscribe</button></form></div></section>
 </div>;
}
