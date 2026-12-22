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
