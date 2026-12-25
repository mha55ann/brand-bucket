"use client";

import { productColors } from "@/lib/product-colors";
import { OfferPrice } from "@/components/product/offer-price";
import {ProductSheet} from "./product-sheet";
import { useRef, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ClipboardPaste, Plus, Trash2, X } from "lucide-react";
import { toast } from "@/components/ui/toaster";

interface Category { id: string; name: string }
interface VariantRow { id?: string; size: string; color: string; sku: string; stock: number; lowStockThreshold: number }
interface ImageRow { color?: string; url: string; altText: string }

export interface InitialProduct {
  id?: string;
  name: string; brand: string; slug: string; description: string; shortDescription: string; sku: string;
  gender: "WOMEN" | "MEN" | "UNISEX"; collection: string; markets: ("PK" | "UK" | "US")[]; fabric: string; careInstructions: string;
  price: number; salePrice: number | null; regionalPrices: { UK?: { price: number; salePrice?: number }; US?: { price: number; salePrice?: number } }; categoryId: string; tags: string; seoTitle: string; seoDesc: string;
  isFeatured: boolean; isTrending: boolean; isBestseller: boolean; isNewArrival: boolean; isPublished: boolean;
  images: ImageRow[]; variants: VariantRow[];
}

const emptyProduct: InitialProduct = {
  name: "", brand: "", slug: "", description: "", shortDescription: "", sku: "",
  gender: "UNISEX", collection: "", markets: ["PK"], fabric: "", careInstructions: "",
  price: 0, salePrice: null, regionalPrices: {}, categoryId: "", tags: "", seoTitle: "", seoDesc: "",
  isFeatured: false, isTrending: false, isBestseller: false, isNewArrival: false, isPublished: true,
  images: [], variants: [{ size: "", color: "", sku: "", stock: 0, lowStockThreshold: 5 }],
};

// Leave space for multipart headers below the hosting request limit.
const uploadBudget = 4_000_000;

