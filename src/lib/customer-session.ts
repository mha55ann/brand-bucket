import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db/client";
import { accounts, customerSessions } from "@/db/schema";

export const CUSTOMER_SESSION_COOKIE = "bb_customer";
export const SESSION_SECONDS = 30 * 86400;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
function requestToken(req: Request) {
  return req.headers.get("cookie")?.match(/(?:^|;\s*)bb_customer=([a-f0-9]{64})(?:;|$)/)?.[1];
}
export async function startSession(accountId: string) {
  const token = randomBytes(32).toString("hex");
  await db
    .insert(customerSessions)
    .values({
      accountId,
      tokenHash: digest(token),
      expiresAt: new Date(Date.now() + SESSION_SECONDS * 1000),
    });
  return token;
}
export async function getCustomerSessionFromRequest(req: Request) {
  const token = requestToken(req);
  if (!token) return null;
  const [account] = await db
    .select({ id: accounts.id, name: accounts.name, mobile: accounts.mobile, email: accounts.email })
    .from(customerSessions)
    .innerJoin(accounts, eq(accounts.id, customerSessions.accountId))
    .where(and(eq(customerSessions.tokenHash, digest(token)), gt(customerSessions.expiresAt, new Date())));
  return account ?? null;
}
export async function endSession(req: Request) {
  const token = requestToken(req);
  if (token) await db.delete(customerSessions).where(eq(customerSessions.tokenHash, digest(token)));
}
