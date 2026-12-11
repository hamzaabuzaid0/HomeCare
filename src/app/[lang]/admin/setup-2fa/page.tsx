// Every admin must turn on 2FA before using the dashboard (requireAdmin sends them here).
import { Suspense } from "react";
import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin";
import { TwoFactorSetup } from "@/components/admin/two-factor-setup";
import { Skeleton } from "@/components/admin/ui";

export const metadata: Metadata = { title: "2FA" };

export default function SetupTwoFactorPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-12">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Setup />
      </Suspense>
    </main>
  );
}

async function Setup() {
  await requireAdmin(undefined, { allowWithout2fa: true }); // must be signed in, 2FA not needed yet
  const [locale, t] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-bold">{t.admin.setup2fa.title}</h1>
        <p className="text-sm text-muted">{t.admin.setup2fa.why}</p>
      </div>
      <div className="rounded-card border border-line bg-surface p-6">
        <TwoFactorSetup locale={locale} t={t.admin.setup2fa} tl={t.admin.login} />
      </div>
    </>
  );
}
