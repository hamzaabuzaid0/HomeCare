// Shortcuts for preparing the practice database inside a test.
import { db } from "@/lib/db";
import { createOrder, type OrderInput } from "@/lib/orders";
import { assertPractice } from "../../practice/settings";

export const PRODUCT = "neck-shoulder-massager"; // 995 EGP
export const CHEAP = "push-pill-organizer";

/** Back to the starting point: no orders, no codes, no accounts, 20 pieces of everything. */
export async function reset() {
  assertPractice(process.env.DATABASE_URL);
  await db.message.deleteMany();
  await db.order.deleteMany();
  await db.discount.deleteMany();
  await db.auditLog.deleteMany();
  await db.usageLimit.deleteMany();
  await db.user.deleteMany();
  await db.product.updateMany({ data: { stock: 20, isActive: true } });
  await db.product.update({ where: { slug: PRODUCT }, data: { price: 995_00 } });
  await db.governorate.updateMany({ data: { isActive: true } });
}

export const input = (change: Partial<OrderInput> = {}): OrderInput => ({
  locale: "en",
  items: [{ slug: PRODUCT, quantity: 2 }],
  name: "Test Customer",
  phone: "01012345678",
  governorateCode: "CAI",
  area: "Maadi",
  addressLine: "Street 9, building 1",
  paymentMethod: "COD",
  ...change,
});

export const order = (change: Partial<OrderInput> = {}) => createOrder(input(change));
export const stockOf = async (slug = PRODUCT) => (await db.product.findUniqueOrThrow({ where: { slug } })).stock;
export const orderNow = (id: string) => db.order.findUniqueOrThrow({ where: { id }, include: { events: { orderBy: { createdAt: "asc" } }, items: true } });

let nextPaymob = 5000;
/** An online order that Paymob knows about, waiting for its payment. */
export async function onlineOrder(change: Partial<OrderInput> = {}) {
  const o = await order({ paymentMethod: "ONLINE", ...change });
  return db.order.update({ where: { id: o.id }, data: { paymobOrderId: nextPaymob++ } });
}

export const code = (name: string, change: Partial<Parameters<typeof db.discount.create>[0]["data"]> = {}) =>
  db.discount.create({ data: { code: name, type: "PERCENT", value: 10, ...change } as Parameters<typeof db.discount.create>[0]["data"] });
