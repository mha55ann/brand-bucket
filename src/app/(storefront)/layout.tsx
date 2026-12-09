import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import { getSettings } from "@/lib/settings";
import {BagSync} from "@/components/cart/bag-sync";
import {MARKETS} from "@/lib/market-types";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { CartProvider } from "@/components/cart/cart-provider";
import { getCurrentMarket } from "@/lib/market";

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const [settings, market] = await Promise.all([getSettings().catch(() => null), getCurrentMarket()]);
  return (
    <CartProvider>
      <div className="studio-storefront">
      <BagSync currency={MARKETS[market].currency}/>
      <Navbar storeName={settings?.storeName ?? "Brand Bucket"} market={market} />
      <main className="min-h-[60vh]">{children}</main>
      <Footer settings={settings} />
      </div>
    </CartProvider>
  );
}
