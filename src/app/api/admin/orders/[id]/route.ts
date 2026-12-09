import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db/client";
import { orders } from "@/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { updateOrder, WorkflowError } from "@/server/order-workflow";

const updateSchema = z.object({
  status: z.enum([
    "PENDING","WHATSAPP_CONTACTED","AWAITING_ADVANCE","ADVANCE_RECEIVED","CONFIRMED",
    "PROCESSING","SHIPPED","OUT_FOR_DELIVERY","DELIVERED","CANCELLED","RETURNED",
  ]).optional(),
  paymentStatus: z.enum(["UNPAID","ADVANCE_PENDING","ADVANCE_RECEIVED","FULLY_PAID","REFUNDED"]).optional(),
  adminNotes: z.string().max(2000).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  // Defense in depth — middleware already gates /api/admin/*, but every
  // sensitive route re-checks the session itself.
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const order = await updateOrder(id,session.user.id!,parsed.data);
    if (!order) return NextResponse.json({error:"Order not found"},{status:404});
    return NextResponse.json({ order });
  } catch (error) {
    if (error instanceof WorkflowError) return NextResponse.json({error:error.message},{status:409});
    throw error;
  }
}
