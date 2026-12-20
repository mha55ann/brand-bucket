import { createHash } from "node:crypto";
import { decodeReceipt } from "@/server/receipt";
import { guestSession } from "@/server/guest";
import { NextResponse } from "next/server";
import { createOrderSchema } from "@/lib/validation/checkout";
import { createOrder, OrderError } from "@/server/orders";
import { rateLimit, clientKey } from "@/lib/rate-limit";
import { buildWhatsappUrl } from "@/lib/whatsapp";
import { getCustomerSessionFromRequest } from "@/lib/customer-session";
import { getCurrentMarket } from "@/lib/market";

export async function POST(req: Request) {
  const key = `create-order:${clientKey(req)}`;
  const limit = await rateLimit(key, 8, 60_000); // 8 orders per minute per IP
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment and try again." },
      { status: 429 },
    );
  }

  const customerSession = await getCustomerSessionFromRequest(req);
  let body: unknown;
  let guestReceipt: Buffer | undefined;
  try {
    if (req.headers.get("content-type")?.startsWith("multipart/form-data")) {
      if (customerSession)
        return NextResponse.json({ error: "Your session changed. Refresh checkout." }, { status: 409 });
      if (Number(req.headers.get("content-length")) > 6 * 1024 * 1024)
        return NextResponse.json({ error: "Request too large." }, { status: 413 });
      const data = await req.formData();
      const image = await decodeReceipt(data.get("file"));
      if (!image)
        return NextResponse.json(
          { error: "Select a JPEG, PNG or WebP receipt up to 5 MB." },
          { status: 400 },
        );
      guestReceipt = image;
      body = {
        ...JSON.parse(String(data.get("order"))),
        paymentProofId: createHash("sha256").update(image).digest("hex"),
      };
    } else {
      body = await req.json();
    }
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check the form for errors", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const market = await getCurrentMarket();
    if (market !== "PK") {
      return NextResponse.json(
        {
          error: "International checkout is not available yet. Please switch to Pakistan to place an order.",
        },
        { status: 403 },
      );
    }
    const key = req.headers.get("Idempotency-Key");
    if (!key || !/^[a-zA-Z0-9-]{16,80}$/.test(key))
      return NextResponse.json({ error: "Invalid checkout reference." }, { status: 400 });
    if (
      !customerSession &&
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(key)
    )
      return NextResponse.json({ error: "Invalid checkout reference." }, { status: 400 });
    const guest = customerSession ? null : guestSession(req);
    const { order, whatsappMessage, whatsappNumber } = await createOrder(parsed.data, market, {
      accountId: customerSession?.id ?? null,
      key,
      guestReceipt,
      guestOwner: guest?.owner,
    });
    const response = NextResponse.json({
      orderNumber: order.orderNumber,
      total: order.total,
      whatsappMessage,
      whatsappUrl: buildWhatsappUrl(whatsappNumber, whatsappMessage),
    });
    return guest ? guest.attach(response) : response;
  } catch (err) {
    if (err instanceof OrderError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 409 });
    }
    // eslint-disable-next-line no-console
    console.error("Order creation failed:", err);
    return NextResponse.json(
      { error: "Something went wrong placing your order. Please try again." },
      { status: 500 },
    );
  }
}
