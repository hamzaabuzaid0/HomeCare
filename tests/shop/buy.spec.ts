// Buying: cart, checkout, cash on delivery, card payment, discount codes. In Arabic and English.
import type { Page } from "@playwright/test";
import { signedReturnUrl } from "../practice/paymob";
import { db, dictionaries, expect, expectAccessible, fill, formatPrice, LOCALES, MASSAGER, nameOf, outside, PILLS, setProduct, test, type Locale } from "../practice/test";

const PHONE = "01112345678";

async function fillCart(page: Page, locale: Locale, lines: [string, number][] = [[MASSAGER.slug, 2]]) {
  await page.goto(`/${locale}`);
  await page.evaluate((l) => localStorage.setItem("homecare-cart-v1", JSON.stringify(l)), lines.map(([slug, quantity]) => ({ slug, quantity })));
}

async function fillForm(page: Page, locale: Locale) {
  const t = dictionaries[locale].checkout;
  await page.getByLabel(t.name).fill("Sara Practice");
  await page.getByLabel(t.phone).fill("+20 111 234 5678");
  await page.getByLabel(t.email).fill("sara@example.com");
  await page.getByLabel(t.governorate).selectOption("CAI");
  await page.getByLabel(t.area).fill("Maadi");
  await page.getByLabel(t.addressLine).fill("Street 9, building 1");
  await page.getByLabel(t.notes).fill("Ring twice");
}

