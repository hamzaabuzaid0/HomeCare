// What every browser test starts with: a freshly reset practice shop, a "new visitor" address,
// and an alarm that fails the test if the page reports an error nobody noticed.
import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";
import { PrismaPg } from "@prisma/adapter-pg";
import catalog from "../../products/catalog.json" with { type: "json" };
import { PrismaClient } from "../../src/generated/prisma/client";
import type { Prisma } from "../../src/generated/prisma/client";
import { dictionaries, fill, type Locale } from "../../src/i18n";
import { formatPrice } from "../../src/lib/format";
import type { Call } from "./outside-world";
import { PEOPLE } from "./people";
import { signedWebhook } from "./paymob";
import { assertPractice, databaseUrl, OUTSIDE_URL } from "./settings";

export { expect, fill, formatPrice, dictionaries };
export type { Locale };
export const LOCALES: Locale[] = ["ar", "en"];

assertPractice(databaseUrl("site"));
export const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl("site") }) });

export const products = catalog.products;
export const MASSAGER = products.find((p) => p.slug === "neck-shoulder-massager")!;
export const PILLS = products.find((p) => p.slug === "push-pill-organizer")!;
export const nameOf = (p: { name_ar: string; name_en: string }, locale: Locale) => (locale === "ar" ? p.name_ar : p.name_en);

/** The outside world: what was sent to it, and breaking parts of it on purpose. */
export const outside = {
  calls: async (host: string): Promise<Call[]> => ((await (await fetch(`${OUTSIDE_URL}/control`)).json()) as Call[]).filter((c) => c.host === host),
  reset: (broken: string[] = []) => fetch(`${OUTSIDE_URL}/control`, { method: "POST", body: JSON.stringify({ broken }) }),
};

/** The shop remembers products for an hour. After changing the database directly, tell it to look again.
 *  (A correctly signed Paymob message does exactly that, so no secret "test button" is needed in the store.) */
export async function refreshShop() {
  // A page may still be in the middle of being rebuilt with the old data; let it finish first, or it would be saved
  // after our "look again". (Only a test is this fast: it needs two changes and a visitor within one second.)
  await new Promise((r) => setTimeout(r, 700));
  const { url, body } = signedWebhook({ orderId: 1, amount: 1 });
  expect((await fetch(url, { method: "POST", body })).status).toBe(200);
}

export async function setProduct(slug: string, data: Prisma.ProductUpdateInput) {
  await db.product.update({ where: { slug }, data });
  await refreshShop();
}

async function resetShop() {
  await db.message.deleteMany();
  await db.order.deleteMany();
  await db.discount.deleteMany();
  await db.auditLog.deleteMany();
  await db.usageLimit.deleteMany();
  await db.rateLimit.deleteMany();
  await db.user.deleteMany({ where: { email: { notIn: Object.values(PEOPLE).map((p) => p.email) } } });
  await db.product.deleteMany({ where: { slug: { notIn: products.map((p) => p.slug) } } });
  for (const p of products) await db.product.update({ where: { slug: p.slug }, data: { price: p.price * 100, stock: 20, isActive: true } });
  await outside.reset();
  await refreshShop();
}

/** Put an order straight into the database (for admin tests that don't test the checkout itself). */
export async function makeOrder(change: Partial<Prisma.OrderUncheckedCreateInput> = {}, slug = MASSAGER.slug, quantity = 1) {
  const p = await db.product.update({ where: { slug }, data: { stock: { decrement: quantity } } });
  const cairo = await db.governorate.findUniqueOrThrow({ where: { code: "CAI" } });
  const subtotal = p.price * quantity;
  return db.order.create({
    data: {
      paymentMethod: "COD", customerName: "Sara Practice", customerPhone: "01012345678", governorateId: cairo.id, area: "Maadi", addressLine: "Street 9",
      subtotal, deliveryFee: 60_00, total: subtotal + 60_00, locale: "en",
      items: { create: { productId: p.id, nameAr: p.nameAr, nameEn: p.nameEn, unitPrice: p.price, quantity, lineTotal: subtotal } },
      events: { create: { status: "NEW", note: "Order placed (COD)" } },
      ...change,
    },
  });
}

/** A stand-in for Vercel's counting script, which exists only on Vercel. It builds its messages the same way:
 *  o = the address after our filter, dp = the page's pattern. */
const COUNTER = `(() => {
  let filter = (e) => e;
  const handle = (what, x) => {
    if (what === "beforeSend") filter = x;
    if (what !== "pageview") return;
    const event = filter({ type: "pageview", url: new URL(x.path + location.search, location.href).href });
    if (event) fetch("/_vercel/insights/view", { method: "POST", body: JSON.stringify({ o: event.url, dp: x.route }) });
  };
  const waiting = window.vaq || [];
  window.va = handle;
  waiting.forEach((p) => handle(...p));
})()`;

let visitor = 0;
/** A different internet address for each visitor, so one test never uses up another test's limits. */
export const newAddress = () => `198.51.${100 + Math.floor(++visitor / 250)}.${(visitor % 250) + 1}`;

export const test = base.extend<{ shop: void; alarm: string[]; visits: { o: string; dp: string }[] }>({
  extraHTTPHeaders: async ({}, provide) => provide({ "x-forwarded-for": newAddress() }),
  shop: [async ({}, provide) => { await resetShop(); await provide(); }, { auto: true }],
  // What was sent to the visitor count
  visits: [
    async ({ context }, provide) => {
      const visits: { o: string; dp: string }[] = [];
      await context.route("**/_vercel/insights/script.js", (r) => r.fulfill({ contentType: "text/javascript", body: COUNTER }));
      await context.route("**/_vercel/insights/view", (r) => { visits.push(r.request().postDataJSON()); return r.fulfill({ body: "OK" }); });
      await provide(visits);
    },
    { auto: true },
  ],
  // Problems a page reports quietly in the browser's console. Tests that cause one on purpose empty the list.
  alarm: [
    async ({ page }, provide) => {
      const problems: string[] = [];
      page.on("pageerror", (e) => problems.push(`crash: ${e.message}`));
      page.on("console", (m) => {
        if (m.type() !== "error") return;
        const text = `${m.text()} ${m.location().url}`;
        if (/_rsc=/.test(text) && text.includes("404")) return; // pages fetched ahead of time: only Vercel has all the pieces ready
        if (/149e9513-|Error loading script Event/.test(text)) return; // the bot check's puzzle exists only on Vercel
        problems.push(text);
      });
      await provide(problems);
      expect(problems, "the page reported errors").toEqual([]);
    },
    { auto: true },
  ],
});

/** Automatic accessibility check: contrast, labels, headings, buttons without a name…
 *  ("region" is off: it only advises putting the top banner and the WhatsApp button in a page section.) */
export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).disableRules("region").analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
}

/** The address in the bar, without the http://localhost:3100 part. */
export const pathOf = (page: Page) => new URL(page.url()).pathname + new URL(page.url()).search;
