import { auth } from "@/auth";
import { db } from "@/db/client";
import { payments, paymentProofs, guestReceipts } from "@/db/schema";
import { eq, sql } from "drizzle-orm";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await auth())?.user) return new Response(null, { status: 401 });
  const { id } = await params;
  const [accountProof] = await db
    .select({ image: paymentProofs.image })
    .from(payments)
    .innerJoin(paymentProofs, eq(payments.proofId, paymentProofs.id))
    .where(eq(payments.orderId, id));
  const [guestProof] =
    accountProof ||
    !(await db.get(sql`SELECT 1 FROM sqlite_schema WHERE type='table' AND name='guest_receipts'`))
      ? []
      : await db
          .select({ image: guestReceipts.image })
          .from(guestReceipts)
          .where(eq(guestReceipts.orderId, id));
  const proof = accountProof ?? guestProof;
  if (!proof) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(proof.image), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
