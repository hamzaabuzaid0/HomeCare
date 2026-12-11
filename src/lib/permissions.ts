// WHO may do WHAT in the admin dashboard ("role-based access control").
// This file is shared by the server (which ENFORCES it) and the browser (which only uses it to hide buttons).
// Hiding a button is never security: every admin action checks again on the server.
import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

// Everything that can be done, grouped by "resource".
// defaultStatements = Better Auth's own user/session actions (create user, ban, revoke sessions, …).
const statement = {
  ...defaultStatements,
  order: ["view", "update", "cancel"],
  product: ["view", "update", "create"],
  discount: ["view", "manage"],
  customer: ["view"],
  report: ["view"], // sales dashboard: revenue is the owner's business
  audit: ["view"],
} as const;

export const ac = createAccessControl(statement);

/** The owner can do everything, including managing staff accounts. */
export const owner = ac.newRole({
  ...adminAc.statements,
  order: ["view", "update", "cancel"],
  product: ["view", "update", "create"],
  discount: ["view", "manage"],
  customer: ["view"],
  report: ["view"],
  audit: ["view"],
});

/** Staff handle orders day to day (confirm by phone, ship, deliver, cancel), can SEE products,
 *  discount codes (to answer customers) and customers (to call them), but cannot change prices,
 *  stock or codes, cannot see sales figures, and cannot manage accounts. */
export const staff = ac.newRole({
  order: ["view", "update", "cancel"],
  product: ["view"],
  discount: ["view"],
  customer: ["view"],
});

export const roles = { owner, staff };
export type AdminRole = keyof typeof roles;
export const isAdminRole = (r: unknown): r is AdminRole => r === "owner" || r === "staff";

type Statement = typeof statement;
export type Permission = { [K in keyof Statement]?: Statement[K][number][] };

/** Does this role allow these actions? (pure check, no database) */
export function can(role: AdminRole, permission: Permission): boolean {
  return roles[role].authorize(permission).success;
}
