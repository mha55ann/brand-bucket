export function productColors(raw?: string | null) {
  return [...new Set((raw ?? "").split(/[,;،]/).map(c => c.trim()).filter(Boolean))];
}

// A single inventory row may offer several colors sharing the same stock.
export function lineKey(line: { variantId: string; color?: string | null }) {
  return JSON.stringify([line.variantId, line.color ?? null]);
}

export function cartItem({ productId, variantId, quantity, color }: {
  productId: string; variantId: string; quantity: number; color?: string | null;
}) {
  return { productId, variantId, quantity, color };
}

export function colorPhotoIndex(images: { color?: string }[], color: string | null) {
  const match = color ? images.findIndex(image => image.color === color) : -1;
  return match >= 0 ? match : Math.max(0, images.findIndex(image => !image.color));
}
