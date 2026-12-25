import { z } from "zod";

// Pakistani mobile numbers: accept 03XXXXXXXXX, 3XXXXXXXXX, +923XXXXXXXXX and 00923XXXXXXXXX.
export const phoneRegex = /^(?:03\d{9}|3\d{9}|(?:\+?92|0092)3\d{9})$/;
export function normalizePakistaniPhone(value: string) {
  return value.trim().replace(/[\s()-]/g, "");
}

export function isClearlyFakePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 10 && (/^(\d)\1+$/.test(digits) || digits === "1234567890" || digits === "0987654321");
}

export const phoneSchema = z.string().transform(normalizePakistaniPhone)
  .pipe(z.string().regex(phoneRegex, "Enter a valid Pakistani mobile number (03XXXXXXXXX)")
  .refine((value) => !isClearlyFakePhone(value), "Enter a reachable mobile number"));

export const cartItemSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1),
  color: z.string().trim().max(30).nullish(),
  quantity: z.coerce.number().int().min(1).max(20),
});

export const customerInfoSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  mobile: phoneSchema.transform(normalizePakistaniPhone),
  whatsapp: phoneSchema.transform(normalizePakistaniPhone),
  email: z.string().trim().email().optional().or(z.literal("")),
  addressLine: z.string().trim().min(5, "Enter your full address").max(300),
  area: z.string().trim().max(120).optional().or(z.literal("")).default(""),
  city: z.string().trim().min(2).max(100),
  district: z.string().trim().max(100).optional().or(z.literal("")).default(""),
  state: z.string().trim().min(2).max(100),
  pincode: z.string().trim().max(16).optional().or(z.literal("")).default(""),
  deliveryInstructions: z.string().trim().max(500).optional().or(z.literal("")),
});

export const createOrderSchema = z.object({
  customer: customerInfoSchema,
  items: z.array(cartItemSchema).min(1, "Your bag is empty").max(50),
  orderType: z.enum(["STANDARD", "COD"]),
  paymentMethod: z.enum(["EASYPAISA", "JAZZCASH", "SADAPAY"]).optional(),
  couponCode:z.string().trim().max(32).optional(),
  expectedTotal: z.number().int().nonnegative().optional(),
  paymentProofId: z.string().min(1).max(128).optional(),
}).superRefine((data, ctx) => {
  if (data.orderType === "STANDARD" && (!data.paymentMethod || !data.paymentProofId)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Full advance payment and screenshot are required", path: ["paymentProofId"] });
  }
  if (data.orderType === "COD" && (data.paymentMethod || data.paymentProofId)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "COD orders do not require advance payment", path: ["paymentMethod"] });
  }

});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type CustomerInfoInput = z.infer<typeof customerInfoSchema>;
