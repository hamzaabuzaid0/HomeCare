// The outermost frame of EVERY page (store AND admin): <html> with the right language and direction, and the font.
// The folder name [lang] means this part of the address is a variable: /ar/... or /en/...
// The store's header/footer live in (store)/layout.tsx; the admin has its own frame in admin/layout.tsx.
import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { lang } from "next/root-params";
import { dictionaries, direction, isLocale, locales } from "@/i18n";
import { allowIndexing, siteUrl } from "@/lib/site";
import "../globals.css";

// One font family for Arabic AND English, self-hosted by Next.js (no request to Google from the visitor's browser).
const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-plex-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

// Build both language versions ahead of time.
export function generateStaticParams() {
  return locales.map((l) => ({ lang: l }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await lang();
  const t = dictionaries[isLocale(locale) ? locale : "ar"];
  return {
    metadataBase: new URL(siteUrl),
    title: { default: `${t.meta.siteName} · ${t.meta.tagline}`, template: `%s · ${t.meta.siteName}` },
    description: t.meta.description,
    // Until launch, ask search engines NOT to show the demo store (see SITE_INDEXABLE in src/lib/site.ts)
    robots: allowIndexing ? undefined : { index: false, follow: false },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await lang();
  const safeLocale = isLocale(locale) ? locale : "ar";

  return (
    <html lang={safeLocale} dir={direction(safeLocale)} className={`${plexArabic.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
