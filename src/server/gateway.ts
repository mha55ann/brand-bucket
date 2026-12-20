import { clearPurchasedBag } from "./customer-account";
import Stripe from "stripe";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { orders, payments, customers, orderItems, productVariants } from "@/db/schema";
import { sql } from "drizzle-orm";
import { siteUrl } from "@/lib/site-url";
import { cardShipping } from "./card-market";
import { isMarketCode } from "@/lib/market-types";

export function gateway() {
  return new Stripe(process.env.STRIPE_SECRET_KEY!);
}
export async function openCardSession(order: typeof orders.$inferSelect, email?: string) {
  const stripe = gateway();
  if (!isMarketCode(order.market) || cardShipping(order.market) === null || order.status !== "PENDING")
    throw Error("Checkout unavailable");
  if (order.gatewaySession) {
    const existing = await stripe.checkout.sessions.retrieve(order.gatewaySession);
    if (existing.status === "open" && existing.url) return existing.url;
    throw Error("Checkout session closed");
  }
  const expires = Math.floor(order.createdAt.getTime() / 1000) + 3600;
  if (expires - Date.now() / 1000 < 1810) throw Error("Checkout expired");
  const net = order.subtotal - order.couponDiscount;
  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      allowed_payment_method_types: ["card"],
      customer_email: email,
      phone_number_collection: email ? undefined : { enabled: true },
      client_reference_id: order.id,
      metadata: { orderId: order.id },
      automatic_tax: { enabled: true },
      shipping_address_collection: {
        allowed_countries: [order.market === "UK" ? "GB" : order.market === "US" ? "US" : "PK"],
      },
      shipping_options: [
        {
          shipping_rate_data: {
            display_name: "Standard delivery",
            type: "fixed_amount",
            fixed_amount: { amount: order.deliveryFee, currency: order.currency.toLowerCase() },
            tax_behavior: "exclusive",
          },
        },
      ],
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: order.currency.toLowerCase(),
            unit_amount: net,
            tax_behavior: "exclusive",
            product_data: { name: "Brand Bucket order " + order.orderNumber },
          },
        },
      ],
      expires_at: expires,
      success_url: email
        ? siteUrl() + "/account?order=" + encodeURIComponent(order.orderNumber)
        : siteUrl() + "/checkout/confirmation?session={CHECKOUT_SESSION_ID}",
      cancel_url: siteUrl() + "/checkout",
    },
    { idempotencyKey: "bb-session-" + order.id },
  );
  await db
    .update(orders)
    .set({ gatewaySession: session.id })
    .where(and(eq(orders.id, order.id), isNull(orders.gatewaySession)));
  if (!session.url) throw Error("Checkout unavailable");
  return session.url;
}
export async function settleSession(session: Stripe.Checkout.Session, expired: boolean) {
  const id = session.metadata?.orderId;
  if (!id || session.client_reference_id !== id) return;
  await db.transaction(async (tx) => {
    const [o] = await tx.select().from(orders).where(eq(orders.id, id));
    const [p] = await tx.select().from(payments).where(eq(payments.orderId, id));
    if (!o || p?.method !== "STRIPE" || (o.gatewaySession && o.gatewaySession !== session.id)) return;
    if (o.paymentStatus === "FULLY_PAID" || o.paymentStatus === "REFUNDED") return;
    if (expired) {
      if (o.status !== "PENDING" || session.status !== "expired") return;
      await tx
        .update(orders)
        .set({ status: "CANCELLED", reservedUntil: null, gatewaySession: session.id })
        .where(eq(orders.id, id));
      const lines = await tx.select().from(orderItems).where(eq(orderItems.orderId, id));
      for (const line of lines)
        await tx
          .update(productVariants)
          .set({ stock: sql`${productVariants.stock} + ${line.quantity}` })
          .where(eq(productVariants.id, line.variantId));
      return;
    }
    if (session.payment_status !== "paid") return;
    const ship = session.collected_information?.shipping_details;
    const address = ship?.address;
    const tax = session.total_details?.amount_tax ?? 0;
    const net = o.subtotal - o.couponDiscount;
    if (
      o.status !== "PENDING" ||
      !address?.line1 ||
      address.country !== (o.market === "UK" ? "GB" : o.market) ||
      session.currency?.toUpperCase() !== o.currency ||
      session.amount_subtotal !== net ||
      session.amount_total !== net + o.deliveryFee + tax
    )
      throw Error("Payment requires reconciliation");
    await tx
      .update(customers)
      .set({
        name: ship?.name ?? undefined,
        email: session.customer_details?.email ?? undefined,
        phone: session.customer_details?.phone ?? undefined,
        addressLine: [address.line1, address.line2].filter(Boolean).join(", "),
        city: address.city ?? "",
        state: address.state ?? "",
        pincode: address.postal_code ?? "",
      })
      .where(eq(customers.id, o.customerId));
    await tx
      .update(orders)
      .set({
        gatewaySession: session.id,
        tax,
        total: session.amount_total,
        status: "CONFIRMED",
        paymentStatus: "FULLY_PAID",
        reservedUntil: null,
      })
      .where(eq(orders.id, id));
    const [buyer] = await tx
      .select({ accountId: customers.accountId })
      .from(customers)
      .where(eq(customers.id, o.customerId));
    if (buyer?.accountId) {
      const lines = await tx.select().from(orderItems).where(eq(orderItems.orderId, id));
      await clearPurchasedBag(tx, buyer.accountId, o.market, lines);
    }
    await tx
      .update(payments)
      .set({ received: session.amount_total, verifiedAt: new Date() })
      .where(eq(payments.orderId, id));
  });
}
