"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

type Props = {
  desktopImageUrl: string;
  mobileImageUrl?: string | null;
  alt: string;
  className?: string;
  animationTrigger?: number;
};

type Point = { x: number; y: number; px: number; py: number; z: number; pz: number; pinned: boolean };

// Explicit three-point tuples keep strict TypeScript builds safe in the triangle mapper.



function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  source: [[number, number], [number, number], [number, number]],
  target: [[number, number], [number, number], [number, number]],
) {
  const [s0, s1, s2] = source;
  const [d0, d1, d2] = target;
  const denom = s0[0] * (s1[1] - s2[1]) + s1[0] * (s2[1] - s0[1]) + s2[0] * (s0[1] - s1[1]);
  if (Math.abs(denom) < 0.001) return;

  const a = (d0[0] * (s1[1] - s2[1]) + d1[0] * (s2[1] - s0[1]) + d2[0] * (s0[1] - s1[1])) / denom;
  const c = (d0[0] * (s2[0] - s1[0]) + d1[0] * (s0[0] - s2[0]) + d2[0] * (s1[0] - s0[0])) / denom;
  const e = (d0[0] * (s1[0] * s2[1] - s2[0] * s1[1]) + d1[0] * (s2[0] * s0[1] - s0[0] * s2[1]) + d2[0] * (s0[0] * s1[1] - s1[0] * s0[1])) / denom;
  const b = (d0[1] * (s1[1] - s2[1]) + d1[1] * (s2[1] - s0[1]) + d2[1] * (s0[1] - s1[1])) / denom;
  const d = (d0[1] * (s2[0] - s1[0]) + d1[1] * (s0[0] - s2[0]) + d2[1] * (s1[0] - s0[0])) / denom;
  const f = (d0[1] * (s1[0] * s2[1] - s2[0] * s1[1]) + d1[1] * (s2[0] * s0[1] - s0[0] * s2[1]) + d2[1] * (s0[0] * s1[1] - s1[0] * s0[1])) / denom;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(d0[0], d0[1]);
  ctx.lineTo(d1[0], d1[1]);
  ctx.lineTo(d2[0], d2[1]);
  ctx.closePath();
  ctx.clip();
  ctx.setTransform(a, b, c, d, e, f);
  ctx.drawImage(image, 0, 0);
  ctx.restore();
}

