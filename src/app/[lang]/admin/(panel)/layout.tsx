// The dashboard frame: top bar with navigation. The part that needs the login (who you are,
// which links your role may see) streams in behind <Suspense>, with a skeleton until then.
import { Suspense } from "react";
import Link from "next/link";
import { getDictionary, getLocale } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin";
import { can } from "@/lib/permissions";
import { LanguageSwitch } from "@/components/language-switch";
import { SignOutButton } from "@/components/admin/sign-out-button";
import { Skeleton } from "@/components/admin/ui";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const [locale, t] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-2 px-4 py-2">
          <Link href={`/${locale}/admin`} className="me-4 font-bold text-primary-800">
            {t.admin.title}
          </Link>
          <Suspense fallback={<Skeleton className="h-9 w-80" />}>
            <AdminNav />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </>
  );
}

async function AdminNav() {
  const [user, locale, t] = await Promise.all([requireAdmin(), getLocale(), getDictionary()]);
  const base = `/${locale}/admin`;
  const links = [
    { href: `${base}/dashboard`, label: t.admin.nav.dashboard, show: can(user.role, { report: ["view"] }) },
    { href: `${base}/orders`, label: t.admin.nav.orders, show: can(user.role, { order: ["view"] }) },
    { href: `${base}/products`, label: t.admin.nav.products, show: can(user.role, { product: ["view"] }) },
    { href: `${base}/discounts`, label: t.admin.nav.discounts, show: can(user.role, { discount: ["view"] }) },
    { href: `${base}/customers`, label: t.admin.nav.customers, show: can(user.role, { customer: ["view"] }) },
    { href: `${base}/messages`, label: t.admin.nav.messages, show: can(user.role, { order: ["view"] }) },
    { href: `${base}/staff`, label: t.admin.nav.staff, show: can(user.role, { user: ["list"] }) },
    { href: `${base}/activity`, label: t.admin.nav.activity, show: can(user.role, { audit: ["view"] }) },
  ];
  return (
    <div className="flex flex-1 flex-wrap items-center gap-1">
      <nav className="flex flex-wrap gap-1">
        {links
          .filter((l) => l.show)
          .map((l) => (
            <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center rounded-control px-3 text-sm font-semibold hover:bg-primary-50">
              {l.label}
            </Link>
          ))}
      </nav>
      <div className="ms-auto flex items-center gap-1">
        <span className="hidden text-sm text-muted sm:inline">
          {user.name} · {t.admin.roles[user.role]}
        </span>
        <Link href={`/${locale}`} className="inline-flex min-h-11 items-center rounded-control px-3 text-sm text-muted hover:bg-primary-50">
          {t.admin.nav.viewStore}
        </Link>
        <LanguageSwitch locale={locale} label={t.nav.otherLanguage} ariaLabel={t.nav.otherLanguageLabel} />
        <SignOutButton locale={locale} label={t.admin.nav.signOut} />
      </div>
    </div>
  );
}
