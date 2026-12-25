import { POST as guestApi } from "@/app/api/guest/route";
import { checkoutActivity, abandonedAfter } from "../guest";
import { POST as placeOrder } from "@/app/api/orders/route";
import * as market from "@/lib/market";
import { guestReceipts, customers } from "@/db/schema";
import { describe, it, expect, vi, afterEach } from "vitest";
import { eq } from "drizzle-orm";
import { POST as account, DELETE as logout } from "@/app/api/customer/session/route";
import { POST as upload } from "@/app/api/payment-proof/route";
import { getCustomerSessionFromRequest } from "@/lib/customer-session";
import { db } from "@/db/client";
import {
  orderItems,
  accounts,
  adminUsers,
  categories,
  orders,
  payments,
  paymentProofs,
  products,
  productVariants,
  savedBags,
  settings,
} from "@/db/schema";
import { createOrder } from "../orders";
import { expireReservations, updateOrder } from "../order-workflow";
import { quoteOrder } from "@/lib/order-pricing";
import sharp from "sharp";
import { gateway } from "../gateway";
import { POST as webhook } from "@/app/api/card/webhook/route";
import { accountOrders, recoverBag } from "../customer-account";
import { cardInventory } from "@/lib/product-card-data";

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
  it("keeps color choices separate and enforces shared inventory", async () => {
    const { input, checkout, stock } = await fixture();
    const row = input.items[0]!;
    await db.update(productVariants).set({ color: "Green, Orange," }).where(eq(productVariants.id, row.variantId));
    const items = [{ ...row, color: "Green" }, { ...row, color: "Orange" }];
    await expect(createOrder({ ...input, items: [{ ...row, color: "Blue" }] }, "PK", checkout)).rejects.toThrow(/color/);
    await expect(createOrder({ ...input, items: [...items, items[0]!] }, "PK", checkout)).rejects.toThrow(/stock/);
    expect(await stock()).toBe(4);
    await createOrder({ ...input, items }, "PK", checkout);
    const rows = await db.select().from(orderItems).where(eq(orderItems.variantId, row.variantId));
    expect(rows.map(r => r.colorSnapshot).sort()).toEqual(["Green", "Orange"]);
    expect(await stock()).toBe(0);
  });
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
  it("refuses cross-site guest requests", async () => {
    const response = await guestApi(
      new Request("https://shop.example/api/guest", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://elsewhere.example" },
        body: '{"action":"forget"}',
      }),
    );
    expect(response.status).toBe(403);
  });
  it("isolates guest carts, remembers only opted-in delivery details and removes them on request", async () => {
    const { input } = await fixture();
    const current = vi.spyOn(market, "getCurrentMarket").mockResolvedValue("PK");
    const send = (body: object, cookie = "") =>
      guestApi(
        new Request("http://localhost/api/guest", {
          method: "POST",
          headers: { "content-type": "application/json", cookie },
          body: JSON.stringify(body),
        }),
      );
    try {
      const bag = { items: input.items, currency: "PKR" };
      const response = await send({ ...bag, action: "bag" });
      expect(response.headers.get("set-cookie")).toContain("HttpOnly");
      const cookie = response.headers.get("set-cookie")!.split(";")[0]!;
      expect((await (await send({ action: "restore" }, cookie)).json()).bag[0].quantity).toBe(2);
      expect(await (await send({ action: "restore" })).json()).toEqual({});
      const details = {
        fullName: "Buyer",
        mobile: "03001234567",
        email: "",
        city: "Karachi",
        state: "Sindh",
        addressLine: "Street",
      };
      expect((await send({ action: "draft", details }, cookie)).status).toBe(400);
      await send({ action: "draft", details, consent: true }, cookie);
      expect((await (await send({ action: "details" }, cookie)).json()).details).toEqual(details);
      expect(await (await send({ action: "details" })).json()).toEqual({});
      const future = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 8 * 86400000);
      try {
        expect(await (await send({ action: "details" }, cookie)).json()).toEqual({});
        expect((await (await send({ action: "restore" }, cookie)).json()).bag).toHaveLength(1);
      } finally {
        future.mockRestore();
      }
      await send({ action: "removeDraft" }, cookie);
      expect(await (await send({ action: "details" }, cookie)).json()).toEqual({});
      await send({ action: "forget" }, cookie);
      expect(await (await send({ action: "restore" }, cookie)).json()).toEqual({});
    } finally {
      current.mockRestore();
    }
  });

  it("distinguishes inactive checkouts from WhatsApp clicks and real orders", async () => {
    const { input } = await fixture();
    const current = vi.spyOn(market, "getCurrentMarket").mockResolvedValue("PK");
    const send = (action: string, cookie = "") =>
      guestApi(
        new Request("http://localhost/api/guest", {
          method: "POST",
          headers: { "content-type": "application/json", cookie },
          body: JSON.stringify({ action, currency: "PKR", items: input.items }),
        }),
      );
    try {
      const response = await send("checkout");
      const cookie = response.headers.get("set-cookie")!.split(";")[0]!;
      expect(await checkoutActivity("checkout")).toHaveLength(0);
      const later = vi.spyOn(Date, "now").mockReturnValue(Date.now() + abandonedAfter + 1);
      try {
        expect(await checkoutActivity("checkout")).toHaveLength(1);
        await send("whatsapp", cookie);
        expect(await checkoutActivity("checkout")).toHaveLength(0);
        expect(await checkoutActivity("whatsapp")).toHaveLength(1);
        expect((await (await send("orders", cookie)).json()).orders).toHaveLength(0);
      } finally {
        later.mockRestore();
      }
    } finally {
      current.mockRestore();
    }
  });
  it("allows guest COD without an email and keeps retries idempotent", async () => {
    const { input, stock } = await fixture();
    const currentMarket = vi.spyOn(market, "getCurrentMarket").mockResolvedValue("PK");
    const key = crypto.randomUUID();
    const send = () =>
      placeOrder(
        new Request("http://localhost/api/orders", {
          method: "POST",
          headers: { "Idempotency-Key": key, "Content-Type": "application/json" },
          body: JSON.stringify({ customer: input.customer, items: input.items, orderType: "COD" }),
        }),
      );
    try {
      const response = await send();
      expect(response.status).toBe(200);
      const result = await response.json();
      expect(await (await send()).json()).toEqual(result);
      const cookie = response.headers.get("set-cookie")!.split(";")[0]!;
      const history = await guestApi(
        new Request("http://localhost/api/guest", {
          method: "POST",
          headers: { cookie, "content-type": "application/json" },
          body: JSON.stringify({ action: "orders" }),
        }),
      );
      expect((await history.json()).orders).toMatchObject([{ number: result.orderNumber }]);
      expect(await stock()).toBe(2);
    } finally {
      currentMarket.mockRestore();
    }
  });

  it("accepts a guest receipt once, without linking an account or accepting another buyer's proof ID", async () => {
    const currentMarket = vi.spyOn(market, "getCurrentMarket").mockResolvedValue("PK");
    const { input, stock } = await fixture();
    const headers = { "Idempotency-Key": crypto.randomUUID() };
    const send = (body: BodyInit) =>
      placeOrder(new Request("http://localhost/api/orders", { method: "POST", headers, body }));
    expect((await send(JSON.stringify(input))).status).toBe(409);
    const image = await sharp({ create: { width: 8, height: 8, channels: 3, background: "blue" } })
      .png()
      .toBuffer();
    const data = new FormData();
    data.set("file", new File([new Uint8Array(image)], "receipt.png"));
    data.set("order", JSON.stringify(input));
    const response = await send(data);
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(await (await send(data)).json()).toEqual(result);
    expect(await stock()).toBe(2);
    const [row] = await db
      .select({ account: customers.accountId, image: guestReceipts.image })
      .from(orders)
      .innerJoin(customers, eq(customers.id, orders.customerId))
      .innerJoin(guestReceipts, eq(guestReceipts.orderId, orders.id))
      .where(eq(orders.orderNumber, result.orderNumber));
    expect(row?.account).toBeNull();
    currentMarket.mockRestore();
    expect(row?.image.length).toBeGreaterThan(0);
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

describe("regional storefront and checkout", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("requires selection for multiple variants and ignores archived stock", () => {
    const v = { id: "one", stock: 3, size: "M", color: null, archived: false };
    expect(cardInventory([v]).quickVariant?.id).toBe("one");
    expect(cardInventory([v, { ...v, id: "two", stock: 0 }]).quickVariant).toBeUndefined();
    expect(cardInventory([{ ...v, archived: true }]).inStock).toBe(false);
  });
  it.each(["completed", "expired"])("processes signed %s callbacks exactly once", async (status) => {
    const { input, checkout, stock } = await fixture();
    for (const [key, value] of Object.entries({
      STRIPE_CHECKOUT_MARKETS: "UK",
      STRIPE_SECRET_KEY: "sk_test_fixture",
      STRIPE_WEBHOOK_SECRET: "whsec_fixture",
      NEXT_PUBLIC_SITE_URL: "https://store.example",
      SHIPPING_UK_MINOR: "400",
      STORE_COUPONS_JSON: '{"TEST":10}',
    }))
      vi.stubEnv(key, value);
    await db
      .update(products)
      .set({ markets: '["UK"]', regionalPrices: '{"UK":{"price":2000,"salePrice":1500}}' })
      .where(eq(products.id, input.items[0]!.productId));
    await db.insert(savedBags).values({
      accountId: checkout.accountId,
      market: "UK",
      updatedAt: new Date(),
      items: JSON.stringify(input.items),
    });
    expect(await recoverBag(checkout.accountId, "UK")).toMatchObject([
      { unitPrice: 1500, currency: "GBP", quantity: 2 },
    ]);
    expect(await recoverBag(checkout.accountId, "US")).toEqual([]);
    const { order } = await createOrder(
      { ...input, paymentMethod: undefined, paymentProofId: undefined, couponCode: "TEST" },
      "UK",
      { ...checkout, hosted: true },
    );
    expect(order).toMatchObject({ subtotal: 3000, couponDiscount: 300, currency: "GBP", total: 3100 });
    const data = {
      id: "cs_" + order.id,
      client_reference_id: order.id,
      metadata: { orderId: order.id },
      status: status === "completed" ? "complete" : "expired",
      payment_status: status === "completed" ? "paid" : "unpaid",
      currency: "gbp",
      amount_subtotal: 2700,
      amount_total: 3200,
      total_details: { amount_tax: 100 },
      collected_information: {
        shipping_details: {
          name: "Buyer",
          address: { country: "GB", line1: "1 High Street", city: "London" },
        },
      },
    };
    const payload = JSON.stringify({ type: "checkout.session." + status, data: { object: data } });
    const signature = gateway().webhooks.generateTestHeaderString({ payload, secret: "whsec_fixture" });
    const send = (sig: string) =>
      webhook(
        new Request("https://store.example/api/card/webhook", {
          method: "POST",
          headers: { "stripe-signature": sig },
          body: payload,
        }),
      );
    expect((await send("")).status).toBe(400);
    expect((await send(signature)).status).toBe(200);
    expect((await send(signature)).status).toBe(200);
    expect(await stock()).toBe(status === "completed" ? 2 : 4);
    expect((await accountOrders(checkout.accountId))[0]).toMatchObject(
      status === "completed"
        ? { payment: "FULLY_PAID", total: 3200, status: "CONFIRMED" }
        : { status: "CANCELLED" },
    );
    expect(await accountOrders("other")).toEqual([]);
    expect(await recoverBag(checkout.accountId, "UK")).toHaveLength(status === "completed" ? 0 : 1);
  });
});

it("calculates WhatsApp savings from catalog prices for all units", async () => {
  const {input,checkout}=await fixture();
  await db.update(products).set({price:2300000,salePrice:1800000}).where(eq(products.id,input.items[0]!.productId));
  const {order}=await createOrder(input,"PK",checkout);
  const message=order.whatsappMessage.replaceAll("\u00a0"," ");
  expect(order.subtotal).toBe(3600000);
  expect(order.discountTotal).toBe(1000000);
  expect(message).toContain("Original price: Rs 23,000 each");
  expect(message).toContain("Discounted price: Rs 18,000 each");
  expect(message).toContain("Total savings: Rs 10,000");
});
