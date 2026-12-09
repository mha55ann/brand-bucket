"use client";
import { useEffect, useRef, useState } from "react";
import { heroMediaKind } from "@/lib/hero-media";
import type { mountBag } from "./bag-scene";

export function StudioViewer({
  desktop,
  mobile,
  title,
}: {
  desktop?: string;
  mobile?: string | null;
  title?: string;
}) {
  const [small, setSmall] = useState<boolean | null>(null);
  useEffect(() => {
    const media = matchMedia("(max-width: 640px)");
    function sync() {
      setSmall(media.matches);
    }
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const url = small && mobile ? mobile : desktop;
  if (mobile && small === null) return null;
  return <StudioAsset key={url} url={url} title={title} />;
}

function StudioAsset({ url, title }: { url?: string; title?: string }) {
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const source = failed ? undefined : url;
  const kind = source ? heroMediaKind(source) : "model";
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const picture = useRef<HTMLImageElement>(null);
  const scene = useRef<ReturnType<typeof mountBag> | null>(null);
  const pointer = useRef<number | null>(null);
  const angle = useRef(0);
  const label = source ? title || "Product studio" : "Pleated handbag with brass handles";

  function move(delta: number) {
    if (scene.current) scene.current.rotate(delta);
    if (picture.current) {
      angle.current += delta;
      picture.current.style.transform = `perspective(850px) rotateY(${Math.sin(angle.current) * 10}deg) scale(1.04)`;
    }
    const clip = video.current;
    if (clip && Number.isFinite(clip.duration) && clip.duration > 0) {
      const end = Math.max(0, clip.duration - 0.04);
      angle.current += delta;
      const progress = (((angle.current / (2 * Math.PI)) % 1) + 1) % 1;
      clip.currentTime = end * progress;
    }
  }
  useEffect(() => {
    if (kind !== "model" || !canvas.current) return;
    const el = canvas.current;
    const controller = new AbortController();
    let pending = false;
    async function load() {
      if (pending || scene.current) return;
      pending = true;
      try {
        const { mountBag, readStudioModel } = await import("./bag-scene");
        const model = source ? await readStudioModel(source, controller.signal) : undefined;
        if (!controller.signal.aborted) {
          scene.current = mountBag(el, model);
          setReady(true);
        }
      } catch {
        if (!controller.signal.aborted && source) setFailed(true);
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
      if (entry?.isIntersecting) void load();
    });
    observer.observe(el);
    el.addEventListener("webglcontextlost", lost);
    el.addEventListener("webglcontextrestored", load);
    return () => {
      controller.abort();
      observer.disconnect();
      el.removeEventListener("webglcontextlost", lost);
      el.removeEventListener("webglcontextrestored", load);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [kind, source]);
  useEffect(() => {
    let previous = window.scrollY,
      frame = 0;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    function scroll() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY,
          delta = y - previous;
        previous = y;
        const box = stage.current?.getBoundingClientRect();
        if (!motion.matches && box && box.bottom > 0 && box.top < innerHeight)
          move(Math.max(-100, Math.min(100, delta)) * 0.003);
      });
    }
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", scroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div
      ref={stage}
      className="studio-stage"
      role="group"
      tabIndex={0}
      aria-label={label + ". Drag or use the left and right arrow keys to explore."}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          move(e.key === "ArrowLeft" ? -0.3 : 0.3);
        }
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        pointer.current = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (e.isPrimary && pointer.current !== null) {
          move((e.clientX - pointer.current) * 0.012);
          pointer.current = e.clientX;
        }
      }}
      onLostPointerCapture={() => {
        pointer.current = null;
      }}
      onPointerUp={() => {
        pointer.current = null;
      }}
    >
      {kind === "video" ? (
        <video
          ref={video}
          src={source}
          muted
          playsInline
          preload="auto"
          aria-label={label}
          className="studio-asset"
          onError={() => setFailed(true)}
        />
      ) : kind === "image" ? (
        <img
          ref={picture}
          src={source}
          alt={label}
          draggable={false}
          className="studio-asset"
          onError={() => setFailed(true)}
        />
      ) : (
        <>
          {!ready && (
            <img
              className="studio-poster"
              src="/studio-bag.webp"
              alt="Pleated handbag with brass handles"
              draggable={false}
            />
          )}
          <canvas
            ref={canvas}
            className="studio-canvas"
            role="img"
            aria-label={label}
            style={{ opacity: ready ? 1 : 0 }}
          />
        </>
      )}
    </div>
  );
}
