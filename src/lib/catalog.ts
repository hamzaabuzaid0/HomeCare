// Reading the catalogue from the database.
// Every function here runs ONLY on the server (db.ts is "server-only").
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";

/**
 * All products customers can see, in category order.
 *
 * "use cache": Next.js remembers the result instead of asking the database on every page view.
 * cacheLife("hours"): the cached copy is refreshed in the background about once an hour.
 * cacheTag("products"): when the admin edits a product (Phase 7) we'll clear this tag so changes show instantly.
 * Checkout (Phase 6) will always read fresh prices and stock straight from the database, never from this cache.
 */
export async function getActiveProducts() {
  "use cache";
  cacheLife("hours");
  cacheTag("products");

  const products = await db.product.findMany({
    where: { isActive: true },
    orderBy: [{ category: { sortOrder: "asc" } }, { price: "asc" }],
    include: {
      category: { select: { slug: true, nameAr: true, nameEn: true } },
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
    },
  });

  return products.map((p) => ({
    slug: p.slug,
    nameAr: p.nameAr,
    nameEn: p.nameEn,
    price: p.price, // piasters
    stock: p.stock,
    category: p.category,
    imageUrl: p.images[0]?.url ?? "/images/placeholder.svg",
  }));
}

export async function getCategories() {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");

  return db.category.findMany({ orderBy: { sortOrder: "asc" } });
}
