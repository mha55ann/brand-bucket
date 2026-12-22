import { it, expect, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  categories,
  customers,
  products,
  orders,
  productVariants,
  orderItems,
} from "@/db/schema";
import { DELETE } from "@/app/api/admin/products/[id]/route";
import { getDashboardStats } from "../admin-stats";
vi.mock("@/auth", () => ({ auth: async () => ({ user: { name: "Admin" } }) }));

async function remove(id: string, sku: string) {
  return DELETE(
    new Request("http://localhost/api/admin/products/" + id + "?permanent=1", {
      method: "DELETE",
      body: JSON.stringify({ sku }),
    }),
    { params: Promise.resolve({ id }) },
  );
}
async function setup() {
  const slug = crypto.randomUUID();
  const [cat] = await db
    .insert(categories)
    .values({ name: "Test", slug })
    .returning();
  const [item] = await db
    .insert(products)
    .values({
      categoryId: cat!.id,
      name: "Test",
      description: "Sample product",
      sku: slug,
      slug,
      price: 100,
    })
    .returning();
  const [variant] = await db
    .insert(productVariants)
    .values({ sku: slug, productId: item!.id, stock: 1 })
    .returning();
  return { item: item!, variant: variant! };
}
it("requires the matching SKU and deletes an unused product", async () => {
  const { item } = await setup();
  expect((await remove(item.id, "incorrect")).status).toBe(400);
  expect((await remove(item.id, item.sku)).status).toBe(200);
  expect(
    await db.query.products.findFirst({ where: eq(products.id, item.id) }),
  ).toBeUndefined();
  expect(
    await db.query.productVariants.findFirst({
      where: eq(productVariants.productId, item.id),
    }),
  ).toBeUndefined();
});
it("excludes cancellations from total orders but retains their order history", async () => {
  const { item, variant } = await setup();
  const [customer] = await db
    .insert(customers)
    .values({
      name: "Test",
      phone: "123",
      whatsapp: "123",
      addressLine: "Test",
      city: "Test",
      state: "Test",
      pincode: "",
    })
    .returning();
  const [order] = await db
    .insert(orders)
    .values({
      customerId: customer!.id,
      orderNumber: crypto.randomUUID(),
      orderType: "STANDARD",
      subtotal: 100,
      total: 100,
      deliveryFee: 0,
      whatsappMessage: "",
    })
    .returning();
  await db
    .insert(orderItems)
    .values({
      productId: item.id,
      variantId: variant.id,
      orderId: order!.id,
      nameSnapshot: item.name,
      unitPrice: 100,
      quantity: 1,
      lineTotal: 100,
    });
  const before = await getDashboardStats();
  await db
    .update(orders)
    .set({ status: "CANCELLED" })
    .where(eq(orders.id, order!.id));
  const after = await getDashboardStats();
  expect(after.totalOrders).toBe(before.totalOrders - 1);
  expect(after.cancelled).toBe(before.cancelled + 1);
  expect((await remove(item.id, item.sku)).status).toBe(409);
});
