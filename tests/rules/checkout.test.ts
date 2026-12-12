// The "Place order" button, seen from the server: everything the browser sends is checked again.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { placeOrder, previewDiscount, type CheckoutInput } from "@/app/[lang]/(store)/checkout/actions";
import { db } from "@/lib/db";
import { looksLikeBot } from "@/lib/bot-check";
import { code, PRODUCT, reset, stockOf } from "./support/data";
import { request } from "./support/request";

vi.mock("@/lib/bot-check", () => ({ looksLikeBot: vi.fn(async () => false) }));

const good: CheckoutInput = {
  locale: "en",
  items: [{ slug: PRODUCT, quantity: 2 }],
  name: "Test Customer",
  phone: "+20 10 1234 5678",
  email: "",
  governorateCode: "CAI",
  area: "Maadi",
  addressLine: "Street 9, building 1",
  notes: "",
  paymentMethod: "COD",
};
const buy = (change: object = {}) => placeOrder({ ...good, ...change } as CheckoutInput);
let visitor = 0;
const newVisitor = () => request.headers.set("x-forwarded-for", `203.0.113.${++visitor}`);

beforeEach(async () => {
  await reset();
  newVisitor();
  vi.mocked(looksLikeBot).mockResolvedValue(false);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("cash on delivery", () => {
  it("makes the order, cleans the phone number and refreshes the shop", async () => {
    const r = await buy();
    const o = await db.order.findFirstOrThrow();
    expect(r).toEqual({ ok: true, redirectTo: `/en/order/${o.id}?placed=1` });
    expect(o).toMatchObject({ customerPhone: "01012345678", customerEmail: null, total: 2050_00 });
    expect(request.refreshedTags).toContain("products");
  });

  it.each([
    ["name", { name: " ab " }],
    ["phone", { phone: "0123" }],
    ["email", { email: "not-an-email" }],
    ["governorate", { governorateCode: "" }],
    ["governorate", { governorateCode: "ZZZ" }],
    ["area", { area: "x" }],
    ["addressLine", { addressLine: "st" }],
  ])("points at a wrong %s", async (field, change) => {
    expect(await buy(change)).toEqual({ ok: false, fields: [field] });
    expect(await stockOf()).toBe(20);
  });

  it.each([
    ["an empty cart", { items: [] }],
    ["6 of one product", { items: [{ slug: PRODUCT, quantity: 6 }] }],
    ["minus 1", { items: [{ slug: PRODUCT, quantity: -1 }] }],
    ["half a product", { items: [{ slug: PRODUCT, quantity: 0.5 }] }],
    ["the same product twice, to get around the limit of 5", { items: [{ slug: PRODUCT, quantity: 5 }, { slug: PRODUCT, quantity: 5 }] }],
    ["another payment method", { paymentMethod: "FREE" }],
  ])("refuses %s, even if someone skips the website", async (_, change) => {
    expect((await buy(change)).ok).toBe(false);
    expect(await db.order.count()).toBe(0);
    expect(await stockOf()).toBe(20);
  });

  it("ignores prices sent by the browser", async () => {
    await buy({ total: 1, items: [{ slug: PRODUCT, quantity: 2, price: 1 }] });
    expect((await db.order.findFirstOrThrow()).total).toBe(2050_00);
  });

  it("says what's running out, in the customer's language", async () => {
    await db.product.update({ where: { slug: PRODUCT }, data: { stock: 1 } });
    expect(await buy()).toEqual({ ok: false, error: "stock", details: { name: "Electric Neck & Shoulder Massager", count: 1 } });
    expect(await buy({ locale: "ar" })).toMatchObject({ details: { name: "جهاز مساج الرقبة والأكتاف الكهربائي" } });
  });

  it("refuses a bot before touching anything", async () => {
    vi.mocked(looksLikeBot).mockResolvedValue(true);
    expect(await buy()).toEqual({ ok: false, error: "bot" });
    expect(await stockOf()).toBe(20);
  });
});

describe("limits", () => {
  it("5 orders per phone number per hour, from any address", async () => {
    for (let i = 0; i < 5; i++) {
      newVisitor();
      expect((await buy({ items: [{ slug: PRODUCT, quantity: 1 }] })).ok).toBe(true);
    }
    newVisitor();
    expect(await buy()).toEqual({ ok: false, error: "tooMany" });
    expect((await buy({ phone: "01112345678" })).ok).toBe(true); // someone else is fine
  });

  it("a failed order doesn't use up the phone's limit", async () => {
    for (let i = 0; i < 7; i++) {
      newVisitor();
      expect(await buy({ discountCode: "NOPE" })).toMatchObject({ error: "discount" });
    }
    expect((await buy()).ok).toBe(true);
  });

  it("20 orders per internet address per hour", async () => {
    for (let i = 0; i < 20; i++) await buy({ phone: `0101234${5000 + i}`, governorateCode: "ZZZ" });
    expect(await buy({ phone: "01099999999" })).toEqual({ ok: false, error: "tooMany" });
  });
});

describe("trying a discount code", () => {
  const items = good.items;

  it("shows what it's worth, with real prices", async () => {
    await code("TEN");
    expect(await previewDiscount({ code: "ten", items })).toEqual({ ok: true, code: "TEN", amount: 199_00 });
    expect((await db.discount.findFirstOrThrow()).usedCount).toBe(0); // looking is not using
  });

  it("explains the problem", async () => {
    await code("BIG", { minSubtotal: 9000_00 });
    expect(await previewDiscount({ code: "BIG", items })).toEqual({ ok: false, problem: "minSubtotal", min: 9000_00 });
    expect(await previewDiscount({ code: "NOPE", items })).toMatchObject({ ok: false, problem: "notFound" });
  });

  it("stops someone guessing after 15 wrong codes; right codes never count", async () => {
    await code("TEN");
    for (let i = 0; i < 20; i++) expect((await previewDiscount({ code: "TEN", items })).ok).toBe(true);
    for (let i = 0; i < 15; i++) expect(await previewDiscount({ code: `GUESS${i}`, items })).toMatchObject({ problem: "notFound" });
    expect(await previewDiscount({ code: "GUESS99", items })).toMatchObject({ problem: "tooMany" });
  });
});

describe("paying online", () => {
  type Sent = { amount: number; items: { amount: number; quantity: number }[]; special_reference: string; billing_data: { phone_number: string } };
  const paymob = (answer: () => Response) => {
    const calls: Sent[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      calls.push(JSON.parse(String(init.body)));
      return answer();
    });
    return calls;
  };

  it("sends the customer to Paymob, with lines that add up to the total", async () => {
    const calls = paymob(() => Response.json({ client_secret: "cs", intention_order_id: 777 }));
    expect(await buy({ paymentMethod: "ONLINE" })).toEqual({
      ok: true,
      redirectTo: "https://eg.checkout.paymob.com/?publicKey=egy_pk_test_practice&clientSecret=cs",
    });
    const o = await db.order.findFirstOrThrow();
    expect(o).toMatchObject({ paymobOrderId: 777, paymentStatus: "PENDING" });
    const [body] = calls;
    expect(body.amount).toBe(2050_00);
    expect(body.items.reduce((s, i) => s + i.amount * i.quantity, 0)).toBe(body.amount);
    expect(body.special_reference).toBe(o.id);
    expect(body.billing_data.phone_number).toBe("+201012345678");
    expect(await db.message.count()).toBe(0); // nothing is announced before it's paid
  });

  it("also adds up with a discount", async () => {
    await code("TEN");
    const calls = paymob(() => Response.json({ client_secret: "cs", intention_order_id: 778 }));
    await buy({ paymentMethod: "ONLINE", discountCode: "TEN" });
    expect(calls[0].amount).toBe(1851_00);
    expect(calls[0].items).toEqual([expect.objectContaining({ amount: 1851_00, quantity: 1 })]);
  });

  it("if Paymob is down: a clear message, and the stock and the code come back", async () => {
    await code("TEN");
    paymob(() => new Response("down", { status: 500 }));
    expect(await buy({ paymentMethod: "ONLINE", discountCode: "TEN" })).toEqual({ ok: false, error: "payment" });
    expect(await stockOf()).toBe(20);
    expect((await db.discount.findFirstOrThrow()).usedCount).toBe(0);
    expect(await db.order.findFirstOrThrow()).toMatchObject({ status: "CANCELLED", paymentStatus: "FAILED" });
  });
});