for (const locale of LOCALES) {
  const t = dictionaries[locale];
  const price = (egp: number) => formatPrice(egp * 100, locale);

  test.describe(`buying in ${locale}`, () => {
    test("a whole purchase, from the home page to the thank-you page @phone", async ({ page }) => {
      const name = nameOf(MASSAGER, locale);
      await page.goto(`/${locale}`);
      const card = page.getByRole("article").filter({ hasText: name });
      const cartLink = page.getByRole("banner").getByRole("link", { name: t.nav.cart });
      await card.getByRole("button", { name: t.product.addToCart }).click();
      await card.getByRole("button", { name: t.product.addToCart }).click();
      await expect(cartLink).toContainText("2");
      await card.getByRole("link", { name: t.cart.view }).click();

      await expect(page.getByRole("complementary")).toContainText(price(1990));
      await page.getByRole("link", { name: t.cart.checkout }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.checkout.title);
      await expect(page.getByText(t.checkout.deliveryChoose)).toBeVisible();
      await fillForm(page, locale);
      await expect(page.getByRole("complementary")).toContainText(price(2050)); // 1990 + 60 delivery
      await page.getByRole("button", { name: t.checkout.placeOrder }).click();

      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.order.title);
      const order = await db.order.findFirstOrThrow({ include: { items: true } });
      const main = page.getByRole("main");
      await expect(main).toContainText(`HC-${new Date().getFullYear()}-${String(order.number).padStart(6, "0")}`);
      await expect(main).toContainText(fill(t.order.callNote, { phone: "011*****678" }));
      await expect(main).not.toContainText(PHONE); // the full number is never shown
      await expect(main).toContainText(price(2050));
      await expectAccessible(page);

      expect(order).toMatchObject({ customerName: "Sara Practice", customerPhone: PHONE, notes: "Ring twice", total: 2050_00, locale, paymentMethod: "COD" });
      expect((await db.product.findUniqueOrThrow({ where: { slug: MASSAGER.slug } })).stock).toBe(18);
      await expect(cartLink).not.toContainText("2"); // the cart is empty again

      // The customer's email and the owner's alert left the shop
      await expect.poll(() => db.message.count({ where: { orderId: order.id, status: "SENT" } })).toBe(2);
      expect((await outside.calls("api.resend.com"))[0].body).toMatchObject({ to: ["sara@example.com"] });
      expect(await outside.calls("api.telegram.org")).toHaveLength(1);
    });

    test("the cart: more, fewer, at most 5, remove, empty", async ({ page }) => {
      await fillCart(page, locale, [[MASSAGER.slug, 1], [PILLS.slug, 4]]);
      await page.goto(`/${locale}/cart`);
      const total = page.getByRole("complementary");
      await expect(total).toContainText(price(995 + 4 * 395));
      const pills = page.getByRole("listitem").filter({ hasText: nameOf(PILLS, locale) });
      await pills.getByRole("button", { name: t.cart.increase }).click();
      await expect(total).toContainText(price(995 + 5 * 395));
      await expect(pills.getByRole("button", { name: t.cart.increase })).toBeDisabled();
      await pills.getByRole("button", { name: t.cart.decrease }).click();
      await expect(total).toContainText(price(995 + 4 * 395));
      await page.reload(); // the cart survives closing the page
      await expect(total).toContainText(price(995 + 4 * 395));
      await pills.getByRole("button", { name: t.cart.remove }).click();
      await expect(total).toContainText(price(995));
      await page.getByRole("main").getByRole("button", { name: t.cart.decrease }).click(); // 1 → 0 removes it
      await expect(page.getByText(t.cart.empty)).toBeVisible();
      await page.getByRole("main").getByRole("link", { name: t.cart.continue }).click();
      await expect(page).toHaveURL(new RegExp(`/${locale}$`));
    });

    test("the cart warns about sold-out, scarce and removed products", async ({ page }) => {
      await setProduct(MASSAGER.slug, { stock: 1 });
      await fillCart(page, locale, [[MASSAGER.slug, 3], ["no-longer-sold", 1]]);
      await page.goto(`/${locale}/cart`);
      await expect(page.getByText(fill(t.cart.onlyLeft, { count: 1 }))).toBeVisible();
      await expect(page.getByText(t.cart.unavailable)).toBeVisible();
      await expect(page.getByRole("link", { name: t.cart.checkout })).toHaveCount(0); // not clickable
      await page.goto(`/${locale}/checkout`);
      await expect(page.getByText(t.checkout.errors.cartProblem)).toBeVisible();
      await expect(page.getByRole("button", { name: t.checkout.placeOrder })).toBeDisabled();
    });

    test("the product page stops at the last piece", async ({ page }) => {
      await setProduct(MASSAGER.slug, { stock: 2 });
      await page.goto(`/${locale}/p/${MASSAGER.slug}`);
      const add = page.getByRole("main").getByRole("button", { name: t.product.addToCart }).first();
      await add.click();
      await expect(page.getByText(t.cart.added)).toBeVisible();
      await add.click();
      await expect(page.getByText(fill(t.cart.maxReached, { max: 2 }))).toBeVisible();
      await expect(add).toBeDisabled();
    });

    test("an empty form explains every missing field and keeps what was typed @phone", async ({ page }) => {
      await fillCart(page, locale);
      await page.goto(`/${locale}/checkout`);
      await page.getByLabel(t.checkout.area).fill("Maadi");
      await page.getByLabel(t.checkout.email).fill("wrong");
      await page.getByRole("button", { name: t.checkout.placeOrder }).click();
      for (const field of ["name", "phone", "email", "governorate", "addressLine"] as const) await expect(page.getByText(t.checkout.errors[field])).toBeVisible();
      await expect(page.getByText(t.checkout.errors.area)).toHaveCount(0);
      await expect(page.getByLabel(t.checkout.area)).toHaveValue("Maadi");
      await expectAccessible(page);
      expect(await db.order.count()).toBe(0);
    });

    test("someone else buys the last one while the form is open", async ({ page }) => {
      await fillCart(page, locale);
      await page.goto(`/${locale}/checkout`);
      await fillForm(page, locale);
      const name = nameOf(MASSAGER, locale);
      await db.product.update({ where: { slug: MASSAGER.slug }, data: { stock: 1 } });
      await page.getByRole("button", { name: t.checkout.placeOrder }).click();
      await expect(page.getByText(fill(t.checkout.errors.stock, { name, count: 1 }))).toBeVisible();
      await db.product.update({ where: { slug: MASSAGER.slug }, data: { stock: 0 } });
      expect(await db.order.count()).toBe(0);
    });

    test("discount codes: wrong, below the minimum, applied, removed, used", async ({ page }) => {
      await db.discount.createMany({ data: [{ code: "TEN", type: "PERCENT", value: 10 }, { code: "BIG", type: "FIXED", value: 50_00, minSubtotal: 5000_00 }] });
      await fillCart(page, locale);
      await page.goto(`/${locale}/checkout`);
      await fillForm(page, locale);
      const box = page.getByLabel(t.checkout.discountCode);
      const summary = page.getByRole("complementary");
      const apply = async (code: string) => { await box.fill(code); await summary.getByRole("button", { name: t.checkout.apply }).click(); };
      await apply("WRONG");
      await expect(page.getByText(t.checkout.discountErrors.notFound)).toBeVisible();
      await apply("BIG");
      await expect(page.getByText(fill(t.checkout.discountErrors.minSubtotal, { min: price(5000) }))).toBeVisible();
      await apply("ten");
      await expect(summary).toContainText(price(199));
      await expect(summary).toContainText(price(1851));
      await summary.getByRole("button", { name: t.checkout.removeCode }).click();
      await expect(summary).toContainText(price(2050));
      await box.fill("TEN");
      await box.press("Enter"); // must apply the code, not send the order
      await expect(summary).toContainText(price(1851));
      await page.getByRole("button", { name: t.checkout.placeOrder }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.order.title);
      await expect(page.getByRole("main")).toContainText(fill(t.checkout.discountLine, { code: "TEN" }));
      expect(await db.order.findFirstOrThrow()).toMatchObject({ discountAmount: 199_00, total: 1851_00 });
      expect((await db.discount.findUniqueOrThrow({ where: { code: "TEN" } })).usedCount).toBe(1);
    });

    for (const success of [true, false]) {
      test(`paying by card: ${success ? "paid" : "declined"}`, async ({ page }) => {
        // Paymob's own page is replaced: it "pays" and sends the customer straight back
        await page.route("https://eg.checkout.paymob.com/**", async (route) => {
          const order = await db.order.findFirstOrThrow();
          expect(new URL(route.request().url()).searchParams.get("clientSecret")).toBe(`secret_${order.paymobOrderId}`);
          await route.fulfill({ status: 302, headers: { location: signedReturnUrl({ orderId: order.paymobOrderId!, amount: order.total, success }) } });
        });
        await fillCart(page, locale);
        await page.goto(`/${locale}/checkout`);
        await fillForm(page, locale);
        await page.getByText(t.checkout.card).click();
        await page.getByRole("button", { name: t.checkout.payNow }).click();

        await expect(page.getByRole("heading", { level: 1 })).toHaveText(success ? t.order.title : t.order.paymentFailed);
        await expect(page.getByText(success ? t.order.paid : t.order.retryNote)).toBeVisible();
        const order = await db.order.findFirstOrThrow();
        expect(order.paymentStatus).toBe(success ? "PAID" : "FAILED");
        expect((await db.product.findUniqueOrThrow({ where: { slug: MASSAGER.slug } })).stock).toBe(success ? 18 : 20);
        // After a failed payment the cart is kept, so they can try again
        const cart = await page.evaluate(() => JSON.parse(localStorage.getItem("homecare-cart-v1") ?? "[]"));
        expect(cart).toHaveLength(success ? 0 : 1);
      });
    }

    test("Paymob is down: a clear message, and cash still works", async ({ page }) => {
      await outside.reset(["accept.paymob.com"]);
      await fillCart(page, locale);
      await page.goto(`/${locale}/checkout`);
      await fillForm(page, locale);
      await page.getByText(t.checkout.card).click();
      await page.getByRole("button", { name: t.checkout.payNow }).click();
      await expect(page.getByText(t.checkout.errors.payment)).toBeVisible();
      // The customer gets a friendly message, and we get an alert without their details
      const alerts = async () => (await outside.calls("sentry")).map((c) => String(c.body)).join();
      await expect.poll(alerts).toContain("Paymob start failed");
      expect(await alerts()).not.toMatch(/Sara|sara@|1112345678|Maadi/);
      await page.getByText(t.checkout.cod, { exact: true }).click();
      await page.getByRole("button", { name: t.checkout.placeOrder }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.order.title);
    });
  });
}

test("after 5 orders in an hour, the 6th is politely refused", async ({ page }) => {
  const t = dictionaries.en.checkout;
  for (let i = 1; i <= 6; i++) {
    await fillCart(page, "en", [[MASSAGER.slug, 1]]);
    await page.goto("/en/checkout");
    await fillForm(page, "en");
    await page.getByRole("button", { name: t.placeOrder }).click();
    await expect(i < 6 ? page.getByRole("heading", { name: dictionaries.en.order.title }) : page.getByText(t.errors.tooMany)).toBeVisible();
  }
  expect(await db.order.count()).toBe(5);
});

test("clicking 'Place order' twice quickly makes one order", async ({ page }) => {
  await fillCart(page, "en");
  await page.goto("/en/checkout");
  await fillForm(page, "en");
  await page.getByRole("button", { name: dictionaries.en.checkout.placeOrder }).dblclick();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(dictionaries.en.order.title);
  expect(await db.order.count()).toBe(1);
});

test("a made-up order address shows nothing", async ({ page, alarm }) => {
  await page.goto("/en/order/abc123");
  await expect(page.getByRole("heading", { name: dictionaries.en.notFound.title })).toBeVisible();
  alarm.length = 0;
});
