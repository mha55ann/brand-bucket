import type { InitialProduct } from "@/components/admin/product-form";
import { boutiqueCategories, matchCategory } from "./boutique-categories";

const labels: Record<string, string> = {
  "product section": "category",
  "product sku": "sku",
  "product details": "description",
  "long description": "description",
  "care instruction": "careInstructions",
  "seo tags": "tags",
  "meta title": "seoTitle",
  "pakistan price (pkr)": "price",
  "pakistan sale price (pkr)": "salePrice",
  "sale price (pkr)": "salePrice",
  "stock quantity": "stock",
  "available sizes": "size",
  "available colors": "color",
  "variant sku": "variantSku",
  "low stock at": "threshold",
  "product name": "name",
  "product title": "name",
  "item name": "name",
  name: "name",
  title: "name",
  brand: "brand",
  "product code": "sku",
  "item code": "sku",
  code: "sku",
  sku: "sku",
  slug: "slug",
  "short description": "shortDescription",
  description: "description",
  "product description": "description",
  "full description": "description",
  details: "description",
  category: "category",
  "product category": "category",
  "product type": "category",
  gender: "gender",
  collection: "collection",
  fabric: "fabric",
  material: "fabric",
  "care instructions": "careInstructions",
  care: "careInstructions",
  tags: "tags",
  "seo title": "seoTitle",
  "seo description": "seoDesc",
  "meta description": "seoDesc",
  "original price": "price",
  "original price (pkr)": "price",
  "discounted price (pkr)": "salePrice",
  "offer price": "salePrice",
  "discount price": "salePrice",
  "regular price": "price",
  "retail price": "price",
  "selling price": "price",
  "price (pkr)": "price",
  "pkr price": "price",
  price: "price",
  mrp: "price",
  "discounted price": "salePrice",
  "sale price": "salePrice",
  colour: "color",
  color: "color",
  colors: "color",
  colours: "color",
  size: "size",
  sizes: "size",
  stock: "stock",
  quantity: "stock",
  qty: "stock",
  variant: "variant",
  variants: "variant",
};
const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
function money(raw: string) {
  const m = raw
    .trim()
    .match(
      /^(?:(?:rs\.?|pkr)\s*)?(\d{1,7}|\d{1,3}(?:,\d{3})+)(\.\d{1,2})?\s*(?:\/-|pkr|rs\.?)?$/i,
    );
  if (!m) return;
  const value = Math.round(
    Number(m[1]!.replaceAll(",", "") + (m[2] || "")) * 100,
  );
  if (value > 0 && value <= 100000000) return value;
}
export function sheetFields(
  text: string,
  categories: { id: string; name: string; slug?: string }[],
) {
  const draft: Partial<InitialProduct> = {};
  const data = new Map<string, string>();
  const variants: InitialProduct["variants"] = [];
  const plain: string[] = [];
  let last = "";
  const lines = text
    .split(/[\r\n]+/)
    .map((l) =>
      l
        .trim()
        .replace(/^(?:[•*#\s-]+|\d+[.)]\s+)/, "")
        .replace(/\*\*/g, "")
        .replace(/\*(?=\s*:|$)/g, "")
        .replace(/：/g, ":")
        .replace(/\t+/g, ": ")
        .trim(),
    )
    .filter(
      (line) =>
        !/^(?:basic information|category & attributes|regional pricing|pricing|seo|product information|product details|variants \(size \/ color \/ stock\)):?$/i.test(
          line,
        ),
    )
    .filter(Boolean);
  for (const raw of lines) {
    // Supplier tables and OCR sometimes omit the separator between cells.
    const line = /[:=|]/.test(raw)
      ? raw
      : raw.replace(
          /^(product name|product title|product code|original price|discounted price|offer price|price|sale price|stock|quantity|sku|fabric|material|colou?rs?|sizes?|category|gender|brand|care instructions|description)\s+(?![:=|–-])([a-z0-9].*)$/i,
          "$1: $2",
        );
    const match = line.match(/^([^:=|]{1,32}?)(?:\s*[:=|]\s*|\s+[-–]\s+)(.*)$/);
    const label = (match?.[1] ?? line)
      .trim()
      .toLowerCase()
      .replace(/[_\s]+/g, " ");
    const key = Object.hasOwn(labels, label) ? labels[label] : undefined;
    if (key) {
      last = key;
    } else if (/^(?:rs\.?|pkr)\s*\d/i.test(line)) {
      if (last !== "salePrice" || data.has(last)) last = "price";
    } else if (
      (last && !data.has(last) && last !== "variant") ||
      (last === "variant" && line.includes("|"))
    ) {
      // Keep the preceding label when its value starts on the next line.
    } else if (
      ["description", "shortDescription", "careInstructions"].includes(last) &&
      !match
    ) {
      data.set(last, data.get(last) + "\n" + line);
      continue;
    } else {
      if (!match) plain.push(line);
      last = "";
      continue;
    }
    const value = key ? (match?.[2] || "").trim() : line;
    if (!value) continue;
    if (last === "variant") {
      const [size = "", color = "", stock = "", sku = "", threshold = "5"] =
        value.split("|").map((s) => s.trim());
      if (/^\d{1,6}$/.test(stock))
        variants.push({
          size,
          color,
          stock: Number(stock),
          sku,
          lowStockThreshold: /^\d{1,3}$/.test(threshold)
            ? Number(threshold)
            : 5,
        });
    } else if (!data.has(last)) data.set(last, value);
  }
  for (const k of [
    "name",
    "sku",
    "brand",
    "description",
    "shortDescription",
    "collection",
    "fabric",
    "careInstructions",
    "tags",
    "seoTitle",
    "seoDesc",
  ] as const) {
    if (data.get(k)) draft[k] = data.get(k);
  }
  if (
    !draft.name &&
    plain[0] &&
    plain[0].length <= 120 &&
    /[a-z]/i.test(plain[0])
  )
    draft.name = plain.shift();
  const slug = data.get("slug") || draft.name;
  if (slug) draft.slug = clean(slug).replaceAll(" ", "-");
  const desc = plain.join("\n") || draft.shortDescription;
  if (!draft.description && desc) draft.description = desc;
  const gender = data.get("gender")?.toLowerCase();
  if (gender)
    draft.gender = /^(women'?s?|female|ladies)$/.test(gender)
      ? "WOMEN"
      : /^(men'?s?|male)$/.test(gender)
        ? "MEN"
        : "UNISEX";
  for (const k of ["price", "salePrice"] as const) {
    const amount = money(data.get(k) || "");
    if (amount) draft[k] = amount;
  }
  const cat = data.get("category") || "";
  const rows = categories.map((c) => ({ ...c, slug: c.slug || "" }));
  const exact = rows.find(
    (c) => cat && (clean(c.name) === clean(cat) || c.slug === cat),
  );
  const hints = [
    /\b(handbags?|bags?|purses?|clutch)\b/i,
    /\b(shoes?|footwear|heels?|sandals?|sneakers?)\b/i,
    /\b(clothing|apparel|dress|dresses|kurta|shirts?)\b/i,
    /\b(home decor|vases?|candles?|cushions?)\b/i,
  ];
  const matches = boutiqueCategories.filter((_, i) =>
    hints[i]!.test(cat || draft.name || ""),
  );
  const found =
    exact ??
    (matches.length === 1 ? matchCategory(rows, matches[0]!) : undefined);
  if (found) draft.categoryId = found.id;
  if (
    !variants.length &&
    ["size", "color", "stock", "variantSku", "threshold"].some((k) =>
      data.has(k),
    )
  ) {
    const sizes = (data.get("size") || "").split(/[,;]/);
    const colors = (data.get("color") || "").split(/[,;]/);
    const stock = data.get("stock") || "";
    if (sizes.length * colors.length <= 50)
      for (const size of sizes)
        for (const color of colors)
          variants.push({
            size: size.trim(),
            color: color.trim(),
            sku:
              sizes.length * colors.length === 1
                ? data.get("variantSku") || ""
                : "",
            stock:
              sizes.length * colors.length === 1 && /^\d{1,6}$/.test(stock)
                ? Number(stock)
                : 0,
            lowStockThreshold: /^\d{1,3}$/.test(data.get("threshold") || "")
              ? Number(data.get("threshold"))
              : 5,
          });
  }
  if (variants.length) draft.variants = variants;
  return draft;
}
