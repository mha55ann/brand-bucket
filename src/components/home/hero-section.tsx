"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { HeroSilkCanvas } from "@/components/hero/HeroSilkCanvas";
import { motion,useReducedMotion } from "framer-motion";
type Banner={title:string;subtitle:string;ctaText:string;ctaLink:string;badgeText:string|null;desktopImageUrl:string;mobileImageUrl:string|null};
export function HeroSection({banner,fallbackImage,fallbackAlt,storeName="The Brand Bucket"}:{banner:Banner|null;fallbackImage:string;fallbackAlt:string;storeName?:string}) {
 const reduce=useReducedMotion();const router=useRouter();const navigationTimer=useRef<ReturnType<typeof setTimeout>|null>(null);const [silkTrigger,setSilkTrigger]=useState(0);useEffect(()=>()=>{if(navigationTimer.current)clearTimeout(navigationTimer.current);},[]);const title=banner?.title??"The art of everyday elegance.";const subtitle=banner?.subtitle??"Discover considered handbags and footwear, selected to bring a polished finish to every look.";
 const image=banner?.desktopImageUrl||fallbackImage;const mobile=banner?.mobileImageUrl||image;
 return <section className="overflow-hidden bg-[#FEFAF5]"><div className="container-luxe grid min-h-[620px] items-center gap-10 py-12 sm:py-16 lg:min-h-[690px] lg:grid-cols-[.88fr_1.12fr] lg:gap-14 lg:py-20">
  <div className="relative z-10 max-w-xl py-5">
   <motion.p initial={reduce?false:{opacity:1,y:12}} animate={{opacity:1,y:0}} transition={{duration:reduce?0:.55,ease:[.22,1,.36,1]}} className="mb-6 inline-flex rounded-full bg-[#AC8887]/15 px-4 py-2 text-[10px] font-semibold uppercase tracking-[.22em] text-[#805f5e]">{banner?.badgeText??"The new season edit"}</motion.p>
   <motion.h1 initial={reduce?false:{opacity:1,y:18}} animate={{opacity:1,y:0}} transition={{duration:reduce?0:.65,delay:.06,ease:[.22,1,.36,1]}} className="max-w-[12ch] font-display text-5xl leading-[.98] tracking-[-.045em] text-[#2B2323] sm:text-6xl lg:text-[5.2rem]">{title}</motion.h1>
   <motion.p initial={reduce?false:{opacity:1,y:16}} animate={{opacity:1,y:0}} transition={{duration:reduce?0:.6,delay:.13,ease:[.22,1,.36,1]}} className="mt-6 max-w-md text-sm leading-7 text-[#2B2323]/70 sm:text-base">{subtitle}</motion.p>
   <motion.div initial={reduce?false:{opacity:1,y:14}} animate={{opacity:1,y:0}} transition={{duration:reduce?0:.6,delay:.2,ease:[.22,1,.36,1]}} className="mt-8 flex flex-wrap items-center gap-4"><button type="button" onClick={() => { setSilkTrigger((value) => value + 1); window.dispatchEvent(new Event("brand-bucket:silk-cover")); if (navigationTimer.current) clearTimeout(navigationTimer.current); navigationTimer.current = setTimeout(() => router.push(banner?.ctaLink ?? "/shop"), 720); }} className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#E07A5F] px-7 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(224,122,95,.2)] transition duration-300 hover:-translate-y-1 hover:bg-[#cf6b52]"> {banner?.ctaText??"Explore the collection"} </button><span className="text-[10px] uppercase tracking-[.18em] text-[#AC8887]">Handbags · Footwear · Accessories</span></motion.div>
   <p className="mt-12 text-[10px] uppercase tracking-[.24em] text-[#2B2323]/45">{storeName}</p>
  </div>
  <motion.div initial={reduce?false:{opacity:1,scale:1.02,y:8}} animate={{opacity:1,scale:1,y:0}} transition={{duration:reduce?0:.9,delay:.08,ease:[.22,1,.36,1]}} className="relative mx-auto w-full max-w-[760px]">
   <div className="absolute -inset-4 rounded-[48%_48%_4px_4px] bg-[#AC8887]/10 blur-2xl"/>
   <div className="relative aspect-[4/4.3] overflow-hidden rounded-[48%_48%_3px_3px] bg-[#eee4da] sm:aspect-[5/4] lg:aspect-[1/1.02]">
    <HeroSilkCanvas desktopImageUrl={image} mobileImageUrl={banner?.mobileImageUrl??null} alt={fallbackAlt} animationTrigger={silkTrigger}/>
    <div className="absolute bottom-5 left-5 rounded-full border border-white/60 bg-[#FEFAF5]/85 px-4 py-2 text-[9px] uppercase tracking-[.2em] text-[#2B2323] backdrop-blur-sm">{banner?.badgeText??"A considered collection"}</div>
   </div>
   <div className="absolute -bottom-5 -right-2 -z-0 h-24 w-24 rounded-full border border-[#AC8887]/35 sm:-right-5 sm:h-32 sm:w-32"/>
  </motion.div>
 </div></section>;
}
