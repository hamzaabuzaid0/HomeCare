// Category page: /ar/c/mother-baby, /en/c/massage-pain-relief …
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { fill } from "@/i18n";
import { getDictionary, getLocale } from "@/i18n/server";
import { getActiveProducts, getCategories, getCategory } from "@/lib/catalog";
import { ProductCard, ProductGrid } from "@/components/product-card";

// Build every category page ahead of time (for both languages).
// Every real page is built ahead of time (generateStaticParams), so those open instantly.
// Only unknown addresses (a removed product, a typo) are checked on the server first:
// waiting for that check lets us answer with a real "404 Not Found" status, which Google needs.
export const instant = false;

export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/c/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const [locale, category] = await Promise.all([getLocale(), getCategory(slug)]);
  if (!category) return {};
  return {
    title: locale === "ar" ? category.nameAr : category.nameEn,
    alternates: { languages: { ar: `/ar/c/${slug}`, en: `/en/c/${slug}` } },
  };
}

const SORTS = ["featured", "price-asc", "price-desc"] as const;
type Sort = (typeof SORTS)[number];

export default async function CategoryPage({ params, searchParams }: PageProps<"/[lang]/c/[slug]">) {
  const { slug } = await params;
  const [locale, t, category, all] = await Promise.all([getLocale(), getDictionary(), getCategory(slug), getActiveProducts()]);
  if (!category) notFound();

  const products = all.filter((p) => p.category.slug === slug);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{locale === "ar" ? category.nameAr : category.nameEn}</h1>
        <p className="text-muted">{fill(t.category.count, { count: products.length })}</p>
      </div>

      {/* The sort order comes from the address (?sort=price-asc), which is only known when someone visits.
          Suspense lets the rest of the page be ready instantly while this part is filled in. */}
      <Suspense fallback={<ProductGrid>{null}</ProductGrid>}>
        <SortedProducts products={products} searchParams={searchParams} slug={slug} />
      </Suspense>
    </div>
  );
}

async function SortedProducts({
  products,
  searchParams,
  slug,
}: {
  products: Awaited<ReturnType<typeof getActiveProducts>>;
  searchParams: PageProps<"/[lang]/c/[slug]">["searchParams"];
  slug: string;
}) {
  const [locale, t, query] = await Promise.all([getLocale(), getDictionary(), searchParams]);
  const sort: Sort = SORTS.includes(query.sort as Sort) ? (query.sort as Sort) : "featured";

  const sorted = [...products];
  if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
  if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);

  const labels: Record<Sort, string> = {
    featured: t.category.sortFeatured,
    "price-asc": t.category.sortPriceAsc,
    "price-desc": t.category.sortPriceDesc,
  };

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label={t.category.sortLabel} className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">{t.category.sortLabel}:</span>
        {SORTS.map((s) => (
          <Link
            key={s}
            href={s === "featured" ? `/${locale}/c/${slug}` : `/${locale}/c/${slug}?sort=${s}`}
            aria-current={s === sort ? "page" : undefined}
            className="inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm aria-[current=page]:border-primary-700 aria-[current=page]:bg-primary-50 aria-[current=page]:font-semibold aria-[current=page]:text-primary-800"
          >
            {labels[s]}
          </Link>
        ))}
      </nav>
      <h2 className="sr-only">{t.home.productsTitle}</h2>
      <ProductGrid>
        {sorted.map((p) => (
          <ProductCard
            key={p.slug}
            locale={locale}
            product={{
              slug: p.slug,
              name: locale === "ar" ? p.nameAr : p.nameEn,
              price: p.price,
              imageSrc: p.imageUrl,
              stock: p.stock,
            }}
          />
        ))}
      </ProductGrid>
    </div>
  );
}
