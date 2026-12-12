// Every admin page in both languages, for both kinds of people.
import { db, dictionaries, expect, expectAccessible, fill, LOCALES, makeOrder, MASSAGER, test } from "../practice/test";
import { signedIn } from "./support";

const TITLES = { dashboard: "dashboard", orders: "orders", products: "products", discounts: "discounts", customers: "customers", messages: "messages", staff: "staff", activity: "activity" } as const;
const OWNER_ONLY = ["dashboard", "staff", "activity"];

for (const locale of LOCALES) {
  const t = dictionaries[locale].admin;

  test.describe(`owner, ${locale}`, () => {
    test.use({ storageState: signedIn("owner") });

    test("the menu opens every page; each one is accessible and fits a phone", async ({ page }) => {
      const order = await makeOrder({ customerEmail: "a@b.test" });
      await db.discount.create({ data: { code: "TEN", type: "PERCENT", value: 10 } });
      await db.auditLog.create({ data: { userId: "x", userName: "Practice Owner", action: "order.status", target: "HC-1", details: {} } });
      await page.goto(`/${locale}/admin`);
      const menu = page.getByRole("banner").getByRole("navigation");
      const check = async () => {
        await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
        await expectAccessible(page);
        await page.setViewportSize({ width: 390, height: 800 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
        await page.setViewportSize({ width: 1280, height: 720 });
      };
      for (const name of Object.keys(TITLES) as (keyof typeof TITLES)[]) {
        await test.step(name, async () => {
          await menu.getByRole("link", { name: t.nav[name], exact: true }).click();
          await expect(page.getByRole("heading", { level: 1 })).toHaveText(t[name].title);
          await check();
        });
      }
      await test.step("one order", async () => {
        await page.goto(`/${locale}/admin/orders/${order.id}`);
        await expect(page.getByRole("button", { name: t.order.to.CONFIRMED })).toBeVisible();
        await check();
      });
      await test.step("new product", async () => {
        await page.goto(`/${locale}/admin/products/new`);
        await expect(page.getByRole("button", { name: t.products.create })).toBeVisible();
        await check();
      });
    });

    test("unknown order: page not found", async ({ page, alarm }) => {
      await page.goto(`/${locale}/admin/orders/nope`);
      await expect(page.getByRole("heading", { name: dictionaries[locale].notFound.title })).toBeVisible();
      alarm.length = 0;
    });
  });

  test.describe(`staff, ${locale}`, () => {
    test.use({ storageState: signedIn("staff") });

    test("sees only their pages, and is turned away from the owner's", async ({ page }) => {
      await page.goto(`/${locale}/admin`);
      await expect(page).toHaveURL(new RegExp(`/${locale}/admin/orders$`));
      const menu = page.getByRole("banner").getByRole("navigation");
      const allowed = Object.keys(TITLES).filter((n) => !OWNER_ONLY.includes(n)) as (keyof typeof TITLES)[];
      for (const name of allowed) await expect(menu.getByRole("link", { name: t.nav[name], exact: true })).toBeVisible();
      await expect(menu.getByRole("link")).toHaveCount(allowed.length);
      for (const path of [...OWNER_ONLY, "products/new"]) {
        await page.goto(`/${locale}/admin/${path}`);
        await expect(page.getByText(t.denied), path).toBeVisible();
        await expect(page).toHaveURL(/denied=1/);
      }
    });

    test("can look at products and codes but not change them, and can handle an order", async ({ page }) => {
      await db.discount.create({ data: { code: "TEN", type: "PERCENT", value: 10 } });
      await page.goto(`/${locale}/admin/products`);
      await expect(page.getByText(t.products.ownerOnly)).toBeVisible();
      await expect(page.getByRole("button", { name: t.products.save })).toHaveCount(0);
      await expect(page.getByRole("main").getByRole("textbox")).toHaveCount(0);
      await page.goto(`/${locale}/admin/discounts`);
      await expect(page.getByText(t.discounts.readOnly)).toBeVisible();
      await expect(page.getByRole("listitem").filter({ hasText: "TEN" })).toBeVisible();
      await expect(page.getByRole("main").getByRole("button")).toHaveCount(0);

      const order = await makeOrder({}, MASSAGER.slug);
      await page.goto(`/${locale}/admin/orders/${order.id}`);
      await page.getByRole("button", { name: t.order.to.CONFIRMED }).click();
      await expect(page.getByRole("button", { name: t.order.to.SHIPPED })).toBeVisible();
      await expect(page.getByRole("main")).toContainText("Practice Staff"); // the history says who did it
      expect(await db.auditLog.count({ where: { userName: "Practice Staff" } })).toBe(1);
      await expect(page.getByRole("button", { name: fill(t.order.whatsappSend, { event: t.messages.event.placed }) })).toBeVisible();
    });
  });
}