async function preparePhoto(file: File, retry: boolean) {
  if (!retry && file.size <= uploadBudget) return file;
  const url = URL.createObjectURL(file);
  try {
    const image = new window.Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    // Match the server's longest edge. Keep transparent backgrounds intact.
    for (const edge of retry ? [1280, 960] : [1600, 1280, 960]) {
      const scale = Math.min(1, edge / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(resolve =>
        canvas.toBlob(resolve, "image/webp", retry ? 0.82 : 0.92)
      );
      if (blob && blob.size > 0 && blob.size <= (retry ? 2_000_000 : uploadBudget)) {
        return new File([blob], blob.type === "image/png" ? "photo.png" : "photo.webp", { type: blob.type });
      }
    }
    throw new Error("Image exceeds upload budget");
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function readClipboardPhotos() {
  const files: File[] = [];
  for (const item of await navigator.clipboard.read()) {
    const type = item.types.find(t => ["image/jpeg", "image/png", "image/webp"].includes(t));
    if (!type) continue;
    const blob = await item.getType(type);
    files.push(new File([blob], "photo." + type.split("/")[1], { type }));
  }
  return files;
}

function slugify(s: string) {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export function ProductForm({ categories, initial }: { categories: Category[]; initial?: InitialProduct }) {
  const [form, setForm] = useState<InitialProduct>(initial ?? emptyProduct);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [failure, setFailure] = useState<{ message: string; details: string[] } | null>(null);
  const alert = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (failure) alert.current?.focus();
  }, [failure]);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const router = useRouter();
  const invalidOffer = form.salePrice !== null && (form.salePrice <= 0 || form.salePrice >= form.price);
  const colors = [...new Set(form.variants.flatMap(v => productColors(v.color)))];
  const isEdit = Boolean(initial?.id);

  const [importing,setImporting]=useState(false);
  function set<K extends keyof InitialProduct>(key: K, value: InitialProduct[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function updateVariant(idx: number, patch: Partial<VariantRow>) {
    setForm((f) => ({ ...f, variants: f.variants.map((v, i) => (i === idx ? { ...v, ...patch } : v)) }));
  }
  function addVariant() {
    setForm((f) => ({ ...f, variants: [...f.variants, { size: "", color: "", sku: "", stock: 0, lowStockThreshold: 5 }] }));
  }
  function removeVariant(idx: number) {
    setForm((f) => ({ ...f, variants: f.variants.filter((_, i) => i !== idx) }));
  }

  const uploadImages = useCallback(async (source: File[] | "clipboard") => {
    if (saving || uploading || importing) return;
    setUploading(true);
    try {
      const files = source === "clipboard" ? await readClipboardPhotos() : source;
      if (!files.length) {
        toast("Copy a JPEG, PNG or WebP image first.", "info");
        return;
      }
      if (form.images.length + files.length > 12) {
        toast("A product can have up to 12 photos. Select fewer images.", "error");
        return;
      }
      for (const file of files) {
        if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 20_000_000) {
          toast("Use a JPEG, PNG or WebP image up to 20 MB.", "error");
          continue;
        }
        try {
          const send = async (retry: boolean) => {
            const photo = await preparePhoto(file, retry).catch(() => null);
            if (!photo) return null;
            const body = new FormData();
            body.append("file", photo);
            return fetch("/api/admin/upload", { method: "POST", body });
          };
          let res = await send(false);
          if (res?.status === 413) res = await send(true);
          if (!res || res.status === 413) {
            toast("Could not resize " + file.name + ". Try a smaller JPEG, PNG or WebP.", "error");
            continue;
          }
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.url) {
            toast(data.error || `Upload failed (${res.status})`, "error");
            continue;
          }
          setForm((f) => ({ ...f, images: [...f.images, { url: data.url, altText: f.name }] }));
          toast("Photo added to Images.", "success");
        } catch {
          toast("Upload request failed. Confirm the admin session is active and try again.", "error");
        }
      }
    } catch {
      toast("Clipboard unavailable. Press Ctrl+V or ⌘V in Images, or choose Add Image.", "info");
    } finally {
      setUploading(false);
    }
  }, [saving, uploading, importing, form.images.length]);

  useEffect(() => {
    function paste(event: ClipboardEvent) {
      const data = event.clipboardData;
      if (!data || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, [contenteditable]') && data.getData("text/plain")) return;
      const photos = Array.from(data.files).filter(file => file.type.startsWith("image/"));
      if (!photos.length) return;
      event.preventDefault();
      void uploadImages(photos);
    }
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, [uploadImages]);

  function removeImage(idx: number) {
    setForm((f) => ({ ...f, images: f.images.filter((_, i) => i !== idx) }));
  }
  function moveImage(idx: number, dir: -1 | 1) {
    setForm((f) => {
      const imgs = [...f.images];
      const target = idx + dir;
      if (target < 0 || target >= imgs.length) return f;
      [imgs[idx], imgs[target]] = [imgs[target]!, imgs[idx]!];
      return { ...f, images: imgs };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if(importing || uploading || saving || invalidOffer)return;
    setSaving(true);
    setErrors({});
    setFailure(null);

    const payload = {
      ...form,
      images: form.images.map(img => ({ ...img, color: img.color && colors.includes(img.color) ? img.color : undefined })),
      price: Number(form.price),
      salePrice: form.salePrice ? Number(form.salePrice) : undefined,
      regionalPrices: Object.fromEntries((["UK", "US"] as const).filter((code) => form.regionalPrices[code]?.price).map((code) => [code, { price: Number(form.regionalPrices[code]!.price), salePrice: form.regionalPrices[code]!.salePrice || undefined }])),
      variants: form.variants.map((v) => ({ ...v, originalStock: initial?.variants.find(row=>row.id===v.id)?.stock, size: v.size || undefined, color: v.color || undefined })),
    };

    const url = isEdit ? `/api/admin/products/${initial!.id}` : "/api/admin/products";
    const method = isEdit ? "PATCH" : "POST";

    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.id) {
        const message = res.status === 401 || res.status === 403 || res.redirected
          ? "Sign in to admin in a separate tab, then retry here to keep your draft."
          : res.status === 413 ? "The product data is too large. Shorten the text or remove extra photos."
          : res.status === 504 ? "Saving timed out. Check Products in a new tab before retrying."
          : data?.error || `The server did not confirm the save (HTTP ${res.status}). Check Products before retrying.`;
        setErrors(data?.issues?.fieldErrors ?? {});
        setFailure({ message, details: data?.details ?? [] });
        return;
      }
      toast(isEdit ? "Product updated" : "Product created", "success");
      router.push("/admin/products");
      router.refresh();
    } catch {
      setFailure({ message: "Connection lost. Check Products in a new tab before retrying.", details: [] });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <fieldset disabled={importing || saving} className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-3">
      {!isEdit && <ProductSheet categories={categories} disabled={saving||uploading||importing} setBusy={setImporting} apply={fields=>{
        if(form!==emptyProduct&&!window.confirm("Replace matching draft fields with the extracted details? Uploaded photos will stay."))return false;
        setForm(previous=>({...previous,...fields}));
        setErrors({});
    setFailure(null);return true;
      }}/>}
      <div className="flex flex-col gap-6 lg:col-span-2">
        <Section title="Basic Information">
          <Field label="Product Name" error={errors.name}>
            <input
              required value={form.name}
              onChange={(e) => {
                set("name", e.target.value);
                if (!isEdit) set("slug", slugify(e.target.value));
              }}
              className={inputClass}
            />
          </Field>
          <Field label="Product SKU" error={errors.sku}><input value={form.sku} onChange={e=>set("sku",e.target.value)} className={inputClass}/></Field>
          <Field label="Brand" error={errors.brand}>
            <input value={form.brand} onChange={(e) => set("brand", e.target.value)} placeholder="e.g. Gul Ahmed, Sapphire, Brand Bucket" className={inputClass} />
          </Field>
          <Field label="Slug" error={errors.slug}>
            <input required value={form.slug} onChange={(e) => set("slug", slugify(e.target.value))} className={inputClass} />
          </Field>
          <Field label="Short Description" error={errors.shortDescription}>
            <input value={form.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} className={inputClass} />
          </Field>
          <Field label="Full Description" error={errors.description}>
            <textarea required rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} className={inputClass} />
          </Field>
        </Section>

        <Section title="Category & Attributes">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Category" error={errors.categoryId}>
              <select required value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)} className={inputClass}>
                <option value="">Select category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Gender" error={errors.gender}>
              <select value={form.gender} onChange={(e) => set("gender", e.target.value as InitialProduct["gender"])} className={inputClass}>
                <option value="WOMEN">Women</option>
                <option value="MEN">Men</option>
                <option value="UNISEX">Unisex</option>
              </select>
            </Field>
            <Field label="Collection (e.g. Kashmiri, Pakistani)" error={errors.collection}>
              <input value={form.collection} onChange={(e) => set("collection", e.target.value)} className={inputClass} />
            </Field>
            <Field label="Fabric" error={errors.fabric}>
              <input value={form.fabric} onChange={(e) => set("fabric", e.target.value)} className={inputClass} />
            </Field>
          </div>
          <Field label="Care Instructions" error={errors.careInstructions}>
            <textarea rows={2} value={form.careInstructions} onChange={(e) => set("careInstructions", e.target.value)} className={inputClass} />
          </Field>
          <Field label="Tags (comma-separated)" error={errors.tags}>
            <input value={form.tags} onChange={(e) => set("tags", e.target.value)} className={inputClass} />
          </Field>
        </Section>

        <Section title="Pricing & Discount">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Original price (PKR)" error={errors.price}>
              <input required type="number" placeholder="23000" step="0.01" min="0.01" value={form.price ? form.price / 100 : ""} onChange={(e) => set("price", Math.round(Number(e.target.value || 0) * 100))} className={inputClass} />
            </Field>
            <Field label="Discounted price (PKR) · optional" error={errors.salePrice}>
              <input type="number" placeholder="18000" step="0.01" min="0.01" aria-invalid={invalidOffer} aria-describedby="offer-preview" value={form.salePrice !== null ? form.salePrice / 100 : ""} onChange={(e) => set("salePrice", e.target.value ? Math.round(Number(e.target.value) * 100) : null)} className={inputClass} />
            </Field>
          </div>
          <div id="offer-preview" aria-live="polite">
            {invalidOffer ? <p className="text-sm text-[#8a334c]">Enter a discounted price above zero and below the original price.</p>
              : form.salePrice !== null ? <OfferPrice price={form.price} salePrice={form.salePrice}/>
              : <p className="text-sm text-charcoal/75">Leave the discounted price blank to sell at the original price.</p>}
            {form.salePrice !== null && <button type="button" className="mt-2 text-sm text-[#86344b] underline" onClick={()=>set("salePrice",null)}>Remove discount</button>}
          </div>
          <details open={form.markets.some(m=>m!=="PK")}>
            <summary className="cursor-pointer text-sm">International pricing</summary>
            <div className="mt-3 grid grid-cols-2 gap-4">
            {(["UK", "US"] as const).map((code) => {
              const currency = code === "UK" ? "GBP" : "USD";
              const regional = form.regionalPrices[code];
              return <div key={code} className="col-span-2 grid grid-cols-2 gap-4 rounded-lg border border-charcoal/10 p-3">
                <Field label={`${code} regular price (${currency})`} error={errors[`regionalPrices.${code}.price`]}>
                  <input type="number" min="0" step="0.01" value={regional?.price ? regional.price / 100 : ""} onChange={(e) => set("regionalPrices", { ...form.regionalPrices, [code]: { ...regional, price: Math.round(Number(e.target.value || 0) * 100) } })} className={inputClass} />
                </Field>
                <Field label={`${code} sale price (${currency}) optional`} error={errors[`regionalPrices.${code}.salePrice`]}>
                  <input type="number" min="0" step="0.01" value={regional?.salePrice ? regional.salePrice / 100 : ""} onChange={(e) => set("regionalPrices", { ...form.regionalPrices, [code]: { price: regional?.price ?? 0, salePrice: e.target.value ? Math.round(Number(e.target.value) * 100) : undefined } })} className={inputClass} />
                </Field>
              </div>;
            })}
            </div>
          </details>
        </Section>

        <Section title="Images">
          <p className="text-sm text-charcoal/80">
            {colors.length ? "Choose a color below each photo. The first photo assigned to a color opens when shoppers select it." : "Enter colors in Variants below to assign photos. Separate colors with commas."}
          </p>
          <div className="flex flex-wrap gap-3">
            {form.images.map((img, idx) => (
              <div key={img.url} className="w-32">
              <div className="relative h-24 w-full overflow-hidden rounded-md border border-charcoal/10">
                <Image src={img.url} alt="" fill className="object-cover" sizes="80px" />
                <button type="button" onClick={() => removeImage(idx)} className="absolute right-1 top-1 rounded-full bg-charcoal/80 p-0.5 text-ivory">
                  <X size={11} />
                </button>
                <div className="absolute bottom-1 left-1 right-1 flex justify-between">
                  <button type="button" onClick={() => moveImage(idx, -1)} className="rounded bg-ivory/90 px-1 text-[10px]">←</button>
                  <button type="button" onClick={() => moveImage(idx, 1)} className="rounded bg-ivory/90 px-1 text-[10px]">→</button>
                </div>
              </div>
              <select
                aria-label={`Color for photo ${idx + 1}`}
                className="mt-1.5 w-full rounded-md border border-[#914155]/30 bg-white px-2 py-2 text-xs text-[#763448]"
                disabled={!colors.length}
                value={img.color && colors.includes(img.color) ? img.color : ""}
                onChange={event => {
                  const color = event.target.value || undefined;
                  setForm(f => ({ ...f, images: f.images.map((row, i) => i === idx ? { ...row, color } : row) }));
                }}
              >
                <option value="">All colors</option>
                {colors.map(color => <option key={color} value={color}>{color}</option>)}
              </select>
              </div>
            ))}
            <label className="flex h-24 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-charcoal/30 text-charcoal/40 hover:border-gold hover:text-gold">
              <Plus size={16} />
              <span className="text-[10px]">{uploading ? "Uploading…" : "Add Image"}</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={event => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = "";
                if (files.length) void uploadImages(files);
              }} disabled={uploading} />
            </label>
            <button type="button" disabled={uploading} onClick={() => void uploadImages("clipboard")}
              className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-md border border-[#914155] bg-[#fbe7e5] text-xs font-medium text-[#86344b] hover:bg-[#f8d6d5] disabled:opacity-50">
              <ClipboardPaste size={18} aria-hidden="true" />
              Paste Image
            </button>
          </div>
          <p className="text-xs leading-relaxed text-charcoal/80">
            Paste a photo with Ctrl+V or ⌘V here. The first photo is the thumbnail.
            Up to 12 JPEG, PNG or WebP images, 20 MB each. Large photos are resized automatically.
          </p>
        </Section>

        <Section title="Variants (Size / Color / Stock)">
          <div className="flex flex-col gap-3">
            {form.variants.map((v, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-3 items-end gap-2">
                <Field label="Size" error={errors[`variants.${idx}.size`]}><input value={v.size} onChange={(e) => updateVariant(idx, { size: e.target.value })} className={inputClass} /></Field>
                <Field label="Color" error={errors[`variants.${idx}.color`]}><input value={v.color} onChange={(e) => updateVariant(idx, { color: e.target.value })} className={inputClass} /></Field>
                <Field label="Variant SKU" error={errors[`variants.${idx}.sku`]}><input value={v.sku} onChange={e=>updateVariant(idx,{sku:e.target.value})} className={inputClass}/></Field>
                <Field label="Stock" error={errors[`variants.${idx}.stock`]}><input required type="number" min="0" value={v.stock} onChange={(e) => updateVariant(idx, { stock: Number(e.target.value) })} className={inputClass} /></Field>
                <Field label="Low Stock At"><input type="number" min="0" value={v.lowStockThreshold} onChange={(e) => updateVariant(idx, { lowStockThreshold: Number(e.target.value) })} className={inputClass} /></Field>
                <button type="button" onClick={() => removeVariant(idx)} className="mb-0.5 p-2 text-charcoal/40 hover:text-burgundy"><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
          {errors.variants && <p className="mt-2 text-xs text-burgundy">{errors.variants[0]}</p>}
          <button type="button" onClick={addVariant} className="mt-3 flex items-center gap-1.5 text-sm text-gold hover:underline">
            <Plus size={14} /> Add Variant
          </button>
        </Section>

        <Section title="SEO">
          <Field label="SEO Title" error={errors.seoTitle}><input value={form.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} className={inputClass} /></Field>
          <Field label="SEO Description" error={errors.seoDesc}><input value={form.seoDesc} onChange={(e) => set("seoDesc", e.target.value)} className={inputClass} /></Field>
        </Section>
      </div>

      <div className="flex flex-col gap-6">

        <Section title="Storefront Availability">
          <p className="text-xs text-charcoal/55">Choose the countries where customers can see this product. Products are hidden in every market that is not selected.</p>
          <div className="flex flex-col gap-3 text-sm">
            {([
              ["PK", "Pakistan"], ["UK", "United Kingdom"], ["US", "United States"],
            ] as const).map(([code, label]) => (
              <label key={code} className="flex items-center gap-2">
                <input type="checkbox" checked={form.markets.includes(code)} onChange={(e) => set("markets", e.target.checked ? [...form.markets, code] : form.markets.filter((market) => market !== code))} />
                {label}
              </label>
            ))}
            {errors.markets?.[0] && <span className="text-xs text-burgundy">{errors.markets[0]}</span>}
          </div>
        </Section>
        <Section title="Flags">
          <div className="flex flex-col gap-2 text-sm">
            {([
              ["isPublished", "Published"], ["isFeatured", "Featured"], ["isTrending", "Trending"],
              ["isBestseller", "Bestseller"], ["isNewArrival", "New Arrival"],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2">
                <input type="checkbox" checked={form[key]} onChange={(e) => set(key, e.target.checked)} />
                {label}
              </label>
            ))}
          </div>
        </Section>
        {failure && (
          <div ref={alert} tabIndex={-1} role="alert" className="scroll-mt-32 rounded-xl border border-[#b25c71] bg-[#fff1f1] p-4 text-sm text-[#74223b] focus:outline-[#914155]">
            <p className="font-semibold">{failure.message}</p>
            {failure.details.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-4">
                {failure.details.map((detail, index) => <li key={index}>{detail}</li>)}
              </ul>
            )}
            <a href="/admin/products" target="_blank" rel="noopener noreferrer" className="mt-3 inline-block underline">
              Check products in a new tab
            </a>
          </div>
        )}
        <button type="submit" disabled={saving || uploading || invalidOffer} className="rounded-full bg-charcoal py-3 text-sm text-ivory hover:bg-forest disabled:opacity-50">
          {saving ? "Saving…" : isEdit ? "Save Changes" : "Create Product"}
        </button>
      </div>
      </fieldset>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-charcoal/10 bg-ivory p-5">
      <h2 className="mb-4 text-xs font-medium uppercase tracking-widest2 text-charcoal/50">{title}</h2>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

function Field({ label, error, children }: { label: string; error?: string[]; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="text-charcoal/60">{label}</span>
      {children}
      {error?.[0] && <span className="text-xs text-burgundy">{error[0]}</span>}
    </label>
  );
}

const inputClass = "rounded-md border border-charcoal/20 bg-ivory px-3 py-2 text-sm outline-none focus:border-gold";
