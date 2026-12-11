"use server";
// Owner-only: create discount codes and switch them on/off.
// Codes are never deleted: past orders point to them, and the numbers must keep adding up.
import { refresh } from "next/cache";
import { z } from "zod";
import { audit, requireAdminAction } from "@/lib/admin";
import { db } from "@/lib/db";
import { CODE_PATTERN, normalizeCode } from "@/lib/discount-rules";
import { cairoDayEnd, cairoDayStart } from "@/lib/cairo-time";
import { Prisma } from "@/generated/prisma/client";

export type DiscountFormError = "code" | "value" | "dates" | "exists" | "invalid";
export type DiscountResult = { ok: true } | { ok: false; error: DiscountFormError };

const day = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]);
const optionalNumber = (max: number) =>
  z.union([z.literal(""), z.coerce.number().int().min(1).max(max)]).transform((v) => (v === "" ? null : v));

const schema = z.object({
  code: z.string().transform(normalizeCode),
  type: z.enum(["PERCENT", "FIXED"]),
  value: z.coerce.number().positive(),
  minSubtotal: z.union([z.literal(""), z.coerce.number().min(0).max(1_000_000)]).transform((v) => (v === "" ? 0 : Math.round(v * 100))),
  startsAt: day,
  endsAt: day,
  maxUses: optionalNumber(1_000_000),
});

export async function createDiscount(input: z.input<typeof schema>): Promise<DiscountResult> {
  const user = await requireAdminAction({ discount: ["manage"] });
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const d = parsed.data;
  if (!CODE_PATTERN.test(d.code)) return { ok: false, error: "code" };

  // PERCENT: whole numbers 1–90 (100% off would be a free order). FIXED: EGP → piasters.
  const value = d.type === "PERCENT" ? d.value : Math.round(d.value * 100);
  if (d.type === "PERCENT" ? !Number.isInteger(value) || value < 1 || value > 90 : value < 100 || value > 100_000_00) {
    return { ok: false, error: "value" };
  }
  const startsAt = d.startsAt ? cairoDayStart(d.startsAt) : null;
  const endsAt = d.endsAt ? cairoDayEnd(d.endsAt) : null;
  if (startsAt && endsAt && endsAt <= startsAt) return { ok: false, error: "dates" };

  try {
    await db.discount.create({ data: { code: d.code, type: d.type, value, minSubtotal: d.minSubtotal, startsAt, endsAt, maxUses: d.maxUses } });
  } catch (e) {
    // The database's UNIQUE rule on "code" is the real guard against duplicates (P2002 = already exists)
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { ok: false, error: "exists" };
    throw e;
  }
  await audit(user, "discount.create", d.code, { type: d.type, value, minSubtotal: d.minSubtotal, startsAt, endsAt, maxUses: d.maxUses });
  refresh();
  return { ok: true };
}

export async function setDiscountActive(id: string, isActive: boolean): Promise<DiscountResult> {
  const user = await requireAdminAction({ discount: ["manage"] });
  if (typeof id !== "string" || typeof isActive !== "boolean") return { ok: false, error: "invalid" };
  const d = await db.discount.update({ where: { id }, data: { isActive }, select: { code: true } }).catch(() => null);
  if (!d) return { ok: false, error: "invalid" };
  await audit(user, isActive ? "discount.on" : "discount.off", d.code);
  refresh();
  return { ok: true };
}
