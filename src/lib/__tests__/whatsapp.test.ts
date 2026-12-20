import { expect, it } from "vitest";
import { buildWhatsappUrl } from "../whatsapp";

it.each(["0300 1234567", "+92 300 1234567", "00923001234567", "923001234567"])("formats %s for WhatsApp", number => {
  expect(buildWhatsappUrl(number, "Bag & shoes")).toBe("https://wa.me/923001234567?text=Bag%20%26%20shoes");
});
