// Usage limits for things the PUBLIC can do (place orders, try discount codes).
// Logins have their own limits inside Better Auth (see auth.ts).
//
// Why in the database and not in a variable? Vercel runs many short-lived copies of our server.
// They don't share memory, so a counter in a variable would restart from zero in every copy.
import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { db } from "@/lib/db";

const MINUTE = 60_000;

export const LIMITS = {
  orderPhone: { max: 5, windowMs: 60 * MINUTE },
  // Looser on purpose: mobile networks put many customers behind ONE shared internet address
  orderIp: { max: 20, windowMs: 60 * MINUTE },
  wrongCode: { max: 15, windowMs: 10 * MINUTE },
} as const;
export type LimitName = keyof typeof LIMITS;

/** Scramble the phone/IP with a secret, so this table reveals nobody if it ever leaks. */
function keyFor(name: LimitName, who: string) {
  // Any long secret works here. Vercel's practice copies (previews) have no login secret on purpose,
  // so they fall back to the database address, which is secret too and always present.
  const secret = process.env.BETTER_AUTH_SECRET || process.env.DATABASE_URL;
  if (!secret) throw new Error("No secret available for usage limits");
  return `${name}:${createHmac("sha256", secret).update(`limit:${name}:${who}`).digest("hex")}`;
}

/**
 * Count one use. Returns false when the limit is already reached.
 * Adding and reading happen in ONE database command, so 100 requests at the same
 * millisecond still get 100 different numbers: nobody slips through the gap.
 */
export async function takeLimit(name: LimitName, who: string): Promise<boolean> {
  const { max, windowMs } = LIMITS[name];
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);
  const [row] = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "UsageLimit" ("key", "count", "resetAt") VALUES (${keyFor(name, who)}, 1, ${resetAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count"   = CASE WHEN "UsageLimit"."resetAt" <= ${now} THEN 1 ELSE "UsageLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "UsageLimit"."resetAt" <= ${now} THEN ${resetAt} ELSE "UsageLimit"."resetAt" END
    RETURNING "count"`;
  return row.count <= max;
}

/** Undo one use, when it turned out not to count (e.g. the order failed because stock ran out). */
export async function giveBackLimit(name: LimitName, who: string) {
  await db.usageLimit.updateMany({ where: { key: keyFor(name, who), count: { gt: 0 } }, data: { count: { decrement: 1 } } });
}

/** Delete counters whose time is over. */
export async function cleanUpLimits() {
  await db.usageLimit.deleteMany({ where: { resetAt: { lt: new Date() } } });
}

/**
 * The visitor's internet address. Anyone can SEND a fake "x-forwarded-for" header, but Vercel
 * overwrites it with the real address before our code runs. (On another host: check this again!)
 * IPv6: one home gets billions of addresses, so we count the whole home network (first 4 groups).
 */
export async function visitorIp(): Promise<string> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [left, right = ""] = ip.split("::");
  const a = left ? left.split(":") : [];
  const b = right ? right.split(":") : [];
  const full = ip.includes("::") ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b] : a;
  return full.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "").toLowerCase()).join(":");
}
