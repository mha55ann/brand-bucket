"use client";

import {useDialogFocus} from "./use-dialog-focus";
import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Menu, X, Search, ShoppingBag, Heart, UserRound, Sparkles, Truck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useCartStore, cartCount } from "@/lib/cart-store";
import { MarketSwitcher } from "@/components/layout/market-switcher";
import type { MarketCode } from "@/lib/market";

const navLinks = [
  { href: "/shop?sort=newest", label: "New arrivals" },
  { href: "/shop", label: "Shop all" },
  { href: "/#collections", label: "Collections" },
  { href: "/account", label: "My account" },
];

export function Navbar({ storeName, market }: { storeName: string; market: MarketCode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const menu=useDialogFocus(mobileOpen,()=>setMobileOpen(false));
  const openDrawer = useCartStore((s) => s.openDrawer);
  const count = useCartStore((s) => cartCount(s.lines));

  return (
    <>
    <div className="boutique-bar">
      <span><Truck size={15}/> Delivery available</span>
      <Link href="/shop?sort=newest"><Sparkles size={14}/> Discover new arrivals</Link>
      <Link href="/wishlist"><Heart size={14}/> Save your favourites</Link>
    </div>
    <header className="boutique-nav sticky top-0 z-30 text-cocoa">
      <div className="container-luxe flex h-[4.25rem] items-center justify-between gap-2 sm:h-[5rem]">
        <button className="p-2 text-cocoa lg:hidden" aria-label="Open menu" onClick={() => setMobileOpen(true)}>
          <Menu size={22} />
        </button>
        <Link href="/" aria-label={storeName} className="group flex min-w-0 items-center gap-1.5 sm:gap-3">
          <Image src="/brand-bucket-logo.svg" alt="" width={48} height={48} priority className="h-8 w-8 shrink-0 rounded-full object-contain sm:h-11 sm:w-11 transition-transform duration-500 group-hover:scale-105" />
          <span className="boutique-wordmark">{storeName}</span>
        </Link>
        <nav className="hidden items-center gap-5 xl:gap-8 lg:flex">
          {navLinks.map((l) => <Link key={l.href} href={l.href} className="text-xs font-medium uppercase tracking-wider text-espresso transition-colors duration-200 hover:text-[#94465B]">{l.label}</Link>)}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <div className="hidden lg:block"><MarketSwitcher market={market} /></div>
          <Link href="/shop" aria-label="Search products" className="rounded-full p-2 text-cocoa transition hover:bg-sand hover:text-[#94465B]"><Search size={20} /></Link>
          <Link href="/account" aria-label="Account" className="hidden p-2 sm:block lg:hidden"><UserRound size={20}/></Link>
          <Link href="/wishlist" aria-label="Wishlist" className="hidden rounded-full p-2 text-cocoa transition hover:bg-sand hover:text-[#94465B] sm:inline-flex"><Heart size={20} /></Link>
          <button aria-label="Open bag" onClick={openDrawer} className="relative rounded-full p-2 text-cocoa transition hover:bg-sand hover:text-[#94465B]">
            <ShoppingBag size={20} />
            {count > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-sand text-[10px] text-cocoa">{count}</span>}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {mobileOpen && <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 bg-cocoa/45" onClick={() => setMobileOpen(false)} />
          <motion.nav ref={menu} aria-modal="true" role="dialog" aria-label="Shop navigation" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "tween", duration: 0.28 }} className="fixed left-0 top-0 z-50 h-full w-80 bg-sand p-6 text-cocoa shadow-2xl">
            <div className="mb-8 flex items-center justify-between">
              <span className="font-display text-lg uppercase tracking-[0.1em]">{storeName}</span>
              <button onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={22} /></button>
            </div>
            <nav className="flex flex-col gap-5 text-espresso">
              {navLinks.map((l) => <Link key={l.href} href={l.href} onClick={() => setMobileOpen(false)} className="text-base font-medium transition hover:text-[#94465B]">{l.label}</Link>)}
              <Link href="/wishlist" onClick={() => setMobileOpen(false)}>Wishlist</Link>
              <MarketSwitcher market={market} />
            </nav>
          </motion.nav>
        </>}
      </AnimatePresence>
    </header></>
  );
}
