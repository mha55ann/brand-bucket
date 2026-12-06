"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";

type Phase = "cover" | "reveal";

export function SilkTransitionProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const [active, setActive] = useState(false);
  const [phase, setPhase] = useState<Phase>("cover");
  const previousPath = useRef(pathname);

  useEffect(() => {
    const start = () => {
      // Keep a short transition even when the OS requests reduced motion.
      setPhase("cover");
      setActive(true);
    };
    window.addEventListener("brand-bucket:silk-cover", start);
    return () => window.removeEventListener("brand-bucket:silk-cover", start);
  }, []);

  useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      if (active) setPhase("reveal");
    }
  }, [pathname, active]);

  const duration = reduced ? 0.2 : 0.62;
  const revealDuration = reduced ? 0.2 : 0.72;

  return (
    <>
      {children}
      {active && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[99999] overflow-hidden"
          initial={{ x: "-105%" }}
          animate={{ x: phase === "cover" ? "0%" : "105%" }}
          transition={{ duration: phase === "cover" ? duration : revealDuration, ease: [0.22, 1, 0.36, 1] }}
          onAnimationComplete={() => {
            if (phase === "reveal") setActive(false);
          }}
        >
          <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            <defs>
              <linearGradient id="brand-bucket-silk-gradient" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#FEFAF5" />
                <stop offset="0.78" stopColor="#FEFAF5" />
                <stop offset="1" stopColor="#AC8887" />
              </linearGradient>
            </defs>
            <path d="M0 0 H1000 C850 110 1040 230 900 350 C790 475 1040 570 890 700 C790 830 1030 920 900 1000 H0 Z" fill="url(#brand-bucket-silk-gradient)" />
            <path d="M1000 0 C850 110 1040 230 900 350 C790 475 1040 570 890 700 C790 830 1030 920 900 1000" fill="none" stroke="#AC8887" strokeOpacity=".55" strokeWidth="5" />
          </svg>
          <div className="absolute inset-y-0 right-0 w-28 bg-gradient-to-l from-[#AC8887]/25 to-transparent blur-xl" />
        </motion.div>
      )}
    </>
  );
}
