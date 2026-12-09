import Link from "next/link";
import { Suspense } from "react";
import { getCategories } from "@/lib/catalog";
import { getDictionary, getLocale } from "@/i18n/server";
import { CartCount } from "@/components/cart-count";
import { LanguageSwitch } from "@/components/language-switch";
import { Logo } from "@/components/logo";

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6" />
      <circle cx="10" cy="20" r="1.3" />
      <circle cx="17" cy="20" r="1.3" />
    </svg>
  );
}

export async function SiteHeader() {
  const [locale, t, categories] = await Promise.all([getLocale(), getDictionary(), getCategories()]);

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <Link href={`/${locale}`} aria-label={t.nav.home}>
            <Logo locale={locale} />
          </Link>

          {/* Search: a normal form that sends ?q=… to the search page. Works even without JavaScript. */}
          <form action={`/${locale}/search`} role="search" className="hidden flex-1 md:flex md:max-w-md">
            <SearchField placeholder={t.nav.search} button={t.nav.searchButton} />
          </form>

          <div className="flex items-center gap-1">
            {/* The switch reads the current address, which on some pages is only known at visit time.
                Until then, a plain link to the other language's home page stands in. */}
            <Suspense
              fallback={
                <Link href={`/${locale === "ar" ? "en" : "ar"}`} className="inline-flex min-h-11 items-center rounded-control px-3 text-sm font-semibold text-primary-700">
                  {t.nav.otherLanguage}
                </Link>
              }
            >
              <LanguageSwitch locale={locale} label={t.nav.otherLanguage} ariaLabel={t.nav.otherLanguageLabel} />
            </Suspense>
            <Link
              href={`/${locale}/cart`}
              className="relative inline-flex size-11 items-center justify-center rounded-control text-ink hover:bg-primary-50"
              aria-label={t.nav.cart}
            >
              <CartIcon />
              <CartCount />
            </Link>
          </div>
        </div>

        <form action={`/${locale}/search`} role="search" className="flex md:hidden">
          <SearchField placeholder={t.nav.search} button={t.nav.searchButton} />
        </form>

        <nav aria-label={t.nav.categories} className="-mx-4 overflow-x-auto px-4">
          <ul className="flex gap-2 whitespace-nowrap">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/${locale}/c/${c.slug}`}
                  className="inline-flex min-h-10 items-center rounded-full bg-primary-50 px-4 text-sm font-medium text-primary-800 hover:bg-primary-100"
                >
                  {locale === "ar" ? c.nameAr : c.nameEn}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

function SearchField({ placeholder, button }: { placeholder: string; button: string }) {
  return (
    <div className="flex w-full items-center rounded-control border-2 border-line bg-surface focus-within:border-primary-600">
      <input
        type="search"
        name="q"
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-h-11 w-full bg-transparent px-3 text-base placeholder:text-muted focus:outline-none"
      />
      <button type="submit" aria-label={button} className="inline-flex size-11 shrink-0 items-center justify-center text-muted hover:text-primary-700">
        <SearchIcon />
      </button>
    </div>
  );
}
