import { productColors } from "@/lib/product-colors";
import { z } from "zod";

export const variantInputSchema = z.object({
  id: z.string().optional(), // present when editing an existing variant
  size: z.string().trim().max(30).optional().or(z.literal("")),
  color: z.string().trim().max(30).optional().or(z.literal("")),
  sku: z.string().trim().max(60).optional().default(""),
  originalStock: z.number().int().nonnegative().optional(),
  stock: z.coerce.number().int().min(0).max(1_000_000),
  lowStockThreshold: z.coerce.number().int().min(0).max(1000).default(5),
});

export const imageInputSchema = z.object({
  url: z.string().min(1),
  color: z.string().trim().min(1).max(30).optional(),
  altText: z.string().max(200).optional().or(z.literal("")),
});

export const productInputSchema = z.object({
  name: z.string().trim().min(2).max(160),
  brand: z.string().trim().max(100).optional().or(z.literal("")),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(180)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers and hyphens only"),
  description: z.string().trim().min(10).max(5000),
  shortDescription: z.string().trim().max(300).optional().or(z.literal("")),
  sku: z.string().trim().max(60).optional().default(""),
  gender: z.enum(["WOMEN", "MEN", "UNISEX"]),
  collection: z.string().trim().max(60).optional().or(z.literal("")),
  markets: z.array(z.enum(["PK", "UK", "US"])).min(1, "Select at least one market").default(["PK"]),
  fabric: z.string().trim().max(200).optional().or(z.literal("")),
  careInstructions: z.string().trim().max(1000).optional().or(z.literal("")),
  price: z.coerce.number().int().min(1, "Enter a valid PKR price").max(100_000_000),
  regionalPrices: z.object({
    UK: z.object({ price: z.coerce.number().int().min(1).max(100_000_000), salePrice: z.coerce.number().int().min(0).max(100_000_000).optional() }).optional(),
    US: z.object({ price: z.coerce.number().int().min(1).max(100_000_000), salePrice: z.coerce.number().int().min(0).max(100_000_000).optional() }).optional(),
  }).default({}),
  salePrice: z.coerce.number().int().min(1, "Discounted price must be above zero").max(100_000_000).optional(),
  categoryId: z.string().min(1, "Select a category"),
  tags: z.string().trim().max(300).optional().or(z.literal("")),
  seoTitle: z.string().trim().max(200).optional().or(z.literal("")),
  seoDesc: z.string().trim().max(300).optional().or(z.literal("")),
  isFeatured: z.boolean().default(false),
  isTrending: z.boolean().default(false),
  isBestseller: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isPublished: z.boolean().default(true),
  images: z.array(imageInputSchema).max(12).default([]),
  variants: z.array(variantInputSchema).min(1, "Add at least one size/color variant"),
}).superRefine((data, ctx) => {
  const colors = new Set(data.variants.flatMap(v => productColors(v.color)));
  data.images.forEach((image, index) => {
    if (image.color && !colors.has(image.color)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["images", index, "color"], message: "Choose a color from the product variants." });
    }
  });
  if (data.markets.includes("UK") && !data.regionalPrices.UK) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["regionalPrices", "UK"], message: "Add a GBP price before enabling the UK market" });
  }
  if (data.markets.includes("US") && !data.regionalPrices.US) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["regionalPrices", "US"], message: "Add a USD price before enabling the US market" });
  }
  for (const code of ["UK", "US"] as const) {
    const regional = data.regionalPrices[code];
    if (regional?.salePrice != null && regional.salePrice > 0 && regional.salePrice >= regional.price) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["regionalPrices", code, "salePrice"], message: "Sale price must be lower than regular price" });
    }
  }
  if (data.salePrice != null && data.salePrice > 0 && data.salePrice >= data.price) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["salePrice"], message: "Discounted price must be lower than the original price" });
  }
});

export type ProductInput = z.infer<typeof productInputSchema>;

