// Helpers for the admin tests: sign in like a person would, including the 6-digit code from "the phone".
import { createHmac } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { PEOPLE, type Who } from "../practice/people";
import { dictionaries, expect, type Locale } from "../practice/test";

/** The saved sign-in of the practice owner / staff member (made by sign-in.setup.ts). */
export const signedIn = (who: Who) => `test-results/sign-in/${who}.json`;

type Phone = { secret: string; backupCodes: string[] };
const phoneFile = (who: Who) => `test-results/sign-in/${who}-phone.json`;
export const readPhone = (who: Who) => JSON.parse(readFileSync(phoneFile(who), "utf8")) as Phone;
export function savePhone(who: Who, phone: Phone) {
  mkdirSync("test-results/sign-in", { recursive: true });
  writeFileSync(phoneFile(who), JSON.stringify(phone));
}

/** What an authenticator app does: secret + current time → 6 digits (the public TOTP recipe, RFC 6238). */
export function sixDigits(secret: string) {
  const bits = [...secret.replace(/=+$/, "")].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const time = Buffer.alloc(8);
  time.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac("sha1", key).update(time).digest();
  const start = hash[hash.length - 1] & 15;
  return String((hash.readUInt32BE(start) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

export async function typePassword(page: Page, email: string, password: string, locale: Locale = "en") {
  const t = dictionaries[locale].admin.login;
  await page.goto(`/${locale}/admin/login`);
  await page.getByLabel(t.email).fill(email);
  await page.getByLabel(t.password).fill(password);
  await page.getByRole("button", { name: t.submit }).click();
}

export async function typeCode(page: Page, code: string, label = dictionaries.en.admin.login.code) {
  await page.getByLabel(label).fill(code);
  await page.getByRole("button", { name: dictionaries.en.admin.login.verify }).click();
}

/** The whole sign-in: password, then code. */
export async function signIn(page: Page, who: Who) {
  await typePassword(page, PEOPLE[who].email, PEOPLE[who].password);
  await typeCode(page, sixDigits(readPhone(who).secret));
  await expect(page.getByRole("button", { name: dictionaries.en.admin.nav.signOut })).toBeVisible();
}
