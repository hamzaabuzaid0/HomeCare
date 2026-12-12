// The admin's buttons, seen from the server. Hiding a button protects nothing: every action must check by itself.
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as discounts from "@/app/[lang]/admin/(panel)/discounts/actions";
import * as messages from "@/app/[lang]/admin/(panel)/messages/actions";
import * as orders from "@/app/[lang]/admin/(panel)/orders/actions";
import * as products from "@/app/[lang]/admin/(panel)/products/actions";
import * as newProduct from "@/app/[lang]/admin/(panel)/products/new/actions";
import * as staff from "@/app/[lang]/admin/(panel)/staff/actions";
import { createFirstOwner, firstOwnerAllowed } from "@/app/[lang]/admin/first-owner/actions";
import { POST as authPost } from "@/app/api/auth/[...all]/route";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { order, PRODUCT, reset, stockOf } from "./support/data";
import { request } from "./support/request";

// Here we simply declare who is signed in; the real sign-in is tested in a real browser (tests/admin).
type Person = { id: string; name: string; email: string; role: string; banned?: boolean; twoFactorEnabled?: boolean } | null;
let person: Person = null;
const owner = { id: "o", name: "Owner", email: "o@x.test", role: "owner", twoFactorEnabled: true };
const helper = { id: "s", name: "Staff", email: "s@x.test", role: "staff", twoFactorEnabled: true };

beforeEach(async () => {
  await reset();
  person = owner;
  vi.spyOn(auth.api, "getSession").mockImplementation((async () => (person ? { user: person, session: {} } : null)) as never);
});

const ownerOnly: [string, () => Promise<unknown>][] = [
  ["change a product", () => products.updateProduct({} as never)],
  ["create a product", () => newProduct.createProduct(new FormData())],
  ["create a discount code", () => discounts.createDiscount({} as never)],
  ["switch a discount code", () => discounts.setDiscountActive("x", true)],
  ["add staff", () => staff.createStaff({} as never)],
  ["remove staff", () => staff.setStaffAccess("x", false)],
  ["set a staff password", () => staff.setStaffPassword("x", "1234567890")],
];
const anyAdmin: [string, () => Promise<unknown>][] = [
  ["move an order", () => orders.changeOrderStatus({ orderId: "x", from: "NEW", to: "CONFIRMED" })],
  ["cancel an order", () => orders.changeOrderStatus({ orderId: "x", from: "NEW", to: "CANCELLED", note: "x" })],
  ["collect cash", () => orders.markCashCollected("x")],
  ["mark refunded", () => orders.markOrderRefunded("x")],
  ["retry a message", () => messages.retryMessage("x")],
  ["prepare a WhatsApp", () => messages.prepareWhatsapp("x", "placed")],
];

describe("who can press the buttons", () => {
  const strangers: [string, Person][] = [
    ["nobody signed in", null],
    ["a removed account", { ...owner, banned: true }],
    ["an owner without 2FA", { ...owner, twoFactorEnabled: false }],
    ["an account with an unknown role", { ...owner, role: "user" }],
  ];
  for (const [who, p] of strangers) {
    it.each([...ownerOnly, ...anyAdmin])(`${who} can't %s`, async (_, act) => {
      person = p;
      await expect(act()).rejects.toThrow("Not allowed");
    });
  }
  it.each(ownerOnly)("staff can't %s", async (_, act) => {
    person = helper;
    await expect(act()).rejects.toThrow("Not allowed (denied)");
  });
  it.each(anyAdmin)("staff can %s", async (_, act) => {
    person = helper;
    await act(); // would throw if refused
  });
});

const log = () => db.auditLog.findMany({ orderBy: { createdAt: "asc" }, select: { action: true, target: true, userName: true } });

