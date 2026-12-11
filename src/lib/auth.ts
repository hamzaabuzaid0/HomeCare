// Login system for the admin dashboard, powered by Better Auth (a well-tested library:
// we never write our own password or session security).
//  • Passwords are hashed with scrypt, never stored as plain text.
//  • Sessions are random tokens in an httpOnly cookie (JavaScript in the page can't read it).
//  • Nobody can sign up: accounts are created by the owner (or the create-admin script).
//  • 2FA: after the password, a 6-digit code from an authenticator app is required.
//  • Rate limiting: password and 2FA guessing is slowed down, counted in the DATABASE because
//    Vercel runs many short-lived copies of our server that don't share memory.
import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { admin, twoFactor } from "better-auth/plugins";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/site";
import { ac, roles } from "@/lib/permissions";

export const auth = betterAuth({
  appName: "HomeCare Admin",
  baseURL: siteUrl,
  trustedOrigins: [siteUrl],
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true, // the public cannot create accounts
    minPasswordLength: 10,
  },
  session: {
    expiresIn: 60 * 60 * 12, // admin sessions last 12 hours…
    updateAge: 60 * 60, // …extended while in use
  },
  rateLimit: {
    enabled: true, // also on this laptop, so we can test it
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 }, // 5 password tries per minute per IP address
      "/two-factor/*": { window: 60, max: 5 },
    },
  },
  plugins: [
    admin({ ac, roles, defaultRole: "staff", adminRoles: ["owner"] }),
    twoFactor({ issuer: "HomeCare Admin" }),
    nextCookies(), // must stay LAST: lets Server Actions set the login cookie
  ],
});

export type Session = typeof auth.$Infer.Session;
