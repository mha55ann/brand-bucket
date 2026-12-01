import { getSettings } from "@/lib/settings";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { CartProvider } from "@/components/cart/cart-provider";
import { getCurrentMarket } from "@/lib/market";

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const [settings, market] = await Promise.all([getSettings().catch(() => null), getCurrentMarket()]);
  return (
    <CartProvider>
      <Navbar storeName={settings?.storeName ?? "Brand Bucket"} market={market} />
      <main className="min-h-[60vh]">{children}</main>
      <Footer settings={settings} />
    </CartProvider>
  );
}
