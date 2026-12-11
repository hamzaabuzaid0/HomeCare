"use server";
// One-time creation of the first owner account, from a web form instead of the terminal.
// Locked twice: only in development (your laptop; Vercel always runs "production"),
// and only while there are NO accounts at all. Both are checked again here on the server.
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function firstOwnerAllowed() {
  return process.env.NODE_ENV === "development" && (await db.user.count()) === 0;
}

const schema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.email().trim().toLowerCase().max(120),
  password: z.string().min(10).max(128),
});

export type FirstOwnerResult = { ok: true } | { ok: false; error: "invalid" | "closed" };

export async function createFirstOwner(input: z.input<typeof schema>): Promise<FirstOwnerResult> {
  if (!(await firstOwnerAllowed())) return { ok: false, error: "closed" };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  await auth.api.createUser({ body: { ...parsed.data, role: "owner" } });
  return { ok: true };
}
