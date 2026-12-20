import { NextResponse } from "next/server";
import { lt } from "drizzle-orm";
import { decodeReceipt } from "@/server/receipt";
import { db } from "@/db/client";
import { paymentProofs } from "@/db/schema";
import { getCustomerSessionFromRequest } from "@/lib/customer-session";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const customer = await getCustomerSessionFromRequest(req);
  if (!customer) return NextResponse.json({ error: "Sign in to upload a receipt." }, { status: 401 });
  if (!(await rateLimit("proof:" + customer.id, 5, 60000)).ok)
    return NextResponse.json({ error: "Please wait before uploading again." }, { status: 429 });
  if (Number(req.headers.get("content-length")) > 6 * 1024 * 1024)
    return NextResponse.json({ error: "Request too large." }, { status: 413 });
  const file = (await req.formData().catch(() => null))?.get("file");
  const image = await decodeReceipt(file ?? null);
  if (!image)
    return NextResponse.json({ error: "Select a JPEG, PNG or WebP image up to 5 MB." }, { status: 400 });
  await db.delete(paymentProofs).where(lt(paymentProofs.expiresAt, new Date()));
  const [proof] = await db
    .insert(paymentProofs)
    .values({ accountId: customer.id, image, expiresAt: new Date(Date.now() + 86400000) })
    .returning({ id: paymentProofs.id });
  return NextResponse.json({ id: proof!.id }, { status: 201 });
}