describe("orders", () => {
  it("cancelling needs a reason, gives back stock, tells the customer and is logged", async () => {
    const o = await order({ email: "c@example.com" });
    const cancel = (note?: string) => orders.changeOrderStatus({ orderId: o.id, from: "NEW", to: "CANCELLED", note });
    expect(await cancel()).toEqual({ ok: false, error: "reason" });
    expect(await cancel("   ")).toEqual({ ok: false, error: "reason" });
    expect(await cancel("no answer")).toEqual({ ok: true });
    expect(await cancel("no answer")).toEqual({ ok: false, error: "conflict" });
    expect(await stockOf()).toBe(20);
    expect(request.refreshedTags).toEqual(["products"]);
    expect(await db.message.findFirstOrThrow()).toMatchObject({ event: "cancelled", channel: "EMAIL" });
    expect(await log()).toEqual([{ action: "order.status", target: expect.stringMatching(/^HC-/), userName: "Owner" }]);
  });

  it("an email goes out for shipped and delivered, not for confirmed", async () => {
    const o = await order({ email: "c@example.com" });
    const steps = [["NEW", "CONFIRMED"], ["CONFIRMED", "SHIPPED"], ["SHIPPED", "DELIVERED"]] as const;
    for (const [from, to] of steps) expect(await orders.changeOrderStatus({ orderId: o.id, from, to })).toEqual({ ok: true });
    expect((await db.message.findMany({ orderBy: { createdAt: "asc" } })).map((m) => m.event)).toEqual(["shipped", "delivered"]);
  });

  it("the WhatsApp link has the international number and the text", async () => {
    const o = await order({ locale: "ar" });
    const url = new URL((await messages.prepareWhatsapp(o.id, "placed"))!);
    expect(url.origin + url.pathname).toBe("https://wa.me/201012345678");
    expect(url.searchParams.get("text")).toContain("أهلاً Test Customer");
    expect(await messages.prepareWhatsapp(o.id, "hacked" as never)).toBeNull();
  });
});

describe("products", () => {
  const massager = () => db.product.findUniqueOrThrow({ where: { slug: PRODUCT } });
  const save = async (change: object, seen: object = {}) => {
    const p = await massager();
    const now = { price: p.price, stock: p.stock, isActive: p.isActive };
    return products.updateProduct({ id: p.id, expected: { ...now, ...seen }, priceEgp: p.price / 100, stock: p.stock, isActive: p.isActive, ...change });
  };

  it("saves price, stock and visibility, and writes down before and after", async () => {
    expect(await save({ priceEgp: 1000.5, stock: 7, isActive: false })).toEqual({ ok: true });
    expect(await massager()).toMatchObject({ price: 1000_50, stock: 7, isActive: false });
    expect((await db.auditLog.findFirstOrThrow()).details).toEqual({
      before: { price: 995_00, stock: 20, isActive: true },
      after: { price: 1000_50, stock: 7, isActive: false },
    });
  });

  it("doesn't undo a sale that happened while the page was open", async () => {
    await order(); // the stock is now 18, but the admin's page still shows 20
    expect(await save({ stock: 30 }, { stock: 20 })).toEqual({ ok: false, error: "conflict" });
    expect(await stockOf()).toBe(18);
  });

  it.each([{ priceEgp: 0 }, { priceEgp: -5 }, { priceEgp: NaN }, { priceEgp: 2_000_000 }, { stock: -1 }, { stock: 1.5 }, { stock: 200_000 }])(
    "refuses %o",
    async (change) => expect(await save(change)).toEqual({ ok: false, error: "invalid" }),
  );
});

describe("a new product", () => {
  const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const jpg = () => new File([JPG], "a.jpg");
  async function filled(change: Record<string, string> = {}, files: File[] = [jpg()]) {
    const fields = {
      categoryId: (await db.category.findFirstOrThrow()).id,
      nameEn: "Test product", nameAr: "منتج تجربة", slug: "test-product",
      summaryEn: "A long enough text", summaryAr: "وصف طويل بما يكفي", featuresEn: "", featuresAr: "",
      priceEgp: "100", stock: "5", ...change,
    };
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    for (const file of files) f.append("photos", file);
    return f;
  }

  it.each<[string, Record<string, string>, string]>([
    ["an empty name", { nameEn: "" }, "fields"],
    ["a short description", { summaryAr: "قصير" }, "fields"],
    ["a price of 0", { priceEgp: "0" }, "fields"],
    ["an unknown category", { categoryId: "nope" }, "fields"],
    ["a bad web address", { slug: "has space" }, "slug"],
    ["a sneaky web address", { slug: "../../etc" }, "slug"],
    ["a web address in use", { slug: PRODUCT }, "slugTaken"],
  ])("refuses %s", async (_, change, error) => expect(await newProduct.createProduct(await filled(change))).toEqual({ ok: false, error }));

  it.each<[string, File[]]>([
    ["no photos", []],
    ["7 photos", Array.from({ length: 7 }, jpg)],
    ["a huge photo", [new File([JPG, new Uint8Array(1.6 * 1024 * 1024)], "big.jpg")]],
    ["a program that pretends to be a photo", [new File(["MZ this is a program"], "virus.jpg", { type: "image/jpeg" })]],
  ])("refuses %s", async (_, files) => expect(await newProduct.createProduct(await filled({}, files))).toEqual({ ok: false, error: "photos" }));
});

