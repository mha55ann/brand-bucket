import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db/client";
import { accounts } from "@/db/schema";
import {
  CUSTOMER_SESSION_COOKIE,
  SESSION_SECONDS,
  startSession,
  endSession,
  getCustomerSessionFromRequest,
} from "@/lib/customer-session";
import { phoneSchema } from "@/lib/validation/checkout";
import { rateLimit, clientKey } from "@/lib/rate-limit";

const credentials = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(1)
    .max(72)
    .refine((value) => Buffer.byteLength(value) <= 72),
});
const input = z.discriminatedUnion("action", [
  credentials.extend({ action: z.literal("login") }),
  credentials.extend({
    action: z.literal("register"),
    fullName: z.string().trim().min(2).max(120),
    mobile: z.union([phoneSchema,z.string().regex(/^\+[1-9]\d{7,14}$/)]),
  }),
]);
export async function GET(req: Request) {
  const customer = await getCustomerSessionFromRequest(req);
  return NextResponse.json(
    { authenticated: !!customer, customer },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: Request) {
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check your account details." }, { status: 400 });
  const data = parsed.data;
  if (
    !(await rateLimit("customer-ip:" + clientKey(req), 25, 600000)).ok ||
    !(await rateLimit("customer-email:" + data.email, 10, 600000)).ok
  )
    return NextResponse.json({ error: "Please try again later." }, { status: 429 });
  const fields = { id: accounts.id, name: accounts.name, email: accounts.email, mobile: accounts.mobile };
  let customer;
  if (data.action === "register") {
    if (data.password.length < 12)
      return NextResponse.json({ error: "Use at least 12 characters." }, { status: 400 });
    [customer] = await db
      .insert(accounts)
      .values({
        name: data.fullName,
        mobile: data.mobile,
        email: data.email,
        passwordHash: await bcrypt.hash(data.password, 12),
      })
      .onConflictDoNothing()
      .returning(fields);
    if (!customer)
      return NextResponse.json({ error: "Unable to create account. Try signing in." }, { status: 409 });
  } else {
    const [record] = await db
      .select({ ...fields, passwordHash: accounts.passwordHash })
      .from(accounts)
      .where(eq(accounts.email, data.email));
    const valid = await bcrypt.compare(
      data.password,
      record?.passwordHash ?? "$2a$12$CwTycUXWue0Thq9StjUM0uJ8Dh.5oBBtVIjRTRmVjT1WjQ8fVpWlS",
    );
    if (!record || !valid) return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    customer = { id: record.id, name: record.name, email: record.email, mobile: record.mobile };
  }
  const response = NextResponse.json({ authenticated: true, customer });
  response.cookies.set(CUSTOMER_SESSION_COOKIE, await startSession(customer.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
  return response;
}
export async function DELETE(req: Request) {
  await endSession(req);
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(CUSTOMER_SESSION_COOKIE);
  return response;
}
