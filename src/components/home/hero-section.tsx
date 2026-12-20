import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { StudioViewer } from "@/components/hero/studio-viewer";

type Banner = {
  title: string;
  ctaText: string;
  ctaLink: string;
  badgeText: string | null;
  desktopImageUrl: string;
  mobileImageUrl: string | null;
};

export function HeroSection({ banner }: { banner: Banner | null }) {
  if (!banner) {
    return (
      <section className="boutique-hero" aria-labelledby="boutique-title">
        <div className="boutique-intro">
          <p className="script">Welcome to</p>
          <span aria-hidden="true" className="boutique-heart">♥</span>
          <h1 id="boutique-title">Brand Bucket</h1>
          <p className="script boutique-signature">Boutique</p>
          <p className="boutique-tagline">From the dress to the finishing touch.</p>
          <Link className="boutique-cta" href="/shop?sort=newest">Shop new arrivals</Link>
        </div>
      </section>
    );
  }
  return (
    <section className="studio-hero" aria-labelledby="studio-title">
      <div className="studio-shell">
        <div className="studio-copy">
          <p className="studio-kicker">{banner?.badgeText || "The 3D studio"}</p>
          <h1 id="studio-title">
            {banner?.title || (
              <>
                Catch every <em>curve.</em>
              </>
            )}
          </h1>
          <Link className="studio-shop" href={banner?.ctaLink || "/shop"}>
            {banner?.ctaText || "Explore the collection"} <ArrowUpRight size={19} />
          </Link>
        </div>
        <div className="studio-display">
          <StudioViewer
            desktop={banner?.desktopImageUrl}
            mobile={banner?.mobileImageUrl}
            title={banner?.title}
          />
        </div>
      </div>
    </section>
  );
}
