"use client";
// Cart page content. The product list (names, prices, stock) comes from the server;
// what's IN the cart comes from this browser. We match them up here.

import Image from "next/image";
import Link from "next/link";
import { cart, MAX_PER_ITEM, useCart } from "@/lib/cart";
import { formatPrice, type Locale } from "@/lib/format";
import type { Dictionary } from "@/i18n";
import { fill } from "@/i18n";

export type CartProduct = { slug: string; name: string; price: number; stock: number; imageUrl: string };

/** Join the cart (slugs + quantities) with real product data. Lines for removed products are kept, flagged. */
export function useCartLines(products: CartProduct[]) {
  const lines = useCart();
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const rows = lines.map((l) => ({ ...l, product: bySlug.get(l.slug) }));
  const subtotal = rows.reduce((sum, r) => sum + (r.product ? r.product.price * r.quantity : 0), 0);
  const problems = rows.some((r) => !r.product || r.quantity > r.product.stock);
  return { rows, subtotal, problems, count: lines.length };
}

export function CartView({ products, locale, t }: { products: CartProduct[]; locale: Locale; t: Dictionary["cart"] }) {
  const { rows, subtotal, problems, count } = useCartLines(products);

  if (count === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-12 text-center">
        <span className="text-5xl" aria-hidden="true">🛒</span>
        <p className="text-lg">{t.empty}</p>
        <Link href={`/${locale}`} className="inline-flex min-h-12 items-center rounded-control bg-primary-700 px-6 font-semibold text-white hover:bg-primary-800">
          {t.continue}
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <ul className="flex flex-col gap-3">
        {rows.map(({ slug, quantity, product }) => (
          <li key={slug} className="flex gap-3 rounded-card bg-surface p-3 shadow-card">
            <div className="relative size-20 shrink-0 overflow-hidden rounded-control bg-white">
              {product && <Image src={product.imageUrl} alt="" fill sizes="80px" className="object-contain p-1" />}
            </div>
            <div className="flex flex-1 flex-col gap-2">
              {product ? (
                <Link href={`/${locale}/p/${slug}`} className="text-sm font-semibold hover:underline">
                  {product.name}
                </Link>
              ) : (
                <p className="text-sm text-danger">{t.unavailable}</p>
              )}
              {product && <p className="font-bold text-primary-800">{formatPrice(product.price * quantity, locale)}</p>}
              {product && quantity > product.stock && (
                <p className="text-xs text-danger">{fill(t.onlyLeft, { count: product.stock })}</p>
              )}
              <div className="flex items-center justify-between gap-2">
                {product ? (
                  <QuantityStepper
                    quantity={quantity}
                    max={Math.min(MAX_PER_ITEM, product.stock)}
                    onChange={(q) => cart.setQuantity(slug, q)}
                    labels={{ decrease: t.decrease, increase: t.increase }}
                  />
                ) : (
                  <span />
                )}
                <button type="button" onClick={() => cart.remove(slug)} className="min-h-10 px-2 text-sm text-muted underline hover:text-danger">
                  {t.remove}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <aside className="flex h-fit flex-col gap-3 rounded-card bg-surface p-4 shadow-card lg:sticky lg:top-40">
        <div className="flex justify-between text-lg font-bold">
          <span>{t.subtotal}</span>
          <span>{formatPrice(subtotal, locale)}</span>
        </div>
        <p className="text-sm text-muted">{t.deliveryNote}</p>
        {problems ? (
          <span className="inline-flex min-h-12 items-center justify-center rounded-control bg-line px-6 font-semibold text-muted">{t.checkout}</span>
        ) : (
          <Link href={`/${locale}/checkout`} className="inline-flex min-h-12 items-center justify-center rounded-control bg-primary-700 px-6 font-semibold text-white hover:bg-primary-800">
            {t.checkout}
          </Link>
        )}
        <Link href={`/${locale}`} className="text-center text-sm text-primary-700 underline">
          {t.continue}
        </Link>
      </aside>
    </div>
  );
}

function QuantityStepper({
  quantity,
  max,
  onChange,
  labels,
}: {
  quantity: number;
  max: number;
  onChange: (q: number) => void;
  labels: { decrease: string; increase: string };
}) {
  const btn = "inline-flex size-10 items-center justify-center text-lg font-bold text-primary-800 disabled:text-line";
  return (
    <div className="inline-flex items-center rounded-control border border-line">
      <button type="button" className={btn} aria-label={labels.decrease} onClick={() => onChange(quantity - 1)}>
        −
      </button>
      <span className="min-w-8 text-center font-semibold" aria-live="polite">
        {quantity}
      </span>
      <button type="button" className={btn} aria-label={labels.increase} disabled={quantity >= max} onClick={() => onChange(quantity + 1)}>
        +
      </button>
    </div>
  );
}
