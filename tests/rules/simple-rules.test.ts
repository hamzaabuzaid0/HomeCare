// Small rules with no database: phone numbers, prices, discounts, order steps, roles, Cairo time, texts.
import { describe, expect, it } from "vitest";
import { ar } from "@/i18n/ar";
import { en } from "@/i18n/en";
import { fill } from "@/i18n";
import { cairoDayEnd, cairoDayStart, cairoStartOfDay, cairoYmd } from "@/lib/cairo-time";
import { CODE_PATTERN, discountAmount, discountProblem, normalizeCode, type DiscountLike } from "@/lib/discount-rules";
import { formatPrice } from "@/lib/format";
import { canCollectCash, canMoveTo, needsRefund, nextSteps } from "@/lib/order-rules";
import { orderNumber } from "@/lib/orders";
import { can } from "@/lib/permissions";
import { EGYPT_MOBILE, normalizePhone } from "@/lib/phone";

describe("phone numbers", () => {
  it.each([
    ["01012345678"],
    ["010 1234 5678"],
    ["010-1234-5678"],
    ["(010) 12345678"],
    ["+201012345678"],
    ["+20 10 1234 5678"],
    ["00201012345678"],
    ["٠١٠١٢٣٤٥٦٧٨"], // Arabic keyboard
    ["۰۱۰۱۲۳۴۵۶۷۸"], // Persian keyboard
  ])("understands %s", (typed) => {
    expect(normalizePhone(typed)).toBe("01012345678");
    expect(normalizePhone(typed)).toMatch(EGYPT_MOBILE);
  });

  it.each(["", "0101234567", "010123456789", "01312345678", "0223456789", "abc", "+9661012345678"])("refuses %s", (typed) => {
    expect(normalizePhone(typed)).not.toMatch(EGYPT_MOBILE);
  });
});

describe("prices", () => {
  it.each([
    [995_00, "EGP 995", "995 ج.م"],
    [995_50, "EGP 995.5", "995.5 ج.م"],
    [1_234_567_89, "EGP 1,234,567.89", "1,234,567.89 ج.م"],
    [0, "EGP 0", "0 ج.م"],
  ])("%i piasters", (piasters, english, arabic) => {
    expect(formatPrice(piasters, "en")).toBe(english);
    expect(formatPrice(piasters, "ar")).toBe(arabic);
  });
});

describe("discount codes", () => {
  const base: DiscountLike = { type: "PERCENT", value: 10, minSubtotal: 0, startsAt: null, endsAt: null, maxUses: null, usedCount: 0, isActive: true };
  const now = new Date("2026-06-15T12:00:00Z");

  it("understands codes typed in any way", () => {
    expect(normalizeCode("  ramadan 10 ")).toBe("RAMADAN10");
    expect(normalizeCode("x".repeat(50))).toHaveLength(30);
  });
  it.each(["ABC", "RAMADAN10", "BLACK-FRIDAY", "A_1"])("allows %s", (c) => expect(c).toMatch(CODE_PATTERN));
  it.each(["AB", "كود10", "A B C", "A;DROP", "x".repeat(31)])("refuses %s", (c) => expect(c).not.toMatch(CODE_PATTERN));

  it("calculates percentages in whole piasters, rounded down", () => {
    expect(discountAmount({ type: "PERCENT", value: 10 }, 1990_00)).toBe(199_00);
    expect(discountAmount({ type: "PERCENT", value: 33 }, 99_99)).toBe(32_99);
  });
  it("never takes off more than the products cost", () => {
    expect(discountAmount({ type: "FIXED", value: 500_00 }, 300_00)).toBe(300_00);
    expect(discountAmount({ type: "FIXED", value: -5 }, 300_00)).toBe(0);
  });

  it.each<[string, Partial<DiscountLike> | null, string | null]>([
    ["a normal code", {}, null],
    ["a code that doesn't exist", null, "notFound"],
    ["a switched-off code", { isActive: false }, "notFound"],
    ["a code that starts tomorrow", { startsAt: new Date("2026-06-16T00:00:00Z") }, "notStarted"],
    ["a code that ended yesterday", { endsAt: new Date("2026-06-14T00:00:00Z") }, "expired"],
    ["a used-up code", { maxUses: 3, usedCount: 3 }, "usedUp"],
    ["a code with one use left", { maxUses: 3, usedCount: 2 }, null],
    ["a cart below the minimum", { minSubtotal: 1000_01 }, "minSubtotal"],
    ["a cart exactly at the minimum", { minSubtotal: 1000_00 }, null],
  ])("%s", (_, change, problem) => {
    expect(discountProblem(change && { ...base, ...change }, 1000_00, now)).toBe(problem);
  });
});

