"use client";
import { usePathname } from "next/navigation";
import { AnimatePresence,motion,useReducedMotion } from "framer-motion";
export default function StorefrontTemplate({children}:{children:React.ReactNode}) {
 const pathname=usePathname();const reduce=useReducedMotion();
 return <AnimatePresence mode="wait" initial={false}><motion.div key={pathname} initial={reduce?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={reduce?undefined:{opacity:0,y:-5}} transition={{duration:reduce?0:.45,ease:[.22,1,.36,1]}}>{children}</motion.div></AnimatePresence>;
}
