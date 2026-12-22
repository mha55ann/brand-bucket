"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "@/components/ui/toaster";

export function DeleteProduct({
  products,
}: {
  products: { id: string; sku: string; name: string }[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [id, select] = useState("");
  const [sku, confirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const product = products.find((row) => row.id === id);
  function reset(value: string) {
    select(value);
    confirm("");
    setError("");
  }
  async function remove() {
    if (!product || busy || !sku || sku !== product.sku) return;
    setBusy(true);
    try {
      const res = await fetch(
        "/api/admin/products/" +
          encodeURIComponent(product.id) +
          "?permanent=1",
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sku }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Could not delete this product.");
        return;
      }
      dialog.current?.close();
      toast("Product permanently deleted", "success");
      router.refresh();
    } catch {
      setError("Unable to confirm deletion. Refresh the product list.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        disabled={!products.length}
        className="flex items-center gap-2 rounded-full border border-burgundy px-4 py-2 text-sm text-[#86344b] disabled:opacity-50"
        onClick={() => {
          reset("");
          dialog.current?.showModal();
        }}
      >
        <Trash2 size={15} />
        Delete Product Permanently
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="delete-heading"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        className="m-auto w-[92%] max-w-md rounded-xl bg-ivory p-6 text-charcoal backdrop:bg-black/40"
      >
        <h2 className="text-2xl" id="delete-heading">
          Delete product permanently?
        </h2>
        <p className="my-3 text-sm">
          This removes the listing, variants, photo references and reviews. It
          cannot be undone. Products with order history are protected.
        </p>
        <select
          aria-label="Product to delete"
          className="w-full rounded border p-2"
          disabled={busy}
          onChange={(e) => reset(e.target.value)}
          value={id}
        >
          <option value="">Choose a product from the current list</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {p.sku}
            </option>
          ))}
        </select>
        {product && (
          <label className="mt-4 block text-sm">
            Type <strong>{product.sku}</strong> to confirm
            <input
              autoComplete="off"
              className="mt-2 w-full rounded border p-2"
              disabled={busy}
              value={sku}
              onChange={(e) => confirm(e.target.value)}
            />
          </label>
        )}
        <p role="alert" className="my-3 text-sm text-[#86344b]">
          {error}
        </p>
        <div className="flex justify-end gap-4">
          <button disabled={busy} onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button
            className="rounded bg-[#914155] px-4 py-2 text-white disabled:opacity-40"
            disabled={busy || !sku || sku !== product?.sku}
            onClick={remove}
          >
            {busy ? "Deleting…" : "Delete permanently"}
          </button>
        </div>
      </dialog>
    </>
  );
}
