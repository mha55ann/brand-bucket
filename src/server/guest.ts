import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, gt, inArray, lt, sql } from "drizzle-orm";
import type { NextResponse } from "next/server";
import { db } from "@/db/client";
import { guestActivity as activity, orders } from "@/db/schema";

export const guestCookie = process.env.NODE_ENV === "production" ? "__Host-bb_guest" : "bb_guest";
const day = 86400000;
let initialized: Promise<void> | undefined;
export async function prepareGuests() {
  initialized ??= db
    .transaction(async (tx) => {
      await tx.run(sql`CREATE TABLE IF NOT EXISTS guest_activity (
      id TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL, market TEXT NOT NULL,
      kind TEXT NOT NULL, payload TEXT NOT NULL, updated INTEGER NOT NULL, expires INTEGER NOT NULL)`);
      await tx.run(sql`CREATE INDEX IF NOT EXISTS guest_owner_idx ON guest_activity(owner)`);
      await tx.run(sql`CREATE INDEX IF NOT EXISTS guest_expiry_idx ON guest_activity(expires)`);
      await tx.run(sql`CREATE INDEX IF NOT EXISTS guest_kind_idx ON guest_activity(kind, updated)`);
    })
    .catch((error) => {
      initialized = undefined;
      throw error;
    });
  await initialized;
}

export function guestSession(req: Request) {
  const existing = req.headers
    .get("cookie")
    ?.split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith(guestCookie + "="))
    ?.slice(guestCookie.length + 1);
  const known = existing && /^[a-f0-9]{64}$/.test(existing);
  const token = known ? existing : randomBytes(32).toString("hex");
  return {
    known: !!known,
    owner: createHash("sha256").update(token).digest("hex"),
    attach(response: NextResponse) {
      response.cookies.set(guestCookie, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 30 * 86400,
      });
      return response;
    },
  };
}
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export function record(owner: string, market: string, kind: string, payload: string) {
  const now = Date.now();
  return {
    id:
      kind === "whatsapp"
        ? randomUUID()
        : kind === "order"
          ? "order:" + payload
          : owner + ":" + market + ":" + kind,
    owner,
    market,
    kind,
    payload,
    updated: now,
    expires: now + (kind === "draft" ? 7 : 30) * day,
  };
}
export async function saveGuest(owner: string, market: string, kind: string, payload: string | null) {
  const row = record(owner, market, kind, payload ?? "");
  await db.transaction(async (tx) => {
    await tx.delete(activity).where(lt(activity.expires, Date.now()));
    if (payload === null) await tx.delete(activity).where(eq(activity.id, row.id));
    else await tx.insert(activity).values(row).onConflictDoUpdate({ target: activity.id, set: row });
    if (kind === "whatsapp")
      await tx.delete(activity).where(eq(activity.id, owner + ":" + market + ":checkout"));
  });
}
export async function linkGuestOrder(
  tx: Tx,
  owner: string,
  market: string,
  orderId: string,
  hosted: boolean,
) {
  await tx.insert(activity).values(record(owner, market, "order", orderId));
  await tx
    .delete(activity)
    .where(
      and(
        eq(activity.owner, owner),
        eq(activity.market, market),
        inArray(activity.kind, hosted ? ["checkout", "draft"] : ["checkout", "bag", "draft"]),
      ),
    );
}
export async function guestOrders(owner: string) {
  return db
    .select({
      number: orders.orderNumber,
      status: orders.status,
      payment: orders.paymentStatus,
      total: orders.total,
      currency: orders.currency,
    })
    .from(activity)
    .innerJoin(orders, eq(activity.payload, orders.id))
    .where(and(eq(activity.owner, owner), eq(activity.kind, "order"), gt(activity.expires, Date.now())))
    .orderBy(desc(activity.updated))
    .limit(30);
}
export const abandonedAfter = 30 * 60 * 1000;
export async function checkoutActivity(kind: "checkout" | "whatsapp") {
  await prepareGuests();
  return db
    .select({ market: activity.market, updated: activity.updated, payload: activity.payload })
    .from(activity)
    .where(
      and(
        eq(activity.kind, kind),
        gt(activity.expires, Date.now()),
        kind === "checkout" ? lt(activity.updated, Date.now() - abandonedAfter) : undefined,
      ),
    )
    .orderBy(desc(activity.updated))
    .limit(100);
}
