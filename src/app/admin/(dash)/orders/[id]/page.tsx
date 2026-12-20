import { notFound } from "next/navigation";
import { payments } from "@/db/schema";
import { db } from "@/db/client";
import { eq } from "drizzle-orm";
import { orders } from "@/db/schema";
import { formatPaise } from "@/lib/money";
import { OrderStatusForm } from "@/components/admin/order-status-form";

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, id),
    with: { customer: true, items: true },
  });
  if (!order) notFound();
  const [payment] = await db.select().from(payments).where(eq(payments.orderId,id));
  const paymentProofUrl = payment?.proofId || (!order.customer.accountId && order.checkoutKey?.startsWith("guest:") && order.orderType === "STANDARD" && payment?.method !== "STRIPE") ? "/api/admin/orders/" + id + "/proof" : null;
  const paymentMethod = payment?.method;
  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl">{order.orderNumber}</h1>
          <p className="text-sm text-charcoal/50">
            Placed {new Date(order.createdAt).toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <section className="rounded-xl border border-charcoal/10 bg-ivory p-5">
            <h2 className="mb-3 font-medium">Items</h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-charcoal/10 text-left text-charcoal/50">
                  <th className="py-2 font-normal">Product</th>
                  <th className="py-2 font-normal">Variant</th>
                  <th className="py-2 font-normal">Qty</th>
                  <th className="py-2 font-normal">Unit Price</th>
                  <th className="py-2 font-normal">Line Total</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item) => (
                  <tr key={item.id} className="border-b border-charcoal/5">
                    <td className="py-2.5">{item.nameSnapshot}</td>
                    <td className="py-2.5 text-charcoal/60">{[item.sizeSnapshot, item.colorSnapshot].filter(Boolean).join(" · ") || "—"}</td>
                    <td className="py-2.5">{item.quantity}</td>
                    <td className="py-2.5">{formatPaise(item.unitPrice,order.currency)}</td>
                    <td className="py-2.5">{formatPaise(item.lineTotal,order.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 flex flex-col items-end gap-1 text-sm">
              <div className="flex w-48 justify-between text-charcoal/70"><span>Subtotal</span><span>{formatPaise(order.subtotal,order.currency)}</span></div>
              {order.discountTotal > 0 && (
                <div className="flex w-48 justify-between text-charcoal/70"><span>Discount</span><span>-{formatPaise(order.discountTotal,order.currency)}</span></div>
              )}
              <div className="flex w-48 justify-between text-charcoal/70"><span>Delivery</span><span>{formatPaise(order.deliveryFee,order.currency)}</span></div>
              {order.couponDiscount>0 && <p>Coupon {order.couponCode}: −{formatPaise(order.couponDiscount,order.currency)}</p>}
              {order.tax>0 && <p>Tax: {formatPaise(order.tax,order.currency)}</p>}
              <div className="flex w-48 justify-between border-t border-charcoal/10 pt-1 font-medium"><span>Total</span><span>{formatPaise(order.total,order.currency)}</span></div>
              {order.orderType === "COD" && (
                <>
                  <div className="mt-2 flex w-48 justify-between text-charcoal/70"><span>COD fee (included in delivery)</span><span>Rs. 120</span></div>
                  <div className="flex w-48 justify-between text-charcoal/70"><span>Pay on delivery</span><span>{formatPaise(order.remainingAmount ?? order.total,order.currency)}</span></div>
                </>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-charcoal/10 bg-ivory p-5">
            <h2 className="mb-3 font-medium">Customer</h2>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-charcoal/50">Name</dt><dd>{order.customer.name}</dd></div>
              <div><dt className="text-charcoal/50">Phone</dt><dd>{order.customer.phone}</dd></div>
              <div><dt className="text-charcoal/50">WhatsApp</dt><dd>{order.customer.whatsapp}</dd></div>
              <div><dt className="text-charcoal/50">Email</dt><dd>{order.customer.email || "—"}</dd></div>
              <div className="col-span-2"><dt className="text-charcoal/50">Address</dt>
                <dd>{[order.customer.addressLine, order.customer.area, order.customer.city, order.customer.district, order.customer.state, order.customer.pincode].filter(Boolean).join(", ")}</dd>
              </div>
              {order.deliveryInstructions && (
                <div className="col-span-2"><dt className="text-charcoal/50">Delivery Notes</dt><dd>{order.deliveryInstructions}</dd></div>
              )}
            </dl>
            <a
              href={`https://wa.me/${order.customer.whatsapp.replace(/\D/g, "")}`}
              target="_blank" rel="noreferrer"
              className="mt-4 inline-block rounded-full bg-[#25D366] px-4 py-2 text-xs font-medium text-white"
            >
              Message on WhatsApp
            </a>
          </section>

          {paymentMethod==="STRIPE" ? <section className="border rounded-xl p-5">Card payment · {order.paymentStatus.replaceAll("_"," ")} · {order.market}</section> : order.orderType === "COD" ? (
            <section className="rounded-xl border border-charcoal/10 bg-ivory p-5">
              <h2 className="mb-3 font-medium">Payment</h2>
              <p className="text-sm">Advance amount: {formatPaise(order.advanceAmount ?? 0,order.currency)}.</p>
              <p className="mt-2 text-sm font-medium">Amount due on delivery: {formatPaise(order.remainingAmount ?? order.total,order.currency)}</p>
            </section>
          ) : (
            <section className="rounded-xl border border-charcoal/10 bg-ivory p-5">
              <h2 className="mb-3 font-medium">Advance Payment Proof</h2>
              <p className="mb-2 text-sm">Method: {paymentMethod ?? "Not recorded"} · Status: {order.paymentStatus.replaceAll("_"," ")}</p>
              {paymentProofUrl ? <a href={paymentProofUrl} target="_blank" rel="noreferrer" className="text-sm text-blue-700 underline">Open payment screenshot</a> : <p className="text-sm text-red-700">No private receipt is attached. For older orders, consult the original order message.</p>}
              {paymentProofUrl && <img src={paymentProofUrl} alt="Customer payment screenshot" className="mt-3 max-h-[420px] max-w-full rounded-lg border border-charcoal/10 object-contain" />}
            </section>
          )}

          <section className="rounded-xl border border-charcoal/10 bg-ivory p-5">
            <h2 className="mb-3 font-medium">WhatsApp Order Summary</h2>
            <pre className="whitespace-pre-wrap rounded-md bg-cream/50 p-4 text-xs text-charcoal/70">{order.whatsappMessage}</pre>
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <OrderStatusForm
            orderId={order.id}
            currentStatus={order.status}
            currentPaymentStatus={order.paymentStatus}
            currentNotes={order.adminNotes ?? ""}
            orderType={order.orderType}
          />
        </div>
      </div>
    </div>
  );
}
