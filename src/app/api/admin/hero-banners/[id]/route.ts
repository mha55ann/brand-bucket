import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db/client";
import { heroBanners } from "@/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";
const imageUrl=z.string().trim().min(1).max(1000).refine(v=>v.startsWith("/")||/^https?:\/\//i.test(v),"Enter a valid image URL");
const schema=z.object({title:z.string().trim().min(2).max(140).optional(),subtitle:z.string().trim().min(2).max(500).optional(),ctaText:z.string().trim().min(1).max(40).optional(),ctaLink:z.string().trim().min(1).max(300).refine(v=>(v.startsWith("/")&&!v.startsWith("//"))||/^https?:\/\//i.test(v),"Enter an internal path or http(s) URL").optional(),badgeText:z.string().trim().max(60).nullable().optional(),desktopImageUrl:imageUrl.optional(),mobileImageUrl:imageUrl.nullable().optional(),displayOrder:z.coerce.number().int().min(0).max(10000).optional(),isActive:z.boolean().optional()});
async function isSuperAdmin(){const s=await auth();return Boolean(s?.user&&(s.user as {role?:string}).role==="SUPER_ADMIN");}
export async function PATCH(req:Request,{params}:{params:Promise<{id:string}>}) {
 if(!(await isSuperAdmin()))return NextResponse.json({error:"Only a super admin can manage hero banners"},{status:403});
 const {id}=await params;const current=await db.query.heroBanners.findFirst({where:eq(heroBanners.id,id)});if(!current)return NextResponse.json({error:"Hero banner not found"},{status:404});
 const parsed=schema.safeParse(await req.json().catch(()=>null));if(!parsed.success||!Object.keys(parsed.data??{}).length)return NextResponse.json({error:"Invalid banner update",issues:parsed.success?undefined:parsed.error.flatten()},{status:400});
 if(parsed.data.isActive===true)await db.update(heroBanners).set({isActive:false}).where(eq(heroBanners.isActive,true));
 const [banner]=await db.update(heroBanners).set({...parsed.data,updatedAt:new Date()}).where(eq(heroBanners.id,id)).returning();return NextResponse.json({banner});
}
export async function DELETE(_req:Request,{params}:{params:Promise<{id:string}>}) {
 if(!(await isSuperAdmin()))return NextResponse.json({error:"Only a super admin can manage hero banners"},{status:403});
 const {id}=await params;const [deleted]=await db.delete(heroBanners).where(eq(heroBanners.id,id)).returning({id:heroBanners.id});if(!deleted)return NextResponse.json({error:"Hero banner not found"},{status:404});return NextResponse.json({ok:true});
}
