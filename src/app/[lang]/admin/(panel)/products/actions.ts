"use server";
// Owner-only: change a product's price, stock or visibility.
//
// The "lost update" problem: you open this page (stock 20), a customer buys 2 (stock 18),
// then you press Save with 20 → the sale would be silently undone and we'd oversell.
// Fix: we only save if the value is STILL what you saw ("optimistic concurrency").
// If it changed meanwhile, nothing is saved and you see the fresh numbers.
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { audit, requireAdminAction } from "@/lib/admin";
import { db } from "@/lib/db";

const schema = z.object({
  id: z.string().min(1).max(40),
  expected: z.object({ price: z.number().int(), stock: z.number().int(), isActive: z.boolean() }),
  priceEgp: z.number().min(1).max(1_000_000),
  stock: z.number().int().min(0).max(100_000),
  isActive: z.boolean(),
});

export type ProductResult = { ok: true } | { ok: false; error: "invalid" | "conflict" };

export async function updateProduct(input: z.input<typeof schema>): Promise<ProductResult> {
  const user = await requireAdminAction({ product: ["update"] });
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { id, expected } = parsed.data;
  const next = { price: Math.round(parsed.data.priceEgp * 100), stock: parsed.data.stock, isActive: parsed.data.isActive };

  // Only touch what was changed, and only if it still has the value the admin saw.
  const changed = (Object.keys(next) as (keyof typeof next)[]).filter((k) => next[k] !== expected[k]);
  if (changed.length === 0) return { ok: true };
  const data = Object.fromEntries(changed.map((k) => [k, next[k]]));
  const where = { id, ...Object.fromEntries(changed.map((k) => [k, expected[k]])) };

  const result = await db.product.updateMany({ where, data });
  if (result.count === 0) {
    refresh();
    return { ok: false, error: "conflict" };
  }

  const product = await db.product.findUnique({ where: { id }, select: { slug: true } });
  await audit(user, "product.update", product?.slug ?? id, {
    before: Object.fromEntries(changed.map((k) => [k, expected[k]])),
    after: data,
  });
  updateTag("products"); // the shop shows the new price/stock right away
  refresh();
  return { ok: true };
}
