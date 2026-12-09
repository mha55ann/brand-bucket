import { z } from "zod";
const codes = z.record(z.string().regex(/^[A-Z0-9_-]{1,32}$/), z.number().int().min(1).max(90));
export function couponPercent(code: string | undefined) {
  if (!code) return 0;
  const list = codes.parse(JSON.parse(process.env.STORE_COUPONS_JSON || "{}"));
  const key = code.trim().toUpperCase();
  return Object.hasOwn(list, key) ? list[key]! : null;
}
