// Looking around the shop: every public page, in Arabic and English.
import { dictionaries, expect, expectAccessible, fill, formatPrice, LOCALES, MASSAGER, nameOf, pathOf, PILLS, products, setProduct, test } from "../practice/test";

for (const locale of LOCALES) {
  const t = dictionaries[locale];
  const price = (egp: number) => formatPrice(egp * 100, locale);

  test.describe(`browsing in ${locale}`, () => {
    test("home page: direction, categories, all products @phone", async ({ page }) => {
      await page.goto(`/${locale}`);
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.home.heroTitle);
      await expect(page.getByText(t.banner)).toBeVisible();
      await expect(page.getByRole("article")).toHaveCount(products.length);
      for (const p of products) await expect(page.getByRole("article").filter({ hasText: nameOf(p, locale) }).first()).toContainText(price(p.price));
      for (const item of t.trust) await expect(page.getByText(item.title).first()).toBeVisible();

      await page.getByRole("link", { name: t.home.heroCta }).click();
      await expect(page.getByRole("heading", { name: t.home.productsTitle })).toBeInViewport();
      // Nothing may stick out of the screen sideways
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    });

    test("every photo on the home page loads", async ({ page }) => {
      await page.goto(`/${locale}`);
      for (const img of await page.locator("main img").all()) {
        await img.scrollIntoViewIfNeeded();
        await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
      }
    });

    test("category page: sorting by price works both ways", async ({ page }) => {
      const inCategory = products.filter((p) => p.category === "mother-baby").map((p) => p.price);
      await page.goto(`/${locale}`);
      await page.getByRole("navigation", { name: t.nav.categories }).getByRole("link").first().click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/c/mother-baby$`));
      await expect(page.getByText(fill(t.category.count, { count: inCategory.length }))).toBeVisible();
      const shown = async () => (await page.getByRole("article").allInnerTexts()).map((s) => Number(/([\d,]+)/.exec(s.split("\n").find((l) => /EGP|ج\.م/.test(l))!)![1].replace(",", "")));
      const sort = page.getByRole("navigation", { name: t.category.sortLabel });

      await sort.getByRole("link", { name: t.category.sortPriceAsc }).click();
      await expect.poll(shown).toEqual([...inCategory].sort((a, b) => a - b));
      await sort.getByRole("link", { name: t.category.sortPriceDesc }).click();
      await expect.poll(shown).toEqual([...inCategory].sort((a, b) => b - a));
      await expect(sort.getByRole("link", { name: t.category.sortPriceDesc })).toHaveAttribute("aria-current", "page");
      await sort.getByRole("link", { name: t.category.sortFeatured }).click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/c/mother-baby$`));
    });

    test("product page: details, WhatsApp question, related products", async ({ page }) => {
      const name = nameOf(MASSAGER, locale);
      await page.goto(`/${locale}`);
      await page.getByRole("article").filter({ hasText: name }).getByRole("link", { name }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
      const main = page.getByRole("main");
      await expect(main.getByText(price(MASSAGER.price), { exact: true }).first()).toBeVisible();
      await expect(main.getByText(t.product.inStock, { exact: true })).toBeVisible();
      for (const f of locale === "ar" ? MASSAGER.features_ar : MASSAGER.features_en) await expect(main.getByText(f)).toBeVisible();
      await expect(main.locator("dl")).toContainText(`750 ${t.specs.units.g}`);

      const whatsapp = new URL((await page.getByRole("link", { name: t.product.askWhatsApp }).getAttribute("href"))!);
      expect(whatsapp.origin + whatsapp.pathname).toBe("https://wa.me/201000000000");
      expect(whatsapp.searchParams.get("text")).toContain(name);

      // Google reads the price and stock from this hidden block
      const google = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
      expect(google.offers).toMatchObject({ price: "995.00", priceCurrency: "EGP", availability: "https://schema.org/InStock" });

      await expect(page.getByRole("heading", { name: t.product.related })).toBeVisible();
      await page.getByRole("navigation", { name: "breadcrumb" }).getByRole("link").nth(1).click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/c/massage-pain-relief$`));
    });

    test("low stock, sold out and hidden products", async ({ page, alarm }) => {
      await setProduct(PILLS.slug, { stock: 3 });
      await page.goto(`/${locale}/p/${PILLS.slug}`);
      await expect(page.getByText(fill(t.product.lowStock, { count: 3 }))).toBeVisible();

      await setProduct(PILLS.slug, { stock: 0 });
      await page.goto(`/${locale}/p/${PILLS.slug}`);
      await expect(page.getByRole("main").getByRole("button", { name: t.product.outOfStock }).first()).toBeDisabled();

      await setProduct(PILLS.slug, { isActive: false });
      await page.goto(`/${locale}/p/${PILLS.slug}`);
      await expect(page.getByRole("heading", { name: t.notFound.title })).toBeVisible();
      await page.goto(`/${locale}`);
      await expect(page.getByRole("article")).toHaveCount(products.length - 1);
      alarm.length = 0; // the 404 was on purpose
    });

    test("search: finds, explains when nothing matches, never shows itself to Google @phone", async ({ page }) => {
      await page.goto(`/${locale}`);
      const box = page.getByRole("searchbox", { name: t.nav.search });
      await box.fill(locale === "ar" ? "الاكتاف" : "SHOULDER neck"); // typed without the hamza, like people do
      await page.getByRole("button", { name: t.nav.searchButton }).click();
      await expect(page.getByRole("article")).toHaveCount(1);
      await expect(page.getByRole("article")).toContainText(nameOf(MASSAGER, locale));
      await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);

      await box.fill("xyzxyz");
      await box.press("Enter");
      await expect(page.getByText(fill(t.search.noResults, { query: "xyzxyz" }))).toBeVisible();
      await expect(page.getByRole("main").getByRole("link")).toHaveCount(4); // the categories, as a way out

      await page.goto(`/${locale}/search`);
      await expect(page.getByText(t.search.empty)).toBeVisible();
    });

    test("delivery page: all 27 governorates with their fee", async ({ page }) => {
      await page.goto(`/${locale}`);
      await page.getByRole("contentinfo").getByRole("link", { name: t.footer.delivery }).click();
      await expect(page.locator("tbody tr")).toHaveCount(27);
      await expect(page.locator("tbody tr").first()).toContainText(price(60));
      await expect(page.locator("tbody tr").last()).toContainText(price(90));
    });

    test("information pages: every footer link opens its page, with the demo note", async ({ page }) => {
      const pages = { returns: t.footer.returns, faq: t.footer.faq, contact: t.footer.contact, about: t.footer.about, privacy: t.footer.privacy, terms: t.footer.terms, medical: t.footer.medical };
      for (const [slug, name] of Object.entries(pages)) {
        await test.step(slug, async () => {
          await page.goto(`/${locale}`);
          await page.getByRole("contentinfo").getByRole("link", { name, exact: true }).click();
          await expect(page).toHaveURL(new RegExp(`/${locale}/${slug}$`));
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
          await expect(page.getByRole("note")).toHaveText(t.info.demoNote);
          expect(await page.getByRole("heading", { level: 2 }).count()).toBeGreaterThanOrEqual(2);
        });
      }
      // The pages that say "ask us" end with a WhatsApp button; the others don't need one
      await page.goto(`/${locale}/contact`);
      await expect(page.getByRole("main").getByRole("link", { name: t.info.whatsappButton })).toHaveAttribute("href", /^https:\/\/wa\.me\//);
      await page.goto(`/${locale}/medical`);
      await expect(page.getByRole("main").getByRole("link", { name: t.info.whatsappButton })).toHaveCount(0);
    });

    test("language switch keeps the page, and is remembered", async ({ page }) => {
      const other = locale === "ar" ? "en" : "ar";
      await page.goto(`/${locale}/p/${MASSAGER.slug}`);
      await page.getByRole("link", { name: t.nav.otherLanguage }).click();
      await expect(page).toHaveURL(new RegExp(`/${other}/p/${MASSAGER.slug}$`));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(nameOf(MASSAGER, other));
      await page.goto("/");
      expect(pathOf(page)).toBe(`/${other}`);
    });

    test("a wrong address shows a friendly page with the right 404 status", async ({ page, alarm }) => {
      for (const wrong of ["p/nope", "c/nope", "nope"]) {
        await page.goto(`/${locale}/${wrong}`);
        await expect(page.getByRole("heading", { name: t.notFound.title })).toBeVisible();
        // Outside Vercel the very first answer for a new address can still say 200, so look at the next one
        await expect.poll(async () => (await page.request.get(`/${locale}/${wrong}`)).status(), { message: wrong }).toBe(404);
      }
      await page.getByRole("link", { name: t.notFound.back }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.home.heroTitle);
      alarm.length = 0;
    });

    test("every public page passes the accessibility check @phone", async ({ page }) => {
      for (const path of ["", "/c/mother-baby", `/p/${MASSAGER.slug}`, "/search?q=baby", "/search?q=xyzxyz", "/delivery", "/cart", "/checkout", "/about", "/contact", "/faq", "/returns", "/privacy", "/terms", "/medical"]) {
        await test.step(`/${locale}${path}`, async () => {
          await page.goto(`/${locale}${path}`);
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
          await expectAccessible(page);
        });
      }
    });
  });
}

test.describe("first visit", () => {
  for (const [language, home] of [["en-US", "/en"], ["ar-EG", "/ar"], ["fr-FR", "/ar"]]) {
    test(`a ${language} browser starts at ${home}`, async ({ request }) => {
      const r = await request.get("/", { headers: { "accept-language": language }, maxRedirects: 0 });
      expect(new URL(r.headers().location, "http://localhost:3100").pathname).toBe(home);
      const deep = await request.get(`/p/${MASSAGER.slug}`, { headers: { "accept-language": language }, maxRedirects: 0 });
      expect(new URL(deep.headers().location, "http://localhost:3100").pathname).toBe(`${home}/p/${MASSAGER.slug}`);
    });
  }
});

test("hidden from search engines until launch; the list of pages is complete", async ({ request }) => {
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const p of products) expect(sitemap).toContain(`/ar/p/${p.slug}`);
  expect(sitemap.match(/<loc>/g)).toHaveLength(2 + 7 + 4 + products.length); // home, delivery, 7 information pages, categories, products
});

test("security headers are on every kind of page", async ({ request }) => {
  for (const path of ["/ar", "/en/checkout", "/en/admin/login", "/api/auth/get-session"]) {
    const h = (await request.get(path)).headers();
    expect(h["content-security-policy"], path).toContain("frame-ancestors 'none'");
    expect(h["x-content-type-options"], path).toBe("nosniff");
    expect(h["x-frame-options"], path).toBe("DENY");
    expect(h["x-powered-by"], path).toBeUndefined();
  }
});
