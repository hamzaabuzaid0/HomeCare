// The outbox: every message, newest first, with failed ones easy to find and retry.
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { orderNumber } from "@/lib/orders";
import { SHOP_TIME_ZONE } from "@/lib/cairo-time";
import { fill } from "@/i18n";
import { getDictionary, getLocale } from "@/i18n/server";
import { RetryButton } from "@/components/admin/message-buttons";
import { Badge, Card, TableSkeleton } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Messages" };
const PAGE_SIZE = 30;

export default async function MessagesPage({ searchParams }: PageProps<"/[lang]/admin/messages">) {
  const t = await getDictionary();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t.admin.messages.title}</h1>
      <p className="text-sm text-muted">{t.admin.messages.help}</p>
      <Suspense fallback={<TableSkeleton />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const badge = { QUEUED: "PENDING", SENT: "PAID", FAILED: "FAILED", SKIPPED: "CANCELLED" } as const;

async function List({ searchParams }: { searchParams: PageProps<"/[lang]/admin/messages">["searchParams"] }) {
  const [, locale, t, sp] = await Promise.all([requireAdmin({ order: ["view"] }), getLocale(), getDictionary(), searchParams]);
  const tm = t.admin.messages;
  const problems = sp.show === "problems";
  const page = Math.max(1, Math.min(10_000, Number(sp.page) || 1));
  const where = problems ? { status: { in: ["FAILED" as const, "QUEUED" as const] } } : {};
  const [messages, total] = await Promise.all([
    db.message.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true, channel: true, event: true, to: true, subject: true, body: true, status: true, error: true, attempts: true, createdAt: true,
        order: { select: { id: true, number: true, createdAt: true } },
      },
    }),
    db.message.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const base = `/${locale}/admin/messages`;
  const date = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: SHOP_TIME_ZONE });
  const pill =
    "inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold hover:bg-primary-50 aria-[current=page]:border-primary-700 aria-[current=page]:bg-primary-700 aria-[current=page]:text-white";

  return (
    <>
      <nav className="flex gap-1" aria-label={tm.title}>
        <Link href={base} aria-current={!problems ? "page" : undefined} className={pill}>{tm.all}</Link>
        <Link href={`${base}?show=problems`} aria-current={problems ? "page" : undefined} className={pill}>{tm.onlyProblems}</Link>
      </nav>
      <Card>
        {messages.length === 0 ? (
          <p className="py-6 text-center text-muted">{tm.empty}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {messages.map((m) => (
              <li key={m.id} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge value={badge[m.status]} label={tm.status[m.status]} />
                  <span className="font-semibold">{tm.channel[m.channel]}</span>
                  <span className="text-sm">· {tm.event[m.event as keyof typeof tm.event] ?? m.event}</span>
                  {m.order && (
                    <Link href={`/${locale}/admin/orders/${m.order.id}`} dir="ltr" className="text-sm font-semibold text-primary-700 hover:underline">
                      {orderNumber(m.order)}
                    </Link>
                  )}
                  <span className="ms-auto text-xs text-muted">{date.format(m.createdAt)}</span>
                </div>
                <p className="text-sm text-muted">
                  <span dir="ltr">{m.to}</span>
                  {m.subject && <> · {m.subject}</>}
                  {m.attempts > 1 && <> · {fill(tm.attempts, { count: m.attempts })}</>}
                </p>
                {m.error && m.status !== "SENT" && <p className="text-sm text-danger">{m.error}</p>}
                <div className="flex flex-wrap items-start gap-2">
                  <details className="flex-1 text-sm">
                    <summary className="cursor-pointer font-semibold text-primary-700">{tm.preview}</summary>
                    {m.channel === "EMAIL" ? (
                      // sandbox="" = the email HTML can't run scripts or reach this page: safe to display
                      <iframe sandbox="" srcDoc={m.body} title={m.subject ?? "email"} className="mt-2 h-[32rem] w-full rounded-control border border-line bg-white" />
                    ) : (
                      <pre className="mt-2 whitespace-pre-wrap rounded-control bg-canvas p-3 font-sans">{m.body}</pre>
                    )}
                  </details>
                  {m.status === "FAILED" && <RetryButton id={m.id} label={tm.retry} />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-muted">{fill(tm.page, { page, pages })}</span>
        <div className="flex gap-2">
          {page > 1 && <Link href={`${base}?${problems ? "show=problems&" : ""}page=${page - 1}`} className="rounded-control border border-line bg-surface px-3 py-2 font-semibold hover:bg-primary-50">{t.admin.orders.prev}</Link>}
          {page < pages && <Link href={`${base}?${problems ? "show=problems&" : ""}page=${page + 1}`} className="rounded-control border border-line bg-surface px-3 py-2 font-semibold hover:bg-primary-50">{t.admin.orders.next}</Link>}
        </div>
      </div>
    </>
  );
}
