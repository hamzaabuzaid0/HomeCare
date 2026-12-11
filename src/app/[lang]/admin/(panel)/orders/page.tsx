// Orders list: newest first, 20 per page, filter by status, search by order number / phone / name.
//
// Performance notes (this list grows forever, so it's built for thousands of orders from day one):
//  • PAGINATION: we never load all orders, only one page (take 20).
//  • INDEXES: "All" is sorted by order number (unique index); a status tab uses the
//    [status, createdAt] index; a phone search uses the [customerPhone] index (exact match).
//  • NO OVER-FETCHING: we select only the columns the table shows, and count items with _count
//    instead of loading every item (that would be the "N+1" trap).
//  • Page numbers use OFFSET ("skip 40"), fine for an admin's first few hundred pages. Huge lists
//    use "cursor" pagination instead ("the 20 after order #5,000"), which stays fast at any depth.
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { OrderStatus } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { orderNumber } from "@/lib/orders";
import { formatPrice } from "@/lib/format";
import { EGYPT_MOBILE, normalizePhone } from "@/lib/phone";
import { fill } from "@/i18n";
import { getDictionary, getLocale } from "@/i18n/server";
import { Alert, Badge, TableSkeleton, buttonClass, inputClass } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Orders" };

const PAGE_SIZE = 20;
const STATUSES = Object.values(OrderStatus);

type SearchParams = PageProps<"/[lang]/admin/orders">["searchParams"];

export default async function OrdersPage({ searchParams }: PageProps<"/[lang]/admin/orders">) {
  const t = await getDictionary();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t.admin.orders.title}</h1>
      <Suspense fallback={<TableSkeleton />}>
        <OrdersList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Turn the search box text into a database condition that can use an index. */
function searchCondition(raw: string): Prisma.OrderWhereInput | null {
  const q = raw.trim();
  if (!q) return null;
  const asNumber = q.match(/^(?:HC-\d{4}-)?0*(\d{1,9})$/i); // "HC-2026-000005", "000005" or "5"
  const phone = normalizePhone(q);
  if (EGYPT_MOBILE.test(phone)) return { customerPhone: phone };
  if (asNumber) return { number: Number(asNumber[1]) };
  return { customerName: { contains: q.slice(0, 60), mode: "insensitive" } };
}

async function OrdersList({ searchParams }: { searchParams: SearchParams }) {
  const [, locale, t, sp] = await Promise.all([requireAdmin({ order: ["view"] }), getLocale(), getDictionary(), searchParams]);
  const tt = t.admin.orders;

  const status = STATUSES.find((s) => s === sp.status);
  const q = typeof sp.q === "string" ? sp.q : "";
  const page = Math.max(1, Math.min(10_000, Number(sp.page) || 1));

  const where: Prisma.OrderWhereInput = { ...(status ? { status } : {}), ...searchCondition(q) };
  const [orders, total] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: status ? { createdAt: "desc" } : { number: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        createdAt: true,
        customerName: true,
        customerPhone: true,
        total: true,
        status: true,
        paymentMethod: true,
        paymentStatus: true,
        governorate: { select: { nameAr: true, nameEn: true } },
        _count: { select: { items: true } },
      },
    }),
    db.order.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const base = `/${locale}/admin/orders`;
  const link = (params: { status?: string; q?: string; page?: number }) => {
    const u = new URLSearchParams();
    if (params.status) u.set("status", params.status);
    if (params.q) u.set("q", params.q);
    if (params.page && params.page > 1) u.set("page", String(params.page));
    const s = u.toString();
    return s ? `${base}?${s}` : base;
  };
  const dateFormat = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" });

  return (
    <>
      {sp.denied && <Alert>{t.admin.denied}</Alert>}

      <nav className="flex flex-wrap gap-1" aria-label={tt.status}>
        {[undefined, ...STATUSES].map((s) => (
          <Link
            key={s ?? "all"}
            href={link({ status: s, q })}
            aria-current={s === status ? "page" : undefined}
            className="inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold hover:bg-primary-50 aria-[current=page]:border-primary-700 aria-[current=page]:bg-primary-700 aria-[current=page]:text-white"
          >
            {s ? t.order.status[s] : tt.all}
          </Link>
        ))}
      </nav>

      <form action={base} className="flex gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        <input name="q" defaultValue={q} placeholder={tt.search} aria-label={tt.search} className={inputClass} maxLength={60} />
        <button className={buttonClass}>{tt.searchButton}</button>
      </form>

      {orders.length === 0 ? (
        <p className="rounded-card border border-line bg-surface p-8 text-center text-muted">{tt.empty}</p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line bg-canvas text-start text-muted">
              <tr>
                {[tt.number, tt.date, tt.customer, tt.total, tt.payment, tt.status].map((h) => (
                  <th key={h} className="px-3 py-2 text-start font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-line last:border-0 hover:bg-primary-50/50">
                  <td className="px-3 py-2">
                    <Link href={`${base}/${o.id}`} className="font-semibold text-primary-700 underline-offset-2 hover:underline" dir="ltr">
                      {orderNumber(o)}
                    </Link>
                    <div className="text-xs text-muted">{fill(tt.itemCount, { count: o._count.items })}</div>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{dateFormat.format(o.createdAt)}</td>
                  <td className="px-3 py-2">
                    <div>{o.customerName}</div>
                    <div className="text-xs text-muted">
                      <span dir="ltr">{o.customerPhone}</span> · {locale === "ar" ? o.governorate.nameAr : o.governorate.nameEn}
                    </div>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap font-semibold">{formatPrice(o.total, locale)}</td>
                  <td className="px-3 py-2">
                    <div className="text-xs text-muted">{tt.methods[o.paymentMethod]}</div>
                    <Badge value={o.paymentStatus} label={tt.paymentStatus[o.paymentStatus]} />
                  </td>
                  <td className="px-3 py-2">
                    <Badge value={o.status} label={t.order.status[o.status]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-muted">{fill(tt.page, { page, pages, total })}</span>
        <div className="flex gap-2">
          {page > 1 && (
            <Link href={link({ status, q, page: page - 1 })} className="rounded-control border border-line bg-surface px-3 py-2 font-semibold hover:bg-primary-50">
              {tt.prev}
            </Link>
          )}
          {page < pages && (
            <Link href={link({ status, q, page: page + 1 })} className="rounded-control border border-line bg-surface px-3 py-2 font-semibold hover:bg-primary-50">
              {tt.next}
            </Link>
          )}
        </div>
      </div>
    </>
  );
}
