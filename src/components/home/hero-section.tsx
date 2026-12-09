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
  const [photo, setPhoto] = useState(Boolean(banner?.desktopImageUrl));
  const image = banner?.desktopImageUrl || fallbackImage;
  const hasPhoto = Boolean(image && image !== "/placeholder-product.svg");
  return (
    <section className="studio-hero" aria-labelledby="studio-title">
      <div className="studio-shell">
        <div className="studio-copy">
          <p className="studio-kicker">{banner?.badgeText || "The accessories edit"}</p>
          <h1 id="studio-title">
            {banner?.title || (
              <>
                A study in <em>form.</em>
              </>
            )}
          </h1>
          <p className="studio-intro">
            {banner?.subtitle ||
              "Explore handbags, footwear and accessories through shape, texture and the details that bring a look together."}
          </p>
          <Link className="studio-shop" href={banner?.ctaLink || "/shop"}>
            {banner?.ctaText || "Shop the collection"} <ArrowUpRight size={19} />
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
