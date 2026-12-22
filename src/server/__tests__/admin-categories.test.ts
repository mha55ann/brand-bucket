import { expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { categories, products } from "@/db/schema";
import { adminCategories } from "../admin-categories";
import { listCategories } from "../catalog";
import { boutiqueCategories, matchCategory } from "@/lib/boutique-categories";

vi.mock("@/auth", () => ({ auth: async () => ({ user: { name: "Admin" } }) }));

it("shares the four boutique categories without duplicating existing records", async () => {
  const [bag] = await db
    .insert(categories)
    .values({ name: "Handbags", slug: "bags" })
    .returning();
  const first = await adminCategories();
  const second = await adminCategories();
  expect(second).toHaveLength(first.length);
  expect(
    boutiqueCategories.map((tile) => matchCategory(second, tile)?.name),
  ).toEqual(["Handbags", "Shoes", "Women's Clothing", "Home Decor"]);
  expect(
    second.filter((row) => row.name === "Handbags").map((row) => row.id),
  ).toEqual([bag!.id]);
  const decor = second.find((row) => row.slug === "home-decor")!;
  expect((await listCategories()).some((row) => row.id === decor.id)).toBe(
    false,
  );
  await db
    .insert(products)
    .values({
      name: "Vase",
      description: "Pink",
      slug: "test-vase",
      sku: "TESTVASE",
      price: 50000,
      categoryId: decor.id,
    });
  expect((await listCategories()).some((row) => row.id === decor.id)).toBe(
    true,
  );
  await db.delete(categories).where(eq(categories.slug, "shoes"));
  expect((await adminCategories()).some((row) => row.slug === "shoes")).toBe(
    false,
  );
});
