// Reading the catalogue from the database.
// Every function here runs ONLY on the server (db.ts is "server-only").
//
// "use cache": Next.js remembers the result instead of asking the database on every page view.
// cacheLife("hours"): the cached copy is refreshed in the background about once an hour.
// cacheTag(...): when the admin edits data (Phase 7) we clear the tag so changes show instantly.
// Checkout (Phase 6) will always read fresh prices and stock straight from the database, never from this cache.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

const productInclude = {
  category: { select: { slug: true, nameAr: true, nameEn: true } },
  images: { orderBy: { sortOrder: "asc" } },
} satisfies Prisma.ProductInclude;

type ProductRow = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

function toProduct(p: ProductRow) {
  return {
    slug: p.slug,
    nameAr: p.nameAr,
    nameEn: p.nameEn,
    summaryAr: p.summaryAr,
    summaryEn: p.summaryEn,
    featuresAr: p.featuresAr,
    featuresEn: p.featuresEn,
    specs: (p.specs ?? {}) as Record<string, unknown>,
    price: p.price, // piasters
    stock: p.stock,
    category: p.category,
    images: p.images.map((i) => ({ url: i.url, altAr: i.altAr, altEn: i.altEn })),
    imageUrl: p.images[0]?.url ?? "/images/placeholder.svg",
    updatedAt: p.updatedAt,
  };
}

export type Product = ReturnType<typeof toProduct>;

/** All products customers can see, in category order, cheapest first inside each category. */
export async function getActiveProducts(): Promise<Product[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");

  const products = await db.product.findMany({
    where: { isActive: true },
    orderBy: [{ category: { sortOrder: "asc" } }, { price: "asc" }],
    include: productInclude,
  });
  return products.map(toProduct);
}

export async function getProduct(slug: string): Promise<Product | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("products", `product:${slug}`);

  const product = await db.product.findFirst({ where: { slug, isActive: true }, include: productInclude });
  return product ? toProduct(product) : null;
}

export async function getCategories() {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");

  return db.category.findMany({ orderBy: { sortOrder: "asc" } });
}

export async function getCategory(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");

  return db.category.findUnique({ where: { slug } });
}

/** Delivery fees and times, in the order of the list in prisma/seed.ts. */
export async function getGovernorates() {
  "use cache";
  cacheLife("hours");
  cacheTag("governorates");

  return db.governorate.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } });
}