export function HeroSilkCanvas({ desktopImageUrl, mobileImageUrl, alt, className = "", animationTrigger = 0 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (animationTrigger > 0) window.dispatchEvent(new Event("hero-silk-trigger"));
  }, [animationTrigger]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reduced) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const small = window.matchMedia("(max-width: 767px)").matches;
    const COLS=small?12:24, ROWS=small?8:16;
    let visible=true;
    let frame = 0;
    let disposed = false;
    let image = new window.Image();
    image.crossOrigin = "anonymous";
    const mobile = window.matchMedia("(max-width: 767px)");
    let activeUrl = mobile.matches && mobileImageUrl ? mobileImageUrl : desktopImageUrl;
    const pointer = { x: -1000, y: -1000, vx: 0, vy: 0, down: false };
    let triggeredPull = 0;
    let width = 0;
    let height = 0;
    let points: Point[] = [];
    let lastTime = 0;

    const loadImage = () => {
      const nextUrl = mobile.matches && mobileImageUrl ? mobileImageUrl : desktopImageUrl;
      if (nextUrl === activeUrl && image.complete) return;
      activeUrl = nextUrl;
      const nextImage = new window.Image();
      nextImage.crossOrigin = "anonymous";
      nextImage.onload = () => {
        if (!disposed) {
          image = nextImage;
          setReady(true);
          resize();
        }
      };
      nextImage.onerror = () => setReady(false);
      nextImage.src = nextUrl;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      points = [];
      for (let y = 0; y <= ROWS; y++) {
        for (let x = 0; x <= COLS; x++) {
          const px = (x / COLS) * width;
          const py = (y / ROWS) * height;
          points.push({ x: px, y: py, px, py, z: 0, pz: 0, pinned: y === 0 });
        }
      }
    };

    const index = (x: number, y: number) => y * (COLS + 1) + x;
    const constrain = (a: Point, b: Point, rest: number) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.sqrt(dx * dx + dy * dy) || 0.001;
      const force = ((distance - rest) / distance) * 0.5;
      if (!a.pinned) { a.x += dx * force; a.y += dy * force; }
      if (!b.pinned) { b.x -= dx * force; b.y -= dy * force; }
    };

    const render = (time: number) => {
      frame=0;
      if (disposed || !visible || document.hidden || !image.complete || !image.naturalWidth) return;
      const dt = Math.min((time - (lastTime || time)) / 16.67, 1.5);
      lastTime = time;
      const restX = width / COLS;
      const restY = height / ROWS;
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
      const sw = width / scale;
      const sh = height / scale;
      const sx = (image.naturalWidth - sw) / 2;
      const sy = (image.naturalHeight - sh) / 2;

      for (let y = 1; y <= ROWS; y++) {
        for (let x = 0; x <= COLS; x++) {
          const p = points[index(x, y)]!;
          const vx = (p.x - p.px) * 0.965;
          const vy = (p.y - p.py) * 0.965;
          p.px = p.x;
          p.py = p.y;
          const nx = p.x / width;
          const ny = p.y / height;
          const breeze = Math.sin(nx * 9 + time * 0.00065 + ny * 4) * (0.13 + ny * 0.38);
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const radius = Math.max(75, width * 0.18);
          const influence = Math.exp(-(dx * dx + dy * dy) / (radius * radius)) * (pointer.down ? 1.15 : 0.62);
          const dragX = pointer.vx * influence * 0.12;
          const dragY = pointer.vy * influence * 0.12;
          const pullX = (pointer.x - p.x) * influence * 0.012;
          const pullY = (pointer.y - p.y) * influence * 0.009;
          p.x += (vx + breeze + dragX + pullX) * dt;
          p.y += (vy + dragY + pullY) * dt;
          const zVelocity = (p.z - p.pz) * 0.88;
          p.pz = p.z;
          p.z += zVelocity + (influence * 5.2 - p.z * 0.12) * dt;
          p.x = Math.max(-width * 0.08, Math.min(width * 1.08, p.x));
          p.y = Math.max(-height * 0.04, Math.min(height * 1.08, p.y));
        }
      }

      for (let pass = 0; pass < 3; pass++) {
        for (let y = 0; y <= ROWS; y++) {
          for (let x = 0; x <= COLS; x++) {
            const p = points[index(x, y)]!;
            if (x < COLS) constrain(p, points[index(x + 1, y)]!, restX);
            if (y < ROWS) constrain(p, points[index(x, y + 1)]!, restY);
            if (x < COLS && y < ROWS) constrain(p, points[index(x + 1, y + 1)]!, Math.hypot(restX, restY));
            if (x > 0 && y < ROWS) constrain(p, points[index(x - 1, y + 1)]!, Math.hypot(restX, restY));
          }
        }
      }

      ctx.clearRect(0, 0, width, height);
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const p00 = points[index(x, y)]!;
          const p10 = points[index(x + 1, y)]!;
          const p01 = points[index(x, y + 1)]!;
          const p11 = points[index(x + 1, y + 1)]!;
          const sx0 = sx + (x / COLS) * sw;
          const sx1 = sx + ((x + 1) / COLS) * sw;
          const sy0 = sy + (y / ROWS) * sh;
          const sy1 = sy + ((y + 1) / ROWS) * sh;
          const project = (p: Point): [number, number] => [p.x, p.y - p.z * 0.45];
          drawTexturedTriangle(ctx, image, [[sx0, sy0], [sx1, sy0], [sx0, sy1]], [project(p00), project(p10), project(p01)]);
          drawTexturedTriangle(ctx, image, [[sx1, sy0], [sx1, sy1], [sx0, sy1]], [project(p10), project(p11), project(p01)]);
        }
      }

      const sheen = ctx.createLinearGradient(0, 0, width, height);
      sheen.addColorStop(0, "rgba(254,250,245,0.07)");
      sheen.addColorStop(0.45, "rgba(255,255,255,0.015)");
      sheen.addColorStop(0.72, "rgba(172,136,135,0.10)");
      sheen.addColorStop(1, "rgba(43,35,35,0.07)");
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, width, height);

      const lightX = pointer.x < 0 ? width * 0.72 : pointer.x;
      const lightY = pointer.y < 0 ? height * 0.35 : pointer.y;
      const highlight = ctx.createRadialGradient(lightX, lightY, 0, lightX, lightY, width * 0.42);
      highlight.addColorStop(0, "rgba(255,245,235,0.19)");
      highlight.addColorStop(0.45, "rgba(172,136,135,0.055)");
      highlight.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = highlight;
      ctx.fillRect(0, 0, width, height);

      pointer.vx *= 0.82;
      pointer.vy *= 0.82;
      frame = window.requestAnimationFrame(render);
    };

    const triggerSilk = () => {
      pointer.x = width * 0.5;
      pointer.y = height * 0.48;
      pointer.vx = width * 0.22;
      pointer.vy = -height * 0.12;
      pointer.down = true;
      triggeredPull = window.setTimeout(() => { pointer.down = false; }, 420);
    };
    const move = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      pointer.vx = x - pointer.x;
      pointer.vy = y - pointer.y;
      pointer.x = x;
      pointer.y = y;
    };
    const leave = () => { pointer.down = false; pointer.x = -1000; pointer.y = -1000; };
    const down = () => { pointer.down = true; };
    const up = () => { pointer.down = false; };

    const resume=()=>{
      window.cancelAnimationFrame(frame); frame=0;lastTime=0;
      if(visible && !document.hidden && image.complete && image.naturalWidth)frame=window.requestAnimationFrame(render);
    };
    const visibilityObserver=new IntersectionObserver(([entry])=>{visible=!!entry?.isIntersecting;resume()});
    visibilityObserver.observe(canvas);
    document.addEventListener("visibilitychange",resume);
    image.onload = () => { if (!disposed) { setReady(true); resize(); resume(); } };
    image.onerror = () => setReady(false);
    image.src = activeUrl;
    canvas.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("hero-silk-trigger", triggerSilk);
    canvas.addEventListener("pointerdown", down, { passive: true });
    canvas.addEventListener("pointerup", up, { passive: true });
    canvas.addEventListener("pointercancel", up, { passive: true });
    canvas.addEventListener("pointerleave", leave, { passive: true });
    mobile.addEventListener("change", loadImage);
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    if (image.complete && image.naturalWidth) { setReady(true); resize(); resume(); }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      visibilityObserver.disconnect(); document.removeEventListener("visibilitychange",resume);
      observer.disconnect();
      mobile.removeEventListener("change", loadImage);
      window.removeEventListener("hero-silk-trigger", triggerSilk);
      window.clearTimeout(triggeredPull);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("pointerleave", leave);
      image.onload = null;
      image.onerror = null;
    };
  }, [desktopImageUrl, mobileImageUrl, reduced]);

  return (
    <div className={`relative h-full w-full overflow-hidden bg-[#AC8887]/10 ${className}`}>
      <Image src={desktopImageUrl} alt={alt} fill priority sizes="(max-width: 767px) 100vw, 58vw" className={`object-cover transition-transform duration-700 ${ready && !reduced ? "opacity-0" : "opacity-100"}`} />
      {mobileImageUrl && <Image src={mobileImageUrl} alt={alt} fill priority sizes="100vw" className={`object-cover md:hidden ${ready && !reduced ? "opacity-0" : "opacity-100"}`} />}
      {!reduced && <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full touch-pan-y" style={{ opacity: ready ? 1 : 0 }} />}
      <div key={animationTrigger} className={`pointer-events-none absolute inset-0 bg-gradient-to-b from-white/10 via-transparent to-[#2B2323]/10 ${animationTrigger > 0 ? "silk-click-ripple" : ""}`} />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-[#AC8887]/20 to-transparent" />
    </div>
  );
}
