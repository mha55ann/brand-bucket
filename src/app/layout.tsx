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
    metadataBase: new URL(process.env.NEXTAUTH_URL || "http://localhost:3000"),
    icons: { icon: "/brand-bucket-logo.svg", shortcut: "/brand-bucket-logo.svg", apple: "/brand-bucket-logo.svg" },
    openGraph: {
      title: `${storeName} — ${tagline}`,
      description: "Your Style. Your Statement. Discover handbags, shoes and fashion accessories at The Brand Bucket.",
      siteName: storeName,
      type: "website",
    },
    twitter: { card: "summary_large_image" },
    robots: { index: true, follow: true },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}<Toaster /></body></html>;
}
