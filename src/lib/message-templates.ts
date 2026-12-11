// What we say to customers, in their language. Pure functions: they only build text/HTML.
//
// SAFETY: customer-typed text (name, address, notes) is put into email HTML. Unescaped, a "name" like
// <img src=x onerror=…> would become live HTML in the email: so EVERYTHING goes through esc().
import { formatPrice } from "@/lib/format";

export type CustomerEvent = "placed" | "paid" | "shipped" | "delivered" | "cancelled";
type Locale = "ar" | "en";

export type OrderForMessage = {
  id: string;
  number: string; // "HC-2026-000011"
  locale: Locale;
  customerName: string;
  customerPhone: string;
  paymentMethod: "COD" | "ONLINE";
  area: string;
  addressLine: string;
  governorate: string;
  subtotal: number;
  discountAmount: number;
  discountCode: string | null;
  deliveryFee: number;
  total: number;
  items: { name: string; quantity: number; lineTotal: number }[];
  link: string; // the customer's order page
  note?: string | null; // e.g. cancellation reason
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const text = {
  en: {
    subject: {
      placed: "Order {number} received",
      paid: "Payment received for order {number}",
      shipped: "Order {number} is on its way",
      delivered: "Order {number} was delivered",
      cancelled: "Order {number} was cancelled",
    },
    intro: {
      placed: "Thank you! We received your order and will call you on {phone} to confirm it before shipping.",
      paid: "Thank you! Your payment was received. We'll call you on {phone} to confirm the delivery.",
      shipped: "Good news: your order left our warehouse and the courier will contact you soon.",
      delivered: "Your order was delivered. We hope you enjoy it! If anything is wrong, just reply to this email or message us on WhatsApp.",
      cancelled: "Your order was cancelled.",
    },
    hello: "Hello {name},",
    reason: "Reason: {note}",
    items: "Items",
    subtotal: "Subtotal",
    discount: "Discount ({code})",
    delivery: "Delivery",
    total: "Total",
    payment: { COD: "Cash on delivery", ONLINE: "Paid online" },
    deliverTo: "Delivering to",
    view: "View your order",
    footer: "HomeCare is a demo store built as a learning project. No real products are shipped.",
  },
  ar: {
    subject: {
      placed: "استلمنا طلبك {number}",
      paid: "استلمنا الدفع للطلب {number}",
      shipped: "طلبك {number} في الطريق",
      delivered: "طلبك {number} اتسلّم",
      cancelled: "طلبك {number} اتلغى",
    },
    intro: {
      placed: "شكرًا! استلمنا طلبك وهنكلمك على {phone} نأكده قبل الشحن.",
      paid: "شكرًا! استلمنا الدفع. هنكلمك على {phone} نأكد ميعاد التوصيل.",
      shipped: "خبر حلو: طلبك خرج من المخزن والمندوب هيكلمك قريب.",
      delivered: "طلبك اتسلّم. نتمنى يعجبك! لو فيه أي مشكلة رد على الإيميل ده أو كلّمنا واتساب.",
      cancelled: "طلبك اتلغى.",
    },
    hello: "أهلاً {name}،",
    reason: "السبب: {note}",
    items: "المنتجات",
    subtotal: "المجموع",
    discount: "خصم ({code})",
    delivery: "التوصيل",
    total: "الإجمالي",
    payment: { COD: "الدفع عند الاستلام", ONLINE: "مدفوع أونلاين" },
    deliverTo: "التوصيل إلى",
    view: "اعرض طلبك",
    footer: "هوم كير متجر تجريبي معمول كمشروع تعليمي. مفيش منتجات حقيقية بتتشحن.",
  },
} as const;

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");
const maskPhone = (p: string) => `${p.slice(0, 3)}*****${p.slice(-3)}`;

export function customerEmail(o: OrderForMessage, event: CustomerEvent) {
  const t = text[o.locale];
  const dir = o.locale === "ar" ? "rtl" : "ltr";
  const align = o.locale === "ar" ? "right" : "left";
  const money = (p: number) => esc(formatPrice(p, o.locale));
  const row = (label: string, value: string, bold = false) =>
    `<tr><td style="padding:4px 0;${bold ? "font-weight:bold;font-size:16px" : ""}">${label}</td><td style="padding:4px 0;text-align:${o.locale === "ar" ? "left" : "right"};${bold ? "font-weight:bold;font-size:16px" : ""}">${value}</td></tr>`;

  const subject = fill(t.subject[event], { number: o.number });
  const html = `<!doctype html><html lang="${o.locale}" dir="${dir}"><body style="margin:0;background:#fbf6ef;font-family:Arial,Helvetica,sans-serif;color:#3b3128">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;padding:24px;text-align:${align}" dir="${dir}">
<tr><td style="font-size:20px;font-weight:bold;color:#46704f;padding-bottom:16px">HomeCare</td></tr>
<tr><td style="padding-bottom:8px">${esc(fill(t.hello, { name: o.customerName }))}</td></tr>
<tr><td style="padding-bottom:8px">${esc(fill(t.intro[event], { phone: maskPhone(o.customerPhone) }))}</td></tr>
${event === "cancelled" && o.note ? `<tr><td style="padding-bottom:8px;color:#6f6155">${esc(fill(t.reason, { note: o.note }))}</td></tr>` : ""}
<tr><td style="padding:12px 0;font-size:18px;font-weight:bold" dir="ltr">${esc(o.number)}</td></tr>
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #eadfce;border-bottom:1px solid #eadfce;margin:8px 0">
${o.items.map((i) => row(`${esc(i.name)} × ${i.quantity}`, money(i.lineTotal))).join("")}
</table></td></tr>
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${row(t.subtotal, money(o.subtotal))}
${o.discountAmount > 0 ? row(esc(fill(t.discount, { code: o.discountCode ?? "" })), `−${money(o.discountAmount)}`) : ""}
${row(t.delivery, money(o.deliveryFee))}
${row(t.total, money(o.total), true)}
</table></td></tr>
<tr><td style="padding-top:12px;color:#6f6155;font-size:14px">${t.payment[o.paymentMethod]} · ${t.deliverTo}: ${esc(`${o.area}, ${o.governorate}`)}</td></tr>
<tr><td style="padding:20px 0"><a href="${esc(o.link)}" style="display:inline-block;background:#46704f;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:999px;font-weight:bold">${t.view}</a></td></tr>
<tr><td style="color:#8f8173;font-size:12px">${t.footer}</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, html };
}

/** The text staff send from their own WhatsApp (click-to-send). Short, like a real message. */
export function whatsappText(o: OrderForMessage, event: CustomerEvent) {
  const t = text[o.locale];
  const lines = [
    fill(t.hello, { name: o.customerName }),
    fill(t.intro[event], { phone: o.customerPhone }),
    event === "cancelled" && o.note ? fill(t.reason, { note: o.note }) : "",
    `${o.number} · ${t.total}: ${formatPrice(o.total, o.locale)}`,
    o.link,
  ];
  return lines.filter(Boolean).join("\n");
}

/** Telegram alert for the owner (always English + numbers, it's for the shop, not the customer). */
export function newOrderAlert(o: OrderForMessage, adminLink: string) {
  return [
    `🛎️ New order ${o.number}`,
    `${formatPrice(o.total, "en")} · ${o.paymentMethod === "COD" ? "Cash on delivery" : "Paid online"}`,
    `${o.customerName} · ${o.governorate}`,
    o.items.map((i) => `• ${i.name} × ${i.quantity}`).join("\n"),
    adminLink,
  ].join("\n");
}
