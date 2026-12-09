// Product page: /ar/p/baby-nasal-aspirator, /en/p/portable-water-flosser …
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fill, type Dictionary, type Locale } from "@/i18n";
import { getDictionary, getLocale } from "@/i18n/server";
import { getActiveProducts, getProduct } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { siteUrl, whatsappLink } from "@/lib/site";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { ProductCard, ProductGrid } from "@/components/product-card";
import { TrustStrip } from "@/components/trust-strip";
import { Badge } from "@/components/ui/badge";
import { WhatsAppIcon } from "@/components/whatsapp-button";

// Every real page is built ahead of time (generateStaticParams), so those open instantly.
// Only unknown addresses (a removed product, a typo) are checked on the server first:
// waiting for that check lets us answer with a real "404 Not Found" status, which Google needs.
export const instant = false;

export async function generateStaticParams() {
  const products = await getActiveProducts();
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/p/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const [locale, product] = await Promise.all([getLocale(), getProduct(slug)]);
  if (!product) return {};
  const ar = locale === "ar";
  const title = ar ? product.nameAr : product.nameEn;
  const description = ar ? product.summaryAr : product.summaryEn;
  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}/p/${slug}`,
      languages: { ar: `/ar/p/${slug}`, en: `/en/p/${slug}` },
    },
    // How the link looks when shared on WhatsApp / Facebook
    openGraph: { title, description, images: [product.imageUrl], type: "website" },
  };
}

/** Turn one spec like ["weight_g", 750] into a readable row: ["Weight", "750 g"]. Unconfirmed values are hidden. */
function specRows(specs: Record<string, unknown>, t: Dictionary["specs"]): [string, string][] {
  const labels = t.labels as Record<string, string>;
  const unitFor = (key: string) =>
    key.endsWith("_g") ? t.units.g : key.endsWith("_ml") ? t.units.ml : key.endsWith("_c") ? t.units.c : key.endsWith("_cm") ? t.units.cm : "";

  return Object.entries(specs).flatMap(([key, value]): [string, string][] => {
    let text: string;
    if (typeof value === "boolean") text = value ? t.yes : t.no;
    else if (Array.isArray(value)) text = value.join(" / ");
    else text = String(value);
    if (text.includes("to confirm")) return [];
    const unit = unitFor(key);
    return [[labels[key] ?? key, unit ? `${text} ${unit}` : text]];
  });
}

export default async function ProductPage({ params }: PageProps<"/[lang]/p/[slug]">) {
  const { slug } = await params;
  const [locale, t, product, all] = await Promise.all([getLocale(), getDictionary(), getProduct(slug), getActiveProducts()]);
  if (!product) notFound();

  const ar = locale === "ar";
  const name = ar ? product.nameAr : product.nameEn;
  const features = ar ? product.featuresAr : product.featuresEn;
  const specs = specRows(product.specs, t.specs);
  const inStock = product.stock > 0;
  const url = `${siteUrl}/${locale}/p/${product.slug}`;
  const related = all.filter((p) => p.category.slug === product.category.slug && p.slug !== product.slug).slice(0, 4);

  return (
    <div className="flex flex-col gap-10">
      <ProductJsonLd locale={locale} product={product} url={url} />

      {/* Breadcrumb: Home › Category › Product */}
      <nav aria-label="breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link href={`/${locale}`} className="hover:underline">{t.nav.home}</Link>
          </li>
          <li aria-hidden="true">›</li>
          <li>
            <Link href={`/${locale}/c/${product.category.slug}`} className="hover:underline">
              {ar ? product.category.nameAr : product.category.nameEn}
            </Link>
          </li>
          <li aria-hidden="true">›</li>
          <li aria-current="page" className="text-ink">{name}</li>
        </ol>
      </nav>

      <div className="grid gap-8 md:grid-cols-2">
        <div className="relative aspect-square overflow-hidden rounded-card bg-white shadow-card">
          <Image
            src={product.imageUrl}
            alt={(ar ? product.images[0]?.altAr : product.images[0]?.altEn) || name}
            fill
            priority
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-contain p-4"
          />
        </div>

        <div className="flex flex-col gap-4">
          <h1 className="text-2xl font-bold leading-snug sm:text-3xl">{name}</h1>
          <p className="text-muted">{ar ? product.summaryAr : product.summaryEn}</p>

          <div className="flex flex-wrap items-center gap-3">
            <p className="text-3xl font-bold text-primary-800">{formatPrice(product.price, locale)}</p>
            {inStock ? (
              product.stock <= 5 ? (
                <Badge tone="warning">{fill(t.product.lowStock, { count: product.stock })}</Badge>
              ) : (
                <Badge tone="success">{t.product.inStock}</Badge>
              )
            ) : (
              <Badge tone="neutral">{t.product.outOfStock}</Badge>
            )}
          </div>
          <p className="-mt-2 text-sm text-muted">
            {t.product.vatIncluded} · {t.product.codAvailable}
          </p>

          <AddToCartButton
            size="lg"
            slug={product.slug}
            stock={product.stock}
            cartHref={`/${locale}/cart`}
            labels={{
              add: t.product.addToCart,
              out: t.product.outOfStock,
              added: t.cart.added,
              view: t.cart.view,
              max: fill(t.cart.maxReached, { max: Math.min(5, product.stock) }),
            }}
          />

          <a
            href={whatsappLink(fill(t.whatsapp.product, { name, url }))}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-control border-2 border-[#1f7a4d] px-4 font-semibold text-[#1f7a4d] hover:bg-[#1f7a4d]/5"
          >
            <WhatsAppIcon className="size-5" />
            {t.product.askWhatsApp}
          </a>

          {features.length > 0 && (
            <section aria-labelledby="features-title" className="flex flex-col gap-2 pt-2">
              <h2 id="features-title" className="text-lg font-bold">{t.product.features}</h2>
              <ul className="flex flex-col gap-1.5">
                {features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span aria-hidden="true" className="text-primary-600">✓</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {specs.length > 0 && (
            <section aria-labelledby="specs-title" className="flex flex-col gap-2">
              <h2 id="specs-title" className="text-lg font-bold">{t.product.specs}</h2>
              <dl className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
                {specs.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-2 gap-2 px-4 py-2 text-sm">
                    <dt className="text-muted">{label}</dt>
                    <dd className="font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      </div>

      <TrustStrip locale={locale} />

      {related.length > 0 && (
        <section aria-labelledby="related-title" className="flex flex-col gap-4">
          <h2 id="related-title" className="text-xl font-bold">{t.product.related}</h2>
          <ProductGrid>
            {related.map((p) => (
              <ProductCard
                key={p.slug}
                locale={locale}
                product={{ slug: p.slug, name: ar ? p.nameAr : p.nameEn, price: p.price, imageSrc: p.imageUrl, stock: p.stock }}
              />
            ))}
          </ProductGrid>
        </section>
      )}
    </div>
  );
}

/**
 * Structured data for Google: tells search engines "this is a product, this is its price, it's in stock".
 * That's what makes the price and availability appear directly in Google results.
 */
function ProductJsonLd({ locale, product, url }: { locale: Locale; product: NonNullable<Awaited<ReturnType<typeof getProduct>>>; url: string }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: locale === "ar" ? product.nameAr : product.nameEn,
    description: locale === "ar" ? product.summaryAr : product.summaryEn,
    image: [`${siteUrl}${product.imageUrl}`],
    sku: product.slug,
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "EGP",
      price: (product.price / 100).toFixed(2),
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };
  // "<" is escaped so text from the database can never close the <script> tag early
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
