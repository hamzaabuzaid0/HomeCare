// Orders: the most important code in the store. Runs only on the server.
//
// Golden rules:
//  1. Never trust the browser: prices, fees and totals are calculated HERE from the database.
//  2. All-or-nothing: checking stock, lowering stock and saving the order happen in ONE database
//     transaction. If anything fails halfway, the database undoes everything.
//  3. No overselling: stock is lowered with "only if at least N are left", so two people can never
//     buy the last item at the same time.
import "server-only";
import type { OrderStatus } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { cairoYmd } from "@/lib/cairo-time";
import { canCollectCash, canMoveTo, RESTOCKING } from "@/lib/order-rules";
import { discountAmount, discountProblem, normalizeCode, type DiscountProblem } from "@/lib/discount-rules";
import type { PaymentMethod, Prisma } from "@/generated/prisma/client";
import { report } from "@/lib/report";

export type OrderInput = {
  locale: "ar" | "en";
  items: { slug: string; quantity: number }[];
  name: string;
  phone: string;
  email?: string;
  governorateCode: string;
  area: string;
  addressLine: string;
  notes?: string;
  paymentMethod: PaymentMethod;
  discountCode?: string;
};

export class OrderError extends Error {
  constructor(
    public code: "empty" | "unavailable" | "stock" | "governorate" | "discount",
    public details: { name?: string; count?: number; problem?: DiscountProblem; min?: number } = {},
  ) {
    super(code);
  }
}

/** "HC-2026-000001": the order number customers see. The year is the one in Cairo, wherever the server is. */
export function orderNumber(order: { number: number; createdAt: Date }) {
  return `HC-${cairoYmd(order.createdAt).slice(0, 4)}-${String(order.number).padStart(6, "0")}`;
}

