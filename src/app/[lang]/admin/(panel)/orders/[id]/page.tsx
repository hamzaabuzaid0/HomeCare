// One order, everything the team needs to process it: customer (call / WhatsApp), address, items,
// money, the full history (who did what, when), and the buttons for the next step.
import { fill } from "@/i18n";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { orderNumber } from "@/lib/orders";
import { canCollectCash, needsRefund, nextSteps } from "@/lib/order-rules";
import { formatPrice } from "@/lib/format";
import { getDictionary, getLocale } from "@/i18n/server";
import { OrderActions, RefundButton } from "@/components/admin/order-actions";
import { WhatsappButton } from "@/components/admin/message-buttons";
import { Alert, Badge, Card, Skeleton } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Order" };

export default function AdminOrderPage({ params }: PageProps<"/[lang]/admin/orders/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="grid gap-4 md:grid-cols-3" aria-busy="true">
          <Skeleton className="h-64 md:col-span-2" />
          <Skeleton className="h-64" />
        </div>
      }
    >
      <OrderDetail params={params} />
    </Suspense>
  );
}

async function OrderDetail({ params }: { params: PageProps<"/[lang]/admin/orders/[id]">["params"] }) {
  const [, locale, t, { id }] = await Promise.all([requireAdmin({ order: ["view"] }), getLocale(), getDictionary(), params]);
  const order = await db.order.findUnique({
    where: { id },
    include: {
      items: true,
      governorate: true,
      events: { orderBy: { createdAt: "asc" } },
      messages: { orderBy: { createdAt: "desc" }, take: 20, select: { id: true, channel: true, event: true, status: true, error: true, createdAt: true } },
    },
  });
  if (!order) notFound();

  const tt = t.admin.order;
  const to = t.admin.orders;
  const dateFormat = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" });
  const intlPhone = (p: string) => `20${p.replace(/^0/, "")}`;
  const name = (ar: string, en: string) => (locale === "ar" ? ar : en);
  const tm = t.admin.messages;
  // Which WhatsApp message fits the order's current status
  const waEvent = ({ NEW: "placed", CONFIRMED: "placed", SHIPPED: "shipped", DELIVERED: "delivered", CANCELLED: "cancelled", RETURNED: null } as const)[order.status];

  return (
    <div className="flex flex-col gap-4">
      <Link href={`/${locale}/admin/orders`} className="text-sm text-primary-700 hover:underline">
        ← {tt.back}
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold" dir="ltr">
          {orderNumber(order)}
        </h1>
        <Badge value={order.status} label={t.order.status[order.status]} />
        <Badge value={order.paymentStatus} label={`${to.methods[order.paymentMethod]} · ${to.paymentStatus[order.paymentStatus]}`} />
        <span className="text-sm text-muted">{dateFormat.format(order.createdAt)}</span>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-4 md:col-span-2">
          <Card>
            <h2 className="mb-3 font-bold">{tt.actions}</h2>
            {order.paymentMethod === "ONLINE" && order.paymentStatus === "PENDING" && order.status === "NEW" && (
              <div className="mb-3">
                <Alert tone="warning">{tt.waitingPayment}</Alert>
              </div>
            )}
            {needsRefund(order) && (
              <div className="mb-3 flex flex-col gap-2">
                <Alert tone="warning">{order.paymentMethod === "ONLINE" ? tt.refundNeeded : tt.refundCash}</Alert>
                <RefundButton orderId={order.id} label={tt.markRefunded} confirmText={tt.confirmRefunded} />
              </div>
            )}
            <OrderActions orderId={order.id} status={order.status} steps={nextSteps(order)} canCollectCash={canCollectCash(order)} t={tt} />
          </Card>

          <Card>
            <h2 className="mb-3 font-bold">{tt.items}</h2>
            <ul className="flex flex-col divide-y divide-line text-sm">
              {order.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-2 py-2">
                  <span>
                    {name(i.nameAr, i.nameEn)} × {i.quantity}
                  </span>
                  <span className="whitespace-nowrap">{formatPrice(i.lineTotal, locale)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-2 flex flex-col gap-1 border-t border-line pt-2 text-sm">
              <div className="flex justify-between">
                <dt>{tt.subtotal}</dt>
                <dd>{formatPrice(order.subtotal, locale)}</dd>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-success">
                  <dt>{fill(t.checkout.discountLine, { code: order.discountCode ?? "" })}</dt>
                  <dd>−{formatPrice(order.discountAmount, locale)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>{tt.delivery}</dt>
                <dd>{formatPrice(order.deliveryFee, locale)}</dd>
              </div>
              <div className="flex justify-between text-base font-bold">
                <dt>{tt.total}</dt>
                <dd>{formatPrice(order.total, locale)}</dd>
              </div>
            </dl>
          </Card>

          <Card>
            <h2 className="mb-1 font-bold">{tt.messagesTitle}</h2>
            {waEvent && (
              <div className="mb-3 flex flex-col gap-1">
                <WhatsappButton orderId={order.id} event={waEvent} label={fill(tt.whatsappSend, { event: tm.event[waEvent] })} />
                <p className="text-xs text-muted">{tt.whatsappHelp}</p>
              </div>
            )}
            {order.messages.length === 0 ? (
              <p className="text-sm text-muted">{tt.noMessages}</p>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {order.messages.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-2">
                    <Badge value={{ QUEUED: "PENDING", SENT: "PAID", FAILED: "FAILED", SKIPPED: "CANCELLED" }[m.status]} label={tm.status[m.status]} />
                    <span className="font-semibold">{tm.channel[m.channel]}</span>
                    <span>· {tm.event[m.event as keyof typeof tm.event] ?? m.event}</span>
                    <span className="text-muted">· {dateFormat.format(m.createdAt)}</span>
                    {m.error && m.status !== "SENT" && <span className="w-full text-xs text-muted">{m.error}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 font-bold">{tt.history}</h2>
            <ol className="flex flex-col gap-3 border-s-2 border-line ps-4 text-sm">
              {order.events.map((e) => (
                <li key={e.id}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge value={e.status} label={t.order.status[e.status]} />
                    <span className="text-muted">{dateFormat.format(e.createdAt)}</span>
                    <span className="text-muted">· {e.actorName ?? tt.system}</span>
                  </div>
                  {e.note && <p className="mt-1">{e.note}</p>}
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <h2 className="mb-2 font-bold">{tt.customer}</h2>
            <p>{order.customerName}</p>
            <p dir="ltr" className="text-start text-muted">
              {order.customerPhone}
            </p>
            {order.customerEmail && (
              <p dir="ltr" className="text-start text-sm text-muted">
                {order.customerEmail}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <a href={`tel:${order.customerPhone}`} className="rounded-control border border-line px-3 py-2 text-sm font-semibold hover:bg-primary-50">
                {tt.call}
              </a>
              <a
                href={`https://wa.me/${intlPhone(order.customerPhone)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-control border border-line px-3 py-2 text-sm font-semibold hover:bg-primary-50"
              >
                {tt.whatsapp}
              </a>
            </div>
            {order.recipientName && (
              <p className="mt-3 text-sm">
                {tt.recipient}: {order.recipientName} <span dir="ltr">{order.recipientPhone}</span>
              </p>
            )}
          </Card>
          <Card>
            <h2 className="mb-2 font-bold">{tt.address}</h2>
            <p>{name(order.governorate.nameAr, order.governorate.nameEn)}</p>
            <p>{order.area}</p>
            <p className="text-muted">{order.addressLine}</p>
          </Card>
          {order.notes && (
            <Card>
              <h2 className="mb-2 font-bold">{tt.notes}</h2>
              <p className="text-sm">{order.notes}</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
