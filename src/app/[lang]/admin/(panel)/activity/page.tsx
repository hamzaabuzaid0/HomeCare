// The audit log: who changed what, when. Owner only. Paginated (it grows forever) and
// read with the [createdAt] index, newest first. There is deliberately no edit or delete.
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { getDictionary, getLocale } from "@/i18n/server";
import { Card, TableSkeleton } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Activity" };
const PAGE_SIZE = 30;

export default async function ActivityPage({ searchParams }: PageProps<"/[lang]/admin/activity">) {
  const t = await getDictionary();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t.admin.activity.title}</h1>
      <p className="text-sm text-muted">{t.admin.activity.help}</p>
      <Suspense fallback={<TableSkeleton />}>
        <Activity searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Activity({ searchParams }: { searchParams: PageProps<"/[lang]/admin/activity">["searchParams"] }) {
  const [, locale, t, sp] = await Promise.all([requireAdmin({ audit: ["view"] }), getLocale(), getDictionary(), searchParams]);
  const ta = t.admin.activity;
  const page = Math.max(1, Math.min(10_000, Number(sp.page) || 1));
  const entries = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE + 1 });
  const hasMore = entries.length > PAGE_SIZE; // asked for one extra row: cheaper than counting everything
  const dateFormat = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" });
  const base = `/${locale}/admin/activity`;

  if (entries.length === 0) return <p className="text-muted">{ta.empty}</p>;
  return (
    <>
      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-line bg-canvas text-muted">
            <tr>
              {[ta.when, ta.who, ta.what, ta.target, ta.details].map((h) => (
                <th key={h} className="px-3 py-2 text-start font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.slice(0, PAGE_SIZE).map((e) => (
              <tr key={e.id} className="border-b border-line align-top last:border-0">
                <td className="whitespace-nowrap px-3 py-2">{dateFormat.format(e.createdAt)}</td>
                <td className="px-3 py-2">{e.userName}</td>
                <td className="px-3 py-2 font-mono text-xs" dir="ltr">
                  {e.action}
                </td>
                <td className="px-3 py-2" dir="ltr">
                  {e.target}
                </td>
                <td className="px-3 py-2 font-mono text-xs break-all" dir="ltr">
                  {JSON.stringify(e.details)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <div className="flex gap-2">
        {page > 1 && (
          <Link href={page === 2 ? base : `${base}?page=${page - 1}`} className="rounded-control border border-line bg-surface px-3 py-2 text-sm font-semibold">
            {t.admin.orders.prev}
          </Link>
        )}
        {hasMore && (
          <Link href={`${base}?page=${page + 1}`} className="rounded-control border border-line bg-surface px-3 py-2 text-sm font-semibold">
            {t.admin.orders.next}
          </Link>
        )}
      </div>
    </>
  );
}
