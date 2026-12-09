import { NextResponse } from "next/server";
import { getCustomerSessionFromRequest } from "@/lib/customer-session";
import { getCurrentMarket } from "@/lib/market";
import { accountOrders, recoverBag } from "@/server/customer-account";
import { db } from "@/db/client";
import { savedBags } from "@/db/schema";
import { cartItemSchema } from "@/lib/validation/checkout";
import { MARKETS } from "@/lib/market-types";
import { z } from "zod";
export async function GET(req: Request) {
  const account = await getCustomerSessionFromRequest(req);
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const market = await getCurrentMarket();
  const [orders, bag] = await Promise.all([accountOrders(account.id), recoverBag(account.id, market)]);
  return NextResponse.json(
    { account, orders, bag, market },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function PUT(req: Request) {
  const account = await getCustomerSessionFromRequest(req);
  if (!account) return new Response(null, { status: 401 });
  const market = await getCurrentMarket();
  const data = z
    .object({ currency: z.string(), items: cartItemSchema.array().max(50) })
    .safeParse(await req.json().catch(() => null));
  if (!data.success || data.data.currency !== MARKETS[market].currency)
    return new Response(null, { status: 400 });
  const values = {
    accountId: account.id,
    market,
    items: JSON.stringify(data.data.items),
    updatedAt: new Date(),
  };
  await db
    .insert(savedBags)
    .values(values)
    .onConflictDoUpdate({
      target: [savedBags.accountId, savedBags.market],
      set: { items: values.items, updatedAt: values.updatedAt },
    });
  return new Response(null, { status: 204 });
}
