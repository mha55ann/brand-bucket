"use client";
import { useState, useEffect } from "react";
import { FileText } from "lucide-react";
import { sheetFields } from "@/lib/sheet-fields";
import type { InitialProduct } from "./product-form";

export function ProductSheet({
  categories,
  disabled,
  setBusy,
  apply,
}: {
  categories: { id: string; name: string }[];
  disabled: boolean;
  setBusy: (busy: boolean) => void;
  apply: (fields: Partial<InitialProduct>) => boolean;
}) {
  const [pasting, setPasting] = useState(false);
  const [details, setDetails] = useState("");
  const [file, setFile] = useState<File>();
  const [text, setText] = useState("");
  const [message, status] = useState("");
  useEffect(() => {
    if (disabled) return;
    function paste(e: ClipboardEvent) {
      if (
        e.clipboardData?.getData("text/plain") &&
        e.target instanceof HTMLTextAreaElement
      )
        return;
      const image = Array.from(e.clipboardData?.files || []).find((f) =>
        f.type.startsWith("image/"),
      );
      if (image) {
        e.preventDefault();
        choose(image);
      }
    }
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, [disabled]);
  function choose(source: File) {
    setPasting(false);
    setText("");
    setFile(undefined);
    if (
      !/\.(png|webp|jpe?g|pdf|bmp|avif)$/i.test(source.name) ||
      source.size > 15 * 1024 * 1024
    ) {
      status("Choose a supported image or PDF under 15 MB.");
      return;
    }
    setFile(source);
    status(source.name + " selected. Click Render to fill the form.");
  }
  function fill(raw: string) {
    const fields = sheetFields(raw, categories);
    const count = Object.keys(fields).length;
    if (!count) {
      status("No fields recognized. Check the labels or try a clearer file.");
      return;
    }
    if (!apply(fields)) {
      status("Draft unchanged.");
      return;
    }
    status(
      "Updated " +
        count +
        " fields. Check category, prices, variants and stock. Add product photos below before saving.",
    );
  }
  async function render() {
    if (disabled) return;
    if (pasting) {
      if (details.trim()) fill(details);
      return;
    }
    if (!file) return;
    setBusy(true);
    status("Opening product sheet…");
    try {
      const { readSheet } = await import("@/lib/read-sheet");
      const raw = await readSheet(file, status);
      setText(raw);
      fill(raw);
    } catch (err) {
      status(
        err instanceof Error && err.message.startsWith("Choose a PDF")
          ? err.message
          : "Could not read this sheet. Try a clear screenshot or an unlocked PDF.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="rounded-xl border border-burgundy/20 bg-ivory p-5 lg:col-span-3">
      <h2 className="flex items-center gap-2 font-medium">
        <FileText size={18} />
        Fill product details
      </h2>
      <p className="my-2 text-sm">
        Choose a file, paste a screenshot, or use Paste Text for English product
        details. Review the form and add photos separately.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <label className="cursor-pointer rounded border px-4 py-2 text-sm focus-within:ring">
          Choose image or PDF
          <input
            type="file"
            disabled={disabled}
            className="sr-only"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.bmp,.avif"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) choose(f);
              e.target.value = "";
            }}
          />
        </label>
        <button
          type="button"
          aria-expanded={pasting}
          aria-controls="supplier-text"
          disabled={disabled}
          className="rounded border border-[#914155] px-4 py-2 text-sm text-[#86344b] aria-expanded:bg-[#fbe7e5]"
          onClick={() => {
            setPasting(!pasting);
            status(pasting && file ? file.name + " selected." : "");
          }}
        >
          Paste Text
        </button>
        <button
          type="button"
          className="rounded bg-[#914155] px-5 py-2 text-sm text-white disabled:opacity-50"
          disabled={disabled || (pasting ? !details.trim() : !file)}
          onClick={render}
        >
          Render
        </button>
        {!pasting && (
          <span className="text-xs">15 MB max · Up to 5 PDF pages</span>
        )}
      </div>
      <div id="supplier-text" hidden={!pasting} className="mt-4">
        <label
          htmlFor="product-details-text"
          className="block text-sm font-medium"
        >
          Paste product details
        </label>
        <p className="my-1 text-xs">
          Use one label per line. For multiple variants, use Variant: Size |
          Color | Stock | SKU.
        </p>
        {pasting && (
          <textarea
            autoFocus
            id="product-details-text"
            rows={8}
            maxLength={65000}
            className="mt-2 w-full rounded-lg border border-charcoal/20 bg-white p-3 text-sm"
            placeholder={
              "Title: Rose Handbag\nCategory: Handbags\nDescription: Pink leather bag with a top handle.\nOriginal price: Rs. 23,000\nDiscounted price: Rs. 18,000\nColor: Pink\nStock: 12"
            }
            value={details}
            onChange={(e) => {
              setDetails(e.target.value);
              status("");
            }}
          />
        )}
      </div>
      <p role="status" className="mt-3 break-words text-sm">
        {message}
      </p>
      {!pasting && text && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer">
            Review or correct extracted text
          </summary>
          <textarea
            aria-label="Extracted text"
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="my-2 w-full rounded border p-3"
          />
          <button
            type="button"
            className="underline"
            disabled={disabled}
            onClick={() => fill(text)}
          >
            Apply corrected text
          </button>
        </details>
      )}
    </section>
  );
}
