import { gateway, settleSession } from "@/server/gateway";
export const runtime = "nodejs";
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) return new Response(null, { status: 503 });
  let event;
  try {
    event = gateway().webhooks.constructEvent(
      await req.text(),
      req.headers.get("stripe-signature") ?? "",
      secret,
    );
  } catch {
    return new Response(null, { status: 400 });
  }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.expired") {
    await settleSession(event.data.object, event.type === "checkout.session.expired");
  }
  return new Response(null, { status: 200 });
}
