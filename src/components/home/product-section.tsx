import Link from "next/link";
import { ProductCard,type ProductCardData } from "@/components/product/product-card";
import { Reveal } from "@/components/ui/reveal";
export function ProductSection({title,eyebrow,viewAllHref,products,badge}:{title:string;eyebrow:string;viewAllHref:string;products:ProductCardData[];badge:"Bestseller"|"New"|"Trending"|"Featured"}) {
 if(!products.length)return null;
 return <section className="container-luxe border-t border-[#AC8887]/15 py-14 sm:py-20"><Reveal><div className="mb-8 flex items-end justify-between gap-4"><div><p className="eyebrow">{eyebrow}</p><h2 className="section-heading mt-2">{title}</h2></div><Link href={viewAllHref} className="shrink-0 pb-1 text-xs font-semibold uppercase tracking-wider text-[#E07A5F] transition hover:text-[#2B2323]">View all ↗</Link></div></Reveal>
 <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">{products.slice(0,8).map((p,i)=><Reveal key={p.id} delay={i*.045}><ProductCard product={{...p,isBestseller:badge==="Bestseller"||p.isBestseller,isNewArrival:badge==="New"||p.isNewArrival,isTrending:badge==="Trending"||p.isTrending,isFeatured:badge==="Featured"||p.isFeatured,reviewCount:0,rating:5}} index={i}/></Reveal>)}</div></section>;
}
