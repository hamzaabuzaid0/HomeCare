// Sending emails and alerts with the OUTBOX pattern:
//   1. queue: save the message in the database (status QUEUED), as part of handling the request
//   2. deliver: AFTER the response is sent (next/server `after`), try to send it and record the result
// So a slow or broken email service never slows down or breaks checkout, and nothing is silently lost:
// failures stay visible in Admin → Messages, with a Retry button.
import "server-only";
import { after } from "next/server";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/site";
import { orderNumber } from "@/lib/orders";
import { customerEmail, newOrderAlert, type CustomerEvent, type OrderForMessage } from "@/lib/message-templates";
import type { MessageChannel } from "@/generated/prisma/enums";
import { report } from "@/lib/report";

const RESEND_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM || "HomeCare <onboarding@resend.dev>";
const TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT = process.env.TELEGRAM_CHAT_ID;

/** Everything a message needs about an order, in the customer's language. */
export async function orderForMessage(orderId: string, note?: string | null): Promise<OrderForMessage | null> {
  const o = await db.order.findUnique({ where: { id: orderId }, include: { items: true, governorate: true } });
  if (!o) return null;
  const ar = o.locale === "ar";
  return {
    id: o.id,
    number: orderNumber(o),
    locale: ar ? "ar" : "en",
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    paymentMethod: o.paymentMethod,
    area: o.area,
    addressLine: o.addressLine,
    governorate: ar ? o.governorate.nameAr : o.governorate.nameEn,
    subtotal: o.subtotal,
    discountAmount: o.discountAmount,
    discountCode: o.discountCode,
    deliveryFee: o.deliveryFee,
    total: o.total,
    items: o.items.map((i) => ({ name: ar ? i.nameAr : i.nameEn, quantity: i.quantity, lineTotal: i.lineTotal })),
    link: `${siteUrl}/${o.locale}/order/${o.id}`,
    note,
  };
}

type Queued = { channel: MessageChannel; to: string; subject?: string; body: string; skip?: string };

/**
 * Something happened to an order: queue the right messages, then send them after the response.
 * Safe to call twice for the same event: the dedupe key makes the second call a no-op.
 */
export async function notifyOrder(orderId: string, event: CustomerEvent, opts: { note?: string | null; alertOwner?: boolean } = {}) {
  // Messages are a side effect: if anything here fails, the order itself must still succeed
  try {
    await queueAndSend(orderId, event, opts);
  } catch (e) {
    report(`notifyOrder(${orderId}, ${event}) failed`, e);
  }
}

async function queueAndSend(orderId: string, event: CustomerEvent, opts: { note?: string | null; alertOwner?: boolean }) {
  const o = await orderForMessage(orderId, opts.note);
  if (!o) return;
  const email = (await db.order.findUnique({ where: { id: orderId }, select: { customerEmail: true } }))?.customerEmail;

  const queue: Queued[] = [];
  const mail = customerEmail(o, event);
  queue.push({
    channel: "EMAIL",
    to: email ?? "—",
    subject: mail.subject,
    body: mail.html,
    skip: !email ? "Customer gave no email" : !RESEND_KEY ? "Email service not set up (RESEND_API_KEY)" : undefined,
  });
  if (opts.alertOwner) {
    queue.push({
      channel: "TELEGRAM",
      to: "owner",
      body: newOrderAlert(o, `${siteUrl}/en/admin/orders/${o.id}`),
      skip: !TELEGRAM_TOKEN || !TELEGRAM_CHAT ? "Telegram not set up (TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID)" : undefined,
    });
  }

  await db.message.createMany({
    data: queue.map((q) => ({
      orderId,
      event,
      channel: q.channel,
      to: q.to,
      subject: q.subject ?? null,
      body: q.body,
      status: q.skip ? ("SKIPPED" as const) : ("QUEUED" as const),
      error: q.skip ?? null,
      dedupeKey: `${orderId}:${event}:${q.channel}`,
    })),
    skipDuplicates: true,
  });

  const toSend = await db.message.findMany({
    where: { orderId, event, status: "QUEUED", attempts: 0 },
    select: { id: true },
  });
  if (toSend.length) after(() => Promise.all(toSend.map((m) => deliver(m.id))));
}

/** Try to send one queued (or failed) message, and record what happened. */
export async function deliver(messageId: string) {
  // Claim it: only one sender may work on a message at a time (another "only if" update).
  // QUEUED counts only before the first try: later it means "someone is sending this right now".
  const claimed = await db.message.updateMany({
    where: { id: messageId, OR: [{ status: "FAILED" }, { status: "QUEUED", attempts: 0 }] },
    data: { attempts: { increment: 1 }, status: "QUEUED" },
  });
  if (claimed.count === 0) return;
  const m = await db.message.findUniqueOrThrow({ where: { id: messageId } });
  try {
    if (m.channel === "EMAIL") await sendEmail(m.to, m.subject ?? "", m.body);
    else if (m.channel === "TELEGRAM") await sendTelegram(m.body);
    else throw new Error("WhatsApp messages are sent by a person");
    await db.message.update({ where: { id: m.id }, data: { status: "SENT", sentAt: new Date(), error: null } });
  } catch (e) {
    const error = e instanceof Error ? e.message.slice(0, 500) : "Unknown error";
    report(`Message ${m.id} (${m.channel}) failed`, e);
    await db.message.update({ where: { id: m.id }, data: { status: "FAILED", error } });
  }
}

async function sendEmail(to: string, subject: string, html: string) {
  if (!RESEND_KEY) throw new Error("Email service not set up (RESEND_API_KEY)");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, html }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(`Resend ${res.status}: ${body.message ?? res.statusText}`);
  }
}

async function sendTelegram(textMessage: string) {
  if (!TELEGRAM_TOKEN || !TELEGRAM_CHAT) throw new Error("Telegram not set up");
  const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: TELEGRAM_CHAT, text: textMessage, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { description?: string };
    throw new Error(`Telegram ${res.status}: ${body.description ?? res.statusText}`); // never includes the token
  }
}
