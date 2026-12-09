import {NextResponse} from "next/server";
import {and,eq,inArray} from "drizzle-orm";
import {z} from "zod";
import {db} from "@/db/client";
import {products} from "@/db/schema";
import {getCurrentMarket,productIsAvailableInMarket} from "@/lib/market";
import {getMarketPricing} from "@/lib/regional-pricing";
import {cardInventory} from "@/lib/product-card-data";

export async function POST(req:Request) {
 const input=z.object({ids:z.array(z.string().max(128)).max(50)}).safeParse(await req.json().catch(()=>null));
 if(!input.success)return NextResponse.json({error:"Invalid saved products."},{status:400});
 const market=await getCurrentMarket();
 const rows=input.data.ids.length ? await db.query.products.findMany({
   where:and(inArray(products.id,input.data.ids),eq(products.isPublished,true)),
   with:{variants:true,images:{orderBy:(i,{asc})=>[asc(i.sortOrder)],limit:1}}
 }) : [];
 return NextResponse.json({products:rows.flatMap(p=>{
   const price=getMarketPricing(p,market);
   if(!price || !productIsAvailableInMarket(p.markets,market))return [];
   return [{id:p.id,slug:p.slug,name:p.name,...price,...cardInventory(p.variants),thumbnail:p.images[0]?.url??"/placeholder-product.svg"}];
 })},{headers:{"Cache-Control":"private, no-store"}});
}
