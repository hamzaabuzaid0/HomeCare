// Customers: there are no customer accounts (guest checkout), so a "customer" is every order with
// the same mobile number. The database groups and adds up the orders for us in ONE query
// (GROUP BY), one page at a time: we never load all orders into the website's memory.
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { formatPrice } from "@/lib/format";
import { EGYPT_MOBILE, normalizePhone } from "@/lib/phone";
import { SHOP_TIME_ZONE } from "@/lib/cairo-time";
import { fill } from "@/i18n";
import { getDictionary, getLocale } from "@/i18n/server";
import { TableSkeleton, buttonClass, inputClass } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Customers" };

const PAGE_SIZE = 20;
type SearchParams = PageProps<"/[lang]/admin/customers">["searchParams"];

export default async function CustomersPage({ searchParams }: PageProps<"/[lang]/admin/customers">) {
  const t = await getDictionary();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t.admin.customers.title}</h1>
      <p className="text-sm text-muted">{t.admin.customers.help}</p>
      <Suspense fallback={<TableSkeleton />}>
        <CustomerList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type Row = { phone: string; name: string; orders: number; spent: number; last: Date };

async function CustomerList({ searchParams }: { searchParams: SearchParams }) {
  const [, locale, t, sp] = await Promise.all([requireAdmin({ customer: ["view"] }), getLocale(), getDictionary(), searchParams]);
  const tc = t.admin.customers;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const sort = sp.sort === "top" ? "top" : "recent";
  const page = Math.max(1, Math.min(10_000, Number(sp.page) || 1));

  // Values go in as parameters (Prisma.sql), never glued into the SQL text: no SQL injection.
  const phone = normalizePhone(q);
  const filter = !q
    ? Prisma.empty
    : EGYPT_MOBILE.test(phone)
      ? Prisma.sql`WHERE "customerPhone" = ${phone}`
      : Prisma.sql`WHERE "customerName" ILIKE ${`%${q.replace(/[%_\\]/g, "\\$&")}%`}`;
  const order = sort === "top" ? Prisma.sql`spent DESC, last DESC` : Prisma.sql`last DESC`;

  const [rows, [{ total }]] = await Promise.all([
    db.$queryRaw<Row[]>`
      SELECT "customerPhone" AS phone,
             (array_agg("customerName" ORDER BY "createdAt" DESC))[1] AS name,
             count(*)::int AS orders,
             coalesce(sum(total) FILTER (WHERE status NOT IN ('CANCELLED', 'RETURNED')), 0)::int AS spent,
             max("createdAt") AS last
      FROM "Order" ${filter}
      GROUP BY "customerPhone"
      ORDER BY ${order}
      LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    db.$queryRaw<{ total: number }[]>`SELECT count(DISTINCT "customerPhone")::int AS total FROM "Order" ${filter}`,
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const base = `/${locale}/admin/customers`;
  const link = (p: { q?: string; sort?: string; page?: number }) => {
    const u = new URLSearchParams();
    if (p.q) u.set("q", p.q);
    if (p.sort === "top") u.set("sort", "top");
    if (p.page && p.page > 1) u.set("page", String(p.page));
    return u.size ? `${base}?${u}` : base;
  };
  const date = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium", timeZone: SHOP_TIME_ZONE });
  const pill =
    "inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold hover:bg-primary-50 aria-[current=page]:border-primary-700 aria-[current=page]:bg-primary-700 aria-[current=page]:text-white";

  return (
    <>
      <nav className="flex gap-1" aria-label={tc.title}>
        <Link href={link({ q })} aria-current={sort === "recent" ? "page" : undefined} className={pill}>{tc.recent}</Link>
        <Link href={link({ q, sort: "top" })} aria-current={sort === "top" ? "page" : undefined} className={pill}>{tc.top}</Link>
      </nav>
      <form action={base} className="flex gap-2">
        {sort === "top" && <input type="hidden" name="sort" value="top" />}
        <input name="q" defaultValue={q} placeholder={tc.search} aria-label={tc.search} className={inputClass} maxLength={60} />
        <button className={buttonClass}>{t.admin.orders.searchButton}</button>
      </form>

      {rows.length === 0 ? (
        <p className="rounded-card border border-line bg-surface p-8 text-center text-muted">{tc.empty}</p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-line bg-canvas text-muted">
              <tr>
                {[tc.name, tc.orders, tc.spent, tc.last].map((h) => (
                  <th key={h} className="px-3 py-2 text-start font-semibold">{h}</th>
                ))}
                <td /> {/* above the "Orders" links: nothing to announce */}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.phone} className="border-b border-line last:border-0">
                  <td className="px-3 py-2">
                    <div className="font-semibold">{r.name}</div>
                    <a href={`tel:${r.phone}`} dir="ltr" className="text-xs text-muted hover:underline">{r.phone}</a>
                  </td>
                  <td className="px-3 py-2">{r.orders}</td>
                  <td className="px-3 py-2 font-semibold whitespace-nowrap">{formatPrice(r.spent, locale)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{date.format(r.last)}</td>
                  <td className="px-3 py-2 text-end">
                    <Link href={`/${locale}/admin/orders?q=${r.phone}`} className="font-semibold text-primary-700 hover:underline">
                      {tc.viewOrders}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-muted">{fill(tc.page, { page, pages, total })}</span>
        <div className="flex gap-2">
          {page > 1 && <Link href={link({ q, sort, page: page - 1 })} className="rounded-control border border-line bg-surface px-3 py-2 font-semibold hover:bg-primary-50">{t.admin.orders.prev}</Link>}
          {page < pages && <Link href={link({ q, sort, page: page + 1 })} className="rounded-control border border-line bg-surface px-3 py-2 font-semibold hover:bg-primary-50">{t.admin.orders.next}</Link>}
        </div>
      </div>
    </>
  );
}
