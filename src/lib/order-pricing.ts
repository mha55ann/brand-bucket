import { calculateCodAdvance } from "./money";
export const COD_FEE = 12000;
export function quoteOrder(
  subtotal: number,
  type: "STANDARD" | "COD",
  settings: {
    deliveryFee: number;
    freeDeliveryAbove: number | null;
    codAdvancePercent: number;
  },
) {
  const shipping =
    settings.freeDeliveryAbove != null && subtotal >= settings.freeDeliveryAbove ? 0 : settings.deliveryFee;
  const codFee = type === "COD" ? COD_FEE : 0;
  const total = subtotal + shipping + codFee;
  const split = calculateCodAdvance(total, type === "COD" ? settings.codAdvancePercent : 100);
  return { shipping, codFee, total, ...split };
}
