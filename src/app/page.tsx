// This is the home page. In Next.js, the file src/app/page.tsx becomes the "/" address of the site.
// For now it is a simple placeholder using our design system; the real storefront is built in Phase 4.

import catalog from "../../products/catalog.json";
import { Logo } from "@/components/logo";
import { TrustStrip } from "@/components/trust-strip";
import { Badge } from "@/components/ui/badge";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-8 px-4 py-16 text-center">
      <Logo locale="ar" />
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">أجهزة رعاية منزلية موثوقة — قريبًا</h1>
        <p className="text-muted" dir="ltr" lang="en">
          Home care devices you can trust, coming soon
        </p>
      </div>

      <ul className="flex flex-wrap justify-center gap-2">
        {catalog.categories.map((category) => (
          <li key={category.id}>
            <Badge tone="brand">{category.name_ar}</Badge>
          </li>
        ))}
      </ul>

      <div className="w-full text-start">
        <TrustStrip locale="ar" />
      </div>

      <p className="text-sm text-muted">
        {catalog.products.length} منتجات · {catalog.categories.length} أقسام
      </p>
    </main>
  );
}
