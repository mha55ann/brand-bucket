import Link from "next/link";

export function BoutiqueHero() {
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
