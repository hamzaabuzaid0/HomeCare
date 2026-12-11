// Products in the admin: everyone with access sees price, stock and visibility; only the owner edits.
// Read straight from the database (not the shop's cache) so the numbers are always current,
// and it includes HIDDEN products, which the shop never shows.
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { can } from "@/lib/permissions";
import { formatPrice } from "@/lib/format";
import { getDictionary, getLocale } from "@/i18n/server";
import { ProductRow } from "@/components/admin/product-row";
import { Alert, Card, TableSkeleton, buttonClass } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Products" };

export default async function AdminProductsPage() {
  const t = await getDictionary();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t.admin.products.title}</h1>
      <Suspense fallback={<TableSkeleton rows={8} />}>
        <Products />
      </Suspense>
    </div>
  );
}

async function Products() {
  const [user, locale, t] = await Promise.all([requireAdmin({ product: ["view"] }), getLocale(), getDictionary()]);
  const canEdit = can(user.role, { product: ["update"] });
  const products = await db.product.findMany({
    orderBy: [{ category: { sortOrder: "asc" } }, { price: "asc" }],
    select: {
      id: true,
      nameAr: true,
      nameEn: true,
      price: true,
      stock: true,
      isActive: true,
      images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
    },
  });

  return (
    <>
      {!canEdit && <Alert tone="warning">{t.admin.products.ownerOnly}</Alert>}
      {can(user.role, { product: ["create"] }) && (
        <Link href={`/${locale}/admin/products/new`} className={`${buttonClass} self-start`}>
          {t.admin.products.addNew}
        </Link>
      )}
      <Card>
        <ul className="flex flex-col divide-y divide-line">
          {products.map((p) => (
            <ProductRow
              key={p.id}
              canEdit={canEdit}
              t={t.admin.products}
              priceText={formatPrice(p.price, locale)}
              product={{
                id: p.id,
                name: locale === "ar" ? p.nameAr : p.nameEn,
                image: p.images[0]?.url ?? null,
                price: p.price,
                stock: p.stock,
                isActive: p.isActive,
              }}
            />
          ))}
        </ul>
      </Card>
    </>
  );
}
