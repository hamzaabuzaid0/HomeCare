"use server";
// Admin actions on an order. Each one: 1) checks the login + permission on the server,
// 2) validates the input, 3) changes the database safely, 4) writes the audit log.
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { OrderStatus } from "@/generated/prisma/enums";
import { audit, requireAdminAction } from "@/lib/admin";
import { db } from "@/lib/db";
import { collectCash, markRefunded, moveOrder, orderNumber } from "@/lib/orders";
import { RESTOCKING } from "@/lib/order-rules";
import { notifyOrder } from "@/lib/notify";

export type ActionResult = { ok: true } | { ok: false; error: "conflict" | "reason" | "generic" };

const moveSchema = z.object({
  orderId: z.string().min(1).max(40),
  from: z.enum(OrderStatus),
  to: z.enum(OrderStatus),
  note: z.string().trim().max(300).optional(),
});

async function label(orderId: string) {
  const o = await db.order.findUnique({ where: { id: orderId }, select: { number: true, createdAt: true } });
  return o ? orderNumber(o) : orderId;
}

export async function changeOrderStatus(input: z.input<typeof moveSchema>): Promise<ActionResult> {
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "generic" };
  const { orderId, from, to, note } = parsed.data;

  const user = await requireAdminAction(to === "CANCELLED" ? { order: ["cancel"] } : { order: ["update"] });
  const restocks = RESTOCKING.includes(to);
  if (restocks && !note) return { ok: false, error: "reason" };

  const result = await moveOrder(orderId, from, to, user.name, note);
  if (result !== "ok") {
    refresh(); // show the admin the order as it is NOW
    return { ok: false, error: result === "conflict" ? "conflict" : "generic" };
  }

  await audit(user, "order.status", await label(orderId), { from, to, ...(note ? { note } : {}) });
  if (restocks) updateTag("products"); // stock went up: the shop must show it
  // Tell the customer (email now; WhatsApp is a button on the order page)
  if (to === "SHIPPED" || to === "DELIVERED" || to === "CANCELLED") {
    await notifyOrder(orderId, to === "SHIPPED" ? "shipped" : to === "DELIVERED" ? "delivered" : "cancelled", { note });
  }
  refresh();
  return { ok: true };
}

export async function markCashCollected(orderId: string): Promise<ActionResult> {
  if (typeof orderId !== "string" || orderId.length > 40) return { ok: false, error: "generic" };
  const user = await requireAdminAction({ order: ["update"] });
  const result = await collectCash(orderId, user.name);
  refresh();
  if (result !== "ok") return { ok: false, error: "conflict" };
  await audit(user, "order.cash", await label(orderId));
  return { ok: true };
}

export async function markOrderRefunded(orderId: string): Promise<ActionResult> {
  if (typeof orderId !== "string" || orderId.length > 40) return { ok: false, error: "generic" };
  const user = await requireAdminAction({ order: ["cancel"] });
  const result = await markRefunded(orderId, user.name);
  refresh();
  if (result !== "ok") return { ok: false, error: "conflict" };
  await audit(user, "order.refunded", await label(orderId));
  return { ok: true };
}
