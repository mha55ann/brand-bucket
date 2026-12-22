import { bagPricing, originalUnit, priceRows, type PricedLine } from "./bag-pricing";
import type { CartLine } from "./cart-store";
import type { quoteOrder } from "./order-pricing";
import { formatPaise } from "./money";

function offerLines(item: PricedLine, money: (price:number)=>string) {
  const original = originalUnit(item);
  if (original === item.unitPrice) return [];
  return [
    "Original price: " + money(original) + " each",
    "Discounted price: " + money(item.unitPrice) + " each",
  ];
}

export interface WhatsappOrderItem {
  originalPrice?: number;
  name: string;
  productUrl?: string;
  size?: string | null;
  color?: string | null;
  quantity: number;
  unitPrice: number; // paise
  lineTotal: number; // paise
}

export interface WhatsappOrderPayload {
  storeName: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  addressLine: string;
  area?: string | null;
  city: string;
  district?: string | null;
  state: string;
  pincode: string;
  deliveryInstructions?: string | null;
  items: WhatsappOrderItem[];
  subtotal: number;
  deliveryFee: number;
  codFee?: number;
  discountTotal: number;
  couponDiscount?: number;
  total: number;
  orderType: "STANDARD" | "COD";
  codAdvancePercent?: number | null;
  advanceAmount?: number | null;
  remainingAmount?: number | null;
  currency: string;
}

/**
 * Builds the human-readable order summary sent to WhatsApp. This text is
 * generated entirely from server-trusted order data (never client input),
 * and is stored on the Order row for audit/reprint.
 */
export function buildWhatsappMessage(p: WhatsappOrderPayload): string {
  const fmt = (paise: number) => formatPaise(paise, p.currency);
  const addressParts = [p.addressLine, p.area, p.city, p.district, p.state, p.pincode]
    .filter(Boolean)
    .join(", ");

  const lines: string[] = [];
  lines.push(`${p.storeName} — New Order`);
  lines.push("");
  lines.push(`Order ID: ${p.orderNumber}`);
  lines.push("");
  lines.push("Customer:");
  lines.push(`Name: ${p.customerName}`);
  lines.push(`Phone: ${p.customerPhone}`);
  lines.push(`Address: ${addressParts}`);
  if (p.deliveryInstructions) lines.push(`Notes: ${p.deliveryInstructions}`);
  lines.push("");
  lines.push("Items:");
  p.items.forEach((item, i) => {
    const variant = [item.size ? `Size: ${item.size}` : null, item.color ? `Color: ${item.color}` : null]
      .filter(Boolean)
      .join(", ");
    lines.push(`${i + 1}. ${item.name}`);
    if (item.productUrl) lines.push(item.productUrl);
    if (variant) lines.push(`   ${variant}`);
    lines.push(`   Qty: ${item.quantity}`);
    const offer = offerLines(item, fmt);
    if (offer.length) {
      lines.push(...offer, "Line total: " + fmt(item.lineTotal));
    } else {
      lines.push(`   Price: ${fmt(item.unitPrice)}${item.quantity > 1 ? ` (Line total: ${fmt(item.lineTotal)})` : ""}`);
    }
  });
  lines.push("");
  const rows = priceRows({subtotal:p.subtotal, savings:p.discountTotal},p.currency,
    {code:"",discount:p.couponDiscount ?? 0});
  lines.push(...rows.map(([label,value])=>label+": "+value));
  lines.push(`Delivery: ${p.deliveryFee > 0 ? fmt(p.deliveryFee) : "Free"}`);
  if (p.codFee) lines.push(`COD fee: ${fmt(p.codFee)}`);
  lines.push(`Total: ${fmt(p.total)}`);
  lines.push("");
  lines.push(`Order Type: ${p.orderType === "COD" ? "Cash on Delivery" : "Standard Order"}`);

  if (p.orderType === "COD" && p.advanceAmount != null && p.remainingAmount != null) {
    lines.push("");
    lines.push(`Advance Required (${p.codAdvancePercent}%): ${fmt(p.advanceAmount)}`);
    lines.push(`Remaining COD Amount: ${fmt(p.remainingAmount)}`);
  }

  lines.push("");
  lines.push("Please confirm my order.");
  lines.push("The store will confirm payment and fulfillment details.");

  return lines.join("\n");
}

export function whatsappDigits(value: string) {
  const digits = value.replace(/\D/g, "").replace(/^00/, "");
  return /^0?3\d{9}$/.test(digits) ? "92" + digits.slice(-10) : digits;
}

/** Builds a wa.me click-to-chat URL. `phoneDigits` = country code + number, digits only. */
export function buildWhatsappUrl(phoneDigits: string, message: string): string {
  const cleanPhone = whatsappDigits(phoneDigits);
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export function productLink(origin: string, slug: string) {
  return new URL("/product/" + encodeURIComponent(slug), origin).href;
}

type Quote = ReturnType<typeof quoteOrder>;
export function whatsappBagSummary(
  items: Pick<CartLine, "name" | "slug" | "size" | "color" | "quantity" | "unitPrice" | "originalPrice">[],
  origin: string,
  currency: string,
  standard: Quote,
  cod?: Quote,
  coupon?: { code: string; discount: number },
  international = false,
) {
  const money = (amount: number) => formatPaise(amount, currency);
  const deliveryCharges = [
    ["Delivery", standard.shipping ? money(standard.shipping) : "Free"],
    [international ? "Total before tax" : cod ? "Online payment total" : "Total", money(standard.total)],
    ...(cod
      ? [
          ["COD fee", money(cod.codFee)],
          ["Cash on delivery total", money(cod.total)],
          ...(cod.advanceAmount
            ? [
                ["Advance for COD", money(cod.advanceAmount)],
                ["Balance on delivery", money(cod.remainingAmount)],
              ]
            : []),
        ]
      : []),
  ] as [string, string][];
  const charges = [...priceRows(bagPricing(items), currency, coupon), ...deliveryCharges];
  const message = [
    "Hi Brand Bucket! I’d like to order the following:",
    "",
    ...items.flatMap((line, index) =>
      [
        index + 1 + ". " + line.name,
        [line.size && "Size: " + line.size, line.color && "Color: " + line.color].filter(Boolean).join(" · "),
        ...offerLines(line, money),
        line.quantity + " × " + money(line.unitPrice) + " = " + money(line.quantity * line.unitPrice),
        productLink(origin, line.slug),
      ]
        .filter(Boolean)
        .concat(""),
    ),
    ...charges.map(([label, value]) => label + ": " + value),
    "",
    "Please confirm availability, the final amount and how to pay. Thank you!",
  ].join("\n");
  return { message, charges, deliveryCharges };
}
