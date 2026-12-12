// The numbers on the sales dashboard.
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { cairoDayStart, cairoStartOfDay, cairoYmd } from "@/lib/cairo-time";
import { dailySales, needsAttention, salesSummary, topProducts } from "@/lib/reports";
import { CHEAP, onlineOrder, order, PRODUCT, reset } from "./support/data";

beforeEach(reset);
const at = (id: string, createdAt: Date) => db.order.update({ where: { id }, data: { createdAt } });
const set = (id: string, data: Parameters<typeof db.order.update>[0]["data"]) => db.order.update({ where: { id }, data });
const hours = (n: number) => n * 3600_000;

describe("sales", () => {
  it("count cash orders and paid online orders, not cancelled, returned or unpaid ones", async () => {
    await order();
    await set((await onlineOrder()).id, { paymentStatus: "PAID" });
    await onlineOrder();
    await set((await order()).id, { status: "CANCELLED" });
    await set((await order()).id, { status: "RETURNED" });
    expect((await salesSummary()).today).toEqual({ revenue: 4100_00, orders: 2 });
  });

  it("today, 7 days and 30 days start at midnight in Cairo", async () => {
    const before = (days: number) => new Date(cairoStartOfDay(days).getTime() - 1000);
    await at((await order()).id, cairoStartOfDay(0));
    await at((await order()).id, before(0)); // one second before midnight: yesterday
    await at((await order()).id, before(6));
    await at((await order()).id, before(29));
    const s = await salesSummary();
    expect([s.today.orders, s.week.orders, s.month.orders]).toEqual([1, 2, 3]);
  });

  it("the chart puts an order on the right Cairo day, at every hour", async () => {
    const day = cairoYmd(cairoStartOfDay(3));
    const start = cairoDayStart(day).getTime();
    for (const h of [0, 1, 3, 12, 22, 23.9]) await at((await order()).id, new Date(start + hours(h)));
    const days = await dailySales();
    expect(days).toHaveLength(30);
    expect(days.filter((d) => d.orders)).toEqual([{ day, revenue: 6 * 2050_00, orders: 6 }]);
    expect(days.at(-1)?.day).toBe(cairoYmd(new Date()));
  });

  it("best sellers come first, by money", async () => {
    await order({ items: [{ slug: CHEAP, quantity: 5 }, { slug: PRODUCT, quantity: 5 }] });
    const top = await topProducts();
    expect(top.map((t) => t.product?.nameEn)[0]).toBe("Electric Neck & Shoulder Massager");
    expect(top[0]).toMatchObject({ quantity: 5, revenue: 4975_00 });
  });

  it("lists what needs attention", async () => {
    expect(await needsAttention()).toEqual({ toConfirm: 0, lowStock: [], refunds: [] });
    await order();
    await onlineOrder(); // not paid: nothing to confirm yet
    const refund = await order();
    await set(refund.id, { status: "RETURNED", paymentStatus: "PAID" });
    await db.product.update({ where: { slug: CHEAP }, data: { stock: 5 } });
    const todo = await needsAttention();
    expect(todo.toConfirm).toBe(1);
    expect(todo.lowStock.map((p) => p.stock)).toEqual([5]);
    expect(todo.refunds.map((o) => o.id)).toEqual([refund.id]);
  });
});
