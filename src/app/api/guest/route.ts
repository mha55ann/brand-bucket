import { NextResponse } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { guestActivity as activity } from "@/db/schema";
import { getCustomerSessionFromRequest } from "@/lib/customer-session";
import { getCurrentMarket, MARKETS } from "@/lib/market";
import { rateLimit, clientKey } from "@/lib/rate-limit";
import { cartItemSchema } from "@/lib/validation/checkout";
import { recoverItems } from "@/server/customer-account";
import { guestCookie, guestOrders, guestSession, prepareGuests, saveGuest } from "@/server/guest";

const draft = z
  .object({
    fullName: z.string().max(120),
    mobile: z.string().max(30),
    email: z.string().max(254),
    addressLine: z.string().max(300),
    city: z.string().max(100),
    state: z.string().max(100),
  })
  .strict();
const bag = z.object({
  currency: z.string(),
  items: cartItemSchema
    .extend({
      productId: z.string().min(1).max(128),
      variantId: z.string().min(1).max(128),
    })
    .array()
    .max(50),
});
const input = z.union([
  bag.extend({ action: z.enum(["bag", "checkout", "whatsapp"]) }),
  z.object({ action: z.literal("draft"), consent: z.literal(true), details: draft }),
  z.object({ action: z.enum(["forget", "removeDraft", "restore", "orders", "details"]) }),
]);
const reply = (value: unknown, status = 200) =>
  NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
export async function POST(req: Request) {
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") ||
    (req.headers.get("origin") &&
      req.headers.get("origin") !== new URL(req.url).origin &&
      req.headers.get("origin") !== "https://" + req.headers.get("host"))
  )
    return reply({}, 403);
  if (Number(req.headers.get("content-length")) > 32000) return reply({}, 413);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply({}, 400);
  if (await getCustomerSessionFromRequest(req)) return reply({ signed: true });
  const session = guestSession(req);
  const { owner } = session;
  const data = parsed.data;
  if (!session.known && ["restore", "orders", "details", "removeDraft", "forget"].includes(data.action))
    return reply({});
  if (!session.known && data.action === "bag" && !data.items.length) return reply({});
  if (!(await rateLimit("guest:" + clientKey(req), 100, 60000)).ok) return reply({}, 429);
  await prepareGuests();
  const market = await getCurrentMarket();
  if (data.action === "forget") {
    await db.delete(activity).where(eq(activity.owner, owner));
    const res = reply({});
    res.cookies.set(guestCookie, "", {
      maxAge: 0,
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    return res;
  }
  if (data.action === "orders") return reply({ orders: await guestOrders(owner) });
  if (data.action === "details" || data.action === "restore") {
    const kind = data.action === "details" ? "draft" : "bag";
    const [row] = await db
      .select()
      .from(activity)
      .where(and(eq(activity.id, owner + ":" + market + ":" + kind), gt(activity.expires, Date.now())));
    if (!row) return reply({});
    if (kind === "draft") return reply({ details: draft.parse(JSON.parse(row.payload)) });
    return reply({ bag: await recoverItems(row.payload, market) });
  }
  if (data.action === "draft") await saveGuest(owner, market, "draft", JSON.stringify(data.details));
  else if (data.action === "removeDraft") await saveGuest(owner, market, "draft", null);
  else if ("items" in data) {
    if (data.currency !== MARKETS[market].currency) return reply({}, 409);
    const raw = JSON.stringify(data.items);
    if (data.action === "bag") await saveGuest(owner, market, "bag", data.items.length ? raw : null);
    else {
      const lines = await recoverItems(raw, market);
      if (!lines.length) return reply({}, 400);
      const summary = lines.map(({ name, size, color, unitPrice, quantity, currency }) => ({
        name,
        size,
        color,
        unitPrice,
        quantity,
        currency,
      }));
      await saveGuest(owner, market, data.action, JSON.stringify(summary));
    }
  }
  return session.attach(reply({ ok: true }));
}
