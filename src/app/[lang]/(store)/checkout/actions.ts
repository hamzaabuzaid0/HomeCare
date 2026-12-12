"use server";
// Server Action: a function the checkout form calls, but which runs ON THE SERVER.
// Everything the browser sends is treated as untrusted and checked again here.

import { EGYPT_MOBILE, normalizePhone } from "@/lib/phone";
import { updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { createOrder, cancelOrderAndRestock, expireUnpaidOnlineOrders, OrderError } from "@/lib/orders";
import { createIntention, paymobConfigured } from "@/lib/paymob";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/site";
import { notifyOrder } from "@/lib/notify";
import { cleanUpLimits, giveBackLimit, takeLimit, visitorIp } from "@/lib/limits";
import { looksLikeBot } from "@/lib/bot-check";
import { MAX_PER_ITEM } from "@/lib/cart-rules";
import { discountAmount, discountProblem, normalizeCode, type DiscountProblem } from "@/lib/discount-rules";
import { report } from "@/lib/report";

/** Accept phone numbers the way people actually type them: Arabic digits, spaces, +20… */
const schema = z.object({
  locale: z.enum(["ar", "en"]),
  items: z
    .array(z.object({ slug: z.string().min(1).max(100), quantity: z.number().int().min(1).max(MAX_PER_ITEM) }))
    .min(1)
    .max(20)
    // One line per product. Otherwise "5 + 5 + 5 of the same thing" would get around the limit per product.
    .refine((items) => new Set(items.map((i) => i.slug)).size === items.length),
  name: z.string().trim().min(3, "name").max(80, "name"),
  phone: z.string().transform(normalizePhone).pipe(z.string().regex(EGYPT_MOBILE, "phone")),
  email: z.union([z.literal(""), z.email("email").max(120)]).optional(),
  governorateCode: z.string().min(2, "governorate").max(5, "governorate"),
  area: z.string().trim().min(2, "area").max(80, "area"),
  addressLine: z.string().trim().min(5, "addressLine").max(200, "addressLine"),
  notes: z.string().trim().max(300).optional(),
  paymentMethod: z.enum(["COD", "ONLINE"]),
  discountCode: z.string().max(40).optional(),
});

export type CheckoutInput = z.input<typeof schema>;
export type FieldName = "name" | "phone" | "email" | "governorate" | "area" | "addressLine";
export type CheckoutResult =
  | { ok: true; redirectTo: string }
  | {
      ok: false;
      fields?: FieldName[];
      error?: "empty" | "unavailable" | "stock" | "discount" | "payment" | "generic" | "tooMany" | "bot";
      details?: { name?: string; count?: number; problem?: DiscountProblem; min?: number };
    };

const previewSchema = z.object({
  code: z.string().max(40),
  items: schema.shape.items,
});

export type DiscountPreview = { ok: true; code: string; amount: number } | { ok: false; problem: DiscountProblem; min?: number };

/**
 * "Apply" button: tells the customer what the code is worth for THIS cart, using prices from the
 * database. It's only a preview: placing the order checks the code again from scratch.
 */
export async function previewDiscount(raw: z.input<typeof previewSchema>): Promise<DiscountPreview> {
  const parsed = previewSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, problem: "notFound" };
  const code = normalizeCode(parsed.data.code);

  // Guessing protection. Count first, then give it back if the code exists: only WRONG codes use it up.
  const ip = await visitorIp();
  if (!(await takeLimit("wrongCode", ip))) return { ok: false, problem: "tooMany" };

  const [d, products] = await Promise.all([
    db.discount.findUnique({ where: { code } }),
    db.product.findMany({ where: { slug: { in: parsed.data.items.map((i) => i.slug) }, isActive: true }, select: { slug: true, price: true } }),
  ]);
  if (d?.isActive) await giveBackLimit("wrongCode", ip);
  const subtotal = parsed.data.items.reduce((sum, i) => sum + (products.find((p) => p.slug === i.slug)?.price ?? 0) * i.quantity, 0);
  const problem = discountProblem(d, subtotal);
  if (problem || !d) return { ok: false, problem: problem ?? "notFound", min: d?.minSubtotal };
  return { ok: true, code: d.code, amount: discountAmount(d, subtotal) };
}

