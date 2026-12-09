// This is the home page. In Next.js, the file src/app/page.tsx becomes the "/" address of the site.
// For now it is a simple placeholder; the real storefront is built in Phase 4.

import catalog from "../../products/catalog.json";

export default function Home() {
  const productCount = catalog.products.length;

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-24 text-center">
      <h1 className="text-4xl font-bold tracking-tight">HomeCare</h1>

      <p className="text-xl" dir="rtl" lang="ar">
        متجر أجهزة الرعاية المنزلية — قريبًا
      </p>
      <p className="text-xl">Home care devices store, coming soon</p>

      <p className="text-zinc-500">
        {productCount} products · {catalog.categories.length} categories in the catalogue
      </p>

      <ul className="flex flex-wrap justify-center gap-2">
        {catalog.categories.map((category) => (
          <li key={category.id} className="rounded-full border px-4 py-1 text-sm">
            {category.name_en} · <span lang="ar">{category.name_ar}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
