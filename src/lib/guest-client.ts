import type { CartLine } from "./cart-store";

// Serialize initial requests so a new browser gets a single HttpOnly cookie.
let pending = Promise.resolve();
export function guestRequest(action: string, extra: object = {}) {
  const work = pending.then(async () => {
    const response = await fetch("/api/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
      keepalive: true,
      signal: AbortSignal.timeout(6500),
    });
    if (!response.ok) throw Error("Guest recovery unavailable");
    return response.json();
  });
  pending = work.then(
    () => {},
    () => {},
  );
  return work;
}
export function guestBag(action: "checkout" | "whatsapp" | "bag", lines: CartLine[], currency: string) {
  if (lines.some((l) => (l.currency ?? "PKR") !== currency)) return;
  return guestRequest(action, {
    currency,
    items: lines.map(({ productId, variantId, quantity }) => ({ productId, variantId, quantity })),
  }).catch(() => {});
}
export async function finishGuestSync() {
  await Promise.race([pending, new Promise((resolve) => setTimeout(resolve, 1500))]);
}
