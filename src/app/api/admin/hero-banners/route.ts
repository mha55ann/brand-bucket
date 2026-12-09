import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db/client";
import { heroBanners } from "@/db/schema";
import { asc } from "drizzle-orm";
import { z } from "zod";
const imageUrl=z.string().trim().min(1).max(1000).refine(v=>v.startsWith("/")||/^https?:\/\//i.test(v),"Enter a valid image URL");
const schema=z.object({title:z.string().trim().min(2).max(140),subtitle:z.string().trim().max(500).default(""),ctaText:z.string().trim().min(1).max(40).default("Shop Now"),ctaLink:z.string().trim().min(1).max(300).refine(v=>(v.startsWith("/")&&!v.startsWith("//"))||/^https?:\/\//i.test(v),"Enter an internal path or http(s) URL").default("/shop"),badgeText:z.string().trim().max(60).nullable().optional(),desktopImageUrl:imageUrl,mobileImageUrl:imageUrl.nullable().optional(),displayOrder:z.coerce.number().int().min(0).max(10000).default(0)});
async function isSuperAdmin(){const s=await auth();return Boolean(s?.user&&(s.user as {role?:string}).role==="SUPER_ADMIN");}
export async function GET(){if(!(await isSuperAdmin()))return NextResponse.json({error:"Unauthorized"},{status:403});const banners=await db.query.heroBanners.findMany({orderBy:[asc(heroBanners.displayOrder)]});return NextResponse.json({banners});}
export async function POST(req:Request){if(!(await isSuperAdmin()))return NextResponse.json({error:"Only a super admin can manage hero banners"},{status:403});const body=await req.json().catch(()=>null);const parsed=schema.safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid banner details",issues:parsed.error.flatten()},{status:400});const [banner]=await db.insert(heroBanners).values({...parsed.data,badgeText:parsed.data.badgeText||null,mobileImageUrl:parsed.data.mobileImageUrl||null}).returning();return NextResponse.json({banner},{status:201});}
