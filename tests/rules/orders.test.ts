// Orders: the code that handles money and stock.
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { applyPaymentResult, cancelOrderAndRestock, collectCash, expireUnpaidOnlineOrders, markRefunded, moveOrder, OrderError } from "@/lib/orders";
import { CHEAP, code, onlineOrder, order, orderNow, PRODUCT, reset, stockOf } from "./support/data";

beforeEach(reset);

const problem = (p: Promise<unknown>) => p.then(() => null, (e) => (e instanceof OrderError ? { code: e.code, ...e.details } : e));
const usesOf = async (c: string) => (await db.discount.findUniqueOrThrow({ where: { code: c } })).usedCount;

describe("placing an order", () => {
  it("adds up products and delivery, and lowers the stock", async () => {
    const o = await order();
    expect(o).toMatchObject({ subtotal: 1990_00, deliveryFee: 60_00, discountAmount: 0, total: 2050_00, status: "NEW", paymentStatus: "PENDING" });
    expect(await stockOf()).toBe(18);
    expect((await orderNow(o.id)).events).toHaveLength(1);
  });

  it.each([["CAI", 60_00], ["ALX", 75_00], ["ASN", 90_00]])("uses the delivery fee of %s", async (governorateCode, fee) => {
    expect((await order({ governorateCode })).deliveryFee).toBe(fee);
  });

  it("keeps the price of the moment, even if it changes later", async () => {
    const o = await order();
    await db.product.update({ where: { slug: PRODUCT }, data: { price: 1_00, nameEn: "Changed" } });
    const later = await orderNow(o.id);
    expect(later.total).toBe(2050_00);
    expect(later.items[0]).toMatchObject({ unitPrice: 995_00, nameEn: "Electric Neck & Shoulder Massager" });
    await db.product.update({ where: { slug: PRODUCT }, data: { nameEn: "Electric Neck & Shoulder Massager" } });
  });

  it("refuses an empty cart, an unknown product, a hidden product and an unknown governorate", async () => {
    expect(await problem(order({ items: [] }))).toMatchObject({ code: "empty" });
    expect(await problem(order({ items: [{ slug: "nope", quantity: 1 }] }))).toMatchObject({ code: "unavailable" });
    await db.product.update({ where: { slug: CHEAP }, data: { isActive: false } });
    expect(await problem(order({ items: [{ slug: CHEAP, quantity: 1 }] }))).toMatchObject({ code: "unavailable" });
    expect(await problem(order({ governorateCode: "XXX" }))).toMatchObject({ code: "governorate" });
    expect(await db.order.count()).toBe(0);
  });

  it("all or nothing: if one product is short, nothing is taken from the others", async () => {
    await db.product.update({ where: { slug: CHEAP }, data: { stock: 1 } });
    expect(await problem(order({ items: [{ slug: PRODUCT, quantity: 2 }, { slug: CHEAP, quantity: 2 }] }))).toMatchObject({ code: "stock", count: 1 });
    expect(await stockOf()).toBe(20);
    expect(await stockOf(CHEAP)).toBe(1);
  });

  it("10 people buying the last 3 at the same moment: exactly 3 succeed", async () => {
    await db.product.update({ where: { slug: PRODUCT }, data: { stock: 3 } });
    const results = await Promise.all(Array.from({ length: 10 }, () => problem(order({ items: [{ slug: PRODUCT, quantity: 1 }] }))));
    expect(results.filter((r) => r === null)).toHaveLength(3);
    expect(results.filter((r) => r?.code === "stock")).toHaveLength(7);
    expect(await stockOf()).toBe(0);
  });
});

describe("discount codes on orders", () => {
  it("take money off the products, never off the delivery", async () => {
    await code("TEN");
    expect(await order({ discountCode: " ten " })).toMatchObject({ discountAmount: 199_00, total: 1990_00 - 199_00 + 60_00, discountCode: "TEN" });
    await code("HUGE", { type: "FIXED", value: 99_999_00 });
    expect(await order({ discountCode: "HUGE" })).toMatchObject({ discountAmount: 1990_00, total: 60_00 });
  });
  it("a bad code stops the order and gives the stock back", async () => {
    expect(await problem(order({ discountCode: "NOPE" }))).toMatchObject({ code: "discount", problem: "notFound" });
    await code("BIG", { minSubtotal: 5000_00 });
    expect(await problem(order({ discountCode: "BIG" }))).toMatchObject({ code: "discount", problem: "minSubtotal", min: 5000_00 });
    expect(await stockOf()).toBe(20);
  });
  it("a code with 2 uses left, used by 6 people at once: exactly 2 get it", async () => {
    await code("TWO", { maxUses: 2 });
    const results = await Promise.all(Array.from({ length: 6 }, () => problem(order({ discountCode: "TWO", items: [{ slug: PRODUCT, quantity: 1 }] }))));
    expect(results.filter((r) => r === null)).toHaveLength(2);
    expect(await usesOf("TWO")).toBe(2);
    expect(await stockOf()).toBe(18);
  });
});

describe("cancelling", () => {
  it("gives back stock and the code use, but only once", async () => {
    await code("TEN");
    const o = await order({ discountCode: "TEN" });
    expect(await usesOf("TEN")).toBe(1);
    expect(await cancelOrderAndRestock(o.id, "test")).toBe(true);
    expect(await cancelOrderAndRestock(o.id, "again")).toBe(false);
    expect(await stockOf()).toBe(20);
    expect(await usesOf("TEN")).toBe(0);
  });
});

