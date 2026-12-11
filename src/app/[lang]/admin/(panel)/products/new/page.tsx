import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { getDictionary, getLocale } from "@/i18n/server";
import { NewProductForm } from "@/components/admin/new-product-form";
import { Card, Skeleton } from "@/components/admin/ui";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage() {
  const [locale, t] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <Link href={`/${locale}/admin/products`} className="text-sm font-semibold text-primary-700 hover:underline">
        ← {t.admin.products.title}
      </Link>
      <h1 className="text-2xl font-bold">{t.admin.products.newTitle}</h1>
      <p className="text-sm text-muted">{t.admin.products.newHelp}</p>
      <Card>
        <Suspense fallback={<Skeleton className="h-[40rem] w-full" />}>
          <Form />
        </Suspense>
      </Card>
    </div>
  );
}

async function Form() {
  const [, locale, t] = await Promise.all([requireAdmin({ product: ["create"] }), getLocale(), getDictionary()]);
  const categories = await db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, nameAr: true, nameEn: true } });
  return (
    <NewProductForm
      locale={locale}
      categories={categories.map((c) => ({ id: c.id, name: locale === "ar" ? c.nameAr : c.nameEn }))}
      t={t.admin.products}
    />
  );
}
