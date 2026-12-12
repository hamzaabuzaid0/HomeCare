// Settings for the PRACTICE store: a complete copy of HomeCare that exists only while tests run.
//
// WHY THIS FILE MATTERS: .env.local holds the keys of the REAL store (real orders, real Telegram).
// Tests create orders, cancel them and change prices, so they must never see those keys.
// Values set here win over .env.local, because Next.js and Prisma never replace a value that is already set.
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

export const SITE_PORT = 3100;
export const SITE_URL = `http://localhost:${SITE_PORT}`;
export const OUTSIDE_PORT = 3101; // the fake Paymob / email / Telegram / photo storage
export const OUTSIDE_URL = `http://127.0.0.1:${OUTSIDE_PORT}`;

/** The rule tests and the browser tests get separate databases, so they can run at the same time. */
export const DATABASES = {
  rules: { port: 54329, name: "practice_rules" },
  site: { port: 54330, name: "practice_site" },
  restore: { port: 54331, name: "practice_restore" }, // backups are opened here to prove they work
} as const;
export type PracticeName = keyof typeof DATABASES;

export const databaseUrl = (which: PracticeName) =>
  `postgresql://practice:practice@127.0.0.1:${DATABASES[which].port}/${DATABASES[which].name}`;

/** The safety lock: everything that writes test data calls this first. Anything not on this computer is refused. */
export function assertPractice(url: string | undefined) {
  let ok = false;
  try {
    const u = new URL(url ?? "");
    ok = u.hostname === "127.0.0.1" && u.pathname.startsWith("/practice_");
  } catch {}
  if (!ok) throw new Error("STOPPED: this is not the practice database. Tests may never touch the real store.");
}

/** Every setting the practice store runs with. All keys are made up. */
export function practiceEnv(which: PracticeName): Record<string, string> {
  // Blank out EVERYTHING in .env.local first, including keys someone adds in the future…
  const real = existsSync(".env.local") ? parseEnv(readFileSync(".env.local", "utf8")) : {};
  const blank = Object.fromEntries(Object.keys(real).map((key) => [key, ""]));
  return {
    ...blank,
    // …then fill in fake values.
    DATABASE_URL: databaseUrl(which),
    DATABASE_URL_POOLED: databaseUrl(which),
    NEXT_PUBLIC_SITE_URL: SITE_URL,
    NEXT_PUBLIC_WHATSAPP_NUMBER: "201000000000",
    SITE_INDEXABLE: "false",
    BETTER_AUTH_SECRET: "practice-only-secret-practice-only-secret",
    PAYMOB_SECRET_KEY: "egy_sk_test_practice",
    PAYMOB_PUBLIC_KEY: "egy_pk_test_practice",
    PAYMOB_HMAC_SECRET: "practice-hmac",
    PAYMOB_INTEGRATION_IDS: "111,222",
    RESEND_API_KEY: "re_practice",
    EMAIL_FROM: "HomeCare <practice@homecare.test>",
    TELEGRAM_BOT_TOKEN: "1:practice",
    TELEGRAM_CHAT_ID: "1",
    BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_practice_practice",
    VERCEL_BLOB_API_URL: `${OUTSIDE_URL}/blob-api`,
    VERCEL_BLOB_RETRIES: "0",
    VERCEL_OIDC_TOKEN: "",
    NEXT_PUBLIC_SENTRY_DSN: `http://practice@127.0.0.1:${OUTSIDE_PORT}/1`,
    NEXT_PUBLIC_VERCEL_ENV: "practice", // turns the visitor count on (see "visits" in test.ts)
    NEXT_TELEMETRY_DISABLED: "1",
  };
}
