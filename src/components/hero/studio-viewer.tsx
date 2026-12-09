"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { mountBag } from "./bag-scene";

export function StudioViewer() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof mountBag> | null>(null);
  const pointer = useRef<number | null>(null);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = canvas.current!;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let mounted = true;
    let pending = false;
    let inView = false;
    function visibility() {
      setVisible(inView && !document.hidden);
    }
    function preference() {
      setPlaying(!motion.matches);
    }
    async function start() {
      if (!mounted || pending || scene.current) return;
      pending = true;
      try {
        const { mountBag } = await import("./bag-scene");
        if (mounted) {
          scene.current = mountBag(el);
          setReady(true);
        }
      } catch {
        if (mounted) setReady(false);
      } finally {
        pending = false;
      }
    }
    function lost(event: Event) {
      event.preventDefault();
      scene.current?.dispose();
      scene.current = null;
      setReady(false);
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = Boolean(entry?.isIntersecting);
      visibility();
      if (inView) void start();
    });
    preference();
    observer.observe(el);
    document.addEventListener("visibilitychange", visibility);
    motion.addEventListener("change", preference);
    el.addEventListener("webglcontextlost", lost);
    el.addEventListener("webglcontextrestored", start);
    return () => {
      mounted = false;
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      motion.removeEventListener("change", preference);
      el.removeEventListener("webglcontextlost", lost);
      el.removeEventListener("webglcontextrestored", start);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    if (!visible || !ready || !playing) return;
    let previous = performance.now();
    let frame: number;
    function tick(now: number) {
      const elapsed = now - previous;
      if (elapsed >= 1000 / 30) {
        scene.current?.rotate(Math.min(elapsed, 100) * 0.00036);
        previous = now;
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [visible, ready, playing]);

  function step(angle: number) {
    setPlaying(false);
    scene.current?.rotate(angle);
  }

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
          setPlaying(false);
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
          <button aria-label="Rotate bag left" onClick={() => step(-Math.PI / 8)}>
            <ChevronLeft size={18} />
          </button>
          <button className="studio-playback" aria-label={playing ? "Pause rotation" : "Play rotation"} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause size={15} /> : <Play size={15} />}
            {playing ? "Pause" : "Play"}
          </button>
          <button aria-label="Rotate bag right" onClick={() => step(Math.PI / 8)}>
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
