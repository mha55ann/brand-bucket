import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db/client";
import { categories, products } from "@/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { logAudit } from "@/lib/audit";

const updateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  sortOrder: z.coerce.number().int().optional(),
  isEnabled: z.boolean().optional(),
}).refine((data) => Object.keys(data).length > 0, { message: "At least one field is required" });

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid category data", issues: parsed.error.flatten() }, { status: 400 });

  try {
    const [updated] = await db.update(categories).set({
      ...parsed.data,
      description: parsed.data.description === "" ? null : parsed.data.description,
      imageUrl: parsed.data.imageUrl === "" ? null : parsed.data.imageUrl,
    }).where(eq(categories.id, id)).returning();
    if (!updated) return NextResponse.json({ error: "Category not found" }, { status: 404 });
    await logAudit({
      actorId: (session.user as { id?: string }).id ?? null,
      action: parsed.data.isEnabled === undefined ? "CATEGORY_UPDATED" : parsed.data.isEnabled ? "CATEGORY_ENABLED" : "CATEGORY_DISABLED",
      entity: "Category",
      entityId: id,
    });
    return NextResponse.json({ ok: true, category: updated });
  } catch {
    return NextResponse.json({ error: "Could not update category. Check whether its slug is already in use." }, { status: 409 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  try {
    const [category] = await db.select({ id: categories.id }).from(categories).where(eq(categories.id, id)).limit(1);
    if (!category) return NextResponse.json({ error: "Category not found" }, { status: 404 });

    const [assignedProduct] = await db.select({ id: products.id }).from(products).where(eq(products.categoryId, id)).limit(1);
    if (assignedProduct) {
      return NextResponse.json({
        error: "This category is assigned to one or more products. Move those products to another category before deleting it.",
      }, { status: 409 });
    }

    await db.update(categories).set({ parentId: null }).where(eq(categories.parentId, id));
    await db.delete(categories).where(eq(categories.id, id));
    await logAudit({
      actorId: (session.user as { id?: string }).id ?? null,
      action: "CATEGORY_DELETED",
      entity: "Category",
      entityId: id,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Category could not be deleted. It may still be in use." }, { status: 409 });
  }
}
