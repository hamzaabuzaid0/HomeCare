// The shop's frame: demo banner, header, footer and WhatsApp button around the page content.
// Used by (store)/layout.tsx and by the 404 page. The admin dashboard does NOT use it.
import type { ReactNode } from "react";
import { dictionaries } from "@/i18n";
import { getLocale } from "@/i18n/server";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { VisitorCount } from "@/components/visitor-count";
import { FloatingWhatsApp } from "@/components/whatsapp-button";

export async function StoreFrame({ children }: { children: ReactNode }) {
  const t = dictionaries[await getLocale()];
  return (
    <>
      <p className="bg-primary-900 px-4 py-1.5 text-center text-xs text-white">{t.banner}</p>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
      <SiteFooter />
      <FloatingWhatsApp message={t.whatsapp.general} label={t.whatsapp.button} />
      <VisitorCount />
    </>
  );
}
