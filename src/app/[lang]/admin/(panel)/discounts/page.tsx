import { Suspense } from "react";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { can } from "@/lib/permissions";
import { formatPrice } from "@/lib/format";
import { SHOP_TIME_ZONE } from "@/lib/cairo-time";
import { fill } from "@/i18n";
import { getDictionary, getLocale } from "@/i18n/server";
import { AddDiscountForm, DiscountToggle } from "@/components/admin/discount-forms";
import { Alert, Badge, Card, TableSkeleton } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Discounts" };

export default async function DiscountsPage() {
  const t = await getDictionary();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t.admin.discounts.title}</h1>
      <p className="text-sm text-muted">{t.admin.discounts.help}</p>
      <Suspense fallback={<TableSkeleton rows={4} />}>
        <Discounts />
      </Suspense>
    </div>
  );
}

async function Discounts() {
  const [user, locale, t] = await Promise.all([requireAdmin({ discount: ["view"] }), getLocale(), getDictionary()]);
  const td = t.admin.discounts;
  const canManage = can(user.role, { discount: ["manage"] });
  const discounts = await db.discount.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  const now = new Date();
  const date = (d: Date) =>
    new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium", timeZone: SHOP_TIME_ZONE }).format(d);

  return (
    <>
      {!canManage && <Alert tone="warning">{td.readOnly}</Alert>}
      {canManage && (
        <Card>
          <h2 className="mb-3 text-lg font-bold">{td.add}</h2>
          <AddDiscountForm t={td} />
        </Card>
      )}
      <Card>
        {discounts.length === 0 ? (
          <p className="py-6 text-center text-muted">{td.none}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {discounts.map((d) => {
              const status = !d.isActive
                ? "off"
                : d.endsAt && now > d.endsAt
                  ? "expired"
                  : d.maxUses !== null && d.usedCount >= d.maxUses
                    ? "usedUp"
                    : d.startsAt && now < d.startsAt
                      ? "scheduled"
                      : "active";
              const badge = { active: "PAID", off: "CANCELLED", scheduled: "NEW", expired: "CANCELLED", usedUp: "PENDING" }[status];
              const details = [
                d.minSubtotal > 0 && fill(td.min, { amount: formatPrice(d.minSubtotal, locale) }),
                d.startsAt && fill(td.from, { date: date(d.startsAt) }),
                d.endsAt && fill(td.until, { date: date(d.endsAt) }),
                d.maxUses !== null ? fill(td.uses, { used: d.usedCount, max: d.maxUses }) : fill(td.usesUnlimited, { used: d.usedCount }),
              ].filter(Boolean);
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-48 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span dir="ltr" className="font-mono text-lg font-bold">{d.code}</span>
                      <span className="font-semibold text-primary-800">
                        {d.type === "PERCENT" ? `${d.value}%` : formatPrice(d.value, locale)}
                      </span>
                    </p>
                    <p className="text-sm text-muted">{details.join(" · ")}</p>
                  </div>
                  <Badge value={badge} label={td.status[status]} />
                  {canManage && <DiscountToggle id={d.id} active={d.isActive} t={td} />}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
