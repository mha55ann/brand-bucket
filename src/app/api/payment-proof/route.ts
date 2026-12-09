import { NextResponse } from "next/server";
import { lt } from "drizzle-orm";
import sharp from "sharp";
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
  if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024)
    return NextResponse.json({ error: "Select an image up to 5 MB." }, { status: 400 });
  let image: Buffer;
  try {
    const decoder = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 25000000 });
    const meta = await decoder.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format ?? "")) throw Error();
    image = await decoder
      .rotate()
      .resize(1500, 1500, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
    if (image.length > 1024 * 1024) throw Error();
  } catch {
    return NextResponse.json({ error: "Select a smaller JPEG, PNG or WebP image." }, { status: 400 });
  }
  await db.delete(paymentProofs).where(lt(paymentProofs.expiresAt, new Date()));
  const [proof] = await db
    .insert(paymentProofs)
    .values({ accountId: customer.id, image, expiresAt: new Date(Date.now() + 86400000) })
    .returning({ id: paymentProofs.id });
  return NextResponse.json({ id: proof!.id }, { status: 201 });
}
