// The frame around EVERY page: <html> with the right language and direction, header, footer, WhatsApp button.
// The folder name [lang] means this part of the address is a variable: /ar/... or /en/...
import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { lang } from "next/root-params";
import { dictionaries, direction, isLocale, locales } from "@/i18n";
import { allowIndexing, siteUrl } from "@/lib/site";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { FloatingWhatsApp } from "@/components/whatsapp-button";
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
  const t = dictionaries[safeLocale];

  return (
    <html lang={safeLocale} dir={direction(safeLocale)} className={`${plexArabic.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <p className="bg-primary-900 px-4 py-1.5 text-center text-xs text-white">{t.banner}</p>
        <SiteHeader />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
        <SiteFooter />
        <FloatingWhatsApp message={t.whatsapp.general} label={t.whatsapp.button} />
      </body>
    </html>
  );
}
