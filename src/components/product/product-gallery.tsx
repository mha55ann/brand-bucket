"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";

interface GalleryImage {
  id: string;
  url: string;
  altText: string;
}

export function ProductGallery({ images, productName }: { images: GalleryImage[]; productName: string }) {
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const list = images.length
    ? images
    : [{ id: "placeholder", url: "/placeholder-product.svg", altText: productName }];
  const index = active < list.length ? active : 0;
  const photo = list[index]!;
  const multiple = list.length > 1;
  function select(i: number) {
    const next = (i + list.length) % list.length;
    setActive(next);
    const rail = strip.current;
    const button = rail?.children[next] as HTMLElement | undefined;
    if (rail && button) rail.scrollLeft = button.offsetLeft - (rail.clientWidth - button.offsetWidth) / 2;
  }
  const gestures = {
    onTouchStart(e: React.TouchEvent) {
      const point = e.touches[0];
      touch.current = point && e.touches.length === 1 ? { x: point.clientX, y: point.clientY } : null;
    },
    onTouchEnd(e: React.TouchEvent) {
      const start = touch.current,
        point = e.changedTouches[0];
      touch.current = null;
      if (!start || !point || !multiple) return;
      const dx = point.clientX - start.x;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(point.clientY - start.y))
        select(index + (dx < 0 ? 1 : -1));
    },
    onKeyDown(e: React.KeyboardEvent) {
      if (multiple && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        select(index + (e.key === "ArrowLeft" ? -1 : 1));
      }
    },
  };
  const control =
    "absolute grid size-10 place-items-center rounded-full bg-white/95 text-cocoa shadow-sm ring-1 ring-black/5 transition hover:bg-white hover:text-lagoon focus-visible:outline-2";
  function navigation() {
    return (
      multiple && (
        <>
          <button
            type="button"
            className={control + " left-3 top-1/2 -translate-y-1/2"}
            aria-label="Previous photo"
            onClick={() => select(index - 1)}
          >
            <ChevronLeft size={19} />
          </button>
          <button
            type="button"
            className={control + " right-3 top-1/2 -translate-y-1/2"}
            aria-label="Next photo"
            onClick={() => select(index + 1)}
          >
            <ChevronRight size={19} />
          </button>
          <span
            aria-live="polite"
            className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3 py-1 text-xs tabular-nums text-cocoa shadow-sm"
          >
            {index + 1} / {list.length}
          </span>
        </>
      )
    );
  }
  return (
    <section aria-label="Product photos" className="mx-auto w-full min-w-0 max-w-[560px] self-start">
      <div
        {...gestures}
        className="relative isolate aspect-square max-h-[min(70svh,560px)] w-full overflow-hidden rounded-2xl bg-[#f4efed] ring-1 ring-inset ring-black/5"
      >
        <Image
          src={photo.url}
          alt=""
          aria-hidden="true"
          fill
          sizes="240px"
          className="pointer-events-none scale-110 object-cover opacity-20 blur-2xl"
        />
        <button
          type="button"
          aria-label="Enlarge product photo"
          onClick={() => dialog.current?.showModal()}
          className="absolute inset-0 cursor-zoom-in focus-visible:outline-offset-[-4px]"
        >
          <Image
            src={photo.url}
            alt={photo.altText || productName}
            fill
            priority
            sizes="(max-width: 640px) 94vw, 560px"
            className="object-contain"
          />
          <span className={control + " right-3 top-3"}>
            <Expand size={17} />
          </span>
        </button>
        {navigation()}
      </div>
      {multiple && (
        <div
          ref={strip}
          className="relative mt-2 flex gap-2 overflow-x-auto p-1 sm:gap-3"
          aria-label="Choose a photo"
        >
          {list.map((image, i) => (
            <button
              type="button"
              key={image.id}
              aria-label={"View image " + (i + 1)}
              aria-pressed={index === i}
              onClick={() => select(i)}
              className={
                "relative aspect-square w-[19%] max-w-[76px] shrink-0 overflow-hidden rounded-lg bg-white ring-offset-2 transition " +
                (index === i ? "ring-2 ring-[#914155]" : "ring-1 ring-black/10 hover:ring-[#914155]")
              }
            >
              <Image src={image.url} alt="" fill sizes="76px" className="object-contain" />
            </button>
          ))}
        </div>
      )}
      <dialog
        ref={dialog}
        aria-label="Enlarged product photo"
        className="fixed inset-0 m-auto h-[92svh] w-[96vw] max-w-none overflow-hidden rounded-xl bg-[#f7f4f2] backdrop:bg-black/75"
      >
        <div {...gestures} className="relative h-full w-full">
          <Image
            src={photo.url}
            alt={photo.altText || productName}
            fill
            sizes="96vw"
            className="object-contain"
          />
          {navigation()}
          <button
            type="button"
            className={control + " right-3 top-3"}
            onClick={() => dialog.current?.close()}
            aria-label="Close photo"
          >
            <X size={19} />
          </button>
        </div>
      </dialog>
    </section>
  );
}
