import { guestSession } from "@/server/guest";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCustomerSessionFromRequest } from "@/lib/customer-session";
import { cartItemSchema } from "@/lib/validation/checkout";
import { getCurrentMarket } from "@/lib/market";
import { cardShipping } from "@/server/card-market";
import { createOrder, OrderError } from "@/server/orders";
import { openCardSession } from "@/server/gateway";
import { rateLimit, clientKey } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const market = await getCurrentMarket();
  if (market === "PK" || cardShipping(market) === null)
    return NextResponse.json({ error: "Card checkout is unavailable." }, { status: 503 });
  const account = await getCustomerSessionFromRequest(req);
  if (!(await rateLimit("card:" + (account?.id ?? "guest:" + clientKey(req)), 8, 60000)).ok)
    return NextResponse.json({ error: "Please wait before retrying." }, { status: 429 });
  const input = z
    .object({
      key: z.string().uuid(),
      items: z.array(cartItemSchema).min(1).max(50),
      couponCode: z.string().trim().max(32).optional(),
    })
    .safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Invalid shopping bag." }, { status: 400 });
  try {
    const guest = account ? null : guestSession(req);
    const { order } = await createOrder(
      {
        orderType: "STANDARD",
        customer: {
          fullName: account?.name ?? "Guest",
          email: account?.email,
          mobile: account?.mobile ?? "",
          whatsapp: account?.mobile ?? "",
          addressLine: "Pending hosted checkout",
          city: "",
          state: "",
          pincode: "",
          district: "",
          area: "",
        },
        items: input.data.items,
        couponCode: input.data.couponCode,
      },
      market,
      { accountId: account?.id ?? null, key: input.data.key, hosted: true, guestOwner: guest?.owner },
    );
    const url = await openCardSession(order, account?.email);
    const response = NextResponse.json({ url, number: order.orderNumber });
    return guest ? guest.attach(response) : response;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof OrderError
            ? error.message
            : "Unable to open card checkout. Please contact the shop if you already paid.",
      },
      { status: 409 },
    );
  }
}
