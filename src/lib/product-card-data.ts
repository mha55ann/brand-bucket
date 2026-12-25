import { productColors } from "@/lib/product-colors";
type Variant = { id: string; stock: number; archived: boolean; size: string | null; color: string | null };
export function cardInventory(variants: Variant[]) {
  const active = variants.filter((v) => !v.archived);
  const only = active.length === 1 ? active[0] : undefined;
  return {
    inStock: active.some((v) => v.stock > 0),
    quickVariant:
      only && only.stock > 0 && productColors(only.color).length <= 1
        ? { id: only.id, size: only.size, color: productColors(only.color)[0] ?? null, stock: only.stock }
        : undefined,
  };
}
