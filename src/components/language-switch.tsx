"use client";
// "use client" = this component runs in the browser too, because it needs to know the current address.

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n";

/** Links to the same page in the other language: /ar/p/x ↔ /en/p/x */
export function LanguageSwitch({ locale, label, ariaLabel }: { locale: Locale; label: string; ariaLabel: string }) {
  const pathname = usePathname() ?? `/${locale}`;
  const other: Locale = locale === "ar" ? "en" : "ar";
  const target = pathname.replace(/^\/(ar|en)(?=\/|$)/, `/${other}`);

  return (
    <Link
      href={target}
      hrefLang={other}
      lang={other}
      // The visible word stays part of the spoken name, so "click العربية" works for voice control too
      aria-label={`${label} (${ariaLabel})`}
      // Remember the choice for a year, so "/" sends the visitor to this language next time
      onClick={() => {
        document.cookie = `locale=${other}; path=/; max-age=31536000; samesite=lax`;
      }}
      className="inline-flex min-h-11 items-center rounded-control px-3 text-sm font-semibold text-primary-700 hover:bg-primary-50"
    >
      {label}
    </Link>
  );
}
