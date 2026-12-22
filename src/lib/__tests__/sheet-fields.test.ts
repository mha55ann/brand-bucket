import { it, expect } from "vitest";
import { sheetFields } from "../sheet-fields";
const categories = [{ id: "bag", name: "Handbags" }];
it("maps supplier details to the draft with PKR in paise", () => {
  expect(
    sheetFields(
      "Product Name: Rose Handbag\nMaterial: Leather\nPrice: PKR 2,549\nColor: Blue\nStock: 12",
      categories,
    ),
  ).toMatchObject({
    name: "Rose Handbag",
    slug: "rose-handbag",
    fabric: "Leather",
    price: 254900,
    categoryId: "bag",
    variants: [{ color: "Blue", stock: 12 }],
  });
});
it("ignores unsafe prices and never imports photos or publishing flags", () => {
  const result = sheetFields(
    "Name: Pink Vase\nPrice: USD 40\nPublished: yes\nSEO Title: Gift vase\nVariant: Large | Pink | 2 | V-1",
    categories,
  );
  expect(result).toEqual({
    name: "Pink Vase",
    slug: "pink-vase",
    seoTitle: "Gift vase",
    variants: [
      {
        size: "Large",
        color: "Pink",
        stock: 2,
        sku: "V-1",
        lowStockThreshold: 5,
      },
    ],
  });
});
it("does not duplicate total stock across sizes", () => {
  expect(
    sheetFields("Sizes: S, M\nStock: 20", []).variants?.map((v) => v.stock),
  ).toEqual([0, 0]);
});
it("reads columns without colons and amounts on a separate line", () => {
  expect(
    sheetFields(
      "Product Name Leather Tote\nCategory Handbags\nPrice 3,200\nSale Price:\nRs. 2900\nSize One Size",
      categories,
    ),
  ).toMatchObject({
    name: "Leather Tote",
    categoryId: "bag",
    price: 320000,
    salePrice: 290000,
    variants: [{ size: "One Size" }],
  });
});

it("maps a formatted supplier message to editable form fields", () => {
  const result = sheetFields(
    `## Basic Information
**Title:** Rose Tote
Product SKU: BB-1
Short description: Pink tote
Full description:
Roomy everyday bag.
Includes a matching pouch.
Category & Attributes
Product Section: Handbags
Material: Leather
Care Instructions: Wipe clean
Regional Pricing
Pakistan price (PKR): 3,000
Sale price (PKR): Rs. 2,549
Variant: Full | Pink | 12 | BB-P
Variant: Full | Blue | 3 | BB-B
SEO
SEO title: Rose tote bag
SEO description: A pink or blue handbag
Tags: leather, tote`,
    categories,
  );
  expect(result).toMatchObject({
    name: "Rose Tote",
    slug: "rose-tote",
    sku: "BB-1",
    shortDescription: "Pink tote",
    description: "Roomy everyday bag.\nIncludes a matching pouch.",
    categoryId: "bag",
    fabric: "Leather",
    careInstructions: "Wipe clean",
    price: 300000,
    salePrice: 254900,
    variants: [
      { sku: "BB-P", stock: 12 },
      { sku: "BB-B", stock: 3 },
    ],
    seoTitle: "Rose tote bag",
    seoDesc: "A pink or blue handbag",
    tags: "leather, tote",
  });
});
it("accepts tab-separated fields and preserves the variant SKU", () => {
  expect(
    sheetFields(
      "Product_Name\tBlue Tote\nColor\tBlue\nVariant SKU\tBB-1\nLow Stock At\t3",
      categories,
    ),
  ).toMatchObject({
    name: "Blue Tote",
    variants: [{ sku: "BB-1", lowStockThreshold: 3, color: "Blue" }],
  });
});

it("reads original and discounted PKR prices separately", () => {
  expect(sheetFields("Original Price: Rs. 23,000\nDiscounted Price: Rs. 18,000", [])).toMatchObject({
    price: 2300000,
    salePrice: 1800000,
  });
});
