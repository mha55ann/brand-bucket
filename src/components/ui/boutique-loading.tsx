import { ShoppingBag } from "lucide-react";

export function BoutiqueLoading({ label }: { label: string }) {
  return (
    <div role="status" className="boutique-loading">
      <ShoppingBag size={32} strokeWidth={1.25} aria-hidden="true" />
      <span className="script">Brand Bucket</span>
      <span>{label}…</span>
    </div>
  );
}
