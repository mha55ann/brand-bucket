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

it("saves photo colors, restores the chosen cover and clears removed assignments", async () => {
  const { upsertProduct } = await import("../admin-products");
  const { photoColors } = await import("../photo-colors");
  const { recoverItems } = await import("../customer-account");
  const { productInputSchema } = await import("@/lib/validation/product");
  const { item, variant } = await setup();
  const input = productInputSchema.parse({
    ...item, markets: ["PK"], regionalPrices: {}, salePrice: undefined,
    brand: "", fabric: "", careInstructions: "", collection: "", shortDescription: "",
    tags: "", seoTitle: "", seoDesc: "",
    variants: [{ id: variant.id, sku: variant.sku, stock: 1, originalStock: 1, color: "Green, Orange," }],
    images: [
      { url: "/all.jpg" }, { url: "/orange.jpg", color: "Orange" },
      { url: "/green.jpg", color: "Green" }, { url: "/green2.jpg", color: "Green" },
    ],
  });
  expect(productInputSchema.safeParse({ ...input, images: [{ url: "/blue.jpg", color: "Blue" }] }).success).toBe(false);
  await upsertProduct(input, item.id);
  const load = () => db.query.productImages.findMany({
    where: (image, { eq }) => eq(image.productId, item.id),
    orderBy: (image, { asc }) => [asc(image.sortOrder)],
  });
  const images = await load();
  const colors = await photoColors(images.map(image => image.id));
  expect(images.map(image => colors.get(image.id))).toEqual([undefined, "Orange", "Green", "Green"]);
  const bag = JSON.stringify([{ productId: item.id, variantId: variant.id, quantity: 1, color: "Green" }]);
  expect((await recoverItems(bag, "PK"))[0]?.image).toBe("/green.jpg");
  await upsertProduct({ ...input, images: [{ url: "/all.jpg" }] }, item.id);
  expect((await recoverItems(bag, "PK"))[0]?.image).toBe("/all.jpg");
  expect((await photoColors(images.map(image => image.id))).size).toBe(0);
});

it("explains create and edit conflicts and points to invalid variant fields", async () => {
  const { POST } = await import("@/app/api/admin/products/route");
  const { PATCH } = await import("@/app/api/admin/products/[id]/route");
  const { item, variant } = await setup();
  const request = (data: object) => new Request("http://localhost/api/admin/products", {
    method: "POST", body: JSON.stringify(data)
  });
  const draft = {
    name: "Sample tote", slug: crypto.randomUUID(), description: "A matching set of bags",
    categoryId: item.categoryId, gender: "WOMEN", price: 232000,
    images: Array.from({length: 12}, (_, i) => ({url: "/photo" + i, color: "Brown"})),
    variants: ["Brown", "Maroon", "Pink", "Silver"].map(color => ({ color, stock: 60 })),
  };
  const invalid = await POST(request({ ...draft, variants: [{color:"Brown", stock:-1}] }));
  expect((await invalid.json()).details[0]).toMatch(/Variant 1 Stock/);
  for (const [patch, reason] of [
    [{ slug: item.slug }, /slug already exists/i],
    [{ sku: item.sku }, /product SKU/i],
    [{ variants: [{ color:"Brown", sku: variant.sku, stock:1 }] }, /variant SKU/i],
  ] as const) {
    const response = await POST(request({ ...draft, ...patch }));
    expect(response.status).toBe(409);
    expect((await response.json()).error).toMatch(reason);
  }
  const created = await POST(request(draft));
  expect(created.status).toBe(201);
  const { id } = await created.json();
  const edited = await PATCH(request({ ...draft, slug: item.slug }), { params: Promise.resolve({id}) });
  expect(edited.status).toBe(409);
  expect((await edited.json()).error).toMatch(/slug already exists/i);
});
