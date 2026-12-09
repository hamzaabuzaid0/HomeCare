// Cart: a placeholder until Phase 6 (cart & checkout), so the cart icon in the header doesn't lead to an error page.
import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary, getLocale } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary();
  return { title: t.cart.title, robots: { index: false } };
}

export default async function CartPage() {
  const [locale, t] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-12 text-center">
      <span className="text-5xl" aria-hidden="true">🛒</span>
      <h1 className="text-2xl font-bold">{t.cart.title}</h1>
      <p className="text-muted">{t.cart.soon}</p>
      <Link href={`/${locale}`} className="inline-flex min-h-12 items-center rounded-control bg-primary-700 px-6 font-semibold text-white hover:bg-primary-800">
        {t.cart.continue}
      </Link>
    </div>
  );
}
