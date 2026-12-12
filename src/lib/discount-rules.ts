// Discount code rules (pure: no database). Shared by the server and the admin screens.
// Discounts apply to the PRODUCTS only, never to the delivery fee.

export type DiscountLike = {
  type: "PERCENT" | "FIXED";
  value: number;
  minSubtotal: number;
  startsAt: Date | null;
  endsAt: Date | null;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
};

export type DiscountProblem = "notFound" | "notStarted" | "expired" | "usedUp" | "minSubtotal" | "tooMany";

/** "  ramadan 10 " → "RAMADAN10". Customers type codes in every possible way. */
export function normalizeCode(raw: string) {
  return raw.replace(/\s+/g, "").toUpperCase().slice(0, 30);
}

export const CODE_PATTERN = /^[A-Z0-9_-]{3,30}$/;

/** How many piasters come off this subtotal. Always whole piasters, never more than the subtotal. */
export function discountAmount(d: Pick<DiscountLike, "type" | "value">, subtotal: number) {
  const raw = d.type === "PERCENT" ? Math.floor((subtotal * d.value) / 100) : d.value;
  return Math.max(0, Math.min(raw, subtotal));
}

/** Why this code can't be used right now (or null if it can). */
export function discountProblem(d: DiscountLike | null, subtotal: number, now = new Date()): DiscountProblem | null {
  if (!d || !d.isActive) return "notFound"; // a switched-off code looks the same as a wrong one
  if (d.startsAt && now < d.startsAt) return "notStarted";
  if (d.endsAt && now > d.endsAt) return "expired";
  if (d.maxUses !== null && d.usedCount >= d.maxUses) return "usedUp";
  if (subtotal < d.minSubtotal) return "minSubtotal";
  return null;
}