describe("discount codes", () => {
  const blank = { code: "SAVE10", type: "PERCENT" as const, value: "10", minSubtotal: "", startsAt: "", endsAt: "", maxUses: "" };

  it("saves a code; the last day counts until midnight in Cairo", async () => {
    const full = { ...blank, code: "save 10", minSubtotal: "500", startsAt: "2026-12-01", endsAt: "2026-12-31", maxUses: "100" };
    expect(await discounts.createDiscount(full)).toEqual({ ok: true });
    expect(await db.discount.findFirstOrThrow()).toMatchObject({ code: "SAVE10", value: 10, minSubtotal: 500_00, maxUses: 100, endsAt: new Date("2026-12-31T21:59:59.999Z") });
  });

  it("saves EGP amounts in piasters", async () => {
    await discounts.createDiscount({ ...blank, type: "FIXED", value: "49.5" });
    expect((await db.discount.findFirstOrThrow()).value).toBe(49_50);
  });

  it.each<[object, string]>([
    [{ code: "AB" }, "code"],
    [{ code: "كود" }, "code"],
    [{ value: "91" }, "value"],
    [{ value: "10.5" }, "value"],
    [{ type: "FIXED", value: "0.5" }, "value"],
    [{ value: "-1" }, "invalid"],
    [{ startsAt: "2026-12-31", endsAt: "2026-12-01" }, "dates"],
    [{ maxUses: "0" }, "invalid"],
  ])("refuses %o", async (change, error) => expect(await discounts.createDiscount({ ...blank, ...change })).toEqual({ ok: false, error }));

  it("refuses the same code twice, and can switch a code off and on", async () => {
    await discounts.createDiscount(blank);
    expect(await discounts.createDiscount({ ...blank, code: "save10" })).toEqual({ ok: false, error: "exists" });
    const { id } = await db.discount.findFirstOrThrow();
    await discounts.setDiscountActive(id, false);
    expect((await db.discount.findFirstOrThrow()).isActive).toBe(false);
    await discounts.setDiscountActive(id, true);
    expect((await log()).map((l) => l.action)).toEqual(["discount.create", "discount.off", "discount.on"]);
  });
});

describe("accounts", () => {
  it("the first-owner page works only in development, and only once", async () => {
    expect(await firstOwnerAllowed()).toBe(false);
    vi.stubEnv("NODE_ENV", "development");
    const first = { name: "First Owner", email: "First@X.test", password: "a-long-password" };
    expect(await createFirstOwner({ ...first, password: "short" })).toEqual({ ok: false, error: "invalid" });
    expect(await createFirstOwner(first)).toEqual({ ok: true });
    expect(await createFirstOwner(first)).toEqual({ ok: false, error: "closed" });
    vi.unstubAllEnvs();
    const saved = await db.user.findFirstOrThrow({ include: { accounts: true } });
    expect(saved).toMatchObject({ email: "first@x.test", role: "owner" });
    expect(saved.accounts[0].password).not.toContain("a-long-password"); // only a scrambled version is stored
  });

  it("new accounts are always staff, and an owner can't be locked out", async () => {
    const add = { name: "Mona", email: "mona@x.test", password: "a-long-password" };
    expect(await staff.createStaff(add)).toEqual({ ok: true });
    expect(await staff.createStaff(add)).toEqual({ ok: false, error: "exists" });
    expect(await staff.createStaff({ ...add, email: "x" })).toEqual({ ok: false, error: "invalid" });
    const mona = await db.user.findFirstOrThrow();
    expect(mona.role).toBe("staff");
    expect(await staff.setStaffAccess(owner.id, false)).toEqual({ ok: false, error: "invalid" });
    await db.user.update({ where: { id: mona.id }, data: { role: "owner" } });
    expect(await staff.setStaffAccess(mona.id, false)).toEqual({ ok: false, error: "invalid" });
    expect(await staff.setStaffPassword(mona.id, "another-password")).toEqual({ ok: false, error: "invalid" });
  });

  it.each(["admin/set-user-password", "admin/impersonate-user", "admin/create-user", "admin/set-role", "sign-up/email", "two-factor/disable", "delete-user"])(
    "the login library's address %s is closed",
    async (path) => expect((await authPost(new Request(`http://localhost:3100/api/auth/${path}`, { method: "POST", body: "{}" }))).status).toBe(404),
  );
});
