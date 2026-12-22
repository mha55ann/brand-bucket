import {siteUrl} from "@/lib/site-url";
import type { Metadata } from "next";
import "./globals.css";
import { getSettings } from "@/lib/settings";
import { Toaster } from "@/components/ui/toaster";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings().catch(() => null);
  const storeName = settings?.storeName ?? "The Brand Bucket";
  const tagline = settings?.tagline ?? "Your Style. Your Statement.";
  return {
    title: { default: `${storeName} — ${tagline}`, template: `%s | ${storeName}` },
    description: "The Brand Bucket brings together handbags, shoes and fashion accessories in a refined boutique shopping experience.",
    metadataBase: new URL(siteUrl()),
    icons: {
      icon: { url: "/brand-bucket-48.png", sizes: "48x48", type: "image/png" },
      shortcut: "/brand-bucket-48.png",
      apple: "/brand-bucket-180.png",
    },
    openGraph: {
      title: `${storeName} — ${tagline}`,
      description: "Your Style. Your Statement. Discover handbags, shoes and fashion accessories at The Brand Bucket.",
      siteName: storeName,
      images: [{ url: "/brand-bucket-600.png", width: 600, height: 600, alt: storeName }],
      type: "website",
    },
    twitter: { card: "summary", images: ["/brand-bucket-600.png"] },
    robots: { index: true, follow: true },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}<Toaster /></body></html>;
}
