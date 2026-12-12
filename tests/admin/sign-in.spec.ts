// Getting into the admin, and everything that must NOT get in.
import { PEOPLE } from "../practice/people";
import { db, dictionaries, expect, expectAccessible, LOCALES, test } from "../practice/test";
import { readPhone, signIn, sixDigits, typeCode, typePassword } from "./support";

const t = dictionaries.en.admin;
const { owner, staff } = PEOPLE;
const PAGES = ["", "/dashboard", "/orders", "/orders/some-id", "/products", "/products/new", "/discounts", "/customers", "/messages", "/staff", "/activity", "/setup-2fa"];

for (const locale of LOCALES) {
  test(`without signing in, every admin page leads to the sign-in (${locale})`, async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(`/${locale}/admin${path}`);
      await expect(page, path).toHaveURL(new RegExp(`/${locale}/admin/login$`));
    }
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(dictionaries[locale].admin.login.title);
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
    await expectAccessible(page);
  });
}

test("password, wrong code, right code, then sign out", async ({ page, context, alarm }) => {
  await typePassword(page, owner.email, owner.password);
  await expect(page.getByRole("heading", { name: t.login.codeTitle })).toBeVisible();
  await expectAccessible(page);

  // A right password alone opens nothing
  const other = await context.newPage();
  await other.goto("/en/admin/orders");
  await expect(other).toHaveURL(/\/admin\/login$/);
  await other.close();

  const right = sixDigits(readPhone("owner").secret);
  await typeCode(page, right === "000000" ? "111111" : "000000");
  await expect(page.getByText(t.login.errors.code)).toBeVisible();
  await typeCode(page, sixDigits(readPhone("owner").secret));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.dashboard.title);

  // Scripts on the page can't read the sign-in cookie, so they can't steal it
  const cookie = (await context.cookies()).find((c) => c.name.includes("session_token"))!;
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax" });

  await page.getByRole("button", { name: t.nav.signOut }).click();
  await expect(page).toHaveURL(/\/en\/admin\/login$/);
  await context.addCookies([cookie]); // even a copied cookie is worthless after signing out
  await page.goto("/en/admin/orders");
  await expect(page).toHaveURL(/\/admin\/login$/);
  alarm.length = 0;
});

test("wrong password and unknown email get the same answer", async ({ page, alarm }) => {
  for (const email of [owner.email, "nobody@practice.test"]) {
    await typePassword(page, email, "wrong-password");
    await expect(page.getByText(t.login.errors.invalid)).toBeVisible(); // never "this email doesn't exist"
  }
  alarm.length = 0;
});

test("guessing passwords is stopped after 5 tries, even with the right one next", async ({ page, alarm }) => {
  for (let i = 0; i < 5; i++) {
    await typePassword(page, owner.email, `guess-number-${i}`);
    await expect(page.getByText(t.login.errors.invalid)).toBeVisible();
  }
  await typePassword(page, owner.email, owner.password);
  await expect(page.getByText(t.login.errors.tooMany)).toBeVisible();
  alarm.length = 0;
});

test("lost phone: a backup code works, but only once", async ({ page, context, alarm }, info) => {
  const code = readPhone("owner").backupCodes[info.retry];
  const useBackup = async () => {
    await typePassword(page, owner.email, owner.password);
    await page.getByRole("button", { name: t.login.useBackup }).click();
    await typeCode(page, code, t.login.backupCode);
  };
  await useBackup();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.dashboard.title);
  await context.clearCookies();
  await useBackup();
  await expect(page.getByText(t.login.errors.code)).toBeVisible();
  alarm.length = 0;
});

test("waiting too long with the code: told to start again", async ({ page, context, alarm }) => {
  await typePassword(page, owner.email, owner.password);
  await expect(page.getByLabel(t.login.code)).toBeVisible();
  await context.clearCookies(); // what happens by itself after 10 minutes
  await typeCode(page, sixDigits(readPhone("owner").secret));
  await expect(page.getByText(t.login.errors.expired)).toBeVisible();
  await expect(page.getByLabel(t.login.password)).toBeVisible();
  alarm.length = 0;
});

test("a removed account is out immediately and can't come back", async ({ page, alarm }) => {
  await signIn(page, "staff");
  await db.user.update({ where: { email: staff.email }, data: { banned: true } });
  try {
    await page.goto("/en/admin/orders");
    await expect(page).toHaveURL(/\/admin\/login$/);
    await typePassword(page, staff.email, staff.password);
    await expect(page.getByText(t.login.errors.banned)).toBeVisible();
  } finally {
    await db.user.update({ where: { email: staff.email }, data: { banned: false } });
  }
  alarm.length = 0;
});

test("the page that creates the first owner doesn't exist on a real site", async ({ page, alarm }) => {
  await page.goto("/en/admin/first-owner");
  await expect(page.getByRole("heading", { name: dictionaries.en.notFound.title })).toBeVisible();
  alarm.length = 0;
});
