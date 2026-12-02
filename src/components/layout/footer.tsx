import Link from "next/link";
import Image from "next/image";
import { Instagram, Facebook, MessageCircle } from "lucide-react";

type SettingsLike = {
  storeName: string;
  tagline: string;
  whatsappNumber: string;
  storeEmail?: string | null;
  storeAddress?: string | null;
  instagramUrl?: string | null;
  facebookUrl?: string | null;
} | null;

export function Footer({ settings }: { settings: SettingsLike }) {
  const storeName = settings?.storeName ?? "The Brand Bucket";
  const waLink = settings?.whatsappNumber ? `https://wa.me/${settings.whatsappNumber}` : null;

  return (
    <footer className="border-t border-[#191919]/10 bg-[#EDE5DA] text-[#191919]">
      <div className="container-luxe grid grid-cols-1 gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Image src="/brand-bucket-logo.svg" alt="The Brand Bucket" width={112} height={112} className="mb-3 h-24 w-24 object-contain" />
          <p className="font-display text-lg uppercase tracking-[0.12em]">{storeName}</p>
          <p className="mt-2 max-w-xs text-sm text-[#77716B]">{settings?.tagline ?? "Your Style. Your Statement."}</p>
          <div className="mt-5 flex gap-3">
            {settings?.instagramUrl && <a href={settings.instagramUrl} target="_blank" rel="noreferrer" aria-label="Instagram" className="rounded-full border border-[#191919]/20 p-2 transition hover:border-[#B69A70] hover:text-[#9B805C]"><Instagram size={16} /></a>}
            {settings?.facebookUrl && <a href={settings.facebookUrl} target="_blank" rel="noreferrer" aria-label="Facebook" className="rounded-full border border-[#191919]/20 p-2 transition hover:border-[#B69A70] hover:text-[#9B805C]"><Facebook size={16} /></a>}
            {waLink && <a href={waLink} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="rounded-full border border-[#191919]/20 p-2 transition hover:border-[#B69A70] hover:text-[#9B805C]"><MessageCircle size={16} /></a>}
          </div>
        </div>
        <div>
          <h4 className="eyebrow mb-4">Explore</h4>
          <ul className="flex flex-col gap-2.5 text-sm text-[#77716B]">
            <li><Link href="/" className="hover:text-[#9B805C]">Home</Link></li>
            <li><Link href="/shop" className="hover:text-[#9B805C]">Shop All</Link></li>
            <li><Link href="/shop?category=handbags" className="hover:text-[#9B805C]">Handbags</Link></li>
            <li><Link href="/shop?category=shoes" className="hover:text-[#9B805C]">Shoes</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="eyebrow mb-4">Customer Care</h4>
          <ul className="flex flex-col gap-2.5 text-sm text-[#77716B]">
            <li><Link href="/shipping" className="hover:text-[#9B805C]">Shipping Information</Link></li>
            <li><Link href="/returns" className="hover:text-[#9B805C]">Returns Policy</Link></li>
            <li><Link href="/privacy" className="hover:text-[#9B805C]">Privacy Policy</Link></li>
            <li><Link href="/terms" className="hover:text-[#9B805C]">Terms & Conditions</Link></li>
            <li><Link href="/faq" className="hover:text-[#9B805C]">FAQ</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="eyebrow mb-4">Contact</h4>
          <ul className="flex flex-col gap-2.5 text-sm text-[#77716B]">
            {settings?.storeEmail && <li>{settings.storeEmail}</li>}
            {settings?.storeAddress && <li>{settings.storeAddress}</li>}
            {waLink && <li><a href={waLink} target="_blank" rel="noreferrer" className="hover:text-[#9B805C]">Chat with us on WhatsApp</a></li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-[#191919]/10 py-5 text-center text-xs text-[#77716B]">© {new Date().getFullYear()} {storeName}. All rights reserved.</div>
    </footer>
  );
}