export async function placeOrder(raw: CheckoutInput): Promise<CheckoutResult> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    // Tell the form which fields are wrong (the messages themselves are translated in the browser)
    const fields = [...new Set(parsed.error.issues.map((i) => (typeof i.path[0] === "string" ? i.path[0] : "")))]
      .map((f) => (f === "governorateCode" ? "governorate" : f))
      .filter((f): f is FieldName => ["name", "phone", "email", "governorate", "area", "addressLine"].includes(f));
    return fields.length ? { ok: false, fields } : { ok: false, error: "generic" };
  }
  const input = parsed.data;
  if (input.paymentMethod === "ONLINE" && !paymobConfigured()) return { ok: false, error: "payment" };

  // Is this a script? Then stop here, before touching stock or sending any message.
  if (await looksLikeBot()) return { ok: false, error: "bot" };

  // Too many orders lately, from this internet address or this phone number?
  const ip = await visitorIp();
  if (!(await takeLimit("orderIp", ip)) || !(await takeLimit("orderPhone", input.phone))) return { ok: false, error: "tooMany" };
  after(cleanUpLimits);

  // Housekeeping first: free stock held by abandoned online payments, so it can be sold again
  if ((await expireUnpaidOnlineOrders()) > 0) updateTag("products");

  let order;
  try {
    order = await createOrder(input);
  } catch (e) {
    // No order was made (e.g. out of stock): don't use up the customer's phone limit. The internet
    // address limit stays counted, or this form could be used to guess discount codes without end.
    await giveBackLimit("orderPhone", input.phone);
    if (e instanceof OrderError) {
      if (e.code === "governorate") return { ok: false, fields: ["governorate"] };
      return { ok: false, error: e.code, details: e.details };
    }
    report("createOrder failed", e);
    return { ok: false, error: "generic" };
  }

  // Stock changed: refresh cached product pages so everyone sees the new numbers right away
  updateTag("products");

  const orderPage = `/${input.locale}/order/${order.id}?placed=1`;
  if (input.paymentMethod === "COD") {
    await notifyOrder(order.id, "placed", { alertOwner: true }); // card orders are announced once PAID
    return { ok: true, redirectTo: orderPage };
  }

  // Online payment: ask Paymob for a payment page
  try {
    const { checkoutUrl, paymobOrderId } = await createIntention({
      orderId: order.id,
      amount: order.total,
      // Paymob checks that the lines add up to the amount. With a discount, the per-product prices
      // no longer add up, so we send one line for the whole order instead.
      items:
        order.discountAmount > 0
          ? [{ name: `HomeCare order (code ${order.discountCode})`, amount: order.total, quantity: 1 }]
          : [
              ...order.items.map((i) => ({ name: i.nameEn, amount: i.unitPrice, quantity: i.quantity })),
              { name: "Delivery", amount: order.deliveryFee, quantity: 1 },
            ],
      customer: {
        name: order.customerName,
        phone: order.customerPhone,
        email: order.customerEmail,
        city: order.area,
        state: order.governorate.nameEn,
        street: order.addressLine,
      },
      notificationUrl: `${siteUrl}/api/paymob/webhook`,
      redirectionUrl: `${siteUrl}/api/paymob/return`,
    });
    await db.order.update({ where: { id: order.id }, data: { paymobOrderId } });
    return { ok: true, redirectTo: checkoutUrl };
  } catch (e) {
    report("Paymob start failed", e);
    // Couldn't start the payment: give the stock back so it isn't stuck
    await cancelOrderAndRestock(order.id, "Could not start online payment", "FAILED");
    updateTag("products");
    return { ok: false, error: "payment" };
  }
}
