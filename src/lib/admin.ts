// The ONE gate in front of everything in the admin dashboard (the "Data Access Layer").
// Every admin page AND every admin action calls requireAdmin() first, on the server.
// Why not only check in the layout? Layouts aren't re-run on every navigation, and Server Actions
// can be called directly by anyone who knows how, so each one must check for itself.
import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getLocale } from "@/i18n/server";
import { can, isAdminRole, type AdminRole, type Permission } from "@/lib/permissions";

export type AdminUser = { id: string; name: string; email: string; role: AdminRole };

/** Read the login cookie and check it in the database. cache() = at most once per page view,
 *  even if the layout and the page both ask. */
export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

type Check = { ok: true; user: AdminUser } | { ok: false; reason: "login" | "setup-2fa" | "denied" };

/**
 * The actual rules. Allowed only if:
 *  1. someone is signed in, 2. their role is owner or staff (and not removed), 3. they turned on 2FA,
 *  4. their role allows `permission`.
 */
async function check(permission?: Permission, opts?: { allowWithout2fa?: boolean }): Promise<Check> {
  const session = await getSession();
  if (!session) return { ok: false, reason: "login" };
  const { user } = session;
  if (!isAdminRole(user.role) || user.banned) return { ok: false, reason: "login" };
  if (!user.twoFactorEnabled && !opts?.allowWithout2fa) return { ok: false, reason: "setup-2fa" };
  if (permission && !can(user.role, permission)) return { ok: false, reason: "denied" };
  // A SMALL user object: never pass the whole session around.
  return { ok: true, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}

/** For admin PAGES: not allowed → redirect to the login, the 2FA setup, or the dashboard. */
export async function requireAdmin(permission?: Permission, opts?: { allowWithout2fa?: boolean }): Promise<AdminUser> {
  const [result, locale] = await Promise.all([check(permission, opts), getLocale()]);
  if (result.ok) return result.user;
  const base = `/${locale}/admin`;
  redirect(result.reason === "denied" ? `${base}?denied=1` : `${base}/${result.reason}`);
}

/** For admin ACTIONS (Server Actions): not allowed → refuse with an error, change nothing. */
export async function requireAdminAction(permission: Permission): Promise<AdminUser> {
  const result = await check(permission);
  if (!result.ok) throw new Error(`Not allowed (${result.reason})`);
  return result.user;
}

/** Write to the audit log: who changed what, from what, to what. */
export async function audit(user: AdminUser, action: string, target: string, details: Record<string, unknown> = {}) {
  await db.auditLog.create({
    data: { userId: user.id, userName: user.name, action, target, details: JSON.parse(JSON.stringify(details)) },
  });
}
