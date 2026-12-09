import { describe, it, expect } from "vitest";
import { eq } from "drizzle-orm";
import { POST as account, DELETE as logout } from "@/app/api/customer/session/route";
import { POST as upload } from "@/app/api/payment-proof/route";
import { getCustomerSessionFromRequest } from "@/lib/customer-session";
import { db } from "@/db/client";
import {
  accounts,
  adminUsers,
  categories,
  orders,
  payments,
  paymentProofs,
  products,
  productVariants,
  settings,
} from "@/db/schema";
import { createOrder } from "../orders";
import { expireReservations, updateOrder } from "../order-workflow";
import { quoteOrder } from "@/lib/order-pricing";
import sharp from "sharp";

async function fixture() {
  const key = crypto.randomUUID();
  const [buyer] = await db
    .insert(accounts)
    .values({ email: key + "@example.test", name: "Buyer", mobile: "03001234567", passwordHash: "test-only" })
    .returning();
  const [admin] = await db
    .insert(adminUsers)
    .values({ email: key + "@admin.test", name: "Staff", passwordHash: "test-only" })
    .returning();
  const [cat] = await db.insert(categories).values({ name: "Test", slug: key }).returning();
  const [product] = await db
    .insert(products)
    .values({
      name: "Product",
      description: "Test item",
      slug: key,
      sku: key,
      price: 10000,
      categoryId: cat!.id,
    })
    .returning();
  const [variant] = await db
    .insert(productVariants)
    .values({ productId: product!.id, sku: key, stock: 4 })
    .returning();
  const [proof] = await db
    .insert(paymentProofs)
    .values({ accountId: buyer!.id, image: Buffer.from("fixture"), expiresAt: new Date(Date.now() + 60000) })
    .returning();
  await db.insert(settings).values({ id: "singleton", whatsappNumber: "923001234567" }).onConflictDoNothing();
  const input = {
    orderType: "STANDARD" as const,
    paymentMethod: "EASYPAISA" as const,
    paymentProofId: proof!.id,
    customer: {
      fullName: "Buyer",
      mobile: "03001234567",
      whatsapp: "03001234567",
      addressLine: "Test street",
      city: "Karachi",
      state: "Sindh",
      area: "",
      district: "",
      pincode: "",
    },
    items: [{ productId: product!.id, variantId: variant!.id, quantity: 2 }],
  };
  const stock = async () =>
    (await db.select().from(productVariants).where(eq(productVariants.id, variant!.id)))[0]!.stock;
  return { input, checkout: { accountId: buyer!.id, key }, adminId: admin!.id, stock };
}
describe("checkout lifecycle", () => {
  it("registers, verifies credentials, accepts a private upload, and revokes the session", async () => {
    const email = crypto.randomUUID() + "@example.test";
    const body = { email, password: "test-passphrase-123", fullName: "Test Buyer", mobile: "03001234567" };
    const send = (data: object) =>
      account(
        new Request("http://localhost/api/customer/session", { method: "POST", body: JSON.stringify(data) }),
      );
    expect((await send({ ...body, action: "register" })).status).toBe(200);
    expect((await send({ ...body, action: "login", password: "incorrect" })).status).toBe(401);
    const response = await send({ ...body, action: "login" });
    const cookie = response.headers.get("set-cookie")!.split(";")[0]!;
    const req = new Request("http://localhost", { headers: { cookie } });
    expect((await getCustomerSessionFromRequest(req))?.email).toBe(email);
    expect((await upload(new Request("http://localhost", { method: "POST" }))).status).toBe(401);
    const data = new FormData();
    const pixels = await sharp({ create: { width: 8, height: 8, channels: 3, background: "white" } })
      .png()
      .toBuffer();
    data.set("file", new File([new Uint8Array(pixels)], "receipt.png", { type: "image/png" }));
    const uploaded = await upload(
      new Request("http://localhost", { method: "POST", headers: { cookie }, body: data }),
    );
    expect(uploaded.status).toBe(201);
    expect(await uploaded.json()).toEqual({ id: expect.any(String) });
    await logout(req);
    expect(await getCustomerSessionFromRequest(req)).toBeNull();
  });
  it("binds a receipt once to its owner and replays a committed checkout without charging stock twice", async () => {
    const { input, checkout, stock } = await fixture();
    await expect(createOrder(input, "PK", { ...checkout, accountId: "other" })).rejects.toThrow(
      "Receipt unavailable",
    );
    const first = await createOrder(input, "PK", checkout);
    expect((await createOrder(input, "PK", checkout)).order.id).toBe(first.order.id);
    expect(await stock()).toBe(2);
    await expect(createOrder(input, "PK", { ...checkout, key: crypto.randomUUID() })).rejects.toThrow(
      "Receipt unavailable",
    );
    await expect(
      createOrder({ ...input, items: [{ ...input.items[0]!, quantity: 1 }] }, "PK", checkout),
    ).rejects.toThrow("different order");
    expect(first.whatsappMessage).not.toContain(input.paymentProofId);
  });
  it("requires full prepayment before confirmation and records the reviewer and refund", async () => {
    const { input, checkout, adminId, stock } = await fixture();
    const { order } = await createOrder(input, "PK", checkout);
    await expect(updateOrder(order.id, adminId, { status: "CONFIRMED" })).rejects.toThrow("Verify");
    await updateOrder(order.id, adminId, { paymentStatus: "FULLY_PAID", status: "CONFIRMED" });
    const read = async () => (await db.select().from(payments).where(eq(payments.orderId, order.id)))[0]!;
    expect((await read()).received).toBe(order.total);
    expect((await read()).verifiedBy).toBe(adminId);
    await updateOrder(order.id, adminId, { status: "CANCELLED", paymentStatus: "REFUNDED" });
    await updateOrder(order.id, adminId, { status: "CANCELLED" });
    expect(await stock()).toBe(4);
    expect((await read()).received).toBe(0);
    await expect(updateOrder(order.id, adminId, { status: "PROCESSING" })).rejects.toThrow("transition");
  });
  it("releases expired reservations exactly once", async () => {
    const { input, checkout, stock } = await fixture();
    const { order } = await createOrder(input, "PK", checkout);
    await db
      .update(orders)
      .set({ reservedUntil: new Date(Date.now() - 60000) })
      .where(eq(orders.id, order.id));
    await expireReservations();
    await expireReservations();
    expect(await stock()).toBe(4);
    expect((await db.select().from(orders).where(eq(orders.id, order.id)))[0]!.status).toBe("CANCELLED");
  });
  it("waives shipping at the threshold and keeps the COD fee and advance explicit", () => {
    expect(
      quoteOrder(10000, "COD", { deliveryFee: 17500, freeDeliveryAbove: 10000, codAdvancePercent: 50 }),
    ).toMatchObject({
      shipping: 0,
      codFee: 12000,
      total: 22000,
      advanceAmount: 11000,
      remainingAmount: 11000,
    });
  });
});
