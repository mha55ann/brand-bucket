import {cardInventory} from "@/lib/product-card-data";
import { db } from "@/db/client";
import { products, productImages, productVariants, categories, reviews, heroBanners } from "@/db/schema";
import { and, eq, desc, asc, sql, gte, lte, inArray, like, or } from "drizzle-orm";
import type { MarketCode } from "@/lib/market-types";
import { getMarketPricing } from "@/lib/regional-pricing";
export interface ProductListFilters { categorySlug?:string;collection?:string;market?:"PK"|"UK"|"US";gender?:"WOMEN"|"MEN"|"UNISEX";minPrice?:number;maxPrice?:number;search?:string;sort?:"newest"|"price_asc"|"price_desc"|"popular"|"trending"|"rating";page?:number;pageSize?:number;isBestseller?:boolean;isNewArrival?:boolean;isTrending?:boolean;isFeatured?:boolean; }
export async function listProducts(filters:ProductListFilters={}) {
 const page=filters.page??1,pageSize=filters.pageSize??12;const conditions=[eq(products.isPublished,true)];
 if(filters.market){conditions.push(like(products.markets,`%"${filters.market}"%`));if(filters.market==="UK")conditions.push(sql`json_extract(${products.regionalPrices}, '$.UK.price') IS NOT NULL`);if(filters.market==="US")conditions.push(sql`json_extract(${products.regionalPrices}, '$.US.price') IS NOT NULL`);}
 if(filters.gender)conditions.push(eq(products.gender,filters.gender));if(filters.collection)conditions.push(eq(products.collection,filters.collection));
 if(filters.isBestseller)conditions.push(eq(products.isBestseller,true));if(filters.isNewArrival)conditions.push(eq(products.isNewArrival,true));if(filters.isTrending)conditions.push(eq(products.isTrending,true));if(filters.isFeatured)conditions.push(eq(products.isFeatured,true));
 if(filters.search)conditions.push(or(like(products.name,`%${filters.search}%`),like(products.brand,`%${filters.search}%`),like(products.tags,`%${filters.search}%`))!);
 const marketPrice=filters.market==="UK"?sql.raw("CAST(json_extract(products.regional_prices, '$.UK.price') AS INTEGER)"):filters.market==="US"?sql.raw("CAST(json_extract(products.regional_prices, '$.US.price') AS INTEGER)"):sql`${products.price}`;
 if(filters.minPrice!=null)conditions.push(gte(marketPrice,filters.minPrice));if(filters.maxPrice!=null)conditions.push(lte(marketPrice,filters.maxPrice));
 if(filters.categorySlug){const cat=await db.query.categories.findFirst({where:eq(categories.slug,filters.categorySlug)});conditions.push(cat && cat.isEnabled ? eq(products.categoryId,cat.id) : sql`0=1`);}
 const orderBy=filters.sort==="price_asc"?[asc(marketPrice)]:filters.sort==="price_desc"?[desc(marketPrice)]:filters.sort==="trending"?[desc(products.isTrending),desc(products.createdAt)]:filters.sort==="popular"?[desc(products.isBestseller),desc(products.createdAt)]:[desc(products.createdAt)];
 const rows=await db.select().from(products).where(and(...conditions)).orderBy(...orderBy).limit(pageSize).offset((page-1)*pageSize);
 const totalRow=await db.select({count:sql<number>`count(*)`}).from(products).where(and(...conditions));const total=totalRow[0]?.count??0;const ids=rows.map(p=>p.id);
 const images=ids.length?await db.select().from(productImages).where(inArray(productImages.productId,ids)):[];const variants=ids.length?await db.select().from(productVariants).where(inArray(productVariants.productId,ids)):[];
 const items=rows.flatMap(p=>{const pricing=filters.market?getMarketPricing(p,filters.market):{price:p.price,salePrice:p.salePrice,currency:"PKR" as const};if(!pricing)return[];const imgs=images.filter(i=>i.productId===p.id).sort((a,b)=>a.sortOrder-b.sortOrder);const vars=variants.filter(v=>v.productId===p.id&&!v.archived);const stock=vars.reduce((s,v)=>s+v.stock,0);const first=vars.find(v=>v.stock>0)??vars[0];return{...p,...pricing,thumbnail:imgs[0]?.url??"/placeholder-product.svg",...cardInventory(vars),sizes:[...new Set(vars.map(v=>v.size).filter(Boolean))],firstVariantId:first?.id};});
 return{items,total,page,pageSize,pageCount:Math.max(1,Math.ceil(total/pageSize))};
}
export async function getProductBySlug(slug:string,market?:MarketCode){const p=await db.query.products.findFirst({where:and(eq(products.slug,slug),eq(products.isPublished,true),...(market?[like(products.markets,`%"${market}"%`)]:[])),with:{category:true,images:{orderBy:(i,{asc})=>[asc(i.sortOrder)]},variants:{where:eq(productVariants.archived,false)},reviews:{where:eq(reviews.isApproved,true),orderBy:(r,{desc})=>[desc(r.createdAt)]}}});if(!p)return null;const pricing=market?getMarketPricing(p,market):{price:p.price,salePrice:p.salePrice,currency:"PKR" as const};return pricing?{...p,...pricing}:null;}
export async function getRelatedProducts(productId:string,categoryId:string,limit=4,market?:MarketCode){const rows=await db.select().from(products).where(and(eq(products.categoryId,categoryId),eq(products.isPublished,true),...(market?[like(products.markets,`%"${market}"%`)]:[]),sql`${products.id} != ${productId}`)).limit(limit);const ids=rows.map(p=>p.id);const images=ids.length?await db.select().from(productImages).where(inArray(productImages.productId,ids)):[];const variants=ids.length?await db.select().from(productVariants).where(inArray(productVariants.productId,ids)):[];return rows.flatMap(p=>{const pricing=market?getMarketPricing(p,market):{price:p.price,salePrice:p.salePrice,currency:"PKR" as const};return pricing?[{...p,...pricing,...cardInventory(variants.filter(v=>v.productId===p.id)),thumbnail:images.find(i=>i.productId===p.id)?.url??"/placeholder-product.svg"}]:[];});}
export async function getFeaturedSections(market?:MarketCode){const [bestsellers,newArrivals,trending,featured,fallbackProduct]=await Promise.all([listProducts({isBestseller:true,sort:"popular",pageSize:8,market}).then(r=>r.items),listProducts({isNewArrival:true,sort:"newest",pageSize:8,market}).then(r=>r.items),listProducts({isTrending:true,sort:"trending",pageSize:8,market}).then(r=>r.items),listProducts({isFeatured:true,sort:"newest",pageSize:8,market}).then(r=>r.items),listProducts({sort:"newest",pageSize:1,market}).then(r=>r.items[0]??null)]);return{bestsellers,newArrivals,trending,featured,fallbackProduct};}
export async function getActiveHeroBanner(){return db.query.heroBanners.findFirst({where:eq(heroBanners.isActive,true),orderBy:(b,{asc,desc})=>[asc(b.displayOrder),desc(b.updatedAt)]});}
export async function listCategories() {
  // Keep empty departments out of shop filters and show their "Coming soon" cards.
  return db.select().from(categories).where(and(
    eq(categories.isEnabled, true),
    inArray(categories.id, db.select({id:products.categoryId}).from(products)
      .where(and(eq(products.isPublished,true),like(products.markets,'%"PK"%'))))
  )).orderBy(asc(categories.sortOrder));
}
export async function listFeaturedReviews(limit=6){return db.query.reviews.findMany({where:eq(reviews.isApproved,true),orderBy:(r,{desc})=>[desc(r.isFeatured),desc(r.createdAt)],limit,with:{product:true}});}
