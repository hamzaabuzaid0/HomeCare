import Image from "next/image";
import Link from "next/link";
import { dictionaries, fill, type Locale } from "@/i18n";
import { formatPrice } from "@/lib/format";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { Badge } from "@/components/ui/badge";

export type ProductCardData = {
  slug: string;
  name: string;
  price: number; // piasters
  imageSrc: string;
  stock: number;
  badge?: string;
};

/** One product in a grid: photo and name link to the product page; the button adds to cart. */
export function ProductCard({ product, locale }: { product: ProductCardData; locale: Locale }) {
  const t = dictionaries[locale].product;
  const c = dictionaries[locale].cart;
  const href = `/${locale}/p/${product.slug}`;
  const inStock = product.stock > 0;

  return (
    <article className="flex flex-col overflow-hidden rounded-card bg-surface shadow-card">
      <Link href={href} className="relative block aspect-square bg-white" tabIndex={-1} aria-hidden="true">
        <Image src={product.imageSrc} alt="" fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-contain p-2" />
        {product.badge && (
          <span className="absolute start-2 top-2">
            <Badge tone="accent">{product.badge}</Badge>
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug">
          <Link href={href} className="hover:text-primary-700 hover:underline">
            {product.name}
          </Link>
        </h3>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-1">
          <p className="text-lg font-bold text-primary-800">{formatPrice(product.price, locale)}</p>
          {inStock && product.stock <= 5 && <Badge tone="warning">{fill(t.lowStock, { count: product.stock })}</Badge>}
        </div>
        <AddToCartButton
          slug={product.slug}
          stock={product.stock}
          cartHref={`/${locale}/cart`}
          labels={{ add: t.addToCart, out: t.outOfStock, added: c.added, view: c.view, max: fill(c.maxReached, { max: Math.min(5, product.stock) }) }}
        />
      </div>
    </article>
  );
}

export function ProductGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{children}</div>;
}