describe("the admin moves an order along", () => {
  it("the whole way, then cash, then returned and refunded", async () => {
    const o = await order();
    expect(await moveOrder(o.id, "NEW", "CONFIRMED", "Mona")).toBe("ok");
    expect(await moveOrder(o.id, "CONFIRMED", "SHIPPED", "Mona")).toBe("ok");
    expect(await collectCash(o.id, "Mona")).toBe("conflict"); // not delivered yet
    expect(await moveOrder(o.id, "SHIPPED", "DELIVERED", "Mona")).toBe("ok");
    expect(await markRefunded(o.id, "Mona")).toBe("conflict"); // nothing to refund
    expect(await collectCash(o.id, "Mona")).toBe("ok");
    expect(await collectCash(o.id, "Mona")).toBe("conflict"); // only once
    expect(await stockOf()).toBe(18);
    expect(await moveOrder(o.id, "DELIVERED", "RETURNED", "Mona", "broken")).toBe("ok");
    expect(await stockOf()).toBe(20);
    expect(await markRefunded(o.id, "Mona")).toBe("ok");
    expect(await markRefunded(o.id, "Mona")).toBe("conflict");
    const end = await orderNow(o.id);
    expect(end).toMatchObject({ status: "RETURNED", paymentStatus: "REFUNDED" });
    expect(end.events.at(-2)).toMatchObject({ note: "broken", actorName: "Mona" });
  });

  it("refuses skipped steps and out-of-date pages", async () => {
    const o = await order();
    expect(await moveOrder(o.id, "NEW", "SHIPPED", "Mona")).toBe("not-allowed");
    expect(await moveOrder(o.id, "CONFIRMED", "SHIPPED", "Mona")).toBe("conflict");
    expect(await moveOrder("nope", "NEW", "CONFIRMED", "Mona")).toBe("conflict");
  });

  it("two admins cancelling at the same moment: stock comes back once", async () => {
    const o = await order();
    const results = await Promise.all([1, 2, 3].map((n) => moveOrder(o.id, "NEW", "CANCELLED", `Admin ${n}`, "x")));
    expect(results.sort()).toEqual(["conflict", "conflict", "ok"]);
    expect(await stockOf()).toBe(20);
  });
});

describe("online payments", () => {
  const pay = (o: { paymobOrderId: number | null; total: number }, change = {}) =>
    applyPaymentResult({ paymobOrderId: o.paymobOrderId!, success: true, pending: false, transactionId: "t1", amount: o.total, currency: "EGP", ...change });

  it("paid: marked once, even if Paymob says it three times", async () => {
    const o = await onlineOrder();
    await Promise.all([pay(o), pay(o), pay(o)]);
    const after = await orderNow(o.id);
    expect(after).toMatchObject({ status: "NEW", paymentStatus: "PAID", paymobTransaction: "t1" });
    expect(after.events.filter((e) => e.note?.startsWith("Paid online"))).toHaveLength(1);
  });

  it("failed: cancelled, and the stock comes back", async () => {
    const o = await onlineOrder();
    await pay(o, { success: false });
    expect(await orderNow(o.id)).toMatchObject({ status: "CANCELLED", paymentStatus: "FAILED" });
    expect(await stockOf()).toBe(20);
  });

  it("still pending: nothing changes", async () => {
    const o = await onlineOrder();
    await pay(o, { pending: true });
    expect(await orderNow(o.id)).toMatchObject({ status: "NEW", paymentStatus: "PENDING" });
  });

  it.each([[{ amount: 1_00 }], [{ currency: "USD" }]])("the wrong amount never counts as paid: %o", async (change) => {
    const o = await onlineOrder();
    await pay(o, change);
    await pay(o, change);
    const after = await orderNow(o.id);
    expect(after.paymentStatus).toBe("PENDING");
    expect(after.events.filter((e) => e.note?.startsWith("WRONG AMOUNT"))).toHaveLength(1);
  });

  it("money for an order that was already cancelled is written down loudly", async () => {
    const o = await onlineOrder();
    await cancelOrderAndRestock(o.id, "expired", "FAILED");
    await pay(o);
    const after = await orderNow(o.id);
    expect(after.paymentStatus).toBe("FAILED");
    expect(after.events.at(-1)?.note).toContain("PAID AFTER CANCELLATION");
  });

  it("an unknown payment is ignored", async () => {
    expect(await pay({ paymobOrderId: 1, total: 1 })).toBeNull();
  });

  it("unpaid online orders give up after 75 minutes; everything else is left alone", async () => {
    const minutesAgo = (m: number) => ({ createdAt: new Date(Date.now() - m * 60_000) });
    const old = await onlineOrder();
    const recent = await onlineOrder();
    const paid = await onlineOrder();
    const cash = await order();
    await db.order.update({ where: { id: old.id }, data: minutesAgo(76) });
    await db.order.update({ where: { id: recent.id }, data: minutesAgo(74) });
    await db.order.update({ where: { id: paid.id }, data: { ...minutesAgo(500), paymentStatus: "PAID" } });
    await db.order.update({ where: { id: cash.id }, data: minutesAgo(500) });
    expect(await expireUnpaidOnlineOrders()).toBe(1);
    expect(await orderNow(old.id)).toMatchObject({ status: "CANCELLED", paymentStatus: "FAILED" });
    for (const o of [recent, paid, cash]) expect((await orderNow(o.id)).status).toBe("NEW");
    expect(await stockOf()).toBe(14);
  });
});
