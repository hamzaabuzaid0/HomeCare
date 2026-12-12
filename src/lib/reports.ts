// Numbers for the sales dashboard. The DATABASE does the adding-up (SUM, COUNT, GROUP BY) and
// sends back a few small rows: much faster than loading every order into the website.
//
// What counts as a SALE: not cancelled or returned, and either cash on delivery or paid online.
// (An online order that's still waiting for payment isn't money yet.)
// Amounts are what the customer pays: after discounts, including delivery.
import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { cairoStartOfDay, cairoYmd } from "@/lib/cairo-time";

const SALE = Prisma.sql`o.status NOT IN ('CANCELLED', 'RETURNED') AND (o."paymentMethod" = 'COD' OR o."paymentStatus" = 'PAID')`;
export const LOW_STOCK = 5;
export const CHART_DAYS = 30;

export type Period = { revenue: number; orders: number };

export async function salesSummary() {
  const today = cairoStartOfDay(0);
  const week = cairoStartOfDay(6); // today + the 6 days before = 7 days
  const month = cairoStartOfDay(CHART_DAYS - 1);
  const [row] = await db.$queryRaw<
    { r1: number; n1: number; r7: number; n7: number; r30: number; n30: number }[]
  >`
    SELECT coalesce(sum(total) FILTER (WHERE o."createdAt" >= ${today}), 0)::int AS r1,
           count(*) FILTER (WHERE o."createdAt" >= ${today})::int AS n1,
           coalesce(sum(total) FILTER (WHERE o."createdAt" >= ${week}), 0)::int AS r7,
           count(*) FILTER (WHERE o."createdAt" >= ${week})::int AS n7,
           coalesce(sum(total), 0)::int AS r30,
           count(*)::int AS n30
    FROM "Order" o
    WHERE o."createdAt" >= ${month} AND ${SALE}`;
  return {
    today: { revenue: row.r1, orders: row.n1 },
    week: { revenue: row.r7, orders: row.n7 },
    month: { revenue: row.r30, orders: row.n30 },
  } satisfies Record<string, Period>;
}

/** One row per Cairo day for the last 30 days, including days with no sales (as 0). */
export async function dailySales() {
  const from = cairoStartOfDay(CHART_DAYS - 1);
  // createdAt is stored in UTC without saying so: first tell the database "this is UTC", THEN convert to
  // Cairo. With only the second step, orders between midnight and 4 AM landed on the day before.
  const rows = await db.$queryRaw<{ day: string; revenue: number; orders: number }[]>`
    SELECT to_char((o."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Africa/Cairo')::date, 'YYYY-MM-DD') AS day,
           sum(total)::int AS revenue, count(*)::int AS orders
    FROM "Order" o
    WHERE o."createdAt" >= ${from} AND ${SALE}
    GROUP BY 1`;
  const byDay = new Map(rows.map((r) => [r.day, r]));
  return Array.from({ length: CHART_DAYS }, (_, i) => {
    const day = cairoYmd(cairoStartOfDay(CHART_DAYS - 1 - i));
    return { day, revenue: byDay.get(day)?.revenue ?? 0, orders: byDay.get(day)?.orders ?? 0 };
  });
}

/** Best sellers of the last 30 days, by money (product prices, before order discounts). */
export async function topProducts(limit = 5) {
  const from = cairoStartOfDay(CHART_DAYS - 1);
  const rows = await db.$queryRaw<{ id: string; quantity: number; revenue: number }[]>`
    SELECT i."productId" AS id, sum(i.quantity)::int AS quantity, sum(i."lineTotal")::int AS revenue
    FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId"
    WHERE o."createdAt" >= ${from} AND ${SALE}
    GROUP BY 1 ORDER BY revenue DESC, quantity DESC
    LIMIT ${limit}`;
  const products = await db.product.findMany({
    where: { id: { in: rows.map((r) => r.id) } },
    select: { id: true, nameAr: true, nameEn: true, stock: true },
  });
  return rows.map((r) => ({ ...r, product: products.find((p) => p.id === r.id) }));
}

/** Things someone should act on today. */
export async function needsAttention() {
  const [toConfirm, lowStock, refunds] = await Promise.all([
    db.order.count({ where: { status: "NEW", OR: [{ paymentMethod: "COD" }, { paymentStatus: "PAID" }] } }),
    db.product.findMany({
      where: { isActive: true, stock: { lte: LOW_STOCK } },
      orderBy: { stock: "asc" },
      take: 10,
      select: { id: true, nameAr: true, nameEn: true, stock: true },
    }),
    db.order.findMany({
      where: { paymentStatus: "PAID", status: { in: ["CANCELLED", "RETURNED"] } },
      orderBy: { createdAt: "asc" },
      take: 10,
      select: { id: true, number: true, createdAt: true, total: true, paymentMethod: true },
    }),
  ]);
  return { toConfirm, lowStock, refunds };
}
