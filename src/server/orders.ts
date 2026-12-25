import { productColors, lineKey } from "@/lib/product-colors";
import { linkGuestOrder,prepareGuests } from "./guest";
import {clearPurchasedBag} from "./customer-account";
import {couponPercent} from "./promotions";
import {cardShipping} from "./card-market";
import {getMarketPricing} from "@/lib/regional-pricing";
import {MARKETS} from "@/lib/market-types";
import { createHash } from "node:crypto";
import { quoteOrder } from "@/lib/order-pricing";
import { expireReservations } from "./order-workflow";
import { db } from "@/db/client";
import {
  products,
  productVariants,
  customers,
  orders,
  orderItems,
  orderCounters,
  payments,
  paymentProofs,
  guestReceipts,
} from "@/db/schema";
import { eq, and, inArray, gt, sql } from "drizzle-orm";
import { effectivePrice } from "@/lib/money";
import { formatOrderNumber } from "@/lib/order-number";
import { siteUrl } from "@/lib/site-url";
import { productLink, buildWhatsappMessage } from "@/lib/whatsapp";
import type { CreateOrderInput } from "@/lib/validation/checkout";
import { getSettings } from "@/lib/settings";
import { productIsAvailableInMarket, type MarketCode } from "@/lib/market";

export class OrderError extends Error {
  constructor(
    message: string,
    public code: "OUT_OF_STOCK" | "PRODUCT_UNAVAILABLE" | "EMPTY_CART" | "COD_DISABLED" | "CHECKOUT_CONFLICT",
  ) {
    super(message);
  }
}

/**
 * Creates an order with every trust-sensitive value (price, stock, totals,
 * COD advance) recomputed from the database inside a single transaction —
 * the client's cart is used only for product/variant IDs and quantities.
 * This is what stands between "customer edits devtools" and a real
 * financial loss.
 */
