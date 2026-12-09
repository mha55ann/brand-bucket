"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { StudioViewer } from "@/components/hero/studio-viewer";
type Banner = {
  title: string;
  subtitle: string;
  ctaText: string;
  ctaLink: string;
  badgeText: string | null;
  desktopImageUrl: string;
  mobileImageUrl: string | null;
};
export function HeroSection({
  banner,
  fallbackImage,
  fallbackAlt,
}: {
  banner: Banner | null;
  fallbackImage: string;
  fallbackAlt: string;
}) {
  const [photo, setPhoto] = useState(false);
  const image = banner?.desktopImageUrl || fallbackImage;
  const hasPhoto = Boolean(image && image !== "/placeholder-product.svg");
  return (
    <section className="studio-hero" aria-labelledby="studio-title">
      <div className="studio-shell">
        <div className="studio-copy">
          <p className="studio-kicker">{photo ? banner?.badgeText || "The collection" : "The handbag studio"}</p>
          <h1 id="studio-title">
            {photo ? banner?.title || fallbackAlt : (
              <>
                Catch every <em>curve.</em>
              </>
            )}
          </h1>
          <p className="studio-intro">
            {photo ? banner?.subtitle || "Explore this piece and the rest of the collection." :
              "Follow the pleats from the gathered base to the brass handles. Explore the shape, then find the bag you’ll carry next."}
          </p>
          <Link className="studio-shop" href={(photo && banner?.ctaLink) || "/shop"}>
            {(photo && banner?.ctaText) || "Explore the collection"} <ArrowUpRight size={19} />
          </Link>
        </div>
        <div className="studio-display">
          {photo && hasPhoto ? (
            <picture className="studio-photo">
              {banner?.mobileImageUrl && <source media="(max-width: 640px)" srcSet={banner.mobileImageUrl} />}
              <img src={image} alt={banner?.title || fallbackAlt} fetchPriority="high" />
            </picture>
          ) : (
            <StudioViewer />
          )}
          {hasPhoto && (
            <div className="studio-tabs" aria-label="Hero view">
              <button aria-pressed={!photo} onClick={() => setPhoto(false)}>
                3D studio
              </button>
              <button aria-pressed={photo} onClick={() => setPhoto(true)}>
                Collection photo
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
