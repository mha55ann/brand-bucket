import { NextResponse } from "next/server";
import type { ZodError } from "zod";

const labels: Record<string, string> = {
  name: "Product name", categoryId: "Category", description: "Full description",
  sku: "SKU", price: "Original price", salePrice: "Discounted price",
  seoTitle: "SEO title", seoDesc: "SEO description", images: "Photo", variants: "Variant",
};

export function invalidProduct(error: ZodError) {
  const fieldErrors: Record<string, string[]> = {};
  const details = error.issues.map(issue => {
    const key = issue.path.join(".");
    const label = issue.path.map(part => typeof part === "number" ? part + 1 :
      labels[part] ?? part.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase())).join(" ");
    (fieldErrors[key] ??= []).push(issue.message);
    return label ? label + " · " + issue.message : issue.message;
  });
  return NextResponse.json({ error: "Please correct the following fields.", details, issues: { fieldErrors } }, { status: 400 });
}

export function productSaveError(error: unknown) {
  // Drivers wrap SQLite errors. Never send SQL, parameters, or credentials to the browser.
  const messages: string[] = [];
  let cause = error;
  for (let depth = 0; depth < 6 && cause instanceof Error; depth++) {
    messages.push(cause.message.split("\nparams:")[0] ?? "");
    cause = cause.cause;
  }
  const reason = messages.reverse().join("\n");
  function reply(status: number, message: string, field?: string) {
    const issues = field ? { fieldErrors: { [field]: [message] } } : undefined;
    return NextResponse.json({ error: message, issues }, { status });
  }
  if (/Product no longer exists/.test(reason)) return reply(404, "This product was removed. Check the products list.");
  if (/inventory changed/i.test(reason))
    return reply(409, "Stock changed while you were editing. Copy your changes, then reload to see current stock.", "variants");
  if (/unique constraint failed: products.slug\b|products_slug_idx/i.test(reason))
    return reply(409, "This slug already exists. Check Products for an existing listing or enter a different slug.", "slug");
  if (/unique constraint failed: products.sku\b|products_sku_idx/i.test(reason))
    return reply(409, "This product SKU is already taken. Enter another SKU or leave it blank to generate one.", "sku");
  if (/unique constraint failed: product_variants.sku\b|product_variants_sku_idx/i.test(reason))
    return reply(409, "A variant SKU is already in use. Give each variant a unique SKU or leave it blank.", "variants");
  if (/unique constraint failed: product_variants.product_id|product_variants_combo_idx/i.test(reason))
    return reply(409, "This size and color combination already exists. Check the variant rows for duplicates.", "variants");
  if (/foreign key constraint failed/i.test(reason))
    return reply(409, "A linked record is missing. Verify the selected category still exists and try again.");
  if (/unique constraint failed/i.test(reason))
    return reply(409, "A product identifier is already in use. Check the slug, product SKU and variant SKUs.");
  const ref = crypto.randomUUID().slice(0, 8);
  const code = (error as {code?: string})?.code;
  console.error("Product save error", { ref, code, reason: reason.split("\n")[0]?.replace(/libsql:\/\/\S+|https?:\/\/\S+/gi, "[host]").slice(0, 200) });
  if (/no such (table|column)|has no column named|schema mismatch/i.test(reason))
    return reply(500, "The database is missing a required table or column. Check the Turso migrations. Reference " + ref);
  if (/timeout|timed out|transaction.*(expired|closed)|stream.*(expired|closed)|SQLITE_BUSY|database is locked/i.test(reason))
    return reply(503, "The database was busy or timed out. Check Products before retrying. Reference " + ref);
  if (/readonly|read.only|unauthorized|forbidden|authentication|permission denied/i.test(reason))
    return reply(503, "Database write access was denied. Check the Turso token and permissions. Reference " + ref);
  if (/connection|fetch failed|network|ECONN|TURSO_URL/i.test(reason))
    return reply(503, "The store could not reach the database. Check the Turso connection. Reference " + ref);
  return reply(500, "The server could not confirm the save. Check Products before retrying. Find this reference in Vercel logs: " + ref);
}
