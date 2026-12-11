// Shown for addresses that don't exist (e.g. a product that was removed), inside the normal header/footer.
import Link from "next/link";
import { getDictionary, getLocale } from "@/i18n/server";
import { StoreFrame } from "@/components/store-frame";

export default async function NotFound() {
  const [locale, t] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <StoreFrame>
      <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-16 text-center">
        <p className="text-6xl font-bold text-primary-200">404</p>
        <h1 className="text-2xl font-bold">{t.notFound.title}</h1>
        <p className="text-muted">{t.notFound.text}</p>
        <Link
          href={`/${locale}`}
          className="inline-flex min-h-12 items-center rounded-control bg-primary-700 px-6 font-semibold text-white hover:bg-primary-800"
        >
          {t.notFound.back}
        </Link>
      </div>
    </StoreFrame>
  );
}
