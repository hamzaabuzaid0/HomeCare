// The browser side of the login system: sends sign-in, 2FA and sign-out requests to /api/auth/….
// Contains no secrets: everything important is checked on the server.
import { createAuthClient } from "better-auth/react";
import { adminClient, twoFactorClient } from "better-auth/client/plugins";
import { ac, roles } from "@/lib/permissions";

export const authClient = createAuthClient({
  plugins: [adminClient({ ac, roles }), twoFactorClient()],
});

/**
 * After signing in or turning on 2FA, Better Auth replaces the session cookie. A FULL page load
 * (not the app's quick client-side navigation) guarantees no page remembered from before is reused.
 */
export function goToDashboard(href: string) {
  window.location.assign(href);
}
