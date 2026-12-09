// Home page (temporary). The products now come from the PostgreSQL database, not from catalog.json.
// The real storefront with /ar and /en pages is built in Phase 4.

import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { ProductCard } from "@/components/product-card";
import { TrustStrip } from "@/components/trust-strip";
import { Badge } from "@/components/ui/badge";
import { getActiveProducts, getCategories } from "@/lib/catalog";

async function CategoryList() {
  const categories = await getCategories();
  return (
    <ul className="flex flex-wrap justify-center gap-2">
      {categories.map((category) => (
        <li key={category.id}>
          <Badge tone="brand">{category.nameAr}</Badge>
        </li>
      ))}
    </ul>
  );
}

async function ProductGrid() {
  const products = await getActiveProducts();
  return (
    <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((p) => (
        <ProductCard
          key={p.slug}
          locale="ar"
          product={{ slug: p.slug, name: p.nameAr, price: p.price, imageSrc: p.imageUrl, inStock: p.stock > 0 }}
        />
      ))}
    </div>
  );
}

function GridSkeleton() {
  return (
    <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="aspect-[3/4] animate-pulse rounded-card bg-line" />
      ))}
    </div>
  );
}

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center gap-8 px-4 py-12 text-center">
      <Logo locale="ar" />
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">أجهزة رعاية منزلية موثوقة</h1>
        <p className="text-muted" dir="ltr" lang="en">
          Home care devices you can trust (demo store, products loaded from the database)
        </p>
      </div>

      <Suspense fallback={null}>
        <CategoryList />
      </Suspense>

      <div className="w-full text-start">
        <TrustStrip locale="ar" />
      </div>

      <Suspense fallback={<GridSkeleton />}>
        <ProductGrid />
      </Suspense>
    </main>
  );
}
