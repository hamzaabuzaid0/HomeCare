// /ar/admin/first-owner: create the very first owner account in the browser.
// Shows "page not found" on the live site and as soon as any account exists.
import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getDictionary, getLocale } from "@/i18n/server";
import { FirstOwnerForm } from "@/components/admin/first-owner-form";
import { Skeleton } from "@/components/admin/ui";
import { firstOwnerAllowed } from "./actions";

export const metadata: Metadata = { title: "Setup" };

export default function FirstOwnerPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-12">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Setup />
      </Suspense>
    </main>
  );
}

async function Setup() {
  await connection(); // decide on every visit, never from a saved copy
  if (!(await firstOwnerAllowed())) notFound();
  const [locale, t] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-bold">{t.admin.firstOwner.title}</h1>
        <p className="text-sm text-muted">{t.admin.firstOwner.help}</p>
      </div>
      <div className="rounded-card border border-line bg-surface p-6">
        <FirstOwnerForm locale={locale} t={t.admin.firstOwner} />
      </div>
    </>
  );
}
