import { NextResponse } from "next/server";
import { MARKET_COOKIE, isStorefrontMarket } from "@/lib/market-types";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { market?: unknown } | null;
  if (!body || !isStorefrontMarket(body.market)) {
    return NextResponse.json({ error: "Delivery is currently available in Pakistan only." }, { status: 400 });
  }
  const response = NextResponse.json({ market: body.market });
  response.cookies.set(MARKET_COOKIE, body.market, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return response;
}
