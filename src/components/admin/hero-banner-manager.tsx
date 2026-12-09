"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Pencil, Plus, Trash2, X } from "lucide-react";
import { heroMediaKind } from "@/lib/hero-media";
import { toast } from "@/components/ui/toaster";
type Banner = {
  id: string;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaLink: string;
  badgeText: string | null;
  desktopImageUrl: string;
  mobileImageUrl: string | null;
  isActive: boolean;
  displayOrder: number;
};
const blank = {
  title: "",
  subtitle: "",
  ctaText: "Shop Now",
  ctaLink: "/shop",
  badgeText: "The 3D studio",
  desktopImageUrl: "",
  mobileImageUrl: "",
  displayOrder: "0",
};
export function HeroBannerManager({ initialBanners }: { initialBanners: Banner[] }) {
  const [banners, setBanners] = useState(initialBanners);
  const [form, setForm] = useState(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"desktop" | "mobile" | null>(null);
  const router = useRouter();
  function reset() {
    setForm(blank);
    setEditingId(null);
  }
  function edit(b: Banner) {
    setEditingId(b.id);
    setForm({
      title: b.title,
      subtitle: b.subtitle,
      ctaText: b.ctaText,
      ctaLink: b.ctaLink,
      badgeText: b.badgeText ?? "",
      desktopImageUrl: b.desktopImageUrl,
      mobileImageUrl: b.mobileImageUrl ?? "",
      displayOrder: String(b.displayOrder),
    });
  }
  async function upload(file: File | undefined, target: "desktop" | "mobile") {
    if (!file) return;
    setUploading(target);
    try {
      const fd = new FormData();
      if (file.size > 4 * 1024 * 1024) {
        toast("Use a hosted URL for media over 4 MB.", "error");
        return;
      }
      fd.append("file", file);
      fd.append("studio", "1");
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        toast(data.error || "Media upload failed", "error");
        return;
      }
      setForm((v) => ({ ...v, [target === "desktop" ? "desktopImageUrl" : "mobileImageUrl"]: data.url }));
      toast("Media uploaded", "success");
    } catch {
      toast("Media upload failed", "error");
    } finally {
      setUploading(null);
    }
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.desktopImageUrl.trim()) {
      toast("Headline and studio media are required", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        badgeText: form.badgeText.trim() || null,
        mobileImageUrl: form.mobileImageUrl.trim() || null,
        displayOrder: Number(form.displayOrder) || 0,
      };
      const res = await fetch(
        editingId ? `/api/admin/hero-banners/${editingId}` : "/api/admin/hero-banners",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Banner could not be saved", "error");
        return;
      }
      if (editingId) {
        setBanners((v) => v.map((b) => (b.id === editingId ? data.banner : b)));
        toast("Hero banner updated", "success");
      } else {
        setBanners((v) => [...v, data.banner]);
        toast("Hero banner created", "success");
      }
      reset();
      router.refresh();
    } catch {
      toast("Network error. Banner was not saved.", "error");
    } finally {
      setSaving(false);
    }
  }
  async function activate(b: Banner) {
    const res = await fetch(`/api/admin/hero-banners/${b.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !b.isActive }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast(data.error || "Status could not be changed", "error");
      return;
    }
    setBanners((v) =>
      v.map((x) => ({ ...x, isActive: x.id === b.id ? !b.isActive : !b.isActive ? false : x.isActive })),
    );
    toast(b.isActive ? "Banner deactivated. Default hero will show." : "Banner is now live.", "success");
    router.refresh();
  }
  async function remove(b: Banner) {
    if (!window.confirm(`Permanently delete "${b.title}"?`)) return;
    const res = await fetch(`/api/admin/hero-banners/${b.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast(data.error || "Delete failed", "error");
      return;
    }
    setBanners((v) => v.filter((x) => x.id !== b.id));
    if (editingId === b.id) reset();
    toast("Banner deleted", "success");
    router.refresh();
  }
  const set = (key: keyof typeof blank, value: string) => setForm((v) => ({ ...v, [key]: value }));
  return (
    <div className="grid gap-6 xl:grid-cols-[1.15fr_.85fr]">
      <div className="space-y-3">
        {banners.length === 0 && (
          <div className="rounded-xl border border-dashed border-charcoal/20 bg-white p-8 text-center text-sm text-charcoal/55">
            No custom hero banners yet. The default storefront hero will show.
          </div>
        )}
        {banners.map((b) => (
          <div
            key={b.id}
            className="flex flex-col gap-4 rounded-xl border border-charcoal/10 bg-white p-4 sm:flex-row"
          >
            <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-cream sm:w-44 sm:flex-shrink-0">
              {heroMediaKind(b.desktopImageUrl) === "video" ? (
                <video
                  src={b.desktopImageUrl}
                  muted
                  playsInline
                  preload="metadata"
                  className="h-full w-full object-cover"
                />
              ) : heroMediaKind(b.desktopImageUrl) === "model" ? (
                <span className="grid h-full place-items-center">3D model · GLB</span>
              ) : (
                <img src={b.desktopImageUrl} alt="" className="h-full w-full object-cover" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium">{b.title}</p>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] uppercase ${b.isActive ? "bg-[#E07A5F]/15 text-[#b9533d]" : "bg-charcoal/5 text-charcoal/50"}`}
                >
                  {b.isActive ? "Live" : "Inactive"}
                </span>
              </div>
              <p className="mt-2 text-[11px] text-charcoal/45">
                Order {b.displayOrder} · {b.ctaText} → {b.ctaLink}
              </p>
              <div className="mt-4 flex flex-wrap gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => void activate(b)}
                  className="font-semibold text-[#E07A5F] hover:underline"
                >
                  {b.isActive ? "Deactivate" : "Make active"}
                </button>
                <button
                  type="button"
                  onClick={() => edit(b)}
                  className="inline-flex items-center gap-1 hover:underline"
                >
                  <Pencil size={13} />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void remove(b)}
                  className="inline-flex items-center gap-1 text-red-700 hover:underline"
                >
                  <Trash2 size={13} />
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <form onSubmit={save} className="h-fit space-y-4 rounded-xl border border-charcoal/10 bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl">{editingId ? "Edit hero banner" : "Create hero banner"}</h2>
          {editingId && (
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1 text-xs text-charcoal/60"
            >
              <X size={14} />
              Cancel
            </button>
          )}
        </div>
        <label className="block text-xs font-medium">
          Headline
          <input
            required
            maxLength={140}
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="The art of everyday elegance"
            className="mt-1.5 w-full rounded-lg border border-charcoal/15 px-3 py-2.5 text-sm"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-medium">
            CTA text
            <input
              value={form.ctaText}
              onChange={(e) => set("ctaText", e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-charcoal/15 px-3 py-2.5 text-sm"
            />
          </label>
          <label className="text-xs font-medium">
            CTA link
            <input
              value={form.ctaLink}
              onChange={(e) => set("ctaLink", e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-charcoal/15 px-3 py-2.5 text-sm"
            />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-medium">
            Badge
            <input
              value={form.badgeText}
              onChange={(e) => set("badgeText", e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-charcoal/15 px-3 py-2.5 text-sm"
            />
          </label>
          <label className="text-xs font-medium">
            Display order
            <input
              type="number"
              min="0"
              value={form.displayOrder}
              onChange={(e) => set("displayOrder", e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-charcoal/15 px-3 py-2.5 text-sm"
            />
          </label>
        </div>
        <div className="space-y-3 rounded-lg bg-[#FEFAF5] p-3">
          <p className="text-xs">
            Upload a rendered product image, MP4/WebM turntable video, or self-contained GLB model (up to 4
            MB). For larger media, paste a same-site or Cloudinary file URL with its extension.
          </p>
          <label className="block text-xs font-medium">
            Studio media URL
            <input
              required
              value={form.desktopImageUrl}
              onChange={(e) => set("desktopImageUrl", e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-charcoal/15 bg-white px-3 py-2.5 text-sm"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-full border border-[#AC8887]/50 bg-white px-4 py-2.5 text-xs font-semibold">
            <ImagePlus size={14} />
            {uploading === "desktop" ? "Uploading…" : "Upload studio media"}
            <input
              type="file"
              accept=".mp4,.webm,.glb,image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => void upload(e.target.files?.[0], "desktop")}
            />
          </label>
          <label className="block text-xs font-medium">
            Mobile media URL (optional)
            <input
              value={form.mobileImageUrl}
              onChange={(e) => set("mobileImageUrl", e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-charcoal/15 bg-white px-3 py-2.5 text-sm"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-full border border-[#AC8887]/50 bg-white px-4 py-2.5 text-xs font-semibold">
            <ImagePlus size={14} />
            {uploading === "mobile" ? "Uploading…" : "Upload mobile media"}
            <input
              type="file"
              accept=".mp4,.webm,.glb,image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => void upload(e.target.files?.[0], "mobile")}
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={saving || uploading !== null}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#E07A5F] px-5 py-3 text-sm font-semibold text-white hover:bg-[#cf6b52] disabled:opacity-50"
        >
          {editingId ? <Pencil size={14} /> : <Plus size={14} />}
          {saving ? "Saving…" : editingId ? "Save banner" : "Create banner"}
        </button>
      </form>
    </div>
  );
}
