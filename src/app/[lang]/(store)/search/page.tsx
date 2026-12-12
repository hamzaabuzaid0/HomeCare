// Search page: /ar/search?q=مساج
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { fill } from "@/i18n";
import { getDictionary, getLocale } from "@/i18n/server";
import { getActiveProducts, getCategories } from "@/lib/catalog";
import { ProductCard, ProductGrid } from "@/components/product-card";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary();
  // Search result pages shouldn't appear in Google themselves
  return { title: t.search.title, robots: { index: false, follow: true } };
}

/**
 * Make Arabic text comparable: people type "ا" for "أ/إ/آ", "ه" for "ة", "ي" for "ى", and skip diacritics.
 * We "normalize" both the search words and the product text the same way before comparing.
 */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "") // diacritics (tashkeel) and tatweel
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");
}

export default async function SearchPage({ searchParams }: PageProps<"/[lang]/search">) {
  const t = await getDictionary();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">{t.search.title}</h1>
      {/* The search words come from the address, known only when someone visits: wait for them inside Suspense */}
      <Suspense fallback={null}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/[lang]/search">["searchParams"] }) {
  const [locale, t, query, products, categories] = await Promise.all([
    getLocale(),
    getDictionary(),
    searchParams,
    getActiveProducts(),
    getCategories(),
  ]);
  const ar = locale === "ar";
  const raw = (Array.isArray(query.q) ? query.q[0] : query.q ?? "").trim().slice(0, 100);

  if (!raw) return <p className="text-muted">{t.search.empty}</p>;

  // A product matches when EVERY word typed appears somewhere in its names, summaries or category (either language)
  const words = normalize(raw).split(/\s+/).filter(Boolean);
  const results = products.filter((p) => {
    const haystack = normalize(
      [p.nameAr, p.nameEn, p.summaryAr, p.summaryEn, p.category.nameAr, p.category.nameEn, ...p.featuresAr, ...p.featuresEn].join(" "),
    );
    return words.every((w) => haystack.includes(w));
  });

  if (results.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-lg font-semibold">{fill(t.search.noResults, { query: raw })}</p>
        <p className="text-muted">{t.search.hint}</p>
        <ul className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <li key={c.slug}>
              <Link href={`/${locale}/c/${c.slug}`} className="inline-flex min-h-10 items-center rounded-full bg-primary-50 px-4 text-sm font-medium text-primary-800 hover:bg-primary-100">
                {ar ? c.nameAr : c.nameEn}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-muted">{fill(t.search.resultsFor, { count: results.length, query: raw })}</h2>
      <ProductGrid>
        {results.map((p) => (
          <ProductCard
            key={p.slug}
            locale={locale}
            product={{ slug: p.slug, name: ar ? p.nameAr : p.nameEn, price: p.price, imageSrc: p.imageUrl, stock: p.stock }}
          />
        ))}
      </ProductGrid>
    </div>
  );
}