export async function createOrder(
  input: CreateOrderInput,
  market: MarketCode = "PK",
  checkout?: { accountId: string | null; key: string; hosted?:boolean; guestReceipt?: Buffer; guestOwner?: string },
) {
  if (input.items.length === 0) throw new OrderError("Your bag is empty", "EMPTY_CART");

  const hosted=checkout?.hosted===true;
  const shipping=hosted?cardShipping(market):null;
  if ((hosted && (shipping===null || input.orderType!=="STANDARD")) || (!hosted && market!=="PK"))
    throw new OrderError("Checkout is unavailable for this market.","CHECKOUT_CONFLICT");
  const settings = await getSettings();
  if (input.orderType === "COD" && !settings.codEnabled) {
    throw new OrderError("Cash on Delivery is currently unavailable", "COD_DISABLED");
  }

  if(checkout?.guestOwner && !checkout.accountId) await prepareGuests();
  await expireReservations();
  const merged = new Map<string, CreateOrderInput["items"][number]>();
  for (const line of input.items) {
    const previous = merged.get(lineKey(line));
    const quantity = line.quantity + (previous?.quantity ?? 0);
    if ((previous && previous.productId !== line.productId) || quantity > 20)
      throw new OrderError("Invalid variant or quantity", "CHECKOUT_CONFLICT");
    merged.set(lineKey(line), { ...line, quantity });
  }
  const checkoutKey = checkout ? (checkout.accountId ?? "guest") + ":" + checkout.key : null;
  const fingerprint = createHash("sha256").update(JSON.stringify([input,market,hosted])).digest("hex");
  const variantIds = input.items.map((i) => i.variantId);
  const productIds = [...new Set(input.items.map((i) => i.productId))];

  const result = await db.transaction(async (tx) => {
    if (checkoutKey) {
      const [existing] = await tx.select().from(orders).where(eq(orders.checkoutKey, checkoutKey));
      if (existing) {
        if (existing.requestHash !== fingerprint)
          throw new OrderError("Checkout reference already used for a different order.", "CHECKOUT_CONFLICT");
        return {
          order: existing,
          whatsappMessage: existing.whatsappMessage,
          whatsappNumber: settings.whatsappNumber,
        };
      }
    }
    if (input.orderType === "STANDARD" && !hosted) {
      if (!checkout || !input.paymentProofId || !input.paymentMethod)
        throw new OrderError("Upload your payment receipt.", "CHECKOUT_CONFLICT");
      if (!checkout.accountId) {
        if (!checkout.guestReceipt || createHash("sha256").update(checkout.guestReceipt).digest("hex") !== input.paymentProofId)
          throw new OrderError("Upload your payment receipt.", "CHECKOUT_CONFLICT");
      } else {
      const [proof] = await tx
        .update(paymentProofs)
        .set({ expiresAt: null })
        .where(
          and(
            eq(paymentProofs.id, input.paymentProofId),
            eq(paymentProofs.accountId, checkout.accountId),
            gt(paymentProofs.expiresAt, new Date()),
          ),
        )
        .returning({ id: paymentProofs.id });
      if (!proof) throw new OrderError("Receipt unavailable. Upload a new receipt.", "CHECKOUT_CONFLICT");
      }
    }
    const variantRows = await tx
      .select()
      .from(productVariants)
      .where(inArray(productVariants.id, variantIds));
    const productRows = await tx.select().from(products).where(inArray(products.id, productIds));

    const variantById = new Map(variantRows.map((v) => [v.id, v]));
    const productById = new Map(productRows.map((p) => [p.id, p]));

    let subtotal = 0;
    let discountTotal = 0;
    const preparedItems: {
      productId: string;
      variantId: string;
      nameSnapshot: string;
      sizeSnapshot: string | null;
      colorSnapshot: string | null;
      originalPrice: number;
      unitPrice: number;
      quantity: number;
      lineTotal: number;
    }[] = [];

    const totals = new Map<string, number>();
    for (const line of merged.values()) {
      const variant = variantById.get(line.variantId);
      const product = variant ? productById.get(variant.productId) : undefined;

      if (!variant || variant.archived || !product || variant.productId !== line.productId) {
        throw new OrderError(`One of the items in your bag is no longer available`, "PRODUCT_UNAVAILABLE");
      }
      if (!product.isPublished || !productIsAvailableInMarket(product.markets, market)) {
        throw new OrderError(
          `"${product.name}" is not available in your selected market`,
          "PRODUCT_UNAVAILABLE",
        );
      }
      const options = productColors(variant.color);
      const color = line.color ?? (options.length === 1 ? options[0] : null);
      if (color ? !options.includes(color) : options.length > 0)
        throw new OrderError("Choose a valid color for " + product.name, "CHECKOUT_CONFLICT");
      const totalUnits = (totals.get(variant.id) ?? 0) + line.quantity;
      if (totalUnits > 20) throw new OrderError("Invalid quantity", "CHECKOUT_CONFLICT");
      totals.set(variant.id, totalUnits);
      if (variant.stock < line.quantity) {
        throw new OrderError(
          `Only ${variant.stock} left in stock for "${product.name}"${
            variant.size ? ` (Size ${variant.size})` : ""
          }`,
          "OUT_OF_STOCK",
        );
      }

      const pricing=getMarketPricing(product,market);
      if(!pricing)throw new OrderError("Item unavailable in this market.","PRODUCT_UNAVAILABLE");
      const unitPrice = effectivePrice(pricing.price, pricing.salePrice);
      const lineTotal = unitPrice * line.quantity;
      subtotal += lineTotal;
      discountTotal += (pricing.price - unitPrice) * line.quantity;

      preparedItems.push({
        productId: product.id,
        variantId: variant.id,
        nameSnapshot: product.name,
        sizeSnapshot: variant.size,
        colorSnapshot: color || null,
        originalPrice: pricing.price,
        unitPrice,
        quantity: line.quantity,
        lineTotal,
      });

      // Decrement stock now, inside the same transaction — the WHERE guard
      // (stock still equal to the value we just read) makes this safe even
      // if two requests race for the last unit: whichever commits first
      // wins the guard, the loser sees rowsAffected === 0 and aborts.
      const update = await tx
        .update(productVariants)
        .set({ stock: variant.stock - line.quantity })
        .where(and(eq(productVariants.id, variant.id), eq(productVariants.stock, variant.stock)));
      variant.stock -= line.quantity;
      if (update.rowsAffected === 0) {
        throw new OrderError(
          `"${product.name}" just went out of stock — please refresh your bag`,
          "OUT_OF_STOCK",
        );
      }
    }

    const percent=couponPercent(input.couponCode);
    if(percent===null)throw new OrderError("Coupon is unavailable.","CHECKOUT_CONFLICT");
    const couponDiscount=Math.round(subtotal*percent/100);
    const quote = quoteOrder(subtotal-couponDiscount, input.orderType, hosted ? {deliveryFee:shipping!,freeDeliveryAbove:null,codAdvancePercent:0} : settings);
    const deliveryFee = quote.shipping + quote.codFee;
    const { total } = quote;
    if (input.expectedTotal != null && input.expectedTotal !== total)
      throw new OrderError(
        "Prices or delivery charges changed. Refresh your bag before paying.",
        "CHECKOUT_CONFLICT",
      );
    const codAdvancePercent = input.orderType === "COD" ? settings.codAdvancePercent : null;
    const advanceAmount = input.orderType === "COD" ? quote.advanceAmount : null;
    const remainingAmount = input.orderType === "COD" ? quote.remainingAmount : null;

    // Atomic, gap-free order number for the current year.
    const year = new Date().getFullYear();
    const [existingCounter] = await tx.select().from(orderCounters).where(eq(orderCounters.year, year));
    const nextSeq = (existingCounter?.sequence ?? 0) + 1;
    if (existingCounter) {
      await tx.update(orderCounters).set({ sequence: nextSeq }).where(eq(orderCounters.year, year));
    } else {
      await tx.insert(orderCounters).values({ year, sequence: nextSeq });
    }
    const orderNumber = formatOrderNumber(year, nextSeq);

    const [customer] = await tx
      .insert(customers)
      .values({
        accountId: checkout?.accountId ?? null,
        name: input.customer.fullName,
        phone: input.customer.mobile,
        whatsapp: input.customer.whatsapp,
        email: input.customer.email || null,
        addressLine: input.customer.addressLine,
        area: input.customer.area || null,
        city: input.customer.city,
        district: input.customer.district || null,
        state: input.customer.state,
        pincode: input.customer.pincode || "",
      })
      .returning();

    const whatsappMessage = buildWhatsappMessage({
      storeName: settings.storeName,
      orderNumber,
      customerName: customer!.name,
      customerPhone: customer!.phone,
      addressLine: customer!.addressLine,
      area: customer!.area,
      city: customer!.city,
      district: customer!.district,
      state: customer!.state,
      pincode: customer!.pincode,
      deliveryInstructions: input.customer.deliveryInstructions || null,
      items: preparedItems.map((i) => ({
        name: i.nameSnapshot,
        productUrl: productLink(siteUrl(), productById.get(i.productId)!.slug),
        size: i.sizeSnapshot,
        color: i.colorSnapshot,
        quantity: i.quantity,
        originalPrice: i.originalPrice,
        unitPrice: i.unitPrice,
        lineTotal: i.lineTotal,
      })),
      subtotal,
      couponDiscount,
      deliveryFee: quote.shipping,
      codFee: quote.codFee,
      discountTotal,
      total,
      orderType: input.orderType,
      codAdvancePercent,
      advanceAmount,
      remainingAmount,
      currency: MARKETS[market].currency,
    });
    const paymentDetails =
      input.orderType === "COD"
        ? "\nPayment method: Cash on Delivery"
        : hosted ? "\nPayment method: Hosted card checkout" : "\nPayment method: " + input.paymentMethod + "\nReceipt submitted for manual verification.";
    const completeWhatsappMessage = whatsappMessage + paymentDetails;

    const [order] = await tx
      .insert(orders)
      .values({
        orderNumber, currency:MARKETS[market].currency,market,couponCode:input.couponCode?.toUpperCase(),couponDiscount,
        checkoutKey,
        requestHash: fingerprint,
        reservedUntil: new Date(Date.now() + 24 * 60 * 60 * 1000),
        customerId: customer!.id,
        deliveryInstructions: input.customer.deliveryInstructions || null,
        orderType: input.orderType,
        status: "PENDING",
        paymentStatus:
          input.orderType === "STANDARD" || quote.advanceAmount > 0 ? "ADVANCE_PENDING" : "UNPAID",
        subtotal,
        deliveryFee,
        discountTotal,
        total,
        codAdvancePercent,
        advanceAmount,
        remainingAmount,
        whatsappMessage: completeWhatsappMessage,
      })
      .returning();

    if (checkout?.guestReceipt && !checkout.accountId && !hosted && input.orderType === "STANDARD") {
      // Older Turso installations require an account FK on payment_proofs.
      // Store guest uploads only with a successful order, never as orphan files.
      await tx.run(sql`CREATE TABLE IF NOT EXISTS guest_receipts (
        order_id TEXT PRIMARY KEY NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        image BLOB NOT NULL
      )`);
      await tx.insert(guestReceipts).values({ orderId: order!.id, image: checkout.guestReceipt });
    }
    await tx.insert(payments).values({
      orderId: order!.id,
      method: hosted?"STRIPE":input.paymentMethod ?? "COD",
      proofId: checkout?.accountId ? input.paymentProofId ?? null : null,
    });
    for (const {originalPrice: _originalPrice, ...item} of preparedItems) {
      await tx.insert(orderItems).values({ orderId: order!.id, ...item });
    }

    if(checkout?.guestOwner && !checkout.accountId) await linkGuestOrder(tx,checkout.guestOwner,market,order!.id,hosted);
    if (!hosted && checkout?.accountId) await clearPurchasedBag(tx,checkout.accountId,market,preparedItems);
    return {
      order: order!,
      whatsappMessage: completeWhatsappMessage,
      whatsappNumber: settings.whatsappNumber,
    };
  });

  return result;
}

