export const boutiqueCategories = [
  {
    name: "Handbags",
    slug: "handbags",
    aliases: ["bags", "handbag", "purses"],
    position: "left top",
  },
  {
    name: "Shoes",
    slug: "shoes",
    aliases: ["footwear", "heels", "sandals"],
    position: "right top",
  },
  {
    name: "Women's Clothing",
    slug: "womens-clothing",
    aliases: ["clothing", "women-clothing", "womens-wear", "womens-apparel"],
    position: "right bottom",
  },
  {
    name: "Home Decor",
    slug: "home-decor",
    aliases: ["decor", "homedecor", "home-decoration"],
    position: "center",
    photo: "/boutique/home-decor.webp",
  },
];

function key(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-");
}

export function matchCategory<T extends { slug: string; name: string }>(
  rows: T[],
  tile: (typeof boutiqueCategories)[number],
) {
  return (
    rows.find((row) => row.slug === tile.slug) ??
    rows.find((row) =>
      [tile.slug, ...tile.aliases].some(
        (alias) => alias === key(row.name) || alias === key(row.slug),
      ),
    )
  );
}
