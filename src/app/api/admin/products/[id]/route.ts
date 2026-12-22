import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db/client";
import { products, orderItems, auditLogs } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { productInputSchema } from "@/lib/validation/product";
import { upsertProduct } from "@/server/admin-products";
import { logAudit } from "@/lib/audit";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const product = await db.query.products.findFirst({
    where: eq(products.id, id),
    with: { images: true, variants: true },
  });
  if (!product) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ product });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await db.query.products.findFirst({ where: eq(products.id, id) });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = productInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid product data", issues: parsed.error.flatten() }, { status: 400 });
  }

  try {
    await upsertProduct(parsed.data, id);
    await logAudit({
      actorId: (session.user as { id?: string }).id ?? null,
      action: "PRODUCT_UPDATED", entity: "Product", entityId: id,
    });
    return NextResponse.json({ id });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update product";
    if(message.startsWith("Inventory changed")) return NextResponse.json({error:message},{status:409});
    const isConflict = message.toLowerCase().includes("unique");
    return NextResponse.json(
      { error: isConflict ? "Slug, SKU, or a variant SKU is already in use" : "Failed to update product" },
      { status: isConflict ? 409 : 500 }
    );
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await db.query.products.findFirst({ where: eq(products.id, id) });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (new URL(req.url).searchParams.get("permanent") === "1") {
    const body = await req.json().catch(() => null);
    if (!existing.sku || body?.sku !== existing.sku) {
      return NextResponse.json({error:"Confirm the current product SKU."},{status:400});
    }
    const result = await db.transaction(async tx => {
      const [linked] = await tx.select({id:orderItems.id}).from(orderItems).where(eq(orderItems.productId,id)).limit(1);
      if (linked) return "linked";
      const [deleted] = await tx.delete(products).where(and(eq(products.id,id),eq(products.sku,existing.sku))).returning({id:products.id});
      if (!deleted) return "changed";
      await tx.insert(auditLogs).values({
        actorId: (session.user as {id?:string}).id ?? null,
        action:"PRODUCT_DELETED",entity:"Product",entityId:id,metadata:JSON.stringify({sku:existing.sku})
      });
      return "deleted";
    });
    if (result !== "deleted") return NextResponse.json({error:result==="linked"
      ? "This product has order history. Unpublish it from Edit Product instead."
      : "Product changed. Refresh and try again."},{status:409});
    return NextResponse.json({ok:true});
  }
  await db.update(products).set({ isPublished: false }).where(eq(products.id, id));
  await logAudit({
    actorId: (session.user as { id?: string }).id ?? null,
    action: "PRODUCT_UNPUBLISHED", entity: "Product", entityId: id,
  });
  return NextResponse.json({ ok: true });
}

