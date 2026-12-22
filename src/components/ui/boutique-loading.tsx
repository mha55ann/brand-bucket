import { BrandLogo } from "@/components/ui/brand-logo";

export function BoutiqueLoading({ label }: { label: string }) {
  return (
    <div role="status" className="boutique-loading">
      <BrandLogo size={72} />
      <span className="script">Brand Bucket</span>
      <span>{label}…</span>
    </div>
  );
}
