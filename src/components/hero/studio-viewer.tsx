"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { mountBag } from "./bag-scene";

export function StudioViewer() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof mountBag> | null>(null);
  const pointer = useRef<number | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = canvas.current!;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let active = true,
      visible = false,
      pending = false;
    async function start() {
      if (!active || !visible || motion.matches || pending || scene.current) return;
      pending = true;
      try {
        const { mountBag } = await import("./bag-scene");
        if (active && visible && !motion.matches) {
          scene.current = mountBag(el);
          setReady(true);
        }
      } catch {
        if (active) setReady(false);
      } finally {
        pending = false;
      }
    }
    function release() {
      scene.current?.dispose();
      scene.current = null;
      setReady(false);
    }
    function preference() {
      if (motion.matches) release();
      else void start();
    }
    function lost(e: Event) {
      e.preventDefault();
      release();
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) void start();
    });
    observer.observe(el);
    motion.addEventListener("change", preference);
    el.addEventListener("webglcontextlost", lost);
    el.addEventListener("webglcontextrestored", start);
    return () => {
      active = false;
      observer.disconnect();
      motion.removeEventListener("change", preference);
      el.removeEventListener("webglcontextlost", lost);
      el.removeEventListener("webglcontextrestored", start);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);
  return (
    <div className="studio-stage">
      <img
        className="studio-poster"
        src="/studio-bag.webp"
        alt="Oxblood pleated handbag with sculpted brass handles"
        style={{ visibility: ready ? "hidden" : "visible" }}
      />
      <canvas
        ref={canvas}
        role="img"
        aria-hidden={!ready}
        aria-label="Interactive 3D study of a pleated bag with brass handles"
        className="studio-canvas"
        style={{ opacity: ready ? 1 : 0 }}
        onPointerDown={(e) => {
          if (!ready) return;
          pointer.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (pointer.current !== null) {
            scene.current?.rotate((e.clientX - pointer.current) * 0.012);
            pointer.current = e.clientX;
          }
        }}
        onPointerUp={() => {
          pointer.current = null;
        }}
        onLostPointerCapture={() => {
          pointer.current = null;
        }}
      />
      {ready && (
        <div className="studio-controls">
          <button aria-label="Rotate bag left" onClick={() => scene.current?.rotate(-Math.PI / 8)}>
            <ChevronLeft size={18} />
          </button>
          <span>Rotate</span>
          <button aria-label="Rotate bag right" onClick={() => scene.current?.rotate(Math.PI / 8)}>
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
