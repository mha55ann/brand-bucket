import { db } from "@/db/client";
import { customers, orders } from "@/db/schema";
import { eq, sql } from "drizzle-orm";

export default async function AdminCustomersPage() {
  const customerRows = await db.select({
    id:sql<string>`coalesce(${customers.accountId}, ${customers.id})`,
    name:customers.name, phone:customers.phone, city:customers.city,
    currency:orders.currency,
    orderCount:sql<number>`count(*)`,
    totalSpent:sql<number>`sum(case when ${orders.paymentStatus}='FULLY_PAID' then ${orders.total} when ${orders.paymentStatus}='ADVANCE_RECEIVED' then coalesce(${orders.advanceAmount},0) else 0 end)`,
    lastOrderAt:sql<number>`max(${orders.createdAt})`,
  }).from(customers).innerJoin(orders,eq(orders.customerId,customers.id))
    .groupBy(sql`coalesce(${customers.accountId},${customers.id})`,orders.currency).orderBy(sql`max(${orders.createdAt}) desc`);

  return (
    <div>
      <h1 className="mb-6 font-display text-2xl">Customers</h1>
      <div className="overflow-x-auto rounded-xl border border-charcoal/10 bg-ivory">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-charcoal/10 text-left text-charcoal/50">
              <th className="px-4 py-3 font-normal">Name</th>
              <th className="px-4 py-3 font-normal">Phone</th>
              <th className="px-4 py-3 font-normal">City</th>
              <th className="px-4 py-3 font-normal">Orders</th>
              <th className="px-4 py-3 font-normal">Total Spent</th>
              <th className="px-4 py-3 font-normal">Last Order</th>
            </tr>
          </thead>
          <tbody>
            {customerRows.map((c) => {
              const agg = c;
              return (
                <tr key={c.id+c.currency} className="border-b border-charcoal/5">
                  <td className="px-4 py-3">{c.name}</td>
                  <td className="px-4 py-3">{c.phone}</td>
                  <td className="px-4 py-3">{c.city}</td>
                  <td className="px-4 py-3">{agg?.orderCount ?? 0}</td>
                  <td className="px-4 py-3">{c.currency} {((agg.totalSpent ?? 0) / 100).toLocaleString("en-PK")}</td>
                  <td className="px-4 py-3 text-charcoal/60">
                    {agg?.lastOrderAt ? new Date(agg.lastOrderAt * 1000).toLocaleDateString("en-IN") : "—"}
                  </td>
                </tr>
              );
            })}
            {customerRows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-charcoal/40">No customers yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
