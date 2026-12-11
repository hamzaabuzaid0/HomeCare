"use server";
import { refresh } from "next/cache";
import { audit, requireAdminAction } from "@/lib/admin";
import { db } from "@/lib/db";
import { deliver } from "@/lib/notify";
import { orderForMessage } from "@/lib/notify";
import { whatsappText, type CustomerEvent } from "@/lib/message-templates";

const EVENTS: CustomerEvent[] = ["placed", "paid", "shipped", "delivered", "cancelled"];

/** Try a failed email/Telegram message again (now, not in the background, so the admin sees the result). */
export async function retryMessage(id: string) {
  await requireAdminAction({ order: ["update"] });
  if (typeof id !== "string" || id.length > 40) return;
  await deliver(id);
  refresh();
}

/**
 * Click-to-send WhatsApp: the server builds the message (so staff can't make a typo in prices),
 * records that it was sent, and returns the wa.me link the browser opens.
 */
export async function prepareWhatsapp(orderId: string, event: CustomerEvent): Promise<string | null> {
  const user = await requireAdminAction({ order: ["update"] });
  if (typeof orderId !== "string" || !EVENTS.includes(event)) return null;
  const note =
    event === "cancelled"
      ? (await db.orderEvent.findFirst({ where: { orderId, status: "CANCELLED" }, orderBy: { createdAt: "desc" }, select: { note: true } }))?.note
      : null;
  const o = await orderForMessage(orderId, note);
  if (!o) return null;
  const body = whatsappText(o, event);
  await db.message.create({
    data: { orderId, event, channel: "WHATSAPP", to: o.customerPhone, body, status: "SENT", sentAt: new Date(), attempts: 1, error: `Opened by ${user.name}` },
  });
  await audit(user, "order.whatsapp", o.number, { event });
  refresh();
  // Egyptian mobile 01XXXXXXXXX → international 201XXXXXXXXX (wa.me needs the country code, no "+")
  return `https://wa.me/20${o.customerPhone.slice(1)}?text=${encodeURIComponent(body)}`;
}
