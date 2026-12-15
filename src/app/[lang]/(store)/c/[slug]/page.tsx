// Category page: /ar/c/mother-baby, /en/c/massage-pain-relief …
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fill } from "@/i18n";
import { getDictionary, getLocale } from "@/i18n/server";
import { getActiveProducts, getCategories, getCategory } from "@/lib/catalog";
import { ProductCard, ProductGrid } from "@/components/product-card";
import { SortedCards, SortNav, SortProvider, type Sort } from "@/components/product-sort";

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

// This page does NOT read the address's "?sort=…" on the server. That keeps it fully ready-made:
// the server builds it once, and every visitor gets the same copy. Sorting happens in the browser
// (see components/product-sort.tsx). Before this, the server rebuilt the page for every visitor,
// and the load test showed category pages taking about 5 seconds with 200 shoppers at once.
export default async function CategoryPage({ params }: PageProps<"/[lang]/c/[slug]">) {
  const { slug } = await params;
  const [locale, t, category, all] = await Promise.all([getLocale(), getDictionary(), getCategory(slug), getActiveProducts()]);
  if (!category) notFound();

  const products = all.filter((p) => p.category.slug === slug);
  const labels: Record<Sort, string> = {
    featured: t.category.sortFeatured,
    "price-asc": t.category.sortPriceAsc,
    "price-desc": t.category.sortPriceDesc,
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{locale === "ar" ? category.nameAr : category.nameEn}</h1>
        <p className="text-muted">{fill(t.category.count, { count: products.length })}</p>
      </div>

      <SortProvider>
        <div className="flex flex-col gap-4">
          <SortNav label={t.category.sortLabel} labels={labels} basePath={`/${locale}/c/${slug}`} />
          <h2 className="sr-only">{t.home.productsTitle}</h2>
          <ProductGrid>
            <SortedCards
              items={products.map((p) => ({
                key: p.slug,
                price: p.price,
                card: (
                  <ProductCard
                    locale={locale}
                    product={{
                      slug: p.slug,
                      name: locale === "ar" ? p.nameAr : p.nameEn,
                      price: p.price,
                      imageSrc: p.imageUrl,
                      stock: p.stock,
                    }}
                  />
                ),
              }))}
            />
          </ProductGrid>
        </div>
      </SortProvider>
    </div>
  );
}
