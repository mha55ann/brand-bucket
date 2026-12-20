import { db } from "@/db/client";
import { orders } from "@/db/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import Link from "next/link";
import { PaidBag } from "./paid-bag";

export default async function Confirmation({
  searchParams,
}: {
  searchParams: Promise<{ session?: string }>;
}) {
  const { session } = await searchParams;
  if (typeof session !== "string" || !session.startsWith("cs_") || session.length > 255) notFound();
  const [order] = await db
    .select({ number: orders.orderNumber, payment: orders.paymentStatus, key: orders.checkoutKey })
    .from(orders)
    .where(eq(orders.gatewaySession, session));
  if (!order?.key?.startsWith("guest:")) notFound();
  return (
    <section className="boutique-panel mx-auto my-12 grid max-w-lg gap-4 p-8 text-center">
      <h1 className="font-display text-3xl">Order {order.number}</h1>
      {order.payment === "FULLY_PAID" ? (
        <>
          <PaidBag number={order.number} />
          <p>Thank you! Your payment is confirmed.</p>
          <Link href="/shop" className="boutique-action p-3">
            Continue shopping
          </Link>
        </>
      ) : (
        <p>
          Payment status: {order.payment.replaceAll("_", " ")}. Refresh to check again before making another
          payment.
        </p>
      )}
    </section>
  );
}
