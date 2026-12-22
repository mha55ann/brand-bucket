"use client";

import { useEffect, useRef } from "react";

export function ScrollSparkles() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rail = ref.current;
    if (!rail) return;
    const motion = window.matchMedia(
      "(prefers-reduced-motion: no-preference) and (pointer: fine) and (forced-colors: none)",
    );
    let last = -100;
    let index = 0;
    function scroll() {
      const now = performance.now();
      if (!rail || !motion.matches || now - last < 50) return;
      const height = document.documentElement.clientHeight;
      const full = document.documentElement.scrollHeight;
      if (full <= height) return;
      const thumb = Math.max(32, (height * height) / full);
      const y =
        thumb / 2 + ((height - thumb) * window.scrollY) / (full - height);
      const star = rail.children[index++ % rail.children.length] as HTMLElement;
      star.style.top = y + "px";
      star.animate(
        [
          { opacity: 0, transform: "translate(0,-50%) scale(.4)" },
          { opacity: 1, offset: 0.2 },
          {
            opacity: 0,
            transform:
              "translate(" +
              (-16 - Math.random() * 32) +
              "px," +
              (Math.random() * 48 - 24) +
              "px) rotate(90deg) scale(.5)",
          },
        ],
        { duration: 420, easing: "ease-out" },
      );
      last = now;
    }
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, []);
  return (
    <div ref={ref} aria-hidden="true" className="scroll-sparkles">
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i}>✦</span>
      ))}
    </div>
  );
}