export async function createOrder(input: OrderInput) {
  if (input.items.length === 0) throw new OrderError("empty");

  return db.$transaction(async (tx) => {
    const governorate = await tx.governorate.findFirst({ where: { code: input.governorateCode, isActive: true } });
    if (!governorate) throw new OrderError("governorate");

    const slugs = input.items.map((i) => i.slug);
    const products = await tx.product.findMany({ where: { slug: { in: slugs }, isActive: true } });
    if (products.length !== new Set(slugs).size) throw new OrderError("unavailable");

    const lines = input.items.map((item) => {
      const product = products.find((p) => p.slug === item.slug)!;
      return { item, product };
    });

    // Lower the stock, but ONLY if enough is left. "updateMany" with a condition returns how many
    // rows it changed: 0 means someone else bought it first, and the whole transaction is undone.
    for (const { item, product } of lines) {
      const updated = await tx.product.updateMany({
        where: { id: product.id, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (updated.count === 0) {
        const fresh = await tx.product.findUnique({ where: { id: product.id }, select: { stock: true } });
        throw new OrderError("stock", {
          name: input.locale === "ar" ? product.nameAr : product.nameEn,
          count: fresh?.stock ?? 0,
        });
      }
    }

    const subtotal = lines.reduce((sum, { item, product }) => sum + product.price * item.quantity, 0);
    const deliveryFee = governorate.deliveryFee;

    // Discount code: checked again HERE (the browser's preview could be old or faked), and its use
    // is counted in the same transaction, "only if uses are still left", so a code limited to
    // 100 uses can never be used 101 times, even by two customers at the same moment.
    let discount: { id: string; code: string; amount: number } | null = null;
    if (input.discountCode) {
      const code = normalizeCode(input.discountCode);
      const d = await tx.discount.findUnique({ where: { code } });
      const problem = discountProblem(d, subtotal);
      if (problem || !d) throw new OrderError("discount", { problem: problem ?? "notFound", min: d?.minSubtotal });
      const counted = await tx.discount.updateMany({
        where: { id: d.id, isActive: true, OR: [{ maxUses: null }, { usedCount: { lt: d.maxUses ?? 0 } }] },
        data: { usedCount: { increment: 1 } },
      });
      if (counted.count === 0) throw new OrderError("discount", { problem: "usedUp" });
      discount = { id: d.id, code: d.code, amount: discountAmount(d, subtotal) };
    }
    const discountTotal = discount?.amount ?? 0;

    return tx.order.create({
      data: {
        paymentMethod: input.paymentMethod,
        customerName: input.name,
        customerPhone: input.phone,
        customerEmail: input.email || null,
        governorateId: governorate.id,
        area: input.area,
        addressLine: input.addressLine,
        notes: input.notes || null,
        subtotal,
        deliveryFee,
        discountId: discount?.id ?? null,
        discountCode: discount?.code ?? null,
        discountAmount: discountTotal,
        total: subtotal - discountTotal + deliveryFee,
        locale: input.locale,
        items: {
          // Snapshot: name and price are COPIED, so this order never changes when the product does
          create: lines.map(({ item, product }) => ({
            productId: product.id,
            nameAr: product.nameAr,
            nameEn: product.nameEn,
            unitPrice: product.price,
            quantity: item.quantity,
            lineTotal: product.price * item.quantity,
          })),
        },
        events: { create: { status: "NEW", note: `Order placed (${input.paymentMethod})` } },
      },
      include: { items: true, governorate: true },
    });
  });
}

/** Undo what placing the order took: put the items back in stock and give the discount use back. */
async function releaseOrder(tx: Prisma.TransactionClient, orderId: string) {
  const order = await tx.order.findUnique({ where: { id: orderId }, select: { discountId: true, items: { select: { productId: true, quantity: true } } } });
  if (!order) return;
  for (const item of order.items) {
    await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
  }
  if (order.discountId) {
    await tx.discount.updateMany({ where: { id: order.discountId, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
  }
}

/** Cancel an order and put its items back in stock. Safe to call twice: only acts on a non-cancelled order. */
export async function cancelOrderAndRestock(orderId: string, note: string, paymentStatus?: "FAILED") {
  return db.$transaction(async (tx) => {
    const changed = await tx.order.updateMany({
      where: { id: orderId, status: { notIn: ["CANCELLED", "RETURNED"] } },
      data: { status: "CANCELLED", ...(paymentStatus ? { paymentStatus } : {}) },
    });
    if (changed.count === 0) return false; // already cancelled/returned: don't restock twice
    await releaseOrder(tx, orderId);
    await tx.orderEvent.create({ data: { orderId, status: "CANCELLED", note } });
    return true;
  });
}

/** Write a payment problem in the order's history, once per Paymob transaction: the same signed
 *  message can arrive many times (Paymob retries, and a customer can reload the return page). */
async function notePaymentOnce(order: { id: string; status: OrderStatus }, transactionId: string, note: string) {
  await db.$transaction(async (tx) => {
    const first = await tx.order.updateMany({
      where: { id: order.id, OR: [{ paymobTransaction: null }, { paymobTransaction: { not: transactionId } }] },
      data: { paymobTransaction: transactionId },
    });
    if (first.count > 0) await tx.orderEvent.create({ data: { orderId: order.id, status: order.status, note } });
  });
}

/**
 * Record Paymob's verified result. Called from BOTH the customer's return and the webhook,
 * so it must be idempotent: only a PENDING payment can change.
 */
export async function applyPaymentResult(r: { paymobOrderId: number; success: boolean; pending: boolean; transactionId: string; amount: number; currency: string }) {
  const order = await db.order.findUnique({ where: { paymobOrderId: r.paymobOrderId } });
  if (!order) return null;

  // Second safety check, after the signature: was it the RIGHT amount? A real payment for 1 EGP must
  // never mark a 1,000 EGP order as paid. We don't guess what happened: a person has to look.
  if (r.success && !r.pending && (r.amount !== order.total || r.currency !== "EGP")) {
    report(`Payment for order ${order.id} doesn't match: got ${r.amount} ${r.currency}, expected ${order.total} EGP`, null);
    await notePaymentOnce(order, r.transactionId, `WRONG AMOUNT PAID: got ${r.amount / 100} ${r.currency}, expected ${order.total / 100} EGP. Check Paymob transaction ${r.transactionId}`);
    return order;
  }

  // Rare but important: money arrived for an order we already cancelled (e.g. it expired a moment before).
  // Never ignore money silently: record it loudly so the admin can refund it.
  if (r.success && !r.pending && order.paymentStatus === "FAILED") {
    report(`Payment received for cancelled order ${order.id}: needs a refund`, null);
    await notePaymentOnce(order, r.transactionId, `PAID AFTER CANCELLATION: refund needed (Paymob transaction ${r.transactionId})`);
    return order;
  }
  if (order.paymentStatus !== "PENDING" || r.pending) return order;

  if (r.success) {
    const paid = await db.order.updateMany({
      where: { id: order.id, paymentStatus: "PENDING" },
      data: { paymentStatus: "PAID", paidAt: new Date(), paymobTransaction: r.transactionId },
    });
    if (paid.count > 0) {
      await db.orderEvent.create({ data: { orderId: order.id, status: order.status, note: `Paid online (Paymob transaction ${r.transactionId})` } });
    }
  } else {
    await db.order.update({ where: { id: order.id }, data: { paymobTransaction: r.transactionId } });
    await cancelOrderAndRestock(order.id, `Online payment failed (Paymob transaction ${r.transactionId})`, "FAILED");
  }
  return db.order.findUnique({ where: { id: order.id } });
}

/** Paymob's payment page expires after 60 minutes (see paymob.ts). We wait a bit longer, in case a
 *  last-minute payment is still on its way to us, then give up on the payment. */
export const UNPAID_ONLINE_ORDER_MINUTES = 75;

/**
 * Cancel online orders that were never paid (customer closed the payment page, card declined, …)
 * and put their stock back. Without this, abandoned payments would hold stock forever.
 * Runs whenever someone places an order or opens an order page. After launch (Phase 11)
 * a scheduled job will also run it every few minutes.
 */
export async function expireUnpaidOnlineOrders(): Promise<number> {
  const cutoff = new Date(Date.now() - UNPAID_ONLINE_ORDER_MINUTES * 60_000);
  const stale = await db.order.findMany({
    where: { paymentMethod: "ONLINE", paymentStatus: "PENDING", status: { not: "CANCELLED" }, createdAt: { lt: cutoff } },
    select: { id: true },
  });
  let cancelled = 0;
  for (const { id } of stale) {
    if (await cancelOrderAndRestock(id, `Online payment not completed within ${UNPAID_ONLINE_ORDER_MINUTES} minutes`, "FAILED")) cancelled++;
  }
  return cancelled;
}

/**
 * An admin moves an order to its next status (confirm, ship, deliver, cancel, return).
 * Safe against two admins clicking at the same moment: the update only happens if the order is
 * STILL in the status the admin was looking at ("optimistic concurrency"). Otherwise → "conflict".
 * Cancelled/returned orders put their items back in stock, all in one transaction.
 */
export async function moveOrder(orderId: string, from: OrderStatus, to: OrderStatus, actorName: string, note?: string) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true, paymentMethod: true, paymentStatus: true } });
    if (!order || order.status !== from) return "conflict" as const;
    if (!canMoveTo(order, to)) return "not-allowed" as const;

    const changed = await tx.order.updateMany({ where: { id: orderId, status: from }, data: { status: to } });
    if (changed.count === 0) return "conflict" as const;

    if (RESTOCKING.includes(to)) await releaseOrder(tx, orderId);
    await tx.orderEvent.create({ data: { orderId, status: to, note: note || null, actorName } });
    return "ok" as const;
  });
}

/** The money went back to the customer (Paymob refund, or cash handed back). */
export async function markRefunded(orderId: string, actorName: string) {
  return db.$transaction(async (tx) => {
    const changed = await tx.order.updateMany({
      where: { id: orderId, paymentStatus: "PAID", status: { in: ["CANCELLED", "RETURNED"] } },
      data: { paymentStatus: "REFUNDED" },
    });
    if (changed.count === 0) return "conflict" as const;
    const o = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { status: true } });
    await tx.orderEvent.create({ data: { orderId, status: o.status, note: "Refunded to the customer", actorName } });
    return "ok" as const;
  });
}

/** Cash on delivery: the courier handed over the money. */
export async function collectCash(orderId: string, actorName: string) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true, paymentMethod: true, paymentStatus: true } });
    if (!order || !canCollectCash(order)) return "conflict" as const;
    const changed = await tx.order.updateMany({ where: { id: orderId, paymentStatus: "PENDING" }, data: { paymentStatus: "PAID", paidAt: new Date() } });
    if (changed.count === 0) return "conflict" as const;
    await tx.orderEvent.create({ data: { orderId, status: order.status, note: "Cash collected", actorName } });
    return "ok" as const;
  });
}
