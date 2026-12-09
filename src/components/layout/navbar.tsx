"use client";

import {useDialogFocus} from "./use-dialog-focus";
import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Menu, X, Search, ShoppingBag, Heart } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useCartStore, cartCount } from "@/lib/cart-store";
import { MarketSwitcher } from "@/components/layout/market-switcher";
import type { MarketCode } from "@/lib/market";

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/account", label: "My account" },
  { href: "/wishlist", label: "Wishlist" },
  { href: "/shop?sort=newest", label: "New Arrivals" },
];

export function Navbar({ storeName, market }: { storeName: string; market: MarketCode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const menu=useDialogFocus(mobileOpen,()=>setMobileOpen(false));
  const openDrawer = useCartStore((s) => s.openDrawer);
  const count = useCartStore((s) => cartCount(s.lines));

  return (
    <header className="sticky top-0 z-30 border-b border-[#AC8887]/20 bg-[#FEFAF5]/95 text-[#2B2323] backdrop-blur-xl">
      <div className="container-luxe flex h-[4.25rem] items-center justify-between gap-2 sm:h-[5rem]">
        <button className="p-2 text-[#2B2323] lg:hidden" aria-label="Open menu" onClick={() => setMobileOpen(true)}>
          <Menu size={22} />
        </button>
        <Link href="/" aria-label={storeName} className="group flex min-w-0 items-center gap-1.5 sm:gap-3">
          <Image src="/brand-bucket-logo.svg" alt="" width={48} height={48} priority className="h-8 w-8 shrink-0 object-contain sm:h-11 sm:w-11 transition-transform duration-500 group-hover:scale-105" />
          <span className="truncate font-display text-sm leading-tight text-[#38232b] sm:text-xl">{storeName}</span>
        </Link>
        <nav className="hidden items-center gap-8 lg:flex">
          {navLinks.map((l) => <Link key={l.href} href={l.href} className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#514B45] transition-colors duration-200 hover:text-[#AC8887]">{l.label}</Link>)}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <MarketSwitcher market={market} />
          <Link href="/shop" aria-label="Search products" className="rounded-full p-2 text-[#2B2323] transition hover:bg-[#F4EAE5] hover:text-[#8F6E6D]"><Search size={20} /></Link>
          <Link href="/wishlist" aria-label="Wishlist" className="hidden rounded-full p-2 text-[#2B2323] transition hover:bg-[#F4EAE5] hover:text-[#8F6E6D] sm:inline-flex"><Heart size={20} /></Link>
          <button aria-label="Open bag" onClick={openDrawer} className="relative rounded-full p-2 text-[#2B2323] transition hover:bg-[#F4EAE5] hover:text-[#8F6E6D]">
            <ShoppingBag size={20} />
            {count > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#E07A5F] text-[10px] text-white">{count}</span>}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {mobileOpen && <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 bg-[#2B2323]/45" onClick={() => setMobileOpen(false)} />
          <motion.nav ref={menu} aria-modal="true" role="dialog" aria-label="Shop navigation" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "tween", duration: 0.28 }} className="fixed left-0 top-0 z-50 h-full w-80 bg-[#FEFAF5] p-6 text-[#2B2323] shadow-2xl">
            <div className="mb-8 flex items-center justify-between">
              <span className="font-display text-lg uppercase tracking-[0.1em]">{storeName}</span>
              <button onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={22} /></button>
            </div>
            <nav className="flex flex-col gap-5 text-[#514B45]">
              {navLinks.map((l) => <Link key={l.href} href={l.href} onClick={() => setMobileOpen(false)} className="text-base font-medium transition hover:text-[#8F6E6D]">{l.label}</Link>)}
            </nav>
          </motion.nav>
        </>}
      </AnimatePresence>
    </header>
  );
}
