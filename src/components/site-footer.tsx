import Link from "next/link";
import { fill } from "@/i18n";
import { getDictionary, getLocale } from "@/i18n/server";
import { getCategories } from "@/lib/catalog";
import { whatsappLink } from "@/lib/site";
import { Logo } from "@/components/logo";

export async function SiteFooter() {
  const [locale, t, categories] = await Promise.all([getLocale(), getDictionary(), getCategories()]);
  const linkClass = "text-sm text-muted hover:text-primary-700 hover:underline";

  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-3">
          <Logo locale={locale} />
          <p className="text-sm text-muted">{t.meta.description}</p>
        </div>

        <nav aria-label={t.footer.shop} className="flex flex-col gap-2">
          <h2 className="font-semibold">{t.footer.shop}</h2>
          {categories.map((c) => (
            <Link key={c.slug} href={`/${locale}/c/${c.slug}`} className={linkClass}>
              {locale === "ar" ? c.nameAr : c.nameEn}
            </Link>
          ))}
        </nav>

        <nav aria-label={t.footer.help} className="flex flex-col gap-2">
          <h2 className="font-semibold">{t.footer.help}</h2>
          {(["delivery", "returns", "faq", "contact"] as const).map((p) => (
            <Link key={p} href={`/${locale}/${p}`} className={linkClass}>
              {t.footer[p]}
            </Link>
          ))}
          <a href={whatsappLink(t.whatsapp.general)} target="_blank" rel="noopener noreferrer" className={linkClass}>
            {t.footer.whatsapp}
          </a>
        </nav>

        <div className="flex flex-col gap-2">
          <h2 className="font-semibold">{t.footer.payments}</h2>
          <p className="text-sm text-muted">{t.footer.paymentMethods}</p>
        </div>
      </div>
      <div className="flex flex-col items-center gap-3 border-t border-line px-4 py-4">
        <nav aria-label={t.footer.legal} className="flex flex-wrap justify-center gap-x-5 gap-y-2">
          {(["about", "privacy", "terms", "medical"] as const).map((p) => (
            <Link key={p} href={`/${locale}/${p}`} className="text-xs text-muted hover:text-primary-700 hover:underline">
              {t.footer[p]}
            </Link>
          ))}
        </nav>
        <p className="text-center text-xs text-muted">{fill(t.footer.rights, { year: 2026 })}</p>
      </div>
    </footer>
  );
}
