// Order confirmation: /ar/order/<long random id>
// The id is long and random (a "cuid"), so nobody can guess another customer's order address.
// We still show as little personal data as possible: the phone number is partly hidden.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { fill } from "@/i18n";
import { getDictionary, getLocale } from "@/i18n/server";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { expireUnpaidOnlineOrders, orderNumber } from "@/lib/orders";
import { ClearCart } from "@/components/clear-cart";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary();
  return { title: t.order.number, robots: { index: false, follow: false } };
}

export default function OrderPage(props: PageProps<"/[lang]/order/[id]">) {
  // Orders change (payment arrives, status updates), so this page is always read fresh, never cached.
  return (
    <Suspense fallback={<div className="mx-auto h-96 max-w-2xl animate-pulse rounded-card bg-surface" />}>
      <OrderDetails {...props} />
    </Suspense>
  );
}

function maskPhone(phone: string) {
  return `${phone.slice(0, 3)}*****${phone.slice(-3)}`;
}

async function OrderDetails({ params, searchParams }: PageProps<"/[lang]/order/[id]">) {
  const [{ id }, query, locale, t] = await Promise.all([params, searchParams, getLocale(), getDictionary()]);
  await connection(); // read the clock at request time, not while pre-building the page
  await expireUnpaidOnlineOrders(); // an old unpaid order shows as cancelled, not "waiting" forever
  const order = await db.order.findUnique({ where: { id }, include: { items: true, governorate: true } });
  if (!order) notFound();

  const ar = locale === "ar";
  const failed = order.paymentStatus === "FAILED";
  const waiting = order.paymentMethod === "ONLINE" && order.paymentStatus === "PENDING";

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      {/* The order went through: empty the cart. (After a failed payment the cart is kept, to try again.) */}
      {query.placed === "1" && !failed && <ClearCart />}

      <div className={`flex flex-col items-center gap-2 rounded-card p-6 text-center ${failed ? "bg-warning-bg" : "bg-primary-50"}`}>
        <span className="text-5xl" aria-hidden="true">{failed ? "⚠️" : "✅"}</span>
        <h1 className="text-2xl font-bold">{failed ? t.order.paymentFailed : t.order.title}</h1>
        {failed && <p className="text-sm">{t.order.retryNote}</p>}
        <p className="text-sm text-muted">{t.order.number}</p>
        <p className="text-2xl font-bold tracking-wider text-primary-800" dir="ltr">{orderNumber(order)}</p>
        {!failed && <p className="text-sm text-muted">{t.order.keep}</p>}
      </div>

      {!failed && (
        <p className="rounded-card bg-surface p-4 shadow-card">
          {order.paymentStatus === "PAID" ? `💳 ${t.order.paid}` : waiting ? `⏳ ${t.order.paymentPending}` : `📞 ${fill(t.order.callNote, { phone: maskPhone(order.customerPhone) })}`}
        </p>
      )}

      <section className="flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card">
        <h2 className="text-lg font-bold">{t.order.items}</h2>
        <ul className="flex flex-col gap-2 text-sm">
          {order.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-2">
              <span>{ar ? i.nameAr : i.nameEn} × {i.quantity}</span>
              <span className="shrink-0">{formatPrice(i.lineTotal, locale)}</span>
            </li>
          ))}
        </ul>
        <dl className="flex flex-col gap-1 border-t border-line pt-3 text-sm">
          <div className="flex justify-between"><dt>{t.checkout.subtotal}</dt><dd>{formatPrice(order.subtotal, locale)}</dd></div>
          {order.discountAmount > 0 && (
            <div className="flex justify-between text-success"><dt>{fill(t.checkout.discountLine, { code: order.discountCode ?? "" })}</dt><dd>−{formatPrice(order.discountAmount, locale)}</dd></div>
          )}
          <div className="flex justify-between"><dt>{t.checkout.delivery}</dt><dd>{formatPrice(order.deliveryFee, locale)}</dd></div>
          <div className="flex justify-between text-lg font-bold"><dt>{t.checkout.total}</dt><dd>{formatPrice(order.total, locale)}</dd></div>
        </dl>
      </section>

      <section className="grid gap-4 rounded-card bg-surface p-4 text-sm shadow-card sm:grid-cols-2">
        <div>
          <h2 className="font-bold">{t.order.deliverTo}</h2>
          <p>{order.customerName}</p>
          <p className="text-muted">{order.area}, {ar ? order.governorate.nameAr : order.governorate.nameEn}</p>
        </div>
        <div>
          <h2 className="font-bold">{t.order.method}</h2>
          <p>{order.paymentMethod === "COD" ? t.checkout.cod : t.checkout.card}</p>
          <p className="text-muted">{t.order.status[order.status]}</p>
        </div>
      </section>
    </div>
  );
}
