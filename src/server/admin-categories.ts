import { auth } from "@/auth";
import { db } from "@/db/client";
import { auditLogs, categories } from "@/db/schema";
import { boutiqueCategories, matchCategory } from "@/lib/boutique-categories";
import { asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";

const setupId = "boutique-categories-v1";
const readCategories = () =>
  db.select().from(categories).orderBy(asc(categories.sortOrder));

export async function adminCategories() {
  const session = await auth();
  if (!session?.user) redirect("/admin/login");
  const [rows, setup] = await Promise.all([
    readCategories(),
    db.query.auditLogs.findFirst({ where: eq(auditLogs.id, setupId) }),
  ]);
  // Run once so later admin renames, deletions and visibility changes are respected.
  if (setup) return rows;
  const missing = boutiqueCategories.flatMap((tile, sortOrder) =>
    matchCategory(rows, tile)
      ? []
      : [{ name: tile.name, slug: tile.slug, sortOrder }],
  );
  const record = db
    .insert(auditLogs)
    .values({
      id: setupId,
      action: "category.defaults",
      entity: "category",
      metadata: JSON.stringify({ slugs: missing.map((row) => row.slug) }),
    })
    .onConflictDoNothing();
  if (!missing.length) {
    await record;
    return rows;
  }
  await db.batch([
    db.insert(categories).values(missing).onConflictDoNothing(),
    record,
  ]);
  return readCategories();
}