describe("order steps", () => {
  const cod = (status: string, paymentStatus = "PENDING") => ({ status, paymentStatus, paymentMethod: "COD" }) as Parameters<typeof nextSteps>[0];
  const online = (status: string, paymentStatus = "PENDING") => ({ status, paymentStatus, paymentMethod: "ONLINE" }) as Parameters<typeof nextSteps>[0];

  it.each([
    ["NEW", ["CONFIRMED", "CANCELLED"]],
    ["CONFIRMED", ["SHIPPED", "CANCELLED"]],
    ["SHIPPED", ["DELIVERED", "RETURNED"]],
    ["DELIVERED", ["RETURNED"]],
    ["CANCELLED", []],
    ["RETURNED", []],
  ])("after %s", (status, next) => expect(nextSteps(cod(status))).toEqual(next));

  it("can't skip steps or go back", () => {
    expect(canMoveTo(cod("NEW"), "SHIPPED")).toBe(false);
    expect(canMoveTo(cod("NEW"), "DELIVERED")).toBe(false);
    expect(canMoveTo(cod("SHIPPED"), "CONFIRMED")).toBe(false);
    expect(canMoveTo(cod("SHIPPED"), "CANCELLED")).toBe(false);
  });
  it("an online order must be paid before it's confirmed", () => {
    expect(nextSteps(online("NEW"))).toEqual(["CANCELLED"]);
    expect(nextSteps(online("NEW", "PAID"))).toContain("CONFIRMED");
  });
  it("cash is collected once, only after delivery, only for cash orders", () => {
    expect(canCollectCash(cod("DELIVERED"))).toBe(true);
    expect(canCollectCash(cod("SHIPPED"))).toBe(false);
    expect(canCollectCash(cod("DELIVERED", "PAID"))).toBe(false);
    expect(canCollectCash(online("DELIVERED"))).toBe(false);
  });
  it("asks for a refund only when money was received", () => {
    expect(needsRefund(cod("RETURNED", "PAID"))).toBe(true);
    expect(needsRefund(cod("CANCELLED", "PAID"))).toBe(true);
    expect(needsRefund(cod("CANCELLED", "PENDING"))).toBe(false);
    expect(needsRefund(cod("RETURNED", "REFUNDED"))).toBe(false);
    expect(needsRefund(cod("DELIVERED", "PAID"))).toBe(false);
  });
});

describe("who may do what", () => {
  it("the owner may do everything", () => {
    expect(can("owner", { order: ["view", "update", "cancel"], product: ["view", "update", "create"], discount: ["view", "manage"], customer: ["view"], report: ["view"], audit: ["view"], user: ["create", "list", "ban", "set-password"] })).toBe(true);
  });
  it("staff handle orders and may look things up", () => {
    expect(can("staff", { order: ["view", "update", "cancel"], product: ["view"], discount: ["view"], customer: ["view"] })).toBe(true);
  });
  it.each([
    { product: ["update"] }, { product: ["create"] }, { discount: ["manage"] }, { report: ["view"] }, { audit: ["view"] },
    { user: ["list"] }, { user: ["create"] }, { user: ["ban"] }, { user: ["set-password"] }, { user: ["set-role"] }, { user: ["impersonate"] },
  ] as Parameters<typeof can>[1][])("staff may not: %o", (permission) => expect(can("staff", permission)).toBe(false));
});

describe("Cairo time", () => {
  it("winter is 2 hours ahead of the server, summer 3", () => {
    expect(cairoDayStart("2026-12-12").toISOString()).toBe("2026-12-11T22:00:00.000Z");
    expect(cairoDayStart("2026-07-01").toISOString()).toBe("2026-06-30T21:00:00.000Z");
    expect(cairoDayEnd("2026-12-31").toISOString()).toBe("2026-12-31T21:59:59.999Z");
  });
  it("a new day starts at midnight in Cairo, not on the server", () => {
    const late = new Date("2026-12-12T23:30:00Z"); // 01:30 on the 13th in Cairo
    expect(cairoYmd(late)).toBe("2026-12-13");
    expect(cairoStartOfDay(0, late).toISOString()).toBe("2026-12-12T22:00:00.000Z");
    expect(cairoStartOfDay(13, late).toISOString()).toBe("2026-11-29T22:00:00.000Z");
  });
});

describe("order numbers", () => {
  it("look like HC-2026-000001", () => {
    expect(orderNumber({ number: 1, createdAt: new Date("2026-06-01T10:00:00Z") })).toBe("HC-2026-000001");
    expect(orderNumber({ number: 1234567, createdAt: new Date("2026-06-01T10:00:00Z") })).toBe("HC-2026-1234567");
  });
  it("use the year in Cairo: 00:30 on New Year's Day is already the new year", () => {
    expect(orderNumber({ number: 7, createdAt: new Date("2026-12-31T22:30:00Z") })).toBe("HC-2027-000007");
  });
});

describe("texts", () => {
  type Tree = { [k: string]: string | Tree };
  const flat = (t: Tree, path = ""): [string, string][] => Object.entries(t).flatMap(([k, v]): [string, string][] => (typeof v === "string" ? [[`${path}${k}`, v]] : flat(v, `${path}${k}.`)));
  const english = flat(en as unknown as Tree);
  const arabic = new Map(flat(ar as unknown as Tree));

  it("every English text has an Arabic one, and no Arabic one is left over", () => {
    expect([...arabic.keys()].sort()).toEqual(english.map(([k]) => k).sort());
    expect([...arabic].filter(([, v]) => !v.trim())).toEqual([]);
  });
  it("both languages use the same {placeholders}", () => {
    const holes = (s: string) => [...s.matchAll(/\{\w+\}/g)].map(String).sort().join();
    expect(english.filter(([k, v]) => holes(v) !== holes(arabic.get(k) ?? "")).map(([k]) => k)).toEqual([]);
  });
  it("fills in placeholders", () => {
    expect(fill("Only {count} left", { count: 3 })).toBe("Only 3 left");
    expect(fill("{a} and {b}", { a: "x" })).toBe("x and {b}");
  });
});
