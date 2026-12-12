"use server";
// Owner-only account management. Accounts are never deleted (the audit log must keep making sense):
// removing access "bans" the account and signs it out everywhere.
import { headers } from "next/headers";
import { refresh } from "next/cache";
import { APIError } from "better-auth/api";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { audit, requireAdminAction } from "@/lib/admin";
import { db } from "@/lib/db";
import { report } from "@/lib/report";

export type StaffResult = { ok: true } | { ok: false; error: "exists" | "invalid" | "generic" };

const createSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.email().trim().toLowerCase().max(120),
  password: z.string().min(10).max(128),
});

export async function createStaff(input: z.input<typeof createSchema>): Promise<StaffResult> {
  const user = await requireAdminAction({ user: ["create"] });
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  try {
    await auth.api.createUser({ body: { ...parsed.data, role: "staff" } });
  } catch (e) {
    if (e instanceof APIError && /exist/i.test(`${e.body?.code ?? ""} ${e.message}`)) return { ok: false, error: "exists" };
    report("createStaff failed", e);
    return { ok: false, error: "generic" };
  }
  await audit(user, "staff.create", parsed.data.email, { name: parsed.data.name, role: "staff" });
  refresh();
  return { ok: true };
}

export async function setStaffAccess(userId: string, allow: boolean): Promise<StaffResult> {
  const user = await requireAdminAction({ user: ["ban"] });
  if (typeof userId !== "string" || userId === user.id) return { ok: false, error: "invalid" }; // never lock yourself out
  const target = await db.user.findUnique({ where: { id: userId }, select: { email: true, role: true } });
  if (!target || target.role !== "staff") return { ok: false, error: "invalid" }; // owners can't be removed here

  const h = await headers();
  if (allow) {
    await auth.api.unbanUser({ body: { userId }, headers: h });
  } else {
    await auth.api.banUser({ body: { userId, banReason: "Access removed by owner" }, headers: h });
    await auth.api.revokeUserSessions({ body: { userId }, headers: h }); // signed out on every device, now
  }
  await audit(user, allow ? "staff.restore" : "staff.remove", target.email);
  refresh();
  return { ok: true };
}

/**
 * Forgotten password: the owner sets a new temporary one and hands it over in person.
 * (No "reset link by email": a link in an inbox is a favourite phishing trick, and we can't
 * email staff yet anyway.) Every device signed in with the old password is signed out.
 */
export async function setStaffPassword(userId: string, newPassword: string): Promise<StaffResult> {
  const user = await requireAdminAction({ user: ["set-password"] });
  if (typeof userId !== "string" || userId === user.id) return { ok: false, error: "invalid" };
  if (typeof newPassword !== "string" || newPassword.length < 10 || newPassword.length > 128) return { ok: false, error: "invalid" };
  const target = await db.user.findUnique({ where: { id: userId }, select: { email: true, role: true } });
  if (!target || target.role !== "staff") return { ok: false, error: "invalid" };

  const h = await headers();
  await auth.api.setUserPassword({ body: { userId, newPassword }, headers: h });
  await auth.api.revokeUserSessions({ body: { userId }, headers: h });
  await audit(user, "staff.password", target.email); // never log the password itself
  return { ok: true };
}
