"use client";

import { finishGuestSync, guestRequest, guestBag } from "@/lib/guest-client";
import { BoutiqueLoading } from "@/components/ui/boutique-loading";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useCartStore, cartSubtotal } from "@/lib/cart-store";
import { quoteOrder } from "@/lib/order-pricing";
import { formatPaise } from "@/lib/money";
import { customerInfoSchema } from "@/lib/validation/checkout";
import { CheckoutChoice } from "./checkout-choice";
import { toast } from "@/components/ui/toaster";
import { CheckCircle2, ShoppingBag } from "lucide-react";

interface Props {
  whatsappNumber: string;
  deliveryFee: number;
  freeDeliveryAbove: number | null;
  codEnabled: boolean;
  codAdvancePercent: number;
  currency: string;
}

type FormState = {
  fullName: string;
  mobile: string;
  email: string;
  addressLine: string;
  city: string;
  state: string;
  deliveryInstructions: string;
};

const initialForm: FormState = {
  fullName: "",
  mobile: "",
  email: "",
  addressLine: "",
  city: "",
  state: "",
  deliveryInstructions: "",
};

interface OrderResult {
  orderNumber: string;
  total: number;
}

export function CheckoutForm({
  whatsappNumber,
  codEnabled,
  currency,
  deliveryFee,
  freeDeliveryAbove,
  codAdvancePercent,
}: Props) {
  const { lines, clear } = useCartStore();
  const edited = useRef(false);
  const lastActivity = useRef(0);
  const [remember, setRemember] = useState(false);
  const [draftMessage, setDraftMessage] = useState("");
  const [guestReady, setGuestReady] = useState(false);
  const [form, setForm] = useState<FormState>(initialForm);
  const [ready, setReady] = useState(false);
  const [accountId, setAccountId] = useState("");
  const receipt = useRef<{ file: File; id: string } | null>(null);
  const [orderType, setOrderType] = useState<"STANDARD" | "COD">("STANDARD");
  const [paymentMethod, setPaymentMethod] = useState<"EASYPAISA" | "JAZZCASH" | "SADAPAY">("EASYPAISA");
  const [paymentProof, setPaymentProof] = useState<File | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [result, setResult] = useState<OrderResult | null>(null);

  useEffect(() => {
    setReady(true);
    async function loadSession() {
      try {
        const res = await fetch("/api/customer/session", { method: "GET" });
        const data = await res.json();
        if (data.customer) {
          setAccountId(data.customer.id);
          setForm((current) => ({
            ...current,
            fullName: current.fullName || data.customer.name || "",
            mobile: current.mobile || data.customer.mobile || "",
            email: current.email || data.customer.email || "",
          }));
        } else {
          const saved = await guestRequest("details");
          if (saved.details && !saved.signed) {
            setRemember(true);
            setForm((current) => ({
              ...saved.details,
              ...Object.fromEntries(Object.entries(current).filter(([, v]) => v)),
              deliveryInstructions: current.deliveryInstructions,
            }));
          }
          setGuestReady(!saved.signed);
        }
      } catch {
        // Prefill is optional for guests.
      }
    }

    void loadSession();
  }, []);
  useEffect(() => {
    if (!edited.current || !guestReady || !remember || accountId || submitting || result) return;
    const timer = setTimeout(() => {
      const { fullName, mobile, email, addressLine, city, state } = form;
      guestRequest("draft", { consent: true, details: { fullName, mobile, email, addressLine, city, state } })
        .then((res) => setDraftMessage(res.ok ? "Delivery details saved." : "Unable to save details."))
        .catch(() => setDraftMessage("Unable to save details. You can still check out."));
    }, 450);
    return () => clearTimeout(timer);
  }, [guestReady, remember, accountId, submitting, result, form]);
  const subtotal = cartSubtotal(lines);
  const [coupon, setCoupon] = useState({ code: "", percent: 0 });
  const [couponText, setCouponText] = useState("");
  const couponDiscount = Math.round((subtotal * coupon.percent) / 100);
  const quote = quoteOrder(subtotal - couponDiscount, orderType, {
    deliveryFee,
    freeDeliveryAbove,
    codAdvancePercent,
  });
  const total = quote.total;

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    edited.current = true;
    if (guestReady && Date.now() - lastActivity.current > 60000) {
      lastActivity.current = Date.now();
      void guestBag("checkout", lines, currency);
    }
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (lines.length === 0) return;
    const check = customerInfoSchema.safeParse({ ...form, whatsapp: form.mobile });
    if (!check.success) {
      setFieldErrors(check.error.flatten().fieldErrors);
      toast(check.error.issues[0]?.message || "Check your delivery details.", "error");
      return;
    }
    if (orderType === "STANDARD" && !paymentProof) {
      toast("Upload your payment screenshot before placing the order.", "error");
      return;
    }
    setSubmitting(true);
    setFieldErrors({});

    try {
      let paymentProofId: string | undefined;
      if (orderType === "STANDARD" && paymentProof) {
        const bytes = await crypto.subtle.digest("SHA-256", await paymentProof.arrayBuffer());
        const fileHash = Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join(
          "",
        );
        if (!accountId) {
          paymentProofId = fileHash;
        } else {
          const receiptKey = "bb-receipt:" + accountId + ":" + fileHash;
          const cached = sessionStorage.getItem(receiptKey);
          if (cached) {
            paymentProofId = cached;
          } else {
            setUploadingProof(true);
            const data = new FormData();
            data.append("file", paymentProof);
            const res = await fetch("/api/payment-proof", { method: "POST", body: data });
            const result = await res.json();
            if (!res.ok) throw new Error(result.error || "Could not upload receipt.");
            paymentProofId = result.id;
            sessionStorage.setItem(receiptKey, result.id);
            setUploadingProof(false);
          }
          receipt.current = { file: paymentProof, id: receiptKey };
        }
      }
      const payload = {
        orderType,
        paymentMethod: orderType === "STANDARD" ? paymentMethod : undefined,
        couponCode: coupon.code || undefined,
        expectedTotal: total,
        paymentProofId: orderType === "STANDARD" ? paymentProofId : undefined,
        customer: {
          fullName: form.fullName,
          mobile: form.mobile,
          whatsapp: form.mobile,
          email: form.email || undefined,
          addressLine: form.addressLine,
          city: form.city,
          state: form.state,
          deliveryInstructions: form.deliveryInstructions || undefined,
        },
        items: lines.map((l) => ({ productId: l.productId, variantId: l.variantId, quantity: l.quantity })),
      };
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(accountId + JSON.stringify(payload)),
      );
      const fingerprint = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      const saved = sessionStorage.getItem("bb-checkout-attempt")?.split(":");
      const key = saved?.[0] === fingerprint ? saved[1]! : crypto.randomUUID();
      sessionStorage.setItem("bb-checkout-attempt", fingerprint + ":" + key);
      const headers: Record<string, string> = { "Idempotency-Key": key };
      let body: FormData | string = JSON.stringify(payload);
      if (!accountId && orderType === "STANDARD" && paymentProof) {
        setUploadingProof(true);
        const multipart = new FormData();
        multipart.set("order", body);
        multipart.set("file", paymentProof);
        body = multipart;
      } else {
        headers["Content-Type"] = "application/json";
      }
      if (!accountId) await finishGuestSync();
      const res = await fetch("/api/orders", { method: "POST", headers, body });

      const data = await res.json();

      if (!res.ok) {
        if (data.error?.startsWith("Receipt unavailable") && receipt.current)
          sessionStorage.removeItem(receipt.current.id);
        if (data.issues?.fieldErrors) setFieldErrors(data.issues.fieldErrors);
        toast(data.error || "Something went wrong. Please try again.", "error");
        return;
      }

      if (receipt.current) sessionStorage.removeItem(receipt.current.id);
      sessionStorage.removeItem("bb-checkout-attempt");
      setResult(data);
      clear();
      toast("Your order has been created", "success");
    } catch (error) {
      toast(
        error instanceof Error
          ? error.message
          : "Network error — please check your connection and try again.",
        "error",
      );
    } finally {
      setUploadingProof(false);
      setSubmitting(false);
    }
  }

  if (result) {
    return <OrderSuccess result={result} />;
  }

  if (!ready) {
    return <BoutiqueLoading label="Preparing checkout" />;
  }
  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center text-cocoa/60">
        <ShoppingBag size={40} strokeWidth={1} className="text-lagoon" />
        <p>Your bag is empty — add something beautiful first.</p>
        <Link href="/shop" className="boutique-action px-6 py-2.5 text-sm text-white hover:bg-lagoon">
          Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <CheckoutChoice
      pricing={{ deliveryFee, freeDeliveryAbove, codAdvancePercent }}
      codEnabled={codEnabled}
      coupon={{ code: coupon.code, discount: couponDiscount }}
      number={whatsappNumber}
      currency={currency}
    >
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
      >
        <div className="flex flex-col gap-8">
          <fieldset className="flex min-w-0 flex-col gap-4">
            <legend className="mb-1 text-xs font-medium uppercase tracking-widest2 text-cocoa/50">
              Customer Information
            </legend>
            <Field label="Full Name" error={fieldErrors.fullName}>
              <input
                required
                autoComplete="name"
                value={form.fullName}
                onChange={(e) => update("fullName", e.target.value)}
                className={inputClass}
              />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Mobile Number" error={fieldErrors.mobile}>
                <input
                  required
                  type="tel"
                  autoComplete="tel"
                  value={form.mobile}
                  onChange={(e) => update("mobile", e.target.value)}
                  className={inputClass}
                  placeholder="03XX XXXXXXX"
                />
              </Field>
              <Field label="Email (optional)" error={fieldErrors.email}>
                <input
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => update("email", e.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>
          </fieldset>

          <fieldset className="flex min-w-0 flex-col gap-4">
            <legend className="mb-1 text-xs font-medium uppercase tracking-widest2 text-cocoa/50">
              Delivery Address
            </legend>
            <Field label="Address" error={fieldErrors.addressLine}>
              <textarea
                required
                autoComplete="street-address"
                rows={2}
                value={form.addressLine}
                onChange={(e) => update("addressLine", e.target.value)}
                className={inputClass}
              />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="City" error={fieldErrors.city}>
                <input
                  required
                  autoComplete="address-level2"
                  value={form.city}
                  onChange={(e) => update("city", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Province" error={fieldErrors.state}>
                <input
                  required
                  autoComplete="address-level1"
                  value={form.state}
                  onChange={(e) => update("state", e.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field label="Delivery Instructions (optional)" error={fieldErrors.deliveryInstructions}>
              <textarea
                rows={2}
                value={form.deliveryInstructions}
                onChange={(e) => update("deliveryInstructions", e.target.value)}
                className={inputClass}
              />
            </Field>
          </fieldset>

          {guestReady && !accountId && (
            <div className="text-sm text-espresso">
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={remember}
                  onChange={async (e) => {
                    const enabled = e.target.checked;
                    edited.current = enabled;
                    setRemember(enabled);
                    setDraftMessage("");
                    if (!enabled) {
                      try {
                        await guestRequest("removeDraft");
                        setDraftMessage("Saved details removed.");
                      } catch {
                        edited.current = false;
                        setRemember(true);
                        setDraftMessage("Could not remove saved details. Please retry.");
                      }
                    }
                  }}
                />
                <span>
                  Remember my contact and delivery details on this browser for up to 7 days or until I order.
                  Leave unchecked on shared devices.
                </span>
              </label>
              <p role="status" className="mt-2">
                {draftMessage}
              </p>
            </div>
          )}
          <fieldset>
            <legend className="mb-3 text-xs font-medium uppercase tracking-widest2 text-cocoa/50">
              Order Type
            </legend>
            <div className="flex flex-col gap-3 sm:flex-row">
              <OrderTypeOption
                label="Online payment"
                description="Pay with Easypaisa, JazzCash or SadaPay and save Rs. 120 on your order."
                selected={orderType === "STANDARD"}
                onClick={() => setOrderType("STANDARD")}
              />
              <OrderTypeOption
                label="Cash on Delivery"
                description="Pay at delivery. Save Rs. 120 when you choose Online payment."
                selected={orderType === "COD"}
                disabled={!codEnabled}
                onClick={() => codEnabled && setOrderType("COD")}
              />
            </div>
            {orderType === "STANDARD" ? (
              <div className="mt-4 rounded-lg border border-lagoon/40 bg-lagoon/5 p-4 text-sm">
                <p className="mb-3 font-medium">Choose a payment method. Account title: Muhammad Hassan.</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {(["EASYPAISA", "JAZZCASH", "SADAPAY"] as const).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`rounded-md border px-3 py-2 text-xs font-medium ${paymentMethod === method ? "border-lagoon bg-lagoon text-white" : "border-cocoa/20"}`}
                    >
                      {method === "EASYPAISA" ? "Easypaisa" : method === "JAZZCASH" ? "JazzCash" : "SadaPay"}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-sm">
                  Send full payment to:{" "}
                  <strong>{paymentMethod === "EASYPAISA" ? "03239560576" : "03277831722"}</strong>
                </p>
                <label className="mt-3 flex flex-col gap-2 text-sm">
                  <span>Upload payment screenshot (JPEG, PNG or WebP, max 5MB)</span>
                  <input
                    required
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setPaymentProof(e.target.files?.[0] ?? null)}
                    className="text-xs"
                  />
                </label>
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-lagoon/40 bg-lagoon/5 p-4 text-sm">
                <p className="font-medium">
                  Advance due: {formatPaise(quote.advanceAmount, currency)}. Pay{" "}
                  {formatPaise(quote.remainingAmount, currency)} on delivery.
                </p>
                <p className="mt-2 text-cocoa/70">
                  Cash on Delivery includes an extra Rs. 120 fee. Choose Online payment to save Rs. 120.
                </p>
              </div>
            )}
          </fieldset>
        </div>

        <div className="h-fit boutique-panel p-5 sm:p-7">
          <h2 className="mb-4 font-display text-3xl">Order Summary</h2>
          <label className="block mb-3">
            Coupon{" "}
            <input
              className="rounded p-1 text-black"
              value={couponText}
              onChange={(e) => {
                setCouponText(e.target.value);
                setCoupon({ code: "", percent: 0 });
              }}
            />
          </label>
          <button
            type="button"
            className="mb-3 underline"
            onClick={async () => {
              try {
                const res = await fetch("/api/coupons", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ code: couponText }),
                });
                const data = await res.json();
                if (res.ok) setCoupon({ code: data.code, percent: data.percent });
                else toast(data.error, "error");
              } catch {
                toast("Unable to check coupon.", "error");
              }
            }}
          >
            Apply coupon
          </button>
          {coupon.code && (
            <p>
              {coupon.code}: −{formatPaise(couponDiscount, currency)}
            </p>
          )}
          <ul className="flex min-w-0 flex-col gap-4">
            {lines.map((l) => (
              <li key={l.variantId} className="flex gap-3">
                <div className="relative h-16 w-14 flex-shrink-0 overflow-hidden rounded-md bg-sand">
                  <Image src={l.image} alt={l.name} fill className="object-cover" sizes="56px" />
                </div>
                <div className="flex-1">
                  <p className="line-clamp-1 text-sm">{l.name}</p>
                  <p className="text-xs text-espresso">
                    {[l.size, l.color].filter(Boolean).join(" · ")} · Qty {l.quantity}
                  </p>
                </div>
                <span className="text-sm">{formatPaise(l.unitPrice * l.quantity, currency)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-col gap-1.5 border-t border-cocoa/10 pt-4 text-sm">
            <div className="flex justify-between text-espresso">
              <span>Subtotal</span>
              <span>{formatPaise(subtotal, currency)}</span>
            </div>
            <div className="flex justify-between text-espresso">
              <span>Delivery</span>
              <span>{formatPaise(quote.shipping, currency)}</span>
            </div>
            {orderType === "COD" && (
              <div className="flex justify-between text-espresso">
                <span>COD fee</span>
                <span>{formatPaise(quote.codFee, currency)}</span>
              </div>
            )}
            <div className="mt-1 flex justify-between border-t border-cocoa/10 pt-2 text-base font-medium">
              <span>Total</span>
              <span>{formatPaise(total, currency)}</span>
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting || uploadingProof}
            className="mt-6 w-full boutique-action py-3.5 text-sm font-semibold disabled:opacity-50"
          >
            {uploadingProof ? "Uploading screenshot…" : submitting ? "Placing Order…" : "Place Order"}
          </button>
          <p className="mt-3 text-center text-xs text-espresso">
            {orderType === "COD"
              ? "We’ll contact you to confirm delivery."
              : "Full advance payment is required. Your receipt is private to store administrators."}
          </p>
        </div>
      </form>
    </CheckoutChoice>
  );
}

function OrderSuccess({ result }: { result: OrderResult }) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-16 text-center">
      <CheckCircle2 size={48} className="text-lagoon" strokeWidth={1.2} />
      <h2 className="font-display text-2xl">Your order has been created</h2>
      <p className="text-cocoa/60">
        Order <span className="font-medium text-cocoa">{result.orderNumber}</span> · Total{" "}
        {formatPaise(result.total)}
      </p>
      <p className="text-sm text-cocoa/60">
        We’ve received your order. Keep your order number for reference.
      </p>
      <Link href="/account" className="text-lagoon underline">
        Track my orders
      </Link>
      <Link href="/shop" className="mt-4 text-sm text-lagoon hover:underline">
        Continue Shopping
      </Link>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string[]; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-sm">
      <span className="text-cocoa">{label}</span>
      {children}
      {error?.[0] && <span className="text-xs text-red-800">{error[0]}</span>}
    </label>
  );
}

function OrderTypeOption({
  label,
  description,
  selected,
  disabled,
  onClick,
}: {
  label: string;
  description: string;
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex-1 rounded-lg border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
        selected ? "border-lagoon bg-lagoon text-parchment" : "border-cocoa/15 hover:border-cocoa/40"
      }`}
    >
      <p className="text-sm font-medium">{label}</p>
      <p className={`mt-1 text-xs ${selected ? "text-white" : "text-espresso"}`}>{description}</p>
    </button>
  );
}

const inputClass = "boutique-input";
