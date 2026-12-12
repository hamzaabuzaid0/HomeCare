// The visitor count: every page is counted once, and nothing about the customer goes with it.
import { expect, makeOrder, MASSAGER, test } from "../practice/test";
import { SITE_URL } from "../practice/settings";

test("pages are counted once each, also when moving around without a reload", async ({ page, visits }) => {
  await page.goto("/en?utm_source=instagram&fbclid=abc");
  await expect.poll(() => visits).toEqual([{ o: `${SITE_URL}/en?utm_source=instagram`, dp: "/[lang]" }]);
  await page.getByRole("link", { name: MASSAGER.name_en }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(MASSAGER.name_en);
  await expect.poll(() => visits.slice(1)).toEqual([{ o: `${SITE_URL}/en/p/${MASSAGER.slug}`, dp: "/[lang]/p/[slug]" }]);
});

test("an order link and typed words stay private", async ({ page, visits }) => {
  const order = await makeOrder();
  await page.goto(`/ar/order/${order.id}?placed=1`);
  await expect.poll(() => visits.length).toBe(1);
  await page.goto("/en/order/does-not-exist-123");
  await expect.poll(() => visits.length).toBe(2);
  await page.goto("/en/search?q=Sara+01012345678");
  await expect.poll(() => visits.length).toBe(3);
  expect(visits).toEqual([
    { o: `${SITE_URL}/ar/order/[id]`, dp: "/[lang]/order/[id]" },
    { o: `${SITE_URL}/en/order/[id]`, dp: "/[lang]/order/[id]" },
    { o: `${SITE_URL}/en/search`, dp: "/[lang]/search" },
  ]);
});

test("the admin is not counted", async ({ page, visits }) => {
  await page.goto("/en/admin");
  await page.waitForLoadState("networkidle");
  expect(visits).toEqual([]);
});
