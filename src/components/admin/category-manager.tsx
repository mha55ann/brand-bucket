"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "@/components/ui/toaster";

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isEnabled: boolean;
}

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export function CategoryManager({ initialCategories }: { initialCategories: Category[] }) {
  const [categories, setCategories] = useState(initialCategories);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const router = useRouter();

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !slug.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), slug, imageUrl, sortOrder: categories.length, isEnabled: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Failed to add category", "error");
        return;
      }
      setCategories((current) => [...current, data.category]);
      setName("");
      setSlug("");
      setImageUrl("");
      toast("Category added successfully", "success");
      router.refresh();
    } catch {
      toast("Network error. The category could not be added.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleEnabled(category: Category) {
    setBusyId(category.id);
    try {
      const res = await fetch(`/api/admin/categories/${category.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isEnabled: !category.isEnabled }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Failed to update category status", "error");
        return;
      }
      setCategories((current) => current.map((item) =>
        item.id === category.id ? { ...item, isEnabled: !category.isEnabled } : item
      ));
      toast(category.isEnabled ? "Category disabled" : "Category enabled", "success");
      router.refresh();
    } catch {
      toast("Network error. Category status was not changed.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteCategory(category: Category) {
    const confirmed = window.confirm(
      `Permanently delete "${category.name}"? This cannot be undone. Categories assigned to products cannot be deleted until those products are moved to another category.`
    );
    if (!confirmed) return;

    setBusyId(category.id);
    try {
      const res = await fetch(`/api/admin/categories/${category.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Failed to delete category", "error");
        return;
      }
      setCategories((current) => current.filter((item) => item.id !== category.id));
      toast("Category permanently deleted", "success");
      router.refresh();
    } catch {
      toast("Network error. Category was not deleted.", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="overflow-x-auto rounded-xl border border-charcoal/10 bg-ivory lg:col-span-2">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-charcoal/10 text-left text-charcoal/50">
              <th className="px-4 py-3 font-normal">Name</th>
              <th className="px-4 py-3 font-normal">Slug</th>
              <th className="px-4 py-3 font-normal">Status</th>
              <th className="px-4 py-3 font-normal">Actions</th>
            </tr>
          </thead>
          <tbody>
            {categories.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-charcoal/50">No categories yet. Add your first category.</td></tr>
            ) : categories.map((category) => (
              <tr key={category.id} className="border-b border-charcoal/5">
                <td className="px-4 py-3">{category.name}</td>
                <td className="px-4 py-3 text-charcoal/60">{category.slug}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2.5 py-1 text-xs ${category.isEnabled ? "bg-green-100 text-green-800" : "bg-charcoal/10 text-charcoal/60"}`}>
                    {category.isEnabled ? "Enabled" : "Disabled"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-4">
                    <button type="button" disabled={busyId === category.id} onClick={() => toggleEnabled(category)} className="text-gold hover:underline disabled:opacity-50">
                      {busyId === category.id ? "Please wait…" : category.isEnabled ? "Disable" : "Enable"}
                    </button>
                    <button type="button" disabled={busyId === category.id} onClick={() => deleteCategory(category)} className="inline-flex items-center gap-1 text-red-700 hover:underline disabled:opacity-50">
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form onSubmit={addCategory} className="h-fit rounded-xl border border-charcoal/10 bg-ivory p-5">
        <h2 className="mb-4 text-xs font-medium uppercase tracking-widest2 text-charcoal/50">Add Category</h2>
        <div className="flex flex-col gap-3">
          <input required minLength={2} maxLength={100} placeholder="Category name" value={name} onChange={(e) => { setName(e.target.value); setSlug(slugify(e.target.value)); }} className="rounded-md border border-charcoal/20 px-3 py-2 text-sm" />
          <input required minLength={2} maxLength={120} placeholder="URL slug" value={slug} onChange={(e) => setSlug(slugify(e.target.value))} className="rounded-md border border-charcoal/20 px-3 py-2 text-sm" />
          <input maxLength={500} placeholder="Image URL (optional)" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className="rounded-md border border-charcoal/20 px-3 py-2 text-sm" />
          <button type="submit" disabled={saving || !name.trim() || !slug.trim()} className="mt-1 flex items-center justify-center gap-1.5 rounded-full bg-charcoal py-2.5 text-sm text-ivory hover:bg-forest disabled:opacity-50">
            <Plus size={14} /> {saving ? "Adding…" : "Add Category"}
          </button>
        </div>
      </form>
    </div>
  );
}
