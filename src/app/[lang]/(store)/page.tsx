// Home page: /ar and /en
import Image from "next/image";
import Link from "next/link";
import { getDictionary, getLocale } from "@/i18n/server";
import { getActiveProducts, getCategories } from "@/lib/catalog";
import { ProductCard, ProductGrid } from "@/components/product-card";
import { TrustStrip } from "@/components/trust-strip";

export default async function HomePage() {
  const [locale, t, categories, products] = await Promise.all([
    getLocale(),
    getDictionary(),
    getCategories(),
    getActiveProducts(),
  ]);
  const ar = locale === "ar";

  // One photo per category for the category tiles: the first product found in it
  const categoryImage = (slug: string) => products.find((p) => p.category.slug === slug)?.imageUrl;

  return (
    <div className="flex flex-col gap-10">
      {/* Hero */}
      <section className="flex flex-col gap-4 rounded-card bg-primary-50 px-6 py-10 text-center sm:py-14">
        <h1 className="text-3xl font-bold leading-tight text-primary-900 sm:text-4xl">{t.home.heroTitle}</h1>
        <p className="mx-auto max-w-xl text-muted">{t.home.heroText}</p>
        <div>
          <Link
            href="#products"
            className="inline-flex min-h-12 items-center rounded-control bg-primary-700 px-6 font-semibold text-white hover:bg-primary-800"
          >
            {t.home.heroCta}
          </Link>
        </div>
      </section>

      <TrustStrip locale={locale} />

      {/* Categories */}
      <section aria-labelledby="categories-title" className="flex flex-col gap-4">
        <h2 id="categories-title" className="text-xl font-bold">
          {t.home.categoriesTitle}
        </h2>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {categories.map((c) => {
            const image = categoryImage(c.slug);
            return (
              <li key={c.slug}>
                <Link
                  href={`/${locale}/c/${c.slug}`}
                  className="flex flex-col overflow-hidden rounded-card bg-surface shadow-card hover:ring-2 hover:ring-primary-200"
                >
                  <span className="relative block aspect-[4/3] bg-white">
                    {image && <Image src={image} alt="" fill sizes="(min-width: 768px) 25vw, 50vw" className="object-contain p-2" />}
                  </span>
                  <span className="p-3 text-center font-semibold">{ar ? c.nameAr : c.nameEn}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* All products */}
      <section id="products" aria-labelledby="products-title" className="flex scroll-mt-40 flex-col gap-4">
        <h2 id="products-title" className="text-xl font-bold">
          {t.home.productsTitle}
        </h2>
        <ProductGrid>
          {products.map((p) => (
            <ProductCard
              key={p.slug}
              locale={locale}
              product={{ slug: p.slug, name: ar ? p.nameAr : p.nameEn, price: p.price, imageSrc: p.imageUrl, stock: p.stock }}
            />
          ))}
        </ProductGrid>
      </section>
    </div>
  );
}
