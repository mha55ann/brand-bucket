import { expect, it } from "vitest";
import { buildWhatsappUrl } from "../whatsapp";

it.each(["0300 1234567", "+92 300 1234567", "00923001234567", "923001234567"])(
  "formats %s for WhatsApp",
  (number) => {
    expect(buildWhatsappUrl(number, "Bag & shoes")).toBe("https://wa.me/923001234567?text=Bag%20%26%20shoes");
  },
);

import { whatsappBagSummary } from "../whatsapp";
import { quoteOrder } from "../order-pricing";

const settings = { deliveryFee: 20000, freeDeliveryAbove: 500000, codAdvancePercent: 20 };
const items = [
  { name: "Bag & Pouch", slug: "bag-blue", quantity: 2, color: "Blue", size: null, unitPrice: 150000 },
  { name: "Shoes", slug: "rose shoes", quantity: 1, size: "39", color: null, unitPrice: 100000 },
];
it("links each item and separates standard and COD charges", () => {
  const { message } = whatsappBagSummary(
    items,
    "https://shop.example",
    "PKR",
    quoteOrder(400000, "STANDARD", settings),
    quoteOrder(400000, "COD", settings),
  );
  const draft = new URL(buildWhatsappUrl("03001234567", message)).searchParams
    .get("text")!
    .replaceAll("\u00a0", " ");
  expect(draft).toContain("https://shop.example/product/bag-blue");
  expect(draft).toContain("https://shop.example/product/rose%20shoes");
  expect(draft).toContain("2 × Rs 1,500 = Rs 3,000");
  expect(draft).toContain("Delivery: Rs 200");
  expect(draft).toContain("Online payment total: Rs 4,200");
  expect(draft).toContain("COD fee: Rs 120");
  expect(draft).toContain("Cash on delivery total: Rs 4,320");
  expect(draft).toContain("Advance for COD: Rs 864");
  expect(draft).toContain("Balance on delivery: Rs 3,456");
});
it("shows free delivery and discounts without unavailable COD fees", () => {
  const { message } = whatsappBagSummary(
    [{ ...items[0]!, quantity: 4 }],
    "https://shop.example",
    "PKR",
    quoteOrder(540000, "STANDARD", settings),
    undefined,
    { code: "SAVE", discount: 60000 },
  );
  expect(message).toContain("Delivery: Free");
  expect(message).toContain("Coupon (SAVE)");
  expect(message).toContain("5,400");
  expect(message).not.toContain("COD");
});

it("combines sale and coupon savings for a mixed bag without subtracting twice", () => {
  const lines = [{...items[0]!,originalPrice:2300000,unitPrice:1800000},items[1]!];
  const {message}=whatsappBagSummary(lines,"https://shop.example","PKR",
    quoteOrder(3600000,"STANDARD",settings),undefined,{code:"SAVE",discount:100000});
  const draft=message.replaceAll("\u00a0"," ");
  expect(draft).toContain("Original price: Rs 23,000 each");
  expect(draft).toContain("Discounted price: Rs 18,000 each");
  expect(draft).toContain("Original subtotal: Rs 47,000");
  expect(draft).toContain("Discounted subtotal: Rs 37,000");
  expect(draft).toContain("Total savings: Rs 11,000");
  expect(draft).toContain("Total: Rs 36,000");
  expect(draft.match(/Discounted price:/g)).toHaveLength(1);
});
it("omits sale labels on regular and legacy lines",()=>{
 const {message}=whatsappBagSummary(items,"https://shop.example","PKR",quoteOrder(400000,"STANDARD",settings));
 expect(message).not.toMatch(/Total savings|Original price|Discounted price/);
});
