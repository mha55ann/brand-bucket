"use client";

import { motion, useReducedMotion } from "framer-motion";

export function SilkTransitionOverlay() {
  const reduce = useReducedMotion();
  if (reduce) return null;

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[100] overflow-hidden"
      initial={{ x: "-105%" }}
      animate={{ x: "105%" }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
    >
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="silk-drape-fill" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#FEFAF5" />
            <stop offset="0.72" stopColor="#FEFAF5" />
            <stop offset="1" stopColor="#AC8887" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        <path d="M0 0 H820 C760 120 930 210 820 330 C730 455 930 560 815 690 C740 820 900 900 820 1000 H0 Z" fill="url(#silk-drape-fill)" />
        <path d="M820 0 C760 120 930 210 820 330 C730 455 930 560 815 690 C740 820 900 900 820 1000" fill="none" stroke="#AC8887" strokeOpacity="0.5" strokeWidth="5" />
      </svg>
      <div className="absolute inset-y-0 left-[78%] w-24 bg-gradient-to-r from-[#AC8887]/20 to-transparent blur-xl" />
    </motion.div>
  );
}
