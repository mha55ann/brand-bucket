import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { orders, orderItems, productVariants, payments, auditLogs } from "@/db/schema";
import { nextOrderStatuses, nextPaymentStatuses } from "@/lib/order-workflow";

type Order = typeof orders.$inferSelect;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export class WorkflowError extends Error {}
async function restoreStock(tx: Tx, orderId: string) {
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  for (const item of items) {
    await tx
      .update(productVariants)
      .set({ stock: sql`${productVariants.stock} + ${item.quantity}` })
      .where(eq(productVariants.id, item.variantId));
  }
}
export async function expireReservations() {
  const due = await db
    .select({ id: orders.id, gatewaySession:orders.gatewaySession })
    .from(orders)
    .where(lt(orders.reservedUntil, new Date()))
    .limit(100);
  for (const { id,gatewaySession } of due) {
    if(gatewaySession){
      const {gateway,settleSession}=await import("./gateway");
      try {
        const session = await gateway().checkout.sessions.retrieve(gatewaySession);
        await settleSession(session, session.status === "expired");
      } catch {
        console.error("Reservation reconciliation deferred for order", id);
      }
      continue;
    }
    await db.transaction(async (tx) => {
      const [expired] = await tx
        .update(orders)
        .set({ status: "CANCELLED", reservedUntil: null })
        .where(and(eq(orders.id, id), lt(orders.reservedUntil, new Date())))
        .returning({ id: orders.id });
      if (!expired) return;
      await restoreStock(tx, id);
      await tx.insert(auditLogs).values({ action: "RESERVATION_EXPIRED", entity: "Order", entityId: id });
    });
  }
}
export async function updateOrder(
  id: string,
  actorId: string,
  patch: Partial<Pick<Order, "status" | "paymentStatus" | "adminNotes">>,
) {
  return db.transaction(async (tx) => {
    const [prev] = await tx.select().from(orders).where(eq(orders.id, id));
    if (!prev) return null;
    const [paymentRecord]=await tx.select({method:payments.method}).from(payments).where(eq(payments.orderId,id));
    if(paymentRecord?.method==="STRIPE" && prev.paymentStatus!=="FULLY_PAID" && prev.paymentStatus!=="REFUNDED" &&
      ((patch.status && patch.status!==prev.status)||(patch.paymentStatus && patch.paymentStatus!==prev.paymentStatus)))
      throw new WorkflowError("Await the payment provider's confirmation or expiry.");
    const status = patch.status ?? prev.status;
    const payment = patch.paymentStatus ?? prev.paymentStatus;
    if (status !== prev.status && !nextOrderStatuses[prev.status]?.includes(status))
      throw new WorkflowError("This order status transition is unavailable.");
    if (payment !== prev.paymentStatus && !nextPaymentStatuses[prev.paymentStatus]?.includes(payment))
      throw new WorkflowError("This payment status transition is unavailable.");
    if (
      payment !== prev.paymentStatus &&
      ["CANCELLED", "RETURNED"].includes(status) &&
      payment !== "REFUNDED"
    )
      throw new WorkflowError("Only refunds can be recorded on a closed order.");
    if (
      payment !== prev.paymentStatus &&
      payment === "ADVANCE_RECEIVED" &&
      !(prev.advanceAmount && prev.advanceAmount > 0)
    )
      throw new WorkflowError("Record full payment for this order.");
    if (payment === "REFUNDED" && !["CANCELLED", "RETURNED"].includes(status))
      throw new WorkflowError("Cancel or return the order before recording a refund.");
    if (
      status !== prev.status &&
      ["CONFIRMED", "ADVANCE_RECEIVED"].includes(status) &&
      (prev.orderType === "STANDARD"
        ? payment !== "FULLY_PAID"
        : (prev.advanceAmount ?? 0) > 0 && !["FULLY_PAID", "ADVANCE_RECEIVED"].includes(payment))
    )
      throw new WorkflowError("Verify the required payment before confirming this order.");
    if (status === "DELIVERED" && payment !== "FULLY_PAID")
      throw new WorkflowError("Record payment before marking delivered.");
    if (status !== prev.status && ["CANCELLED", "RETURNED"].includes(status)) await restoreStock(tx, id);
    const held =
      ["PENDING", "WHATSAPP_CONTACTED", "AWAITING_ADVANCE"].includes(status) &&
      ["UNPAID", "ADVANCE_PENDING"].includes(payment);
    const [updated] = await tx
      .update(orders)
      .set({ ...patch, reservedUntil: held ? prev.reservedUntil : null })
      .where(eq(orders.id, id))
      .returning();
    if (payment !== prev.paymentStatus) {
      const received =
        payment === "FULLY_PAID"
          ? prev.total
          : payment === "ADVANCE_RECEIVED"
            ? (prev.advanceAmount ?? 0)
            : 0;
      const verification = { received, verifiedAt: new Date(), verifiedBy: actorId };
      await tx
        .insert(payments)
        .values({ orderId: id, method: prev.orderType === "COD" ? "COD" : "LEGACY", ...verification })
        .onConflictDoUpdate({ target: payments.orderId, set: verification });
    }
    await tx
      .insert(auditLogs)
      .values({
        actorId,
        action: "ORDER_UPDATED",
        entity: "Order",
        entityId: id,
        metadata: JSON.stringify({
          from: prev.status,
          to: status,
          paymentFrom: prev.paymentStatus,
          paymentTo: payment,
        }),
      });
    return updated;
  });
}
