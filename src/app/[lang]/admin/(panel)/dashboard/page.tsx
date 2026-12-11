// Sales dashboard (owner only). Each section loads on its own behind <Suspense>, so a slow
// query never holds up the others, and you see grey skeletons until each part arrives.
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { dailySales, LOW_STOCK, needsAttention, salesSummary, topProducts } from "@/lib/reports";
import { orderNumber } from "@/lib/orders";
import { formatPrice } from "@/lib/format";
import { fill } from "@/i18n";
import { getDictionary, getLocale } from "@/i18n/server";
import { SalesChart } from "@/components/admin/sales-chart";
import { Card, Skeleton } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const t = await getDictionary();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t.admin.dashboard.title}</h1>
      <p className="text-sm text-muted">{t.admin.dashboard.help}</p>
      <Suspense fallback={<div className="grid gap-3 sm:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>}>
        <Summary />
      </Suspense>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <Chart />
          </Suspense>
        </Card>
        <Card>
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <Attention />
          </Suspense>
        </Card>
      </div>
      <Card>
        <Suspense fallback={<Skeleton className="h-48 w-full" />}>
          <TopProducts />
        </Suspense>
      </Card>
    </div>
  );
}

async function Summary() {
  const [, locale, t] = await Promise.all([requireAdmin({ report: ["view"] }), getLocale(), getDictionary()]);
  const td = t.admin.dashboard;
  const s = await salesSummary();
  const tiles = [
    { label: td.today, p: s.today },
    { label: td.week, p: s.week },
    { label: td.month, p: s.month },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {tiles.map(({ label, p }) => (
        <Card key={label}>
          <p className="text-sm text-muted">{label}</p>
          <p className="mt-1 text-3xl font-bold tabular-nums">{formatPrice(p.revenue, locale)}</p>
          <p className="mt-1 text-sm text-muted">
            {fill(td.orders, { count: p.orders })}
            {p.orders > 0 && <> · {fill(td.average, { amount: formatPrice(Math.round(p.revenue / p.orders), locale) })}</>}
          </p>
        </Card>
      ))}
    </div>
  );
}

async function Chart() {
  const [, locale, t] = await Promise.all([requireAdmin({ report: ["view"] }), getLocale(), getDictionary()]);
  const days = await dailySales();
  if (days.every((d) => d.revenue === 0)) return <p className="py-10 text-center text-muted">{t.admin.dashboard.noSales}</p>;
  return <SalesChart days={days} locale={locale} t={t.admin.dashboard} />;
}

async function Attention() {
  const [, locale, t] = await Promise.all([requireAdmin({ report: ["view"] }), getLocale(), getDictionary()]);
  const td = t.admin.dashboard;
  const { toConfirm, lowStock, refunds } = await needsAttention();
  const name = (p: { nameAr: string; nameEn: string }) => (locale === "ar" ? p.nameAr : p.nameEn);
  const base = `/${locale}/admin`;
  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-bold">{td.attention}</h2>
      {toConfirm === 0 && lowStock.length === 0 && refunds.length === 0 && <p className="text-muted">{td.allClear}</p>}
      {toConfirm > 0 && (
        <Link href={`${base}/orders?status=NEW`} className="rounded-control bg-accent-100 px-3 py-2 font-semibold text-accent-700 hover:underline">
          🛎️ {fill(td.toConfirm, { count: toConfirm })}
        </Link>
      )}
      {refunds.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-semibold">💸 {td.refunds}</h3>
          <ul className="flex flex-col gap-1 text-sm">
            {refunds.map((o) => (
              <li key={o.id}>
                <Link href={`${base}/orders/${o.id}`} className="text-primary-700 hover:underline" dir="ltr">
                  {fill(td.refundLine, { number: orderNumber(o), amount: formatPrice(o.total, locale) })}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {lowStock.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-semibold">📦 {fill(td.lowStock, { max: LOW_STOCK })}</h3>
          <ul className="flex flex-col gap-1 text-sm">
            {lowStock.map((p) => (
              <li key={p.id} className="flex justify-between gap-2">
                <Link href={`${base}/products`} className="hover:underline">{name(p)}</Link>
                <span className={`whitespace-nowrap font-semibold ${p.stock === 0 ? "text-danger" : "text-warning-ink"}`}>{fill(td.left, { count: p.stock })}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

async function TopProducts() {
  const [, locale, t] = await Promise.all([requireAdmin({ report: ["view"] }), getLocale(), getDictionary()]);
  const td = t.admin.dashboard;
  const rows = await topProducts();
  const best = rows[0]?.revenue ?? 0;
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">{td.top}</h2>
      {rows.length === 0 ? (
        <p className="text-muted">{td.noTop}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.id} className="grid gap-1 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-x-4">
              <div className="flex flex-col gap-1">
                <span className="font-semibold">{r.product ? (locale === "ar" ? r.product.nameAr : r.product.nameEn) : "—"}</span>
                {/* bar length = share of the best seller's sales (one hue, thin, rounded end) */}
                <span aria-hidden className="h-2 rounded-e-[4px] bg-primary-700" style={{ width: `${Math.max(2, (r.revenue / best) * 100)}%` }} />
              </div>
              <span className="text-sm whitespace-nowrap tabular-nums">
                <b>{formatPrice(r.revenue, locale)}</b> · {fill(td.sold, { count: r.quantity })}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
