import { NextResponse } from "next/server";
import { couponPercent } from "@/server/promotions";
import { rateLimit, clientKey } from "@/lib/rate-limit";
export async function POST(req: Request) {
  if (!(await rateLimit("coupons:" + clientKey(req), 20, 60000)).ok)
    return NextResponse.json({ error: "Try again later." }, { status: 429 });
  const data = await req.json().catch(() => null);
  if (typeof data?.code !== "string" || !data.code.trim() || data.code.length > 32)
    return NextResponse.json({ error: "Enter a coupon code." }, { status: 400 });
  const percent = couponPercent(data.code);
  return percent
    ? NextResponse.json({ percent, code: data.code.trim().toUpperCase() })
    : NextResponse.json({ error: "Coupon is unavailable." }, { status: 404 });
}
