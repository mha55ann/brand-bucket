import { createHash } from "node:crypto";
import { lt, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { requestLimits } from "@/db/schema";

export async function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const expires = now + windowMs;
  const digest = createHash("sha256").update(key).digest("hex");
  await db.delete(requestLimits).where(lt(requestLimits.expires, now));
  const [row] = await db
    .insert(requestLimits)
    .values({ key: digest, expires, count: 1 })
    .onConflictDoUpdate({ target: requestLimits.key, set: { count: sql`${requestLimits.count} + 1` } })
    .returning({ count: requestLimits.count, expires: requestLimits.expires });
  return { ok: row!.count <= limit, retryAfterMs: Math.max(0, row!.expires - now) };
}
export function clientKey(req: Request) {
  return (
    req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "shared"
  );
}
