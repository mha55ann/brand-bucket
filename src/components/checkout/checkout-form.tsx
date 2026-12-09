"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useCartStore, cartSubtotal } from "@/lib/cart-store";
import { quoteOrder } from "@/lib/order-pricing";
import { formatPaise } from "@/lib/money";
import { isClearlyFakePhone, normalizePakistaniPhone, phoneRegex } from "@/lib/validation/checkout";
import { toast } from "@/components/ui/toaster";
import { CheckCircle2, Copy, MessageCircle, ShoppingBag } from "lucide-react";

interface Props {
  deliveryFee: number;
  freeDeliveryAbove: number | null;
  codEnabled: boolean;
  codAdvancePercent: number;
  currency: string;
}

type FormState = {
  fullName: string;
  mobile: string;
  whatsapp: string;
  email: string;
  addressLine: string;
  city: string;
  state: string;
  deliveryInstructions: string;
  sameAsMobile: boolean;
};

const initialForm: FormState = {
  fullName: "", mobile: "", whatsapp: "", email: "", addressLine: "",
  city: "", state: "", deliveryInstructions: "", sameAsMobile: true,
};

interface OrderResult {
  orderNumber: string;
  total: number;
  whatsappMessage: string;
  whatsappUrl: string;
}

export function CheckoutForm({ codEnabled, currency, deliveryFee, freeDeliveryAbove, codAdvancePercent }: Props) {
  const { lines, clear } = useCartStore();
  const [form, setForm] = useState<FormState>(initialForm);
  const [authState, setAuthState] = useState<"loading" | "needs-login" | "ready">("loading");
  const [action,setAction] = useState<"login"|"register">("login");
  const [accountId,setAccountId] = useState("");
  const receipt = useRef<{file: File; id: string} | null>(null);
  const [authForm, setAuthForm] = useState({ fullName: "", mobile: "", email: "", password: "" });
  const [orderType, setOrderType] = useState<"STANDARD" | "COD">("STANDARD");
  const [paymentMethod, setPaymentMethod] = useState<"EASYPAISA" | "JAZZCASH" | "SADAPAY">("EASYPAISA");
  const [paymentProof, setPaymentProof] = useState<File | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [result, setResult] = useState<OrderResult | null>(null);

  useEffect(() => {
    async function loadSession() {
      try {
        const res = await fetch("/api/customer/session", { method: "GET" });
        const data = await res.json();
        setAuthState(data.authenticated ? "ready" : "needs-login");
        if (data.customer) {
          setAccountId(data.customer.id);
          setForm((current) => ({
            ...current,
            fullName: data.customer.name ?? current.fullName,
            mobile: data.customer.mobile ?? current.mobile,
            email: data.customer.email ?? current.email,
          }));
        }
      } catch {
        setAuthState("needs-login");
      }
    }

    void loadSession();
  }, []);

  async function signInCustomer() {
    const mobile = normalizePakistaniPhone(authForm.mobile || form.mobile);
    if (action === "register" && (!phoneRegex.test(mobile) || isClearlyFakePhone(mobile))) {
      toast("Enter a valid Pakistani mobile number, e.g. 03XX XXXXXXX.", "error");
      return;
    }
    try {
      const res = await fetch("/api/customer/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: authForm.fullName || form.fullName,
          mobile,
          email: authForm.email || form.email,
          password: authForm.password, action,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Please complete the account form to continue.", "error");
        return;
      }

      setAuthState("ready");
      window.dispatchEvent(new Event("bb-account-login"));
      setAccountId(data.customer.id);
      setAuthForm(f => ({...f,password:""}));
      setForm((current) => ({
        ...current,
        fullName: data.customer.name ?? current.fullName,
        mobile: data.customer.mobile ?? current.mobile,
        email: data.customer.email ?? current.email,
      }));
      toast("Signed in successfully. You can now place your order.", "success");
    } catch {
      toast("Unable to sign in right now. Please try again.", "error");
    }
  }

  const subtotal = cartSubtotal(lines);
  const [coupon,setCoupon]=useState({code:"",percent:0});
  const [couponText,setCouponText]=useState("");
  const couponDiscount=Math.round(subtotal*coupon.percent/100);
  const quote = quoteOrder(subtotal-couponDiscount, orderType, {deliveryFee, freeDeliveryAbove, codAdvancePercent});
  const total = quote.total;

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value, ...(key === "mobile" && f.sameAsMobile ? { whatsapp: value as string } : {}) }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (lines.length === 0) return;
    if (authState !== "ready") {
      toast("Please sign in before checkout.", "error");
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
        const fileHash = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2,"0")).join("");
        const receiptKey = "bb-receipt:" + accountId + ":" + fileHash;
        const cached = sessionStorage.getItem(receiptKey);
        if (cached) {
          paymentProofId = cached;
        } else {
          setUploadingProof(true);
          const data = new FormData();
          data.append("file",paymentProof);
          const res = await fetch("/api/payment-proof",{method:"POST",body:data});
          const result = await res.json();
          if (!res.ok) throw new Error(result.error || "Could not upload receipt.");
          paymentProofId = result.id;
          sessionStorage.setItem(receiptKey,result.id);
          setUploadingProof(false);
        }
        receipt.current = {file:paymentProof,id:receiptKey};
      }
      const payload = {
          orderType,
          paymentMethod: orderType === "STANDARD" ? paymentMethod : undefined,
          couponCode:coupon.code || undefined,
          expectedTotal:total,
          paymentProofId:orderType === "STANDARD" ? paymentProofId : undefined,
          customer: {
            fullName: form.fullName,
            mobile: form.mobile,
            whatsapp: form.sameAsMobile ? form.mobile : form.whatsapp,
            email: form.email || undefined,
            addressLine: form.addressLine,
            city: form.city,
            state: form.state,
            deliveryInstructions: form.deliveryInstructions || undefined,
          },
          items: lines.map((l) => ({ productId: l.productId, variantId: l.variantId, quantity: l.quantity })),
      };
      const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(accountId + JSON.stringify(payload)));
      const fingerprint = Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");
      const saved = sessionStorage.getItem("bb-checkout-attempt")?.split(":");
      const key = saved?.[0] === fingerprint ? saved[1]! : crypto.randomUUID();
      sessionStorage.setItem("bb-checkout-attempt",fingerprint+":"+key);
      const res = await fetch("/api/orders", {
        method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":key},body:JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.error?.startsWith("Receipt unavailable") && receipt.current) sessionStorage.removeItem(receipt.current.id);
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
      toast(error instanceof Error ? error.message : "Network error — please check your connection and try again.", "error");
    } finally {
      setUploadingProof(false);
      setSubmitting(false);
    }
  }

  if (result) {
    return <OrderSuccess result={result} />;
  }

  if (authState === "loading") {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-xl border border-charcoal/10 bg-cream/30 text-sm text-charcoal/60">
        Loading your secure checkout…
      </div>
    );
  }

  if (authState === "needs-login") {
    return (
      <div className="mx-auto max-w-lg rounded-[24px] border border-charcoal/10 bg-[#111111] p-6 text-white shadow-[0_20px_50px_rgba(0,0,0,0.12)]">
        <h2 className="mb-4 font-display text-2xl uppercase tracking-[-0.04em]">Sign in to continue</h2>
        <p className="mb-6 text-sm text-white/70">Use your Brand Bucket account to manage this checkout.</p>
        <div className="grid gap-4">
          <button type="button" onClick={()=>setAction(action==="login"?"register":"login")}>{action==="login"?"New customer? Create an account":"Already registered? Sign in"}</button>
          {action==="register" && <Field label="Full name" dark>
            <input value={authForm.fullName || form.fullName} onChange={(e) => setAuthForm((f) => ({ ...f, fullName: e.target.value }))} className={authInputClass} />
          </Field>}
          <div className="grid gap-4 sm:grid-cols-2">
            {action==="register" && <Field label="Mobile number" dark>
              <input inputMode="tel" value={authForm.mobile || form.mobile} onChange={(e) => setAuthForm((f) => ({ ...f, mobile: e.target.value }))} className={authInputClass} placeholder="03XX XXXXXXX" />
              <span className="text-xs text-white/60">Use a reachable Pakistani mobile number starting with 03. Repeated or placeholder numbers are rejected.</span>
            </Field>}
            <Field label="Email address" dark>
              <input type="email" value={authForm.email || form.email} onChange={(e) => setAuthForm((f) => ({ ...f, email: e.target.value }))} className={authInputClass} />
            </Field>
          </div>
          <Field label={action==="register"?"Create password":"Password"} dark>
            <input type="password" value={authForm.password} onChange={(e) => setAuthForm((f) => ({ ...f, password: e.target.value }))} className={authInputClass} autoComplete={action==="register"?"new-password":"current-password"} placeholder={action==="register"?"At least 12 characters":"Password"} />
          </Field>
          <button type="button" onClick={signInCustomer} className="rounded-full bg-[#F7C767] px-5 py-3 text-sm font-semibold text-[#111111] transition hover:bg-[#ffd77d]">
            {action==="register"?"Create account":"Sign in"}
          </button>
        </div>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center text-charcoal/60">
        <ShoppingBag size={40} strokeWidth={1} className="text-[#D39A2B]" />
        <p>Your bag is empty — add something beautiful first.</p>
        <Link href="/shop" className="rounded-full bg-[#111111] px-6 py-2.5 text-sm text-white hover:bg-[#B71D2A]">
          Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-10 lg:grid-cols-[1.3fr_1fr]">
      <div className="flex flex-col gap-8">
        <fieldset className="flex flex-col gap-4">
          <legend className="mb-1 text-xs font-medium uppercase tracking-widest2 text-charcoal/50">Customer Information</legend>
          <button type="button" className="self-end text-sm underline" onClick={async()=>{
            const response=await fetch("/api/customer/session",{method:"DELETE"});
            if(response.ok){window.dispatchEvent(new Event("bb-account-logout"));setForm(initialForm);setAccountId("");receipt.current=null;setAuthState("needs-login");}
          }}>Switch account</button>
          <Field label="Full Name" error={fieldErrors.fullName}>
            <input required value={form.fullName} onChange={(e) => update("fullName", e.target.value)} className={inputClass} />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Mobile Number" error={fieldErrors.mobile}>
              <input required inputMode="tel" value={form.mobile} onChange={(e) => update("mobile", e.target.value)} className={inputClass} placeholder="03XX XXXXXXX" />
            </Field>
            <Field label="WhatsApp Number" error={fieldErrors.whatsapp}>
              <div className="flex items-center gap-2">
                <input
                  required
                  inputMode="tel"
                  disabled={form.sameAsMobile}
                  value={form.sameAsMobile ? form.mobile : form.whatsapp}
                  onChange={(e) => update("whatsapp", e.target.value)}
                  className={`${inputClass} disabled:bg-charcoal/5`}
                />
              </div>
              <label className="mt-1 flex items-center gap-1.5 text-xs text-charcoal/50">
                <input type="checkbox" checked={form.sameAsMobile} onChange={(e) => setForm((f) => ({ ...f, sameAsMobile: e.target.checked }))} />
                Same as mobile number
              </label>
            </Field>
          </div>
          <Field label="Email (optional)" error={fieldErrors.email}>
            <input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} className={inputClass} />
          </Field>
        </fieldset>

        <fieldset className="flex flex-col gap-4">
          <legend className="mb-1 text-xs font-medium uppercase tracking-widest2 text-charcoal/50">Delivery Address</legend>
          <Field label="Address" error={fieldErrors.addressLine}>
            <textarea required rows={2} value={form.addressLine} onChange={(e) => update("addressLine", e.target.value)} className={inputClass} />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="City" error={fieldErrors.city}>
              <input required value={form.city} onChange={(e) => update("city", e.target.value)} className={inputClass} />
            </Field>
            <Field label="Province" error={fieldErrors.state}>
              <input required value={form.state} onChange={(e) => update("state", e.target.value)} className={inputClass} />
            </Field>
          </div>
          <Field label="Delivery Instructions (optional)" error={fieldErrors.deliveryInstructions}>
            <textarea rows={2} value={form.deliveryInstructions} onChange={(e) => update("deliveryInstructions", e.target.value)} className={inputClass} />
          </Field>
        </fieldset>

        <fieldset>
          <legend className="mb-3 text-xs font-medium uppercase tracking-widest2 text-charcoal/50">Order Type</legend>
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
            <div className="mt-4 rounded-lg border border-gold/40 bg-gold/5 p-4 text-sm">
              <p className="mb-3 font-medium">Choose a payment method. Account title: Muhammad Hassan.</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {(["EASYPAISA", "JAZZCASH", "SADAPAY"] as const).map((method) => (
                  <button key={method} type="button" onClick={() => setPaymentMethod(method)}
                    className={`rounded-md border px-3 py-2 text-xs font-medium ${paymentMethod === method ? "border-charcoal bg-charcoal text-white" : "border-charcoal/20"}`}>
                    {method === "EASYPAISA" ? "Easypaisa" : method === "JAZZCASH" ? "JazzCash" : "SadaPay"}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-sm">Send full payment to: <strong>{paymentMethod === "EASYPAISA" ? "03239560576" : "03277831722"}</strong></p>
              <label className="mt-3 flex flex-col gap-2 text-sm">
                <span>Upload payment screenshot (JPEG, PNG or WebP, max 5MB)</span>
                <input required type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPaymentProof(e.target.files?.[0] ?? null)} className="text-xs" />
              </label>
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-gold/40 bg-gold/5 p-4 text-sm">
              <p className="font-medium">Advance due: {formatPaise(quote.advanceAmount,currency)}. Pay {formatPaise(quote.remainingAmount,currency)} on delivery.</p>
              <p className="mt-2 text-charcoal/70">Cash on Delivery includes an extra Rs. 120 fee. Choose Online payment to save Rs. 120.</p>
            </div>
          )}
        </fieldset>
      </div>

      <div className="h-fit rounded-[24px] border border-charcoal/10 bg-[#111111] p-6 text-white shadow-[0_18px_45px_rgba(0,0,0,0.14)]">
        <h2 className="mb-4 font-display text-xl uppercase tracking-[-0.04em]">Order Summary</h2>
        <label className="block mb-3">Coupon <input className="rounded p-1 text-black" value={couponText} onChange={e=>{setCouponText(e.target.value);setCoupon({code:"",percent:0})}}/></label>
        <button type="button" className="mb-3 underline" onClick={async()=>{
          try{const res=await fetch("/api/coupons",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:couponText})});const data=await res.json();
          if(res.ok)setCoupon({code:data.code,percent:data.percent});else toast(data.error,"error");}catch{toast("Unable to check coupon.","error");}
        }}>Apply coupon</button>
        {coupon.code && <p>{coupon.code}: −{formatPaise(couponDiscount,currency)}</p>}
        <ul className="flex flex-col gap-4">
          {lines.map((l) => (
            <li key={l.variantId} className="flex gap-3">
              <div className="relative h-16 w-14 flex-shrink-0 overflow-hidden rounded-md bg-cream">
                <Image src={l.image} alt={l.name} fill className="object-cover" sizes="56px" />
              </div>
              <div className="flex-1">
                <p className="line-clamp-1 text-sm">{l.name}</p>
                <p className="text-xs text-white/60">
                  {[l.size, l.color].filter(Boolean).join(" · ")} · Qty {l.quantity}
                </p>
              </div>
              <span className="text-sm">{formatPaise(l.unitPrice * l.quantity, currency)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-col gap-1.5 border-t border-charcoal/10 pt-4 text-sm">
          <div className="flex justify-between text-white/70">
            <span>Subtotal</span><span>{formatPaise(subtotal, currency)}</span>
          </div>
          <div className="flex justify-between text-white/70">
            <span>Delivery</span><span>{formatPaise(quote.shipping, currency)}</span>
          </div>
          {orderType === "COD" && <div className="flex justify-between text-white/70"><span>COD fee</span><span>{formatPaise(quote.codFee, currency)}</span></div>}
          <div className="mt-1 flex justify-between border-t border-charcoal/10 pt-2 text-base font-medium">
            <span>Total</span><span>{formatPaise(total, currency)}</span>
          </div>
        </div>
        <a href="https://wa.me/923239560576?text=Hello%20The%20Brand%20Bucket%2C%20I%20have%20a%20question%20about%20an%20order." target="_blank" rel="noreferrer" className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-white/30 py-3 text-sm text-white hover:bg-white/10">
          <MessageCircle size={16} /> WhatsApp us with a question
        </a>
        <button
          type="submit"
          disabled={submitting || uploadingProof}
          className="mt-6 w-full rounded-full bg-[#F7C767] py-3.5 text-sm font-semibold text-[#111111] transition hover:bg-[#ffd77d] disabled:opacity-50"
        >
          {uploadingProof ? "Uploading screenshot…" : submitting ? "Placing Order…" : "Place Order"}
        </button>
        <p className="mt-3 text-center text-xs text-white/60">
          {orderType === "COD" ? "The store will confirm your COD order on WhatsApp." : "Full advance payment is required. Your receipt is private to store administrators."}
        </p>
      </div>
    </form>
  );
}

function OrderSuccess({ result }: { result: OrderResult }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-16 text-center">
      <CheckCircle2 size={48} className="text-forest" strokeWidth={1.2} />
      <h2 className="font-display text-2xl">Your order has been created</h2>
      <p className="text-charcoal/60">
        Order <span className="font-medium text-charcoal">{result.orderNumber}</span> · Total {formatPaise(result.total)}
      </p>
      <p className="text-sm text-charcoal/60">
        Opening WhatsApp to complete your order — nothing has been charged yet. We&apos;ll confirm payment and delivery details with you directly.
      </p>
      <div className="mt-2 flex w-full flex-col gap-3 sm:flex-row">
        <a
          href={result.whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#25D366] py-3.5 text-sm font-medium text-white transition hover:opacity-90"
        >
          <MessageCircle size={17} /> Continue on WhatsApp
        </a>
        <button
          onClick={async () => {
            await navigator.clipboard.writeText(result.whatsappMessage);
            setCopied(true);
            toast("Order details copied", "success");
            setTimeout(() => setCopied(false), 2000);
          }}
          className="flex flex-1 items-center justify-center gap-2 rounded-full border border-charcoal/20 py-3.5 text-sm transition hover:border-charcoal"
        >
          <Copy size={16} /> {copied ? "Copied!" : "Copy Order Details"}
        </button>
      </div>
      <Link href="/shop" className="mt-4 text-sm text-gold hover:underline">Continue Shopping</Link>
    </div>
  );
}

function Field({ label, error, dark = false, children }: { label: string; error?: string[]; dark?: boolean; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className={dark ? "text-white/80" : "text-charcoal/70"}>{label}</span>
      {children}
      {error?.[0] && <span className="text-xs text-burgundy">{error[0]}</span>}
    </label>
  );
}

function OrderTypeOption({
  label, description, selected, disabled, onClick,
}: { label: string; description: string; selected: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex-1 rounded-lg border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
        selected ? "border-charcoal bg-charcoal text-ivory" : "border-charcoal/15 hover:border-charcoal/40"
      }`}
    >
      <p className="text-sm font-medium">{label}</p>
      <p className={`mt-1 text-xs ${selected ? "text-ivory/70" : "text-charcoal/55"}`}>{description}</p>
    </button>
  );
}

const inputClass = "rounded-md border border-charcoal/20 bg-ivory px-3.5 py-2.5 text-sm text-charcoal placeholder:text-charcoal/40 outline-none focus:border-[#F7C767]";
const authInputClass = "rounded-md border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/50 outline-none focus:border-[#F7C767]";
