// What the owner manages: products, discount codes, the sales dashboard, staff accounts and the activity log.
import type { Page } from "@playwright/test";
import { db, dictionaries, expect, fill, formatPrice, makeOrder, MASSAGER, newAddress, outside, PILLS, products, test } from "../practice/test";
import { signedIn, typePassword } from "./support";

const en = dictionaries.en;
const t = en.admin;
const egp = (amount: number) => formatPrice(amount * 100, "en");
const photo = (slug: string) => `public/images/products/${slug}.jpg`;

// Opening an admin page quietly gets the shop's home page ready too. A person is never faster than that; a test is (see refreshShop).
const humanPause = (page: Page) => page.waitForTimeout(1_000);

test.use({ storageState: signedIn("owner") });

test.describe("products", () => {
  test("a new price and stock show in the shop right away", async ({ page }) => {
    await page.goto("/en/admin/products");
    const row = page.getByRole("listitem").filter({ hasText: MASSAGER.name_en });
    await row.getByLabel(t.products.price).fill("1234.5");
    await row.getByLabel(t.products.stock).fill("2");
    await humanPause(page);
    await row.getByRole("button", { name: t.products.save }).click();
    await expect(row.getByText(t.products.saved)).toBeVisible();
    await page.goto(`/en/p/${MASSAGER.slug}`);
    await expect(page.getByRole("main")).toContainText(egp(1234.5));
    await expect(page.getByText(fill(en.product.lowStock, { count: 2 }))).toBeVisible();
  });

  test("hiding a product takes it out of the shop", async ({ page, alarm }) => {
    await page.goto("/en/admin/products");
    const row = page.getByRole("listitem").filter({ hasText: PILLS.name_en });
    await row.getByLabel(t.products.visible).uncheck();
    await humanPause(page);
    await row.getByRole("button", { name: t.products.save }).click();
    await expect(row.getByText(t.products.saved)).toBeVisible();
    await page.goto("/en");
    await expect(page.getByRole("article")).toHaveCount(products.length - 1);
    await page.goto(`/en/p/${PILLS.slug}`);
    await expect(page.getByRole("heading", { name: en.notFound.title })).toBeVisible();
    alarm.length = 0;
  });

  test("bad numbers are refused; a sale in the meantime is never overwritten", async ({ page }) => {
    await page.goto("/en/admin/products");
    const row = page.getByRole("listitem").filter({ hasText: MASSAGER.name_en });
    const price = row.getByLabel(t.products.price);
    const stock = row.getByLabel(t.products.stock);
    await price.fill("free");
    await row.getByRole("button", { name: t.products.save }).click();
    await expect(row.getByText(t.products.invalid)).toBeVisible();
    await price.fill(String(MASSAGER.price));
    await stock.fill("50");
    await makeOrder(); // a customer buys one while this page is open
    await row.getByRole("button", { name: t.products.save }).click();
    await expect(row.getByText(t.products.conflict)).toBeVisible();
    await expect(stock).toHaveValue("19");
  });

  test("a new product: photos, checks, hidden first, then visible in the shop", async ({ page }) => {
    const f = t.products;
    await page.goto("/en/admin/products");
    await page.getByRole("link", { name: f.addNew }).click();
    const form = page.locator("form:visible");
    const create = form.getByRole("button", { name: f.create });
    await create.click();
    await expect(page.getByText(f.errors.photos)).toBeVisible();

    const picker = page.locator('input[name="picker"]');
    await picker.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a photo") });
    await expect(page.getByText(f.errors.photos)).toBeVisible();
    await picker.setInputFiles([photo(MASSAGER.slug), photo(PILLS.slug)]);
    await expect(page.getByRole("button", { name: f.removePhoto })).toHaveCount(2);
    await page.getByRole("button", { name: f.removePhoto }).last().click();
    await expect(page.getByRole("button", { name: f.removePhoto })).toHaveCount(1);

    await create.click();
    await expect(page.getByText(f.errors.fields)).toBeVisible();
    await form.getByLabel(f.category).selectOption({ index: 1 });
    await form.getByLabel(f.nameEn).fill("Warm Foot Bath, 2 in 1!");
    await expect(form.getByLabel(f.slug)).toHaveValue("warm-foot-bath-2-in-1"); // filled in by itself
    await form.getByLabel(f.nameAr).fill("حمام قدم دافئ");
    await form.getByLabel(f.summaryEn).fill("A warm bath for tired feet.");
    await form.getByLabel(f.summaryAr).fill("حمام دافئ للقدمين المتعبتين.");
    await form.getByLabel(f.featuresEn).fill("Heats up fast\nFolds flat");
    await form.getByLabel(f.featuresAr).fill("يسخن بسرعة\nقابل للطي");
    await form.getByLabel(f.price).fill("750");
    await form.getByLabel(f.stock, { exact: true }).fill("5");

    await form.getByLabel(f.slug).fill(PILLS.slug);
    await create.click();
    await expect(page.getByText(f.errors.slugTaken)).toBeVisible();
    await form.getByLabel(f.slug).fill("warm-foot-bath");
    await outside.reset(["blob"]);
    await create.click();
    await expect(page.getByText(f.errors.upload)).toBeVisible();
    expect(await db.product.count({ where: { slug: "warm-foot-bath" } })).toBe(0); // no half-made product
    await outside.reset();
    await create.click();
    await expect(page.getByText(f.created)).toBeVisible();

    await page.goto("/en");
    await expect(page.getByRole("article")).toHaveCount(products.length); // still hidden
    await page.goto("/en/admin/products");
    const row = page.getByRole("listitem").filter({ hasText: "Warm Foot Bath" });
    await row.getByLabel(f.visible).check();
    await humanPause(page);
    await row.getByRole("button", { name: f.save }).click();
    await expect(row.getByText(f.saved)).toBeVisible();

    await page.goto("/ar/p/warm-foot-bath");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("حمام قدم دافئ");
    await expect(page.getByText("قابل للطي")).toBeVisible();
    const picture = page.getByRole("main").getByRole("img", { name: "حمام قدم دافئ" }).first();
    await expect.poll(() => picture.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    // The photo was made smaller in the browser and saved as WebP
    const saved = await db.productImage.findFirstOrThrow({ where: { product: { slug: "warm-foot-bath" } } });
    expect(saved.url).toMatch(/\.webp$/);
  });
});

test("discount codes: create, every status, switch off, and the shop obeys", async ({ page }) => {
  const day = 86_400_000;
  await db.discount.createMany({
    data: [
      { code: "EXPIRED1", type: "PERCENT", value: 10, endsAt: new Date(Date.now() - day) },
      { code: "FUTURE1", type: "PERCENT", value: 10, startsAt: new Date(Date.now() + day) },
      { code: "USEDUP1", type: "FIXED", value: 50_00, maxUses: 1, usedCount: 1 },
    ],
  });
  const d = t.discounts;
  await page.goto("/en/admin/discounts");
  const row = (code: string) => page.getByRole("listitem").filter({ hasText: code });
  await expect(row("EXPIRED1")).toContainText(d.status.expired);
  await expect(row("FUTURE1")).toContainText(d.status.scheduled);
  await expect(row("USEDUP1")).toContainText(d.status.usedUp);
  await expect(row("USEDUP1")).toContainText(egp(50));

  const create = page.getByRole("button", { name: d.create });
  await page.getByRole("textbox", { name: new RegExp(`^${d.code}`) }).fill("summer20");
  await page.getByLabel(`${d.value} (%)`).fill("95");
  await create.click();
  await expect(page.getByText(d.errors.value)).toBeVisible();
  await page.getByLabel(`${d.value} (%)`).fill("20");
  await page.getByLabel(d.minSubtotal).fill("500");
  await page.getByLabel(d.maxUses).fill("10");
  await create.click();
  await expect(page.getByText(d.created)).toBeVisible();
  await expect(row("SUMMER20")).toContainText("20%");
  await expect(row("SUMMER20")).toContainText(fill(d.min, { amount: egp(500) }));
  await expect(row("SUMMER20")).toContainText(d.status.active);

  await page.getByText(d.fixed, { exact: true }).click();
  await page.getByRole("textbox", { name: new RegExp(`^${d.code}`) }).fill("SUMMER20");
  await page.getByLabel(`${d.value} (EGP)`).fill("50");
  await create.click();
  await expect(page.getByText(d.errors.exists)).toBeVisible();

  await row("SUMMER20").getByRole("button", { name: d.turnOff }).click();
  await expect(row("SUMMER20")).toContainText(d.status.off);
  await page.evaluate((slug) => localStorage.setItem("homecare-cart-v1", JSON.stringify([{ slug, quantity: 1 }])), MASSAGER.slug);
  await page.goto("/en/checkout");
  await page.getByLabel(en.checkout.discountCode).fill("SUMMER20");
  await page.getByRole("button", { name: en.checkout.apply }).click();
  await expect(page.getByText(en.checkout.discountErrors.notFound)).toBeVisible();
  await page.goto("/en/admin/discounts");
  await row("SUMMER20").getByRole("button", { name: d.turnOn }).click();
  await expect(row("SUMMER20")).toContainText(d.status.active);
});

test("the dashboard adds up and points at what needs attention", async ({ page }) => {
  const d = t.dashboard;
  await page.goto("/en/admin");
  await expect(page.getByText(d.noSales)).toBeVisible();
  await expect(page.getByText(d.allClear)).toBeVisible();

  await makeOrder({}, MASSAGER.slug, 2); // 2050
  await makeOrder({ status: "CONFIRMED" }, PILLS.slug, 1); // 455
  await makeOrder({ status: "CANCELLED" }); // doesn't count
  await makeOrder({ paymentMethod: "ONLINE" }); // not paid: doesn't count
  await makeOrder({ createdAt: new Date(Date.now() - 10 * 86_400_000) }, PILLS.slug, 1); // only in "30 days"
  await db.product.update({ where: { slug: PILLS.slug }, data: { stock: 1 } });
  await page.reload();

  const tile = (label: string) => page.getByRole("main").locator("div", { has: page.getByText(label, { exact: true }) }).last();
  await expect(tile(d.today)).toContainText(egp(2505));
  await expect(tile(d.today)).toContainText(fill(d.orders, { count: 2 }));
  await expect(tile(d.week)).toContainText(egp(2505));
  await expect(tile(d.month)).toContainText(egp(2960));

  await page.getByText(d.chartTable).click();
  const rows = page.locator("tbody tr:visible");
  await expect(rows).toHaveCount(30);
  await expect(rows.last()).toContainText(egp(2505));
  const best = page.getByRole("listitem").filter({ hasText: fill(d.sold, { count: 2 }) });
  await expect(best.first()).toContainText(MASSAGER.name_en);
  await expect(page.getByText(fill(d.left, { count: 1 }))).toBeVisible();

  await page.getByRole("link", { name: /waiting to be confirmed/ }).click();
  await expect(page).toHaveURL(/orders\?status=NEW$/);
});

test("staff accounts: add, first sign-in, remove, restore, new password, and the log remembers", async ({ page, browser, alarm }) => {
  const s = t.staff;
  const email = "mona@practice.test";
  await page.goto("/en/admin/staff");
  await page.getByLabel(s.name, { exact: true }).fill("Mona Helper");
  await page.getByLabel(s.email, { exact: true }).fill(email);
  await page.getByLabel(s.password).fill("short");
  await page.getByRole("button", { name: s.add, exact: true }).click();
  await expect(page.getByText(s.errors.invalid)).toBeVisible();
  await page.getByLabel(s.password).fill("first-password-1");
  await page.getByRole("button", { name: s.add, exact: true }).click();
  await expect(page.getByText(s.created)).toBeVisible();
  const row = page.getByRole("listitem").filter({ hasText: email });
  await expect(row).toContainText(t.roles.staff);
  await expect(row).toContainText(s.off); // 2FA: not yet
  // Nobody can remove the owner
  await expect(page.getByRole("listitem").filter({ hasText: s.you }).getByRole("button")).toHaveCount(0);

  // Mona, on her own computer
  const mona = await browser.newContext({ baseURL: "http://localhost:3100", storageState: undefined, extraHTTPHeaders: { "x-forwarded-for": newAddress() } });
  const hers = await mona.newPage();
  const at2fa = () => expect(hers.getByRole("heading", { name: t.setup2fa.title })).toBeVisible();
  const signedOut = async () => {
    await hers.goto("/en/admin/orders");
    await expect(hers).toHaveURL(/\/admin\/login$/);
  };
  await typePassword(hers, email, "first-password-1");
  await at2fa();

  await row.getByRole("button", { name: s.remove }).click();
  await expect(row).toContainText(s.removed);
  await signedOut();
  await typePassword(hers, email, "first-password-1");
  await expect(hers.getByText(t.login.errors.banned)).toBeVisible();

  await row.getByRole("button", { name: s.restore }).click();
  await expect(row).toContainText(s.active);
  await typePassword(hers, email, "first-password-1");
  await at2fa();

  await row.getByRole("button", { name: s.resetPassword }).click();
  await row.getByLabel(s.newPassword).fill("second-password-2");
  await row.getByRole("button", { name: s.resetPassword }).click();
  await expect(row.getByText(s.passwordSet)).toBeVisible();
  await signedOut();
  await typePassword(hers, email, "first-password-1");
  await expect(hers.getByText(t.login.errors.invalid)).toBeVisible();
  await typePassword(hers, email, "second-password-2");
  await at2fa();
  await mona.close();

  await page.goto("/en/admin/activity");
  const actions = await page.locator("tbody tr td:nth-child(3)").allInnerTexts();
  expect(actions).toHaveLength(4);
  await expect(page.locator("tbody tr:visible").last()).toContainText("Practice Owner");
  expect(await page.locator("tbody").innerText()).not.toContain("second-password-2"); // passwords are never written down
  alarm.length = 0;
});
