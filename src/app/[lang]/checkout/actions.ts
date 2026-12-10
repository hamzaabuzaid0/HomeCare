"use server";
// Server Action: a function the checkout form calls, but which runs ON THE SERVER.
// Everything the browser sends is treated as untrusted and checked again here.

import { updateTag } from "next/cache";
import { z } from "zod";
import { createOrder, cancelOrderAndRestock, expireUnpaidOnlineOrders, OrderError } from "@/lib/orders";
import { createIntention, paymobConfigured } from "@/lib/paymob";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/site";
import { MAX_PER_ITEM } from "@/lib/cart-rules";

/** Accept phone numbers the way people actually type them: Arabic digits, spaces, +20… */
function normalizePhone(raw: string) {
  const western = raw.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  return western.replace(/[\s\-()]/g, "").replace(/^(\+20|0020)/, "0");
}

const schema = z.object({
  locale: z.enum(["ar", "en"]),
  items: z
    .array(z.object({ slug: z.string().min(1).max(100), quantity: z.number().int().min(1).max(MAX_PER_ITEM) }))
    .min(1)
    .max(20),
  name: z.string().trim().min(3, "name").max(80, "name"),
  phone: z.string().transform(normalizePhone).pipe(z.string().regex(/^01[0125]\d{8}$/, "phone")),
  email: z.union([z.literal(""), z.email("email").max(120)]).optional(),
  governorateCode: z.string().min(2, "governorate").max(5, "governorate"),
  area: z.string().trim().min(2, "area").max(80, "area"),
  addressLine: z.string().trim().min(5, "addressLine").max(200, "addressLine"),
  notes: z.string().trim().max(300).optional(),
  paymentMethod: z.enum(["COD", "ONLINE"]),
});

export type CheckoutInput = z.input<typeof schema>;
export type FieldName = "name" | "phone" | "email" | "governorate" | "area" | "addressLine";
export type CheckoutResult =
  | { ok: true; redirectTo: string }
  | { ok: false; fields?: FieldName[]; error?: "empty" | "unavailable" | "stock" | "payment" | "generic"; details?: { name?: string; count?: number } };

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

  // Housekeeping first: free stock held by abandoned online payments, so it can be sold again
  if ((await expireUnpaidOnlineOrders()) > 0) updateTag("products");

  let order;
  try {
    order = await createOrder(input);
  } catch (e) {
    if (e instanceof OrderError) {
      if (e.code === "governorate") return { ok: false, fields: ["governorate"] };
      return { ok: false, error: e.code, details: e.details };
    }
    console.error("createOrder failed", e);
    return { ok: false, error: "generic" };
  }

  // Stock changed: refresh cached product pages so everyone sees the new numbers right away
  updateTag("products");

  const orderPage = `/${input.locale}/order/${order.id}?placed=1`;
  if (input.paymentMethod === "COD") return { ok: true, redirectTo: orderPage };

  // Online payment: ask Paymob for a payment page
  try {
    const { checkoutUrl, paymobOrderId } = await createIntention({
      orderId: order.id,
      amount: order.total,
      items: [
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
    console.error("Paymob start failed", e);
    // Couldn't start the payment: give the stock back so it isn't stuck
    await cancelOrderAndRestock(order.id, "Could not start online payment", "FAILED");
    updateTag("products");
    return { ok: false, error: "payment" };
  }
}
