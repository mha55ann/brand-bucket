import { invalidProduct, productSaveError } from "@/server/product-save-errors";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db/client";
import { products } from "@/db/schema";
import { productInputSchema } from "@/lib/validation/product";
import { upsertProduct } from "@/server/admin-products";
import { desc } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db.query.products.findMany({
    orderBy: [desc(products.createdAt)],
    with: { category: true, variants: true, images: true },
  });
  return NextResponse.json({ products: rows });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = productInputSchema.safeParse(body);
  if (!parsed.success) {
    return invalidProduct(parsed.error);
  }

  try {
    const actorId = (session.user as { id?: string }).id ?? null;
    const id = await upsertProduct(parsed.data, undefined, actorId);
    return NextResponse.json({ id }, { status: 201 });
  } catch (err) {
    return productSaveError(err);
  }
}
